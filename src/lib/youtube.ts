import type { Entry, VideoInfo } from '../types';

/* ------------------------------------------------------------------ */
/* URL parsing                                                         */
/* ------------------------------------------------------------------ */

const ID_RE = /^[A-Za-z0-9_-]{11}$/;

export interface ParsedVideoRef {
  id: string;
  isShortUrl: boolean;
  input: string;
}

export interface ParseResult {
  refs: ParsedVideoRef[];
  invalid: string[];
}

/** Parse one line: watch?v=, youtu.be/, /shorts/, /live/, /embed/, m./music. hosts, or a bare 11-char ID. */
export function parseVideoRef(raw: string): ParsedVideoRef | null {
  const input = raw.trim();
  if (!input) return null;
  if (ID_RE.test(input)) return { id: input, isShortUrl: false, input };

  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(input) ? input : `https://${input}`);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase().replace(/^(www\.|m\.|music\.)/, '');
  const parts = url.pathname.split('/').filter(Boolean);

  if (host === 'youtu.be') {
    const id = parts[0];
    return id && ID_RE.test(id) ? { id, isShortUrl: false, input } : null;
  }
  if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (parts[0] === 'watch') {
      const id = url.searchParams.get('v');
      return id && ID_RE.test(id) ? { id, isShortUrl: false, input } : null;
    }
    if (['shorts', 'live', 'embed', 'v', 'e'].includes(parts[0] ?? '')) {
      const id = parts[1];
      return id && ID_RE.test(id) ? { id, isShortUrl: parts[0] === 'shorts', input } : null;
    }
  }
  return null;
}

/** Parse multi-line (or comma / whitespace separated) input, de-duplicating IDs. */
export function parseVideoInput(text: string): ParseResult {
  const tokens = text.split(/[\n,\s]+/).map((t) => t.trim()).filter(Boolean);
  const seen = new Map<string, ParsedVideoRef>();
  const invalid: string[] = [];
  for (const t of tokens) {
    const ref = parseVideoRef(t);
    if (!ref) invalid.push(t);
    else if (!seen.has(ref.id)) seen.set(ref.id, ref);
    else if (ref.isShortUrl) seen.get(ref.id)!.isShortUrl = true;
  }
  return { refs: [...seen.values()], invalid };
}

/** ISO-8601 duration (PT1H2M3S) → seconds. */
export function parseIsoDuration(iso: string | undefined | null): number | null {
  if (!iso) return null;
  const m = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?)?$/.exec(iso);
  if (!m) return null;
  const [, d, h, min, s] = m;
  return Number(d ?? 0) * 86400 + Number(h ?? 0) * 3600 + Number(min ?? 0) * 60 + Number(s ?? 0);
}

export const SHORTS_MAX_SECONDS = 180;

export function commentUrl(videoId: string, commentId: string): string {
  return `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}&lc=${encodeURIComponent(commentId)}`;
}

/* ------------------------------------------------------------------ */
/* Errors                                                              */
/* ------------------------------------------------------------------ */

export type YtErrorKind =
  | 'keyInvalid'
  | 'quotaExceeded'
  | 'apiNotEnabled'
  | 'referrerBlocked'
  | 'apiBlockedForKey'
  | 'commentsDisabled'
  | 'videoNotFound'
  | 'forbidden'
  | 'network'
  | 'cancelled'
  | 'unknown';

export class YouTubeApiError extends Error {
  kind: YtErrorKind;
  status: number;
  constructor(kind: YtErrorKind, status: number, message: string) {
    super(message);
    this.kind = kind;
    this.status = status;
    this.name = 'YouTubeApiError';
  }
}

