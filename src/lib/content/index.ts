// Section content keyed by Content_Island id from World_Data (Req 13.2).

import type { ContentIslandId } from "../world/world";
import { certifications, type Certification } from "./certifications";
import { education, type Education } from "./education";
import { experience, description as xpDescription, type Job } from "./experience";
import { projects, description as projectsDescription, type Project } from "./projects";
import { skills, description as skillsDescription, type SkillGroup } from "./skills";

export type Section =
  | Project[]
  | SkillGroup[]
  | { experience: Job[]; education: Education[]; certifications: Certification[] };

export const sections = {
  projects,
  skills,
  xp: { experience, education, certifications },
} satisfies Record<ContentIslandId, Section>;

// Meta description per island route (Req 14.8).
export const descriptions = {
  projects: projectsDescription,
  skills: skillsDescription,
  xp: xpDescription,
} satisfies Record<ContentIslandId, string>;
