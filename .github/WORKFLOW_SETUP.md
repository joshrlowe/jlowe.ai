# Continuous integration

The [test workflow](workflows/test.yml) runs on pushes to `dev`, PRs into `dev` or `main`, a nightly schedule (06:17 UTC) and manual dispatch. The schedule runs from GitHub's default branch after release. No CI step deploys the application or changes the production database.

| Tier | Trigger                                                                  | Browser coverage                                                                    |
| ---- | ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| Fast | Integration push or documentation PR                                     | Chromium accessibility and Arrival, desktop and mobile smoke                        |
| Full | Application, UI, dependency, migration or workflow PR, nightly or manual | Chromium, Firefox, WebKit, two mobile smoke projects, Linux screenshots, Lighthouse |

Both tiers require lint, TypeScript, Jest coverage, dependency policy, all migrations, schema comparison, one production-mode build using local fixtures and every selected browser job. The single Test Summary job checks every result, including missing or cancelled upstream work. Failed browser runs retain reports for seven days. Lighthouse scores are advisory and its reports stay in Actions. Test builds expire after one day.

## Dependencies

Enable the GitHub dependency graph for the public repository. Dependency Review blocks newly introduced high or critical findings on PRs. Weekly Dependabot updates stay grouped. The npm lockfile audit runs independently of Snyk credentials and fails on registry or report errors. No live integration credentials are needed in GitHub Actions.

The December lockfile includes two high advisories. [The policy](../scripts/audit.mjs) warns only for the existing paths and versions through January 24, 2027. Critical findings, other high findings and expired exceptions fail the check. Remove exceptions as soon as compatible fixes pass testing.

- [Zod](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5) comes through Inngest and the Vercel Blob dependency chain. Validate background jobs and uploads when updating their packages.
- [parse5](https://github.com/advisories/GHSA-wp8c-jm64-5g84) comes through Jest's jsdom test environment. Validate the test runner before upgrading. Avoid a forced dependency downgrade.

See [local checks](../docs/development.md), [branch protection](BRANCH_PROTECTION.md) and [deployment](../docs/deployment.md).
