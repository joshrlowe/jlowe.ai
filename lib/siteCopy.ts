import prisma from "@/lib/prisma";

export const siteDefaults = {
  navAbout: "About",
  navProjects: "Projects",
  navContact: "Contact",
  homeLabel: "Josh Lowe, home",
  seoTitle: "Josh Lowe — Machine Learning & Software Engineering",
  seoDescription:
    "I’m Josh Lowe, a software engineer at Leidos building computer vision systems for satellite imagery. Explore my work in machine learning and software engineering.",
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
    "At Leidos, I build software that helps analysts spot changes in satellite imagery. One of the hardest parts is telling a real change on the ground from a shift in the camera angle.",
  aboutSecond:
    "I work on both sides of that problem. I develop computer vision models to compare images and build the Kubernetes platform that runs them. I’m also finishing my master’s in computer science at UCF.",
  aboutMore: "More about me",
  selectedSlugs: ["cinemr", "cross-model-apr-benchmark", "nutrillava"],
  contactHeading: "Let’s talk",
  contactPrompt: "Tell me what you’re building or ask me about a project.",
  email: "joshlowe.cs@gmail.com",
  sendLabel: "Send a message",
};

export const aboutDefaults = {
  seoTitle: "About Josh Lowe",
  seoDescription:
    "How I build ML systems for satellite imagery at Leidos, my work on cardiac MRI at UCF, and my background in computer science and mathematics.",
  backLabel: "Introduction",
  name: "Josh Lowe",
  introduction:
    "I’m a software engineer at Leidos. I work on a question that sounds simple until you put two satellite images side by side. What actually changed on the ground?",
  second:
    "A different viewing angle can make the same building look like it moved. I’m developing a way to bring both images into a common overhead view, then identify individual objects and compare them over time. I also design the infrastructure that runs those models.",
  resumeLabel: "Download résumé",
  resumeHref: "/josh-lowe-resume.pdf",
  experienceHeading: "Experience",
  experience: [
    {
      org: "Leidos",
      dates: "Sep 2026 – Present",
      role: "Software Engineer",
      body: "I’m building a highly available ML platform on RKE2 Kubernetes. KEDA scales workloads as jobs arrive, and HAMi lets them share GPUs. I use Helm and Skaffold to deploy the platform. On the vision side, I work on instance segmentation and use multi-view geometry and diffusion models to align satellite images.",
    },
    {
      org: "Leidos",
      dates: "May 2026 – Sep 2026",
      role: "AI Data Science Intern",
      body: "I built a conversational assistant that lets geospatial analysts find an area, retrieve satellite imagery and run change detection in one exchange. I also built a pipeline to convert simulation data to the OGC CDB 1.2 standard and validate the results.",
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
