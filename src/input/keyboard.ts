// Keyboard fallback / testing: arrows or WASD steer, Space boosts, P/Esc pause, C recalibrate.
const STEER_KEYS = ["arrowleft", "arrowright", "arrowup", "arrowdown", "a", "d", "w", "s"];

export class Keyboard {
  private down = new Set<string>();
  private pressed: string[] = [];
  steerX = 0;
  steerY = 0;

  constructor(target: Window = window) {
    target.addEventListener("keydown", (e) => {
      const k = e.key.toLowerCase();
      if (STEER_KEYS.includes(k) || k === " ") e.preventDefault();
      if (!e.repeat) this.pressed.push(k);
      this.down.add(k);
    });
    target.addEventListener("keyup", (e) => this.down.delete(e.key.toLowerCase()));
    target.addEventListener("blur", () => this.down.clear());
  }

  private axis(neg: string[], pos: string[]): number {
    return (pos.some((k) => this.down.has(k)) ? 1 : 0) - (neg.some((k) => this.down.has(k)) ? 1 : 0);
  }

  /** Keys steer gradually, like a stick springing back to centre. dt in seconds. */
  update(dt: number): void {
    const tx = this.axis(["arrowleft", "a"], ["arrowright", "d"]);
    const ty = this.axis(["arrowdown", "s"], ["arrowup", "w"]);
    const k = Math.min(1, dt * 6);
    this.steerX += (tx - this.steerX) * k;
    this.steerY += (ty - this.steerY) * k;
  }

  /** True while a steering key is held or the stick hasn't returned to centre yet. */
  get active(): boolean {
    return STEER_KEYS.some((k) => this.down.has(k)) || Math.abs(this.steerX) + Math.abs(this.steerY) > 0.02;
  }

  get boost(): boolean {
    return this.down.has(" ");
  }

  /** Keys pressed since the last call (for one-shot actions). */
  takePressed(): string[] {
    const p = this.pressed;
    this.pressed = [];
    return p;
  }
}
