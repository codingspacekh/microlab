import { type CSSProperties, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent } from 'react';
import {
  addBreadboard, addPart, addWire, allPoints, boardData, BREADBOARD, deleteBend, deleteMany, duplicate, fitBox, footprint, freeSpot, holeCard,
  insertBend, joined, moveBend, pinCard, type HoleCard, type PinCard,
  legsCentre, moveBoard, moveBreadboard, moveParts, nearestPoint, panBy, partKind, PITCH, pointAt, rotateParts, sceneOf,
  putInGpioBoard, RING_LABELS, setUsb, snapPart, snapToGrid, usedPoints, zoomAt, ZOOM, type Art, type Box, type Legs, type Point, type Scene,
  boardAt, boardBox, freeBox, freeTurn, isFree, kindTerminals, rotateBoard, setPartProp, terminalsOf,
  MICROBIT2, MICROBIT_ALONE_ART, microbitBox, microbitPlace, microbitsOf, moveMicrobit, removeMicrobit,
} from '@lib/editor';
import { meterReading, probePlace, type BreadboardSize, type FaultCard } from '@lib/circuit';
import type { BoardId } from '@lib/boards';
import { legName, microbitAlone, toCircuit, type Project } from '@lib/project';
import { boardName, boardPicture } from '../app/boards';
import type { PartView } from '../../sim/circuit';
import type { Air } from '../../sim/radio';
import type { RadioNote } from '../app/useRuns';
import { GpsCard, PhoneCard, TerminalCard } from './serial-cards';
import type { BoardOutputs } from '../app/useRun';
import { Icon } from '../ui/Icon';
import { batteryBox, KIT, type KitLook, BoardLed, Breadboard, Defs, MicrobitDisplay, PartDrawing, partTurns, polyline, Wire } from './drawings';
import type { DisplayLook } from './displays';
import { noteName } from '../audio';
import { InputsCard, MicrobitCard, PartTip, radioText, SLIDER_PARTS, UsbSocket, UsbTip, useLive } from './live';
import { psuJumpers, type ActLook } from './actuators';
import { FaultCardView, FaultNote } from './faults';
import { learnPageFor } from '@lib/learn';
import { LEARN } from '../learn/content';
import { MeterCard, Probe, type MeterState } from './meter';

/**
 * The circuit canvas (screens 02, 02b, 03; F-10–F-14). Everything is drawn from the project: the board's picture and
 * the breadboards where the view puts them, parts and wires from the holes and pins they use. As in Tinkercad:
 *  - a part is dragged in from the parts panel, or clicked there and placed with a click (Esc cancels); from the
 *    keyboard, Enter picks it up, the arrows move it hole by hole and Enter places it;
 *  - a part moves by whole holes, the board and a breadboard on the grid, a click selects (the inspector);
 *  - a wire is dragged from a free pin or hole to another (straight), or clicked: then each click on the canvas is a
 *    bend and a click on a pin or hole ends it (Backspace takes back a bend, Esc cancels);
 *  - Delete removes the selected part or wire.
 * M5.1: shift-click adds to (or takes from) the selection, a drag on the empty canvas draws a box that selects what is
 * inside it; the selected parts move together, R turns them a quarter (or the part being placed), ⌘D / Ctrl+D copies
 * them, Delete removes them; ⌘Z / Ctrl+Z undoes any edit, ⇧⌘Z / Ctrl+Y redoes it (the top bar has the buttons).
 * While a program runs (M4.5) the circuit can't be changed: LEDs glow by their current, the board's own LED and the
 * micro:bit's display light up, and a push button is pressed by holding the mouse on it. M6.1 (screen 17): a slide
 * switch is clicked to slide it, a knob dragged up or down to turn it, the light on a light sensor set on its card
 * (live.tsx); an RGB LED mixes its dies; hovering an LED says its current. Screen 17b: the micro:bit GPIO board's
 * micro-USB is clicked to plug it in or take it out (an edit, while building).
 * M6.9 (screens 24, 24b): a new micro:bit project is the micro:bit alone, wired at its five rings; the GPIO board from
 * the parts panel (dragged in or clicked) puts the micro:bit into it, and clicked, the GPIO board shows its inspector.
 * M5.2 (F-17): the wheel or a pinch zooms at the pointer (as in Tinkercad: the M5 gate), Shift + wheel pans, and so
 * does a drag with the middle or right button or with Space held; the toolbar zooms out, in, to 100 % and fits; + − 0 do the same.
 * The drawing is fitted when it opens and when a breadboard changes size. Hovering a free hole or pin lights every hole
 * and pin joined to it — its strip, and through wires further (F-12); while a wire is drawn, where it would end.
 * M5.3: a hovered pin shows its card — its name and what it can do (F-15) — and a hole its strip and what is in it;
 * the selected wire's bends can be dragged (on the grid) or double-clicked away, and a dot in the middle of each
 * stretch dragged out to add one (F-13).
 */
/** How long a new project's Start building card shows before it goes by itself (the teacher, 2026-11-08: a hint
 *  for a moment, not in the way — 2 s, M7); it fades over its last 0.8 s (workspace.css). */
export const START_CARD_MS = 2000;

export const MESSAGES = {
  noRoom: 'No room there: every leg needs an empty hole on the breadboard.',
  breadboardCame: 'A half breadboard came with it: parts stand in a breadboard\'s holes. Its size is in the inspector.',
  wireEnd: 'A wire must end on a hole or a pin.',
  used: 'That hole is in use: each hole holds one leg or one wire.',
  full: 'The breadboard is full: there is no free place for that part.',
  carry: 'Click on the breadboard to place it. Esc cancels.',
  keys: 'Arrow keys move it, Enter places it, Esc cancels.',
  bending: 'Click to bend the wire, click a pin or hole to end it. Backspace takes back a bend, Esc cancels.',
  noTurn: 'No room to turn it here: move it where there are more free holes first.',
  noCopy: 'No free place on the breadboard for a copy.',
  several: (n: number, mod: string) => `${n} selected. Drag one to move them all, R turns them, ${mod}D copies them, Delete removes them. Shift-click adds or takes away.`,
  /** The micro:bit put into its GPIO board (screen 24b): the wires on its rings, and the header pins they are on now. */
  inGpioBoard: (rings: [string, string][]) => `The micro:bit is in its GPIO board: 30 pins in two rows and an I²C header, and 5V from its own micro-USB.${
    rings.length ? ` The wires on ${and(rings.map(([r]) => r))} are on its ${and(rings.map(([, p]) => p))}.` : ''}`,
  /** Taken out (screen 24b): how many wires went with the GPIO board. */
  outOfGpioBoard: (removed: number) => `The micro:bit is out of its GPIO board: wire it at its rings 0, 1, 2, 3V and GND.${
    removed ? ` ${removed === 1 ? 'The wire' : `The ${removed} wires`} on its other pins went with the GPIO board — Undo brings ${removed === 1 ? 'it' : 'them'} back.` : ''}`,
} as const;

/** 'a', 'a and b', 'a, b and c'. */
function and(items: string[]): string {
  return items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;
}

/** The micro:bit's GPIO board in the parts panel (M6.9): placed, it doesn't go on the canvas — the micro:bit goes into it. */
export const GPIO_BOARD_TYPE = 'gpio-board';
/** M14 (screen 38b): Another micro:bit, from the parts panel's micro:bit group — clicked or dragged in, never carried. */
export const MICROBIT2_TYPE = 'microbit-2';
/** Put down at once, wherever the press ends: the GPIO board, micro:bit 2. */
const atOnce = (type: string) => type === GPIO_BOARD_TYPE || type === MICROBIT2_TYPE;

const MOD = typeof navigator !== 'undefined' && /Mac/.test(navigator.platform) ? '⌘' : 'Ctrl+';

export type Placing = (
  | { type: string; how: 'press'; start: Point }   // mouse down on the panel: a drag, or a click when let go there
  | { type: string; how: 'carry' }                 // clicked: follows the mouse until a click on the canvas
  | { type: string; how: 'keys' }                  // Enter: moved with the arrows
) & { /** Quarter turns clockwise, R while placing (M5.1). */ turns?: number };

/** 'board' is the micro:bit's GPIO board (M6.9), id 'board': the other boards have nothing to set. */
/** M14: 'microbit' is micro:bit 2 (id 'mb2'). */
export type Selection = { kind: 'part' | 'wire' | 'breadboard' | 'board' | 'microbit'; id: string };
/** Alone in the selection: a breadboard, the GPIO board, micro:bit 2 — not added to with shift-click or a box. */
const alone = (x: Selection) => x.kind === 'breadboard' || x.kind === 'board' || x.kind === 'microbit';

/** A breadboard from the parts panel is placed like a part (M6.8): its "type" is 'breadboard:mini' and so on. */
export const BREADBOARD_TYPE = 'breadboard:';
const breadboardSize = (type: string) => (type.startsWith(BREADBOARD_TYPE) ? type.slice(BREADBOARD_TYPE.length) as BreadboardSize : undefined);

type Gesture =
  | { kind: 'parts'; id: string; ids: string[]; start: Point; at: Point }   // `id` was pressed; `ids` move together
  | { kind: 'marquee'; add: boolean; start: Point; at: Point }
  | { kind: 'pan'; last: { x: number; y: number } }   // screen pixels
  | { kind: 'bend'; wire: string; index: number; insert: boolean; start: Point; at: Point }
  | { kind: 'board'; start: Point; at: Point }
  | { kind: 'microbit'; id: string; start: Point; at: Point }
  | { kind: 'breadboard'; id: string; start: Point; at: Point }
  | { kind: 'wire'; from: string; via: Point[]; start: Point; at: Point; mode: 'press' | 'click' };

export interface CanvasProps {
  project: Project;
  onChange: (project: Project) => void;
  placing: Placing | null;
  onPlacing: (p: Placing | null) => void;
  /** What is selected: one thing (the inspector shows it) or several parts and wires (M5.1). */
  selection: Selection[];
  onSelect: (s: Selection[]) => void;
  /** Undo / redo (M5.1, F-16) by key; the buttons are in the top bar (screen 02b). */
  onUndo?: () => void;
  onRedo?: () => void;
  /** A program is running: nothing can be changed; buttons can be pressed. */
  running?: boolean;
  /** What the run shows: each part's state, the board's own outputs. */
  outputs?: { parts: Record<string, PartView>; board: BoardOutputs };
  onInput?: (name: string, value: number) => void;
  /** A radio message to the micro:bit (M7, M14): the card's "from another micro:bit". */
  onRadio?: (m: Air) => void;
  /** Another micro:bit (M14, screen 38b): micro:bit 2 and its file added to the project. */
  onAddMicrobit?: () => void;
  /** micro:bit 2's own outputs while it runs (M14): its display and speaker. */
  secondOutputs?: BoardOutputs;
  /** micro:bit 2's inputs and radio from the card (M14), and the radio list of both. */
  onInput2?: (name: string, value: number) => void;
  onRadio2?: (m: Air) => void;
  radioNotes?: RadioNote[];
  /** Nobody to hear it (M14.7, screen 38c): a program uses radio and there's no micro:bit 2 — its place is drawn beside
   *  micro:bit 1 with Add micro:bit 2, which runs `radioAlone.file`. */
  radioAlone?: { file: string; sender: string } | undefined;
  /** Open the parts panel (M6.8: the Start building card's Add parts). */
  onOpenParts?: () => void;
  /** Screen pixels at the left covered by the open parts panel (M6.8): the drawing is fitted beside it. */
  inset?: number;
  /** Something done outside the canvas that it says (M6.9: the micro:bit taken out of its GPIO board); a new object
   *  each time, so the same text is said again. */
  notice?: { text: string } | null;
  /** The run's faults (M9 slice 2, screens 04, 25c): a damage's card and the warnings' notes beside what they are on;
   *  a damaged pin ringed. */
  faults?: FaultCard[];
  /** LEDs burnt in a run (dead until replaced): drawn dark, with a puff of smoke. */
  burnt?: string[];
  onReplace?: (led: string) => void;
  /** There is an edit to undo: a damage's card offers Undo (screen 25c). */
  canUndo?: boolean;
  /** Show (Problems): a part or pin brought into view and ringed; `n` makes each Show a new one. */
  focus?: { part?: string; pin?: string; point?: string; n: number };
  /** A way into Learn (M8, F-44): right-click a part → Learn about this; a fault card's Show me how. */
  onLearn?: ((page: string) => void) | undefined;
}

