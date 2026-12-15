import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { legsCentre } from '@lib/editor';
import { newProject, type ProjectDoc, type SaveResult } from '@lib/project';
import { App } from '../../src/renderer/app/App';
import type { MicrolabApi } from '../../src/renderer/app/api';
import { newProjectFromStart } from './new-project';
import { UPDATES_OFF } from './fake-api';

/** M4.6 F-02, F-60: Save, Save as, the unsaved mark, "Save your changes?" before the project is closed. */
function fakeApi(save: (doc: ProjectDoc, opts: { path?: string; name: string }) => Promise<SaveResult> = async (_d, o) => ({ ok: true, path: o.path ?? `/s/${o.name} 2.mlab`, name: o.path ? o.name : `${o.name} 2` })) {
  const stored: Record<string, unknown> = {};
  let closeRequest: (() => void) | undefined;
  const api = {
    versions: { app: '0.4.0', electron: '0' },
    settings: { get: async (k: string) => stored[k], set: async (k: string, v: unknown) => { stored[k] = v; } },
    project: {
      open: vi.fn(async () => ({ ok: true as const, path: '/s/Other.mlab', name: 'Other', doc: newProject('microbit-v2') })),
      save: vi.fn(save),
      recent: vi.fn(async () => []),
      openPath: vi.fn(async () => ({ ok: false as const, message: 'gone' })),
      forget: vi.fn(async () => {}),
      clearRecent: vi.fn(async () => {}),
      reveal: vi.fn(async () => {}),
    },
    recovery: { get: vi.fn(async () => null), write: vi.fn(async () => {}), clear: vi.fn(async () => {}) },
    pyfile: { save: vi.fn(async () => ({ ok: false as const, canceled: true as const })) },
    updates: { get: vi.fn(async () => UPDATES_OFF), check: vi.fn(async () => UPDATES_OFF), download: vi.fn(async () => UPDATES_OFF), install: vi.fn(async () => UPDATES_OFF), setAuto: vi.fn(async () => UPDATES_OFF), seen: vi.fn(async () => UPDATES_OFF), showDmg: vi.fn(async () => UPDATES_OFF), openDmg: vi.fn(async () => UPDATES_OFF), onChange: vi.fn(() => () => {}) },
    projects: { home: vi.fn(async () => '/u/Documents/MicroLab'), choose: vi.fn(async () => null), newPython: vi.fn(async () => ({ ok: false as const, message: 'no' })),
      newBoard: vi.fn(async (location: string, name: string) => ({ ok: true as const, path: `${location}/${name}.mlab`, name })), openPython: vi.fn(async () => ({ ok: false as const, message: 'no' })),
      tree: vi.fn(async () => []), newEntry: vi.fn(async () => ({ ok: false as const, message: 'no' })), rename: vi.fn(async () => ({ ok: false as const, message: 'no' })),
      trash: vi.fn(async () => ({ ok: false as const, message: 'no' })), reveal: vi.fn(async () => {}), read: vi.fn(async () => ({ ok: false as const, message: 'no' })),
      context: vi.fn(async () => null), onChanged: vi.fn(() => () => {}) },
    file: { open: vi.fn(async () => ({ ok: false as const, canceled: true as const })) },
    python3: { run: vi.fn(async () => ({ ok: false as const, message: 'no' })), line: vi.fn(async () => {}), interrupt: vi.fn(async () => {}), stop: vi.fn(async () => {}), onEvent: vi.fn(() => () => {}),
      shellComplete: vi.fn(async () => []), complete: vi.fn(async () => []), signature: vi.fn(async () => null), version: vi.fn(async () => null),
      board: { run: vi.fn(async () => ({ ok: false as const, message: 'no' })), line: vi.fn(async () => {}), interrupt: vi.fn(async () => {}), stop: vi.fn(async () => {}), shellComplete: vi.fn(async () => []), onEvent: vi.fn(() => () => {}) },
      libs: { list: vi.fn(async () => []), lookUp: vi.fn(async () => ({ ok: false as const, message: 'no' })), install: vi.fn(async () => ({ ok: false as const, message: 'no' })), installFile: vi.fn(async () => ({ ok: false as const, canceled: true as const })), remove: vi.fn(async () => ({ ok: false as const, message: 'no' })), onOutput: vi.fn(() => () => {}) } },
    boards: { get: vi.fn(async () => ({ boards: [], drives: [] })), check: vi.fn(async () => {}), send: vi.fn(async () => ({ ok: false as const, message: 'no' })),
      install: vi.fn(async () => ({ ok: false as const, message: 'no' })),
      cancelInstall: vi.fn(async () => {}),
      onInstallStep: vi.fn(() => () => {}),
      files: {
        list: vi.fn(async () => ({ ok: false as const, message: 'no' })),
        read: vi.fn(async () => ({ ok: false as const, message: 'no' })),
        copy: vi.fn(async () => ({ ok: false as const, message: 'no' })),
        delete: vi.fn(async () => ({ ok: false as const, message: 'no' })),
        mkdir: vi.fn(async () => ({ ok: false as const, message: 'no' })),
        done: vi.fn(async () => {}),
      },
      console: { open: vi.fn(async () => ({ ok: true as const })), close: vi.fn(async () => {}), do: vi.fn(async () => {}), onOutput: vi.fn(() => () => {}) },
      onChange: vi.fn(() => () => {}) },
    app: {
      setDirty: vi.fn(),
      onCloseRequest: vi.fn((cb: () => void) => { closeRequest = cb; return () => { closeRequest = undefined; }; }),
      close: vi.fn(),
      copy: vi.fn(async () => {}),
      openDriverPage: vi.fn(async () => {}),
      showFirmware: vi.fn(async () => {}),
      licences: vi.fn(async () => null),
      zoom: { get: vi.fn(() => 1), set: vi.fn() },
      openWebsite: vi.fn(async () => {}),
      onMenu: vi.fn(() => () => {}),
      takeOpenFile: vi.fn(async (): Promise<string | null> => null),
      onOpenFile: vi.fn(() => () => {}),
    },
  } satisfies MicrolabApi;
  return { api, requestClose: () => act(() => closeRequest?.()) };
}

