// Space Rider game rules. Pure logic: no three.js, no DOM -> unit-tested in Node.
//
// World: the glider sits at z = 0 and only moves in x/y inside a round tunnel.
// Everything else (rings, rocks, orbs) spawns far ahead (negative z) and flies towards
// the player at `speed`. An object is "judged" the moment it crosses z = 0.

export type Kind = "ring" | "rock" | "orb";

export interface Entity {
  id: number;
  kind: Kind;
  x: number;
  y: number;
  z: number;
  r: number; // ring: opening radius, rock/orb: body radius
  hit?: boolean; // judged already (ring passed / orb taken / rock hit)
}

export interface Difficulty {
  name: string;
  baseSpeed: number; // units per second at the start
  maxSpeed: number;
  accel: number; // speed gained per second of play
  ringGap: number; // distance between rings
  ringRadius: number;
  ringDrift: number; // 0..1, how far the next ring can move sideways
  rockChance: number; // per ring gap
  lives: number;
  storyDistance: number; // story mode: metres to fly to reach Haven
}

export const DIFFICULTIES: Record<string, Difficulty> = {
  relaxed: { name: "Relaxed", baseSpeed: 14, maxSpeed: 24, accel: 0.08, ringGap: 34, ringRadius: 2.4, ringDrift: 0.45, rockChance: 0.25, lives: 5, storyDistance: 2200 },
  normal: { name: "Normal", baseSpeed: 20, maxSpeed: 38, accel: 0.15, ringGap: 30, ringRadius: 2.0, ringDrift: 0.6, rockChance: 0.55, lives: 3, storyDistance: 3200 },
  hard: { name: "Hard", baseSpeed: 26, maxSpeed: 52, accel: 0.25, ringGap: 26, ringRadius: 1.7, ringDrift: 0.8, rockChance: 0.9, lives: 3, storyDistance: 4500 },
};

export const TUNNEL_R = 6;
export const SHIP_R = 0.55;
export const SPAWN_Z = -170;
export const DESPAWN_Z = 10;
export const BOOST_FACTOR = 1.6;
export const INVULN_S = 1.5;
export const BOOST_DRAIN = 0.45; // energy per second while boosting
export const BOOST_RECHARGE = 0.12; // per second while not boosting

export interface Input {
  steerX: number; // -1..1
  steerY: number; // -1..1
  boost: boolean;
}

export type GameEvent =
  | { type: "ring"; points: number; combo: number }
  | { type: "miss" }
  | { type: "orb"; points: number }
  | { type: "hit"; livesLeft: number }
  | { type: "over" }
  | { type: "goal" }; // story mode: reached Haven

