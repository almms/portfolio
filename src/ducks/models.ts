import { Box3, BufferGeometry, Group, LinearFilter, Mesh, MeshStandardMaterial, Object3D, SRGBColorSpace, Texture, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { SimplifyModifier } from "three/addons/modifiers/SimplifyModifier.js";
import { settings } from "../settings";

const size = new Vector3();
const center = new Vector3();
const extraPos = new Vector3();
const pos = new Vector3();
const HEIGHT = 0.38;
const box = new Box3();

export type DuckCollider = { offset: [number, number, number]; radius: number }[];

export type DuckTemplate = {
  source: Object3D;
  half: Vector3;
  collider: DuckCollider;
};

export async function loadDuckTemplates(): Promise<DuckTemplate[]> {
  const gltf = await new GLTFLoader().loadAsync("/models/ducks.glb");
  gltf.scene.updateWorldMatrix(true, true);

  const ducks: Mesh[] = [];
  const glasses: Mesh[] = [];
  gltf.scene.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh) return;
    polish(mesh);
    if (/^QRDUCK_/i.test(mesh.name)) ducks.push(mesh);
    else if (/^SKIGLASS/i.test(mesh.name)) glasses.push(mesh);
  });

  const simpler = new SimplifyModifier();
  const drop = settings.ducks.look.simplify;
  const seen = new WeakSet<BufferGeometry>();
  for (const duck of ducks) {
    const geometry = duck.geometry;
    if (!geometry || seen.has(geometry)) continue;
    seen.add(geometry);
    const count = geometry.getAttribute("position")?.count ?? 0;
    const remove = Math.floor(count * drop);
    if (remove < 16) continue;
    try {
      const next = await simpler.modify(geometry, remove);
      for (const other of ducks) {
        if (other.geometry === geometry) other.geometry = next;
      }
    } catch (error) {
      console.error(error);
    }
  }

  return ducks.map((duck) => {
    const group = new Group();
    group.add(bakeWorld(duck));
    for (const extra of glasses) {
      if (nearest(extra, ducks) !== duck) continue;
      group.add(bakeWorld(extra));
    }
    return normalize(group);
  });
}

export function paintGold(root: Object3D): void {
  root.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh) return;
    const source = mesh.material as MeshStandardMaterial;
    if (!source?.isMeshStandardMaterial) return;
    if (/glass/i.test(mesh.name) || source.transparent || (source.opacity ?? 1) < 1) return;
    const gold = source.clone();
    gold.map = null;
    gold.color.set("#e2ac12");
    gold.emissive.set("#7a5a10");
    gold.emissiveIntensity = 0.28;
    gold.metalness = 0.9;
    gold.roughness = 0.14;
    gold.envMapIntensity = 1.55;
    gold.needsUpdate = true;
    mesh.material = gold;
  });
}

export function instanceDuck(template: DuckTemplate): {
  pivot: Object3D;
  mesh: Object3D;
  half: Vector3;
  collider: DuckCollider;
} {
  const mesh = template.source.clone(true);
  const pivot = new Object3D();
  pivot.add(mesh);
  return { pivot, mesh, half: template.half.clone(), collider: template.collider };
}

function nearest(extra: Mesh, ducks: Mesh[]): Mesh {
  box.setFromObject(extra).getCenter(extraPos);
  let pick = ducks[0];
  let best = Infinity;
  for (const duck of ducks) {
    box.setFromObject(duck).getCenter(pos);
    const d = pos.distanceToSquared(extraPos);
    if (d < best) {
      best = d;
      pick = duck;
    }
  }
  return pick;
}

function bakeWorld(mesh: Mesh): Mesh {
  const clone = mesh.clone();
  clone.geometry = mesh.geometry.clone();
  clone.geometry.applyMatrix4(mesh.matrixWorld);
  clone.geometry.computeBoundingBox();
  clone.position.set(0, 0, 0);
  clone.quaternion.identity();
  clone.scale.set(1, 1, 1);
  return clone;
}

