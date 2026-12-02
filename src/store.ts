import { create } from 'zustand';
import type { AuditLog, DrawConfig, DrawMode, DrawSpeed, Entry, Filters, SavedProject, Settings, UserProfile, VideoFetchStatus, VideoInfo } from './types';
import { DEFAULT_FILTERS, ENTRY_FIELDS } from './types';
import { YouTubeApiError, YouTubeClient, FRIENDLY_ERRORS, type ParsedVideoRef } from './lib/youtube';
import { clearKey, loadStoredKey, storeKey, type KeyPersistence } from './lib/keyStorage';
import { loadQuota, pacificDate, saveQuota, type QuotaState } from './lib/quota';
import { DEFAULT_EXPORT_COLUMNS } from './lib/export';
import type { DrawState } from './lib/picker';
import * as api from './lib/api';
import { clearCachedComments, loadCachedComments, loadWorkspaceMeta, saveCachedComments, saveWorkspaceMeta } from './lib/workspaceStorage';

export type View = 'key' | 'videos' | 'analyze' | 'draw' | 'export';
export type KeyStatus = 'none' | 'untested' | 'testing' | 'valid' | 'invalid' | 'quota' | 'error';

export interface FetchOptions {
  includeReplies: boolean;
  includeRepliesCustomized?: boolean;
  cap: number;
  order: 'time' | 'relevance';
}

export interface Toast {
  id: number;
  kind: 'info' | 'success' | 'error';
  text: string;
}

const SETTINGS_KEY = 'ycp.settings';

const DRAW_MODES: DrawMode[] = ['slot', 'wheel', 'cards', 'matrix', 'gacha', 'race'];
const DRAW_SPEEDS: DrawSpeed[] = ['fast', 'normal', 'suspense', 'dramatic', 'custom'];

function clampCustomSeconds(n: unknown): number {
  const num = typeof n === 'number' ? n : Number(n);
  if (!Number.isFinite(num)) return 10;
  return Math.max(1, Math.min(30, Math.round(num * 2) / 2));
}

function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const s = JSON.parse(raw) as Partial<Settings>;
      return {
        theme: s.theme === 'light' || s.theme === 'dark' ? s.theme : 'system',
        exportColumns: Array.isArray(s.exportColumns) ? s.exportColumns.filter((c) => ENTRY_FIELDS.includes(c)) : DEFAULT_EXPORT_COLUMNS,
        drawMode: s.drawMode && DRAW_MODES.includes(s.drawMode) ? s.drawMode : 'slot',
        drawSpeed: s.drawSpeedCustomized && s.drawSpeed && DRAW_SPEEDS.includes(s.drawSpeed) ? s.drawSpeed : 'dramatic',
        drawCustomSeconds: clampCustomSeconds(s.drawCustomSeconds),
        drawSpeedCustomized: Boolean(s.drawSpeedCustomized),
        drawSound: typeof s.drawSound === 'boolean' ? s.drawSound : true,
      };
    }
  } catch {
    /* ignore */
  }
  return { theme: 'system', exportColumns: DEFAULT_EXPORT_COLUMNS, drawMode: 'slot', drawSpeed: 'dramatic', drawCustomSeconds: 10, drawSpeedCustomized: false, drawSound: true };
}

interface State {
  view: View;
  // key
  apiKey: string | null;
  keyPersistence: KeyPersistence;
  keyStatus: KeyStatus;
  keyMessage: string;
  keyCheckedAt: number | null;
  quota: QuotaState;
  // data
  videos: VideoInfo[];
  entries: Entry[];
  fetchStatus: Record<string, VideoFetchStatus>;
  fetching: boolean;
  previewing: boolean;
  previewError: string | null;
  fetchOptions: FetchOptions;
  // filtering
  filters: Filters;
  excludedIds: Set<string>;
  selectedIds: Set<string>;
  // drawing
  drawConfig: DrawConfig;
  draw: DrawState | null;
  sessionHistory: AuditLog[];
  // settings & account
  settings: Settings;
  auth: {
    checked: boolean;
    enabled: boolean;
    provider: 'none' | 'google' | 'auth0';
    user: UserProfile | null;
    login?: () => void;
    logout?: () => void;
  };
  projects: SavedProject[];
  remoteHistory: AuditLog[];
  toasts: Toast[];
}

