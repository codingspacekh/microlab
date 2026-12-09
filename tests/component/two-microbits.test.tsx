import { act, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { addMicrobit } from '@lib/editor';
import { newProject, type ProjectDoc } from '@lib/project';
import type { StartRun } from '../../src/renderer/app/useRun';
import { useRuns } from '../../src/renderer/app/useRuns';
import type { RunEvents } from '../../src/renderer/sim-client';
import type { RunResult } from '../../src/sim/run';
import { App } from '../../src/renderer/app/App';
import { fakeApi } from './fake-api';
import { newProjectFromStart } from './new-project';

/** M14.3 (F-126, screen 38): Run with two micro:bits — two runs, each its own file; Stop ends both; an error ends one;
 *  what one sends by radio the window gives the other, and the radio list says who heard it, or why not. */
type Started = { doc: ProjectDoc; entry: string; events: RunEvents; setInput: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn> };

function setup() {
  const runs: Started[] = [];
  const start: StartRun = (req, events) => {
    const r = { ...req, events, setInput: vi.fn(), stop: vi.fn() };
    runs.push(r);
    return { stop: r.stop, setInput: r.setInput, close: vi.fn(), type: vi.fn() };
  };
  const hook = renderHook(() => useRuns(start));
  return { runs, hook };
}
const two = () => addMicrobit(newProject('microbit-v2'));
const ended = (how: RunResult['ended'], extra: Partial<RunResult> = {}): RunResult =>
  ({ output: '', trace: [], pwm: [], analog: [], display: [], sound: [], speech: [], bus: [], radio: [], parts: [], faults: [], ended: how, ...extra });
const ring = (calls: unknown[][]) => calls.filter(([n]) => String(n).startsWith('radio:')).map(([n, v]) => `${String(n)}=${String(v)}`);

describe('M14.3 two micro:bits run together', () => {
  it('Run starts micro:bit 1 with the open file and micro:bit 2 with its own, alone; its console beside', () => {
    const { runs, hook } = setup();
    act(() => hook.result.current.run(two(), 'main.py', 'BBC micro:bit V2'));
    expect(runs.map((r) => r.entry)).toEqual(['main.py', 'microbit2.py']);
    expect(runs[1]!.doc.project).toMatchObject({ parts: [], wires: [], gpioBoard: false });
    expect(hook.result.current.second?.state.console[0]?.text).toContain('running microbit2.py');
  });

  it('micro:bit 2\'s file open: micro:bit 1 runs main.py, not it', () => {
    const { runs, hook } = setup();
    act(() => hook.result.current.run(two(), 'microbit2.py', 'BBC micro:bit V2'));
    expect(runs.map((r) => r.entry)).toEqual(['main.py', 'microbit2.py']);
  });

  it('a project without micro:bit 2 runs one, as before', () => {
    const { runs, hook } = setup();
    act(() => hook.result.current.run(newProject('microbit-v2'), 'main.py', 'BBC micro:bit V2'));
    expect(runs).toHaveLength(1);
    expect(hook.result.current.second).toBeUndefined();
  });

  it('Stop stops both', () => {
    const { runs, hook } = setup();
    act(() => hook.result.current.run(two(), 'main.py', 'BBC micro:bit V2'));
    act(() => hook.result.current.stop());
    expect(runs[0]!.stop).toHaveBeenCalled();
    expect(runs[1]!.stop).toHaveBeenCalled();
  });

  it('an error ends only its own micro:bit: the other runs on, and the run with it', () => {
    const { runs, hook } = setup();
    act(() => hook.result.current.run(two(), 'main.py', 'BBC micro:bit V2'));
    act(() => runs[0]!.events.onEnd(ended('error', { error: { type: 'NameError', message: "name 'x' isn't defined", line: 3 } })));
    expect(hook.result.current.first.status).toBe('idle');
    expect(hook.result.current.state.status).toBe('running');
    expect(hook.result.current.second?.state.status).toBe('running');
    act(() => runs[1]!.events.onEnd(ended('done')));
    expect(hook.result.current.state.status).toBe('idle');
  });

  it('micro:bit 1 sends on group 1: micro:bit 2 on group 1 has it written in its ring, and the list says it heard it', () => {
    const { runs, hook } = setup();
    act(() => hook.result.current.run(two(), 'main.py', 'BBC micro:bit V2'));
    act(() => runs[1]!.events.onBoard({ pins: {}, radioSettings: { on: true, channel: 7, group: 1 } }));
    act(() => runs[0]!.events.onBoard({ pins: {}, radio: [{ hex: '0100016869', channel: 7, group: 1 }] }));
    expect(ring(runs[1]!.setInput.mock.calls)).toEqual(['radio:0:0=1', 'radio:0:1=0', 'radio:0:2=1', 'radio:0:3=104', 'radio:0:4=105',
      'radio:0:len=5', 'radio:0:ch=7', 'radio:0:grp=1', 'radio:seq=1']);
    expect(runs[0]!.setInput).not.toHaveBeenCalled();
    expect(hook.result.current.radio).toMatchObject([{ from: 1, heard: [2] }]);
  });

  it('micro:bit 2 on another group, or its radio off: not heard, and why', () => {
    const { runs, hook } = setup();
    act(() => hook.result.current.run(two(), 'main.py', 'BBC micro:bit V2'));
    act(() => runs[1]!.events.onBoard({ pins: {}, radioSettings: { on: true, channel: 7, group: 2 } }));
    act(() => runs[0]!.events.onBoard({ pins: {}, radio: [{ hex: '0100016869', channel: 7, group: 1 }] }));
    act(() => runs[1]!.events.onBoard({ pins: {}, radioSettings: { on: false, channel: 7, group: 1 } }));
    act(() => runs[0]!.events.onBoard({ pins: {}, radio: [{ hex: '0100016869', channel: 7, group: 1 }] }));
    act(() => runs[0]!.events.onBoard({ pins: {}, radioSettings: { on: true, channel: 9, group: 1 } }));
    act(() => runs[1]!.events.onBoard({ pins: {}, radio: [{ hex: '01000161', channel: 7, group: 1 }] }));
    expect(hook.result.current.radio.map((n) => [n.from, n.heard, n.why])).toEqual([
      [1, [], 'micro:bit 2 is on group 2'], [1, [], "micro:bit 2's radio is off"], [2, [], 'micro:bit 1 is on channel 9']]);
  });

  it('the card\'s message to micro:bit 2 goes in its ring, not micro:bit 1\'s', () => {
    const { runs, hook } = setup();
    act(() => hook.result.current.run(two(), 'main.py', 'BBC micro:bit V2'));
    act(() => hook.result.current.second!.hear({ hex: '01000161', channel: -1, group: -1 }));
    expect(ring(runs[1]!.setInput.mock.calls)).toContain('radio:seq=1');
    expect(ring(runs[0]!.setInput.mock.calls)).toEqual([]);
  });

  it('micro:bit 2\'s file missing: micro:bit 1 runs alone and micro:bit 2\'s console says why', () => {
    const { runs, hook } = setup();
    const doc = two();
    act(() => hook.result.current.run({ ...doc, files: { 'main.py': doc.files['main.py']! } }, 'main.py', 'BBC micro:bit V2'));
    expect(runs).toHaveLength(1);
    expect(hook.result.current.second?.state.console.map((c) => c.text).join('')).toContain('micro:bit 2 runs microbit2.py, and the project has no file of that name');
  });
});

/** M14.4 (screen 38b): Another micro:bit from the parts panel's micro:bit group; micro:bit 2 drawn with its tag; its
 *  inspector (the file it runs, Delete); its file opened; one undo step. */
describe('M14.7 one micro:bit sending, nobody to hear it', () => {
  it('a message micro:bit 1 sends with no micro:bit 2: in the list, heard by nobody, and why', () => {
    const { runs, hook } = setup();
    act(() => hook.result.current.run({ ...newProject('microbit-v2'), files: { 'main.py': 'import radio' } }, 'main.py', 'BBC micro:bit V2'));
    act(() => runs[0]!.events.onBoard({ pins: {}, radio: [{ hex: '01000168656c6c6f', channel: 7, group: 1 }] }));
    expect(hook.result.current.radio).toEqual([expect.objectContaining({ from: 1, heard: [], why: "there's no micro:bit 2" })]);
    expect(hook.result.current.second).toBeUndefined();
  });
});

describe('M14.4 another micro:bit on the canvas', () => {
  async function app() {
    render(<App api={fakeApi()} width={1440} />);
    await newProjectFromStart('New micro:bit project');
    fireEvent.click(screen.getByRole('button', { name: 'Parts' }));
    const svg = () => screen.getByRole('application', { name: 'Circuit canvas' });
    const another = () => within(screen.getByRole('group', { name: 'micro:bit' })).queryByRole('button', { name: /^Another micro:bit/ });
    return { svg, another };
  }

  it('clicked in: micro:bit 2 drawn beside micro:bit 1, both tagged, its inspector shown, microbit2.py opened', async () => {
    const s = await app();
    fireEvent.click(s.another()!);
    expect(within(s.svg()).getByRole('img', { name: 'micro:bit 2' })).toHaveClass('alone');
    expect([...s.svg().querySelectorAll('.mbtag')].map((t) => t.textContent)).toEqual(['1micro:bit 1main.py', '2micro:bit 2microbit2.py']);
    const inspector = screen.getByRole('complementary', { name: 'Inspector' });
    expect(inspector).toHaveTextContent('micro:bit 2');
    expect(within(inspector).getByRole('combobox', { name: 'The file micro:bit 2 runs' })).toHaveTextContent('microbit2.py');
    expect(screen.getByRole('tab', { name: /microbit2\.py/ })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('textbox', { name: 'microbit2.py' })).toHaveTextContent('radio.receive()');
    expect(s.another()).toBeNull();   // two at most
  });

  it('its file changed in the inspector; Delete takes micro:bit 2 away and leaves its file', async () => {
    const s = await app();
    fireEvent.click(s.another()!);
    const inspector = () => screen.getByRole('complementary', { name: 'Inspector' });
    fireEvent.click(within(inspector()).getByRole('combobox', { name: 'The file micro:bit 2 runs' }));
    fireEvent.click(screen.getByRole('option', { name: 'main.py' }));
    expect([...s.svg().querySelectorAll('.mbtag')].map((t) => t.textContent)).toEqual(['1micro:bit 1main.py', '2micro:bit 2main.py']);
    fireEvent.click(within(inspector()).getByRole('button', { name: /Delete micro:bit 2/ }));
    expect(within(s.svg()).queryByRole('img', { name: 'micro:bit 2' })).toBeNull();
    expect(screen.getByRole('tab', { name: /microbit2\.py/ })).toBeInTheDocument();
    expect(s.another()).not.toBeNull();
  });

  it('Undo takes it away, the Delete key too', async () => {
    const s = await app();
    fireEvent.click(s.another()!);
    fireEvent.click(within(screen.getByRole('group', { name: 'Undo and redo' })).getByRole('button', { name: 'Undo' }));
    expect(within(s.svg()).queryByRole('img', { name: 'micro:bit 2' })).toBeNull();
    fireEvent.click(s.another()!);
    fireEvent.keyDown(s.svg(), { key: 'Delete' });
    expect(within(s.svg()).queryByRole('img', { name: 'micro:bit 2' })).toBeNull();
  });
});

/** M14.5 (screen 38): while both run, the micro:bit card works on the one chosen at its top (or clicked last); its
 *  Radio list has both micro:bits' messages; a message is drawn on its way. */
describe('M14.5 the card and the radio while two micro:bits run', () => {
  async function running() {
    const runs: Started[] = [];
    const start: StartRun = (req, events) => {
      const r = { ...req, events, setInput: vi.fn(), stop: vi.fn() };
      runs.push(r);
      return { stop: r.stop, setInput: r.setInput, close: vi.fn(), type: vi.fn() };
    };
    render(<App api={fakeApi()} width={1440} startRun={start} audio={() => null} />);
    await newProjectFromStart('New micro:bit project');
    fireEvent.click(screen.getByRole('button', { name: 'Parts' }));
    fireEvent.click(within(screen.getByRole('group', { name: 'micro:bit' })).getByRole('button', { name: /^Another micro:bit/ }));
    fireEvent.click(screen.getByRole('button', { name: /^Run microbit2\.py/ }));
    const card = () => within(screen.getByRole('group', { name: 'micro:bit inputs' }));
    return { runs, card };
  }

  it('Run starts both; the status bar says 2 micro:bits; the console has a pane for each', async () => {
    const s = await running();
    expect(s.runs.map((r) => r.entry)).toEqual(['main.py', 'microbit2.py']);
    expect(screen.getByRole('status')).toHaveTextContent(/2 micro:bits \+ 0 parts/);
    expect(screen.getByRole('log', { name: 'Console of micro:bit 1' })).toBeInTheDocument();
    expect(screen.getByRole('log', { name: 'Console of micro:bit 2' })).toHaveTextContent('running microbit2.py');
  });

  it('the card works on micro:bit 1, then on micro:bit 2 when it is chosen at its top', async () => {
    const s = await running();
    fireEvent.mouseDown(s.card().getByRole('button', { name: 'A' }));
    fireEvent.mouseUp(window);
    expect(s.runs[0]!.setInput).toHaveBeenCalledWith('pressed:board.A', 1);
    fireEvent.click(s.card().getByRole('radio', { name: 'micro:bit 2' }));
    fireEvent.mouseDown(s.card().getByRole('button', { name: 'B' }));
    fireEvent.mouseUp(window);
    expect(s.runs[1]!.setInput).toHaveBeenCalledWith('pressed:board.B', 1);
    expect(s.runs[0]!.setInput).not.toHaveBeenCalledWith('pressed:board.B', 1);
  });

  it('a message micro:bit 1 sends: in the radio list with who heard it, and drawn on its way', async () => {
    const s = await running();
    act(() => s.runs[1]!.events.onBoard({ pins: {}, radioSettings: { on: true, channel: 7, group: 1 } }));
    act(() => s.runs[0]!.events.onBoard({ pins: {}, radio: [{ hex: '01000168656c6c6f', channel: 7, group: 1 }] }));
    const list = s.card().getByRole('list', { name: 'Radio messages' });
    expect(within(list).getAllByRole('listitem').map((l) => l.textContent)).toEqual(['1"hello"group 1 →2heard it']);
    const svg = screen.getByRole('application', { name: 'Circuit canvas' });
    expect(svg.querySelector('[data-radio-flight]')).toHaveAttribute('data-radio-flight', '1 "hello" heard');
    act(() => s.runs[0]!.events.onBoard({ pins: {}, radio: [{ hex: '01000161', channel: 7, group: 3 }] }));
    expect(within(list).getAllByRole('listitem').at(-1)).toHaveTextContent('"a"group 3 →nobody: micro:bit 2 is on group 1');
  });

  it('the card\'s message goes to the micro:bit chosen', async () => {
    const s = await running();
    fireEvent.click(s.card().getByRole('radio', { name: 'micro:bit 2' }));
    act(() => s.runs[1]!.events.onBoard({ pins: {}, radioSettings: { on: true, channel: 7, group: 1 } }));
    fireEvent.change(s.card().getByRole('textbox', { name: 'A message to micro:bit 2 from a third micro:bit' }), { target: { value: 'hi' } });
    fireEvent.click(s.card().getByRole('button', { name: 'Send' }));
    expect(s.runs[1]!.setInput).toHaveBeenLastCalledWith('radio:seq', 1);
    expect(s.runs[0]!.setInput).not.toHaveBeenCalledWith('radio:seq', 1);
  });
});

/** M14.7 (screen 38c): a micro:bit project whose program uses radio, without micro:bit 2: its place beside micro:bit 1
 *  with Add micro:bit 2; a message sent is drawn as heard by nobody, and the card's list says why. */
describe('M14.7 micro:bit 2\'s place, with Add micro:bit 2', () => {
  const SENDER = 'from microbit import *\nimport radio\nradio.on()\nwhile True:\n    if button_a.was_pressed():\n        radio.send("hello")\n    sleep(20)\n';
  async function opened(files: Record<string, string>) {
    const runs: Started[] = [];
    const start: StartRun = (req, events) => {
      const r = { ...req, events, setInput: vi.fn(), stop: vi.fn() };
      runs.push(r);
      return { stop: r.stop, setInput: r.setInput, close: vi.fn(), type: vi.fn() };
    };
    const d: ProjectDoc = { project: { ...newProject('microbit-v2').project, title: 'Communication' }, files };
    const api = fakeApi({ open: vi.fn(async () => ({ ok: true as const, path: '/s/c.mlab', name: 'Communication', doc: d })) });
    render(<App api={api} width={1440} startRun={start} audio={() => null} />);
    await newProjectFromStart('New micro:bit project');
    fireEvent.click(screen.getByRole('button', { name: 'Project menu' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Open a project…' }));
    await waitFor(() => expect(screen.getByRole('group', { name: 'Project' })).toHaveTextContent('Communication'));
    const svg = () => screen.getByRole('application', { name: 'Circuit canvas' });
    const place = () => svg().querySelector('[data-microbit-place]');
    const add = () => within(svg()).queryByRole('button', { name: 'Add micro:bit 2' });
    return { runs, svg, place, add };
  }

  it('drawn beside micro:bit 1 when a program uses radio: it says micro:bit 2 would run microbit2.py', async () => {
    const s = await opened({ 'main.py': SENDER, 'microbit2.py': 'mine' });
    expect(s.place()).toHaveTextContent(/No micro:bit to hear it.*main\.py sends by radio.*it runs microbit2\.py/);
    expect(s.add()).toBeInTheDocument();
  });

  it('not for a program without radio', async () => {
    const s = await opened({ 'main.py': 'print(1)\n' });
    expect(s.place()).toBeNull();
  });

  it('Add micro:bit 2: micro:bit 2 in its place running the microbit2.py there, kept as it was; one undo brings the place back', async () => {
    const s = await opened({ 'main.py': SENDER, 'microbit2.py': 'mine' });
    fireEvent.click(s.add()!);
    expect(within(s.svg()).getByRole('img', { name: 'micro:bit 2' })).toBeInTheDocument();
    expect(s.place()).toBeNull();
    expect(screen.getByRole('textbox', { name: 'microbit2.py' })).toHaveTextContent('mine');
    fireEvent.click(within(screen.getByRole('group', { name: 'Undo and redo' })).getByRole('button', { name: 'Undo' }));
    expect(within(s.svg()).queryByRole('img', { name: 'micro:bit 2' })).toBeNull();
    expect(s.place()).not.toBeNull();
  });

  it('running alone: a message sent is drawn as heard by nobody; the card says why, and its Add micro:bit 2 stops the run and adds it', async () => {
    const s = await opened({ 'main.py': SENDER });
    fireEvent.click(screen.getByRole('button', { name: /^Run main\.py/ }));
    act(() => s.runs[0]!.events.onBoard({ pins: {}, radio: [{ hex: '01000168656c6c6f', channel: 7, group: 1 }] }));
    expect(s.svg().querySelector('[data-radio-flight]')).toHaveAttribute('data-radio-flight', '1 "hello" lost');
    const card = within(screen.getByRole('group', { name: 'micro:bit inputs' }));
    expect(card.getByRole('list', { name: 'Radio messages sent' })).toHaveTextContent('"hello"group 1 →nobody: there\'s no micro:bit 2');
    fireEvent.click(card.getByRole('button', { name: 'Add micro:bit 2' }));
    expect(s.runs[0]!.stop).toHaveBeenCalled();
    expect(within(s.svg()).getByRole('img', { name: 'micro:bit 2' })).toBeInTheDocument();
  });
});
