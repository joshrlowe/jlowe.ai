# Release and recovery

## Review a change

1. Develop locally and inspect the branch diff. Push only when authorized. A branch push may create a Vercel preview. The stable integration host is [dev.jlowe.ai](https://dev.jlowe.ai).
2. Follow the [isolation checks](#preview-isolation) before writing sample data. Hosted previews reject outbound email even when provider credentials are present. The contact endpoint returns 503 instead of claiming delivery. Exercise both success and failure in mocked browser tests.
3. Review the PR, Test Summary, Vercel build, visual changes and any data changes. For release, open a PR from `dev` to `main`. Use the [branch protection guide](../.github/BRANCH_PROTECTION.md) to review enforcement separately.
4. A merge to `main` publishes production. Obtain the owner's release approval first. Record the previous healthy Vercel deployment and release commit before merging.
5. After Vercel reports a successful Production deployment, [the read-only smoke job](../.github/workflows/production-smoke.yml) checks project navigation, the contact dialog and the admin login redirect on desktop and mobile. Verify that GitHub received the deployment status event. If the integration does not emit that event, check these routes manually. The job never sends mail or changes infrastructure.

## Preview isolation

Check Vercel's effective environment for the preview branch, including overrides and integration-managed variables. Compare private settings in memory. Keep credentials and database identifiers out of logs and PRs.

- **Database** — Check the resource behind `DATABASE_URL`. Prisma Postgres can route different clusters through the same hostname and database name. Compare provider resource IDs or, where permitted, compare `SELECT system_identifier FROM pg_catalog.pg_control_system()` using each connection. Distinct cluster IDs confirm separate clusters. Different passwords alone do not establish isolation.
- **Uploads** — Confirm the preview's `BLOB_READ_WRITE_TOKEN` belongs to a separate Blob store. Two tokens for one store still allow shared writes. If any nonproduction environment has production access, skip hosted upload tests. Use mocks until the owner approves separate stores and the relevant previews have been redeployed and rechecked.

## Schema and infrastructure

The test build replays the migration history on a disposable database. It does not reconcile the production schema or apply migrations there. For data changes, review [the production baseline decision](decisions/0004-db-push-workflow-and-migration-baseline.md), confirm migration history and backup restorability, and prepare a separately approved, backward-compatible rollout before deploying dependent code.

Route 53 and the Vercel OIDC provider are defined in [Velocity Terraform](https://github.com/joshrlowe/velocity/tree/main/infra/terraform). Changes there require separate planning. This project does not apply Terraform. Keep SES and Bedrock access separate. Only production should receive live mail credentials.

## Before releasing authenticator support

1. Check the connected database and a usable restore point. Apply only the reviewed additive [admin MFA migration](../prisma/migrations/20261230000000_admin_mfa/migration.sql) under the target environment's approval. Verify the table and foreign key before deploying. The login query and readiness check require it.
2. Give Preview and Development different random `NONPROD_AUTH_SECRET` values. Keep `NEXTAUTH_SECRET` confined to Production. Existing immutable builds retain their original settings. Rotate the previously shared production secret in a separately approved release and retire stale deployments where appropriate.
3. Provision a persistent, independently generated 32-byte hex `ADMIN_MFA_KEY` for each database. Escrow that key separately from the database in the owner's secret manager. Only environments sharing a database should share its MFA key. Keep production keys out of nonproduction and CI. Never overwrite an existing MFA key without a verified re-encryption and recovery plan.
4. Check `/api/health`, login, enrollment and recovery, including old session denial. Each admin opts in using the [dashboard instructions](development.md#two-step-verification). Once any account enrolls, a pre-MFA application build would allow password-only access. Use an MFA-aware rollback target, or restrict all admin and authentication traffic before any incompatible rollback.

## Recovery exercise

Use `npm run build:test` followed by `npm run test:recovery`. The drill restores a custom PostgreSQL archive into a new database in the test container. It checks project rows, migration names, index definitions and triggers, verifies a sample upload after deletion and restoration, then routes a loopback proxy between two local servers running the test build. A simulated schema failure on the restored copy must fail the probe. Traffic is then returned to the healthy server and checked. The drill removes its generated database and files. This measures local failover only.

For hosted recovery, inspect **Backups → Point in time** for the exact database before relying on retention. [Prisma's plan limits](https://www.prisma.io/docs/postgres/database/point-in-time-recovery) give eligible Free databases up to 12 hours of history, no daily snapshots and a ten-minute delay. Older databases may lack a window. Record the actual oldest and newest times, test date, duration and acceptable data loss. If the window is missing or too short, arrange an independent encrypted backup or a suitable plan before a risky change.

With approval, restore to a fresh, access-restricted recovery database, disable outbound integrations and compare the schema, project data, constraints and indexes. Keep live data out of developer and CI fixtures. For Blob, preserve a separate protected archive with object paths, content types and SHA-256 checksums. Restore a sample to an isolated path, fetch and compare bytes, verify references, and clean up the drill. A Vercel code rollback does not restore database rows or uploaded objects. Never replace live data during a rehearsal.

## Recovery

1. Pause releases. Record the failing route, error and current commit. Run `vercel inspect https://jlowe.ai` and `vercel rollback status jlowe-ai` in the linked project. Confirm the previous healthy deployment ID, project, production target, Ready state and original commit in Vercel. Check that it previously served the production domain.
2. Confirm the previous build can use the current schema, uploaded files and configuration. [Instant Rollback](https://vercel.com/docs/instant-rollback) moves traffic to an existing deployment. It leaves database changes and uploads in place. Handle incompatible data changes under a separately approved recovery plan.
3. **Only with explicit rollback approval**, run `vercel rollback <previous-healthy-deployment-id>` in the correct team scope. Check `vercel rollback status jlowe-ai` and inspect the live domain again to verify the deployment ID.
4. Run `npx playwright test --config=playwright.production.config.ts` and recheck the failing route. Record the result. Revert or fix the offending change through a PR.
5. Automatic production domain assignment pauses after rollback. Review the corrected deployment, obtain release approval and run `vercel promote <approved-deployment-id>` to resume it. Verify the domain, commit and smoke checks again.

## Operational readiness

See [monitoring, backup activation and recovery](resilience.md) for the development enrollment policy, production schema discrepancies and rehearsal steps. A healthy readiness endpoint alone does not certify schema parity.
