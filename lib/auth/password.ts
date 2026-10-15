import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const COST = 32_768;
const BLOCK_SIZE = 8;
const PARALLELISM = 1;
const KEY_LENGTH = 64;
const MAX_MEMORY = 64 * 1024 * 1024;
const DUMMY_SALT = Buffer.alloc(16, 0x5a);
const DUMMY_HASH = Buffer.alloc(KEY_LENGTH);

function deriveKey(password: string, salt: Buffer, cost = COST): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, KEY_LENGTH, {
      N: cost,
      r: BLOCK_SIZE,
      p: PARALLELISM,
      maxmem: MAX_MEMORY,
    }, (error, derivedKey) => {
      if (error) reject(error);
      else resolve(derivedKey as Buffer);
    });
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const derivedKey = await deriveKey(password, salt);
  return `scrypt$${COST}$${BLOCK_SIZE}$${PARALLELISM}$${salt.toString("hex")}$${derivedKey.toString("hex")}`;
}

export async function verifyPassword(password: string, encodedHash: string): Promise<boolean> {
  const parts = encodedHash.split("$");
  const isSupported = parts.length === 6 &&
    parts[0] === "scrypt" && parts[1] === String(COST) &&
    parts[2] === String(BLOCK_SIZE) && parts[3] === String(PARALLELISM) &&
    /^[a-f0-9]{32}$/i.test(parts[4]) && /^[a-f0-9]{128}$/i.test(parts[5]);
  const salt = isSupported ? Buffer.from(parts[4], "hex") : DUMMY_SALT;
  const expected = isSupported ? Buffer.from(parts[5], "hex") : DUMMY_HASH;
  const actual = await deriveKey(password, salt);
  return isSupported && timingSafeEqual(actual, expected);
}
