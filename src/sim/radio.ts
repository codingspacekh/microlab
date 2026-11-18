/**
 * The micro:bit's radio between the window and a run (M7; M14, F-126: two micro:bits). A message comes in through
 * the run's input slots, as the window can't post to a worker that is busy or asleep: a ring of RADIO_RING messages,
 * each its bytes (up to RADIO_MAX), how many, and the channel and group it was sent on (RADIO_ANY: heard on any —
 * the micro:bit card's own message); 'radio:seq' counts the messages written, and is written last.
 */
export const RADIO_RING = 4;
/** The most bytes a message carries between two runs (modradio.c allows 251 with config(length=…); 32 is usual). */
export const RADIO_MAX = 64;
/** The channel and group of a message heard on any: the card's "from another micro:bit". */
export const RADIO_ANY = -1;
/** modradio.c's header before a string sent with send(). */
export const STRING_HEADER = '010001';
/** The bytes of text in a message of the usual length (32 bytes, the header's 3 first). */
export const TEXT_BYTES = 29;

export const RADIO_SLOTS = ['radio:seq', ...Array.from({ length: RADIO_RING }, (_, k) => [
  `radio:${k}:len`, `radio:${k}:ch`, `radio:${k}:grp`, ...Array.from({ length: RADIO_MAX }, (_, i) => `radio:${k}:${i}`),
]).flat()];

/** A message on the air: its bytes as hex, and the channel and group it went on. */
export interface Air { hex: string; channel: number; group: number }
/** A micro:bit's radio settings, told as they change (M14: the window says who heard a message, or why not). */
export interface RadioSettings { on: boolean; channel: number; group: number }

/** The window: writes a message into a run's ring ('radio:seq' last). */
export function writeRadio(set: (name: string, value: number) => void, value: (name: string) => number, m: Air): void {
  const before = value('radio:seq');
  const seq = (Number.isNaN(before) ? 0 : before) + 1;
  const k = (seq - 1) % RADIO_RING;
  const bytes = hexBytes(m.hex).slice(0, RADIO_MAX);
  bytes.forEach((b, i) => set(`radio:${k}:${i}`, b));
  set(`radio:${k}:len`, bytes.length);
  set(`radio:${k}:ch`, m.channel);
  set(`radio:${k}:grp`, m.group);
  set('radio:seq', seq);
}

/** The run: the messages written since `heard` (the oldest lost when more than the ring came), and the new count. */
export function readRadio(value: (name: string) => number, heard: number): { seq: number; messages: Air[] } {
  const seq = value('radio:seq');
  if (Number.isNaN(seq) || seq <= heard) return { seq: heard, messages: [] };
  const messages: Air[] = [];
  for (let s = Math.max(heard + 1, seq - RADIO_RING + 1); s <= seq; s++) {
    const k = (s - 1) % RADIO_RING;
    const n = Math.max(0, Math.min(RADIO_MAX, value(`radio:${k}:len`) || 0));
    const bytes = Array.from({ length: n }, (_, i) => value(`radio:${k}:${i}`) & 0xff);
    messages.push({ hex: bytes.map(hexByte).join(''), channel: value(`radio:${k}:ch`), group: value(`radio:${k}:grp`) });
  }
  return { seq, messages };
}

/** The card's message as send() would send it: the header, then the text cut at a whole letter to fit `room` bytes
 *  (a letter is never cut in two: receive() would stop with a UnicodeError). */
export function textMessage(text: string, room = TEXT_BYTES): string {
  const enc = new TextEncoder();
  let bytes: number[] = [];
  for (const ch of text) {
    const b = [...enc.encode(ch)];
    if (bytes.length + b.length > room) break;
    bytes = bytes.concat(b);
  }
  return STRING_HEADER + bytes.map(hexByte).join('');
}

/** Whether a micro:bit with these settings hears a message (M14): on, and the same channel and group. */
export function hears(r: RadioSettings, m: Pick<Air, 'channel' | 'group'>): boolean {
  if (!r.on) return false;
  return (m.channel === RADIO_ANY || m.channel === r.channel) && (m.group === RADIO_ANY || m.group === r.group);
}

export const hexBytes = (hex: string): number[] => (hex.match(/../g) ?? []).map((b) => parseInt(b, 16));
const hexByte = (b: number) => b.toString(16).padStart(2, '0');
