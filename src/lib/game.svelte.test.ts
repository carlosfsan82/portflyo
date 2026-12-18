import { expect, test } from "vite-plus/test";
import { GameState } from "./game.svelte";

test("setPhase announces approaching and landed once per transition (Req 10.7–10.9)", () => {
  const g = new GameState();
  expect(g.announce).toBe("");

  g.setPhase("approaching", "xp");
  expect(g.announce).toBe("Approaching Experience");

  g.setPhase("landing", "xp");
  expect(g.announce).toBe("Approaching Experience");

  g.setPhase("landed", "xp");
  expect(g.announce).toBe("Landed on Experience");
  expect(g.phase).toBe("landed");
  expect(g.island).toBe("xp");

  g.setPhase("takingOff", "xp");
  g.setPhase("flying", null);
  expect(g.announce).toBe("Landed on Experience");
  expect(g.island).toBeNull();

  // Veering off and coming back to the same island announces again.
  g.setPhase("approaching", "xp");
  g.setPhase("flying", null);
  expect(g.announce).toBe("");
  g.setPhase("approaching", "xp");
  expect(g.announce).toBe("Approaching Experience");
});

test("setPhase navigates once on landed and takingOff (Req 7.9, 7.10, 7.13)", () => {
  const g = new GameState();
  const calls: string[] = [];
  g.nav = { go: (p) => calls.push(`go ${p}`), open: (u) => calls.push(`open ${u}`) };

  g.setPhase("approaching", "projects");
  g.setPhase("landing", "projects");
  g.setPhase("landed", "projects");
  g.setPhase("landed", "projects"); // a repeat changes nothing
  g.setPhase("takingOff", "projects");
  g.setPhase("flying", null);
  g.setPhase("landed", "github");

  expect(calls).toEqual(["go /projects", "go /", "open https://github.com/carlosfsan82"]);
});

test("landedOnce is set by the first landing or a deep link, and only by those", () => {
  const g = new GameState();
  g.setPhase("approaching", "xp");
  g.setPhase("landing", "xp");
  expect(g.landedOnce).toBe(false);
  g.setPhase("landed", "xp");
  expect(g.landedOnce).toBe(true);
  g.setPhase("takingOff", "xp");
  g.setPhase("flying", null);
  expect(g.landedOnce).toBe(true);

  expect(new GameState("projects").landedOnce).toBe(true);
});
