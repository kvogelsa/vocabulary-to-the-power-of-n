import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

describe("Service Worker", () => {
  it("speichert bei der Installation auch alle eingebundenen Dateien", async () => {
    const html = `<link rel="manifest" href="./manifest.webmanifest" />
      <script type="module" crossorigin src="./assets/index-abc.js"></script>
      <link rel="stylesheet" crossorigin href="./assets/index-def.css">
      <a href="https://example.org/fremd">fremd</a>`;
    const stored: string[] = [];
    const cache = {
      addAll: async (files: string[]) => void stored.push(...files),
      put: async (key: string) => void stored.push(key),
    };
    const handlers: Record<string, (e: unknown) => void> = {};
    runInNewContext(readFileSync(new URL("../public/sw.js", import.meta.url), "utf8"), {
      self: { addEventListener: (name: string, fn: (e: unknown) => void) => (handlers[name] = fn), skipWaiting: () => {} },
      caches: { open: async () => cache },
      fetch: async () => new Response(html),
    });

    let done: Promise<unknown> = Promise.reject(new Error("waitUntil fehlt"));
    done.catch(() => {});
    handlers.install!({ waitUntil: (p: Promise<unknown>) => (done = p) });
    await done;

    assert.deepEqual(stored.sort(), ["./", "./assets/index-abc.js", "./assets/index-def.css", "./manifest.webmanifest"]);
  });
});
