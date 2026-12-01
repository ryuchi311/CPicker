import { useMemo, useRef, useState } from 'react';
import {
  ArrowUpDown,
  Ban,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ExternalLink,
  Funnel,
  RotateCcw,
  Search,
  ThumbsUp,
  Trophy,
  Undo2,
  X,
} from 'lucide-react';
import { useStore } from '../store';
import { useFilterResult, useScopedEntries, uniqueAuthors } from '../hooks';
import { TIME_PRESETS, activeFilterCount, highlightRegex } from '../lib/filters';
import { topHashtags, topKeywords } from '../lib/keywords';
import { cx, fmtDate, fmtNum, fromLocalInput, toLocalInput } from '../lib/format';
import { DEFAULT_FILTERS, type Entry } from '../types';
import { Badge, Button, Card, Checkbox, EmptyState, Field, HelpTip, NumberInput, Segmented, Toggle, inputCls } from './ui';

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
    <div className="rounded-lg border border-black/[0.08] bg-[#f4f4f5]/60 p-1.5 transition-colors duration-150 focus-within:border-[#c81e1e] focus-within:bg-white dark:border-white/[0.08] dark:bg-[#232325] dark:focus-within:border-[#e5484d] dark:focus-within:bg-[#19191b]">
      <div className="flex flex-wrap gap-1.5">
        {values.map((v) => (
          <span key={v} className="inline-flex items-center gap-1 rounded-[6px] bg-white px-2 py-0.5 text-xs text-[#171717] ring-1 ring-inset ring-black/[0.08] dark:bg-[#141415] dark:text-[#ededed] dark:ring-white/[0.08]">
            {v}
            <button type="button" onClick={() => onChange(values.filter((x) => x !== v))} aria-label={`Remove ${v}`} className="text-[#737373] hover:text-[#171717] dark:text-[#85858b] dark:hover:text-[#ededed]">
              <X className="size-3.5" strokeWidth={1.5} />
            </button>
          </span>
        ))}
        <input
          className="min-w-[8rem] flex-1 bg-transparent px-1.5 py-0.5 text-sm outline-none placeholder:text-[#737373] dark:placeholder:text-[#85858b]"
          placeholder={values.length ? 'Add keyword…' : placeholder}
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
/* Primary Chart: Muted grid + mono labels + single accent on window   */
/* ------------------------------------------------------------------ */