/** `box` fitted into the part of a `w` × `h` canvas right of `inset` px, as a viewBox for the whole canvas; just
 *  `box` when the canvas has no size yet (jsdom) or no room is covered. */
function fitBeside(box: Box, w: number, h: number, inset: number, right = 0): Box {
  if ((!inset && !right) || w <= inset + right || h <= 0) return box;
  const s = Math.min((w - inset - right) / box.w, h / box.h);
  const vw = w / s;
  const vh = h / s;
  return { x: box.x - inset / s - ((w - inset - right) / s - box.w) / 2, y: box.y - (vh - box.h) / 2, w: vw, h: vh };
}

/** Screen pixels at the right the micro:bit card covers while two micro:bits run (M14): both are fitted left of it. */
const CARD_PX = 300;

const MOVED = 4;   // a smaller drag is a click
const PALETTE = ['green', 'yellow', 'blue', 'orange', 'purple'];

const NO_OUTPUTS = { parts: {}, board: { pins: {} } };

export function Canvas({
  project, onChange, placing, onPlacing, selection, onSelect, running = false, outputs = NO_OUTPUTS, onInput, onRadio, onAddMicrobit, secondOutputs, onInput2, onRadio2, radioNotes = [], radioAlone,
  onUndo, onRedo, onOpenParts, inset = 0, notice, faults = [], burnt = [], onReplace, canUndo = false, focus, onLearn,
}: CanvasProps) {
  const svg = useRef<SVGSVGElement>(null);
  const [pressed, setPressed] = useState<string | null>(null);
  const live = useLive(running, onInput);
  // M14 (screen 38): micro:bit 2's own inputs, and the micro:bit the card works on — the one chosen, or clicked last
  const live2 = useLive(running, onInput2);
  const [target, setTarget] = useState<1 | 2>(1);
  useEffect(() => { if (running) setTarget(1); }, [running]);
  const paired = microbitsOf(project).length > 0 && !!onInput2;
  /** What is hovered that says something: an LED or RGB LED while running, the GPIO board's micro-USB ('usb'). */
  const [tipOf, setTipOf] = useState<string | null>(null);
  /** The Inputs card (screen 18): open when a run starts, closed with its ×, opened again by clicking a sensor on it. */
  const [inputsOpen, setInputsOpen] = useState(false);
  const [boardOpen, setBoardOpen] = useState(false);
  /** The micro:bit card is over the canvas's right while two micro:bits run (M14): fitted beside it. */
  const cardOver = useRef(false);
  const [startCard, setStartCard] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setStartCard(false), START_CARD_MS);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => { setInputsOpen(running); setBoardOpen(running); setTipOf(null); }, [running]);
  const [gesture, setGesture] = useState<Gesture | null>(null);
  const [placeAt, setPlaceAt] = useState<Point | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  /** What the canvas says that isn't a problem (M6.9: the micro:bit in its GPIO board). */
  const [info, setInfo] = useState<string | null>(null);
  useEffect(() => { if (notice) { setProblem(null); setInfo(notice.text); } }, [notice]);
  // fitted again when a breadboard changes size, and when the micro:bit goes into its GPIO board or out (M6.9)
  // … and when micro:bit 2 comes or goes (M14)
  // … and when micro:bit 2's place comes or goes (M14.7)
  const ghost = !!radioAlone && !!onAddMicrobit && !microbitsOf(project).length;
  const sizes = `${project.breadboards.map((b) => b.size).join()}|${microbitAlone(project)}|${microbitsOf(project).length}|${ghost}`;
  /** The whole drawing, with micro:bit 2's place when it is drawn (M14.7). */
  const whole = (p: Project) => {
    const sc = sceneOf(p);
    const b = fitBox(sc);
    if (!ghost) return b;
    const g = microbitPlace(sc);
    const x1 = Math.max(b.x + b.w, g.x + g.w + PLACE_PAD);
    const y1 = Math.max(b.y + b.h, g.y + g.h + PLACE_PAD);
    return { x: b.x, y: b.y, w: x1 - b.x, h: y1 - b.y };
  };
  const [viewBox, setViewBox] = useState<Box>(() => whole(project));
  /** The drawing fitted to what can be seen of the canvas (beside the parts panel when it is open). */
  const fitted = (p: Project) => {
    const r = svg.current?.getBoundingClientRect();
    return fitBeside(whole(p), r?.width ?? 0, r?.height ?? 0, inset, cardOver.current ? CARD_PX : 0);
  };
  // M14: two micro:bits running with the card open — both fitted left of it, so neither is under it
  const over = running && (paired || ghost) && boardOpen;
  useEffect(() => {
    if (cardOver.current === over) return;
    cardOver.current = over;
    if (over) setViewBox(fitted(project));
  }, [over]);
  const sized = useRef(sizes);
  useEffect(() => {
    if (sized.current === sizes) return;
    sized.current = sizes;
    setViewBox(fitted(project));
  }, [sizes, project]);
  // the parts panel opened: fit again beside it. Folded, the drawing stays where it is (M7: it folds by itself as a
  // press on the canvas starts — the view mustn't move under the mouse)
  const insetBefore = useRef(inset);
  useEffect(() => {
    const opened = inset > insetBefore.current;
    insetBefore.current = inset;
    if (opened) setViewBox(fitted(latest.current.project));
  }, [inset]);
  // screen pixels per drawing unit (1 = 100 %), measured after each change and when the panel is resized
  const [scale, setScale] = useState(1);
  useLayoutEffect(() => {
    const el = svg.current;
    if (!el) return;
    const measure = () => {
      const ctm = typeof el.getScreenCTM === 'function' ? el.getScreenCTM() : null;
      const r = el.getBoundingClientRect();
      const s = ctm?.a || Math.min(r.width / viewBox.w, r.height / viewBox.h) || 1;
      setScale(s);
    };
    measure();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : undefined;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, [viewBox]);
  const [hover, setHover] = useState<string | null>(null);
  const space = useRef(false);

  const toWorld = (e: { clientX: number; clientY: number }): Point => {
    const el = svg.current!;
    const ctm = typeof el.getScreenCTM === 'function' ? el.getScreenCTM() : null;
    if (ctm) {
      const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
      return { x: p.x, y: p.y };
    }
    const r = el.getBoundingClientRect();
    return { x: (e.clientX - r.left) / scale + viewBox.x, y: (e.clientY - r.top) / scale + viewBox.y };
  };
  const panelSize = () => {
    const r = svg.current?.parentElement?.getBoundingClientRect();
    return { w: r?.width ?? 0, h: r?.height ?? 0 };
  };
  /** Where a drawing point is on screen, from the canvas panel's corner (for the cards over it). */
  const screenOf = (p: Point): Point => {
    const el = svg.current;
    const ctm = el && typeof el.getScreenCTM === 'function' ? el.getScreenCTM() : null;
    const box = el?.parentElement?.getBoundingClientRect();
    if (ctm && box) {
      const q = new DOMPoint(p.x, p.y).matrixTransform(ctm);
      return { x: q.x - box.left, y: q.y - box.top };
    }
    return { x: (p.x - viewBox.x) * scale, y: (p.y - viewBox.y) * scale };
  };
  const inside = (e: Event) => !!svg.current && svg.current.contains(e.target as Node);

  const preview = useMemo(() => previewOf(project, gesture), [project, gesture]);
  const shown = preview.project;
  const scene = sceneOf(shown);
  // M9 slice 2: where a fault is — a part's legs (or a free part's terminals), a board pin by its label
  const pinPoint = (label: string): Point | undefined => {
    const pin = boardData(scene.boardId).pins.find((q) => q.label === label || q.id === label);
    return pin ? pointAt(scene, `board.${pin.id}`) : undefined;
  };
  const refsOf = (id: string): string[] => {
    const part = project.parts.find((q) => q.id === id);
    if (!part) return [];
    return isFree(part.type) ? Object.keys(terminalsOf(scene, part)).map((t) => `${part.id}.${t}`).concat(Object.values(part.legs)) : Object.values(part.legs);
  };
  const centreOf = (at: { part?: string; pin?: string; point?: string }): Point | undefined => {
    if (at.point) return pointAt(scene, at.point) ?? undefined;
    if (at.pin) return pinPoint(at.pin);
    const pts = at.part ? refsOf(at.part).map((r) => pointAt(scene, r)).filter((q): q is Point => !!q) : [];
    return pts.length ? { x: pts.reduce((t, q) => t + q.x, 0) / pts.length, y: pts.reduce((t, q) => t + q.y, 0) / pts.length } : undefined;
  };
  // the cards closed with their ×: they stay in Problems; a new run shows its own
  const [closed, setClosed] = useState<string[]>([]);
  // M8 (F-44): right-click a part that has a Learn page → a menu of one thing, where the mouse is
  const [partMenu, setPartMenu] = useState<{ page: string; title: string; left: number; top: number } | null>(null);
  useEffect(() => {
    if (!partMenu) return;
    const away = (e: Event) => { if (!(e.target as Element | null)?.closest?.('.part-menu')) setPartMenu(null); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setPartMenu(null); };
    window.addEventListener('mousedown', away);
    window.addEventListener('wheel', away);
    window.addEventListener('keydown', key, true);
    return () => {
      window.removeEventListener('mousedown', away);
      window.removeEventListener('wheel', away);
      window.removeEventListener('keydown', key, true);
    };
  }, [partMenu]);
  useEffect(() => { if (running) setClosed([]); }, [running]);
  const damage = faults.find((c) => c.severity === 'damage' && !closed.includes(c.key));
  /** A fault card's Show me how (screen 04): its part's Learn page, where one is written. */
  const learnOf = (partId: string | undefined) => {
    const type = project.parts.find((p) => p.id === partId)?.type;
    const page = type ? learnPageFor(LEARN, type) : undefined;
    return page && onLearn ? () => onLearn(page.id) : undefined;
  };
  const notes = faults.filter((c) => c.severity === 'warning' && !closed.includes(c.key)
    && !faults.some((d) => d.severity === 'damage' && c.show.pin && (d.via === c.show.pin || d.show.pin === c.show.pin))).slice(0, 2);
  const hurtPins = running ? [] : faults.flatMap((c) => (c.hurt?.pin ? [c.hurt.pin] : []));
  // M9 slice 4 (F-38, screen 29): the multimeter — Meter takes it out, Esc or Meter puts it away; its probes stay where
  // they were for the next time
  const [meterOn, setMeterOn] = useState(false);
  const [meter, setMeter] = useState<MeterState | null>(null);
  const toggleMeter = () => {
    if (!meterOn && !meter) {
      // first time: the probes lie on the right of what can be seen, to be dragged where they measure
      const at = (dx: number) => ({ x: viewBox.x + viewBox.w * 0.66 + dx, y: viewBox.y + viewBox.h * 0.62 });
      setMeter({ mode: 'V', red: { at: at(0) }, black: { at: at(48) } });
    }
    setMeterOn(!meterOn);
  };
  useEffect(() => {
    if (!meterOn) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('[role="dialog"], [role="menu"]')) setMeterOn(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [meterOn]);
  const [probeDrag, setProbeDrag] = useState<'red' | 'black' | null>(null);
  useEffect(() => {
    if (!probeDrag) return;
    const move = (e: MouseEvent) => setMeter((m) => (m ? { ...m, [probeDrag]: { at: toWorld(e) } } : m));
    const up = (e: MouseEvent) => {
      const at = toWorld(e);
      const point = nearestPoint(sceneOf(project), at, 14);
      setMeter((m) => (m ? { ...m, [probeDrag]: point ? { point, at: pointAt(sceneOf(project), point) ?? at } : { at } } : m));
      setProbeDrag(null);
    };
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', up);
    return () => { window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up); };
    // toWorld reads the view as it is now
  }, [probeDrag, project]);
  const meterSpec = useMemo(() => {
    if (!meterOn) return null;
    try { return { ...toCircuit(project, boardData(project.board as BoardId)), ...(burnt.length ? { burnt } : {}) }; } catch { return null; }
  }, [meterOn, project, burnt]);
  const simState = outputs.board.state;
  const reading = useMemo(() => (meterSpec && meter
    ? meterReading(meterSpec, simState ?? {}, { mode: meter.mode, red: meter.red.point, black: meter.black.point, through: meter.through })
    : { text: '- - - -', unit: 'V' }), [meterSpec, simState, meter?.mode, meter?.red.point, meter?.black.point, meter?.through]);
  /** A: the wire or leg clicked takes the meter in its place. */
  const meterA = meterOn && meter?.mode === 'A';
  const placeName = (point: string) => (meterSpec ? probePlace(meterSpec, point).split(' — ')[0]! : point);
  const throughText = (() => {
    const t = meter?.through;
    if (!t) return undefined;
    if ('wire' in t) {
      const w = project.wires.find((x) => x.id === t.wire);
      return w ? `${w.id.toUpperCase()}, from ${placeName(w.a)} to ${placeName(w.b)}` : undefined;
    }
    const [id, leg] = t.leg.split('.') as [string, string];
    const part = project.parts.find((x) => x.id === id);
    return part ? `${id.toUpperCase()}'s ${legName(part.type, leg)}${part.legs[leg] ? ` (${placeName(part.legs[leg])})` : ''}` : undefined;
  })();
  const throughAt = (() => {
    const t = meterA ? meter?.through : undefined;
    if (!t) return undefined;
    if ('leg' in t) {
      const [id, leg] = t.leg.split('.') as [string, string];
      const at = project.parts.find((x) => x.id === id)?.legs[leg];
      return at ? pointAt(scene, at) : undefined;
    }
    const w = project.wires.find((x) => x.id === t.wire);
    const a = w && pointAt(scene, w.a);
    const b = w && pointAt(scene, w.b);
    const mid = w?.via?.length ? w.via[Math.floor(w.via.length / 2)] : undefined;
    return mid ?? (a && b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : undefined);
  })();
  const pickLeg = (e: ReactMouseEvent, p: Project['parts'][number]) => {
    const at = toWorld(e);
    let best: string | undefined;
    let d = Infinity;
    for (const [leg, ref] of Object.entries(p.legs)) {
      const q = pointAt(scene, ref);
      if (!q) continue;
      const dd = (q.x - at.x) ** 2 + (q.y - at.y) ** 2;
      if (dd < d) { d = dd; best = leg; }
    }
    if (best) setMeter((m) => (m ? { ...m, through: { leg: `${p.id}.${best}` } } : m));
  };

  // Show: into view if it is out of it, and a ring for a moment
  const [ring, setRing] = useState<Point | null>(null);
  useEffect(() => {
    if (!focus) return;
    const at = centreOf(focus);
    if (!at) return;
    setViewBox((vb) => (at.x < vb.x || at.x > vb.x + vb.w || at.y < vb.y || at.y > vb.y + vb.h ? { ...vb, x: at.x - vb.w / 2, y: at.y - vb.h / 2 } : vb));
    setRing(at);
    const t = setTimeout(() => setRing(null), 2500);
    return () => clearTimeout(t);
  }, [focus?.n]);

  const say = (text: string | null) => { setProblem(text); setInfo(null); };
  const tell = (text: string) => { setProblem(null); setInfo(text); };
  const endPlacing = () => { setPlaceAt(null); onPlacing(null); };

  /** Put the part with its legs' middle at `at`; false (and why) if it can't go there. A breadboard goes under the
   *  board (the first) or where it is dropped; a part dropped while there is no breadboard brings one with it. */
  const drop = (proj: Project, type: string, at: Point | undefined, turns = 0, select = true): boolean => {
    if (type === MICROBIT2_TYPE) {
      if (microbitsOf(proj).length || !onAddMicrobit) return false;
      say(null);
      onAddMicrobit();
      onSelect([{ kind: 'microbit', id: MICROBIT2 }]);
      return true;
    }
    if (type === GPIO_BOARD_TYPE) {
      const next = putInGpioBoard(proj);
      if (next === proj) return false;
      const ends = new Set(proj.wires.flatMap((w) => [w.a, w.b]));
      const labels = new Map(boardData('microbit-v2').pins.map((p) => [p.id, p.label]));
      tell(MESSAGES.inGpioBoard(Object.entries(RING_LABELS).filter(([pin]) => ends.has(`board.${pin}`)).map(([pin, ring]) => [ring, labels.get(pin) ?? pin])));
      onChange(next);
      onSelect([{ kind: 'board', id: 'board' }]);
      return true;
    }
    const size = breadboardSize(type);
    if (size) {
      const r = addBreadboard(proj, size, proj.breadboards.length ? at : undefined);
      say(null);
      onChange(r.project);
      if (select) onSelect([{ kind: 'breadboard', id: r.id }]);
      return true;
    }
    if (isFree(type)) {
      // M7: a motor, a pump, an L298N lies beside the breadboard, where it is let go (from the keyboard: right of it all)
      const [cx, cy] = legsCentre(type);
      const spot = at ?? besideAll(proj);
      const r = addPart(proj, type, {}, { x: spot.x - cx, y: spot.y - cy }, turns);
      say(null);
      onChange(r.project);
      if (select) onSelect([{ kind: 'part', id: r.id }]);
      return true;
    }
    const came = !proj.breadboards.length;
    if (came) proj = addBreadboard(proj, 'half').project;
    const [cx, cy] = legsCentre(type, turns);
    const legs = (at && snapPart(sceneOf(proj), type, { x: at.x - cx, y: at.y - cy }, undefined, turns)) || (came ? freeSpot(sceneOf(proj), type) : undefined);
    if (!legs) { say(at ? MESSAGES.noRoom : MESSAGES.full); return false; }
    say(came ? MESSAGES.breadboardCame : null);
    const r = addPart(proj, type, legs);
    onChange(r.project);
    onSelect([{ kind: 'part', id: r.id }]);
    return true;
  };

  const chosen = (sel: Selection[]) => ({
    parts: sel.filter((x) => x.kind === 'part').map((x) => x.id),
    wires: sel.filter((x) => x.kind === 'wire').map((x) => x.id),
  });
  const isOn = (kind: Selection['kind'], id: string) => selection.some((x) => x.kind === kind && x.id === id);
  /** Shift-click: in or out of the selection (parts and wires only; a breadboard is selected alone). */
  const toggle = (kind: 'part' | 'wire', id: string) => {
    const rest = selection.filter((x) => !alone(x));
    onSelect(isOn(kind, id) ? rest.filter((x) => !(x.kind === kind && x.id === id)) : [...rest, { kind, id }]);
  };

  // the commands on what is selected (keys and toolbar)
  const commands = {
    rotate(proj: Project, sel: Selection[]) {
      if (sel.some((x) => x.kind === 'board')) { say(null); onChange(rotateBoard(proj)); return; }   // M7: the board itself
      const { parts } = chosen(sel);
      if (!parts.length) return;
      const next = rotateParts(proj, parts);
      if (!next) { say(MESSAGES.noTurn); return; }
      say(null);
      onChange(next);
    },
    duplicate(proj: Project, sel: Selection[]) {
      const c = chosen(sel);
      if (!c.parts.length && !c.wires.length) return;
      const r = duplicate(proj, c);
      if (!r) { say(MESSAGES.noCopy); return; }
      say(null);
      onChange(r.project);
      onSelect([...r.parts.map((id) => ({ kind: 'part' as const, id })), ...r.wires.map((id) => ({ kind: 'wire' as const, id }))]);
    },
    remove(proj: Project, sel: Selection[]) {
      const mb = sel.find((x) => x.kind === 'microbit');
      if (mb) { say(null); onChange(removeMicrobit(proj, mb.id)); onSelect([]); return; }   // M14: its file stays
      const c = chosen(sel);
      if (!c.parts.length && !c.wires.length) return;
      say(null);
      onChange(deleteMany(proj, c));
      onSelect([]);
    },
  };

  const endWire = (proj: Project, from: string, to: string | undefined, via: Point[]) => {
    if (!to) { say(MESSAGES.wireEnd); return; }
    if (to === from) return;
    const next = addWire(proj, from, to, via);
    if (!next) { say(MESSAGES.used); return; }
    say(null);
    onChange(next);
    onSelect([{ kind: 'wire', id: next.wires[next.wires.length - 1]!.id }]);
  };

  const finish = (proj: Project, g: Gesture) => {
    if (g.kind === 'pan') return;
    if (g.kind === 'bend') {
      if (Math.hypot(g.at.x - g.start.x, g.at.y - g.start.y) < MOVED) return;
      onChange(previewOf(proj, g).project);
      return;
    }
    if (g.kind === 'wire') {
      endWire(proj, g.from, nearestPoint(sceneOf(proj), g.at), []);
      return;
    }
    const still = Math.hypot(g.at.x - g.start.x, g.at.y - g.start.y) < MOVED;
    if (g.kind === 'marquee') {
      say(null);
      if (still) { if (!g.add) onSelect([]); return; }
      const inBox = boxed(sceneOf(proj), g.start, g.at);
      const keep = g.add ? latest.current.selection.filter((x) => !alone(x)) : [];
      onSelect([...keep, ...inBox.filter((x) => !keep.some((k) => k.kind === x.kind && k.id === x.id))]);
      return;
    }
    const select = (): Selection[] => (g.kind === 'board' ? [{ kind: 'board', id: 'board' }] : g.kind === 'breadboard' ? [{ kind: 'breadboard', id: g.id }]
      : g.kind === 'microbit' ? [{ kind: 'microbit', id: g.id }]
      : g.ids.length > 1 && !still ? g.ids.map((id) => ({ kind: 'part' as const, id })) : [{ kind: 'part', id: g.id }]);
    if (still) { say(null); onSelect(select()); return; }
    const p = previewOf(proj, g);
    if (p.blocked) { say(MESSAGES.noRoom); return; }
    say(null);
    onChange(p.project);
    if (g.kind === 'parts' && g.ids.length > 1) {
      // the wires chosen with them stay chosen
      onSelect([...g.ids.map((id) => ({ kind: 'part' as const, id })), ...latest.current.selection.filter((x) => x.kind === 'wire')]);
    } else onSelect(select());
  };

  // The latest values, for the window's listeners.
  const latest = useRef({ project, gesture, placing, placeAt, selection, pressed, scale, viewBox });
  latest.current = { project, gesture, placing, placeAt, selection, pressed, scale, viewBox };

  const zoomBy = (k: number, at?: Point) => {
    const vb = latest.current.viewBox;
    setViewBox(zoomAt(vb, at ?? { x: vb.x + vb.w / 2, y: vb.y + vb.h / 2 }, k, latest.current.scale));
  };
  const fitView = () => setViewBox(fitted(latest.current.project));

  // the wheel (and a pinch) zooms at the pointer, as in Tinkercad (the M5 gate); Shift + wheel pans
  // (a native listener: React's is passive)
  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      if (e.shiftKey) setViewBox((vb) => panBy(vb, -e.deltaX, -e.deltaY, latest.current.scale));
      else zoomBy(Math.exp(-(e.deltaY || e.deltaX) * 0.0015), toWorldRef.current(e));
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, []);
  const toWorldRef = useRef(toWorld);
  toWorldRef.current = toWorld;

  // Keyboard placing starts where the part would go first.
  useEffect(() => {
    if (placing?.how !== 'keys' || placeAt) return;
    // a breadboard, the GPIO board, or the first part (it brings a breadboard): put down at once, where they go first
    if (breadboardSize(placing.type) || atOnce(placing.type) || isFree(placing.type) || !project.breadboards.length) { drop(project, placing.type, undefined, placing.turns); endPlacing(); return; }
    const legs = freeSpot(sceneOf(project), placing.type);
    if (!legs) { say(MESSAGES.full); endPlacing(); return; }
    const pts = Object.values(legs).map((ref) => pointAt(sceneOf(project), ref)!);
    setPlaceAt({ x: pts.reduce((s, p) => s + p.x, 0) / pts.length, y: pts.reduce((s, p) => s + p.y, 0) / pts.length });
    svg.current?.focus();
  });

  useEffect(() => {
    const move = (e: MouseEvent) => {
      const { gesture: g, placing: p } = latest.current;
      if (g?.kind === 'pan') {
        const { scale: s } = latest.current;
        setViewBox((vb) => panBy(vb, e.clientX - g.last.x, e.clientY - g.last.y, s));
        setGesture({ ...g, last: { x: e.clientX, y: e.clientY } });
      } else if (p && p.how !== 'keys') setPlaceAt(inside(e) ? toWorld(e) : null);
      else if (g) setGesture({ ...g, at: toWorld(e) } as Gesture);
    };
    const up = (e: MouseEvent) => {
      const { project: proj, gesture: g, placing: p, pressed: held } = latest.current;
      if (held) { onInput?.(`pressed:${held}`, 0); setPressed(null); return; }
      if (p?.how === 'press') {
        // the GPIO board is clicked or dragged in, never carried: the micro:bit goes into it wherever it is let go
        if (atOnce(p.type)) { drop(proj, p.type, undefined); endPlacing(); return; }
        if (Math.hypot(e.clientX - p.start.x, e.clientY - p.start.y) < MOVED && !inside(e)) {
          onPlacing({ type: p.type, how: 'carry', turns: p.turns });   // a click on the panel: the part follows the mouse
          return;
        }
        if (inside(e)) drop(proj, p.type, toWorld(e), p.turns);
        endPlacing();
        return;
      }
      if (!g) return;
      if (g.kind === 'pan') { setGesture(null); return; }
      if (g.kind === 'wire' && g.mode === 'press' && Math.hypot(g.at.x - g.start.x, g.at.y - g.start.y) < MOVED) {
        setGesture({ ...g, mode: 'click' });   // clicked: now each click bends it
        return;
      }
      if (g.kind === 'wire' && g.mode === 'click') return;
      finish(proj, { ...g, at: toWorld(e) } as Gesture);
      setGesture(null);
    };
    // A click outside the canvas puts down what is carried, and drops a wire being drawn.
    const downOutside = (e: MouseEvent) => {
      const { gesture: g, placing: p } = latest.current;
      if (inside(e)) return;
      if (p && p.how !== 'press') endPlacing();
      if (g?.kind === 'wire' && g.mode === 'click') setGesture(null);
    };
    const key = (e: KeyboardEvent) => {
      const { project: proj, gesture: g, placing: p, selection: s } = latest.current;
      // keys typed in a field or the code editor are theirs
      const t = e.target as Element | null;
      if (t?.closest?.('input, textarea, [contenteditable="true"], [contenteditable=""], .cm-editor')) return;
      if (e.key === 'Escape') {
        if (p) { endPlacing(); say(null); } else if (g) { setGesture(null); say(null); } else if (s.length) onSelect([]);
        return;
      }
      const mod = e.metaKey || e.ctrlKey;
      // the view's keys, when nothing else has the keyboard (the page, the canvas or its toolbar)
      const free = !(t instanceof Element) || t === document.body || !!t.closest('svg.scene, .ctools');
      if (free && !mod && !e.altKey) {
        if (e.key === ' ' && p?.how !== 'keys' && !t?.closest?.('button')) { space.current = true; e.preventDefault(); return; }
        if (e.key === '+' || e.key === '=') { e.preventDefault(); zoomBy(ZOOM.step); return; }
        if (e.key === '-' || e.key === '_') { e.preventDefault(); zoomBy(1 / ZOOM.step); return; }
        if (e.key === '0') { e.preventDefault(); fitView(); return; }
        const arrow = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
        if (arrow && p?.how !== 'keys') { e.preventDefault(); setViewBox((vb) => panBy(vb, arrow[0]! * 48, arrow[1]! * 48, latest.current.scale)); return; }
      }
      if (running || e.altKey) return;
      if (mod && !g && !p && (e.key.toLowerCase() === 'z' || (e.ctrlKey && e.key.toLowerCase() === 'y'))) {
        e.preventDefault();
        say(null);
        if (e.key.toLowerCase() === 'y' || e.shiftKey) onRedo?.(); else onUndo?.();
        return;
      }
      if (mod && e.key.toLowerCase() === 'd' && !g && !p) { e.preventDefault(); commands.duplicate(proj, s); return; }
      if (!mod && (e.key === 'r' || e.key === 'R')) {
        if (p) { e.preventDefault(); onPlacing({ ...p, turns: (p.turns ?? 0) + 1 }); return; }
        if (!g) { e.preventDefault(); commands.rotate(proj, s); }
        return;
      }
      if (g?.kind === 'wire' && g.mode === 'click' && e.key === 'Backspace') {
        e.preventDefault();
        setGesture({ ...g, via: g.via.slice(0, -1) });
        return;
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && !g && !p && s.some((x) => !alone(x) || x.kind === 'microbit')) {
        e.preventDefault();
        commands.remove(proj, s);
      }
    };
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', up);
    window.addEventListener('mousedown', downOutside, true);
    window.addEventListener('keydown', key);
    const keyUp = (e: KeyboardEvent) => { if (e.key === ' ') space.current = false; };
    window.addEventListener('keyup', keyUp);
    return () => {
      window.removeEventListener('keyup', keyUp);
      window.removeEventListener('mousemove', move);
      window.removeEventListener('mouseup', up);
      window.removeEventListener('mousedown', downOutside, true);
      window.removeEventListener('keydown', key);
    };
  });

  /** While a part is carried or a wire is being bent, a click on the canvas is theirs. */
  const onDownCapture = (e: ReactMouseEvent) => {
    // a drag with the middle or right button, or with Space held, moves the view (F-17)
    if (e.button === 1 || e.button === 2 || (e.button === 0 && space.current && !(placing && placing.how !== 'press'))) {
      e.stopPropagation();
      e.preventDefault();
      setGesture({ kind: 'pan', last: { x: e.clientX, y: e.clientY } });
      return;
    }
    if (e.button !== 0) return;
    const at = toWorld(e);
    if (placing && placing.how !== 'press') {
      e.stopPropagation();
      e.preventDefault();
      if (drop(project, placing.type, at, placing.turns)) endPlacing();
      return;
    }
    if (gesture?.kind === 'wire' && gesture.mode === 'click') {
      e.stopPropagation();
      e.preventDefault();
      const to = nearestPoint(sceneOf(project), at);
      if (to === gesture.from && gesture.via.length === 0) return;
      if (to) {
        endWire(project, gesture.from, to, gesture.via);
        setGesture(null);
      } else {
        setGesture({ ...gesture, via: [...gesture.via, snapToGrid(at)], at });
      }
    }
  };

  const onKey = (e: ReactKeyboardEvent) => {
    if (placing?.how !== 'keys' || !placeAt) return;
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (d) { e.preventDefault(); setPlaceAt({ x: placeAt.x + d[0]! * PITCH, y: placeAt.y + d[1]! * PITCH }); return; }
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (drop(project, placing.type, placeAt, placing.turns)) endPlacing();
    }
  };

  const begin = (make: (at: Point) => Gesture) => (e: ReactMouseEvent) => {
    if (e.button !== 0 || running) return;
    e.preventDefault();
    e.stopPropagation();
    setGesture(make(toWorld(e)));
  };

  const used = usedPoints(shown);
  const art = scene.art;
  const roles = new Map(boardData(scene.boardId).pins.map((p) => [`board.${p.id}`, p]));
  const press = (id: string) => (e: ReactMouseEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    setPressed(id);
    onInput?.(`pressed:${id}`, 1);
  };
  /** A part's input while running: a button held (a PIR: motion), a switch slid (a line sensor: over the line or
   *  white), a knob dragged, the Inputs card opened (a light, soil or temperature sensor). */
  const runInput = (type: string, id: string) => {
    if (['button', 'pir', 'button-module', 'touch', 'vibration'].includes(type)) return press(id);
    return (e: ReactMouseEvent) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      if (['slide-switch', 'line-sensor', 'ir-obstacle', 'hall'].includes(type)) live.set(`position:${id}`, live.value(`position:${id}`) ? 0 : 1);
      else if (type === 'potentiometer' || type === 'pot-module') live.turn(id, e);
      else if (type === 'joystick') live.stick(id, e);
      else if (type === 'rotary-encoder') {
        const r = (e.currentTarget as Element).getBoundingClientRect();
        live.dial(id, e, { x: r.left + r.width / 2, y: r.top + r.height / 2 });
      }
      else if (SLIDER_PARTS.has(type)) setInputsOpen(true);
    };
  };
  const ledOf = (id: string) => {
    const v = outputs.parts[id];
    return v?.kind === 'led' ? v.brightness : 0;
  };
  const busy = gesture ? gesture.kind === 'wire' ? 'wire' : gesture.kind === 'marquee' ? 'choosing' : gesture.kind === 'pan' ? 'panning' : 'moving' : placing ? 'placing' : '';
  // F-12: what is joined to the hole under the pointer — or, while a wire is drawn, to where it would end
  // a hovered point that has just been used (a wire ended there) is gone from under the pointer
  const hovered = hover && !usedPoints(shown).has(hover) ? hover : null;
  const litFrom = running ? null : gesture?.kind === 'wire' ? nearestPoint(scene, gesture.at) ?? gesture.from : gesture ? null : hovered;
  const lit = useMemo(() => (litFrom ? joined(shown, litFrom) : null), [shown, litFrom]);
  const hint = problem ?? info ?? (placing?.how === 'carry' ? MESSAGES.carry : placing?.how === 'keys' ? MESSAGES.keys
    : gesture?.kind === 'wire' && gesture.mode === 'click' ? MESSAGES.bending
    : selection.length > 1 && !gesture ? MESSAGES.several(selection.length, MOD) : null);
  const some = chosen(selection);
  const canEdit = !running && !placing && !gesture;

  const freePoints = allPoints(scene).filter((q) => !used.has(q.ref));
  const drawPoint = (q: ReturnType<typeof allPoints>[number]) => (

            <circle key={q.ref} data-point={q.ref} className="pt" cx={q.x} cy={q.y} r={5.5}
              onMouseEnter={() => setHover(q.ref)} onMouseLeave={() => setHover((h) => (h === q.ref ? null : h))}
              onMouseDown={(e) => { if (e.button === 0) onSelect([]); begin((at) => ({ kind: 'wire', from: q.ref, via: [], start: at, at, mode: 'press' }))(e); }}>
              <title>{q.on === 'board' ? roles.get(q.ref)?.label : q.ref.slice(q.ref.indexOf('.') + 1)}</title>
            </circle>
  );

  // M7: a wire to a terminal (a screw, a tab) is drawn over the parts, so its end shows on the screw
  const isPart = new Set(shown.parts.map((p) => p.id));
  const onTerminal = (w: Project['wires'][number]) => [w.a, w.b].some((r) => isPart.has(r.slice(0, r.indexOf('.'))));
  const drawWire = (w: Project['wires'][number]) => {
          const a = pointAt(scene, w.a);
          const b = pointAt(scene, w.b);
          if (!a || !b) return null;
          const colour = w.color ?? wireColour(w.id, roles.get(w.a)?.role ?? roles.get(w.b)?.role);
          const pts = [a, ...(w.via ?? []), b];
          const on = isOn('wire', w.id);
          return (
            <g key={w.id} data-wire={w.id} data-ends={`${w.a} ${w.b}`} data-via={(w.via ?? []).map((p) => `${p.x},${p.y}`).join(' ')}
              data-colour={colour} className={on ? 'wirepick on' : 'wirepick'} aria-selected={on || undefined}
              onMouseDown={(e) => {
                if (e.button === 0 && meterA) { e.stopPropagation(); setMeter((m) => (m ? { ...m, through: { wire: w.id } } : m)); return; }
                if (e.button !== 0 || running) return;
                e.stopPropagation();
                say(null);
                if (e.shiftKey) toggle('wire', w.id); else onSelect([{ kind: 'wire', id: w.id }]);
              }}>
              <path className="hit" d={polyline(pts)} />
              <Wire points={pts} colour={colour} />
            </g>
          );
  };

  return (
    <>
      <svg
        ref={svg}
        role="application"
        aria-label="Circuit canvas"
        tabIndex={0}
        className={['scene', busy && `busy ${busy}`, running && 'running'].filter(Boolean).join(' ')}
        viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.w} ${viewBox.h}`}
        preserveAspectRatio="xMidYMid meet"
        onMouseDownCapture={onDownCapture}
        onContextMenu={(e) => e.preventDefault()}
        onKeyDown={onKey}
      >
        <Defs />
        <rect className="bg" x={-1e4} y={-1e4} width={2e4} height={2e4} fill="transparent"
          onMouseDown={(e) => {
            if (e.button !== 0) return;
            say(null);
            if (running) { onSelect([]); return; }
            const add = e.shiftKey;
            if (!add) onSelect([]);
            begin((at) => ({ kind: 'marquee', add, start: at, at }))(e);
          }} />
        {shown.breadboards.map((bb) => {
          const at = scene.view.breadboards[bb.id]!;
          const s = BREADBOARD.size(bb.size);
          return (
            <g key={bb.id}>
              <Breadboard id={bb.id} size={bb.size} at={at} onMouseDown={begin((p) => ({ kind: 'breadboard', id: bb.id, start: p, at: p }))} />
              {isOn('breadboard', bb.id) && (
                <rect className="sel" x={at.x - 5} y={at.y + s.top - 5} width={s.width + 10} height={s.height + 10} rx={10} />
              )}
            </g>
          );
        })}
        {/* the board and its own outputs, turned about the picture's middle (M7, the teacher's request) */}
        <g transform={scene.view.boardTurns ? `rotate(${90 * scene.view.boardTurns} ${scene.view.board.x + art.width / 2} ${scene.view.board.y + art.height / 2})` : undefined}>
        <image
          role="img"
          aria-label={boardName(shown)}
          className={microbitAlone(shown) ? 'board alone' : 'board'}
          href={boardPicture(shown)}
          x={scene.view.board.x}
          y={scene.view.board.y}
          width={art.width}
          height={art.height}
          onMouseDown={running ? () => setTarget(1) : begin((at) => ({ kind: 'board', start: at, at }))}
        />
        {art.usb && (
          <UsbSocket at={{ x: scene.view.board.x + art.usb.socket[0], y: scene.view.board.y + art.usb.socket[1] }} plugged={project.usb !== false}
            onToggle={() => { if (!running) onChange(setUsb(project, project.usb === false)); }}
            onHover={(on) => setTipOf((t) => (on ? 'usb' : t === 'usb' ? null : t))} />
        )}
        <BoardOutputsLayer boardId={scene.boardId} art={art} at={scene.view.board} pins={outputs.board.pins} display={outputs.board.display} led={ledOf('board.LED')}
          speaker={running ? outputs.board.sound ?? 0 : 0} wave={outputs.board.tone?.wave} />
        </g>
        {isOn('board', 'board') && (() => {
          const b = boardBox(scene);
          return <rect className="sel" data-selected-board="" x={b.x - 5} y={b.y - 5} width={b.w + 10} height={b.h + 10} rx={12} />;
        })()}
        {/* M14 (screens 38, 38b): micro:bit 2 beside micro:bit 1, each with its tag — its number and the file it runs */}
        {microbitsOf(shown).map((m) => {
          const b = microbitBox(scene, m.id);
          if (!b) return null;
          const one = boardBox(scene);
          const on = isOn('microbit', m.id);
          return (
            <g key={m.id} data-microbit={m.id}>
              <MicrobitTag x={one.x + one.w / 2} y={one.y - 14} n={1} file="main.py" />
              <MicrobitTag x={b.x + b.w / 2} y={b.y - 14} n={2} file={m.file} on={on} />
              <image role="img" aria-label="micro:bit 2" className="board alone" href={boardPicture({ board: 'microbit-v2', gpioBoard: false })}
                x={b.x} y={b.y} width={b.w} height={b.h}
                onMouseDown={running ? () => { setTarget(2); setBoardOpen(true); } : begin((at) => ({ kind: 'microbit', id: m.id, start: at, at }))} />
              <BoardOutputsLayer boardId="microbit-v2" art={MICROBIT_ALONE_ART} at={b} pins={{}} display={running ? secondOutputs?.display : undefined} led={0}
                speaker={running ? secondOutputs?.sound ?? 0 : 0} wave={secondOutputs?.tone?.wave} />
              {on && <rect className="sel" data-selected-microbit={m.id} x={b.x - 5} y={b.y - 5} width={b.w + 10} height={b.h + 10} rx={12} />}
            </g>
          );
        })}
        {ghost && radioAlone && onAddMicrobit && (
          <MicrobitPlace box={microbitPlace(scene)} file={radioAlone.file} sender={radioAlone.sender} running={running} onAdd={onAddMicrobit} />
        )}
        {running && (paired || ghost) && <RadioFlight scene={scene} note={radioNotes.at(-1)} />}
        {lit && <Joined scene={scene} strips={lit.strips} points={lit.points} />}
        {shown.wires.filter((w) => !onTerminal(w)).map(drawWire)}
        {!running && selection.length === 1 && selection[0]!.kind === 'wire' && (() => {
          const w = shown.wires.find((x) => x.id === selection[0]!.id);
          const a = w && pointAt(scene, w.a);
          const b = w && pointAt(scene, w.b);
          if (!w || !a || !b) return null;
          const pts = [a, ...(w.via ?? []), b];
          return (
            <g className="bends" data-bends={w.id}>
              {pts.slice(1).map((q, i) => {
                const p = pts[i]!;
                const mid = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
                if (Math.hypot(q.x - p.x, q.y - p.y) < 3 * PITCH) return null;
                return <circle key={`m${i}`} data-insert={i} className="bend-add" cx={mid.x} cy={mid.y} r={4}
                  onMouseDown={begin((at) => ({ kind: 'bend', wire: w.id, index: i, insert: true, start: at, at }))}><title>Drag to add a bend</title></circle>;
              })}
              {(w.via ?? []).map((p, i) => (
                <circle key={`b${i}`} data-bend={i} className="bend" cx={p.x} cy={p.y} r={5.5}
                  onMouseDown={begin((at) => ({ kind: 'bend', wire: w.id, index: i, insert: false, start: at, at }))}
                  onDoubleClick={(e) => { e.stopPropagation(); onChange(deleteBend(project, w.id, i)); }}>
                  <title>Drag to move this bend; double-click to take it away</title>
                </circle>
              ))}
            </g>
          );
        })()}
        <g className="points" display={running ? 'none' : undefined}>
          {freePoints.filter((q) => q.on !== 'terminal').map(drawPoint)}
        </g>
        {shown.parts.map((p) => {
          const held = placed(scene, p.legs);
          const lying = scene.view.parts?.[p.id];
          if (!held || (isFree(p.type) && !lying)) return null;
          // its legs, its terminals (M7: screws, tabs, a socket), and where a free part lies
          const legs = { ...held, ...terminalsOf(scene, p), ...(lying ? { '@': lying } : {}) };
          const moving = gesture?.kind === 'parts' && gesture.ids.includes(p.id);
          const on = isOn('part', p.id);
          const glow = p.type === 'led' ? ledOf(p.id) : undefined;
          const dead = burnt.some((id) => id.split(':')[0] === p.id);
          const dies = p.type === 'rgb-led' ? (['r', 'g', 'b'].map((d) => ledOf(`${p.id}:${d}`)) as [number, number, number]) : undefined;
          const position = ['slide-switch', 'potentiometer', 'line-sensor', 'ir-obstacle', 'hall', 'pot-module'].includes(p.type) ? live.value(`position:${p.id}`) : undefined;
          const sensor = outputs.parts[p.id];
          const motion = p.type === 'pir' && sensor?.kind === 'sensor' && sensor.volts > 1;
          const moisture = p.type === 'soil-moisture' ? live.value(`position:${p.id}`) : undefined;
          const tilt = p.type === 'mpu6050' ? [live.value(`tiltx:${p.id}`), live.value(`tilty:${p.id}`)] as [number, number] : undefined;
          const measuring = running && p.type === 'hc-sr04' && sensor?.kind === 'sensor' && sensor.powered;
          const kit: KitLook | undefined = KIT[p.type] ? {
            pressed: pressed === p.id, level: live.value(`position:${p.id}`), knob: live.value(`position:${p.id}`),
            x: live.value(`x:${p.id}`), y: live.value(`y:${p.id}`), rpm: live.value(`rpm:${p.id}`),
            hot: running && sensor?.kind === 'sensor' && sensor.powered,
            // a module's LEDs light from its supply: while running as the sim says, while building as if powered
            powered: !running || (sensor?.kind === 'sensor' ? sensor.powered : true),
            aout: sensor?.kind === 'sensor' && p.type === 'pcf8591' ? sensor.volts / 3.3 : 0,
            measuring: running && p.type === 'vl53l0x' && sensor?.kind === 'sensor' && sensor.powered,
            finger: p.type === 'max30102' && live.value(`position:${p.id}`) >= 0.5,
          } : undefined;
          const lit = glow ?? (dies ? Math.max(...dies) : undefined);
          const says = running && ['led', 'rgb-led', 'buzzer', 'pir', 'line-sensor', 'joystick', 'rotary-encoder', 'ds1302', ...ACT_TIPS].includes(p.type);
          const act = actLook(p.type, p.id, outputs.parts, ledOf);
          // M7 slice 2: what a display shows — the sim's view of it; a digit's eight segments
          const display: DisplayLook | undefined = DISPLAY_TYPES.includes(p.type)
            ? { view: running ? outputs.parts[p.id] : undefined, segments: p.type === 'seven-segment' ? SEGMENTS.map((s) => ledOf(`${p.id}:${s}`)) : undefined } : undefined;
          if (kit && (p.type === 'traffic-module' || p.type === 'rgb-module')) kit.lit = (p.type === 'traffic-module' ? ['r', 'y', 'g'] : ['r', 'g', 'b']).map((d) => ledOf(`${p.id}:${d}`)) as [number, number, number];
          if (kit && p.type === 'buzzer-module') {
            const v = outputs.parts[p.id];
            const hz = v?.kind === 'buzzer' && v.volume > 0 ? v.hz : 0;
            if (hz) kit.note = `${noteName(hz) ? `${noteName(hz)} · ` : ''}${hz} Hz`;
          }
          const tone = p.type === 'buzzer' ? outputs.parts[p.id] : undefined;
          const hz = tone?.kind === 'buzzer' && tone.volume > 0 ? tone.hz : p.type === 'buzzer' ? 0 : undefined;
          return (
            <g key={p.id} data-part={p.id} data-legs={Object.values(p.legs).join(' ')} data-props={JSON.stringify(p.props ?? {})} role="img"
              onContextMenu={(e) => {
                const page = onLearn && learnPageFor(LEARN, p.type);
                if (!page) return;
                const box = svg.current!.getBoundingClientRect();
                setPartMenu({ page: page.id, title: page.title, left: e.clientX - box.left, top: e.clientY - box.top });
              }}
              {...(lying ? { 'data-at': `${lying.x},${lying.y}` } : {})}
              {...(lit !== undefined ? { 'data-lit': lit > 0.01 ? '1' : '0' } : {})}
              {...(position !== undefined ? { 'data-position': String(position) } : {})}
              {...(hz !== undefined ? { 'data-hz': String(hz) } : {})}
              {...(p.type === 'button' ? { 'data-pressed': pressed === p.id ? '1' : '0' } : {})}
              {...(dead ? { 'data-burnt': '1' } : {})}
              {...(says ? { onMouseEnter: () => setTipOf(p.id), onMouseLeave: () => setTipOf((t) => (t?.split('#')[0] === p.id ? null : t)) } : {})}
              {...(says && p.type === 'neopixel' ? { onMouseMove: (e: React.MouseEvent) => {   // M7 slice 3: the LED under the mouse
                const led = (e.target as Element).closest('[data-led]')?.getAttribute('data-led');
                setTipOf(led ? `${p.id}#${led}` : p.id);
              } } : {})}
              aria-label={`${safeName(p.type)} ${p.id}`} className={['part', p.type, moving && preview.blocked && 'blocked'].filter(Boolean).join(' ')}
              aria-selected={on || undefined}
              onMouseDown={meterA ? (e) => { if (e.button === 0) { e.stopPropagation(); pickLeg(e, p); } } : running ? runInput(p.type, p.id) : (e) => {
                if (e.button !== 0) return;
                if (e.shiftKey) { e.preventDefault(); e.stopPropagation(); say(null); toggle('part', p.id); return; }
                const group = on ? chosen(selection).parts : [p.id];
                begin((at) => ({ kind: 'parts', id: p.id, ids: group, start: at, at }))(e);
              }}>
              <Turned type={p.type} at={lying} turns={lying?.turns ?? 0} props={p.props}>
                {(local) => <PartDrawing type={p.type} legs={local(legs)} props={p.props} label={p.id.toUpperCase()} look={{ glow, burnt: dead && p.type === 'led', dies, position, sounding: !!hz || measuring, motion, moisture, tilt, kit, act, display, pressed: pressed === p.id }} />}
              </Turned>
              {dead && p.type !== 'led' && (() => { const c = centreOf({ part: p.id }); return c ? <Puff at={c} /> : null; })()}
              {on && <SelectBox type={p.type} legs={legs} props={p.props} turns={lying?.turns ?? 0} />}
            </g>
          );
        })}
        {shown.wires.filter(onTerminal).map(drawWire)}
        {/* M7: the screws and tabs over the parts they are on, so a wire starts from them */}
        <g className="points terminals" display={running ? 'none' : undefined}>{freePoints.filter((q) => q.on === 'terminal').map(drawPoint)}</g>
        {!running && shown.parts.filter((p) => p.type === 'power-supply').map((p) => {
          // M7 (screen 25b): each rail pair's jumper, clicked to 5 V or 3.3 V, as on the real one
          const first = pointAt(scene, p.legs['t-1'] ?? '');
          if (!first) return null;
          const j = psuJumpers(first);
          return (['top', 'bottom'] as const).map((pair) => {
            const volts = Number(p.props?.[pair] ?? (pair === 'top' ? 5 : 3.3));
            const at = j[pair].five;
            return (
              <rect key={`${p.id}-${pair}`} data-jumper={`${p.id}.${pair}`} className="jumper-hit" role="button" fill="transparent"
                aria-label={`${p.id.toUpperCase()} ${pair} rails: ${volts} V — click for ${volts === 5 ? 3.3 : 5} V`}
                x={at.x - 2} y={at.y - 2} width={34} height={14} rx={2}
                onMouseDown={(e) => e.stopPropagation()}
                onClick={() => { say(null); onChange(setPartProp(project, p.id, pair, volts === 5 ? 3.3 : 5)); }}>
                <title>{`${pair === 'top' ? 'Top' : 'Bottom'} rails: ${volts} V — click for ${volts === 5 ? 3.3 : 5} V`}</title>
              </rect>
            );
          });
        })}
        {placing && placeAt && <Ghost scene={sceneOf(project)} type={placing.type} at={placeAt} turns={placing.turns ?? 0} />}
        {gesture?.kind === 'marquee' && Math.hypot(gesture.at.x - gesture.start.x, gesture.at.y - gesture.start.y) >= MOVED && (
          <rect className="marquee" data-marquee="" x={Math.min(gesture.start.x, gesture.at.x)} y={Math.min(gesture.start.y, gesture.at.y)}
            width={Math.abs(gesture.at.x - gesture.start.x)} height={Math.abs(gesture.at.y - gesture.start.y)} />
        )}
        {hurtPins.map((label) => {
          const at = pinPoint(label);
          return at ? <circle key={label} className="hurt-pin" data-hurt={label} cx={at.x} cy={at.y} r={9} /> : null;
        })}
        {ring && <circle className="focus-ring" cx={ring.x} cy={ring.y} r={22} />}
        {meterOn && meter && (
          <g className="meter-layer">
            {throughAt && <circle className="meter-through" cx={throughAt.x} cy={throughAt.y} r={10} />}
            {(['black', 'red'] as const).map((which) => {
              const pr = meter[which];
              const at = (pr.point && pointAt(scene, pr.point)) || pr.at;
              return <Probe key={which} which={which} at={at} on={!!pr.point}
                onMouseDown={(e) => { if (e.button !== 0) return; e.preventDefault(); e.stopPropagation(); setProbeDrag(which); }} />;
            })}
          </g>
        )}
        {gesture?.kind === 'wire' && (
          <g data-drawing-wire="">
            <Wire points={[pointAt(scene, gesture.from)!, ...gesture.via, gesture.at]} colour={wireColour('w0', roles.get(gesture.from)?.role)} drawing />
          </g>
        )}
      </svg>
      {hint && <div className={problem ? 'canvas-hint warn' : 'canvas-hint'} aria-live="polite">{hint}</div>}
      {startCard && !running && !placing && !project.breadboards.length && !project.parts.length && (
        // screen 23: a new project is the board alone
        <div className="float start-card" role="group" aria-label="Start building">
          <b>Start building</b>
          {microbitAlone(project)
            ? <p>Wire parts to the micro:bit's rings 0, 1, 2, 3V and GND — for its other pins, add its GPIO board from Parts.</p>
            : <p>Put a breadboard under the board, then parts in it. Wire them to the board's pins.</p>}
          <span className="row">
            <button type="button" className="btn sm" onClick={() => drop(project, `${BREADBOARD_TYPE}half`, undefined, 0, false)}>Add a breadboard</button>
            {onOpenParts && <button type="button" className="btn primary sm" onClick={onOpenParts}><Icon name="grid" size={14} /> Add parts</button>}
            <span className="tiny muted">or press P</span>
          </span>
        </div>
      )}
      {(() => {
        // the running cards (M6.1): beside what they belong to, inside the panel
        const near = (refs: string[], dy = 30): CSSProperties => {
          const pts = refs.map((r) => pointAt(scene, r)).filter((q): q is Point => !!q);
          if (!pts.length) return {};
          const c = screenOf({ x: pts.reduce((t, q) => t + q.x, 0) / pts.length, y: Math.max(...pts.map((q) => q.y)) });
          const room = panelSize();
          return { left: Math.max(8, Math.min(Math.round(c.x - 120), (room.w || 1e4) - 290)), top: Math.max(8, Math.round(c.y + dy * scale)) };
        };
        // a card beside a board pin (M9): under it, or above it near the panel's foot
        const pinNear = (label?: string): CSSProperties => {
          const at = label ? pinPoint(label) : undefined;
          if (!at) return {};
          const c = screenOf(at);
          const room = panelSize();
          const top = room.h && c.y + 240 > room.h ? Math.max(8, Math.round(c.y - 250)) : Math.round(c.y + 18);
          return { left: Math.max(8, Math.min(Math.round(c.x - 140), (room.w || 1e4) - 330)), top };
        };
        const sliders = running && inputsOpen ? project.parts.filter((p) => SLIDER_PARTS.has(p.type)) : [];
        const tipPart = running && tipOf && tipOf !== 'usb' ? project.parts.find((p) => p.id === tipOf.split('#')[0]) : undefined;
        const tipLed = tipOf?.includes('#') ? Number(tipOf.split('#')[1]) : undefined;
        return (
          <>
            {running && boardOpen && project.board === 'microbit-v2' && (paired
              ? <MicrobitCard key={target} live={target === 2 ? live2 : live} onClose={() => setBoardOpen(false)} style={{ right: 14, top: 14 }}
                  onRadio={target === 2 ? onRadio2 : onRadio} pair={{ target, onTarget: setTarget, notes: radioNotes }} />
              : <MicrobitCard live={live} onClose={() => setBoardOpen(false)} style={{ right: 14, top: 14 }} radio={outputs.board.radio} onRadio={onRadio}
                  {...(ghost && onAddMicrobit ? { alone: { notes: radioNotes, onAdd: onAddMicrobit } } : {})} />)}
            {/* M7 slice 5: a terminal for each USB-serial adapter, a phone for each Bluetooth module, a GPS's place */}
            {running && project.parts.some((p) => ['usb-serial', 'hc05', 'gps'].includes(p.type)) && (
              <div className="serial-cards">
                {project.parts.map((p) => p.type === 'usb-serial' ? <TerminalCard key={p.id} id={p.id} view={outputs.parts[p.id]} live={live} ending={String(p.props?.ending ?? 'crlf')} />
                  : p.type === 'hc05' ? <PhoneCard key={p.id} id={p.id} view={outputs.parts[p.id]} live={live} />
                  : p.type === 'gps' ? <GpsCard key={p.id} id={p.id} view={outputs.parts[p.id]} live={live} /> : null)}
              </div>
            )}
            {sliders.length > 0 && <InputsCard parts={sliders} live={live} views={outputs.parts} onClose={() => setInputsOpen(false)} style={{ right: 14, bottom: 14 }} />}
            {tipPart && (
              <PartTip id={tipPart.id} type={tipPart.type} common={String(tipPart.props?.common ?? 'cathode')} views={outputs.parts} props={tipPart.props}
                overLine={live.value(`position:${tipPart.id}`) >= 0.5}
                style={near(isFree(tipPart.type) ? Object.keys(terminalsOf(scene, tipPart)).map((t) => `${tipPart.id}.${t}`).concat(Object.values(tipPart.legs)) : Object.values(tipPart.legs), 46)}
                values={{ x: live.value(`x:${tipPart.id}`), y: live.value(`y:${tipPart.id}`), steps: live.value(`steps:${tipPart.id}`), ...(tipLed !== undefined ? { led: tipLed } : {}) }} />
            )}
            {meterOn && meter && (
              <MeterCard reading={reading} mode={meter.mode} onMode={(mode) => setMeter((m) => (m ? { ...m, mode } : m))}
                red={meter.red.point ? probePlace(meterSpec ?? { breadboards: [], parts: [], wires: [] }, meter.red.point) : 'not on anything yet'}
                black={meter.black.point ? probePlace(meterSpec ?? { breadboards: [], parts: [], wires: [] }, meter.black.point) : 'not on anything yet'}
                through={throughText} onClose={() => setMeterOn(false)}
                style={{ right: running && boardOpen && project.board === 'microbit-v2' ? 300 : 14, top: 14 }} />
            )}
            {/* M9 slice 2 (screens 04, 25c): the damage's card and the warnings' notes, beside what they are on */}
            {partMenu && onLearn && (
              <div className="float part-menu" role="menu" aria-label={partMenu.title} style={{ left: partMenu.left, top: partMenu.top }}>
                <button type="button" role="menuitem" autoFocus onClick={() => { setPartMenu(null); onLearn(partMenu.page); }}>
                  <Icon name="book" size={14} /> Learn about this
                </button>
              </div>
            )}
            {damage && !running && (() => {
              const led = damage.hurt?.led;
              return (
                <FaultCardView card={damage} style={{ ...near(damage.show.pin ? [] : refsOf(damage.show.part ?? ''), 40), ...pinNear(damage.show.pin) }}
                  onLearn={learnOf(damage.show.part)}
                  onClose={() => setClosed((c) => [...c, damage.key])}
                  {...(led && onReplace ? { onReplace: () => onReplace(led) } : {})}
                  {...(!led && canUndo && onUndo ? { onUndo } : {})} />
              );
            })()}
            {notes.map((c) => (
              <FaultNote key={c.key} card={c} style={{ ...near(c.show.pin ? [] : refsOf(c.show.part ?? ''), 36), ...pinNear(c.show.pin) }}
                onClose={() => setClosed((x) => [...x, c.key])} />
            ))}
            {tipOf === 'usb' && art.usb && (
              <UsbTip plugged={project.usb !== false} style={(() => {
                const c = screenOf(boardAt(scene, art.usb.socket));
                // left of the cable, over the empty canvas, not over the board's pins
                return { left: Math.max(8, Math.round(c.x - 110 * scale - 240)), top: Math.round(c.y + 70 * scale) };
              })()} />
            )}
          </>
        );
      })()}
      {!running && !placing && (!gesture || gesture.kind === 'wire') && (
        <>
          {gesture?.kind === 'wire' && gesture.from.startsWith('board.') && gesture.from !== litFrom && (
            <Card room={panelSize()} at={screenOf(pointAt(scene, gesture.from)!)} pin={pinCard(boardData(scene.boardId), gesture.from.slice(6))} starts />
          )}
          {litFrom && (litFrom.startsWith('board.')
            ? <Card room={panelSize()} at={screenOf(pointAt(scene, litFrom)!)} pin={pinCard(boardData(scene.boardId), litFrom.slice(6))} starts={gesture?.kind === 'wire' && gesture.from === litFrom} />
            : <Card room={panelSize()} at={screenOf(pointAt(scene, litFrom)!)} hole={holeCard(shown, litFrom)} />)}
        </>
      )}
      <div className="ctools" role="toolbar" aria-label="Circuit tools">
        <ToolButton icon="zoomout" label="Zoom out" keys="−" disabled={scale <= ZOOM.min + 1e-6} onClick={() => zoomBy(1 / ZOOM.step)} />
        <button type="button" className="btn ghost sm zoom" aria-label="Zoom to 100 %" title="Zoom to 100 %" onMouseDown={(e) => e.preventDefault()}
          onClick={() => zoomBy(1 / scale)}>{Math.round(scale * 100)}%</button>
        <ToolButton icon="zoomin" label="Zoom in" keys="+" disabled={scale >= ZOOM.max - 1e-6} onClick={() => zoomBy(ZOOM.step)} />
        <ToolButton icon="fit" label="Fit" keys="0" disabled={false} onClick={fitView} />
        <span className="vsep" />
        <ToolButton icon="rotate" label="Rotate" keys="R" disabled={!canEdit || (!some.parts.length && !selection.some((x) => x.kind === 'board'))} onClick={() => commands.rotate(project, selection)} />
        <ToolButton icon="copy" label="Duplicate" keys={`${MOD}D`} disabled={!canEdit || (!some.parts.length && !some.wires.length)} onClick={() => commands.duplicate(project, selection)} />
        <ToolButton icon="trash" label="Delete" keys="Delete" disabled={!canEdit || (!some.parts.length && !some.wires.length)} onClick={() => commands.remove(project, selection)} />
        <span className="vsep" />
        <button type="button" className={meterOn ? 'btn ghost sm meter-tool on' : 'btn ghost sm meter-tool'} aria-pressed={meterOn}
          title="The multimeter: V, A and Ω (Esc puts it away)" onMouseDown={(e) => e.preventDefault()} onClick={toggleMeter}>
          <Icon name="meter" size={14} /> Meter
        </button>
      </div>
    </>
  );
}

