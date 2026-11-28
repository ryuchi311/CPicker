import { useMemo, useState } from 'react';
import { CircleCheck, CircleExclamationPoint, Database, Film, LoaderCircle, MessageSquare, Play, Plus, Smartphone, Square, Upload, Video, X } from 'lucide-react';
import { useStore } from '../store';
import { estimateFetchCost, parseVideoInput } from '../lib/youtube';
import { DAILY_QUOTA_DEFAULT, LARGE_FETCH_UNITS } from '../lib/quota';
import { cx, fmtCompact, fmtDate, fmtDuration, fmtNum } from '../lib/format';
import { videoUrl } from '../lib/export';
import type { VideoInfo } from '../types';
import { Alert, Badge, Button, Card, EmptyState, Field, Modal, Progress, Segmented, Toggle, inputCls } from './ui';
import { ImportDialog } from './ImportDialog';

function VideoCard({ v }: { v: VideoInfo }) {
  const status = useStore((s) => s.fetchStatus[v.id]);
  const count = useStore((s) => s.entries.reduce((n, e) => (e.videoId === v.id ? n + 1 : n), 0));
  const removeVideo = useStore((s) => s.removeVideo);
  const fetching = useStore((s) => s.fetching);
  return (
    <article className="flex gap-3 rounded-xl border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900">
      <a href={v.source === 'youtube' ? videoUrl(v) : undefined} target="_blank" rel="noopener noreferrer" className="relative block w-32 shrink-0 overflow-hidden rounded-lg bg-zinc-200 sm:w-40 dark:bg-zinc-800">
        {v.thumbnail ? (
          <img src={v.thumbnail} alt="" className="aspect-video w-full object-cover" loading="lazy" />
        ) : (
          <div className="flex aspect-video items-center justify-center text-zinc-400">
            <Video className="size-6" />
          </div>
        )}
        {v.durationSec != null && <span className="absolute right-1 bottom-1 rounded bg-black/75 px-1 text-[10px] font-medium text-white">{fmtDuration(v.durationSec)}</span>}
      </a>
      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-2">
          <h3 className="line-clamp-2 flex-1 text-sm font-semibold" title={v.title}>
            {v.title}
          </h3>
          <button onClick={() => removeVideo(v.id)} disabled={fetching} className="rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 disabled:opacity-40 dark:hover:bg-zinc-800" aria-label={`Remove ${v.title}`}>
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
          {v.source !== 'youtube' && <Badge>{v.source === 'sample' ? 'Sample data' : 'Imported'}</Badge>}
          <Badge>
            <MessageSquare className="size-3" /> {v.commentCount == null ? 'Comments hidden' : `${fmtCompact(v.commentCount)} comments`}
          </Badge>
          {v.publishedAt && <span className="text-[11px] text-zinc-500">{fmtDate(v.publishedAt, false)}</span>}
        </div>
        <div className="mt-2 text-xs">
          {status?.state === 'loading' && (
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-zinc-600 dark:text-zinc-400">
                <LoaderCircle className="size-3 animate-spin" /> Fetching… {fmtNum(status.fetched)} / {fmtNum(status.target)}
              </div>
              <Progress value={status.fetched} max={status.target || 1} />
            </div>
          )}
          {status?.state === 'done' && (
            <span className="flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
              <CircleCheck className="size-3.5" /> {fmtNum(count)} entries loaded{status.truncated && ' (cap reached)'}
            </span>
          )}
          {status?.state === 'cancelled' && <span className="text-amber-700 dark:text-amber-400">Cancelled — {fmtNum(count)} entries kept</span>}
          {status?.state === 'error' && (
            <span className="flex items-start gap-1 text-red-700 dark:text-red-400">
              <CircleExclamationPoint className="mt-0.5 size-3.5 shrink-0" /> {status.message}
            </span>
          )}
          {status?.state === 'idle' && <span className="text-zinc-500">Ready to fetch</span>}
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

  const ytVideos = videos.filter((v) => v.source === 'youtube');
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
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Add videos or Shorts</h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">Paste links (one per line), then fetch their comments.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button icon={<Upload className="size-4" />} onClick={() => setImportOpen(true)}>
            Import CSV/JSON
          </Button>
          <Button icon={<Database className="size-4" />} onClick={loadSample}>
            Load sample data
          </Button>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-5">
          <Card>
            {!apiKey && (
              <Alert tone="info" className="mb-4" title="An API key is needed to fetch from YouTube">
                <button className="font-medium underline" onClick={() => setView('key')}>
                  Add your key
                </button>{' '}
                — or use the sample dataset / import a file, which work without one.
              </Alert>
            )}
            <label htmlFor="links" className="mb-1 block text-sm font-medium">
              Video links or IDs
            </label>
            <textarea
              id="links"
              rows={4}
              className={cx(inputCls, 'font-mono text-xs sm:text-sm')}
              placeholder={'https://www.youtube.com/watch?v=dQw4w9WgXcQ\nhttps://youtu.be/dQw4w9WgXcQ\nhttps://www.youtube.com/shorts/abcdefghijk\ndQw4w9WgXcQ'}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => (e.metaKey || e.ctrlKey) && e.key === 'Enter' && onPreview()}
            />
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Button variant="primary" onClick={onPreview} disabled={!text.trim() || !apiKey} loading={previewing} icon={<Plus className="size-4" />}>
                Add &amp; preview
              </Button>
              <span className="text-xs text-zinc-500">Accepts youtube.com/watch?v=, youtu.be/, youtube.com/shorts/ and bare 11-character IDs. Costs 1 unit per 50 videos.</span>
            </div>
            {invalid.length > 0 && (
              <Alert tone="error" className="mt-3" title="Couldn't recognise these as YouTube links">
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
                  <LoaderCircle className="size-4 animate-spin" /> Loading video details…
                </div>
              </Card>
            ) : (
              <EmptyState icon={<Video className="size-6" />} title="No videos yet">
                Add one or more YouTube links above, import a CSV/JSON file, or load the sample dataset.
              </EmptyState>
            )
          ) : (
            <div className="grid gap-3 xl:grid-cols-2">
              {videos.map((v) => (
                <VideoCard key={v.id} v={v} />
              ))}
            </div>
          )}
        </div>

        <aside className="space-y-5">
          <Card title="Fetch options">
            <div className="space-y-4">
              <Toggle
                checked={opts.includeReplies}
                onChange={(v) => setOpts({ includeReplies: v })}
                label="Include replies"
                description="Threads with more than 5 replies need extra calls."
                disabled={fetching}
              />
              <Field label="Fetch cap (top-level comments per video)">
                <select className={inputCls} value={opts.cap} disabled={fetching} onChange={(e) => setOpts({ cap: Number(e.target.value) })}>
                  {[100, 500, 1000, 2000, 5000, 10000, 25000, 50000, 100000].map((n) => (
                    <option key={n} value={n}>
                      First {fmtNum(n)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Order">
                <Segmented
                  value={opts.order}
                  onChange={(v) => setOpts({ order: v })}
                  options={[
                    { value: 'time', label: 'Newest' },
                    { value: 'relevance', label: 'Relevance' },
                  ]}
                />
              </Field>
              <div className="rounded-xl bg-zinc-100 p-3 text-sm dark:bg-zinc-800">
                <div className="flex justify-between">
                  <span className="text-zinc-600 dark:text-zinc-400">Estimated cost</span>
                  <b className="tabular-nums">≈ {fmtNum(cost)} units</b>
                </div>
                <div className="mt-1 flex justify-between text-xs text-zinc-500">
                  <span>Remaining today (est.)</span>
                  <span className="tabular-nums">{fmtNum(Math.max(0, remaining))} / {fmtNum(DAILY_QUOTA_DEFAULT)}</span>
                </div>
              </div>
              {fetching ? (
                <div className="space-y-2">
                  <Progress value={totalFetched} max={totalTarget || 1} />
                  <div className="flex items-center justify-between text-xs text-zinc-500">
                    <span className="tabular-nums">
                      {fmtNum(totalFetched)} / {fmtNum(totalTarget)} comments
                    </span>
                  </div>
                  <Button variant="danger" className="w-full" icon={<Square className="size-4" />} onClick={cancelFetch}>
                    Cancel
                  </Button>
                </div>
              ) : (
                <Button variant="primary" size="lg" className="w-full" disabled={!ytVideos.length || !apiKey} icon={<Play className="size-4" />} onClick={onFetch}>
                  Fetch comments
                </Button>
              )}
              {!ytVideos.length && videos.length > 0 && <p className="text-xs text-zinc-500">Imported/sample data is already loaded — no fetch needed.</p>}
            </div>
          </Card>

          {entries.length > 0 && !fetching && (
            <Card>
              <p className="text-sm">
                <b>{fmtNum(entries.length)}</b> entries loaded from {videos.length} video{videos.length === 1 ? '' : 's'}.
              </p>
              <Button variant="primary" className="mt-3 w-full" onClick={() => setView('analyze')}>
                Filter &amp; analyze →
              </Button>
            </Card>
          )}
        </aside>
      </div>

      <ImportDialog open={importOpen} onClose={() => setImportOpen(false)} />

      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Large fetch — confirm quota use"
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
              Fetch anyway
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-sm">
          <p>
            This fetch is estimated to use about <b>{fmtNum(cost)} units</b> of your daily quota ({fmtNum(DAILY_QUOTA_DEFAULT)} by default; about {fmtNum(Math.max(0, remaining))} left based on this session).
          </p>
          {cost > remaining && <Alert tone="warn">This may exceed your remaining quota. The fetch will stop and keep what it got if the quota runs out.</Alert>}
          <p className="text-zinc-500">Tip: lower the fetch cap or turn off replies to use less quota. Quota resets at midnight Pacific Time.</p>
        </div>
      </Modal>
    </div>
  );
}
