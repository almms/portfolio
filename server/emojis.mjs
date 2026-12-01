import { readdir, stat } from "node:fs/promises";
import path from "node:path";

const NAME = /^[a-zA-Z0-9._-]+\.png$/i;
const DIRS = [path.resolve("dist/emojis"), path.resolve("public/emojis")];

export function isEmojiFile(name) {
  return NAME.test(name);
}

async function folder() {
  for (const dir of DIRS) {
    try {
      if ((await stat(dir)).isDirectory()) return dir;
    } catch {
      /* missing */
    }
  }
  return null;
}

export async function listEmojis() {
  const dir = await folder();
  if (!dir) return [];
  const names = await readdir(dir);
  return names.filter(isEmojiFile).sort((a, b) => a.localeCompare(b));
}

export async function pickEmojis(raw) {
  if (!Array.isArray(raw)) return [];
  const allowed = new Set(await listEmojis());
  const out = [];
  for (const item of raw) {
    const name = String(item ?? "").replace(/^.*[/\\]/, "");
    if (!allowed.has(name) || out.includes(name)) continue;
    out.push(name);
    if (out.length >= 8) break;
  }
  return out;
}

export async function handleEmojis(req, res) {
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "access-control-allow-origin": "*",
      "access-control-allow-methods": "GET,OPTIONS",
    });
    res.end();
    return;
  }
  if (req.method !== "GET") {
    res.writeHead(405, { "content-type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({ error: "method" }));
    return;
  }
  const items = await listEmojis();
  const body = JSON.stringify({ items });
  res.writeHead(200, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "access-control-allow-origin": "*",
  });
  res.end(body);
}
