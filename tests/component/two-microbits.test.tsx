import { act, fireEvent, render, renderHook, screen, within } from '@testing-library/react';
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