export const FRIENDLY_ERRORS: Record<YtErrorKind, string> = {
  keyInvalid: 'This API key is not valid. Check that you copied the whole key, or create a new one in Google Cloud Console → APIs & Services → Credentials.',
  quotaExceeded: 'Your daily YouTube Data API quota is used up. It resets at midnight Pacific Time. You can also request more quota for your Google Cloud project.',
  apiNotEnabled: 'The YouTube Data API v3 is not enabled for the Google Cloud project that owns this key. Enable it under APIs & Services → Library, wait a minute, and try again.',
  referrerBlocked: 'This key is restricted to other websites (HTTP referrers). Add this site\'s address to the key\'s "Website restrictions" in Google Cloud Console.',
  apiBlockedForKey: 'This key is restricted to other APIs. Edit the key\'s "API restrictions" and allow "YouTube Data API v3".',
  commentsDisabled: 'Comments are disabled for this video.',
  videoNotFound: 'Video not found. It may be private, deleted, or the link is wrong.',
  forbidden: 'Access denied by the YouTube API for this request.',
  network: 'Network error — check your connection (or an ad/privacy blocker) and try again.',
  cancelled: 'Cancelled.',
  unknown: 'Unexpected error from the YouTube API.',
};

interface GoogleErrorBody {
  error?: {
    code?: number;
    message?: string;
    status?: string;
    errors?: { reason?: string; message?: string }[];
    details?: { '@type'?: string; reason?: string }[];
  };
}

/** Map a Google API error response to a typed error. Never includes the key. */
export function classifyError(status: number, body: GoogleErrorBody | null): YouTubeApiError {
  const err = body?.error;
  const reasons = new Set<string>();
  err?.errors?.forEach((e) => e.reason && reasons.add(e.reason));
  err?.details?.forEach((d) => d.reason && reasons.add(d.reason));
  const msg = (err?.message ?? '').toLowerCase();

  let kind: YtErrorKind = 'unknown';
  if (reasons.has('API_KEY_INVALID') || reasons.has('keyInvalid') || msg.includes('api key not valid') || msg.includes('api key expired')) kind = 'keyInvalid';
  else if (reasons.has('quotaExceeded') || reasons.has('dailyLimitExceeded') || reasons.has('rateLimitExceeded') || reasons.has('RATE_LIMIT_EXCEEDED')) kind = 'quotaExceeded';
  else if (reasons.has('API_KEY_HTTP_REFERRER_BLOCKED') || msg.includes('referer') || msg.includes('referrer')) kind = 'referrerBlocked';
  else if (reasons.has('API_KEY_SERVICE_BLOCKED')) kind = 'apiBlockedForKey';
  else if (reasons.has('accessNotConfigured') || reasons.has('SERVICE_DISABLED') || msg.includes('has not been used in project') || msg.includes('is disabled')) kind = 'apiNotEnabled';
  else if (reasons.has('commentsDisabled')) kind = 'commentsDisabled';
  else if (reasons.has('videoNotFound') || status === 404) kind = 'videoNotFound';
  else if (status === 403) kind = 'forbidden';
  else if (status === 400 && msg.includes('api key')) kind = 'keyInvalid';

  return new YouTubeApiError(kind, status, FRIENDLY_ERRORS[kind]);
}

/* ------------------------------------------------------------------ */
/* Client                                                              */
/* ------------------------------------------------------------------ */

const API_BASE = 'https://www.googleapis.com/youtube/v3/';

export type QuotaReporter = (units: number, endpoint: string) => void;

export interface ClientOptions {
  apiKey: string;
  onQuota?: QuotaReporter;
  fetchImpl?: typeof fetch;
}

/**
 * Minimal YouTube Data API v3 client.
 * The key is sent in the `X-Goog-Api-Key` request header — never in the URL —
 * so it cannot leak through URLs, browser history, logs of intermediaries or
 * error messages.
 */
export class YouTubeClient {
  private apiKey: string;
  private onQuota?: QuotaReporter;
  private fetchImpl: typeof fetch;

  constructor(opts: ClientOptions) {
    this.apiKey = opts.apiKey;
    this.onQuota = opts.onQuota;
    this.fetchImpl = opts.fetchImpl ?? fetch.bind(globalThis);
  }

