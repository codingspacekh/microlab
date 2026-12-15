import type { OpenResult, ProjectDoc, SaveResult } from '@lib/project';
import type { UpdateState } from '@lib/updates';
import type { BoardListing, ConsoleAction, ConsoleKind, SendRequest, SendResult } from '@lib/repl';

/** A recent project (F-05): where it is from the home folder, and whether it is still there. */
export interface RecentItem { path: string; name: string; board: string; at: number; where: string; missing: boolean }
/** The recovery copy (F-03): the project's name, its file if it had one, when it was written. */
export interface Recovered { name: string; path?: string; at: number; doc: ProjectDoc }

/** What the board did, or why it couldn't. */
export type Result<T> = ({ ok: true } & T) | { ok: false; message: string };
import type { Detection, FoundBoard, InstallResult, InstallStep, UsbChip } from '@lib/usb';

/** What the preload gives the window (src/preload/index.ts): the only way to Node (architecture §2.2). */
/** A .py file opened (M12, F-91). */
export type PyOpen = { ok: true; path: string; name: string; text: string } | { ok: false; message: string } | { ok: false; canceled: true };
export type PyProjectOpen = { ok: true; root: string; name: string; file?: { path: string; text: string } } | { ok: false; message: string };
export interface TreeEntry { path: string; dir: boolean }
export type Made = { ok: true; path: string } | { ok: false; message: string };
export type PySave = { ok: true; path: string; name: string } | { ok: false; message: string } | { ok: false; canceled: true };
/** A library installed in MicroLab's folder (src/main/python3/libraries.ts). */
export interface PyLibrary { name: string; version: string; summary: string }
/** What the Python 3 session tells the window (src/main/python3/session.ts). */
export interface PyPlace { code: string; line: number; column: number; path: string }
export interface PyCompletion { name: string; type: string; doc?: string; call?: 'args' | 'empty' }
export interface PySignature { name: string; params: string[]; active: number; doc: string }
export interface PyError { type: string; message: string; file: string; line: number | null }
export type PyEvent =
  | { ready: string } | { out: string } | { err: string } | { input: true } | { prompt: string }
  | { ended: 'done' | 'stopped' } | { ended: 'error'; error: PyError } | { replError: PyError } | { window: true } | { exit: number | null };

