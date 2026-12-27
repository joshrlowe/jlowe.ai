import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

// Narrow, temporary exceptions for the two advisories in the December lockfile.
// Never exempt an entire dependency, a newly introduced path or a critical issue.
const exceptions = {
  "https://github.com/advisories/GHSA-mrhx-c7xc-m3w5": {
    "node_modules/inngest/node_modules/zod": "3.25.76",
    "node_modules/@vercel/cli-config/node_modules/zod": "4.1.11",
  },
  "https://github.com/advisories/GHSA-wp8c-jm64-5g84": {
    "node_modules/parse5": "7.3.0",
  },
};
const expires = "2027-01-25";
const { packages } = JSON.parse(readFileSync("package-lock.json", "utf8"));
const result = spawnSync(
  "npm",
  [
    "audit",
    "--package-lock-only",
    "--fetch-retries=1",
    "--fetch-timeout=20000",
    "--json",
    "--audit-level=high",
  ],
  {
    encoding: "utf8",
    maxBuffer: 16 * 1024 * 1024,
    stdio: ["ignore", "pipe", "inherit"],
  }
);
if (![0, 1].includes(result.status)) throw result.error ?? new Error("npm audit failed");
const report = JSON.parse(result.stdout);
if (report.error || !report.vulnerabilities || !report.metadata?.vulnerabilities) {
  throw new Error("npm audit did not return a vulnerability report");
}
console.log(report.metadata.vulnerabilities);
let findings = 0;
for (const entry of Object.values(report.vulnerabilities)) {
  for (const issue of entry.via) {
    // String entries refer to another package in this same report.
    if (typeof issue === "string" || !["high", "critical"].includes(issue.severity)) continue;
    findings++;
    const known = exceptions[issue.url];
    const accepted =
      issue.severity === "high" &&
      Date.now() < Date.parse(expires) &&
      known &&
      entry.nodes.length &&
      entry.nodes.every(
        (path) => Object.hasOwn(known, path) && known[path] === packages[path]?.version
      );
    const message = `${entry.name}: ${issue.url} (${entry.nodes.join(", ")})`;
    if (accepted) console.warn(`::warning::Review before ${expires} — ${message}`);
    else {
      console.error("::error::" + message);
      process.exitCode = 1;
    }
  }
}
if (result.status && !findings) throw new Error("Unclassified npm audit failure");
