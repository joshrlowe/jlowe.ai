# Review the main branch ruleset

[main.json](rulesets/main.json) is an **inactive** GitHub ruleset template. Local edits and pushing a branch do not install it. Leave the existing settings in place until the owner has reviewed the change and GitHub has observed both checks.

1. Verify the latest PR into `main` reports **Test Summary** from GitHub Actions and **Vercel** from the intended Vercel project. Confirm that a failed upstream job fails the summary. Test a Dependabot PR as well. If Vercel skips previews for a bot, resolve that before making its status required.
2. In Settings → Rules → Rulesets, import the JSON as a new disabled branch ruleset. Review the effective rules alongside existing protection. Bind the Vercel check to the correct integration in GitHub.
3. After approval, enable the ruleset and confirm an out-of-date PR or failed check blocks merging. A solo owner can merge a clean PR after review. No second reviewer is required. No actors bypass the rules, and branch deletion and force pushes are blocked.
4. To reverse only this change, disable this ruleset. Preserve existing rules.

The single Test Summary job covers lint, types, coverage, migration replay and drift, build, dependency policy and the selected browser matrix. Do not require individual matrix job names, which change with the test tier.
