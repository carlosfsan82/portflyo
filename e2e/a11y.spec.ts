import { expect, test, type Page } from "@playwright/test";
import { islands, type Island } from "../src/lib/world/world";

// Req 11.2: the Minimap shows a button for every island that is not secret, in World_Data order.
const shown = (islands as readonly Island[]).filter((i) => !i.secret);
// The panel's Tab stops: "Take off", the scrollable body, the call to action, and content links.
const STOPS = "button, a[href], [tabindex='0']";

test.use({ reducedMotion: "no-preference" });

test.beforeEach(async ({ context }) => {
  // Req 21.10: the site must not depend on the analytics beacon, so the tests run offline.
  await context.route(/cloudflareinsights\.com/, (route) => route.abort());
  // Decision 4: landing on a link island opens a tab; keep focus and the test in one page.
  await context.addInitScript(() => {
    window.open = () => null;
  });
});

/** Waits for the first rendered frame: the loader is gone and the canvas is mounted. */
async function ready(page: Page): Promise<void> {
  await expect(page.getByRole("status", { name: "Loading" })).toHaveCount(0, { timeout: 30_000 });
  await expect(page.locator("canvas"), "the game started, not the fallback").toHaveCount(1);
}

/** The focused element's accessible name, prefixed when it sits in the Minimap. */
function focused(page: Page): Promise<string> {
  return page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el || el === document.body) return "";
    const name = el.getAttribute("aria-label") ?? el.textContent?.trim() ?? "";
    return el.closest("nav[aria-label=Minimap]") ? `Minimap: ${name}` : name;
  });
}

/**
 * Req 12.11: with the panel open on "Take off", Tab and Shift+Tab visit every panel stop in
 * order and wrap, and focus never leaves the dialog (an outside element reads as -1).
 */
async function expectTabCycle(page: Page, name: string): Promise<void> {
  const dialog = page.getByRole("dialog", { name });
  await expect(dialog).toBeVisible();
  await expect(page.getByRole("button", { name: "Take off" })).toBeFocused();
  const n = await dialog.locator(STOPS).count();
  expect(n, "Take off plus the body at least").toBeGreaterThanOrEqual(2);
  const stop = (): Promise<number> =>
    page.evaluate((sel) => {
      const d = document.querySelector("dialog");
      return d
        ? Array.from(d.querySelectorAll(sel)).indexOf(document.activeElement as Element)
        : -1;
    }, STOPS);
  for (let k = 1; k <= n; k++) {
    await page.keyboard.press("Tab");
    expect(await stop(), `stop after ${k} Tab`).toBe(k % n);
  }
  for (let k = 1; k <= n; k++) {
    await page.keyboard.press("Shift+Tab");
    expect(await stop(), `stop after ${k} Shift+Tab`).toBe((n - k) % n);
  }
}

// Req 17.5, 17.6
test("Tab and Shift+Tab reach every HUD control and never trap focus", async ({ page }) => {
  await page.goto("/");
  await ready(page);
  // The Welcome_Banner mounts its link after hydration; the Minimap has the other one.
  // `exact`: the skip link's name also contains "boring view".
  const boring = page.getByRole("link", { name: "Boring view", exact: true });
  await expect(boring).toHaveCount(2);

  // Req 17.5: DOM order is skip link, banner link, Minimap buttons, Minimap link.
  const order = [
    "Skip to the boring view",
    "Boring view",
    ...shown.map((i) => `Minimap: Fly to ${i.name}`),
    "Minimap: Boring view",
  ];
  for (const want of order) {
    await page.keyboard.press("Tab");
    expect(await focused(page)).toBe(want);
  }
  // Req 17.6: Tab leaves the last control.
  await page.keyboard.press("Tab");
  expect(await focused(page)).not.toBe(order[order.length - 1]);

  // Shift+Tab walks back to the skip link, then leaves it too.
  await boring.last().focus();
  for (const want of order.slice(0, -1).reverse()) {
    await page.keyboard.press("Shift+Tab");
    expect(await focused(page)).toBe(want);
  }
  await page.keyboard.press("Shift+Tab");
  expect(await focused(page)).not.toBe(order[0]);

  // Req 17.5: Enter activates a link.
  await page.getByRole("link", { name: "Skip to the boring view" }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/boring$/);
});

