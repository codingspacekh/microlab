import { describe, expect, it } from 'vitest';
import { explainPython3 } from '@lib/errors';

/** M15.5 (F-127, screen 39c): a micro:bit project's file run with Python 3 that reaches the micro:bit — There's no
 *  micro:bit in Python 3, naming the files and lines, with Run it on the micro:bit and Go to the line that uses it. */
const QUIZ = 'import random\nfrom badges import show_score\n\nshow_score(2)\n';
const files = { 'quiz.py': QUIZ, 'badges.py': 'from microbit import *\n\ndef show_score(n):\n    display.show(n)\n', 'main.py': 'from microbit import *\n' };
const traceback = (frames: [string, number][], module = 'microbit') =>
  `Traceback (most recent call last):\n${frames.map(([f, n]) => `  File "${f}", line ${n}, in <module>\n`).join('')}ModuleNotFoundError: No module named '${module}'\n`;
const error = (module = 'microbit') => ({ type: 'ModuleNotFoundError', message: `No module named '${module}'`, file: 'quiz.py', line: 2 });

describe('M15.5 There\'s no micro:bit in Python 3', () => {
  it('a file it imports uses the micro:bit: both files and lines; Go to that line; Run it on the micro:bit', () => {
    const why = explainPython3(error(), { code: QUIZ, file: 'quiz.py', microbit: { files, traceback: traceback([['quiz.py', 2], ['badges.py', 1]]) } })!;
    expect(why.heading).toBe("There's no micro:bit in Python 3.");
    expect(why.text).toBe('`quiz.py` imports `badges.py` (line 2), and `badges.py` uses the micro:bit: `from microbit import *`, its line 1. Python 3 runs on this computer, which has no micro:bit display, buttons or radio.');
    expect(why).toMatchObject({ file: 'badges.py', line: 1, goLabel: 'Go to badges.py, line 1', action: { kind: 'run-on-microbit', label: 'Run quiz.py on the micro:bit' } });
  });

  it('the file itself uses it (changed after it was set to Python 3)', () => {
    const code = 'import random\nimport radio\n';
    const why = explainPython3(error('radio'), { code, file: 'quiz.py', microbit: { files: { 'quiz.py': code }, traceback: traceback([['quiz.py', 2]], 'radio') } })!;
    expect(why.text).toBe('`quiz.py` uses the micro:bit: `import radio`, its line 2. Python 3 runs on this computer, which has no micro:bit display, buttons or radio.');
    expect(why).toMatchObject({ file: 'quiz.py', line: 2, goLabel: 'Go to line 2', action: { kind: 'run-on-microbit' } });
  });

  it('through a chain of files: the first and the last named', () => {
    const f = { ...files, 'quiz.py': 'from helpers import go\n', 'helpers.py': 'import badges\n' };
    const why = explainPython3(error(), { code: f['quiz.py'], file: 'quiz.py', microbit: { files: f, traceback: traceback([['quiz.py', 1], ['helpers.py', 1], ['badges.py', 1]]) } })!;
    expect(why.text).toMatch(/^`quiz.py` imports `helpers.py` \(line 1\), and `badges.py` uses the micro:bit: `from microbit import \*`, its line 1\./);
  });

  it('without the micro:bit project (the Python 3 screen), as before; a module that isn\'t the micro:bit\'s, as before', () => {
    const plain = explainPython3(error(), { code: QUIZ, file: 'quiz.py' })!;
    expect(plain.heading).toBeUndefined();
    expect(plain.action).toBeUndefined();
    expect(plain.text).toContain("is MicroPython's, for boards");
    const other = explainPython3(error('requests'), { code: QUIZ, file: 'quiz.py', microbit: { files, traceback: traceback([['quiz.py', 2]], 'requests') } })!;
    expect(other.heading).toBeUndefined();
    expect(other.text).toContain("isn't installed in MicroLab");
  });

  it('a traceback without the file\'s line (cut short): still said, with Run it on the micro:bit', () => {
    const why = explainPython3(error(), { code: QUIZ, file: 'quiz.py', microbit: { files, traceback: '' } })!;
    expect(why.heading).toBe("There's no micro:bit in Python 3.");
    expect(why.text).toBe('`quiz.py` reaches the micro:bit (`microbit`). Python 3 runs on this computer, which has no micro:bit display, buttons or radio.');
    expect(why.action).toMatchObject({ kind: 'run-on-microbit', label: 'Run quiz.py on the micro:bit' });
    expect(why.file).toBe('quiz.py');
  });

  it('reached through a file that isn\'t the project\'s: the project\'s line that leads there', () => {
    const why = explainPython3(error(), { code: QUIZ, file: 'quiz.py', microbit: { files: { 'quiz.py': QUIZ }, traceback: traceback([['quiz.py', 2], ['badges.py', 1]]) } })!;
    expect(why.text).toBe('`quiz.py` reaches the micro:bit (`microbit`) through its line 2. Python 3 runs on this computer, which has no micro:bit display, buttons or radio.');
    expect(why).toMatchObject({ file: 'quiz.py', line: 2, goLabel: 'Go to line 2', action: { kind: 'run-on-microbit' } });
  });
});