/** The board's own outputs where its picture has them: the Pico W's LED (its 'LED' pin), the ESP32's blue LED (a
 *  circuit part, board.LED), the micro:bit's display. */
function BoardOutputsLayer({ boardId, art, at, pins, display, led, speaker = 0, wave }: { boardId: Scene['boardId']; art: Art; at: Point; pins: Record<string, number>; display?: string; led: number; speaker?: number; wave?: string }) {
  const ledAt = art.leds?.LED;
  const place = ([x, y]: [number, number]) => ({ x: at.x + x, y: at.y + y });
  return (
    <>
      {ledAt && boardId === 'pico-w' && pins.LED === 1 && <BoardLed at={place(ledAt)} colour="green" />}
      {ledAt && boardId !== 'pico-w' && led > 0.01 && <BoardLed at={place(ledAt)} colour="blue" />}
      {art.display && display && <MicrobitDisplay at={art.display.map(place)} pixels={display} />}
      {/* M7 slice 4: what the micro:bit's speaker plays now (it is heard from the laptop) */}
      {boardId === 'microbit-v2' && <g className="speaker" data-hz={Math.round(speaker)} data-wave={speaker ? wave ?? 'square' : ''} />}
    </>
  );
}

/** How long a radio message is drawn on its way (M14). */
const FLIGHT_MS = 1600;

