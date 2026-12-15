import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import type { Explanation } from '@lib/errors';
import type { ConsoleState } from '@lib/repl';
import { Icon } from '../ui/Icon';
import { TextField } from '../ui';
import type { ConsoleChunk } from '../app/useRun';
import type { Plot } from '@lib/plot';
import { ProblemsList, type ProblemItem } from '../workspace/faults';
import { Plotter, type PlotNames } from './Plotter';
import './console.css';

/**
 * The console (F-23, screen 03): what the board prints, the app's notes in grey, errors in red; it follows the end
 * while new text comes, unless the student has scrolled up to read. With a real board (F-51, screen 16) it has a
 * second tab, "Pico W (USB)": the board's own output, Stop (Ctrl+C), Restart, Let go, and its >>> to type at.
 */
export type BoardChunk = { kind: ConsoleChunk['kind'] | 'sent'; text: string };

export interface BoardConsoleView {
  /** "Pico W (USB)". */
  label: string;
  /** "Pico W": in sentences. */
  name: string;
  chunks: BoardChunk[];
  /** Its console is open (the port held); undefined when it isn't. */
  state?: ConsoleState;
  onType: (text: string) => void;
  onStop: () => void;
  onRestart: () => void;
  onOpen: () => void;
  onClose: () => void;
  onClear: () => void;
}

export type ConsoleTab = 'sim' | 'board' | 'plot' | 'problems';

/** What Tab completes: where the name starts in the line, and the names that finish it. */
export type Completed = { from: number; options: string[] } | null;

export interface ConsoleProps {
  chunks: ConsoleChunk[];
  running: boolean;
  entry: string;
  onClear: () => void;
  board?: BoardConsoleView;
  /** Which tab shows: the simulator's, the board's, or Problems (M9). */
  tab?: ConsoleTab;
  onTab?: (tab: ConsoleTab) => void;
  /** Problems (M9 slice 2, F-24): the circuit's faults in the last run, each with Show; Clear empties them. */
  /** Its name, on its tab and for screen readers: "Console" (the simulator's), "Shell" (Python 3, screen 31b). */
  name?: string;
  /** What it says before anything has run. */
  idleText?: string;
  /** The Plotter (M9 slice 5, F-26, screen 07): what the run printed as numbers. */
  plot?: { data: Plot; names: PlotNames | null; startedAt?: number; onClear: () => void };
  problems?: { cards: ProblemItem[]; onShow: (item: ProblemItem) => void; onReplace?: (led: string) => void; onClear: () => void };
  /** The program has ended and its REPL waits (M9, F-23, screen 29c). */
  repl?: boolean;
  /** A line typed — input()'s answer, a line for the REPL — or '\x03' for Ctrl+C (M9). */
  onType?: (text: string) => void;
  /** Ctrl+D on an empty line at the REPL: a soft reset — the program runs again. */
  onSoftReset?: () => void;
  /** More buttons in the bar, before Clear (M12 Rev 11: where the Python 3 shell sits). */
  headExtra?: ReactNode;
  /** At the bar's very end, after Clear (M12 Rev 12: the shell's ×). */
  headEnd?: ReactNode;
  /** "Go to line 5": the editor shows the error's line (M9, screen 05). */
  onGoTo?: (file: string, line: number) => void;
  /** Tab: the names the line could go on with, as the editor offers them. */
  complete?: (line: string, pos: number) => Completed | Promise<Completed>;
  /** Run on both at once (M11.8, F-125, screen 37b): the simulator's console and the board's side by side, one tab. */
  split?: boolean;
  /** micro:bit 2 (M14, F-126, screen 38): its console beside micro:bit 1's — each its own text and its own prompt. */
  partner?: PartnerConsole;
  /** M15 (screen 39c): a card's button that puts it right — Run quiz.py on the micro:bit. */
  onWhyAction?: (action: NonNullable<Explanation['action']>) => void;
}