/** Small seeded random generator so tests (and replays) are repeatable. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Game {
  state: "playing" | "paused" | "over" | "won" = "playing";
  goal = 0; // story mode distance to Haven, 0 = endless
  ship = { x: 0, y: 0 };
  entities: Entity[] = [];
  score = 0;
  combo = 0;
  bestCombo = 0;
  rings = 0;
  ringsMissed = 0;
  lives: number;
  energy = 1; // boost fuel 0..1
  boosting = false;
  speed: number;
  time = 0;
  distance = 0;
  invuln = 0; // seconds of invulnerability left after a hit
  private nextId = 1;
  private nextSpawn = 0;
  private path = { x: 0, y: 0 }; // centre of the next ring
  private rand: () => number;

  diff: Difficulty;
  constructor(diff: Difficulty = DIFFICULTIES.normal, seed = Date.now(), goal = 0) {
    this.diff = diff;
    this.goal = goal;
    this.lives = diff.lives;
    this.speed = diff.baseSpeed;
    this.rand = mulberry32(seed);
    // pre-fill the tunnel so the first ring isn't 8 seconds away
    let z = -50;
    for (; z > SPAWN_Z; z -= diff.ringGap) this.spawnGroup(z);
    // the next group belongs at z (just beyond the spawn line): spawn it once we've moved that far
    this.nextSpawn = SPAWN_Z - z;
  }

  togglePause(): void {
    if (this.state === "over" || this.state === "won") return;
    this.state = this.state === "paused" ? "playing" : "paused";
  }

  step(dtRaw: number, input: Input): GameEvent[] {
    const events: GameEvent[] = [];
    if (this.state !== "playing") return events;
    const dt = Math.min(0.05, Math.max(0, dtRaw)); // tab switches etc. must not teleport things
    const d = this.diff;
    this.time += dt;
    this.invuln = Math.max(0, this.invuln - dt);

    // boost: hold to go faster for double points, uses energy
    this.boosting = input.boost && this.energy > 0.05;
    this.energy = Math.min(1, Math.max(0, this.energy + (this.boosting ? -BOOST_DRAIN : BOOST_RECHARGE) * dt));
    const cruise = Math.min(d.maxSpeed, d.baseSpeed + d.accel * this.time);
    this.speed = cruise * (this.boosting ? BOOST_FACTOR : 1);

    // glider follows the steering target smoothly, stays inside the tunnel
    const reach = TUNNEL_R - SHIP_R - 0.4;
    const tx = clamp(input.steerX, -1, 1) * reach;
    const ty = clamp(input.steerY, -1, 1) * reach;
    const k = Math.min(1, dt * 7);
    this.ship.x += (tx - this.ship.x) * k;
    this.ship.y += (ty - this.ship.y) * k;
    const rr = Math.hypot(this.ship.x, this.ship.y);
    if (rr > reach) {
      this.ship.x *= reach / rr;
      this.ship.y *= reach / rr;
    }

    // move the world, judge everything that crosses the glider plane (z = 0)
    const dz = this.speed * dt;
    this.distance += dz;
    for (const e of this.entities) {
      const before = e.z;
      e.z += dz;
      if (!e.hit && before < 0 && e.z >= 0) this.judge(e, events);
    }
    this.entities = this.entities.filter((e) => e.z < DESPAWN_Z);

    // spawn by distance travelled, so faster = denser in time but same spacing
    this.nextSpawn -= dz;
    while (this.nextSpawn <= 0) {
      this.spawnGroup(SPAWN_Z - this.nextSpawn);
      this.nextSpawn += d.ringGap;
    }

    this.score += dz * 0.1 * (this.boosting ? 2 : 1); // a little for distance

    if (this.goal > 0 && this.distance >= this.goal && this.state === "playing") {
      this.state = "won";
      this.score += this.lives * 100; // bonus for every life left
      events.push({ type: "goal" });
    }
    return events;
  }

  /** Story mode: metres left to Haven (Infinity in endless mode). */
  get remaining(): number {
    return this.goal > 0 ? Math.max(0, this.goal - this.distance) : Infinity;
  }

  private judge(e: Entity, events: GameEvent[]): void {
    const dist = Math.hypot(e.x - this.ship.x, e.y - this.ship.y);
    const mult = this.boosting ? 2 : 1;
    if (e.kind === "ring") {
      if (dist <= e.r - SHIP_R * 0.5) {
        e.hit = true;
        this.combo += 1;
        this.bestCombo = Math.max(this.bestCombo, this.combo);
        this.rings += 1;
        const points = Math.round(10 * (1 + Math.min(this.combo, 20) / 5) * mult);
        this.score += points;
        this.energy = Math.min(1, this.energy + 0.05);
        events.push({ type: "ring", points, combo: this.combo });
      } else {
        this.combo = 0;
        this.ringsMissed += 1;
        events.push({ type: "miss" });
      }
    } else if (e.kind === "orb") {
      if (dist <= e.r + SHIP_R + 0.4) {
        e.hit = true;
        const points = 5 * mult;
        this.score += points;
        this.energy = Math.min(1, this.energy + 0.04);
        events.push({ type: "orb", points });
      }
    } else if (dist <= e.r + SHIP_R && this.invuln <= 0) {
      e.hit = true;
      this.lives -= 1;
      this.combo = 0;
      this.invuln = INVULN_S;
      events.push({ type: "hit", livesLeft: this.lives });
      if (this.lives <= 0) {
        this.state = "over";
        events.push({ type: "over" });
      }
    }
  }

  /** One ring, orbs leading up to it, maybe a rock in the gap before it. */
  private spawnGroup(z: number): void {
    const d = this.diff;
    // story mode: keep the last stretch before Haven clear (it arrives after travelling -z more)
    const arrives = this.distance - z;
    if (this.goal > 0 && arrives > this.goal - 60) return;
    const rocksAllowed = !(this.goal > 0 && arrives > this.goal - 200);
    const maxR = TUNNEL_R - d.ringRadius - 0.3;
    const prev = { ...this.path };
    // next ring drifts from the previous one, so it is always reachable
    const ang = this.rand() * Math.PI * 2;
    const step = d.ringDrift * maxR * this.rand();
    let nx = prev.x + Math.cos(ang) * step;
    let ny = prev.y + Math.sin(ang) * step;
    const nr = Math.hypot(nx, ny);
    if (nr > maxR) {
      nx *= maxR / nr;
      ny *= maxR / nr;
    }
    this.path = { x: nx, y: ny };
    this.add("ring", nx, ny, z, d.ringRadius);

    // orbs on the line from the previous ring to this one: a "breadcrumb" trail
    for (let i = 1; i <= 3; i++) {
      const f = i / 4;
      this.add("orb", prev.x + (nx - prev.x) * f, prev.y + (ny - prev.y) * f, z + d.ringGap * (1 - f), 0.35);
    }

    if (rocksAllowed && this.rand() < d.rockChance) {
      // rock somewhere in the gap, but never on the breadcrumb line
      const f = 0.35 + this.rand() * 0.3;
      const lx = prev.x + (nx - prev.x) * (1 - f);
      const ly = prev.y + (ny - prev.y) * (1 - f);
      const r = 0.8 + this.rand() * 0.7;
      for (let tries = 0; tries < 12; tries++) {
        const a = this.rand() * Math.PI * 2;
        const rad = this.rand() * (TUNNEL_R - r);
        const x = Math.cos(a) * rad;
        const y = Math.sin(a) * rad;
        if (Math.hypot(x - lx, y - ly) > r + SHIP_R + 1.6) {
          this.add("rock", x, y, z + d.ringGap * f, r);
          break;
        }
      }
    }
  }

  private add(kind: Kind, x: number, y: number, z: number, r: number): void {
    this.entities.push({ id: this.nextId++, kind, x, y, z, r });
  }
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
