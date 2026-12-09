// A .mlab double-clicked (the teacher, 2026-12-09): the installers make MicroLab the app for .mlab files
// (electron-builder.config.ts, fileAssociations), and the computer hands MicroLab the file. Windows passes it on the
// command line, to MicroLab starting or (second-instance) to the MicroLab already open; a Mac sends open-file, even
// before MicroLab is ready. The window takes it when it can: on start, or when told one is waiting.

/** The .mlab on a command line (Windows: `MicroLab.exe C:\…\Blink.mlab`), if it is there; else null. */
export function mlabIn(argv: readonly string[], exists: (path: string) => boolean): string | null {
  for (let i = argv.length - 1; i >= 1; i--) {
    const a = argv[i]!;
    if (!a.startsWith('-') && a.toLowerCase().endsWith('.mlab') && exists(a)) return a;
  }
  return null;
}

/** The file waiting for the window: the latest one offered (a second double-click before the first was taken wins). */
export class OpenWaiting {
  private path: string | null = null;
  constructor(private readonly tell: () => void) {}
  offer(path: string | null): void {
    if (!path) return;
    this.path = path;
    this.tell();
  }
  /** The file, once: the window opens it. */
  take(): string | null {
    const p = this.path;
    this.path = null;
    return p;
  }
}