/** The handler of a card's own button (M15), for every log of the console. */
const WhyAction = createContext<ConsoleProps['onWhyAction']>(undefined);

/** micro:bit 2's console (M14): what it printed, the file it runs, whether it runs or waits at its REPL. */
export interface PartnerConsole {
  chunks: ConsoleChunk[];
  entry: string;
  running: boolean;
  repl?: boolean;
  onType: (text: string) => void;
  onClear: () => void;
}

export function Console({ chunks, running, entry, onClear, board, tab = 'sim', onTab, repl, onType, onSoftReset, onGoTo, complete, problems, plot, name = 'Console', idleText, headExtra, headEnd, split, partner, onWhyAction }: ConsoleProps) {
  const showProblems = !!problems && tab === 'problems';
  const showPlot = !!plot && tab === 'plot';
  const twoBits = !!partner && !showProblems && !showPlot;
  const sideBySide = !!split && !!board && !showProblems && !showPlot && !twoBits;
  const showBoard = !!board && tab === 'board' && !split;
  const count = problems?.cards.length ?? 0;
  const damaged = !!problems?.cards.some((c) => c.severity === 'damage');
  // while the board takes typing (M9), what it printed last without a newline — >>>, input()'s prompt — is where to type
  const typing = !showBoard && !!onType && (running || !!repl);
  const lastChunk = chunks.at(-1);
  const cut = typing && lastChunk?.kind === 'out' && !lastChunk.text.endsWith('\n') ? lastChunk.text.lastIndexOf('\n') + 1 : -1;
  const prompt = cut >= 0 ? lastChunk!.text.slice(cut) : '';
  const simChunks = cut >= 0 ? [...chunks.slice(0, -1), ...(cut ? [{ ...lastChunk!, text: lastChunk!.text.slice(0, cut) }] : [])] : chunks;
  const shown: BoardChunk[] = showBoard ? board.chunks : simChunks;

  const live = board?.state && !board.state.prompt;
  const onKeyDown = (e: KeyboardEvent) => {
    // Ctrl+C in the board's console stops the board, as in a terminal (when no text is selected to copy)
    const inBoard = showBoard || (sideBySide && !!(e.target as HTMLElement).closest?.('.cpane.board'));
    if (inBoard && board?.state && e.ctrlKey && e.key === 'c' && !window.getSelection()?.toString()) {
      e.preventDefault();
      board.onStop();
    }
  };
  const simEmpty = idleText ?? 'Press Run to start the simulation. print() output and errors appear here.';
  const simPrompt = typing ? <SimPrompt prompt={prompt} atRepl={!!repl} running={running} entry={entry} onType={onType!} onSoftReset={repl ? onSoftReset : undefined} complete={complete} python3={name.startsWith('Shell')} />
    : (
      <div className="prompt">
        {running
          ? <><b className="live"><Icon name="play" size={12} /></b><span>Running {entry} — Stop ends it at once</span></>
          : <><b>&gt;&gt;&gt;</b><span>Press Run to run {entry}; when it ends, its REPL is here</span></>}
      </div>
    );

  return (
    <WhyAction.Provider value={onWhyAction}>
    <div className="console" onKeyDown={onKeyDown}>
      <div className="chead">
        {board || problems || plot ? (
          <div role="tablist" aria-label="Consoles" className="ctabs">
            <button type="button" role="tab" aria-selected={!showBoard && !showProblems && !showPlot} className={`ctab${showBoard || showProblems || showPlot ? '' : ' on'}${split && board ? ' joint' : ''}`} onClick={() => onTab?.('sim')}
              title={split && board ? `Simulator + ${board.name}` : undefined}>
              <Icon name="term" size={14} /> {board ? (split ? <span className="tl">Simulator + {board.name}</span> : 'Simulator') : name}
            </button>
            {board && !split && (
              <button type="button" role="tab" aria-selected={showBoard} className={`ctab board${showBoard ? ' on' : ''}${board.state ? ' live' : ''}`} onClick={() => onTab?.('board')}>
                <span className="dot" /> {board.label}
              </button>
            )}
            {plot && (
              <button type="button" role="tab" aria-selected={showPlot} className={`ctab${showPlot ? ' on' : ''}`} onClick={() => onTab?.('plot')} title="Plotter">
                <Icon name="plot" size={14} /><span className="lbl">Plotter</span>
              </button>
            )}
            {problems && (
              <button type="button" role="tab" aria-selected={showProblems} className={`ctab${showProblems ? ' on' : ''}`} onClick={() => onTab?.('problems')} title="Problems">
                <Icon name="warn" size={14} /><span className="lbl">Problems</span>{count > 0 && <span className={damaged ? 'count bad' : 'count'} aria-label={`, ${count}`}>{count}</span>}
              </button>
            )}
          </div>
        ) : (
          <span className="ctab on"><Icon name="term" size={14} /> {name}</span>
        )}
        <span className="spacer" />
        {headExtra}
        {(showBoard || sideBySide) && board?.state && (
          <>
            {/* side by side, the bar is shared: the board's two buttons are icons, named by their tooltips */}
            <button type="button" className={`btn ghost sm${sideBySide ? ' icon' : ''}`} onClick={board.onRestart} aria-label="Restart the board" title="Restart the board: it runs main.py again, as when it is switched on">
              <Icon name="restart" size={14} />{!sideBySide && ' Restart'}
            </button>
            <button type="button" className={`btn ghost sm${sideBySide ? ' icon' : ''}`} onClick={board.onClose} aria-label="Let go of the board" title="Let go of the board: Thonny and other programs can use it">
              <Icon name="x" size={14} />{!sideBySide && ' Let go'}
            </button>
          </>
        )}
        {showPlot
          ? <button type="button" className="btn ghost sm" onClick={plot.onClear} disabled={plot.data.times.length === 0}>Clear</button>
          : showProblems
          ? <button type="button" className="btn ghost sm" onClick={problems.onClear} disabled={count === 0}>Clear</button>
          : twoBits
          ? <button type="button" className="btn ghost sm" onClick={() => { onClear(); partner!.onClear(); }} disabled={chunks.length === 0 && partner!.chunks.length === 0}>Clear</button>
          : sideBySide
          ? <button type="button" className="btn ghost sm" onClick={() => { onClear(); board!.onClear(); }} disabled={simChunks.length === 0 && board!.chunks.length === 0}>Clear</button>
          : <button type="button" className="btn ghost sm" onClick={showBoard ? board.onClear : onClear} disabled={shown.length === 0}>Clear</button>}
        {headEnd}
      </div>
      {showPlot ? (
        <div className="cbody plot-body" role="region" aria-label="Plotter">
          <Plotter plot={plot.data} names={plot.names} running={running} startedAt={plot.startedAt} />
        </div>
      ) : showProblems ? (
        <div className="cbody problems-body" role="region" aria-label="Problems in the circuit">
          <ProblemsList cards={problems.cards} onShow={problems.onShow} onReplace={problems.onReplace} />
        </div>
      ) : twoBits ? (
        <div className="csplit">
          <div className="cpane sim" data-microbit="1">
            <div className="ch"><span className="mbn one" aria-hidden="true">1</span>micro:bit 1 · {entry}</div>
            <Log chunks={simChunks} label="Console of micro:bit 1" empty={simEmpty} onGoTo={onGoTo} />
            {simPrompt}
          </div>
          <PartnerPane partner={partner!} onGoTo={onGoTo} />
        </div>
      ) : sideBySide ? (
        <div className="csplit">
          <div className="cpane sim">
            <div className="ch"><span className={`dot${running ? ' live' : ''}`} />Simulator</div>
            <Log chunks={simChunks} label={name} empty={simEmpty} onGoTo={onGoTo} />
            {simPrompt}
          </div>
          <div className="cpane board">
            <div className="ch"><span className={`dot${live ? ' live' : ''}`} />{board!.label}</div>
            <Log chunks={board!.chunks} label={`Console of the ${board!.name}`} empty={`What the ${board!.name} prints appears here.`} focusable onGoTo={onGoTo} />
            <BoardPrompt board={board!} live={!!live} />
          </div>
        </div>
      ) : (<>
      <Log key={showBoard ? 'board' : 'sim'} chunks={shown} label={showBoard ? `Console of the ${board.name}` : name}
        empty={showBoard ? `What the ${board.name} prints appears here.` : simEmpty} focusable={showBoard} onGoTo={onGoTo} />
      {showBoard ? <BoardPrompt board={board} live={!!live} /> : simPrompt}
      </>)}
    </div>
    </WhyAction.Provider>
  );
}

