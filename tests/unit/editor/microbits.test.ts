import { describe, expect, it } from 'vitest';
import { addMicrobit, runsOf, boardBox, microbitBox, microbitPlace, microbitsOf, moveMicrobit, radioAlone, removeMicrobit, sceneOf, setMicrobitFile, usesRadio, MICROBIT_ALONE_ART } from '@lib/editor';
import { fitBox } from '../../../src/lib/editor/viewport';
import { MICROBIT2_FILE, MICROBIT2_STARTER, newProject, parseProject, readMlab, writeMlab, type ProjectDoc } from '@lib/project';

/** M14.2 (F-126, screen 38b): a micro:bit project's second micro:bit — its own file, its place, added, moved,
 *  deleted, its file changed. */
describe('M14.2 the second micro:bit in the project', () => {
  it('added to a micro:bit project: micro:bit 2 with microbit2.py, made from the listening starter, right of micro:bit 1', () => {
    const doc = newProject('microbit-v2');
    const two = addMicrobit(doc);
    expect(two.project.microbits).toEqual([{ id: 'mb2', file: 'microbit2.py' }]);
    expect(two.files[MICROBIT2_FILE]).toBe(MICROBIT2_STARTER);
    expect(MICROBIT2_STARTER).toContain('radio.receive()');
    expect(two.files['main.py']).toBe(doc.files['main.py']);
    const scene = sceneOf(two.project);
    const one = boardBox(scene);
    const b = microbitBox(scene, 'mb2')!;
    expect(b.x).toBeGreaterThan(one.x + one.w);
    expect(b.y).toBe(one.y);
    expect([b.w, b.h]).toEqual([MICROBIT_ALONE_ART.width, MICROBIT_ALONE_ART.height]);
    expect(doc.project.microbits).toBeUndefined();   // the old doc unchanged
  });

  it('a file of that name already there is kept, not overwritten', () => {
    const doc = { ...newProject('microbit-v2'), files: { 'main.py': 'x', 'microbit2.py': 'mine' } };
    expect(addMicrobit(doc).files['microbit2.py']).toBe('mine');
  });

  it('two micro:bits at most; never on a Pico W or an ESP32', () => {
    const two = addMicrobit(newProject('microbit-v2'));
    expect(addMicrobit(two)).toBe(two);
    const pico = newProject('pico-w');
    expect(addMicrobit(pico)).toBe(pico);
  });

  it('moved, its file changed, deleted (its file stays in the project)', () => {
    const two = addMicrobit(newProject('microbit-v2'));
    const moved = moveMicrobit(two.project, 'mb2', { x: 600, y: 40 });
    expect(microbitBox(sceneOf(moved), 'mb2')).toMatchObject({ x: 600, y: 40 });
    expect(microbitsOf(setMicrobitFile(moved, 'mb2', 'receiver.py'))).toEqual([{ id: 'mb2', file: 'receiver.py' }]);
    const gone = removeMicrobit(moved, 'mb2');
    expect(gone.microbits).toBeUndefined();
    expect(gone.view?.microbits).toBeUndefined();
    expect(microbitsOf(gone)).toEqual([]);
  });

  it('the canvas is fitted round both micro:bits', () => {
    const two = addMicrobit(newProject('microbit-v2'));
    const scene = sceneOf(two.project);
    const box = fitBox(scene);
    const b = microbitBox(scene, 'mb2')!;
    expect(box.x + box.w).toBeGreaterThanOrEqual(b.x + b.w);
  });

  it('saved and opened again with its .mlab; a project.json without it is as before', () => {
    const two = addMicrobit(newProject('microbit-v2'));
    const back = readMlab(writeMlab(two));
    expect(back.project.microbits).toEqual([{ id: 'mb2', file: 'microbit2.py' }]);
    expect(back.project.view?.microbits?.mb2).toEqual(two.project.view?.microbits?.mb2);
    expect(parseProject({ format: 1, board: 'microbit-v2', breadboards: [], parts: [], wires: [] }).microbits).toBeUndefined();
  });

  it("what each runs: micro:bit 1 the open file, or main.py when micro:bit 2's file is open; micro:bit 2 its own file, alone", () => {
    const two = addMicrobit(newProject('microbit-v2'));
    expect(runsOf(two, 'main.py')).toMatchObject({ first: 'main.py', second: { entry: 'microbit2.py' } });
    expect(runsOf(two, 'microbit2.py').first).toBe('main.py');
    expect(runsOf({ ...two, files: { ...two.files, 'game.py': '' } }, 'game.py').first).toBe('game.py');
    const alone = runsOf(two, 'main.py').second!.doc.project;
    expect(alone).toMatchObject({ board: 'microbit-v2', gpioBoard: false, parts: [], wires: [], breadboards: [] });
    expect(alone.microbits).toBeUndefined();
    expect(runsOf(newProject('microbit-v2'), 'main.py')).toEqual({ first: 'main.py' });
    const lost = { ...two, files: { 'main.py': two.files['main.py']! } };
    expect(runsOf(lost, 'main.py')).toEqual({ first: 'main.py', missing: 'microbit2.py' });
  });
});

/** M14.7 (screen 38c): a micro:bit project whose program sends by radio, with no micro:bit 2 to hear it — micro:bit 2's
 *  place is kept beside micro:bit 1, with Add micro:bit 2. */
describe('M14.7 nobody to hear it', () => {
  const sender = (files: Record<string, string>): ProjectDoc => ({ ...newProject('microbit-v2'), files });

  it('a program uses radio when it imports it', () => {
    expect(usesRadio('from microbit import *\nimport radio\n')).toBe(true);
    expect(usesRadio('import microbit, radio')).toBe(true);
    expect(usesRadio('  from radio import send')).toBe(true);
    expect(usesRadio('# import radio\nprint(1)')).toBe(false);
    expect(usesRadio('import radiometer')).toBe(false);
    expect(usesRadio('print("import radio")')).toBe(false);
  });

  it('a micro:bit project with a program using radio and no micro:bit 2: yes; any .py file counts', () => {
    expect(radioAlone(sender({ 'main.py': 'import radio' }))).toBe(true);
    expect(radioAlone(sender({ 'main.py': 'print(1)', 'microbit2.py': 'import radio' }))).toBe(true);
    expect(radioAlone(sender({ 'main.py': 'print(1)', 'notes.txt': 'import radio' }))).toBe(false);
    expect(radioAlone(newProject('microbit-v2'))).toBe(false);   // the starter doesn't use radio
  });

  it('not with micro:bit 2 there, nor on a Pico W', () => {
    expect(radioAlone(addMicrobit(sender({ 'main.py': 'import radio' })))).toBe(false);
    expect(radioAlone({ ...newProject('pico-w'), files: { 'main.py': 'import radio' } })).toBe(false);
  });

  it("its place is where Add micro:bit 2 puts it", () => {
    const doc = sender({ 'main.py': 'import radio' });
    const added = sceneOf(addMicrobit(doc).project);
    expect(microbitPlace(sceneOf(doc.project))).toEqual(microbitBox(added, 'mb2'));
  });
});
