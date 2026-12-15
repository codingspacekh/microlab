import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { newProject, type ProjectDoc } from '@lib/project';
import { App } from '../../src/renderer/app/App';
import type { StartRun } from '../../src/renderer/app/useRun';
import type { RunEvents } from '../../src/renderer/sim-client';
import { fakeApi } from './fake-api';

/**
 * M15.3–15.5 (F-127, screens 39, 39b, 39c): in a micro:bit project, a plain .py file set to run with Python 3 in Run's
 * ⌄ menu — kept for that file; its run's shell in the Console while the micro:bit stays still; one run at a time; a
 * file that uses the micro:bit can't be set to it.
 */
const QUIZ = 'import random\nfrom helpers import ask\n\nname = input("Your name? ")\nprint(name)\n';

function timesTables(board: 'microbit-v2' | 'pico-w' = 'microbit-v2', python3?: string[]): ProjectDoc {
  const doc = newProject(board);
  return {
    ...doc,
    project: { ...doc.project, ...(python3 ? { python3 } : {}) },
    files: { ...doc.files, 'quiz.py': QUIZ, 'helpers.py': 'def ask(q):\n    return int(input(q))\n', 'words.txt': 'cat\ndog\n' },
  };
}

async function setup(doc = timesTables()) {
  const api = fakeApi({}, {}, { file: { open: vi.fn(async () => ({ ok: true as const, kind: 'mlab' as const, doc, name: 'Times tables', path: '/s/Times tables.mlab' })) } });
  const runs: { entry: string; stop: ReturnType<typeof vi.fn>; events: RunEvents }[] = [];
  const startRun: StartRun = (req, events) => { const r = { entry: req.entry, stop: vi.fn(), events }; runs.push(r); return { stop: r.stop, setInput: vi.fn(), type: vi.fn() }; };
  render(<App api={api} width={1440} startRun={startRun} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Open…' }));
  await screen.findByRole('group', { name: 'Project' });
  return { api, runs };
}

/** The file opened from the project's files, as a student opens it. */
function open(path: string) {
  const tab = screen.queryByRole('tab', { name: new RegExp(path.replace('.', '\\.')) });
  if (tab) { fireEvent.click(tab); return; }
  fireEvent.click(screen.getByRole('button', { name: 'Project files' }));
  const panel = screen.getByRole('complementary', { name: 'Project files' });
  fireEvent.doubleClick(within(panel).getByRole('treeitem', { name: path }));
  if (screen.queryByRole('complementary', { name: 'Project files' })) fireEvent.click(screen.getByRole('button', { name: 'Close the files' }));
}
const openMenu = () => { fireEvent.click(screen.getByRole('button', { name: 'More ways to run' })); return screen.getByRole('menu', { name: 'More ways to run' }); };
const radio = (name: RegExp) => screen.getByRole('menuitemradio', { name });
const runButton = (file: string) => screen.getByRole('button', { name: new RegExp(`^Run ${file.replace('.', '\\.')}`) });
const choosePython3 = () => { openMenu(); fireEvent.click(radio(/^Python 3 · on this computer/)); };

describe('M15.3 Run\'s menu, the tab and the Run button (screen 39)', () => {
  it('a micro:bit project\'s .py file: "quiz.py runs with" — MicroPython on the micro:bit until it is changed', async () => {
    await setup();
    open('quiz.py');
    const menu = openMenu();
    expect(within(menu).getByText('quiz.py runs with')).toBeInTheDocument();
    expect(radio(/^MicroPython · on the micro:bit/)).toHaveAttribute('aria-checked', 'true');
    expect(radio(/^MicroPython · on the micro:bit/)).toHaveAccessibleName(/The simulated micro:bit runs it/);
    expect(radio(/^Python 3 · on this computer/)).toHaveAttribute('aria-checked', 'false');
    expect(radio(/^Python 3 · on this computer/)).toHaveAccessibleName(/MicroLab's Python 3\.13, as in a Python 3 project/);
    expect(runButton('quiz.py')).toHaveTextContent(/^Run quiz\.py$/);
  });

  it('set to Python 3: the button and the tab say so, Run on doesn\'t apply — and it is kept for that file only', async () => {
    await setup();
    open('quiz.py');
    choosePython3();
    expect(runButton('quiz.py')).toHaveTextContent('Run quiz.py · Python 3');
    const tab = screen.getByRole('tab', { name: /quiz\.py/ });
    expect(tab.querySelector('svg.pylogo')).not.toBeNull();
    expect(tab).toHaveAttribute('title', 'quiz.py runs with Python 3');
    openMenu();
    expect(radio(/^Python 3 · on this computer/)).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('menuitem', { name: /Not for quiz\.py/ })).toHaveAttribute('aria-disabled', 'true');
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    open('main.py');
    expect(runButton('main.py')).toHaveTextContent(/^Run main\.py$/);
    expect(screen.getByRole('tab', { name: /main\.py/ }).querySelector('svg.pylogo')).toBeNull();
    open('quiz.py');
    expect(runButton('quiz.py')).toHaveTextContent('Run quiz.py · Python 3');
  });

  it('one undo step, kept in the project (saved with it)', async () => {
    const { api } = await setup();
    open('quiz.py');
    choosePython3();
    fireEvent.click(screen.getByRole('button', { name: /^Undo/ }));
    expect(runButton('quiz.py')).toHaveTextContent(/^Run quiz\.py$/);
    fireEvent.click(screen.getByRole('button', { name: /^Redo/ }));
    expect(runButton('quiz.py')).toHaveTextContent('Run quiz.py · Python 3');
    fireEvent.keyDown(window, { key: 's', metaKey: true, ctrlKey: true });
    await waitFor(() => expect(api.project.save).toHaveBeenCalled());
    const saved = (api.project.save as ReturnType<typeof vi.fn>).mock.calls.at(-1)![0] as ProjectDoc;
    expect(saved.project.python3).toEqual(['quiz.py']);
  });

  it('a project saved with it opens with it', async () => {
    await setup(timesTables('microbit-v2', ['quiz.py']));
    open('quiz.py');
    expect(runButton('quiz.py')).toHaveTextContent('Run quiz.py · Python 3');
  });

  it('micro:bit projects only (Q43): a Pico W project\'s menu is as it was', async () => {
    await setup(timesTables('pico-w', ['quiz.py']));
    open('quiz.py');
    openMenu();
    expect(screen.queryByText('quiz.py runs with')).toBeNull();
    expect(screen.queryByRole('menuitemradio', { name: /Python 3/ })).toBeNull();
    expect(runButton('quiz.py')).toHaveTextContent(/^Run quiz\.py$/);
  });
});

describe('M15.4 the shell in the Console, and one run at a time (screen 39b)', () => {
  it('Run runs it with Python 3 in a copy of the project\'s files — not on the micro:bit', async () => {
    const { api, runs } = await setup();
    open('quiz.py');
    choosePython3();
    fireEvent.click(runButton('quiz.py'));
    await waitFor(() => expect(api.python3.board.run).toHaveBeenCalled());
    const [files, entry] = (api.python3.board.run as ReturnType<typeof vi.fn>).mock.calls[0]!;
    expect(entry).toBe('quiz.py');
    expect(Object.keys(files as object).sort()).toEqual(['helpers.py', 'main.py', 'quiz.py', 'words.txt']);
    expect(runs).toHaveLength(0);
    expect(api.python3.run).not.toHaveBeenCalled();   // the Python 3 screen's session is another one
    expect(screen.getByRole('timer', { name: 'Running for' })).toHaveTextContent('· Python 3');
  });

  it('the Console becomes Python 3\'s shell: what it prints, input() answered, >>> after; the micro:bit still', async () => {
    const { api } = await setup();
    open('quiz.py');
    choosePython3();
    fireEvent.click(runButton('quiz.py'));
    const shell = await screen.findByRole('log', { name: 'Shell · Python 3' });
    expect(shell).toHaveTextContent("running quiz.py in a copy of the project's files: a file it writes isn't kept");
    fireEvent.click(screen.getByRole('button', { name: 'The board' }));   // folded away for quiz.py: brought back
    expect(screen.getByRole('note', { name: 'Python 3 is running' })).toHaveTextContent(/Python 3 is running quiz\.py, on this computer.*The micro:bit isn't running/);
    act(() => api.emitBoardPy({ out: 'Your name? ' }));
    act(() => api.emitBoardPy({ input: true }));
    const line = screen.getByRole('textbox', { name: /Type for quiz\.py/ });
    fireEvent.change(line, { target: { value: 'Sokha' } });
    fireEvent.keyDown(line, { key: 'Enter' });
    expect(api.python3.board.line).toHaveBeenCalledWith('Sokha');
    expect(shell).toHaveTextContent('Your name? Sokha');
    act(() => api.emitBoardPy({ ended: 'done' }));
    act(() => api.emitBoardPy({ prompt: '>>> ' }));
    expect(shell).toHaveTextContent('quiz.py ended. Its names are still here');
    expect(screen.getByRole('button', { name: /^Run quiz\.py/ })).toBeInTheDocument();   // idle again: Run, not Stop
  });

  it('Stop stops Python 3', async () => {
    const { api } = await setup();
    open('quiz.py');
    choosePython3();
    fireEvent.click(runButton('quiz.py'));
    fireEvent.click(await screen.findByRole('button', { name: /^Stop/ }));
    expect(api.python3.board.stop).toHaveBeenCalled();
  });

  it('a file run on the micro:bit after it ends Python 3 and brings back the board\'s console, its lines kept', async () => {
    const { api, runs } = await setup();
    fireEvent.click(runButton('main.py'));
    expect(runs).toHaveLength(1);
    act(() => runs[0]!.events.onOutput?.('hello from the micro:bit\n'));
    act(() => runs[0]!.events.onEnd({ output: '', trace: [], pwm: [], analog: [], display: [], sound: [], speech: [], bus: [], radio: [], parts: [], faults: [], ended: 'done' } as never));
    open('quiz.py');
    choosePython3();
    fireEvent.click(runButton('quiz.py'));
    await screen.findByRole('log', { name: 'Shell · Python 3' });
    act(() => api.emitBoardPy({ ended: 'done' }));
    act(() => api.emitBoardPy({ prompt: '>>> ' }));
    open('main.py');
    fireEvent.click(runButton('main.py'));
    expect(api.python3.board.stop).toHaveBeenCalled();
    expect(runs).toHaveLength(2);
    expect(screen.queryByRole('log', { name: 'Shell · Python 3' })).toBeNull();
    expect(screen.getByRole('log', { name: 'Console' })).toBeInTheDocument();
    expect(screen.queryByRole('note', { name: 'Python 3 is running' })).toBeNull();
  });

  it('one run at a time: while the micro:bit runs, F5 on a Python 3 file starts nothing — Stop first', async () => {
    const { api, runs } = await setup();
    open('quiz.py');
    choosePython3();
    open('main.py');
    fireEvent.click(runButton('main.py'));
    expect(runs).toHaveLength(1);
    open('quiz.py');
    fireEvent.keyDown(window, { key: 'F5' });
    expect(api.python3.board.run).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /^Stop/ })).toBeInTheDocument();
  });

  it('while Python 3 runs, F5 starts nothing either; Shift+F5 stops it', async () => {
    const { api, runs } = await setup(timesTables('microbit-v2', ['quiz.py']));
    open('quiz.py');
    fireEvent.keyDown(window, { key: 'F5' });
    await waitFor(() => expect(api.python3.board.run).toHaveBeenCalledTimes(1));
    fireEvent.keyDown(window, { key: 'F5' });
    expect(api.python3.board.run).toHaveBeenCalledTimes(1);
    expect(runs).toHaveLength(0);
    fireEvent.keyDown(window, { key: 'F5', shiftKey: true });
    expect(api.python3.board.stop).toHaveBeenCalled();
  });
});

