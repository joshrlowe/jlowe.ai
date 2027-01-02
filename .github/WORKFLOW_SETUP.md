# Continuous integration

The [test workflow](workflows/test.yml) runs on pushes to `dev`, PRs into `dev` or `main`, a nightly schedule (06:17 UTC) and manual dispatch. The schedule runs from GitHub's default branch after release. No CI step deploys the application or changes the production database.

| Tier | Trigger                                                                  | Browser coverage                                                                    |
| ---- | ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| Fast | Integration push or documentation PR                                     | Chromium accessibility and Arrival, desktop and mobile smoke                        |
| Full | Application, UI, dependency, migration or workflow PR, nightly or manual | Chromium, Firefox, WebKit, two mobile smoke projects, Linux screenshots, Lighthouse |

Both tiers require lint, TypeScript, Jest coverage, dependency policy, all migrations, schema comparison, one production-mode build using local fixtures and every selected browser job. The single Test Summary job checks every result, including missing or cancelled upstream work. Failed browser runs retain reports for seven days. Lighthouse scores are advisory and its reports stay in Actions. Test builds expire after one day.

## Dependencies

Weekly version updates for npm and GitHub Actions target `dev`. GitHub still directs [security updates](https://docs.github.com/en/code-security/tutorials/secure-your-dependencies/customizing-dependabot-prs) to the default branch. Review their fixes on dev first. Check existing PRs for superseded changes before merging. The dependency review action runs on PRs only.

Enable the GitHub dependency graph for the public repository. Dependency Review blocks newly introduced high or critical findings on PRs. Weekly Dependabot updates stay grouped. The npm lockfile audit runs independently of Snyk credentials and fails on registry or report errors. No live integration credentials are needed in GitHub Actions.

Run `npm run audit:policy` for the same lockfile audit as CI. Every high or critical finding blocks the build. There is no advisory allowlist.

Keep the [scoped overrides](../package.json) under review when updating their parents. Remove each pin once a clean install independently resolves a patched dependency and the checks pass.

- Inngest and Vercel Blob's CLI configuration dependency use [Zod](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5) 4.6.7. Inngest still uses Zod's v3 compatibility exports. Recheck job registration, event handling and uploads when updating these packages.
- Jest's jsdom and its types resolve [parse5](https://github.com/advisories/GHSA-wp8c-jm64-5g84) 8.1.1. Exercise the full Jest suite on Node 24 when updating the DOM environment.
- The Jest, ESLint and instrumenter dependency trees require patched glob, minimatch and semver. The OpenTelemetry SDK and auto-instrumentation versions keep HTTP instrumentation at 0.222.0 or later. Check every installed copy with `npm ls glob minimatch semver @opentelemetry/instrumentation-http` and audit the lockfile after changing these overrides.

## Monitoring

The Site health workflow requests each site every 15 minutes once the workflow is on the default branch. GitHub can delay scheduled runs. It checks database readiness, home and login pages and signed-out dashboard redirects. The private dev homepage must redirect to login. Each failed probe retries twice before failing the job with the affected endpoint and a recovery link. Enable GitHub Actions failure notifications for the responsible account and verify delivery before relying on alerts. No mail service credentials are used. The scheduled and manually dispatched test suite also runs the disposable recovery drill.

See [local checks](../docs/development.md), [branch protection](BRANCH_PROTECTION.md) and [deployment](../docs/deployment.md).

The [encrypted archive workflow](workflows/preview-backup.yml) is opt-in and preview-only. See the [activation and recovery guide](../docs/resilience.md). The dev test build runs archive integrity checks. Full Chromium coverage also exercises mandatory enrollment. Keep the glob override at a patched release outside the affected ranges for [GHSA-ph72-6qx5-m2gq](https://github.com/advisories/GHSA-ph72-6qx5-m2gq) and [GHSA-w4g8-mp59-hhc3](https://github.com/advisories/GHSA-w4g8-mp59-hhc3).
