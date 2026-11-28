import type { AuditLog, Entry, VideoInfo } from '../types';
import { ENTRY_FIELDS } from '../types';
import { toCsv } from './csv';
import { topHashtags, topKeywords } from './keywords';
import { createZip } from './zip';

export const COLUMN_LABELS: Record<keyof Entry, string> = {
  id: 'Comment ID',
  videoId: 'Video ID',
  type: 'Type',
  authorName: 'Author',
  authorChannelId: 'Author channel ID',
  text: 'Text',
  publishedAt: 'Published at',
  likeCount: 'Likes',
  replyCount: 'Replies',
  parentId: 'Parent ID',
  commentUrl: 'Comment URL',
};

export const DEFAULT_EXPORT_COLUMNS: (keyof Entry)[] = ['videoId', 'authorName', 'text', 'publishedAt', 'likeCount', 'type', 'commentUrl'];

export function entriesToCsv(entries: Entry[], columns: (keyof Entry)[]): string {
  const cols = columns.length ? columns : ENTRY_FIELDS;
  return toCsv(cols, entries.map((e) => cols.map((c) => e[c])));
}

export function entriesToJson(entries: Entry[], columns: (keyof Entry)[], meta: Record<string, unknown> = {}): string {
  const cols = columns.length ? columns : ENTRY_FIELDS;
  return JSON.stringify(
    {
      ...meta,
      exportedAt: new Date().toISOString(),
      attribution: 'Comment data from YouTube via the YouTube Data API. Subject to the YouTube Terms of Service.',
      count: entries.length,
      entries: entries.map((e) => Object.fromEntries(cols.map((c) => [c, e[c]]))),
    },
    null,
    2,
  );
}

/** JSON archive of multiple videos: metadata + entries grouped per video. */
export function multiVideoJson(videos: VideoInfo[], entries: Entry[], columns: (keyof Entry)[], audit?: AuditLog | null): string {
  const cols = columns.length ? columns : ENTRY_FIELDS;
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      attribution: 'Comment data from YouTube via the YouTube Data API. Subject to the YouTube Terms of Service.',
      videos: videos.map((v) => ({
        videoId: v.id,
        title: v.title,
        channelTitle: v.channelTitle,
        type: v.isShort ? 'short' : 'video',
        url: videoUrl(v),
        entries: entries.filter((e) => e.videoId === v.id).map((e) => Object.fromEntries(cols.map((c) => [c, e[c]]))),
      })),
      audit: audit ?? undefined,
    },
    null,
    2,
  );
}

export const videoUrl = (v: Pick<VideoInfo, 'id' | 'isShort'>) =>
  v.isShort ? `https://www.youtube.com/shorts/${v.id}` : `https://www.youtube.com/watch?v=${v.id}`;

const safeName = (s: string) =>
  s
    .replace(/[\\/:*?"<>|\x00-\x1f]+/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60) || 'video';

const mdEscape = (s: string) => s.replace(/([\\`*_{}[\]()#+\-.!|<>])/g, '\\$1').replace(/\n+/g, ' ');

export function summaryMarkdown(opts: {
  videos: VideoInfo[];
  entries: Entry[];
  winners: Entry[];
  alternates: Entry[];
  audit: AuditLog | null;
}): string {
  const { videos, entries, winners, alternates, audit } = opts;
  const lines: string[] = [];
  lines.push('# YouTube Comment Picker — export summary', '');
  lines.push(`Exported: ${new Date().toISOString()}`, '');
  lines.push('> Comment data from YouTube via the YouTube Data API, subject to the YouTube Terms of Service.', '');
  lines.push('## Videos', '', '| Video | Type | Entries | Comments | Replies | Unique commenters | Likes |', '|---|---|---:|---:|---:|---:|---:|');
  for (const v of videos) {
    const es = entries.filter((e) => e.videoId === v.id);
    const authors = new Set(es.map((e) => e.authorChannelId || e.authorName));
    lines.push(
      `| [${mdEscape(v.title)}](${videoUrl(v)}) | ${v.isShort ? 'Short' : 'Video'} | ${es.length} | ${es.filter((e) => e.type === 'comment').length} | ${
        es.filter((e) => e.type === 'reply').length
      } | ${authors.size} | ${es.reduce((s, e) => s + e.likeCount, 0)} |`,
    );
  }
  lines.push('', `**Total entries:** ${entries.length}`, '');

  const kws = topKeywords(entries, 15);
  const tags = topHashtags(entries, 10);
  lines.push('## Top keywords', '', kws.length ? kws.map((k) => `- ${mdEscape(k.term)} (${k.count})`).join('\n') : '_none_', '');
  lines.push('## Top hashtags', '', tags.length ? tags.map((k) => `- ${mdEscape(k.term)} (${k.count})`).join('\n') : '_none_', '');

  const pickTable = (list: Entry[]) =>
    list.length
      ? ['| # | Author | Likes | Comment | Link |', '|---:|---|---:|---|---|', ...list.map((e, i) => `| ${i + 1} | ${mdEscape(e.authorName)} | ${e.likeCount} | ${mdEscape(e.text.slice(0, 140))} | [open](${e.commentUrl}) |`)].join('\n')
      : '_none_';
  lines.push('## Winners', '', pickTable(winners), '');
  lines.push('## Alternates', '', pickTable(alternates), '');

  lines.push('## Audit log', '');
  if (audit) {
    lines.push(
      `- Draw ID: \`${audit.drawId}\``,
      `- Timestamp: ${audit.timestamp}`,
      `- Eligible pool: ${audit.eligiblePoolSize}`,
      `- SHA-256 of sorted eligible IDs: \`${audit.eligibleHash.value}\``,
      '',
      '```json',
      JSON.stringify(audit, null, 2),
      '```',
    );
  } else lines.push('_No draw has been run._');
  return lines.join('\n') + '\n';
}

export function buildZip(opts: {
  videos: VideoInfo[];
  entries: Entry[];
  columns: (keyof Entry)[];
  winners: Entry[];
  alternates: Entry[];
  audit: AuditLog | null;
}): Uint8Array {
  const { videos, entries, columns } = opts;
  const cols = columns.includes('videoId') ? columns : (['videoId', ...columns] as (keyof Entry)[]);
  const used = new Set<string>();
  const files = videos.map((v) => {
    let name = `${safeName(v.title)} (${v.id}).csv`;
    while (used.has(name)) name = `_${name}`;
    used.add(name);
    return { name: `comments/${name}`, data: entriesToCsv(entries.filter((e) => e.videoId === v.id), cols) };
  });
  files.push({ name: 'summary.md', data: summaryMarkdown(opts) });
  if (opts.audit) files.push({ name: 'audit-log.json', data: JSON.stringify(opts.audit, null, 2) });
  return createZip(files);
}

export function download(filename: string, data: string | Uint8Array, mime: string): void {
  const blob = new Blob([data as BlobPart], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const stamp = () => new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19);
