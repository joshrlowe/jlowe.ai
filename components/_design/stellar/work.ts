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
    summary: "A model that measures a beating heart on MRI before answering questions about it.",
    notes: [
      "How much blood does the heart pump with each beat? A convincing description of the scan can’t answer that. At UCF’s AI MIND Lab, we trained a vision-language model to call cardiac imaging tools and use their measurements in its answers.",
      "As co-first author, I built the evaluation benchmark from three public cardiac MRI datasets. I derived 11,531 answers from clinical guidelines and kept each patient’s scans in a single split. I also helped train the model through supervised fine-tuning and reinforcement learning.",
      "On our benchmark, CineMR reached 39.24% mean diagnostic accuracy, compared with 6.47% for MedGemma. The gap shows where measurements helped and how much room remains for improvement.",
    ],
  },
  {
    name: "Code Repair Benchmark",
    slug: "cross-model-apr-benchmark",
    category: "Machine learning",
    summary:
      "Five AI models tried to fix each other’s bugs. The hardest cases mixed human and AI mistakes.",
    notes: [
      "A coding model may have seen a public benchmark during training. To give it a fresh problem, I built a framework that introduces new bugs into SWE-bench Lite tasks at evaluation time.",
      "I rotated five models through two roles, writing bugs and fixing them. On the first attempt, they solved 13.3% of model-written bugs and 5.5% of human bugs. When both appeared in the same task, the rate fell to 1.6%.",
      "I also measured whether models had an advantage on their own bugs. One model fixed its own mistakes 9.9 percentage points more often than mistakes introduced by its peers.",
    ],
  },
  {
    name: "Ace Service Group",
    slug: "ace-service-group",
    category: "Web & apps",
    summary:
      "A contractor’s portfolio that turns a finished job into a photo gallery and a new quote request.",
    notes: [
      "I built the public website and publishing dashboard for a construction company in Lansdale, Pennsylvania. The team can post photos of completed jobs, revise service pages and update contact information without waiting for a developer.",
      "Quote requests land in the same dashboard, where staff can review each inquiry and add private notes. I used Next.js, Prisma and PostgreSQL for that workflow and animated the company’s playing card logo in Three.js.",
    ],
  },
  {
    name: "Privacy in Federated Learning",
    slug: "mia-mitigation-in-fed-learning",
    category: "Machine learning",
    summary: "In one overfit classifier, adding noise made training examples easier to recognize.",
    notes: [
      "I trained image classifiers across simulated clients to test whether someone could tell which images the model had seen. The experiment used Wide ResNets on CIFAR-100, with Flower coordinating training and Opacus adding differential privacy.",
      "In the overfit configuration, classification accuracy fell from 54.8% to 7.5% when I enabled the privacy mechanism. At the same time, membership inference accuracy rose from 70.6% to 84.3%.",
      "The model’s confidence differed more sharply between familiar and unseen images. That gap made membership easier to infer in this particular training setup.",
    ],
  },
  {
    name: "NutriLLaVA",
    slug: "nutrillava",
    category: "Machine learning",
    summary: "Could a vision model make dinner with just the ingredients in a photo?",
    notes: [
      "I built a meal planner that identifies ingredients, writes a recipe, checks dietary constraints and revises the result. I tested two versions of LLaVA with four dietary profiles and 40 synthetic photos of refrigerators and pantries.",
      "In a review of 80 outputs per model, 62 recipes from LLaVA 1.6 met the requirements, up from 26 with LLaVA 1.5. The biggest difference was spotting what was actually on the shelf. Even a nutritionally sound recipe fails if it needs an ingredient you don’t have.",
    ],
  },
  {
    name: "Pitch Vision",
    slug: "pitch-recognition",
    category: "Machine learning",
    summary: "Was the model recognizing the pitch or remembering the game?",
    notes: [
      "I fine-tuned an X3D-S video model on 5,752 MLB broadcast clips to predict pitch type, speed and outcome. When I checked the published data split, I found that all 20 games appeared in both training and testing.",
      "I rebuilt the evaluation around five folds, holding out entire games each time. Pitch-type macro-F1 fell from 0.628 to 0.365, and average speed error rose from 3.84 to 5.36 mph.",
      "Testing on unseen games gave me a better estimate of how well the model would work on the next broadcast.",
    ],
  },
  {
    name: "The DoorKey Problem",
    slug: "doorkey-ppo",
    category: "Machine learning",
    summary: "Taking away one action helped an agent solve every test layout on an 8×8 grid.",
    notes: [
      "In MiniGrid’s DoorKey task, an agent must find a key, unlock a door and reach the goal. I trained agents with proximal policy optimization and tested which actions got in the way of learning.",
      "When I disabled dropping the key, agents trained with three different random seeds solved every 8×8 test layout in about 18 steps on average. Removing a different unused action had little effect.",
      "On a 16×16 grid, disabling both actions raised average success from zero to 11.8%. The agent still found the goal too rarely to learn a reliable route.",
    ],
  },
  {
    name: "PowerInfer on Apple Silicon",
    slug: "powerinfer",
    category: "Machine learning",
    summary: "The same neurons kept lighting up across prompts. Did that make inference faster?",
    notes: [
      "PowerInfer takes advantage of a small group of frequently active neurons. With three classmates, I measured how consistently those neurons appeared in 7B and 13B language models as the prompts changed.",
      "I built the experiment pipeline and established local llama.cpp baselines on an Apple M4 Max. In our CPU tests, llama.cpp delivered roughly 15–18 tokens per second. PowerInfer ranged from 0.77 to 20.59.",
      "We reproduced the concentration of activity in a small set of neurons. The speed benefit depended heavily on the prompt.",
    ],
  },
  {
    name: "Visual Prompt Injection Literature Review",
    slug: "visual-prompt-injections",
    category: "Literature review",
    summary: "How should an AI system interpret a request when part of it is in a picture?",
    notes: [
      "Jackson Gates and I reviewed how vision-language models handle instructions spread across images and text. We grouped the studies by whether the instruction came from visible lettering, visual context or a combination of the two inputs.",
      "The hardest cases to evaluate were those where the picture changed the meaning of the accompanying text. We identified a gap in how multimodal systems are tested and recommended evaluating the combined request.",
    ],
  },
  {
    name: "World Model Literature Review",
    slug: "world-models",
    category: "Literature review",
    summary: "When does it pay for an agent to imagine its next move?",
    notes: [
      "A world model predicts what might happen after an action. With three classmates, I reviewed 14 studies to see when searching those predictions helps an already trained agent make better decisions.",
      "We separated the benefits of learning a model from the benefits of planning with it. In studies that tested the same trained agent with and without search, extra planning sometimes improved performance and sometimes made it worse.",
      "We proposed comparisons that hold the compute budget fixed and test two abilities separately, generating promising actions and ranking them.",
    ],
  },
  {
    name: "Barstool Scheduler",
    slug: "barstool-scheduler",
    category: "Systems",
    summary:
      "A crowded bar became a Linux scheduling problem. Two waiters can’t give away the same seat.",
    notes: [
      "I built a Linux kernel module that simulates parties arriving, sharing eight-seat tables and waiting for service. Each waiter runs in a separate kernel thread and draws from a shared queue.",
      "I used locks to keep two waiters from assigning the same seats and tracked when tables were ready for new guests. A live view through /proc let me watch the queue, occupancy and waiter activity as the simulation ran.",
    ],
  },
  {
    name: "jlowe.ai",
    slug: "jlowe-ai",
    category: "Web & apps",
    summary: "A WebGL sky behind a portfolio I can update without redeploying.",
    notes: [
      "I built the site around a continuous camera move from the opening flight to the project gallery and the eclipse. A WebGL shader bends starlight around the lens, and a separate pass keeps individual stars sharp as the scene changes.",
      "I also built a publishing dashboard with Next.js, Prisma and PostgreSQL. A single edit updates the project’s homepage preview, archive card and detail page. Browsers without WebGL see stills from the same scenes.",
    ],
  },
  {
    name: "SWESphere",
    slug: "swesphere",
    category: "Web & apps",
    summary: "Short posts and live notifications across the browser and the phone.",
    notes: [
      "I worked on a social platform for sharing 140-character posts. The SvelteKit web client and Flutter mobile app use the same accounts, posts and activity data, with interfaces in more than a dozen languages.",
      "WebSockets deliver notifications as activity happens. Flask and FastAPI serve the clients, while Celery handles background work so users can keep reading and posting.",
    ],
  },
  {
    name: "C Shell",
    slug: "c-shell",
    category: "Systems",
    summary:
      "A Unix shell built from scratch, from the first keystroke to a three-command pipeline.",
    notes: [
      "Jacob Nemeth and I wrote a shell in C that parses commands, expands environment variables and home directories, and searches PATH for executables.",
      "We ran external programs in child processes and connected them with pipes and file redirection. The shell supports pipelines of up to three commands, tracks background jobs and handles built-ins such as cd in the parent process.",
    ],
  },
  {
    name: "Hacked News",
    slug: "hacked-news",
    category: "Web & apps",
    summary: "A Hacker News reader that fetches stories before anyone opens the feed.",
    notes: [
      "I moved story collection into a scheduled job. Readers can open the latest saved feed and vote on stories without waiting for a request to the Hacker News API.",
      "I built the app with Flask and SQLite, added sign-in and reader permissions with Auth0, and deployed it on Ubuntu behind Nginx and Gunicorn.",
    ],
  },
];