function normalize(object: Object3D): DuckTemplate {
  object.updateWorldMatrix(true, true);
  box.setFromObject(object);
  box.getSize(size);
  object.scale.setScalar(HEIGHT / Math.max(size.y, 1e-4));
  object.updateWorldMatrix(true, true);
  box.setFromObject(object);
  box.getSize(size);
  box.getCenter(center);
  object.position.sub(center);
  object.updateWorldMatrix(true, true);
  return {
    source: object,
    half: new Vector3(Math.max(size.x / 2, 0.08), Math.max(size.y / 2, 0.08), Math.max(size.z / 2, 0.08)),
    collider: sphereCover(object),
  };
}

function sphereCover(object: Object3D): DuckCollider {
  const points = voxelPoints(object, 0.045);
  if (!points.length) return [{ offset: [0, 0, 0], radius: 0.12 }];
  const k = Math.min(5, Math.max(1, points.length));
  const centers = points.filter((_, i) => i % Math.max(1, Math.floor(points.length / k)) === 0).slice(0, k).map((p) => p.clone());
  while (centers.length < k) centers.push(points[centers.length % points.length].clone());
  const assign = new Array<number>(points.length).fill(0);
  for (let iter = 0; iter < 8; iter++) {
    for (let i = 0; i < points.length; i++) {
      let best = 0;
      let dist = Infinity;
      for (let c = 0; c < centers.length; c++) {
        const d = points[i].distanceToSquared(centers[c]);
        if (d < dist) {
          dist = d;
          best = c;
        }
      }
      assign[i] = best;
    }
    for (let c = 0; c < centers.length; c++) {
      let n = 0;
      centers[c].set(0, 0, 0);
      for (let i = 0; i < points.length; i++) {
        if (assign[i] !== c) continue;
        centers[c].add(points[i]);
        n++;
      }
      if (n) centers[c].multiplyScalar(1 / n);
      else centers[c].copy(points[c % points.length]);
    }
  }
  return centers.map((center, c) => {
    let r = 0.04;
    for (let i = 0; i < points.length; i++) {
      if (assign[i] !== c) continue;
      r = Math.max(r, points[i].distanceTo(center));
    }
    return { offset: [center.x, center.y, center.z] as [number, number, number], radius: r * 0.92 };
  });
}

function voxelPoints(object: Object3D, cell: number): Vector3[] {
  object.updateWorldMatrix(true, true);
  const seen = new Set<string>();
  const points: Vector3[] = [];
  const vertex = new Vector3();
  object.traverse((child) => {
    const mesh = child as Mesh;
    if (!mesh.isMesh) return;
    const attr = mesh.geometry?.attributes.position;
    if (!attr) return;
    for (let i = 0; i < attr.count; i++) {
      vertex.fromBufferAttribute(attr, i).applyMatrix4(mesh.matrixWorld);
      const key = `${Math.round(vertex.x / cell)}:${Math.round(vertex.y / cell)}:${Math.round(vertex.z / cell)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      points.push(vertex.clone());
    }
  });
  return points;
}

function soften(texture: Texture): void {
  const image = texture.image as CanvasImageSource & { width?: number; height?: number };
  const width = image?.width ?? 0;
  const height = image?.height ?? 0;
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 1;
  texture.minFilter = LinearFilter;
  texture.magFilter = LinearFilter;
  texture.generateMipmaps = false;
  if (width > 8 && height > 8) {
    const scale = settings.ducks.look.textureScale;
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(8, Math.round(width * scale));
    canvas.height = Math.max(8, Math.round(height * scale));
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      texture.image = canvas;
    }
  }
  texture.needsUpdate = true;
}

function polish(mesh: Mesh): void {
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.frustumCulled = false;
  const material = mesh.material as MeshStandardMaterial;
  if (!material?.isMeshStandardMaterial) return;
  const unique = material.clone();
  mesh.material = unique;
  unique.envMapIntensity = 1.05;
  if (/glass/i.test(mesh.name) || unique.transparent || (unique.opacity ?? 1) < 1) {
    unique.transparent = true;
    unique.depthWrite = false;
    unique.opacity = Math.min(unique.opacity ?? 0.75, 0.9);
    unique.roughness = Math.min(unique.roughness ?? 0.18, 0.22);
  } else {
    unique.roughness = Math.min(unique.roughness ?? 0.45, 0.62);
    unique.metalness = Math.max(unique.metalness ?? 0, 0.03);
  }
  if (unique.map) soften(unique.map);
  unique.needsUpdate = true;
}
