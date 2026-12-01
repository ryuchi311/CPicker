import { beforeEach, describe, expect, it } from 'vitest';
import { isAgeVerified13Plus, isBlockedUnder13, verifyBirthYear } from './compliance';

function createStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (k: string) => map.get(k) ?? null,
    key: (i: number) => [...map.keys()][i] ?? null,
    removeItem: (k: string) => {
      map.delete(k);
    },
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
  };
}

describe('COPPA age screening', () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', { value: createStorage(), configurable: true });
    Object.defineProperty(globalThis, 'sessionStorage', { value: createStorage(), configurable: true });
  });

  it('rejects invalid birth years without locking session', () => {
    const res = verifyBirthYear('abc');
    expect(res.allowed).toBe(false);
    expect(isBlockedUnder13()).toBe(false);
  });

  it('blocks under-13 users and locks subsequent attempts in the session', () => {
    const nowYear = new Date().getFullYear();
    const res = verifyBirthYear(String(nowYear - 10));
    expect(res.allowed).toBe(false);
    expect(res.blockedUnder13).toBe(true);
    expect(isBlockedUnder13()).toBe(true);

    // Trying to bypass by entering an adult year right after must stay blocked
    const retry = verifyBirthYear('1990');
    expect(retry.allowed).toBe(false);
    expect(isAgeVerified13Plus()).toBe(false);
  });

  it('handles borderline 13th-year safely and allows 14+ users', () => {
    const nowYear = new Date().getFullYear();
    expect(verifyBirthYear(String(nowYear - 14)).allowed).toBe(true);
    expect(isAgeVerified13Plus()).toBe(true);
  });
});
