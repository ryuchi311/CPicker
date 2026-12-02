export type EntryType = 'comment' | 'reply';

/** Normalised comment/reply entry (spec §5). */
export interface Entry {
  id: string;
  videoId: string;
  type: EntryType;
  authorName: string;
  authorChannelId: string;
  text: string;
  publishedAt: string; // ISO 8601
  likeCount: number;
  replyCount: number;
  parentId: string | null;
  commentUrl: string;
}

export const ENTRY_FIELDS: (keyof Entry)[] = [
  'id',
  'videoId',
  'type',
  'authorName',
  'authorChannelId',
  'text',
  'publishedAt',
  'likeCount',
  'replyCount',
  'parentId',
  'commentUrl',
];

export interface VideoInfo {
  id: string;
  title: string;
  channelTitle: string;
  channelId: string;
  publishedAt: string;
  thumbnail: string;
  isShort: boolean;
  durationSec: number | null;
  commentCount: number | null; // null when hidden / disabled
  viewCount: number | null;
  likeCount: number | null;
  source: 'youtube' | 'import';
}

export type VideoFetchStatus =
  | { state: 'idle' }
  | { state: 'loading'; fetched: number; target: number }
  | { state: 'done'; fetched: number; truncated: boolean }
  | { state: 'cancelled'; fetched: number }
  | { state: 'error'; message: string; fetched: number };

export type KeywordMode = 'any' | 'all';

export type TimePreset = 'none' | 'first10m' | 'first1h' | 'last24h' | 'last7d' | 'custom';

export interface Filters {
  includeKeywords: string[];
  includeMode: KeywordMode;
  excludeKeywords: string[];
  exactWord: boolean;
  caseInsensitive: boolean;
  timePreset: TimePreset;
  /** ISO strings; used when timePreset === 'custom' */
  start: string | null;
  end: string | null;
  onePerChannel: boolean;
  minLikes: number;
  topLevelOnly: boolean;
  excludeOwner: boolean;
  mustCommentOnAll: boolean;
  /** Restrict to these video IDs (empty = all loaded videos) */
  videoIds: string[];
}

export const DEFAULT_FILTERS: Filters = {
  includeKeywords: [],
  includeMode: 'any',
  excludeKeywords: [],
  exactWord: false,
  caseInsensitive: true,
  timePreset: 'none',
  start: null,
  end: null,
  onePerChannel: false,
  minLikes: 0,
  topLevelOnly: false,
  excludeOwner: true,
  mustCommentOnAll: false,
  videoIds: [],
};

export interface DrawConfig {
  winners: number;
  alternates: number;
  onePrizePerPerson: boolean;
}

export interface RandomValueRecord {
  purpose: 'winner' | 'alternate' | 'reroll';
  slot: number;
  /** raw 32-bit values drawn from crypto.getRandomValues (rejected ones included) */
  raw: number[];
  /** size of the remaining candidate pool at that moment */
  range: number;
  /** accepted index into the remaining pool */
  index: number;
  entryId: string;
}

export interface AuditPick {
  slot: number;
  entryId: string;
  videoId: string;
  authorName: string;
  authorChannelId: string;
  commentUrl: string;
}

export interface RerollEvent {
  at: string;
  kind: 'winner' | 'alternate';
  slot: number;
  replaced: AuditPick;
  replacement: AuditPick | null;
  reason?: string;
}

export interface AuditLog {
  format: 'youtube-comment-picker/audit@1';
  drawId: string;
  timestamp: string;
  app: { name: string; version: string };
  sources: { videoId: string; title: string }[];
  filters: Filters;
  manualExclusions: number;
  config: DrawConfig;
  eligiblePoolSize: number;
  eligibleHash: {
    algorithm: 'SHA-256';
    input: string;
    value: string;
  };
  rng: {
    source: 'crypto.getRandomValues';
    method: string;
    values: RandomValueRecord[];
  };
  winners: AuditPick[];
  alternates: AuditPick[];
  rerolls: RerollEvent[];
}

export interface DrawResult {
  winners: Entry[];
  alternates: Entry[];
  audit: AuditLog;
}

export type DrawMode = 'slot' | 'wheel' | 'cards' | 'matrix' | 'gacha' | 'race';
export type DrawSpeed = 'fast' | 'normal' | 'suspense' | 'dramatic' | 'custom';

export interface Settings {
  theme: 'system' | 'light' | 'dark';
  exportColumns: (keyof Entry)[];
  drawMode?: DrawMode;
  drawSpeed?: DrawSpeed;
  drawCustomSeconds?: number;
  drawSpeedCustomized?: boolean;
  drawSound?: boolean;
}

export interface SavedProject {
  id: string;
  name: string;
  videoIds: string[];
  filters: Filters;
  drawConfig: DrawConfig;
  updatedAt: string;
}

export interface UserProfile {
  sub: string;
  email: string;
  name: string;
  picture?: string;
}
