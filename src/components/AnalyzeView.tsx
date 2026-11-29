import { useMemo, useRef, useState } from 'react';
import {
  ArrowUpDown,
  Ban,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  ExternalLink,
  Funnel,
  Hash,
  Heart,
  MessageSquare,
  RotateCcw,
  Search,
  Sparkles,
  ThumbsUp,
  Trophy,
  Undo2,
  Users,
  X,
} from 'lucide-react';
import { useStore } from '../store';
import { useFilterResult, useScopedEntries, uniqueAuthors } from '../hooks';
import { TIME_PRESETS, activeFilterCount, highlightRegex } from '../lib/filters';
import { topHashtags, topKeywords } from '../lib/keywords';
import { cx, fmtCompact, fmtDate, fmtNum, fromLocalInput, toLocalInput } from '../lib/format';
import { DEFAULT_FILTERS, type Entry } from '../types';
import { Badge, Button, Card, Checkbox, EmptyState, Field, HelpTip, NumberInput, Segmented, Toggle, inputCls } from './ui';

/* ------------------------------------------------------------------ */
/* Tag input for include / exclude keywords                            */
/* ------------------------------------------------------------------ */

function KeywordInput({ values, onChange, placeholder }: { values: string[]; onChange: (v: string[]) => void; placeholder: string }) {
  const [draft, setDraft] = useState('');
  const add = (raw: string) => {
    const parts = raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!parts.length) return;
    onChange([...new Set([...values, ...parts])]);
    setDraft('');
  };
  return (
    <div className="rounded-xl border border-zinc-300 bg-white p-2 focus-within:border-brand-500 focus-within:ring-3 focus-within:ring-brand-500/15 dark:border-zinc-700 dark:bg-zinc-950">
      <div className="flex flex-wrap gap-1.5">
        {values.map((v) => (
          <span key={v} className="inline-flex items-center gap-1 rounded-lg bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
            {v}
            <button type="button" onClick={() => onChange(values.filter((x) => x !== v))} aria-label={`Remove ${v}`} className="opacity-60 hover:opacity-100">
              <X className="size-3" />
            </button>
          </span>
        ))}
        <input
          className="min-w-[8rem] flex-1 bg-transparent px-1.5 py-0.5 text-sm outline-none placeholder:text-zinc-400"
          placeholder={values.length ? 'Type another + press Enter…' : placeholder}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ',') {
              e.preventDefault();
              add(draft);
            } else if (e.key === 'Backspace' && !draft && values.length) {
              onChange(values.slice(0, -1));
            }
          }}
          onBlur={() => add(draft)}
        />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Comments-over-time chart with interactive brush                     */
/* ------------------------------------------------------------------ */

