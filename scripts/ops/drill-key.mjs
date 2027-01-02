import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// Disposable encryption material for the drill only. Production uses an
// independently held private key; the scheduled writer has only a recipient.
export async function withDrillKey(fn) {
  const home = mkdtempSync("/tmp/jlowe-gpg-");
  const old = process.env.GNUPGHOME;
  process.env.GNUPGHOME = home;
  const env = { GNUPGHOME: home, PATH: process.env.PATH, HOME: home };
  const run = (cmd, args) =>
    execFileSync(cmd, args, { env, stdio: ["ignore", "pipe", "pipe"], timeout: 45000 });
  try {
    const label = "Ephemeral drill <drill@example.invalid>";
    run("gpg", [
      "--batch",
      "--pinentry-mode",
      "loopback",
      "--passphrase",
      "",
      "--quick-generate-key",
      label,
      "rsa3072",
      "encr",
      "1d",
    ]);
    const recipient = join(home, "recipient.asc");
    writeFileSync(recipient, run("gpg", ["--armor", "--export", label]), { mode: 0o600 });
    return await fn(home, recipient);
  } finally {
    if (old === undefined) delete process.env.GNUPGHOME;
    else process.env.GNUPGHOME = old;
    try {
      run("gpgconf", ["--kill", "gpg-agent"]);
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  }
}
