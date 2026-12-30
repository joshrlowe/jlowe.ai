import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { Secret, TOTP } from "otpauth";
import type { AdminMfa, Prisma } from "@prisma/client";
import prisma from "../prisma";

// Session keys can rotate without invalidating authenticator enrollments.
function key() {
  const value = process.env.ADMIN_MFA_KEY;
  if (
    !value ||
    !/^[a-f0-9]{64}$/i.test(value) ||
    value === process.env.NEXTAUTH_SECRET ||
    value === process.env.NONPROD_AUTH_SECRET
  ) {
    throw new Error("Configure an independent ADMIN_MFA_KEY");
  }
  return Buffer.from(value, "hex");
}

function seal(value: string, purpose: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  cipher.setAAD(Buffer.from(purpose));
  const data = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString("base64url");
}

function open(value: string, purpose: string) {
  const data = Buffer.from(value, "base64url");
  const decipher = createDecipheriv("aes-256-gcm", key(), data.subarray(0, 12));
  decipher.setAAD(Buffer.from(purpose));
  decipher.setAuthTag(data.subarray(12, 28));
  return Buffer.concat([decipher.update(data.subarray(28)), decipher.final()]).toString("utf8");
}

function recoveryHash(value: string) {
  // Each recovery code has 128 bits of independently generated randomness.
  return createHash("sha256").update(value.trim().replaceAll("-", "").toLowerCase()).digest("hex");
}

export function startEnrollment(id: string, version: number, email: string, host: string) {
  const otp = new TOTP({ issuer: host, label: email, secret: new Secret({ size: 20 }) });
  const seed = otp.secret.base32;
  const codes = Array.from({ length: 8 }, () =>
    randomBytes(16).toString("hex").match(/.{8}/g)!.join("-")
  );
  const challenge = seal(
    JSON.stringify({ seed, recoveryHashes: codes.map(recoveryHash), expires: Date.now() + 600000 }),
    "setup:" + id + ":" + version
  );
  return { uri: otp.toString(), seed, codes, challenge };
}

function timeStep(seed: string, token: string) {
  if (!/^\d{6}$/.test(token)) return null;
  const timestamp = Date.now();
  const delta = new TOTP({ secret: seed }).validate({ token, timestamp, window: 1 });
  return delta === null ? null : Math.floor(timestamp / 30000) + delta;
}

export function finishEnrollment(id: string, version: number, challenge: string, code: string) {
  let state: { seed: string; recoveryHashes: string[]; expires: number };
  try {
    state = JSON.parse(open(challenge, "setup:" + id + ":" + version));
  } catch {
    return null;
  }
  if (state.expires <= Date.now()) return null;
  const lastStep = timeStep(state.seed, code);
  if (lastStep === null) return null;
  return {
    encryptedSeed: seal(state.seed, "seed:" + id),
    recoveryHashes: state.recoveryHashes,
    lastStep,
  };
}

// For a login, atomically consume either proof. For a forgotten password, require both.
export function factorUpdate(
  factor: AdminMfa,
  code: string,
  backup?: string
): Prisma.AdminMfaUpdateManyArgs | null {
  const { adminId, encryptedSeed, recoveryHashes } = factor;
  const base = { adminId, encryptedSeed };
  if (!backup && !/^\d{6}$/.test(code)) {
    const hash = recoveryHash(code);
    if (!recoveryHashes.includes(hash)) return null;
    return {
      where: { ...base, recoveryHashes: { equals: recoveryHashes } },
      data: { recoveryHashes: recoveryHashes.filter((h) => h !== hash) },
    };
  }
  const step = timeStep(open(encryptedSeed, "seed:" + adminId), code);
  if (step === null || step <= factor.lastStep) return null;
  const where = { ...base, lastStep: { lt: step } };
  if (!backup) return { where, data: { lastStep: step } };
  const hash = recoveryHash(backup);
  if (!recoveryHashes.includes(hash)) return null;
  return {
    where: { ...where, recoveryHashes: { equals: recoveryHashes } },
    data: { lastStep: step, recoveryHashes: recoveryHashes.filter((h) => h !== hash) },
  };
}

export async function verifyFactor(factor: AdminMfa, code: string) {
  const update = factorUpdate(factor, code);
  return !!update && (await prisma.adminMfa.updateMany(update)).count === 1;
}
