import { usesTheBoard } from '../python3/board-modules';
import type { ProjectDoc } from './format';

/**
 * M15 (F-127, Q43, Q44): which Python a file of a micro:bit project runs with — MicroPython on the micro:bit, as
 * every file, or Python 3 on this computer — kept for that file in the project (`python3`, the files' paths). Only
 * the micro:bit's projects; a file that uses the micro:bit runs on it.
 */
export type RunsWith = 'micropython' | 'python3';

const isMicrobit = (doc: ProjectDoc) => doc.project.board.startsWith('microbit');

export function runsWithPython3(doc: ProjectDoc, path: string): boolean {
  return isMicrobit(doc) && !!doc.project.python3?.includes(path);
}

/** Why a file can't run with Python 3: it uses the micro:bit (its line), or it isn't a .py of this micro:bit project. */
export function python3Problem(doc: ProjectDoc, path: string): string | null {
  const text = doc.files[path];
  if (!isMicrobit(doc) || !/\.py$/i.test(path) || typeof text !== 'string') return 'Only a .py file of a micro:bit project.';
  const use = usesTheBoard(text);
  return use ? `${path} uses the micro:bit (line ${use.line}: ${use.text}). Python 3 on this computer has no micro:bit.` : null;
}

/** The doc with `path` set to run with `how`; the same doc when nothing changes (no undo step) or it can't be. */
export function setRunsWith(doc: ProjectDoc, path: string, how: RunsWith): ProjectDoc {
  const now = doc.project.python3 ?? [];
  if (how === 'python3') {
    if (now.includes(path) || python3Problem(doc, path)) return doc;
    return withList(doc, [...now, path]);
  }
  return now.includes(path) ? withList(doc, now.filter((p) => p !== path)) : doc;
}

/** A file renamed or deleted (src/lib/project/files.ts): its entry follows it, or goes. */
export function renameInList(doc: ProjectDoc, from: string, to: string | null): ProjectDoc {
  const now = doc.project.python3;
  if (!now) return doc;
  const prefix = `${from}/`;
  const next = now.flatMap((p) => (p === from || p.startsWith(prefix) ? (to === null ? [] : [p === from ? to : `${to}/${p.slice(prefix.length)}`]) : [p]));
  return withList(doc, next);
}

/** A project as it is opened: entries for a file that's gone, or off the micro:bit, dropped quietly; a file that now
 *  uses the micro:bit set back to MicroPython — `dropped` names those, for a note. */
export function dropBoardFiles(doc: ProjectDoc): { doc: ProjectDoc; dropped: string[] } {
  const now = doc.project.python3;
  if (!now) return { doc, dropped: [] };
  if (!isMicrobit(doc)) return { doc: withList(doc, []), dropped: [] };
  const there = now.filter((p) => typeof doc.files[p] === 'string');
  const dropped = there.filter((p) => usesTheBoard(doc.files[p] as string));
  const keep = there.filter((p) => !dropped.includes(p));
  return keep.length === now.length ? { doc, dropped } : { doc: withList(doc, keep), dropped };
}

function withList(doc: ProjectDoc, list: string[]): ProjectDoc {
  const project = { ...doc.project };
  if (list.length) project.python3 = list;
  else delete project.python3;
  return { ...doc, project };
}