interface Actions {
  setView: (v: View) => void;
  toast: (kind: Toast['kind'], text: string) => void;
  dismissToast: (id: number) => void;
  // key
  saveKey: (key: string, persistence: KeyPersistence) => Promise<boolean>;
  testKey: () => Promise<void>;
  removeKey: () => void;
  addQuota: (units: number) => void;
  client: () => YouTubeClient | null;
  // videos
  previewVideos: (refs: ParsedVideoRef[]) => Promise<VideoInfo[]>;
  removeVideo: (id: string) => void;
  setFetchOptions: (o: Partial<FetchOptions>) => void;
  fetchAll: (onlyVideoIds?: string[]) => Promise<void>;
  cancelFetch: () => void;
  importData: (videos: VideoInfo[], entries: Entry[], replace: boolean) => void;
  clearData: () => void;
  // filters
  setFilters: (f: Partial<Filters>) => void;
  resetFilters: () => void;
  addIncludeKeyword: (k: string) => void;
  setSelected: (ids: Set<string>) => void;
  excludeIds: (ids: string[]) => void;
  includeIds: (ids: string[]) => void;
  clearExclusions: () => void;
  // draw
  setDrawConfig: (c: Partial<DrawConfig>) => void;
  setDraw: (d: DrawState | null) => void;
  recordHistory: (a: AuditLog) => void;
  // settings / account
  setTheme: (t: Settings['theme']) => void;
  setDrawMode: (m: DrawMode) => void;
  setDrawSpeed: (sp: DrawSpeed) => void;
  setDrawCustomSeconds: (sec: number) => void;
  setDrawSound: (on: boolean) => void;
  setExportColumns: (c: (keyof Entry)[]) => void;
  initAuth: () => Promise<void>;
  setAuth0: (a: { enabled: boolean; user: UserProfile | null; login: () => void; logout: () => void }) => void;
  signOut: () => Promise<void>;
  saveProject: (name: string) => Promise<void>;
  loadProject: (p: SavedProject) => void;
  deleteProject: (id: string) => Promise<void>;
  deleteMyData: () => Promise<void>;
}

let abortCtl: AbortController | null = null;
let toastSeq = 0;

const stored = loadStoredKey();
const initialSettings = loadSettings();
const initialMeta = loadWorkspaceMeta();

