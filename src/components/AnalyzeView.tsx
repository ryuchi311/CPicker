import { useMemo, useRef, useState } from 'react';
import {
  ArrowUpDown,
  Ban,
  ChartColumn,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Funnel,
  Hash,
  Heart,
  MessageSquare,
  RotateCcw,
  Search,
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
import type { Entry } from '../types';
import { Badge, Button, Card, Checkbox, EmptyState, Field, NumberInput, Segmented, Toggle, inputCls } from './ui';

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
    <div className="rounded-lg border border-zinc-300 bg-white p-1.5 focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/20 dark:border-zinc-700 dark:bg-zinc-950">
      <div className="flex flex-wrap gap-1">
        {values.map((v) => (
          <span key={v} className="inline-flex items-center gap-1 rounded-md bg-zinc-100 px-2 py-0.5 text-xs font-medium dark:bg-zinc-800">
            {v}
            <button type="button" onClick={() => onChange(values.filter((x) => x !== v))} aria-label={`Remove ${v}`} className="text-zinc-400 hover:text-zinc-700">
              <X className="size-3" />
            </button>
          </span>
        ))}
        <input
          className="min-w-[8rem] flex-1 bg-transparent px-1.5 py-0.5 text-sm outline-none placeholder:text-zinc-400"
          placeholder={values.length ? 'Add another…' : placeholder}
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
        className="h-32 w-full touch-none select-none"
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
            <rect
              key={i}
              x={i * 10 + 1}
              y={104 - h}
              width={8}
              height={Math.max(1, h)}
              rx={1.5}
              className="fill-brand-500/75 dark:fill-brand-500/70"
            >
              <title>{`${fmtDate(new Date(b.t0).toISOString())}: ${b.count} comments`}</title>
            </rect>
          );
        })}
        {selA !== null && selB !== null && (
          <rect x={selA * 480} y={0} width={Math.max(2, (selB - selA) * 480)} height={106} className="fill-sky-500/20 stroke-sky-500" strokeWidth={1.5} />
        )}
      </svg>
      <div className="mt-1 flex justify-between text-[11px] text-zinc-500">
        <span>{fmtDate(new Date(min).toISOString(), false)}</span>
        <span>Drag across chart to set time window</span>
        <span>{fmtDate(new Date(max).toISOString(), false)}</span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Highlighted comment text                                            */
/* ------------------------------------------------------------------ */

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

