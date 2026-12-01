import { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  CircleCheck,
  CircleExclamationPoint,
  Funnel,
  KeyRound,
  Link2,
  LoaderCircle,
  Play,
  RefreshCw,
  Settings,
  Square,
  Trash,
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
import { Alert, Badge, Button, Field, HelpTip, Modal, Progress, Segmented, Toggle, inputCls } from './ui';
import { ImportDialog } from './ImportDialog';
import { LandingGuide } from './LandingGuide';
import { SupportTipBanner } from './SupportTip';
import { hasExternalMediaConsent, isBlockedUnder13, setExternalMediaConsent } from '../lib/compliance';

function VideoCard({
  v,
  onLoadSingle,
  showThumbnails,
  onEnableThumbnails,
}: {
  v: VideoInfo;
  onLoadSingle: (videoId: string) => void;
  showThumbnails: boolean;
  onEnableThumbnails: () => void;
}) {
  const status = useStore((s) => s.fetchStatus[v.id]);
  const count = useStore((s) => s.entries.reduce((n, e) => (e.videoId === v.id ? n + 1 : n), 0));
  const removeVideo = useStore((s) => s.removeVideo);
  const fetching = useStore((s) => s.fetching);

  return (
    <article className="flex flex-col gap-4 rounded-xl border border-black/[0.08] bg-white p-4 transition-colors duration-150 hover:border-black/[0.16] sm:flex-row dark:border-white/[0.08] dark:bg-[#19191b] dark:hover:border-white/[0.16]">
      <div className="relative block w-full shrink-0 overflow-hidden rounded-lg bg-[#f4f4f5] sm:w-44 dark:bg-[#232325]">
        {v.thumbnail && showThumbnails ? (
          <a href={v.source === 'youtube' ? videoUrl(v) : undefined} target="_blank" rel="noopener noreferrer" className="block">
            <img src={v.thumbnail} alt="" className="aspect-video w-full object-cover" loading="lazy" referrerPolicy="no-referrer" />
          </a>
        ) : v.thumbnail ? (
          <button
            type="button"
            onClick={onEnableThumbnails}
            title="Load external YouTube thumbnails from i.ytimg.com"
            className="flex aspect-video w-full flex-col items-center justify-center gap-1 px-2 text-center text-[11px] text-[#737373] transition-colors duration-150 hover:text-[#171717] dark:text-[#85858b] dark:hover:text-[#ededed]"
          >
            <Video className="size-4" strokeWidth={1.5} />
            <span>Click to load thumbnail</span>
          </button>
        ) : (
          <div className="flex aspect-video items-center justify-center text-[#737373] dark:text-[#85858b]">
            <Video className="size-4" strokeWidth={1.5} />
          </div>
        )}
        {v.durationSec != null && (
          <span className="pointer-events-none absolute right-1.5 bottom-1.5 rounded-[4px] bg-black/80 px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-white">
            {fmtDuration(v.durationSec)}
          </span>
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col justify-between">
        <div>
          <div className="flex items-start justify-between gap-2">
            <h3 className="line-clamp-2 text-sm font-medium text-[#171717] dark:text-[#ededed]" title={v.title}>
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
            {v.source !== 'youtube' && <Badge>Imported</Badge>}
            <span>{v.commentCount == null ? 'Comments hidden' : `${fmtCompact(v.commentCount)} comments on YouTube`}</span>
            {v.publishedAt && <span>· {fmtDate(v.publishedAt, false)}</span>}
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="min-w-0 flex-1">
            {status?.state === 'loading' && (
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 font-mono tabular-nums text-[#525252] dark:text-[#a1a1a6]">
                  <LoaderCircle className="size-4 animate-spin" strokeWidth={1.5} />
                  <span>
                    Loading comments… {fmtNum(status.fetched)} / {fmtNum(status.target)}
                  </span>
                </div>
                <Progress value={status.fetched} max={status.target || 1} />
              </div>
            )}
            {status?.state === 'done' && (
              <span className="inline-flex items-center gap-1.5 font-medium text-[#16a34a] dark:text-[#4cc38a]">
                <CircleCheck className="size-4" strokeWidth={1.5} />
                <span className="tabular-nums">
                  {fmtNum(count)} comments ready{status.truncated ? ' (cap reached)' : ''}
                </span>
              </span>
            )}
            {status?.state === 'cancelled' && (
              <span className="tabular-nums text-amber-700 dark:text-amber-300">Stopped early — {fmtNum(count)} comments kept</span>
            )}
            {status?.state === 'error' && (
              <span className="inline-flex items-start gap-1.5 text-[#dc2626] dark:text-[#e5484d]">
                <CircleExclamationPoint className="mt-0.5 size-4 shrink-0" strokeWidth={1.5} />
                <span>{status.message}</span>
              </span>
            )}
            {status?.state === 'idle' && <span className="text-[#737373] dark:text-[#85858b]">Ready to fetch comments</span>}
          </div>

          {v.source === 'youtube' && !fetching && status?.state !== 'loading' && (
            <Button
              size="sm"
              variant={status?.state === 'idle' ? 'primary' : 'ghost'}
              icon={<RefreshCw className="size-3.5" strokeWidth={1.5} />}
              onClick={() => onLoadSingle(v.id)}
            >
              {status?.state === 'done' ? 'Reload' : 'Load comments'}
            </Button>
          )}
        </div>
      </div>
    </article>
  );
}

export function VideosView() {
  const apiKey = useStore((s) => s.apiKey);
  const keyStatus = useStore((s) => s.keyStatus);
  const videos = useStore((s) => s.videos);
  const entries = useStore((s) => s.entries);
  const previewVideos = useStore((s) => s.previewVideos);
  const previewing = useStore((s) => s.previewing);
  const previewError = useStore((s) => s.previewError);
  const fetching = useStore((s) => s.fetching);
  const fetchAll = useStore((s) => s.fetchAll);
  const cancelFetch = useStore((s) => s.cancelFetch);
  const clearData = useStore((s) => s.clearData);
  const opts = useStore((s) => s.fetchOptions);
  const setOpts = useStore((s) => s.setFetchOptions);
  const fetchStatus = useStore((s) => s.fetchStatus);
  const quota = useStore((s) => s.quota.units);
  const setView = useStore((s) => s.setView);
  const toast = useStore((s) => s.toast);

  const [text, setText] = useState('');
  const [invalid, setInvalid] = useState<string[]>([]);
  const [importOpen, setImportOpen] = useState(false);
  const [pendingIds, setPendingIds] = useState<string[] | undefined>(undefined);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [multiMode, setMultiMode] = useState(false);
  const [showThumbnails, setShowThumbnails] = useState(() => hasExternalMediaConsent());

  const enableThumbnails = () => {
    setExternalMediaConsent(true);
    setShowThumbnails(true);
  };

  const isKeyConnected = Boolean(apiKey) && keyStatus !== 'invalid' && keyStatus !== 'error' && keyStatus !== 'none';
  const ytVideos = videos.filter((v) => v.source === 'youtube');
  const needsFetch = ytVideos.some((v) => fetchStatus[v.id]?.state !== 'done');
  const cost = useMemo(() => estimateFetchCost(ytVideos, opts.cap, opts.includeReplies), [ytVideos, opts.cap, opts.includeReplies]);
  const remaining = DAILY_QUOTA_DEFAULT - quota;

  const totalTarget = ytVideos.reduce((s, v) => s + Math.min(opts.cap, v.commentCount ?? opts.cap), 0);
  const totalFetched = ytVideos.reduce((s, v) => {
    const st = fetchStatus[v.id];
    return s + (st && 'fetched' in st ? st.fetched : 0);
  }, 0);

  const triggerFetchWithQuotaCheck = (targetVideos: VideoInfo[], ids?: string[]) => {
    const est = estimateFetchCost(
      targetVideos.filter((v) => v.source === 'youtube'),
      opts.cap,
      opts.includeReplies,
    );
    if (est > LARGE_FETCH_UNITS || est > remaining) {
      setPendingIds(ids);
      setConfirmOpen(true);
    } else {
      void fetchAll(ids);
    }
  };

  /** Friendly 1-step action: paste URL -> preview video -> immediately load its comments */
  const onSubmitUrl = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!text.trim()) return;

    if (isBlockedUnder13()) {
      toast('error', 'This service is restricted to users 13 and older.');
      return;
    }

    if (!isKeyConnected) {
      toast('info', 'Save and connect your YouTube API key in Settings first');
      setView('key');
      return;
    }

    const { refs, invalid: bad } = parseVideoInput(text);
    setInvalid(bad);
    if (!refs.length) return;

    const added = await previewVideos(refs);
    setText(bad.join('\n'));
    if (added.length > 0) {
      const ids = added.map((v) => v.id);
      triggerFetchWithQuotaCheck(added, ids);
    }
  };

  const onLoadSingle = (videoId: string) => {
    if (!isKeyConnected) {
      toast('info', 'Save and connect your YouTube API key in Settings first');
      setView('key');
      return;
    }
    const target = videos.filter((v) => v.id === videoId);
    triggerFetchWithQuotaCheck(target, [videoId]);
  };

  const busy = previewing || fetching;

  return (
    <div className="space-y-8">
      {/* Friendly Step 1 Banner when API key isn't connected yet */}
      {!isKeyConnected && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-500/25 bg-amber-500/[0.06] px-5 py-4 dark:border-amber-400/20 dark:bg-amber-400/[0.06]">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-800 dark:text-amber-300">
              <KeyRound className="size-4" strokeWidth={1.5} />
            </span>
            <div>
              <div className="text-sm font-medium text-[#171717] dark:text-[#ededed]">Connect your free YouTube API key to load live video comments</div>
              <p className="mt-0.5 text-xs leading-5 text-[#525252] dark:text-[#a1a1a6]">
                Takes 2 minutes in Google Cloud Console and stays saved in this browser — or upload a CSV/JSON comment file below without a key.
              </p>
            </div>
          </div>
          <Button variant="primary" icon={<Settings className="size-4" strokeWidth={1.5} />} onClick={() => setView('key')}>
            Connect API key
          </Button>
        </div>
      )}

      {/* Ready-to-Draw Next Step Banner once comments are loaded */}
      {entries.length > 0 && !busy && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#16a34a]/25 bg-[#16a34a]/[0.05] px-5 py-4 dark:border-[#4cc38a]/25 dark:bg-[#4cc38a]/[0.06]">
          <div className="flex items-center gap-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#16a34a]/15 text-[#16a34a] dark:text-[#4cc38a]">
              <CircleCheck className="size-4" strokeWidth={1.5} />
            </span>
            <div>
              <div className="text-sm font-medium text-[#171717] tabular-nums dark:text-[#ededed]">
                {fmtNum(entries.length)} comments loaded across {fmtNum(videos.length)} video{videos.length === 1 ? '' : 's'}
              </div>
              <div className="text-xs text-[#525252] dark:text-[#a1a1a6]">
                Filter duplicate users or hashtags next, or jump straight to the winner draw
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" icon={<Funnel className="size-4" strokeWidth={1.5} />} onClick={() => setView('analyze')}>
              Filter &amp; rules
            </Button>
            <Button variant="primary" size="lg" icon={<Trophy className="size-4" strokeWidth={1.5} />} onClick={() => setView('draw')}>
              Pick a winner
            </Button>
          </div>
        </div>
      )}

      {/* Main Clean Single-Card Input Flow */}
      <section className="mx-auto max-w-3xl">
        <div className="rounded-2xl border border-black/[0.08] bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)] sm:p-8 dark:border-white/[0.08] dark:bg-[#19191b] dark:shadow-none">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-[24px] leading-[1.2] font-medium tracking-[-0.015em] text-[#171717] sm:text-[28px] dark:text-[#ededed]">
                {videos.length > 0 ? 'Add another YouTube video or Short' : 'Paste your YouTube video or Short link'}
              </h1>
              <p className="mt-1 text-sm text-[#525252] dark:text-[#a1a1a6]">
                Supports standard YouTube videos, Shorts, and share links — comments load automatically in one click.
              </p>
            </div>
          </div>

          <form onSubmit={onSubmitUrl} className="mt-5 space-y-4">
            {multiMode ? (
              <div>
                <textarea
                  id="links"
                  rows={3}
                  disabled={busy}
                  className={cx(inputCls, 'font-mono text-xs sm:text-sm')}
                  placeholder={'https://www.youtube.com/watch?v=…\nhttps://www.youtube.com/shorts/…'}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => (e.metaKey || e.ctrlKey) && e.key === 'Enter' && void onSubmitUrl()}
                />
                <div className="mt-1.5 flex items-center justify-between text-xs text-[#737373] dark:text-[#85858b]">
                  <span>Paste one link per line — all videos combine into one giveaway pool</span>
                  <button
                    type="button"
                    onClick={() => setMultiMode(false)}
                    className="font-medium text-[#525252] hover:text-[#171717] dark:text-[#a1a1a6] dark:hover:text-[#ededed]"
                  >
                    Single link input
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <div className="flex flex-col gap-2.5 sm:flex-row">
                  <div className="relative flex-1">
                    <Link2 className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[#737373] dark:text-[#85858b]" strokeWidth={1.5} />
                    <input
                      id="links"
                      type="text"
                      disabled={busy}
                      className={cx(inputCls, 'h-11 pl-10 text-sm')}
                      placeholder="https://www.youtube.com/watch?v=... or youtube.com/shorts/..."
                      value={text}
                      onChange={(e) => {
                        const v = e.target.value;
                        if (v.includes('\n')) setMultiMode(true);
                        setText(v);
                      }}
                    />
                  </div>
                  <Button
                    type="submit"
                    variant="primary"
                    size="lg"
                    className="h-11 shrink-0 px-5"
                    disabled={!text.trim() || busy}
                    loading={previewing}
                    icon={<Play className="size-4" strokeWidth={1.5} />}
                  >
                    Get YouTube comments
                  </Button>
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#737373] dark:text-[#85858b]">
                  <button
                    type="button"
                    onClick={() => setMultiMode(true)}
                    className="hover:text-[#171717] hover:underline dark:hover:text-[#ededed]"
                  >
                    + Combine multiple videos or Shorts
                  </button>
                  <button
                    type="button"
                    onClick={() => setImportOpen(true)}
                    className="inline-flex items-center gap-1.5 font-medium text-[#525252] hover:text-[#171717] dark:text-[#a1a1a6] dark:hover:text-[#ededed]"
                  >
                    <Upload className="size-3.5" strokeWidth={1.5} />
                    Upload CSV or JSON file instead
                  </button>
                </div>
              </div>
            )}

            {multiMode && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  disabled={!text.trim() || busy}
                  loading={previewing}
                  icon={<Play className="size-4" strokeWidth={1.5} />}
                >
                  Get comments from links
                </Button>
                <Button variant="secondary" icon={<Upload className="size-4" strokeWidth={1.5} />} onClick={() => setImportOpen(true)}>
                  Upload CSV or JSON
                </Button>
              </div>
            )}

            {fetching && (
              <div className="space-y-2.5 rounded-xl border border-black/[0.08] bg-[#fafafa] p-4 dark:border-white/[0.08] dark:bg-[#141415]">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-2 font-medium text-[#171717] dark:text-[#ededed]">
                    <LoaderCircle className="size-4 animate-spin text-[#c81e1e] dark:text-[#e5484d]" strokeWidth={1.5} />
                    Fetching comments from YouTube…
                  </span>
                  <span className="font-mono tabular-nums text-[#525252] dark:text-[#a1a1a6]">
                    {fmtNum(totalFetched)} / {fmtNum(totalTarget)}
                  </span>
                </div>
                <Progress value={totalFetched} max={totalTarget || 1} />
                <div className="flex justify-end">
                  <Button size="sm" variant="danger" icon={<Square className="size-3.5" strokeWidth={1.5} />} onClick={cancelFetch}>
                    Stop loading
                  </Button>
                </div>
              </div>
            )}

            {invalid.length > 0 && (
              <Alert tone="error" title="Could not recognize this YouTube link">
                <span className="font-mono text-xs break-all">{invalid.join(', ')}</span>
              </Alert>
            )}
            {previewError && <Alert tone="error">{previewError}</Alert>}

            {/* Inline Quick Options Bar */}
            <div className="border-t border-black/[0.08] pt-4 dark:border-white/[0.08]">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <Toggle
                  checked={opts.includeReplies}
                  onChange={(v) => setOpts({ includeReplies: v })}
                  label={
                    <>
                      Include comment replies
                      <HelpTip text="Also loads nested replies underneath main comments so reply participants can win." />
                    </>
                  }
                  disabled={busy}
                />

                <button
                  type="button"
                  onClick={() => setShowAdvanced((s) => !s)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#525252] transition-colors duration-150 hover:text-[#171717] dark:text-[#a1a1a6] dark:hover:text-[#ededed]"
                >
                  <Settings className="size-3.5 text-[#737373] dark:text-[#85858b]" strokeWidth={1.5} />
                  <span>Fetch limit: {fmtNum(opts.cap)}</span>
                  {showAdvanced ? <ChevronUp className="size-3.5" strokeWidth={1.5} /> : <ChevronDown className="size-3.5" strokeWidth={1.5} />}
                </button>
              </div>

              {showAdvanced && (
                <div className="mt-4 grid gap-4 rounded-xl bg-[#fafafa] p-4 sm:grid-cols-2 dark:bg-[#141415]">
                  <Field
                    label={
                      <>
                        Max comments per video
                        <HelpTip text="Caps how many top-level comments are fetched per video so large threads stay within your daily quota." />
                      </>
                    }
                  >
                    <select className={inputCls} value={opts.cap} disabled={busy} onChange={(e) => setOpts({ cap: Number(e.target.value) })}>
                      {[100, 500, 1000, 2000, 5000, 10000, 25000, 50000, 100000].map((n) => (
                        <option key={n} value={n}>
                          First {fmtNum(n)} comments
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Fetch order">
                    <Segmented
                      size="sm"
                      value={opts.order}
                      onChange={(v) => setOpts({ order: v })}
                      options={[
                        { value: 'time', label: 'Newest first' },
                        { value: 'relevance', label: 'Top comments' },
                      ]}
                    />
                  </Field>
                </div>
              )}
            </div>
          </form>
        </div>
      </section>

      {/* Loaded Videos List (only appears once videos are actually added — zero empty-box clutter) */}
      {videos.length > 0 && (
        <section className="mx-auto max-w-3xl space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-medium text-[#171717] dark:text-[#ededed]">
              Added videos ({fmtNum(videos.length)})
              {ytVideos.length > 0 && (
                <span className="ml-2 font-mono text-xs font-normal tabular-nums text-[#737373] dark:text-[#85858b]">
                  · est. {fmtNum(cost)} quota units
                </span>
              )}
            </h2>
            <div className="flex items-center gap-2">
              {ytVideos.length > 1 && !busy && (
                <Button
                  size="sm"
                  variant={needsFetch ? 'primary' : 'secondary'}
                  icon={<RefreshCw className="size-3.5" strokeWidth={1.5} />}
                  onClick={() => triggerFetchWithQuotaCheck(ytVideos)}
                >
                  {needsFetch ? 'Load all missing' : 'Reload all'}
                </Button>
              )}
              {!busy && (
                <Button size="sm" variant="ghost" icon={<Trash className="size-3.5" strokeWidth={1.5} />} onClick={clearData}>
                  Clear all
                </Button>
              )}
            </div>
          </div>

          <div className="space-y-3">
            {videos.map((v) => (
              <VideoCard
                key={v.id}
                v={v}
                onLoadSingle={onLoadSingle}
                showThumbnails={showThumbnails}
                onEnableThumbnails={enableThumbnails}
              />
            ))}
          </div>
        </section>
      )}

      {entries.length === 0 && (
        <>
          <LandingGuide />
          <SupportTipBanner />
        </>
      )}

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
                const ids = pendingIds;
                setConfirmOpen(false);
                setPendingIds(undefined);
                void fetchAll(ids);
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
