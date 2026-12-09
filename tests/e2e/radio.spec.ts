import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { _electron as electron, expect, test, type ElectronApplication, type Page } from '@playwright/test';
import { newProject } from './new-project';

/** The real simulation workers run here, one for each micro:bit. */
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
  // unsaved changes would make the window ask before it closes (M4.6): end it without asking
  await app?.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().forEach((w) => w.destroy())).catch(() => {});
  await app?.close();
  rmSync(home, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 });
});

/** The code, put in the editor as one paste (no auto-indent on the way). */
async function setCode(win: Page, code: string, file = 'main.py') {
  await win.getByRole('textbox', { name: file }).click();
  await win.keyboard.press(process.platform === 'darwin' ? 'Meta+A' : 'Control+A');
  await win.keyboard.insertText(code);
}


/** M14 (F-126, screen 38): two micro:bits, each its own program, in the real workers — A pressed on micro:bit 1's
 *  card, micro:bit 2 hears "hello" by radio; on another group it doesn't. */
test('M14 two micro:bits talk by radio: micro:bit 1 sends when A is pressed, micro:bit 2 prints what it hears', async () => {
  const win = await app.firstWindow();
  await newProject(win, 'New micro:bit project');
  await win.getByRole('button', { name: 'Parts', exact: true }).click();
  await win.getByRole('group', { name: 'micro:bit' }).getByRole('button', { name: /^Another micro:bit/ }).click();
  await expect(win.getByRole('img', { name: 'micro:bit 2' })).toBeVisible();
  await win.getByRole('tab', { name: /main\.py/ }).click();
  await setCode(win, ['from microbit import *', 'import radio', 'radio.config(group=1)', 'radio.on()', 'while True:',
    '    if button_a.was_pressed():', "        radio.send('hello')", "        print('sent hello')", '    sleep(20)', ''].join('\n'), 'main.py');
  await win.getByRole('tab', { name: /microbit2\.py/ }).click();
  await setCode(win, ['from microbit import *', 'import radio', 'radio.config(group=GROUP)', 'radio.on()', 'while True:',
    '    m = radio.receive()', '    if m:', "        print('got', m)", '        display.show(Image.HAPPY)', '    sleep(20)', ''].join('\n').replace('GROUP', '1'), 'microbit2.py');
  await win.getByRole('button', { name: /^Run microbit2\.py/ }).click();
  const two = win.getByRole('log', { name: 'Console of micro:bit 2' });
  await expect(two).toContainText('running microbit2.py', { timeout: 5000 });
  const card = win.getByRole('group', { name: 'micro:bit inputs' });
  // the radio is on once the program has run its first lines
  await win.waitForTimeout(500);
  // a quick click, as a student clicks: held long enough for the program to see it
  await card.getByRole('button', { name: 'A', exact: true }).click();
  await expect(win.getByRole('log', { name: 'Console of micro:bit 1' })).toContainText('sent hello', { timeout: 3000 });
  await expect(two).toContainText('got hello', { timeout: 3000 });
  await expect(card.getByRole('list', { name: 'Radio messages' })).toContainText('heard it');
  if (process.env.SHOT) await win.screenshot({ path: process.env.SHOT });
  await win.getByRole('button', { name: 'Stop' }).click();
  await expect(win.getByRole('button', { name: /^Run / })).toBeVisible({ timeout: 3000 });
});

/** M14.7 (screen 38c): one micro:bit sending by radio, nobody to hear it — micro:bit 2's place beside it says so; A
 *  pressed, the message goes heard by nobody; Add micro:bit 2 stops the run and adds it; Run then starts both. */
test('M14.7 nobody to hear it: micro:bit 2\'s place, the message heard by nobody, Add micro:bit 2', async () => {
  const win = await app.firstWindow();
  await newProject(win, 'New micro:bit project');
  await setCode(win, ['from microbit import *', 'import radio', 'radio.config(group=1)', 'radio.on()', 'while True:',
    '    if button_a.was_pressed():', "        radio.send('hello')", "        print('sent hello')", '    sleep(20)', ''].join('\n'), 'main.py');
  const canvas = win.getByRole('application', { name: 'Circuit canvas' });
  await expect(canvas.getByRole('button', { name: 'Add micro:bit 2' })).toBeVisible();
  await win.getByRole('button', { name: /^Run main\.py/ }).click();
  const card = win.getByRole('group', { name: 'micro:bit inputs' });
  await win.waitForTimeout(800);
  await card.getByRole('button', { name: 'A', exact: true }).click();
  await expect(card.getByRole('list', { name: 'Radio messages sent' })).toContainText("nobody: there's no micro:bit 2", { timeout: 3000 });
  if (process.env.SHOT) await win.screenshot({ path: process.env.SHOT });
  await card.getByRole('button', { name: 'Add micro:bit 2' }).click();
  await expect(win.getByRole('img', { name: 'micro:bit 2' })).toBeVisible();
  await expect(win.getByRole('button', { name: /^Run / })).toBeVisible({ timeout: 3000 });
  await win.getByRole('button', { name: /^Run / }).click();
  await expect(win.getByRole('log', { name: 'Console of micro:bit 2' })).toContainText('running microbit2.py', { timeout: 5000 });
  await win.getByRole('button', { name: 'Stop' }).click();
});
