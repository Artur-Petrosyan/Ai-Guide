// Passwords: Argon2id from node:crypto (added in Node 24.7.0), with the minimum parameters the OWASP Password Storage
// Cheat Sheet gives: 19 MiB of memory, 2 iterations, parallelism 1. A random 16-byte salt per password.
// Stored as "argon2id$m=19456,t=2,p=1$<salt base64>$<hash base64>", so the parameters can be raised later
// without breaking old hashes.
import { argon2, randomBytes, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const argon2Async = promisify(argon2);
const PARAMS = { memory: 19456, passes: 2, parallelism: 1, tagLength: 32 };
export const PASSWORD_MIN = 12;
export const PASSWORD_MAX = 256; // a cap, so nobody can send a megabyte to hash

export async function hashPassword(password) {
  const nonce = randomBytes(16);
  const tag = await argon2Async("argon2id", { message: password, nonce, ...PARAMS });
  return `argon2id$m=${PARAMS.memory},t=${PARAMS.passes},p=${PARAMS.parallelism}$${nonce.toString("base64")}$${tag.toString("base64")}`;
}

export async function verifyPassword(password, stored) {
  const [algorithm, params, salt, hash] = String(stored).split("$");
  if (algorithm !== "argon2id" || !params || !salt || !hash) return false;
  const p = Object.fromEntries(params.split(",").map((kv) => kv.split("=")).map(([k, v]) => [k, Number(v)]));
  const expected = Buffer.from(hash, "base64");
  const tag = await argon2Async("argon2id", {
    message: password, nonce: Buffer.from(salt, "base64"),
    memory: p.m, passes: p.t, parallelism: p.p, tagLength: expected.length,
  });
  return tag.length === expected.length && timingSafeEqual(tag, expected);
}

// A hash of a random password: checked when the login doesn't exist, so a wrong login and a wrong password
// take the same time and the answer doesn't reveal which logins exist.
let dummy = null;
export async function dummyVerify(password) {
  dummy ||= await hashPassword(randomBytes(16).toString("hex"));
  await verifyPassword(password, dummy);
  return false;
}

// A temporary password for a new user or a reset: 96 random bits, 16 characters. The user must change it.
export const temporaryPassword = () => randomBytes(12).toString("base64url");

export function passwordProblem(password) {
  if (typeof password !== "string") return "password_required";
  if (password.length < PASSWORD_MIN) return "password_too_short";
  if (password.length > PASSWORD_MAX) return "password_too_long";
  return null;
}
