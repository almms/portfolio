import { CATEGORIES } from "./categories";
import { settings } from "./settings";
import { playWords, revealThrough, wrapWords } from "./type";

type Joint = { color: string; id: string; x: number; y: number };

export function mountPages(root: HTMLElement): { dispose: () => void } {
  const page = required(root.closest<HTMLElement>("main"));
  page.style.setProperty("--quiet", String(settings.dim.opacity));
  page.style.setProperty("--fade", `${settings.dim.fadeMs}ms`);

  const keysClass = settings.keys.whileActive ? " group-data-[active]/cat:opacity-100" : "";
  const nameHide = settings.keys.whileActive
    ? " group-data-[active]/cat:max-w-0 group-data-[active]/cat:pl-0 group-data-[active]/cat:opacity-0"
    : "";
  const key = "page-key invert opacity-80";

  const sections = CATEGORIES.map((category) => {
    const section = required(root.querySelector<HTMLElement>(`[data-category="${category.id}"]`));
    section.style.setProperty("--tone", category.color);
    section.classList.add("group/cat");
    const header = document.createElement("header");
    header.className = "relative mb-2 min-w-0 cursor-pointer";
    header.innerHTML = `
      <div class="key-hints pointer-events-none absolute right-0 bottom-[calc(100%+0.35rem)] z-10 flex flex-col items-end opacity-0 transition-opacity duration-150 group-hover/cat:opacity-100${keysClass}" aria-hidden="true">
        <div class="key-hints-row flex flex-row items-center justify-end gap-2">
          <span class="flex flex-row items-center gap-0.5">
            <img src="/icons/keys/up.png" alt="" class="${key}" />
            <img src="/icons/keys/down.png" alt="" class="${key}" />
          </span>
          <img src="/icons/keys/wheel.png" alt="" class="${key}" />
        </div>
        <div class="index-floor key-hints-floor">
          <div class="index-floor-inner">
            <div class="key-hints-row flex flex-row items-center justify-end gap-2">
              <span class="flex flex-row items-center gap-0.5">
                <img src="/icons/keys/up.png" alt="" class="${key}" />
                <img src="/icons/keys/down.png" alt="" class="${key}" />
              </span>
              <img src="/icons/keys/wheel.png" alt="" class="${key}" />
            </div>
          </div>
        </div>
      </div>
      <div class="flex min-w-0 items-center">
        <div class="category-tab min-w-0 flex-1">
          <svg class="category-bar block min-w-0 w-full self-center overflow-visible" preserveAspectRatio="none"></svg>
          <div class="index-floor category-bar-floor">
            <div class="index-floor-inner">
              <svg class="category-bar-echo block min-w-0 w-full overflow-hidden" preserveAspectRatio="none"></svg>
            </div>
          </div>
        </div>
        ${
          category.id === "comments"
            ? ""
            : `<p class="category-name m-0 min-w-0 shrink-0 overflow-hidden pl-2 text-[11px] leading-4 font-normal tracking-wide whitespace-nowrap group-hover/cat:max-w-0 group-hover/cat:pl-0 group-hover/cat:opacity-0${nameHide}">${category.name}</p>`
        }
      </div>
    `;
    const bar = required(header.querySelector<SVGSVGElement>(".category-tab > .category-bar"));
    bar.style.height = `${settings.bar.height}px`;
    bar.style.color = category.color;
    section.prepend(header);
    return section;
  });

  const rail = required(root.querySelector<SVGSVGElement>("#category-rail"));
  rail.setAttribute("preserveAspectRatio", "none");
  let active = -1;
  let namesOpen = false;
  let namesAbort: AbortController | null = null;
  let wheelCarry = 0;
  let wheelLock = 0;
  const arrows: HTMLButtonElement[] = [];
  const pane = document.createElement("div");
  pane.className = "index-pane";
  pane.hidden = true;
  const list = document.createElement("div");
  list.className = "index-names";
  const floor = document.createElement("div");
  floor.className = "index-floor";
  floor.setAttribute("aria-hidden", "true");
  const inner = document.createElement("div");
  inner.className = "index-names index-floor-inner";
  floor.append(inner);
  pane.append(list, floor);
  root.append(pane);
  const watchFloor = new MutationObserver(paintFloor);
  for (const section of sections) {
    const header = required(section.querySelector("header"));
    const arrow = document.createElement("button");
    arrow.type = "button";
    arrow.className = "index-arrow";
    arrow.setAttribute("aria-label", "Category names");
    arrow.setAttribute("aria-expanded", "false");
    arrow.innerHTML = `
      <img src="/icons/keys/up.png" alt="" class="page-key invert opacity-80" />
      <div class="index-floor key-hints-floor" aria-hidden="true">
        <div class="index-floor-inner">
          <img src="/icons/keys/up.png" alt="" class="page-key invert opacity-80" />
        </div>
      </div>
    `;
    arrow.addEventListener("click", (event) => {
      event.stopPropagation();
      toggleNames();
    });
    header.append(arrow);
    arrows.push(arrow);
  }

  function paintFloor(): void {
    inner.replaceChildren(...[...list.children].map((node) => node.cloneNode(true)));
    if (list.dataset.focus) inner.dataset.focus = "true";
    else inner.removeAttribute("data-focus");
  }

  function syncNames(): void {
    if (active < 0) list.removeAttribute("data-focus");
    else list.dataset.focus = "true";
    list.querySelectorAll<HTMLElement>(".index-name").forEach((row, index) => {
      if (index === active) row.dataset.on = "true";
      else row.removeAttribute("data-on");
    });
    paintFloor();
  }

  function openNames(): void {
    if (namesOpen) return;
    namesOpen = true;
    page.dataset.names = "true";
    for (const arrow of arrows) arrow.setAttribute("aria-expanded", "true");
    pane.hidden = false;
    list.replaceChildren();
    watchFloor.disconnect();
    for (const [index, category] of CATEGORIES.entries()) {
      const row = document.createElement("div");
      row.className = "index-name";
      const label = document.createElement("span");
      label.textContent = category.detail;
      const title = document.createElement("span");
      title.className = "index-label";
      const mark = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      mark.setAttribute("class", "index-mark");
      mark.setAttribute("viewBox", "0 0 18 12");
      mark.setAttribute("aria-hidden", "true");
      mark.style.color = category.color;
      mark.innerHTML = `<path fill="currentColor" d="M16.5 1.2H5.2L1 6l4.2 4.8h11.3z"/>`;
      title.append(mark, label);
      const when = category.id === "comments" ? "" : sections[index]?.querySelector(".md-date")?.textContent?.trim();
      const meta = document.createElement("span");
      meta.className = "index-meta";
      if (when) {
        const date = document.createElement("time");
        date.className = "md-date";
        date.textContent = when;
        meta.append(date);
      }
      const copy = document.createElement("button");
      copy.type = "button";
      copy.className = "index-copy";
      copy.setAttribute("aria-label", `Copy link to ${category.name}`);
      copy.innerHTML = `<img src="/icons/keys/rss.png" alt="" class="page-key" width="14" height="14" />`;
      copy.addEventListener("click", (event) => {
        event.stopPropagation();
        void navigator.clipboard.writeText(`${location.origin}/${category.id}`).catch(() => {
          const input = document.createElement("input");
          input.value = `${location.origin}/${category.id}`;
          document.body.append(input);
          input.select();
          document.execCommand("copy");
          input.remove();
        });
      });
      meta.append(copy);
      row.append(title, meta);
      row.addEventListener("click", (event) => {
        event.stopPropagation();
        setActive(index);
      });
      list.append(row);
    }
    syncNames();
    watchFloor.observe(list, { subtree: true, childList: true, characterData: true });
    namesAbort?.abort();
    namesAbort = new AbortController();
    void playWords(wrapWords(list), { fresh: true, catchScroll: false, signal: namesAbort.signal });
    placeNames();
    requestAnimationFrame(placeNames);
    scheduleDraw();
  }

  function closeNames(): void {
    if (!namesOpen) return;
    namesOpen = false;
    page.removeAttribute("data-names");
    page.style.removeProperty("--names-shift");
    for (const arrow of arrows) arrow.setAttribute("aria-expanded", "false");
    namesAbort?.abort();
    namesAbort = null;
    watchFloor.disconnect();
    pane.hidden = true;
    list.replaceChildren();
    inner.replaceChildren();
    pane.style.removeProperty("top");
    scheduleDraw();
  }

  function toggleNames(): void {
    if (namesOpen) closeNames();
    else openNames();
  }

  function stepPage(dir: number): void {
    if (dir === 0) return;
    if (active < 0) {
      setActive(dir > 0 ? 0 : sections.length - 1);
      return;
    }
    setActive(Math.max(0, Math.min(sections.length - 1, active + dir)));
  }

  function sectionFits(section: HTMLElement): boolean {
    return section.getBoundingClientRect().height <= window.innerHeight - 24;
  }

  function scrollToSection(section: HTMLElement, block: ScrollLogicalPosition): void {
    const head = section.querySelector<HTMLElement>("header") ?? section;
    if (block === "start" || !sectionFits(section)) {
      head.scrollIntoView({ behavior: settings.scroll.behavior, block: "start" });
      return;
    }
    section.scrollIntoView({ behavior: settings.scroll.behavior, block: "center" });
  }

  function onWindowWheel(event: WheelEvent): void {
    if (!namesOpen && active < 0) return;
    const dir = (event.deltaY || event.deltaX) > 0 ? 1 : -1;
    if (!namesOpen && active >= 0) {
      const section = sections[active];
      const box = section.getBoundingClientRect();
      const long = !sectionFits(section);
      const pastEnd = dir > 0 && box.bottom <= window.innerHeight + 2;
      const pastStart = dir < 0 && box.top >= -2;
      if (long && !pastEnd && !pastStart) return;
    }
    event.preventDefault();
    if (performance.now() < wheelLock) return;
    wheelCarry += event.deltaY || event.deltaX;
    if (Math.abs(wheelCarry) < 48) return;
    wheelCarry = 0;
    wheelLock = performance.now() + 260;
    stepPage(dir);
  }

  function onPagePointer(event: MouseEvent): void {
    const target = event.target;
    if (!(target instanceof Node)) return;
    if (namesOpen && !pane.contains(target) && !arrows.some((arrow) => arrow.contains(target))) closeNames();
    if (active < 0) return;
    if (sections[active].contains(target)) return;
    if (pane.contains(target) || arrows.some((arrow) => arrow.contains(target))) return;
    setActive(-1, false);
  }

  function setActive(nextIndex: number, scroll = true, block: ScrollLogicalPosition = settings.scroll.block): void {
    if (nextIndex < 0 || nextIndex >= sections.length) {
      active = -1;
      page.removeAttribute("data-focus");
      for (const section of sections) section.removeAttribute("data-active");
    } else {
      active = nextIndex;
      page.dataset.focus = "true";
      for (const [index, section] of sections.entries()) {
        if (index === active) section.dataset.active = "true";
        else section.removeAttribute("data-active");
      }
      if (scroll) scrollToSection(sections[active], block);
      revealThrough(sections[active]);
    }
    const want = active >= 0 ? `/${CATEGORIES[active].id}` : "/";
    const have = location.pathname.replace(/\/+$/, "") || "/";
    if (have !== want) history.replaceState(null, "", want);
    syncNames();
    placeNames();
    scheduleDraw();
  }

  function sectionNearView(): number {
    if (active >= 0) return active;
    const mid = window.innerHeight / 2;
    let best = 0;
    let dist = Infinity;
    for (const [index, section] of sections.entries()) {
      const box = section.getBoundingClientRect();
      if (box.top <= mid && box.bottom >= mid) return index;
      const head = section.querySelector("header")?.getBoundingClientRect() ?? box;
      const d = Math.abs((head.top + head.bottom) / 2 - mid);
      if (d < dist) {
        dist = d;
        best = index;
      }
    }
    return best;
  }

  function clampPaneTop(next: number, mobile: boolean): number {
    const height = pane.offsetHeight || list.offsetHeight;
    const pad = 12;
    const max = window.innerHeight - height - pad;
    if (mobile) {
      if (max < pad) return pad;
      return Math.round(Math.min(max, Math.max(pad, next)));
    }
    const articleTop = root.getBoundingClientRect().top;
    const screen = articleTop + next;
    if (max < pad) return Math.round(pad - articleTop);
    return Math.round(Math.min(max, Math.max(pad, screen)) - articleTop);
  }

  function placeNames(): void {
    if (!namesOpen || pane.hidden) return;
    const width = list.offsetWidth;
    if (!width) return;
    const index = sectionNearView();
    const section = sections[index];
    const mobile = window.matchMedia("(max-width: 44rem)").matches;
    if (section) {
      const box = section.getBoundingClientRect();
      const head = section.querySelector("header")?.getBoundingClientRect() ?? box;
      const mid = (head.top + head.bottom) / 2;
      const height = pane.offsetHeight || list.offsetHeight;
      const raw = mobile
        ? Math.round(mid - height / 2)
        : Math.round(mid - root.getBoundingClientRect().top - height / 2);
      const next = clampPaneTop(raw, mobile);
      const prev = parseFloat(pane.style.top) || 0;
      const first = !pane.style.top;
      const jump = Math.abs(next - prev) > 96;
      if (first || Math.abs(next - prev) > 1) {
        if (first || jump) pane.style.transition = "none";
        pane.style.top = `${next}px`;
        if (first || jump) {
          void pane.offsetHeight;
          pane.style.transition = "";
        }
      }
    }
    if (mobile) {
      page.style.setProperty("--names-shift", "0px");
      return;
    }
    const gap = 20;
    const minLeft = 16;
    const visualShift = new DOMMatrix(getComputedStyle(page).transform).m41 || 0;
    const layoutLeft = rail.getBoundingClientRect().left - visualShift;
    const needed = Math.max(0, Math.ceil(minLeft - (layoutLeft - width - gap)));
    const current = parseFloat(page.style.getPropertyValue("--names-shift")) || 0;
    if (Math.abs(needed - current) > 0.5) page.style.setProperty("--names-shift", `${needed}px`);
  }

  let drawFrame = 0;
  let paintKey = "";
  let scrollLock = 0;

  function scheduleDraw(): void {
    if (drawFrame) return;
    drawFrame = requestAnimationFrame(() => {
      drawFrame = 0;
      draw();
    });
  }

  function onPageScroll(): void {
    root.classList.add("is-scrolling");
    window.clearTimeout(scrollLock);
    scrollLock = window.setTimeout(() => {
      root.classList.remove("is-scrolling");
      scrollLock = 0;
    }, 140);
  }

  function draw(): void {
    const { bar, rail: railCfg } = settings;
    const dpr = window.devicePixelRatio || 1;
    const snap = (n: number) => Math.round(n * dpr) / dpr;
    const rootRect = root.getBoundingClientRect();
    const gutter = Math.abs(parseFloat(getComputedStyle(rail).left)) || 104;
    const width = snap(rootRect.width + gutter);
    const height = snap(Math.max(root.scrollHeight, rootRect.height));
    rail.setAttribute("viewBox", `0 0 ${width} ${height}`);
    rail.style.width = `${width}px`;
    rail.style.height = `${height}px`;
    const origin = rail.getBoundingClientRect();
    const sx = width / Math.max(origin.width, 1);
    const sy = height / Math.max(origin.height, 1);
    const ink = getComputedStyle(document.documentElement).getPropertyValue("--foreground").trim() || "#1a1a1a";

    const joints = sections.flatMap((section, index) => {
      const svg = required(section.querySelector<SVGSVGElement>(".category-tab > .category-bar"));
      const rect = svg.getBoundingClientRect();
      const w = Math.max(rect.width, 1);
      svg.setAttribute("viewBox", `0 0 ${w} ${bar.height}`);
      let path = svg.querySelector("path");
      if (!path) {
        path = document.createElementNS("http://www.w3.org/2000/svg", "path");
        svg.append(path);
      }
      path.setAttribute("d", flare(w, bar.height, bar.stem, bar.flare, bar.flareBend));
      path.setAttribute("fill", CATEGORIES[index].color);
      const echo = section.querySelector<SVGSVGElement>(".category-bar-echo");
      if (echo) {
        echo.setAttribute("viewBox", `0 0 ${w} ${bar.height}`);
        echo.style.height = `${bar.height}px`;
        let echoPath = echo.querySelector("path");
        if (!echoPath) {
          echoPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
          echo.append(echoPath);
        }
        echoPath.setAttribute("d", path.getAttribute("d") ?? "");
        echoPath.setAttribute("fill", CATEGORIES[index].color);
      }
      return [
        {
          color: CATEGORIES[index].color,
          id: CATEGORIES[index].id,
          x: snap((rect.left - origin.left) * sx + railCfg.overlap),
          y: snap((rect.top + rect.height / 2 - origin.top) * sy),
        },
      ];
    });

    if (!joints.length) return;

    const live = active >= 0 ? CATEGORIES[active].id : null;
    const shown = new Set(
      sections.filter((section) => section.querySelector("header")?.classList.contains("is-typed")).map((section) => section.dataset.category ?? ""),
    );
    const key = `${live}|${[...shown].join(",")}|${joints.map((joint) => `${joint.id}:${joint.x}:${joint.y}`).join("|")}`;
    if (key === paintKey) return;
    paintKey = key;

    let defs = rail.querySelector("defs");
    if (!defs) {
      defs = document.createElementNS("http://www.w3.org/2000/svg", "defs");
      rail.prepend(defs);
    }
    defs.replaceChildren();
    const group = ensureGroup(rail);
    group.replaceChildren();
    const tree = cluster(joints, ink);
    place(tree, 0, railCfg.startX, railCfg.gap);
    paint(tree, group, defs, ink, live, railCfg, shown);
    const strokes: Seg[] = [];
    const arms: Arm[] = [];
    gather(tree, shown, strokes, arms);
    placeLabels(group, arms, strokes, ink);
  }

  function onKey(event: KeyboardEvent): void {
    if ((event.key === "ArrowLeft" || event.key === "ArrowRight") && !event.altKey && !event.metaKey && !event.ctrlKey) {
      event.preventDefault();
      if (event.key === "ArrowLeft") openNames();
      else closeNames();
      return;
    }
    if (!["ArrowDown", "ArrowUp", "PageDown", "PageUp", "Home", "End", "Escape"].includes(event.key)) return;
    if (namesOpen && active < 0 && (event.key === "ArrowDown" || event.key === "PageDown")) {
      event.preventDefault();
      setActive(0);
      return;
    }
    if (namesOpen && active < 0 && (event.key === "ArrowUp" || event.key === "PageUp")) {
      event.preventDefault();
      setActive(sections.length - 1);
      return;
    }
    if (active < 0 && event.key === "Escape") return;
    if (event.key === "Escape") {
      setActive(-1, false);
      return;
    }
    event.preventDefault();
    const current = active < 0 ? 0 : active;
    if (event.key === "Home") setActive(0);
    else if (event.key === "End") setActive(sections.length - 1);
    else if (event.key === "ArrowDown" || event.key === "PageDown") setActive(Math.min(sections.length - 1, current + 1));
    else setActive(Math.max(0, current - 1));
  }

  function onWheel(index: number, event: WheelEvent): void {
    event.preventDefault();
    const current = active < 0 ? index : active;
    if (event.deltaY > 0) setActive(Math.min(sections.length - 1, current + 1));
    else if (event.deltaY < 0) setActive(Math.max(0, current - 1));
  }

  for (const [index, section] of sections.entries()) {
    const header = required(section.querySelector<HTMLElement>("header"));
    header.addEventListener("click", () => {
      setActive(active === index ? -1 : index);
    });
    header.addEventListener("wheel", (event) => {
      if (active < 0 && !namesOpen) return;
      onWheel(index, event);
      event.stopPropagation();
    }, { passive: false });
    header.addEventListener("mouseenter", scheduleDraw);
    header.addEventListener("mouseleave", scheduleDraw);
    header.addEventListener("transitionend", scheduleDraw);
  }
  window.addEventListener("keydown", onKey);
  window.addEventListener("wheel", onWindowWheel, { passive: false });
  window.addEventListener("scroll", onPageScroll, { passive: true });
  window.addEventListener("resize", placeNames);
  document.addEventListener("click", onPagePointer);
  const observer = new ResizeObserver(scheduleDraw);
  observer.observe(root);
  const typed = new MutationObserver(scheduleDraw);
  for (const section of sections) {
    typed.observe(required(section.querySelector("header")), { attributes: true, attributeFilter: ["class"] });
  }
  draw();
  const startId = location.pathname.replace(/^\/+|\/+$/g, "");
  const start = CATEGORIES.findIndex((category) => category.id === startId);
  if (start >= 0) setActive(start, true, "start");

  return {
    dispose() {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("wheel", onWindowWheel);
      window.removeEventListener("scroll", onPageScroll);
      window.removeEventListener("resize", placeNames);
      document.removeEventListener("click", onPagePointer);
      window.clearTimeout(scrollLock);
      if (drawFrame) cancelAnimationFrame(drawFrame);
      namesAbort?.abort();
      watchFloor.disconnect();
      for (const arrow of arrows) arrow.remove();
      pane.remove();
      page.removeAttribute("data-names");
      page.style.removeProperty("--names-shift");
      observer.disconnect();
      typed.disconnect();
    },
  };
}

