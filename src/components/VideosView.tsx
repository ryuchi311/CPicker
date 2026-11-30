import { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  CircleCheck,
  CircleExclamationPoint,
  Database,
  Funnel,
  LoaderCircle,
  Play,
  Plus,
  Settings,
  Square,
  Trophy,
  Upload,
  Video,
  X,
} from 'lucide-react';
import { useStore } from '../store';
import { estimateFetchCost, parseVideoInput } from '../lib/youtube';
import { DAILY_QUOTA_DEFAULT, LARGE_FETCH_UNITS } from '../lib/quota';
import { cx, fmtCompact, fmtDate, fmtDuration, fmtNum } from '../lib/format';
import { videoUrl } from '../lib/export';
import type { VideoInfo } from '../types';
import { Alert, Badge, Button, Card, EmptyState, Field, HelpTip, Modal, Progress, Segmented, Toggle, inputCls } from './ui';
import { ImportDialog } from './ImportDialog';

function VideoCard({ v }: { v: VideoInfo }) {
  const status = useStore((s) => s.fetchStatus[v.id]);
  const count = useStore((s) => s.entries.reduce((n, e) => (e.videoId === v.id ? n + 1 : n), 0));
  const removeVideo = useStore((s) => s.removeVideo);
  const fetching = useStore((s) => s.fetching);

  return (
    <article className="flex gap-4 rounded-xl border border-black/[0.08] bg-white p-4 transition-colors duration-150 hover:border-black/[0.16] dark:border-white/[0.08] dark:bg-[#19191b] dark:hover:border-white/[0.16]">
      <a
        href={v.source === 'youtube' ? videoUrl(v) : undefined}
        target="_blank"
        rel="noopener noreferrer"
        className="relative block w-32 shrink-0 overflow-hidden rounded-lg bg-[#f4f4f5] sm:w-40 dark:bg-[#232325]"
      >
        {v.thumbnail ? (
          <img src={v.thumbnail} alt="" className="aspect-video w-full object-cover" loading="lazy" />
        ) : (
          <div className="flex aspect-video items-center justify-center text-[#737373] dark:text-[#85858b]">
            <Video className="size-4" strokeWidth={1.5} />
          </div>
        )}
        {v.durationSec != null && (
          <span className="absolute right-1.5 bottom-1.5 rounded-[4px] bg-black/80 px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-white">
            {fmtDuration(v.durationSec)}
          </span>
        )}
      </a>

      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-2">
          <h3 className="line-clamp-2 flex-1 text-sm font-medium text-[#171717] dark:text-[#ededed]" title={v.title}>
            {v.title}
          </h3>
          <button
            type="button"
            onClick={() => removeVideo(v.id)}
            disabled={fetching}
            className="rounded-[6px] p-1 text-[#737373] transition-colors duration-150 hover:bg-[#f4f4f5] hover:text-[#171717] disabled:opacity-40 dark:text-[#85858b] dark:hover:bg-[#232325] dark:hover:text-[#ededed]"
            aria-label={`Remove ${v.title}`}
            title="Remove video"
          >
            <X className="size-4" strokeWidth={1.5} />
          </button>
        </div>

        <p className="mt-0.5 truncate text-xs text-[#737373] dark:text-[#85858b]">{v.channelTitle}</p>

        <div className="mt-2 flex flex-wrap items-center gap-2 font-mono text-xs tabular-nums text-[#737373] dark:text-[#85858b]">
          <Badge>{v.isShort ? 'Short' : 'Video'}</Badge>
          {v.source !== 'youtube' && <Badge>{v.source === 'sample' ? 'Demo' : 'Imported'}</Badge>}
          <span>{v.commentCount == null ? 'Comments hidden' : `${fmtCompact(v.commentCount)} comments`}</span>
          {v.publishedAt && <span>· {fmtDate(v.publishedAt, false)}</span>}
        </div>

        <div className="mt-3 text-xs">
          {status?.state === 'loading' && (
            <div className="space-y-2">
              <div className="flex items-center gap-2 font-mono tabular-nums text-[#525252] dark:text-[#a1a1a6]">
                <LoaderCircle className="size-4 animate-spin" strokeWidth={1.5} />
                <span>
                  {fmtNum(status.fetched)} / {fmtNum(status.target)}
                </span>
              </div>
              <Progress value={status.fetched} max={status.target || 1} />
            </div>
          )}
          {status?.state === 'done' && (
            <span className="inline-flex items-center gap-1.5 text-[#16a34a] dark:text-[#4cc38a]">
              <CircleCheck className="size-4" strokeWidth={1.5} />
              <span className="tabular-nums">
                {fmtNum(count)} loaded{status.truncated ? ' (cap reached)' : ''}
              </span>
            </span>
          )}
          {status?.state === 'cancelled' && (
            <span className="tabular-nums text-amber-700 dark:text-amber-300">Stopped — {fmtNum(count)} kept</span>
          )}
          {status?.state === 'error' && (
            <span className="inline-flex items-start gap-1.5 text-[#dc2626] dark:text-[#e5484d]">
              <CircleExclamationPoint className="mt-0.5 size-4 shrink-0" strokeWidth={1.5} />
              <span>{status.message}</span>
            </span>
          )}
          {status?.state === 'idle' && <span className="text-[#737373] dark:text-[#85858b]">Ready to load comments</span>}
        </div>
      </div>
    </article>
  );
}