describe('M15 gate (the teacher, 2026-12-15): the micro:bit folds away for a file that runs with Python 3', () => {
  const circuit = () => screen.queryByRole('region', { name: 'Circuit' });
  const boardButton = () => screen.getByRole('button', { name: 'The board' });

  it('set to Python 3, the board folds away and the code takes the width; main.py brings it back', async () => {
    await setup();
    open('quiz.py');
    expect(circuit()).toBeInTheDocument();
    choosePython3();
    expect(circuit()).toBeNull();
    expect(boardButton()).toHaveAttribute('aria-pressed', 'false');
    open('main.py');
    expect(circuit()).toBeInTheDocument();
    open('quiz.py');
    expect(circuit()).toBeNull();
  });

  it('its run keeps it folded; a micro:bit run after brings it back', async () => {
    const { api, runs } = await setup();
    open('quiz.py');
    choosePython3();
    fireEvent.click(runButton('quiz.py'));
    await screen.findByRole('log', { name: 'Shell · Python 3' });
    expect(circuit()).toBeNull();
    act(() => api.emitBoardPy({ ended: 'done' }));
    act(() => api.emitBoardPy({ prompt: '>>> ' }));
    fireEvent.click(screen.getByRole('button', { name: 'More ways to run' }));
    fireEvent.click(screen.getByRole('menuitem', { name: /^Run main\.py/ }));
    expect(runs.map((r) => r.entry)).toEqual(['main.py']);
    expect(circuit()).toBeInTheDocument();
  });

  it('its button brings it back for that file for now — not the choice kept for next time; back to MicroPython shows it', async () => {
    const { api } = await setup();
    open('quiz.py');
    choosePython3();
    fireEvent.click(boardButton());
    expect(circuit()).toBeInTheDocument();
    expect(boardButton()).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(boardButton());
    expect(circuit()).toBeNull();
    expect(api.settings.set).not.toHaveBeenCalledWith('boardPanel', expect.anything());
    openMenu();
    fireEvent.click(radio(/^MicroPython · on the micro:bit/));
    expect(circuit()).toBeInTheDocument();
  });

  it('folded by the student\'s own choice: still folded for main.py, as before', async () => {
    await setup();
    fireEvent.click(boardButton());
    expect(circuit()).toBeNull();
    open('quiz.py');
    choosePython3();
    fireEvent.click(boardButton());   // shown for quiz.py now…
    expect(circuit()).toBeInTheDocument();
    open('main.py');                  // …and main.py, the choice turned back on
    expect(circuit()).toBeInTheDocument();
  });
});