type Node = Joint & { children?: Node[]; leaves: string[] };
type Seg = { x1: number; y1: number; x2: number; y2: number };
type Arm = { id: string; x: number; y: number; forkX: number };
type Box = { x: number; y: number; w: number; h: number };

function cluster(leaves: Joint[], ink: string): Node {
  const split = (items: Joint[]): Node => {
    if (items.length === 1) return { ...items[0], leaves: [items[0].id] };
    const mid = Math.ceil(items.length / 2);
    const children = [split(items.slice(0, mid)), split(items.slice(mid))];
    return {
      id: children.map((child) => child.id).join("+"),
      color: ink,
      x: 0,
      y: (children[0].y + children[children.length - 1].y) / 2,
      children,
      leaves: children.flatMap((child) => child.leaves),
    };
  };
  return split(leaves);
}

function place(node: Node, depth: number, startX: number, gap: number): void {
  if (!node.children?.length) return;
  for (const child of node.children) place(child, depth + 1, startX, gap);
  node.y = (node.children[0].y + node.children[node.children.length - 1].y) / 2;
  node.x = startX + depth * gap;
}

function paint(
  node: Node,
  group: SVGGElement,
  defs: SVGDefsElement,
  ink: string,
  live: string | null,
  railCfg: (typeof settings)["rail"],
  shown: Set<string>,
): void {
  if (!node.children?.length) return;
  const visible = node.children.filter((child) => child.leaves.some((id) => shown.has(id)));
  if (!visible.length) return;
  const y0 = Math.min(...visible.map((child) => child.y));
  const y1 = Math.max(...visible.map((child) => child.y));
  const r = Math.max(settings.curve, 0);
  if (visible.length > 1) {
    const stem = document.createElementNS("http://www.w3.org/2000/svg", "path");
    stem.setAttribute("d", `M ${node.x} ${y0} V ${y1}`);
    stroke(stem, ink, railCfg);
    stem.style.opacity = String(live && !node.leaves.includes(live) ? railCfg.dim : railCfg.opacity);
    group.append(stem);
  }

  for (const child of visible) {
    const dx = Math.max(child.x - node.x, 1);
    const bend = Math.min(r, dx / 3);
    const d =
      bend < 0.5
        ? `M ${node.x} ${child.y} H ${child.x}`
        : `M ${node.x} ${child.y} C ${node.x + bend} ${child.y}, ${child.x - bend} ${child.y}, ${child.x} ${child.y}`;
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    const leaf = !child.children?.length;
    let color = ink;
    if (leaf) {
      const gradient = document.createElementNS("http://www.w3.org/2000/svg", "linearGradient");
      gradient.id = `rail-${child.id}`;
      gradient.setAttribute("gradientUnits", "userSpaceOnUse");
      gradient.setAttribute("x1", String(node.x));
      gradient.setAttribute("y1", String(child.y));
      gradient.setAttribute("x2", String(child.x));
      gradient.setAttribute("y2", String(child.y));
      const start = Math.round(railCfg.colorAt * 100);
      const mid = Math.min(start + 22, 92);
      gradient.innerHTML = [
        `<stop offset="0%" stop-color="${ink}" stop-opacity="${railCfg.opacity}" />`,
        `<stop offset="${start}%" stop-color="${ink}" stop-opacity="${railCfg.opacity}" />`,
        `<stop offset="${mid}%" stop-color="${child.color}" stop-opacity="0.45" />`,
        `<stop offset="100%" stop-color="${child.color}" stop-opacity="1" />`,
      ].join("");
      defs.append(gradient);
      color = `url(#${gradient.id})`;
    }
    path.setAttribute("d", d);
    stroke(path, color, railCfg);
    path.style.opacity = live && !child.leaves.includes(live) ? String(railCfg.dim) : leaf ? "1" : String(railCfg.opacity);
    group.append(path);
    paint(child, group, defs, ink, live, railCfg, shown);
  }
}

