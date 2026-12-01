// Props that only appear in the story: Haven station, the dark Lumen Gates, beacon debris,
// nebula clouds. They live in the same three.js scene as the game.
import * as THREE from "three";

const GATE_DIM = 0x1b2a4a;
const GATE_LIT = 0x3fe0ff;

export class Stage {
  readonly group = new THREE.Group();
  readonly station = new THREE.Group();
  readonly gates: THREE.Mesh[] = [];
  readonly shards: THREE.Mesh[] = [];
  private windows: THREE.MeshStandardMaterial;
  private stationLight: THREE.PointLight;
  private nebula = new THREE.Group();
  private power = 0;
  private flicker = false;

  constructor(scene: THREE.Scene) {
    scene.add(this.group);

    // --- Haven station: a spinning habitat ring around a central spire ---
    const hull = new THREE.MeshStandardMaterial({ color: 0x9aa3c7, metalness: 0.6, roughness: 0.45 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(9, 1.1, 16, 64), hull);
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.6, 16, 16), hull);
    spire.rotation.x = Math.PI / 2;
    const hub = new THREE.Mesh(new THREE.SphereGeometry(2.6, 24, 16), hull);
    this.station.add(ring, spire, hub);
    for (let i = 0; i < 6; i++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.4, 9, 0.4), hull);
      spoke.rotation.z = (i / 6) * Math.PI;
      this.station.add(spoke);
    }
    // windows: one shared material, so "power" lights them all
    this.windows = new THREE.MeshStandardMaterial({ color: 0x222233, emissive: 0xffc46b, emissiveIntensity: 0 });
    const win = new THREE.BoxGeometry(0.5, 0.5, 0.3);
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      const w = new THREE.Mesh(win, this.windows);
      w.position.set(Math.cos(a) * 9, Math.sin(a) * 9, 1.1);
      this.station.add(w);
    }
    this.stationLight = new THREE.PointLight(0xffc46b, 0, 80);
    this.station.add(this.stationLight);
    this.group.add(this.station);

    // --- the Lumen Gates: start dark, light up one by one ---
    for (let i = 0; i < 7; i++) {
      const g = new THREE.Mesh(
        new THREE.TorusGeometry(2.6, 0.18, 10, 48),
        new THREE.MeshStandardMaterial({ color: GATE_DIM, emissive: GATE_LIT, emissiveIntensity: 0 }),
      );
      this.gates.push(g);
      this.group.add(g);
    }

    // --- shattered beacon debris ---
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x8a6a55, flatShading: true, roughness: 0.9 });
    const glowMat = new THREE.MeshStandardMaterial({ color: 0x552233, emissive: 0xff5a6a, emissiveIntensity: 0.6, flatShading: true });
    for (let i = 0; i < 14; i++) {
      const s = new THREE.Mesh(new THREE.IcosahedronGeometry(0.4 + Math.random() * 1.1, 0), i % 4 === 0 ? glowMat : rockMat);
      this.shards.push(s);
      this.group.add(s);
    }

    // --- nebula: big soft coloured sprites far away ---
    const tex = softDot();
    const tints = [0x6a3fd6, 0x2f7bd6, 0xd63f8a, 0x3fd6c4];
    for (let i = 0; i < 10; i++) {
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: tex, color: tints[i % tints.length], transparent: true, opacity: 0.28, depthWrite: false, fog: false }),
      );
      sp.scale.setScalar(70 + Math.random() * 60);
      sp.position.set((Math.random() - 0.5) * 200, (Math.random() - 0.5) * 120, -150 - Math.random() * 120);
      this.nebula.add(sp);
    }
    this.group.add(this.nebula);
    this.hideAll();
  }

  hideAll(): void {
    this.group.visible = false;
  }

  /** Arrange props for a scene. Positions are in world units; the game glider sits at z = 0. */
  setup(kind: "intro" | "win" | "lose" | "approach"): void {
    this.group.visible = true;
    this.station.visible = kind !== "lose";
    this.nebula.visible = true;
    this.flicker = kind === "intro";
    // intro: Haven at the origin, dark gates ahead (-z).  win: Haven ahead at -90, gates behind (+z).
    this.station.position.set(0, 0, kind === "win" ? -90 : kind === "approach" ? -400 : 0);
    this.station.rotation.set(0, 0, 0);
    this.gates.forEach((g, i) => {
      g.visible = kind === "intro" || kind === "win";
      if (kind === "win") {
        // the gates the player relit, curving away behind the glider
        g.position.set(Math.sin(i * 0.8) * 7, Math.cos(i * 0.6) * 3.5 - 3.5, 2 + i * 11); // gate 0 is the one just flown through
      } else {
        g.position.set(Math.sin(i * 0.9) * 4, Math.cos(i * 0.7) * 2.5 - 0.5, -40 - i * 16); // = gateCentre() in script.ts
      }
    });
    this.shards.forEach((s, i) => {
      s.visible = kind === "intro" || kind === "lose";
      const a = (i / this.shards.length) * Math.PI * 2;
      const r = 5 + (i % 3) * 3;
      const centre = kind === "lose" ? new THREE.Vector3(0, 0, -16) : new THREE.Vector3(16, 3, -70);
      s.position.set(centre.x + Math.cos(a) * r, centre.y + Math.sin(a) * r * 0.6, centre.z + (i % 5) * 3);
    });
    this.setPower(kind === "win" ? 0.15 : 0.1);
    this.setGatesLit(0);
  }

  setPower(p: number): void {
    this.power = Math.max(0, Math.min(1, p));
  }

  /** Light the first n gates (fractions allowed, for a fade). */
  setGatesLit(n: number): void {
    this.gates.forEach((g, i) => {
      const lit = Math.max(0, Math.min(1, n - i));
      const m = g.material as THREE.MeshStandardMaterial;
      m.emissiveIntensity = lit * 0.9;
      m.color.setHex(lit > 0.5 ? GATE_LIT : GATE_DIM);
    });
  }

  update(dt: number, t: number): void {
    if (!this.group.visible) return;
    this.station.rotation.z += dt * 0.08;
    const flick = this.flicker ? (Math.sin(t * 23) > 0.6 ? 0.4 : 1) : 1;
    this.windows.emissiveIntensity = this.power * 1.6 * flick;
    this.stationLight.intensity = this.power * 40 * flick;
    for (const s of this.shards) {
      s.rotation.x += dt * 0.5;
      s.rotation.y += dt * 0.3;
    }
  }
}

/** A soft round texture drawn on a canvas (no image files needed). */
function softDot(): THREE.Texture {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, "rgba(255,255,255,1)");
  grd.addColorStop(0.4, "rgba(255,255,255,0.35)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
