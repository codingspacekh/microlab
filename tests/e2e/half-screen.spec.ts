import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { _electron as electron, expect, test, type ElectronApplication, type Page } from '@playwright/test';
import { newProject as blank, writeMlab } from '../../src/lib/project';
import { newProject } from './new-project';

/** M16 (Rev 21, screens 40, 41, 41b): MicroLab on half a 1920 × 1080 screen, beside a browser — the window from
 *  900 × 600 (N-13, Q49), the narrow top bar and console tabs below 1280; and Recent, the list only (F-128, Q48). */
let app: ElectronApplication;
let home: string;

async function launch(): Promise<Page> {
  app = await electron.launch({ args: ['out/main/index.js'], env: { ...process.env, MICROLAB_USER_DATA: home } });
  const win = await app.firstWindow();
  await win.getByRole('heading', { name: 'Start something new' }).waitFor();
  return win;
}

/** The content as near `width` × `height` as the window allows; its real width back. */
async function size(win: Page, width: number, height: number): Promise<number> {
  const w = await app.evaluate(({ BrowserWindow }, [w, h]) => {
    const b = BrowserWindow.getAllWindows()[0]!;
    b.setContentSize(w!, h!);
    return b.getContentSize()[0]!;
  }, [width, height]);
  await win.waitForFunction((w) => window.innerWidth === w, w);
  await win.waitForTimeout(200);
  return w;
}

/** Each of the top bar's and the console head's controls whole and inside the window; the project on one line. */
async function topBar(win: Page) {
  return win.evaluate(() => {
    const W = window.innerWidth;
    const out: string[] = [];
    const inside = (sel: string, what: string) => {
      const e = document.querySelector(sel);
      if (!e) { out.push(`no ${what}`); return; }
      const r = e.getBoundingClientRect();
      if (r.width === 0 || r.left < 0 || r.right > W + 0.5) out.push(`${what} is cut off (${Math.round(r.left)} → ${Math.round(r.right)} in ${W})`);
    };
    inside('.topbar .brand', 'the logo');
    for (const t of document.querySelectorAll('.topbar .modes [role=tab]')) inside(`.topbar .modes [role=tab][aria-label="${t.getAttribute('aria-label')}"]`, `the ${t.getAttribute('aria-label')} tab`);
    inside('.topbar .runbox .btn.run, .topbar .runbox .btn.stop', 'Run');
    inside('.topbar .runbox > .btn.icon, .topbar .runbox .btn.stop', 'Stop');
    inside('.topbar .boardchip', 'the board chip');
    inside('.topbar .sendsplit', 'Send to board');
    const proj = document.querySelector('.topbar .proj');
    if (proj) {
      const b = proj.querySelector('b')!.getBoundingClientRect();
      const s = proj.querySelector('span:not(.unsaved)')!.getBoundingClientRect();
      if (b.width < 60) out.push(`the project's name is squeezed to ${Math.round(b.width)} px`);
      if (b.height > 22 || s.height > 22) out.push(`the project's name takes ${Math.round(b.height)} px, its board ${Math.round(s.height)} px: more than one line`);
    }
    const head = document.querySelector('.chead');
    if (head) {
      const h = head.getBoundingClientRect();
      for (const t of head.querySelectorAll('.ctab, .btn')) {
        const r = t.getBoundingClientRect();
        if (r.width > 0 && (r.right > h.right + 0.5 || r.left < h.left - 0.5)) out.push(`the console's “${t.textContent?.trim()}” is outside its bar`);
      }
    }
    if (document.documentElement.scrollWidth > W + 1) out.push(`the page scrolls sideways (${document.documentElement.scrollWidth} in ${W})`);
    return out;
  });
}

test.beforeEach(() => { home = mkdtempSync(join(tmpdir(), 'microlab-e2e-')); });
test.afterEach(async () => {
  await app?.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().forEach((w) => w.destroy())).catch(() => {});
  await app?.close();
  rmSync(home, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 });
});

test('N-13 Rev 21 (screen 40): the window goes down to 900 × 600 — at its smallest and at half a 1920 screen, Run, Stop and the board chip are whole, the project on one line', async () => {
  test.setTimeout(90_000);
  const win = await launch();
  const [minW, minH] = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.getMinimumSize());
  expect(minW).toBeLessThanOrEqual(900);
  expect(minH).toBeLessThanOrEqual(600);
  await newProject(win, 'New micro:bit project', 'A project with quite a long name for its class');
  await win.getByRole('tab', { name: /^Problems/ }).waitFor();
  for (const [w, h] of [[880, 560], [944, 1000], [1280, 720]] as const) {
    const real = await size(win, w, h);
    expect(await topBar(win), `at ${real} wide`).toEqual([]);
  }
  // below 1280 the modes are icons, named on hover; from 1280 up their names show, as before
  await size(win, 944, 1000);
  const workspace = win.getByRole('tab', { name: 'Workspace' });
  await expect(workspace).toHaveAttribute('title', 'Workspace');
  expect(await workspace.evaluate((e) => e.getBoundingClientRect().width)).toBeLessThan(48);
  await expect(win.getByRole('button', { name: 'About MicroLab' }).locator('b')).toBeHidden();
  await size(win, 1440, 900);
  expect(await workspace.evaluate((e) => e.getBoundingClientRect().width)).toBeGreaterThan(80);
  await expect(win.getByRole('button', { name: 'About MicroLab' }).locator('b')).toBeVisible();
});

test('F-128 (screens 41, 41b): a project taken off Recent, then the list cleared — still so after a restart; the projects\' files stay', async () => {
  const docs = join(home, 'Documents', 'MicroLab');
  mkdirSync(docs, { recursive: true });
  const recent = ['Blink', 'Night light', 'Radio'].map((name, i) => {
    const path = join(docs, `${name}.mlab`);
    writeFileSync(path, writeMlab(blank('microbit-v2')));
    return { path, name, board: 'microbit-v2', at: Date.now() - i * 60_000 };
  });
  writeFileSync(join(home, 'settings.json'), JSON.stringify({ recent }));
  let win = await launch();
  const list = () => win.getByRole('region', { name: 'Recent' });
  await expect(list().getByRole('listitem')).toHaveCount(3);
  await list().getByRole('listitem').filter({ hasText: 'Night light' }).hover();
  await list().getByRole('button', { name: 'Take Night light off the list' }).click();
  await expect(list().getByRole('listitem')).toHaveCount(2);
  await expect(list()).not.toContainText('Night light');
  await list().getByRole('button', { name: 'Clear list' }).click();
  const ask = list().getByRole('alertdialog', { name: 'Clear the Recent list?' });
  await expect(ask).toContainText('The 2 projects stay where they are on this computer');
  await ask.getByRole('button', { name: 'Clear list' }).click();
  await expect(list()).toContainText('The projects you make or open show here');
  await app.close();
  win = await launch();
  await expect(list()).toContainText('The projects you make or open show here');
  expect(recent.every((r) => existsSync(r.path))).toBe(true);
});
