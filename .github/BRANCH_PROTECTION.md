# Review the main branch ruleset

[main.json](rulesets/main.json) is a disabled import template for `main`. GitHub controls live enforcement separately. Inspect the [repository rulesets](https://github.com/joshrlowe/jlowe.ai/settings/rules) before importing so you do not create a second copy.

1. Verify the latest PR into `main` reports **Test Summary** from GitHub Actions and **Vercel** from the intended Vercel project. Confirm that a failed upstream job fails the summary. Test a Dependabot PR as well. If Vercel skips previews for a bot, resolve that before making its status required.
2. In Settings → Rules → Rulesets, import the JSON as a disabled branch ruleset if it is missing. Review the rules alongside existing protection. Confirm the check sources match GitHub Actions (15368) and Vercel (8329).
3. After approval, enable the ruleset and confirm an out-of-date PR or failed check blocks merging. A solo owner can merge a clean PR after review. No second reviewer is required. No actors bypass the rules, and branch deletion and force pushes are blocked.
4. To reverse only this change, disable this ruleset. Preserve existing rules.

The single Test Summary job covers lint, types, coverage, migration replay and drift, build, dependency policy and the selected browser matrix. Do not require individual matrix job names, which change with the test tier.

When Release Please opens or updates a PR with `GITHUB_TOKEN`, GitHub can [hold its workflows for approval](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow). If Test Summary is missing, check the latest commit and review the diff. A maintainer can select **Approve workflows to run** on the PR. Wait for both required checks before merging. Keep the rules enabled.
