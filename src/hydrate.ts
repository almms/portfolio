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
    const label = document.createElement("span");
    while (link.firstChild) label.append(link.firstChild);
    const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    icon.setAttribute("class", "link-icon");
    icon.setAttribute("viewBox", "0 0 24 24");
    icon.setAttribute("aria-hidden", "true");
    icon.innerHTML = `<path d="M7 7h10v10M7 17 17 7" fill="none" stroke="currentColor" stroke-width="2" />`;
    link.append(label, icon);
  }
}

function required<T>(value: T | null): T {
  if (!value) throw new Error("hydrate");
  return value;
}