function TimeChart({ entries, startIso, endIso, onBrush }: { entries: Entry[]; startIso: string | null; endIso: string | null; onBrush: (start: string, end: string) => void }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [drag, setDrag] = useState<{ a: number; b: number } | null>(null);

  const { bins, min, max, maxCount } = useMemo(() => {
    const times = entries.map((e) => Date.parse(e.publishedAt)).filter(Number.isFinite);
    if (!times.length) return { bins: [] as { t0: number; t1: number; count: number }[], min: 0, max: 0, maxCount: 0 };
    const lo = Math.min(...times);
    const hi = Math.max(...times);
    const span = Math.max(hi - lo, 60_000);
    const n = 48;
    const step = span / n;
    const arr = Array.from({ length: n }, (_, i) => ({ t0: lo + i * step, t1: lo + (i + 1) * step, count: 0 }));
    for (const t of times) {
      const idx = Math.min(n - 1, Math.floor((t - lo) / step));
      arr[idx].count++;
    }
    return { bins: arr, min: lo, max: lo + span, maxCount: Math.max(1, ...arr.map((b) => b.count)) };
  }, [entries]);

  if (!bins.length) return <p className="py-6 text-center text-xs text-zinc-500">No timestamps available for chart.</p>;

  const ratioFromEvent = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = svgRef.current!.getBoundingClientRect();
    return Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
  };

  const selA = drag ? Math.min(drag.a, drag.b) : startIso ? Math.max(0, Math.min(1, (Date.parse(startIso) - min) / (max - min))) : null;
  const selB = drag ? Math.max(drag.a, drag.b) : endIso ? Math.max(0, Math.min(1, (Date.parse(endIso) - min) / (max - min))) : null;

  return (
    <div>
      <svg
        ref={svgRef}
        viewBox="0 0 480 110"
        className="h-32 w-full cursor-crosshair touch-none select-none"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          const r = ratioFromEvent(e);
          setDrag({ a: r, b: r });
        }}
        onPointerMove={(e) => drag && setDrag((d) => (d ? { ...d, b: ratioFromEvent(e) } : null))}
        onPointerUp={() => {
          if (!drag) return;
          const lo = Math.min(drag.a, drag.b);
          const hi = Math.max(drag.a, drag.b);
          setDrag(null);
          if (hi - lo > 0.015) {
            onBrush(new Date(min + lo * (max - min)).toISOString(), new Date(min + hi * (max - min)).toISOString());
          }
        }}
      >
        {bins.map((b, i) => {
          const h = (b.count / maxCount) * 96;
          return (
            <rect key={i} x={i * 10 + 1} y={104 - h} width={8} height={Math.max(1, h)} rx={2} className="fill-brand-500/75 dark:fill-brand-500/70">
              <title>{`${fmtDate(new Date(b.t0).toISOString())}: ${b.count} comments`}</title>
            </rect>
          );
        })}
        {selA !== null && selB !== null && (
          <rect x={selA * 480} y={0} width={Math.max(2, (selB - selA) * 480)} height={106} className="fill-sky-500/20 stroke-sky-500" strokeWidth={1.5} />
        )}
      </svg>
      <div className="mt-1.5 flex justify-between text-[11px] text-zinc-500">
        <span>{fmtDate(new Date(min).toISOString(), false)}</span>
        <span>Tip: Drag across the bars to filter by date/time</span>
        <span>{fmtDate(new Date(max).toISOString(), false)}</span>
      </div>
    </div>
  );
}

