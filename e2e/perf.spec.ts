/// <reference types="node" />
import { readFileSync, statSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { expect, test, type Request, type Worker } from "@playwright/test";
import {
  ISLAND_TEXTURE_BUDGET_MB,
  PERF_INITIAL_JS_KB_GZ,
  PERF_TOTAL_TRANSFER_MB,
} from "../src/lib/world/constants";
import { assetUrl, islandById, islands } from "../src/lib/world/world";

// Req 6.9: spawn → Projects → GitHub → LinkedIn → Skills → Experience.
const LOOP = ["projects", "github", "linkedin", "skills", "xp"];
const IDLE_MS = 2000;

type Chunk = { file: string; isEntry?: boolean; imports?: string[] };

test("first-visit transfer and island texture memory stay in budget", async ({ page }) => {
  test.setTimeout(180_000);

  // The Pixi chunk set: scene.ts's chunk and its static imports, minus chunks the entries
  // already load. Read from the Vite manifest of the build under test (the web server builds
  // before tests run, so this is read here and not at import time).
  const manifest = JSON.parse(
    readFileSync(".svelte-kit/output/client/.vite/manifest.json", "utf8"),
  ) as Record<string, Chunk>;
  const closure = (keys: string[], out = new Set<string>()): Set<string> => {
    for (const k of keys) {
      const c = manifest[k];
      if (out.has(c.file)) continue;
      out.add(c.file);
      closure(c.imports ?? [], out);
    }
    return out;
  };
  const shared = closure(Object.keys(manifest).filter((k) => manifest[k].isEntry));
  const pixi = new Set([...closure(["src/lib/render/scene.ts"])].filter((f) => !shared.has(f)));

  // Each new Playwright context starts with an empty cache. Each resource is counted at its
  // gzipped body size. The deploy uses Brotli for text, which is smaller, so this slightly
  // overestimates and can only fail early. Headers are not counted (Req 18.5).
  let pixiRequested = false;
  let inflight = 0;
  let last = Date.now();
  const sizes: Promise<{ js: boolean; early: boolean; bytes: number }>[] = [];
  const early = new Map<Request, boolean>();
  const workers: Worker[] = [];
  page.on("worker", (w) => workers.push(w));
  page.on("request", (req) => {
    if (pixi.has(new URL(req.url()).pathname.slice(1))) pixiRequested = true;
    early.set(req, !pixiRequested);
    inflight++;
    last = Date.now();
  });
  const settle = (): void => {
    inflight--;
    last = Date.now();
  };
  page.on("requestfailed", settle);
  page.on("requestfinished", (req) => {
    settle();
    sizes.push(
      (async () => {
        // Never reject: an unhandled rejection fails the test and closes the context. A
        // response or body that can't be read counts as 0.
        const gz = await req
          .response()
          .then((r) => r?.body())
          .then(
            (b) => gzipSync(b ?? Buffer.alloc(0)).length,
            () => 0,
          );
        return {
          js: new URL(req.url()).pathname.endsWith(".js"),
          early: early.get(req) ?? false,
          bytes: gz,
        };
      })(),
    );
  });
  // Decision 4: link islands open a tab; keep the test in one page.
  await page.addInitScript(() => {
    window.open = () => null;
  });

  await page.goto("/?debug");
  await expect
    .poll(() => inflight === 0 && Date.now() - last >= IDLE_MS, { timeout: 60_000 })
    .toBe(true);
  const all = await Promise.all(sizes);
  // Pixi 8 loads textures with `preferWorkers: true`, so each image is fetched inside a dedicated
  // Web Worker, and Playwright does not report a dedicated worker's requests on the page. Read
  // each worker's resource timings instead. Same origin, so encodedBodySize is the body size;
  // PNGs don't compress, so it stands in for the gzipped size. Images only, so not initial JS.
  // A worker that has closed counts as 0.
  // ponytail: the idle wait above only tracks page requests, so a worker fetch still in flight
  // here can be missed; the start-up image check below catches the images that matter.
  const workerSizes = await Promise.all(
    workers.map((w) =>
      w
        .evaluate(() =>
          performance
            .getEntriesByType("resource")
            .map((e) => (e as PerformanceResourceTiming).encodedBodySize),
        )
        .catch(() => [0]),
    ),
  );
  const workerBytes = workerSizes.flat().reduce((n, b) => n + b, 0);
  const sum = (list: typeof all): number => list.reduce((n, s) => n + s.bytes, 0);
  const jsKb = sum(all.filter((s) => s.js && s.early)) / 1024;
  const totalBytes = sum(all) + workerBytes;
  const totalMb = totalBytes / 2 ** 20;
  console.log(`initial JS ${jsKb.toFixed(1)} KB gz, total ${totalMb.toFixed(2)} MB`);
  // The images scene.ts loads at start-up, at their file sizes under static/.
  const startupBytes = ["/plane.png", ...islands.map((i) => assetUrl(i, "frame0.png"))].reduce(
    (n, url) => n + statSync(`static${url}`).size,
    0,
  );
  expect(
    totalBytes,
    "total includes the start-up images (worker fetches counted)",
  ).toBeGreaterThanOrEqual(startupBytes);
  expect(pixiRequested, "Pixi chunk was requested").toBe(true);
  expect(jsKb, "KB of gzipped JS before the Pixi chunk").toBeLessThanOrEqual(PERF_INITIAL_JS_KB_GZ);
  expect(totalMb, "MB transferred until 2 s idle").toBeLessThanOrEqual(PERF_TOTAL_TRANSFER_MB);

  // Req 18.10: fly the loop with the Minimap, one landing at a time.
  await expect(page.getByRole("status", { name: "Loading" })).toHaveCount(0);
  const live = page.locator("[aria-live=polite]");
  for (const id of LOOP) {
    const name = islandById(id)?.name;
    await page.getByRole("button", { name: `Fly to ${name}` }).click();
    await expect(live).toHaveText(`Landed on ${name}`, { timeout: 30_000 });
    await page.keyboard.press("Escape"); // take off; the modal panel closes and frees the Minimap
  }

  type Portflyo = { __portflyo: { peakTextureBytes: number } };
  const peak = await page.evaluate(
    () => (window as unknown as Portflyo).__portflyo.peakTextureBytes,
  );
  console.log(`peak island-art texture memory ${(peak / 2 ** 20).toFixed(1)} MB`);
  expect(peak).toBeGreaterThan(0);
  expect(peak / 2 ** 20, "MB of island-art textures").toBeLessThanOrEqual(ISLAND_TEXTURE_BUDGET_MB);
});
