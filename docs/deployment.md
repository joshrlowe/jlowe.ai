# Release and recovery

## Review a change

1. Develop locally and inspect the branch diff. Push only when authorized. A branch push may create a Vercel preview. The stable integration host is [dev.jlowe.ai](https://dev.jlowe.ai).
2. Check the preview with sample data. Confirm the preview has isolated database and storage settings. Hosted previews reject outbound email even when provider credentials are present. The contact endpoint returns 503 instead of claiming delivery. Exercise both success and failure in mocked browser tests.
3. Review the PR, Test Summary, Vercel build, visual changes and any data changes. For release, open a PR from `dev` to `main`. Use the [branch protection guide](../.github/BRANCH_PROTECTION.md) to review enforcement separately.
4. A merge to `main` publishes production. Obtain the owner's release approval first. Record the previous healthy Vercel deployment and release commit before merging.
5. After Vercel reports a successful Production deployment, [the read-only smoke job](../.github/workflows/production-smoke.yml) checks project navigation, the contact dialog and the admin login redirect on desktop and mobile. Verify that GitHub received the deployment status event. If the integration does not emit that event, check these routes manually. The job never sends mail or changes infrastructure.

## Schema and infrastructure

The test build replays the migration history on a disposable database. It does not reconcile the production schema or apply migrations there. For data changes, review [the production baseline decision](decisions/0004-db-push-workflow-and-migration-baseline.md), confirm migration history and backup restorability, and prepare a separately approved, backward-compatible rollout before deploying dependent code.

Route 53 and the Vercel OIDC provider are defined in [Velocity Terraform](https://github.com/joshrlowe/velocity/tree/main/infra/terraform). Changes there require separate planning. This project does not apply Terraform. Keep SES and Bedrock access separate. Only production should receive live mail credentials.

## Recovery

If a deployment breaks a critical route, stop further releases, capture the failing commit, route and error, and seek authorization to restore the previous healthy Vercel deployment. Repeat smoke checks and revert the offending change through a PR. Application rollback leaves the database and uploaded files unchanged. Check compatibility first and use a separately reviewed data recovery plan if necessary.
