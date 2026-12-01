/**
 * API key storage.
 * - "Remember on this device" (default): saved in localStorage so it stays ready
 *   next time. Readable by any script running on this origin — which is why the
 *   app ships a strict CSP and no third-party scripts.
 * - "This tab session only": kept in sessionStorage for this tab (with
 *   in-memory fallback). Survives page refresh (F5), cleared automatically when
 *   the tab/browser closes.
 * The key is never synced to the backend, never put in URLs, exports, audit
 * logs or error reports.
 */

const LS_KEY = 'ycp.youtubeApiKey';
const SS_KEY = 'ycp.youtubeApiKey.session';
let memoryKey: string | null = null;

export type KeyPersistence = 'session' | 'device';

export function loadStoredKey(): { key: string; persistence: KeyPersistence } | null {
  if (memoryKey) return { key: memoryKey, persistence: 'session' };
  try {
    const sk = sessionStorage.getItem(SS_KEY);
    if (sk) return { key: sk, persistence: 'session' };
  } catch {
    /* sessionStorage unavailable */
  }
  try {
    const lk = localStorage.getItem(LS_KEY);
    if (lk) return { key: lk, persistence: 'device' };
  } catch {
    /* localStorage unavailable */
  }
  return null;
}

export function storeKey(key: string, persistence: KeyPersistence): void {
  clearKey();
  if (persistence === 'device') {
    try {
      localStorage.setItem(LS_KEY, key);
      return;
    } catch {
      /* fall back */
    }
  } else {
    try {
      sessionStorage.setItem(SS_KEY, key);
      return;
    } catch {
      /* fall back to memory */
    }
  }
  memoryKey = key;
}

export function clearKey(): void {
  memoryKey = null;
  try {
    sessionStorage.removeItem(SS_KEY);
  } catch {
    /* ignore */
  }
  try {
    localStorage.removeItem(LS_KEY);
  } catch {
    /* ignore */
  }
}

export function maskKey(key: string): string {
  if (key.length <= 10) return '••••••••';
  return `${key.slice(0, 4)}••••••••••••${key.slice(-4)}`;
}

/** Basic shape check: Google API keys are 39 chars starting with "AIza". */
export function looksLikeApiKey(key: string): boolean {
  return /^AIza[0-9A-Za-z_-]{35}$/.test(key.trim());
}

/** Remove anything that looks like a Google API key from a string (for error reports). */
export function redactKeys(s: string): string {
  return s.replace(/AIza[0-9A-Za-z_-]{20,}/g, '[REDACTED_API_KEY]');
}