describe('M15.5 a file that uses the micro:bit (screen 39c)', () => {
  it('Python 3 greyed for main.py, saying which line', async () => {
    await setup();
    openMenu();
    const p3 = radio(/^Python 3 · on this computer/);
    expect(p3).toHaveAttribute('aria-disabled', 'true');
    expect(p3).toHaveAccessibleName(/main\.py uses the micro:bit \(line 1: from microbit import \*\)\. Python 3 on this computer has no micro:bit\./);
  });

  it('a project opened with a file set to Python 3 that uses the micro:bit sets it back, and says so', async () => {
    const doc = timesTables('microbit-v2', ['quiz.py']);
    await setup({ ...doc, files: { ...doc.files, 'quiz.py': 'from microbit import *\ndisplay.scroll("hi")\n' } });
    expect(await screen.findByRole('alert')).toHaveTextContent('quiz.py uses the micro:bit now, so it runs on the micro:bit again.');
    open('quiz.py');
    expect(runButton('quiz.py')).toHaveTextContent(/^Run quiz\.py$/);
  });

  it('There\'s no micro:bit in Python 3: Run quiz.py on the micro:bit sets it back and runs it there', async () => {
    const doc = timesTables('microbit-v2', ['quiz.py']);
    const { api, runs } = await setup({ ...doc, files: { ...doc.files, 'quiz.py': 'import random\nfrom badges import show\n', 'badges.py': 'from microbit import *\n' } });
    open('quiz.py');
    fireEvent.click(runButton('quiz.py'));
    await screen.findByRole('log', { name: 'Shell · Python 3' });
    act(() => api.emitBoardPy({ err: 'Traceback (most recent call last):\n  File "quiz.py", line 2, in <module>\n  File "badges.py", line 1, in <module>\nModuleNotFoundError: No module named \'microbit\'\n' }));
    act(() => api.emitBoardPy({ ended: 'error', error: { type: 'ModuleNotFoundError', message: "No module named 'microbit'", file: 'quiz.py', line: 2 } }));
    act(() => api.emitBoardPy({ prompt: '>>> ' }));   // the runner waits at >>> after an error, as after an end
    const shell = screen.getByRole('log', { name: 'Shell · Python 3' });
    expect(shell).toHaveTextContent("There's no micro:bit in Python 3.");
    expect(shell).toHaveTextContent('badges.py uses the micro:bit');
    fireEvent.click(within(shell).getByRole('button', { name: 'Run quiz.py on the micro:bit' }));
    expect(runs.map((r) => r.entry)).toEqual(['quiz.py']);
    expect(api.python3.board.stop).toHaveBeenCalled();   // its >>> ended
    expect(screen.getByRole('log', { name: 'Console' })).toBeInTheDocument();
    act(() => runs[0]!.events.onEnd({ output: '', trace: [], pwm: [], analog: [], display: [], sound: [], speech: [], bus: [], radio: [], parts: [], faults: [], ended: 'done' } as never));
    expect(runButton('quiz.py')).toHaveTextContent(/^Run quiz\.py$/);   // set back to MicroPython
  });
});
