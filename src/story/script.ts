// The story of Space Rider, written as "shots" - like a film script the engine can play.
//
// Each shot runs for `dur` seconds. Its update() places the camera and the glider for
// progress p (0..1), so the same shot always looks the same (and can be skipped).
// lines = subtitles at a time in the shot; card = big title text.
import * as THREE from "three";
import type { Stage } from "./stage.ts";

export type Speaker = "ADA" | "DRIFT";
export interface Line {
  at: number;
  who: Speaker;
  text: string;
}
export interface Card {
  at: number;
  until: number;
  title: string;
  sub?: string; // "{stats}" is replaced with the run's results
  kicker?: string; // small text above the title
  style: "title" | "chapter" | "win" | "lost";
}
export interface ShotCtx {
  cam: THREE.PerspectiveCamera;
  ship: THREE.Group;
  stage: Stage;
  setEngine(glow: number): void; // 0 = off, 1 = normal, 2 = boost
}
export interface Shot {
  dur: number;
  lines?: Line[];
  card?: Card;
  fadeIn?: number; // seconds from black
  fadeOut?: number; // seconds to black
  scroll?: number; // star speed (units/s), gives a feeling of flight
  tint?: "red";
  update(c: ShotCtx, p: number, t: number): void;
}
export interface Cutscene {
  name: string;
  setup: "intro" | "win" | "lose";
  music: "calm" | "triumph" | "sad";
  shots: Shot[];
  credits?: string[];
}

// ------------------------------------------------------------------ helpers
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const ease = (p: number) => p * p * (3 - 2 * p); // smooth start and stop
const easeIn = (p: number) => p * p;
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

/** Move the camera from a to b while looking from lookA to lookB. */
function dolly(c: ShotCtx, a: THREE.Vector3, b: THREE.Vector3, lookA: THREE.Vector3, lookB: THREE.Vector3, p: number): void {
  const e = ease(p);
  c.cam.position.lerpVectors(a, b, e);
  c.cam.lookAt(new THREE.Vector3().lerpVectors(lookA, lookB, e));
}

/** Circle the camera around a point. */
function orbit(c: ShotCtx, centre: THREE.Vector3, radius: number, height: number, a0: number, a1: number, p: number): void {
  const a = lerp(a0, a1, ease(p));
  c.cam.position.set(centre.x + Math.sin(a) * radius, centre.y + height, centre.z + Math.cos(a) * radius);
  c.cam.lookAt(centre);
}

function placeShip(c: ShotCtx, x: number, y: number, z: number, roll = 0, pitch = 0): void {
  c.ship.visible = true;
  c.ship.position.set(x, y, z);
  c.ship.rotation.set(pitch, 0, roll);
}

