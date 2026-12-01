// Plays a Cutscene: runs the shots in order, drives letterbox bars, subtitles,
// title cards, fades and the end credits. Skippable at any time.
import { Vector3 } from "three";
import type { World } from "../game/world.ts";
import { music } from "../game/audio.ts";
import type { Card, Cutscene, Line, Shot } from "./script.ts";
import type { Stage } from "./stage.ts";

const $ = (id: string) => document.getElementById(id) as HTMLElement;
const CHARS_PER_S = 42; // typewriter speed
const CREDITS_S = 16;
const UP = new Vector3(0, 1, 0);

const SPEAKER_NAME: Record<string, string> = { ADA: "ADA REYES · Haven Control", DRIFT: "DRIFT" };

export class CutscenePlayer {
  private cs: Cutscene | null = null;
  private shotIndex = 0;
  private t = 0; // time inside the current shot
  private creditsT = -1; // >= 0 while credits roll
  private stats = "";
  private done: (() => void) | null = null;
  private shownLine: Line | null = null;
  private shownCard: Card | null = null;
  private world: World;
  private stage: Stage;

  constructor(world: World, stage: Stage) {
    this.world = world;
    this.stage = stage;
    $("skip").addEventListener("click", () => this.skip());
  }

  get active(): boolean {
    return this.cs !== null;
  }

  /** Start a cutscene; resolves when it ends or is skipped. */
  play(cs: Cutscene, stats = ""): Promise<void> {
    this.finish(false);
    this.cs = cs;
    this.shotIndex = 0;
    this.t = 0;
    this.creditsT = -1;
    this.stats = stats;
    this.world.clear();
    this.stage.setup(cs.setup);
    $("cine").classList.remove("hidden");
    requestAnimationFrame(() => $("cine").classList.add("on")); // bars slide in
    music.play(cs.music);
    return new Promise((res) => (this.done = res));
  }

  skip(): void {
    if (this.cs) this.finish(true);
  }

  private finish(resolve: boolean): void {
    if (!this.cs) return;
    this.cs = null;
    this.stage.hideAll();
    music.stop();
    $("cine").classList.remove("on", "red");
    $("cine").classList.add("hidden");
    $("card").classList.remove("show");
    $("sub").classList.remove("show");
    $("credits").classList.add("hidden");
    $("fade").style.opacity = "0";
    this.shownLine = null;
    this.shownCard = null;
    this.world.resetForPlay();
    const d = this.done;
    this.done = null;
    if (resolve) d?.();
  }

  /** Call every animation frame while active. */
  update(dt: number, now: number): void {
    const cs = this.cs;
    if (!cs) return;
    this.stage.update(dt, now / 1000);

    // ---- end credits (after the last shot) ----
    if (this.creditsT >= 0) {
      this.creditsT += dt;
      const roll = $("credits-roll");
      const h = roll.offsetHeight + window.innerHeight;
      roll.style.transform = `translateY(${window.innerHeight - (this.creditsT / CREDITS_S) * h}px)`;
      this.world.camera.position.applyAxisAngle(UP, dt * 0.05); // slow drift around the station
      this.world.camera.lookAt(0, 0, -90);
      this.world.renderCinematic(dt, 0);
      if (this.creditsT >= CREDITS_S) this.finish(true);
      return;
    }

    let shot = cs.shots[this.shotIndex];
    this.t += dt;
    if (this.t >= shot.dur) {
      this.t -= shot.dur;
      this.shotIndex++;
      if (this.shotIndex >= cs.shots.length) {
        if (cs.credits) this.startCredits(cs.credits);
        else this.finish(true);
        return;
      }
      shot = cs.shots[this.shotIndex];
    }

    const p = Math.min(1, this.t / shot.dur);
    shot.update(
      { cam: this.world.camera, ship: this.world.ship, stage: this.stage, setEngine: (g) => this.world.setEngine(g) },
      p,
      this.t,
    );
    this.world.renderCinematic(dt, shot.scroll ?? 0);

    $("cine").classList.toggle("red", shot.tint === "red");
    $("fade").style.opacity = String(this.fadeAmount(shot));
    this.updateSubtitle(shot);
    this.updateCard(shot);
  }

  private fadeAmount(shot: Shot): number {
    let f = 0;
    if (shot.fadeIn) f = Math.max(f, 1 - this.t / shot.fadeIn);
    if (shot.fadeOut) f = Math.max(f, 1 - (shot.dur - this.t) / shot.fadeOut);
    return Math.max(0, Math.min(1, f));
  }

  private updateSubtitle(shot: Shot): void {
    // the current line = the latest one that has started and isn't over yet
    const lines = shot.lines ?? [];
    let line: Line | null = null;
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i];
      const end = Math.min(lines[i + 1]?.at ?? shot.dur, l.at + Math.max(3.4, l.text.length / 14));
      if (this.t >= l.at && this.t < end) line = l;
    }
    const sub = $("sub");
    if (line !== this.shownLine) {
      this.shownLine = line;
      sub.classList.toggle("show", !!line);
      if (line) {
        $("sub-who").textContent = SPEAKER_NAME[line.who];
        $("sub-who").className = `who ${line.who.toLowerCase()}`;
      }
    }
    if (line) {
      const n = Math.floor((this.t - line.at) * CHARS_PER_S);
      $("sub-text").textContent = line.text.slice(0, n);
    }
  }

  private updateCard(shot: Shot): void {
    const c = shot.card && this.t >= shot.card.at && this.t < shot.card.until ? shot.card : null;
    if (c === this.shownCard) return;
    this.shownCard = c;
    const el = $("card");
    el.classList.toggle("show", !!c);
    if (!c) return;
    el.className = `show ${c.style}`;
    $("card-kicker").textContent = c.kicker ?? "";
    $("card-title").textContent = c.title;
    $("card-sub").textContent = (c.sub ?? "").replace("{stats}", this.stats);
    music.sting(c.style);
  }

  private startCredits(lines: string[]): void {
    this.creditsT = 0;
    $("card").classList.remove("show");
    $("sub").classList.remove("show");
    $("fade").style.opacity = "0";
    const roll = $("credits-roll");
    roll.innerHTML = "";
    for (const l of lines) {
      const div = document.createElement("div");
      div.textContent = l || " ";
      if (l === lines[0]) div.className = "credits-title";
      roll.appendChild(div);
    }
    $("credits").classList.remove("hidden");
  }
}

