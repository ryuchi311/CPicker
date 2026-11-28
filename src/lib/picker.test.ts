import { describe, expect, it } from 'vitest';
import { poolHash, rerollSlot, runDraw } from './picker';
import { secureRandomInt } from './random';
import { DEFAULT_FILTERS, type Entry } from '../types';

const makeEntry = (i: number, author = `UC_${i}`): Entry => ({
  id: `c${String(i).padStart(3, '0')}`,
  videoId: 'vidA1234567',
  type: 'comment',
  authorName: `@user${i}`,
  authorChannelId: author,
  text: `Comment ${i}`,
  publishedAt: '2026-11-01T12:00:00Z',
  likeCount: i,
  replyCount: 0,
  parentId: null,
  commentUrl: `https://www.youtube.com/watch?v=vidA1234567&lc=c${i}`,
});

const fixedSource = (values: number[]) => {
  let idx = 0;
  return (buf: Uint32Array<ArrayBuffer>) => {
    buf[0] = values[idx++ % values.length] >>> 0;
    return buf;
  };
};

describe('secureRandomInt', () => {
  it('uses rejection sampling to avoid modulo bias', () => {
    // For n = 3, 2^32 % 3 = 1, so limit = 0xFFFF_FFFF. Value 0xFFFF_FFFF must be rejected.
    const r = secureRandomInt(3, fixedSource([0xffffffff, 5]));
    expect(r.raw).toEqual([0xffffffff, 5]);
    expect(r.value).toBe(2);
  });
});

describe('runDraw & rerollSlot', () => {
  it('draws winners and alternates with verifiable SHA-256 hash and onePrizePerPerson', async () => {
    const entries = [makeEntry(1, 'UC_A'), makeEntry(2, 'UC_A'), makeEntry(3, 'UC_B'), makeEntry(4, 'UC_C')];
    const res = await runDraw(
      entries,
      { winners: 2, alternates: 1, onePrizePerPerson: true },
      { filters: DEFAULT_FILTERS, videos: [{ id: 'vidA1234567', title: 'Test' }], manualExclusions: 0, source: fixedSource([0, 0, 0]) },
    );

    expect(res.winners.map((w) => w.id)).toEqual(['c001', 'c003']);
    expect(res.alternates.map((a) => a.id)).toEqual(['c004']);
    expect(res.audit.eligiblePoolSize).toBe(4);
    expect(res.audit.eligibleHash.value).toBe(await poolHash(entries.map((e) => e.id)));
    expect(res.audit.rng.values).toHaveLength(3);
  });

  it('re-rolls a single slot and keeps the replaced winner in the audit log', async () => {
    const entries = [makeEntry(1), makeEntry(2), makeEntry(3), makeEntry(4)];
    const first = await runDraw(
      entries,
      { winners: 2, alternates: 0, onePrizePerPerson: true },
      { filters: DEFAULT_FILTERS, videos: [{ id: 'vidA1234567', title: 'Test' }], manualExclusions: 0, source: fixedSource([0, 0]) },
    );
    expect(first.winners.map((w) => w.id)).toEqual(['c001', 'c002']);

    const next = rerollSlot(entries, first, 'winner', 1, { source: fixedSource([1]) });
    expect(next.winners.map((w) => w.id)).toEqual(['c004', 'c002']);
    expect(next.audit.rerolls).toHaveLength(1);
    expect(next.audit.rerolls[0].replaced.entryId).toBe('c001');
    expect(next.audit.rerolls[0].replacement?.entryId).toBe('c004');
  });
});
