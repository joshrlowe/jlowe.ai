# Claude Code

@AGENTS.md

Start with the shared guidance above. See [local commands](docs/development.md) and [release review](docs/deployment.md). The notes below describe the optional services and legacy article layout.

## Architecture

### Routing layout (Pages Router)

- `pages/api/*` — public endpoints. `pages/api/admin/*` — admin endpoints, all wrapped with `withAuth` from `lib/utils/authMiddleware.ts`.
- `middleware.ts` — runtime guard for `/admin/:path*` (redirects to `/admin/login` on missing JWT).
- `lib/auth.ts:requireAuth` always returns `props: {}` — protection lives in middleware, not in `getServerSideProps`. This is intentional to avoid build-time module-loading issues.
- `pages/_app.tsx` swaps layouts: admin (`/admin/*`), Arrival portfolio (home, About, archive and detail pages), and default (header + footer + ChatWidget).

### API handler patterns (`lib/utils/`)

- `createApiHandler({ GET, POST, ... })` — method routing + uniform error handling via `handleApiError`.
- `withAuth(handler)` — wraps any handler to require a NextAuth JWT (returns 401 if missing).
- `checkRateLimit(req, res, { maxRequests, windowSeconds, keyPrefix })` — Upstash sliding-window. Login and contact have database counters when Redis is absent. Other protected hosted routes deny requests if limits cannot be checked.
- Validators: `validateRequiredFields`, `validateEmail`, `validateMaxLength`, `combineValidations`.

### RAG pipeline (`lib/rag/`)

`sources.ts` (Prisma rows → markdown) → `chunker.ts` (structure-aware) → `embed.ts` (Bedrock Titan v2, 1024-dim) → `upsert.ts` (SHA-256 content-hash gate, atomic delete+insert in a transaction) → query path: `vector-search.ts` runs vector + keyword in parallel, merges via `rrf.ts` (k=60, top-20), then `rerank.ts` reranks to top-K.

The `KnowledgeChunk` model uses raw SQL throughout because **pgvector and tsvector aren't first-class in Prisma**. Important consequences:

- The `id` is generated in JS via `randomUUID()` and injected by raw SQL — Prisma's `@default` is bypassed. Don't rely on Prisma create helpers for inserts.
- The `tsv` column is auto-populated by a Postgres trigger; the migration that creates it is hand-written.
- The `embedding` column is `vector(1024)`; serialize with the `vectorLiteral([...])` helper (`'[0.1,0.2,...]'::vector`).

### Background jobs (`lib/jobs/`, `pages/api/inngest.ts`)

Inngest is the only platform for async work. Functions are registered in the `serve(...)` handler at `pages/api/inngest.ts`. The typed `Events` union in `lib/jobs/events.ts` is the source of truth for event names — adding a new event means updating the union and the function's trigger list.

Local dev requires **two terminals**: `npm run dev` (Next + the serve handler at `/api/inngest`) and `npm run jobs:dev` (Inngest dev server polling that handler). Dashboard at `http://localhost:8288`.

The client tolerates a missing `INNGEST_EVENT_KEY` in dev. Admin API routes wrap every `inngest.send(...)` in `try/catch` so a missing key or transient outage **never breaks the HTTP request** — the warning is logged and the request returns its normal status.

The current function `regenerateEmbeddings` reacts to `content/*.{published,updated,deleted,upserted}` events emitted from admin routes. A `knowledge/reindex.requested` event with no `sourceType` fans out one event per source so they re-embed in parallel under a `concurrency: { limit: 5 }` budget.

### LLM stack

Chat, moderation and intent classification use the Bedrock Haiku 4.5 inference profile in `lib/aws/bedrock-config.ts`. The default region is `us-east-1`. Local sandbox commands intentionally clear provider credentials.

### Chat funnel (`/api/chat`)

Streaming SSE endpoint with three event types: `text` deltas, an optional `meeting_booking` event, and a final `citations` event. Pipeline per request:

