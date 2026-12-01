import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { handleComments } from "./store.mjs";
import { handleEmojis } from "./emojis.mjs";

const dist = path.resolve("dist");
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".glb": "model/gltf-binary",
  ".woff2": "font/woff2",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".ico": "image/x-icon",
};

async function file(res, full, extra = {}) {
  const body = await readFile(full);
  const type = types[path.extname(full).toLowerCase()] ?? "application/octet-stream";
  res.writeHead(200, { "content-type": type, ...extra });
  res.end(body);
}

async function onRequest(req, res) {
  const url = new URL(req.url ?? "/", "http://local");
  if (url.pathname === "/api/comments" || url.pathname.startsWith("/api/comments?")) {
    await handleComments(req, res);
    return;
  }
  if (url.pathname === "/api/emojis" || url.pathname.startsWith("/api/emojis?")) {
    await handleEmojis(req, res);
    return;
  }

  const raw = decodeURIComponent(url.pathname);
  const rel = raw === "/" ? "/index.html" : raw;
  const full = path.normalize(path.join(dist, rel));
  if (!full.startsWith(dist)) {
    res.writeHead(403);
    res.end();
    return;
  }

  try {
    const info = await stat(full);
    if (info.isDirectory()) {
      await file(res, path.join(full, "index.html"));
      return;
    }
    await file(res, full);
  } catch {
    try {
      await file(res, path.join(dist, "index.html"));
    } catch {
      res.writeHead(404);
      res.end("missing dist");
    }
  }
}

function listen(port) {
  createServer((req, res) => {
    void onRequest(req, res).catch(() => {
      if (!res.headersSent) res.writeHead(500);
      res.end();
    });
  }).listen(port, "0.0.0.0", () => {
    console.log(`listening ${port}`);
  });
}

listen(Number(process.env.PORT ?? 80));
listen(3000);
