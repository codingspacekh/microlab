import { mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

/**
 * M15 (F-127, Q45, architecture §2.13): a micro:bit project's file that runs with Python 3 runs in a copy of the
 * project's files — `import helpers` and `open('words.txt')` find them — in a folder of MicroLab's own, one per
 * window. It is emptied before each run and removed after: nothing the program writes is kept.
 */
export function runFolderPath(temp: string, windowId: number): string {
  return join(temp, 'MicroLab', `run-${windowId}`);
}

/** A project path: segments of letters and the like, joined by /; nothing absolute, no `..`, no backslash. */
const SAFE = /^(?![A-Za-z]:)[^/\\]+(\/[^/\\]+)*$/;
const safe = (p: string) => SAFE.test(p) && p.split('/').every((s) => s !== '..' && s !== '.');

/** Writes the project's files into the folder, emptied first; refuses — before writing anything — a path that
 *  would leave it. */
export async function writeRunFolder(folder: string, files: Record<string, string | Uint8Array>): Promise<void> {
  const bad = Object.keys(files).find((p) => !safe(p));
  if (bad !== undefined) throw new Error(`Not a path in the project: ${JSON.stringify(bad)}`);
  await rm(folder, { recursive: true, force: true });
  await mkdir(folder, { recursive: true });
  for (const [path, contents] of Object.entries(files)) {
    const to = join(folder, ...path.split('/'));
    await mkdir(dirname(to), { recursive: true });
    await writeFile(to, typeof contents === 'string' ? contents : Buffer.from(contents));
  }
}

export async function removeRunFolder(folder: string): Promise<void> {
  await rm(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}

/** What the runner says, with MicroLab's folder taken out of its paths: `File "badges.py", line 1`, as the student
 *  knows the file — never `/tmp/MicroLab/run-3/badges.py`. */
export function tidyPaths<E extends object>(event: E, folder: string): E {
  const strip = (s: string) => s.split(`${folder}/`).join('').split(`${folder}\\`).join('');
  const e = event as Record<string, unknown>;
  if (typeof e.err === 'string') return { ...event, err: strip(e.err) };
  for (const key of ['error', 'replError'] as const) {
    const err = e[key] as { file?: unknown } | undefined;
    if (err && typeof err.file === 'string') return { ...event, [key]: { ...err, file: strip(err.file) } };
  }
  return event;
}
