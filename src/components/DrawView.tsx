import { useEffect, useMemo, useRef, useState } from 'react';
import { Copy, Dices, Download, ExternalLink, RefreshCw, ShieldCheck, SkipForward, Sparkles, ThumbsUp, Trophy } from 'lucide-react';
import { useStore } from '../store';
import { useFilterResult, uniqueAuthors } from '../hooks';
import { remainingPool, rerollSlot, runDraw, type DrawState } from '../lib/picker';
import { download, stamp } from '../lib/export';
import { cx, fmtDate, fmtNum } from '../lib/format';
import type { Entry } from '../types';
import { Alert, Badge, Button, Card, EmptyState, Field, NumberInput, Toggle } from './ui';

const CONFETTI_COLORS = ['#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#8b5cf6', '#ec4899'];

function WinnerCard({
  entry,
  slot,
  kind,
  canReroll,
  onReroll,
}: {
  entry: Entry;
  slot: number;
  kind: 'winner' | 'alternate';
  canReroll: boolean;
  onReroll: () => void;
}) {
  return (
    <article
      className={cx(
        'animate-pop-in rounded-2xl border p-4 shadow-sm',
        kind === 'winner'
          ? 'border-amber-300 bg-gradient-to-br from-amber-50/70 to-white dark:border-amber-800/70 dark:from-amber-950/30 dark:to-zinc-900'
          : 'border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900',
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Badge tone={kind === 'winner' ? 'amber' : 'zinc'}>
            {kind === 'winner' ? (
              <>
                <Trophy className="size-3" /> Winner #{slot}
              </>
            ) : (
              `Alternate #${slot}`
            )}
          </Badge>
          <span className="font-semibold">{entry.authorName}</span>
          {entry.type === 'reply' && <Badge tone="blue">Reply</Badge>}
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 text-xs text-zinc-500">
            <ThumbsUp className="size-3.5" /> {fmtNum(entry.likeCount)}
          </span>
          {entry.commentUrl && (
            <a
              href={entry.commentUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-brand-600 hover:bg-brand-50 dark:text-brand-500 dark:hover:bg-brand-600/10"
            >
              Open comment <ExternalLink className="size-3" />
            </a>
          )}
          <Button size="sm" variant="ghost" disabled={!canReroll} onClick={onReroll} icon={<RefreshCw className="size-3.5" />} title={canReroll ? 'Re-roll this slot' : 'No remaining eligible entries'}>
            Re-roll
          </Button>
        </div>
      </div>
      <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-zinc-800 dark:text-zinc-200">{entry.text}</p>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-500">
        <span>Video: {entry.videoId}</span>
        {entry.publishedAt && <span>Posted: {fmtDate(entry.publishedAt)}</span>}
        <span className="font-mono text-[11px]">ID: {entry.id}</span>
      </div>
    </article>
  );
}

export function DrawView() {
  const videos = useStore((s) => s.videos);
  const entries = useStore((s) => s.entries);
  const filters = useStore((s) => s.filters);
  const excludedIds = useStore((s) => s.excludedIds);
  const config = useStore((s) => s.drawConfig);
  const setConfig = useStore((s) => s.setDrawConfig);
  const draw = useStore((s) => s.draw);
  const setDraw = useStore((s) => s.setDraw);
  const recordHistory = useStore((s) => s.recordHistory);
  const setView = useStore((s) => s.setView);
  const toast = useStore((s) => s.toast);

  const { eligible } = useFilterResult();
  const [spinning, setSpinning] = useState(false);
  const [reelName, setReelName] = useState('');
  const [reelText, setReelText] = useState('');
  const [showConfetti, setShowConfetti] = useState(false);
  const [showAudit, setShowAudit] = useState(false);
  const pendingRef = useRef<DrawState | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
  }, []);

  const maxPickable = useMemo(() => (config.onePrizePerPerson ? uniqueAuthors(eligible) : eligible.length), [eligible, config.onePrizePerPerson]);
  const remaining = useMemo(() => (draw ? remainingPool(eligible, draw).length : 0), [draw, eligible]);

  const finishReveal = (result: DrawState) => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = null;
    pendingRef.current = null;
    setSpinning(false);
    setDraw(result);
    recordHistory(result.audit);
    setShowConfetti(true);
    window.setTimeout(() => setShowConfetti(false), 1800);
  };

  const startDraw = async () => {
    if (!eligible.length) return;
    try {
      const result = await runDraw(eligible, config, {
        filters,
        videos: videos.map((v) => ({ id: v.id, title: v.title })),
        manualExclusions: excludedIds.size,
      });
      pendingRef.current = result;
      setSpinning(true);
      setDraw(null);

      // Purely visual slot-machine animation; the cryptographic result is already locked in.
      const totalSteps = 22;
      let step = 0;
      const tick = () => {
        if (!pendingRef.current) return;
        const sample = eligible[step % eligible.length];
        setReelName(sample.authorName);
        setReelText(sample.text);
        step++;
        if (step >= totalSteps) {
          finishReveal(pendingRef.current);
        } else {
          timerRef.current = window.setTimeout(tick, 45 + step * 7);
        }
      };
      tick();
    } catch (e) {
      toast('error', (e as Error).message);
    }
  };

  const onReroll = (kind: 'winner' | 'alternate', slot: number) => {
    if (!draw) return;
    try {
      const next = rerollSlot(eligible, draw, kind, slot);
      setDraw(next);
      recordHistory(next.audit);
      toast('info', `Re-rolled ${kind} #${slot}. Previous entry kept in the audit log.`);
    } catch (e) {
      toast('error', (e as Error).message);
    }
  };

  if (!entries.length) {
    return (
      <EmptyState
        icon={<Trophy className="size-6" />}
        title="No comments loaded yet"
        action={
          <Button variant="primary" onClick={() => setView('videos')}>
            Add videos
          </Button>
        }
      >
        Load comments from YouTube, import a file, or try the sample dataset before running a draw.
      </EmptyState>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Fair winner picker</h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Uses <code>crypto.getRandomValues</code> with rejection sampling and produces a SHA-256 verifiable audit log.
          </p>
        </div>
        <Badge tone={eligible.length ? 'green' : 'red'}>
          {fmtNum(eligible.length)} of {fmtNum(entries.length)} eligible
        </Badge>
      </div>

      <div className="grid gap-5 lg:grid-cols-[20rem_minmax(0,1fr)]">
        <Card title="Draw settings" className="h-fit">
          <div className="space-y-4">
            <Field label="Winners">
              <NumberInput value={config.winners} min={1} max={100} onChange={(winners) => setConfig({ winners })} />
            </Field>
            <Field label="Backup alternates">
              <NumberInput value={config.alternates} min={0} max={100} onChange={(alternates) => setConfig({ alternates })} />
            </Field>
            <Toggle
              checked={config.onePrizePerPerson}
              onChange={(onePrizePerPerson) => setConfig({ onePrizePerPerson })}
              label="One prize per person"
              description="Once an author wins, their other comments are removed from the draw."
            />
            {eligible.length === 0 ? (
              <Alert tone="warn">No entries match your current filters. Adjust filters on the previous step.</Alert>
            ) : config.winners + config.alternates > maxPickable ? (
              <Alert tone="info">Only {fmtNum(maxPickable)} unique picks available — the draw will fill as many slots as possible.</Alert>
            ) : null}
            <Button variant="primary" size="lg" className="w-full" disabled={!eligible.length || spinning} icon={<Dices className="size-4" />} onClick={startDraw}>
              {draw ? 'Run new draw' : 'Pick winners'}
            </Button>
          </div>
        </Card>

        <div className="space-y-5">
          {spinning && (
            <Card className="relative overflow-hidden border-brand-500/40 bg-gradient-to-br from-brand-50/60 to-white text-center dark:from-brand-600/10 dark:to-zinc-900">
              <div className="py-10">
                <div className="mx-auto inline-flex items-center gap-1.5 rounded-full bg-brand-600/10 px-3 py-1 text-xs font-semibold text-brand-700 dark:text-brand-400">
                  <Sparkles className="size-3.5" /> Drawing with crypto randomness…
                </div>
                <div key={reelName + reelText.slice(0, 12)} className="animate-slot mt-5 text-2xl font-bold sm:text-3xl">
                  {reelName || '…'}
                </div>
                <p className="mx-auto mt-2 line-clamp-2 max-w-lg text-sm text-zinc-500">{reelText}</p>
                <Button className="mt-6" variant="secondary" icon={<SkipForward className="size-4" />} onClick={() => pendingRef.current && finishReveal(pendingRef.current)}>
                  Skip animation
                </Button>
              </div>
            </Card>
          )}

          {!spinning && !draw && (
            <EmptyState icon={<Dices className="size-6" />} title="Ready to draw">
              Press <b>Pick winners</b> to draw from {fmtNum(eligible.length)} eligible entries.
            </EmptyState>
          )}

          {!spinning && draw && (
            <div className="relative space-y-5">
              {showConfetti && (
                <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 z-10 flex justify-around overflow-hidden">
                  {Array.from({ length: 18 }).map((_, i) => (
                    <span
                      key={i}
                      className="confetti inline-block size-2.5 rounded-sm"
                      style={{
                        background: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
                        animationDelay: `${(i % 6) * 80}ms`,
                      }}
                    />
                  ))}
                </div>
              )}

              <div className="space-y-3">
                <h2 className="text-lg font-semibold">Winners ({draw.winners.length})</h2>
                {draw.winners.map((w, i) => (
                  <WinnerCard key={w.id} entry={w} slot={i + 1} kind="winner" canReroll={remaining > 0} onReroll={() => onReroll('winner', i + 1)} />
                ))}
              </div>

              {draw.alternates.length > 0 && (
                <div className="space-y-3">
                  <h2 className="text-base font-semibold text-zinc-600 dark:text-zinc-400">Backup alternates ({draw.alternates.length})</h2>
                  {draw.alternates.map((a, i) => (
                    <WinnerCard key={a.id} entry={a} slot={i + 1} kind="alternate" canReroll={remaining > 0} onReroll={() => onReroll('alternate', i + 1)} />
                  ))}
                </div>
              )}

              <Card
                title={
                  <span className="flex items-center gap-2">
                    <ShieldCheck className="size-4 text-emerald-500" /> Verifiable audit log
                  </span>
                }
                subtitle={`Draw ID: ${draw.audit.drawId}`}
                actions={
                  <>
                    <Button
                      size="sm"
                      variant="ghost"
                      icon={<Copy className="size-3.5" />}
                      onClick={() => navigator.clipboard?.writeText(draw.audit.eligibleHash.value).then(() => toast('success', 'Copied SHA-256 hash.'))}
                    >
                      Copy hash
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      icon={<Download className="size-3.5" />}
                      onClick={() => download(`audit-${draw.audit.drawId.slice(0, 8)}-${stamp()}.json`, JSON.stringify(draw.audit, null, 2), 'application/json')}
                    >
                      Export JSON
                    </Button>
                  </>
                }
              >
                <dl className="grid gap-3 text-xs sm:grid-cols-3">
                  <div>
                    <dt className="text-zinc-500">Timestamp</dt>
                    <dd className="mt-0.5 font-medium">{fmtDate(draw.audit.timestamp)}</dd>
                  </div>
                  <div>
                    <dt className="text-zinc-500">Eligible pool</dt>
                    <dd className="mt-0.5 font-medium">{fmtNum(draw.audit.eligiblePoolSize)} entries</dd>
                  </div>
                  <div>
                    <dt className="text-zinc-500">Re-rolls</dt>
                    <dd className="mt-0.5 font-medium">{draw.audit.rerolls.length}</dd>
                  </div>
                </dl>
                <div className="mt-3 rounded-lg bg-zinc-100 p-2.5 font-mono text-[11px] break-all dark:bg-zinc-800">
                  <span className="text-zinc-500">SHA-256: </span>
                  {draw.audit.eligibleHash.value}
                </div>
                {draw.audit.rerolls.length > 0 && (
                  <div className="mt-3 text-xs text-zinc-600 dark:text-zinc-400">
                    <div className="font-medium">Replaced entries kept in log:</div>
                    <ul className="mt-1 list-inside list-disc">
                      {draw.audit.rerolls.map((r, i) => (
                        <li key={i}>
                          {r.kind} #{r.slot}: replaced <b>{r.replaced.authorName}</b> ({r.replaced.entryId}) with {r.replacement ? <b>{r.replacement.authorName}</b> : 'none'}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <button className="mt-3 text-xs font-medium text-brand-600 hover:underline dark:text-brand-500" onClick={() => setShowAudit((s) => !s)}>
                  {showAudit ? 'Hide raw JSON' : 'Show raw JSON (no API key inside)'}
                </button>
                {showAudit && <pre className="mt-2 max-h-72 overflow-auto rounded-lg bg-zinc-100 p-3 text-[11px] dark:bg-zinc-950">{JSON.stringify(draw.audit, null, 2)}</pre>}
              </Card>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
