// Projects (Req 13.3, 13.8).

import type { Picture } from "@sveltejs/enhanced-img";
import silia from "../assets/silia.png?enhanced";
import alsie from "../assets/alsie.png?enhanced";
import sportCarCare from "../assets/sportcarcare.png?enhanced";

export type Project = {
  title: string;
  summary: string;
  role: string;
  tech: string[]; // 1 to MAX_TECH_TAGS
  image: { src: Picture; alt: string };
  live?: `https://${string}`;
  repo?: `https://${string}`;
};

export const projects: Project[] = [
  {
    title: "SILIA",
    summary:
      "A platform of international symposia that brings academia, industry, and the public sector together around innovation, artificial intelligence, and leadership.",
    role: "Full stack engineer, one of three: design and development on the front end and back end",
    tech: ["Vue.js", "Ruby", "Stripe", "AWS"],
    image: {
      src: silia,
      alt: "The SILIA home page: a dark conference hall with a world map, the headline Business innovation, education, and leadership, and a row of upcoming events",
    },
    live: "https://www.siliaglobal.com/",
  },
  {
    title: "ALSIE",
    summary:
      "An educational and research institution in Bolivia offering postgraduate programs, master's degrees, and doctorates in education, health sciences, and engineering.",
    role: "Front-end developer, one of four: design, development, and training",
    tech: ["Angular", "NestJS", "TypeScript", "GCP"],
    image: {
      src: alsie,
      alt: "The ALSIE home page: a banner celebrating 20 years with students in class, above cards for academic programs, payments, students, and teachers",
    },
    live: "https://als.ie/inicio",
  },
  {
    title: "Sport Car Care",
    summary:
      "A bilingual site for a car detailing shop in Miami, with an interactive car that shows each service.",
    role: "Solo: design, development, and deployment, built from scratch",
    tech: ["SvelteKit", "TypeScript", "GSAP", "Cloudflare"],
    image: {
      src: sportCarCare,
      alt: "The Sport Car Care home page: the headline Premium car detailing en Miami above service buttons and an illustrated blue car",
    },
    live: "https://sportcarcare.com/",
  },
];

export const description =
  "Projects by Carlos Felipe Santiago Alvarez: websites for a symposium series, a postgraduate school, and a car detailing shop, in Vue, Angular, and SvelteKit.";
