// Space Rider - wires input, rules, graphics and story together.
//
// Screens:  menu -> [story: intro cutscene] -> (face: calibrating) -> countdown -> playing <-> paused
//           -> [story: win or lose cutscene] -> results
// The menu shows an "attract mode": the glider flies itself in the background.
import { sfx, setMuted, muted, unlock } from "./game/audio.ts";
import { DIFFICULTIES, Game, type GameEvent, type Input, TUNNEL_R, SHIP_R } from "./game/logic.ts";
import { World } from "./game/world.ts";
import { type ControlState, FaceControls } from "./input/controls.ts";
import { cameraErrorHint, FaceTracker } from "./input/faceTracker.ts";
import { Keyboard } from "./input/keyboard.ts";
import { CutscenePlayer } from "./story/player.ts";
import { INTRO, LOSE, WIN, type Speaker } from "./story/script.ts";
import { Stage } from "./story/stage.ts";

type Screen = "menu" | "cutscene" | "calibrating" | "countdown" | "playing" | "paused" | "over";

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

// ---- saved preferences (browser storage can be blocked: always try/catch) ----
const store = {
  get(key: string, fallback: string): string {
    try {
      return localStorage.getItem(`space-rider:${key}`) ?? fallback;
    } catch {
      return fallback;
    }
  },
  set(key: string, value: string): void {
    try {
      localStorage.setItem(`space-rider:${key}`, value);
    } catch {
      /* ignore */
    }
  },
};

let difficulty = store.get("difficulty", "relaxed");
let mode = store.get("mode", "story"); // "story" | "endless"
const controls = new FaceControls({ sensitivity: Number(store.get("sensitivity", "0.8")) });
const keyboard = new Keyboard();
const world = new World($<HTMLCanvasElement>("game"));
const stage = new Stage(world.scene);
const cutscene = new CutscenePlayer(world, stage);
const video = $<HTMLVideoElement>("video");
let tracker: FaceTracker | null = null;
let useFace = false;

let screen: Screen = "menu";
let game = new Game(DIFFICULTIES.normal, 7); // attract-mode game
let face: ControlState | null = null;
let countdownEnd = 0;
let lastCount = -1;
let pauseReason = "";
let approachShown = false;

// ---------------------------------------------------------------- UI helpers
function show(s: Screen): void {
  screen = s;
  $("menu").classList.toggle("hidden", s !== "menu");
  $("calib").classList.toggle("hidden", s !== "calibrating");
  $("countdown").classList.toggle("hidden", s !== "countdown");
  $("pause").classList.toggle("hidden", s !== "paused");
  $("over").classList.toggle("hidden", s !== "over");
  $("hud").classList.toggle("hidden", s === "menu" || s === "cutscene");
  $("cam").classList.toggle("hidden", !useFace || s === "cutscene" || s === "menu");
  $("progress-box").classList.toggle("hidden", game.goal <= 0);
  if (s !== "playing") $("radio").classList.remove("show");
  if (s === "paused") $("pause-msg").textContent = pauseReason || (useFace ? "Close both eyes for 1 s, or press P, to continue." : "Press P to continue.");
}

let toastTimer = 0;
function toast(text: string, bad = false): void {
  const el = $("toast");
  el.textContent = text;
  el.classList.toggle("bad", bad);
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el.classList.remove("show"), 450);
}

// ---- radio: Haven Control talks to you during the flight ----
let radioTimer = 0;
const radioSaid = new Set<string>();
function radio(key: string, who: Speaker, text: string): void {
  if (radioSaid.has(key)) return; // every message only once per run
  radioSaid.add(key);
  $("radio-who").textContent = who === "ADA" ? "ADA REYES · Haven Control" : "DRIFT";
  $("radio-who").className = `who ${who.toLowerCase()}`;
  $("radio-text").textContent = text;
  $("radio").classList.add("show");
  clearTimeout(radioTimer);
  radioTimer = window.setTimeout(() => $("radio").classList.remove("show"), 4800);
}

function bestScore(): number {
  return Number(store.get(`best-${mode}-${difficulty}`, "0"));
}

function refreshMenu(): void {
  for (const b of $("difficulty").querySelectorAll("button")) b.classList.toggle("active", b.dataset.d === difficulty);
  for (const b of $("mode").querySelectorAll("button")) b.classList.toggle("active", b.dataset.m === mode);
  const sens = $<HTMLInputElement>("sens");
  sens.value = String(controls.s.sensitivity);
  $("sens-val").textContent = controls.s.sensitivity.toFixed(1);
  const best = bestScore();
  const what = mode === "story" ? `Story (${DIFFICULTIES[difficulty].storyDistance} m to Haven)` : "Endless";
  $("best").textContent = `${what} · ${DIFFICULTIES[difficulty].name}${best ? ` · best ${best}` : ""}`;
}

