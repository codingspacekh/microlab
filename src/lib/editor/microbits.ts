import type { Project, ProjectDoc } from '../project';
import { MICROBIT2_FILE, MICROBIT2_STARTER } from '../project/starter';
import { boardBox, sceneOf, snapToGrid, type Point, type Scene } from './geometry';
import { MICROBIT_ALONE_ART } from './library';

/**
 * M14 (F-126, screens 38, 38b): the micro:bits beside the project's own — micro:bit 2, alone (no wires or parts),
 * running its own file and talking to micro:bit 1 by radio. Pure functions on the project, as every edit.
 */
export const MICROBIT2 = 'mb2';
/** Drawing units between micro:bit 1 and micro:bit 2 when it is put down: room for the radio's waves between them. */
const BESIDE = 200;

export interface OtherMicrobit { id: string; file: string }

export function microbitsOf(project: Pick<Project, 'microbits'>): OtherMicrobit[] {
  return project.microbits ?? [];
}

/** Another micro:bit (screen 38b): micro:bit 2 right of micro:bit 1, its file made from the listening starter unless
 *  the project has one of that name. Only a micro:bit project, and one at most: else the doc as it was. */
export function addMicrobit(doc: ProjectDoc): ProjectDoc {
  const { project } = doc;
  if (project.board !== 'microbit-v2' || microbitsOf(project).length) return doc;
  const scene = sceneOf(project);
  const one = boardBox(scene);
  const at = snapToGrid({ x: one.x + one.w + BESIDE, y: one.y });
  return {
    project: {
      ...project,
      microbits: [{ id: MICROBIT2, file: MICROBIT2_FILE }],
      view: { ...scene.view, microbits: { ...scene.view.microbits, [MICROBIT2]: at } },
    },
    files: MICROBIT2_FILE in doc.files ? doc.files : { ...doc.files, [MICROBIT2_FILE]: MICROBIT2_STARTER },
  };
}

export function moveMicrobit(project: Project, id: string, at: Point): Project {
  const view = project.view ?? sceneOf(project).view;
  return { ...project, view: { ...view, microbits: { ...view.microbits, [id]: snapToGrid(at) } } };
}

/** Its program (its inspector's Runs): any .py file of the project. */
export function setMicrobitFile(project: Project, id: string, file: string): Project {
  return { ...project, microbits: microbitsOf(project).map((m) => (m.id === id ? { ...m, file } : m)) };
}

/** Deleted (its inspector): its file stays in the project. */
export function removeMicrobit(project: Project, id: string): Project {
  const rest = microbitsOf(project).filter((m) => m.id !== id);
  const out: Project = { ...project };
  if (rest.length) out.microbits = rest;
  else delete out.microbits;
  if (!project.view?.microbits) return out;
  const places = { ...project.view.microbits };
  delete places[id];
  const view: NonNullable<Project['view']> = { ...project.view, microbits: places };
  if (!Object.keys(places).length) delete view.microbits;
  return { ...out, view };
}

/** Where a micro:bit beside the project's own is drawn: its top-left corner and size (the micro:bit alone's art). */
export function microbitBox(scene: Scene, id: string): { x: number; y: number; w: number; h: number } | undefined {
  if (!microbitsOf(scene.project).some((m) => m.id === id)) return undefined;
  const at = scene.view.microbits?.[id] ?? defaultPlace(scene);
  return { x: at.x, y: at.y, w: MICROBIT_ALONE_ART.width, h: MICROBIT_ALONE_ART.height };
}

/** A project written by hand with micro:bit 2 but no place for it: right of micro:bit 1. */
function defaultPlace(scene: Scene): Point {
  const one = boardBox(scene);
  return snapToGrid({ x: one.x + one.w + BESIDE, y: one.y });
}

/** Where Add micro:bit 2 puts micro:bit 2 (screen 38c): its box right of micro:bit 1. */
export function microbitPlace(scene: Scene): { x: number; y: number; w: number; h: number } {
  const at = defaultPlace(scene);
  return { x: at.x, y: at.y, w: MICROBIT_ALONE_ART.width, h: MICROBIT_ALONE_ART.height };
}

/** A program imports radio (`import radio`, `import microbit, radio`, `from radio import …`); not in a comment. */
export function usesRadio(code: string): boolean {
  return /^[ \t]*(?:import[ \t]+[^#\n]*\bradio\b(?![\w.])|from[ \t]+radio[ \t]+import\b)/m.test(code);
}

/** Nobody to hear it (M14.7, screen 38c): a micro:bit project without micro:bit 2, one of whose .py files uses radio. */
export function radioAlone(doc: ProjectDoc): boolean {
  if (doc.project.board !== 'microbit-v2' || microbitsOf(doc.project).length) return false;
  return Object.entries(doc.files).some(([name, code]) => name.endsWith('.py') && typeof code === 'string' && usesRadio(code));
}

/** What each micro:bit runs when Run is pressed with `entry` open (M14, screen 38): micro:bit 1 the open file — but
 *  main.py when micro:bit 2's file is the one open — and micro:bit 2 its own file, with micro:bit 2 alone as its
 *  circuit. `second` is missing without micro:bit 2; `missing` names its file when the project hasn't got it. */
export function runsOf(doc: ProjectDoc, entry: string): { first: string; second?: { doc: ProjectDoc; entry: string }; missing?: string } {
  const two = microbitsOf(doc.project)[0];
  if (!two || doc.project.board !== 'microbit-v2') return { first: entry };
  const first = entry === two.file ? 'main.py' : entry;
  if (!(two.file in doc.files)) return { first, missing: two.file };
  const alone: Project = { format: 1, title: doc.project.title ?? 'micro:bit 2', board: 'microbit-v2', gpioBoard: false, breadboards: [], parts: [], wires: [] };
  return { first, second: { doc: { project: alone, files: doc.files }, entry: two.file } };
}
