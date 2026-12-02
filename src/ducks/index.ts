import {
  AmbientLight,
  Color,
  DirectionalLight,
  HemisphereLight,
  LinearToneMapping,
  OrthographicCamera,
  Plane,
  Raycaster,
  Scene,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { settings } from "../settings";
import { createFlamethrower } from "./flame";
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
    antialias: false,
    alpha: true,
    powerPreference: "high-performance",
  });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = LinearToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.setClearColor(new Color("#000000"), 0);
  renderer.setPixelRatio(maxDpr);

  const scene = new Scene();
  scene.add(new HemisphereLight("#f3efe6", "#9aa7b4", 0.95));
  scene.add(new AmbientLight("#ffffff", 0.28));
  const key = new DirectionalLight("#fff1d6", 1.35);
  key.position.set(-2.2, 3.4, 4.2);
  const fill = new DirectionalLight("#c9d6ea", 0.35);
  fill.position.set(3.1, 1.2, 2.4);
  scene.add(key, fill);

  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 20);
  camera.position.set(0, 0, 8);
  camera.lookAt(0, 0, 0);

  const { world, duckMat } = createWorld(fieldW, fieldH);
  const ducks: DuckBody[] = [];
  const flame = createFlamethrower(scene, ducks);
  document.body.append(view);
  view.style.position = "fixed";
  view.style.inset = "0";
  view.style.width = "100%";
  view.style.height = "100%";
  view.style.zIndex = "40";
  view.style.pointerEvents = "none";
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
    const width = Math.max(window.innerWidth, 1);
    const height = Math.max(window.innerHeight, 1);
    renderer.setPixelRatio(maxDpr);
    renderer.setSize(width, height, false);
    const box = root.getBoundingClientRect();
    const frameW = Math.max(box.width, 1);
    const frameH = Math.max(box.height, 1);
    const pad = 1.06;
    let halfH = (fieldH / 2) * pad;
    let halfW = halfH * (frameW / frameH);
    if (halfW < (fieldW / 2) * pad) {
      halfW = (fieldW / 2) * pad;
      halfH = halfW / (frameW / frameH);
    }
    const ndcLeft = (box.left / width) * 2 - 1;
    const ndcRight = (box.right / width) * 2 - 1;
    const ndcTop = 1 - (box.top / height) * 2;
    const ndcBottom = 1 - (box.bottom / height) * 2;
    const spanX = ndcRight - ndcLeft || 1;
    const spanY = ndcBottom - ndcTop || 1;
    camera.left = -halfW + ((-1 - ndcLeft) / spanX) * 2 * halfW;
    camera.right = -halfW + ((1 - ndcLeft) / spanX) * 2 * halfW;
    camera.top = halfH + ((1 - ndcTop) / spanY) * -2 * halfH;
    camera.bottom = halfH + ((-1 - ndcTop) / spanY) * -2 * halfH;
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
    } else if (!flame.armed) applyCursorField(ducks, cursor);
    world.fixedStep(1 / 60, 1);
    for (const duck of ducks) syncDuck(duck, fieldW, fieldH, dt);
    flame.aim(cursor);
    flame.update(dt);
    root.classList.toggle("is-flame", flame.armed);
    root.style.cursor = flame.armed ? "none" : "";
    renderer.render(scene, camera);
  }

  function start(): void {
    if (running) return;
    running = true;
    last = performance.now();
    tick();
  }

  function stop(): void {
    running = false;
    cancelAnimationFrame(frame);
  }

  function inside(event: { clientX: number; clientY: number }): boolean {
    const rect = root.getBoundingClientRect();
    return event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom;
  }

  function worldPoint(event: PointerEvent): Vector3 | null {
    const rect = view.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return null;
    pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    return raycaster.ray.intersectPlane(plane, hitPoint) ? hitPoint : null;
  }

  function onMove(event: PointerEvent): void {
    if (!inside(event)) {
      cursor = null;
      if (!(event.buttons & 2) && !flame.armed) flame.fire(false);
      return;
    }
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
    if (!inside(event)) return;
    if (event.button === 2) {
      event.preventDefault();
      event.stopPropagation();
      try {
        root.setPointerCapture(event.pointerId);
      } catch {
        /* capture can fail if the pointer already went up */
      }
      root.style.cursor = "none";
      onMove(event);
      flame.fire(true);
      return;
    }
    if (event.button !== 0) return;
    const point = worldPoint(event);
    if (!point) return;
    root.setPointerCapture(event.pointerId);
    grabbed = pickDuck(point);
    onMove(event);
  }

  function onUp(event: PointerEvent): void {
    if (event.button === 2) flame.fire(false);
    if (event.button === 0) grabbed = null;
  }

  function onLeave(event: PointerEvent): void {
    if (event.buttons & 2 || flame.armed) return;
    cursor = null;
    grabbed = null;
    flame.fire(false);
  }

  function onCancel(event: PointerEvent): void {
    if (event.button === 2 || flame.armed) flame.fire(false);
    grabbed = null;
  }

  function onMenu(event: MouseEvent): void {
    if (!inside(event) && !flame.armed) return;
    event.preventDefault();
  }

  root.addEventListener("pointerdown", onDown);
  root.addEventListener("pointermove", onMove, { passive: true });
  root.addEventListener("pointerup", onUp);
  root.addEventListener("pointercancel", onCancel);
  root.addEventListener("pointerleave", onLeave);
  root.addEventListener("contextmenu", onMenu);
  window.addEventListener("pointerup", onUp);
  window.addEventListener("contextmenu", onMenu, true);
  window.addEventListener("scroll", resize, { passive: true });
  window.addEventListener("resize", resize);
  resize();
  start();

  return {
    dispose() {
      stop();
      observer.disconnect();
      root.removeEventListener("pointerdown", onDown);
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerup", onUp);
      root.removeEventListener("pointercancel", onCancel);
      root.removeEventListener("pointerleave", onLeave);
      root.removeEventListener("contextmenu", onMenu);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("contextmenu", onMenu, true);
      window.removeEventListener("scroll", resize);
      window.removeEventListener("resize", resize);
      flame.dispose();
      renderer.dispose();
    },
  };
}

function required<T>(value: T | null, name: string): T {
  if (!value) throw new Error(name);
  return value;
}