function gather(node: Node, shown: Set<string>, strokes: Seg[], arms: Arm[]): void {
  if (!node.children?.length) return;
  const visible = node.children.filter((child) => child.leaves.some((id) => shown.has(id)));
  if (!visible.length) return;
  if (visible.length > 1) {
    strokes.push({
      x1: node.x,
      y1: Math.min(...visible.map((child) => child.y)),
      x2: node.x,
      y2: Math.max(...visible.map((child) => child.y)),
    });
  }
  for (const child of visible) {
    strokes.push({ x1: node.x, y1: child.y, x2: child.x, y2: child.y });
    if (!child.children?.length) arms.push({ id: child.id, x: child.x, y: child.y, forkX: node.x });
    gather(child, shown, strokes, arms);
  }
}

function placeLabels(group: SVGGElement, arms: Arm[], strokes: Seg[], ink: string): void {
  const size = 8;
  const pad = 3;
  const boxW = 11;
  const boxH = 9;
  const used: Box[] = [];

  for (const arm of arms) {
    const index = CATEGORIES.findIndex((category) => category.id === arm.id) + 1;
    if (index < 1) continue;
    const span = Math.max(arm.x - arm.forkX, 8);
    const spots: { x: number; y: number }[] = [];
    for (const t of [0.82, 0.64, 0.46, 0.28]) {
      const x = arm.forkX + span * t;
      spots.push({ x, y: arm.y - 8 }, { x, y: arm.y + 10 });
    }
    spots.push({ x: arm.x - 8, y: arm.y - 8 }, { x: arm.x - 8, y: arm.y + 10 });

    let best: { x: number; y: number; score: number } | undefined;
    for (const spot of spots) {
      const box = { x: spot.x - boxW / 2, y: spot.y - boxH / 2, w: boxW, h: boxH };
      if (box.x < 1) continue;
      if (used.some((other) => overlap(box, other, pad))) continue;
      const clearance = minClearance(box, strokes);
      if (clearance < pad) continue;
      const toCut = Math.hypot(spot.x - arm.x, spot.y - arm.y);
      const score = clearance * 2 - toCut * 0.15;
      if (!best || score > best.score) best = { x: spot.x, y: spot.y, score };
    }
    if (!best) continue;
    used.push({ x: best.x - boxW / 2, y: best.y - boxH / 2, w: boxW, h: boxH });
    const label = document.createElementNS("http://www.w3.org/2000/svg", "text");
    label.setAttribute("x", String(best.x));
    label.setAttribute("y", String(best.y));
    label.setAttribute("text-anchor", "middle");
    label.setAttribute("dominant-baseline", "middle");
    label.setAttribute("fill", ink);
    label.setAttribute("font-size", String(size));
    label.setAttribute("font-family", "Verdana, Geneva, Tahoma, sans-serif");
    label.textContent = String(index);
    group.append(label);
  }
}

