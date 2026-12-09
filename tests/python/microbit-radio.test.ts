import { describe, expect, it } from 'vitest';
import { VirtualClock } from '../../src/sim/clock';
import { Control } from '../../src/sim/control';
import { RADIO_ANY, RADIO_SLOTS, textMessage, writeRadio, type Air, type RadioSettings } from '../../src/sim/radio';
import { runProject, type RunResult } from '../../src/sim/run';
import { nodeLoader } from './vm';

/** M7 (the teacher's requests): the micro:bit's radio (modradio.c's calls and errors) — what it sends goes to the
 *  window, what another micro:bit sends waits in its queue — and the accelerometer's postures and moments from the
 *  micro:bit card: face down, freefall, 3g. */
const SLOTS = ['board:accelx', 'board:accely', 'board:accelz', ...RADIO_SLOTS];
const run = async (lines: string[], opts: { radioIn?: [number, string | Air][]; control?: Control; onRadioSettings?: (r: RadioSettings) => void } = {}): Promise<RunResult> =>
  runProject(await nodeLoader(), { board: 'microbit-v2', files: { 'main.py': `${lines.join('\n')}\n` }, clock: new VirtualClock(), maxUs: 2e6, ...opts });
const out = (r: RunResult) => r.output.split('\n').filter((l) => l && !l.startsWith('MicroPython'));
const hex = (s: string) => [...new TextEncoder().encode(s)].map((b) => b.toString(16).padStart(2, '0')).join('');

describe('M7 the micro:bit\'s radio', () => {
  it('off when the program starts: sending says so, as the micro:bit does', async () => {
    const r = await run(['import radio', "radio.send('hi')"]);
    expect(r.error).toMatchObject({ type: 'ValueError', message: 'radio is not enabled' });
  });

  it('send() a string: its 3-byte header and the text, to the window; send_bytes() as they are', async () => {
    const r = await run(['import radio', 'radio.on()', 'radio.config(group=23)', "radio.send('hello')", "radio.send_bytes(b'\\x05AB')"]);
    expect(r.error).toBeUndefined();
    expect(r.radio.map(([, h]) => h)).toEqual([`010001${hex('hello')}`, '054142']);
    expect(r.bus.some(([, e]) => e === 'radio channel=7 group=23 send 01 00 01 68 65 6c 6c 6f')).toBe(true);
  });

  it('a message from another micro:bit waits: receive() gives it, then None; receive_full() its rssi and time', async () => {
    const r = await run(['import radio', 'from microbit import sleep', 'radio.on()', 'print(radio.receive())', 'sleep(200)',
      'print(radio.receive())', 'print(radio.receive())', 'sleep(200)', 'm, rssi, t = radio.receive_full()', 'print(m, rssi, t > 0)'],
    { radioIn: [[100_000, 'hello'], [300_000, 'again']] });
    expect(out(r)).toEqual(['None', 'hello', 'None', "b'\\x01\\x00\\x01again' -45 True"]);
  });

  it('a queue of 3 (config(queue=…)); with the radio off nothing waits; a setting out of range is an error', async () => {
    const r = await run(['import radio', 'from microbit import sleep', 'radio.on()', 'sleep(100)', 'print([radio.receive() for _ in range(4)])',
      'radio.off()', 'sleep(100)', 'radio.on()', 'print(radio.receive())', 'radio.config(group=300)'],
    { radioIn: [[10_000, 'a'], [20_000, 'b'], [30_000, 'c'], [40_000, 'd'], [150_000, 'lost']] });
    expect(out(r).slice(0, 2)).toEqual(["['a', 'b', 'c', None]", 'None']);
    expect(r.error).toMatchObject({ type: 'ValueError', message: "value out of range for argument 'group'" });
  });

  it('the window\'s message (the micro:bit card\'s Send): its bytes in the radio slots — lost if the radio is off then', async () => {
    const control = new Control(SLOTS);
    const send = (text: string) => writeRadio((n, v) => control.setInput(n, v), (n) => control.input(control.names.indexOf(n)),
      { hex: textMessage(text), channel: RADIO_ANY, group: RADIO_ANY });
    send('early');   // before the program turns its radio on
    let sleeps = 0;
    const r = await runProject(await nodeLoader(), {
      board: 'microbit-v2', clock: new VirtualClock(), maxUs: 2e6, control, onSleep: () => { if (++sleeps === 1) send('ping'); },
      files: { 'main.py': ['import radio', 'from microbit import sleep', 'radio.on()', 'sleep(10)', 'print(radio.receive())', 'print(radio.receive())', ''].join('\n') },
    });
    expect(out(r)).toEqual(['ping', 'None']);
  });
});

/** M14 (F-126): two micro:bits, each its own program — what one sends, with its channel and group, reaches the other
 *  only on the same channel and group. Here micro:bit 1 runs first and its messages are given to micro:bit 2's run at
 *  their times (the window carries them while both run). */