// Req 12.11, 17.5: Projects has content links; Skills and Experience have none (the 18.2 fix).
for (const i of shown.filter((i) => i.route)) {
  test(`Tab stays inside the open ${i.name} panel`, async ({ page }) => {
    await page.goto(i.route!);
    await ready(page);
    await expectTabCycle(page, i.name);
  });
}

// Req 12.11, 17.5
test("a link island panel opens with Enter, cycles Tab, and closes with Space", async ({
  page,
}) => {
  const link = shown.find((i) => i.link)!;
  // Reduced_Motion lands within one frame (Req 11.13) and focuses the Minimap (Req 17.3).
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await ready(page);
  await expect(page.getByRole("button", { name: `Fly to ${shown[0].name}` })).toBeFocused();

  await page.getByRole("button", { name: `Fly to ${link.name}` }).focus();
  await page.keyboard.press("Enter");
  await expectTabCycle(page, link.name);

  // Focus is back on "Take off" after the cycle; Space takes off and closes the panel.
  await page.keyboard.press("Space");
  await expect(page.getByRole("dialog")).toBeHidden();
});

// Req 18.7 (amended), 21.8: only SvelteKit's router may use storage, as `sveltekit:*` sessionStorage keys.
test("a session leaves no storage beyond SvelteKit's own keys, and no cookies", async ({
  page,
  context,
}) => {
  test.setTimeout(90_000);
  type Kept = { local: string[]; session: string[] };
  const kept = (p: Page): Promise<Kept> =>
    p.evaluate(() => ({
      local: Object.keys(localStorage),
      session: Object.keys(sessionStorage).filter((k) => !k.startsWith("sveltekit:")),
    }));

  // One page load: fly, land with the Minimap, close the panel.
  await page.goto("/");
  await ready(page);
  await page.keyboard.down("KeyW");
  await page.waitForTimeout(500);
  await page.keyboard.up("KeyW");
  const name = shown.find((i) => i.route)!.name;
  await page.getByRole("button", { name: `Fly to ${name}` }).click();
  await expect(page.locator("[aria-live=polite]")).toHaveText(`Landed on ${name}`, {
    timeout: 30_000,
  });
  await expect(page.getByRole("dialog", { name })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  expect(await kept(page), "/ after the session").toEqual({ local: [], session: [] });

  // A reload fires `beforeunload`, so writes made on unload show up here.
  await page.reload();
  await ready(page);
  expect(await kept(page), "/ after a reload").toEqual({ local: [], session: [] });

  // Every other route, each in its own tab of the same context (so cookies and localStorage
  // add up).
  for (const path of [...shown.filter((i) => i.route).map((i) => i.route!), "/boring"]) {
    const tab = await context.newPage();
    await tab.goto(path);
    await expect(tab.getByRole("status", { name: "Loading" })).toHaveCount(0, { timeout: 30_000 });
    await tab.waitForLoadState("networkidle");
    expect(await kept(tab), path).toEqual({ local: [], session: [] });
    await tab.close();
  }

  // Req 21.8: no cookies at all, including httpOnly ones.
  expect(await context.cookies()).toEqual([]);
});

// Req 19.6
test("no debug overlay without ?debug", async ({ page }) => {
  const overlay = page.getByText(/\d+ fps · /);
  const hook = (): Promise<boolean> => page.evaluate(() => "__portflyo" in window);

  await page.goto("/");
  await ready(page);
  // The overlay text would first appear after about one second (Req 19.5).
  await page.waitForTimeout(1500);
  await expect(overlay).toHaveCount(0);
  expect(await hook(), "no debug hook on window").toBe(false);

  // Control: with ?debug the same checks find the overlay, so they would catch a leak.
  await page.goto("/?debug");
  await ready(page);
  await expect(overlay).toBeVisible({ timeout: 10_000 });
  expect(await hook()).toBe(true);
});
