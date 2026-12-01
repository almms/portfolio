import { mkdir, readdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import type { IncomingMessage, ServerResponse } from "node:http";
import tailwindcss from "@tailwindcss/vite";
import sharp from "sharp";
import { defineConfig, type Plugin } from "vite";
import { CATEGORIES } from "./src/categories.ts";
import { handleComments } from "./server/store.mjs";
import { handleEmojis } from "./server/emojis.mjs";

async function walk(dir: string): Promise<string[]> {
  const out: string[] = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(full)));
    else out.push(full);
  }
  return out;
}

function optimizeImages(): Plugin {
  return {
    name: "optimize-images",
    apply: "build",
    async closeBundle() {
      const dist = path.resolve("dist");
      const files = await walk(dist);
      const swaps: [string, string][] = [];
      for (const file of files) {
        if (!/\.(png|jpe?g|gif)$/i.test(file)) continue;
        if (/(?:^|[\\/])(?:og|icon|apple-touch-icon|favicon)[^\\/]*\.(png|jpe?g|gif)$/i.test(file)) continue;
        if (file.includes(`${path.sep}icons${path.sep}`)) continue;
        if (file.includes(`${path.sep}emojis${path.sep}`)) continue;
        const webp = file.replace(/\.(png|jpe?g|gif)$/i, ".webp");
        await sharp(file).rotate().webp({ quality: 82, effort: 4 }).toFile(webp);
        await unlink(file);
        const from = `/${path.relative(dist, file).replaceAll("\\", "/")}`;
        const to = `/${path.relative(dist, webp).replaceAll("\\", "/")}`;
        swaps.push([from, to]);
      }
      if (swaps.length) {
        for (const file of await walk(dist)) {
          if (!/\.(html|js|css|json|map)$/i.test(file)) continue;
          const body = await readFile(file, "utf8");
          let next = body;
          for (const [from, to] of swaps) next = next.split(from).join(to);
          if (next !== body) await writeFile(file, next);
        }
      }
      await writeSectionHtml();
    },
  };
}

function escapeAttr(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
}

async function writeSectionHtml(): Promise<void> {
  const dist = path.resolve("dist");
  const home = await readFile(path.join(dist, "index.html"), "utf8");
  const origin = "https://nathan.useshape.org";
  for (const category of CATEGORIES) {
    const url = `${origin}/${category.id}`;
    const desc = escapeAttr(category.detail);
    const html = home.replaceAll("\r\n", "\n")
      .replace('<link rel="canonical" href="https://nathan.useshape.org/" />', `<link rel="canonical" href="${url}" />`)
      .replace('<meta property="og:url" content="https://nathan.useshape.org/" />', `<meta property="og:url" content="${url}" />`)
      .replace(
        '<meta name="description" content="Engineer and designer creating things." />',
        `<meta name="description" content="${desc}" />`,
      )
      .replace(
        '<meta property="og:description" content="Engineer and designer creating things." />',
        `<meta property="og:description" content="${desc}" />`,
      )
      .replace(
        '<meta name="twitter:description" content="Engineer and designer creating things." />',
        `<meta name="twitter:description" content="${desc}" />`,
      )
      .replace('"@id": "https://nathan.useshape.org/#webpage"', `"@id": "${url}#webpage"`)
      .replace(
        `"url": "https://nathan.useshape.org/",\n            "name": "Nathan - Software Engineer & Designer",\n            "description": "Engineer and designer creating things."`,
        `"url": "${url}",\n            "name": "Nathan - Software Engineer & Designer",\n            "description": ${JSON.stringify(category.detail)}`,
      );
    const dir = path.join(dist, category.id);
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, "index.html"), html);
  }
}

function commentsApi(): Plugin {
  const use = (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const path = (req.url ?? "").split("?")[0];
    if (path === "/api/emojis") {
      void handleEmojis(req, res).catch(() => {
        if (!res.headersSent) {
          res.statusCode = 500;
          res.end(JSON.stringify({ error: "server" }));
        }
      });
      return;
    }
    if (path !== "/api/comments") {
      next();
      return;
    }
    void handleComments(req, res).catch(() => {
      if (!res.headersSent) {
        res.statusCode = 500;
        res.end(JSON.stringify({ error: "server" }));
      }
    });
  };
  return {
    name: "comments-api",
    configureServer(server) {
      server.middlewares.use(use);
    },
    configurePreviewServer(server) {
      server.middlewares.use(use);
    },
  };
}

function sectionDev(): Plugin {
  const ids = new Set(CATEGORIES.map((category) => category.id));
  const rewrite = (req: IncomingMessage, _res: ServerResponse, next: () => void) => {
    const raw = req.url ?? "";
    const q = raw.indexOf("?");
    const pathname = (q === -1 ? raw : raw.slice(0, q)).replace(/\/+$/, "") || "/";
    const id = pathname.startsWith("/") ? pathname.slice(1) : pathname;
    if (ids.has(id)) req.url = q === -1 ? "/" : `/${raw.slice(q)}`;
    next();
  };
  return {
    name: "section-dev",
    configureServer(server) {
      server.middlewares.use(rewrite);
    },
    configurePreviewServer(server) {
      server.middlewares.use(rewrite);
    },
  };
}

export default defineConfig({
  plugins: [tailwindcss(), optimizeImages(), commentsApi(), sectionDev()],
  worker: {
    format: "es",
  },
  build: {
    target: "es2022",
    cssCodeSplit: false,
  },
});
