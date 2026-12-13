import prisma from "@/lib/prisma";

export const siteDefaults = {
  navAbout: "About",
  navProjects: "Projects",
  navContact: "Contact",
  homeLabel: "Josh Lowe, home",
  githubUrl: "https://github.com/joshrlowe",
  githubLabel: "GitHub",
  linkedinUrl: "https://www.linkedin.com/in/joshrlowe",
  linkedinLabel: "LinkedIn",
  seoTitle: "Josh Lowe — Machine Learning & Software Engineering",
  seoDescription:
    "AI/ML Engineer building production-grade intelligent systems. View my projects, experience, and technical expertise.",
};

export const landingDefaults = {
  name: "Josh Lowe",
  lead: "Machine Learning & Software Engineering",
  roleOne: "M.S. in Computer Science ’27",
  roleOneDetail: "University of Central Florida",
  roleTwo: "Software Engineer",
  roleTwoDetail: "Leidos",
  primaryCta: "Explore work",
  secondaryCta: "Get in touch",
  city: "Orlando, FL",
  aboutHeading: "About me",
  aboutFirst:
    "I build machine learning systems for satellite imagery at Leidos. Before that I was a co-first author of CineMR at UCF’s AI MIND Lab, where the model measures a cardiac MRI before it answers.",
  aboutSecond:
    "I studied mathematics and computer science at Florida State, then tested financial software at CSC. I still care about the same question. What would it take to convince me that a system works?",
  aboutMore: "More about me",
  selectedSlugs: ["cinemr", "cross-model-apr-benchmark", "nutrillava"],
  contactHeading: "Get in touch",
  contactPrompt: "Have something interesting in mind?",
  email: "joshlowe.cs@gmail.com",
  sendLabel: "Send a message",
};

export const aboutDefaults = {
  seoTitle: "About Josh Lowe",
  seoDescription:
    "Learn about Josh Lowe — MS CS student at UCF, AI/ML researcher, and software engineer.",
  backLabel: "Introduction",
  name: "Josh Lowe",
  introduction:
    "I’m a computer science graduate student at the University of Central Florida and a software engineer at Leidos. I work on machine learning for imagery, and on whether a result still holds when the test is fair.",
  second:
    "I studied computer science and mathematics at Florida State. A testing internship at CSC put both subjects to work. The question I left with is the one I still use. What would it take to convince me that a system works?",
  resumeLabel: "Download résumé",
  resumeHref: "/josh-lowe-resume.pdf",
  experienceHeading: "Experience",
  experience: [
    {
      org: "Leidos",
      dates: "Sep 2026 – Present",
      role: "Software Engineer",
      body: "I design a machine learning platform on Kubernetes for change detection in satellite imagery. The workflows use instance segmentation, and a separate pipeline reprojects images into an orthographic view with multi-view geometry and diffusion models.",
    },
    {
      org: "Leidos",
      dates: "May 2026 – Sep 2026",
      role: "AI Data Science Intern",
      body: "I built a natural-language assistant so an analyst can find an area of interest, retrieve imagery, and run change detection in conversation instead of through a manual interface. I also built a pipeline that checks simulation data against the OGC CDB 1.2 ontology.",
    },
    {
      org: "AI MIND Lab, UCF",
      dates: "Dec 2025 – Sep 2026",
      role: "Research Assistant",
      body: "I was a co-first author of CineMR. The model calls cardiac imaging tools before it answers. We built 11,531 question-answer pairs from three public MRI datasets, and every answer comes from a clinical rule. A second training stage raised correct tool use from 78.9% to 99.8%.",
    },
    {
      org: "CSC",
      dates: "Jun 2023 – Aug 2023",
      role: "QA Engineer Intern",
      body: "I wrote more than 35 test suites in Azure DevOps and 13 Cypress regression scripts for a fintech application. I found 17 defects before release.",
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
      name: "Machine learning",
      items: "Python, PyTorch, Hugging Face Transformers, Flower, OpenCV, scikit-learn",
    },
    { name: "Web development", items: "TypeScript, React, Next.js, FastAPI, Flask, PostgreSQL" },
    { name: "Systems & testing", items: "C, Kubernetes, Cypress, Playwright, Azure DevOps" },
  ],
  outsideHeading: "Outside of work",
  outside:
    "I lift weights, read, follow Philadelphia sports, and take an interest in business. At Florida State I also spent time mentoring students, from helping them set academic goals to running résumé workshops.",
  projectsLink: "Explore all projects",
  contactLink: "Get in touch",
};

export const archiveDefaults = {
  seoTitle: "All projects — Josh Lowe",
  seoDescription: "Explore my portfolio of AI, machine learning, and full-stack development projects.",
  backLabel: "Selected projects",
  heading: "All projects",
  empty: "No projects match both filters.",
  clear: "Clear filters",
  contactLink: "Get in touch",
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

export const projectCategories = ["Machine learning", "Web & apps", "Systems", "Literature review"] as const;

export function withDefaults<T extends Record<string, unknown>>(defaults: T, stored: unknown): T {
  if (!stored || typeof stored !== "object" || Array.isArray(stored)) return structuredClone(defaults);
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
