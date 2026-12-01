// Draws the game with three.js. Reads the Game state each frame; never changes the rules.
//
// three.js basics used here:
//   Scene    = everything that exists        Camera   = where we look from
//   Mesh     = Geometry (shape) + Material (looks)
//   Renderer = draws Scene through Camera into the <canvas>, ~60 times a second
import * as THREE from "three";
import { type Entity, type Game, TUNNEL_R } from "./logic.ts";

const COLORS = {
  sky: 0x0b1030,
  fog: 0x141a44,
  ring: 0x3fe0ff,
  ringHit: 0x6dff8a,
  rock: 0x8a6a55,
  orb: 0xffd24a,
  guide: 0x4b5bd6,
  ship: 0xf2f4ff,
  wing: 0xff6b9a,
  engine: 0x7fd8ff,
};

export class World {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly ship = new THREE.Group();
  private engine: THREE.Mesh;
  private meshes = new Map<number, THREE.Object3D>();
  private guides: THREE.Mesh[] = [];
  private stars: THREE.Points;
  private ringGeo = new Map<number, THREE.TorusGeometry>();
  private rockGeo = new THREE.IcosahedronGeometry(1, 0);
  private orbGeo = new THREE.SphereGeometry(0.35, 16, 12);
  private orbMat = new THREE.MeshStandardMaterial({ color: COLORS.orb, emissive: COLORS.orb, emissiveIntensity: 0.9 });
  private rockMat = new THREE.MeshStandardMaterial({ color: COLORS.rock, flatShading: true, roughness: 0.9 });
  private shake = 0;
  private prevShip = { x: 0, y: 0 };

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    this.scene.background = new THREE.Color(COLORS.sky);
    this.scene.fog = new THREE.Fog(COLORS.fog, 40, 175); // far things fade out: gives depth
    this.camera = new THREE.PerspectiveCamera(70, 1, 0.1, 400);

    this.scene.add(new THREE.HemisphereLight(0xbfd4ff, 0x302040, 1.4));
    const sun = new THREE.DirectionalLight(0xffffff, 1.6);
    sun.position.set(4, 8, 6);
    this.scene.add(sun);

