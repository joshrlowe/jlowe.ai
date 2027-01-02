import { spawnSync } from "node:child_process";
import { randomBytes, createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

// Use only the two loopback databases defined in docker-compose.yml. Next and
// Prisma can both load .env, so set these BEFORE invoking either tool.
const [task, ...args] = process.argv.slice(2);
const development = ["setup", "dev", "db:up", "db:seed"].includes(task);
const port = development ? 55432 : 55433;
const url = `postgresql://portfolio:local-only@127.0.0.1:${port}/portfolio`;
const env = {
  ...process.env,
  DATABASE_URL: url,
  PRISMA_DATABASE_URL: url,
  NEXTAUTH_URL: "http://localhost:3000",
  NEXTAUTH_SECRET: randomBytes(32).toString("hex"),
  VERCEL_ENV: "",
  ADMIN_MFA_REQUIRED: task === "browser" && process.env.PW_REQUIRE_MFA === "1" ? "true" : "",
  NONPROD_AUTH_SECRET: "",
  ADMIN_MFA_KEY: randomBytes(32).toString("hex"),
  NEXT_TELEMETRY_DISABLED: "1",
  DISABLE_CONTACT_DELIVERY: "1",
  AWS_EC2_METADATA_DISABLED: "true",
  AWS_SHARED_CREDENTIALS_FILE: "/dev/null",
  AWS_CONFIG_FILE: "/dev/null",
};
for (const name of [
  "AWS_ROLE_ARN",
  "AWS_PROFILE",
  "AWS_ACCESS_KEY_ID",
  "AWS_SECRET_ACCESS_KEY",
  "CONTACT_AWS_ROLE_ARN",
  "RESEND_API_KEY",
  "VERCEL_OIDC_TOKEN",
  "BLOB_READ_WRITE_TOKEN",
  "LANGFUSE_SECRET_KEY",
  "UPSTASH_REDIS_REST_TOKEN",
  "INNGEST_EVENT_KEY",
  "COHERE_API_KEY",
  "ADMIN_PASSWORD",
  "CRON_SECRET",
  "AWS_SESSION_TOKEN",
  "AWS_WEB_IDENTITY_TOKEN_FILE",
  "UPSTASH_REDIS_REST_URL",
  "INNGEST_SIGNING_KEY",
  "GITHUB_TOKEN",
])
  env[name] = "";

function run(command, ...params) {
  const result = spawnSync(command, params, { env, stdio: "inherit" });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

function startDatabase() {
  run(
    "docker",
    "compose",
    "--env-file",
    "/dev/null",
    "-f",
    "docker-compose.yml",
    "up",
    "-d",
    "--wait",
    development ? "development" : "test"
  );
}

function prepare() {
  startDatabase();
  run("prisma", "migrate", "deploy");
  if (!development) run("node", "scripts/check-drift.mjs");
  run("tsx", "scripts/seed-portfolio.ts");
  if (development) {
    const keyFile = ".env.sandbox-mfa-key";
    if (!existsSync(keyFile)) {
      writeFileSync(keyFile, env.ADMIN_MFA_KEY, { flag: "wx", mode: 0o600 });
    }
    env.ADMIN_MFA_KEY = readFileSync(keyFile, "utf8").trim();
    const passwordFile = ".env.sandbox-password";
    if (!existsSync(passwordFile)) {
      writeFileSync(passwordFile, randomBytes(24).toString("base64url"), {
        flag: "wx",
        mode: 0o600,
      });
    }
    env.ADMIN_PASSWORD = readFileSync(passwordFile, "utf8").trim();
    // Worktrees share the development volume but each has its own ignored password.
    const suffix = createHash("sha256").update(env.ADMIN_PASSWORD).digest("hex").slice(0, 10);
    env.ADMIN_EMAIL = `admin+${suffix}@example.test`;
    run("node", "scripts/seed-admin.js");
    console.log("Local admin password saved in " + passwordFile);
    env.ADMIN_PASSWORD = "";
  }
}

switch (task) {
  case "doctor": {
    const checks = [
      ["Node 24", process.versions.node.split(".")[0] === "24"],
      ["npm dependencies", existsSync("node_modules/.bin/next")],
      ["Prisma client", existsSync("node_modules/.prisma/client/index.js")],
      ["Docker daemon", spawnSync("docker", ["info"], { stdio: "ignore" }).status === 0],
      [
        "Docker Compose",
        spawnSync("docker", ["compose", "version"], { stdio: "ignore" }).status === 0,
      ],
    ];
    for (const [label, ok] of checks) {
      console.log(ok ? "OK" : "MISSING", label);
      if (!ok) process.exitCode = 1;
    }
    console.log("Development 127.0.0.1:55432 | Tests 127.0.0.1:55433 | Outbound mail disabled");
    break;
  }
  case "setup":
    run("npm", "ci", "--no-audit");
    prepare();
    break;
  case "db:up":
    startDatabase();
    break;
  case "db:seed":
  case "db:test":
    prepare();
    break;
  case "dev":
    prepare();
    run("next", "dev", "--hostname", "127.0.0.1", ...args);
    break;
  case "build":
    prepare();
    run("npm", "run", "build");
    break;
  case "recovery":
    prepare();
    if (!existsSync(".next/BUILD_ID")) throw new Error("Run npm run build:test first");
    run("node", "scripts/recovery-drill.mjs");
    break;
  case "browser":
    prepare();
    if (env.PLAYWRIGHT_USE_BUILD && !existsSync(".next/BUILD_ID")) {
      throw new Error("Build the test site first with npm run build:test");
    }
    run("playwright", "test", ...args);
    break;
  case "unit":
    run("jest", ...args);
    break;
  default:
    throw new Error("Unknown sandbox task");
}
