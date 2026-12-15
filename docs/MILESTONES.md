# MicroLab — Milestones & TDD Workflow

How MicroLab is built, **in what order**, and **how each part is proven to work** before the next one starts.

- Requirements (F-30, N-01, Q15…): [`01-analysis-and-requirements.md`](01-analysis-and-requirements.md)
- System design (processes, engine, board layer, file format): [`02-architecture.md`](02-architecture.md)
- UI prototype: [`../design/screens/index.html`](../design/screens/index.html)

*Revision 22 (2026-12-16): **v1.3.1** — M16 released, the number the teacher's (*"set version 1.3.1 instead"*); CI green on Windows and both Macs; the teacher's try on the computers not reported before it.*

*Revision 21 (2026-12-16): **M16 Half the screen, and Recent** (requirements Rev 21, F-128, N-13, Q48–Q49), the teacher's two fixes after 1.3.0: a project taken off the Recent list, or the whole list cleared — the list only; MicroLab's window from 900 × 600, to sit beside a browser on half a 1920 × 1080 screen. Design 40, 41, 41b approved the same day.*

*Revision 20 (2026-12-15): **v1.3.0** — M15 released. The teacher tried it on a Mac (*"all seemed to be good"*) and asked that the micro:bit fold away for a file that runs with Python 3, since it isn't used — built the same day. The Windows lesson of the gate was left as it is (the teacher: *"just leave it like this"*); CI green on Windows and both Macs.*

*Revision 19 (2026-12-09): **M15 Run with Python 3 in a micro:bit project** (requirements Rev 20, F-127), the teacher's request: a `.py` file of a micro:bit project can run with MicroLab's Python 3; design 39, 39b, 39c; the teacher's answers — micro:bit projects only (Q43), chosen once per file (Q44), a file it writes not kept (Q45), the Python 3 screen's libraries (Q46), allowed in exams (Q47). Its version number is chosen when it is built.*

*Revision 18 (2026-12-09): **v1.2.0** — M14 with three fixes the teacher asked for the same day: a `.mlab` double-clicked opens in MicroLab (the installers register it), *Show the project in Finder / Explorer* in a board project's menu, and no ligatures in code (`>=` stays two characters). M14's gate passed (the teacher: *"Passed, ship M14"*). M13 is no longer `v1.2.0`: its number is chosen when it is built.*

*Revision 17 (2026-11-18): **M14 Two micro:bits by radio** (requirements Rev 19, F-126), the teacher's request: a micro:bit project can have a second micro:bit with its own program, the two talking by radio; design 38, 38b approved (*"okay approved"*); its questions unanswered — the defaults: micro:bit 2 alone (no wires or parts), two micro:bits at most, its file `microbit2.py`.*

*Revision 16 (2026-11-10): **the classroom trial done** — *"i already tested it worked fine"* — with one request, built before v1.0.0 as slice **11.8 Run on** (requirements Rev 18, F-125; design 37–37c approved: *"all good"*); tried on a real board by the teacher: *"both worked perfectly"*.*

*Revision 15 (2026-11-10): the teacher may set up Resend later — M13's step **2b** (the request form on codingspacekh.dev) is **optional**: without it *Send request* fails and MicroLab offers the request by hand (Copy, *Open in my email app*), which reaches codingspacekh@gmail.com all the same; the gate tests whichever route is live. The form can be added at any time after, with no MicroLab update (`requestUrl` is already in the build).*

*Revision 14 (2026-11-10): **M13 Teacher mode and exams** (requirements Rev 15–17): verified teachers make signed exam files; a student in an exam is kept inside their own exam, full screen, until they hand in (F-110–F-124); design 35–36d approved (*"it's all fine"*). Built **after v1.0.0** (Q28); architecture §2.12.*

*Revision 13 (2026-11-09): **M11 begins** (requirements Rev 13), with the app icon, About MicroLab and updates as in the gradebook and OneEditor (F-107–F-109); design 32, 33, 34, 34b.*

