import { randomBytes } from 'node:crypto';
import argon2 from 'argon2';

// Above the OWASP minimum for Argon2id (19 MiB, t=2, p=1). Parameters are embedded in each
// hash, so they can be raised later without invalidating existing passwords.
const ARGON2_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 65536, // 64 MiB
  timeCost: 3,
  parallelism: 4,
} as const;

export const hashPassword = (password: string): Promise<string> =>
  argon2.hash(password, ARGON2_OPTIONS);

export async function verifyPassword(hash: string, password: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, password);
  } catch {
    return false;
  }
}

// Verified against when the account does not exist, so "unknown email" and "wrong password"
// cost the same time and cannot be told apart by response timing.
const dummyHash = hashPassword(randomBytes(32).toString('hex'));

export async function verifyAgainstDummy(password: string): Promise<void> {
  await verifyPassword(await dummyHash, password);
}