/** micro:bit 2's side (M14, screen 38): its text and its own prompt — input()'s answers and its REPL go to it. */
function PartnerPane({ partner, onGoTo }: { partner: PartnerConsole; onGoTo?: (file: string, line: number) => void }) {
  const typing = partner.running || !!partner.repl;
  const last = partner.chunks.at(-1);
  const cut = typing && last?.kind === 'out' && !last.text.endsWith('\n') ? last.text.lastIndexOf('\n') + 1 : -1;
  const prompt = cut >= 0 ? last!.text.slice(cut) : '';
  const chunks = cut >= 0 ? [...partner.chunks.slice(0, -1), ...(cut ? [{ ...last!, text: last!.text.slice(0, cut) }] : [])] : partner.chunks;
  return (
    <div className="cpane sim" data-microbit="2">
      <div className="ch"><span className="mbn two" aria-hidden="true">2</span>micro:bit 2 · {partner.entry}</div>
      <Log chunks={chunks} label="Console of micro:bit 2" empty="What micro:bit 2 prints appears here." onGoTo={onGoTo} />
      {typing
        ? <SimPrompt prompt={prompt} atRepl={!!partner.repl} running={partner.running} entry={partner.entry} onType={partner.onType} name="micro:bit 2" />
        : <div className="prompt"><b>&gt;&gt;&gt;</b><span>Press Run: micro:bit 2 runs {partner.entry}</span></div>}
    </div>
  );
}

