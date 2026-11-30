import { readdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import sharp from "sharp";
import { defineConfig, type Plugin } from "vite";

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
        const webp = file.replace(/\.(png|jpe?g|gif)$/i, ".webp");
        await sharp(file).rotate().webp({ quality: 82, effort: 4 }).toFile(webp);
        await unlink(file);
        const from = `/${path.relative(dist, file).replaceAll("\\", "/")}`;
        const to = `/${path.relative(dist, webp).replaceAll("\\", "/")}`;
        swaps.push([from, to]);
      }
      if (!swaps.length) return;
      for (const file of await walk(dist)) {
        if (!/\.(html|js|css|json|map)$/i.test(file)) continue;
        const body = await readFile(file, "utf8");
        let next = body;
        for (const [from, to] of swaps) next = next.split(from).join(to);
        if (next !== body) await writeFile(file, next);
      }
    },
  };
}

export default defineConfig({
  plugins: [tailwindcss(), optimizeImages()],
  build: {
    target: "es2022",
    cssCodeSplit: false,
  },
});