/** A radio message on its way (M14, screen 38): waves leaving the micro:bit that sent it, the message with its group
 *  and channel between the two, and waves reaching the other if it heard it. Drawn for a moment after each. */
function RadioFlight({ scene, note }: { scene: Scene; note?: RadioNote }) {
  const [shown, setShown] = useState<RadioNote | undefined>(undefined);
  useEffect(() => {
    if (!note || note.from === 0) return;
    setShown(note);
    const t = setTimeout(() => setShown(undefined), FLIGHT_MS);
    return () => clearTimeout(t);
  }, [note?.n]);
  // no micro:bit 2 (M14.7): towards its place, heard by nobody
  const two = microbitBox(scene, MICROBIT2) ?? (shown?.from === 1 ? microbitPlace(scene) : undefined);
  if (!shown || shown.from === 0 || !two) return null;
  const one = boardBox(scene);
  const [from, to] = shown.from === 1 ? [one, two] : [two, one];
  const right = from.x + from.w / 2 < to.x + to.w / 2;
  const sx = right ? from.x + from.w + 6 : from.x - 6;
  const tx = right ? to.x - 6 : to.x + to.w + 6;
  const y = from.y + from.h / 2;
  const ty = to.y + to.h / 2;
  const arc = (x: number, cy: number, r: number, out: boolean) => {
    const sweep = out === right ? 1 : 0;
    return `M ${x} ${cy - r} A ${r} ${r} 0 0 ${sweep} ${x} ${cy + r}`;
  };
  const colour = shown.from === 1 ? 'var(--mb1)' : 'var(--mb2)';
  const mid = { x: (sx + tx) / 2, y: (y + ty) / 2 };
  const group = shown.m.group >= 0 ? `group ${shown.m.group} · channel ${shown.m.channel}` : 'any group';
  const text = radioText(shown.m.hex);
  const w = Math.max(110, 18 + text.length * 8.4);
  return (
    <g className="radio-flight" data-radio-flight={`${shown.from} ${text} ${shown.heard.length ? 'heard' : 'lost'}`} pointerEvents="none" key={shown.n}>
      {[22, 40, 58].map((r, i) => <path key={r} d={arc(sx, y, r, true)} stroke={colour} opacity={0.85 - i * 0.22} className="wave out" />)}
      {shown.heard.length > 0 && [22, 40].map((r, i) => <path key={r} d={arc(tx, ty, r, false)} stroke={colour} opacity={0.35 + i * 0.2} className="wave in" />)}
      <g transform={`translate(${mid.x - w / 2} ${mid.y - 34})`}>
        <rect width={w} height={44} rx={10} stroke={colour} className="bubble" />
        <text x={w / 2} y={20} className="msg">{text}</text>
        <text x={w / 2} y={35} className="grp">{shown.heard.length ? group : microbitBox(scene, MICROBIT2) ? `${group} · not heard` : 'nobody heard it'}</text>
      </g>
    </g>
  );
}