/** A console's text (F-23): it follows the end while new text comes, unless the student has scrolled up to read. */
function Log({ chunks, label, empty, focusable, onGoTo }: { chunks: BoardChunk[]; label: string; empty: string; focusable?: boolean; onGoTo?: (file: string, line: number) => void }) {
  const body = useRef<HTMLDivElement>(null);
  const atEnd = useRef(true);
  useLayoutEffect(() => {
    const el = body.current;
    if (el && atEnd.current) el.scrollTop = el.scrollHeight;
  }, [chunks]);
  return (
    <div className="cbody" ref={body} role="log" aria-label={label} aria-live="polite" tabIndex={focusable ? 0 : undefined}
      onScroll={(e) => { const el = e.currentTarget; atEnd.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24; }}>
      {chunks.length === 0
        ? <span className="sys">{empty}</span>
        : chunks.map((c, i) => (c.kind === 'why' && 'why' in c && c.why
          ? <Why key={i} why={c.why as Explanation} onGoTo={onGoTo} />
          : <span key={i} className={c.kind === 'out' ? undefined : c.kind}>{c.kind === 'sent' ? `✓ ${c.text}` : c.text}</span>))}
    </div>
  );
}

/** What an error means (screen 05): beside MicroPython's message, for students; Go to line puts the editor there. */
function Why({ why, onGoTo }: { why: Explanation; onGoTo?: (file: string, line: number) => void }) {
  const act = useContext(WhyAction);
  const action = why.action && act ? why.action : undefined;
  const go = why.file && why.line && onGoTo;
  return (
    <div className="explain" role="note" aria-label={`What the ${why.type} means`}>
      <b>{why.heading ?? 'What this means:'}</b> {rich(why.text)}
      {(go || action) && (
        <div className="row">
          {action && <button type="button" className="btn sm primary" onClick={() => act!(action)}><Icon name="play" size={12} /> {action.label}</button>}
          {go && <button type="button" className={action ? 'btn sm' : 'btn sm primary'} onClick={() => onGoTo(why.file!, why.line!)}>{why.goLabel ?? `Go to line ${why.line}`}</button>}
        </div>
      )}
    </div>
  );
}

