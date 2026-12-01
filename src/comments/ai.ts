const worker = new Worker(new URL("./toxic.worker.ts", import.meta.url), { type: "module" });

const waiting = new Map<number, (blocked: boolean) => void>();
let next = 0;

worker.addEventListener("message", (event: MessageEvent<{ id: number; blocked: boolean }>) => {
  const done = waiting.get(event.data.id);
  waiting.delete(event.data.id);
  done?.(event.data.blocked);
});

export function blockedByAi(name: string, body: string): Promise<boolean> {
  const id = ++next;
  return new Promise((resolve) => {
    const timer = window.setTimeout(() => {
      waiting.delete(id);
      resolve(false);
    }, 90_000);
    waiting.set(id, (blocked) => {
      window.clearTimeout(timer);
      resolve(blocked);
    });
    worker.postMessage({ id, text: `${name}\n${body}` });
  });
}
