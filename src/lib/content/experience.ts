// Work experience, transcribed by hand from cv.md, newest first (Req 13.4, 13.13).

export type YearMonth = { year: number; month: number }; // month 1–12

// One cv.md bullet, plus the tech it names, shown as chips under the sentence.
export type Highlight = { text: string; tech?: string[] };

export type Job = {
  company: string;
  role: string;
  location: string;
  start: YearMonth;
  end: YearMonth | "present";
  highlights: Highlight[]; // 1 to MAX_HIGHLIGHTS, one per cv.md bullet
};

export const experience: Job[] = [
  {
    company: "Spectrum",
    role: "Senior Software Engineer",
    location: "Charlotte, NC",
    start: { year: 2022, month: 7 },
    end: "present",
    highlights: [
      {
        text: "Automated third-party targeted audience creation and definition using AWS S3, ECS, and Lambda functions with Python and Celery tasks, generating over $10 million in revenue in its first year. Audience metadata stored in PostgreSQL on RDS; services shipped as Docker images published to ECR and run on ECS.",
        tech: ["Python", "Celery", "AWS", "PostgreSQL", "Docker"],
      },
      {
        text: "Develop new features using Angular, HTML, CSS, and TypeScript to identify underexposed households in advertising campaigns and shift budgets strategically, driving a 10-15% sales lift for customers.",
        tech: ["Angular", "TypeScript", "HTML", "CSS"],
      },
      {
        text: "Architect and developed a generative AI assistant with chat and speech-to-text capabilities to help sales users create stronger advertising pitches, with a forecasted 25% reduction in pitch creation time.",
        tech: ["Python", "Claude", "Streamlit", "GPT"],
      },
      {
        text: "Design and develop REST APIs, backend services, and asynchronous tasks in a microservices architecture using Python with Flask and FastAPI, and Node.js with Express and NestJS, to power advanced proposals and advertising campaign execution.",
        tech: ["Python", "Flask", "FastAPI", "Node.js", "Express", "NestJS"],
      },
      {
        text: "Lead a team of six engineers to build and improve seven enterprise-wide applications and shared services within an Agile SDLC.",
      },
      {
        text: "Implement comprehensive end-to-end and unit tests using Playwright and Jest to maintain code quality and enhance application reliability; triage production errors and analyze logs with CloudWatch.",
        tech: ["Playwright", "Jest", "CloudWatch"],
      },
      {
        text: "Maintain and optimize databases in PostgreSQL and Snowflake, improving query performance for subscriber ad counts and group demographics.",
        tech: ["PostgreSQL", "Snowflake"],
      },
      {
        text: "Built Grafana observability dashboards for an auto-industry project where users compare dealership sales across DMAs, backed by MySQL hosted on Aurora.",
        tech: ["Grafana", "MySQL"],
      },
      {
        text: "Use AI-assisted agentic coding (Kiro) with spec-first design and critical review of generated output; configured MCP servers for PostgreSQL, MySQL, Jira, AWS, Context7, and more.",
        tech: ["Kiro", "MCP"],
      },
    ],
  },
  {
    company: "GFSM Investment",
    role: "Software Engineer",
    location: "Miami, FL",
    start: { year: 2021, month: 7 },
    end: { year: 2022, month: 7 },
    highlights: [
      {
        text: "Engineered a comprehensive platform for a university supporting 2,000 annual students, enabling secure login, homework, grade tracking, and course management.",
      },
      {
        text: "Developed and integrated payment processing capabilities directly into the student portal to streamline tuition transactions.",
      },
      {
        text: "Built responsive user interfaces for the platform using HTML, CSS, JavaScript, TypeScript, and Angular.",
        tech: ["Angular", "TypeScript", "JavaScript", "HTML", "CSS"],
      },
      {
        text: "Collaborated with the backend team to deliver essential REST API endpoints required to power client-facing features.",
      },
    ],
  },
];

export const description =
  "Experience: senior software engineer at Charter Communications and software engineer at GFSM Investment, plus education and certifications.";
