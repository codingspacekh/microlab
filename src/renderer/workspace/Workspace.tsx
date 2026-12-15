import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { BoardId } from '@lib/boards';
import { faultCards, type FaultCard } from '@lib/circuit';
import { printNames } from '@lib/plot';
import type { CheckItem } from '@lib/project';
import { addMicrobit, boardData, completeAt, EMPTY_HISTORY, microbitsOf, PART_KINDS, radioAlone, record, usesRadio, type History } from '@lib/editor';
import { MICROBIT2_FILE } from '@lib/project';
import { microbitAlone, onGpioBoard, runsWithPython3, spaceNote, type ProjectDoc } from '@lib/project';
import { Console, type BoardConsoleView, type ConsoleTab } from '../console/Console';
import { CodeEditor } from '../editor/CodeEditor';
import { EditorPrefs, lookAttrs, useEditorLook } from '../editor/EditorPrefs';
import type { RunState } from '../app/useRun';
import type { PyRunState } from '../python3/usePython';
import { PyLogo } from '../python3/PyLogo';
import { Divider } from '../ui/Divider';
import { Icon } from '../ui/Icon';
import { TextField } from '../ui/TextField';
import { MenuButton } from '../ui/Menu';
import { AddLibrary } from './AddLibrary';
import type { MicrolabApi } from '../app/api';
import { boardName, boardPicture } from '../app/boards';
import { BREADBOARD_TYPE, Canvas, GPIO_BOARD_TYPE, MICROBIT2_TYPE, type Placing, type Selection } from './Canvas';
import { FilesPanel, type FilesAsk } from './FilesPanel';
import { CheckCard, checkProblem } from './check';
import type { ProblemItem } from './faults';
import { Inspector } from './Inspector';
import { BreadboardIcon, inText, PartIcon } from './drawings';
import { learnPageFor } from '@lib/learn';
import { LEARN } from '../learn/content';
import { CONSOLE_MAX, CONSOLE_MIN, useBoardConsole } from './useBoardConsole';
import { useBoardPanel } from './useBoardPanel';
import type { Air } from '../../sim/radio';
import { entryOf } from '../app/useRun';
import type { RadioNote, SecondRun } from '../app/useRuns';
import './workspace.css';

/**
 * The Workspace (screens 02, 03): the parts panel, the circuit canvas and the code side share the width as
 * proportions — parts ~17 %, the circuit the rest, code ~34 % — each within limits; the dividers between them are
 * draggable and where they were left is a setting (N-13, M4.1). Parts come from the panel (F-10, M4.3): dragged,
 * or clicked and placed with a click, or picked up with Enter (M4.3b); a selected thing shows the inspector.
 */
export interface Layout {
  parts: number;
  side: number;
}

export const DEFAULT_LAYOUT: Layout = { parts: 0.17, side: 0.34 };
const LIMITS = { parts: [220, 360], side: [320, 0.5], canvas: 360 } as const;
/** The rail the parts panel folds to (M6.8). */
const RAIL = 56;

export interface WorkspaceProps {
  api: MicrolabApi;
  /** The window's width, for tests; measured in the app. */
  width?: number;
  doc: ProjectDoc;
  onChange: (doc: ProjectDoc) => void;
  /** The run (M4.5): its console and what the parts and the board show. */
  run: RunState;
  running: boolean;
  /** A part's live input while running: 'pressed:btn1' → 1 / 0. */
  onInput: (name: string, value: number) => void;
  /** A radio message to the micro:bit (M7, M14): the card's "from another micro:bit". */
  onRadio?: (m: Air) => void;
  /** micro:bit 2 (M14, F-126): its run, when the project has one; whether micro:bit 1's own run goes on; the radio list. */
  second?: SecondRun;
  firstRunning?: boolean;
  radioNotes?: RadioNote[];
  /** Stop the run (M14.7: Add micro:bit 2 while it runs stops it first). */
  onStop?: () => void;
  onClearConsole: () => void;
  /** The real board's console (M10.4, screen 16), its tab chosen or not. */
  board?: BoardConsoleView;
  consoleTab?: 'sim' | 'board';
  /** Run on both at once (M11.8, screen 37b): the simulator's console and the board's side by side. */
  consoleSplit?: boolean;
  onConsoleTab?: (tab: 'sim' | 'board') => void;
  /** "Replace the LED" (M9, screen 04): the burnt LED lights again in the next run. */
  onReplace?: (led: string) => void;
  /** Problems' Clear (M9). */
  onClearFaults?: () => void;
  /** The Plotter's Clear (M9 slice 5). */
  onClearPlot?: () => void;
  /** The check before running (M9 slice 3, screen 29b): what it found, live until fixed (in Problems); `open` while
   *  its card asks before a run. */
  check?: { items: CheckItem[]; open: boolean; enabled: boolean; onEnabled: (on: boolean) => void; onRunAnyway: () => void; onCancel: () => void };
  /** Over the canvas while the real board runs: the simulator is stopped, the board must be wired like this. */
  banner?: ReactNode;
  /** The circuit's undo / redo (M5.1, F-16), kept by the app with the open project (its top bar has the buttons). */
  history?: History;
  onHistory?: (h: History) => void;
  onUndo?: () => void;
  onRedo?: () => void;
  /** The file in the editor (M5.6, F-21) and the file Run runs or is running (Q19), named in the console. */
  file?: string;
  onFile?: (path: string) => void;
  runFile?: string;
  /** What the student types in the console to the simulated board (M9): input()'s answer, the REPL's lines, Ctrl+C. */
  onType?: (text: string) => void;
  /** Ctrl+D at the REPL: the program runs again. */
  onSoftReset?: () => void;
  /** A way into Learn (M8, F-44): a part's page, by its id — from the parts panel, a part on the canvas (right-click),
   *  the inspector, a fault's card. */
  onLearn?: (page: string) => void;
  /** M15 (F-127, screen 39b): a file run with Python 3 — its shell in the Console's place, while it runs or waits at
   *  >>>; `running`: the micro:bit stays still, faded, with a note. */
  python3?: {
    state: PyRunState;
    running: boolean;
    onType: (text: string) => void;
    onClear: () => void;
    onClearPlot: () => void;
    complete: (line: string, pos: number) => Promise<{ from: number; options: string[] }>;
    onRunOnMicrobit: (file: string) => void;
  };
}