export const useStore = create<State & Actions>()((set, get) => {
  const persistSettings = (s: Settings) => {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
    } catch {
      /* ignore */
    }
    if (get().auth.user) api.saveRemote({ settings: s }).catch(() => undefined);
  };

  const defaultView: View =
    initialMeta?.view && initialMeta.view !== 'key'
      ? initialMeta.view
      : stored?.key
        ? 'videos'
        : 'key';

  return {
    view: defaultView,
    apiKey: stored?.key ?? null,
    keyPersistence: stored?.persistence ?? 'device',
    keyStatus: stored ? 'untested' : 'none',
    keyMessage: '',
    keyCheckedAt: null,
    quota: loadQuota(),
    videos: initialMeta?.videos ?? [],
    entries: [],
    fetchStatus: {},
    fetching: false,
    previewing: false,
    previewError: null,
    fetchOptions: {
      includeReplies: initialMeta?.fetchOptions?.includeRepliesCustomized ? Boolean(initialMeta.fetchOptions.includeReplies) : false,
      includeRepliesCustomized: Boolean(initialMeta?.fetchOptions?.includeRepliesCustomized),
      cap: initialMeta?.fetchOptions?.cap ?? 5000,
      order: initialMeta?.fetchOptions?.order ?? 'time',
    },
    filters: initialMeta?.filters ?? { ...DEFAULT_FILTERS },
    excludedIds: new Set(initialMeta?.excludedIds ?? []),
    selectedIds: new Set(),
    drawConfig: initialMeta?.drawConfig ?? { winners: 1, alternates: 2, onePrizePerPerson: true },
    draw: initialMeta?.draw ?? null,
    sessionHistory: initialMeta?.sessionHistory ?? [],
    settings: initialSettings,
    auth: { checked: false, enabled: false, provider: 'none', user: null },
    projects: [],
    remoteHistory: [],
    toasts: [],

    setView: (view) => set({ view }),
    toast: (kind, text) => {
      const id = ++toastSeq;
      set((s) => ({ toasts: [...s.toasts, { id, kind, text }] }));
      setTimeout(() => get().dismissToast(id), kind === 'error' ? 7000 : 3500);
    },
    dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

    /* ---------------- key ---------------- */
    client: () => {
      const key = get().apiKey;
      return key ? new YouTubeClient({ apiKey: key, onQuota: (u) => get().addQuota(u) }) : null;
    },
    addQuota: (units) =>
      set((s) => {
        const today = pacificDate();
        const q = s.quota.date === today ? { date: today, units: s.quota.units + units } : { date: today, units };
        saveQuota(q);
        return { quota: q };
      }),
    saveKey: async (key, persistence) => {
      const k = key.trim();
      storeKey(k, persistence);
      set({ apiKey: k, keyPersistence: persistence, keyStatus: 'untested', keyMessage: '', keyCheckedAt: null });
      await get().testKey();
      return get().keyStatus === 'valid' || get().keyStatus === 'quota';
    },
    testKey: async () => {
      const c = get().client();
      if (!c) return;
      set({ keyStatus: 'testing', keyMessage: '' });
      try {
        await c.testKey();
        set({ keyStatus: 'valid', keyMessage: 'API key is alive and YouTube Data API v3 is responding.', keyCheckedAt: Date.now() });
      } catch (e) {
        const err = e as YouTubeApiError;
        const status: KeyStatus = err.kind === 'quotaExceeded' ? 'quota' : err.kind === 'keyInvalid' ? 'invalid' : 'error';
        set((s) => ({
          keyStatus: status,
          keyMessage: err.message ?? FRIENDLY_ERRORS.unknown,
          keyCheckedAt: Date.now(),
          view: status === 'invalid' || status === 'error' ? 'key' : s.view,
        }));
      }
    },
    removeKey: () => {
      clearKey();
      abortCtl?.abort();
      set({ apiKey: null, keyStatus: 'none', keyMessage: '', keyCheckedAt: null, keyPersistence: 'device', view: 'key' });
    },

    /* ---------------- videos ---------------- */
    previewVideos: async (refs) => {
      const c = get().client();
      if (!c) {
        set({ view: 'key', previewError: null });
        get().toast('info', 'Connect your YouTube API key in Settings first');
        return [];
      }
      const existing = new Set(get().videos.map((v) => v.id));
      const todo = refs.filter((r) => !existing.has(r.id));
      if (!todo.length) {
        return get().videos.filter((v) => refs.some((r) => r.id === v.id));
      }
      set({ previewing: true, previewError: null });
      try {
        const { videos, missing } = await c.getVideos(todo);
        set((s) => ({
          keyStatus: 'valid',
          keyCheckedAt: Date.now(),
          videos: [...s.videos, ...videos],
          fetchStatus: { ...s.fetchStatus, ...Object.fromEntries(videos.map((v) => [v.id, { state: 'idle' } as VideoFetchStatus])) },
          previewError: missing.length ? `Not found (private, deleted or wrong ID): ${missing.join(', ')}` : null,
        }));
        return videos;
      } catch (e) {
        const err = e as YouTubeApiError;
        if (err.kind === 'keyInvalid' || err.kind === 'apiNotEnabled' || err.kind === 'referrerBlocked') {
          set({ keyStatus: err.kind === 'keyInvalid' ? 'invalid' : 'error', keyMessage: err.message, keyCheckedAt: Date.now(), view: 'key' });
        } else if (err.kind === 'quotaExceeded') {
          set({ keyStatus: 'quota', keyMessage: err.message, keyCheckedAt: Date.now() });
        }
        set({ previewError: (e as Error).message });
        return [];
      } finally {
        set({ previewing: false });
      }
    },
    removeVideo: (id) =>
      set((s) => {
        const fs = { ...s.fetchStatus };
        delete fs[id];
        return {
          videos: s.videos.filter((v) => v.id !== id),
          entries: s.entries.filter((e) => e.videoId !== id),
          fetchStatus: fs,
          filters: { ...s.filters, videoIds: s.filters.videoIds.filter((v) => v !== id) },
          draw: null,
        };
      }),
    setFetchOptions: (o) =>
      set((s) => ({
        fetchOptions: {
          ...s.fetchOptions,
          ...o,
          includeRepliesCustomized: 'includeReplies' in o ? true : s.fetchOptions.includeRepliesCustomized,
        },
      })),
    fetchAll: async (onlyVideoIds) => {
      const c = get().client();
      if (!c) {
        set({ view: 'key' });
        get().toast('info', 'Connect your YouTube API key in Settings first');
        return;
      }
      const { fetchOptions } = get();
      const filterSet = onlyVideoIds?.length ? new Set(onlyVideoIds) : null;
      const targets = get().videos.filter((v) => v.source === 'youtube' && (!filterSet || filterSet.has(v.id)));
      abortCtl = new AbortController();
      const signal = abortCtl.signal;
      set({ fetching: true, draw: null });
      for (const v of targets) {
        if (signal.aborted) break;
        const target = Math.min(fetchOptions.cap, v.commentCount ?? fetchOptions.cap);
        set((s) => ({ fetchStatus: { ...s.fetchStatus, [v.id]: { state: 'loading', fetched: 0, target } } }));
        // Drop previous entries of this video (re-fetch replaces).
        set((s) => ({ entries: s.entries.filter((e) => e.videoId !== v.id) }));
        let partial: Entry[] = [];
        try {
          const { entries, truncated } = await c.fetchComments({
            videoId: v.id,
            cap: fetchOptions.cap,
            order: fetchOptions.order,
            includeReplies: fetchOptions.includeReplies,
            signal,
            onProgress: (fetched, es) => {
              partial = es;
              set((s) => ({ fetchStatus: { ...s.fetchStatus, [v.id]: { state: 'loading', fetched, target } } }));
            },
          });
          set((s) => ({
            keyStatus: 'valid',
            keyCheckedAt: Date.now(),
            entries: [...s.entries, ...entries],
            fetchStatus: { ...s.fetchStatus, [v.id]: { state: 'done', fetched: entries.filter((e) => e.type === 'comment').length, truncated } },
          }));
        } catch (e) {
          const err = e as YouTubeApiError;
          const fetched = partial.filter((x) => x.type === 'comment').length;
          // keep what we already have
          set((s) => ({
            entries: [...s.entries, ...partial],
            fetchStatus: {
              ...s.fetchStatus,
              [v.id]: err.kind === 'cancelled' ? { state: 'cancelled', fetched } : { state: 'error', message: err.message, fetched },
            },
          }));
          if (err.kind === 'quotaExceeded') {
            set({ keyStatus: 'quota', keyMessage: err.message, keyCheckedAt: Date.now() });
            get().toast('error', err.message);
            break;
          }
          if (err.kind === 'keyInvalid' || err.kind === 'apiNotEnabled' || err.kind === 'referrerBlocked') {
            set({ keyStatus: err.kind === 'keyInvalid' ? 'invalid' : 'error', keyMessage: err.message, keyCheckedAt: Date.now(), view: 'key' });
            get().toast('error', err.message);
            break;
          }
        }
      }
      abortCtl = null;
      set({ fetching: false });
    },
    cancelFetch: () => abortCtl?.abort(),
    importData: (videos, entries, replace) =>
      set((s) => {
        if (replace) {
          return {
            videos,
            entries,
            fetchStatus: Object.fromEntries(videos.map((v) => [v.id, { state: 'done', fetched: entries.filter((e) => e.videoId === v.id).length, truncated: false } as VideoFetchStatus])),
            excludedIds: new Set(),
            selectedIds: new Set(),
            filters: { ...s.filters, videoIds: [] },
            draw: null,
          };
        }
        const ids = new Set(entries.map((e) => e.id));
        const vids = new Set(videos.map((v) => v.id));
        return {
          videos: [...s.videos.filter((v) => !vids.has(v.id)), ...videos],
          entries: [...s.entries.filter((e) => !ids.has(e.id)), ...entries],
          fetchStatus: {
            ...s.fetchStatus,
            ...Object.fromEntries(videos.map((v) => [v.id, { state: 'done', fetched: entries.filter((e) => e.videoId === v.id).length, truncated: false } as VideoFetchStatus])),
          },
          draw: null,
        };
      }),
    clearData: () => {
      abortCtl?.abort();
      hydratedComments = true;
      void clearCachedComments();
      set({
        videos: [],
        entries: [],
        fetchStatus: {},
        excludedIds: new Set(),
        selectedIds: new Set(),
        draw: null,
        sessionHistory: [],
        filters: { ...DEFAULT_FILTERS },
        previewError: null,
      });
    },

    /* ---------------- filters ---------------- */
    setFilters: (f) => set((s) => ({ filters: { ...s.filters, ...f } })),
    resetFilters: () => set({ filters: { ...DEFAULT_FILTERS } }),
    addIncludeKeyword: (k) =>
      set((s) => (s.filters.includeKeywords.includes(k) ? s : { filters: { ...s.filters, includeKeywords: [...s.filters.includeKeywords, k] } })),
    setSelected: (ids) => set({ selectedIds: ids }),
    excludeIds: (ids) => set((s) => ({ excludedIds: new Set([...s.excludedIds, ...ids]) })),
    includeIds: (ids) =>
      set((s) => {
        const n = new Set(s.excludedIds);
        ids.forEach((i) => n.delete(i));
        return { excludedIds: n };
      }),
    clearExclusions: () => set({ excludedIds: new Set() }),

    /* ---------------- draw ---------------- */
    setDrawConfig: (c) => set((s) => ({ drawConfig: { ...s.drawConfig, ...c } })),
    setDraw: (draw) => set({ draw }),
    recordHistory: (a) => {
      set((s) => ({ sessionHistory: [a, ...s.sessionHistory.filter((h) => h.drawId !== a.drawId)].slice(0, 50) }));
      if (get().auth.user) {
        const history = [a, ...get().remoteHistory.filter((h) => h.drawId !== a.drawId)].slice(0, 50);
        set({ remoteHistory: history });
        api.saveRemote({ history }).catch((e) => get().toast('error', (e as Error).message));
      }
    },

    /* ---------------- settings / account ---------------- */
    setTheme: (theme) => {
      const settings = { ...get().settings, theme };
      set({ settings });
      persistSettings(settings);
    },
    setDrawMode: (drawMode) => {
      const settings = { ...get().settings, drawMode };
      set({ settings });
      persistSettings(settings);
    },
    setDrawSpeed: (drawSpeed) => {
      const settings = { ...get().settings, drawSpeed, drawSpeedCustomized: true };
      set({ settings });
      persistSettings(settings);
    },
    setDrawCustomSeconds: (sec) => {
      const drawCustomSeconds = clampCustomSeconds(sec);
      const settings = { ...get().settings, drawSpeed: 'custom' as DrawSpeed, drawCustomSeconds, drawSpeedCustomized: true };
      set({ settings });
      persistSettings(settings);
    },
    setDrawSound: (drawSound) => {
      const settings = { ...get().settings, drawSound };
      set({ settings });
      persistSettings(settings);
    },
    setExportColumns: (exportColumns) => {
      const settings = { ...get().settings, exportColumns };
      set({ settings });
      persistSettings(settings);
    },
    initAuth: async () => {
      if (get().auth.provider === 'auth0') return;
      const { enabled, user } = await api.getSession();
      if (get().auth.provider === 'auth0') return;
      set({ auth: { checked: true, enabled, provider: enabled ? 'google' : 'none', user } });
      if (user) {
        try {
          const data = await api.loadRemote();
          const settings: Settings = {
            theme: data.settings?.theme ?? get().settings.theme,
            exportColumns: data.settings?.exportColumns?.filter((c) => ENTRY_FIELDS.includes(c)) ?? get().settings.exportColumns,
            drawMode: data.settings?.drawMode && DRAW_MODES.includes(data.settings.drawMode) ? data.settings.drawMode : get().settings.drawMode,
          };
          set({ settings, projects: data.projects ?? [], remoteHistory: data.history ?? [] });
          localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
        } catch (e) {
          get().toast('error', (e as Error).message);
        }
      }
    },
    setAuth0: ({ enabled, user, login, logout }) => {
      set({ auth: { checked: true, enabled, provider: 'auth0', user, login, logout } });
    },
    signOut: async () => {
      const { provider, logout } = get().auth;
      if (provider === 'auth0' && logout) {
        logout();
        return;
      }
      await api.logout().catch(() => undefined);
      set((s) => ({ auth: { ...s.auth, user: null }, projects: [], remoteHistory: [] }));
      get().toast('info', 'Signed out.');
    },
    saveProject: async (name) => {
      const s = get();
      const project: SavedProject = {
        id: crypto.randomUUID(),
        name: name.trim() || 'Untitled project',
        videoIds: s.videos.filter((v) => v.source === 'youtube').map((v) => v.id),
        filters: s.filters,
        drawConfig: s.drawConfig,
        updatedAt: new Date().toISOString(),
      };
      const projects = [project, ...s.projects].slice(0, 100);
      await api.saveRemote({ projects });
      set({ projects });
      get().toast('success', `Saved project “${project.name}”.`);
    },
    loadProject: (p) => {
      set({ filters: { ...DEFAULT_FILTERS, ...p.filters }, drawConfig: p.drawConfig, view: 'videos' });
      get().previewVideos(p.videoIds.map((id) => ({ id, isShortUrl: false, input: id })));
    },
    deleteProject: async (id) => {
      const projects = get().projects.filter((p) => p.id !== id);
      await api.saveRemote({ projects });
      set({ projects });
    },
    deleteMyData: async () => {
      await api.deleteRemote();
      set({ projects: [], remoteHistory: [] });
      get().toast('success', 'All your saved data was deleted from the server.');
    },
  };
});

