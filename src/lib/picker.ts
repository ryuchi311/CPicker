import type { AuditLog, AuditPick, DrawConfig, DrawResult, Entry, Filters, RandomValueRecord, VideoInfo } from '../types';
import { authorKey } from './filters';
import { canonicalIdList, sha256Hex } from './hash';
import { secureId, secureRandomInt, type RandomSource } from './random';

export const APP_INFO = { name: 'YouTube Comment Picker', version: '1.0.0' };

export interface DrawState extends DrawResult {
  /** entries that were replaced via re-roll (kept for the log) */
  replaced: Entry[];
}

const byId = (a: Entry, b: Entry) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

export const toPick = (e: Entry, slot: number): AuditPick => ({
  slot,
  entryId: e.id,
  videoId: e.videoId,
  authorName: e.authorName,
  authorChannelId: e.authorChannelId,
  commentUrl: e.commentUrl,
});

/**
 * Pick one entry from `pool` (mutated: the pick — and, with one prize per
 * person, every other entry by the same author — is removed).
 */
function pickOne(
  pool: Entry[],
  onePrizePerPerson: boolean,
  purpose: RandomValueRecord['purpose'],
  slot: number,
  source?: RandomSource,
): { entry: Entry; record: RandomValueRecord } {
  const r = secureRandomInt(pool.length, source);
  const entry = pool[r.value];
  const record: RandomValueRecord = { purpose, slot, raw: r.raw, range: pool.length, index: r.value, entryId: entry.id };
  if (onePrizePerPerson) {
    const k = authorKey(entry);
    for (let i = pool.length - 1; i >= 0; i--) if (authorKey(pool[i]) === k) pool.splice(i, 1);
  } else {
    pool.splice(r.value, 1);
  }
  return { entry, record };
}

export interface DrawContext {
  filters: Filters;
  videos: Pick<VideoInfo, 'id' | 'title'>[];
  manualExclusions: number;
  source?: RandomSource;
  now?: Date;
}

/**
 * Fair draw. The eligible pool is sorted by entry ID (canonical order, so the
 * published SHA-256 hash and the recorded random indexes can be re-checked by
 * anyone holding the same data), then winners and alternates are drawn
 * without replacement using unbiased crypto randomness.
 */
export async function runDraw(eligible: Entry[], config: DrawConfig, ctx: DrawContext): Promise<DrawState> {
  if (config.winners < 1) throw new Error('Choose at least one winner.');
  if (!eligible.length) throw new Error('No eligible entries to draw from.');

  const sorted = [...eligible].sort(byId);
  const hashInput = canonicalIdList(sorted.map((e) => e.id));
  const hash = await sha256Hex(hashInput);
  const pool = [...sorted];
  const values: RandomValueRecord[] = [];
  const winners: Entry[] = [];
  const alternates: Entry[] = [];

  for (let i = 0; i < config.winners && pool.length; i++) {
    const { entry, record } = pickOne(pool, config.onePrizePerPerson, 'winner', i + 1, ctx.source);
    winners.push(entry);
    values.push(record);
  }
  for (let i = 0; i < config.alternates && pool.length; i++) {
    const { entry, record } = pickOne(pool, config.onePrizePerPerson, 'alternate', i + 1, ctx.source);
    alternates.push(entry);
    values.push(record);
  }

  const audit: AuditLog = {
    format: 'youtube-comment-picker/audit@1',
    drawId: secureId(),
    timestamp: (ctx.now ?? new Date()).toISOString(),
    app: APP_INFO,
    sources: ctx.videos.map((v) => ({ videoId: v.id, title: v.title })),
    filters: ctx.filters,
    manualExclusions: ctx.manualExclusions,
    config,
    eligiblePoolSize: sorted.length,
    eligibleHash: {
      algorithm: 'SHA-256',
      input: 'Eligible entry IDs sorted ascending (UTF-16 code unit order), joined with "\\n", UTF-8 encoded',
      value: hash,
    },
    rng: {
      source: 'crypto.getRandomValues',
      method:
        'Pool sorted by entry ID. For each slot: draw uint32 values x until x < 2^32 - (2^32 mod n) (rejection sampling), index = x mod n into the remaining pool; the pick is removed (with one prize per person, all entries by that author are removed).',
      values,
    },
    winners: winners.map((e, i) => toPick(e, i + 1)),
    alternates: alternates.map((e, i) => toPick(e, i + 1)),
    rerolls: [],
  };
  return { winners, alternates, replaced: [], audit };
}

/** Entries still available for a re-roll. */
export function remainingPool(eligible: Entry[], state: DrawState): Entry[] {
  const used = [...state.winners, ...state.alternates, ...state.replaced];
  const usedIds = new Set(used.map((e) => e.id));
  const usedAuthors = new Set(used.map(authorKey));
  return [...eligible]
    .sort(byId)
    .filter((e) => !usedIds.has(e.id) && !(state.audit.config.onePrizePerPerson && usedAuthors.has(authorKey(e))));
}

/**
 * Re-roll a single winner/alternate slot. The replaced entry stays in the
 * audit log (rerolls[]) and is never eligible again in this draw.
 */
export function rerollSlot(
  eligible: Entry[],
  state: DrawState,
  kind: 'winner' | 'alternate',
  slot: number,
  opts: { reason?: string; source?: RandomSource; now?: Date } = {},
): DrawState {
  const list = kind === 'winner' ? state.winners : state.alternates;
  const idx = slot - 1;
  const old = list[idx];
  if (!old) throw new Error('No entry in that slot.');

  const pool = remainingPool(eligible, { ...state, replaced: [...state.replaced, old] });
  const at = (opts.now ?? new Date()).toISOString();
  const nextList = [...list];
  let record: RandomValueRecord | null = null;
  let replacement: Entry | null = null;
  if (pool.length) {
    const r = pickOne(pool, state.audit.config.onePrizePerPerson, 'reroll', slot, opts.source);
    replacement = r.entry;
    record = { ...r.record };
    nextList[idx] = r.entry;
  } else {
    nextList.splice(idx, 1);
  }

  const winners = kind === 'winner' ? nextList : state.winners;
  const alternates = kind === 'alternate' ? nextList : state.alternates;
  return {
    winners,
    alternates,
    replaced: [...state.replaced, old],
    audit: {
      ...state.audit,
      rng: { ...state.audit.rng, values: record ? [...state.audit.rng.values, record] : state.audit.rng.values },
      winners: winners.map((e, i) => toPick(e, i + 1)),
      alternates: alternates.map((e, i) => toPick(e, i + 1)),
      rerolls: [
        ...state.audit.rerolls,
        { at, kind, slot, replaced: toPick(old, slot), replacement: replacement ? toPick(replacement, slot) : null, reason: opts.reason },
      ],
    },
  };
}

/** Recompute the eligible-pool hash, e.g. to verify an audit log against data. */
export async function poolHash(ids: string[]): Promise<string> {
  return sha256Hex(canonicalIdList(ids));
}
