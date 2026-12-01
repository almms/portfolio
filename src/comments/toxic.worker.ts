import { env, pipeline } from "@huggingface/transformers";

env.allowLocalModels = false;
env.useBrowserCache = true;

type Row = { label: string; score: number };
type Classify = (text: string, opts: { topk: null }) => Promise<Row[] | Row>;

let toxic: Classify | undefined;
let nsfw: Classify | undefined;

function rows(out: Row[] | Row | undefined): Row[] {
  if (!out) return [];
  return Array.isArray(out) ? out : [out];
}

function toxicHit(list: Row[]): boolean {
  return list.some((row) => row.score >= 0.9);
}

function nsfwHit(list: Row[]): boolean {
  return list.some((row) => {
    const label = row.label.toLowerCase();
    if (label.includes("nsfw") || label.includes("porn") || label.includes("explicit")) return row.score >= 0.75;
    if (label === "label_1" || label === "1") return row.score >= 0.75;
    return false;
  });
}

async function load(): Promise<void> {
  if (!toxic) {
    toxic = (await pipeline("text-classification", "Xenova/toxic-bert", { dtype: "q8" })) as Classify;
  }
  if (!nsfw) {
    nsfw = (await pipeline("text-classification", "jdp8/distilbert-nsfw-text-classifier", {
      dtype: "q8",
    })) as Classify;
  }
}

self.addEventListener("message", (event: MessageEvent<{ id: number; text: string }>) => {
  const { id, text } = event.data;
  void (async () => {
    try {
      await load();
      const swear = rows(await toxic?.(text, { topk: null }));
      let dirty: Row[] = [];
      try {
        dirty = rows(await nsfw?.(text, { topk: null }));
      } catch {
        dirty = [];
      }
      self.postMessage({ id, blocked: toxicHit(swear) || nsfwHit(dirty) });
    } catch {
      self.postMessage({ id, blocked: false });
    }
  })();
});
