import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { basename, dirname, extname, join, resolve, sep } from 'node:path';
import { app, BrowserWindow, clipboard, dialog, ipcMain, Menu, net, protocol, session, shell } from 'electron';
import { APP_SCHEME, APP_URL, isolationHeaders, resolveAppPath, responseHeaders } from './app-protocol';
import { existsSync, mkdirSync, watch, writeFileSync, type FSWatcher } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { userInfo } from 'node:os';
import { SerialPort } from 'serialport';
import { backupFolder, Boards } from './board-check';
import { copyToDrive, drivePath, listVolumesWindows } from './drives';
import { installMicroPython, type Firmware } from './firmware';
import { BoardWatcher, listUsbWindows, listVolumes } from './board-watcher';
import { whoHolds } from './port-holder';
import { openSerial, type SerialLink } from './serial-link';
import { openProjectFile, saveProjectFile } from './project-files';
import { openPyFile, saveTextFile } from './python3/files';
import { insideProject, newBoardProjectPath, newEntry, newPythonProject, projectOf, projectTree, renameEntry, textFile } from './projects';
import { findPython, findRunner, startPython, type PythonSession } from './python3/session';
import { removeRunFolder, runFolderPath, tidyPaths, writeRunFolder } from './python3/run-folder';
import { Assistant, findAssist, findTools, type Place } from './python3/assist';
import { installLibrary, listLibraries, lookUp, removeLibrary } from './python3/libraries';
import { Recent, Recovery } from './recent';
import { menuTemplate, WEBSITE, type MenuAction } from './menu';
import { mlabIn, OpenWaiting } from './open-file';
import { selfCheck } from './self-check';
import { autoUpdaterOf, setUpUpdates } from './update-setup';
import type { Updates } from './updates';
import { SettingsStore } from './settings';
import pkg from '../../package.json';
import type { ProjectDoc } from '@lib/project';
import { FakeBoard, type ConsoleAction, type ConsoleKind, type FakePreset, type SendRequest } from '@lib/repl';
import { DRIVER_PAGES, parsePnp, type BoardKind, type Detection, type FoundBoard, type PortInfo } from '@lib/usb';

/** "macOS 26.0", "Windows 10.0.26100": the system, as a teacher would say it. (The version is package.json's, built
 *  in: app.getVersion() is Electron's own when the app is started as `electron out/main/index.js`.) */
function systemName(): string {
  const os = { darwin: 'macOS', win32: 'Windows', linux: 'Linux' }[process.platform as string] ?? process.platform;
  return `${os} ${process.getSystemVersion()}`;
}

const here = fileURLToPath(new URL('.', import.meta.url));
const rendererDir = join(here, '../renderer');

// Tests and spikes get their own settings folder, so they never touch a student's own.
if (process.env.MICROLAB_USER_DATA) app.setPath('userData', process.env.MICROLAB_USER_DATA);
// the tests' own Documents too (M12 Rev 11): projects made in a test never reach the computer's real Documents
if (process.env.MICROLAB_USER_DATA) app.setPath('documents', join(process.env.MICROLAB_USER_DATA, 'Documents'));

// E2E runs hidden (the teacher's request, 2026-11-06): the window is never shown, the app has no Dock icon and never
// takes focus from what the teacher is doing; its page still lays out, draws and runs timers at full speed. Nor is it
// heard (M6.2): a buzzer's sound plays on a muted output.
const HIDDEN = process.env.MICROLAB_HIDDEN === '1';
if (HIDDEN) {
  app.dock?.hide();
  app.commandLine.appendSwitch('mute-audio');
  // Windows: a window never shown gets no mouse (the tests' drags hung), and one beyond the screens' edge comes out a
  // wrong size (its borders reckoned for no screen) — measured on the CI runner, 2026-11-09. There it is shown on the
  // screen but unseen: fully transparent, clicks passing through it, never focused, not on the taskbar — and not taken
  // for one hidden behind other windows
  if (process.platform === 'win32') app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');
}

