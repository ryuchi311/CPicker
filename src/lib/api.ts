import type { AuditLog, SavedProject, Settings, UserProfile } from '../types';

/**
 * Client for the OPTIONAL backend (Cloudflare Pages Functions in /functions).
 * Used only for Google sign-in (identity) and saved projects / draw history /
 * settings. The YouTube API key and fetched comments are never sent here.
 */

export interface RemoteData {
  settings?: Partial<Settings>;
  projects?: SavedProject[];
  history?: AuditLog[];
}

const HEADERS = { 'Content-Type': 'application/json', 'X-Requested-With': 'ycp' };

export async function getSession(): Promise<{ enabled: boolean; user: UserProfile | null }> {
  try {
    const res = await fetch('/api/me', { credentials: 'same-origin', headers: { Accept: 'application/json' } });
    const ct = res.headers.get('content-type') ?? '';
    if (!res.ok || !ct.includes('application/json')) return { enabled: false, user: null };
    const data = (await res.json()) as { enabled?: boolean; user?: UserProfile | null };
    return { enabled: data.enabled === true, user: data.user ?? null };
  } catch {
    return { enabled: false, user: null };
  }
}

export async function loadRemote(): Promise<RemoteData> {
  const res = await fetch('/api/data', { credentials: 'same-origin', headers: HEADERS });
  if (!res.ok) throw new Error(`Could not load saved data (${res.status}).`);
  return res.json();
}

export async function saveRemote(patch: RemoteData): Promise<void> {
  const res = await fetch('/api/data', { method: 'PUT', credentials: 'same-origin', headers: HEADERS, body: JSON.stringify(patch) });
  if (!res.ok) throw new Error(res.status === 429 ? 'Too many requests — try again in a minute.' : `Could not save (${res.status}).`);
}

export async function deleteRemote(): Promise<void> {
  const res = await fetch('/api/data', { method: 'DELETE', credentials: 'same-origin', headers: HEADERS });
  if (!res.ok) throw new Error(`Could not delete data (${res.status}).`);
}

export async function logout(): Promise<void> {
  await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin', headers: HEADERS });
}
