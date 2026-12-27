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

## Recovery

1. Pause releases. Record the failing route, error and current commit. Run `vercel inspect https://jlowe.ai` and `vercel rollback status jlowe-ai` in the linked project. Confirm the previous healthy deployment ID, project, production target, Ready state and original commit in Vercel. Check that it previously served the production domain.
2. Confirm the previous build can use the current schema, uploaded files and configuration. [Instant Rollback](https://vercel.com/docs/instant-rollback) moves traffic to an existing deployment. It leaves database changes and uploads in place. Handle incompatible data changes under a separately approved recovery plan.
3. **Only with explicit rollback approval**, run `vercel rollback <previous-healthy-deployment-id>` in the correct team scope. Check `vercel rollback status jlowe-ai` and inspect the live domain again to verify the deployment ID.
4. Run `npx playwright test --config=playwright.production.config.ts` and recheck the failing route. Record the result. Revert or fix the offending change through a PR.
5. Automatic production domain assignment pauses after rollback. Review the corrected deployment, obtain release approval and run `vercel promote <approved-deployment-id>` to resume it. Verify the domain, commit and smoke checks again.
