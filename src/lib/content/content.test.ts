import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, test } from "vite-plus/test";
import { MAX_HIGHLIGHTS, MAX_TECH_TAGS } from "../world/constants";
import { islandById } from "../world/world";
import * as certificationsFile from "./certifications";
import * as educationFile from "./education";
import * as experienceFile from "./experience";
import { logos } from "./logos";
import * as profileFile from "./profile";
import * as projectsFile from "./projects";
import * as skillsFile from "./skills";

const { certifications } = certificationsFile;
const { education } = educationFile;
const { experience } = experienceFile;
const { profile } = profileFile;
const { projects } = projectsFile;
const { skills } = skillsFile;

// Content source files read as text (tests excluded).
const DIR = "src/lib/content";
const sources = readdirSync(DIR)
  .filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts"))
  .map((f) => ({ file: f, text: readFileSync(`${DIR}/${f}`, "utf8") }));

describe("projects", () => {
  test("at least 3 projects", () => {
    expect(projects.length).toBeGreaterThanOrEqual(3);
  });

  test.each(projects.map((p) => [p.title, p] as const))(
    "%s has 1 to MAX_TECH_TAGS tech tags and alt text",
    (_, p) => {
      expect(p.tech.length).toBeGreaterThanOrEqual(1);
      expect(p.tech.length).toBeLessThanOrEqual(MAX_TECH_TAGS);
      expect(p.image.alt.trim()).not.toBe("");
    },
  );
});

describe("experience", () => {
  test("exactly the 2 cv.md jobs, newest first", () => {
    expect(experience.map((j) => j.company)).toEqual(["Spectrum", "GFSM Investment"]);
    const starts = experience.map((j) => j.start.year * 12 + j.start.month);
    expect(starts).toEqual([...starts].sort((a, b) => b - a));
  });

  test.each(experience.map((j) => [j.company, j] as const))(
    "%s has 1 to MAX_HIGHLIGHTS highlights",
    (_, j) => {
      expect(j.highlights.length).toBeGreaterThanOrEqual(1);
      expect(j.highlights.length).toBeLessThanOrEqual(MAX_HIGHLIGHTS);
    },
  );
});

describe("education and certifications", () => {
  test("exactly 2 education entries, newest first", () => {
    expect(education.map((e) => e.school)).toEqual(["Regis University", "Pfeiffer University"]);
    const years = education.map((e) => e.expected ?? e.end ?? 0);
    expect(years).toEqual([...years].sort((a, b) => b - a));
  });

  test("exactly 2 certifications", () => {
    expect(certifications).toHaveLength(2);
  });
});

describe("skills", () => {
  test("7 groups in cv.md order, each with at least 1 skill", () => {
    expect(skills.map((g) => g.name)).toEqual([
      "Languages",
      "Frameworks & Libraries",
      "Cloud & Infrastructure",
      "Databases",
      "Testing",
      "Tools & Platforms",
      "Spoken Languages",
    ]);
    for (const g of skills) expect(g.skills.length, g.name).toBeGreaterThanOrEqual(1);
  });

  test("only Spoken Languages skills have a level", () => {
    for (const g of skills.filter((g) => g.name !== "Spoken Languages"))
      for (const s of g.skills) expect(s.level, `${g.name}: ${s.name}`).toBeUndefined();
    expect(skills.find((g) => g.name === "Spoken Languages")?.skills).toEqual([
      { name: "English", level: "Native" },
      { name: "Spanish", level: "Native" },
      { name: "French", level: "Intermediate" },
    ]);
  });
});

describe("profile", () => {
  test("GitHub and LinkedIn links equal the World_Data links", () => {
    expect(profile.github).toBe(islandById("github")?.link);
    expect(profile.linkedin).toBe(islandById("linkedin")?.link);
  });
});

describe("logos", () => {
  const names = new Set([
    ...skills.flatMap((g) => g.skills.map((s) => s.name)),
    ...projects.flatMap((p) => p.tech),
    ...experience.flatMap((j) => j.highlights.flatMap((h) => h.tech ?? [])),
  ]);
  const sprite = readFileSync("static/logos.svg", "utf8");

  test.each(Object.entries(logos))(
    "%s is a tech name and its logo is in static/logos.svg",
    (name, id) => {
      expect(names.has(name), name).toBe(true);
      expect(sprite).toContain(`<symbol id="${id}"`);
    },
  );
});

describe("content files", () => {
  test.each([
    ["certifications", certificationsFile.description],
    ["education", educationFile.description],
    ["experience", experienceFile.description],
    ["profile", profileFile.description],
    ["projects", projectsFile.description],
    ["skills", skillsFile.description],
  ])("%s description is 1 to 160 characters", (_, d) => {
    expect(d.trim()).not.toBe("");
    expect(d.length).toBeLessThanOrEqual(160);
  });

  // cv.md no longer lists a phone number, so there are no digits to hard-code.
  // ponytail: this catches any US-style phone number; a non-US format would need its own pattern.
  test("no content file contains a phone number", () => {
    const phone = /(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/;
    for (const { file, text } of sources) expect(text, file).not.toMatch(phone);
  });
});