function minClearance(box: Box, strokes: Seg[]): number {
  let min = Number.POSITIVE_INFINITY;
  for (const stroke of strokes) {
    min = Math.min(min, rectSegDist(box, stroke));
    if (min <= 0) return 0;
  }
  return min;
}

function overlap(a: Box, b: Box, pad: number): boolean {
  return a.x < b.x + b.w + pad && a.x + a.w + pad > b.x && a.y < b.y + b.h + pad && a.y + a.h + pad > b.y;
}

function rectSegDist(box: Box, seg: Seg): number {
  if (segHitsRect(seg, box)) return 0;
  const x2 = box.x + box.w;
  const y2 = box.y + box.h;
  return Math.min(
    pointSegDist(box.x, box.y, seg),
    pointSegDist(x2, box.y, seg),
    pointSegDist(x2, y2, seg),
    pointSegDist(box.x, y2, seg),
    pointRectDist(seg.x1, seg.y1, box),
    pointRectDist(seg.x2, seg.y2, box),
  );
}

function segHitsRect(seg: Seg, box: Box): boolean {
  if (pointInRect(seg.x1, seg.y1, box) || pointInRect(seg.x2, seg.y2, box)) return true;
  const x2 = box.x + box.w;
  const y2 = box.y + box.h;
  return (
    crosses(seg, box.x, box.y, x2, box.y) ||
    crosses(seg, x2, box.y, x2, y2) ||
    crosses(seg, x2, y2, box.x, y2) ||
    crosses(seg, box.x, y2, box.x, box.y)
  );
}

