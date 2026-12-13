// Display order on the homepage is independent of publication date.
export function featuredProjects<T extends { slug: string }>(projects: T[], order?: string[]) {
  const slugs = order?.length ? order : ["cinemr", "cross-model-apr-benchmark", "nutrillava"];
  return slugs.flatMap((slug) => {
    const record = projects.find((project) => project.slug === slug);
    return record ? [record] : [];
  });
}

// Short editorial introductions accompany the published CMS records.
export const work = [
  {
    name: "CineMR",
    slug: "cinemr",
    category: "Machine learning",
    summary:
      "I trained a vision model to measure a cardiac MRI with clinical tools before it answers.",
    notes: [
      "A scan of a beating heart needs two kinds of reading. One is what the motion looks like. The other is a number: ejection fraction, volume, or wall thickness. A vision-language model can describe the picture and still have no way to compute those measurements.",
      "With the AI MIND Lab I built CineMR so the model calls the measurement tools first, then answers from those results. We made 11,531 question-answer pairs from three public MRI datasets. Every answer comes from a clinical rule, and patients do not appear in both training and test.",
      "The model reaches 35.9% pass@1. The base model reaches 1.5%, and MedGemma reaches 7.0%. After a second training stage, it calls the right tool 99.8% of the time, up from 78.9%.",
    ],
  },
  {
    name: "Code Repair Benchmark",
    slug: "cross-model-apr-benchmark",
    category: "Machine learning",
    summary:
      "I turn a static repair benchmark into new bugs at test time, then ask five models to fix bugs written by people and by each other.",
    notes: [
      "A model can look good at repairing code because the benchmark was in its training data. A static set of bugs cannot tell memorization from repair.",
      "I inject bugs at runtime into SWE-Bench Lite, so the same tasks can carry a human bug, a model-written bug, or both. Five models take turns injecting and repairing.",
      "Bugs that mix a human mistake with a model mistake fall to 1.6% pass@1, against 5.5% for human bugs and 13.3% for model-injected bugs. One model repairs its own bugs 9.9 points more often than the bugs the others wrote.",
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
      "In this setup, the classifier’s accuracy fell from 54.8% to 7.52% with the privacy mechanism enabled. Yet the rate of correctly identifying training membership rose from 70.6% to 84.3%.",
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
    name: "Pitch Recognition",
    slug: "pitch-recognition",
    category: "Machine learning",
    summary:
      "I fine-tuned a video model on baseball broadcasts and found that the published test split leaks the game.",
    notes: [
      "A broadcast clip of a pitch carries the pitch type, its speed, and what happened next. I fine-tuned X3D-S, a video network, to predict all three from 5,752 MLB clips.",
      "The dataset’s published split holds out clips, not games. Eighteen to twenty-six percent of each game is in the test set, so every test pitch comes from a game the model has already watched.",
      "When I hold out entire games, pitch-type macro-F1 falls from 0.628 to 0.365. A large share of the published score was information about the game, not a new pitch.",
    ],
  },
  {
    name: "DoorKey",
    slug: "doorkey-ppo",
    category: "Machine learning",
    summary: "I tested whether masking useless actions makes PPO reliable on MiniGrid DoorKey.",
    notes: [
      "Unmasked PPO on the 8×8 grid succeeds on 7.0%, 1.5%, and 67.0% of layouts across three seeds. Disabling the drop action solves every layout on all three seeds, in about 18 steps.",
      "Disabling done, an action that does not undo progress, does not. The same static mask on 16×16 raises mean success from 0.0% to 11.8%, and one seed still never reaches the goal.",
      "The mask changes how often the agent finds the goal. On the larger grid those successes stay too rare for PPO to turn into a reliable policy.",
    ],
  },
  {
    name: "PowerInfer",
    slug: "powerinfer",
    category: "Machine learning",
    summary:
      "With three classmates, I reproduced PowerInfer’s activation locality and compared its throughput with llama.cpp on a consumer CPU.",
    notes: [
      "PowerInfer keeps frequently used neurons on the GPU and computes the rest on the CPU. We profiled ReluLLaMA at 7B and 13B and found heavy-tailed activations, with the skew across layers forming a U.",
      "On an Apple M4 Max, llama.cpp held about 15–18 tokens per second. PowerInfer ranged from 0.77 to 20.59, matching llama.cpp on some prompts and falling behind on others.",
      "Hot neurons overlapped across prompt types, with Jaccard similarity from 0.749 to 0.834 at 7B. I wrote the pipeline and the local llama.cpp baselines.",
    ],
  },
  {
    name: "Visual Prompt Injections",
    slug: "visual-prompt-injections",
    category: "Literature review",
    summary:
      "With Jackson Gates, I reviewed how images can carry instructions that text-only safety checks miss.",
    notes: [
      "The review covers typographic attacks, semantic obfuscation, and cross-modal attacks, including FigStep, HADES, MM-SafetyBench, ImgTrojan, and multi-modal linkage.",
      "Typographic attacks reach an 82.5% success rate on open-source models, and simple changes get around OCR defenses. Semantic obfuscation, which layers typography with generated images and noise, passes 90%.",
      "Cross-modal attacks are the least defended. One chain-of-thought method reaches 99.4% on GPT-4o. Safety is applied to text, not to the vision encoder or to image and text together.",
    ],
  },
  {
    name: "World Models",
    slug: "world-models",
    category: "Literature review",
    summary:
      "With three classmates, I reviewed when decision-time search still helps after a world model has already been trained.",
    notes: [
      "A learned world model can predict what an action will do. That prediction does not, by itself, show that searching over those predictions at decision time is worth the cost.",
      "The review looks at fourteen studies and separates prediction learned during training from search used after the model is fixed. MuZero and continuous-control experiments show search helping in some settings and hurting in others.",
      "We argue for using online planning only when the comparison holds the trained model fixed, so the search itself is what changes.",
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