1. Upsert `ChatSession` keyed on `chat_session_id` cookie (HttpOnly, set by `lib/observability/session.ts`).
2. In parallel: persist user `ChatMessageRow`, classify intent, run RAG.
3. Build system prompt with retrieved context + numbered citations.
4. Expose `book_meeting` tool **only** if intent is `evaluating` and `bookingOffered = false`. Tool input → Cal.com URL via `lib/chat/tools.ts:getCalcomBookingUrl`.
5. Persist assistant message + update session in a single `prisma.$transaction`.

Nightly digest of qualified sessions: `pages/api/cron/qualified-leads-digest.ts`, scheduled in `vercel.json`. Auth: `Authorization: Bearer ${CRON_SECRET}`. **Intentionally on Vercel Cron, not Inngest** (see `lib/jobs/README.md`).

### Comment moderation (`lib/moderation/`)

Every comment scored on four axes (spam/toxicity/offTopic/pii) by Claude Haiku 4.5, then `policy.ts:decide(scores)` routes to `approved` | `held` | `rejected`. Held comments surface in `/admin/comments`.

The legacy `Comment.approved` boolean is kept for backwards compat and **mirrored on every write** as `approved = (moderationStatus === "approved")`. Public reads filter on `moderationStatus = "approved"`; new code should prefer that column.

**Fail-open**: any moderation failure (timeout, Bedrock outage, malformed model output) → status=`held`, model=`"error"`, scores=null. The pipeline never auto-rejects on infrastructure failure.

### Observability (`lib/observability/langfuse.ts`)

Lazy-imported singleton with frozen no-op handles when `LANGFUSE_PUBLIC_KEY` / `LANGFUSE_SECRET_KEY` are missing. Every operation is wrapped in try/catch — observability failures never propagate. The chat handler creates one trace per request and threads it down through `searchKnowledge`, `classifyIntent`, and `streamChatResponse` so all spans nest under one trace.

### Config (`lib/config.ts`)

`getConfig()` is the single entry point for env vars. Required: `DATABASE_URL` (or `PRISMA_DATABASE_URL`), `NEXTAUTH_SECRET`. Optional groups (`langfuse`, `funnel`, `calcom`, `inngest*`) return `null` when their required keys are missing — callers branch on null. AWS credentials are **not** validated here; see "LLM stack" above.

## Critical gotchas

- **Local sandbox commands apply Prisma migrations. Production does not apply them automatically.** `prisma/migrations/` is committed so migration history is captured in source control, yet neither `postinstall` nor `build` runs `prisma migrate deploy` — production schema changes are applied via `prisma db push` + manual ops (see `docs/decisions/0004-db-push-workflow-and-migration-baseline.md`). When you change the schema, still commit a matching migration alongside it so history stays replayable.
- **`postinstall` runs `prisma generate`** and `npm run build` runs it again — don't `cp` `node_modules` between machines without re-generating.
- **TypeScript migration is complete** (commit `357d857`). The `lint:nocheck` script greps for `@ts-nocheck` in `components/`, `pages/`, `lib/`, and `middleware.ts` and fails if any reappear. Don't reintroduce them.
- **Jest's `moduleNameMapper` strips explicit `.js` extensions** (`'^@/(.*)\\.js$' → '<rootDir>/$1'`). This is a workaround because source files were migrated to `.ts` while many call sites still write `from "./foo.js"`. If a test fails with "module not found" for a relative import, check the extension mapping.
- **Heavy mocking infrastructure** in `jest.setup.js` and `__mocks__/`: Three.js, react-three/fiber, react-three/drei, GSAP, Prisma, Next.js Image/Link/router/head, react-toastify, react-typed, react-text-transition. The `lib/hooks` mock returns `prefersReducedMotion: true` so animations are skipped. New tests for components touching these libs don't need extra setup.
- **Coverage threshold** is 70% for each global metric. Run `npm run test:coverage`.
- **WebGL** must initialize in the browser and preserve the static fallback. Check [the visual guide](e2e/README.md).