/** Drawing units round micro:bit 2's place when the canvas is fitted (M14.7). */
const PLACE_PAD = 24;

/** micro:bit 2's place (M14.7, screen 38c): dashed, the size of a micro:bit, beside micro:bit 1 — nobody hears what its
 *  program sends; Add micro:bit 2 (while it runs: stopped first). */
function MicrobitPlace({ box, file, sender, running, onAdd }: { box: { x: number; y: number; w: number; h: number }; file: string; sender: string; running: boolean; onAdd: () => void }) {
  const cx = box.x + box.w / 2;
  const bw = 220;
  return (
    <g className="mbplace" data-microbit-place="">
      <rect className="outline" x={box.x} y={box.y} width={box.w} height={box.h} rx={18} />
      <text className="t1" x={cx} y={box.y + 86}>No micro:bit to hear it</text>
      <text className="t2" x={cx} y={box.y + 108}>{sender} sends by radio</text>
      <g role="button" tabIndex={0} aria-label="Add micro:bit 2" className="add" onMouseDown={(e) => e.stopPropagation()}
        onClick={onAdd} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onAdd(); } }}>
        <rect x={cx - bw / 2} y={box.y + 132} width={bw} height={40} rx={10} />
        <text x={cx} y={box.y + 157}>+ Add micro:bit 2</text>
      </g>
      <text className="t3" x={cx} y={box.y + 196}>{running ? 'stops the program, then adds it' : 'it runs '}{!running && <tspan className="mono">{file}</tspan>}</text>
    </g>
  );
}