describe('M14 the radio between two micro:bits', () => {
  const sender = ['import radio', 'from microbit import sleep', 'radio.config(group=1)', 'radio.on()', 'sleep(50)', "radio.send('hello')",
    "radio.send_bytes(b'\\x05AB')", 'radio.config(channel=9)', "radio.send('far')"];
  const sent = async () => {
    const said: [string, number, number][] = [];
    const r = await runProject(await nodeLoader(), { board: 'microbit-v2', files: { 'main.py': `${sender.join('\n')}\n` }, clock: new VirtualClock(), maxUs: 2e6,
      onRadio: (hex, channel, group) => said.push([hex, channel, group]) });
    return { r, said };
  };

  it('every message sent carries its channel and group, in the result and as it goes', async () => {
    const { r, said } = await sent();
    expect(r.error).toBeUndefined();
    expect(said).toEqual([[`010001${hex('hello')}`, 7, 1], ['054142', 7, 1], [`010001${hex('far')}`, 9, 1]]);
    expect(r.radio.map(([, h, c, g]) => [h, c, g])).toEqual(said);
  });

  it('micro:bit 2 on the same group hears "hello" and the bytes, not the message on another channel', async () => {
    const { r: one } = await sent();
    const air = one.radio.map(([at, h, channel, group]) => [at, { hex: h, channel, group }] as [number, Air]);
    const two = await run(['import radio', 'from microbit import sleep', 'radio.config(group=1)', 'radio.on()', 'sleep(300)',
      'print(radio.receive())', 'print(radio.receive_bytes())', 'print(radio.receive())'], { radioIn: air });
    expect(out(two)).toEqual(['hello', "b'\\x05AB'", 'None']);
  });

  it('micro:bit 2 on another group hears nothing', async () => {
    const { r: one } = await sent();
    const air = one.radio.map(([at, h, channel, group]) => [at, { hex: h, channel, group }] as [number, Air]);
    const two = await run(['import radio', 'from microbit import sleep', 'radio.config(group=2)', 'radio.on()', 'sleep(300)', 'print(radio.receive())'], { radioIn: air });
    expect(out(two)).toEqual(['None']);
  });

  it('its settings are told as they change: on, the channel and the group', async () => {
    const told: RadioSettings[] = [];
    await run(['import radio', 'radio.config(group=4)', 'radio.on()', 'radio.config(channel=12)', 'radio.off()'], { onRadioSettings: (x) => told.push(x) });
    expect(told).toEqual([{ on: false, channel: 7, group: 4 }, { on: true, channel: 7, group: 4 }, { on: true, channel: 12, group: 4 }, { on: false, channel: 12, group: 4 }]);
  });

  it('several messages written while it sleeps wait in its queue of 3 (the window\'s ring keeps 4); the 4th is lost', async () => {
    const control = new Control(SLOTS);
    const send = (text: string, group: number) => writeRadio((n, v) => control.setInput(n, v), (n) => control.input(control.names.indexOf(n)),
      { hex: textMessage(text), channel: 7, group });
    let sleeps = 0;
    const r = await runProject(await nodeLoader(), {
      board: 'microbit-v2', clock: new VirtualClock(), maxUs: 2e6, control,
      onSleep: () => { if (++sleeps === 1) { send('a', 1); send('x', 2); send('b', 1); send('c', 1); send('d', 1); } },
      files: { 'main.py': ['import radio', 'from microbit import sleep', 'radio.config(group=1)', 'radio.on()', 'sleep(100)', 'print([radio.receive() for _ in range(4)])', ''].join('\n') },
    });
    // a and x went out of the ring of 4 before it was read: b, c, d heard (x on group 2 never would be)
    expect(out(r)).toEqual(["['b', 'c', 'd', None]"]);
  });

  it('the card\'s message is cut at a whole letter: a long Khmer message is received, not a UnicodeError', async () => {
    const khmer = 'សួស្តីពិភពលោកទាំងមូល';
    const m = textMessage(khmer);
    expect(m.length / 2).toBeLessThanOrEqual(32);
    const r = await run(['import radio', 'from microbit import sleep', 'radio.on()', 'sleep(200)', 'm = radio.receive()', 'print(m)', `print(${JSON.stringify(khmer)}.startswith(m))`],
      { radioIn: [[100_000, { hex: m, channel: RADIO_ANY, group: RADIO_ANY }]] });
    expect(r.error).toBeUndefined();
    expect(out(r)[1]).toBe('True');
  });
});

describe('M7 the accelerometer\'s postures and moments (the micro:bit card)', () => {
  it.each([[[0, 0, 1024], 'face down'], [[0, 0, 0], 'freefall'], [[0, 0, -3500], '3g'], [[0, 0, -9000], '8g'], [[-1024, 0, 0], 'left'], [[0, 1024, 0], 'up']] as const)(
    '%j is %s', async (v, gesture) => {
      const control = new Control(SLOTS);
      control.setInput('board:accelx', v[0]);
      control.setInput('board:accely', v[1]);
      control.setInput('board:accelz', v[2]);
      const r = await run(['from microbit import *', 'print(accelerometer.current_gesture())', 'print(accelerometer.get_z())'], { control });
      expect(out(r)).toEqual([gesture, String(v[2])]);
    });
});