function crosses(seg: Seg, x3: number, y3: number, x4: number, y4: number): boolean {
  const den = (seg.x1 - seg.x2) * (y3 - y4) - (seg.y1 - seg.y2) * (x3 - x4);
  if (den === 0) return false;
  const t = ((seg.x1 - x3) * (y3 - y4) - (seg.y1 - y3) * (x3 - x4)) / den;
  const u = ((seg.x1 - x3) * (seg.y1 - seg.y2) - (seg.y1 - y3) * (seg.x1 - seg.x2)) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1;
}

function pointInRect(x: number, y: number, box: Box): boolean {
  return x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h;
}

function pointRectDist(x: number, y: number, box: Box): number {
  const dx = Math.max(box.x - x, 0, x - (box.x + box.w));
  const dy = Math.max(box.y - y, 0, y - (box.y + box.h));
  return Math.hypot(dx, dy);
}

function pointSegDist(x: number, y: number, seg: Seg): number {
  const vx = seg.x2 - seg.x1;
  const vy = seg.y2 - seg.y1;
  const len = vx * vx + vy * vy;
  if (len === 0) return Math.hypot(x - seg.x1, y - seg.y1);
  const t = Math.max(0, Math.min(1, ((x - seg.x1) * vx + (y - seg.y1) * vy) / len));
  return Math.hypot(x - (seg.x1 + t * vx), y - (seg.y1 + t * vy));
}

