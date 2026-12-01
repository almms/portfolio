import { CATEGORIES } from "./categories";
import { render } from "./wiki";

const files = import.meta.glob("../content/*.md", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

const pages: Record<string, string> = {};
for (const [path, markdown] of Object.entries(files)) {
  const id = path.replace(/^.*\//, "").replace(/\.md$/, "");
  pages[id] = markdown;
}

const SECTION =
  "category relative z-10 mb-8 overflow-visible transition-opacity duration-(--fade) group-data-[focus]/page:[&:not([data-active])]:opacity-(--quiet)";

export function hydrate(): void {
  fill(required(document.querySelector(".contact")), pages.contact);
  const article = required(document.querySelector("article"));
  for (const category of CATEGORIES) {
    const section = document.createElement("section");
    section.className = SECTION;
    section.dataset.category = category.id;
    article.append(section);
    fill(section, pages[category.id]);
  }
}

function fill(slot: Element, markdown: string | undefined): void {
  if (markdown == null) throw new Error(`Missing ${slot.getAttribute("data-category") ?? "contact"}`);
  slot.replaceChildren(render(markdown));
  const date = slot.querySelector(".md-date");
  if (date) slot.append(date);
  decorateLinks(slot);
}

function decorateLinks(root: Element): void {
  for (const link of root.querySelectorAll<HTMLAnchorElement>("a:not(.link)")) {
    link.classList.add("link");
    if (link.querySelector("img, svg")) continue;
    let host = "";
    try {
      host = new URL(link.href, "https://useshape.org").hostname.replace(/^www\./, "");
    } catch {
      host = "";
    }
    if (!host) continue;
    const label = document.createElement("span");
    while (link.firstChild) label.append(link.firstChild);
    const icon = document.createElement("img");
    icon.className = "link-brand";
    icon.src = `https://www.google.com/s2/favicons?sz=32&domain=${encodeURIComponent(host)}`;
    icon.alt = "";
    link.append(label, icon);
  }
}

function required<T>(value: T | null): T {
  if (!value) throw new Error("hydrate");
  return value;
}