protocol.registerSchemesAsPrivileged([
  { scheme: APP_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
]);

function serveAppFiles(): void {
  protocol.handle(APP_SCHEME, async (request) => {
    const file = resolveAppPath(rendererDir, request.url);
    if (!file) return new Response('Not found', { status: 404 });
    try {
      return new Response(await readFile(file), { headers: responseHeaders(file) });
    } catch {
      return new Response('Not found', { status: 404, headers: { ...isolationHeaders } });
    }
  });
}

/** Windows with unsaved changes, and windows the student agreed to close anyway (by webContents id). */
const dirty = new Map<number, boolean>();
const closing = new Set<number>();

function createWindow(): void {
  const win = new BrowserWindow({
    title: 'MicroLab',
    width: 1440,
    height: 900,
    // M16 (Rev 21, Q49): half a 1920 × 1080 screen, beside a browser (was 1280 × 720)
    minWidth: 900,
    minHeight: 600,
    show: false,
    // (a shown window is kept no bigger than its screen, so the CI runner is given a 1920 × 1080 one)
    ...(HIDDEN && process.platform === 'win32' ? { x: 0, y: 0, skipTaskbar: true, focusable: false } : {}),
    // the app icon while developing (M11, F-107); the installed app has its own in its bundle
    ...(!app.isPackaged && process.platform !== 'darwin' ? { icon: DEV_ICON } : {}),
    backgroundColor: '#f4f6f8',
    webPreferences: {
      preload: join(here, '../preload/index.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      // the version and the system, for the window (the helper's report): a sandboxed preload can't ask for them
      additionalArguments: [`--microlab-version=${pkg.version}`, `--microlab-system=${systemName()}`],
      ...(HIDDEN ? { backgroundThrottling: false } : {}),
    },
  });
  if (!HIDDEN) win.once('ready-to-show', () => win.show());
  else if (process.platform === 'win32') {
    win.once('ready-to-show', () => {
      win.setOpacity(0);
      win.setIgnoreMouseEvents(true);
      win.showInactive();
    });
  }
  // unsaved changes: the window asks the student first (M4.6), then closes itself through app:close
  win.on('close', (e) => {
    if (!dirty.get(win.webContents.id) || closing.has(win.webContents.id)) return;
    e.preventDefault();
    win.webContents.send('app:close-request');
  });
  const devUrl = process.env.ELECTRON_RENDERER_URL;
  void win.loadURL(devUrl ?? APP_URL);
}

/** The MicroPython firmware Install MicroPython copies to a board (F-52): in the installed app's resources, else the source tree's. */
const firmwareFolder = () => (app.isPackaged ? join(process.resourcesPath, 'firmware') : join(here, '../../library/firmware'));

/** About ▸ Licences (N-11): in the installed app's resources; while developing, what `npm run licences` last wrote. */
const licencesFile = () => (app.isPackaged ? join(process.resourcesPath, 'THIRD_PARTY_LICENSES.txt') : join(here, '../../build-info/THIRD_PARTY_LICENSES.txt'));

/** M11: the packaged app checks itself (MICROLAB_SELF_CHECK, from scripts/package.ts): what it found, then it quits. */
async function runSelfCheck(report: string): Promise<void> {
  const r = await selfCheck({
    python: findPython(), runner: findRunner(), assist: findAssist(), tools: findTools(), renderer: rendererDir, firmware: firmwareFolder(), licences: licencesFile(),
    updatesFile: join(process.resourcesPath ?? '', 'updates.json'),
    runPython: (exe) => new Promise((done, fail) => {
      execFile(exe, ['-I', '-c', 'import sys; print(sys.version.split()[0])'], { timeout: 30_000, windowsHide: true }, (err, out) => (err ? fail(err) : done(out)));
    }),
    loadUpdater: async () => autoUpdaterOf(await import('electron-updater')),
  });
  writeFileSync(report, `${JSON.stringify(r, null, 2)}\n`);
  app.exit(r.ok ? 0 : 1);
}

/** The app icon while developing (build/icon.png, made by `npm run icon`). */
const DEV_ICON = join(app.getAppPath(), 'build', 'icon.png');

// A .mlab double-clicked (src/main/open-file.ts): kept until the window takes it — on start, or when told.
const firstWindow = () => BrowserWindow.getAllWindows()[0];
const toFrontNow = () => {
  const win = firstWindow();
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
};
const waiting = new OpenWaiting(() => firstWindow()?.webContents.send('app:open-file'));
// One MicroLab: a second one (Windows: a .mlab double-clicked while MicroLab is open) hands its file to this one and
// goes. The installed app only: the dev app runs beside it, and each test has its own.
if (app.isPackaged && !HIDDEN && !app.requestSingleInstanceLock()) app.exit(0);
app.on('second-instance', (_e, argv) => {
  toFrontNow();
  waiting.offer(mlabIn(argv, existsSync));
});
// a Mac: sent for the file MicroLab is opened with (even before it is ready) and for each one after
app.on('open-file', (e, path) => {
  e.preventDefault();
  waiting.offer(path);
  if (!app.isReady()) return;
  if (firstWindow()) toFrontNow();
  else createWindow();   // the window takes it as it starts
});
waiting.offer(mlabIn(process.argv, existsSync));

app.whenReady().then(() => {
  // the app menu (M11, Rev 13): About MicroLab and Check for Updates… for the window in front; the View menu's zoom
  const toFront = (action: MenuAction) => (BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0])?.webContents.send('app:menu', action);
  Menu.setApplicationMenu(Menu.buildFromTemplate(menuTemplate({ mac: process.platform === 'darwin', dev: !app.isPackaged, send: toFront, website: () => void shell.openExternal(WEBSITE) })));
  if (!app.isPackaged && process.platform === 'darwin' && existsSync(DEV_ICON)) app.dock?.setIcon(DEV_ICON);
  serveAppFiles();
  const settings = new SettingsStore(join(app.getPath('userData'), 'settings.json'));
  // recent projects (F-05) and the recovery copy (F-03, M5.7)
  const recent = new Recent(settings, app.getPath('home'));
  const recovery = new Recovery(join(app.getPath('userData'), 'recovery'));
  const remember = <T extends { ok: boolean }>(r: T, board: string): T => {
    if (r.ok) { const k = r as unknown as { path: string; name: string }; recent.add({ path: k.path, name: k.name, board }); }
    return r;
  };
  const opened = async (path: string) => {
    const r = await openProjectFile(path);
    return r.ok ? remember(r, r.doc.project.board) : r;
  };
  ipcMain.handle('project:recent', () => recent.list());
  ipcMain.handle('project:open-path', (_e, path: string) => opened(path));
  ipcMain.handle('project:forget', (_e, path: string) => recent.forget(path));
  ipcMain.handle('project:clear-recent', () => recent.clear());
  // Show the project in Explorer / Finder: a board project is its .mlab, so only a .mlab that is there is shown
  ipcMain.handle('project:reveal', (_e, path: string) => {
    if (typeof path === 'string' && path.toLowerCase().endsWith('.mlab') && existsSync(path)) shell.showItemInFolder(path);
  });
  ipcMain.handle('recovery:get', () => recovery.get());
  ipcMain.handle('recovery:write', (_e, doc: ProjectDoc, about: { name: string; path?: string }) => recovery.write(doc, about));
  ipcMain.handle('recovery:clear', () => recovery.clear());
  ipcMain.handle('settings:get', (_e, key: string) => settings.get(key));
  ipcMain.handle('settings:set', (_e, key: string, value: unknown) => settings.set(key, value));
  ipcMain.on('app:dirty', (e, value: boolean) => { dirty.set(e.sender.id, value); });
  ipcMain.handle('app:close', (e) => {
    closing.add(e.sender.id);
    BrowserWindow.fromWebContents(e.sender)?.close();
  });
  ipcMain.handle('project:save', async (e, doc: ProjectDoc, opts: { path?: string; name: string }) => {
    let path = opts.path;
    if (!path) {
      const folder = join(app.getPath('documents'), 'MicroLab');
      mkdirSync(folder, { recursive: true });
      const win = BrowserWindow.fromWebContents(e.sender);
      const options = { title: 'Save the project', defaultPath: join(folder, `${opts.name}.mlab`), filters: [{ name: 'MicroLab project', extensions: ['mlab'] }] };
      const r = win ? await dialog.showSaveDialog(win, options) : await dialog.showSaveDialog(options);
      if (r.canceled || !r.filePath) return { ok: false, canceled: true };
      path = r.filePath;
    }
    return remember(await saveProjectFile(path, doc), doc.project.board);
  });
  ipcMain.handle('project:open', async (e) => {
    const win = BrowserWindow.fromWebContents(e.sender);
    const options = { title: 'Open a project', filters: [{ name: 'MicroLab project', extensions: ['mlab'] }], properties: ['openFile' as const] };
    const r = win ? await dialog.showOpenDialog(win, options) : await dialog.showOpenDialog(options);
    const path = r.filePaths[0];
    return r.canceled || !path ? { ok: false, canceled: true } : opened(path);
  });
  // Projects as folders (M12 Rev 11, F-100, F-101; screens 31e, 31b): a new project asks its name and place first;
  // a Python project is a folder, its tree beside the editor. A window may touch only the project it opened.
  const projectHome = () => {
    const folder = join(app.getPath('documents'), 'MicroLab');
    mkdirSync(folder, { recursive: true });
    return folder;
  };
  const roots = new Map<number, string>();
  const watchers = new Map<number, FSWatcher>();
  const own = (e: Electron.IpcMainInvokeEvent, root: string) => roots.get(e.sender.id) === root;
  /** The project a window now has: watched, so files changed outside MicroLab show at once (debounced). */
  const useProject = (sender: Electron.WebContents, root: string) => {
    roots.set(sender.id, root);
    watchers.get(sender.id)?.close();
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const w = watch(root, { recursive: true }, () => {
        clearTimeout(timer);
        timer = setTimeout(() => { if (!sender.isDestroyed()) sender.send('projects:changed', root); }, 150);
      });
      w.on('error', () => w.close());
      watchers.set(sender.id, w);
    } catch { /* a folder that can't be watched: the tree is read again after each change made here */ }
    sender.once('destroyed', () => { watchers.get(sender.id)?.close(); watchers.delete(sender.id); roots.delete(sender.id); });
  };
  /** A Python project opened (a folder, or a .py file's folder) for a window: its root, name, and the file to show. */
  const openPython = async (sender: Electron.WebContents, path: string) => {
    const p = projectOf(path);
    if (!existsSync(p.root)) return { ok: false as const, message: `“${basename(p.root)}” isn't there any more.` };
    useProject(sender, p.root);
    recent.add({ path: p.root, name: basename(p.root), board: 'python3' });
    const file = p.file && textFile(p.file) ? await openPyFile(p.file) : undefined;
    return { ok: true as const, root: p.root, name: basename(p.root), ...(file?.ok ? { file: { path: file.path, text: file.text } } : {}) };
  };
  ipcMain.handle('projects:home', () => projectHome());
  ipcMain.handle('projects:choose', async (e, from: string) => {
    const win = BrowserWindow.fromWebContents(e.sender);
    const options = { title: 'Where the project goes', defaultPath: from || projectHome(), buttonLabel: 'Choose', properties: ['openDirectory' as const, 'createDirectory' as const, 'promptToCreate' as const] };
    const r = win ? await dialog.showOpenDialog(win, options) : await dialog.showOpenDialog(options);
    return r.canceled ? null : r.filePaths[0] ?? null;
  });
  ipcMain.handle('projects:new-python', async (e, location: string, name: string) => {
    const r = newPythonProject(location, name);
    return r.ok ? openPython(e.sender, r.root) : r;
  });
  ipcMain.handle('projects:new-board', async (_e, location: string, name: string, doc: ProjectDoc) => {
    const where = newBoardProjectPath(location, name);
    if (!where.ok) return where;
    mkdirSync(location, { recursive: true });
    return remember(await saveProjectFile(where.path, doc), doc.project.board);
  });
  ipcMain.handle('projects:open-python', (e, path: string) => openPython(e.sender, path));
  ipcMain.handle('projects:tree', (e, root: string) => (own(e, root) ? projectTree(root) : []));
  ipcMain.handle('projects:new-entry', (e, root: string, rel: string, kind: 'file' | 'folder') => (own(e, root) ? newEntry(root, rel, kind) : { ok: false, message: 'Not this window\'s project.' }));
  ipcMain.handle('projects:rename', (e, root: string, from: string, to: string) => (own(e, root) ? renameEntry(root, from, to) : { ok: false, message: 'Not this window\'s project.' }));
  ipcMain.handle('projects:trash', async (e, root: string, rel: string) => {
    const full = own(e, root) ? insideProject(root, rel) : null;
    if (!full) return { ok: false, message: 'Not this window\'s project.' };
    try { await shell.trashItem(full); return { ok: true }; } catch (err) { return { ok: false, message: `“${basename(rel)}” couldn't be deleted: ${(err as Error).message}` }; }
  });
  ipcMain.handle('projects:reveal', (e, root: string, rel: string) => {
    const full = rel ? insideProject(root, rel) : root;
    if (own(e, root) && full) shell.showItemInFolder(full);
  });
  ipcMain.handle('projects:read', async (e, root: string, rel: string) => {
    const full = own(e, root) ? insideProject(root, rel) : null;
    if (!full) return { ok: false, message: 'Not this window\'s project.' };
    if (!textFile(full)) return { ok: false, message: `“${basename(rel)}” isn't a text file: open it with the computer's own app (right-click → Show in ${process.platform === 'darwin' ? 'Finder' : 'Explorer'}).` };
    return openPyFile(full);
  });
  /** The right-click menu on a file or folder in the tree: the computer's own; the item chosen, or null. */
  ipcMain.handle('projects:context', (e, items: { id: string; label: string }[]) => new Promise<string | null>((done) => {
    let chosen: string | null = null;
    const menu = Menu.buildFromTemplate(items.map((i) => (i.id === '-' ? { type: 'separator' as const } : { label: i.label, click: () => { chosen = i.id; } })));
    const win = BrowserWindow.fromWebContents(e.sender);
    menu.popup({ ...(win ? { window: win } : {}), callback: () => setTimeout(() => done(chosen), 0) });
  }));
  // a file of the project saved (to its path); Save as asks where, starting in its project's folder
  ipcMain.handle('py:save', async (e, text: string, opts: { path?: string; name: string; from?: string }) => {
    let path = opts.path;
    if (!path) {
      const win = BrowserWindow.fromWebContents(e.sender);
      const options = { title: 'Save as', defaultPath: join(opts.from ?? roots.get(e.sender.id) ?? projectHome(), opts.name) };
      const r = win ? await dialog.showSaveDialog(win, options) : await dialog.showSaveDialog(options);
      if (r.canceled || !r.filePath) return { ok: false, canceled: true };
      path = extname(r.filePath) ? r.filePath : `${r.filePath}.py`;
    }
    return saveTextFile(path, text);
  });
  // Open a project… on the Start page: a .mlab, a Python project's folder (macOS), or a .py file — its folder (screen 31)
  ipcMain.handle('file:open', async (e) => {
    const win = BrowserWindow.fromWebContents(e.sender);
    const options = {
      title: 'Open a project',
      defaultPath: projectHome(),
      filters: [{ name: 'MicroLab project or Python file', extensions: ['mlab', 'py'] }],
      properties: process.platform === 'darwin' ? ['openFile' as const, 'openDirectory' as const] : ['openFile' as const],
    };
    const r = win ? await dialog.showOpenDialog(win, options) : await dialog.showOpenDialog(options);
    const path = r.filePaths[0];
    if (r.canceled || !path) return { ok: false, canceled: true };
    return path.toLowerCase().endsWith('.mlab') ? { kind: 'mlab', ...(await opened(path)) } : { kind: 'py', ...(await openPython(e.sender, path)) };
  });
  const pySessions = new Map<number, PythonSession>();
  const pyLibs = join(app.getPath('userData'), 'python', 'site-packages');
  ipcMain.handle('py:run', (e, code: string, file: string) => {
    const id = e.sender.id;
    pySessions.get(id)?.kill();
    const s = startPython({ python: findPython(), libs: pyLibs });
    pySessions.set(id, s);
    const sender = e.sender;
    s.on((ev) => {
      // only the window's current session speaks: a run replaced by a new one (Restart) is ended quietly
      if (pySessions.get(id) !== s) return;
      if (!sender.isDestroyed()) sender.send('py:event', ev);
      if ('exit' in ev) pySessions.delete(id);
    });
    // the file's own folder (in its project)
    const cwd = /[\\/]/.test(file) ? dirname(file) : roots.get(id) ?? projectHome();
    s.run({ code, file, cwd });
    sender.once('destroyed', () => s.kill());
    return s.ready.then((v) => ({ ok: true, version: v }), (err: Error) => ({ ok: false, message: err.message }));
  });
  ipcMain.handle('py:line', (e, text: string) => pySessions.get(e.sender.id)?.line(text));
  ipcMain.handle('py:interrupt', (e) => pySessions.get(e.sender.id)?.interrupt());
  ipcMain.handle('py:stop', async (e) => { await pySessions.get(e.sender.id)?.stop(); });
  // Tab at >>> (F-92): the program's names, from its own session
  ipcMain.handle('py:shell-complete', (e, text: string) => pySessions.get(e.sender.id)?.complete(text) ?? []);
  // M15 (F-127, architecture §2.13): a micro:bit project's file run with Python 3 — in a copy of the project's files
  // (a folder of MicroLab's own, emptied first, removed after: nothing it writes is kept, Q45), in a session of its own
  // beside the Python 3 screen's, so neither stops the other's program; its paths as the student knows the files
  const boardPy = new Map<number, PythonSession>();
  const ended = (s: PythonSession) => new Promise<void>((done) => {
    if (!s.alive) { done(); return; }
    const off = s.on((ev) => { if ('exit' in ev) { off(); done(); } });
    s.kill();
  });
  const dropFolder = (folder: string) => { void removeRunFolder(folder).catch(() => {}); };
  ipcMain.handle('pyb:run', async (e, files: Record<string, string | Uint8Array>, entry: string) => {
    const id = e.sender.id;
    const sender = e.sender;
    const before = boardPy.get(id);
    boardPy.delete(id);
    if (before) await ended(before);   // its folder is the same one: never emptied under a program still in it
    const code = files[entry];
    if (typeof code !== 'string') return { ok: false, message: `There is no ${entry} in the project.` };
    const folder = runFolderPath(app.getPath('temp'), id);
    try {
      await writeRunFolder(folder, files);
    } catch (err) {
      return { ok: false, message: (err as Error).message };
    }
    const s = startPython({ python: findPython(), libs: pyLibs });
    boardPy.set(id, s);
    s.on((raw) => {
      if (boardPy.get(id) !== s) return;
      const ev = tidyPaths(raw, folder);
      if (!sender.isDestroyed()) sender.send('pyb:event', ev);
      if ('exit' in ev) { boardPy.delete(id); dropFolder(folder); }
    });
    s.run({ code, file: entry, cwd: folder });
    sender.once('destroyed', () => { if (boardPy.get(id) === s) { s.kill(); dropFolder(folder); } });
    return s.ready.then((v) => ({ ok: true, version: v }), (err: Error) => ({ ok: false, message: err.message }));
  });
  ipcMain.handle('pyb:line', (e, text: string) => boardPy.get(e.sender.id)?.line(text));
  ipcMain.handle('pyb:interrupt', (e) => boardPy.get(e.sender.id)?.interrupt());
  ipcMain.handle('pyb:stop', async (e) => { await boardPy.get(e.sender.id)?.stop(); });
  ipcMain.handle('pyb:shell-complete', (e, text: string) => boardPy.get(e.sender.id)?.complete(text) ?? []);
  // help while typing (F-97): Jedi in a process of its own, shared by the windows, started when first asked
  const assistant = new Assistant({ python: findPython(), tools: findTools(), libs: pyLibs });
  ipcMain.handle('py:complete', (_e, at: Place) => assistant.complete(at));
  ipcMain.handle('py:signature', (_e, at: Place) => assistant.signature(at));
  app.on('before-quit', () => { for (const s of pySessions.values()) s.kill(); assistant.dispose(); });
  // Libraries (M12, F-95, screen 31d): MicroLab's own folder; one install at a time, what pip says sent as it comes
  let pipBusy = false;
  const install = async (sender: Electron.WebContents, what: string) => {
    if (pipBusy) return { ok: false, message: 'A library is being installed: wait for it to finish.' };
    pipBusy = true;
    try {
      return await installLibrary({ python: findPython(), libs: pyLibs, what, onOutput: (t) => { if (!sender.isDestroyed()) sender.send('py:libs-output', t); } });
    } finally { pipBusy = false; assistant.dispose(); }   // Jedi reads the folder again: the new library completes
  };
  ipcMain.handle('py:libs-list', () => listLibraries(pyLibs));
  ipcMain.handle('py:libs-lookup', (_e, name: string) => lookUp(name));
  ipcMain.handle('py:libs-install', (e, name: string) => install(e.sender, name));
  ipcMain.handle('py:libs-install-file', async (e) => {
    const win = BrowserWindow.fromWebContents(e.sender);
    const options = { title: 'Install a library from a .whl file', filters: [{ name: 'Python library (wheel)', extensions: ['whl'] }], properties: ['openFile' as const] };
    const r = win ? await dialog.showOpenDialog(win, options) : await dialog.showOpenDialog(options);
    const path = r.filePaths[0];
    return r.canceled || !path ? { ok: false, canceled: true } : install(e.sender, path);
  });
  ipcMain.handle('py:libs-remove', (_e, name: string) => { assistant.dispose(); return removeLibrary(pyLibs, name); });
  // Real boards (F-55): the USB ports, looked at about once a second; every window is told what changed.
  const user = userInfo().username;
  // Windows' drives come from PowerShell (slow): read at most every 3 s
  let winVol: { at: number; list: Promise<{ name: string; path: string }[]> } | undefined;
  const winVolumes = () => {
    if (!winVol || Date.now() - winVol.at > 3000) winVol = { at: Date.now(), list: listVolumesWindows() };
    return winVol.list;
  };
  // Tests (and demos) can stand in for USB with a port-list file, rewritten to "plug" a board (tests/fixtures/usb);
  // its boards are FakeBoards, answering as its "answers" say (a preset, "silent", "busy" or "gone").
  const fake = process.env.MICROLAB_FAKE_USB;
  type FakeUsb = { ports: PortInfo[]; volumes: string[]; platform: string; answers?: Record<string, string>; holder?: string; pnp?: string };
  const fromFile = async () => JSON.parse(await readFile(fake!, 'utf8')) as FakeUsb;
  // anything waiting for USB to change (installing MicroPython: the drive going, the board coming back)
  const waiters = new Set<() => void>();
  const send = (now: Detection, changes: { plugged: FoundBoard[]; unplugged: FoundBoard[] }) => {
    for (const w of BrowserWindow.getAllWindows()) w.webContents.send('boards:changed', now, changes);
    for (const w of [...waiters]) w();
  };
  const boardsNow = (): Detection => ({ ...watcher.current, checks: checker.checks, consoles: checker.consoles });
  // a board's console output, gathered and sent at most every 40 ms (a program printing in a loop can't flood the window)
  let pending: Record<string, { text: string; kind: ConsoleKind }[]> = {};
  let flush: ReturnType<typeof setTimeout> | undefined;
  const consoleOut = (id: string, text: string, kind: ConsoleKind) => {
    const list = (pending[id] ??= []);
    const last = list.at(-1);
    if (last && last.kind === kind) last.text += text;
    else list.push({ text, kind });
    flush ??= setTimeout(() => {
      const out = pending;
      pending = {};
      flush = undefined;
      for (const w of BrowserWindow.getAllWindows()) for (const [bid, chunks] of Object.entries(out)) w.webContents.send('boards:console', bid, chunks);
    }, 40);
  };
  /** The little Python a fake board answers (e2e): print("…"), a sum, and a loop that runs until stopped. */
  const fakeExec = (code: string) => {
    if (/while True/.test(code)) return undefined;
    let out = '';
    for (const line of code.split('\n')) {
      const p = /^\s*print\((['"])(.*)\1\)\s*$/.exec(line);
      const sum = /^\s*(\d+)\s*([-+*])\s*(\d+)\s*$/.exec(line);
      if (p) out += `${p[2]}\r\n`;
      else if (sum) out += `${sum[2] === '+' ? +sum[1]! + +sum[3]! : sum[2] === '-' ? +sum[1]! - +sum[3]! : +sum[1]! * +sum[3]!}\r\n`;
      else if (line.trim() && !/^\s*(#|from |import )/.test(line)) return { out, err: `Traceback (most recent call last):\r\n  File "<stdin>", line 1, in <module>\r\nNameError: the fake board runs only print() and sums\r\n` };
    }
    return { out };
  };
  const fakes = new Map<string, FakeBoard>();   // a fake board keeps its files between opens, as a real one
  const fakeOpen = async (port: string): Promise<SerialLink> => {
    const answer = (await fromFile()).answers?.[port];
    if (answer === 'busy') throw new Error('Error Resource temporarily unavailable Cannot lock port');
    if (answer === 'gone') throw new Error(`Error: No such file or directory, cannot open ${port}`);
    const kind = watcher.current.boards.find((b) => b.port === port)?.kind;
    const preset = (answer && answer !== 'silent' ? answer : ({ pico: 'pico-w', microbit: 'microbit-v2', esp32: 'esp32' } satisfies Record<BoardKind, FakePreset>)[kind ?? 'pico']) as FakePreset;
    const key = `${port} ${preset} ${answer ?? ''}`;
    const b = fakes.get(key) ?? new FakeBoard({ preset, program: {}, silent: answer === 'silent', exec: fakeExec });
    fakes.set(key, b);
    b.replug();
    return { write: (d) => b.write(d), onData: (l) => b.onData(l), onClose: (l) => b.onClose(l), close: async () => {} };
  };
  // Send to board keeps the board's old main.py (F-50, screen 08): Documents/MicroLab/Board backups/<board> <time>/
  const keepOld = async (folder: string, path: string, data: Uint8Array): Promise<string> => {
    // (with fake USB — the tests — in the test's own folder, never the user's Documents)
    const dir = join(app.getPath(fake ? 'userData' : 'documents'), 'MicroLab', 'Board backups', folder);
    const target = resolve(dir, path);
    // the name comes from the board: it must stay inside the backup folder
    if (!target.startsWith(dir + sep)) throw new Error(`Not kept: “${path}” is not a file name MicroLab can keep`);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, data);
    return dir;
  };
  const checker = new Boards(
    fake
      ? { open: fakeOpen, whoHolds: async () => (await fromFile()).holder, keepOld }
      : { open: (port) => openSerial(port), whoHolds: (port) => whoHolds(port, process.platform), keepOld },
    () => send(boardsNow(), { plugged: [], unplugged: [] }),
    { output: consoleOut, sessions: () => send(boardsNow(), { plugged: [], unplugged: [] }) },
  );
  const watcher = new BoardWatcher(
    fake
      ? {
          listPorts: async () => (await fromFile()).ports, listVolumes: async () => (await fromFile()).volumes, platform: 'darwin',
          listUsb: async () => parsePnp((await fromFile()).pnp ?? ''),
        }
      : {
          listPorts: () => SerialPort.list(), platform: process.platform,
          listVolumes: async () => (process.platform === 'win32' ? (await winVolumes()).map((v) => v.name) : listVolumes(process.platform, user)),
          ...(process.platform === 'win32' ? { listUsb: () => listUsbWindows() } : {}),
        },
    (now, changes, first) => {
      checker.forget(changes.unplugged.map((b) => b.id));
      send(boardsNow(), changes);
      // A board plugged in has just restarted: asking it now interrupts nothing (R10). Boards already there when
      // MicroLab starts are asked only when the student says so (the chip's card), or when MicroLab sends to them.
      if (!first) for (const b of changes.plugged) void checker.check(b);
    },
  );
  watcher.start();
  ipcMain.handle('boards:get', () => boardsNow());

  // Installing MicroPython (F-52, screen 14b): the firmware shipped in library/firmware, copied to the board's drive
  // the installed app's copy is in its resources (M11: library/ isn't packaged — the M10 gate's open item)
  const firmwareDir = process.env.MICROLAB_FIRMWARE_DIR ?? firmwareFolder();
  const firmwareOf = async (kind: 'pico' | 'microbit'): Promise<Firmware> => {
    const all = JSON.parse(await readFile(join(firmwareDir, 'firmware.json'), 'utf8')) as Record<string, { file: string; size: number; drive: string; version: string }>;
    const f = all[kind === 'pico' ? 'pico-w' : 'microbit-v2']!;
    return { file: join(firmwareDir, f.file), name: f.file, size: f.size, drive: f.drive, version: f.version };
  };
  const waitFor = <T,>(pick: (d: Detection) => T | undefined, ms: number, signal?: AbortSignal) => new Promise<T>((ok, fail) => {
    const done = () => { waiters.delete(look); clearTimeout(timer); clearInterval(poll); signal?.removeEventListener('abort', stop); };
    const look = () => { const v = pick(boardsNow()); if (v !== undefined) { done(); ok(v); } };
    const stop = () => { done(); fail(new Error('aborted')); };
    const timer = setTimeout(() => { done(); fail(new Error('timed out')); }, ms);
    const poll = setInterval(look, 250);
    signal?.addEventListener('abort', stop);
    waiters.add(look);
    look();
  });
  let installing: AbortController | undefined;
  ipcMain.handle('boards:install', async (e, kind: 'pico' | 'microbit') => {
    installing?.abort();
    const ac = new AbortController();
    installing = ac;
    const fw = await firmwareOf(kind);
    const keepFolder = backupFolder('micro-bit', new Date());
    const res = await installMicroPython(kind, fw, {
      now: boardsNow,
      waitFor,
      drivePath: (name) => (fake ? Promise.resolve(join(dirname(fake), 'volumes', name)) : drivePath(name, process.platform, user, winVolumes)),
      copy: copyToDrive,
      bootloader: (b) => checker.bootloader(b),
      check: (b) => checker.check(b),
      readAll: (b) => checker.readAll(b),
      keep: async (files) => { let dir = ''; for (const [p, data] of Object.entries(files)) dir = await keepOld(keepFolder, p, data); return dir; },
      restore: async (b, files) => {
        const r = await checker.copyToBoard(b, files, false);
        if (!r.ok) throw new Error(r.message);
        return r.sent.length + r.same.length;
      },
    }, (step) => e.sender.send('boards:install-step', step), ac.signal);
    if (installing === ac) installing = undefined;
    return res;
  });
  ipcMain.handle('boards:install-cancel', () => installing?.abort());
  ipcMain.handle('app:show-firmware', async (_e, kind: 'pico' | 'microbit') => shell.showItemInFolder((await firmwareOf(kind)).file));
  // the helper (F-56): its report to the clipboard; a USB chip's official driver page — no other page can be opened
  ipcMain.handle('app:copy', (_e, text: string) => clipboard.writeText(String(text)));
  // About MicroLab (F-108): the website, only that address; the bundled Python's version, asked once
  ipcMain.handle('app:website', () => shell.openExternal(WEBSITE));
  // About ▸ Licences (N-11): the list, read without the internet; null while developing before `npm run licences`
  ipcMain.handle('app:take-open-file', () => waiting.take());
  ipcMain.handle('app:licences', async () => { try { return await readFile(licencesFile(), 'utf8'); } catch { return null; } });
  let pyVersion: Promise<string | null> | undefined;
  ipcMain.handle('py:version', () => (pyVersion ??= new Promise((done) => {
    execFile(findPython(), ['-I', '-c', 'import sys; print(sys.version.split()[0])'], { timeout: 10_000, windowsHide: true }, (err, out) => done(err ? null : out.trim() || null));
  })));
  ipcMain.handle('app:open-driver-page', async (_e, chip: string) => {
    const url = (DRIVER_PAGES as Record<string, string>)[chip];
    if (url) await shell.openExternal(url);
  });
  ipcMain.handle('boards:check', async (_e, id: string) => {
    const b = watcher.current.boards.find((x) => x.id === id);
    if (b) await checker.check(b);
  });
  const boardBy = (id: string) => watcher.current.boards.find((x) => x.id === id);
  ipcMain.handle('boards:console-open', async (_e, id: string) => {
    const b = boardBy(id);
    return b ? checker.openConsole(b) : { ok: false, message: 'The board is no longer plugged in.' };
  });
  ipcMain.handle('boards:console-close', (_e, id: string) => checker.closeConsole(id));
  ipcMain.handle('boards:console-do', (_e, id: string, a: ConsoleAction) => checker.console(id, a));
  // Board files (F-53, screen 15)
  const gone = { ok: false, message: 'The board is no longer plugged in.' };
  ipcMain.handle('boards:files-list', async (_e, id: string, project: Record<string, string | Uint8Array>) => { const b = boardBy(id); return b ? checker.listFiles(b, project) : gone; });
  ipcMain.handle('boards:files-read', async (_e, id: string, paths: string[]) => { const b = boardBy(id); return b ? checker.readFiles(b, paths) : gone; });
  ipcMain.handle('boards:files-copy', async (_e, id: string, files: Record<string, string | Uint8Array>, keep: boolean) => { const b = boardBy(id); return b ? checker.copyToBoard(b, files, keep) : gone; });
  ipcMain.handle('boards:files-delete', async (_e, id: string, paths: string[], keep: boolean) => { const b = boardBy(id); return b ? checker.deleteOnBoard(b, paths, keep) : gone; });
  ipcMain.handle('boards:files-mkdir', async (_e, id: string, path: string) => { const b = boardBy(id); return b ? checker.makeFolder(b, path) : gone; });
  ipcMain.handle('boards:files-done', async (_e, id: string) => { const b = boardBy(id); if (b) await checker.filesDone(b); });
  ipcMain.handle('boards:send', async (_e, id: string, files: Record<string, string | Uint8Array>, req: SendRequest) => {
    const b = watcher.current.boards.find((x) => x.id === id);
    return b ? checker.send(b, files, req) : { ok: false, message: 'The board is no longer plugged in.' };
  });
  app.on('before-quit', () => watcher.stop());
  // Nothing in the window may open other sites (N-04, N-08).
  session.defaultSession.setPermissionRequestHandler((_wc, _perm, done) => done(false));
  // M11: the packaged app checks itself (scripts/package.ts), then quits — no window
  if (process.env.MICROLAB_SELF_CHECK) { void runSelfCheck(process.env.MICROLAB_SELF_CHECK); return; }
  // M11 (Rev 13, F-109): updates, as the gradebook and OneEditor — only the installed app with an update address looks;
  // a little after the window is up, then every 6 hours; every window is told what there is
  const updatesReady = setUpUpdates({
    packaged: app.isPackaged, platform: process.platform, arch: process.arch, version: app.getVersion(),
    configFile: join(process.resourcesPath ?? '', 'updates.json'), userData: app.getPath('userData'), downloads: app.getPath('downloads'),
    send: (state) => { for (const w of BrowserWindow.getAllWindows()) if (!w.isDestroyed()) w.webContents.send('updates:state', state); },
    fetch: (url) => net.fetch(url), showItem: (path) => shell.showItemInFolder(path), openPath: (path) => shell.openPath(path), quit: () => app.quit(),
    loadUpdater: async () => autoUpdaterOf(await import('electron-updater')),
  });
  const upd = <T>(f: (u: Updates) => T) => updatesReady.then(f);
  ipcMain.handle('updates:get', () => upd((u) => u.get()));
  ipcMain.handle('updates:check', () => upd((u) => u.check()));
  ipcMain.handle('updates:download', () => upd((u) => u.download()));
  ipcMain.handle('updates:install', () => upd((u) => u.install()));
  ipcMain.handle('updates:auto', (_e, on: boolean) => upd((u) => u.setAuto(Boolean(on))));
  ipcMain.handle('updates:seen', () => upd((u) => u.seen()));
  ipcMain.handle('updates:show-dmg', () => upd((u) => u.showDmg()));
  ipcMain.handle('updates:open-dmg', () => upd((u) => u.openDmg()));
  createWindow();
  void updatesReady.then((u) => u.start());
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
