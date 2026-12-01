# How Space Rider works

[← Back to README](../README.md)

This page explains the moving parts: how a webcam frame becomes a steering value, how the game
decides what you hit, how the 3D scene is drawn, and how the films play. It is written for someone
new to computer vision and game code.

---

## 1. The big picture

```text
 webcam ──► faceTracker.ts ──► faceSignals.ts ──► controls.ts ──┐
           (MediaPipe: 478     (yaw, pitch, eye    (calibrate,   │  steerX, steerY,
            face points +       openness, mouth)    smooth,      ├─► boost, pause
            52 blendshapes)                         thresholds)  │
 keyboard ─────────────────────► keyboard.ts ────────────────────┘
                                                                 ▼
                         main.ts  (screens + one loop per animation frame)
                           │
            ┌──────────────┼───────────────────┬──────────────────┐
            ▼              ▼                   ▼                  ▼
      game/logic.ts   game/world.ts       game/audio.ts      story/player.ts
      rules, score,   three.js scene      sound effects,     films: camera shots,
      collisions      (draws the state)   music              subtitles, cards
```

Two design rules hold the code together:

1. **Logic doesn't touch the browser.** `logic.ts`, `faceSignals.ts` and `controls.ts` take plain
   numbers and return plain numbers. That's why the 22 tests run in Node with no camera, no WebGL and
   no DOM.
2. **The scene only draws the state.** `world.ts` reads the `Game` object every frame and moves the
   meshes to match it. It never decides whether you scored.

## 2. From face to controls

### 2.1 Face tracking (`faceTracker.ts`)

- `getUserMedia` opens the webcam at 640×480.
- Each animation frame, the current video frame goes to **MediaPipe Face Landmarker** in VIDEO mode.
  VIDEO mode needs a timestamp that always goes up, so the code never sends the same time twice.
- MediaPipe returns:
  - **478 landmarks**: 3D points on the face, in 0..1 image coordinates.
  - **52 blendshapes**: scores from 0 to 1 for expressions such as `jawOpen`, `eyeBlinkLeft` and
    `eyeBlinkRight`.
- It tries the GPU first and falls back to the CPU if WebGL isn't available.
- The WASM runtime and the model file are served from `public/`, so nothing comes from a CDN.

### 2.2 Signals (`faceSignals.ts`)

**Head direction.** The nose tip (point 1) is compared with the midpoint of the two outer eye corners
(points 33 and 263). The offset is divided by the distance between the eyes:

```text
yaw   = -(nose.x - eyeMid.x) / eyeDistance     (+ = head turned to the player's right)
pitch =  (nose.y - eyeMid.y) / eyeDistance     (+ = head tilted down)
```

Dividing by the eye distance makes the number the same whether you sit close to the camera or far
from it. The camera image isn't mirrored, so yaw is negated to make "turn right" mean "steer right".

**Eye openness.** For each eye, the gap between the upper and lower lid is divided by the width of
the eye. This is like the well-known *eye aspect ratio*. Lid points are 159/145 and 386/374; corner
points are 33/133 and 263/362. The larger of the two eyes is used, so one squinting eye doesn't count
as closed.

**Eyes-closed score.** Blink blendshapes alone aren't reliable: on some faces they stay around 0.35
with the eyes shut. So two measures are combined, and the higher one wins:

```text
geometric = how far eye openness has dropped from YOUR open-eye baseline
            (0 at 60 % of the baseline, 1 at 25 %)
closed    = max( min(blinkLeft, blinkRight), geometric )
```

`min` of the two blinks means a wink doesn't count. The baseline comes from calibration.

### 2.3 Turning signals into controls (`controls.ts`)

`FaceControls` has three phases:

| Phase | Time | What happens |
|---|---|---|
| `warmup` | 1 s | Ignore frames. Many webcams send dark or over-exposed frames while they adjust |
| `calibrating` | 2 s | Collect yaw, pitch and eye openness. The **median** becomes "neutral" and the open-eye baseline. The median ignores the odd bad frame, where an average wouldn't |
| `ready` | — | Produce controls |

Losing the face for a single frame doesn't restart calibration. Losing it for longer does.

When `ready`:

- **Steering:**

  ```text
  steerX = clamp( (yaw   - neutral.yaw)   × sensitivity / rangeX , -1, 1)
  steerY = clamp( -(pitch - neutral.pitch) × sensitivity / rangeY , -1, 1)   (head up → fly up)
  ```

  Yaw and pitch are smoothed (next point) before the neutral position is subtracted.

  `rangeX = 0.20` and `rangeY = 0.13` are how many eye-distances of head turn reach the tunnel edge at
  sensitivity 1. Pitch has a smaller range because people can tilt their head less than they can turn
  it.
- **Smoothing:** each axis goes through a **One-Euro filter** (`filters.ts`). It smooths heavily when
  you move slowly, which removes jitter, and lightly when you move fast, which removes lag.
- **Boost:** uses `Hysteresis`. It turns on when `jawOpen` goes above 0.45 and off when it drops below
  0.25. With two thresholds, a half-open mouth doesn't make boost flicker on and off.
- **Pause:** uses `HoldTrigger`. The eyes-closed score must stay above 0.45 for 1000 ms. It then fires
  **once** and has to drop below 0.25 before it can fire again. A normal blink (about 150 ms) never
  reaches the hold time.
- **Face lost:** if no face has been seen for 800 ms, `faceLost` is set and `main.ts` pauses the game.

