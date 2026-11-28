import type { Entry, VideoInfo } from '../types';
import { ENTRY_FIELDS } from '../types';
import { parseCsv } from './csv';
import { commentUrl } from './youtube';

export interface ImportTable {
  headers: string[];
  rows: Record<string, string>[];
}

export type ColumnMapping = Partial<Record<keyof Entry, string>>;

const MAX_IMPORT_BYTES = 50 * 1024 * 1024;

export async function readImportFile(file: File): Promise<ImportTable> {
  if (file.size > MAX_IMPORT_BYTES) throw new Error('File is larger than 50 MB.');
  const text = await file.text();
  return parseImportText(text, file.name);
}

export function parseImportText(text: string, filename = ''): ImportTable {
  const trimmed = text.replace(/^\uFEFF/, '').trimStart();
  if (filename.toLowerCase().endsWith('.json') || trimmed.startsWith('[') || trimmed.startsWith('{')) {
    let data: unknown;
    try {
      data = JSON.parse(trimmed);
    } catch {
      throw new Error('Could not parse JSON.');
    }
    const list = findArray(data);
    if (!list) throw new Error('JSON must be an array of objects (or contain an "entries"/"comments" array).');
    const headers = new Set<string>();
    const rows = list
      .filter((r): r is Record<string, unknown> => !!r && typeof r === 'object')
      .map((r) => {
        const flat = flatten(r);
        Object.keys(flat).forEach((k) => headers.add(k));
        return flat;
      });
    return { headers: [...headers], rows };
  }
  const grid = parseCsv(text);
  if (grid.length < 2) throw new Error('CSV needs a header row and at least one data row.');
  const headers = grid[0].map((h, i) => h.trim() || `column_${i + 1}`);
  const rows = grid.slice(1).map((r) => Object.fromEntries(headers.map((h, i) => [h, r[i] ?? ''])));
  return { headers, rows };
}

function findArray(data: unknown): unknown[] | null {
  if (Array.isArray(data)) return data;
  if (data && typeof data === 'object') {
    const obj = data as Record<string, unknown>;
    for (const k of ['entries', 'comments', 'items', 'data', 'rows']) if (Array.isArray(obj[k])) return obj[k] as unknown[];
    // multi-video archive produced by this app
    if (Array.isArray(obj.videos)) {
      const all: unknown[] = [];
      for (const v of obj.videos as Record<string, unknown>[]) {
        if (Array.isArray(v?.entries)) all.push(...(v.entries as Record<string, unknown>[]).map((e) => ({ videoId: v.videoId, ...e })));
      }
      if (all.length) return all;
    }
  }
  return null;
}

function flatten(obj: Record<string, unknown>, prefix = '', out: Record<string, string> = {}): Record<string, string> {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) flatten(v as Record<string, unknown>, key, out);
    else out[key] = v === null || v === undefined ? '' : String(v);
  }
  return out;
}

const SYNONYMS: Record<keyof Entry, string[]> = {
  id: ['id', 'commentid', 'comment_id', 'commentid'],
  videoId: ['videoid', 'video_id', 'video'],
  type: ['type', 'kind'],
  authorName: ['authorname', 'author', 'authordisplayname', 'name', 'username', 'user', 'displayname', 'snippet.authordisplayname'],
  authorChannelId: ['authorchannelid', 'channelid', 'author_channel_id', 'channel', 'snippet.authorchannelid.value'],
  text: ['text', 'comment', 'textoriginal', 'textdisplay', 'content', 'message', 'body', 'snippet.textoriginal'],
  publishedAt: ['publishedat', 'published', 'date', 'time', 'timestamp', 'createdat', 'created', 'snippet.publishedat'],
  likeCount: ['likecount', 'likes', 'like_count', 'snippet.likecount'],
  replyCount: ['replycount', 'replies', 'totalreplycount', 'reply_count'],
  parentId: ['parentid', 'parent', 'parent_id', 'snippet.parentid'],
  commentUrl: ['commenturl', 'url', 'link', 'comment_url'],
};

const norm = (s: string) => s.toLowerCase().replace(/[\s_\-()]/g, '').replace(/^snippet\./, 'snippet.');

export function guessMapping(headers: string[]): ColumnMapping {
  const mapping: ColumnMapping = {};
  for (const field of ENTRY_FIELDS) {
    const syn = SYNONYMS[field].map(norm);
    const hit = headers.find((h) => syn.includes(norm(h))) ?? headers.find((h) => norm(h) === norm(field));
    if (hit) mapping[field] = hit;
  }
  return mapping;
}

export function rowsToEntries(
  table: ImportTable,
  mapping: ColumnMapping,
  defaultVideoId = 'imported',
): { entries: Entry[]; videos: VideoInfo[]; skipped: number } {
  const entries: Entry[] = [];
  const ids = new Set<string>();
  let skipped = 0;
  table.rows.forEach((row, i) => {
    const get = (f: keyof Entry) => (mapping[f] ? (row[mapping[f]!] ?? '').trim() : '');
    const text = mapping.text ? row[mapping.text] ?? '' : '';
    const authorName = get('authorName');
    if (!text && !authorName) {
      skipped++;
      return;
    }
    let id = get('id') || `row-${i + 1}`;
    while (ids.has(id)) id = `${id}_dup`;
    ids.add(id);
    const videoId = get('videoId') || defaultVideoId;
    const parentId = get('parentId') || null;
    const rawType = get('type').toLowerCase();
    const type: Entry['type'] = rawType === 'reply' || rawType === 'comment' ? rawType : parentId ? 'reply' : 'comment';
    const ts = Date.parse(get('publishedAt'));
    entries.push({
      id,
      videoId,
      type,
      authorName: authorName || '(unknown)',
      authorChannelId: get('authorChannelId'),
      text,
      publishedAt: Number.isFinite(ts) ? new Date(ts).toISOString() : '',
      likeCount: toInt(get('likeCount')),
      replyCount: toInt(get('replyCount')),
      parentId,
      commentUrl: safeUrl(get('commentUrl')) || (/^[A-Za-z0-9_-]{11}$/.test(videoId) && get('id') ? commentUrl(videoId, id) : ''),
    });
  });

  const videoIds = [...new Set(entries.map((e) => e.videoId))];
  const videos: VideoInfo[] = videoIds.map((vid) => ({
    id: vid,
    title: vid === defaultVideoId ? 'Imported comments' : `Imported: ${vid}`,
    channelTitle: 'Imported file',
    channelId: '',
    publishedAt: '',
    thumbnail: '',
    isShort: false,
    durationSec: null,
    commentCount: entries.filter((e) => e.videoId === vid && e.type === 'comment').length,
    viewCount: null,
    likeCount: null,
    source: 'import',
  }));
  return { entries, videos, skipped };
}

function toInt(s: string): number {
  const n = parseInt(s.replace(/[,\s]/g, ''), 10);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

/** Only allow http(s) links from imported files (no javascript: URLs). */
export function safeUrl(s: string): string {
  try {
    const u = new URL(s);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : '';
  } catch {
    return '';
  }
}
