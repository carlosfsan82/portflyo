// Education, transcribed by hand from cv.md, newest first (Req 13.15).

export type Education = {
  school: string;
  location: string;
  degree: string;
  field: string;
  concentration?: string;
  gpa?: string;
  honors?: string;
} & (
  | { start: number; end: number; expected?: never }
  | { expected: number; start?: never; end?: never }
);

export const education: Education[] = [
  {
    school: "Regis University",
    location: "Denver, CO",
    degree: "Master of Science",
    field: "Software Engineering",
    gpa: "4.0",
    expected: 2026,
  },
  {
    school: "Pfeiffer University",
    location: "Misenheimer, NC",
    degree: "Bachelor of Science",
    field: "Computer Information Systems",
    concentration: "Information Technology",
    start: 2019,
    end: 2022,
    honors: "Summa Cum Laude",
  },
];

export const description =
  "Education: Master of Science in Software Engineering at Regis University and Bachelor of Science in Computer Information Systems at Pfeiffer University.";
