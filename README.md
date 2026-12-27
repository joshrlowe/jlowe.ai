# jlowe.ai

[![Test Suite](https://github.com/joshrlowe/jlowe.ai/actions/workflows/test.yml/badge.svg)](https://github.com/joshrlowe/jlowe.ai/actions/workflows/test.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node.js Version](https://img.shields.io/badge/node-24-brightgreen.svg)](https://nodejs.org/)
[![Next.js](https://img.shields.io/badge/Next.js-15-black.svg)](https://nextjs.org/)

Josh Lowe’s portfolio, research archive and publishing tools. The Arrival homepage pairs a WebGL gravitational lens with a static fallback.

## Quick start

Use Node 24 and a running Docker daemon with Compose v2. No production credentials or data are needed.

```sh
npm run setup
npm run dev
```

Open [localhost:3000](http://localhost:3000). The development server uses the local database by default. See [development](docs/development.md), [CI](.github/WORKFLOW_SETUP.md), [release and recovery](docs/deployment.md) and [shared contributor instructions](AGENTS.md).

## Tech Stack

| Category        | Technologies                               |
| --------------- | ------------------------------------------ |
| **Framework**   | Next.js 15 (Pages Router)                  |
| **Database**    | PostgreSQL + Prisma ORM                    |
| **Auth**        | NextAuth.js (credentials)                  |
| **Styling**     | Tailwind CSS + CSS Variables Design System |
| **3D Graphics** | Three.js + @react-three/fiber              |
| **Animations**  | GSAP (scroll-triggered, entrance)          |
| **Analytics**   | @vercel/analytics (custom events)          |
| **Content**     | Markdown (react-markdown + GFM)            |
| **Deployment**  | Vercel                                     |

## Features

### Public Site

- **Home**: Arrival animation, introduction, selected projects and contact
- **Projects**: Technology filters, project archive and case studies
- **About**: Professional summary, skills, experience, certifications
- **Articles**: Blog with posts, playlists, comments, likes
- **Contact**: Contact form and information

### Admin Panel (`/admin`)

- Content management for all pages
- Project CRUD with bulk operations
- Articles/blog management
- Activity logging
- SEO settings

## Analytics

User engagement tracking powered by `@vercel/analytics` with 12 custom events.

### Custom Events

| Event               | Description                                 |
| ------------------- | ------------------------------------------- |
| `cta_click`         | Primary/secondary CTA button clicks         |
| `social_share`      | Twitter, LinkedIn, Facebook shares          |
| `link_copy`         | Article URL copied to clipboard             |
| `article_like`      | Article like button clicks                  |
| `article_view`      | Article page views with reading time        |
| `comment_submit`    | New comment submissions                     |
| `project_view`      | Project card clicks                         |
| `filter_change`     | Project filter/sort selections              |
| `scroll_depth`      | Reading progress milestones (25/50/75/100%) |
| `read_duration`     | Time spent reading articles                 |
| `external_link`     | Social/external link clicks                 |
| `search_query`      | Project search submissions                  |

### Reading Analytics

Article pages include comprehensive reading analytics via custom hooks:

- **Scroll depth tracking** with IntersectionObserver at 25%, 50%, 75%, 100% milestones
- **Read duration** with Page Visibility API (pauses when tab is inactive)
- **Completion tracking** to measure article engagement

### Usage

```javascript
import { trackEvent, ANALYTICS_EVENTS } from "@/lib/analytics";

// Track custom event
trackEvent(ANALYTICS_EVENTS.PROJECT_VIEW, {
  project_id: "123",
  project_title: "My Project",
});

// Or use helper functions
import { trackProjectView } from "@/lib/analytics";
trackProjectView("123", "My Project");
```

### Verification

View analytics in the [Vercel Dashboard](https://vercel.com) under Analytics > Custom Events.

## Project Structure

```
├── components/
│   ├── admin/           # Admin panel components
│   │   ├── shared/      # Reusable form components
│   │   ├── home/        # Home settings tabs
│   │   └── projects/    # Project management
│   ├── About/           # About page sections
│   ├── Articles/        # Blog components
│   ├── Project/         # Project components
│   ├── ui/              # Shared UI components (Button, Card, Badge)
│   └── _design/stellar/ # Arrival scene and portfolio layout
├── lib/
│   ├── analytics.ts     # Event tracking utility
│   ├── hooks/           # Custom React hooks
│   ├── utils/           # API handlers, validators, helpers
│   └── prisma.ts        # Database client
├── pages/
│   ├── api/             # API routes
│   │   ├── admin/       # Protected admin endpoints
│   │   └── ...          # Public endpoints
│   └── admin/           # Admin pages
├── prisma/
│   └── schema.prisma    # Database schema
├── styles/
│   └── globals.css      # Design system tokens
└── scripts/             # Migration and seed scripts
```

## Portfolio design

The live WebGL player and static fallback are in `components/_design/stellar/`. The public routes use the portfolio layout in `pages/_app.tsx`. The article pages retain the older layout and chat surface. Keep draft previews aligned with published project cards.

## Custom Hooks

Reusable React hooks in `lib/hooks/`:

| Hook                      | Description                                                             |
| ------------------------- | ----------------------------------------------------------------------- |
| `useScrollDepth`          | IntersectionObserver-based scroll tracking with configurable milestones |
| `useReadDuration`         | Page visibility-aware time tracking for read duration                   |
| `useReadingAnalytics`     | Composite hook combining scroll depth + read duration for articles      |
| `usePrefersReducedMotion` | Detects user's motion preference for accessible animations              |

### Example: Reading Analytics

```javascript
import { useReadingAnalytics } from "@/lib/hooks/useReadingAnalytics";

function ArticlePage({ slug, topic, readingTime }) {
  const articleRef = useRef(null);

  const { currentDepth, durationSeconds, formattedDuration } = useReadingAnalytics({
    articleRef,
    slug,
    topic,
    readingTime,
  });

  return (
    <article ref={articleRef}>
      {/* Article content */}
      <p>Reading progress: {currentDepth}%</p>
      <p>Time spent: {formattedDuration}</p>
    </article>
  );
}
```

## Development and verification

Run `npm run doctor` for setup diagnostics, `npm run check` for quick validation and `npm run check:full` for release verification. The [development guide](docs/development.md) lists all sandbox commands. See [browser testing](e2e/README.md) for browser installation and screenshot review.

Use `npm run dev:configured` only for intentional integration work after verifying the database and credentials in the environment. Background jobs are optional for portfolio development. See the [Inngest guide](lib/jobs/README.md).

## API Routes

### Public

- `GET /api/welcome` - Home hero content
- `GET /api/about` - About page content
- `GET /api/contact` - Contact info
- `GET /api/projects` - Projects list
- `GET /api/posts` - Articles list

### Admin (Protected)

- `GET|PUT /api/admin/site-settings` - Global settings
- `GET|PUT /api/admin/page-content` - Page content
- `GET|POST /api/admin/projects` - Projects CRUD
- `GET|PUT|DELETE /api/admin/projects/[id]` - Single project
- `POST /api/admin/projects/bulk` - Bulk operations

## Architecture Decisions

### Component Organization

- **Atomic Design**: UI primitives in `components/ui/`
- **Feature Modules**: Domain components grouped (Admin, About, Articles)
- **Shared Patterns**: Extracted to `admin/shared/` for consistency

### State Management

- Server state via API + `useState`/`useEffect`
- No external state library (YAGNI principle)

### Styling Strategy

- CSS Variables for theming (design tokens)
- Tailwind for utility classes
- Inline styles only for dynamic values

### Code Quality

Follows Martin Fowler's refactoring principles:

- Extract Component for reusable UI
- Extract Constants for magic values
- Composition over inheritance
- Small, focused functions

## Deployment

Vercel serves `dev.jlowe.ai` from `dev` and `jlowe.ai` from `main`. See [release and recovery](docs/deployment.md) for approval, verification and rollback steps.
