import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { removeRunFolder, runFolderPath, tidyPaths, writeRunFolder } from '../../src/main/python3/run-folder';
import { findPython, startPython, type PythonEvent, type PythonSession } from '../../src/main/python3/session';

/** M15.2 (F-127, Q45, architecture §2.13): a micro:bit project's file run with Python 3, in a real CPython — in a copy
 *  of the project's files, as the main process runs it. */
const python = findPython();
const sessions: PythonSession[] = [];
let temp: string;
beforeEach(() => { temp = mkdtempSync(join(tmpdir(), 'microlab-boardrun-')); });
afterEach(async () => {
  // a session waits at >>> in the folder: Windows keeps a process's folder locked until the process is gone
  await Promise.all(sessions.splice(0).map((s) => s.stop()));
  rmSync(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
});

async function runCopy(files: Record<string, string>, entry: string, answers: string[] = []) {
  const folder = runFolderPath(temp, 7);
  await writeRunFolder(folder, files);
  const s = startPython({ python });
  sessions.push(s);
  let out = '';
  let err = '';
  let error: unknown;
  s.on((raw: PythonEvent) => {
    const e = tidyPaths(raw, folder);
    if ('out' in e) out += e.out;
    else if ('err' in e) err += e.err;
    else if ('input' in e) s.line(answers.shift() ?? '');
    else if ('ended' in e && e.ended === 'error') error = e.error;
  });
  s.run({ code: files[entry]!, file: entry, cwd: folder });
  const ended = await s.ended();
  return { out, err, ended, error, folder, session: s };
}

describe('M15.2 a micro:bit project\'s file run with Python 3', () => {
  it('imports the project\'s other files and reads its data, as on a computer', async () => {
    const r = await runCopy({
      'quiz.py': 'from helpers import ask\nwords = open("words.txt").read().split()\nprint(ask("Your name? "), len(words))\n',
      'helpers.py': 'def ask(q):\n    return input(q).upper()\n',
      'words.txt': 'cat\ndog\nbird\n',
    }, 'quiz.py', ['sokha']);
    expect(r.ended).toEqual({ ended: 'done' });
    expect(r.out).toContain('SOKHA 3');
  });

  it('a file it writes is not kept (Q45): gone with the folder', async () => {
    const r = await runCopy({ 'quiz.py': 'open("scores.txt", "w").write("Sokha 2")\nprint(open("scores.txt").read())\n' }, 'quiz.py');
    expect(r.out).toContain('Sokha 2');
    expect(existsSync(join(r.folder, 'scores.txt'))).toBe(true);
    await r.session.stop();   // as the app does: the folder goes when the process has exited (on Windows it's locked till then)
    await removeRunFolder(r.folder);
    expect(existsSync(r.folder)).toBe(false);
  });

  it('an error names the project\'s files as the student knows them, never MicroLab\'s folder', async () => {
    const r = await runCopy({ 'quiz.py': 'import random\nfrom badges import show\nshow(1)\n', 'badges.py': 'from microbit import *\n' }, 'quiz.py');
    expect(r.ended).toMatchObject({ ended: 'error' });
    expect(r.err).toContain('File "quiz.py", line 2');
    expect(r.err).toContain('File "badges.py", line 1');
    expect(r.err).toContain("ModuleNotFoundError: No module named 'microbit'");
    expect(r.err).not.toContain(r.folder);
    expect(r.error).toMatchObject({ type: 'ModuleNotFoundError', file: 'quiz.py', line: 2 });   // the line marked: the run file's, as in M12
  });
});
