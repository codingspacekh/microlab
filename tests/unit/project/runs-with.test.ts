import { describe, expect, it } from 'vitest';
import {
  deletePath, dropBoardFiles, newProject, parseProject, projectSchema, python3Problem, readMlab, renamePath, runsWithPython3, setRunsWith,
  writeMlab, type ProjectDoc,
} from '@lib/project';
import { BOARD_MODULES, usesTheBoard } from '@lib/python3';

/** M15.1 (F-127, Q43, Q44): which Python a file of a micro:bit project runs with — kept for that file in the project;
 *  micro:bit projects only; a file that uses the micro:bit can't be set to Python 3. */
const mb = (files: Record<string, string> = {}): ProjectDoc => {
  const d = newProject('microbit-v2');
  return { ...d, files: { ...d.files, 'quiz.py': 'import random\nprint(random.randint(1, 6))\n', ...files } };
};

describe('M15.1 the micro:bit modules in a file', () => {
  it('names the first line that imports one, with the module', () => {
    expect(usesTheBoard('from microbit import *\ndisplay.scroll("hi")\n')).toEqual({ line: 1, module: 'microbit', text: 'from microbit import *' });
    expect(usesTheBoard('import random\n\nimport microbit as mb\n')).toEqual({ line: 3, module: 'microbit', text: 'import microbit as mb' });
    expect(usesTheBoard('import random, radio\n')).toMatchObject({ line: 1, module: 'radio' });
    expect(usesTheBoard('from machine import Pin\n')).toMatchObject({ line: 1, module: 'machine' });
    expect(usesTheBoard('def beep():\n    import music\n    music.play(music.BA_DING)\n')).toMatchObject({ line: 2, module: 'music' });
    expect(usesTheBoard('import os; import neopixel\n')).toMatchObject({ line: 1, module: 'neopixel' });
    expect(usesTheBoard('from microbit.accelerometer import get_x\n')).toMatchObject({ module: 'microbit' });
  });

  it('every micro:bit module counts, and nothing else does', () => {
    for (const m of ['microbit', 'machine', 'radio', 'neopixel', 'music', 'speech', 'audio', 'power', 'log', 'micropython', 'utime']) {
      expect(BOARD_MODULES).toContain(m);
      expect(usesTheBoard(`import ${m}\n`)?.module).toBe(m);
    }
    expect(usesTheBoard('import random\nimport time\nfrom math import pi\nimport turtle\n')).toBeNull();
    expect(usesTheBoard('import microbits_helper\nimport radiology\n')).toBeNull();
    expect(usesTheBoard('')).toBeNull();
  });

  it('a module named in a comment or a string is not used', () => {
    expect(usesTheBoard('# from microbit import *\nprint("import radio")\nx = \'from machine import Pin\'\n')).toBeNull();
    expect(usesTheBoard('"""A quiz.\nimport microbit is for the board.\n"""\nimport random\n')).toBeNull();
    expect(usesTheBoard("s = '''\nimport radio\n'''\nimport music\n")).toMatchObject({ line: 4, module: 'music' });
    expect(usesTheBoard('print("# not a comment") ; import radio\n')).toMatchObject({ line: 1, module: 'radio' });
    expect(usesTheBoard("print('it\\'s; import radio')\n")).toBeNull();   // an escaped quote doesn't end the string
    expect(usesTheBoard("print('oops\nimport radio\n")).toMatchObject({ line: 2, module: 'radio' });   // a one-quote string ends with its line
  });
});

