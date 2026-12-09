import { useCallback, useEffect, useRef, useState } from 'react';
import { explainPython3 } from '@lib/errors';
import { addOutput, emptyPlot, type Plot } from '@lib/plot';
import type { MicrolabApi, PyError, PyEvent } from '../app/api';
import { append, type ConsoleChunk } from '../app/useRun';

/**
 * A Python 3 run as the window sees it (M12, F-92, screen 31b): the shell's text (what the program prints, its
 * errors in red, what the student typed, the app's notes), input() answered on the shell's last line, then >>> in
 * the program's names; Stop; the numbers it printed for the Plotter; what an error means (slice 5, F-94). The session itself is the main process's.
 */
export interface PyRunState {
  status: 'idle' | 'running' | 'stopping';
  /** The program has ended and its >>> takes lines. */
  repl: boolean;
  startedAt?: number;
  /** The file being run, as its tab names it. */
  file?: string;
  console: ConsoleChunk[];
  plot: Plot;
  /** How the program ended, and its error. */
  ended?: { ended: 'done' | 'error' | 'stopped'; error?: PyError };
  version?: string;
}

const IDLE: PyRunState = { status: 'idle', repl: false, console: [], plot: emptyPlot() };

/** M15 (F-127): `board` — a micro:bit project's file run with Python 3, in a copy of the project's files, through a
 *  session of its own (api.python3.board); else the Python 3 screen's. */
export function usePython(api: MicrolabApi, side: 'python' | 'board' = 'python') {
  const ch = side === 'board' ? api.python3.board : api.python3;
  const [state, setState] = useState<PyRunState>(() => ({ ...IDLE, plot: emptyPlot() }));
  const live = useRef(false);   // a session is there: running, or at its >>>
  const t0 = useRef(0);
  const name = useRef('');
  const windowSaid = useRef(false);
  /** What ran (its text and its path or name), and the last line typed at >>>: what an error is explained with. */
  const ran = useRef({ code: '', file: '', typed: '' });
  /** M15: a micro:bit project's run — its files, and what Python printed of its errors (There's no micro:bit in Python 3). */
  const project = useRef<{ files: Record<string, string | Uint8Array>; traceback: string } | null>(null);
  const why = (error: PyError) => explainPython3({ ...error, line: error.line ?? undefined }, { ...ran.current, ...(project.current ? { microbit: project.current } : {}) });

  useEffect(() => ch.onEvent((e: PyEvent) => {
    if (!live.current) return;
    const add = (c: ConsoleChunk) => setState((s) => ({ ...s, console: append(s.console, c) }));
    if ('out' in e) {
      setState((s) => ({ ...s, console: append(s.console, { kind: 'out', text: e.out }), plot: addOutput(s.plot, e.out, (Date.now() - t0.current) / 1000) }));
    } else if ('err' in e) {
      if (project.current) project.current.traceback += e.err;
      add({ kind: 'err', text: e.err });
    } else if ('prompt' in e) {
      setState((s) => ({ ...s, status: 'idle', repl: true, console: append(s.console, { kind: 'out', text: e.prompt }) }));
    } else if ('ended' in e) {
      const note = e.ended === 'done' ? `${name.current} ended. Its names are still here: type Python and press Enter.\n`
        : e.ended === 'stopped' ? 'Stopped (Ctrl+C). Its names are still here.\n'
        : 'Its names are still here: type Python and press Enter.\n';
      // what the error means (screen 05's way), after CPython's traceback; after Stop the session is ended: no names to offer
      const card = e.ended === 'error' && e.error ? why(e.error) : undefined;
      if (project.current) project.current.traceback = '';   // what >>> prints after is its own
      setState((s) => (s.status === 'stopping' ? { ...s, ended: e }
        : { ...s, ended: e, console: [...(card ? [{ kind: 'why' as const, text: '', why: card }] : []), { kind: 'sys' as const, text: note }].reduce(append, s.console) }));
    } else if ('replError' in e) {
      const card = why(e.replError);
      if (project.current) project.current.traceback = '';
      if (card) add({ kind: 'why', text: '', why: card });
    } else if ('window' in e) {
      // screen 31c: the window is the program's own, beside MicroLab — said once a run
      if (windowSaid.current) return;
      windowSaid.current = true;
      add({ kind: 'sys', text: `A window from ${name.current} is open beside MicroLab. Close it, or press Stop, to end the program.\n` });
    } else if ('exit' in e) {
      live.current = false;
      setState((s) => ({ ...s, status: 'idle', repl: false, ...(s.status === 'idle' && s.repl ? {} : { ended: s.ended ?? { ended: 'stopped' } }) }));
    }
  }), [ch]);

  /** Runs the file's code (its text as it is in the editor) in a new session; `path` is its file, or its name if new. */
  const run = useCallback((code: string, path: string, label: string) => {
    const folder = /[\\/]/.test(path) ? path.replace(/[\\/][^\\/]*$/, '').split(/[\\/]/).slice(-2).join('/') : 'Documents/Python';
    project.current = null;
    begin(code, path, label, `Running ${label} in ${folder}\n`, () => api.python3.run(code, path));
  }, [api]);

  /** M15: a micro:bit project's file, run with Python 3 in a copy of the project's files (as they are in the editor). */
  const runProject = useCallback((files: Record<string, string | Uint8Array>, entry: string) => {
    const code = typeof files[entry] === 'string' ? files[entry] : '';
    project.current = { files, traceback: '' };
    begin(code, entry, entry, `Python 3 on this computer — running ${entry} in a copy of the project's files: a file it writes isn't kept\n`,
      () => api.python3.board.run(files, entry));
  }, [api]);

  function begin(code: string, path: string, label: string, first: string, start: () => Promise<{ ok: true; version: string } | { ok: false; message: string }>) {
    live.current = true;
    windowSaid.current = false;
    t0.current = Date.now();
    name.current = label;
    ran.current = { code, file: path, typed: '' };
    setState({ ...IDLE, plot: emptyPlot(), status: 'running', startedAt: t0.current, file: label, console: [{ kind: 'sys', text: first }] });
    void start().then((r) => {
      if (r.ok) setState((s) => ({ ...s, version: r.version }));
      else {
        live.current = false;
        setState((s) => ({ ...s, status: 'idle', console: append(s.console, { kind: 'err', text: `${r.message}\n` }) }));
      }
    });
  }

  /** Stop: the program ends, and its windows close; at >>>, the session ends. */
  const stop = useCallback(() => {
    if (!live.current) return;
    setState((s) => ({ ...s, status: s.repl ? 'idle' : 'stopping', console: append(s.console, { kind: 'sys', text: '\nStopped.\n' }) }));
    void ch.stop();
  }, [ch]);

  /** What the student typed: input()'s answer, or a line for >>> — echoed as typed; '\x03' is Ctrl+C. */
  const type = useCallback((text: string) => {
    if (!live.current) return;
    if (text === '\x03') { void ch.interrupt(); return; }
    ran.current.typed = text;
    setState((s) => ({ ...s, console: append(s.console, { kind: 'me', text: `${text}\n` }) }));
    void ch.line(text);
  }, [ch]);

  const clear = useCallback(() => setState((s) => ({ ...s, console: [] })), []);
  const clearPlot = useCallback(() => setState((s) => ({ ...s, plot: emptyPlot() })), []);

  /** A session is there: running, or at its >>>. */
  const isLive = useCallback(() => live.current, []);

  return { state, run, runProject, stop, type, clear, clearPlot, isLive };
}
