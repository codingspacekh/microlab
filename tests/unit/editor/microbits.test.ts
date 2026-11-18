import { describe, expect, it } from 'vitest';
import { addMicrobit, runsOf, boardBox, microbitBox, microbitsOf, moveMicrobit, removeMicrobit, sceneOf, setMicrobitFile, MICROBIT_ALONE_ART } from '@lib/editor';
import { fitBox } from '../../../src/lib/editor/viewport';
import { MICROBIT2_FILE, MICROBIT2_STARTER, newProject, parseProject, readMlab, writeMlab } from '@lib/project';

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