Keyboard input (`keyboard.ts`) is added to the face steering, so you can use either or both.

## 3. The game rules (`game/logic.ts`)

The world is a tunnel. The glider sits near z = 0 and moves only in x/y, within a tunnel radius of 6.
Everything else **comes towards you** along z at the current speed.

- Objects (rings, orbs, rocks) appear at z = −170 and are removed after z = +10.
- An object is **judged once, the moment it crosses z = 0**:
  - **Ring:** if the glider is inside the opening, it's a pass (points, combo +1, a little energy).
    Otherwise it's a miss and the combo resets.
  - **Orb:** if it's within reach, +5 points and a little energy.
  - **Rock:** if it's within reach and you're not invulnerable, you lose a life and get 1.5 s of
    invulnerability.
- **Scoring:** a ring is worth `10 × (1 + min(combo, 20)/5)`, doubled while boosting. Distance adds a
  little too.
- **Boost:** speed × 1.6. Energy drains 0.45 per second while boosting and recharges 0.12 per second
  otherwise. Rings (+0.05) and orbs (+0.04) refill it a little.
- **Speed** rises from the difficulty's base speed to its maximum over the run.
- **Spawning** uses a seeded random generator (mulberry32). The same seed always gives the same level,
  which is how the tests check that "a perfect pilot passes every ring". The spawner keeps every ring
  reachable and keeps rocks off the ring path.
- **Story goal:** with `goal > 0`, reaching that distance ends the run as `"won"` and gives a bonus of
  100 per life left. The last 60 m have no new groups and the last 200 m have no rocks, so the finish
  is clear.

`Game.step(dt, input)` advances everything by `dt` seconds and returns a list of **events** such as
`ring`, `miss`, `orb`, `hit`, `over` and `goal`. `main.ts` turns those events into sounds, toasts and
radio messages. The rules don't know about any of that.

## 4. Drawing the world (`game/world.ts`)

- A `THREE.Scene` with a `PerspectiveCamera` (70° field of view, widening to 82° while boosting to
  give a sense of speed).
- `THREE.Fog` from 40 to 175 units fades distant objects into the background. It adds depth and hides
  objects popping in at z = −170.
- **Stars** are a `THREE.Points` cloud that scrolls past and wraps around.
- **Glider, rings, orbs and rocks** are simple meshes with emissive (self-lit) materials, so they glow
  without expensive lighting. Each game object gets a mesh, matched by its id. Geometry and materials
  are shared between objects of the same kind, which keeps memory use low.
- The glider banks and pitches with your steering. The camera follows it loosely from behind and a
  little above, and shakes when you're hit.
- Rings you've passed fade out.
- `renderCinematic()` draws the same scene for the films with longer fog (80–360) and the tunnel
  guides hidden. `resetForPlay()` restores the play settings.

## 5. Sound (`game/audio.ts`)

There are no audio files. Every sound is built from Web Audio oscillators and noise:

- **Effects:**
  - ring chime (its pitch rises with the combo)
  - orb ping
  - miss tone
  - hit buzz
  - pause and resume tones
  - "calibrated" beep
  - countdown beeps
  - game-over tones
- **Music:** a soft pad that loops a four-chord progression for each mood:
  - `calm`: Am F G Em
  - `triumph`: C G Am F
  - `sad`: Dm B♭ Cm A
- **Stings:** short chords for title cards.
- Browsers block audio until the first click or key press, so `unlock()` runs on the first input.
  **M** mutes everything.

## 6. Films (`story/`)

The films are played **live by the game engine**, not loaded as video files. This keeps them small,
sharp at any screen size and in the same style as the game.

- `script.ts` describes each film as a list of **shots**. A shot has:
  - a duration;
  - an `update(ctx, p)` function that places the camera and glider for progress `p` from 0 to 1;
  - optional subtitle lines, a title card, fades, a star-scroll speed and a red tint.

  Because each shot is a function of `p`, it looks the same every time and can be skipped at any
  point.
- `stage.ts` builds the props for each film:
  - Haven station: a ring, spire, hub, spokes and 40 windows that light up with "power";
  - the 7 Lumen Gates, which can be lit one by one;
  - 14 beacon shards;
  - nebula sprites.

  `setup("intro" | "win" | "lose" | "approach")` arranges them for each film.
- `player.ts` plays a film:
  - letterbox bars;
  - typewriter subtitles at 42 characters per second;
  - title cards (`{stats}` is replaced with your run's results);
  - fades to and from black;
  - the credits roll;
  - Skip.

  `play()` returns a Promise that resolves when the film ends or is skipped, so `main.ts` can simply
  `await` it.
- The films use the real clock, `min(0.5, frameTime)`. If the browser throttles the frame rate (for
  example in a hidden tab), a film still finishes on time instead of crawling.

## 7. Screens (`main.ts`)

```text
menu ──► cutscene (intro, story mode) ──► calibrating (face only) ──► countdown ──► playing
  ▲                                                                                  │   ▲
  │                                                                       pause ◄────┤   │
  │                                                                       (P / eyes / face lost)
  └──── over (results) ◄── cutscene (win / lose, story mode) ◄── out of lives / reached Haven
```

- The face camera and model start loading **while the intro plays**, so there's no wait afterwards.
- Radio messages (`radio(key, who, text)`) each show at most once per run.
- During play the loop reads input, calls `game.step()`, handles events, updates the HUD and renders.
  During films it calls `player.update()` and `world.renderCinematic()`.
