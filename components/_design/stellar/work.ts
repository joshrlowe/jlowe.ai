// Display order on the homepage is independent of publication date.
export function featuredProjects<T extends { slug: string }>(projects: T[]) {
  return ["cross-model-apr-benchmark", "ace-service-group", "nutrillava"].flatMap((slug) => {
    const record = projects.find((project) => project.slug === slug);
    return record ? [record] : [];
  });
}

// Short editorial introductions accompany the published CMS records.
export const work = [
  {
    name: "Code Repair Benchmark",
    slug: "cross-model-apr-benchmark",
    category: "Machine learning",
    summary:
      "I’m testing seven language models on bugs written by people, by other models, and by the models themselves.",
    notes: [
      "A model can look good at debugging because it has seen the answer before. In early runs on QuixBugs, scores were close to perfect. That left me with a harder question. How much of that performance survives on new bugs?",
      "I start with three kinds of code. Some bugs were written by people. Others were introduced by a model. The third set mixes both, adding a generated fault to code that already has a human mistake.",
      "Each of the seven models takes a turn repairing the others’ code as well as its own. I measure how often at least one of several proposed fixes works. Comparing those results lets me look for an advantage when a model recognizes its own mistakes.",
    ],
  },
  {
    name: "Ace Service Group",
    slug: "ace-service-group",
    category: "Web & apps",
    summary:
      "I built a website and content management system for a construction company in Lansdale, Pennsylvania.",
    notes: [
      "The team needed to show prospective clients their work and keep the site current as they finished jobs. I built a dashboard where they can add project photos, edit service descriptions, and update contact details.",
      "When a visitor requests a quote, the team can review the inquiry and add private notes in that same dashboard. I used Next.js server actions and Prisma to store the records in PostgreSQL.",
      "For the public site, I used Three.js to turn the company’s playing card logo into an animated 3D mark.",
    ],
  },
  {
    name: "Privacy in Federated Learning",
    slug: "mia-mitigation-in-fed-learning",
    category: "Machine learning",
    summary:
      "In one overfit model, adding noise made it easier to tell which examples the model had trained on.",
    notes: [
      "I wanted to know whether local differential privacy would make it harder to identify training examples in a federated image classifier. I trained a Wide ResNet on CIFAR-100 across simulated clients using Flower and PyTorch.",
      "In this setup, the classifier’s accuracy fell from 54.8% to 7.52% with the privacy mechanism enabled. Yet the rate of correctly identifying training membership rose from 70.64% to 84.33%.",
      "The overfit model had a larger confidence gap between examples it knew and examples it had never seen. That gap made the two groups easier to distinguish. The result is specific to this training setup.",
    ],
  },
  {
    name: "NutriLLaVA",
    slug: "nutrillava",
    category: "Machine learning",
    summary:
      "I tested two vision models on 40 kitchen scenes to see whether they could plan meals using only what they saw.",
    notes: [
      "I built NutriLLaVA around a meal planning problem. A recipe can fit my dietary goals perfectly and still be useless if it calls for food I don’t have.",
      "I gave LLaVA 1.5 and 1.6 the same 40 synthetic kitchen images and four dietary profiles. Each model had to identify ingredients, draft a recipe, check the constraints, and revise it.",
      "The success rate went from 32.5% to 77.5%. Both models understood the dietary constraints. Recognizing what was actually in the photo made the bigger difference.",
    ],
  },
  {
    name: "Barstool Scheduler",
    slug: "barstool-scheduler",
    category: "Systems",
    summary:
      "I wrote a Linux kernel module that seats guests, assigns waiters, and keeps a crowded bar moving.",
    notes: [
      "Every table has eight seats. Parties arrive while waiters are still serving other guests, and a table has to be cleaned before another party can use it.",
      "I used kernel threads to model the waiters and a linked list for the queue. Shared state needed locking so two waiters couldn’t claim the same seats.",
      "I exposed the simulation through /proc so I could watch the queue, table occupancy, and waiter activity as the scheduler ran.",
    ],
  },

  {
    name: "jlowe.ai",
    slug: "jlowe-ai",
    category: "Web & apps",
    summary:
      "My portfolio doubles as a place to experiment with interactive graphics and publishing tools.",
    notes: [
      "I wanted to change the content without redeploying the site. A dashboard lets me edit projects, manage images and preview changes.",
      "The site uses Next.js with Prisma and PostgreSQL. Project pages are generated from the same records as the project index, so a change to a project can appear in both places.",
      "In this version I render the sky once, then sample it through a WebGL shader. That lets the stars bend around the lens as the camera moves. Browsers without WebGL load stills of the same scenes.",
    ],
  },
  {
    name: "SWESphere",
    slug: "swesphere",
    category: "Web & apps",
    summary:
      "A social platform with 140-character posts, live notifications and clients for web and mobile.",
    notes: [
      "A notification needs to reach someone whether they have a browser open or use the mobile app. The clients share an API for accounts, posts and social activity.",
      "The project pairs a SvelteKit web app with Flutter on mobile. The backend includes Flask and an asynchronous FastAPI service, with Celery handling background jobs.",
      "WebSockets push updates to connected clients. The interface also supports more than twelve languages.",
    ],
  },
  {
    name: "C Shell",
    slug: "c-shell",
    category: "Systems",
    summary:
      "A Unix shell built with Jacob Nemeth, from parsing a command to starting and connecting its processes.",
    notes: [
      "We split input into tokens, expanded environment variables and home directories, then searched PATH for the executable.",
      "Built-ins such as cd need to change the state of the shell itself. External commands run in child processes, with file descriptors redirected for input, output and pipes.",
      "The shell connects up to three commands in one pipeline. It also tracks background jobs and shows the last three valid commands on exit.",
    ],
  },
  {
    name: "Hacked News",
    slug: "hacked-news",
    category: "Web & apps",
    summary:
      "A Flask news reader that collects Hacker News stories in the background and lets readers vote on them.",
    notes: [
      "A scheduled task fetches new stories from the Hacker News API. Keeping that work outside the request lets a reader open the feed without waiting for the upstream service.",
      "Flask renders the feed with Jinja templates and stores application data in SQLite. Auth0 handles sign-in, and the app distinguishes readers from administrators.",
      "The application runs on an Ubuntu server with Nginx in front of Gunicorn. Certbot manages the HTTPS certificates.",
    ],
  },
];