describe('M15.1 which Python a file runs with', () => {
  it('MicroPython on the micro:bit unless set; set and unset, one file at a time', () => {
    const d = mb();
    expect(runsWithPython3(d, 'quiz.py')).toBe(false);
    const p3 = setRunsWith(d, 'quiz.py', 'python3');
    expect(runsWithPython3(p3, 'quiz.py')).toBe(true);
    expect(runsWithPython3(p3, 'main.py')).toBe(false);
    expect(p3.project.python3).toEqual(['quiz.py']);
    expect(setRunsWith(p3, 'quiz.py', 'python3')).toBe(p3);   // already: unchanged, no undo step
    const back = setRunsWith(p3, 'quiz.py', 'micropython');
    expect(runsWithPython3(back, 'quiz.py')).toBe(false);
    expect('python3' in back.project).toBe(false);   // the last one gone: the key too, as a project that never had it
    expect(setRunsWith(d, 'quiz.py', 'micropython')).toBe(d);
  });

  it('kept in the .mlab, and read back', () => {
    const p3 = setRunsWith(mb({ 'helpers.py': 'def ask(q):\n    return int(input(q))\n' }), 'quiz.py', 'python3');
    const again = readMlab(writeMlab(p3));
    expect(again.project.python3).toEqual(['quiz.py']);
    expect(runsWithPython3(again, 'quiz.py')).toBe(true);
  });

  it('an older MicroLab opens the file without it (its reader drops the key) and runs every file on the micro:bit', () => {
    const p3 = setRunsWith(mb(), 'quiz.py', 'python3');
    const older = projectSchema.omit({ python3: true });
    const r = older.safeParse(JSON.parse(JSON.stringify(p3.project)));
    expect(r.success).toBe(true);
    expect(r.success && 'python3' in r.data).toBe(false);
    expect(parseProject({ ...p3.project }).python3).toEqual(['quiz.py']);
  });

  it('micro:bit projects only (Q43): never set, and ignored, for a Pico W or an ESP32', () => {
    for (const board of ['pico-w', 'esp32-devkit-v1'] as const) {
      const d = { ...newProject(board), files: { ...newProject(board).files, 'quiz.py': 'print(1)\n' } };
      expect(setRunsWith(d, 'quiz.py', 'python3')).toBe(d);
      const forced = { ...d, project: { ...d.project, python3: ['quiz.py'] } };
      expect(runsWithPython3(forced, 'quiz.py')).toBe(false);
    }
  });

  it('only a .py file of the project that doesn\'t use the micro:bit', () => {
    const d = mb({ 'words.txt': 'cat\ndog\n', 'badges.py': 'from microbit import *\n' });
    expect(setRunsWith(d, 'words.txt', 'python3')).toBe(d);
    expect(setRunsWith(d, 'nothere.py', 'python3')).toBe(d);
    expect(setRunsWith(d, 'main.py', 'python3')).toBe(d);   // the starter: from microbit import *
    expect(setRunsWith(d, 'badges.py', 'python3')).toBe(d);
  });

  it('a renamed file keeps it; a deleted one takes it away', () => {
    const p3 = setRunsWith(mb(), 'quiz.py', 'python3');
    const renamed = renamePath(p3, 'quiz.py', 'times.py');
    expect(renamed.project.python3).toEqual(['times.py']);
    expect(runsWithPython3(renamed, 'times.py')).toBe(true);
    const gone = deletePath(p3, 'quiz.py');
    expect('python3' in gone.project).toBe(false);
    expect(renamePath(mb(), 'quiz.py', 'times.py').project).not.toHaveProperty('python3');
  });

  it('a project opened with a file set to Python 3 that now uses the micro:bit, or is gone, sets it back — and says which', () => {
    const p3 = setRunsWith(mb({ 'tables.py': 'print(7 * 8)\n' }), 'quiz.py', 'python3');
    const both = setRunsWith(p3, 'tables.py', 'python3');
    const changed = { ...both, files: { ...both.files, 'quiz.py': 'from microbit import *\nprint(1)\n' } };
    const r = dropBoardFiles(changed);
    expect(r.dropped).toEqual(['quiz.py']);
    expect(r.doc.project.python3).toEqual(['tables.py']);
    const missing = { ...both, project: { ...both.project, python3: ['quiz.py', 'old.py', 'tables.py'] } };
    expect(dropBoardFiles(missing).doc.project.python3).toEqual(['quiz.py', 'tables.py']);
    expect(dropBoardFiles(both)).toEqual({ doc: both, dropped: [] });
    const pico = { ...newProject('pico-w'), project: { ...newProject('pico-w').project, python3: ['main.py'] } };
    expect(dropBoardFiles(pico).doc.project).not.toHaveProperty('python3');
  });

  it('says why a file can\'t run with Python 3 — the greyed item\'s line (screen 39c)', () => {
    const d = mb({ 'words.txt': 'cat\n' });
    expect(python3Problem(d, 'quiz.py')).toBeNull();
    expect(python3Problem(d, 'main.py')).toBe('main.py uses the micro:bit (line 1: from microbit import *). Python 3 on this computer has no micro:bit.');
    expect(python3Problem(d, 'words.txt')).toBe('Only a .py file of a micro:bit project.');
    expect(python3Problem(newProject('pico-w'), 'main.py')).toBe('Only a .py file of a micro:bit project.');
  });

  it('a folder renamed or deleted carries its files\' entries (projects with folders)', () => {
    const d = mb();
    const forced = { ...d, files: { ...d.files, 'games/quiz.py': 'print(1)\n' }, project: { ...d.project, python3: ['games/quiz.py', 'quiz.py'] } };
    expect(renamePath(forced, 'games', 'play').project.python3).toEqual(['play/quiz.py', 'quiz.py']);
    expect(deletePath(forced, 'games').project.python3).toEqual(['quiz.py']);
  });
});
