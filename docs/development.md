# Local development

Use Node 24, npm, Bash and Docker Compose v2 on macOS or Linux. Start Docker Desktop or the Docker daemon first.

```sh
npm run setup
npm run dev
```

Setup installs the lockfile, generates Prisma Client, starts PostgreSQL 17 with pgvector, applies migrations and inserts missing fixture rows. No cloud credentials, copied environment files or production data are needed. Open [the local portfolio](http://localhost:3000) or [admin](http://localhost:3000/admin/login). Use the local admin address printed during setup and the password in the ignored file `.env.sandbox-password`. Each checkout has its own sandbox login. Keep the password out of screenshots and logs.

To change the password for the account you’re signed in to, open **Admin dashboard → Quick actions → Change password**. Enter the current password and confirm the new one. Saving ends all admin sessions for that account. Local, dev and production accounts are separate. Changing a local password leaves the original setup file untouched, so save the new password in your password manager.

### Two-step verification

Open **Quick actions → Two-step verification → Set up authenticator**. Scan the QR code in your authenticator app or enter the manual key. Store the eight single-use recovery codes separately from the device. Enter the current password and the app code to finish. Nothing changes until confirmation. Sign back in with the next code. Keep setup screens out of reports, screenshots and logs.

- **Lost device** — Sign in with your password and an unused recovery code. Within five minutes, select **Replace authenticator** to enroll a replacement and invalidate the old codes.
- **Forgotten password** — Select **Forgot password?** on the login screen. You need the account email, a fresh authenticator code and one unused recovery code. A successful reset invalidates old sessions and keeps two-step verification enabled.
- **Missing both proofs or never enrolled** — There is no public override. The owner must verify control of the hosting account independently before any manually approved recovery. Never send passwords, QR codes or recovery codes through chat or a ticket.

The local sandbox stores a separate encryption key in the ignored `.env.sandbox-mfa-key`. Keep it while using the local database. Changing a session key signs users out. Changing the encryption key without migrating enrolled seeds will prevent authenticator verification.

| Command                              | Purpose                                                                             |
| ------------------------------------ | ----------------------------------------------------------------------------------- |
| `npm run doctor`                     | Check Node, dependencies, generated client and Docker                               |
| `npm run db:up`                      | Start the development container                                                     |
| `npm run db:seed`                    | Apply pending development migrations and insert missing examples                    |
| `npm run dev`                        | Prepare the local database and launch Next.js on loopback                           |
| `npm run check`                      | Lint, enforce TypeScript checks and run Jest                                        |
| `npm run audit:policy`               | Check the lockfile against the npm registry                                         |
| `npm run build:test`                 | Check migrations against the test DB and build with fixtures                        |
| `npm run test:recovery`              | After a test build, restore fixtures to a disposable database and exercise fallback |
| `npm run test:smoke`                 | Exercise desktop and mobile Chrome on a dedicated local server                      |
| `npm run check:full`                 | Run the audit, lint, types, coverage, build, browser matrix and Linux visual checks |
| `docker compose --profile test down` | Stop both databases while preserving the development volume                         |

## Isolation

The Compose project `jlowe-sandbox` binds only to loopback. Development uses port 55432 and a persistent volume. Browser tests use port 55433 and an in-memory database cleared on container shutdown. Worktrees share these two databases. Stop the dev server before testing or building in the same directory. Both Next commands write to `.next` and tests use port 3000 by default. Separate worktrees can override the test port with `PLAYWRIGHT_PORT`.

The sandbox sets database URLs before Prisma or Next can load a checkout's environment files. It disables email, clears integration credentials and supplies a temporary auth secret. Restarting the server invalidates local sessions. Repeated seeding preserves existing edits. To recreate just the test schema, run `docker compose stop test` then `npm run db:test`.

For deliberate integration work, `npm run dev:configured` uses the normal Next environment. Verify every target before using that command, raw Prisma commands, the original seed scripts or `npm run build`. They may read a remote database from existing environment files. See [.env.example](../.env.example). Start `npm run jobs:dev` separately only when working with Inngest.

## Browser checks

Install local browsers once with `npx playwright install chromium firefox webkit`. Linux also needs Playwright system dependencies. See the [browser guide](../e2e/README.md) for focused suites and screenshot review.

If Docker reports a port conflict, identify the existing service before changing anything. Never switch to an external database to get tests passing. If a migration fails, examine the exact error and the committed SQL before retrying. The drift check permits only the two indexes maintained in raw SQL.
