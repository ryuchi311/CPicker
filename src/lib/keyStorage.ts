/**
 * API key storage.
 * - "This session only" (default): kept in a module-level variable (memory).
 *   Gone on reload/tab close.
 * - "Remember on this device": localStorage. Readable by any script running on
 *   this origin — which is why the app ships a strict CSP and no third-party
 *   scripts.
 * The key is never synced to the backend, never put in URLs, exports, audit
 * logs or error reports.
 */

const LS_KEY = 'ycp.youtubeApiKey';
let memoryKey: string | null = null;

export type KeyPersistence = 'session' | 'device';

export function loadStoredKey(): { key: string; persistence: KeyPersistence } | null {
  if (memoryKey) return { key: memoryKey, persistence: 'session' };
  try {
    const k = localStorage.getItem(LS_KEY);
    if (k) return { key: k, persistence: 'device' };
  } catch {
    /* storage disabled */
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
      /* fall back to memory */
    }
  }
  memoryKey = key;
}

export function clearKey(): void {
  memoryKey = null;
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