/** `code` and **bold** in an explanation. */
export function rich(text: string): ReactNode[] {
  return text.split(/(`[^`]+`|\*\*[^*]+\*\*)/).map((part, i) => (part.startsWith('`') && part.length > 1 ? <code key={i}>{part.slice(1, -1)}</code>
    : part.startsWith('**') && part.length > 3 ? <b key={i}>{part.slice(2, -2)}</b> : part));
}

/**
 * Where to type to the simulated board (M9, screen 29c): after input()'s prompt, or >>> / ... at the REPL. Enter
 * sends the line; ↑ and ↓ go through what was typed; Tab completes a name; Ctrl+C interrupts; Ctrl+D on an empty
 * line at the REPL runs the program again. After a line ending in ":", the next ... line starts indented.
 */
function SimPrompt({ prompt, atRepl, running, entry, onType, onSoftReset, complete, name, python3 }: {
  prompt: string; atRepl: boolean; running: boolean; entry: string; onType: (text: string) => void; onSoftReset?: () => void;
  /** M15: Python 3's shell (the Python 3 screen's, a micro:bit project's): its >>> is no board's. */
  python3?: boolean;
  complete?: ConsoleProps['complete'];
  /** Whose prompt, when there are two (M14): "micro:bit 2". */
  name?: string;
}) {
  const [line, setLine] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [at, setAt] = useState<number | null>(null);
  const [hint, setHint] = useState('');
  const indent = useRef('');
  const repl = prompt === '>>> ' || prompt === '... ';
  // a block's next line starts where the last one did (4 more after a ":"), as MicroPython's auto-indent does
  useEffect(() => {
    if (prompt === '... ') setLine((l) => l || indent.current);
    if (prompt === '>>> ') indent.current = '';
  }, [prompt]);

  const send = () => {
    onType(line);
    if (line.trim()) setHistory((h) => (h.at(-1) === line ? h : [...h, line].slice(-100)));
    const lead = /^\s*/.exec(line)![0];
    indent.current = line.trimEnd().endsWith(':') ? `${lead}    ` : line.trim() && prompt === '... ' ? lead : '';
    setLine('');
    setAt(null);
    setHint('');
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const input = e.target as HTMLInputElement;
    if (e.ctrlKey && e.key === 'c' && input.selectionStart === input.selectionEnd) {
      e.preventDefault();
      onType('\x03');
      setLine('');
      indent.current = '';
    } else if (e.ctrlKey && e.key === 'd' && !line && onSoftReset) {
      e.preventDefault();
      onSoftReset();
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      if (!history.length) return;
      e.preventDefault();
      const next = e.key === 'ArrowUp' ? Math.max(0, (at ?? history.length) - 1) : (at ?? history.length) + 1;
      if (next >= history.length) { setAt(null); setLine(''); } else { setAt(next); setLine(history[next]!); }
    } else if (e.key === 'Tab' && complete && !e.shiftKey) {
      const pos = input.selectionStart ?? line.length;
      if (!line.slice(0, pos).trim()) { e.preventDefault(); setLine(`${line.slice(0, pos)}    ${line.slice(pos)}`); return; }
      e.preventDefault();
      const shown = (r: Completed) => {
        if (!r || !r.options.length) return;
        const typedPart = line.slice(r.from, pos);
        const common = r.options.reduce((a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return a.slice(0, i); });
        if (common.length > typedPart.length) setLine(line.slice(0, r.from) + common + line.slice(pos));
        setHint(r.options.length > 1 ? r.options.slice(0, 12).join('  ') + (r.options.length > 12 ? '  …' : '') : '');
      };
      const r = complete(line, pos);
      // an answer from Python 3's shell comes later: used only if the line is still what was asked about
      if (r instanceof Promise) void r.then((a) => { if (input.value === line) shown(a); });
      else shown(r);
    }
  };
  // named for where the session is — the program, or its REPL — not for what is printed now (a line that runs prints none)
  const label = (atRepl ? (python3 ? 'Python 3, in the program\'s names' : 'Python for the simulated board') : `Type for ${entry}: input() reads it`) + (name ? ` (${name})` : '');
  return (
    <div className="prompt sim" onKeyDown={onKeyDown}>
      {hint && <div className="hint">{hint}</div>}
      <div className="row">
        {repl ? <b>{prompt.trim()}</b> : prompt ? <span className="asks">{prompt}</span> : running ? <b className="live"><Icon name="play" size={12} /></b> : null}
        <TextField label={label} hideLabel mono value={line} onChange={(v) => { setLine(v); setHint(''); }} onEnter={send}
          placeholder={repl ? (prompt === '... ' ? 'An empty line runs the block' : 'Type Python and press Enter') : prompt ? 'Type the answer and press Enter'
            : atRepl ? 'A line runs — Ctrl+C stops it' : `Running ${entry} — what you type here goes to input(); Stop ends it`} />
      </div>
    </div>
  );
}