    this.engine = this.buildShip();
    this.scene.add(this.ship);
    this.buildGuides();
    this.stars = this.buildStars();
    this.scene.add(this.stars);
    this.resize();
    window.addEventListener("resize", () => this.resize());
  }

  private buildShip(): THREE.Mesh {
    const white = new THREE.MeshStandardMaterial({ color: COLORS.ship, metalness: 0.2, roughness: 0.4 });
    const pink = new THREE.MeshStandardMaterial({ color: COLORS.wing, roughness: 0.5 });
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.6, 12), white);
    body.rotation.x = -Math.PI / 2; // cone points along -z (forward)
    const wings = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.06, 0.55), pink);
    wings.position.z = 0.25;
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.45, 0.4), pink);
    fin.position.set(0, 0.22, 0.55);
    const engine = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 12, 8),
      new THREE.MeshBasicMaterial({ color: COLORS.engine, transparent: true, opacity: 0.85 }),
    );
    engine.position.z = 0.8;
    this.ship.add(body, wings, fin, engine);
    return engine;
  }

  /** Faint rings outlining the tunnel, so you can feel the speed and the edges. */
  private buildGuides(): void {
    const geo = new THREE.TorusGeometry(TUNNEL_R + 0.6, 0.04, 6, 64);
    const mat = new THREE.MeshBasicMaterial({ color: COLORS.guide, transparent: true, opacity: 0.45 });
    for (let i = 0; i < 18; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.z = -i * 10;
      this.guides.push(m);
      this.scene.add(m);
    }
  }

  private buildStars(): THREE.Points {
    const n = 900;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = TUNNEL_R + 6 + Math.random() * 50;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = Math.sin(a) * r;
      pos[i * 3 + 2] = -Math.random() * 300;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    return new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.35, fog: false }));
  }

  private ringGeometry(r: number): THREE.TorusGeometry {
    let g = this.ringGeo.get(r);
    if (!g) {
      g = new THREE.TorusGeometry(r, 0.16, 10, 48);
      this.ringGeo.set(r, g);
    }
    return g;
  }

  private makeMesh(e: Entity): THREE.Object3D {
    if (e.kind === "ring") {
      const mat = new THREE.MeshStandardMaterial({ color: COLORS.ring, emissive: COLORS.ring, emissiveIntensity: 0.8 });
      return new THREE.Mesh(this.ringGeometry(e.r), mat);
    }
    if (e.kind === "rock") {
      const m = new THREE.Mesh(this.rockGeo, this.rockMat);
      m.scale.setScalar(e.r);
      m.rotation.set(Math.random() * 3, Math.random() * 3, 0);
      return m;
    }
    return new THREE.Mesh(this.orbGeo, this.orbMat);
  }

  /** Engine glow for cutscenes: 0 = off, 1 = cruise, 2 = boost. */
  setEngine(glow: number): void {
    this.engine.visible = glow > 0.02;
    this.engine.scale.setScalar(Math.max(0.01, glow));
  }

  /** Film mode: the cutscene has placed camera and glider; we only scroll scenery and draw. */
  renderCinematic(dt: number, scroll: number): void {
    for (const g of this.guides) g.visible = false;
    for (const m of this.meshes.values()) m.visible = false;
    this.scrollStars(scroll * dt);
    this.camera.fov = 60;
    this.camera.updateProjectionMatrix();
    const fog = this.scene.fog as THREE.Fog;
    fog.near = 80; // see further in the film shots (the station is big)
    fog.far = 360;
    this.renderer.render(this.scene, this.camera);
  }

  /** Back to normal play after a cutscene. */
  resetForPlay(): void {
    for (const g of this.guides) g.visible = true;
    this.ship.visible = true;
    this.ship.rotation.set(0, 0, 0);
    this.setEngine(1);
    this.camera.position.set(0, 1.4, 7.5);
    const fog = this.scene.fog as THREE.Fog;
    fog.near = 40;
    fog.far = 175;
  }

  private scrollStars(dz: number): void {
    const sp = this.stars.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < sp.count; i++) {
      let z = sp.getZ(i) + dz * 0.6;
      if (z > 10) z -= 300;
      sp.setZ(i, z);
    }
    sp.needsUpdate = true;
  }

  /** Called when the player gets hit. */
  bump(): void {
    this.shake = 0.5;
  }

  /** Throw away all entity meshes (new game). */
  clear(): void {
    for (const m of this.meshes.values()) {
      this.scene.remove(m);
      const mat = (m as THREE.Mesh).material as THREE.Material;
      if (mat !== this.orbMat && mat !== this.rockMat) mat.dispose();
    }
    this.meshes.clear();
  }

  render(game: Game, dt: number, t: number): void {
    // --- entities: create, move, remove ---
    const alive = new Set<number>();
    for (const e of game.entities) {
      alive.add(e.id);
      let m = this.meshes.get(e.id);
      if (!m) {
        m = this.makeMesh(e);
        this.meshes.set(e.id, m);
        this.scene.add(m);
      }
      m.position.set(e.x, e.y, e.z);
      m.visible = true; // (film mode hides them)
      if (e.kind === "rock") {
        m.rotation.x += dt * 0.6;
        m.rotation.y += dt * 0.4;
      } else if (e.kind === "orb") {
        m.visible = !e.hit;
        m.position.y += Math.sin(t * 4 + e.id) * 0.12;
      } else if (e.hit) {
        const mat = (m as THREE.Mesh).material as THREE.MeshStandardMaterial;
        mat.color.setHex(COLORS.ringHit);
        mat.emissive.setHex(COLORS.ringHit);
        mat.transparent = true;
        mat.opacity = Math.max(0, mat.opacity - dt * 4); // passed rings flash green and fade out
        m.scale.multiplyScalar(1 + dt * 1.5);
      }
    }
    for (const [id, m] of this.meshes) {
      if (!alive.has(id)) {
        this.scene.remove(m);
        const mat = (m as THREE.Mesh).material as THREE.Material;
        if (mat !== this.orbMat && mat !== this.rockMat) mat.dispose();
        this.meshes.delete(id);
      }
    }

    // --- scrolling scenery ---
    const dz = game.state === "playing" ? game.speed * dt : 0;
    for (const g of this.guides) {
      g.position.z += dz;
      if (g.position.z > 8) g.position.z -= this.guides.length * 10;
    }
    this.scrollStars(dz);

    // --- glider: position, bank into turns, blink while invulnerable ---
    const vx = (game.ship.x - this.prevShip.x) / Math.max(1e-3, dt);
    const vy = (game.ship.y - this.prevShip.y) / Math.max(1e-3, dt);
    this.prevShip = { ...game.ship };
    this.ship.position.set(game.ship.x, game.ship.y, 0);
    this.ship.rotation.z += (-vx * 0.06 - this.ship.rotation.z) * Math.min(1, dt * 8);
    this.ship.rotation.x += (vy * 0.04 - this.ship.rotation.x) * Math.min(1, dt * 8);
    this.ship.visible = game.invuln <= 0 || Math.floor(t * 12) % 2 === 0;
    this.setEngine(game.boosting ? 1.8 + Math.sin(t * 40) * 0.2 : 1);

    // --- camera: behind and a bit above, follows the glider loosely ---
    this.shake = Math.max(0, this.shake - dt);
    const sx = (Math.random() - 0.5) * this.shake;
    const sy = (Math.random() - 0.5) * this.shake;
    const cam = this.camera;
    cam.position.x += (game.ship.x * 0.55 + sx - cam.position.x) * Math.min(1, dt * 5);
    cam.position.y += (game.ship.y * 0.55 + 1.4 + sy - cam.position.y) * Math.min(1, dt * 5);
    cam.position.z = 7.5;
    cam.fov += ((game.boosting ? 82 : 70) - cam.fov) * Math.min(1, dt * 3); // speed feeling
    cam.updateProjectionMatrix();
    cam.lookAt(game.ship.x * 0.7, game.ship.y * 0.7, -25);

    this.renderer.render(this.scene, cam);
  }

  private resize(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
  }
}
