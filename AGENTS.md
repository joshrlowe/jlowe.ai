# Working on jlowe.ai

Shared instructions for Codex, Claude Code, Cursor and human contributors. Check the user's requested branch and scope first.

## Start here

- Run `git status --short --branch` and `git worktree list`. Respect other sessions' changes. For parallel work use a short-lived branch and a separate worktree per task. The design worktrees are older experiments.
- `dev` is the integration branch for dev.jlowe.ai. `main` deploys production on Vercel. A push can publish a preview. Keep unapproved releases local and do not merge, deploy, change cloud settings or apply production migrations without the owner's authorization.
- Use Node 24, npm and Docker Compose. From a new checkout run `npm run setup`, then `npm run dev`. See [development](docs/development.md) for credentials, fixtures and troubleshooting.

## Code boundaries

- Next.js Pages Router. The Arrival portfolio lives in `components/_design/stellar/` and the routes for home, About, archive and project details. Preserve the reduced-motion mode, static fallback, hash navigation, working mobile controls and no-JavaScript links. Verify changes to the actual animated scene on accelerated hardware.
- Project publishing uses `lib/stellarProjects.ts`, `lib/projectSelection.ts` and Prisma. Admin copy comes from `lib/siteCopy.ts`. Keep drafts, private email addresses, credentials and the retired résumé out of public responses and assets.
- Protect admin pages with middleware and admin APIs with server-side authorization. Keep validation and rate limiting on public mutations. Never send real test mail to the owner.
- Include migrations with schema changes. Preserve hand-written pgvector indexes and search triggers. Use the disposable database for tests. Never use a production dump as a fixture.
- AWS infrastructure lives in the separate Velocity Terraform tree. This repository consumes Vercel OIDC roles for SES and Bedrock. Keep credentials out of the repository, test fixtures, logs and PRs.

## Before handing off

Run `npm run check`. Exercise relevant browser flows with `npm run test:smoke` or the [full verification commands](docs/development.md). Review screenshot differences before changing baselines. Check `git diff --check` and include untracked files in the review. State the branch, affected routes, tests, exceptions, migrations and deployment status in the handoff. See [release and recovery](docs/deployment.md).