async function setup(f = fakeApi()) {
  render(<App api={f.api} width={1440} />);
  await newProjectFromStart('New Pico W project');
  return f;
}

const bar = () => screen.getByRole('group', { name: 'Project' });
const menu = (item: string) => {
  fireEvent.click(screen.getByRole('button', { name: 'Project menu' }));
  fireEvent.click(screen.getByRole('menuitem', { name: item }));
};
/** A change: a breadboard put down (M6.8: a new project is the board alone), then a resistor dragged onto it. */
function change() {
  const add = screen.queryByRole('button', { name: 'Add a breadboard' });
  if (add) { fireEvent.click(add); return; }
  if (!screen.queryByRole('region', { name: 'Parts' })) fireEvent.click(screen.getByRole('button', { name: 'Parts' }));
  const svg = screen.getByRole('application', { name: 'Circuit canvas' });
  const [vx, vy] = svg.getAttribute('viewBox')!.split(' ').map(Number) as [number, number];
  const hole = [...svg.querySelectorAll('[data-point^="bb1."]')].find((c) => !c.closest('[display="none"]'))!;
  const [cx, cy] = legsCentre('resistor');
  const at = { clientX: Number(hole.getAttribute('cx')) + cx - vx, clientY: Number(hole.getAttribute('cy')) + cy - vy, button: 0 };
  fireEvent.mouseDown(within(screen.getByRole('region', { name: 'Parts' })).getByRole('button', { name: /^Resistor/ }), { clientX: 5, clientY: 5, button: 0 });
  fireEvent.mouseMove(svg, at);
  fireEvent.mouseUp(svg, at);
}

describe('M4.6 the unsaved mark', () => {
  it('Rev 11: a new project is saved from the start, where it was made — no mark; a change marks it, and the window is told', async () => {
    const f = await setup();
    expect(f.api.projects.newBoard).toHaveBeenCalledWith('/u/Documents/MicroLab', 'Test project', expect.anything());
    expect(bar()).toHaveTextContent('Raspberry Pi Pico W');
    expect(bar()).not.toHaveTextContent('not saved');
    expect(within(bar()).queryByTitle('Not saved')).toBeNull();
    change();
    expect(within(bar()).getByTitle('Not saved')).toBeInTheDocument();
    expect(f.api.app.setDirty).toHaveBeenLastCalledWith(true);
    expect(document.title).toBe('Test project • — MicroLab');
  });
});

