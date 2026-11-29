import { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  CircleCheck,
  CircleExclamationPoint,
  Database,
  Film,
  Funnel,
  LoaderCircle,
  MessageSquare,
  Play,
  Plus,
  Settings,
  Smartphone,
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
    <article className="group flex gap-3.5 rounded-2xl border border-zinc-200/80 bg-white/90 p-3.5 shadow-2xs transition-all hover:border-zinc-300 dark:border-zinc-800/80 dark:bg-zinc-900/80 dark:hover:border-zinc-700">
      <a
        href={v.source === 'youtube' ? videoUrl(v) : undefined}
        target="_blank"
        rel="noopener noreferrer"
        className="relative block w-32 shrink-0 overflow-hidden rounded-xl bg-zinc-200 sm:w-40 dark:bg-zinc-800"
      >
        {v.thumbnail ? (
          <img src={v.thumbnail} alt="" className="aspect-video w-full object-cover transition-transform duration-300 group-hover:scale-105" loading="lazy" />
        ) : (
          <div className="flex aspect-video items-center justify-center text-zinc-400">
            <Video className="size-6" />
          </div>
        )}
        {v.durationSec != null && <span className="absolute right-1.5 bottom-1.5 rounded-md bg-black/80 px-1.5 py-0.5 text-[10px] font-semibold text-white">{fmtDuration(v.durationSec)}</span>}
      </a>
      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-2">
          <h3 className="line-clamp-2 flex-1 text-sm font-semibold tracking-tight" title={v.title}>
            {v.title}
          </h3>
          <button
            onClick={() => removeVideo(v.id)}
            disabled={fetching}
            className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 disabled:opacity-40 dark:hover:bg-zinc-800"
            aria-label={`Remove ${v.title}`}
            title="Remove video"
          >
            <X className="size-4" />
          </button>
        </div>
        <p className="mt-0.5 truncate text-xs text-zinc-500">{v.channelTitle}</p>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {v.isShort ? (
            <Badge tone="violet">
              <Smartphone className="size-3" /> Short
            </Badge>
          ) : (
            <Badge tone="blue">
              <Film className="size-3" /> Video
            </Badge>
          )}
          {v.source !== 'youtube' && <Badge tone="amber">{v.source === 'sample' ? 'Demo' : 'Imported'}</Badge>}
          <Badge>
            <MessageSquare className="size-3" /> {v.commentCount == null ? 'Comments hidden' : `${fmtCompact(v.commentCount)}`}
          </Badge>
          {v.publishedAt && <span className="text-[11px] text-zinc-500">{fmtDate(v.publishedAt, false)}</span>}
        </div>
        <div className="mt-2.5 text-xs font-medium">
          {status?.state === 'loading' && (
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-zinc-600 dark:text-zinc-400">
                <LoaderCircle className="size-3.5 animate-spin text-brand-500" /> Loading… {fmtNum(status.fetched)} / {fmtNum(status.target)}
              </div>
              <Progress value={status.fetched} max={status.target || 1} />
            </div>
          )}
          {status?.state === 'done' && (
            <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
              <CircleCheck className="size-3.5" /> {fmtNum(count)} comments loaded{status.truncated && ' (cap reached)'}
            </span>
          )}
          {status?.state === 'cancelled' && <span className="text-amber-600 dark:text-amber-400">Stopped — kept {fmtNum(count)} comments</span>}
          {status?.state === 'error' && (
            <span className="flex items-start gap-1 text-red-600 dark:text-red-400">
              <CircleExclamationPoint className="mt-0.5 size-3.5 shrink-0" /> {status.message}
            </span>
          )}
          {status?.state === 'idle' && <span className="text-amber-600 dark:text-amber-400">Ready — click “Load Comments” →</span>}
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
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Add YouTube Videos or Shorts</h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">Paste one or more YouTube links, preview them, and load comments.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button icon={<Upload className="size-4" />} onClick={() => setImportOpen(true)}>
            Upload CSV / JSON
          </Button>
          <Button icon={<Database className="size-4" />} onClick={loadSample}>
            Use Demo Comments
          </Button>
        </div>
      </div>

      {/* Next-Step Action Banner */}
      {entries.length > 0 && !fetching && !needsFetch && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-200/80 bg-emerald-50/70 p-4 sm:px-5 dark:border-emerald-900/60 dark:bg-emerald-950/30">
          <div className="flex items-center gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-white shadow-2xs">
              <CircleCheck className="size-5" />
            </div>
            <div>
              <div className="text-sm font-bold">{fmtNum(entries.length)} comments loaded &amp; ready</div>
              <div className="text-xs text-zinc-600 dark:text-zinc-400">Customize giveaway rules next, or jump straight to the winner stage.</div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" icon={<Funnel className="size-4" />} onClick={() => setView('analyze')}>
              Set Giveaway Rules
            </Button>
            <Button variant="primary" icon={<Trophy className="size-4" />} onClick={() => setView('draw')}>
              Pick Winner →
            </Button>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-5">
          <Card title="1. Paste YouTube Link(s)">
            {!apiKey && (
              <Alert tone="info" className="mb-4" title="YouTube Key needed for live videos">
                <button className="font-semibold underline" onClick={() => setView('key')}>
                  Connect your free key
                </button>{' '}
                — or use <b>Use Demo Comments</b> / <b>Upload CSV</b> at the top right without a key.
              </Alert>
            )}
            <label htmlFor="links" className="mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
              Supports standard videos, Shorts, or multiple links (one per line):
            </label>
            <textarea
              id="links"
              rows={3}
              className={cx(inputCls, 'font-mono text-xs sm:text-sm')}
              placeholder={'https://www.youtube.com/watch?v=...\nhttps://www.youtube.com/shorts/...'}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => (e.metaKey || e.ctrlKey) && e.key === 'Enter' && onPreview()}
            />
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <Button variant="primary" onClick={onPreview} disabled={!text.trim() || !apiKey} loading={previewing} icon={<Plus className="size-4" />}>
                Add Video
              </Button>
              <span className="text-xs text-zinc-500">Multi-video giveaways supported — paste multiple lines.</span>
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
                <div className="flex items-center gap-2 text-sm text-zinc-500">
                  <LoaderCircle className="size-4 animate-spin" /> Fetching video details…
                </div>
              </Card>
            ) : (
              <EmptyState
                icon={<Video className="size-6" />}
                title="No videos added yet"
                action={
                  <Button variant="subtle" icon={<Database className="size-4" />} onClick={loadSample}>
                    Load Demo Comments
                  </Button>
                }
              >
                Paste a YouTube Video or Short link above and click <b>Add Video</b>.
              </EmptyState>
            )
          ) : (
            <div className="grid gap-3.5 xl:grid-cols-2">
              {videos.map((v) => (
                <VideoCard key={v.id} v={v} />
              ))}
            </div>
          )}
        </div>

        <aside className="space-y-5">
          <Card title="2. Load Comments" subtitle="Download comments from added video(s)">
            <div className="space-y-4">
              {fetching ? (
                <div className="space-y-3">
                  <Progress value={totalFetched} max={totalTarget || 1} />
                  <div className="flex items-center justify-between text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    <span className="tabular-nums">
                      Loaded {fmtNum(totalFetched)} of {fmtNum(totalTarget)}
                    </span>
                  </div>
                  <Button variant="danger" className="w-full" icon={<Square className="size-4" />} onClick={cancelFetch}>
                    Stop Loading
                  </Button>
                </div>
              ) : (
                <Button
                  variant="primary"
                  size="lg"
                  className="w-full"
                  disabled={!ytVideos.length || !apiKey}
                  icon={<Play className="size-4" />}
                  onClick={onFetch}
                >
                  {entries.length > 0 && !needsFetch ? 'Reload Comments' : 'Load Comments'}
                </Button>
              )}

              {!ytVideos.length && videos.length > 0 && (
                <p className="rounded-xl bg-emerald-50/70 p-3 text-xs text-emerald-800 dark:bg-emerald-950/35 dark:text-emerald-300">
                  Demo / imported comments are already loaded — click <b>Pick Winner</b> above.
                </p>
              )}

              <Toggle
                checked={opts.includeReplies}
                onChange={(v) => setOpts({ includeReplies: v })}
                label={
                  <>
                    Include replies
                    <HelpTip text="Turn ON if replies underneath comments should also count. Turn OFF if only main top-level comments count." />
                  </>
                }
                description="Loads nested replies under comments."
                disabled={fetching}
              />

              <div className="border-t border-zinc-200/80 pt-3 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setShowAdvanced((s) => !s)}
                  className="flex w-full items-center justify-between text-xs font-semibold text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
                >
                  <span className="flex items-center gap-1.5">
                    <Settings className="size-3.5" /> Loading options
                  </span>
                  {showAdvanced ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
                </button>

                {showAdvanced && (
                  <div className="mt-3 space-y-3">
                    <Field
                      label={
                        <>
                          Max comments per video
                          <HelpTip text="Caps how many main comments are loaded so huge videos don't exhaust your daily allowance." />
                        </>
                      }
                    >
                      <select className={inputCls} value={opts.cap} disabled={fetching} onChange={(e) => setOpts({ cap: Number(e.target.value) })}>
                        {[100, 500, 1000, 2000, 5000, 10000, 25000, 50000, 100000].map((n) => (
                          <option key={n} value={n}>
                            Up to {fmtNum(n)}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Order">
                      <Segmented
                        size="sm"
                        value={opts.order}
                        onChange={(v) => setOpts({ order: v })}
                        options={[
                          { value: 'time', label: 'Newest' },
                          { value: 'relevance', label: 'Top' },
                        ]}
                      />
                    </Field>
                  </div>
                )}
              </div>

              {ytVideos.length > 0 && (
                <div className="rounded-xl bg-zinc-100/80 p-3 text-xs dark:bg-zinc-950/60">
                  <div className="flex justify-between">
                    <span className="text-zinc-500">Estimated cost</span>
                    <b className="tabular-nums">~{fmtNum(cost)} pts</b>
                  </div>
                  <div className="mt-1 flex justify-between text-zinc-500">
                    <span>Remaining today</span>
                    <span className="tabular-nums">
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
        title="Large comment load — confirm"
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
        <div className="space-y-3 text-sm">
          <p>
            This load is estimated to use <b>{fmtNum(cost)} points</b> out of your {fmtNum(DAILY_QUOTA_DEFAULT)} daily allowance (about {fmtNum(Math.max(0, remaining))} remaining).
          </p>
          {cost > remaining && <Alert tone="warn">This may exceed your remaining daily limit. Any comments loaded before stopping will be kept.</Alert>}
        </div>
      </Modal>
    </div>
  );
}
