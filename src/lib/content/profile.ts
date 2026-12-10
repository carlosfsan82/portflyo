// Profile, transcribed by hand from cv.md (Req 13.6, 13.12). No phone field (Req 13.19).

import { islands } from "../world/world";

export type Profile = {
  name: string;
  tagline: string;
  bio: string;
  email: string;
  github: `https://${string}`;
  linkedin: `https://${string}`;
  resume?: string;
};

// The links come from World_Data so the two can never disagree (Req 1.4, 13.6).
const linkOf = (id: "github" | "linkedin"): `https://${string}` => {
  const island = islands.find((i) => i.id === id);
  if (!island || !("link" in island)) throw new Error(`World_Data has no link island "${id}"`);
  return island.link;
};

export const profile: Profile = {
  name: "Carlos Felipe Santiago Alvarez",
  tagline: "Senior software engineer",
  bio: "Senior full stack software engineer with 5+ years of experience building secure, scalable platforms that drive measurable business results. Track record of shipping generative AI products, automating revenue-generating pipelines, and leading cross-functional engineering teams. Strong command of Python, TypeScript, and AWS, with the product mindset to take complex features from 0 to 1. Bilingual in English and Spanish. Rock Paper Scissors and GeoGuessr champion 🏆",
  email: "carlosfelipe.santiago@gmail.com",
  github: linkOf("github"),
  linkedin: linkOf("linkedin"),
};

export const description =
  "Carlos Felipe Santiago Alvarez, full stack software engineer building secure, scalable platforms with Python, TypeScript, and AWS.";
