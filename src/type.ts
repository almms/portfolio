import { settings } from "./settings";

const BLOCKS = ["#ff6b6b", "#ffd93d", "#6bcb77", "#4d96ff", "#c77dff", "#ff8fab", "#2ec4b6", "#ff9f1c"];

export function wrapWords(root: HTMLElement): HTMLElement[] {
  const texts: Text[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parent = node.parentElement;
      if (!parent) return NodeFilter.FILTER_REJECT;
      if (!node.nodeValue?.trim()) return NodeFilter.FILTER_REJECT;
      if (parent.closest("canvas, script, style, svg, pre, code, .type-word, .page-key, .md-date")) {
        return NodeFilter.FILTER_REJECT;
      }
      return NodeFilter.FILTER_ACCEPT;
    },
  });
  while (walker.nextNode()) texts.push(walker.currentNode as Text);
  for (const text of texts) split(text);

  for (const media of root.querySelectorAll<HTMLElement>("#ducks, figure, img.content-art, .type-media")) {
    if (media.closest(".type-media") && !media.classList.contains("type-media")) continue;
    media.classList.add("type-media");
    media.style.setProperty("--block", BLOCKS[(Math.random() * BLOCKS.length) | 0]);
  }

  return [...root.querySelectorAll<HTMLElement>(".type-word, .type-media")];
}

const TYPED_KEY = "alomp:typed";

export function playWords(
  tokens: HTMLElement[],
  opts?: { fresh?: boolean; signal?: AbortSignal },
): Promise<void> {
  if (!opts?.fresh && hasTyped()) {
    settle(tokens);
    return Promise.resolve();
  }
  if (!opts?.fresh) rememberTyped();
  const { type: t } = settings;
  const rail = document.querySelector("#category-rail");
  return new Promise((resolve) => {
    if (opts?.signal?.aborted) {
      resolve();
      return;
    }
    const pending = new Set(tokens.map((_, i) => i));
    let cursor = 0;
    let burst = burstSize();
    let timer = 0;

    const finish = () => {
      window.clearTimeout(timer);
      resolve();
    };
    opts?.signal?.addEventListener("abort", finish, { once: true });

    const step = () => {
      if (opts?.signal?.aborted || pending.size === 0) {
        finish();
        return;
      }
      while (!pending.has(cursor) && cursor < tokens.length) cursor++;
      const index = pick(pending, cursor, t.skipChance, t.skipAhead);
      pending.delete(index);
      reveal(tokens[index], rail);
      if (index === cursor) cursor++;

      const token = tokens[index].textContent ?? "";
      burst--;
      const punct = /[.,;:!?]$/.test(token);
      const media = tokens[index].classList.contains("type-media");
      let wait: number;
      if (Math.random() < t.thinkChance) wait = rand(t.thinkMs[0], t.thinkMs[1]);
      else if (media || punct || burst <= 0) {
        burst = burstSize();
        wait = rand(t.restMs[0], t.restMs[1]);
      } else wait = rand(t.gapMs[0], t.gapMs[1]);
      timer = window.setTimeout(step, wait);
    };

    timer = window.setTimeout(step, rand(t.gapMs[0], t.gapMs[1]));
  });
}

function settle(tokens: HTMLElement[]): void {
  document.querySelector("#category-rail")?.classList.add("is-typed");
  for (const header of document.querySelectorAll("header")) header.classList.add("is-typed");
  for (const token of tokens) {
    token.classList.add("is-in");
    token.classList.remove("is-gen");
    token.closest("a")?.classList.add("is-in");
  }
}

function hasTyped(): boolean {
  try {
    return localStorage.getItem(TYPED_KEY) === "1";
  } catch {
    return false;
  }
}

function rememberTyped(): void {
  try {
    localStorage.setItem(TYPED_KEY, "1");
  } catch {
    /* private mode */
  }
}

function reveal(token: HTMLElement, rail: Element | null): void {
  const header = token.closest("header");
  if (header) {
    header.classList.add("is-typed");
    rail?.classList.add("is-typed");
  }
  token.closest("a")?.classList.add("is-gen");
  token.classList.add("is-gen");
  window.setTimeout(() => {
    token.classList.add("is-in");
    token.classList.remove("is-gen");
    token.closest("a")?.classList.add("is-in");
  }, rand(settings.type.flashMs[0], settings.type.flashMs[1]));
}

function burstSize(): number {
  const { burstMin, burstMax } = settings.type;
  return burstMin + ((Math.random() * (burstMax - burstMin + 1)) | 0);
}

function pick(pending: Set<number>, cursor: number, skipChance: number, skipAhead: number): number {
  if (Math.random() < skipChance) {
    const near: number[] = [];
    for (const i of pending) {
      if (i > cursor && i <= cursor + skipAhead) near.push(i);
    }
    if (near.length) return near[(Math.random() * near.length) | 0];
  }
  if (pending.has(cursor)) return cursor;
  return pending.values().next().value as number;
}

function rand(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function split(text: Text): void {
  const value = text.nodeValue ?? "";
  const frag = document.createDocumentFragment();
  for (const part of value.split(/(\s+)/)) {
    if (!part) continue;
    if (/^\s+$/.test(part)) {
      frag.append(part);
      continue;
    }
    const word = document.createElement("span");
    word.className = "type-word";
    word.style.setProperty("--block", BLOCKS[(Math.random() * BLOCKS.length) | 0]);
    word.textContent = part;
    frag.append(word);
  }
  text.replaceWith(frag);
}