/** Edits of one value of one thing within this long are one undo step (a stepper held, a value typed). */
const MERGE_MS = 1000;

/** The shortcut's key as this computer shows it: ⌘ on a Mac, Ctrl+ elsewhere. */
const MOD_KEY = typeof navigator !== 'undefined' && /Mac/.test(navigator.platform) ? '⌘' : 'Ctrl+';

const IDLE_RUN: Pick<RunState, 'parts' | 'board'> = { parts: {}, board: { pins: {} } };

export function Workspace({
  api, width: fixed, doc, onChange, run, running, onInput, onRadio, second, firstRunning = running, radioNotes = [], onStop, onClearConsole, board: realBoard, consoleTab, consoleSplit, onConsoleTab, banner, onType, onSoftReset,
  onReplace, onClearFaults, onClearPlot, check, history = EMPTY_HISTORY, onHistory, onUndo, onRedo, file = 'main.py', onFile, runFile = file, onLearn, python3,
}: WorkspaceProps) {
  const { ref, width } = useWidth(fixed);
  const [layout, setLayout] = useState<Layout>(DEFAULT_LAYOUT);
  const [drag, setDrag] = useState<Partial<Record<keyof Layout, number>>>({});
  const [placing, setPlacing] = useState<Placing | null>(null);
  const [selection, setSelection] = useState<Selection[]>([]);
  // the files open in tabs (F-21): main.py, then each one opened, until it is closed
  const [tabs, setTabs] = useState<string[]>(() => [file]);
  const [files, setFiles] = useState<{ ask: FilesAsk | null } | null>(null);
  const [libraries, setLibraries] = useState(false);
  // M6.8 (screens 23, 23b): the parts panel is folded to a rail until it is wanted; it slides out over the canvas
  const [partsOpen, setPartsOpen] = useState(false);
  /** What the canvas says of an edit made in the inspector (M6.9: the micro:bit taken out of its GPIO board). */
  const [notice, setNotice] = useState<{ text: string } | null>(null);
  const [look, setLook] = useEditorLook(api);
  const lookOf = lookAttrs(look);
  // the console under the code (the teacher, 2026-11-09): hidden and shown — its button, its ×, Ctrl+J / ⌘J, as
  // Python 3's shell — and made taller or shorter by the edge above it; both remembered
  const [con, setCon] = useBoardConsole(api);
  const conRef = useRef(con);
  conRef.current = con;
  // the board's side (the teacher, 2026-11-09): folded away for code alone — its button, Ctrl+B / ⌘B; a run, or the
  // check before one, brings it back so the board is seen (the choice stays for next time)
  const kept = useBoardPanel(api);
  useEffect(() => {
    if (running || check?.open) kept.show();
  }, [running, check?.open, kept]);
  // M15 gate (the teacher, 2026-12-15): a file that runs with Python 3 never uses the micro:bit — the board folds away
  // while Run names it, and comes back for a micro:bit file or run; its button brings it back for that file, for now
  const [peek, setPeek] = useState<string | null>(null);
  useEffect(() => setPeek(null), [runFile]);
  const python3Fold = runsWithPython3(doc, runFile) && !running && !check?.open && peek !== runFile;
  const board = {
    shown: kept.shown && !python3Fold,
    choose: (next: boolean) => {
      if (!runsWithPython3(doc, runFile)) { kept.choose(next); return; }
      if (next && !kept.shown) kept.choose(true);
      setPeek(next ? runFile : null);
    },
  };
  const boardRef = useRef(board);
  boardRef.current = board;
  const sideRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return;
      const k = e.key.toLowerCase();
      if (k === 'j') { e.preventDefault(); setCon({ ...conRef.current, shown: !conRef.current.shown }); }
      else if (k === 'b') { e.preventDefault(); boardRef.current.choose(!boardRef.current.shown); }
    };
    window.addEventListener('keydown', keys);
    return () => window.removeEventListener('keydown', keys);
  }, [setCon]);
  // a program starting brings a hidden console back: nothing it prints is missed
  useEffect(() => {
    if (running && !conRef.current.shown) setCon({ ...conRef.current, shown: true });
  }, [running, setCon]);
  const conAt = (clientY: number) => {
    const r = sideRef.current!.getBoundingClientRect();
    return (r.bottom - clientY) / r.height;
  };
  const shownTabs = [...tabs.filter((t) => t in doc.files), ...(tabs.includes(file) || !(file in doc.files) ? [] : [file])];
  const openFile = (p: string) => { setTabs((t) => (t.includes(p) ? t : [...t, p])); onFile?.(p); };
  const closeTab = (p: string) => {
    const rest = shownTabs.filter((t) => t !== p);
    setTabs(rest);
    if (p === file) onFile?.(rest[Math.max(0, shownTabs.indexOf(p) - 1)] ?? 'main.py');
  };
  const editing = file in doc.files ? file : 'main.py';
  // M9 (screen 05): the last run's error — its line marked in the editor, "Go to line" from the console, a note on the canvas
  const failed = !running && run.ended?.ended === 'error' ? run.ended.error : undefined;
  const [goTo, setGoTo] = useState<{ file: string; line: number }>();
  const [dismissed, setDismissed] = useState<unknown>(null);
  // the mark goes as soon as the file it is in is changed (the class, after v1.0: it stayed until the next run,
  // on a line already put right) — the run it was of is remembered, so it does not come back with the file's tab
  const [mended, setMended] = useState<unknown>(null);
  // Indent / Dedent beside the tabs (1.0.1): what Tab and Shift+Tab do, for a student who doesn't know them
  const [shift, setShift] = useState<{ by: 'indent' | 'dedent' }>();
  const goToLine = (f: string, line: number) => {
    if (f in doc.files) openFile(f);
    setGoTo({ file: f, line });
  };
  const errorBanner = failed && failed.file && failed.line && dismissed !== run.ended ? (
    <>
      <Icon name="alert" size={14} />
      <span>The program stopped: an error in <b>{failed.file}</b>, line {failed.line}.{run.ended!.faults.length === 0 ? ' The circuit is fine.' : ''}</span>
      <span className="spacer" />
      <button type="button" className="btn sm" onClick={() => goToLine(failed.file!, failed.line!)}>Go to line {failed.line}</button>
      <button type="button" className="btn ghost icon sm" aria-label="Close the note" onClick={() => setDismissed(run.ended)}><Icon name="x" size={14} /></button>
    </>
  ) : undefined;
  const merging = useRef<{ key: string; at: number; n: number }>({ key: '', at: 0, n: 0 });

  useEffect(() => {
    let live = true;
    void api.settings.get('layout').then((saved) => {
      const s = saved as Partial<Layout> | undefined;
      if (live && s && typeof s.parts === 'number' && typeof s.side === 'number') setLayout({ parts: s.parts, side: s.side });
    });
    return () => { live = false; };
  }, [api]);

  const partsPx = drag.parts ?? px(layout.parts, width, LIMITS.parts);
  const sidePx = drag.side ?? px(layout.side, width, LIMITS.side);
  const commit = (key: keyof Layout) => (value: number) => {
    const next = { ...layout, [key]: value / width };
    setLayout(next);
    setDrag({});
    void api.settings.set('layout', next);
  };
  const sideMax = Math.max(LIMITS.side[0], Math.min(LIMITS.side[1] * width, width - RAIL - LIMITS.canvas));
  const partsMax = Math.max(LIMITS.parts[0], Math.min(LIMITS.parts[1], width - sidePx - RAIL - 120));

  // a running program owns the circuit: nothing is placed, moved or selected until it stops
  useEffect(() => {
    if (!running) return;
    setPlacing(null);
    setSelection([]);
    setPartsOpen(false);   // it folds away while a program runs (screen 23b)
  }, [running]);

  // the parts panel folds away by itself once the student works elsewhere (the teacher's request, M7): a press outside
  // it and its rail button — not while a part is being placed from it (that press puts it down), nor in a menu or a
  // dropdown it opened (drawn over everything)
  const placingRef = useRef(placing);
  placingRef.current = placing;
  useEffect(() => {
    if (!partsOpen) return;
    const down = (e: MouseEvent) => {
      const t = e.target as Element | null;
      if (placingRef.current || !t?.closest) return;
      if (t.closest('.drawer-wrap, .rail, [role="listbox"], [role="menu"], [role="dialog"]')) return;
      setPartsOpen(false);
    };
    window.addEventListener('mousedown', down, true);
    return () => window.removeEventListener('mousedown', down, true);
  }, [partsOpen]);

  // P opens and folds the parts panel — not while typing (the editor, a field)
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'p' && e.key !== 'P') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.closest('input, textarea, [contenteditable="true"], .cm-editor') || t.isContentEditable)) return;
      e.preventDefault();
      // the board folded away: P asks to build — it comes back, with its parts
      if (!boardRef.current.shown) { boardRef.current.choose(true); setPartsOpen(true); return; }
      setPartsOpen((o) => !o);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [running]);

  const project = doc.project;
  const secondFile = microbitsOf(project)[0]?.file ?? 'microbit2.py';
  // M9 slice 2 (screens 04, 25c): the run's faults as cards — on the canvas, in Problems, in the status bar
  const cards = useMemo<FaultCard[]>(() => {
    let board;
    try { board = boardData(project.board as BoardId); } catch { board = undefined; }
    return faultCards(run.faults ?? [], run.burnt, { board, parts: project.parts });
  }, [run.faults, run.burnt, project.board, project.parts]);
  /** Plotter or Problems open beside the console (M9), or neither. */
  const [sideTab, setSideTab] = useState<'plot' | 'problems' | null>(null);
  // a damage stopped the run: Problems says why (screen 04); a new run shows the console again — or the Plotter, if open
  useEffect(() => { if (run.ended?.ended === 'fault') setSideTab('problems'); }, [run.ended]);
  useEffect(() => { if (running) setSideTab((t) => (t === 'plot' ? t : null)); }, [running]);
  // the Plotter's names: the one print in the file that runs with as many values as each sample has (screen 07)
  const plotNames = useMemo(() => {
    const code = doc.files[runFile];
    return typeof code === 'string' && run.plot?.width ? printNames(code, run.plot.width) : null;
  }, [doc.files, runFile, run.plot?.width]);
  /** Show (Problems): the canvas brings the part or pin into view and rings it; a part is selected. */
  const [focus, setFocus] = useState<{ part?: string; pin?: string; point?: string; n: number }>();
  /** Show: a part, a pin or a hole rung on the canvas; a pin the code uses — its line in the editor (screen 29b). */
  const show = (c: Pick<ProblemItem, 'show'>) => {
    const { line, ...at } = c.show;
    if (line && !at.part && !at.point) { goToLine(line.file, line.line); return; }
    setFocus({ ...at, n: (focus?.n ?? 0) + 1 });
    if (at.part && !running) setSelection([{ kind: 'part', id: at.part }]);
  };
  const problemItems: ProblemItem[] = [...cards, ...(check?.items ?? []).map(checkProblem)];
  const keep = (h: History) => onHistory?.(h);
  // what was selected may be gone (an undo, a redo)
  useEffect(() => {
    setSelection((sel) => {
      const kept = sel.filter((x) => (x.kind === 'board' ? onGpioBoard(project) : x.kind === 'microbit' ? microbitsOf(project).some((m) => m.id === x.id)
        : (x.kind === 'part' ? project.parts : x.kind === 'wire' ? project.wires : project.breadboards).some((t) => t.id === x.id)));
      return kept.length === sel.length ? sel : kept;
    });
    if (project !== recorded.current) merging.current = { ...merging.current, key: '' };
  }, [project]);
  const recorded = useRef(project);
  /** Every circuit edit is one undo step; `merge` names an edit of one value, so a run of them is one step. */
  const setProject = (p: typeof project, merge?: string) => {
    if (p === project) return;
    let token: string | undefined;
    if (merge) {
      const m = merging.current;
      const now = Date.now();
      if (m.key !== merge || now - m.at > MERGE_MS) merging.current = { key: merge, at: now, n: m.n + 1 };
      else m.at = now;
      token = `${merge}#${merging.current.n}`;
    } else merging.current = { ...merging.current, key: '' };
    keep(record(history, project, token));
    recorded.current = p;
    onChange({ ...doc, project: p });
  };
  /** Another micro:bit (M14, screen 38b): micro:bit 2 and its file — one undo step (the file stays) — and its file opened. */
  const addSecond = () => {
    if (running) onStop?.();   // M14.7: from micro:bit 2's place or the card while micro:bit 1 runs alone
    const next = addMicrobit(doc);
    if (next === doc) return;
    merging.current = { ...merging.current, key: '' };
    keep(record(history, project));
    recorded.current = next.project;
    onChange(next);
    openFile(microbitsOf(next.project)[0]!.file);
  };

  /** Nobody to hear it (M14.7, screen 38c): the program that sends by radio — main.py first — and the file micro:bit 2
   *  would run. */
  const alone = radioAlone(doc)
    ? { file: MICROBIT2_FILE, sender: ['main.py', ...Object.keys(doc.files).sort()].find((f) => { const c = doc.files[f]; return f.endsWith('.py') && typeof c === 'string' && usesRadio(c); })! }
    : undefined;

  /** Put down from the parts panel: dragged (press), or picked up with Enter (keys). */
  // the parts panel's search (the teacher's request, M7): by name, what it is, its type and its group
  const [query, setQuery] = useState('');
  // as typed: 'i2c' finds I²C, '8x8' finds 8×8, 'ohm' finds Ω
  const plain = (t: string) => t.toLowerCase().replaceAll('²', '2').replaceAll('×', 'x').replaceAll('ω', 'ohm').replaceAll('–', '-');
  const words = plain(query).split(/\s+/).filter(Boolean);
  const matches = (...texts: string[]) => { const t = plain(texts.join(' ')); return words.every((w) => t.includes(w)); };
  const BREADBOARDS = [['mini', 'Mini breadboard', '170 holes · no rails'], ['half', 'Half breadboard', '400 holes · 30 columns'], ['full', 'Full breadboard', '830 holes · 63 columns']] as const;
  const total = PART_KINDS.filter((k) => !k.hidden).length + BREADBOARDS.length;
  const pick = (type: string) => ({
    onMouseDown: (e: React.MouseEvent) => {
      if (e.button !== 0 || running) return;
      e.preventDefault();
      setSelection([]);   // the inspector would cover the canvas
      setPlacing({ type, how: 'press', start: { x: e.clientX, y: e.clientY } });
    },
    onClick: (e: React.MouseEvent) => { if (e.detail === 0 && !running) { setSelection([]); setPlacing({ type, how: 'keys' }); } },
  });
  return (
    <div className="ws" ref={ref}>
      {board.shown && (<>
      <nav className="rail" aria-label="Board and parts">
        <span className="rb static" title={boardName(project)}>
          <span className="pic"><img src={boardPicture(project)} alt="" draggable={false} /></span>Board
        </span>
        <button type="button" className={partsOpen ? 'rb on' : 'rb'} aria-expanded={partsOpen} title="Parts (P)"
          onClick={() => setPartsOpen((o) => !o)}>
          <Icon name="grid" size={20} />Parts
        </button>
      </nav>
      <section className={`${partsOpen ? 'canvas with-drawer' : 'canvas'}${python3?.running ? ' still' : ''}`} aria-label="Circuit" style={{ '--drawer': `${partsPx}px` } as React.CSSProperties}>
        {python3?.running && (
          <div className="float card pynote" role="note" aria-label="Python 3 is running">
            <PyLogo size={22} />
            <div><b>Python 3 is running {python3.state.file}, on this computer</b><p>The micro:bit isn't running: its display, buttons and pins wait for a file that runs with MicroPython.</p></div>
          </div>
        )}
        <Canvas project={project} onChange={(p) => setProject(p)} placing={placing} onPlacing={setPlacing} selection={selection} onSelect={setSelection}
          running={running} outputs={running || run.ended ? run : IDLE_RUN} onInput={onInput} onRadio={onRadio}
          onAddMicrobit={addSecond} radioNotes={radioNotes} radioAlone={alone}
          {...(second ? { secondOutputs: second.state.board, onInput2: second.setInput, onRadio2: second.hear } : {})}
          onUndo={onUndo} onRedo={onRedo} onOpenParts={() => setPartsOpen(true)} inset={partsOpen ? partsPx : 0} notice={notice}
          faults={cards} burnt={run.burnt} onReplace={onReplace} canUndo={history.past.length > 0} focus={focus} onLearn={onLearn} />
        {partsOpen && (
        <div className="drawer-wrap">
      <section className="parts" aria-label="Parts" style={{ width: partsPx }} onKeyDown={(e) => { if (e.key === 'Escape' && !placing) { e.stopPropagation(); setPartsOpen(false); } }}>
        <div className="head">
          <div className="ttl"><b>Parts</b><span className="tiny muted">drag onto the canvas</span><span className="spacer" />
            <button type="button" className="btn ghost sm icon" aria-label="Fold the parts away" title="Fold away (P)" onClick={() => setPartsOpen(false)}><Icon name="chevl" size={14} /></button>
          </div>
        </div>
        <div className="psearch">
          <TextField label="Search the parts" hideLabel icon="search" clearable value={query} onChange={setQuery} placeholder={`Search ${total} parts`} />
        </div>
        <div className="list">
          {(() => {
            // M6.9 (screen 24): the micro:bit's own group first — its GPIO board, for the pins it has no ring for;
            // M14 (screen 38b): another micro:bit, with its own program, to talk to by radio
            const gpio = microbitAlone(project) && matches('micro:bit GPIO board 30 pins 5V USB');
            const another = project.board === 'microbit-v2' && !microbitsOf(project).length && matches('micro:bit another second radio its own program');
            if (!gpio && !another) return null;
            return (
              <div className="pgroup" role="group" aria-label="micro:bit">
                <div className="gh">micro:bit<span className="n">{Number(gpio) + Number(another)}</span></div>
                {gpio && (
                  <button type="button" className={placing?.type === GPIO_BOARD_TYPE ? 'pitem drag' : 'pitem'}
                    title="Click or drag it in: the micro:bit goes into its GPIO board — 30 pins, and 5V from its own micro-USB. The wires stay on the same pins."
                    aria-disabled={running || undefined} {...pick(GPIO_BOARD_TYPE)}>
                    <span className="pic"><PartIcon type={GPIO_BOARD_TYPE} /></span>
                    <span className="nm">GPIO board<small>30 pins · 5V from its USB</small></span>
                  </button>
                )}
                {another && (
                  <button type="button" className={placing?.type === MICROBIT2_TYPE ? 'pitem drag' : 'pitem'}
                    title="Click or drag it in: micro:bit 2, with its own program (microbit2.py). The two talk by radio."
                    aria-disabled={running || undefined} {...pick(MICROBIT2_TYPE)}>
                    <span className="pic"><img src={boardPicture({ board: 'microbit-v2', gpioBoard: false })} alt="" draggable={false} /></span>
                    <span className="nm">Another micro:bit<small>its own program · talks by radio</small></span>
                  </button>
                )}
              </div>
            );
          })()}
          {(['Basics', 'Sensors', 'Modules', 'Chips', 'Actuators', 'Output modules', 'Communication', 'Displays'] as const).map((group) => {
            const kinds = PART_KINDS.filter((k) => k.group === group && !k.hidden && matches(k.name, k.detail, k.type, group));
            const boards = group === 'Basics' ? BREADBOARDS.filter(([, name, detail]) => matches(name, detail, group)) : [];
            if (!kinds.length && !boards.length) return null;
            return (
              <div key={group} className="pgroup" role="group" aria-label={group}>
                <div className="gh">{group}<span className="n">{kinds.length + boards.length}</span></div>
                {boards.map(([size, name, detail]) => {
                  const type = `${BREADBOARD_TYPE}${size}`;
                  return (
                    <button key={type} type="button" className={placing?.type === type ? 'pitem drag' : 'pitem'}
                      title={`Drag the ${name.toLowerCase()} onto the canvas, or click it and then click where it goes`}
                      aria-disabled={running || undefined} {...pick(type)}>
                      <span className="pic"><BreadboardIcon size={size} /></span>
                      <span className="nm">{name}<small>{detail}</small></span>
                    </button>
                  );
                })}
                {kinds.map((k) => {
                  // M8 (F-44): a part with a Learn page has its way in beside it, shown as the mouse comes over
                  const page = onLearn && learnPageFor(LEARN, k.type);
                  return (
                  <div key={k.type} className="prow">
                  <button type="button" className={placing?.type === k.type ? 'pitem drag' : 'pitem'}
                    title={k.free ? `Drag the ${inText(k.name)} onto the canvas beside the breadboard, or click it and then click where it goes`
                      : `Drag the ${inText(k.name)} onto the breadboard, or click it and then click where it goes`}
                    aria-disabled={running || undefined} {...pick(k.type)}>
                    <span className="pic"><PartIcon type={k.type} /></span>
                    <span className="nm">{k.name}<small>{k.detail}</small></span>
                  </button>
                  {page && (
                    <button type="button" className="btn ghost sm icon lrn" aria-label={`Learn about the ${inText(page.title)}`} title={`Learn about the ${inText(page.title)}: how it works inside`}
                      onClick={() => onLearn(page.id)}><Icon name="book" size={14} /></button>
                  )}
                  </div>
                  );
                })}
              </div>
            );
          })}
          {words.length > 0 && !PART_KINDS.some((k) => !k.hidden && matches(k.name, k.detail, k.type, k.group)) && !BREADBOARDS.some(([, n, d]) => matches(n, d, 'Basics')) && (
            <p className="small muted no-match" role="status">No part matches “{query}”.</p>
          )}
          {running && <p className="small run-lock" role="note">Stop the program to change the circuit. While it runs, press a push button by holding the mouse on it, click a slide switch to slide it, drag a knob up or down to turn it, hold the mouse on a PIR to move in front of it, click a line sensor to slide it over the line, and set the light, the soil's moisture and the temperature on the Inputs card.</p>}
          <p className="tiny muted howto">Drag a part onto the breadboard, or click it and click where it goes. For a wire, drag from a pin or hole to another — or click it, click for each bend, and click where it ends.</p>
        </div>
      </section>
      <Divider label="Parts panel width" value={partsPx} min={LIMITS.parts[0]} max={partsMax}
        onChange={(v) => setDrag({ parts: v })} onCommit={commit('parts')} />
        </div>
        )}
        {check?.open && check.items.length > 0 && (
          <CheckCard items={check.items} enabled={check.enabled} onEnabled={check.onEnabled} onShow={show}
            onRunAnyway={check.onRunAnyway} onCancel={check.onCancel} />
        )}
        {(banner ?? errorBanner) && <div className={`cbanner${banner ? '' : ' error'}`} role={banner ? undefined : 'note'}>{banner ?? errorBanner}</div>}
        {selection.length === 1 && (
          <Inspector key={`${selection[0]!.kind}:${selection[0]!.id}`} project={project} selection={selection[0]!} onChange={setProject} onClose={() => setSelection([])} onSelect={setSelection}
            doc={doc} onDoc={onChange} onNotice={(text) => setNotice({ text })} onLearn={onLearn} />
        )}
      </section>
      <Divider label="Code panel width" value={sidePx} min={LIMITS.side[0]} max={sideMax} edge="right"
        onChange={(v) => setDrag({ side: v })} onCommit={commit('side')} />
      </>)}
      <section ref={sideRef} className={board.shown ? 'side' : 'side whole'} aria-label="Code" data-theme={lookOf['data-theme']} style={board.shown ? { flexBasis: sidePx, ...lookOf.style } : lookOf.style}>
        <div className="ftabs">
          <div className="tabs" role="tablist" aria-label="Files">
            {shownTabs.map((p) => (
              <span key={p} className={p === editing ? 'ftab on' : 'ftab'}>
                <button type="button" role="tab" aria-selected={p === editing} title={runsWithPython3(doc, p) ? `${p} runs with Python 3` : p} onClick={() => onFile?.(p)}
                  ref={p === editing ? (el) => el?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }) : undefined}>
                  {runsWithPython3(doc, p) ? <PyLogo size={14} /> : <Icon name="file" size={14} />} <span className="fname">{p.split('/').pop()}</span>{p.startsWith('lib/') && <>{' '}<span className="libtag">library</span></>}
                </button>
                {shownTabs.length > 1 && (
                  <button type="button" className="x" aria-label={`Close ${p}`} title="Close" onClick={() => closeTab(p)}><Icon name="x" size={12} /></button>
                )}
              </span>
            ))}
          </div>
          <span className="r">
            <span className="shift" role="group" aria-label="Indentation">
              <button type="button" className="btn ghost sm icon" aria-label="Dedent" title="Dedent: the line — or every selected line — four spaces to the left (Shift+Tab)"
                onClick={() => setShift({ by: 'dedent' })}><Icon name="dedent" size={14} /></button>
              <button type="button" className="btn ghost sm icon" aria-label="Indent" title="Indent: the line — or every selected line — four spaces to the right (Tab)"
                onClick={() => setShift({ by: 'indent' })}><Icon name="indent" size={14} /></button>
            </span>
            <button type="button" className={`btn ghost sm icon${board.shown ? ' on' : ''}`} aria-pressed={board.shown} aria-label="The board"
              title={`${board.shown ? 'Fold away' : 'Show'} the board and the circuit (${MOD_KEY}B)`} onClick={() => board.choose(!board.shown)}><Icon name="sidebar" size={14} /></button>
            <button type="button" className={`btn ghost sm icon${con.shown ? ' on' : ''}`} aria-pressed={con.shown} aria-label="The console"
              title={`${con.shown ? 'Hide' : 'Show'} the console (${MOD_KEY}J)`} onClick={() => setCon({ ...con, shown: !con.shown })}><Icon name="shellbelow" size={14} /></button>
            <EditorPrefs look={look} onLook={setLook} />
            <MenuButton label="Add a file or a library" icon="plus" alignRight items={[
              { label: 'New file…', icon: 'file', onSelect: () => setFiles({ ask: { kind: 'new' } }) },
              { label: 'Add a library…', icon: 'book', onSelect: () => setLibraries(true) },
            ]} />
            <button type="button" className="btn ghost sm icon" aria-label="Project files" title="Project files" aria-expanded={!!files}
              onClick={() => setFiles((f) => (f ? null : { ask: null }))}><Icon name="more" size={14} /></button>
          </span>
        </div>
        {(() => {
          const space = spaceNote(doc);
          return space && space.level !== 'ok' ? <p className={`space-warn ${space.level}`} role="alert"><Icon name="warn" size={14} /> {space.text}</p> : null;
        })()}
        {typeof doc.files[editing] === 'string' || !(editing in doc.files)
          ? <CodeEditor label={editing} board={project.board} size={look.size} value={text(doc.files[editing])} onChange={(code) => { if (failed?.file === editing) setMended(run.ended); onChange({ ...doc, files: { ...doc.files, [editing]: code } }); }}
              errorLine={failed?.file === editing && mended !== run.ended ? failed.line : undefined} goTo={goTo?.file === editing ? goTo : undefined} shift={shift} />
          : <p className="small muted not-text">{editing} isn't a text file, so it can't be shown here.</p>}
        {files && (
          <FilesPanel key={files.ask ? 'ask' : 'list'} doc={doc} ask={files.ask} onDoc={onChange} onOpen={openFile} onClose={() => setFiles(null)}
            onAddLibrary={() => setLibraries(true)}
            onRenamed={(from, to) => {
              const move = (p: string) => (p === from ? to : p.startsWith(`${from}/`) ? `${to}/${p.slice(from.length + 1)}` : p);
              setTabs((t) => t.map(move));
              onFile?.(move(editing));
            }}
            onDeleted={(p) => {
              const gone = (t: string) => t === p || t.startsWith(`${p}/`);
              setTabs((t) => t.filter((x) => !gone(x)));
              if (gone(editing)) onFile?.('main.py' in doc.files && !gone('main.py') ? 'main.py' : shownTabs.find((t) => !gone(t)) ?? 'main.py');
            }} />
        )}
        {libraries && <AddLibrary doc={doc} onDoc={onChange} onCopy={(t) => void api.app.copy(t)} onClose={() => setLibraries(false)} />}
        {con.shown && (
          <div className="cgrip" role="separator" tabIndex={0} aria-label="The console's size" aria-orientation="horizontal"
            aria-valuemin={Math.round(CONSOLE_MIN * 100)} aria-valuemax={Math.round(CONSOLE_MAX * 100)} aria-valuenow={Math.round(con.size * 100)}
            title="Drag to make the console taller or shorter"
            onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); e.currentTarget.classList.add('dragging'); }}
            onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) setCon({ ...con, size: conAt(e.clientY) }, false); }}
            onPointerUp={(e) => {
              e.currentTarget.classList.remove('dragging');
              if (e.currentTarget.hasPointerCapture(e.pointerId)) { e.currentTarget.releasePointerCapture(e.pointerId); setCon({ ...con, size: conAt(e.clientY) }); }
            }}
            onKeyDown={(e) => {
              // the edge moves with the arrow: up, the console grows
              const by = ({ ArrowUp: 0.05, ArrowDown: -0.05 } as Record<string, number>)[e.key];
              if (by) { e.preventDefault(); setCon({ ...con, size: con.size + by }); }
              else if (e.key === 'Home') { e.preventDefault(); setCon({ ...con, size: CONSOLE_MIN }); }
              else if (e.key === 'End') { e.preventDefault(); setCon({ ...con, size: CONSOLE_MAX }); }
            }} />
        )}
        {con.shown && (
        <div className="sideconsole" style={{ flexBasis: `${Math.round(con.size * 100)}%` }}>
        {python3 ? (
          <Console name="Shell · Python 3" chunks={python3.state.console} running={python3.state.status !== 'idle'} entry={python3.state.file ?? runFile}
            onClear={python3.onClear} idleText="What the program prints, and its errors, come here — and after it, >>> with its names."
            tab={sideTab === 'plot' ? 'plot' : 'sim'} onTab={(t: ConsoleTab) => setSideTab(t === 'plot' ? 'plot' : null)}
            plot={{ data: python3.state.plot, names: null, ...(python3.state.startedAt ? { startedAt: python3.state.startedAt } : {}), onClear: python3.onClearPlot }}
            repl={python3.state.repl} onType={python3.onType} onGoTo={goToLine} complete={python3.state.repl ? python3.complete : undefined}
            onWhyAction={() => python3.onRunOnMicrobit(python3.state.file ?? runFile)}
            headEnd={(
              <button type="button" className="btn ghost sm icon" aria-label="Hide the console" title={`Hide the console (${MOD_KEY}J)`}
                onClick={() => setCon({ ...con, shown: false })}><Icon name="x" size={14} /></button>
            )} />
        ) : (
          <Console chunks={run.console} running={second ? firstRunning : running} entry={second && run.console.length ? entryOf(run) : runFile} onClear={onClearConsole} board={realBoard} split={consoleSplit}
            {...(second ? { partner: { chunks: second.state.console, entry: second.state.console.length ? entryOf(second.state) : secondFile, running: second.state.status !== 'idle', repl: !!second.state.repl, onType: (t: string) => second.type(t), onClear: second.clear } } : {})}
            tab={sideTab ?? consoleTab} onTab={(t: ConsoleTab) => { setSideTab(t === 'plot' || t === 'problems' ? t : null); if (t === 'sim' || t === 'board') onConsoleTab?.(t); }}
            {...(run.plot ? { plot: { data: run.plot, names: plotNames, ...(run.startedAt ? { startedAt: run.startedAt } : {}), onClear: () => onClearPlot?.() } } : {})}
            problems={{ cards: problemItems, onShow: show, ...(onReplace ? { onReplace } : {}), onClear: () => onClearFaults?.() }}
            repl={run.repl} onType={onType} onSoftReset={onSoftReset} onGoTo={goToLine}
            complete={(line, pos) => {
              // as the editor offers them, after main.py's code: its imports and names count
              const code = `${text(doc.files['main.py'])}\n`;
              const r = completeAt(project.board, code + line, code.length + pos);
              return r ? { from: r.from - code.length, options: r.options.map((o) => o.label) } : null;
            }}
            headEnd={(
              <button type="button" className="btn ghost sm icon" aria-label="Hide the console" title={`Hide the console (${MOD_KEY}J)`}
                onClick={() => setCon({ ...con, shown: false })}><Icon name="x" size={14} /></button>
            )} />
        )}
        </div>
        )}
      </section>
    </div>
  );
}

/** A file's text; a file that isn't text (bytes) is shown empty until the file tree can say so (M5). */
function text(file: string | Uint8Array | undefined): string {
  return typeof file === 'string' ? file : '';
}

/** px from a proportion of the width, within [min, max]; max may itself be a proportion. */
function px(fraction: number, total: number, [min, max]: readonly [number, number]): number {
  const hi = max <= 1 ? max * total : max;
  return Math.round(Math.min(hi, Math.max(min, fraction * total)));
}

function useWidth(fixed: number | undefined) {
  const ref = useRef<HTMLDivElement>(null);
  const [measured, setMeasured] = useState(() => fixed ?? window.innerWidth);
  useLayoutEffect(() => {
    if (fixed !== undefined || !ref.current) return;
    const el = ref.current;
    const update = () => setMeasured(el.getBoundingClientRect().width || window.innerWidth);
    update();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : undefined;
    ro?.observe(el);
    window.addEventListener('resize', update);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', update);
    };
  }, [fixed]);
  return { ref, width: fixed ?? measured };
}
