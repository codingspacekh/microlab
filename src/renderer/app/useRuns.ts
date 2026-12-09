import { useCallback, useRef, useState } from 'react';
import { runsOf } from '@lib/editor';
import type { ProjectDoc } from '@lib/project';
import { hears, type Air, type RadioSettings } from '../../sim/radio';
import { startRun as realStart } from '../sim-client';
import { useRun, type RunState, type StartRun } from './useRun';

/**
 * The simulator's runs (M14, F-126, screen 38): the project's micro:bit — or Pico W, or ESP32 — and, in a micro:bit
 * project with micro:bit 2, micro:bit 2 running its own file beside it. Run, Stop and Restart act on both; each has
 * its own console, display and end. What one sends by radio the window gives the other; the radio list says who
 * sent what and who heard it, or why not.
 *
 * It has `useRun`'s calls for micro:bit 1 (the app's run as before M14), and `second` for micro:bit 2.
 */
export interface RadioNote {
  /** 1: micro:bit 1 sent it; 2: micro:bit 2; 0: the card ("from another micro:bit"). */
  from: 0 | 1 | 2;
  m: Air;
  /** Who heard it (1, 2), or no one. */
  heard: (1 | 2)[];
  /** Why the other micro:bit didn't hear it: "micro:bit 1 is on group 1", "micro:bit 2's radio is off". */
  why?: string;
  /** A count, to key the list. */
  n: number;
}

/** The radio list keeps this many. */
const NOTES = 8;

export function useRuns(start: StartRun = realStart) {
  const pair = useRef<{ one?: ReturnType<typeof useRun>; two?: ReturnType<typeof useRun> }>({});
  const [notes, setNotes] = useState<RadioNote[]>([]);
  const count = useRef(0);
  /** The last Run started micro:bit 2 too (or would have, its file missing). */
  const has2 = useRef(false);
  const note = (n: Omit<RadioNote, 'n'>) => setNotes((ns) => [...ns, { ...n, n: ++count.current }].slice(-NOTES));

  /** micro:bit `from` sent `m`: the other hears it if it runs with its radio on the same channel and group. */
  const carry = (from: 1 | 2, m: Air) => {
    // micro:bit 1 alone (M14.7, screen 38c): nobody heard it — there's no micro:bit 2
    if (!has2.current) { if (from === 1) note({ from, m, heard: [], why: "there's no micro:bit 2" }); return; }
    const to = from === 1 ? pair.current.two : pair.current.one;
    if (!to) return;
    const runs = to.state.status === 'running';
    const settings = to.state.board.radioSettings;
    if (runs) to.hear(m);
    const heard = runs && !!settings && hears(settings, m);
    const other = from === 1 ? 2 : 1;
    note({ from, m, heard: heard ? [other] : [], ...(heard ? {} : { why: whyNot(other, runs, settings, m) }) });
  };
  const one = useRun(start, { onRadio: (m) => carry(1, m) });
  const two = useRun(start, { onRadio: (m) => carry(2, m) });
  pair.current = { one, two };

  const run = useCallback((doc: ProjectDoc, entry: string, boardName: string) => {
    const plan = runsOf(doc, entry);
    has2.current = !!plan.second || !!plan.missing;
    setNotes([]);
    one.run(doc, plan.first, boardName);
    if (plan.second) two.run(plan.second.doc, plan.second.entry, boardName);
    else {
      two.reset();
      if (plan.missing) two.say(`micro:bit 2 runs ${plan.missing}, and the project has no file of that name: choose its file in micro:bit 2's inspector.\n`);
    }
  }, [one.run, two.run, two.reset, two.say]);

  const stop = useCallback(() => { one.stop(); two.stop(); }, [one.stop, two.stop]);
  const restart = useCallback((latest: () => ProjectDoc) => {
    one.restart(latest);
    if (two.state.status !== 'idle' || two.state.repl) {
      two.restart(() => {
        const doc = latest();
        const plan = runsOf(doc, 'main.py');
        return plan.second?.doc ?? doc;
      });
    }
  }, [one.restart, two.restart, two.state]);
  const reset = useCallback(() => { one.reset(); two.reset(); setNotes([]); }, [one.reset, two.reset]);
  /** The card's message to a micro:bit (M7): heard on any channel and group, if its radio is on. */
  const hearOn = useCallback((which: 1 | 2, m: Air) => {
    const r = which === 1 ? one : two;
    if (r.state.status !== 'running') return;
    r.hear(m);
    const s = r.state.board.radioSettings;
    note({ from: 0, m, heard: s?.on ? [which] : [], ...(s?.on ? {} : { why: `micro:bit ${which}'s radio is off` }) });
  }, [one, two]);

  // the app's run: micro:bit 1's state, running while either runs (Stop shows until both have ended)
  const either = one.state.status !== 'idle' ? one.state.status : two.state.status;
  const state: RunState = either === one.state.status ? one.state : { ...one.state, status: either };
  return {
    ...one,
    state,
    run, stop, restart, reset,
    hear: (m: Air) => hearOn(1, m),
    /** micro:bit 2 (M14): its own run, or undefined when the project has none. */
    second: has2.current || two.state.status !== 'idle' || two.state.console.length ? {
      state: two.state,
      setInput: two.setInput,
      hear: (m: Air) => hearOn(2, m),
      type: two.type,
      clear: two.clear,
    } : undefined,
    /** micro:bit 1's own run, for its console pane: idle while micro:bit 2 runs on after it ended. */
    first: one.state,
    radio: notes,
  };
}

/** Why micro:bit `to` didn't hear a message: it isn't running, its radio is off, or on another channel or group. */
/** micro:bit 2's run as the workspace sees it (M14). */
export type SecondRun = NonNullable<ReturnType<typeof useRuns>['second']>;

export function whyNot(to: 1 | 2, runs: boolean, s: RadioSettings | undefined, m: Air): string {
  const name = `micro:bit ${to}`;
  if (!runs) return `${name} isn't running`;
  if (!s || !s.on) return `${name}'s radio is off`;
  if (m.channel !== s.channel && m.channel >= 0) return `${name} is on channel ${s.channel}`;
  return `${name} is on group ${s.group}`;
}