/* ---------------- Hydrate & auto-persist across refreshes ---------------- */
let hydratedComments = false;

if (typeof window !== 'undefined') {
  void loadCachedComments().then((cached) => {
    const allowedVideoIds = new Set(useStore.getState().videos.map((v) => v.id));
    if (cached && useStore.getState().entries.length === 0 && allowedVideoIds.size > 0) {
      const entries = cached.entries.filter((e) => allowedVideoIds.has(e.videoId));
      const fetchStatus = Object.fromEntries(Object.entries(cached.fetchStatus).filter(([vid]) => allowedVideoIds.has(vid)));
      useStore.setState({ entries, fetchStatus });
    }
    hydratedComments = true;
  });

  let metaTimer: number | null = null;
  let idbTimer: number | null = null;

  useStore.subscribe((state, prev) => {
    const metaChanged =
      state.view !== prev.view ||
      state.videos !== prev.videos ||
      state.fetchOptions !== prev.fetchOptions ||
      state.filters !== prev.filters ||
      state.excludedIds !== prev.excludedIds ||
      state.drawConfig !== prev.drawConfig ||
      state.draw !== prev.draw ||
      state.sessionHistory !== prev.sessionHistory;

    if (metaChanged) {
      if (metaTimer) window.clearTimeout(metaTimer);
      metaTimer = window.setTimeout(() => {
        const s = useStore.getState();
        saveWorkspaceMeta({
          savedAt: Date.now(),
          view: s.view,
          videos: s.videos,
          fetchOptions: s.fetchOptions,
          filters: s.filters,
          excludedIds: [...s.excludedIds],
          drawConfig: s.drawConfig,
          draw: s.draw,
          sessionHistory: s.sessionHistory,
        });
      }, 150);
    }

    const commentsChanged = state.entries !== prev.entries || state.fetchStatus !== prev.fetchStatus || (prev.fetching && !state.fetching);
    if (hydratedComments && commentsChanged && !state.fetching) {
      if (idbTimer) window.clearTimeout(idbTimer);
      idbTimer = window.setTimeout(() => {
        const s = useStore.getState();
        void saveCachedComments(s.entries, s.fetchStatus);
      }, 250);
    }
  });
}
