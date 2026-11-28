/**
 * Cryptographically secure, unbiased random integers.
 * Uses crypto.getRandomValues with rejection sampling — never Math.random.
 */

export interface SecureRandomResult {
  value: number;
  /** every raw 32-bit sample drawn, including rejected ones (for the audit log) */
  raw: number[];
}

const UINT32_RANGE = 0x1_0000_0000; // 2^32

export type RandomSource = (buf: Uint32Array<ArrayBuffer>) => Uint32Array<ArrayBuffer>;

const defaultSource: RandomSource = (buf) => crypto.getRandomValues(buf);

/**
 * Returns a uniformly distributed integer in [0, n).
 * Values >= the largest multiple of n below 2^32 are rejected, which removes
 * modulo bias entirely.
 */
export function secureRandomInt(n: number, source: RandomSource = defaultSource): SecureRandomResult {
  if (!Number.isInteger(n) || n <= 0 || n > UINT32_RANGE) {
    throw new RangeError(`secureRandomInt: n must be an integer in [1, 2^32], got ${n}`);
  }
  const limit = UINT32_RANGE - (UINT32_RANGE % n); // exclusive upper bound of accepted samples
  const buf = new Uint32Array(1);
  const raw: number[] = [];
  // Expected number of iterations < 2, the loop guard is purely defensive.
  for (let i = 0; i < 1000; i++) {
    source(buf);
    const x = buf[0];
    raw.push(x);
    if (x < limit) return { value: x % n, raw };
  }
  throw new Error('secureRandomInt: random source appears broken');
}

/** Random UUID-ish id using crypto (for draw ids etc.). */
export function secureId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
}
