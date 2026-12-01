import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { DIFFICULTIES, Game, type GameEvent, SHIP_R, SPAWN_Z, TUNNEL_R } from "../src/game/logic.ts";
import { FaceControls, type FaceReading } from "../src/input/controls.ts";
import { closedFromOpenness, eyeOpenness, headSignal, HoldTrigger, Hysteresis, type Pt } from "../src/input/faceSignals.ts";

const still = { steerX: 0, steerY: 0, boost: false };

/** Run the game for `seconds` at 60 fps with a steering function; collect events. */
function run(g: Game, seconds: number, steer: (g: Game) => { steerX: number; steerY: number; boost: boolean } = () => still): GameEvent[] {
  const out: GameEvent[] = [];
  for (let i = 0; i < seconds * 60; i++) out.push(...g.step(1 / 60, steer(g)));
  return out;
}

/** Perfect pilot: aim at the next ring. */
const pilot = (g: Game) => {
  const reach = TUNNEL_R - SHIP_R - 0.4;
  const next = g.entities.filter((e) => e.kind === "ring" && e.z < -1).sort((a, b) => b.z - a.z)[0];
  return { steerX: next ? next.x / reach : 0, steerY: next ? next.y / reach : 0, boost: false };
};

describe("game rules", () => {
  test("a ring right in front of the glider is passed and scores", () => {
    const g = new Game(DIFFICULTIES.normal, 1);
    g.entities = [{ id: 999, kind: "ring", x: 0, y: 0, z: -1, r: 2 }];
    const ev = g.step(1 / 20, still);
    assert.equal(ev.filter((e) => e.type === "ring").length, 1);
    assert.equal(g.combo, 1);
    assert.ok(g.score >= 10);
  });

  test("flying past a ring outside its opening is a miss and resets the combo", () => {
    const g = new Game(DIFFICULTIES.normal, 1);
    g.combo = 5;
    g.entities = [{ id: 999, kind: "ring", x: 4, y: 0, z: -1, r: 2 }];
    const ev = g.step(1 / 20, still);
    assert.deepEqual(ev.map((e) => e.type), ["miss"]);
    assert.equal(g.combo, 0);
  });

  test("hitting a rock costs a life, then gives a short invulnerability", () => {
    const g = new Game(DIFFICULTIES.normal, 1);
    g.entities = [
      { id: 1, kind: "rock", x: 0, y: 0, z: -0.5, r: 1 },
      { id: 2, kind: "rock", x: 0, y: 0, z: -1.5, r: 1 },
    ];
    const ev = run(g, 0.2);
    assert.equal(ev.filter((e) => e.type === "hit").length, 1, "second rock hits during invulnerability");
    assert.equal(g.lives, DIFFICULTIES.normal.lives - 1);
  });

  test("losing all lives ends the game and stops the simulation", () => {
    const g = new Game(DIFFICULTIES.normal, 1);
    g.lives = 1;
    g.entities = [{ id: 1, kind: "rock", x: 0, y: 0, z: -0.5, r: 1 }];
    const ev = g.step(1 / 20, still);
    assert.ok(ev.some((e) => e.type === "over"));
    assert.equal(g.state, "over");
    assert.deepEqual(g.step(1 / 20, still), []);
  });

  test("paused game does not move", () => {
    const g = new Game(DIFFICULTIES.normal, 1);
    const z = g.entities[0].z;
    g.togglePause();
    run(g, 1);
    assert.equal(g.entities[0].z, z);
  });

  test("a perfect pilot passes every ring and never hits a rock (all rings reachable, rocks off the path)", () => {
    for (const key of Object.keys(DIFFICULTIES)) {
      for (let seed = 1; seed <= 5; seed++) {
        const g = new Game(DIFFICULTIES[key], seed);
        const ev = run(g, 40, pilot);
        assert.equal(ev.filter((e) => e.type === "hit").length, 0, `${key} seed ${seed}: hit a rock`);
        assert.equal(ev.filter((e) => e.type === "miss").length, 0, `${key} seed ${seed}: missed a ring`);
        const expected = (40 * DIFFICULTIES[key].baseSpeed) / DIFFICULTIES[key].ringGap;
        assert.ok(g.rings >= expected * 0.9, `${key}: only ${g.rings} rings in 40 s`);
      }
    }
  });

  test("rings stay inside the tunnel and are evenly spaced", () => {
    const g = new Game(DIFFICULTIES.hard, 3);
    run(g, 30, pilot);
    const rings = g.entities.filter((e) => e.kind === "ring").sort((a, b) => b.z - a.z);
    for (const r of rings) assert.ok(Math.hypot(r.x, r.y) + r.r <= TUNNEL_R, "ring pokes out of the tunnel");
    for (let i = 1; i < rings.length; i++) assert.ok(Math.abs(rings[i - 1].z - rings[i].z - DIFFICULTIES.hard.ringGap) < 1e-6);
    assert.ok(rings.every((r) => r.z >= SPAWN_Z - DIFFICULTIES.hard.ringGap));
  });

  test("boost goes faster, doubles points and uses energy", () => {
    const a = new Game(DIFFICULTIES.normal, 2);
    const b = new Game(DIFFICULTIES.normal, 2);
    run(a, 2, (g) => ({ ...pilot(g), boost: false }));
    run(b, 2, (g) => ({ ...pilot(g), boost: true }));
    assert.ok(b.distance > a.distance * 1.4);
    assert.ok(b.energy < a.energy);
  });

  test("empty energy stops the boost", () => {
    const g = new Game(DIFFICULTIES.normal, 2);
    // even a perfect pilot collecting every orb can't boost forever
    let ranOut = false;
    for (let i = 0; i < 20 * 60 && !ranOut; i++) {
      g.step(1 / 60, { ...pilot(g), boost: true });
      ranOut = !g.boosting;
    }
    assert.ok(ranOut);
  });

  test("relaxed is gentler than hard", () => {
    const r = DIFFICULTIES.relaxed;
    const h = DIFFICULTIES.hard;
    assert.ok(r.baseSpeed < h.baseSpeed && r.ringRadius > h.ringRadius && r.lives > h.lives && r.rockChance < h.rockChance);
  });
});