function TimeChart({ entries, startIso, endIso, onBrush }: { entries: Entry[]; startIso: string | null; endIso: string | null; onBrush: (start: string, end: string) => void }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [drag, setDrag] = useState<{ a: number; b: number } | null>(null);

  const { bins, min, max, maxCount, peakIdx } = useMemo(() => {
    const times = entries.map((e) => Date.parse(e.publishedAt)).filter(Number.isFinite);
    if (!times.length) return { bins: [] as { t0: number; t1: number; count: number }[], min: 0, max: 0, maxCount: 0, peakIdx: -1 };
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
    let peak = 0;
    let pIdx = 0;
    arr.forEach((b, i) => {
      if (b.count > peak) {
        peak = b.count;
        pIdx = i;
      }
    });
    return { bins: arr, min: lo, max: lo + span, maxCount: Math.max(1, peak), peakIdx: pIdx };
  }, [entries]);

  if (!bins.length) return <p className="py-12 text-center text-xs text-[#737373] dark:text-[#85858b]">No timestamps available</p>;

  const ratioFromEvent = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = svgRef.current!.getBoundingClientRect();
    return Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
  };

  const selA = drag ? Math.min(drag.a, drag.b) : startIso ? Math.max(0, Math.min(1, (Date.parse(startIso) - min) / (max - min))) : null;
  const selB = drag ? Math.max(drag.a, drag.b) : endIso ? Math.max(0, Math.min(1, (Date.parse(endIso) - min) / (max - min))) : null;
  const hasWindow = selA !== null && selB !== null;

  return (
    <div>
      <svg
        ref={svgRef}
        viewBox="0 0 480 140"
        className="h-44 w-full cursor-crosshair touch-none select-none"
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
        {/* Muted horizontal grid lines */}
        {[24, 64, 104, 132].map((y) => (
          <line key={y} x1={0} x2={480} y1={y} y2={y} className="stroke-black/[0.06] dark:stroke-white/[0.06]" strokeWidth={1} />
        ))}

        {bins.map((b, i) => {
          const h = (b.count / maxCount) * 112;
          const pos = (i + 0.5) / bins.length;
          const inSel = hasWindow ? pos >= selA! && pos <= selB! : i === peakIdx;
          return (
            <rect
              key={i}
              x={i * 10 + 1.5}
              y={132 - h}
              width={7}
              height={Math.max(1.5, h)}
              rx={1.5}
              className={inSel ? 'fill-[#c81e1e] dark:fill-[#e5484d]' : 'fill-zinc-300 dark:fill-[#2b2b2e]'}
            >
              <title>{`${fmtDate(new Date(b.t0).toISOString())}: ${b.count} comments`}</title>
            </rect>
          );
        })}

        {hasWindow && (
          <rect
            x={selA! * 480}
            y={8}
            width={Math.max(2, (selB! - selA!) * 480)}
            height={124}
            className="fill-[#c81e1e]/[0.08] stroke-[#c81e1e] dark:fill-[#e5484d]/[0.1] dark:stroke-[#e5484d]"
            strokeWidth={1}
          />
        )}
      </svg>
      <div className="mt-2 flex justify-between font-mono text-xs tabular-nums text-[#737373] dark:text-[#85858b]">
        <span>{fmtDate(new Date(min).toISOString(), false)}</span>
        <span className="font-sans">Drag across bars to filter time range</span>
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
  const [termTab, setTermTab] = useState<'words' | 'hashtags'>('words');
  const pageSize = 50;

  const totalLikes = useMemo(() => scoped.reduce((s, e) => s + e.likeCount, 0), [scoped]);
  const uniqCommenters = useMemo(() => uniqueAuthors(scoped), [scoped]);
  const kws = useMemo(() => topKeywords(eligible, 8), [eligible]);
  const tags = useMemo(() => topHashtags(eligible, 8), [eligible]);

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
        icon={<Funnel className="size-4" strokeWidth={1.5} />}
        title="No comments loaded"
        action={
          <Button variant="primary" onClick={() => setView('videos')}>
            Go to videos
          </Button>
        }
      >
        Load comments from YouTube or upload a CSV or JSON file first
      </EmptyState>
    );
  }

  const isFairStandard = filters.onePerChannel && filters.excludeOwner && filters.topLevelOnly && filters.timePreset === 'none' && !filters.includeKeywords.length;
  const isEveryone = !filters.onePerChannel && filters.excludeOwner && !filters.topLevelOnly && filters.timePreset === 'none' && !filters.includeKeywords.length;
  const isEarlyBird = filters.timePreset === 'first1h';

  const pctEligible = entries.length ? Math.round((eligible.length / entries.length) * 100) : 0;
  const removedCount = entries.length - eligible.length;
  const activeTerms = termTab === 'words' ? kws : tags;
  const maxTermCount = Math.max(1, ...activeTerms.map((t) => t.count));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] leading-[1.15] font-medium text-[#171717] sm:text-[32px] dark:text-[#ededed]">Rules &amp; comments</h1>
          <p className="mt-1 text-sm text-[#525252] tabular-nums dark:text-[#a1a1a6]">
            <span className="font-medium text-[#171717] dark:text-[#ededed]">{fmtNum(eligible.length)}</span> of {fmtNum(entries.length)} comments qualify
            {activeFilterCount(filters) > 0 && ` · ${activeFilterCount(filters)} active rule${activeFilterCount(filters) === 1 ? '' : 's'}`}
          </p>
        </div>
        <Button variant="primary" size="lg" icon={<Trophy className="size-4" strokeWidth={1.5} />} disabled={!eligible.length} onClick={() => setView('draw')}>
          Continue to draw ({fmtNum(eligible.length)})
        </Button>
      </div>

      {/* Stat Cards: pure numbers, label + tabular figure + specific context, zero decorative icons */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: 'Loaded comments',
            value: fmtNum(scoped.length),
            meta: `Across ${fmtNum(videos.length)} video${videos.length === 1 ? '' : 's'}`,
          },
          {
            label: 'Unique commenters',
            value: fmtNum(uniqCommenters),
            meta: `${fmtNum(scoped.length - uniqCommenters)} repeat entries`,
          },
          {
            label: 'Eligible pool',
            value: fmtNum(eligible.length),
            meta: `${pctEligible}% of total (${fmtNum(removedCount)} filtered)`,
            accent: true,
          },
          {
            label: 'Comment likes',
            value: fmtNum(totalLikes),
            meta: `${scoped.length ? Math.round(totalLikes / scoped.length) : 0} avg per comment`,
          },
        ].map((k) => (
          <div key={k.label} className="rounded-xl border border-black/[0.08] bg-white p-5 dark:border-white/[0.08] dark:bg-[#19191b]">
            <div className="text-xs text-[#737373] dark:text-[#85858b]">{k.label}</div>
            <div className={cx('mt-2 font-mono text-[28px] leading-none font-medium tabular-nums', k.accent ? 'text-[#c81e1e] dark:text-[#e5484d]' : 'text-[#171717] dark:text-[#ededed]')}>
              {k.value}
            </div>
            <div className="mt-2 text-xs tabular-nums text-[#525252] dark:text-[#a1a1a6]">{k.meta}</div>
          </div>
        ))}
      </div>

      {/* Quick Rule Presets */}
      <div className="grid gap-3 sm:grid-cols-3">
        {[
          {
            active: isFairStandard,
            title: 'Standard giveaway',
            tag: 'Recommended',
            desc: 'One entry per person, top-level comments only, channel owner excluded',
            apply: () => {
              setFilters({ ...DEFAULT_FILTERS, onePerChannel: true, excludeOwner: true, topLevelOnly: true });
              toast('success', 'Applied Standard giveaway rules');
            },
          },
          {
            active: isEveryone,
            title: 'Every comment counts',
            tag: undefined,
            desc: 'Multiple comments add extra chances, replies included, owner excluded',
            apply: () => {
              setFilters({ ...DEFAULT_FILTERS, onePerChannel: false, excludeOwner: true, topLevelOnly: false });
              toast('info', 'Applied Every comment counts');
            },
          },
          {
            active: isEarlyBird,
            title: 'First hour only',
            tag: undefined,
            desc: 'One entry per person within 60 minutes of video publish time',
            apply: () => {
              setFilters({ ...DEFAULT_FILTERS, onePerChannel: true, excludeOwner: true, timePreset: 'first1h' });
              toast('info', 'Applied First hour rule');
            },
          },
        ].map((p) => (
          <button
            key={p.title}
            type="button"
            onClick={p.apply}
            className={cx(
              'rounded-xl border p-4 text-left transition-colors duration-150',
              p.active
                ? 'border-[#171717] bg-[#f4f4f5] dark:border-[#ededed] dark:bg-[#232325]'
                : 'border-black/[0.08] bg-white hover:bg-[#f4f4f5]/60 dark:border-white/[0.08] dark:bg-[#19191b] dark:hover:bg-[#232325]/60',
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-[#171717] dark:text-[#ededed]">{p.title}</span>
              {p.tag && <Badge tone="green">{p.tag}</Badge>}
            </div>
            <p className="mt-1 text-xs leading-5 text-[#525252] dark:text-[#a1a1a6]">{p.desc}</p>
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[20rem_minmax(0,1fr)]">
        {/* Rules Sidebar */}
        <Card
          title="Giveaway rules"
          className="h-fit"
          actions={
            <Button size="sm" variant="ghost" icon={<RotateCcw className="size-4" strokeWidth={1.5} />} onClick={resetFilters}>
              Reset
            </Button>
          }
        >
          <div className="space-y-4">
            <div className="space-y-3">
              <Toggle
                checked={filters.onePerChannel}
                onChange={(onePerChannel) => setFilters({ onePerChannel })}
                label="One entry per channel"
                description="Keeps only the earliest qualifying comment from each person"
              />
              <Toggle
                checked={filters.topLevelOnly}
                onChange={(topLevelOnly) => setFilters({ topLevelOnly })}
                label="Main comments only"
                description="Excludes nested replies"
              />
              <Toggle
                checked={filters.excludeOwner}
                onChange={(excludeOwner) => setFilters({ excludeOwner })}
                label="Exclude channel owner"
                description="Prevents the video uploader from winning"
              />
              {videos.length > 1 && (
                <Toggle
                  checked={filters.mustCommentOnAll}
                  onChange={(mustCommentOnAll) => setFilters({ mustCommentOnAll })}
                  label="Must comment on all videos"
                  description="Requires an entry on every selected video"
                />
              )}
            </div>

            <div className="border-t border-black/[0.08] pt-4 dark:border-white/[0.08]">
              <Field
                label={
                  <>
                    Required word or hashtag
                    <HelpTip text="Only comments containing this word or hashtag qualify. Press Enter after each term." />
                  </>
                }
                hint="Press Enter or comma to add"
              >
                <KeywordInput values={filters.includeKeywords} onChange={(includeKeywords) => setFilters({ includeKeywords })} placeholder="#giveaway" />
              </Field>
              {filters.includeKeywords.length > 1 && (
                <div className="mt-2 flex items-center justify-between text-xs text-[#525252] dark:text-[#a1a1a6]">
                  <span>Match mode</span>
                  <Segmented
                    size="sm"
                    value={filters.includeMode}
                    onChange={(includeMode) => setFilters({ includeMode })}
                    options={[
                      { value: 'any', label: 'Any' },
                      { value: 'all', label: 'All' },
                    ]}
                  />
                </div>
              )}
            </div>

            <div className="border-t border-black/[0.08] pt-3 dark:border-white/[0.08]">
              <button
                type="button"
                onClick={() => setShowMoreRules((s) => !s)}
                className="flex w-full items-center justify-between text-xs font-medium text-[#525252] transition-colors duration-150 hover:text-[#171717] dark:text-[#a1a1a6] dark:hover:text-[#ededed]"
              >
                <span>Time window, blocked words &amp; likes</span>
                {showMoreRules ? <ChevronUp className="size-4" strokeWidth={1.5} /> : <ChevronDown className="size-4" strokeWidth={1.5} />}
              </button>

              {(showMoreRules || filters.excludeKeywords.length > 0 || filters.timePreset !== 'none' || filters.minLikes > 0) && (
                <div className="mt-3.5 space-y-4">
                  <Field label="Blocked words">
                    <KeywordInput values={filters.excludeKeywords} onChange={(excludeKeywords) => setFilters({ excludeKeywords })} placeholder="spam, telegram" />
                  </Field>

                  <div className="grid grid-cols-2 gap-2">
                    <Checkbox checked={filters.exactWord} onChange={(exactWord) => setFilters({ exactWord })} label="Whole word" />
                    <Checkbox checked={filters.caseInsensitive} onChange={(caseInsensitive) => setFilters({ caseInsensitive })} label="Ignore case" />
                  </div>

                  <Field label="Time window">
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
                      <Field label="After date">
                        <input type="datetime-local" className={inputCls} value={toLocalInput(filters.start)} onChange={(e) => setFilters({ start: fromLocalInput(e.target.value) })} />
                      </Field>
                      <Field label="Before date">
                        <input type="datetime-local" className={inputCls} value={toLocalInput(filters.end)} onChange={(e) => setFilters({ end: fromLocalInput(e.target.value) })} />
                      </Field>
                    </div>
                  )}

                  <Field label="Minimum likes">
                    <NumberInput value={filters.minLikes} min={0} onChange={(minLikes) => setFilters({ minLikes })} />
                  </Field>
                </div>
              )}
            </div>

            {videos.length > 1 && (
              <div className="space-y-2 border-t border-black/[0.08] pt-3 dark:border-white/[0.08]">
                <div className="text-xs font-medium text-[#525252] dark:text-[#a1a1a6]">Videos in scope</div>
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
              <div className="rounded-lg bg-[#f4f4f5] p-3 text-xs dark:bg-[#232325]">
                <div className="mb-1.5 font-medium text-[#171717] dark:text-[#ededed]">Filtered out</div>
                <ul className="space-y-1 text-[#525252] dark:text-[#a1a1a6]">
                  {steps.map((s) => (
                    <li key={s.label} className="flex justify-between">
                      <span>{s.label}</span>
                      <span className="font-mono tabular-nums">−{fmtNum(s.removed)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </Card>

        {/* Main Content: Asymmetric 2/3 Chart + 1/3 Ranked Term List, followed by Table */}
        <div className="space-y-6">
          <div className="grid gap-6 xl:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)]">
            <Card
              title="Comments over time"
              subtitle="Peak activity or selected time window highlighted"
              actions={
                filters.timePreset === 'custom' && (
                  <Button size="sm" variant="ghost" onClick={() => setFilters({ timePreset: 'none', start: null, end: null })}>
                    Clear range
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

            {/* Smaller ranked list with thin bars instead of competing boxes */}
            <Card
              title="Top terms"
              subtitle="Click to require in comments"
              actions={
                <Segmented<'words' | 'hashtags'>
                  size="sm"
                  value={termTab}
                  onChange={setTermTab}
                  options={[
                    { value: 'words', label: 'Words' },
                    { value: 'hashtags', label: 'Hashtags' },
                  ]}
                />
              }
            >
              {activeTerms.length ? (
                <ul className="space-y-2">
                  {activeTerms.map((k, idx) => (
                    <li key={k.term}>
                      <button
                        type="button"
                        onClick={() => addIncludeKeyword(k.term)}
                        className="group w-full rounded-[6px] px-2 py-1 text-left transition-colors duration-150 hover:bg-[#f4f4f5] dark:hover:bg-[#232325]"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="truncate text-[#171717] dark:text-[#ededed]">{k.term}</span>
                          <span className="font-mono tabular-nums text-[#737373] dark:text-[#85858b]">{fmtNum(k.count)}</span>
                        </div>
                        <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-[#f4f4f5] dark:bg-[#232325]">
                          <div
                            className={cx('h-full origin-left rounded-full', idx === 0 ? 'bg-[#c81e1e] dark:bg-[#e5484d]' : 'bg-zinc-400/60 dark:bg-zinc-600')}
                            style={{ transform: `scaleX(${k.count / maxTermCount})` }}
                          />
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="py-8 text-center text-xs text-[#737373] dark:text-[#85858b]">No {termTab} found</p>
              )}
            </Card>
          </div>

          <Card
            title={`Eligible comments (${fmtNum(tableRows.length)})`}
            subtitle="Select rows to exclude specific comments before drawing"
            actions={
              <div className="flex flex-wrap items-center gap-2">
                {excludedIds.size > 0 && (
                  <Button size="sm" variant="ghost" icon={<Undo2 className="size-4" strokeWidth={1.5} />} onClick={clearExclusions}>
                    Restore {excludedIds.size}
                  </Button>
                )}
                {selectedIds.size > 0 && (
                  <>
                    <Button
                      size="sm"
                      variant="danger"
                      icon={<Ban className="size-4" strokeWidth={1.5} />}
                      onClick={() => {
                        excludeIds([...selectedIds]);
                        setSelected(new Set());
                        toast('info', `Excluded ${selectedIds.size} entries`);
                      }}
                    >
                      Exclude ({selectedIds.size})
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>
                      Clear
                    </Button>
                  </>
                )}
              </div>
            }
          >
            <div className="mb-3">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#737373] dark:text-[#85858b]" strokeWidth={1.5} />
                <input
                  className={cx(inputCls, 'pl-9')}
                  placeholder="Search comments"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                />
              </div>
            </div>

            {pageRows.length === 0 ? (
              <p className="py-10 text-center text-sm text-[#737373] dark:text-[#85858b]">No matching comments</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-black/[0.08] text-xs text-[#737373] dark:border-white/[0.08] dark:text-[#85858b]">
                    <tr>
                      <th className="w-8 py-2.5 pr-2 font-normal">
                        <Checkbox
                          checked={allPageSelected}
                          onChange={(on) => {
                            const next = new Set(selectedIds);
                            pageRows.forEach((r) => (on ? next.add(r.id) : next.delete(r.id)));
                            setSelected(next);
                          }}
                        />
                      </th>
                      <th className="py-2.5 pr-3 font-normal">
                        <button type="button" className="inline-flex items-center gap-1.5 hover:text-[#171717] dark:hover:text-[#ededed]" onClick={() => toggleSort('authorName')}>
                          Author <ArrowUpDown className="size-3.5" strokeWidth={1.5} />
                        </button>
                      </th>
                      <th className="py-2.5 pr-3 font-normal">Comment</th>
                      <th className="py-2.5 pr-3 text-right font-normal">
                        <button type="button" className="inline-flex items-center gap-1.5 hover:text-[#171717] dark:hover:text-[#ededed]" onClick={() => toggleSort('likeCount')}>
                          Likes <ArrowUpDown className="size-3.5" strokeWidth={1.5} />
                        </button>
                      </th>
                      <th className="py-2.5 text-right font-normal">
                        <button type="button" className="inline-flex items-center gap-1.5 hover:text-[#171717] dark:hover:text-[#ededed]" onClick={() => toggleSort('publishedAt')}>
                          Date <ArrowUpDown className="size-3.5" strokeWidth={1.5} />
                        </button>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/[0.06] dark:divide-white/[0.06]">
                    {pageRows.map((e) => {
                      const isSelected = selectedIds.has(e.id);
                      return (
                        <tr
                          key={e.id}
                          className={cx(
                            'transition-colors duration-150',
                            isSelected ? 'bg-[#c81e1e]/[0.05] dark:bg-[#e5484d]/[0.08]' : 'hover:bg-[#f4f4f5]/70 dark:hover:bg-[#232325]/50',
                          )}
                        >
                          <td className="py-3 pr-2 align-top">
                            <Checkbox
                              checked={isSelected}
                              onChange={(on) => {
                                const next = new Set(selectedIds);
                                if (on) next.add(e.id);
                                else next.delete(e.id);
                                setSelected(next);
                              }}
                            />
                          </td>
                          <td className="max-w-[10rem] py-3 pr-3 align-top">
                            <div className="truncate font-medium text-[#171717] dark:text-[#ededed]" title={e.authorName}>
                              {e.authorName}
                            </div>
                            {e.type === 'reply' && <span className="mt-0.5 block font-mono text-[11px] text-[#737373] dark:text-[#85858b]">Reply</span>}
                          </td>
                          <td className="max-w-md py-3 pr-3 align-top text-[#525252] dark:text-[#a1a1a6]">
                            <p className="line-clamp-3 whitespace-pre-wrap break-words text-[#171717] dark:text-[#ededed]">
                              <Highlighted text={e.text} re={hlRe} />
                            </p>
                            {e.commentUrl && (
                              <a
                                href={e.commentUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="mt-1 inline-flex items-center gap-1 text-xs text-[#737373] hover:text-[#171717] dark:text-[#85858b] dark:hover:text-[#ededed]"
                              >
                                YouTube <ExternalLink className="size-3" strokeWidth={1.5} />
                              </a>
                            )}
                          </td>
                          <td className="py-3 pr-3 text-right align-top font-mono text-xs tabular-nums whitespace-nowrap text-[#525252] dark:text-[#a1a1a6]">
                            <span className="inline-flex items-center gap-1">
                              <ThumbsUp className="size-3.5 text-[#737373] dark:text-[#85858b]" strokeWidth={1.5} /> {fmtNum(e.likeCount)}
                            </span>
                          </td>
                          <td className="py-3 text-right align-top font-mono text-xs whitespace-nowrap tabular-nums text-[#737373] dark:text-[#85858b]">
                            {fmtDate(e.publishedAt, false)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {totalPages > 1 && (
              <div className="mt-4 flex items-center justify-between font-mono text-xs tabular-nums text-[#737373] dark:text-[#85858b]">
                <span>
                  Page {safePage} of {totalPages}
                </span>
                <div className="flex gap-1.5 font-sans">
                  <Button size="sm" disabled={safePage <= 1} onClick={() => setPage(safePage - 1)} icon={<ChevronLeft className="size-4" strokeWidth={1.5} />}>
                    Prev
                  </Button>
                  <Button size="sm" disabled={safePage >= totalPages} onClick={() => setPage(safePage + 1)} icon={<ChevronRight className="size-4" strokeWidth={1.5} />}>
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
