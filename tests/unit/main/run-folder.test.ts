import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { removeRunFolder, runFolderPath, tidyPaths, writeRunFolder } from '../../../src/main/python3/run-folder';

/** M15.2 (F-127, Q45, architecture §2.13): a micro:bit project's file run with Python 3 runs in a copy of the
 *  project's files — a folder of MicroLab's own, emptied first, every path kept inside it, removed afterwards. */
let temp: string;
beforeEach(() => { temp = mkdtempSync(join(tmpdir(), 'microlab-runfolder-')); });
afterEach(() => rmSync(temp, { recursive: true, force: true }));

describe('M15.2 the run folder', () => {
  it('is MicroLab\'s own, one per window', () => {
    expect(runFolderPath(temp, 3)).toBe(join(temp, 'MicroLab', 'run-3'));
    expect(runFolderPath(temp, 4)).not.toBe(runFolderPath(temp, 3));
  });

  it('holds the project\'s files as they are in the editor: text as text, bytes as bytes, folders made', async () => {
    const folder = runFolderPath(temp, 1);
    await writeRunFolder(folder, {
      'quiz.py': 'from helpers import ask\n', 'helpers.py': 'def ask(q):\n    return input(q)\n',
      'words.txt': 'cat\ndog\n', 'lib/extra.py': 'X = 1\n', 'logo.bin': new Uint8Array([0, 255, 7]),
    });
    expect(readFileSync(join(folder, 'quiz.py'), 'utf8')).toBe('from helpers import ask\n');
    expect(readFileSync(join(folder, 'words.txt'), 'utf8')).toBe('cat\ndog\n');
    expect(readFileSync(join(folder, 'lib', 'extra.py'), 'utf8')).toBe('X = 1\n');
    expect([...readFileSync(join(folder, 'logo.bin'))]).toEqual([0, 255, 7]);
  });

  it('is emptied first: what the last run wrote is gone (a file it writes is not kept, Q45)', async () => {
    const folder = runFolderPath(temp, 1);
    await writeRunFolder(folder, { 'quiz.py': 'print(1)\n' });
    writeFileSync(join(folder, 'scores.txt'), 'Sokha 2\n');
    await writeRunFolder(folder, { 'quiz.py': 'print(2)\n' });
    expect(existsSync(join(folder, 'scores.txt'))).toBe(false);
    expect(readFileSync(join(folder, 'quiz.py'), 'utf8')).toBe('print(2)\n');
  });

  it('refuses a path that would leave it, before writing anything', async () => {
    const folder = runFolderPath(temp, 1);
    for (const bad of ['../escape.py', 'lib/../../escape.py', '/etc/x.py', 'C:\\x.py', 'C:/x.py', '\\\\server\\x.py', 'a\\..\\..\\x.py', '', 'lib//x.py']) {
      await expect(writeRunFolder(folder, { 'quiz.py': 'print(1)\n', [bad]: 'x' })).rejects.toThrow(/project/i);
      expect(existsSync(join(folder, 'quiz.py'))).toBe(false);
    }
    expect(existsSync(join(temp, 'escape.py'))).toBe(false);
  });

  it('is removed afterwards; removing one that isn\'t there is fine', async () => {
    const folder = runFolderPath(temp, 2);
    await writeRunFolder(folder, { 'quiz.py': 'print(1)\n' });
    await removeRunFolder(folder);
    expect(existsSync(folder)).toBe(false);
    await expect(removeRunFolder(folder)).resolves.toBeUndefined();
  });
});

describe('M15.2 the runner\'s paths, as the student knows the files', () => {
  it('takes MicroLab\'s folder out of errors (both kinds of slash) and leaves everything else as it is', () => {
    const f = '/tmp/MicroLab/run-3';
    expect(tidyPaths({ err: `  File "${f}/badges.py", line 1\n` }, f)).toEqual({ err: '  File "badges.py", line 1\n' });
    expect(tidyPaths({ err: 'File "C:\\T\\run-3\\badges.py"' }, 'C:\\T\\run-3')).toEqual({ err: 'File "badges.py"' });
    expect(tidyPaths({ ended: 'error', error: { type: 'E', message: 'm', file: `${f}/quiz.py`, line: 2 } }, f))
      .toEqual({ ended: 'error', error: { type: 'E', message: 'm', file: 'quiz.py', line: 2 } });
    expect(tidyPaths({ replError: { type: 'E', message: 'm', file: '<stdin>', line: 1 } }, f)).toEqual({ replError: { type: 'E', message: 'm', file: '<stdin>', line: 1 } });
    const out = { out: `${f}/x` };
    expect(tidyPaths(out, f)).toBe(out);   // what the program prints is its own
    expect(tidyPaths({ ended: 'done' }, f)).toEqual({ ended: 'done' });
  });
});
