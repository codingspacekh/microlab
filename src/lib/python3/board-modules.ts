/**
 * M15 (F-127, screen 39c): does a file use the micro:bit? Python 3 on the computer has none of MicroPython's
 * micro:bit modules, so a file that imports one can't be set to run with Python 3. Only the file's own lines are
 * read — a module named in a comment or a string doesn't count; one imported by a file it imports is found when it
 * runs (There's no micro:bit in Python 3).
 */
export const BOARD_MODULES: readonly string[] = [
  'microbit', 'machine', 'radio', 'neopixel', 'music', 'speech', 'audio', 'power', 'log', 'micropython', 'utime',
];

export interface BoardUse {
  /** The line, counted from 1. */
  line: number;
  module: string;
  /** The line as written, trimmed. */
  text: string;
}

/** The first line that imports a micro:bit module, or null. */
export function usesTheBoard(text: string): BoardUse | null {
  const lines = text.split(/\r?\n/);
  const code = codeOnly(lines);
  for (let i = 0; i < code.length; i++) {
    for (const statement of code[i]!.split(';')) {
      const module = imported(statement).find((m) => BOARD_MODULES.includes(m));
      if (module) return { line: i + 1, module, text: lines[i]!.trim() };
    }
  }
  return null;
}

/** The top-level modules a statement imports: `import a, b.c as d` → a, b; `from e.f import g` → e. */
function imported(statement: string): string[] {
  const from = /^\s*from\s+([A-Za-z_][\w.]*)\s+import\b/.exec(statement);
  if (from) return [from[1]!.split('.')[0]!];
  const imp = /^\s*import\s+(.+)$/.exec(statement);
  if (!imp) return [];
  return imp[1]!.split(',').map((m) => m.trim().split(/\s+as\s+/)[0]!.split('.')[0]!.trim()).filter(Boolean);
}

/** Each line with its comments and the insides of its strings blanked out (strings may run over lines: '''…'''). */
function codeOnly(lines: string[]): string[] {
  let open: string | null = null;   // the quote of a string still open at a line's end: ''' or """
  return lines.map((line) => {
    let out = '';
    for (let i = 0; i < line.length;) {
      if (open) {
        if (line.startsWith(open, i)) { out += ' '.repeat(open.length); i += open.length; open = null; }
        else if (line[i] === '\\' && open.length === 1) { out += '  '; i += 2; }
        else { out += ' '; i++; }
        continue;
      }
      const c = line[i]!;
      if (c === '#') break;
      if (c === '"' || c === "'") {
        open = line.startsWith(c.repeat(3), i) ? c.repeat(3) : c;
        out += ' '.repeat(open.length);
        i += open.length;
        continue;
      }
      out += c;
      i++;
    }
    if (open && open.length === 1) open = null;   // a one-quote string ends with its line
    return out;
  });
}
