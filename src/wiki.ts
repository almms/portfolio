import { highlight } from "./highlight";
import { Art, Brand, Ducks, Wiki } from "./mdx/widgets";

const TOKEN =
  /\[\[([^\]]+)\]\]|!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)|\[([^\]]+)\]\(([^)]+)\)|`([^`]+)`/g;

const BRANDS: [string, string][] = [
  ["x.com", "/icons/x.svg"],
  ["twitter.com", "/icons/x.svg"],
  ["github.com", "/icons/github.svg"],
  ["discord.gg", "/icons/discord.svg"],
  ["discord.com", "/icons/discord.svg"],
];

export function render(markdown: string): DocumentFragment {
  const root = document.createDocumentFragment();
  const text = markdown.replace(/\r\n/g, "\n").replace(/\r/g, "\n").replace(/\s+$/, "");
  let paragraph: HTMLParagraphElement | null = null;
  let fence: { lang: string; body: string[] } | null = null;

  const closeParagraph = () => {
    paragraph = null;
  };

  for (const raw of text.split("\n")) {
    if (raw.startsWith("```")) {
      closeParagraph();
      if (fence) {
        root.append(codeBlock(fence.lang, fence.body.join("\n")));
        fence = null;
      } else {
        fence = { lang: raw.slice(3).trim(), body: [] };
      }
      continue;
    }
    if (fence) {
      fence.body.push(raw);
      continue;
    }
    const line = raw.trim();
    if (!line) {
      closeParagraph();
      continue;
    }
    if (line.startsWith("### ") || line.startsWith("## ")) {
      closeParagraph();
      const heading = document.createElement(line.startsWith("### ") ? "h3" : "h2");
      appendInline(heading, line.replace(/^#{2,3}\s+/, ""));
      root.append(heading);
      continue;
    }
    if (isEmbed(line)) {
      closeParagraph();
      appendInline(root, line);
      continue;
    }
    if (!paragraph) {
      paragraph = document.createElement("p");
      root.append(paragraph);
    } else {
      paragraph.append(document.createElement("br"));
    }
    appendInline(paragraph, line);
  }
  if (fence) root.append(codeBlock(fence.lang, fence.body.join("\n")));
  return root;
}

const FILE_ICON: Record<string, string> = {
  rs: "Rust_programming_language_black_logo.svg",
  ts: "TypeScript_logo_2020.svg",
  tsx: "TypeScript_logo_2020.svg",
  js: "Unofficial_JavaScript_logo_2.svg",
  jsx: "Unofficial_JavaScript_logo_2.svg",
  json: "JSON_vector_logo.svg",
  toml: "TOML_Logo.svg",
  md: "Markdown-mark.svg",
  css: "CSS3_logo_and_wordmark.svg",
  html: "HTML5_logo_and_wordmark.svg",
  prisma: "Prisma_primary_logo.svg",
};

const SHAPE_BLOB = "https://github.com/useshape/shape/blob/main/";

function wikiFile(file: string): string {
  return `https://en.wikipedia.org/wiki/Special:FilePath/${encodeURIComponent(file)}?width=64`;
}

function parseRepoPath(text: string): { path: string; line?: string } | null {
  if (/\s/.test(text) || text.includes("://")) return null;
  const hit = text.match(/^(.*?)(?::(\d+)|#L(\d+))?$/);
  if (!hit) return null;
  const path = hit[1].replace(/\\/g, "/");
  const line = hit[2] || hit[3];
  const ext = path.split(".").pop()?.toLowerCase() ?? "";
  const rooted =
    /^(shape|website|src-tauri|features|lib|app|commands|core|domain|agent)\//.test(path);
  if (!rooted && !(path.includes("/") && ext in FILE_ICON)) return null;
  if (path.includes("..")) return null;
  return { path, line };
}

function githubUrl(path: string, line?: string): string | undefined {
  let rest = path;
  if (rest.startsWith("shape/")) rest = rest.slice("shape/".length);
  if (rest.startsWith("website/")) return undefined;
  const url = `${SHAPE_BLOB}${rest}`;
  return line ? `${url}#L${line}` : url;
}

function pathChip(text: string): HTMLElement {
  const parsed = parseRepoPath(text);
  const code = document.createElement("code");
  code.className = "md-inline";
  code.textContent = text;
  if (!parsed) {
    code.classList.add("type-media");
    return code;
  }

  const ext = parsed.path.split(".").pop()?.toLowerCase() ?? "";
  const icon = FILE_ICON[ext];
  const href = githubUrl(parsed.path, parsed.line);
  const wrap = document.createElement(href ? "a" : "span");
  wrap.className = href ? "link md-path type-media" : "md-path type-media";
  if (href) {
    const a = wrap as HTMLAnchorElement;
    a.href = href;
    a.target = "_blank";
    a.rel = "noreferrer";
  }
  if (icon) {
    const img = document.createElement("img");
    img.className = "inline-art";
    img.src = wikiFile(icon);
    img.alt = "";
    img.title = ext;
    wrap.append(img);
  }
  wrap.append(code);
  return wrap;
}

function inlineCode(text: string): HTMLElement {
  return pathChip(text);
}

function codeBlock(lang: string, body: string): HTMLPreElement {
  const pre = document.createElement("pre");
  pre.className = "md-code type-media";
  const code = document.createElement("code");
  if (lang) {
    code.className = `language-${lang}`;
    code.append(highlight(lang, body));
  } else {
    code.append(highlight("bash", body));
  }
  pre.append(code);
  return pre;
}

function isEmbed(line: string): boolean {
  return /^\[\[.+\]\]$/.test(line) || /^!\[[^\]]*\]\([^)]+\)$/.test(line);
}