function stroke(path: SVGPathElement, color: string, railCfg: { stroke: number; fadeMs: number }): void {
  path.setAttribute("fill", "none");
  path.setAttribute("stroke", color);
  path.setAttribute("stroke-width", String(railCfg.stroke));
  path.setAttribute("stroke-linecap", "round");
  path.setAttribute("stroke-linejoin", "round");
  path.setAttribute("vector-effect", "non-scaling-stroke");
  path.style.transition = `opacity ${railCfg.fadeMs}ms ease`;
}

function ensureGroup(rail: SVGSVGElement): SVGGElement {
  let group = rail.querySelector("g");
  if (!group) {
    group = document.createElementNS("http://www.w3.org/2000/svg", "g");
    rail.append(group);
  }
  return group;
}

function flare(width: number, height: number, stem: number, grow: number, bend: number): string {
  const mid = height / 2;
  const half = stem / 2;
  const open = Math.min(grow, width * 0.35);
  const a = Math.max(0.2, Math.min(bend, 0.8));
  return [
    `M 0 ${mid - half}`,
    `C ${open * a} ${mid - half} ${open * (1 - a + 0.05)} 0 ${open} 0`,
    `L ${width} 0`,
    `L ${width} ${height}`,
    `L ${open} ${height}`,
    `C ${open * (1 - a + 0.05)} ${height} ${open * a} ${mid + half} 0 ${mid + half}`,
    "Z",
  ].join(" ");
}

function required<T>(value: T | null, name = "pages"): T {
  if (!value) throw new Error(name);
  return value;
}