function Highlighted({ text, re }: { text: string; re: RegExp | null }) {
  if (!re) return <>{text}</>;
  const parts = text.split(re);
  return (
    <>
      {parts.map((p, i) =>
        i % 2 === 1 ? (
          <mark key={i} className="hl">
            {p}
          </mark>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  );
}

type SortKey = 'publishedAt' | 'likeCount' | 'authorName' | 'replyCount';

export function AnalyzeView() {
  const videos = useStore((s) => s.videos);
  const entries = useStore((s) => s.entries);
  const filters = useStore((s) => s.filters);
  const setFilters = useStore((s) => s.setFilters);
  const resetFilters = useStore((s) => s.resetFilters);
  const addIncludeKeyword = useStore((s) => s.addIncludeKeyword);
  const excludedIds = useStore((s) => s.excludedIds);
  const selectedIds = useStore((s) => s.selectedIds);
  const setSelected = useStore((s) => s.setSelected);
  const excludeIds = useStore((s) => s.excludeIds);
  const clearExclusions = useStore((s) => s.clearExclusions);
  const setView = useStore((s) => s.setView);
  const toast = useStore((s) => s.toast);

  const scoped = useScopedEntries();
  const { eligible, steps } = useFilterResult();

  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('publishedAt');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [showMoreRules, setShowMoreRules] = useState(false);
  const pageSize = 50;

  const totalLikes = useMemo(() => scoped.reduce((s, e) => s + e.likeCount, 0), [scoped]);
  const uniqCommenters = useMemo(() => uniqueAuthors(scoped), [scoped]);
  const kws = useMemo(() => topKeywords(eligible, 16), [eligible]);
  const tags = useMemo(() => topHashtags(eligible, 12), [eligible]);

  const hlRe = useMemo(
    () =>
      highlightRegex(
        [...filters.includeKeywords, ...(search.trim() ? [search.trim()] : [])],
        { exactWord: filters.exactWord, caseInsensitive: filters.caseInsensitive },
      ),
    [filters.includeKeywords, filters.exactWord, filters.caseInsensitive, search],
  );

  const tableRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q ? eligible.filter((e) => e.text.toLowerCase().includes(q) || e.authorName.toLowerCase().includes(q)) : eligible;
    const dir = sortDir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      if (sortKey === 'likeCount') return (a.likeCount - b.likeCount) * dir;
      if (sortKey === 'replyCount') return (a.replyCount - b.replyCount) * dir;
      if (sortKey === 'authorName') return a.authorName.localeCompare(b.authorName) * dir;
      return (Date.parse(a.publishedAt) - Date.parse(b.publishedAt)) * dir;
    });
  }, [eligible, search, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(tableRows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = tableRows.slice((safePage - 1) * pageSize, safePage * pageSize);
  const allPageSelected = pageRows.length > 0 && pageRows.every((r) => selectedIds.has(r.id));

  const toggleSort = (k: SortKey) => {
    if (sortKey === k) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortKey(k);
      setSortDir('desc');
    }
  };

  if (!entries.length) {
    return (
      <EmptyState
        icon={<Funnel className="size-6" />}
        title="Load comments first"
        action={
          <Button variant="primary" onClick={() => setView('videos')}>
            Go to Add Video
          </Button>
        }
      >
        Add a YouTube video, upload a file, or try the demo comments before setting giveaway rules.
      </EmptyState>
    );
  }

  const isFairStandard = filters.onePerChannel && filters.excludeOwner && filters.topLevelOnly && filters.timePreset === 'none' && !filters.includeKeywords.length;
  const isEveryone = !filters.onePerChannel && filters.excludeOwner && !filters.topLevelOnly && filters.timePreset === 'none' && !filters.includeKeywords.length;
  const isEarlyBird = filters.timePreset === 'first1h';

  return (
    <div className="space-y-6">
      {/* Header + Big Next-Step CTA */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Giveaway Rules &amp; Comments</h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            <b className="text-emerald-600 dark:text-emerald-400">{fmtNum(eligible.length)}</b> out of {fmtNum(entries.length)} comments qualify right now
            {activeFilterCount(filters) > 0 && ` · ${activeFilterCount(filters)} rule${activeFilterCount(filters) === 1 ? '' : 's'} active`}
          </p>
        </div>
        <Button variant="primary" size="lg" icon={<Trophy className="size-5" />} disabled={!eligible.length} onClick={() => setView('draw')}>
          Next: Pick Winner ({fmtNum(eligible.length)}) →
        </Button>
      </div>

      {/* 1-Click Beginner Rule Presets */}
      <Card
        title={
          <span className="flex items-center gap-2">
            <Sparkles className="size-4 text-amber-500" /> Quick Rule Presets (1-Click)
          </span>
        }
        subtitle="Not sure what settings to pick? Click one of these common giveaway styles:"
      >
        <div className="grid gap-2.5 sm:grid-cols-3">
          <button
            type="button"
            onClick={() => {
              setFilters({ ...DEFAULT_FILTERS, onePerChannel: true, excludeOwner: true, topLevelOnly: true });
              toast('success', 'Applied Fair Giveaway rules: 1 entry per person, main comments only, owner excluded.');
            }}
            className={cx(
              'rounded-2xl border p-3.5 text-left transition-all',
              isFairStandard ? 'border-brand-500 bg-brand-50/70 ring-1 ring-brand-500 dark:bg-brand-600/15' : 'border-zinc-200 hover:border-zinc-300 dark:border-zinc-800',
            )}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold">Fair Standard</span>
              <Badge tone="green">Recommended</Badge>
            </div>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">1 chance per person · Main comments only · Excludes your own channel</p>
          </button>

          <button
            type="button"
            onClick={() => {
              setFilters({ ...DEFAULT_FILTERS, onePerChannel: false, excludeOwner: true, topLevelOnly: false });
              toast('info', 'Every comment & reply counts as a ticket (owner still excluded).');
            }}
            className={cx(
              'rounded-2xl border p-3.5 text-left transition-all',
              isEveryone ? 'border-brand-500 bg-brand-50/70 ring-1 ring-brand-500 dark:bg-brand-600/15' : 'border-zinc-200 hover:border-zinc-300 dark:border-zinc-800',
            )}
          >
            <div className="text-sm font-bold">Every Comment = 1 Ticket</div>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">People who comment more get more chances · Replies included</p>
          </button>

          <button
            type="button"
            onClick={() => {
              setFilters({ ...DEFAULT_FILTERS, onePerChannel: true, excludeOwner: true, timePreset: 'first1h' });
              toast('info', 'Early-Bird rule: only comments posted in the first hour after upload.');
            }}
            className={cx(
              'rounded-2xl border p-3.5 text-left transition-all',
              isEarlyBird ? 'border-brand-500 bg-brand-50/70 ring-1 ring-brand-500 dark:bg-brand-600/15' : 'border-zinc-200 hover:border-zinc-300 dark:border-zinc-800',
            )}
          >
            <div className="text-sm font-bold">Early-Bird Squad (1st Hour)</div>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">Rewards fast subscribers who commented within 60 mins of upload</p>
          </button>
        </div>
      </Card>

      {/* KPI Summary Cards */}
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Loaded comments', value: fmtNum(scoped.length), icon: MessageSquare, color: 'text-sky-500', accent: 'bg-sky-500/10' },
          { label: 'Different people', value: fmtNum(uniqCommenters), icon: Users, color: 'text-violet-500', accent: 'bg-violet-500/10' },
          { label: 'Qualified for draw', value: `${fmtNum(eligible.length)} / ${fmtNum(entries.length)}`, icon: Funnel, color: 'text-emerald-500', accent: 'bg-emerald-500/10' },
          { label: 'Total likes', value: fmtCompact(totalLikes), icon: Heart, color: 'text-rose-500', accent: 'bg-rose-500/10' },
        ].map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.label} className="rounded-2xl border border-zinc-200/80 bg-white/90 p-4 shadow-2xs backdrop-blur-xs sm:p-5 dark:border-zinc-800/80 dark:bg-zinc-900/80">
              <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
                <span>{k.label}</span>
                <span className={cx('flex size-7 items-center justify-center rounded-lg', k.accent)}>
                  <Icon className={cx('size-3.5', k.color)} />
                </span>
              </div>
              <div className="mt-2.5 text-2xl font-bold tracking-tight tabular-nums">{k.value}</div>
            </div>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-[22rem_minmax(0,1fr)]">
        {/* Friendly Rules Sidebar */}
        <Card
          title="Customize Rules"
          className="h-fit"
          actions={
            <Button size="sm" variant="ghost" icon={<RotateCcw className="size-3.5" />} onClick={resetFilters}>
              Reset
            </Button>
          }
        >
          <div className="space-y-4">
            {/* Most used toggles right at the top in plain English */}
            <div className="space-y-3.5">
              <Toggle
                checked={filters.onePerChannel}
                onChange={(onePerChannel) => setFilters({ onePerChannel })}
                label="One chance per person"
                description="Stops spam! Even if someone comments 20 times, they only get 1 entry."
              />
              <Toggle
                checked={filters.topLevelOnly}
                onChange={(topLevelOnly) => setFilters({ topLevelOnly })}
                label="Main comments only"
                description="Ignores replies under other people's comments."
              />
              <Toggle
                checked={filters.excludeOwner}
                onChange={(excludeOwner) => setFilters({ excludeOwner })}
                label="Exclude my own channel"
                description="Makes sure the video creator can't win their own giveaway."
              />
              {videos.length > 1 && (
                <Toggle
                  checked={filters.mustCommentOnAll}
                  onChange={(mustCommentOnAll) => setFilters({ mustCommentOnAll })}
                  label="Must comment on ALL videos"
                  description="Person must have commented on every video you added."
                />
              )}
            </div>

            <div className="border-t border-zinc-200 pt-4 dark:border-zinc-800">
              <Field
                label={
                  <>
                    Require a secret word or #hashtag (optional)
                    <HelpTip text="Only comments containing this word or hashtag will qualify. Type a word and press Enter!" />
                  </>
                }
                hint="Type a word (like #giveaway) and press Enter"
              >
                <KeywordInput values={filters.includeKeywords} onChange={(includeKeywords) => setFilters({ includeKeywords })} placeholder="e.g. #giveaway" />
              </Field>
              {filters.includeKeywords.length > 1 && (
                <div className="mt-2 flex items-center justify-between text-xs">
                  <span className="text-zinc-500">If multiple words:</span>
                  <Segmented
                    size="sm"
                    value={filters.includeMode}
                    onChange={(includeMode) => setFilters({ includeMode })}
                    options={[
                      { value: 'any', label: 'Any word' },
                      { value: 'all', label: 'All words' },
                    ]}
                  />
                </div>
              )}
            </div>

            {/* Collapsible Extra Rules */}
            <div className="border-t border-zinc-200 pt-3 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => setShowMoreRules((s) => !s)}
                className="flex w-full items-center justify-between text-xs font-bold text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
              >
                <span>Extra rules (time limit, blocked words, min likes)</span>
                {showMoreRules ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
              </button>

              {(showMoreRules || filters.excludeKeywords.length > 0 || filters.timePreset !== 'none' || filters.minLikes > 0) && (
                <div className="mt-3.5 space-y-4">
                  <Field label="Block unwanted / spam words">
                    <KeywordInput values={filters.excludeKeywords} onChange={(excludeKeywords) => setFilters({ excludeKeywords })} placeholder="e.g. telegram, whatsapp" />
                  </Field>

                  <div className="grid grid-cols-2 gap-2">
                    <Checkbox checked={filters.exactWord} onChange={(exactWord) => setFilters({ exactWord })} label="Whole word only" />
                    <Checkbox checked={filters.caseInsensitive} onChange={(caseInsensitive) => setFilters({ caseInsensitive })} label="Ignore UPPER/lower" />
                  </div>

                  <Field label="When the comment was posted">
                    <select className={inputCls} value={filters.timePreset} onChange={(e) => setFilters({ timePreset: e.target.value as typeof filters.timePreset })}>
                      {TIME_PRESETS.map((p) => (
                        <option key={p.value} value={p.value}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </Field>
                  {filters.timePreset === 'custom' && (
                    <div className="grid gap-2">
                      <Field label="From">
                        <input type="datetime-local" className={inputCls} value={toLocalInput(filters.start)} onChange={(e) => setFilters({ start: fromLocalInput(e.target.value) })} />
                      </Field>
                      <Field label="Until">
                        <input type="datetime-local" className={inputCls} value={toLocalInput(filters.end)} onChange={(e) => setFilters({ end: fromLocalInput(e.target.value) })} />
                      </Field>
                    </div>
                  )}

                  <Field label="Minimum likes on comment">
                    <NumberInput value={filters.minLikes} min={0} onChange={(minLikes) => setFilters({ minLikes })} />
                  </Field>
                </div>
              )}
            </div>

            {videos.length > 1 && (
              <div className="space-y-2 border-t border-zinc-200 pt-3 dark:border-zinc-800">
                <div className="text-xs font-bold text-zinc-600 dark:text-zinc-400">Included videos</div>
                {videos.map((v) => {
                  const checked = !filters.videoIds.length || filters.videoIds.includes(v.id);
                  return (
                    <Checkbox
                      key={v.id}
                      checked={checked}
                      onChange={(on) => {
                        const base = filters.videoIds.length ? filters.videoIds : videos.map((x) => x.id);
                        const next = on ? [...new Set([...base, v.id])] : base.filter((x) => x !== v.id);
                        setFilters({ videoIds: next.length === videos.length ? [] : next });
                      }}
                      label={<span className="line-clamp-1 text-xs">{v.title}</span>}
                    />
                  );
                })}
              </div>
            )}

            {steps.length > 0 && (
              <div className="rounded-2xl bg-zinc-50 p-3.5 text-xs dark:bg-zinc-800/50">
                <div className="mb-1.5 font-bold">Removed by your rules</div>
                <ul className="space-y-1 text-zinc-600 dark:text-zinc-400">
                  {steps.map((s) => (
                    <li key={s.label} className="flex justify-between">
                      <span>{s.label}</span>
                      <span className="font-semibold tabular-nums">−{fmtNum(s.removed)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </Card>

        {/* Right Column: Activity Chart, Popular Words, Qualified Comments */}
        <div className="space-y-6">
          <Card
            title={
              <span className="flex items-center gap-2">
                <Clock className="size-4 text-brand-600" /> Comment Activity Over Time
              </span>
            }
            actions={
              filters.timePreset === 'custom' && (
                <Button size="sm" variant="ghost" onClick={() => setFilters({ timePreset: 'none', start: null, end: null })}>
                  Clear date filter
                </Button>
              )
            }
          >
            <TimeChart
              entries={scoped}
              startIso={filters.timePreset === 'custom' ? filters.start : null}
              endIso={filters.timePreset === 'custom' ? filters.end : null}
              onBrush={(start, end) => setFilters({ timePreset: 'custom', start, end })}
            />
          </Card>

          <div className="grid gap-5 md:grid-cols-2">
            <Card title="Most Used Words" subtitle="Click any word to require it in comments">
              {kws.length ? (
                <div className="flex flex-wrap gap-1.5">
                  {kws.map((k) => (
                    <button
                      key={k.term}
                      onClick={() => addIncludeKeyword(k.term)}
                      className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-semibold hover:bg-brand-100 hover:text-brand-700 dark:bg-zinc-800 dark:hover:bg-brand-600/20 dark:hover:text-brand-400"
                    >
                      {k.term} <span className="text-zinc-500">{k.count}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-zinc-500">No common words found.</p>
              )}
            </Card>
            <Card
              title={
                <span className="flex items-center gap-1.5">
                  <Hash className="size-4 text-sky-500" /> Popular Hashtags
                </span>
              }
              subtitle="Click a #hashtag to filter by it"
            >
              {tags.length ? (
                <div className="flex flex-wrap gap-1.5">
                  {tags.map((k) => (
                    <button
                      key={k.term}
                      onClick={() => addIncludeKeyword(k.term)}
                      className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-800 hover:bg-sky-100 dark:bg-sky-950/60 dark:text-sky-300"
                    >
                      {k.term} <span className="opacity-70">{k.count}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-zinc-500">No hashtags found in these comments.</p>
              )}
            </Card>
          </div>

          <Card
            title={`Qualified Comments (${fmtNum(tableRows.length)})`}
            subtitle="Tick checkboxes on the left if you want to manually remove specific comments"
            actions={
              <div className="flex flex-wrap items-center gap-2">
                {excludedIds.size > 0 && (
                  <Button size="sm" variant="ghost" icon={<Undo2 className="size-3.5" />} onClick={clearExclusions}>
                    Bring back {excludedIds.size} removed
                  </Button>
                )}
                {selectedIds.size > 0 && (
                  <>
                    <Button
                      size="sm"
                      variant="danger"
                      icon={<Ban className="size-3.5" />}
                      onClick={() => {
                        excludeIds([...selectedIds]);
                        setSelected(new Set());
                        toast('info', `Removed ${selectedIds.size} selected comments from the draw.`);
                      }}
                    >
                      Remove from draw ({selectedIds.size})
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>
                      Unselect
                    </Button>
                  </>
                )}
              </div>
            }
          >
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-zinc-400" />
                <input
                  className={cx(inputCls, 'pl-10')}
                  placeholder="Search a person's name or comment…"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                />
              </div>
            </div>

            {pageRows.length === 0 ? (
              <p className="py-10 text-center text-sm text-zinc-500">No comments match your current rules or search.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-zinc-200 text-xs text-zinc-500 dark:border-zinc-800">
                    <tr>
                      <th className="w-8 py-2.5 pr-2">
                        <Checkbox
                          checked={allPageSelected}
                          onChange={(on) => {
                            const next = new Set(selectedIds);
                            pageRows.forEach((r) => (on ? next.add(r.id) : next.delete(r.id)));
                            setSelected(next);
                          }}
                        />
                      </th>
                      <th className="py-2.5 pr-3">
                        <button className="inline-flex items-center gap-1 font-semibold hover:text-zinc-900 dark:hover:text-white" onClick={() => toggleSort('authorName')}>
                          Person <ArrowUpDown className="size-3" />
                        </button>
                      </th>
                      <th className="py-2.5 pr-3 font-semibold">Comment</th>
                      <th className="py-2.5 pr-3 text-right">
                        <button className="inline-flex items-center gap-1 font-semibold hover:text-zinc-900 dark:hover:text-white" onClick={() => toggleSort('likeCount')}>
                          Likes <ArrowUpDown className="size-3" />
                        </button>
                      </th>
                      <th className="py-2.5 text-right">
                        <button className="inline-flex items-center gap-1 font-semibold hover:text-zinc-900 dark:hover:text-white" onClick={() => toggleSort('publishedAt')}>
                          Date <ArrowUpDown className="size-3" />
                        </button>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                    {pageRows.map((e) => (
                      <tr key={e.id} className="hover:bg-zinc-50/80 dark:hover:bg-zinc-800/40">
                        <td className="py-3 pr-2 align-top">
                          <Checkbox
                            checked={selectedIds.has(e.id)}
                            onChange={(on) => {
                              const next = new Set(selectedIds);
                              if (on) next.add(e.id);
                              else next.delete(e.id);
                              setSelected(next);
                            }}
                          />
                        </td>
                        <td className="max-w-[10rem] py-3 pr-3 align-top">
                          <div className="truncate font-semibold" title={e.authorName}>
                            {e.authorName}
                          </div>
                          {e.type === 'reply' && <Badge tone="blue" className="mt-0.5">Reply</Badge>}
                        </td>
                        <td className="max-w-md py-3 pr-3 align-top text-zinc-700 dark:text-zinc-300">
                          <p className="line-clamp-3 whitespace-pre-wrap break-words">
                            <Highlighted text={e.text} re={hlRe} />
                          </p>
                          {e.commentUrl && (
                            <a href={e.commentUrl} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex items-center gap-0.5 text-[11px] font-medium text-zinc-400 hover:text-brand-600">
                              View on YouTube <ExternalLink className="size-2.5" />
                            </a>
                          )}
                        </td>
                        <td className="py-3 pr-3 text-right align-top tabular-nums whitespace-nowrap">
                          <span className="inline-flex items-center gap-1 text-xs text-zinc-600 dark:text-zinc-400">
                            <ThumbsUp className="size-3" /> {fmtNum(e.likeCount)}
                          </span>
                        </td>
                        <td className="py-3 text-right align-top text-xs whitespace-nowrap text-zinc-500">{fmtDate(e.publishedAt, false)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {totalPages > 1 && (
              <div className="mt-4 flex items-center justify-between text-xs text-zinc-500">
                <span>
                  Page {safePage} of {totalPages}
                </span>
                <div className="flex gap-1.5">
                  <Button size="sm" disabled={safePage <= 1} onClick={() => setPage(safePage - 1)} icon={<ChevronLeft className="size-3.5" />}>
                    Prev
                  </Button>
                  <Button size="sm" disabled={safePage >= totalPages} onClick={() => setPage(safePage + 1)} icon={<ChevronRight className="size-3.5" />}>
                    Next
                  </Button>
                </div>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
