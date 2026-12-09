import { describe, expect, it, vi } from 'vitest';
import { mlabIn, OpenWaiting } from '../../../src/main/open-file';

/** The teacher (2026-12-09): a .mlab double-clicked opens in MicroLab. */
describe('the .mlab on the command line (Windows)', () => {
  const there = (...paths: string[]) => (p: string) => paths.includes(p);

  it('is found after the program, whatever its case', () => {
    expect(mlabIn(['C:\\MicroLab\\MicroLab.exe', 'C:\\Users\\s\\Blink.mlab'], there('C:\\Users\\s\\Blink.mlab'))).toBe('C:\\Users\\s\\Blink.mlab');
    expect(mlabIn(['MicroLab.exe', 'D:\\BLINK.MLAB'], there('D:\\BLINK.MLAB'))).toBe('D:\\BLINK.MLAB');
  });

  it('is none when MicroLab is just started, a switch looks like one, or the file is not there', () => {
    expect(mlabIn(['MicroLab.exe'], there())).toBeNull();
    expect(mlabIn(['electron', 'out/main/index.js'], there('out/main/index.js'))).toBeNull();
    expect(mlabIn(['MicroLab.exe', '--x=a.mlab'], there('--x=a.mlab'))).toBeNull();
    expect(mlabIn(['MicroLab.exe', 'C:\\gone.mlab'], there())).toBeNull();
    // the program itself is never taken for the file
    expect(mlabIn(['a.mlab'], there('a.mlab'))).toBeNull();
  });
});

describe('the file waiting for the window', () => {
  it('tells the window, which takes it once', () => {
    const tell = vi.fn();
    const w = new OpenWaiting(tell);
    expect(w.take()).toBeNull();
    w.offer('/u/Blink.mlab');
    expect(tell).toHaveBeenCalledTimes(1);
    expect(w.take()).toBe('/u/Blink.mlab');
    expect(w.take()).toBeNull();
  });

  it('a second file before the first was taken is the one opened; nothing offered tells nobody', () => {
    const tell = vi.fn();
    const w = new OpenWaiting(tell);
    w.offer(null);
    expect(tell).not.toHaveBeenCalled();
    w.offer('/u/A.mlab');
    w.offer('/u/B.mlab');
    expect(w.take()).toBe('/u/B.mlab');
  });
});
