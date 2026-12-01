<div align="center">

<img src="media/screenshots/intro-title.jpg" alt="Space Rider - Chapter 1: Light the Way" width="100%">

# Space Rider

**A hands-free 3D space game for the browser. Steer with your head.**

Turn your head to fly, open your mouth to boost, and close your eyes to pause.
No hands, no controller, no install. It runs entirely in your browser.

[![CI](https://github.com/Guruprasads04/face-game-Space-ride/actions/workflows/ci.yml/badge.svg)](https://github.com/Guruprasads04/face-game-Space-ride/actions/workflows/ci.yml)
[![Deploy](https://github.com/Guruprasads04/face-game-Space-ride/actions/workflows/pages.yml/badge.svg)](https://github.com/Guruprasads04/face-game-Space-ride/actions/workflows/pages.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-3fe0ff.svg)](LICENSE)
![three.js](https://img.shields.io/badge/three.js-0.187-black?logo=three.js)
![MediaPipe](https://img.shields.io/badge/MediaPipe-Face%20Landmarker-0097A7?logo=google)
![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)

### [▶ Play in your browser](https://guruprasads04.github.io/face-game-Space-ride/) · [🎬 Watch the trailer](media/trailer.mp4) · [Quick start](#quick-start) · [Docs](#documentation)

</div>

---

## Trailer

<div align="center">

<a href="media/trailer.mp4"><img src="media/demo.gif" alt="Space Rider gameplay - click to watch the full trailer" width="720"></a>

*Gameplay on autopilot. Click it for the full 47-second trailer (MP4).*

</div>

## Why Space Rider?

Most games assume two working hands. Space Rider needs only **head movement**, so people with limited
hand or arm mobility can play it. It's also just a fun way to play.

- 🧠 **Face tracking in the browser.** Google's MediaPipe Face Landmarker follows 478 points on your
  face at webcam speed.
- 🔒 **Private by design.** Video is processed on your device and never uploaded, recorded or stored.
- 🎬 **A real story.** "Chapter 1: Light the Way" has cinematic intro, victory and game-over films,
  plus radio chatter during the flight.
- ♿ **Accessible.** A Relaxed difficulty, adjustable sensitivity, one-tap recalibration, and blink-proof
  controls. It pauses itself if it loses your face.
- ⚡ **Light.** No game engine, no audio files, no CDN. The game works offline once installed.

## Screenshots

<table>
  <tr>
    <td width="50%"><img src="media/screenshots/gameplay.jpg" alt="Flying through a lit gate with a combo, radio message from Haven Control"></td>
    <td width="50%"><img src="media/screenshots/menu.jpg" alt="Main menu with mode, difficulty and head sensitivity"></td>
  </tr>
  <tr>
    <td align="center"><b>Fly through the Lumen Gates.</b> Build combos and listen to Haven Control.</td>
    <td align="center"><b>Menu.</b> Story or Endless mode, three difficulties, head sensitivity.</td>
  </tr>
  <tr>
    <td><img src="media/screenshots/intro-haven.jpg" alt="Intro film: Haven station in the dark nebula"></td>
    <td><img src="media/screenshots/intro-gates-lighting.jpg" alt="Intro film: the glider relights a gate"></td>
  </tr>
  <tr>
    <td align="center"><b>Intro film.</b> Haven, the last station in the Veil, is freezing.</td>
    <td align="center"><b>Your mission.</b> Carry the last spark and relight every gate.</td>
  </tr>
  <tr>
    <td><img src="media/screenshots/win-card.jpg" alt="Victory: The Way Is Lit, with the run's stats"></td>
    <td><img src="media/screenshots/lose-card.jpg" alt="Game over: Signal Lost"></td>
  </tr>
  <tr>
    <td align="center"><b>Victory.</b> Reach Haven and watch the station come back to life.</td>
    <td align="center"><b>Signal lost.</b> Run out of lives and the Veil wins this time.</td>
  </tr>
</table>

<details>
<summary>More screenshots</summary>

| | |
|---|---|
| ![Title card: The Veil](media/screenshots/intro-veil.jpg) | ![Haven powering up](media/screenshots/win-haven.jpg) |
| ![Credits](media/screenshots/credits.jpg) | ![Pause screen](media/screenshots/pause.jpg) |

</details>

---

## Quick start

**Play online:** open the **[live demo](https://guruprasads04.github.io/face-game-Space-ride/)** in
Chrome or Edge and allow the camera.

**Run it locally.** You need Node.js 22.18 or newer, Chrome or Edge, and a webcam (optional; the
keyboard works too).

```powershell
git clone https://github.com/Guruprasads04/face-game-Space-ride.git
cd face-game-Space-ride
npm install
npm run dev
```

Open **http://localhost:5175**, choose **Play with face**, allow the camera, and look at the centre
of the screen for 2 seconds while it calibrates. Then fly.

`npm install` copies the MediaPipe WASM runtime into `public/wasm/` and downloads the face model
(about 3.6 MB) into `public/models/` the first time. If the download is blocked, it prints a
`curl.exe` command to fetch it by hand.

## Controls

| Action | Face | Keyboard |
|---|---|---|
| Steer | Turn your head left/right, tilt it up/down | Arrows or WASD |
| Boost (2× points, uses energy) | Open your mouth | Space |
| Pause / resume | Close both eyes for 1 second | P or Esc |
| Recalibrate | | C |
| Sound on/off | | M |
| Skip a film | | Enter, Esc or Space |

Face and keyboard can be used together. During play, a small webcam panel shows two bars: how open
your mouth is (boost) and how closed your eyes are (pause). The red mark on each bar is its threshold.

## How to play

| Thing | What it does |
|---|---|
| **Gate** (glowing ring) | Fly through it: +10 points, up to +50 with a combo, and a little boost energy |
| **Gold orb** | +5 points and a little boost energy |
| **Debris** (rock) | Costs a life, followed by 1.5 s of invulnerability |
| **Boost** | 1.6× speed and 2× points. Drains energy; energy recharges slowly when you're not boosting |

| Difficulty | Lives | Speed | Gate size | Debris | Distance to Haven |
|---|---|---|---|---|---|
| **Relaxed** | 5 | slow | big | few | 2200 m |
| **Normal** | 3 | medium | medium | some | 3200 m |
| **Hard** | 3 | fast | small | many | 4500 m |

Relaxed is meant for players with limited head movement. **Endless** mode has no finish line.

## The story

> **2187.** Haven, the last station inside a dark nebula called the **Veil**, lives on the light of
> the **Lumen Gates**. A storm shattered the gate beacon, the gates went dark, and the station is
> freezing. You are **Drift**, the last glider pilot. **Ada Reyes** at Haven Control talks you
> through it over the radio.

| Film | When it plays | Length |
|---|---|---|
| Intro | Starting Story mode, or **Watch intro** on the menu | ~50 s |
| Victory + credits | Reaching Haven | ~34 s + credits |
| Signal lost | Losing all lives | ~16 s |

The films aren't video files. The engine plays them live from a script of camera shots, so they stay
sharp at any screen size and cost no download. See [docs/STORY.md](docs/STORY.md).

## Accessibility

- **Head sensitivity** slider (0.3–2) on the menu.
- **Calibration** takes wherever your head rests as "straight ahead". Press **C** to redo it at any
  time.
- **Blink-proof pause.** It needs a deliberate 1-second eye close.
- **Flicker-free boost.** Separate on and off thresholds (hysteresis).
- **Auto-pause** if your face is lost for more than 0.8 s.
- **Keyboard fallback** for every action.

## How it works

```text
webcam → MediaPipe Face Landmarker → head yaw/pitch, mouth, eyes → calibrate + smooth → steer / boost / pause
                                                                                        ↓
                         three.js scene  ←  game rules (pure, tested)  ←  main loop  ←  keyboard
```

- **Head direction** is the nose tip's offset from the midpoint between the eyes, divided by the eye
  distance. That makes it the same whether you sit near the camera or far from it.
- **Smoothing** uses a One-Euro filter: smooth when you move slowly, responsive when you move fast.
- **Eyes closed** combines MediaPipe's blink scores with an eyelid-gap measure, compared against your
  own calibrated open-eye level.

Full walkthrough: [docs/HOW-IT-WORKS.md](docs/HOW-IT-WORKS.md).

## Tech stack

| | |
|---|---|
| Rendering | [three.js](https://threejs.org/) 0.187 (WebGL) |
| Face tracking | [MediaPipe Face Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker) (`@mediapipe/tasks-vision` 1.2.3, WASM, GPU with CPU fallback) |
| Audio | Web Audio API; every sound and the music are synthesised |
| Language and build | TypeScript 7, Vite 8 |
| Tests | Node's built-in `node:test`: 22 tests, no browser needed |
| CI / hosting | GitHub Actions and GitHub Pages |

## Project structure

```text
├─ index.html              all screens: HUD, radio, cutscene layer, menu, calibration, pause, results
├─ src/
│  ├─ main.ts              screens and main loop
│  ├─ game/                logic.ts (rules), world.ts (three.js scene), audio.ts (sound)
│  ├─ input/               faceTracker.ts, faceSignals.ts, controls.ts, filters.ts, keyboard.ts
│  └─ story/               script.ts (the films), player.ts (playback), stage.ts (story props)
├─ tests/                  unit tests
├─ scripts/copy-assets.mjs sets up public/wasm and public/models
├─ docs/                   detailed documentation
└─ media/                  screenshots, demo GIF and trailer
```

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server on http://localhost:5175 with hot reload |
| `npm test` | Run the unit tests |
| `npm run build` | Type-check, then build a static site into `dist/` |
| `npm run preview` | Serve the built site locally |

The built site has to be served from `localhost` or over HTTPS, because browsers only allow the
camera on secure pages.

## Documentation

| Document | For |
|---|---|
| [How it works](docs/HOW-IT-WORKS.md) | Architecture, face-to-controls pipeline, game loop, rendering, audio, films |
| [Story](docs/STORY.md) | The story, every film shot by shot, radio messages, editing a film |
| [Development](docs/DEVELOPMENT.md) | Tests, tuning numbers, debug helpers, adding content |
| [Troubleshooting](docs/TROUBLESHOOTING.md) | Camera, face tracking, performance and setup problems |
| [Contributing](CONTRIBUTING.md) | How to propose changes |
| [Changelog](CHANGELOG.md) | Release history |

## Troubleshooting

| Problem | Fix |
|---|---|
| "Camera permission denied" | Allow the camera from the icon in the address bar. Use Chrome or Edge |
| "Camera is busy" | Close Teams, Zoom, or other apps and tabs using the camera, then reload |
| Calibration never finishes | Face the camera with light **in front** of you, and keep your whole face in the preview |
| Steering too fast or slow | Change **Head sensitivity**, then press **C** |
| No sound | Press **M**. Audio starts after your first click or key press |

More in [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md).

## Privacy

Camera frames are processed in your browser and thrown away. Nothing is uploaded, recorded or
stored. The only saved data is your settings and best scores, kept in `localStorage`. See
[SECURITY.md](SECURITY.md).

## Contributing

Ideas, bug reports and pull requests are welcome, especially accessibility improvements. Read
[CONTRIBUTING.md](CONTRIBUTING.md) first.

## License

[MIT](LICENSE) © 2026 Guruprasad S

<div align="center">
<sub>Built with three.js and MediaPipe. The story, art and sounds are original.</sub>
</div>
