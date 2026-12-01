// Pure maths on face landmarks - no browser APIs, so it can be unit-tested in Node.

export interface Pt {
  x: number;
  y: number;
}

export const NOSE_TIP = 1;
export const EYE_OUTER_A = 33;
export const EYE_OUTER_B = 263;
// (upper lid, lower lid, corner, corner) per eye
export const EYE_A_LIDS = [159, 145, 33, 133] as const;
export const EYE_B_LIDS = [386, 374, 263, 362] as const;

const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);

/** Convert normalised landmarks to pixels so x and y share one scale. */
function px(lms: Pt[], i: number, w: number, h: number): Pt {
  return { x: lms[i].x * w, y: lms[i].y * h };
}

/**
 * Head direction = nose tip relative to the eye-corner midpoint, in eye-distances.
 * The camera image is NOT mirrored here, so image-x grows towards the player's LEFT;
 * we flip the sign so  +yaw = player turns head to THEIR right.
 * +pitch = nose lower = head tilted down.
 */
export function headSignal(lms: Pt[], w: number, h: number): { yaw: number; pitch: number } {
  const nose = px(lms, NOSE_TIP, w, h);
  const a = px(lms, EYE_OUTER_A, w, h);
  const b = px(lms, EYE_OUTER_B, w, h);
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const eye = Math.max(1e-6, dist(a, b));
  return { yaw: -(nose.x - mid.x) / eye, pitch: (nose.y - mid.y) / eye };
}

/** Eyelid gap / eye width for the MORE open eye (so both eyes must close). Open ~0.3, closed ~0.08. */
export function eyeOpenness(lms: Pt[], w: number, h: number): number {
  const ratio = (ids: readonly number[]) => {
    const [up, lo, c1, c2] = ids.map((i) => px(lms, i, w, h));
    return dist(up, lo) / Math.max(1e-6, dist(c1, c2));
  };
  return Math.max(ratio(EYE_A_LIDS), ratio(EYE_B_LIDS));
}

export const OPEN_FRACTION = 0.6;
export const CLOSED_FRACTION = 0.25;

/** 0 = as open as at calibration (or squinting), 1 = clearly closed. */
export function closedFromOpenness(open: number, baseline: number): number {
  if (baseline <= 0) return 0;
  const r = open / baseline;
  return Math.min(1, Math.max(0, (OPEN_FRACTION - r) / (OPEN_FRACTION - CLOSED_FRACTION)));
}

/** Both eyes closed 0..1: higher of the model's blink scores (lower eye) and the eyelid-gap measure. */
export function eyesClosedScore(blinkL: number, blinkR: number, geom: number): number {
  return Math.max(Math.min(blinkL, blinkR), geom);
}

/** Fires once when score >= on and stays above off for holdMs; re-arms when score <= off. */
export class HoldTrigger {
  private since: number | null = null;
  private fired = false;
  progress = 0;
  on: number;
  off: number;
  holdMs: number;
  constructor(on: number, off: number, holdMs: number) {
    this.on = on;
    this.off = off;
    this.holdMs = holdMs;
  }

  update(score: number, tMs: number): boolean {
    if (this.since === null) {
      if (score >= this.on) this.since = tMs;
    } else if (score <= this.off) {
      this.since = null;
      this.fired = false;
    }
    if (this.since === null) {
      this.progress = 0;
      return false;
    }
    this.progress = Math.min(1, (tMs - this.since) / Math.max(1, this.holdMs));
    if (this.progress >= 1 && !this.fired) {
      this.fired = true;
      return true;
    }
    return false;
  }

  reset(): void {
    this.since = null;
    this.fired = false;
    this.progress = 0;
  }
}

/** Simple on/off with hysteresis (for continuous actions like boost). */
export class Hysteresis {
  active = false;
  on: number;
  off: number;
  constructor(on: number, off: number) {
    this.on = on;
    this.off = off;
  }
  update(score: number): boolean {
    if (!this.active && score >= this.on) this.active = true;
    else if (this.active && score <= this.off) this.active = false;
    return this.active;
  }
}

export const median = (xs: number[]): number => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
