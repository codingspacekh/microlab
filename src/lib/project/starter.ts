import { isBoardId, type BoardId } from '../boards';
import type { ProjectDoc } from './format';

/**
 * A new project (F-01): the chosen board alone (M6.8: a breadboard comes from the parts panel), nothing else placed, and a starter main.py that
 * runs as it is and shows something on the board itself — the display, or the board's own LED. A micro:bit is out of
 * its GPIO board (M6.9, screen 24), as a student first holds it; the GPIO board comes from the parts panel.
 */
const STARTERS: Record<BoardId, string> = {
  'microbit-v2': `from microbit import *

# Runs when you press Run. Change it, or start again!
while True:
    display.show(Image.HEART)
    sleep(500)
    display.clear()
    sleep(500)
`,
  'pico-w': `from machine import Pin
import time

# The Pico W's own LED. Change it, or start again!
led = Pin("LED", Pin.OUT)

while True:
    led.toggle()
    time.sleep(0.5)
`,
  'esp32-devkit-v1': esp32(),
  'esp32-devkit-v1-ext': esp32(),
};

function esp32() {
  return `from machine import Pin
import time

# The ESP32's own blue LED is on pin 2. Change it, or start again!
led = Pin(2, Pin.OUT)

while True:
    led.value(not led.value())
    time.sleep(0.5)
`;
}

/** micro:bit 2's program (M14, F-126, screen 38b): made when it is added, a short program that listens, on the
 *  group micro:bit 1's program would choose first. */
export const MICROBIT2_FILE = 'microbit2.py';
export const MICROBIT2_STARTER = `# micro:bit 2's own program: it listens for micro:bit 1
from microbit import *
import radio

radio.config(group=1)
radio.on()

while True:
    message = radio.receive()
    if message:
        display.scroll(message)
    sleep(20)
`;

export function newProject(board: BoardId): ProjectDoc {
  if (!isBoardId(board)) throw new Error(`there is no board "${String(board)}"`);
  return {
    project: { format: 1, title: 'Untitled project', board, ...(board === 'microbit-v2' ? { gpioBoard: false } : {}), breadboards: [], parts: [], wires: [] },
    files: { 'main.py': STARTERS[board] },
  };
}