/** A micro:bit's tag (M14, screen 38): its number in its colour, its name and the file it runs — centred on `x`, its
 *  bottom at `y`. */
function MicrobitTag({ x, y, n, file, on = false }: { x: number; y: number; n: 1 | 2; file: string; on?: boolean }) {
  const w = 122 + file.length * 7.6;
  return (
    <g className={`mbtag n${n}${on ? ' on' : ''}`} transform={`translate(${x - w / 2} ${y - 28})`} aria-hidden="true">
      <rect width={w} height={28} rx={14} />
      <circle cx={15} cy={14} r={9} />
      <text className="num" x={15} y={18}>{n}</text>
      <text className="nm" x={30} y={18.5}>micro:bit {n}</text>
      <text className="file" x={112} y={18.5}>{file}</text>
    </g>
  );
}

function ToolButton({ icon, label, keys, disabled, onClick }: { icon: string; label: string; keys: string; disabled: boolean; onClick: () => void }) {
  return (
    <button type="button" className="btn ghost sm icon" aria-label={label} title={`${label} (${keys})`} aria-keyshortcuts={keys}
      disabled={disabled} onMouseDown={(e) => e.preventDefault()} onClick={onClick}>
      <Icon name={icon} size={14} />
    </button>
  );
}

/** What a box drawn from a to b holds: parts with every leg in it, wires with both ends and every bend in it. */
function boxed(scene: Scene, a: Point, b: Point): Selection[] {
  const x0 = Math.min(a.x, b.x); const x1 = Math.max(a.x, b.x);
  const y0 = Math.min(a.y, b.y); const y1 = Math.max(a.y, b.y);
  const inside = (p: Point | undefined) => !!p && p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1;
  const out: Selection[] = [];
  for (const p of scene.project.parts) {
    const lying = scene.view.parts?.[p.id];
    if (isFree(p.type) ? inside(lying) : Object.values(p.legs).every((r) => inside(pointAt(scene, r)))) out.push({ kind: 'part', id: p.id });
  }
  for (const w of scene.project.wires) {
    if (inside(pointAt(scene, w.a)) && inside(pointAt(scene, w.b)) && (w.via ?? []).every(inside)) out.push({ kind: 'wire', id: w.id });
  }
  return out;
}

