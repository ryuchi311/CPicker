import type { Entry, Filters, VideoInfo } from '../types';

/* ------------------------------------------------------------------ */
/* Keyword matching                                                    */
/* ------------------------------------------------------------------ */

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export interface MatchOptions {
  exactWord: boolean;
  caseInsensitive: boolean;
}

/** Build a predicate `text → boolean` for one keyword. */
export function keywordMatcher(keyword: string, opts: MatchOptions): (text: string) => boolean {
  const kw = keyword.trim();
  if (!kw) return () => true;
  if (opts.exactWord) {
    const re = new RegExp(`(?<![\\p{L}\\p{N}_])${escapeRe(kw)}(?![\\p{L}\\p{N}_])`, opts.caseInsensitive ? 'iu' : 'u');
    return (text) => re.test(text);
  }
  if (opts.caseInsensitive) {
    const needle = kw.toLocaleLowerCase();
    return (text) => text.toLocaleLowerCase().includes(needle);
  }
  return (text) => text.includes(kw);
}

/** Regex that matches any of the keywords (for highlighting in the table). */
export function highlightRegex(keywords: string[], opts: MatchOptions): RegExp | null {
  const kws = keywords.map((k) => k.trim()).filter(Boolean);
  if (!kws.length) return null;
  const body = kws
    .sort((a, b) => b.length - a.length)
    .map((k) => (opts.exactWord ? `(?<![\\p{L}\\p{N}_])${escapeRe(k)}(?![\\p{L}\\p{N}_])` : escapeRe(k)))
    .join('|');
  return new RegExp(`(${body})`, opts.caseInsensitive ? 'giu' : 'gu');
}

/* ------------------------------------------------------------------ */
/* Time window                                                         */
/* ------------------------------------------------------------------ */

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

export const TIME_PRESETS: { value: Filters['timePreset']; label: string }[] = [
  { value: 'none', label: 'Any time' },
  { value: 'first10m', label: 'First 10 Minutes' },
  { value: 'first1h', label: 'First Hour' },
  { value: 'last24h', label: 'Last 24 Hours' },
  { value: 'last7d', label: 'Last 7 Days' },
  { value: 'custom', label: 'Custom range' },
];

/**
 * Returns a predicate for the active time window, or null if no window applies.
 * "First 10 minutes / first hour" are measured from each video's publish time
 * (falls back to its earliest loaded comment for imported data).
 */
export function timeWindowPredicate(
  filters: Filters,
  videoStart: Map<string, number>,
  now: number,
): ((e: Entry) => boolean) | null {
  const t = (e: Entry) => Date.parse(e.publishedAt);
  switch (filters.timePreset) {
    case 'first10m':
    case 'first1h': {
      const span = filters.timePreset === 'first10m' ? 10 * MIN : HOUR;
      return (e) => {
        const base = videoStart.get(e.videoId);
        if (base === undefined) return false;
        const ts = t(e);
        return ts >= base && ts <= base + span;
      };
    }
    case 'last24h':
      return (e) => t(e) >= now - DAY && t(e) <= now;
    case 'last7d':
      return (e) => t(e) >= now - 7 * DAY && t(e) <= now;
    case 'custom': {
      const s = filters.start ? Date.parse(filters.start) : -Infinity;
      const en = filters.end ? Date.parse(filters.end) : Infinity;
      if (!Number.isFinite(s) && !Number.isFinite(en)) return null;
      return (e) => {
        const ts = t(e);
        return ts >= s && ts <= en;
      };
    }
    default:
      return null;
  }
}

/* ------------------------------------------------------------------ */
/* Pipeline                                                            */
/* ------------------------------------------------------------------ */

export interface FilterContext {
  videos: VideoInfo[];
  /** entries manually excluded via bulk actions */
  excludedIds?: Set<string>;
  now?: number;
}

export interface FilterStep {
  label: string;
  removed: number;
}

export interface FilterResult {
  eligible: Entry[];
  total: number;
  steps: FilterStep[];
}

export const authorKey = (e: Entry) => (e.authorChannelId ? `ch:${e.authorChannelId}` : `name:${e.authorName.trim().toLowerCase()}`);

const byTimeThenId = (a: Entry, b: Entry) => {
  const d = Date.parse(a.publishedAt) - Date.parse(b.publishedAt);
  if (d !== 0 && Number.isFinite(d)) return d;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
};

