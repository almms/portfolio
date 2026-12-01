import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fingerprint, inspect } from "../shared/filter.js";
import { pickEmojis } from "./emojis.mjs";

const DAY = 24 * 60 * 60 * 1000;
const FILE = path.resolve(process.env.COMMENTS_FILE ?? "data/comments.json");

let queue = Promise.resolve();

function ip(req) {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) return forwarded.split(",")[0].trim();
  return req.socket?.remoteAddress ?? "local";
}

async function load() {
  try {
    return JSON.parse(await readFile(FILE, "utf8"));
  } catch {
    return { posts: {}, comments: [] };
  }
}

async function save(db) {
  await mkdir(path.dirname(FILE), { recursive: true });
  await writeFile(FILE, `${JSON.stringify(db, null, 2)}\n`);
}

function newest(db) {
  return [...db.comments].sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > 8000) {
        reject(new Error("too big"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function send(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "access-control-allow-origin": "*",
    "access-control-allow-headers": "content-type",
    "access-control-allow-methods": "GET,POST,OPTIONS",
  });
  res.end(body);
}

export async function handleComments(req, res) {
  if (req.method === "OPTIONS") {
    send(res, 204, {});
    return;
  }

  const url = new URL(req.url ?? "/", "http://local");
  if (req.method === "GET") {
    const db = await load();
    const all = newest(db);
    const offset = Math.max(0, Number(url.searchParams.get("offset") ?? 0) || 0);
    const limit = Math.min(40, Math.max(1, Number(url.searchParams.get("limit") ?? 2) || 2));
    send(res, 200, { items: all.slice(offset, offset + limit), total: all.length });
    return;
  }

  if (req.method !== "POST") {
    send(res, 405, { error: "method" });
    return;
  }

  let payload;
  try {
    payload = JSON.parse(await readBody(req));
  } catch {
    send(res, 400, { error: "json" });
    return;
  }

  const name = String(payload?.name ?? "");
  const body = String(payload?.body ?? "");
  const stickers = await pickEmojis(payload?.stickers);
  const reason = inspect(name, body, { allowEmpty: stickers.length > 0 });
  if (reason) {
    send(res, 400, { error: reason });
    return;
  }

  const who = ip(req);
  const now = Date.now();
  const key = fingerprint(`${body}\n${stickers.join(",")}`);

  const job = queue.then(async () => {
    const db = await load();
    const last = db.posts[who];
    if (last && now - Date.parse(last) < DAY) {
      send(res, 429, { error: "wait" });
      return;
    }
    const recent = newest(db).slice(0, 30);
    if (recent.some((item) => fingerprint(item.body) === key)) {
      send(res, 400, { error: "spam" });
      return;
    }
    const item = {
      id: crypto.randomUUID().slice(0, 8),
      name: name.trim(),
      body: body.trim(),
      stickers,
      at: new Date(now).toISOString(),
    };
    db.comments.push(item);
    db.posts[who] = item.at;
    await save(db);
    send(res, 201, { item });
  });
  queue = job.catch(() => {});
  await job;
}
