# Space Rider

A 3D browser game you play with your head. You fly a glider down a tunnel of stars and thread it
through glowing rings. Turning or tilting your head steers, opening your mouth boosts, and closing
both eyes pauses. No hands are needed, so people with limited hand or arm movement can play it.
A keyboard works too.

- **Graphics:** [three.js](https://threejs.org/) 0.187
- **Face tracking:** [MediaPipe Face Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker)
  (`@mediapipe/tasks-vision` 1.2.3). It runs inside the browser and is self-hosted, so it works
  offline. **No video leaves your computer.**
- **Sound:** synthesised live with the Web Audio API. There are no audio files.
- **Story:** in-engine cutscenes with an intro, a victory film with credits, and a "signal lost" film.

---

## Contents

1. [Quick start](#quick-start)
2. [Controls](#controls)
3. [How to play](#how-to-play)
4. [Story mode](#story-mode)
5. [Settings and accessibility](#settings-and-accessibility)
6. [Project layout](#project-layout)
7. [Scripts](#scripts)
8. [Troubleshooting](#troubleshooting)
9. [More documentation](#more-documentation)

---

## Quick start

**You need:**
- Node.js 22.18 or newer (the tests run TypeScript files directly; built with Node 24)
- Chrome or Edge
- A webcam (optional; the keyboard works without one)

```powershell
git clone https://github.com/Guruprasads04/face-game-Space-ride.git
cd face-game-Space-ride
npm install
npm run dev
```

Open **http://localhost:5175** in Chrome or Edge. Choose **Play with face**, allow the camera, look
at the centre of the screen for 2 seconds while it calibrates, and fly.

`npm install` also runs `scripts/copy-assets.mjs`. That script copies the MediaPipe WASM runtime into
`public/wasm/` and downloads the face model (about 3.6 MB) into `public/models/` the first time. If the
download is blocked, it prints a `curl.exe` command to fetch it by hand. Everything is served
locally, so the game works offline and on networks that block CDNs.

To stop the server, press **Ctrl+C** in the terminal that runs it.

## Controls

| Action | Face | Keyboard |
|---|---|---|
| Steer | Turn your head left/right, tilt it up/down | Arrows or WASD |
| Boost (2× points, uses energy) | Open your mouth | Space |
| Pause / resume | Close both eyes for 1 second | P or Esc |
| Recalibrate | | C |
| Sound on/off | | M |
| Skip a film | | Enter, Esc or Space (or the Skip button) |

Face and keyboard can be used together. During play, a small panel in the bottom-right corner shows
the camera and two bars:

- **Boost (mouth):** how open your mouth is.
- **Pause (eyes):** how closed your eyes are.

The red mark on each bar is the threshold. A bar turns green when you pass its threshold.

## How to play

| Thing | What it does |
|---|---|
| **Ring** (glowing gate) | Fly through it: +10 points, more with a combo (up to +50 at a 20-ring combo), and a little boost energy |
| **Gold orb** | +5 points and a little boost energy |
| **Rock** (debris) | Costs a life. You then have 1.5 s of invulnerability |
| **Boost** | 1.6× speed and 2× points. Drains energy; energy recharges slowly when you're not boosting |

You also get a few points for distance. Missing a ring resets your combo. Speed rises slowly over a run.

| Difficulty | Lives | Speed | Ring size | Rocks | Story distance |
|---|---|---|---|---|---|
| Relaxed | 5 | slow (14 → 24) | big | few | 2200 m |
| Normal | 3 | medium (20 → 38) | medium | some | 3200 m |
| Hard | 3 | fast (26 → 52) | small | many | 4500 m |

**Relaxed** is meant for players with limited head movement. Start there.

The game remembers your mode, difficulty and sensitivity. It also saves a best score for each mode
and difficulty. All of this stays in the browser (`localStorage`).

## Story mode

**Chapter 1: Light the Way.** In the year 2187, **Haven** is the last station inside the **Veil**, a
dark nebula. Haven lives on the light of the **Lumen Gates**. A storm shattered the gate beacon, the
gates went dark, and the station is freezing. You are **Drift**, the last glider pilot. **Ada Reyes**
at Haven Control talks you through it over the radio.

| Film | When it plays | Length |
|---|---|---|
| Intro | Starting Story mode, or **Watch intro** on the menu | about 50 s |
| Victory + credits | Reaching Haven (the story distance for your difficulty) | about 34 s + 16 s credits |
| Signal lost | Losing all lives in Story mode | about 16 s |

During the flight, Ada and Drift talk over the radio when something happens: your first ring, first
miss, first hit, last life, combos of 10 and 25, every quarter of the distance, and the final approach.
Near the end, Haven appears ahead of you and the last stretch is kept clear of debris.

All films can be skipped. **Endless** mode has no story and no finish line; it runs until you lose
your lives.

The full script and how the films work are in [docs/STORY.md](docs/STORY.md).

## Settings and accessibility

- **Head sensitivity** (menu slider, 0.3–2, default 0.8). Raise it if you have to turn your head too
  far; lower it if the glider is twitchy.
- **Calibration** sets "straight ahead" to wherever your head rests. You don't need to sit perfectly
  centred. Press **C** at any time to recalibrate, for example after you shift in your chair.
- **Pause** needs a deliberate 1-second eye close, so normal blinking never pauses the game.
- **Boost** uses on/off thresholds (hysteresis), so it doesn't flicker when your mouth is half open.
- If the camera loses your face for more than 0.8 s, the game pauses itself instead of steering wildly.
  Look at the camera again and close your eyes for 1 s (or press P) to carry on.

## Project layout

```text
head-game/
├─ index.html              all screens: HUD, radio, cutscene layer, menu, calibration, pause, results
├─ src/
│  ├─ main.ts              screens, main loop, wiring of input, game, world, audio and story
│  ├─ style.css
│  ├─ game/
│  │  ├─ logic.ts          game rules: spawning, collisions, score, lives, story goal (pure, tested)
│  │  ├─ world.ts          three.js scene: glider, tunnel guides, rings, rocks, orbs, stars, camera
│  │  └─ audio.ts          synthesised sound effects and music (Web Audio)
│  ├─ input/
│  │  ├─ faceTracker.ts    webcam + MediaPipe Face Landmarker (GPU, falls back to CPU)
│  │  ├─ faceSignals.ts    head direction, eye openness, triggers (pure, tested)
│  │  ├─ controls.ts       calibration, smoothing, sensitivity → steer / boost / pause (pure, tested)
│  │  ├─ filters.ts        One-Euro smoothing filter
│  │  └─ keyboard.ts       keyboard fallback
│  └─ story/
│     ├─ script.ts         every film: camera shots, dialogue, title cards; the intro flight path
│     ├─ player.ts         plays a film: letterbox, typewriter subtitles, cards, fades, credits, skip
│     └─ stage.ts          story props: Haven station, the 7 Lumen Gates, beacon debris, nebula
├─ tests/game.test.ts      22 tests (node:test), no browser or camera needed
├─ scripts/copy-assets.mjs copies MediaPipe WASM + face model into public/
└─ public/                 wasm/ and models/ (created by npm install; not committed)
```

A deeper walkthrough is in [docs/HOW-IT-WORKS.md](docs/HOW-IT-WORKS.md).

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server on http://localhost:5175 with hot reload |
| `npm test` | 22 unit tests: game rules, boost balance, story goal, face controls, intro flight path |
| `npm run build` | Type-check (`tsc --noEmit`), then build a static site into `dist/` |
| `npm run preview` | Serve the built `dist/` folder |

The built `dist/` folder is a plain static site. Serve it from any web server. It has to be
`localhost` or HTTPS, because browsers only allow the camera on secure origins.

## Troubleshooting

| Problem | Fix |
|---|---|
| `Found another Vite dev process for this project at http://localhost:5175/` | The game is already running. Open the URL, or stop the other `npm run dev` (Ctrl+C in its terminal) |
| "Camera permission denied" | Allow the camera from the icon in the address bar. Use Chrome or Edge; the Claude preview pane blocks cameras |
| "Camera is busy" | Close Teams, Zoom, or other apps and tabs using the camera, then reload |
| Calibration never finishes | Face the camera and add light in front of you (not behind). Keep your whole face in the corner preview |
| Steering is too fast or too slow | Change **Head sensitivity** on the menu, then press **C** to recalibrate |
| Eyes-closed pause doesn't trigger | Close your eyes fully for a full second and watch the **Pause (eyes)** bar pass its red mark |
| No sound | Press **M**. Browsers start audio only after your first click or key press |

More cases are in [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md).

## More documentation

| Document | For |
|---|---|
| [docs/HOW-IT-WORKS.md](docs/HOW-IT-WORKS.md) | Architecture, the face-to-controls pipeline, the game loop, rendering, audio |
| [docs/STORY.md](docs/STORY.md) | The story, every film shot by shot, radio messages, how to edit a film |
| [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) | Tests, tuning numbers, debug helpers, adding content, coding rules |
| [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md) | Camera, face tracking, performance and dev-server problems |

## Privacy

Camera frames are processed in the browser by MediaPipe and thrown away. Nothing is uploaded,
recorded or stored. The only saved data is your best scores and settings in `localStorage`
(keys starting with `space-rider:`).