/** The board's prompt line: what runs and how to stop it; its >>> to type at; or how to open it again. */
function BoardPrompt({ board, live }: { board: BoardConsoleView; live: boolean }) {
  const [line, setLine] = useState('');
  const [block, setBlock] = useState<string[]>([]);
  if (!board.state) {
    return (
      <div className="prompt">
        <span>The {board.name} is not connected to this console.</span>
        <button type="button" className="btn sm" onClick={board.onOpen}>Open the console</button>
      </div>
    );
  }
  if (live) {
    return (
      <div className="prompt">
        <b className="live"><Icon name="play" size={12} /></b>
        <span>{board.state.running ?? 'main.py'} runs on the board — Ctrl+C stops it and opens its REPL (&gt;&gt;&gt;)</span>
        <span className="spacer" />
        <button type="button" className="btn sm" onClick={board.onStop} aria-label="Stop the board's program" title="Stop the board's program (Ctrl+C)"><Icon name="stop" size={12} /> Stop</button>
      </div>
    );
  }
  // a line goes at Enter; a block (after a line ending in ":") waits for an empty line, then goes whole
  const enter = () => {
    if (block.length === 0 && !line.trimEnd().endsWith(':')) {
      if (line.trim()) board.onType(line);
      setLine('');
      return;
    }
    if (block.length && !line.trim()) {
      board.onType(block.join('\n'));
      setBlock([]);
      setLine('');
      return;
    }
    const indent = /^\s*/.exec(line)![0].length + (line.trimEnd().endsWith(':') ? 4 : 0);
    setBlock([...block, line]);
    setLine(' '.repeat(indent));
  };
  return (
    <div className="prompt board">
      {block.length > 0 && <div className="pending">{block.map((l, i) => <span key={i}>{`... ${l}`}</span>)}</div>}
      <div className="row">
        <b>{block.length ? '...' : '>>>'}</b>
        <TextField label="Python for the board" hideLabel mono value={line} onChange={setLine} onEnter={enter}
          placeholder={block.length ? 'An empty line runs the block' : 'Type Python for the board and press Enter'} />
      </div>
    </div>
  );
}
