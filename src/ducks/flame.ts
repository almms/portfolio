import { Vec3 } from "cannon-es";
import {
  AdditiveBlending,
  CanvasTexture,
  Color,
  Euler,
  Group,
  Mesh,
  MeshLambertMaterial,
  NearestFilter,
  NormalBlending,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  Vector3,
  type Scene,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { settings } from "../settings";
import type { DuckBody } from "./physics";

const HANDLE_X = 0.66;
const FADE_IN = 0.16;
const FADE_OUT = 0.2;

type Burn = {
  heat: number;
  char: number;
  lit: boolean;
  sprites: Sprite[];
};

type Spark = {
  sprite: Sprite;
  life: number;
  max: number;
  vx: number;
  vy: number;
  grow: number;
  smoke: boolean;
  vz: number;
};

export type Flamethrower = {
  ready: boolean;
  armed: boolean;
  aim(point: { x: number; y: number } | null): void;
  fire(on: boolean): void;
  update(dt: number): void;
  dispose(): void;
};

export function createFlamethrower(scene: Scene, ducks: DuckBody[]): Flamethrower {
  const rig = new Group();
  rig.visible = false;
  rig.frustumCulled = false;
  scene.add(rig);

  const flameMap = pixelBlob([
    "......",
    "..yy..",
    ".ywwy.",
    "ywOOwy",
    ".yOOwy",
    "..yry.",
    "...y..",
  ]);
  const smokeMap = pixelBlob([
    "......",
    "..ss..",
    ".sss..",
    "..ss..",
    "......",
  ]);

  const sparks: Spark[] = [];
  const burns = new Map<DuckBody, Burn>();
  const aim = new Vector3(1, 0.15, 0);
  const desired = new Vector3(1, 0.15, 0);
  const muzzle = new Vector3();
  const localMuzzle = new Vector3(HANDLE_X + 1, 0.05, 0);
  const euler = new Euler(0, 0, 0, settings.ducks.flame.order);
  const barrelDir = new Vector3();
  const home = new Vector3();
  const offset = new Vector3();
  const push = new Vec3();
  const hot = new Color("#ff7a18");
  const coal = new Color("#241812");

  let ready = false;
  let armed = false;
  let firing = false;
  let burst = 0;
  let shown = 0;
  let from = 0;
  let to = 0;
  let tween = 1;
  let point: { x: number; y: number } | null = null;
  let held: { x: number; y: number } | null = null;
  let last = { x: 0, y: 0 };
  let kick = 0;
  let clock = 0;

  void new GLTFLoader()
    .loadAsync("/models/flamethrower.glb")
    .then((gltf) => {
      const model = gltf.scene;
      model.position.set(HANDLE_X, -0.02, 0);
      model.traverse((object) => {
        const mesh = object as Mesh;
        mesh.frustumCulled = false;
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        const material = mesh.material as MeshLambertMaterial & { map?: { colorSpace: string; needsUpdate: boolean } };
        if (material) {
          material.transparent = true;
          material.opacity = 0;
          material.depthWrite = true;
        }
        if (material?.map) {
          material.map.colorSpace = SRGBColorSpace;
          material.map.needsUpdate = true;
        }
      });
      rig.add(model);
      rig.scale.setScalar(settings.ducks.flame.scale);
      ready = true;
    })
    .catch((error) => {
      console.error(error);
    });

  function play(next: number): void {
    if (to === next) return;
    from = shown;
    to = next;
    tween = 0;
  }

  function stepShown(dt: number): void {
    if (tween >= 1) return;
    const fade = to > from ? FADE_IN : FADE_OUT;
    tween = Math.min(1, tween + dt / fade);
    shown = from + (to - from) * tween;
  }

  function fade(open: number): void {
    rig.traverse((object) => {
      const mesh = object as Mesh;
      const material = mesh.material as MeshLambertMaterial | undefined;
      if (!mesh.isMesh || !material) return;
      material.opacity = open;
    });
  }

  function pose(): void {
    const focus = point ?? held;
    if (!focus) return;
    if (point) {
      desired.set(point.x, point.y, 0);
      if (desired.lengthSq() < 0.06) desired.set(0, 1, 0);
      else desired.normalize();
      last.x = point.x;
      last.y = point.y;
    }
    aim.lerp(desired, 0.42);
    if (aim.lengthSq() < 1e-6) aim.set(0, 1, 0);
    aim.z = 0;
    aim.normalize();

    const open = Math.min(Math.max(shown, 0), 1);
    const { flame } = settings.ducks;
    const tiltX = Math.max(-1, Math.min(1, focus.x / 1.7));
    const tiltY = Math.max(-1, Math.min(1, focus.y / 0.9));
    const scale = flame.scale;
    euler.set(
      rad(flame.pitch + flame.mousePitch * tiltY),
      rad(flame.yaw + flame.mouseYaw * tiltX),
      rad(flame.roll),
      flame.order,
    );
    rig.quaternion.setFromEuler(euler);
    rig.scale.setScalar(scale);
    barrelDir.set(1, 0, 0).applyQuaternion(rig.quaternion);
    offset.copy(localMuzzle).multiplyScalar(scale).applyQuaternion(rig.quaternion);
    home.set(focus.x - aim.x * kick * 0.1, focus.y - aim.y * kick * 0.1, 0.5);
    rig.position.copy(home).sub(offset);
    muzzle.copy(localMuzzle).multiplyScalar(scale).applyQuaternion(rig.quaternion).add(rig.position);
    fade(open);
  }

  function spawn(smoke: boolean): void {
    const speed = smoke ? 0.35 + Math.random() * 0.45 : 1.6 + Math.random() * 1.8;
    const spread = smoke ? 0.22 : 0.12;
    const material = new SpriteMaterial({
      map: smoke ? smokeMap : flameMap,
      color: smoke ? "#6d6258" : "#ffe9a0",
      transparent: true,
      depthWrite: false,
      blending: smoke ? NormalBlending : AdditiveBlending,
      opacity: smoke ? 0.45 : 0.95,
    });
    const sprite = new Sprite(material);
    sprite.position.copy(muzzle);
    sprite.position.x += (Math.random() - 0.5) * 0.04;
    sprite.position.y += (Math.random() - 0.5) * 0.04;
    sprite.position.z += barrelDir.z * 0.04;
    sprite.renderOrder = 4;
    const size = smoke ? 0.08 : 0.05 + Math.random() * 0.04;
    sprite.scale.setScalar(size);
    scene.add(sprite);
    sparks.push({
      sprite,
      life: 1,
      max: smoke ? 0.7 + Math.random() * 0.35 : 0.28 + Math.random() * 0.22,
      vx: barrelDir.x * speed + (Math.random() - 0.5) * spread,
      vy: barrelDir.y * speed + (Math.random() - 0.5) * spread + (smoke ? 0.12 : 0),
      vz: barrelDir.z * speed,
      grow: smoke ? 0.22 : 0.16 + Math.random() * 0.12,
      smoke,
    });
  }

  function burnDuck(duck: DuckBody, dt: number, hit: boolean): void {
    let burn = burns.get(duck);
    if (!burn && !hit) return;
    if (!burn) burn = light(duck);
    if (hit) burn.heat = Math.min(1, burn.heat + dt * 4.5);
    else burn.heat = Math.max(0, burn.heat - dt * 0.45);
    if (burn.heat > 0.22) burn.lit = true;
    if (burn.lit) burn.char = Math.min(1, burn.char + dt * 0.22);
    paint(duck, burn);
    const alive = burn.lit && burn.char < 0.96 && burn.heat > 0.04;
    for (const sprite of burn.sprites) sprite.visible = alive;
    if (!alive) return;
    const hull = duck.hull.position;
    for (let i = 0; i < burn.sprites.length; i++) {
      const sprite = burn.sprites[i];
      const flicker = 0.75 + Math.sin(clock * 18 + i) * 0.25;
      sprite.position.set(hull.x + (i - 1.5) * 0.05, hull.y + 0.08 + (i % 2) * 0.06, 0.3);
      sprite.scale.setScalar((0.07 + burn.heat * 0.08) * flicker);
      const material = sprite.material as SpriteMaterial;
      material.opacity = 0.45 + burn.heat * 0.5;
    }
    duck.hull.wakeUp();
    push.set(barrelDir.x * 4 * burn.heat, barrelDir.y * 4 * burn.heat + 1.2, 0);
    duck.hull.applyForce(push);
    duck.hull.angularVelocity.z += (Math.random() - 0.5) * 4 * dt;
  }

  function light(duck: DuckBody): Burn {
    duck.pivot.traverse((object) => {
      const mesh = object as Mesh;
      if (!mesh.isMesh) return;
      const source = mesh.material as MeshLambertMaterial;
      if (!source?.isMeshLambertMaterial || mesh.userData.burn) return;
      const mat = source.clone();
      mesh.material = mat;
      mesh.userData.burn = { mat, color: mat.color.clone() };
    });
    const sprites = [0, 1, 2, 3].map(() => {
      const sprite = new Sprite(
        new SpriteMaterial({
          map: flameMap,
          color: "#ffb03a",
          transparent: true,
          depthWrite: false,
          blending: AdditiveBlending,
          opacity: 0.8,
        }),
      );
      sprite.visible = false;
      sprite.renderOrder = 3;
      scene.add(sprite);
      return sprite;
    });
    const burn = { heat: 0, char: 0, lit: false, sprites };
    burns.set(duck, burn);
    return burn;
  }

  function paint(duck: DuckBody, burn: Burn): void {
    duck.pivot.traverse((object) => {
      const mesh = object as Mesh;
      const saved = mesh.userData.burn as { mat: MeshLambertMaterial; color: Color } | undefined;
      if (!saved) return;
      saved.mat.color.copy(saved.color).lerp(hot, Math.min(1, burn.heat * 1.4)).lerp(coal, burn.char);
      saved.mat.emissive.set("#ff4a00");
      saved.mat.emissiveIntensity = burn.lit ? (1 - burn.char) * 0.55 + burn.heat * 0.25 : 0;
    });
  }

  function hitDucks(dt: number): void {
    const seen = new Set<DuckBody>();
    for (const spark of sparks) {
      if (spark.smoke || spark.life < 0.25) continue;
      const x = spark.sprite.position.x;
      const y = spark.sprite.position.y;
      for (const duck of ducks) {
        const dx = duck.hull.position.x - x;
        const dy = duck.hull.position.y - y;
        if (dx * dx + dy * dy < (duck.radius + 0.08) ** 2) seen.add(duck);
      }
    }
    for (const duck of ducks) burnDuck(duck, dt, seen.has(duck));
  }

  const api: Flamethrower = {
    get ready() {
      return ready;
    },
    get armed() {
      return armed;
    },
    aim(next) {
      if (next) held = next;
      point = next;
      if (!next) {
        if (armed) play(0);
        armed = false;
        firing = false;
        return;
      }
      if (!armed) return;
      play(1);
    },
    fire(on) {
      if (on) {
        armed = true;
        if (point) last = { x: point.x, y: point.y };
        play(1);
      }
      firing = on;
      if (on) burst = 0.16;
    },
    update(dt) {
      clock += dt;
      stepShown(dt);
      kick = firing ? Math.min(1, kick + dt * 8) : Math.max(0, kick - dt * 6);
      rig.visible = ready && (shown > 0.02 || armed);
      if (ready && (point || shown > 0.02)) pose();
      const stream = firing && shown > 0.2;
      if (stream) burst = 0.14;
      else burst = Math.max(0, burst - dt);
      if (ready && (stream || burst > 0) && point) {
        const count = stream ? 7 : 2;
        for (let i = 0; i < count; i++) spawn(false);
        if (Math.random() < 0.45) spawn(true);
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const spark = sparks[i];
        spark.life -= dt / spark.max;
        if (spark.life <= 0) {
          scene.remove(spark.sprite);
          (spark.sprite.material as SpriteMaterial).dispose();
          sparks.splice(i, 1);
          continue;
        }
        spark.sprite.position.x += spark.vx * dt;
        spark.sprite.position.y += spark.vy * dt;
        spark.sprite.position.z += spark.vz * dt;
        spark.vy += dt * 0.35;
        const size = spark.sprite.scale.x + spark.grow * dt;
        spark.sprite.scale.setScalar(size);
        const material = spark.sprite.material as SpriteMaterial;
        material.opacity = spark.smoke ? 0.35 * spark.life : spark.life;
        if (!spark.smoke) material.color.set(spark.life > 0.55 ? "#fff4c4" : spark.life > 0.28 ? "#ff9a1f" : "#e23b00");
      }
      if (sparks.length) hitDucks(dt);
      else {
        for (const duck of burns.keys()) burnDuck(duck, dt, false);
      }
    },
    dispose() {
      scene.remove(rig);
      rig.traverse((object) => {
        const mesh = object as Mesh;
        if (!mesh.isMesh) return;
        mesh.geometry?.dispose();
      });
      for (const spark of sparks) {
        scene.remove(spark.sprite);
        (spark.sprite.material as SpriteMaterial).dispose();
      }
      for (const burn of burns.values()) {
        for (const sprite of burn.sprites) {
          scene.remove(sprite);
          (sprite.material as SpriteMaterial).dispose();
        }
      }
      flameMap.dispose();
      smokeMap.dispose();
    },
  };
  return api;
}

function rad(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

function pixelBlob(rows: string[]): CanvasTexture {
  const canvas = document.createElement("canvas");
  const height = rows.length;
  const width = rows[0]?.length ?? 1;
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("flame");
  const ink: Record<string, string> = {
    w: "#fff6c2",
    O: "#ffb000",
    r: "#e23b00",
    y: "#8a1c00",
    s: "#5c564e",
  };
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const color = ink[rows[y]?.[x] ?? "."];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.magFilter = NearestFilter;
  texture.minFilter = NearestFilter;
  texture.generateMipmaps = false;
  texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}