/** The dashed box around a selected part (screen 02b), around its legs and its body — turned with the part. */
const PAD: Record<string, [number, number, number, number]> = {
  resistor: [10, 12, 10, 12], led: [20, 8, 20, 40], button: [26, 26, 26, 26], potentiometer: [28, 54, 28, 10],
  'slide-switch': [16, 42, 16, 8], ldr: [10, 8, 10, 38], 'rgb-led': [10, 16, 10, 40], buzzer: [8, 8, 8, 50],
  pir: [30, 96, 30, 8], 'line-sensor': [16, 126, 16, 8], 'soil-moisture': [24, 150, 24, 8], 'temp-sensor': [6, 50, 6, 16],
  dht: [14, 94, 14, 8], mpu6050: [16, 96, 16, 8], 'hc-sr04': [93, 10, 93, 124],
  // M7: around their pins and their terminals (screws, a socket), as far as their boards go
  servo: [40, 202, 40, 8], l9110s: [10, 18, 10, 8], relay: [22, 14, 22, 8], uln2003: [10, 14, 10, 8],
};
/** A kit module's box: its board and, over it, what it senses (a plate, a wheel, a flame …). */
const KIT_ABOVE: Record<string, number> = { raindrop: 44, 'speed-sensor': 42, flame: 38, mq2: 30, 'ir-obstacle': 30, hall: 26, vl53l0x: 60 };
function SelectBox({ type, legs: placedLegs, props, turns = 0 }: { type: string; legs: Record<string, Point>; props?: Record<string, unknown>; turns?: number }) {
  const lying = placedLegs['@'];
  const free = lying && partKind(type).free;
  if (lying && free) {   // M7: a part beside the breadboard, its body (turned, slice 2)
    const [x0, y0, x1, y1] = freeBox(type, turns, props);
    return <rect className="sel" x={lying.x + x0 - 6} y={lying.y + y0 - 6} width={x1 - x0 + 12} height={y1 - y0 + 12} rx={8} />;
  }
  if (type === 'power-supply') {
    const t = placedLegs['t-1']!;
    return <rect className="sel" x={t.x - 108} y={t.y - 22} width={134} height={304} rx={8} />;
  }
  if (type === 'battery') {
    const b = batteryBox(placedLegs['+']!, placedLegs['-']!, String(props?.kind ?? '2xAA'));
    return <rect className="sel" x={b.x0 - 6} y={b.y0 - 6} width={b.x1 - b.x0 + 12} height={b.y1 - b.y0 + 12} rx={6} />;
  }
  const legs = Object.values(placedLegs);
  let [l, t, r, b] = PAD[type] ?? (KIT[type] ? [10, 20 + KIT[type]!.h + (KIT_ABOVE[type] ?? 0), 10, 8] : [12, 12, 12, 12]);
  // a quarter turn clockwise brings what was on the left to the top
  for (let i = 0; i < partTurns(type, placedLegs); i++) [l, t, r, b] = [b, l, t, r];
  const x0 = Math.min(...legs.map((p) => p.x)) - l;
  const y0 = Math.min(...legs.map((p) => p.y)) - t;
  const x1 = Math.max(...legs.map((p) => p.x)) + r;
  const y1 = Math.max(...legs.map((p) => p.y)) + b;
  return <rect className="sel" x={x0} y={y0} width={x1 - x0} height={y1 - y0} rx={6} />;
}

