import { BODY_MAX, inspect, NAME_MAX } from "../../shared/filter.js";
import { blockedByAi } from "./ai";

type Item = { id: string; name: string; body: string; at: string };

const NAME_KEY = "nathan:comment-name";
const POSTED_KEY = "nathan:comment-at";
const FIRST = 2;
const MORE = 8;
const DAY = 24 * 60 * 60 * 1000;

export function mountComments(): void {
  const section = document.querySelector<HTMLElement>('[data-category="comments"]');
  if (!section) return;

  const board = document.createElement("div");
  board.className = "comments-board";
  const form = document.createElement("form");
  form.className = "comments-form";
  form.innerHTML = `
    <div class="comments-fields" hidden>
      <div class="comments-who">
        <img src="/icons/avatar.png" alt="" width="28" height="28" />
        <input class="comments-name" name="name" maxlength="${NAME_MAX}" placeholder="name" autocomplete="nickname" />
      </div>
      <textarea class="comments-body" name="body" rows="3" maxlength="${BODY_MAX}" placeholder="leave a comment"></textarea>
      <p class="comments-count"></p>
    </div>
    <div class="comments-row">
      <div class="comments-go-wrap">
        <button type="submit" class="comments-go">
          <span class="comments-go-label">add comment</span>
          <img class="comments-spin" src="/icons/spin.png" alt="" width="14" height="14" hidden />
        </button>
        <div class="index-floor comments-go-floor" aria-hidden="true">
          <div class="index-floor-inner">
            <div class="comments-go comments-go-echo">
              <span class="comments-go-label">add comment</span>
              <img class="comments-spin" src="/icons/spin.png" alt="" width="14" height="14" hidden />
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
  const list = document.createElement("div");
  list.className = "comments-list";
  const more = document.createElement("button");
  more.type = "button";
  more.className = "comments-more";
  more.hidden = true;
  board.append(form, list, more);
  section.append(board);

  const fields = form.querySelector<HTMLElement>(".comments-fields");
  const nameInput = form.querySelector<HTMLInputElement>(".comments-name");
  const bodyInput = form.querySelector<HTMLTextAreaElement>(".comments-body");
  const go = form.querySelector<HTMLButtonElement>(".comments-go");
  const echo = form.querySelector<HTMLElement>(".comments-go-echo");
  const spin = go?.querySelector<HTMLImageElement>(".comments-spin");
  const echoSpin = echo?.querySelector<HTMLImageElement>(".comments-spin");
  const label = go?.querySelector<HTMLElement>(".comments-go-label");
  const echoLabel = echo?.querySelector<HTMLElement>(".comments-go-label");
  const count = form.querySelector<HTMLElement>(".comments-count");
  if (!fields || !nameInput || !bodyInput || !go || !echo || !spin || !echoSpin || !label || !echoLabel || !count) return;
  const submit = go;
  const ghost = echo;
  const spinner = spin;
  const submitLabel = label;
  const echoSpinner = echoSpin;
  const echoText = echoLabel;
  const tally = count;
  const idle = "add comment";
  const nameField = nameInput;
  const bodyField = bodyInput;
  nameField.value = localStorage.getItem(NAME_KEY) ?? "";
  nameField.maxLength = NAME_MAX;
  bodyField.maxLength = BODY_MAX;

  let shown = FIRST;
  let total = 0;
  let busy = false;

  function say(text: string | null): void {
    const next = text ?? idle;
    submitLabel.textContent = next;
    echoText.textContent = next;
    submit.toggleAttribute("data-err", Boolean(text));
    ghost.toggleAttribute("data-err", Boolean(text));
  }

  function clip(): void {
    if (nameField.value.length > NAME_MAX) nameField.value = nameField.value.slice(0, NAME_MAX);
    if (bodyField.value.length > BODY_MAX) bodyField.value = bodyField.value.slice(0, BODY_MAX);
    tally.textContent = `${bodyField.value.length} / ${BODY_MAX}`;
  }

  nameField.addEventListener("input", () => {
    clip();
    say(null);
  });
  bodyField.addEventListener("input", () => {
    clip();
    say(null);
  });
  clip();

  function waiting(on: boolean): void {
    busy = on;
    submit.disabled = on;
    spinner.hidden = !on;
    echoSpinner.hidden = !on;
    submitLabel.hidden = on;
    echoText.hidden = on;
  }

  function postedToday(): boolean {
    const at = Number(localStorage.getItem(POSTED_KEY) ?? 0);
    return Boolean(at) && Date.now() - at < DAY;
  }

  function ago(iso: string): string {
    const ms = Date.now() - Date.parse(iso);
    const min = Math.max(1, Math.round(ms / 60000));
    if (min < 60) return `${min} minute${min === 1 ? "" : "s"} ago`;
    const hr = Math.round(min / 60);
    if (hr < 24) return `${hr} hour${hr === 1 ? "" : "s"} ago`;
    const day = Math.round(hr / 24);
    if (day < 14) return `${day} day${day === 1 ? "" : "s"} ago`;
    return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  }

  function draw(items: Item[]): void {
    list.replaceChildren();
    for (const item of items) {
      const row = document.createElement("div");
      row.className = "comments-item";
      row.innerHTML = `
        <img src="/icons/avatar.png" alt="" width="28" height="28" />
        <div>
          <p class="comments-meta"><b>${escapeHtml(item.name)}</b> <span>${ago(item.at)}</span></p>
          <p class="comments-text"></p>
        </div>
      `;
      row.querySelector(".comments-text")!.textContent = item.body;
      list.append(row);
    }
    const left = Math.max(0, total - shown);
    more.hidden = left === 0;
    more.textContent = `show ${left} more`;
  }

  async function load(): Promise<void> {
    const res = await fetch(`/api/comments?offset=0&limit=${shown}`);
    if (!res.ok) throw new Error("comments");
    const data = (await res.json()) as { items: Item[]; total: number };
    total = data.total;
    draw(data.items);
  }

  more.addEventListener("click", () => {
    shown += MORE;
    void load().catch(() => say("could not load comments"));
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (busy) return;
    if (fields.hidden) {
      fields.hidden = false;
      nameField.focus();
      return;
    }
    const name = nameField.value.trim();
    const body = bodyField.value.trim();
    localStorage.setItem(NAME_KEY, name);
    if (postedToday()) {
      say("one comment a day");
      return;
    }
    const reason = inspect(name, body);
    if (reason === "blocked") {
      say("that didn't go through");
      return;
    }
    if (reason) {
      say(reason === "spam" ? "that looks like spam" : "check the name / comment");
      return;
    }
    waiting(true);
    say(null);
    try {
      if (await blockedByAi(name, body)) {
        say("that didn't go through");
        return;
      }
      const res = await fetch("/api/comments", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, body }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (res.status === 429 || data.error === "wait") {
        localStorage.setItem(POSTED_KEY, String(Date.now()));
        say("one comment a day");
        return;
      }
      if (!res.ok) {
        say(data.error === "spam" || data.error === "blocked" ? "that didn't go through" : "could not post");
        return;
      }
      localStorage.setItem(POSTED_KEY, String(Date.now()));
      bodyField.value = "";
      clip();
      fields.hidden = true;
      shown = FIRST;
      await load().catch(() => say("posted, but could not refresh"));
    } finally {
      waiting(false);
    }
  });

  void load().catch(() => say("could not load comments"));
}

function escapeHtml(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}