function updateHud(): void {
  $("score").textContent = String(Math.floor(game.score));
  $("combo").textContent = game.combo >= 2 ? `combo x${game.combo}` : "";
  $("lives").textContent = "♥".repeat(Math.max(0, game.lives));
  $("energy").style.width = `${game.energy * 100}%`;
  $("speed").textContent = `${Math.round(game.speed * 3.6)} km/h${game.boosting ? "  BOOST" : ""}${muted ? "  (muted)" : ""}`;
  if (game.goal > 0) {
    $("progress").style.width = `${Math.min(100, (game.distance / game.goal) * 100)}%`;
    $("progress-label").textContent = game.remaining > 0 ? `Haven in ${Math.ceil(game.remaining)} m` : "Haven reached";
  }
}

// ---------------------------------------------------------------- webcam corner
const camCanvas = $<HTMLCanvasElement>("cam-overlay");
const camCtx = camCanvas.getContext("2d")!;
let faceFrames = 0;
let faceFound = 0;

function drawCam(): void {
  if (!tracker || !face) return;
  const w = video.videoWidth || 640;
  const h = video.videoHeight || 480;
  if (camCanvas.width !== w) {
    camCanvas.width = w;
    camCanvas.height = h;
  }
  camCtx.clearRect(0, 0, w, h);
  const lms = tracker.landmarks;
  if (lms) {
    camCtx.fillStyle = "rgba(63,224,255,0.55)";
    for (let i = 0; i < lms.length; i += 3) camCtx.fillRect(lms[i].x * w - 1, lms[i].y * h - 1, 2, 2);
    camCtx.fillStyle = "#ffd24a";
    camCtx.beginPath();
    camCtx.arc(lms[1].x * w, lms[1].y * h, 6, 0, Math.PI * 2); // nose tip
    camCtx.fill();
  }
  const s = controls.s;
  const setBar = (id: string, val: number, on: number, active: boolean) => {
    const fill = $(`bar-${id}`);
    fill.style.width = `${Math.min(1, val) * 100}%`;
    fill.classList.toggle("on", active);
    $(`mark-${id}`).style.left = `${on * 100}%`;
  };
  setBar("mouth", face.mouth, s.boostOn, face.boost);
  setBar("eyes", face.eyes, s.pauseOn, face.pauseProgress >= 1);
  const rate = faceFrames ? Math.round((faceFound / faceFrames) * 100) : 0;
  $("cam-status").textContent = `face ${rate}%  ·  sens ${s.sensitivity.toFixed(1)}${face.pauseProgress > 0 && face.pauseProgress < 1 ? `  ·  pause ${Math.round(face.pauseProgress * 100)}%` : ""}`;
}

// ---------------------------------------------------------------- flow
function makeGame(): void {
  world.clear();
  stage.hideAll();
  approachShown = false;
  radioSaid.clear();
  const d = DIFFICULTIES[difficulty];
  game = new Game(d, Date.now(), mode === "story" ? d.storyDistance : 0);
}

/** Fresh run without recalibrating (Play again, keyboard). */
function newGame(): void {
  makeGame();
  startCountdown();
}

function startCountdown(): void {
  countdownEnd = performance.now() + 3000;
  lastCount = -1;
  show("countdown");
}

async function startFace(): Promise<string | null> {
  try {
    if (!tracker) {
      tracker = new FaceTracker(video);
      await tracker.start(() => {});
    }
    return null;
  } catch (e) {
    tracker = null;
    return cameraErrorHint(e);
  }
}

async function start(withFace: boolean): Promise<void> {
  unlock(); // audio may only start after a click
  $("menu-msg").textContent = withFace ? "Starting camera..." : "";
  useFace = withFace;
  // the camera and model load in the background while the intro plays
  const facePromise = withFace ? startFace() : Promise.resolve(null);
  if (mode === "story") {
    show("cutscene");
    await cutscene.play(INTRO);
  }
  const error = await facePromise;
  if (error) {
    useFace = false;
    $("menu-msg").textContent = error;
    toMenu();
    return;
  }
  $("menu-msg").textContent = "";
  makeGame();
  if (withFace) {
    controls.recalibrate();
    game.state = "paused"; // frozen behind the calibration screen
    show("calibrating");
  } else startCountdown();
}

function recalibrate(): void {
  if (!useFace) return;
  controls.recalibrate();
  game.state = "paused";
  show("calibrating");
}

function pause(reason = ""): void {
  if (screen !== "playing") return;
  pauseReason = reason;
  game.state = "paused";
  sfx.pause();
  show("paused");
}

function resume(): void {
  if (screen !== "paused") return;
  pauseReason = "";
  sfx.resume();
  game.state = "playing";
  show("playing");
}

