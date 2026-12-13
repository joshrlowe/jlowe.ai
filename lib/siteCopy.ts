import prisma from "@/lib/prisma";

export const siteDefaults = {
  navAbout: "About",
  navProjects: "Projects",
  navContact: "Contact",
  homeLabel: "Josh Lowe, home",
  seoTitle: "Josh Lowe — Machine Learning & Software Engineering",
  seoDescription:
    "I’m Josh Lowe, a software engineer at Leidos. Explore my work in computer vision, machine learning infrastructure, and software engineering.",
};

export const landingDefaults = {
  name: "Josh Lowe",
  lead: "Machine Learning & Software Engineering",
  roleOne: "Software Engineer",
  roleOneDetail: "Leidos",
  roleTwo: "M.S. in Computer Science ’27",
  roleTwoDetail: "University of Central Florida",
  primaryCta: "Explore work",
  secondaryCta: "Let’s talk",
  aboutHeading: "About me",
  aboutFirst:
    "I’m a software engineer at Leidos, where I develop computer vision models and build the infrastructure that runs them.",
  aboutSecond:
    "I’m also finishing my master’s in computer science at UCF. In my own projects, I’ve explored how well AI can recognize a pitch from a baseball broadcast and fix bugs in code.",
  aboutMore: "More about me",
  contactHeading: "Let’s talk",
  contactPrompt: "Tell me what you’re building or ask me about a project.",
  email: "joshlowe.cs@gmail.com",
  sendLabel: "Send a message",
};

export const aboutDefaults = {
  seoTitle: "About Josh Lowe",
  seoDescription:
    "My work in computer vision and machine learning infrastructure at Leidos, cardiac MRI research at UCF, and background in computer science and mathematics.",
  backLabel: "Introduction",
  name: "Josh Lowe",
  introduction:
    "I’m a software engineer at Leidos working on computer vision and machine learning infrastructure.",
  second:
    "I like working on the questions that come up when people start using a model. How well does it handle data it hasn’t seen before? How do we keep it running reliably as demand grows?",
  resumeLabel: "Download résumé",
  resumeHref: "/josh-lowe-resume.pdf",
  experienceHeading: "Experience",
  experience: [
    {
      org: "Leidos",
      dates: "Sep 2026 – Present",
      role: "Software Engineer",
      body: "I develop models that help computers interpret images. I also build and maintain a Kubernetes platform that scales machine learning workloads and lets multiple jobs share GPUs.",
    },
    {
      org: "Leidos",
      dates: "May 2026 – Sep 2026",
      role: "AI Data Science Intern",
      body: "I built a conversational assistant that helped analysts find and work with data. I also automated the conversion and validation of datasets used in simulations.",
    },
    {
      org: "AI MIND Lab, UCF",
      dates: "Dec 2025 – Sep 2026",
      role: "Research Assistant",
      body: "As co-first author of CineMR, I built a benchmark of 11,531 questions and answers from three cardiac MRI datasets. I derived the answers from clinical guidelines and kept each patient in a single data split. I helped train the model to call imaging tools before answering, using LoRA fine-tuning and reinforcement learning.",
    },
    {
      org: "Corporation Service Company (CSC)",
      dates: "Jun 2023 – Aug 2023",
      role: "QA Engineer Intern",
      body: "I caught 17 defects before a financial application went live. I wrote more than 35 test suites in Azure DevOps and integrated 13 automated Cypress regression tests into the release pipeline.",
    },
  ],
  educationHeading: "Education",
  education: [
    {
      org: "University of Central Florida",
      dates: "Expected May 2027",
      credential: "M.S. in Computer Science, GPA 4.0",
    },
    {
      org: "Florida State University",
      dates: "Dec 2023",
      credential: "B.S. in Computer Science and B.S. in Mathematics",
    },
  ],
  skillsHeading: "Technical skills",
  skills: [
    {
      name: "Computer vision & ML",
      items: "Python, PyTorch, OpenCV, Hugging Face Transformers, scikit-learn, Flower, Opacus",
    },
    {
      name: "ML infrastructure",
      items: "Kubernetes (RKE2), KEDA, HAMi, Helm, Docker, AWS, Bedrock",
    },
    {
      name: "Software & data",
      items: "TypeScript, C, C++, SQL, FastAPI, PostgreSQL, Redis, Next.js, React",
    },
    { name: "Testing", items: "Playwright, Cypress, Jest, Azure DevOps" },
  ],
  outsideHeading: "Outside of work",
  outside:
    "I lift weights, read, follow Philadelphia sports, and take an interest in business. At Florida State I also spent time mentoring students, from helping them set academic goals to running résumé workshops.",
  projectsLink: "Explore all projects",
  contactLink: "Let’s talk",
};

export const archiveDefaults = {
  seoTitle: "All projects — Josh Lowe",
  seoDescription:
    "Explore my portfolio of AI, machine learning, and full-stack development projects.",
  backLabel: "Selected projects",
  heading: "All projects",
  empty: "No projects match this technology.",
  clear: "Clear filter",
  contactLink: "Let’s talk",
};

export type SiteCopy = typeof siteDefaults;
export type LandingCopy = typeof landingDefaults;
export type AboutCopy = typeof aboutDefaults;
export type ArchiveCopy = typeof archiveDefaults;

export const copyDefaults = {
  site: siteDefaults,
  landing: landingDefaults,
  biography: aboutDefaults,
  archive: archiveDefaults,
} as const;

export type CopyKey = keyof typeof copyDefaults;

export const projectCategories = [
  "Machine learning",
  "Web & apps",
  "Systems",
  "Literature review",
] as const;

export function withDefaults<T extends Record<string, unknown>>(defaults: T, stored: unknown): T {
  if (!stored || typeof stored !== "object" || Array.isArray(stored))
    return structuredClone(defaults);
  const value = stored as Partial<T>;
  const merged = structuredClone(defaults);
  for (const key of Object.keys(defaults) as (keyof T)[]) {
    const next = value[key];
    if (Array.isArray(defaults[key])) {
      if (Array.isArray(next) && next.length > 0) merged[key] = next as T[keyof T];
    } else if (typeof next === "string" && next.trim()) {
      merged[key] = next as T[keyof T];
    }
  }
  return merged;
}

export async function loadCopy<K extends CopyKey>(pageKey: K) {
  const defaults = copyDefaults[pageKey];
  const row = await prisma.pageContent.findUnique({ where: { pageKey } });
  return withDefaults(defaults, row?.content);
}

export async function getPortfolioCopy() {
  const [site, landing, about, archive] = await Promise.all([
    loadCopy("site"),
    loadCopy("landing"),
    loadCopy("biography"),
    loadCopy("archive"),
  ]);
  return { site, landing, about, archive };
}