describe('M4.6 F-02 Save and Save as', () => {
  it('Save (menu or ⌘S / Ctrl+S) writes to the project\'s file without asking; the mark goes', async () => {
    const f = await setup();
    change();
    menu('Save');
    await waitFor(() => expect(f.api.project.save).toHaveBeenCalledOnce());
    expect(f.api.project.save).toHaveBeenCalledWith(expect.objectContaining({ project: expect.objectContaining({ board: 'pico-w' }) }), { path: '/u/Documents/MicroLab/Test project.mlab', name: 'Test project' });
    await waitFor(() => expect(within(bar()).queryByTitle('Not saved')).toBeNull());
    // the window tells the main process from an effect, run just after the screen changes: wait for it too
    await waitFor(() => expect(f.api.app.setDirty).toHaveBeenLastCalledWith(false));
    expect(screen.getByRole('status')).toHaveTextContent('Saved “Test project.mlab”');
    change();
    fireEvent.keyDown(window, { key: 's', ctrlKey: true });
    await waitFor(() => expect(f.api.project.save).toHaveBeenCalledTimes(2));
    expect(f.api.project.save).toHaveBeenLastCalledWith(expect.anything(), { path: '/u/Documents/MicroLab/Test project.mlab', name: 'Test project' });
  });

  it('Save as (or ⇧⌘S) always asks; the project is then named as its new file', async () => {
    const f = await setup();
    fireEvent.keyDown(window, { key: 's', metaKey: true, shiftKey: true });
    await waitFor(() => expect(f.api.project.save).toHaveBeenCalledTimes(1));
    expect(f.api.project.save).toHaveBeenLastCalledWith(expect.anything(), { name: 'Test project' });
    await waitFor(() => expect(within(bar()).getByText('Test project 2')).toBeInTheDocument());
  });

  it('cancelled: nothing changes; failed: the message is shown and the mark stays', async () => {
    const cancel = await setup(fakeApi(async () => ({ ok: false, canceled: true })));
    change();
    menu('Save');
    await waitFor(() => expect(cancel.api.project.save).toHaveBeenCalled());
    expect(within(bar()).getByTitle('Not saved')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('a save that fails says why', async () => {
    await setup(fakeApi(async () => ({ ok: false, message: '“x.mlab” can\'t be saved: the disk is full.' })));
    change();
    menu('Save');
    expect(await screen.findByRole('alert')).toHaveTextContent('the disk is full');
    expect(within(bar()).getByTitle('Not saved')).toBeInTheDocument();
  });
});

describe('M4.6 "Save your changes?" before a project is closed', () => {
  it('New project with changes: Cancel keeps it, Don\'t save drops them', async () => {
    await setup();
    change();
    menu('New project…');
    const ask = screen.getByRole('alertdialog', { name: 'Save your changes to “Test project”?' });
    fireEvent.click(within(ask).getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('application', { name: 'Circuit canvas' })).toBeInTheDocument();
    menu('New project…');
    fireEvent.click(screen.getByRole('button', { name: "Don't save" }));
    expect(screen.getByRole('heading', { name: 'Start something new' })).toBeInTheDocument();
  });

  it('Save in it saves, then goes on; a cancelled save stays', async () => {
    const f = await setup();
    change();
    menu('Open a project…');
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(within(bar()).getByText('Other')).toBeInTheDocument());
    expect(f.api.project.save).toHaveBeenCalledOnce();
    expect(f.api.project.open).toHaveBeenCalledOnce();
  });

  it('with no changes, nothing is asked', async () => {
    await setup();
    menu('New project…');
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Start something new' })).toBeInTheDocument();
  });

  it('closing the window: asked only when there are changes; Don\'t save closes it — after the recovery copy is gone', async () => {
    const f = await setup();
    f.requestClose();
    await waitFor(() => expect(f.api.app.close).toHaveBeenCalledTimes(1));
    change();
    f.requestClose();
    await new Promise((r) => setTimeout(r, 20));
    expect(f.api.app.close).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: "Don't save" }));
    await waitFor(() => expect(f.api.app.close).toHaveBeenCalledTimes(2));
    expect(f.api.recovery.clear).toHaveBeenCalled();
  });
});

describe('the teacher (2026-12-09): Show the project in Explorer / Finder, as a Python project has', () => {
  it('the Project menu shows the project\'s .mlab (main.py and lib/ are inside it)', async () => {
    const f = await setup();
    const show = /^Show the project in (Finder|Explorer)$/;
    fireEvent.click(screen.getByRole('button', { name: 'Project menu' }));
    fireEvent.click(screen.getByRole('menuitem', { name: show }));
    expect(f.api.project.reveal).toHaveBeenCalledWith('/u/Documents/MicroLab/Test project.mlab');
  });
});
