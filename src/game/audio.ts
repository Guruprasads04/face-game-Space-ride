// Tiny synthesised sounds with the Web Audio API (no sound files needed).
// Browsers only allow audio after a click/key press, so call unlock() from the Start button.
let ctx: AudioContext | null = null;
export let muted = false;

export function unlock(): void {
  ctx ??= new AudioContext();
  void ctx.resume();
}

export function setMuted(m: boolean): void {
  muted = m;
}

function tone(freq: number, ms: number, type: OscillatorType = "sine", gain = 0.15, delayMs = 0, slideTo?: number): void {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delayMs / 1000;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + ms / 1000);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + ms / 1000);
  osc.connect(g).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + ms / 1000 + 0.02);
}

// ---------------------------------------------------------------- cutscene music
// A slow "pad": a few soft detuned oscillators through a low-pass filter, moving
// through a chord progression. Each mood has its own chords.
const NOTE = (n: number) => 440 * Math.pow(2, (n - 69) / 12); // MIDI note number -> Hz
const PROGRESSIONS: Record<string, number[][]> = {
  calm: [[57, 64, 69, 72], [53, 60, 65, 69], [55, 62, 67, 71], [52, 59, 64, 67]], // Am F G Em
  triumph: [[60, 67, 72, 76], [55, 62, 67, 71], [57, 64, 69, 72], [53, 60, 65, 72]], // C G Am F
  sad: [[50, 57, 62, 65], [46, 53, 58, 62], [48, 55, 60, 63], [45, 52, 57, 61]], // Dm Bb Cm A
};

class Music {
  private voices: OscillatorNode[] = [];
  private out: GainNode | null = null;
  private timer = 0;

  play(mood: string): void {
    this.stop();
    if (!ctx || muted) return;
    const chords = PROGRESSIONS[mood] ?? PROGRESSIONS.calm;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, ctx.currentTime);
    out.gain.exponentialRampToValueAtTime(0.09, ctx.currentTime + 2);
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = mood === "triumph" ? 1800 : 900;
    filter.connect(out).connect(ctx.destination);
    this.out = out;
    this.voices = chords[0].flatMap((n, i) =>
      [-6, 6].map((detune) => {
        const o = ctx!.createOscillator();
        o.type = i === 0 ? "triangle" : "sawtooth";
        o.frequency.value = NOTE(n - (i === 0 ? 12 : 0));
        o.detune.value = detune;
        const g = ctx!.createGain();
        g.gain.value = i === 0 ? 0.5 : 0.18;
        o.connect(g).connect(filter);
        o.start();
        return o;
      }),
    );
    let step = 0;
    this.timer = window.setInterval(() => {
      if (!ctx) return;
      step = (step + 1) % chords.length;
      chords[step].forEach((n, i) => {
        for (const k of [0, 1]) this.voices[i * 2 + k]?.frequency.setTargetAtTime(NOTE(n - (i === 0 ? 12 : 0)), ctx!.currentTime, 0.4);
      });
    }, 4000);
  }

  stop(): void {
    clearInterval(this.timer);
    if (ctx && this.out) {
      const out = this.out;
      out.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.3);
      const vs = this.voices;
      setTimeout(() => {
        vs.forEach((o) => o.stop());
        out.disconnect();
      }, 1500);
    }
    this.voices = [];
    this.out = null;
  }

  /** Short hit when a title card appears. */
  sting(style: string): void {
    if (style === "lost") {
      tone(110, 900, "sawtooth", 0.12, 0, 55);
      tone(116, 900, "sawtooth", 0.08);
    } else if (style === "win") {
      [72, 76, 79, 84].forEach((n, i) => tone(NOTE(n), 600, "triangle", 0.1, i * 90));
    } else {
      tone(NOTE(45), 1400, "triangle", 0.18);
      tone(NOTE(57), 1400, "sine", 0.1);
    }
  }
}
export const music = new Music();

export const sfx = {
  ring: (combo: number) => tone(520 + Math.min(combo, 16) * 40, 140, "triangle", 0.16),
  orb: () => tone(1250, 70, "sine", 0.08),
  miss: () => tone(220, 160, "sine", 0.08),
  hit: () => tone(180, 380, "sawtooth", 0.18, 0, 60),
  pause: () => {
    tone(660, 120, "sine", 0.15);
    tone(440, 180, "sine", 0.15, 120);
  },
  resume: () => {
    tone(880, 120, "sine", 0.15);
    tone(1320, 160, "sine", 0.15, 120);
  },
  calibrated: () => tone(990, 120, "triangle", 0.15),
  over: () => {
    tone(440, 200, "triangle", 0.15);
    tone(330, 200, "triangle", 0.15, 200);
    tone(220, 400, "triangle", 0.15, 400);
  },
  count: (last: boolean) => tone(last ? 1100 : 700, last ? 260 : 120, "square", 0.08),
};
