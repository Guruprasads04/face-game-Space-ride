# Developing Space Rider

[← Back to README](../README.md)

## Setup

```powershell
git clone https://github.com/Guruprasads04/face-game-Space-ride.git
cd face-game-Space-ride
npm install      # dependencies + MediaPipe WASM and face model into public/
npm run dev      # http://localhost:5175, hot reload
```

| Tool | Version | Note |
|---|---|---|
| Node.js | 22.18+ (built on 24) | Runs `.ts` tests directly (type stripping) |
| TypeScript | 7.0 | `erasableSyntaxOnly` is on, see below |
| Vite | 8 | Dev server and bundler |
| three | 0.187.0 | Pinned |
| @mediapipe/tasks-vision | 1.2.3 | Pinned. The WASM in `public/wasm` must match this version |

If you upgrade `@mediapipe/tasks-vision`, run `npm install` again so the matching WASM is copied.

## Tests

```powershell
npm test
```

The suite has 22 tests in `tests/game.test.ts`, using Node's built-in `node:test` runner. They need
no browser, camera or GPU.

| Group | What it checks |
|---|---|
| Game rules | Ring pass and miss, combo reset, rock hits and invulnerability, game over, pause, a perfect pilot clears every ring and hits no rock, ring spacing, boost speed, points and energy, Relaxed is easier than Hard |
| Face signals | Yaw direction, eye openness, a blink doesn't fire the hold trigger, hysteresis |
| Face controls | Warm-up then calibration centres steering, steering direction and clamping, mouth boost, 1 s eyes-closed pause fires once, dropout tolerance |
| Story mode | Winning at the goal adds the life bonus once, a clear final stretch, Endless never wins |
| Intro film | The glider passes through the centre of every gate |

Run `npm run build` before you hand off a change. It type-checks the whole project, then bundles it.

## Coding rules

- **Keep logic pure.** `game/logic.ts`, `input/faceSignals.ts` and `input/controls.ts` must not use
  `window`, `document`, three.js or MediaPipe. That's what keeps them testable.
- **No TypeScript parameter properties.** `erasableSyntaxOnly` means
  `constructor(private x: number)` isn't allowed, because Node strips types without compiling them.
  Declare the field and assign it in the constructor instead.
- **Import with the `.ts` extension**, for example `import { Game } from "./logic.ts"`, so the same
  files run in Node and Vite.
- **Randomness goes through the seeded RNG** in `logic.ts`. `Math.random()` there would make the tests
  flaky.
- **The world draws, the logic decides.** Add a new rule in `logic.ts` and emit an event; react to the
  event (sound, toast, radio) in `main.ts`.

## Tuning numbers

| What | Where | Current |
|---|---|---|
| Speeds, ring size, rock chance, lives, story distance | `DIFFICULTIES` in `src/game/logic.ts` | See README |
| Boost speed, drain, recharge | `BOOST_FACTOR`, `BOOST_DRAIN`, `BOOST_RECHARGE` in `logic.ts` | 1.6, 0.45/s, 0.12/s |
| Invulnerability after a hit | `INVULN_S` in `logic.ts` | 1.5 s |
| Head range at sensitivity 1 | `rangeX`, `rangeY` in `DEFAULT_CONTROLS` (`src/input/controls.ts`) | 0.20, 0.13 |
| Default sensitivity | `sensitivity` in `DEFAULT_CONTROLS` | 0.8 (menu slider 0.3–2) |
| Boost mouth thresholds | `boostOn`, `boostOff` | 0.45 / 0.25 |
| Pause eye thresholds and hold | `pauseOn`, `pauseOff`, `pauseHoldMs` | 0.45 / 0.25, 1000 ms |
| Warm-up, calibration time, face-lost timeout | `warmupMs`, `calibrateMs`, `lostMs` | 1000, 2000, 800 ms |
| Steering smoothing | `new OneEuro(0.6, 2.5)` in `controls.ts` | min cutoff 0.6, beta 2.5 |
| Eyes-closed geometry | `OPEN_FRACTION`, `CLOSED_FRACTION` in `faceSignals.ts` | 0.6, 0.25 |

**Smoothing:** lower min cutoff means less jitter but more lag when moving slowly. Higher beta means
less lag on fast moves.

After changing balance numbers, run `npm test`. The "perfect pilot" and "empty energy stops the boost"
tests catch levels that can't be finished and boost that never runs out.

## Debug helpers

These are available in the browser console with `npm run dev` only:

```js
spaceDebug.intro()   // play the intro film
spaceDebug.win()     // play the victory film + credits
spaceDebug.lose()    // play the signal-lost film
spaceDebug.autopilot(true)   // fly the current run for you (used to record the trailer); false to stop
```

To clear saved settings and best scores, run the following in the console, then reload:

```js
Object.keys(localStorage).filter(k => k.startsWith("space-rider:")).forEach(k => localStorage.removeItem(k))
```

## Adding things

**A new difficulty.** Add an entry to `DIFFICULTIES` in `logic.ts`, then add a button with a matching
`data-d` to `#difficulty` in `index.html`.

**A new pickup or obstacle:**
1. Add a kind and its spawn rule in `logic.ts`.
2. Judge it at z = 0 and emit an event.
3. Add a test.
4. Add a mesh pool in `world.ts`.
5. Add a sound in `audio.ts`.
6. Handle the event in `main.ts`.

**A new radio message.** Call `radio("unique-key", "ADA" | "DRIFT", "text")` from the event handler or
from `storyRadio()` in `main.ts`. The key makes sure it shows only once per run.

**A new film or shot.** See [STORY.md → Editing a film](STORY.md#editing-a-film).

## Building and hosting

```powershell
npm run build     # -> dist/
npm run preview   # serve dist/ locally to check it
```

`dist/` is a static site that includes `wasm/` and `models/`. It can be hosted on any static host,
but it has to be served over **HTTPS** or from `localhost`, because browsers only give camera access
to secure pages.

## Working with the Claude preview pane

- The pane **blocks the camera**. Test face control in Chrome or Edge; use the keyboard in the pane.
- When the pane is hidden, it slows animation frames to about 1–2 fps and freezes CSS transitions.
  That's a property of the pane, not a game bug.
- Only one Vite dev server can run for this folder. If the pane's server is running, `npm run dev` in
  your own terminal fails with "Found another Vite dev process". Stop one of them.
