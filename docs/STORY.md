# Space Rider: the story

[← Back to README](../README.md)

## Chapter 1: Light the Way

**Setting.** It is 2187. **Haven** is a ring-shaped station, the last one left inside the **Veil**,
a dark nebula where no starlight reaches. About two thousand people live there. Haven gets its power
and its way home from the **Lumen Gates**, a line of seven glowing gates lit by a beacon.

**The problem.** A storm shattered the beacon. Its pieces drift through the Veil as debris, the gates
have gone dark, and Haven is down to nine percent power and freezing.

**Characters.**

| Name | Who |
|---|---|
| **Drift** (the player) | The last glider pilot still flying. Calm, a little cheeky |
| **Ada Reyes** | Haven Control. Warm, worried, talks Drift through the mission on the radio |

**The mission.** Drift's glider carries the last spark from the beacon. Flying through a gate relights
it. Gold sparks charge the boost. The beacon debris has to be avoided. Light the way home and come back
to Haven.

---

## The films

Films are scripted in [`src/story/script.ts`](../src/story/script.ts). Times are approximate.

### Intro (about 50 s, music: calm)

| # | Shot | On screen |
|---|---|---|
| 1 | Title card over the nebula | **YEAR 2187 · THE VEIL**, "A dark nebula. One station. One last light." |
| 2 | Slow orbit of Haven, windows flickering | Ada calls for any pilot; power is at nine percent |
| 3 | Along the line of dead gates | Ada explains the storm, the broken beacon and the dark gates |
| 4 | The glider in Haven's hangar | Drift answers. Ada says the glider carries the last spark |
| 5 | The glider launches | Ada: fly through every gate to relight it, use gold sparks, avoid debris |
| 6 | Camera down the line, looking back | The glider flies at the camera and each gate lights up as it passes. Drift: "Light the way." Ada: "Come home." |
| 7 | Title card | **SPACE RIDER**, "Chapter 1: Light the Way" |

The glider's path in shot 6 runs exactly through the centre of every gate (`flightPath()`), and a test
checks this.

### Victory (about 34 s + 16 s credits, music: triumph)

Plays when you reach Haven: 2200 m on Relaxed, 3200 m on Normal, 4500 m on Hard.

| # | Shot | On screen |
|---|---|---|
| 1 | Haven ahead | Ada sees Drift on her scope and says to look behind |
| 2 | Looking back down the gates as they light in a chain | "All seven Lumen Gates, burning bright again!" |
| 3 | Orbit of Haven as its windows light up | Power returns; two thousand people will see the sunrise |
| 4 | Docking | Drift: "Just flying the line, Ada. Open the hangar." |
| 5 | Title card | **MISSION COMPLETE · THE WAY IS LIT**, plus your score, gates and best combo |
| — | Credits roll | |

### Signal lost (about 16 s, music: sad, red tint)

Plays when you lose every life in Story mode.

| # | Shot | On screen |
|---|---|---|
| 1 | The glider drifting among the shards | Drift: hull breached, can see Haven's lights |
| 2 | Haven, far away | Ada calls for Drift with no answer |
| 3 | Title card | **SIGNAL LOST**, "The Veil keeps its secrets... for now." |

Every film can be skipped with Enter, Esc, Space or the Skip button.

---

## Radio messages during play

Each message shows once per run, at the top of the screen.

| When | Who | Message (short) |
|---|---|---|
| Start | Ada | Gate one is dead ahead |
| First ring | Ada | Gate's lit, keep going |
| First miss | Ada | That gate stays dark, aim for the centre |
| First boost | Drift | Punching it! |
| First hit | Ada | Debris strike, avoid the beacon pieces |
| One life left | Ada | Hull's barely holding |
| Combo 10 | Ada | Ten in a row, show-off |
| Combo 25 | Drift | Could do this with my eyes closed... not literally |
| 25 % / 50 % / 75 % | Ada, Ada, Drift | Heaters coming on / engine glow seen from Haven / the gates behind are glowing |
| Final approach | Ada | Haven dead ahead, ease her in |

Haven also appears on the horizon for the last stretch, and that stretch has no debris.

---

## Editing a film

Each film is a `Cutscene`:

```ts
export const INTRO: Cutscene = {
  name: "intro",
  setup: "intro",          // how stage.ts arranges the props
  music: "calm",           // calm | triumph | sad
  shots: [
    {
      dur: 8.5,                                   // seconds
      fadeIn: 1,                                  // optional, from black
      scroll: 4,                                  // optional, star speed
      lines: [{ at: 0.5, who: "ADA", text: "..." }],   // subtitles, `at` = seconds into the shot
      card: { at: 0.3, until: 4.8, title: "...", sub: "...", style: "title" },
      update(c, p) {                              // p goes 0 -> 1 over the shot
        dolly(c, v(0, 2, 20), v(0, 1, 8), v(0, 0, 0), v(0, 0, -20), p);
      },
    },
  ],
};
```

**Helpers in `script.ts`:**

- `dolly(c, from, to, lookFrom, lookTo, p)`: moves the camera along a line with easing.
- `orbit(c, centre, radius, height, angle0, angle1, p)`: circles the camera around a point.
- `placeShip(...)`: positions and angles the glider.
- `c.setEngine(0 | 1 | 2)`: turns the engine glow off, to normal, or to boost.
- `c.stage.setPower(x)` and `c.stage.setGatesLit(n)`: light Haven's windows and the gates.

**Card styles:**

| Style | Use |
|---|---|
| `title` | Cyan italic |
| `chapter` | Thin white |
| `win` | Gold |
| `lost` | Red |

**To preview a film without playing**, run `npm run dev`, open the browser console and run
`spaceDebug.intro()`, `spaceDebug.win()` or `spaceDebug.lose()`. These helpers exist only in the dev build.

After changing the intro gates or flight path, run `npm test`. The "glider flies through the centre
of every gate" test catches a path that misses a gate.
