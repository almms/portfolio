import { readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";

const skip = new Set(
  "main flex grind bruh cap 21 gang based rant salty edgy chad nut yeet cringe deadass smol giga maxxing nonut slorp goblin yeet 9/11 whats 9 + 10 grindset".split(
    " ",
  ),
);
const lines = (await readFile("data/brainrot.txt", "utf8"))
  .split(/\r?\n/)
  .map((line) => line.trim().toLowerCase())
  .filter((line) => line && line.length >= 4 && !skip.has(line));
await writeFile("shared/brainrot.json", `${JSON.stringify([...new Set(lines)], null, 0)}\n`);

const s = 28;
const spin = Buffer.alloc(s * s * 4);
const cx = (s - 1) / 2;
const cy = (s - 1) / 2;
const ring = s * 0.32;
const thick = 2.1;
for (let y = 0; y < s; y++) {
  for (let x = 0; x < s; x++) {
    const dx = x - cx;
    const dy = y - cy;
    const r = Math.hypot(dx, dy);
    const dist = Math.abs(r - ring);
    if (dist >= thick) continue;
    const t = (Math.atan2(dy, dx) + Math.PI) / (Math.PI * 2);
    const a = Math.round(255 * (1 - dist / thick) * t * t);
    if (a <= 0) continue;
    const i = (y * s + x) * 4;
    spin[i] = spin[i + 1] = spin[i + 2] = 40;
    spin[i + 3] = a;
  }
}
await sharp(spin, { raw: { width: s, height: s, channels: 4 } })
  .png()
  .toFile("public/icons/spin.png");
