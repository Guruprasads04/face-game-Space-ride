# Contributing to Space Rider

Thanks for your interest! Bug reports, ideas and pull requests are all welcome. That especially
includes anything that makes the game easier to play hands-free.

## Getting started

```powershell
git clone https://github.com/Guruprasads04/face-game-Space-ride.git
cd face-game-Space-ride
npm install
npm run dev        # http://localhost:5175
```

Read [docs/HOW-IT-WORKS.md](docs/HOW-IT-WORKS.md) for the architecture, and
[docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) for tuning numbers, debug helpers and how to add content.

## Before you open a pull request

1. `npm test` passes, and you've added a test if you changed game rules or face controls.
2. `npm run build` passes (type-check + bundle).
3. You've played the change in Chrome or Edge.
4. If you changed controls, numbers or behaviour, the README or docs say so.

CI runs steps 1 and 2 on every pull request.

## Code rules

- Game rules (`src/game/logic.ts`) and face logic (`src/input/faceSignals.ts`, `controls.ts`) stay
  **pure**: no DOM, three.js or MediaPipe, so they can be tested in Node.
- No TypeScript parameter properties (`erasableSyntaxOnly`). Use the `.ts` extension in imports.
- Use the seeded random generator in `logic.ts`, not `Math.random()`.
- Keep it accessible. Every action must work with head movement alone, and nothing may need fast
  or precise movement on the Relaxed difficulty.

## Reporting bugs

Use the bug report template. The most useful details are your browser, whether you used face or
keyboard, and any red errors from the console (F12).

## Privacy

Never add code that uploads, records or stores camera images. Face tracking must stay in the
browser.