function toMenu(): void {
  cutscene.skip();
  makeGame();
  game = new Game(DIFFICULTIES.normal, 7);
  show("menu");
  refreshMenu();
}

function stats(): string {
  const bonus = game.state === "won" ? ` · +${game.lives * 100} life bonus` : "";
  return `${Math.floor(game.score)} points · ${game.rings} gates lit · best combo x${game.bestCombo}${bonus}`;
}

async function endRun(won: boolean): Promise<void> {
  const score = Math.floor(game.score);
  const prev = bestScore();
  if (score > prev) store.set(`best-${mode}-${difficulty}`, String(score));
  if (mode === "story") {
    show("cutscene");
    await cutscene.play(won ? WIN : LOSE, stats());
  }
  $("over-title").textContent = mode === "endless" ? "Game over" : won ? "Haven is saved" : "Signal lost";
  $("final-score").textContent = String(score);
  $("final-stats").textContent = `${game.rings} gates · best combo x${game.bestCombo} · ${Math.round(game.distance)} m · ${DIFFICULTIES[difficulty].name}`;
  $("new-best").textContent = score > prev ? "New best score!" : `Best: ${Math.max(prev, score)}`;
  show("over");
}

function handleEvents(events: GameEvent[]): void {
  for (const ev of events) {
    if (ev.type === "ring") {
      sfx.ring(ev.combo);
      toast(`+${ev.points}${ev.combo >= 2 ? `  x${ev.combo}` : ""}`);
      radio("first-ring", "ADA", "Gate's lit! I can see it from here. Keep going!");
      if (ev.combo === 10) radio("combo10", "ADA", "Ten gates in a row! Okay, show-off.");
      if (ev.combo === 25) radio("combo25", "DRIFT", "Twenty-five! I could do this with my eyes closed. ...Not literally.");
    } else if (ev.type === "orb") sfx.orb();
    else if (ev.type === "miss") {
      sfx.miss();
      radio("first-miss", "ADA", "You missed a gate - that one stays dark. Aim for the centre.");
    } else if (ev.type === "hit") {
      sfx.hit();
      world.bump();
      toast(ev.livesLeft > 0 ? "Ouch!" : "", true);
      if (ev.livesLeft === 1) radio("last-life", "ADA", "Hull's barely holding! One more hit and you're done.");
      else radio("first-hit", "ADA", "Debris strike! Those are pieces of the old beacon - avoid them.");
    } else if (ev.type === "over") {
      sfx.over();
      void endRun(false);
    } else if (ev.type === "goal") {
      sfx.resume();
      void endRun(true);
    }
  }
}

/** Story chatter tied to progress. */
function storyRadio(): void {
  if (game.goal <= 0) return;
  const f = game.distance / game.goal;
  if (game.time > 1) radio("start", "ADA", "Gate one is dead ahead. Thread the needle, Drift.");
  if (game.boosting) radio("boost", "DRIFT", "Punching it!");
  if (f > 0.25) radio("q1", "ADA", "A quarter of the way. Haven's heaters are flickering back on.");
  if (f > 0.5) radio("q2", "ADA", "Halfway! We can see your engine glow from the observation deck.");
  if (f > 0.75) radio("q3", "DRIFT", "Ada, the gates behind me... they're all glowing.");
  if (game.remaining < 260) radio("home", "ADA", "Haven dead ahead! Ease her in, Drift.");

  // the station appears in the distance for the final approach
  if (game.remaining < 330) {
    if (!approachShown) {
      stage.setup("approach");
      stage.setPower(0.35);
      approachShown = true;
    }
    stage.station.position.z = -game.remaining - 10;
  }
}

/** Attract mode: steer towards the next ring that hasn't passed yet. */
function autopilot(): Input {
  const next = game.entities.filter((e) => e.kind === "ring" && e.z < -2).sort((a, b) => b.z - a.z)[0];
  const reach = TUNNEL_R - SHIP_R - 0.4;
  return { steerX: next ? next.x / reach : 0, steerY: next ? next.y / reach : 0, boost: false };
}

let demoPilot = false; // dev only: spaceDebug.autopilot() flies for you (for recording demos)