// ------------------------------------------------------------------ INTRO
// Layout (see Stage.setup "intro"): Haven at z = 0, dark gates ahead at z = -40, -56, ...
export const INTRO: Cutscene = {
  name: "intro",
  setup: "intro",
  music: "calm",
  shots: [
    {
      dur: 5.5,
      fadeIn: 1.5,
      card: { at: 0.8, until: 5.2, kicker: "YEAR 2187", title: "THE VEIL", sub: "A dark nebula. One station. One last light.", style: "chapter" },
      update(c, p) {
        c.ship.visible = false;
        dolly(c, v(0, 8, 140), v(0, 6, 110), v(0, 0, 0), v(0, 0, 0), p);
      },
    },
    {
      dur: 8.5,
      lines: [
        { at: 0.5, who: "ADA", text: "Haven Control to any pilot still flying... please respond." },
        { at: 4.6, who: "ADA", text: "Power is down to nine percent. We're freezing up here." },
      ],
      update(c, p) {
        c.ship.visible = false;
        orbit(c, v(0, 0, 0), 34, 7, -0.9, 0.15, p);
      },
    },
    {
      dur: 8.5,
      lines: [
        { at: 0.4, who: "ADA", text: "The storm shattered the beacon. The Lumen Gates have gone dark." },
        { at: 4.6, who: "ADA", text: "Without their light, nobody finds the way home." },
      ],
      update(c, p) {
        c.ship.visible = false;
        c.stage.setGatesLit(0);
        dolly(c, v(9, 3, -26), v(4, 1.5, -36), v(10, 2, -60), v(0, 0, -150), p);
      },
    },
    {
      dur: 9,
      lines: [
        { at: 0.5, who: "DRIFT", text: "Still here, Ada. The Drift is fuelled and ready." },
        { at: 4.4, who: "ADA", text: "Then listen. Your glider carries the last spark from the beacon." },
      ],
      update(c, p, t) {
        placeShip(c, 0, -0.6, -11, Math.sin(t * 1.3) * 0.05);
        c.setEngine(t < 3.5 ? 0 : Math.min(1, (t - 3.5) * 1.5));
        orbit(c, v(0, -0.6, -11), 4.2, 0.9, 2.2, 3.6, p);
      },
    },
    {
      dur: 8,
      scroll: 25,
      lines: [
        { at: 0.2, who: "ADA", text: "Fly through every gate - each one you pass lights up again." },
        { at: 4.2, who: "ADA", text: "Gold sparks charge your boost. Stay clear of the debris." },
      ],
      update(c, p) {
        const z = lerp(-11, -62, easeIn(p));
        const at = flightPath(z);
        placeShip(c, at.x, at.y, z, -0.15 * Math.sin(p * 6));
        c.setEngine(1.6);
        c.stage.setGatesLit(gatesPassed(z));
        // camera waits further down the line, looking back: the glider comes towards us
        // and each gate flashes on behind it as it passes through
        c.cam.position.set(6, 2.5, -76);
        c.cam.lookAt(c.ship.position.x * 0.5, c.ship.position.y * 0.5, c.ship.position.z);
      },
    },
    {
      dur: 6,
      scroll: 40,
      lines: [
        { at: 0.3, who: "DRIFT", text: "Light the way. Got it." },
        { at: 3, who: "ADA", text: "And Drift... come home." },
      ],
      update(c, p, t) {
        const z = lerp(-62, -110, p);
        const at = flightPath(z);
        placeShip(c, at.x, at.y, z, -Math.cos(t * 0.8) * 0.2);
        c.setEngine(1.3);
        c.stage.setGatesLit(gatesPassed(z));
        c.cam.position.set(c.ship.position.x * 0.5, c.ship.position.y * 0.5 + 1.4, z + 7.5);
        c.cam.lookAt(c.ship.position.x * 0.7, c.ship.position.y * 0.7, z - 25);
      },
    },
    {
      dur: 5,
      scroll: 45,
      fadeOut: 1.2,
      card: { at: 0.3, until: 4.8, title: "SPACE RIDER", sub: "Chapter 1 - Light the Way", style: "title" },
      update(c, p) {
        const z = lerp(-110, -150, p);
        const at = flightPath(z);
        placeShip(c, at.x, at.y, z);
        c.setEngine(1.3);
        c.stage.setGatesLit(7);
        c.cam.position.set(at.x * 0.5, at.y * 0.5 + 1.4 + p * 2, z + 7.5 + p * 6);
        c.cam.lookAt(at.x, at.y, z - 25);
      },
    },
  ],
};

/** Intro gate centres (must match Stage.setup "intro"). */
export function gateCentre(i: number): THREE.Vector3 {
  return v(Math.sin(i * 0.9) * 4, Math.cos(i * 0.7) * 2.5 - 0.5, -40 - i * 16);
}

/** Where the glider is at depth z: from the hangar through the centre of every gate. */
export function flightPath(z: number): THREE.Vector3 {
  const pts = [v(0, -0.6, -11), ...Array.from({ length: 7 }, (_, i) => gateCentre(i))];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    if (z <= a.z && z >= b.z) {
      const f = ease((a.z - z) / (a.z - b.z));
      return v(lerp(a.x, b.x, f), lerp(a.y, b.y, f), z);
    }
  }
  const lastPt = pts[pts.length - 1];
  return v(lastPt.x, lastPt.y, z);
}

/** Gates sit at z = -40 - 16 i; a gate lights once the glider passes it. */
export function gatesPassed(z: number): number {
  let n = 0;
  for (let i = 0; i < 7; i++) n += Math.max(0, Math.min(1, (-40 - 16 * i - z) / 4)); // 4 units to fade in
  return n;
}