export interface MicrolabApi {
  /** The app's version; the system it runs on ("macOS 26.0"), when the app gives it. */
  versions: { app: string; electron: string; system?: string };
  settings: {
    get(key: string): Promise<unknown>;
    set(key: string, value: unknown): Promise<void>;
  };
  project: {
    /** Asks for a .mlab and opens it (F-02); cancelled, or a message if it can't be opened. */
    open(): Promise<OpenResult>;
    /** Saves to `path`; with no path, asks where (Save as), starting from `name` (F-02, M4.6). */
    save(doc: ProjectDoc, opts: { path?: string; name: string }): Promise<SaveResult>;
    /** The projects opened or saved lately, newest first (F-05, screen 01). */
    recent(): Promise<RecentItem[]>;
    /** Opens a recent project by its path, without asking. */
    openPath(path: string): Promise<OpenResult>;
    /** Takes a project off the recent list (its files stay; M16, F-128). */
    forget(path: string): Promise<void>;
    /** Empties the recent list — the list only (M16, F-128, Q48). */
    clearRecent(): Promise<void>;
    /** Shows the project's .mlab in Explorer / Finder (its files are inside it). */
    reveal(path: string): Promise<void>;
  };
  /** .py files (M12, F-91): opened and saved as IDLE does; they join the recent list (board "python3"). */
  pyfile: {
    /** A project's file saved to its path; or (Save as) asking where, from its project's folder. */
    save(text: string, opts: { path?: string; name: string; from?: string }): Promise<PySave>;
  };
  /** Open a project… on the Start page (screen 31): a .mlab, or a Python project (its folder, or a .py file's). */
  file: {
    open(): Promise<({ kind: 'mlab' } & OpenResult) | ({ kind: 'py' } & PyProjectOpen) | { ok: false; canceled: true }>;
  };
  /** Updates (M11, F-109; screens 34, 34b), as the gradebook and OneEditor: the main process looks; the window is told. */
  updates: {
    get(): Promise<UpdateState>;
    check(): Promise<UpdateState>;
    download(): Promise<UpdateState>;
    /** Restart and update (only once the work is saved). */
    install(): Promise<UpdateState>;
    setAuto(on: boolean): Promise<UpdateState>;
    /** "Updated to …" read. */
    seen(): Promise<UpdateState>;
    showDmg(): Promise<UpdateState>;
    openDmg(): Promise<UpdateState>;
    onChange(handler: (state: UpdateState) => void): () => void;
  };
  /** Projects as folders (M12 Rev 11, F-100, F-101; screens 31e, 31b). Paths in a project use forward slashes. */
  projects: {
    /** MicroLab's folder in Documents: where every new project's location starts. */
    home(): Promise<string>;
    /** The computer's folder window; the folder chosen, or null. */
    choose(from: string): Promise<string | null>;
    newPython(location: string, name: string): Promise<PyProjectOpen>;
    newBoard(location: string, name: string, doc: ProjectDoc): Promise<SaveResult | { ok: false; message: string }>;
    /** A Python project's folder, or a .py file's (that file shown). */
    openPython(path: string): Promise<PyProjectOpen>;
    tree(root: string): Promise<TreeEntry[]>;
    newEntry(root: string, rel: string, kind: 'file' | 'folder'): Promise<Made>;
    rename(root: string, from: string, to: string): Promise<Made>;
    /** To the Recycle Bin / Bin. */
    trash(root: string, rel: string): Promise<{ ok: true } | { ok: false; message: string }>;
    /** Shows it in Explorer / Finder ('' : the project's folder). */
    reveal(root: string, rel: string): Promise<void>;
    read(root: string, rel: string): Promise<PyOpen>;
    /** The computer's right-click menu; the id chosen, or null. '-' is a line between. */
    context(items: { id: string; label: string }[]): Promise<string | null>;
    /** Files changed in the project (here or outside MicroLab). */
    onChanged(handler: (root: string) => void): () => void;
  };
  /** Python 3 (M12, F-92): a file run in the bundled CPython; its events come through onEvent. */
  python3: {
    run(code: string, file: string): Promise<{ ok: true; version: string } | { ok: false; message: string }>;
    /** input()'s answer, or a line for the shell. */
    line(text: string): Promise<void>;
    /** Ctrl+C. */
    interrupt(): Promise<void>;
    /** Stop: the program ends, its windows close. */
    stop(): Promise<void>;
    onEvent(handler: (e: PyEvent) => void): () => void;
    /** The bundled Python's version (About MicroLab), or null if it can't say. */
    version(): Promise<string | null>;
    /** Tab at >>> (F-92): what finishes `text`, from the program's names. */
    shellComplete(text: string): Promise<string[]>;
    /** Help while typing (F-97, Jedi): the names that fit at a place in the code (line from 1, column from 0). */
    complete(at: PyPlace): Promise<PyCompletion[]>;
    /** The call being typed at a place: its arguments, the one being typed. */
    signature(at: PyPlace): Promise<PySignature | null>;
    /** M15 (F-127, screens 39–39c): a micro:bit project's file run with Python 3 — in a copy of the project's files (as
     *  they are in the editor), in a session of its own beside the Python 3 screen's; its events come through onEvent. */
    board: {
      run(files: Record<string, string | Uint8Array>, entry: string): Promise<{ ok: true; version: string } | { ok: false; message: string }>;
      line(text: string): Promise<void>;
      interrupt(): Promise<void>;
      stop(): Promise<void>;
      shellComplete(text: string): Promise<string[]>;
      onEvent(handler: (e: PyEvent) => void): () => void;
    };
    /** Libraries (F-95, screen 31d), in MicroLab's own folder. */
    libs: {
      list(): Promise<PyLibrary[]>;
      /** A library looked up by its name on PyPI. */
      lookUp(name: string): Promise<{ ok: true; name: string; version: string; summary: string } | { ok: false; message: string; offline?: true }>;
      install(name: string): Promise<{ ok: true } | { ok: false; message: string }>;
      /** Asks for a .whl file and installs it. */
      installFile(): Promise<{ ok: true } | { ok: false; message: string } | { ok: false; canceled: true }>;
      remove(name: string): Promise<{ ok: true } | { ok: false; message: string }>;
      /** What pip says while it installs. */
      onOutput(handler: (text: string) => void): () => void;
    };
  };
  /** The copy of a project with unsaved changes (F-03): offered back if the app ended without saving or giving
   *  the changes up. */
  recovery: {
    get(): Promise<Recovered | null>;
    write(doc: ProjectDoc, about: { name: string; path?: string }): Promise<void>;
    clear(): Promise<void>;
  };
  /** Real boards on USB (F-55): what is plugged in now, and every change. */
  boards: {
    get(): Promise<Detection>;
    /** Asks the board (by id) what it is: its program stops for a moment and starts again (M10.2, R10). */
    check(id: string): Promise<void>;
    /** Sends the project's files to the board (F-50): only those that changed; then it restarts and runs main.py. */
    send(id: string, files: ProjectDoc['files'], req: SendRequest): Promise<SendResult>;
    /** Installs MicroPython from the firmware shipped with the app (F-52, screen 14b); its steps come as it goes. */
    install(kind: 'pico' | 'microbit'): Promise<InstallResult>;
    cancelInstall(): Promise<void>;
    onInstallStep(handler: (step: InstallStep) => void): () => void;
    /** The board's files (F-53, screen 15); its program waits while they are looked at, until done. */
    files: {
      list(id: string, project: ProjectDoc['files']): Promise<Result<{ listing: BoardListing; board: string }>>;
      read(id: string, paths: string[]): Promise<Result<{ files: Record<string, Uint8Array> }>>;
      copy(id: string, files: ProjectDoc['files'], keep: boolean): Promise<Result<{ sent: { path: string; size: number }[]; same: string[]; keptIn?: string }>>;
      delete(id: string, paths: string[], keep: boolean): Promise<Result<{ keptIn?: string }>>;
      mkdir(id: string, path: string): Promise<Result<object>>;
      done(id: string): Promise<void>;
    };
    /** The board's console (F-51): opened, the port stays open (Thonny can't use the board) until closed. */
    console: {
      open(id: string): Promise<{ ok: true } | { ok: false; message: string }>;
      close(id: string): Promise<void>;
      do(id: string, action: ConsoleAction): Promise<void>;
      /** What a board prints, as it comes (at most every 40 ms). */
      onOutput(handler: (id: string, chunks: { text: string; kind: ConsoleKind }[]) => void): () => void;
    };
    onChange(handler: (now: Detection, changes: { plugged: FoundBoard[]; unplugged: FoundBoard[] }) => void): () => void;
  };
  app: {
    /** Tells the main process whether there are unsaved changes, so closing the window asks first. */
    setDirty(dirty: boolean): void;
    /** The window is being closed with unsaved changes: the handler asks the student. Returns an unsubscribe. */
    onCloseRequest(handler: () => void): () => void;
    /** Closes the window, changes or not (after the student said so). */
    close(): void;
    /** Puts text on the clipboard (the helper's report for the teacher). */
    copy(text: string): Promise<void>;
    /** Opens a USB chip's official driver page in the system's browser (R5) — only those pages. */
    openDriverPage(chip: UsbChip): Promise<void>;
    /** Shows a firmware file in Finder / File Explorer, to drag onto the board's drive by hand. */
    showFirmware(kind: 'pico' | 'microbit'): Promise<void>;
    /** The app's size (M12 Rev 12, F-106): the window's zoom factor (1 = 100 %). */
    zoom: { get(): number; set(factor: number): void };
    /** About MicroLab (M11, F-108): codingspacekh.dev in the computer's browser. */
    openWebsite(): Promise<void>;
    /** About ▸ Licences (M11.4, N-11): THIRD_PARTY_LICENSES.txt; null while developing before `npm run licences`. */
    licences(): Promise<string | null>;
    /** The app menu's About MicroLab and Check for Updates…: 'about' | 'updates'. */
    onMenu(handler: (action: string) => void): () => void;
    /** A .mlab double-clicked (the teacher, 2026-12-09): the one waiting for this window, once; null if none. */
    takeOpenFile(): Promise<string | null>;
    /** Told when one is waiting (MicroLab already open): the window takes it. */
    onOpenFile(handler: () => void): () => void;
  };
}