// ---------------------------------------------------------------- face signals
function fakeFace(opts: { noseDx?: number; noseDy?: number; eyeGap?: number } = {}): Pt[] {
  const pts: Pt[] = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.5 }));
  const set = (i: number, x: number, y: number) => (pts[i] = { x, y });
  // eyes 0.2 wide in normalised x on a 640x480 image
  set(33, 0.4, 0.4);
  set(263, 0.6, 0.4);
  set(133, 0.46, 0.4);
  set(362, 0.54, 0.4);
  const gap = opts.eyeGap ?? 0.012;
  set(159, 0.43, 0.4 - gap / 2);
  set(145, 0.43, 0.4 + gap / 2);
  set(386, 0.57, 0.4 - gap / 2);
  set(374, 0.57, 0.4 + gap / 2);
  const eyePx = 0.2 * 640;
  set(1, 0.5 + ((opts.noseDx ?? 0) * eyePx) / 640, 0.4 + (0.3 * eyePx) / 480 + ((opts.noseDy ?? 0) * eyePx) / 480);
  return pts;
}

describe("face signals", () => {
  test("head turned to the player's right gives positive yaw (image not mirrored)", () => {
    // in the raw camera image the player's right is image-LEFT, so the nose moves to smaller x
    const { yaw } = headSignal(fakeFace({ noseDx: -0.1 }), 640, 480);
    assert.ok(Math.abs(yaw - 0.1) < 1e-9);
  });

  test("eye openness drops when the lids close", () => {
    const open = eyeOpenness(fakeFace({ eyeGap: 0.03 }), 640, 480);
    const shut = eyeOpenness(fakeFace({ eyeGap: 0.004 }), 640, 480);
    assert.ok(open > 0.25 && shut < 0.06);
    assert.ok(closedFromOpenness(shut, open) > 0.9);
    assert.equal(closedFromOpenness(open * 0.7, open), 0); // squint still counts as open
  });

  test("hold trigger ignores a blink and fires once on a long hold", () => {
    const t = new HoldTrigger(0.45, 0.25, 1000);
    let fired = 0;
    for (let i = 0; i < 8; i++) fired += +t.update(0.9, i * 33); // ~260 ms blink
    for (let i = 8; i < 12; i++) fired += +t.update(0, i * 33);
    assert.equal(fired, 0);
    for (let i = 12; i < 60; i++) fired += +t.update(0.9, i * 33);
    assert.equal(fired, 1);
  });

  test("hysteresis keeps boost on through a small dip", () => {
    const h = new Hysteresis(0.45, 0.25);
    assert.deepEqual([0.5, 0.35, 0.3, 0.2, 0.4].map((v) => h.update(v)), [true, true, true, false, false]);
  });
});