function appendInline(parent: ParentNode, text: string): void {
  let last = 0;
  for (const match of text.matchAll(TOKEN)) {
    if (match.index > last) parent.append(text.slice(last, match.index));
    if (match[1] != null) parent.append(embed(match[1]));
    else if (match[3] != null) parent.append(local(match[3], { alt: match[2], hover: match[4] }));
    else if (match[6] != null) parent.append(link(match[6], match[5]));
    else parent.append(inlineCode(match[7]));
    last = match.index + match[0].length;
  }
  if (last < text.length) parent.append(text.slice(last));
}

type Place = "left" | "right" | "center";

function embed(inner: string): Node {
  const parts = inner.split("|").map((part) => part.trim());
  const src = parts[0].replace(/^File:/i, "");
  const opts = flags(parts.slice(1));
  if (/^date:/i.test(src)) return posted(src.replace(/^date:/i, "").trim());
  if (src.toLowerCase() === "date") return posted(opts.alt);
  if (src === "ducks") return Ducks();
  if (src.startsWith("/")) return local(src, opts);
  const file = src.split("/").pop() ?? src;
  return Wiki({
    src: `https://en.wikipedia.org/wiki/Special:FilePath/${encodeURIComponent(file)}?width=64`,
    title: opts.alt || file.replace(/\.[^.]+$/, "").replace(/_/g, " "),
    size: opts.width ?? (opts.scale ? `${1.1 * opts.scale}em` : undefined),
  });
}

function local(
  src: string,
  opts: { alt: string; hover?: string; side?: Place; width?: string; scale?: number; under?: boolean },
): Node {
  const width = opts.width ?? (opts.scale ? `${11 * opts.scale}rem` : undefined);
  return Art({ src, alt: opts.alt, hover: opts.hover, side: opts.side, width, under: opts.under });
}

function posted(stamp: string): HTMLTimeElement {
  const time = document.createElement("time");
  time.className = "md-date type-media";
  const parsed = parseStamp(stamp);
  if (parsed) {
    time.dateTime = parsed.iso;
    time.textContent = parsed.label;
  } else {
    time.textContent = stamp.trim() || "undated";
  }
  return time;
}

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function parseStamp(raw: string): { iso: string; label: string } | null {
  const hit = raw
    .trim()
    .match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?$/);
  if (!hit) return null;
  const year = hit[1];
  const month = MONTHS[Number(hit[2]) - 1];
  const day = Number(hit[3]);
  const hour = hit[4] ?? "00";
  const minute = hit[5] ?? "00";
  const second = hit[6] ?? "00";
  if (!month || day < 1) return null;
  return {
    iso: `${year}-${hit[2]}-${hit[3]}T${hour}:${minute}:${second}`,
    label: `${day} ${month} ${year}, ${hour}:${minute}:${second}`,
  };
}

function flags(parts: string[]): {
  alt: string;
  hover?: string;
  side?: Place;
  width?: string;
  scale?: number;
  under?: boolean;
} {
  let alt = "";
  let hover: string | undefined;
  let side: Place | undefined;
  let width: string | undefined;
  let scale: number | undefined;
  let under = false;
  for (const part of parts) {
    if (part.startsWith("hover=")) hover = part.slice(6);
    else if (part === "left" || part === "right" || part === "center") side = part;
    else if (part === "under" || part === "below") under = true;
    else if (part === "thumb") continue;
    else if (/^(scale|upright)=/i.test(part)) scale = Number(part.split("=")[1]) || 1;
    else if (/^\d+(\.\d+)?(px|rem|em|%)$/.test(part)) width = part;
    else alt = part;
  }
  return { alt, hover, side, width, scale, under };
}

function link(href: string, label: string): HTMLAnchorElement {
  const host = hostOf(href);
  const icon = BRANDS.find(([name]) => host === name || host.endsWith(`.${name}`))?.[1];
  if (icon) return Brand({ href, icon, children: label });
  const a = document.createElement("a");
  a.href = href;
  a.textContent = label;
  return a;
}

function hostOf(href: string): string {
  try {
    return new URL(href, "https://useshape.org").hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}