export function videoStartTimes(entries: Entry[], videos: VideoInfo[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const v of videos) {
    const ts = Date.parse(v.publishedAt);
    if (Number.isFinite(ts)) m.set(v.id, ts);
  }
  const known = new Set(m.keys());
  for (const e of entries) {
    if (known.has(e.videoId)) continue;
    const ts = Date.parse(e.publishedAt);
    if (!Number.isFinite(ts)) continue;
    const cur = m.get(e.videoId);
    if (cur === undefined || ts < cur) m.set(e.videoId, ts);
  }
  return m;
}

/**
 * Apply all filters (spec §6). Order:
 * video scope → manual exclusions → top-level only → min likes → video owner →
 * time window → include keywords → exclude keywords → must comment on all
 * videos → one entry per channel (earliest kept).
 */
export function applyFilters(entries: Entry[], filters: Filters, ctx: FilterContext): FilterResult {
  const steps: FilterStep[] = [];
  let pool = entries;
  const step = (label: string, pred: (e: Entry) => boolean) => {
    const before = pool.length;
    pool = pool.filter(pred);
    if (before !== pool.length) steps.push({ label, removed: before - pool.length });
  };

  const scope = filters.videoIds.length ? new Set(filters.videoIds) : null;
  if (scope) step('Other videos', (e) => scope.has(e.videoId));
  const scoped = pool;

  if (ctx.excludedIds?.size) step('Manually excluded', (e) => !ctx.excludedIds!.has(e.id));
  if (filters.topLevelOnly) step('Replies', (e) => e.type === 'comment');
  if (filters.minLikes > 0) step(`Fewer than ${filters.minLikes} likes`, (e) => e.likeCount >= filters.minLikes);

  if (filters.excludeOwner) {
    const owners = new Map(ctx.videos.map((v) => [v.id, v.channelId]));
    step('Video owner', (e) => {
      const owner = owners.get(e.videoId);
      return !(owner && e.authorChannelId && owner === e.authorChannelId);
    });
  }

  const tw = timeWindowPredicate(filters, videoStartTimes(entries, ctx.videos), ctx.now ?? Date.now());
  if (tw) step('Outside time window', tw);

  const mopts = { exactWord: filters.exactWord, caseInsensitive: filters.caseInsensitive };
  const inc = filters.includeKeywords.filter((k) => k.trim()).map((k) => keywordMatcher(k, mopts));
  if (inc.length) {
    step(
      filters.includeMode === 'all' ? 'Missing a required keyword' : 'No required keyword',
      filters.includeMode === 'all' ? (e) => inc.every((m) => m(e.text)) : (e) => inc.some((m) => m(e.text)),
    );
  }
  const exc = filters.excludeKeywords.filter((k) => k.trim()).map((k) => keywordMatcher(k, mopts));
  if (exc.length) step('Contains an excluded keyword', (e) => !exc.some((m) => m(e.text)));

  if (filters.mustCommentOnAll) {
    // Participation is checked on every loaded comment of the selected videos.
    const target = scope ? [...scope] : [...new Set(entries.map((e) => e.videoId))];
    if (target.length > 1) {
      const seen = new Map<string, Set<string>>();
      for (const e of scoped) {
        const k = authorKey(e);
        if (!seen.has(k)) seen.set(k, new Set());
        seen.get(k)!.add(e.videoId);
      }
      step('Did not comment on all videos', (e) => {
        const s = seen.get(authorKey(e));
        return !!s && target.every((v) => s.has(v));
      });
    }
  }

  if (filters.onePerChannel) {
    const sorted = [...pool].sort(byTimeThenId);
    const keep = new Set<string>();
    const authors = new Set<string>();
    for (const e of sorted) {
      const k = authorKey(e);
      if (authors.has(k)) continue;
      authors.add(k);
      keep.add(e.id);
    }
    step('Extra entries from same channel', (e) => keep.has(e.id));
  }

  return { eligible: pool, total: entries.length, steps };
}

export function activeFilterCount(f: Filters): number {
  let n = 0;
  if (f.includeKeywords.length) n++;
  if (f.excludeKeywords.length) n++;
  if (f.timePreset !== 'none') n++;
  if (f.onePerChannel) n++;
  if (f.minLikes > 0) n++;
  if (f.topLevelOnly) n++;
  if (f.excludeOwner) n++;
  if (f.mustCommentOnAll) n++;
  if (f.videoIds.length) n++;
  return n;
}