*Revision 12 (2026-11-09): **M12 slice 7** (requirements Rev 12, the teacher's trial): panels hidden and shown, the Python logo on `.py` files, the theme on the whole Python screen, five code fonts, the app's size in the status bar (F-102–F-106); turtle's and tkinter's completions with their brackets; design 31b updated, 31g, 31h new.*

*Revision 11 (2026-11-09): **M12 slice 6** (requirements Rev 11, the teacher after trying M12): projects as folders with their tree, New project asking its name and place first (Python and boards), the shell below or beside and resizable, brackets and quotes in pairs (F-98–F-101); design 31, 31b updated, 31e, 31f new — before M12's gate.*

*Revision 10 (2026-11-09): **M12 Python 3** (requirements Rev 10), built **before M11**: a Python 3 screen with an editor for `.py` files and a shell, real CPython 3.13 shipped inside MicroLab, turtle and tkinter, libraries from PyPI (F-90–F-97). M8 Learn waits until after the pilot (its design approved).*

*Revision 9 (2026-11-09): **M8 Learn rewritten** (requirements Rev 9): Learn is about the components, for students of 10–13 — what each part is, a picture to play with that shows how it works inside, the idea behind it, its specifications, its legs, how to connect it and its mistakes — with **no code and no particular board**; board pages about the board as a component; ideas pages and the glossary. The **Examples tab is taken out** (F-04, F-25 leave M8). Slice 1 is the Basics group.*

*Revision 5 (2026-11-06): **Real boards next.** The teacher has a micro:bit V2 and a Pico W at hand: **M10 (Real boards) is built right after M4**, before M5–M9 (the milestones keep their numbers). Its step 0 — prototype screens 13–16 — is drawn and waiting for approval. The golden recordings deferred in M2 were made on both boards (docs/acceptance/M2.md 26–31).*

*Revision 4 (2026-11-06): **Build like Tinkercad, earlier** — the teacher asked for Tinkercad's way of placing parts, wires with bend points and part values in M4, not M5: new slice **M4.3b** takes the first part of M5.1 (delete), M5.2 (the full breadboard), M5.3 (bend points, wire colour) and M5.4 (the inspector).*

*Revision 3 (2026-11-06): **Run runs the open file**, as Thonny does (requirements Rev 7, Q19): the run's entry file in M4.5, the button's file name and its ⌄ menu with the file tree in M5.6.*

*Revision 2 (2026-11-05): renamed **MicroLab**; layout and form-control rules (N-13, N-14) in the Definition of Done, M4 and M11.*

*Revision 1 (2026-11-05): first plan, for the teacher's comments. No code is written before it is agreed.*

---

## Contents

1. [Principles](#1-principles)
2. [The TDD workflow](#2-the-tdd-workflow)
3. [Testing strategy per layer](#3-testing-strategy-per-layer)
4. [Definition of Done and milestone gates](#4-definition-of-done-and-milestone-gates)
5. [Milestone overview](#5-milestone-overview)
6. [Milestones in detail](#6-milestones-in-detail)
7. [Requirement → milestone map](#7-requirement--milestone-map)
8. [Progress tracker](#8-progress-tracker)

---

## 1. Principles

1. **The riskiest thing first.** MicroPython WebAssembly in a worker, with real `sleep`, pin calls and a
   Stop that always works (R1), is proven in a throw-away spike in M0, before anything is built on it.
2. **Build from the inside out.** The circuit engine (pure TypeScript), then the simulated boards
   (headless), then the two joined, then the UI. Each layer rests on one that is already tested.
3. **Faithful is the product (N-01, N-02).** Electrical answers are checked by hand; MicroPython output
   and error messages are checked against **real boards** (golden tests, §3.1).
4. **A thin end-to-end slice early.** By M4 a student can build *Blink* on each board and run it. Later
   milestones *add* to a working app.
5. **The examples are the acceptance suite.** Every example project has an `expect.json` and runs
   automatically on every board in every milestone from M3; in M10 the same files run on the real boards.
6. **One gate per milestone.** A milestone is finished only when its **exit gate** passes (§4). The next
   one does not start before that.
7. **Design before UI.** A screen is built only after its prototype screen is approved. Screens not in the
   approved prototype (Board files, the board chip, the connection helper) are designed at the start of M10.
8. **Small, always green.** Slices of an hour or two. `main` always passes `npm run check`.

## 2. The TDD workflow

### 2.1 The cycle

```
        ┌──────────────┐
        │ 1. RED       │  Write ONE small test for the next behaviour. Run it. It must fail
        │              │  (and fail for the right reason).
        └──────┬───────┘
               ▼
        ┌──────────────┐
        │ 2. GREEN     │  Write the simplest code that makes it pass. Run ALL tests.
        └──────┬───────┘
               ▼
        ┌──────────────┐
        │ 3. REFACTOR  │  Clean up names, duplication, structure. Tests stay green.
        └──────┬───────┘  Commit.
               └──────────► next test
```

### 2.2 Double-loop TDD (feature level)

```
OUTER LOOP — acceptance test (slow, few)
  "Blink on the Pico W: with GP15 → 220 Ω → red LED → GND, the LED is lit for 0.5 s and dark for 0.5 s,
   four times in 4 simulated seconds, and the console prints nothing unexpected"
  ── written FIRST (examples/blink/expect.json), fails until the whole feature works ──
        │
        ▼
  INNER LOOP — unit / python / integration tests (fast, many), red → green → refactor
    • the LED, resistor and pin share one net per breadboard strip (F-12)
    • 3.3 V → 220 Ω → red LED gives 5.9 mA ± 1 % (N-02)
    • Pin(15, Pin.OUT).value(1) reaches the bridge as pin_write(15, 1) (F-31)
    • time.sleep(0.5) moves the VirtualClock by 500 ms
        │
        ▼
  outer test passes → feature done
```

### 2.3 Rules

| # | Rule |
|---|---|
| T1 | **No production code without a failing test first**, for `src/lib`, `src/sim`, `src/python`, `src/main`. |
| T2 | UI *behaviour* is test-driven (a wire dropped on empty space is not created). UI *looks* are checked against the prototype screen, not unit-tested. |
| T3 | Write a short **test list** before starting a feature: behaviours, edge cases and requirement IDs. Tick them off one by one. |
| T4 | **Every bug starts with a failing regression test** that reproduces it. |
| T5 | Test names carry the requirement ID: `describe('F-12 breadboard strips')`, `it('N-02 LED current within 1 %')`. |
| T6 | Electrical tests use **hand-worked answers** written in the test (`(3.3 − 2.0) / 220`), never numbers copied from the solver's own output. |
| T7 | Board behaviour is compared with the **real board** (golden files), not with what we think MicroPython does. |
| T8 | Keep the unit suite **under 10 seconds**. MicroPython tests are `python`; worker, file and USB tests are `integration`; browser tests are `e2e`. |
| T9 | Commit on green. Small commits, message starts with the milestone or ID: `M1 N-02: LED current from the solver`. |
| T10 | Spikes only in `spikes/`, never imported by `src/`, rewritten test-first. |

### 2.4 Worked example (N-02, LED current)

```ts
// 1. RED — tests/unit/circuit/led.test.ts
describe('N-02 LED current', () => {
  it('3.3 V → 220 Ω → red LED is (3.3 − 2.0) / 220 ≈ 5.9 mA', () => {
    const r = solve(netlist`3V3 -[220]- A; A -|>|red- GND`);
    expect(r.current('led1')).toBeCloseTo((3.3 - 2.0) / 220, 4);   // within 1 %
  });
  it('the same LED reversed carries no current', () => {
    const r = solve(netlist`3V3 -[220]- A; A -|<|red- GND`);
    expect(r.current('led1')).toBeLessThan(1e-6);
  });
});
// 2. GREEN — diode model with Newton iterations in src/lib/circuit/devices/diode.ts
// 3. REFACTOR — share the convergence loop with the LED colours, commit "M1 N-02: LED current"
```

## 3. Testing strategy per layer

| Layer | What is tested | Tools | How / target |
|---|---|---|---|
| `src/lib/circuit` | Connectivity, solver, devices, faults | Vitest `unit` | Hand-worked answers (T6), broken circuits included. **≥ 95 %** line + branch. Perf: 40 parts ≤ 1 ms |
| `src/lib/parts` | Behaviour state machines (servo, HC-SR04, SSD1306, DHT, NeoPixel …) | Vitest `unit` | Inputs → outputs, from the datasheets. ≥ 90 % |
| `src/lib/project`, `editor`, `errors`, `repl`, `usb`, `boards`, `learn` | File format and migrations, undo/redo, friendly errors, raw REPL, detection | Vitest `unit` | `FakeBoard` for the REPL, recorded port lists for detection. ≥ 90 % |
| `src/python` + `src/sim` | The board modules running in real MicroPython | Vitest `python` (MicroPython WebAssembly in Node) | Snippets → pin traces, console text, errors; **golden files from real boards** (§3.1). ≥ 85 % of the bridge |
| Worker, main process | Run control and Stop, shared buffers, files, autosave, serial | Vitest `integration` | A real worker; temp folders; `FakeBoard` over a fake port |
| `src/renderer` | Behaviour: placing, wiring, inspector, editor, console, dialogs | Vitest `component` + Testing Library | jsdom; the worker and the `ream` API replaced by fakes |
| Requirements | Every example on every board | Vitest `acceptance` | `.mlab` + `expect.json`, headless with the `VirtualClock` |
| Whole app | Key student stories | Playwright for Electron `e2e` | The built app; ~1–2 stories per UI milestone |
| Real boards | Faithfulness, USB, drivers | Manual, recorded in `docs/acceptance/M<n>.md` | M2 (golden recording), M10 (the full matrix) |

### 3.1 Fixtures

| Fixture | Made from | Used for |
|---|---|---|
| `tests/fixtures/circuits/*.ts` | Hand-drawn circuits with hand-worked answers (divider, LED, series/parallel, short, reversed LED, no resistor) | Solver and faults (M1) |
| `tests/golden/<board>/*.py` + `.out` | Snippets run on a real micro:bit V2, Pico W and ESP32 with `mpremote` (`npm run golden`), their output and errors saved | The board modules must print the same (M2, T7) |
| `library/examples/*/` + `library/parts/*/examples/` | The example projects and their `expect.json` | Acceptance from M3 |
| `tests/fixtures/projects/format-<n>.mlab` | A saved file per old format | Every old file still opens (N-09) |
| `tests/fixtures/usb/*.json` | Port lists recorded on Mac and Windows with each board, BOOTSEL, no driver, two boards | Detection and the helper (M10) |
| The design screens' circuits (`design/scenes.py`) | *Traffic lights*, *Blink*, the ESP32 distance project … | The same circuits in e2e tests, so the app matches the approved screens |

## 4. Definition of Done and milestone gates

### 4.1 Definition of Done (every feature)

- [ ] Test list written; every item has a test that went red → green.
- [ ] Requirement ID in test names and the commit message.
- [ ] `npm run check` passes (lint, type-check, unit, python, integration, component, acceptance, build).
- [ ] Coverage thresholds for the touched layer still met; perf budgets still met.
- [ ] Matches the prototype screen (if it has UI).
- [ ] Fills the window at 1280, 1440 and 1920 wide — no empty bands, nothing cut off (N-13).
- [ ] Uses only the controls from `src/renderer/ui/`; lint passes the controls rule (N-14).
- [ ] No `TODO` left in the code.

### 4.2 Milestone exit gate (all must pass)

1. ✅ All Definition-of-Done items for every feature in the milestone.
2. ✅ The milestone's **automated acceptance tests** pass (and `npm run e2e` from M4 on).
3. ✅ The milestone's **manual checks** done by the teacher, results noted in `docs/acceptance/M<n>.md`.
4. ✅ No open bugs marked *blocker*.
5. ✅ `dev` merged into `main`, tagged `v0.<n>.0`.

If a gate fails, fix forward inside the same milestone. Do **not** start the next one.

### 4.3 Branches

| Branch | Purpose |
|---|---|
| `dev` | Day-to-day work; every commit is green locally. |
| `main` | Only gate-passed milestones, merged from `dev` with `--no-ff` and tagged. |

The repository is on GitHub, public since 2026-11-09 (Q12: all rights reserved, no licence); `.github/workflows/ci.yml`
runs `npm run check` and the e2e tests there on macOS and Windows for every push to `main` or `dev`.

## 5. Milestone overview

```
M0 Foundations + MicroPython spike ─► M1 Circuit engine ─► M2 Simulated boards (headless)
        ┌──────────────────────────────────────────────────────────────┘
        ▼
M3 Code drives the circuit ─► M4 Walking skeleton ─► M5 Full editor
        ┌──────────────────────────────────────────────────────────────┘
        ▼
M6 Parts pack 1: inputs ─► M7 Parts pack 2: outputs & displays ─► M8 Learn
        ┌──────────────────────────────────────────────────────────────┘
        ▼
M9 Errors, faults & multimeter ─► M10 Real boards ─► M12 Python 3 (Rev 10) ─► M11 Hardening & v1.0
        ─► M13 Teacher mode & exams (Rev 15–17)
        └─► later phases: guided projects (Q7) · robot arena (F-70) · IoT & Wi-Fi (F-80–F-82; Rev 8: the ESP8266 and the
            JDY-31 Bluetooth modules, over UART) · Arduino (Q13)
```

| # | Milestone | Main requirements | Size | Rough part-time weeks* |
|---|---|---|---|---|
| M0 | Foundations + MicroPython spike | tooling, test layers, Electron shell, R1 | S | 1 |
| M1 | Circuit engine | §1.7, F-12 (engine), F-37 (rules), N-02, board data, Q14 perf | M | 1.5 |
| M2 | Simulated boards (headless) | F-21 (engine), F-30–F-33, F-39, N-01, N-03 | L | 3 |
| M3 | Code drives the circuit | F-31–F-33 joined to the engine, acceptance runner | M | 1.5 |
| M4 | Walking skeleton | F-01, F-02, F-10, F-13, F-20, F-22, F-23, F-60 (screens 01, 02, 03 in part) | M | 2.5 |
| M5 | Full editor | F-03, F-05, F-11–F-17, F-20, F-21 (UI) (screens 01, 02, 02b) | L | 2.5 |
| M6 | Parts pack 1: inputs & micro:bit sensors | F-34, F-35, F-36 (sound), F-54 (screens 06, 07 in part) | L | 3 |
| M7 | Parts pack 2: outputs & displays | F-33, F-34, F-36, F-54 (screens 06, 07) | L | 3 |
| M8 | Learn | *(Rev 9)* F-40–F-42, F-44, F-45, F-06 (screens 30–30e, replacing 09, 10, 11) | L | 3 |
| M9 | Errors, faults & multimeter | F-18, F-24, F-26, F-37, F-38, N-07 (screens 04, 05, 07) | M | 2 |
| M10 | Real boards | F-50–F-56, Q15, Q17, Q18, N-12 (screen 08 + new screens) | L | 2.5 |
| M12 | *(Rev 10)* Python 3 — built before M11 | F-90–F-97, Q22, Q23, R11, R12 (screens 31–31d) | L | 3 |
| M11 | Hardening & v1.0 | N-05, N-06, N-09, N-11, installers (Q11), classroom trial | M | 1.5 |
| M13 | *(Rev 14)* Teacher mode & exams — after v1.0.0 | F-110–F-124, Q24–Q39, R13–R19 (screens 35–36d); the request route in the codingspace site *(optional, Rev 15)* | M | 2 |
| M15 | *(Rev 19)* Run with Python 3 in a micro:bit project | F-127, Q43–Q47 (screens 39–39c) | M | 1 |
| M16 | *(Rev 21)* Half the screen, and Recent | F-128, N-13, Q48–Q49 (screens 40, 41, 41b) | S | 0.5 |

\* *Very rough, for one maintainer working part-time: about 27 weeks in all. Re-estimate after M2.*
*The learning content (M6–M8) is the largest piece of work (R4); it can be drafted alongside M3–M5.*

## 6. Milestones in detail

Each milestone lists: **goal · build order (TDD slices) · tests written first · exit gate.**

---

### M0 — Foundations + MicroPython spike

**Goal:** an empty but fully tested Electron project, and a measured answer to R1: can the official
MicroPython WebAssembly run student code in a worker with real `sleep`, pin calls and a reliable Stop?

**Build order**
1. `git init`, branches `dev` / `main`; electron-vite with main · preload · renderer · worker bundles;
   a placeholder window titled **MicroLab**, served from `app://` with the COOP/COEP headers.
2. Vitest projects `unit`, `python`, `integration`, `component`, `acceptance`; coverage thresholds.
3. ESLint boundary rule: `src/lib/**` imports nothing from `electron`, Node built-ins, `react` or the DOM.
4. Playwright for Electron with a smoke test; `npm run check`, `npm run e2e`, a dormant CI file.
5. **Spike** in `spikes/micropython-worker/` (not test-first, T10), measuring:
   - load time of MicroPython in a worker (window and Node);
   - `print()` reaches the window; an exception gives the line number;
   - `time.sleep(1)` takes 1 s ± 20 ms and doesn't freeze the window;
   - a registered JS module sees `Pin(15).value(1)`; a pin read gets a value from a `SharedArrayBuffer`
     written by the window **while** Python sleeps;
   - Stop ends `while True: pass` in ≤ 0.5 s: by a poll hook (needs our own build?) or by ending the worker;
   - files written to its file system: `import mylib` from `lib/` works;
   - `self.crossOriginIsolated` is true in the packaged app on macOS and Windows.

**Tests first**
- Boundary rule: a file in `src/lib/` importing `electron` fails lint; the same import in `src/main/` passes.
- Component: the placeholder renders "MicroLab".
- E2E smoke: the built app opens its window with that title.

**Exit gate**
- `npm run check` and `npm run e2e` green.
- `docs/acceptance/M0.md` holds the spike's numbers and the decision: **npm build or our own build**, and how
  Stop works. If R1 fails, the fallback (MicroPython in a separate process) is planned before M2.
- Manual: the teacher opens the placeholder app.

---

### M1 — Circuit engine (pure TypeScript)

**Goal:** a breadboard circuit becomes nets, voltages, currents and faults, with hand-checked answers
(N-02) and no UI.

**Build order (TDD slices)**
1. Board data for the three boards (`board.json`: pins, positions, functions, limits, pull resistors,
   pin output resistance), checked by a Zod schema; pin queries ("pins with ADC").
2. `npm run art`: `design/svgparts.py` → `art.svg` and pin positions for the boards and the first parts.
3. Breadboard model (half, full): strips of five, power rails; `toNetlist()` with union–find (F-12).
4. Linear devices and the MNA solver: resistor, supply, pin driver (HIGH / LOW / high-impedance with
   pull-up / pull-down).
5. Diode and LED (five colours, forward voltages), Newton iterations.
6. Switch, push button, potentiometer, LDR as resistances that inputs can change.
7. Fault rules: over-current (part, pin, board total), short, over-voltage on a pin, floating input,
   servo on 3V3 (§1.3).
8. Perf test (Q14): a 40-part circuit solves in ≤ 1 ms.

**Tests first**
- Divider: 3.3 V, 10 k + 10 k → **1.65 V**; LED: 3.3 V → 220 Ω → red → **5.9 mA ± 1 %**; series and parallel.
- 3V3 wired to GND → *short*; LED straight on a HIGH pin → over-current with the number shown on screen 04.
- A reversed LED carries no current; an input pin on a net with nothing driving it → *floating*.
- Every pin in each `board.json` equals a hand-typed table from the official pinout.

**Exit gate**
- `src/lib/circuit` ≥ 95 % coverage; perf ≤ 1 ms on the teacher's slowest laptop.
- Manual: the teacher checks the three printed pin tables against the boards.

---

### M2 — Simulated boards (headless)

**Goal:** each board's MicroPython API runs in real MicroPython, in Node and in the worker, and behaves
like the real board — same results, same errors (N-01).

**Build order**
1. The sim core without a worker: load MicroPython, write the project's files into its file system,
   run `boot.py` then `main.py`, collect the console, report errors with file and line (F-21, F-30).
2. `Clock`: `RealClock` and `VirtualClock`; `time.sleep*`, `ticks_*` (F-39).
3. The `_ream` bridge and `python/common`: `machine.Pin` (modes, `value`, `on/off/toggle`, pulls, `irq`).
4. **Pico W** (`python/rp2`): `Pin("LED")`, `ADC` on GP26–28 and ADC 4, `PWM` (`freq`, `duty_u16`), `Timer`.
5. **ESP32** (`python/esp32`): input-only GPIO 34–39, `ADC` with `atten` / `width`, `PWM` (`duty`,
   `duty_u16`), `DAC`, `TouchPad`.
6. **micro:bit** (`python/microbit`): `pin0`–`pin20` (`read/write_digital`, `read/write_analog`,
   `is_touched`), `button_a/b`, `display` and `Image`, `accelerometer`, `music`, `sleep`,
   `running_time`, `temperature`; a flat file system (§1.12).
7. Bus APIs: `I2C`, `SPI`, `UART`, `bitstream`, `time_pulse_us` reach the bridge; with nothing answering
   they fail as on the real board (`ENODEV`, timeouts).
8. The worker wrapper: shared *control* and *inputs* buffers; Stop (N-03).
9. Golden outputs: about 20 snippets per board recorded from the real boards (`npm run golden`).

**Tests first**
- Per board: a snippet's pin trace (`[t, pin, value]`) equals the expected one.
- `Pin(34, Pin.OUT)` on the ESP32, `ADC(Pin(5))` on the Pico, `pin3.read_analog()` while the micro:bit
  display is on: the real board's error text.
- `time.sleep(1)` moves the `VirtualClock` by 1000 ms; Stop ends `while True: pass` in ≤ 0.5 s (integration).
- `import ssd1306` from `lib/` works on the Pico; `os.listdir()` on the micro:bit is flat.
- Every golden snippet prints exactly what the real board printed.

**Exit gate**
- `python` and `integration` green; ≥ 85 % of `src/sim` + `src/python`.
- Manual: golden recordings made on the three real boards and noted in `docs/acceptance/M2.md`.

---

### M3 — Code drives the circuit

**Goal:** the engine runs inside the worker; pin writes drive the circuit and pin reads come from it.
Proven without any UI.

**Build order**
1. Engine in the worker: `pin_write` → solve; `pin_read` / `adc_read` → solved voltage (pull-ups, buttons,
   knobs behave as real).
2. Inputs from the shared buffer wake a sleeping program; IRQs on edges run through `micropython.schedule`.
3. PWM by average (LED brightness, motor speed); pulse width kept for servos (§1.7).
4. Part states out to the window, batched to ≤ 60 per second.
5. Faults stop the run with their message.
6. The acceptance runner: every `.mlab` + `expect.json` on every board, headless, `VirtualClock`.
7. The first examples: *Blink*, *Button + pull-up*, *Potentiometer dimmer* for all three boards.

**Tests first**
- The nine example runs above pass their `expect.json`.
- An IRQ counter counts three simulated presses.
- *Blink* with the resistor removed: the run stops with the over-current fault.
- Run speed: a tight `led.toggle()` loop on the *Blink* circuit does ≥ 10 000 pin writes per second.

**Exit gate**
- Acceptance suite green (9 runs); perf budgets met.

---

### M4 — Walking skeleton (first usable app)

**Goal:** the real app, end to end: pick a board, place a few parts, wire them, write code, run it, save it.

**Build order**
1. Design tokens from `design/src/styles.css`; the shell: top bar (Workspace · Learn · Examples), status bar;
   panels with proportional widths and draggable dividers (N-13).
1b. The form-control kit in `src/renderer/ui/` — every control on screen 12b, every state, keyboard use (N-14).
2. Start screen (01, minimal): new project from a board (F-01), open a `.mlab`.
3. Workspace: board, half breadboard, resistor, LED, push button, potentiometer from the library art;
   drag from the parts panel (F-10), move (F-11), wires from pin to pin (F-13, basic).
3b. *(Rev 4)* Build like Tinkercad: a part is dragged from the panel, or clicked and then placed with a click
   (Esc cancels; from the keyboard: Enter picks it up, arrows move it hole by hole, Enter places it); wires with
   **bend points** — click a pin or hole, click on the canvas for each bend (snapped to the hole grid), click a pin or
   hole to end it (Backspace takes the last bend back, Esc cancels); a drag from point to point is still a straight
   wire. Select a part, a wire or the breadboard: the **inspector** (screen 02b) sets the resistor's value (E12
   stepper, quick values, colour bands), the LED's colour, the potentiometer's value, the wire's colour and the
   breadboard's size (half / full; shrinking is refused while parts use columns 31–63). **Delete** removes the
   selected part or wire (F-11, F-12, F-13, F-14).
4. Editor: CodeMirror, Python, one `main.py` (F-20, basic).
5. Run / Stop / Restart, console with `print()` (F-22, F-23); the LED glows, the button can be pressed (03).
   *(Rev 3)* The run takes an **entry file** (the open file; `main.py` while a project has only that) and runs it
   as `__main__`; `boot.py` first on the Pico W and ESP32 only — the micro:bit has none (Q19).
6. Save / open `.mlab` format 1 (F-02); a teacher's starter file is just a saved project (F-60).

**Tests first**
- Lint: a `<select>` or `<input type="color">` outside `src/renderer/ui/` fails the controls rule.
- Component: each control in the kit — Select opens with Enter, arrows move, Esc closes; Stepper − / + step
  through E12 values; a disabled control can't be changed.
- E2E: at 1280 × 720, 1440 × 900 and 1920 × 1080 the panels fill the window with no horizontal scroll; a
  divider dragged to a new width is still there after a restart.
- Component: a part dropped on the breadboard snaps to holes; a wire dropped on empty space is not created.
- *(Rev 4)* Component: a part clicked then placed with a click; by keyboard; a wire with two bends; the
  inspector changes a resistor's value, an LED's colour, a wire's colour and the breadboard's size; Delete.
- Unit: save → open gives the same project.
- Python: a run with entry `led_test.py` runs it as `__main__` (not `main.py`), and it can import another
  project file; `boot.py` runs first on the Pico W and ESP32, never on the micro:bit (Q19).
- E2E: build *Blink* on the Pico W from a new project, run it, the LED blinks; the same on micro:bit and ESP32.

**Exit gate**
- E2E green.
- Manual: the teacher builds *Blink* by hand on all three boards.

---

### M5 — Full editor

**Goal:** building and coding as on screens 01, 02 and 02b.

**Build order**
1. Rotate, duplicate, select several (F-11; delete came in M4.3b); undo / redo for every command (F-16).
2. Zoom, pan, fit (F-17); hovering a hole lights its strip (F-12); the full breadboard came in M4.3b.
3. Moving and deleting a wire's bend points (F-13; making them and wire colours came in M4.3b); pin hover card (F-15, screen 02).
4. The inspector for every part of M6 / M7 and the "Joins" line (F-14, screen 02b; the resistor, LED, potentiometer, wire and breadboard came in M4.3b).
5. Autocomplete from each board's modules, with a short explanation (F-20, screen 02b).
6. File tree: add / rename / delete files, `lib/`, the micro:bit's flat list and size warning (F-21).
   *(Rev 3)* Run runs the file open in the editor: the button names it (*▶ Run led_test.py*); its ⌄ menu has
   *Run main.py (as when the board is switched on)*; a non-Python file runs the last Python file run, or `main.py` (F-22, Q19).
7. Autosave and crash recovery (F-03); recent projects and the full Start screen (F-05, screen 01).

**Tests first**
- Every command: do then undo gives back the same project (one test over all commands).
- Autocomplete on the Pico shows `machine.Pin(id, mode=-1, pull=-1, …)`; the micro:bit shows `pin0…`.
- Making a folder in a micro:bit project is refused with a message.
- Component: with `led_test.py` open, Run says *Run led_test.py* and starts it; *Run main.py* from its menu
  starts `main.py`; with `index.html` open, Run runs the last Python file run (Q19).
- E2E: the app is killed while editing; on restart the project is offered back.

**Exit gate**
- E2E per screen 01, 02, 02b; the teacher compares the app with the prototype.

---

### M6 — Parts pack 1: inputs and the micro:bit's sensors

**Goal:** every input part in §1.4, each with its behaviour, controls while running, examples on all three
boards and the library-pack file it needs.

**Build order** (one part per slice: behaviour → example + `expect.json` per board → control → art)
1. Slide switch, LDR (light slider), RGB LED, battery packs, the micro:bit GPIO board (its pins and art are in since M1; here: its 5V switch and USB).
2. Active and passive buzzer with sound (Web Audio) (F-36).
3. PIR (a *motion* button), IR line sensor, soil moisture, TMP36 / LM35 (temperature slider).
4. DHT11 / DHT22 (the `dht` module), HC-SR04 (`time_pulse_us`, distance slider, screen 07), MPU6050 (S).
5. *(Rev 8)* The SunFounder Universal Maker Sensor Kit's inputs, on common modules (requirements §1.4, Rev 8):
   a. modules with a digital and/or analog output — button, photoresistor and potentiometer modules; touch (TTP223),
      vibration (SW-420), IR obstacle avoidance, Hall, flame, raindrop, water level, gas/smoke (MQ-2, its heater's
      current); joystick (two axes and a button), rotary encoder (quadrature), IR speed sensor (pulses);
   b. chips: PCF8591 (I²C ADC/DAC), BMP280 (I²C, its compensation), DS18B20 (`onewire`, `ds18x20`), DS1302 (three
      pins followed edge by edge), VL53L0X and MAX30102 (I²C; the hardest — last); a design screen before the UI.
6. micro:bit buttons A/B, touch logo, tilt / shake, temperature, light level (screen 06) (F-35).
7. Library pack files for these parts, with licences (F-54).

**Tests first**
- Each behaviour against its datasheet (HC-SR04: 58 µs per cm; DHT22: the bytes and checksum).
- Each part's examples pass on every board.

**Exit gate**
- Acceptance suite green; manual: the teacher tries every new part in the app.

---

### M7 — Parts pack 2: outputs and displays

**Goal:** every actuator and display in §1.4, the full bus support (F-34) and the micro:bit's display and music.

**Build order**
1. SG90 servo (pulse width → angle, the arm turns over time); DC motor with L298N / L9110S; relay (S);
   28BYJ-48 + ULN2003 (S); *(Rev 8, SunFounder's kit)* TT motor, centrifugal pump (through the relay or the driver),
   RGB LED, passive buzzer and traffic light modules, the breadboard power supply module (3.3 / 5 V).
2. SSD1306 OLED (I²C, screen 07) and its library-pack driver; 16×2 LCD over I²C; 7-segment digit; *(the teacher,
   2026-11-08)* the TM1637 4-digit display and the MAX7219 8×8 dot matrix, with their drivers.
3. WS2812 NeoPixel strip and ring (`neopixel`, `bitstream`).
4. micro:bit 5×5 display and speaker, `music` on pin 0 (screen 06).
5. SPI and UART complete (F-34).

**Tests first**
- Servo: 1.5 ms → 90°, 0.5 ms → 0°; SSD1306: the init sequence and `show()` give the expected pixels;
  NeoPixel: GRB byte order per board.
- A servo on 3V3 raises the M1 warning; a motor straight on a pin raises over-current.
- Each part's examples pass on every board.

**Exit gate**
- Acceptance suite green; manual: the teacher tries every new part; screens 06 and 07 compared with the app.

---

### M8 — Learn

*Revision 9: rewritten for the teacher's purpose — electronics for children, about the components, no code, no board. Screens 09 (a servo page per board), 10 (the Pico W's pinout with code) and 11 (examples) are replaced by screens 30–30e.*

**Goal:** for students of 10–13, a page for every part that shows how it works inside — a picture to play with — the idea behind it, its specifications, its legs, how to connect it and the mistakes it shows; a page for each board as a component; the ideas pages and the glossary; and the ways into them from the workspace.

**Build order**
0. **Design** (prototype, for the teacher's approval before any code): Learn's home (the parts by group, the ideas, the boards, a search), a part page (the LED), a part page whose picture is played with (the potentiometer), an ideas page (voltage, current and resistance), a board page as a component, the glossary's words in a page.
1. **The Learn page engine**: `learn.md` per part with the sections of F-40 (a checker test: every part in the slice has every section, no code, no board), its numbers from `part.json` (so the page and the simulator agree), its figure named; the page in the app; the ways in (F-44: the parts panel, a part on the workspace — *Learn about this* — the inspector, the fault cards' *Show me how*, a search).
2. **Slice 1, Basics**: resistor, LED, RGB LED, push button, slide switch, potentiometer, LDR, buzzer, battery pack, breadboard — each with its picture to play with — and the ideas pages they lean on (voltage, current and resistance; a circuit; the breadboard).
3. **The glossary** (F-42) and its words linked from every page; the board pages (F-41).
4. **The other groups**, one slice each, the teacher reviewing each: sensors, modules, chips, actuators, output modules, communication, displays.
5. Export a picture of the circuit and the wiring list (F-06).

**Tests first**
- The learn checker: every part has every section, its figure, no code block and no board's name in its body; every glossary word a page uses is defined.
- A page's numbers equal `part.json`'s (an LED's 20 mA is the simulator's 20 mA).
- Each interactive figure: its control moves what it shows, by the same model the simulator uses (the potentiometer's wiper at 25 % gives 0.825 V of 3.3 V).
- The ways in open the right page.

**Exit gate**
- Manual: the teacher has read every page of each group and tried every picture (checklist in `docs/acceptance/M8.md`).

---

### M9 — Errors, faults and the multimeter

**Goal:** mistakes in the code and in the circuit explain themselves (N-07).

**Build order**
1. Friendly errors (F-24, screen 05): about 40 common MicroPython errors, each with its explanation; the
   line underlined; the REPL after the program ends (F-23).
2. Faults on the workspace (F-37, screen 04): burnt LED, short, over-voltage …; the Problems list.
3. Wiring check before running (F-18).
4. Multimeter: voltage, current, resistance between two points (F-38).
5. Plotter (F-26, screen 07).

**Tests first**
- One test per explained error, using the real MicroPython text as input.
- One test per fault in §1.3, from the circuit to the message shown.
- The multimeter on the divider reads 1.65 V.

**Exit gate**
- Manual: the teacher makes each mistake in §1.3 and reads the message.

---

### M10 — Real boards

**Goal:** the same project runs on a real board, the board is found with no setup, and every common
connection problem says how to fix it.

**Build order**
0. **Design first:** prototype screens for the board chip and its states, the connection helper, and
   Board files (F-53, F-55, F-56) — approved before their UI slices. *(Rev 5)* Drawn: screens 13 (board chip),
   13b (every state), 14 (connection helper), 14b (install MicroPython), 15 (Board files), 16 (running on the board).
   **Approved by the teacher 2026-11-06** ("all are very well designed").
1. Detection (`lib/usb/detect`) from recorded port lists; the port watcher; the board chip (F-55, N-12).
2. Raw REPL over a byte stream with `FakeBoard`; the greeting check and soft reset on plug-in (Q15, R10).
3. Send to board: changed files only, temporary name then rename (F-50, screen 08).
4. The board's console (F-51).
5. Board files panel (F-53).
6. The connection helper, with Windows driver detection (F-56, R5).
7. Install MicroPython on a micro:bit or Pico from the app (F-52, Q18).

**Tests first**
- Each recorded port list → the right board state (Pico, BOOTSEL, micro:bit, ESP32 by chip, no driver, two boards).
- `FakeBoard`: three files, one changed → one written; unplugged mid-copy → no half file, and Send again finishes.
- Port busy → the helper's *used by another program* step; no greeting → *no MicroPython* step.
- Installing MicroPython on a micro:bit copies the project's files back afterwards.

**Exit gate**
- Manual matrix in `docs/acceptance/M10.md`: three boards × macOS and Windows 11, each shown within 2 s;
  each helper case staged (charge-only cable, no driver, Thonny holding the port, no MicroPython).
- The examples with `lib/` files run on the real boards as in the simulator; files copied both ways
  match by checksum.

---

### M12 — Python 3 *(Rev 10, built before M11)*

**Goal:** students write Python 3 in MicroLab as they would in IDLE — `.py` files, Run, a shell with `input()` and `>>>`, turtle and tkinter, libraries from PyPI — with real CPython shipped inside the app.

**Build order**
0. **Design** (for the teacher's approval): the Start page's Python 3 card; the Python 3 screen (editor tabs, shell, Run / Stop, the file's name and folder); a turtle program running in its own window; the Libraries window (installed, look a library up by name on PyPI, install, a `.whl` file offline).
1. **The runtime**: the bundled CPython per platform and processor in the build (fetched by a script, checked by its hash), started by the main process with MicroLab's runner (`src/python3/runner.py`): run a file as `__main__` in its folder, print and tracebacks to the window, `input()` asked of the window, the names kept for `>>>`, Stop (SIGINT / CTRL_BREAK, then kill), one process kept ready.
2. **The Python 3 screen**: the Start card and the top bar's mode; `.py` New / Open / Save / Save as / recent (main-process dialogs, the same safety as `.mlab`); the editor (CPython highlighting, indentation); the shell (the M9 console's prompt, history, Tab, Ctrl+C); Run (F5), Stop.
3. **turtle and tkinter**: their windows from the program's process; closed with the program or at Stop; the shell stays usable.
4. **Libraries**: the app's Python folder on every program's path; the Libraries window — the installed list (`pip list --path`), a library looked up by name (PyPI's JSON page for it; PyPI has no search API) or from a short list often used in class, Install / Remove with `pip`, a `.whl` file; what `pip` prints shown as it works; offline said plainly.
5. **Friendly errors** for CPython's messages (M9's engine, new texts); the Plotter; completions with Jedi.
6. *(Rev 11)* **Projects and the shell's place** (design 31, 31b, 31e, 31f): New project asks its name and location first (Python and boards); a Python project is a folder, its tree beside the editor (main-process file operations on that folder only; watched for changes); Open a project (a folder, a `.mlab`, or a `.py` file's folder); Recent lists projects; the shell below or on the right, resized by its edge, remembered; brackets and quotes in pairs in both editors; the Start page's `>_` badge taken out.
7. *(Rev 12)* **The Python 3 screen finished** (design 31b, 31g, 31h): the tree and the shell hidden and shown (Ctrl+B, Ctrl+J); the Python logo on `.py` files; the theme on the whole screen; five code fonts in Aa; the app's size in the status bar.

**Tests first**
- The runner, headless with the bundled Python: a file's prints and traceback; `input()` answered; Stop interrupts a `while True` within 0.5 s (N-03); the shell's `>>>` has the file's names; a file's folder is its working folder.
- Packages, with a local index (no internet in tests): install, list, use, remove; a `.whl` file installs offline.
- turtle and tkinter (E2E, hidden window where the platform allows): a turtle program's window opens and closes at Stop.
- Every friendly error from CPython's real text.

**Exit gate**
- Manual: the teacher writes, runs and saves `.py` programs, a turtle drawing and a tkinter window, and installs a library from PyPI, on macOS and on Windows 11 (R12).
- `dev` merged into `main`, tagged `v0.12.0`.

---

### M11 — Hardening & v1.0

**Goal:** fast, accessible, licensed and installable.

**Build order**
1. Performance budgets on the slowest school computer — an Intel Core i5, 4 GB, SSD, 1920 × 1080, Windows 10 64-bit
   (Rev 14): start ≤ 5 s, ≤ 500 MB, a 40-part circuit at full speed (N-05).
2. The same features on Windows 10 (64-bit) and 11 and macOS Intel / Apple Silicon (N-06); CI runs Windows Server, so
   the installer is checked on a real Windows 10 school computer.
3. Keyboard use of the main actions; contrast (design system); every screen checked at 1280, 1440 and 1920 wide
   and only our own controls on screen (N-13, N-14).
4. Licences of everything bundled listed in the app, checked by a script (N-11).
5. Saved files from every earlier format open (N-09).
6. Installers and updates as in the gradebook (Q11); README. *(Rev 10)* The bundled CPython signed and notarized with the app on macOS (R11); one installer per processor.
   *(Rev 13)* Done as the gradebook and OneEditor do it: electron-builder (Mac `dmg` + `zip` per processor, Windows NSIS x64, per user), the bundled CPython and Jedi per platform and processor in the app's resources, a generic update feed on a GitHub release (`…/releases/latest/download`), electron-updater (looks at start and every 6 h; `autoDownload` off; installs on Restart and update or at quit), Macs signed with the teacher's own certificate (`CSC_NAME`, not notarised), `whats-new.json`, `npm run release` (draft release, then published).
7. *(Rev 13)* The app icon (screen 32) and About MicroLab (screen 33), an app menu (About, Check for Updates…, the View menu's zoom).

**Slices** *(Rev 13)*: 11.1 the icon, About, the app menu · 11.2 installers with the bundled Python · 11.3 updates · 11.4 licences listed (N-11) · 11.5 performance (N-05) and older files (N-09) · 11.6 Windows 11 / macOS, keyboard, contrast, widths (N-06, N-13, N-14) · 11.7 README and the classroom trial · *(Rev 16)* **11.8 Run on** — the trial's fix (F-125, screens 37–37c).

**11.8 Run on** *(Rev 16, before v1.0.0)*: Run's ⌄ menu chooses *The simulator* · *The real board* · *Both at once*, kept in the settings (`run.on`); the button says where. The place is worked out by a pure function from the choice, the boards plugged in and the project's board (`lib/usb` `runPlace`: a ready board that fits, else the simulator with *no board*). On the real board: the project's files but `main.py` go through the existing send (`run: false`, `keep: false` — only the changed ones), then the console's *run* runs the open file from the editor; the check before running first, as now. *Both at once*: the simulator too, and the console side by side. Stop / Shift+F5 / Restart act on all that runs; F5 doesn't start a second run while the board runs. **Tests first**: `runPlace` and the button's words for every case (no board, a wrong board, BOOTSEL, a board busy, ready); `boardCopy` leaves out `main.py` only; component — the menu (three choices, the remembered one ticked, greyed with no board), Run on the board sends without `main.py` and without restarting, then runs the file; both — the simulator and the board started, the console in two columns, Stop stops both; no board — the simulator runs and the button says so. **Gate**: the teacher tries it with a real micro:bit or Pico W.

**Exit gate**
- N-01–N-12 checked one by one in `docs/acceptance/M11.md`.
- The teacher's classroom trial, tagged `v1.0.0`.

---

### M13 — Teacher mode and exams *(Rev 14, after v1.0.0)*

**Goal:** in an exam, a student works only in their own copy of an exam a verified teacher made, full screen, until they hand in. A student can't open a classmate's work in MicroLab, can't read it from a Python program, and can't make a fake exam (§1.15, §1.16; architecture §2.12).

**Build order**
0. **Design** — ✅ screens 35–36d approved 2026-11-10.
1. **Trust, headless** (F-121, F-122, F-123): `lib/exam` (formats, schemas, canonical JSON); `main/trust` (Ed25519, scrypt, AES-GCM, `resources/trust.json`); the teacher key store; `scripts/licence.ts` (`--new-key`, a licence from a request, `--withdraw`); reading `.mlexam` and every check in its order; the withdrawn list (shipped and fetched, signed).
2. **Teacher mode** (F-118–F-121; screens 36, 36b, 36c): *Help ▸ I'm a teacher…*, the key made and locked, *Send request* (`net.fetch` to `requestUrl`, 10 s), the hand-made fallback (Copy, `mailto:`), the request kept; loading a `.mllicence` (double-click, *Help ▸ Load teacher licence…*), *for another computer* refused; Help showing the mode. **2b, in the codingspace repo — optional, when the teacher has set up Resend** *(Rev 15)*: the route, its table and its tests; deployed, then one real request end to end. Until then the route doesn't exist, *Send request* gets no `ok`, and the by-hand screen (36b) is the way — tested in step 2 against a fake `requestUrl` that fails (offline, 404, 500, `limited`).
3. **Making and opening exams** (F-110, F-111, F-122; screens 35, 35b, 36d): *File ▸ Make an exam…* in teacher mode only — the teacher passcode, the exam passcode, the settings, the signed `.mlexam`; opening one (double-click, *Open…*, dropped) — the checks, *Exam by … ✓*, the name, a taken name, the student's copy in `Documents/MicroLab/Exams/<title>/<name>`.
4. **The exam session** (F-112–F-114; screens 35c, 35d, 35e): the state in the settings and the resume at start; full screen per platform (the spike in §2.12) and every way out caught; the refused IPC calls (the pure table, every row tested); the dark exam bar with the clock and *Hand in…*; the board screen and the Python 3 screen in an exam (the tree at the exam's folder, no *Show in Explorer*, no Libraries unless allowed, no Board files read); saving every 5 s and on Run; the teacher passcode window, its two choices, the growing wait (kept across a restart).
5. **Python in an exam** (F-116, R15): the runner's `--exam` audit hook and Tcl's guarded commands; the friendly error for a refusal; Jedi with the exam's folder only.
6. **Hand in and after** (F-115, F-117; screen 35f): hand in — `handin.json`, the code files beside a board exam's `.mlab`, read-only afterwards, the teacher reopening it; *Exams on this computer* (list, delete for good); the exam's help for the teacher (what full screen does and doesn't stop, R13); README.

**Tests first**
- `lib/exam`: canonical JSON is the same bytes for the same object in any key order; every schema accepts the samples and refuses each broken field; the refused-IPC table; the wait schedule; the hand-in list for a board and a Python exam.
- `main/trust` and the reader, with a **test author key** made by the tests (never the real one): a licence signed by it is accepted; by another key — refused; one field changed (the name, the public key) — refused; an exam with a starter file changed, added or removed — refused; `exam.json` changed — refused; a withdrawn licence — refused; a licence for another computer's key — refused at loading; a wrong teacher passcode can't decrypt the key; scrypt's time on the CI machines recorded.
- `scripts/licence.ts`: a request in → a licence the app accepts; a malformed request → a clear error and no file.
- The session (integration, the main process with a fake window): every refused channel refuses while an exam is on and works after it; the state survives a restart; a taken name; hand in writes `handin.json` and the code files; a handed-in exam opens read-only; deleting exams leaves nothing in the Recycle Bin / Bin.
- **Escape attempts** (python3 tests, the real CPython, each must end in the refusal): `open("../x/main.py")`; an absolute path; `os.listdir("..")`; `os.scandir`; `pathlib.Path("..").iterdir()`; `glob.glob("../*")`; `os.walk("..")`; `os.chdir("..")` then a relative `open`; `sys.path.append("../x"); import main`; `exec(open(...).read())`; `subprocess.run(["cmd"])`; `os.system`; `os.popen`; `ctypes.CDLL`; `os.symlink` out of the folder; `shutil.copy` from outside; `tkinter.Tk().tk.eval("open ../x/main.py")`; `tk.eval("glob ../*")`; `tk.eval("exec ls")`; `filedialog.askopenfilename(initialdir="..")`. And what must still work: turtle, tkinter, `random`, reading and writing files in the folder, an allowed library.
- Component: the exam bar, the four dialogs (35, 35b, 35e, 35f) and the teacher dialogs (36–36d), each against its screen.
- E2E (hidden window): a teacher makes an exam (test author key); a student opens it, types a name, runs a program, can't open another project, hands in; the files are in the folder; the app restarted mid-exam comes back into it.

**Exit gate**
- Manual on the slowest school computer (Windows 10) and on macOS: a full exam with two students one after the other on one computer — make, copy, start, work, Esc, the teacher passcode, switch off mid-exam and back, hand in, upload to the ICT hand-in site; the second student can't open the first's exam in MicroLab or from Python; *Exams on this computer* deletes both. Alt+Tab is noted as seen, not stopped (R13).
- A real request from MicroLab reaches codingspacekh@gmail.com — through the route if 2b is done, otherwise by hand (36b: *Open in my email app*) *(Rev 15)*; the licence made with the real author key, emailed back, turns on teacher mode on another computer of the teacher's; that computer's exam opens on a student computer with *Exam by … ✓*.
- The author key's backup made and kept offline (R17).
- `dev` merged into `main`, tagged with the version chosen when it is built (Rev 18: not `v1.2.0`, which is M14's).

### M14 — Two micro:bits by radio *(Rev 17, the teacher's request)*

**Goal:** a micro:bit project can have a **second micro:bit** with **its own program**; Run starts both; what one sends by radio reaches the other when their channel and group are the same, as real micro:bits (F-126; screens 38, 38b).

**Build order**
0. **Design** — ✅ screens 38, 38b approved 2026-11-18; 38c (slice 7) taken as approved 2026-11-18 (*"next"*). Defaults for the unanswered questions: micro:bit 2 is alone (no wires or parts), two micro:bits at most, its file `microbit2.py`.
1. **The radio between two runs, headless**: every message sent carries the channel and group it went on; a micro:bit's settings told as they change; messages coming in through a ring of slots (4 messages of up to 64 bytes, each with its channel and group, or *any* for the card's own), heard only on the same channel and group, queued as `modradio.c` queues them; the card's message cut at a whole letter, never mid-letter (a long Khmer message broke `receive()` with a UnicodeError).
2. **The project**: `microbits` (micro:bit 2's id and file) and its place in `view`; add (beside micro:bit 1, its file made from the starter), move, Delete (its file stays), change its file; one undo step each; older MicroLab versions open the file without it.
3. **Two runs**: Run, Stop and Restart start and end both; each its own worker, console column, faults and end; the window carries each message from one to the other (`useRun` × 2 and the relay); an error ends only its own micro:bit.
4. **The canvas, the parts panel, the inspector** (38b): micro:bit 2 drawn with its tag and its own display and speaker; *Another micro:bit* in the micro:bit group; its inspector (*Runs*, Delete).
5. **The card and the radio on the canvas** (38): the card's micro:bit 1 / micro:bit 2 switch; its Radio list (who sent what, who heard it, or why not); the waves and the message on its way.
6. **Send to board**: its menu sends `microbit2.py` to the real micro:bit as its `main.py`.
7. **Nobody to hear it** (screen 38c, added 2026-11-18 after the teacher made `microbit2.py` and pressed Run: one micro:bit ran and nothing said why): a micro:bit project without micro:bit 2, one of whose programs imports `radio`, keeps micro:bit 2's place beside micro:bit 1 — dashed, with *+ Add micro:bit 2* (the file it will run: `microbit2.py`, kept if the project has it); while it runs, a message sent is drawn heard by nobody, and the card's list says *nobody: there's no micro:bit 2* with *Add micro:bit 2*, which stops the run first.

**Tests first**
- python: two programs' messages between runs (micro:bit 1's sends with their channel and group, given to micro:bit 2's run): heard on the same group, not on another; `send_bytes` and `receive_bytes` as they are; the queue of 3; a message while the radio is off is lost; the card's long Khmer message is whole letters.
- unit: the project's `microbits` read, written and dropped by older files' readers; add / move / delete / its file; the relay's *heard* or *why not*.
- component: Run with two micro:bits starts two runs and splits the console; Stop ends both; an error ends one; the card's switch reads and sets the right micro:bit.
- E2E (hidden window): a project with two micro:bits — A pressed on micro:bit 1, micro:bit 2's console shows what came.

**Exit gate**
- The teacher: two students' programs (one sends, one receives), first in the simulator, then each sent to a real micro:bit, and the real ones talk the same way.
- `dev` merged into `main`, tagged (the number asked first).

### M15 — Run with Python 3 in a micro:bit project *(Rev 19, the teacher's request)*

**Goal:** a `.py` file of a micro:bit project can be set to **run with Python 3** — MicroLab's own CPython 3.13 — in Run's ⌄ menu, kept for that file; its run uses the project's other files, its shell is the Console, and a file that uses the micro:bit is told why it can't (F-127; screens 39, 39b, 39c; architecture §2.13).

**Build order**
0. **Design** — screens 39, 39b, 39c; the teacher's answers 2026-12-09: micro:bit projects only, once per file, a file it writes not kept, the Python 3 screen's libraries, allowed in exams. ✅ Approved 2026-12-09 (*"all good"*).
1. **Which Python, and the board check** (pure): the project's `python3` list — read, written, dropped by an older reader; set and unset (one undo step), carried by Rename, removed by Delete, ignored for a Pico W or ESP32; `usesTheBoard(text)` with its line.
2. **The copy and its session** (main): `pyb:run` writes the project's files to the run folder (emptied first; a path outside it refused; bytes as bytes), runs the entry there in a session of its own (`pyb:*`); the folder removed at the end, at the next run and when the window closes; the Python 3 screen's session untouched.
3. **Run's menu, the tab and the Run button** (39): *quiz.py runs with* — *MicroPython · on the micro:bit* / *Python 3 · on this computer*; the Python logo on a Python 3 file's tab; *▶ Run quiz.py · Python 3*; *Run on* says it doesn't apply; F5.
4. **The shell in the Console, and one run at a time** (39b): the board's `usePython`; the Console's tab *Shell · Python 3*, `input()`, `>>>`, Ctrl+C, the Plotter; Run on the micro:bit stops Python 3 and brings the board's console back, its lines kept, and the reverse; Stop and Restart; the faded micro:bit and its note; the status bar.
5. **A file that uses the micro:bit** (39c): *Python 3* greyed with its line; a project opened with such a file set to Python 3 sets it back, with a note; *There's no micro:bit in Python 3* — the chain of files, *Run quiz.py on the micro:bit*, *Go to badges.py, line 1*.
6. **What's new and the README**: the lines for students; the README's micro:bit section.

**Tests first**
- unit: `python3` in `project.json` (read, written, an older reader drops it, ignored off the micro:bit); set / unset / rename / delete; `usesTheBoard` — `from microbit import *`, `import microbit as mb`, `import radio, random`, `from machine import Pin`, one in a comment or a string (not counted), `import random` alone (none); the run folder's paths (`..`, absolute, a folder in the project).
- python (real CPython, hidden): a copied project — `from helpers import ask` works, `open('words.txt')` reads the project's file, a file it writes is gone after; a board module's `ModuleNotFoundError` explained with the chain of files.
- component: the menu's group (micro:bit only), the tab's logo, the Run button; Run with Python 3 → the Console's shell, `input()` answered, `>>>`; Run on the micro:bit after it → the board's console back with its lines; Stop; the greyed item and its line; *Run quiz.py on the micro:bit* sets it back and runs.
- E2E (hidden window): a micro:bit project with `quiz.py` (input, random) and `helpers.py` — set to Python 3, run, answered, `>>>` with its names; then `main.py` runs on the micro:bit and its display lights.

**Exit gate**
- The teacher: a mixed lesson in one micro:bit project — a plain quiz with Python 3 (and a turtle drawing), then `main.py` on the simulated micro:bit — on Windows and on a Mac.
- `dev` merged into `main`, tagged (the number asked first).

### M16 — Half the screen, and Recent *(Rev 21, the teacher's request)*

**Goal:** a project can be taken off the Start page's Recent list, or the list cleared, without touching any project's files (F-128, Q48); and MicroLab works in a window as narrow as 900 × 600 — half a 1920 × 1080 screen beside a browser — with nothing cut off (N-13, Q49; screens 40, 41, 41b; architecture §2.14).

**Build order**
0. **Design** — screens 40, 41, 41b; the teacher's answers 2026-12-16: off the list only, half a 1920 × 1080 screen. ✅ Approved 2026-12-16 (*"approve"*).
1. **Recent** (41, 41b): `Recent.clear()`; `project:clear-recent`; an × on every row (*Take … off the list*), shown on hover and focus, always for one no longer there; *Clear list* with its question beside it (Esc, Cancel, a click elsewhere leave it); the empty card after.
2. **Half the screen** (40): the window's minimum 900 × 600; below 1280 wide the top bar's narrow form (the logo alone, the modes as icons with their names on hover, the project on one line with …) and the console's tabs (the open one named); every screen swept at the smallest size.
3. **What's new and the README.**

**Tests first**
- unit: `Recent.clear()` empties the list, kept in the settings; `forget` of one still there.
- component: the × on each row takes that one off (`forget` with its path) and leaves the others; *Clear list* asks, Cancel and Esc keep the list, *Clear list* empties it and the card says the projects will show here; no *Clear list* with an empty list.
- E2E (hidden window): the window's minimum is 900 × 600 or less; at its smallest, and at 960, the top bar's Run, Stop and the board chip are inside the window and the project's name is on one line; the screen sweep (`screens.spec.ts`) at the smallest size too; Recent in the real app — one taken off, then cleared, still gone after a restart.

**Exit gate**
- The teacher: MicroLab snapped to half the screen beside a browser, on Windows (a 1920 × 1080 school PC) and on a Mac; a project taken off Recent, the list cleared.
- `dev` merged into `main`, tagged (the number asked first).

## 7. Requirement → milestone map

| Requirement | Engine / headless | UI |
|---|---|---|
| F-01 new project, F-02 save / open, F-60 starter project | M4 | M4 |
| F-03 autosave, F-05 recent projects | M5 | M5 |
| F-04 examples | M3 (runner) | *(Rev 9)* no tab — the acceptance suite and `.mlab` files |
| F-06 picture and wiring list | M8 | M8 |
| F-10 parts panel, F-13 wires | — | M4, M5 |
| F-11 move / rotate, F-14 inspector, F-15 pin hover, F-16 undo, F-17 zoom | M5 (`lib/editor`) | M5 |
| F-12 breadboard | M1 | M4, M5 |
| F-18 wiring check | M1 (rules) | M9 |
| F-20 editor and autocomplete | M2 (module lists) | M4, M5 |
| F-21 folder tree | M2 | M5 |
| F-22 Run / Stop, F-23 console and REPL | M2 | M4, M9 |
| F-24 friendly errors | M9 | M9 |
| F-25 snippets | — | *(Rev 9)* not in Learn; later, if at all |
| F-26 plotter | — | M9 |
| F-30 real MicroPython, F-39 timing | M0 (spike), M2 | M4 |
| F-31 digital, F-32 analog, F-33 PWM | M2, M3 | M4 |
| F-34 I²C / SPI / UART | M2, M6, M7 | M6, M7 |
| F-35 inputs while running, F-36 outputs | M3, M6, M7 | M4, M6, M7 |
| F-37 faults | M1, M3 | M9 |
| F-38 multimeter | M1 | M9 |
| F-40–F-42, F-44, F-45 Learn | M8 | M8 |
| F-90–F-97 Python 3 *(Rev 10)* | M12 (runner) | M12 |
| F-110–F-117 exam mode, F-118–F-124 teacher mode *(Rev 15–17)* | M13 (trust, session, runner) | M13 |
| F-127 Run with Python 3 in a micro:bit project *(Rev 19)* | M15 (board check, the copy) | M15 |
| F-128 take a project off Recent *(Rev 21)* | M16 | M16 |
| F-50 Send to board, F-51 console, F-53 Board files | M10 | M10 |
| F-52 install MicroPython (micro:bit, Pico) | M10 | M10 |
| F-54 library pack | M6, M7 | M5 (Add library) |
| F-55 board chip, F-56 connection helper | M10 | M10 |
| N-01 faithful MicroPython | M2 (golden), M10 | — |
| N-02 correct electronics | M1 | — |
| N-03 never freezes | M0, M2 | M4 |
| N-05 performance | M1, M3 | M11 |
| N-06 Windows + macOS, N-11 licences | M0 | M11 |
| N-07 plain language | M9 | M9 |
| N-08 private | M0 (no analytics) | — |
| N-09 old files open | M4 (format 1) | M11 |
| N-10 parts are data | M1, M6 | — |
| N-12 board found in 2 s | M10 | M10 |
| N-13 fills the window, N-14 our own controls | — | M4 (kit, shell), every UI milestone (DoD), M11; *(Rev 21)* from 900 × 600, M16 |
| F-19, F-3A, F-43, F-61, F-70, F-80–F-82 | later phases | |

## 8. Progress tracker

| Milestone | Status | Gate passed | Release tag |
|---|---|---|---|
| Analysis Rev 1–5 | ✅ Done — Rev 5: board connection with no setup (F-55, F-56), Q18 agreed | 2026-11-05 | |
| HTML prototype (13 screens) | ✅ Approved 2026-11-05 ("all are already good") | 2026-11-05 | |
| Real-board screens 13–16 | ✅ Approved 2026-11-06 ("all are very well designed") | 2026-11-06 | |
| Prototype Rev 6: MicroLab, fluid layout, screen 12b form controls | ✅ Agreed (M0 started on it) | 2026-11-05 | |
| Architecture Rev 1 + this plan | ✅ Agreed ("you can start M0") | 2026-11-05 | |
| M0 Foundations + MicroPython spike | ✅ Done — own MicroPython build (no ASYNCIFY); manual check not recorded ([acceptance](acceptance/M0.md)) | 2026-11-05 | `v0.0.0` |
| M1 Circuit engine | ✅ Done — pin tables checked by the teacher; slowest-laptop `npm run perf` skipped by the teacher ([acceptance](acceptance/M1.md)) | 2026-11-05 | `v0.1.0` |
| M2 Simulated boards (headless) | ✅ Done — golden recordings deferred at the merge, then made on the micro:bit V2 and Pico W 2026-11-06 (ESP32 to come) ([acceptance](acceptance/M2.md)) | 2026-11-06 | `v0.2.0` |
| M3 Code drives the circuit | ✅ Done ([acceptance](acceptance/M3.md)) | 2026-11-06 | `v0.3.0` |
| M4 Walking skeleton | ✅ Done — with Tinkercad-style building (3b) at the teacher's request; Blink by hand on the three boards checked by the teacher ([acceptance](acceptance/M4.md)) | 2026-11-06 | `v0.4.0` |
| M5 Full editor | ✅ Merged — all 7 slices (rotate / duplicate / select several / undo; zoom, pan, hover; bends and pin cards; the inspector's Joins; autocomplete per board; the project's files and Run the open file; autosave, recovery and recent projects); the teacher's gate answers built (the wheel zooms, wires follow the part); **open gate item**: the side-by-side look at screens 01 / 02 / 02b, merged first by the teacher's decision ([acceptance](acceptance/M5.md)) | 2026-11-07 (partly) | `v0.5.0` |
| M6 Parts pack 1: inputs | ✅ Merged — all 9 slices: the slide switch, LDR, RGB LED, battery packs, the GPIO board's USB, the active and passive buzzer, the PIR, line sensor, soil moisture, TMP36 / LM35, DHT11 / DHT22, HC-SR04, MPU6050 (I²C) — with their controls while running and sound from the laptop; slice 5: the SunFounder kit's 14 input modules and 6 chips; slice 6: the micro:bit's own buttons, logo, tilt, shake, light, temperature and microphone on a micro:bit inputs card; slice 7: the library pack (seven drivers with their licences, the micro:bit's own too) and Add a library; slice 8 (the teacher's requests): a new project is the board alone, the parts panel on a rail, mini / half / full breadboards, the editor's text size and theme; slice 9 (the teacher's request): a new micro:bit project is the micro:bit alone, wired at its five rings, its GPIO board from the parts panel and taken out in its inspector; the gate closed by the teacher ([acceptance](acceptance/M6.md)) | 2026-11-08 | `v0.6.0` |
| M7 Parts pack 2: outputs & displays | ✅ Done — merged `v0.7.0` 2026-11-08 (gate closed by the teacher): slice 1 (screens 25, 25b, 25c, approved 2026-11-08): 1a the actuators, their drivers and the kit's output modules in the engine and the sim, 24 examples; 1b in the editor — terminals to wire, parts beside the breadboard, the power supply's jumpers; slice 2 (screens 26, 26b, 26c, approved 2026-11-08): the OLED, the 16×2 LCD, a 7-segment digit, the TM1637 and the MAX7219 with their drivers in the library pack, 15 examples; the parts beside the breadboard turn; the parts panel's search; the RC522 RFID reader with a card and a key fob; slice 3 (screens 27, 27b, 27c, approved 2026-11-08): NeoPixel sticks and rings (WS2812B) through the firmware's own `neopixel`, 6 examples; slice 4 (screen 06): the micro:bit V2's speaker, `audio` with its built-in Sounds and SoundEffects synthesized as CODAL does, `music` with pin=None; slice 5 (screens 28–28d): UART on the wire with a USB-serial adapter and its terminal, an HC-05 and a phone, a NEO-6M GPS, SPI's modes and pins; micropyGPS in the pack, 9 examples ([acceptance](acceptance/M7.md)) | | |
| M8 Learn | ⏸ After M9 — the teacher, 2026-11-08: "skip the M8 Learn and go to M9 first". *Rev 9 (2026-11-09)*: rewritten — about the components, for 10–13, no code, no board; the Examples tab taken out (`ba3a6ee`); the design (screens 30–30e) approved 2026-11-09 — **held until after the pilot** (the teacher) | | |
| M8 Learn — the work drafted | 📝 2026-11-16: [the draft](acceptance/M8-draft.md) — the slices, every part's *look inside* picture, the glossary's first words. Draft 2 with the teacher's answers the same day (the basic parts, the concepts and six regular sensors first; a link only for modules that repeat a basic part; chips and communication later; I draft the words): [the basic parts' words](acceptance/M8-pages-basics.md). **Waiting for the teacher**: the words read, and the word to start 8.1; nothing built | | |
| M9 Errors, faults & multimeter | ✅ Merged `v0.9.0`, with M12, 2026-11-09 — all five slices (2026-11-08/09): 1 friendly errors, the REPL, input() (screens 05, 29c); 2 faults on the workspace and Problems (screen 04; 25c–28d's faults); 3 the check before running (29b); 4 the multimeter (29); 5 the Plotter (07). Gate: the teacher tries each and makes each §1.3 mistake ([acceptance](acceptance/M9.md)) | | |
| M10 Real boards | ✅ Merged — all seven slices, tried on the teacher's micro:bit V2 and Pico W; **open gate items** (Windows 11, an ESP32, a charge-only cable, the firmware copy from an installed MicroLab; the examples with `lib/` after M8) to be done later, by the teacher's decision ([acceptance](acceptance/M10.md)) | 2026-11-06 (partly) | `v0.10.0` |
| M12 Python 3 *(Rev 10)* | ✅ Merged — before M11 (the teacher); the design (screens 31–31d) approved 2026-11-09 ([acceptance](acceptance/M12.md)) | 2026-11-09 | `v0.12.0` |
| M11 Hardening & v1.0 | 🔨 Built — all seven slices on `dev` (2026-11-09), and **11.8 Run on** (2026-11-10), the classroom trial's fix — the trial done (*"it worked fine"*); 11.8 tried by the teacher on a real board (*"both worked perfectly"*); **next: `v1.0.0`**: the icon, About, the app menu; installers, updates, licences; the speed budgets and older files; every screen at every width, the keyboard, contrast, an Intel Mac in CI; the README. **Waiting for the teacher**: the slowest school computer, the classroom trial ([the plan](acceptance/M11-trial.md)), then `v1.0.0` ([acceptance](acceptance/M11.md)) | | |
| 1.0.1 The class's report after v1.0 | ✅ Merged, `v1.0.1` published 2026-11-16 ([the record](acceptance/1.0.1.md)) | | |
| 1.0.2 The micro:bit's real voice | 🔨 Built on `dev` (2026-11-16): SAM ported from the firmware for `speech`. **Waiting for the teacher**: the golden recording of `08_speech.py` on a real micro:bit, and a listen ([the record](acceptance/1.0.2.md)) | | |
| M13 Teacher mode & exams *(Rev 14)* | 📝 Planned — after `v1.0.0` (Q28); step 2b (Resend, the form) optional, whenever the teacher sets it up (Rev 15); the design (screens 35–36d) approved 2026-11-10 ([acceptance](acceptance/M13.md)) | | |
| M14 Two micro:bits by radio *(Rev 17)* | ✅ Gate passed 2026-12-09 (the teacher) — all seven slices (the radio between two runs, micro:bit 2 in the project, two runs, the canvas, the card and the waves, Send to board, nobody to hear it); the design (screens 38, 38b, 38c) approved 2026-11-18; released with three fixes (Rev 18: double-click a `.mlab`, Show the project in Finder / Explorer, no ligatures) ([acceptance](acceptance/M14.md)) | 2026-12-09 | `v1.2.0` |
| M15 Run with Python 3 in a micro:bit project *(Rev 19)* | ✅ Released 2026-12-15 — the design (screens 39, 39b, 39c) approved 2026-12-09 with the teacher's answers (Q43–Q47); all six slices built on `dev` 2026-12-09; the teacher's try on a Mac 2026-12-15, with the micro:bit folding away for a Python 3 file; the Windows lesson left as it is (the teacher's call) ([acceptance](acceptance/M15.md)) | 2026-12-15 | `v1.3.0` |
| M16 Half the screen, and Recent *(Rev 21)* | ✅ Released 2026-12-16 — the design (screens 40, 41, 41b) approved the same day with the teacher's answers (Q48, Q49); all three slices built; CI green on Windows and both Macs; the teacher's try not reported before the release ([acceptance](acceptance/M16.md)) | 2026-12-16 | `v1.3.1` |