  private async get<T>(endpoint: string, params: Record<string, string>, signal?: AbortSignal): Promise<T> {
    const qs = new URLSearchParams(params).toString();
    let res: Response;
    try {
      res = await this.fetchImpl(`${API_BASE}${endpoint}?${qs}`, {
        method: 'GET',
        headers: { 'X-Goog-Api-Key': this.apiKey, Accept: 'application/json' },
        signal,
        credentials: 'omit',
        cache: 'no-store',
      });
    } catch (e) {
      if ((e as Error)?.name === 'AbortError') throw new YouTubeApiError('cancelled', 0, FRIENDLY_ERRORS.cancelled);
      throw new YouTubeApiError('network', 0, FRIENDLY_ERRORS.network);
    }
    // Every list call costs 1 unit, even when it fails with 4xx (except some 400s) — count conservatively.
    this.onQuota?.(1, endpoint);
    let body: unknown = null;
    try {
      body = await res.json();
    } catch {
      body = null;
    }
    if (!res.ok) throw classifyError(res.status, body as GoogleErrorBody);
    return body as T;
  }

  /** Cheapest possible validity check: videos.list with id only (1 unit). */
  async testKey(signal?: AbortSignal): Promise<void> {
    await this.get('videos', { part: 'id', id: 'dQw4w9WgXcQ', maxResults: '1' }, signal);
  }

  async getVideos(refs: { id: string; isShortUrl?: boolean }[], signal?: AbortSignal): Promise<{ videos: VideoInfo[]; missing: string[] }> {
    const videos: VideoInfo[] = [];
    const found = new Set<string>();
    for (let i = 0; i < refs.length; i += 50) {
      const chunk = refs.slice(i, i + 50);
      const data = await this.get<YtVideoListResponse>(
        'videos',
        { part: 'snippet,statistics,contentDetails', id: chunk.map((r) => r.id).join(','), maxResults: '50' },
        signal,
      );
      for (const item of data.items ?? []) {
        const ref = chunk.find((r) => r.id === item.id);
        const durationSec = parseIsoDuration(item.contentDetails?.duration);
        const thumbs = item.snippet?.thumbnails ?? {};
        found.add(item.id);
        videos.push({
          id: item.id,
          title: item.snippet?.title ?? '(untitled)',
          channelTitle: item.snippet?.channelTitle ?? '',
          channelId: item.snippet?.channelId ?? '',
          publishedAt: item.snippet?.publishedAt ?? '',
          thumbnail: (thumbs.medium ?? thumbs.high ?? thumbs.default)?.url ?? '',
          durationSec,
          isShort: Boolean(ref?.isShortUrl) || (durationSec !== null && durationSec > 0 && durationSec <= SHORTS_MAX_SECONDS),
          commentCount: item.statistics?.commentCount != null ? Number(item.statistics.commentCount) : null,
          viewCount: item.statistics?.viewCount != null ? Number(item.statistics.viewCount) : null,
          likeCount: item.statistics?.likeCount != null ? Number(item.statistics.likeCount) : null,
          source: 'youtube',
        });
      }
    }
    return { videos, missing: refs.map((r) => r.id).filter((id) => !found.has(id)) };
  }