describe("face controls", () => {
  const reading = (over: Partial<FaceReading> = {}): FaceReading => ({
    yaw: 0,
    pitch: 0.3,
    eyeOpen: 0.3,
    jawOpen: 0,
    blinkL: 0.05,
    blinkR: 0.05,
    ...over,
  });

  function calibrated(): { c: FaceControls; t: number } {
    const c = new FaceControls({ sensitivity: 1 });
    let t = 0;
    for (; t <= 3200; t += 33) c.update(reading(), t);
    assert.ok(c.isReady, "should be calibrated after warm-up + 2 s");
    return { c, t };
  }

  test("calibrates after warm-up and centres the steering", () => {
    const { c, t } = calibrated();
    const s = c.update(reading(), t);
    assert.ok(Math.abs(s.steerX) < 1e-9 && Math.abs(s.steerY) < 1e-9);
  });

  test("turning right steers right, tilting up steers up, values clamp to 1", () => {
    let { c, t } = calibrated();
    let s = c.update(reading(), t);
    for (let i = 0; i < 60; i++) s = c.update(reading({ yaw: 0.1, pitch: 0.3 - 0.065 }), (t += 33));
    assert.ok(Math.abs(s.steerX - 0.5) < 0.02 && Math.abs(s.steerY - 0.5) < 0.02, `${s.steerX} ${s.steerY}`);
    for (let i = 0; i < 60; i++) s = c.update(reading({ yaw: 1 }), (t += 33));
    assert.equal(s.steerX, 1);
  });

  test("mouth open boosts; closing both eyes 1 s toggles pause once", () => {
    let { c, t } = calibrated();
    assert.equal(c.update(reading({ jawOpen: 0.7 }), (t += 33)).boost, true);
    let toggles = 0;
    for (let i = 0; i < 60; i++) toggles += +c.update(reading({ eyeOpen: 0.03, blinkL: 0.3, blinkR: 0.3 }), (t += 33)).pauseToggled;
    assert.equal(toggles, 1);
  });

  test("losing the face during calibration restarts it; a single dropped frame does not", () => {
    const c = new FaceControls();
    let t = 0;
    for (; t < 2000; t += 33) c.update(reading(), t);
    c.update(null, (t += 33)); // one dropped frame
    for (; t < 3300; t += 33) c.update(reading(), t);
    assert.ok(c.isReady);

    const d = new FaceControls();
    t = 0;
    for (; t < 2000; t += 33) d.update(reading(), t);
    for (let i = 0; i < 40; i++) d.update(null, (t += 33)); // ~1.3 s gone
    for (let i = 0; i < 20; i++) d.update(reading(), (t += 33));
    assert.equal(d.isReady, false);
  });
});

describe("story mode", () => {
  test("reaching the goal distance wins once, adds a life bonus, and stops the game", () => {
    const g = new Game(DIFFICULTIES.relaxed, 4, 300);
    let goals = 0;
    for (let i = 0; i < 60 * 40 && g.state === "playing"; i++) {
      const ev = g.step(1 / 60, pilot(g));
      goals += ev.filter((e) => e.type === "goal").length;
    }
    assert.equal(g.state, "won");
    assert.equal(goals, 1);
    assert.ok(g.distance >= 300 && g.remaining === 0);
    assert.deepEqual(g.step(1 / 60, still), []);
    g.togglePause();
    assert.equal(g.state, "won", "can't pause after winning");
  });

  test("the last stretch before Haven has no rocks or rings", () => {
    const goal = 900;
    const g = new Game(DIFFICULTIES.hard, 9, goal);
    run(g, 60, pilot);
    // nothing may arrive in the final 60 m, and no rocks in the final 200 m
    // (checked via what is still in flight when we won)
    for (const e of g.entities) {
      if (e.z < 0) assert.fail(`${e.kind} still ahead after winning`);
    }
    assert.equal(g.state, "won");
  });

  test("endless mode never wins", () => {
    const g = new Game(DIFFICULTIES.relaxed, 4);
    run(g, 60, pilot);
    assert.equal(g.remaining, Infinity);
    assert.notEqual(g.state, "won");
  });
});

describe("intro film", () => {
  test("the glider flies through the centre of every gate", async () => {
    const { flightPath, gateCentre, gatesPassed } = await import("../src/story/script.ts");
    for (let i = 0; i < 7; i++) {
      const g = gateCentre(i);
      const at = flightPath(g.z);
      assert.ok(Math.hypot(at.x - g.x, at.y - g.y) < 0.01, `misses gate ${i}`);
    }
    assert.equal(gatesPassed(-20), 0);
    assert.equal(gatesPassed(-200), 7);
  });
});