// ------------------------------------------------------------------ WIN
// Layout: Haven at z = -90 ahead; the gates the player relit are BEHIND (z = 2, 13, 24, ...).
export const WIN: Cutscene = {
  name: "win",
  setup: "win",
  music: "triumph",
  shots: [
    {
      dur: 6,
      fadeIn: 0.8,
      scroll: 30,
      lines: [
        { at: 0.4, who: "ADA", text: "Drift, I've got you on scope! And the gates - look behind you!" },
      ],
      update(c, p, t) {
        const z = lerp(0, -20, p);
        placeShip(c, Math.sin(t) * 0.6, 0, z, -Math.cos(t) * 0.12);
        c.setEngine(1.2);
        c.cam.position.set(c.ship.position.x * 0.5, 1.4, z + 7.5);
        c.cam.lookAt(0, 0, z - 30);
      },
    },
    {
      dur: 7,
      lines: [
        { at: 0.3, who: "ADA", text: "All seven Lumen Gates - burning bright again!" },
        { at: 4, who: "DRIFT", text: "That's a lot of light for one little glider." },
      ],
      update(c, p) {
        const z = lerp(-20, -34, p);
        placeShip(c, 0, 0, z);
        c.setEngine(1);
        c.stage.setGatesLit(p * 8);
        // camera ahead of the glider, looking back down the chain of gates lighting up
        dolly(c, v(4, 2.5, z - 8), v(-4, 3.5, z - 11), v(0, 0, z + 20), v(2, 0, z + 50), p);
      },
    },
    {
      dur: 8,
      lines: [
        { at: 0.4, who: "ADA", text: "Power's flowing... the whole station is waking up!" },
        { at: 4.4, who: "ADA", text: "Two thousand people will see the sunrise because of you." },
      ],
      update(c, p) {
        c.ship.visible = false;
        c.stage.setGatesLit(7);
        c.stage.setPower(lerp(0.15, 1, ease(Math.min(1, p * 1.3))));
        orbit(c, v(0, 0, -90), 36, 6, 0.8, -0.5, p);
      },
    },
    {
      dur: 6.5,
      lines: [{ at: 0.6, who: "DRIFT", text: "Just flying the line, Ada. Open the hangar." }],
      update(c, p) {
        const e = 1 - (1 - p) * (1 - p); // fast then slowing down: docking
        placeShip(c, 0, 0, lerp(-55, -80, e));
        c.setEngine(lerp(1, 0.2, p));
        c.stage.setPower(1);
        c.cam.position.set(8, 3, -62);
        c.cam.lookAt(c.ship.position.x * 0.5, 0, (c.ship.position.z - 82) / 2);
      },
    },
    {
      dur: 6,
      card: { at: 0.4, until: 5.8, kicker: "MISSION COMPLETE", title: "THE WAY IS LIT", sub: "{stats}", style: "win" },
      update(c, p) {
        c.ship.visible = false;
        c.stage.setPower(1);
        orbit(c, v(0, 0, -90), 44, 10, -0.5, -0.9, p);
      },
    },
  ],
  credits: [
    "SPACE RIDER",
    "",
    "Pilot - YOU",
    "Haven Control - Ada Reyes",
    "",
    "Game design & code - built with Claude Code",
    "3D graphics - three.js",
    "Face tracking - Google MediaPipe",
    "Sound - Web Audio, made in the browser",
    "",
    "Made to be played without hands.",
    "",
    "Chapter 2 - The Silent Gate",
    "coming soon...",
  ],
};

// ------------------------------------------------------------------ LOSE
export const LOSE: Cutscene = {
  name: "lose",
  setup: "lose",
  music: "sad",
  shots: [
    {
      dur: 6,
      fadeIn: 0.5,
      tint: "red",
      lines: [
        { at: 0.5, who: "DRIFT", text: "Ada... hull's breached... systems failing..." },
        { at: 3.8, who: "DRIFT", text: "I can see Haven's lights from here..." },
      ],
      update(c, p, t) {
        placeShip(c, 0, 0, -8, t * 0.5, Math.sin(t * 0.7) * 0.3);
        c.setEngine(Math.sin(t * 17) > 0.3 ? 0.6 : 0); // engine sputtering
        c.cam.position.set(4, 1.5, -2 + p);
        c.cam.lookAt(0, 0, -8);
      },
    },
    {
      dur: 5,
      tint: "red",
      lines: [{ at: 0.3, who: "ADA", text: "Drift? Drift, respond! ...Drift!" }],
      update(c, p, t) {
        placeShip(c, 0, 0, -8, 3 + t * 0.5, 0.3);
        c.setEngine(0);
        dolly(c, v(4, 1.5, -1), v(14, 9, 28), v(0, 0, -8), v(0, 0, -8), p);
      },
    },
    {
      dur: 5,
      fadeOut: 1,
      card: { at: 0.2, until: 4.8, title: "SIGNAL LOST", sub: "The Veil keeps its secrets... for now.", style: "lost" },
      update(c, p) {
        c.ship.visible = false;
        c.cam.position.set(14, 9 + p * 3, 28 + p * 10);
        c.cam.lookAt(0, 0, -8);
      },
    },
  ],
};

export function totalDuration(cs: Cutscene): number {
  return cs.shots.reduce((s, x) => s + x.dur, 0);
}
