import { describe, expect, it } from 'vitest';
import { applyFilters } from './filters';
import { DEFAULT_FILTERS, type Entry, type VideoInfo } from '../types';

const BASE = Date.parse('2026-11-01T12:00:00Z');
const iso = (minOffset: number) => new Date(BASE + minOffset * 60_000).toISOString();

const videos: VideoInfo[] = [
  { id: 'vidA1234567', title: 'Video A', channelTitle: 'Owner', channelId: 'UC_OWNER', publishedAt: iso(0), thumbnail: '', isShort: false, durationSec: 300, commentCount: 5, viewCount: 100, likeCount: 10, source: 'youtube' },
  { id: 'vidB1234567', title: 'Video B', channelTitle: 'Owner', channelId: 'UC_OWNER', publishedAt: iso(0), thumbnail: '', isShort: true, durationSec: 45, commentCount: 2, viewCount: 50, likeCount: 5, source: 'youtube' },
];

const entry = (over: Partial<Entry> & { id: string }): Entry => ({
  videoId: 'vidA1234567',
  type: 'comment',
  authorName: '@alice',
  authorChannelId: 'UC_ALICE',
  text: 'Entering the giveaway #win',
  publishedAt: iso(5),
  likeCount: 3,
  replyCount: 0,
  parentId: null,
  commentUrl: '',
  ...over,
});

const sample: Entry[] = [
  entry({ id: '1', authorChannelId: 'UC_ALICE', authorName: '@alice', text: 'Entering the giveaway #win', publishedAt: iso(5), likeCount: 10 }),
  entry({ id: '2', authorChannelId: 'UC_ALICE', authorName: '@alice', text: 'Second comment by Alice', publishedAt: iso(25), likeCount: 2 }),
  entry({ id: '3', authorChannelId: 'UC_BOB', authorName: '@bob', text: 'Great win! #contest', publishedAt: iso(90), likeCount: 0, type: 'reply', parentId: '1' }),
  entry({ id: '4', authorChannelId: 'UC_OWNER', authorName: '@owner', text: 'Thanks for watching! giveaway', publishedAt: iso(2), likeCount: 50 }),
  entry({ id: '5', authorChannelId: 'UC_CAROL', authorName: '@carol', text: 'Spam giveaway link', publishedAt: iso(8), likeCount: 5 }),
  entry({ id: '6', videoId: 'vidB1234567', authorChannelId: 'UC_ALICE', authorName: '@alice', text: 'Also here on Short!', publishedAt: iso(15), likeCount: 4 }),
];

describe('applyFilters', () => {
  it('excludes video owner by default', () => {
    const res = applyFilters(sample, { ...DEFAULT_FILTERS, excludeOwner: true }, { videos });
    expect(res.eligible.map((e) => e.id)).not.toContain('4');
  });

  it('filters include keywords with match any / all, exactWord, and case sensitivity', () => {
    const anyRes = applyFilters(sample, { ...DEFAULT_FILTERS, excludeOwner: false, includeKeywords: ['giveaway', 'contest'], includeMode: 'any' }, { videos });
    expect(anyRes.eligible.map((e) => e.id)).toEqual(['1', '3', '4', '5']);

    const allRes = applyFilters(sample, { ...DEFAULT_FILTERS, excludeOwner: false, includeKeywords: ['giveaway', '#win'], includeMode: 'all' }, { videos });
    expect(allRes.eligible.map((e) => e.id)).toEqual(['1']);

    const exact = applyFilters(sample, { ...DEFAULT_FILTERS, excludeOwner: false, includeKeywords: ['win'], exactWord: true, caseInsensitive: true }, { videos });
    expect(exact.eligible.map((e) => e.id)).toEqual(['1', '3']);

    const caseSens = applyFilters(sample, { ...DEFAULT_FILTERS, excludeOwner: false, includeKeywords: ['Giveaway'], caseInsensitive: false }, { videos });
    expect(caseSens.eligible).toHaveLength(0);
  });

  it('excludes keywords, replies, and entries below minLikes', () => {
    const res = applyFilters(
      sample,
      { ...DEFAULT_FILTERS, excludeOwner: true, excludeKeywords: ['spam'], topLevelOnly: true, minLikes: 4 },
      { videos },
    );
    expect(res.eligible.map((e) => e.id)).toEqual(['1', '6']);
  });

  it('enforces one entry per channel keeping earliest', () => {
    const res = applyFilters(sample, { ...DEFAULT_FILTERS, excludeOwner: true, onePerChannel: true }, { videos });
    const aliceEntries = res.eligible.filter((e) => e.authorChannelId === 'UC_ALICE');
    expect(aliceEntries.map((e) => e.id)).toEqual(['1']);
  });

  it('supports time window presets (First 10 Minutes, First Hour, custom)', () => {
    const first10 = applyFilters(sample, { ...DEFAULT_FILTERS, excludeOwner: true, timePreset: 'first10m' }, { videos });
    expect(first10.eligible.map((e) => e.id)).toEqual(['1', '5']);

    const first1h = applyFilters(sample, { ...DEFAULT_FILTERS, excludeOwner: true, timePreset: 'first1h' }, { videos });
    expect(first1h.eligible.map((e) => e.id)).toEqual(['1', '2', '5', '6']);

    const custom = applyFilters(
      sample,
      { ...DEFAULT_FILTERS, excludeOwner: true, timePreset: 'custom', start: iso(20), end: iso(100) },
      { videos },
    );
    expect(custom.eligible.map((e) => e.id)).toEqual(['2', '3']);
  });

  it('enforces mustCommentOnAll across selected videos', () => {
    const res = applyFilters(sample, { ...DEFAULT_FILTERS, excludeOwner: true, mustCommentOnAll: true }, { videos });
    expect(res.eligible.every((e) => e.authorChannelId === 'UC_ALICE')).toBe(true);
    expect(res.eligible.map((e) => e.id)).toEqual(['1', '2', '6']);
  });
});
