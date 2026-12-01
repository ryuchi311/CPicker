import type { AuditLog, DrawConfig, Entry, Filters, VideoFetchStatus, VideoInfo } from '../types';
import { DEFAULT_FILTERS } from '../types';
import type { DrawState } from './picker';

/**
 * Local workspace persistence so refreshing the browser keeps your current
 * step, videos, comments, filters, draw settings, winners, and draw history.
 *
 * - Lightweight metadata (view, videos, filters, drawConfig, draw, history)
 *   lives in localStorage for instant synchronous hydration on load.
 * - Large comment arrays (entries + fetchStatus) live in IndexedDB with a
 *   24-hour TTL so fetched comments survive refreshes without long-term storage
 *   (YouTube API Terms compliance) and without hitting localStorage size caps.
 */

const WS_KEY = 'ycp.workspace.v1';
const IDB_NAME = 'ycp-cache-v1';
const IDB_STORE = 'blobs';
const COMMENTS_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

export type PersistedView = 'key' | 'videos' | 'analyze' | 'draw' | 'export';

export interface WorkspaceMeta {
  savedAt: number;
  view: PersistedView;
  videos: VideoInfo[];
  fetchOptions: { includeReplies: boolean; includeRepliesCustomized?: boolean; cap: number; order: 'time' | 'relevance' };
  filters: Filters;
  excludedIds: string[];
  drawConfig: DrawConfig;
  draw: DrawState | null;
  sessionHistory: AuditLog[];
}

export interface CachedComments {
  savedAt: number;
  entries: Entry[];
  fetchStatus: Record<string, VideoFetchStatus>;
}

const VALID_VIEWS: PersistedView[] = ['key', 'videos', 'analyze', 'draw', 'export'];

export function loadWorkspaceMeta(): Partial<WorkspaceMeta> | null {
  try {
    const raw = localStorage.getItem(WS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<WorkspaceMeta>;
    const expired = typeof parsed.savedAt === 'number' && Date.now() - parsed.savedAt > COMMENTS_TTL_MS;
    const validVideos = expired
      ? []
      : Array.isArray(parsed.videos)
        ? parsed.videos.filter((v) => (v as { source?: string }).source !== 'sample')
        : [];
    return {
      view: parsed.view && VALID_VIEWS.includes(parsed.view) ? parsed.view : undefined,
      videos: validVideos,
      fetchOptions: parsed.fetchOptions,
      filters: parsed.filters ? { ...DEFAULT_FILTERS, ...parsed.filters } : undefined,
      excludedIds: expired ? [] : Array.isArray(parsed.excludedIds) ? parsed.excludedIds : [],
      drawConfig: parsed.drawConfig,
      draw: expired ? null : parsed.draw ?? null,
      sessionHistory: Array.isArray(parsed.sessionHistory) ? parsed.sessionHistory : [],
    };
  } catch {
    return null;
  }
}

export function saveWorkspaceMeta(meta: WorkspaceMeta): void {
  try {
    localStorage.setItem(WS_KEY, JSON.stringify(meta));
  } catch {
    /* quota or private mode */
  }
}

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) db.createObjectStore(IDB_STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function loadCachedComments(): Promise<CachedComments | null> {
  const db = await openDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get('comments');
      req.onsuccess = () => {
        const val = req.result as CachedComments | undefined;
        db.close();
        if (!val || Date.now() - val.savedAt > COMMENTS_TTL_MS) {
          if (val) void clearCachedComments();
          resolve(null);
          return;
        }
        // Normalize any mid-fetch 'loading' state to 'cancelled' after a reload
        const normalized: Record<string, VideoFetchStatus> = {};
        for (const [vid, st] of Object.entries(val.fetchStatus ?? {})) {
          normalized[vid] = st.state === 'loading' ? { state: 'cancelled', fetched: st.fetched } : st;
        }
        resolve({ savedAt: val.savedAt, entries: Array.isArray(val.entries) ? val.entries : [], fetchStatus: normalized });
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export async function saveCachedComments(entries: Entry[], fetchStatus: Record<string, VideoFetchStatus>): Promise<void> {
  const db = await openDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const payload: CachedComments = { savedAt: Date.now(), entries, fetchStatus };
      tx.objectStore(IDB_STORE).put(payload, 'comments');
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export async function clearCachedComments(): Promise<void> {
  try {
    localStorage.removeItem(WS_KEY);
  } catch {
    /* ignore */
  }
  const db = await openDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).clear();
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}
