import { randomInt } from 'node:crypto';

// No 0/O/1/I to keep codes easy to read and type.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 8;

/** A random, hard-to-guess coach code. Uniqueness is enforced by the caller + a DB constraint. */
export function generateCoachCode(): string {
  let code = '';
  for (let i = 0; i < CODE_LENGTH; i += 1) code += ALPHABET[randomInt(ALPHABET.length)];
  return code;
}
