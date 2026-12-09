import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { newProject, type OpenResult } from '@lib/project';
import { App } from '../../src/renderer/app/App';
import { fakeApi as sharedApi, HOME } from './fake-api';
import { newProjectFromStart } from './new-project';

/** M4.2 the Start screen (01, minimal): a new project from a board (F-01), open a .mlab (F-02). */
function fakeApi(open: () => Promise<OpenResult> = async () => ({ ok: false, canceled: true })) {
  return sharedApi({ open: vi.fn(open) });
}

const projectBar = () => screen.getByRole('group', { name: 'Project' });

describe('M4.2 the Start screen', () => {
  it('is where the app opens: three boards to start from, and a way to open a file; no mode is chosen', async () => {
    render(<App api={fakeApi()} width={1440} />);
    expect(screen.getByRole('heading', { name: 'Start something new' })).toBeInTheDocument();
    for (const name of ['New Python project', 'New micro:bit project', 'New Pico W project', 'New ESP32 project']) {
      expect(screen.getByRole('button', { name })).toBeInTheDocument();
    }
    for (const board of ['BBC micro:bit V2', 'Raspberry Pi Pico W', 'ESP32 DevKit V1']) {
      expect(screen.getByRole('img', { name: board })).toBeInTheDocument();
    }
    expect(screen.getByRole('button', { name: 'Open…' })).toBeInTheDocument();
    for (const tab of screen.getAllByRole('tab')) expect(tab).toHaveAttribute('aria-selected', 'false');
    expect(screen.queryByRole('region', { name: 'Circuit' })).not.toBeInTheDocument();
  });

  it.each([
    ['New micro:bit project', 'BBC micro:bit V2', 'from microbit import *'],
    ['New Pico W project', 'Raspberry Pi Pico W', 'from machine import Pin'],
    ['New ESP32 project', 'ESP32 DevKit V1 (30 pins)', 'from machine import Pin'],
  ])('F-01, F-100 (Rev 11): “%s” asks the name, saves it in MicroLab\'s folder, then opens the workspace with that board and the starter main.py', async (button, board, code) => {
    const api = fakeApi();
    render(<App api={api} width={1440} />);
    await newProjectFromStart(button, 'Traffic lights');
    expect(api.projects.newBoard).toHaveBeenCalledWith(HOME, 'Traffic lights', expect.objectContaining({ project: expect.anything() }));
    expect(screen.getByRole('region', { name: 'Circuit' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Workspace' })).toHaveAttribute('aria-selected', 'true');
    expect(within(projectBar()).getByText('Traffic lights')).toBeInTheDocument();
    expect(projectBar()).toHaveTextContent(board);
    expect(projectBar()).not.toHaveTextContent('not saved');   // saved from the start
    expect(screen.getByRole('region', { name: 'Code' }).textContent).toContain(code);
  });

  it('F-02 “Open a project…” opens the chosen file in the workspace, named as the file', async () => {
    const api = fakeApi(async () => ({ ok: true, path: '/s/Night light.mlab', name: 'Night light', doc: newProject('esp32-devkit-v1') }));
    render(<App api={api} width={1440} />);
    fireEvent.click(screen.getByRole('button', { name: 'Open…' }));
    await screen.findByRole('region', { name: 'Circuit' });
    expect(api.project.open).toHaveBeenCalledOnce();
    expect(within(projectBar()).getByText('Night light')).toBeInTheDocument();
    expect(projectBar()).toHaveTextContent('ESP32 DevKit V1 (30 pins)');
  });

  it('a file that can\'t be opened: its message is shown, and the start screen stays', async () => {
    render(<App api={fakeApi(async () => ({ ok: false, message: '“photo.mlab” isn\'t a MicroLab project.' }))} width={1440} />);
    fireEvent.click(screen.getByRole('button', { name: 'Open…' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('“photo.mlab” isn\'t a MicroLab project.');
    expect(screen.getByRole('heading', { name: 'Start something new' })).toBeInTheDocument();
    fireEvent.click(within(screen.getByRole('alert')).getByRole('button', { name: 'Dismiss' }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('cancelling the file chooser changes nothing', async () => {
    const api = fakeApi();
    render(<App api={api} width={1440} />);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Open…' })); });
    expect(api.project.open).toHaveBeenCalledOnce();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Start something new' })).toBeInTheDocument();
  });

  it('with no project, Workspace is the start screen; Learn and back', async () => {
    render(<App api={fakeApi()} width={1440} />);
    fireEvent.click(screen.getByRole('tab', { name: 'Learn' }));
    expect(screen.queryByRole('heading', { name: 'Start something new' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Workspace' }));
    expect(screen.getByRole('heading', { name: 'Start something new' })).toBeInTheDocument();
  });

  it('no Examples card, no Learn card (the teacher, 2026-11-09): Learn is reached from its tab', async () => {
    render(<App api={fakeApi()} width={1440} />);
    expect(screen.queryByRole('button', { name: 'See the examples' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Open Learn' })).toBeNull();
    fireEvent.click(screen.getByRole('tab', { name: 'Learn' }));
    expect(screen.getByRole('tab', { name: 'Learn' })).toHaveAttribute('aria-selected', 'true');
  });
});

describe('M4.2 the project menu in the workspace', () => {
  const openWorkspace = async (api = fakeApi()) => {
    render(<App api={api} width={1440} />);
    await newProjectFromStart('New Pico W project');
    return api;
  };

  it('“New project…” goes back to the start screen', async () => {
    await openWorkspace();
    fireEvent.click(screen.getByRole('button', { name: 'Project menu' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'New project…' }));
    expect(screen.getByRole('heading', { name: 'Start something new' })).toBeInTheDocument();
  });

  it('“Open a project…” asks for a file', async () => {
    const api = await openWorkspace(fakeApi(async () => ({ ok: true, path: '/s/Blink.mlab', name: 'Blink', doc: newProject('microbit-v2') })));
    fireEvent.click(screen.getByRole('button', { name: 'Project menu' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Open a project…' }));
    expect(await within(projectBar()).findByText('Blink')).toBeInTheDocument();
    expect(api.project.open).toHaveBeenCalledOnce();
  });

  it('by keyboard: ArrowDown opens it on the first item, arrows move, Esc closes it and gives focus back', async () => {
    await openWorkspace();
    const button = screen.getByRole('button', { name: 'Project menu' });
    button.focus();
    fireEvent.keyDown(button, { key: 'ArrowDown' });
    const items = screen.getAllByRole('menuitem');
    expect(items[0]).toHaveFocus();
    fireEvent.keyDown(items[0]!, { key: 'ArrowDown' });
    expect(items[1]).toHaveFocus();
    fireEvent.keyDown(items[1]!, { key: 'End' });
    expect(items[items.length - 1]).toHaveFocus();
    fireEvent.keyDown(items[items.length - 1]!, { key: 'ArrowDown' });
    expect(items[0]).toHaveFocus();   // round to the first
    fireEvent.keyDown(items[0]!, { key: 'Escape' });
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(button).toHaveFocus();
  });

  it('a click elsewhere closes it', async () => {
    await openWorkspace();
    fireEvent.click(screen.getByRole('button', { name: 'Project menu' }));
    expect(screen.getByRole('menu')).toBeInTheDocument();
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });
});

describe('the teacher (2026-12-09): a .mlab double-clicked opens in MicroLab', () => {
  const blink = { ok: true as const, path: '/u/Blink.mlab', name: 'Blink', doc: newProject('microbit-v2') };

  it('MicroLab started by it: the project is open, not the Start page', async () => {
    const api = sharedApi({ openPath: vi.fn(async () => blink) });
    api.app.takeOpenFile = vi.fn(async (): Promise<string | null> => '/u/Blink.mlab');
    render(<App api={api} width={1440} />);
    expect(await within(await screen.findByRole('group', { name: 'Project' })).findByText('Blink')).toBeInTheDocument();
    expect(api.project.openPath).toHaveBeenCalledWith('/u/Blink.mlab');
    expect(screen.queryByRole('heading', { name: 'Start something new' })).not.toBeInTheDocument();
  });

  it('MicroLab already open: told one is waiting, it opens it; a file that can\'t be opened says why', async () => {
    let waiting: string | null = null;
    let tell = () => {};
    const api = sharedApi({ openPath: vi.fn(async (path: string) => (path === '/u/Blink.mlab' ? blink : { ok: false as const, message: '“Gone.mlab” isn\'t there any more.' })) });
    api.app.takeOpenFile = vi.fn(async () => { const p = waiting; waiting = null; return p; });
    api.app.onOpenFile = vi.fn((h: () => void) => { tell = h; return () => {}; });
    render(<App api={api} width={1440} />);
    await newProjectFromStart('New Pico W project');
    waiting = '/u/Gone.mlab';
    await act(async () => tell());
    expect(await screen.findByText('“Gone.mlab” isn\'t there any more.')).toBeInTheDocument();
    waiting = '/u/Blink.mlab';
    await act(async () => tell());
    expect(await within(projectBar()).findByText('Blink')).toBeInTheDocument();
    expect(projectBar()).toHaveTextContent('BBC micro:bit V2');
  });
});