declare global {
  interface Window {
    microlab?: MicrolabApi;
  }
}

/** The preload's API; in a plain browser (the dev page, a component test) settings live in memory. */
export function getApi(): MicrolabApi {
  if (window.microlab) return window.microlab;
  const mem = new Map<string, unknown>();
  return {
    versions: { app: '0.0.0', electron: '' },
    settings: { get: async (key) => mem.get(key), set: async (key, value) => { mem.set(key, value); } },
    project: {
      open: async () => ({ ok: false, message: 'Opening a file needs the MicroLab app.' }),
      save: async () => ({ ok: false, message: 'Saving a file needs the MicroLab app.' }),
      recent: async () => [],
      openPath: async () => ({ ok: false, message: 'Opening a file needs the MicroLab app.' }),
      forget: async () => {},
      clearRecent: async () => {},
      reveal: async () => {},
    },
    recovery: { get: async () => null, write: async () => {}, clear: async () => {} },
    pyfile: { save: async () => ({ ok: false, message: 'Saving a file needs the MicroLab app.' }) },
    updates: (() => {
      // outside the installed app updates are off: the window says so
      const off = async (): Promise<UpdateState> => ({ mode: 'off', current: '0.0.0', status: 'idle', version: null, notes: [], percent: 0, checkedAt: null, error: null, autoDownload: false, updatedTo: null, updatedNotes: [], dmg: null });
      return { get: off, check: off, download: off, install: off, setAuto: off, seen: off, showDmg: off, openDmg: off, onChange: () => () => {} };
    })(),
    projects: {
      home: async () => 'Documents/MicroLab', choose: async () => null,
      newPython: async () => ({ ok: false, message: 'Python projects need the MicroLab app.' }),
      newBoard: async () => ({ ok: false, message: 'Saving a project needs the MicroLab app.' }),
      openPython: async () => ({ ok: false, message: 'Python projects need the MicroLab app.' }),
      tree: async () => [], newEntry: async () => ({ ok: false, message: 'Needs the MicroLab app.' }), rename: async () => ({ ok: false, message: 'Needs the MicroLab app.' }),
      trash: async () => ({ ok: false, message: 'Needs the MicroLab app.' }), reveal: async () => {}, read: async () => ({ ok: false, message: 'Needs the MicroLab app.' }),
      context: async () => null, onChanged: () => () => {},
    },
    file: { open: async () => ({ ok: false, canceled: true }) },
    python3: {
      run: async () => ({ ok: false, message: 'Python 3 needs the MicroLab app.' }),
      line: async () => {}, interrupt: async () => {}, stop: async () => {}, onEvent: () => () => {},
      shellComplete: async () => [], complete: async () => [], signature: async () => null, version: async () => null,
      board: {
        run: async () => ({ ok: false, message: 'Python 3 needs the MicroLab app.' }),
        line: async () => {}, interrupt: async () => {}, stop: async () => {}, shellComplete: async () => [], onEvent: () => () => {},
      },
      libs: {
        list: async () => [],
        lookUp: async () => ({ ok: false, message: 'Libraries need the MicroLab app.' }),
        install: async () => ({ ok: false, message: 'Libraries need the MicroLab app.' }),
        installFile: async () => ({ ok: false, message: 'Libraries need the MicroLab app.' }),
        remove: async () => ({ ok: false, message: 'Libraries need the MicroLab app.' }),
        onOutput: () => () => {},
      },
    },
    boards: { get: async () => ({ boards: [], drives: [] }), check: async () => {}, send: async () => ({ ok: false, message: 'Sending to a board needs the MicroLab app.' }),
      install: async () => ({ ok: false, message: 'Installing MicroPython needs the MicroLab app.' }),
      cancelInstall: async () => {},
      onInstallStep: () => () => {},
      files: {
        list: async () => ({ ok: false, message: 'A board needs the MicroLab app.' }),
        read: async () => ({ ok: false, message: 'A board needs the MicroLab app.' }),
        copy: async () => ({ ok: false, message: 'A board needs the MicroLab app.' }),
        delete: async () => ({ ok: false, message: 'A board needs the MicroLab app.' }),
        mkdir: async () => ({ ok: false, message: 'A board needs the MicroLab app.' }),
        done: async () => {},
      },
      console: { open: async () => ({ ok: false, message: 'A board needs the MicroLab app.' }), close: async () => {}, do: async () => {}, onOutput: () => () => {} },
      onChange: () => () => {} },
    app: { setDirty: () => {}, onCloseRequest: () => () => {}, close: () => window.close(), copy: async (t) => navigator.clipboard?.writeText(t), openDriverPage: async () => {}, showFirmware: async () => {}, zoom: { get: () => 1, set: () => {} }, openWebsite: async () => {}, licences: async () => null, onMenu: () => () => {}, takeOpenFile: async () => null, onOpenFile: () => () => {} },
  };
}