export function VideosView() {
  const apiKey = useStore((s) => s.apiKey);
  const videos = useStore((s) => s.videos);
  const entries = useStore((s) => s.entries);
  const previewVideos = useStore((s) => s.previewVideos);
  const previewing = useStore((s) => s.previewing);
  const previewError = useStore((s) => s.previewError);
  const fetching = useStore((s) => s.fetching);
  const fetchAll = useStore((s) => s.fetchAll);
  const cancelFetch = useStore((s) => s.cancelFetch);
  const opts = useStore((s) => s.fetchOptions);
  const setOpts = useStore((s) => s.setFetchOptions);
  const fetchStatus = useStore((s) => s.fetchStatus);
  const quota = useStore((s) => s.quota.units);
  const loadSample = useStore((s) => s.loadSample);
  const setView = useStore((s) => s.setView);

  const [text, setText] = useState('');
  const [invalid, setInvalid] = useState<string[]>([]);
  const [importOpen, setImportOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const ytVideos = videos.filter((v) => v.source === 'youtube');
  const needsFetch = ytVideos.some((v) => fetchStatus[v.id]?.state !== 'done');
  const cost = useMemo(() => estimateFetchCost(ytVideos, opts.cap, opts.includeReplies), [ytVideos, opts.cap, opts.includeReplies]);
  const remaining = DAILY_QUOTA_DEFAULT - quota;

  const totalTarget = ytVideos.reduce((s, v) => s + Math.min(opts.cap, v.commentCount ?? opts.cap), 0);
  const totalFetched = ytVideos.reduce((s, v) => {
    const st = fetchStatus[v.id];
    return s + (st && 'fetched' in st ? st.fetched : 0);
  }, 0);

  const onPreview = async () => {
    const { refs, invalid } = parseVideoInput(text);
    setInvalid(invalid);
    if (refs.length) {
      await previewVideos(refs);
      setText(invalid.join('\n'));
    }
  };

  const onFetch = () => {
    if (cost > LARGE_FETCH_UNITS || cost > remaining) setConfirmOpen(true);
    else fetchAll();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] leading-[1.15] font-medium text-[#171717] sm:text-[32px] dark:text-[#ededed]">Videos &amp; Shorts</h1>
          <p className="mt-1 text-sm text-[#525252] dark:text-[#a1a1a6]">Paste one or more YouTube links, preview them, and load comments</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button icon={<Upload className="size-4" strokeWidth={1.5} />} onClick={() => setImportOpen(true)}>
            Upload CSV or JSON
          </Button>
          <Button icon={<Database className="size-4" strokeWidth={1.5} />} onClick={loadSample}>
            Load demo dataset
          </Button>
        </div>
      </div>

      {entries.length > 0 && !fetching && !needsFetch && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-black/[0.08] bg-white p-4 sm:px-5 dark:border-white/[0.08] dark:bg-[#19191b]">
          <div className="flex items-center gap-3">
            <span className="size-2 rounded-full bg-[#16a34a] dark:bg-[#4cc38a]" />
            <div>
              <div className="text-sm font-medium text-[#171717] tabular-nums dark:text-[#ededed]">{fmtNum(entries.length)} comments loaded</div>
              <div className="text-xs text-[#525252] dark:text-[#a1a1a6]">Set giveaway rules next, or go directly to the winner draw</div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" icon={<Funnel className="size-4" strokeWidth={1.5} />} onClick={() => setView('analyze')}>
              Set rules
            </Button>
            <Button variant="primary" icon={<Trophy className="size-4" strokeWidth={1.5} />} onClick={() => setView('draw')}>
              Pick winner
            </Button>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-5">
          <Card title="Add YouTube links">
            {!apiKey && (
              <Alert tone="info" className="mb-4" title="API key required for live YouTube videos">
                <button type="button" className="font-medium underline underline-offset-2" onClick={() => setView('key')}>
                  Connect your key
                </button>{' '}
                or use the demo dataset or CSV upload above without a key.
              </Alert>
            )}
            <label htmlFor="links" className="mb-1.5 block text-xs text-[#525252] dark:text-[#a1a1a6]">
              Paste watch URLs, youtu.be links, Shorts links, or 11-character video IDs (one per line)
            </label>
            <textarea
              id="links"
              rows={3}
              className={cx(inputCls, 'font-mono text-xs sm:text-sm')}
              placeholder={'https://www.youtube.com/watch?v=…\nhttps://www.youtube.com/shorts/…'}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => (e.metaKey || e.ctrlKey) && e.key === 'Enter' && onPreview()}
            />
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <Button variant="primary" onClick={onPreview} disabled={!text.trim() || !apiKey} loading={previewing} icon={<Plus className="size-4" strokeWidth={1.5} />}>
                Add video
              </Button>
              <span className="text-xs text-[#737373] dark:text-[#85858b]">Multiple videos merge into one giveaway pool</span>
            </div>
            {invalid.length > 0 && (
              <Alert tone="error" className="mt-3" title="Unrecognized YouTube link">
                <span className="font-mono text-xs break-all">{invalid.join(', ')}</span>
              </Alert>
            )}
            {previewError && (
              <Alert tone="error" className="mt-3">
                {previewError}
              </Alert>
            )}
          </Card>

          {videos.length === 0 ? (
            previewing ? (
              <Card>
                <div className="flex items-center gap-2 text-sm text-[#737373] dark:text-[#85858b]">
                  <LoaderCircle className="size-4 animate-spin" strokeWidth={1.5} /> Loading video details…
                </div>
              </Card>
            ) : (
              <EmptyState
                icon={<Video className="size-4" strokeWidth={1.5} />}
                title="No videos added"
                action={
                  <Button variant="subtle" icon={<Database className="size-4" strokeWidth={1.5} />} onClick={loadSample}>
                    Load demo dataset
                  </Button>
                }
              >
                Paste a YouTube video or Short link above and click Add video
              </EmptyState>
            )
          ) : (
            <div className="grid gap-4 xl:grid-cols-2">
              {videos.map((v) => (
                <VideoCard key={v.id} v={v} />
              ))}
            </div>
          )}
        </div>

        <aside className="space-y-5">
          <Card title="Load comments" subtitle="Fetch comments from added YouTube videos">
            <div className="space-y-4">
              {fetching ? (
                <div className="space-y-3">
                  <Progress value={totalFetched} max={totalTarget || 1} />
                  <div className="flex items-center justify-between font-mono text-xs tabular-nums text-[#525252] dark:text-[#a1a1a6]">
                    <span>
                      {fmtNum(totalFetched)} / {fmtNum(totalTarget)}
                    </span>
                  </div>
                  <Button variant="danger" className="w-full" icon={<Square className="size-4" strokeWidth={1.5} />} onClick={cancelFetch}>
                    Stop loading
                  </Button>
                </div>
              ) : (
                <Button
                  variant="primary"
                  size="lg"
                  className="w-full"
                  disabled={!ytVideos.length || !apiKey}
                  icon={<Play className="size-4" strokeWidth={1.5} />}
                  onClick={onFetch}
                >
                  {entries.length > 0 && !needsFetch ? 'Reload comments' : 'Load comments'}
                </Button>
              )}

              {!ytVideos.length && videos.length > 0 && (
                <p className="rounded-lg bg-[#f4f4f5] p-3 text-xs text-[#525252] dark:bg-[#232325] dark:text-[#a1a1a6]">
                  Demo or imported comments are ready — continue to Rules or Pick winner above
                </p>
              )}

              <Toggle
                checked={opts.includeReplies}
                onChange={(v) => setOpts({ includeReplies: v })}
                label={
                  <>
                    Include replies
                    <HelpTip text="Loads nested replies under top-level comments. Threads with more than 5 replies use additional API calls." />
                  </>
                }
                description="Fetch nested replies underneath comments"
                disabled={fetching}
              />

              <div className="border-t border-black/[0.08] pt-3 dark:border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setShowAdvanced((s) => !s)}
                  className="flex w-full items-center justify-between text-xs font-medium text-[#525252] transition-colors duration-150 hover:text-[#171717] dark:text-[#a1a1a6] dark:hover:text-[#ededed]"
                >
                  <span className="flex items-center gap-2">
                    <Settings className="size-4 text-[#737373] dark:text-[#85858b]" strokeWidth={1.5} />
                    <span>Loading options</span>
                  </span>
                  {showAdvanced ? <ChevronUp className="size-4" strokeWidth={1.5} /> : <ChevronDown className="size-4" strokeWidth={1.5} />}
                </button>

                {showAdvanced && (
                  <div className="mt-3 space-y-3">
                    <Field
                      label={
                        <>
                          Max comments per video
                          <HelpTip text="Caps how many top-level comments are fetched per video so large threads stay within your daily quota." />
                        </>
                      }
                    >
                      <select className={inputCls} value={opts.cap} disabled={fetching} onChange={(e) => setOpts({ cap: Number(e.target.value) })}>
                        {[100, 500, 1000, 2000, 5000, 10000, 25000, 50000, 100000].map((n) => (
                          <option key={n} value={n}>
                            First {fmtNum(n)}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Sort order">
                      <Segmented
                        size="sm"
                        value={opts.order}
                        onChange={(v) => setOpts({ order: v })}
                        options={[
                          { value: 'time', label: 'Newest' },
                          { value: 'relevance', label: 'Relevance' },
                        ]}
                      />
                    </Field>
                  </div>
                )}
              </div>

              {ytVideos.length > 0 && (
                <div className="rounded-lg bg-[#f4f4f5] p-3 text-xs dark:bg-[#232325]">
                  <div className="flex justify-between text-[#525252] dark:text-[#a1a1a6]">
                    <span>Estimated quota</span>
                    <span className="font-mono font-medium tabular-nums text-[#171717] dark:text-[#ededed]">{fmtNum(cost)} units</span>
                  </div>
                  <div className="mt-1 flex justify-between text-[#737373] dark:text-[#85858b]">
                    <span>Remaining today</span>
                    <span className="font-mono tabular-nums">
                      {fmtNum(Math.max(0, remaining))} / {fmtNum(DAILY_QUOTA_DEFAULT)}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </Card>
        </aside>
      </div>

      <ImportDialog open={importOpen} onClose={() => setImportOpen(false)} />

      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Confirm quota usage"
        footer={
          <>
            <Button onClick={() => setConfirmOpen(false)}>Cancel</Button>
            <Button
              variant="primary"
              onClick={() => {
                setConfirmOpen(false);
                fetchAll();
              }}
            >
              Load comments
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-sm text-[#525252] dark:text-[#a1a1a6]">
          <p>
            This fetch will use approximately <span className="font-mono font-medium tabular-nums text-[#171717] dark:text-[#ededed]">{fmtNum(cost)}</span> of your{' '}
            <span className="font-mono tabular-nums">{fmtNum(DAILY_QUOTA_DEFAULT)}</span> daily units (<span className="font-mono tabular-nums">{fmtNum(Math.max(0, remaining))}</span> remaining).
          </p>
          {cost > remaining && <Alert tone="warn">This may reach your daily quota limit. Any comments loaded before stopping are preserved.</Alert>}
        </div>
      </Modal>
    </div>
  );
}
