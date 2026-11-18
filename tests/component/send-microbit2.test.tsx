import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { parseUname, type SendResult } from '@lib/repl';
import { MICROBIT2_STARTER } from '@lib/project';
import type { Detection, FoundBoard } from '@lib/usb';
import { App } from '../../src/renderer/app/App';
import { fakeApi } from './fake-api';
import { newProjectFromStart } from './new-project';

/** M14.6 (F-126, screen 38b): Send to board's menu sends micro:bit 2's program to the real micro:bit plugged in, as
 *  its main.py — a class with one USB port sends one program, plugs in the other micro:bit, and sends the other. */
const MB: FoundBoard = { id: '9906', kind: 'microbit', port: '/dev/cu.usbmodem14202', usb: '0d28:0204' };
const U = parseUname("(sysname='microbit', nodename='microbit', release='2.1.2', version='micro:bit v2.1.2+0697c6d on 2023-10-30; MicroPython v1.18 on 2023-10-30', machine='micro:bit with nRF52833')")!;
const ready: Detection = { boards: [MB], drives: [], checks: { 9906: { state: 'micropython', uname: U } } };

async function setup(withSecond = true) {
  const api = fakeApi();
  api.boards.get = vi.fn(async () => ready);
  api.boards.send = vi.fn(async (): Promise<SendResult> => ({ ok: true, board: 'micro:bit', sent: [{ path: 'main.py', size: 200 }], same: [], kept: [] }));
  render(<App api={api} width={1440} />);
  await newProjectFromStart('New micro:bit project');
  if (withSecond) {
    fireEvent.click(screen.getByRole('button', { name: 'Parts' }));
    fireEvent.click(within(screen.getByRole('group', { name: 'micro:bit' })).getByRole('button', { name: /^Another micro:bit/ }));
  }
  await waitFor(() => expect(screen.getByRole('button', { name: 'Send to board' })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: 'More ways to send' }));
  return api;
}

describe('M14.6 Send to board with two micro:bits', () => {
  it('the menu sends micro:bit 2\'s program as main.py: its dialog says so, and the board gets it as main.py', async () => {
    const api = await setup();
    fireEvent.click(screen.getByRole('menuitem', { name: /Send microbit2\.py as main\.py — micro:bit 2/ }));
    const dialog = screen.getByRole('dialog', { name: 'Send microbit2.py to a real micro:bit' });
    expect(within(dialog).getAllByRole('row')[1]).toHaveTextContent(/^microbit2\.py\/main\.py/);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Send and run' }));
    await waitFor(() => expect(api.boards.send).toHaveBeenCalled());
    const files = vi.mocked(api.boards.send).mock.calls[0]![1];
    expect(files['main.py']).toBe(MICROBIT2_STARTER);
  });

  it('micro:bit 1\'s program as it is, from the same menu', async () => {
    const api = await setup();
    fireEvent.click(screen.getByRole('menuitem', { name: /Send main\.py — micro:bit 1/ }));
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Send to a real board' })).getByRole('button', { name: 'Send and run' }));
    await waitFor(() => expect(api.boards.send).toHaveBeenCalled());
    expect(vi.mocked(api.boards.send).mock.calls[0]![1]['main.py']).not.toBe(MICROBIT2_STARTER);
  });

  it('without micro:bit 2 the menu is as before', async () => {
    await setup(false);
    expect(screen.queryByRole('menuitem', { name: /micro:bit 2/ })).toBeNull();
    expect(screen.getByRole('menuitem', { name: /Send to board and run/ })).toBeInTheDocument();
  });
});
