import { Body, Box, ContactMaterial, Material, Sphere, Vec3, World } from "cannon-es";
import type { Object3D, Vector3 } from "three";
import { Quaternion } from "three";
import type { DuckCollider } from "./models";
import { settings } from "../settings";

export type DuckBody = {
  pivot: Object3D;
  hull: Body;
  base: Vector3;
  radius: number;
  wobble: { x: number; y: number; vx: number; vy: number };
};

const HULL = 1;
const WALL = 2;
const MAX_SPEED = 3.2;

export function createWorld(fieldW: number, fieldH: number): {
  world: World;
  duckMat: Material;
} {
  const { gravity, restitution, friction } = settings.ducks;
  const world = new World({ gravity: new Vec3(0, gravity, 0), allowSleep: false });
  const duckMat = new Material("duck");
  const wallMat = new Material("wall");
  world.addContactMaterial(
    new ContactMaterial(duckMat, wallMat, {
      friction: friction * 0.45,
      restitution: restitution * 0.3,
      contactEquationStiffness: 1e7,
      contactEquationRelaxation: 4,
    }),
  );
  world.addContactMaterial(
    new ContactMaterial(duckMat, duckMat, {
      friction,
      restitution,
      contactEquationStiffness: 5e6,
      contactEquationRelaxation: 5,
    }),
  );
  const t = 0.16;
  wall(world, wallMat, 0, -fieldH / 2 - t, fieldW / 2 + t, t);
  wall(world, wallMat, 0, fieldH / 2 + t, fieldW / 2 + t, t);
  wall(world, wallMat, -fieldW / 2 - t, 0, t, fieldH / 2 + t);
  wall(world, wallMat, fieldW / 2 + t, 0, t, fieldH / 2 + t);
  return { world, duckMat };
}

export function makeDuck(
  world: World,
  duckMat: Material,
  x: number,
  y: number,
  half: { x: number; y: number; z: number },
  collider: DuckCollider,
  pivot: Object3D,
  base: Vector3,
): DuckBody {
  const { mass, linearDamping, angularDamping } = settings.ducks;
  const radius = Math.max(half.x, half.y) * 0.85;
  const hull = new Body({
    mass,
    material: duckMat,
    position: new Vec3(x, y, 0),
    linearDamping,
    angularDamping,
  });
  for (const piece of collider) {
    hull.addShape(new Sphere(piece.radius), new Vec3(...piece.offset));
  }
  hull.collisionFilterGroup = HULL;
  hull.collisionFilterMask = HULL | WALL;
  hull.linearFactor.set(1, 1, 0);
  hull.angularFactor.set(1, 1, 1);
  hull.velocity.set((Math.random() - 0.5) * 0.2, 0, 0);
  hull.angularVelocity.set((Math.random() - 0.5) * 1.8, (Math.random() - 0.5) * 2.2, (Math.random() - 0.5) * 1.6);
  hull.quaternion.setFromEuler((Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * Math.PI, (Math.random() - 0.5) * 0.9);
  world.addBody(hull);
  return { pivot, hull, base, radius, wobble: { x: 0, y: 0, vx: 0, vy: 0 } };
}

const force = new Vec3();
const q = new Quaternion();

export function applyCursorField(ducks: DuckBody[], cursor: { x: number; y: number; vx: number; vy: number } | null): void {
  if (!cursor) return;
  const { radius, strength, lift, swirl } = settings.ducks.field;
  const r2 = radius * radius;
  for (const duck of ducks) {
    const dx = duck.hull.position.x - cursor.x;
    const dy = duck.hull.position.y - cursor.y;
    const d2 = dx * dx + dy * dy;
    if (d2 > r2 || d2 < 1e-6) continue;
    const dist = Math.sqrt(d2);
    const falloff = (1 - dist / radius) ** 2;
    force.set(
      (dx / dist) * strength * falloff + cursor.vx * 0.2,
      (dy / dist) * strength * falloff + lift * falloff + cursor.vy * 0.2,
      0,
    );
    duck.hull.wakeUp();
    duck.hull.applyForce(force);
    duck.hull.angularVelocity.z += ((dx * cursor.vy - dy * cursor.vx) * swirl + (Math.random() - 0.5) * 0.8) * falloff;
  }
}

export function syncDuck(duck: DuckBody, _fieldW: number, _fieldH: number, dt: number): void {
  const hull = duck.hull;
  const { stiffness, damping } = settings.ducks;
  hull.position.z = 0;
  hull.velocity.z = 0;

  const speed = Math.hypot(hull.velocity.x, hull.velocity.y);
  if (speed > MAX_SPEED) {
    const s = MAX_SPEED / speed;
    hull.velocity.x *= s;
    hull.velocity.y *= s;
  }

  const w = duck.wobble;
  w.vx += (-stiffness * w.x - damping * w.vx) * dt;
  w.vy += (-stiffness * w.y - damping * w.vy) * dt;
  w.vx -= hull.velocity.x * dt * 1.4;
  w.vy -= hull.velocity.y * dt * 1.4;
  w.x += w.vx * dt;
  w.y += w.vy * dt;
  const wob = Math.min(Math.hypot(w.x, w.y), 0.12);

  duck.pivot.position.set(hull.position.x, hull.position.y, 0);
  q.set(hull.quaternion.x, hull.quaternion.y, hull.quaternion.z, hull.quaternion.w);
  duck.pivot.quaternion.copy(q);
  const mesh = duck.pivot.children[0];
  if (mesh) {
    mesh.scale.set(duck.base.x * (1 + wob * 0.5), duck.base.y * (1 - wob * 0.4), duck.base.z * (1 + wob * 0.5));
  }
}

function wall(world: World, material: Material, x: number, y: number, hx: number, hy: number): void {
  const body = new Body({ mass: 0, material, position: new Vec3(x, y, 0) });
  body.collisionFilterGroup = WALL;
  body.collisionFilterMask = HULL;
  body.addShape(new Box(new Vec3(hx, hy, 0.5)));
  world.addBody(body);
}
