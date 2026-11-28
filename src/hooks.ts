import { useMemo } from 'react';
import { useStore } from './store';
import { applyFilters, authorKey } from './lib/filters';

/** Live filter result (eligible pool + per-step breakdown). */
export function useFilterResult() {
  const entries = useStore((s) => s.entries);
  const videos = useStore((s) => s.videos);
  const filters = useStore((s) => s.filters);
  const excludedIds = useStore((s) => s.excludedIds);
  return useMemo(() => applyFilters(entries, filters, { videos, excludedIds }), [entries, videos, filters, excludedIds]);
}

/** Entries limited to the selected videos (before other filters). */
export function useScopedEntries() {
  const entries = useStore((s) => s.entries);
  const videoIds = useStore((s) => s.filters.videoIds);
  return useMemo(() => {
    if (!videoIds.length) return entries;
    const set = new Set(videoIds);
    return entries.filter((e) => set.has(e.videoId));
  }, [entries, videoIds]);
}

export function uniqueAuthors(entries: { authorChannelId: string; authorName: string }[]): number {
  return new Set(entries.map((e) => authorKey(e as never))).size;
}
