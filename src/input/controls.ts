// Turns raw face readings into game controls. Pure logic (no browser), unit-tested.
//
//   head turn  -> steerX / steerY in -1..1  (after calibration, smoothing, sensitivity)
//   mouth open -> boost (held, with hysteresis)
//   both eyes closed 1 s -> pauseToggled (one event)

import { OneEuro } from "./filters.ts";
import { closedFromOpenness, eyesClosedScore, HoldTrigger, Hysteresis, median } from "./faceSignals.ts";

export interface FaceReading {
  yaw: number;
  pitch: number;
  eyeOpen: number;
  jawOpen: number;
  blinkL: number;
  blinkR: number;
}

export interface ControlSettings {
  rangeX: number; // eye-distances of head turn that reach the tunnel edge (at sensitivity 1)
  rangeY: number;
  sensitivity: number; // 0.3 .. 2
  boostOn: number;
  boostOff: number;
  pauseOn: number;
  pauseOff: number;
  pauseHoldMs: number;
  warmupMs: number;
  calibrateMs: number;
  lostMs: number; // face missing this long -> faceLost
}

export const DEFAULT_CONTROLS: ControlSettings = {
  rangeX: 0.2,
  rangeY: 0.13,
  sensitivity: 0.8,
  boostOn: 0.45,
  boostOff: 0.25,
  pauseOn: 0.45,
  pauseOff: 0.25,
  pauseHoldMs: 1000,
  warmupMs: 1000,
  calibrateMs: 2000,
  lostMs: 800,
};

export interface ControlState {
  phase: "warmup" | "calibrating" | "ready";
  calibProgress: number; // 0..1
  steerX: number;
  steerY: number;
  boost: boolean;
  pauseToggled: boolean;
  pauseProgress: number;
  mouth: number;
  eyes: number;
  faceLost: boolean;
}

const clamp1 = (v: number) => Math.max(-1, Math.min(1, v));

export class FaceControls {
  s: ControlSettings;
  private fx = new OneEuro(0.6, 2.5);
  private fy = new OneEuro(0.6, 2.5);
  private boost: Hysteresis;
  private pause: HoldTrigger;
  private phase: ControlState["phase"] = "warmup";
  private phaseStart: number | null = null;
  private samples: { yaw: number; pitch: number; open: number }[] = [];
  private neutral = { yaw: 0, pitch: 0 };
  private eyeBaseline = 0;
  private lastSeen = -Infinity;
  private last: ControlState;

  constructor(settings: Partial<ControlSettings> = {}) {
    this.s = { ...DEFAULT_CONTROLS, ...settings };
    this.boost = new Hysteresis(this.s.boostOn, this.s.boostOff);
    this.pause = new HoldTrigger(this.s.pauseOn, this.s.pauseOff, this.s.pauseHoldMs);
    this.last = this.blank();
  }

  private blank(): ControlState {
    return {
      phase: this.phase,
      calibProgress: 0,
      steerX: 0,
      steerY: 0,
      boost: false,
      pauseToggled: false,
      pauseProgress: 0,
      mouth: 0,
      eyes: 0,
      faceLost: false,
    };
  }

  recalibrate(): void {
    this.phase = "warmup";
    this.phaseStart = null;
    this.samples = [];
    this.fx.reset();
    this.fy.reset();
  }

  get isReady(): boolean {
    return this.phase === "ready";
  }

  /** Call once per camera frame. `r` is null when no face was found. */
  update(r: FaceReading | null, t: number): ControlState {
    const s = this.s;
    if (this.phaseStart === null) this.phaseStart = t;

    if (!r) {
      const lost = t - this.lastSeen > s.lostMs;
      if (lost) {
        this.pause.reset();
        this.boost.active = false;
        if (this.phase === "calibrating") {
          this.samples = [];
          this.phaseStart = t; // restart the countdown
        }
      }
      // keep the last steering so one dropped frame doesn't jerk the glider
      this.last = { ...this.last, phase: this.phase, boost: this.boost.active, pauseToggled: false, faceLost: lost };
      return this.last;
    }
    this.lastSeen = t;

    if (this.phase === "warmup") {
      // webcams adjust exposure for the first second; don't calibrate on dark frames
      if (t - this.phaseStart >= s.warmupMs) {
        this.phase = "calibrating";
        this.phaseStart = t;
      }
      this.last = { ...this.blank(), phase: this.phase };
      return this.last;
    }

    if (this.phase === "calibrating") {
      this.samples.push({ yaw: r.yaw, pitch: r.pitch, open: r.eyeOpen });
      const p = Math.min(1, (t - this.phaseStart) / s.calibrateMs);
      if (p >= 1) {
        this.neutral = { yaw: median(this.samples.map((x) => x.yaw)), pitch: median(this.samples.map((x) => x.pitch)) };
        this.eyeBaseline = median(this.samples.map((x) => x.open));
        this.phase = "ready";
        this.fx.reset();
        this.fy.reset();
      }
      this.last = { ...this.blank(), phase: this.phase, calibProgress: p };
      return this.last;
    }

    // ready
    const yaw = this.fx.filter(r.yaw, t);
    const pitch = this.fy.filter(r.pitch, t);
    const k = Math.max(0.05, s.sensitivity);
    const steerX = clamp1(((yaw - this.neutral.yaw) / s.rangeX) * k);
    const steerY = clamp1((-(pitch - this.neutral.pitch) / s.rangeY) * k); // head up -> +Y (up)
    const eyes = eyesClosedScore(r.blinkL, r.blinkR, closedFromOpenness(r.eyeOpen, this.eyeBaseline));
    const pauseToggled = this.pause.update(eyes, t);
    // no boost while the eyes are closing (scrunching the face can open the jaw a little)
    const boost = this.boost.update(eyes >= s.pauseOn ? 0 : r.jawOpen);

    this.last = {
      phase: "ready",
      calibProgress: 1,
      steerX,
      steerY,
      boost,
      pauseToggled,
      pauseProgress: this.pause.progress,
      mouth: r.jawOpen,
      eyes,
      faceLost: false,
    };
    return this.last;
  }
}
