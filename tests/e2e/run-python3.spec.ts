import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { _electron as electron, expect, test, type ElectronApplication, type Page } from '@playwright/test';
import { newProject } from './new-project';

/** M15 (F-127, screens 39, 39b): in the real app, a micro:bit project's plain .py file set to run with Python 3 — a
 *  real CPython (the bundled one, or in development the computer's python3) runs it in a copy of the project's files:
 *  it imports the project's helper, input() is answered in the Console's shell, >>> after; then main.py runs on the
 *  simulated micro:bit, its heart on the display, and the board's console is back. */
let app: ElectronApplication;
let home: string;

test.beforeEach(async () => {
  home = mkdtempSync(join(tmpdir(), 'microlab-e2e-'));
  app = await electron.launch({ args: ['out/main/index.js'], env: { ...process.env, MICROLAB_USER_DATA: home } });
  const win = await app.firstWindow();
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setContentSize(1440, 900));
  await win.waitForFunction(() => window.innerWidth === 1440);
});

test.afterEach(async () => {
  await app?.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().forEach((w) => w.destroy())).catch(() => {});
  await app?.close();
  rmSync(home, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 });
});

async function make(win: Page, name: string, code: string) {
  await win.getByRole('button', { name: 'Add a file or a library' }).click();
  await win.getByRole('menuitem', { name: 'New file…' }).click();
  await win.getByRole('textbox', { name: 'New file' }).fill(name);
  await win.keyboard.press('Enter');
  await win.getByRole('textbox', { name }).click();
  await win.keyboard.insertText(code);
}

test('M15 a micro:bit project\'s quiz.py runs with Python 3 — its helper imported, input() answered, >>> after; then main.py on the micro:bit', async () => {
  const win = await app.firstWindow();
  await newProject(win, 'New micro:bit project');
  await make(win, 'helpers.py', 'def shout(s):\n    return s.upper() + "!"\n');
  await make(win, 'quiz.py', 'import sys\nfrom helpers import shout\nsecret = 7\nname = input("Your name? ")\nprint(shout(name), sys.implementation.name)\n');

  await win.getByRole('button', { name: 'More ways to run' }).click();
  await win.getByRole('menuitemradio', { name: /^Python 3 · on this computer/ }).click();
  await expect(win.getByRole('button', { name: /^Run quiz\.py · Python 3/ })).toBeVisible();
  await win.keyboard.press('F5');

  const shell = win.getByRole('log', { name: 'Shell · Python 3' });
  await expect(shell).toContainText("running quiz.py in a copy of the project's files");
  // the teacher's try (2026-12-15): the micro:bit isn't used, so it folds away and the code takes the width
  await expect(win.getByRole('region', { name: 'Circuit' })).toHaveCount(0);
  await expect(win.getByRole('button', { name: 'The board', exact: true })).toHaveAttribute('aria-pressed', 'false');
  const prompt = win.getByRole('textbox', { name: /Type for quiz\.py/ });
  await expect(win.locator('.sideconsole .prompt')).toContainText('Your name?', { timeout: 15_000 });
  await prompt.fill('sokha');
  await prompt.press('Enter');
  await expect(shell).toContainText('SOKHA! cpython', { timeout: 5000 });   // real Python 3, not MicroPython
  await expect(shell).toContainText('quiz.py ended. Its names are still here');
  const repl = win.getByRole('textbox', { name: /Python 3, in the program's names/ });
  await repl.fill('secret * 6');
  await repl.press('Enter');
  await expect(shell).toContainText('42');

  // main.py on the micro:bit: Python 3's >>> ends, the board's console is back, the heart shows
  await win.getByRole('tab', { name: /main\.py/ }).click();
  await expect(win.getByRole('region', { name: 'Circuit' })).toBeVisible();   // back for the micro:bit's file
  await win.getByRole('button', { name: /^Run main\.py$/ }).click();
  await expect(win.getByRole('log', { name: 'Console' })).toContainText('running main.py', { timeout: 10_000 });
  await expect(win.locator('[data-display="0909099999999990999000900"]')).toHaveCount(1, { timeout: 5000 });
  await expect(win.getByRole('note', { name: 'Python 3 is running' })).toHaveCount(0);
  await win.getByRole('button', { name: 'Stop' }).click();
});
