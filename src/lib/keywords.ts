import type { Entry } from '../types';

// Compact English stop-word list (plus common YouTube filler).
const STOP = new Set(
  `a about above after again against all am an and any are aren't as at be because been before being below between both but by
can can't cannot could couldn't did didn't do does doesn't doing don't down during each few for from further had hadn't has hasn't
have haven't having he he'd he'll he's her here here's hers herself him himself his how how's i i'd i'll i'm i've if in into is
isn't it it's its itself let's me more most mustn't my myself no nor not of off on once only or other ought our ours ourselves
out over own same shan't she she'd she'll she's should shouldn't so some such than that that's the their theirs them themselves
then there there's these they they'd they'll they're they've this those through to too under until up very was wasn't we we'd
we'll we're we've were weren't what what's when when's where where's which while who who's whom why why's with won't would
wouldn't you you'd you'll you're you've your yours yourself yourselves im ive dont cant wont thats youre just like get got also
really much one will even still lol oh yes yeah ok okay u ur pls please gonna wanna its it's de la el en y que es un una le les
des et the video videos`
    .split(/\s+/)
    .filter(Boolean),
);

const WORD_RE = /[\p{L}\p{N}][\p{L}\p{N}'’_-]*/gu;
const HASHTAG_RE = /#[\p{L}\p{N}_]+/gu;

export interface TermCount {
  term: string;
  count: number;
}

/** Top words, counted once per entry, stop words and numbers removed. */
export function topKeywords(entries: Entry[], limit = 20): TermCount[] {
  const counts = new Map<string, number>();
  for (const e of entries) {
    const text = e.text.replace(HASHTAG_RE, ' ').replace(/https?:\/\/\S+/g, ' ').toLowerCase();
    const seen = new Set<string>();
    for (const m of text.matchAll(WORD_RE)) {
      const w = m[0].replace(/['’_-]+$/, '');
      if (w.length < 3 || STOP.has(w) || /^\d+$/.test(w)) continue;
      seen.add(w);
    }
    for (const w of seen) counts.set(w, (counts.get(w) ?? 0) + 1);
  }
  return toSorted(counts, limit);
}

export function topHashtags(entries: Entry[], limit = 15): TermCount[] {
  const counts = new Map<string, number>();
  for (const e of entries) {
    const seen = new Set<string>();
    for (const m of e.text.matchAll(HASHTAG_RE)) seen.add(m[0].toLowerCase());
    for (const h of seen) counts.set(h, (counts.get(h) ?? 0) + 1);
  }
  return toSorted(counts, limit);
}

function toSorted(counts: Map<string, number>, limit: number): TermCount[] {
  return [...counts.entries()]
    .map(([term, count]) => ({ term, count }))
    .sort((a, b) => b.count - a.count || a.term.localeCompare(b.term))
    .slice(0, limit);
}