  /**
   * Fetch comment threads (and optionally all replies) for one video.
   * Stops at `cap` top-level comments. Calls `onProgress` after each page.
   */
  async fetchComments(opts: {
    videoId: string;
    cap: number;
    order: 'time' | 'relevance';
    includeReplies: boolean;
    signal?: AbortSignal;
    onProgress?: (fetched: number, entries: Entry[]) => void;
  }): Promise<{ entries: Entry[]; truncated: boolean }> {
    const { videoId, cap, order, includeReplies, signal, onProgress } = opts;
    const entries: Entry[] = [];
    let topLevel = 0;
    let pageToken: string | undefined;
    let truncated = false;

    do {
      if (signal?.aborted) throw new YouTubeApiError('cancelled', 0, FRIENDLY_ERRORS.cancelled);
      const params: Record<string, string> = {
        part: includeReplies ? 'snippet,replies' : 'snippet',
        videoId,
        maxResults: '100',
        order,
        textFormat: 'plainText',
      };
      if (pageToken) params.pageToken = pageToken;
      const data = await this.get<YtThreadListResponse>('commentThreads', params, signal);

      for (const thread of data.items ?? []) {
        if (topLevel >= cap) {
          truncated = true;
          break;
        }
        const top = thread.snippet?.topLevelComment;
        if (!top) continue;
        const replyCount = thread.snippet?.totalReplyCount ?? 0;
        entries.push(toEntry(top, videoId, 'comment', null, replyCount));
        topLevel++;

        if (includeReplies && replyCount > 0) {
          const inline = thread.replies?.comments ?? [];
          if (replyCount > inline.length) {
            // commentThreads only embeds up to 5 replies — page through comments.list for the rest.
            const all = await this.fetchReplies(top.id, videoId, signal);
            entries.push(...all);
          } else {
            entries.push(...inline.map((c) => toEntry(c, videoId, 'reply', top.id, 0)));
          }
        }
      }
      onProgress?.(topLevel, entries);
      pageToken = data.nextPageToken;
      if (topLevel >= cap && pageToken) truncated = true;
    } while (pageToken && topLevel < cap);

    return { entries, truncated };
  }

  private async fetchReplies(parentId: string, videoId: string, signal?: AbortSignal): Promise<Entry[]> {
    const out: Entry[] = [];
    let pageToken: string | undefined;
    do {
      const params: Record<string, string> = { part: 'snippet', parentId, maxResults: '100', textFormat: 'plainText' };
      if (pageToken) params.pageToken = pageToken;
      const data = await this.get<YtCommentListResponse>('comments', params, signal);
      for (const c of data.items ?? []) out.push(toEntry(c, videoId, 'reply', parentId, 0));
      pageToken = data.nextPageToken;
    } while (pageToken);
    return out;
  }
}

function toEntry(c: YtComment, videoId: string, type: Entry['type'], parentId: string | null, replyCount: number): Entry {
  const s = c.snippet ?? {};
  return {
    id: c.id,
    videoId,
    type,
    authorName: s.authorDisplayName ?? '',
    authorChannelId: s.authorChannelId?.value ?? '',
    text: s.textOriginal ?? s.textDisplay ?? '',
    publishedAt: s.publishedAt ?? '',
    likeCount: s.likeCount ?? 0,
    replyCount,
    parentId,
    commentUrl: commentUrl(videoId, c.id),
  };
}

/** Quota estimate for a fetch (each list page = 1 unit). */
export function estimateFetchCost(videos: { commentCount: number | null }[], cap: number, includeReplies: boolean): number {
  let units = 0;
  for (const v of videos) {
    const top = Math.min(cap, v.commentCount ?? cap);
    const pages = Math.max(1, Math.ceil(top / 100));
    units += pages;
    // Rough heuristic: ~3% of threads have > 5 replies and need ≥ 1 comments.list call.
    if (includeReplies) units += Math.ceil(top * 0.03);
  }
  return units;
}

/* ------------------------------------------------------------------ */
/* API response types (subset)                                         */
/* ------------------------------------------------------------------ */

interface YtThumb {
  url: string;
}
interface YtVideoListResponse {
  items?: {
    id: string;
    snippet?: {
      title?: string;
      channelTitle?: string;
      channelId?: string;
      publishedAt?: string;
      thumbnails?: Record<string, YtThumb | undefined>;
    };
    statistics?: { commentCount?: string; viewCount?: string; likeCount?: string };
    contentDetails?: { duration?: string };
  }[];
}
interface YtComment {
  id: string;
  snippet?: {
    authorDisplayName?: string;
    authorChannelId?: { value?: string };
    textOriginal?: string;
    textDisplay?: string;
    publishedAt?: string;
    likeCount?: number;
  };
}
interface YtThreadListResponse {
  nextPageToken?: string;
  items?: {
    id: string;
    snippet?: { topLevelComment?: YtComment; totalReplyCount?: number };
    replies?: { comments?: YtComment[] };
  }[];
}
interface YtCommentListResponse {
  nextPageToken?: string;
  items?: YtComment[];
}
