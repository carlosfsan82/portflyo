// Skills, transcribed by hand from cv.md, plus the tech used in projects.ts:
// 7 groups in cv.md order (Req 13.5, 13.14).

export type Skill = { name: string; level?: string }; // level only on Spoken Languages

export type SkillGroup = { name: string; skills: Skill[] };

const names = (...list: string[]): Skill[] => list.map((name) => ({ name }));

export const skills: SkillGroup[] = [
  {
    name: "Languages",
    skills: names("Python", "TypeScript", "JavaScript", "SQL", "HTML", "CSS", "C++", "C#", "Ruby"),
  },
  {
    name: "Frameworks & Libraries",
    skills: names(
      "Angular",
      "React",
      "FastAPI",
      "Flask",
      "Node.js",
      "NestJS",
      "Express",
      "Svelte",
      "SvelteKit",
      "Vue.js",
      "GSAP",
      ".NET",
    ),
  },
  {
    name: "Cloud & Infrastructure",
    skills: names(
      "Amazon Web Services (ECS, Lambda, RDS, S3, CloudWatch)",
      "CloudFormation",
      "Docker",
      "ECR",
      "GCP",
      "Cloudflare",
    ),
  },
  { name: "Databases", skills: names("PostgreSQL", "Snowflake", "MySQL") },
  { name: "Testing", skills: names("Jest", "Playwright", "Robot") },
  {
    name: "Tools & Platforms",
    skills: names(
      "Git",
      "GitHub",
      "GitLab",
      "Bitbucket",
      "Jira",
      "Confluence",
      "Salesforce",
      "Figma",
      "WordPress",
      "Stripe",
      "Grafana",
      "Kiro",
      "Claude",
      "MCP",
    ),
  },
  {
    name: "Spoken Languages",
    skills: [
      { name: "English", level: "Native" },
      { name: "Spanish", level: "Native" },
      { name: "French", level: "Intermediate" },
    ],
  },
];

export const description =
  "Skills: Python, TypeScript, Angular, React, FastAPI, AWS, PostgreSQL, Snowflake, Playwright, and more. Fluent in English and Spanish.";