/** The part being placed, where it would go — or, faded, where the pointer is when it can't go there. */
function Ghost({ scene, type, at, turns }: { scene: Scene; type: string; at: Point; turns: number }) {
  if (type === GPIO_BOARD_TYPE) return null;
  const size = breadboardSize(type);
  if (size) {
    const s = BREADBOARD.size(size);
    return (
      <g data-ghost="ok" className="ghost" pointerEvents="none" opacity={0.55}>
        <Breadboard id="new" size={size} at={{ x: at.x - s.width / 2, y: at.y - s.top - s.height / 2 }} />
      </g>
    );
  }
  const [cx, cy] = legsCentre(type, turns);
  const first = { x: at.x - cx, y: at.y - cy };
  const legs = snapPart(scene, type, first, undefined, turns);
  if (isFree(type)) {   // M7: it lies wherever it is let go (turned with R, slice 2)
    const [fx, fy] = legsCentre(type);
    const lies = { x: at.x - fx, y: at.y - fy };
    return (
      <g data-ghost="ok" className="ghost" pointerEvents="none" opacity={0.55}>
        <Turned type={type} at={lies} turns={turns} props={partKind(type).props}>
          {() => <PartDrawing type={type} legs={{ '@': lies, ...ghostTerminals(type, lies, 0) }} props={partKind(type).props} label={partKind(type).prefix.toUpperCase()} />}
        </Turned>
      </g>
    );
  }
  const where = legs ? placed(scene, legs)! : Object.fromEntries(Object.entries(footprint(type, turns)).map(([k, [dx, dy]]) => [k, { x: first.x + dx, y: first.y + dy }]));
  const lead = where[Object.keys(partKind(type).legs)[0]!]!;
  return (
    <g data-ghost={legs ? 'ok' : 'blocked'} className={legs ? 'ghost' : 'ghost blocked'} pointerEvents="none">
      <PartDrawing type={type} legs={{ ...where, ...ghostTerminals(type, lead, turns) }} props={partKind(type).props} />
    </g>
  );
}

/** A part beside the breadboard (M7) drawn as if not turned, then turned `turns` quarters clockwise about its body's
 *  middle (slice 2: the teacher's request) — `local` takes the points it is drawn from (its terminals, a plug in another
 *  part's socket) back into its own unturned frame. Any other part is drawn as it is. */
function Turned({ type, at, turns, props, children }: { type: string; at?: Point; turns: number; props?: Record<string, unknown>; children: (local: (pts: Record<string, Point>) => Record<string, Point>) => React.ReactNode }) {
  if (!at || !turns || !isFree(type)) return <>{children((pts) => pts)}</>;
  const [cx, cy] = legsCentre(type, 0, props);
  const local = (pts: Record<string, Point>) => Object.fromEntries(Object.entries(pts).map(([k, p]) => {
    if (k === '@') return [k, p];
    const [x, y] = freeTurn(type, [p.x - at.x, p.y - at.y], turns, true, props);
    return [k, { x: at.x + x, y: at.y + y }];
  }));
  return <g transform={`rotate(${90 * turns} ${at.x + cx} ${at.y + cy})`}>{children(local)}</g>;
}

/** Where a part's terminals would be (M7), from its first leg (or where it lies), turned `turns` quarters. */
function ghostTerminals(type: string, from: Point, turns: number): Record<string, Point> {
  return Object.fromEntries(Object.entries(kindTerminals(type)).map(([k, [dx, dy]]) => {
    let [x, y] = [dx, dy];
    for (let i = 0; i < ((turns % 4) + 4) % 4; i++) [x, y] = [-y || 0, x];
    return [k, { x: from.x + x, y: from.y + y }];
  }));
}

/** Right of everything on the canvas: where a part beside the breadboard goes from the keyboard (M7). */
function besideAll(project: Project): Point {
  const b = fitBox(sceneOf(project), 0);
  return snapToGrid({ x: b.x + b.w + 120, y: b.y + 120 });
}

/** The actuators that say what they do when hovered while running (M7, screens 25, 25b). */
const ACT_TIPS = ['servo', 'motor', 'pump', 'relay', 'l9110s', 'l298n', 'uln2003', 'stepper', 'buzzer-module', 'traffic-module', 'rgb-module', 'power-supply',
  'ssd1306', 'lcd1602', 'seven-segment', 'tm1637', 'max7219', 'rc522', 'neopixel', 'usb-serial', 'hc05', 'gps'];

/** M7 slice 2's displays, and a 7-segment digit's LEDs in order (its view ids `<id>:a` …). */
const DISPLAY_TYPES = ['ssd1306', 'lcd1602', 'seven-segment', 'tm1637', 'max7219', 'rc522', 'neopixel', 'usb-serial', 'hc05', 'gps'];
const SEGMENTS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'dp'];

/** What an actuator shows while running, from the sim's views (M7). */
function actLook(type: string, id: string, views: Record<string, PartView>, ledOf: (id: string) => number): ActLook | undefined {
  const v = views[id];
  switch (type) {
    case 'servo': return { angle: v?.kind === 'servo' ? v.angle : 90, powered: v?.kind === 'servo' ? v.powered : true };
    case 'motor': return v?.kind === 'motor' ? { rpm: v.rpm, direction: v.direction } : {};
    case 'pump': return { running: v?.kind === 'pump' && v.running };
    case 'relay': return { on: v?.kind === 'relay' && v.on };
    case 'l9110s': case 'l298n': return { dirs: v?.kind === 'driver' ? [v.a, v.b] : [0, 0] };
    case 'uln2003': return { coils: ['A', 'B', 'C', 'D'].map((c) => ledOf(`${id}:${c}`) > 0.01) as [boolean, boolean, boolean, boolean] };
    case 'stepper': return v?.kind === 'stepper' ? { steps: v.steps, running: v.coils !== '' } : {};
  }
  return undefined;
}

function placed(scene: Scene, legs: Legs): Record<string, Point> | undefined {
  const out: Record<string, Point> = {};
  for (const [k, ref] of Object.entries(legs)) {
    const p = pointAt(scene, ref);
    if (!p) return undefined;
    out[k] = p;
  }
  return out;
}

function previewOf(project: Project, g: Gesture | null): { project: Project; blocked: boolean } {
  if (!g || g.kind === 'wire' || g.kind === 'marquee' || g.kind === 'pan') return { project, blocked: false };
  if (g.kind === 'bend') {
    return { project: g.insert ? insertBend(project, g.wire, g.index, g.at) : moveBend(project, g.wire, g.index, g.at), blocked: false };
  }
  const dx = g.at.x - g.start.x;
  const dy = g.at.y - g.start.y;
  const scene = sceneOf(project);
  if (g.kind === 'board') return { project: moveBoard(project, { x: scene.view.board.x + dx, y: scene.view.board.y + dy }), blocked: false };
  if (g.kind === 'microbit') {
    const b = microbitBox(scene, g.id);
    return b ? { project: moveMicrobit(project, g.id, { x: b.x + dx, y: b.y + dy }), blocked: false } : { project, blocked: false };
  }
  if (g.kind === 'breadboard') {
    const at = scene.view.breadboards[g.id]!;
    return { project: moveBreadboard(project, g.id, { x: at.x + dx, y: at.y + dy }), blocked: false };
  }
  if (g.kind !== 'parts') return { project, blocked: false };
  const moved = moveParts(project, g.ids, { x: dx, y: dy });
  return moved ? { project: moved, blocked: false } : { project, blocked: true };
}

/** Ground black, a supply red, the others by turns, until a colour is chosen (the inspector). */
export function wireColour(id: string, role: string | undefined): string {
  if (role === 'ground') return 'black';
  if (role === 'power') return 'red';
  return PALETTE[(Number(/\d+/.exec(id)?.[0] ?? 0) + PALETTE.length - 1) % PALETTE.length]!;
}

function safeName(type: string): string {
  try { return partKind(type).name; } catch { return type; }
}


/** Everything joined to a hole (F-12, as design/svgparts.py): a green band along each lit strip, a ring on every
 *  joined hole and board pin. */
function Joined({ scene, strips, points }: { scene: Scene; strips: { from: string; to: string }[]; points: string[] }) {
  return (
    <g className="joined" pointerEvents="none">
      {strips.map(({ from, to }) => {
        const a = pointAt(scene, from);
        const b = pointAt(scene, to);
        if (!a || !b) return null;
        return <rect key={from} data-lit-strip={`${from} ${to}`} x={Math.min(a.x, b.x) - 7} y={Math.min(a.y, b.y) - 7}
          width={Math.abs(b.x - a.x) + 14} height={Math.abs(b.y - a.y) + 14} rx={7} fill="#2fb56a" fillOpacity={0.16} stroke="#2fb56a" strokeWidth={1.2} />;
      })}
      {points.map((r) => {
        const p = pointAt(scene, r);
        return p ? <circle key={r} data-lit-point={r} cx={p.x} cy={p.y} r={4.6} fill="none" stroke="#1f9d55" strokeWidth={1.6} /> : null;
      })}
    </g>
  );
}

/** A pin's card (dark, F-15) or a hole's (light, F-12), beside the point (screen 02). */
const CARD = { w: 260, h: 150, gap: 14 };
function Card({ at, pin, hole, starts = false, room }: { at: Point; pin?: PinCard; hole?: HoleCard; starts?: boolean; room: { w: number; h: number } }) {
  // beside the point, turned to its left or above it where the panel has no room
  const style: CSSProperties = {};
  if (room.w && at.x + CARD.gap + CARD.w > room.w) style.right = Math.round(room.w - at.x + CARD.gap); else style.left = Math.round(at.x + CARD.gap);
  if (room.h && at.y + CARD.gap + CARD.h > room.h) style.bottom = Math.round(room.h - at.y + CARD.gap); else style.top = Math.round(at.y + CARD.gap);
  if (pin) {
    return (
      <div className="tip pin-card" role="tooltip" style={style}>
        <b>{pin.title}</b> <span className="sub">· {pin.detail}{starts ? ' · wire starts here' : ''}</span>
        {pin.chips.length > 0 && <div className="fx">{pin.chips.map((c) => <span key={c.text} className={`fn ${c.kind}`}>{c.text}</span>)}</div>}
        {pin.lines.map((l) => <div key={l} className="ln">{l}</div>)}
      </div>
    );
  }
  return (
    <div className="tip hole-card" role="tooltip" style={style}>
      <b>{hole!.title}</b>
      {hole!.lines.map((l) => <div key={l} className="small">{l}</div>)}
    </div>
  );
}

/** A burnt part's puff of smoke and its red ring (M9, §1.3: "the LED burns — dark, with a puff"). */
function Puff({ at }: { at: Point }) {
  return (
    <g className="puff" pointerEvents="none">
      <circle cx={at.x} cy={at.y} r={17} fill="none" stroke="#d94545" strokeWidth={2} />
      <circle cx={at.x + 9} cy={at.y - 20} r={5} fill="#8a8f96" opacity={0.55} />
      <circle cx={at.x + 15} cy={at.y - 28} r={4} fill="#8a8f96" opacity={0.4} />
      <circle cx={at.x + 12} cy={at.y - 35} r={3} fill="#8a8f96" opacity={0.28} />
    </g>
  );
}
