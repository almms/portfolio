import {
  ACESFilmicToneMapping,
  AmbientLight,
  Color,
  DirectionalLight,
  OrthographicCamera,
  Plane,
  PMREMGenerator,
  Raycaster,
  Scene,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { settings } from "../settings";
import { instanceDuck, loadDuckTemplates, paintGold } from "./models";
import { applyCursorField, createWorld, makeDuck, syncDuck, type DuckBody } from "./physics";

const pointer = new Vector2();
const hitPoint = new Vector3();
const plane = new Plane(new Vector3(0, 0, 1), 0);
const raycaster = new Raycaster();

export function mountDucks(root: HTMLElement): { dispose: () => void } {
  const view = required(root.querySelector<HTMLCanvasElement>("#ducks-view"), "#ducks-view");
  const fieldW = 3.4;
  const fieldH = 1.85;
  const maxDpr = settings.ducks.pixelRatio;
  const renderer = new WebGLRenderer({
    canvas: view,
    antialias: (window.devicePixelRatio || 1) < 1.5,
    alpha: true,
    powerPreference: "high-performance",
  });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.setClearColor(new Color("#f6f6f6"), 1);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = env.texture;
  scene.add(new AmbientLight("#ffffff", 0.6));
  const key = new DirectionalLight("#fff4e2", 2.2);
  key.position.set(-2.2, 3.4, 4.2);
  const fill = new DirectionalLight("#d5e4ff", 0.75);
  fill.position.set(3.1, 1.2, 2.4);
  scene.add(key, fill);

  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 20);
  camera.position.set(0, 0, 8);
  camera.lookAt(0, 0, 0);

  const { world, duckMat } = createWorld(fieldW, fieldH);
  const ducks: DuckBody[] = [];
  let gold: DuckBody | null = null;
  let cursor: { x: number; y: number; vx: number; vy: number } | null = null;
  let lastCursor = { x: 0, y: 0 };
  let grabbed: DuckBody | null = null;
  let frame = 0;
  let running = false;
  let last = performance.now();

  void loadDuckTemplates()
    .then((templates) => {
      if (!templates.length) return;
      const count = Math.max(settings.ducks.count, templates.length);
      const cols = 6;
      const rows = Math.ceil(count / cols);
      const gapX = (fieldW * 0.72) / cols;
      const gapY = 0.28;
      const originX = -((cols - 1) * gapX) / 2;
      const originY = -fieldH * 0.12;
      for (let i = 0; i < count; i++) {
        const { pivot, mesh, half, collider } = instanceDuck(templates[i % templates.length]);
        scene.add(pivot);
        const col = i % cols;
        const row = Math.floor(i / cols);
        const x = originX + col * gapX + (Math.random() - 0.5) * 0.04;
        const y = originY + (rows - 1 - row) * gapY;
        const duck = makeDuck(world, duckMat, x, y, half, collider, pivot, mesh.scale.clone());
        if (!gold) {
          paintGold(pivot);
          duck.base.multiplyScalar(1.18);
          duck.hull.position.set(0.08, 0.55, 0);
          gold = duck;
        }
        ducks.push(duck);
      }
      if (gold) scene.add(gold.pivot);
      resize();
      start();
    })
    .catch((error) => {
      console.error(error);
    });

  function resize(): void {
    const width = Math.max(view.clientWidth, 1);
    const height = Math.max(view.clientHeight, 1);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    renderer.setSize(width, height, false);
    const pad = 1.06;
    let halfH = (fieldH / 2) * pad;
    let halfW = halfH * (width / height);
    if (halfW < (fieldW / 2) * pad) {
      halfW = (fieldW / 2) * pad;
      halfH = halfW / (width / height);
    }
    camera.left = -halfW;
    camera.right = halfW;
    camera.top = halfH;
    camera.bottom = -halfH;
    camera.updateProjectionMatrix();
  }

  function tick(): void {
    if (!running) return;
    frame = requestAnimationFrame(tick);
    const now = performance.now();
    const dt = Math.min((now - last) / 1000, 1 / 30);
    last = now;
    if (grabbed && cursor) {
      const hx = grabbed.hull.position.x;
      const hy = grabbed.hull.position.y;
      grabbed.hull.velocity.set((cursor.x - hx) * 8, (cursor.y - hy) * 8, 0);
    } else applyCursorField(ducks, cursor);
    world.fixedStep(1 / 60, 1);
    for (const duck of ducks) syncDuck(duck, fieldW, fieldH, dt);
    renderer.render(scene, camera);
  }

  function start(): void {
    if (running || !ducks.length) return;
    running = true;
    last = performance.now();
    tick();
  }

  function stop(): void {
    running = false;
    cancelAnimationFrame(frame);
  }

  function worldPoint(event: PointerEvent): Vector3 | null {
    const rect = view.getBoundingClientRect();
    pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    return raycaster.ray.intersectPlane(plane, hitPoint) ? hitPoint : null;
  }

  function onMove(event: PointerEvent): void {
    const point = worldPoint(event);
    if (!point) {
      cursor = null;
      return;
    }
    const vx = cursor ? (point.x - lastCursor.x) * 18 : 0;
    const vy = cursor ? (point.y - lastCursor.y) * 18 : 0;
    lastCursor.x = point.x;
    lastCursor.y = point.y;
    cursor = { x: point.x, y: point.y, vx, vy };
  }

  const observer = new ResizeObserver(resize);
  observer.observe(root);
  function pickDuck(point: Vector3): DuckBody | null {
    let best: DuckBody | null = null;
    let dist = 0.48;
    for (const duck of ducks) {
      const d = Math.hypot(duck.hull.position.x - point.x, duck.hull.position.y - point.y);
      if (d < dist) {
        dist = d;
        best = duck;
      }
    }
    return best;
  }

  function onDown(event: PointerEvent): void {
    const point = worldPoint(event);
    if (!point) return;
    view.setPointerCapture(event.pointerId);
    grabbed = pickDuck(point);
    onMove(event);
  }

  function onUp(): void {
    grabbed = null;
  }

  function onLeave(): void {
    cursor = null;
    grabbed = null;
  }

  view.addEventListener("pointerdown", onDown);
  view.addEventListener("pointermove", onMove, { passive: true });
  view.addEventListener("pointerup", onUp);
  view.addEventListener("pointerleave", onLeave);
  resize();

  return {
    dispose() {
      stop();
      observer.disconnect();
      view.removeEventListener("pointerdown", onDown);
      view.removeEventListener("pointermove", onMove);
      view.removeEventListener("pointerup", onUp);
      view.removeEventListener("pointerleave", onLeave);
      env.texture.dispose();
      pmrem.dispose();
      renderer.dispose();
    },
  };
}

function required<T>(value: T | null, name: string): T {
  if (!value) throw new Error(name);
  return value;
}