/* ------------------------------------------------------------------ */
/* Main AnalyzeView                                                    */
/* ------------------------------------------------------------------ */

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
        icon={<ChartColumn className="size-6" />}
        title="No comments loaded yet"
        action={
          <Button variant="primary" onClick={() => setView('videos')}>
            Add videos
          </Button>
        }
      >
        Fetch comments from YouTube, import a file, or load the sample dataset first.
      </EmptyState>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Filter &amp; analyze</h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            <b className="text-zinc-900 dark:text-zinc-100">{fmtNum(eligible.length)}</b> of {fmtNum(entries.length)} eligible
            {activeFilterCount(filters) > 0 && ` · ${activeFilterCount(filters)} active filter${activeFilterCount(filters) === 1 ? '' : 's'}`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" icon={<Trophy className="size-4" />} disabled={!eligible.length} onClick={() => setView('draw')}>
            Go to draw ({fmtNum(eligible.length)}) →
          </Button>
        </div>
      </div>

      {/* KPI cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Total comments', value: fmtNum(scoped.length), icon: MessageSquare },
          { label: 'Unique commenters', value: fmtNum(uniqCommenters), icon: Users },
          { label: 'Eligible entries', value: `${fmtNum(eligible.length)} / ${fmtNum(entries.length)}`, icon: Funnel },
          { label: 'Total likes', value: fmtCompact(totalLikes), icon: Heart },
        ].map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.label} className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
                {k.label}
                <Icon className="size-4 text-zinc-400" />
              </div>
              <div className="mt-2 text-2xl font-bold tabular-nums">{k.value}</div>
            </div>
          );
        })}
      </div>

      <div className="grid gap-5 lg:grid-cols-[21rem_minmax(0,1fr)]">
        {/* Filters sidebar */}
        <Card
          title="Filters"
          className="h-fit"
          actions={
            <Button size="sm" variant="ghost" icon={<RotateCcw className="size-3.5" />} onClick={resetFilters}>
              Reset
            </Button>
          }
        >
          <div className="space-y-4">
            <Field label="Include keywords" hint="Press Enter or comma to add">
              <KeywordInput values={filters.includeKeywords} onChange={(includeKeywords) => setFilters({ includeKeywords })} placeholder="e.g. giveaway, #win" />
            </Field>
            {filters.includeKeywords.length > 1 && (
              <div className="flex items-center justify-between text-xs">
                <span className="text-zinc-500">Match mode</span>
                <Segmented
                  size="sm"
                  value={filters.includeMode}
                  onChange={(includeMode) => setFilters({ includeMode })}
                  options={[
                    { value: 'any', label: 'Match any' },
                    { value: 'all', label: 'Match all' },
                  ]}
                />
              </div>
            )}
            <Field label="Exclude keywords">
              <KeywordInput values={filters.excludeKeywords} onChange={(excludeKeywords) => setFilters({ excludeKeywords })} placeholder="e.g. spam, bot" />
            </Field>
            <div className="grid grid-cols-2 gap-2">
              <Checkbox checked={filters.exactWord} onChange={(exactWord) => setFilters({ exactWord })} label="Exact word" />
              <Checkbox checked={filters.caseInsensitive} onChange={(caseInsensitive) => setFilters({ caseInsensitive })} label="Ignore case" />
            </div>

            <Field label="Time window">
              <select
                className={inputCls}
                value={filters.timePreset}
                onChange={(e) => setFilters({ timePreset: e.target.value as typeof filters.timePreset })}
              >
                {TIME_PRESETS.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
            </Field>
            {filters.timePreset === 'custom' && (
              <div className="grid gap-2">
                <Field label="Start">
                  <input type="datetime-local" className={inputCls} value={toLocalInput(filters.start)} onChange={(e) => setFilters({ start: fromLocalInput(e.target.value) })} />
                </Field>
                <Field label="End">
                  <input type="datetime-local" className={inputCls} value={toLocalInput(filters.end)} onChange={(e) => setFilters({ end: fromLocalInput(e.target.value) })} />
                </Field>
              </div>
            )}

            <Field label="Minimum likes">
              <NumberInput value={filters.minLikes} min={0} onChange={(minLikes) => setFilters({ minLikes })} />
            </Field>

            <div className="space-y-3 border-t border-zinc-200 pt-3 dark:border-zinc-800">
              <Toggle checked={filters.onePerChannel} onChange={(onePerChannel) => setFilters({ onePerChannel })} label="One entry per channel" description="Keeps each commenter's earliest eligible entry." />
              <Toggle checked={filters.topLevelOnly} onChange={(topLevelOnly) => setFilters({ topLevelOnly })} label="Top-level comments only" description="Excludes replies." />
              <Toggle checked={filters.excludeOwner} onChange={(excludeOwner) => setFilters({ excludeOwner })} label="Exclude video owner" />
              {videos.length > 1 && (
                <Toggle
                  checked={filters.mustCommentOnAll}
                  onChange={(mustCommentOnAll) => setFilters({ mustCommentOnAll })}
                  label="Must comment on ALL videos"
                  description="Only commenters who posted on every selected video."
                />
              )}
            </div>

            {videos.length > 1 && (
              <div className="space-y-2 border-t border-zinc-200 pt-3 dark:border-zinc-800">
                <div className="text-xs font-medium tracking-wide text-zinc-500 uppercase">Videos in scope</div>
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
              <div className="rounded-xl bg-zinc-50 p-3 text-xs dark:bg-zinc-800/50">
                <div className="mb-1 font-semibold">Filtered out</div>
                <ul className="space-y-0.5 text-zinc-600 dark:text-zinc-400">
                  {steps.map((s) => (
                    <li key={s.label} className="flex justify-between">
                      <span>{s.label}</span>
                      <span className="tabular-nums">−{fmtNum(s.removed)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </Card>

        {/* Right column: chart, keywords, table */}
        <div className="space-y-5">
          <Card
            title={
              <span className="flex items-center gap-2">
                <Clock className="size-4" /> Comments over time
              </span>
            }
            actions={
              filters.timePreset === 'custom' && (
                <Button size="sm" variant="ghost" onClick={() => setFilters({ timePreset: 'none', start: null, end: null })}>
                  Clear window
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
            <Card title="Top keywords" subtitle="Click to add as an include filter">
              {kws.length ? (
                <div className="flex flex-wrap gap-1.5">
                  {kws.map((k) => (
                    <button
                      key={k.term}
                      onClick={() => addIncludeKeyword(k.term)}
                      className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-medium hover:bg-brand-100 hover:text-brand-700 dark:bg-zinc-800 dark:hover:bg-brand-600/20 dark:hover:text-brand-400"
                    >
                      {k.term} <span className="text-zinc-500">{k.count}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-zinc-500">No keywords found.</p>
              )}
            </Card>
            <Card
              title={
                <span className="flex items-center gap-1.5">
                  <Hash className="size-4" /> Top hashtags
                </span>
              }
              subtitle="Click to filter"
            >
              {tags.length ? (
                <div className="flex flex-wrap gap-1.5">
                  {tags.map((k) => (
                    <button
                      key={k.term}
                      onClick={() => addIncludeKeyword(k.term)}
                      className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-1 text-xs font-medium text-sky-800 hover:bg-sky-100 dark:bg-sky-950/60 dark:text-sky-300"
                    >
                      {k.term} <span className="opacity-70">{k.count}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-zinc-500">No hashtags found.</p>
              )}
            </Card>
          </div>

          <Card
            title={`Eligible comments (${fmtNum(tableRows.length)})`}
            actions={
              <div className="flex flex-wrap items-center gap-2">
                {excludedIds.size > 0 && (
                  <Button size="sm" variant="ghost" icon={<Undo2 className="size-3.5" />} onClick={clearExclusions}>
                    Restore {excludedIds.size} excluded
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
                        toast('info', `Excluded ${selectedIds.size} selected entries.`);
                      }}
                    >
                      Exclude ({selectedIds.size})
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>
                      Clear selection
                    </Button>
                  </>
                )}
              </div>
            }
          >
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-zinc-400" />
                <input
                  className={cx(inputCls, 'pl-9')}
                  placeholder="Search author or comment text…"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                />
              </div>
            </div>

            {pageRows.length === 0 ? (
              <p className="py-10 text-center text-sm text-zinc-500">No comments match your filters or search.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-zinc-200 text-xs text-zinc-500 uppercase dark:border-zinc-800">
                    <tr>
                      <th className="w-8 py-2 pr-2">
                        <Checkbox
                          checked={allPageSelected}
                          onChange={(on) => {
                            const next = new Set(selectedIds);
                            pageRows.forEach((r) => (on ? next.add(r.id) : next.delete(r.id)));
                            setSelected(next);
                          }}
                        />
                      </th>
                      <th className="py-2 pr-3">
                        <button className="inline-flex items-center gap-1 font-medium hover:text-zinc-900 dark:hover:text-white" onClick={() => toggleSort('authorName')}>
                          Author <ArrowUpDown className="size-3" />
                        </button>
                      </th>
                      <th className="py-2 pr-3">Comment</th>
                      <th className="py-2 pr-3 text-right">
                        <button className="inline-flex items-center gap-1 font-medium hover:text-zinc-900 dark:hover:text-white" onClick={() => toggleSort('likeCount')}>
                          Likes <ArrowUpDown className="size-3" />
                        </button>
                      </th>
                      <th className="py-2 text-right">
                        <button className="inline-flex items-center gap-1 font-medium hover:text-zinc-900 dark:hover:text-white" onClick={() => toggleSort('publishedAt')}>
                          Date <ArrowUpDown className="size-3" />
                        </button>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                    {pageRows.map((e) => (
                      <tr key={e.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
                        <td className="py-2.5 pr-2 align-top">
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
                        <td className="max-w-[10rem] py-2.5 pr-3 align-top">
                          <div className="truncate font-medium" title={e.authorName}>
                            {e.authorName}
                          </div>
                          {e.type === 'reply' && <Badge tone="blue" className="mt-0.5">Reply</Badge>}
                        </td>
                        <td className="max-w-md py-2.5 pr-3 align-top text-zinc-700 dark:text-zinc-300">
                          <p className="line-clamp-3 whitespace-pre-wrap break-words">
                            <Highlighted text={e.text} re={hlRe} />
                          </p>
                          {e.commentUrl && (
                            <a href={e.commentUrl} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex items-center gap-0.5 text-[11px] text-zinc-400 hover:text-brand-600">
                              Open <ExternalLink className="size-2.5" />
                            </a>
                          )}
                        </td>
                        <td className="py-2.5 pr-3 text-right align-top tabular-nums whitespace-nowrap">
                          <span className="inline-flex items-center gap-1 text-xs text-zinc-600 dark:text-zinc-400">
                            <ThumbsUp className="size-3" /> {fmtNum(e.likeCount)}
                          </span>
                        </td>
                        <td className="py-2.5 text-right align-top text-xs whitespace-nowrap text-zinc-500">{fmtDate(e.publishedAt, false)}</td>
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