// ---------------------------------------------------------------- main loop
let last = performance.now();
function frame(now: number): void {
  const rawDt = Math.max(0, (now - last) / 1000);
  const dt = Math.min(0.1, rawDt); // gameplay: never jump more than 0.1 s at once
  last = now;
  keyboard.update(dt);
  const keys = keyboard.takePressed();

  if (screen === "cutscene") {
    if (keys.some((k) => k === "enter" || k === "escape" || k === " ")) cutscene.skip();
    cutscene.update(Math.min(0.5, rawDt), now); // films follow the real clock, even on a slow PC
    requestAnimationFrame(frame);
    return;
  }

  // one-shot keys
  for (const k of keys) {
    if (k === "m") setMuted(!muted);
    if ((k === "p" || k === "escape") && screen === "playing") pause();
    else if ((k === "p" || k === "escape") && screen === "paused") resume();
    if (k === "c" && (screen === "playing" || screen === "paused")) recalibrate();
    if (k === "enter" && screen === "over") newGame();
  }

  // face input: only when the camera delivered a new frame
  if (useFace && tracker) {
    const reading = tracker.read(now);
    if (reading !== undefined) {
      faceFrames++;
      if (reading) faceFound++;
      if (faceFrames > 90) {
        faceFrames /= 2;
        faceFound /= 2;
      }
      face = controls.update(reading, now);
      drawCam();
      if (screen === "calibrating") {
        $("calib-bar").style.width = `${face.calibProgress * 100}%`;
        $("calib-title").textContent = face.phase === "warmup" ? "Starting camera..." : "Look at the centre of the screen";
        $("calib-msg").textContent = face.faceLost ? "No face found - face the camera, add light in front of you" : "";
        if (controls.isReady) {
          sfx.calibrated();
          game.state = "playing";
          startCountdown();
        }
      } else if (face.pauseToggled) {
        if (screen === "playing") pause();
        else if (screen === "paused") resume();
      }
      if (screen === "playing" && face.faceLost) pause("Face lost - look at the camera, then close both eyes for 1 s (or press P).");
    }
  }

  // countdown
  if (screen === "countdown") {
    const left = Math.ceil((countdownEnd - now) / 1000);
    if (left !== lastCount) {
      lastCount = left;
      $("countdown").textContent = left > 0 ? String(left) : "GO!";
      sfx.count(left <= 0);
    }
    if (now >= countdownEnd + 300) {
      game.state = "playing";
      show("playing");
    }
  }

  // simulate
  if (screen === "menu") {
    game.step(dt, autopilot());
    if (game.state === "over") game = new Game(DIFFICULTIES.normal, Date.now());
  } else if (screen === "playing") {
    const useKeys = !useFace || keyboard.active || !controls.isReady;
    const input: Input = demoPilot
      ? { ...autopilot(), boost: game.energy > 0.5 }
      : {
          steerX: useKeys ? keyboard.steerX : (face?.steerX ?? 0),
          steerY: useKeys ? keyboard.steerY : (face?.steerY ?? 0),
          boost: keyboard.boost || (useFace && !!face?.boost),
        };
    handleEvents(game.step(dt, input));
    if (screen === "playing") storyRadio();
  }

  if (screen !== "menu") updateHud();
  stage.update(dt, now / 1000);
  // (handleEvents may have just started an ending cutscene)
  if ((screen as Screen) !== "cutscene") world.render(game, dt, now / 1000);
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------- buttons
$("play-face").addEventListener("click", () => void start(true));
$("play-keys").addEventListener("click", () => void start(false));
$("watch-intro").addEventListener("click", async () => {
  unlock();
  show("cutscene");
  await cutscene.play(INTRO);
  toMenu();
});
$("resume").addEventListener("click", resume);
$("recal").addEventListener("click", recalibrate);
$("to-menu").addEventListener("click", toMenu);
$("again").addEventListener("click", () => {
  if (useFace && !controls.isReady) {
    makeGame();
    recalibrate();
  } else newGame();
});
$("over-menu").addEventListener("click", toMenu);
for (const b of $("difficulty").querySelectorAll<HTMLButtonElement>("button")) {
  b.addEventListener("click", () => {
    difficulty = b.dataset.d ?? "relaxed";
    store.set("difficulty", difficulty);
    refreshMenu();
  });
}
for (const b of $("mode").querySelectorAll<HTMLButtonElement>("button")) {
  b.addEventListener("click", () => {
    mode = b.dataset.m ?? "story";
    store.set("mode", mode);
    refreshMenu();
  });
}
$<HTMLInputElement>("sens").addEventListener("input", (e) => {
  controls.s.sensitivity = Number((e.target as HTMLInputElement).value);
  store.set("sensitivity", String(controls.s.sensitivity));
  refreshMenu();
});

// Dev-only shortcuts for testing the films from the browser console:
//   spaceDebug.win()  spaceDebug.lose()  spaceDebug.intro()  spaceDebug.autopilot(true)
if (import.meta.env.DEV) {
  const playFilm = async (film: typeof INTRO) => {
    unlock();
    show("cutscene");
    await cutscene.play(film, "1234 points · 42 gates lit · best combo x17 · +300 life bonus");
    toMenu();
  };
  Object.assign(window, { spaceDebug: { win: () => playFilm(WIN), lose: () => playFilm(LOSE), intro: () => playFilm(INTRO), autopilot: (on = true) => (demoPilot = on) } });
}

refreshMenu();
show("menu");
requestAnimationFrame(frame);
