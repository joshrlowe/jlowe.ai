export const work = [
  {
    name: "Code Repair Benchmark",
    tools: "Python, OpenAI, Anthropic, Gemini",
    slug: "cross-model-apr-benchmark",
    category: "Model evaluation",
    year: "2026",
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
    category: "Web development",
    year: "2025",
    tools: "Next.js, TypeScript, Prisma, PostgreSQL",
    github: "https://github.com/joshrlowe/ace-service-group",
    demo: "https://www.aceservice.group",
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
    tools: "Python, PyTorch, Flower, Opacus",
    github: "https://github.com/joshrlowe/MIA-Mitigation-in-Fed-Learning",
    slug: "mia-mitigation-in-fed-learning",
    category: "Machine learning privacy",
    year: "2025",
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
    tools: "PyTorch, LLaVA, Gradio",
    github: "https://github.com/joshrlowe/NutriLLaVA",
    slug: "nutrillava",
    category: "Computer vision",
    year: "2025",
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
    tools: "C, Linux kernel, procfs",
    slug: "barstool-scheduler",
    category: "Operating systems",
    year: "2023",
    summary:
      "I wrote a Linux kernel module that seats guests, assigns waiters, and keeps a crowded bar moving.",
    notes: [
      "Every table has eight seats. Parties arrive while waiters are still serving other guests, and a table has to be cleaned before another party can use it.",
      "I used kernel threads to model the waiters and a linked list for the queue. Shared state needed locking so two waiters couldn’t claim the same seats.",
      "I exposed the simulation through /proc so I could watch the queue, table occupancy, and waiter activity as the scheduler ran.",
    ],
  },
];
