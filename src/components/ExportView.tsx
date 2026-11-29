import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Columns3, Download, FileArchive, FileBraces, FileSpreadsheet, FileText } from 'lucide-react';
import { useStore } from '../store';
import { useFilterResult } from '../hooks';
import { ENTRY_FIELDS, type Entry } from '../types';
import { COLUMN_LABELS, DEFAULT_EXPORT_COLUMNS, buildZip, download, entriesToCsv, entriesToJson, multiVideoJson, stamp } from '../lib/export';
import { fmtNum } from '../lib/format';
import { Alert, Badge, Button, Card, Checkbox, EmptyState, Segmented } from './ui';

type Scope = 'winners' | 'filtered' | 'all' | 'selected';

export function ExportView() {
  const videos = useStore((s) => s.videos);
  const entries = useStore((s) => s.entries);
  const selectedIds = useStore((s) => s.selectedIds);
  const draw = useStore((s) => s.draw);
  const columns = useStore((s) => s.settings.exportColumns);
  const setExportColumns = useStore((s) => s.setExportColumns);
  const setView = useStore((s) => s.setView);
  const toast = useStore((s) => s.toast);
  const { eligible } = useFilterResult();

  const hasWinners = (draw?.winners.length ?? 0) > 0;
  const [scope, setScope] = useState<Scope>(hasWinners ? 'winners' : 'filtered');
  const [showCols, setShowCols] = useState(false);

  const scopedEntries = useMemo<Entry[]>(() => {
    switch (scope) {
      case 'all':
        return entries;
      case 'filtered':
        return eligible;
      case 'selected':
        return entries.filter((e) => selectedIds.has(e.id));
      case 'winners':
        return draw ? [...draw.winners, ...draw.alternates] : [];
    }
  }, [scope, entries, eligible, selectedIds, draw]);

  const toggleCol = (col: keyof Entry, on: boolean) => {
    const next = on ? [...columns, col] : columns.filter((c) => c !== col);
    setExportColumns(ENTRY_FIELDS.filter((f) => next.includes(f)));
  };

  if (!entries.length) {
    return (
      <EmptyState
        icon={<Download className="size-6" />}
        title="Nothing to download yet"
        action={
          <Button variant="primary" onClick={() => setView('videos')}>
            Add Video First
          </Button>
        }
      >
        Load comments from a YouTube video, upload a file, or try the demo dataset first.
      </EmptyState>
    );
  }

  const activeVideos = videos.filter((v) => scopedEntries.some((e) => e.videoId === v.id));
  const multi = videos.length > 1;
  const cols = columns.length ? columns : ENTRY_FIELDS;

  const dlCsv = () => {
    const csvCols = multi && !cols.includes('videoId') ? (['videoId', ...cols] as (keyof Entry)[]) : cols;
    download(`comments-${scope}-${stamp()}.csv`, entriesToCsv(scopedEntries, csvCols), 'text/csv;charset=utf-8');
    toast('success', `Downloaded spreadsheet (${fmtNum(scopedEntries.length)} rows).`);
  };

  const dlJson = () => {
    const content = multi
      ? multiVideoJson(activeVideos.length ? activeVideos : videos, scopedEntries, cols, draw?.audit)
      : entriesToJson(scopedEntries, cols, { scope, videoIds: activeVideos.map((v) => v.id) });
    download(`comments-${scope}-${stamp()}.json`, content, 'application/json');
    toast('success', `Downloaded JSON (${fmtNum(scopedEntries.length)} entries).`);
  };

  const dlZip = () => {
    const zip = buildZip({
      videos: activeVideos.length ? activeVideos : videos,
      entries: scopedEntries,
      columns: cols,
      winners: draw?.winners ?? [],
      alternates: draw?.alternates ?? [],
      audit: draw?.audit ?? null,
    });
    download(`giveaway-package-${scope}-${stamp()}.zip`, zip, 'application/zip');
    toast('success', 'Downloaded complete ZIP bundle!');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Save &amp; Download Results</h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Download your winners or comment list for Excel / Google Sheets. Your YouTube key is never included in any file.
        </p>
      </div>

      <Card title="1. What would you like to download?">
        <Segmented<Scope>
          value={scope}
          onChange={setScope}
          options={[
            { value: 'winners', label: `Winners only (${fmtNum((draw?.winners.length ?? 0) + (draw?.alternates.length ?? 0))})` },
            { value: 'filtered', label: `Qualified comments (${fmtNum(eligible.length)})` },
            { value: 'all', label: `All comments (${fmtNum(entries.length)})` },
            { value: 'selected', label: `Hand-picked (${fmtNum(selectedIds.size)})` },
          ]}
        />
        {scopedEntries.length === 0 && (
          <Alert tone="warn" className="mt-3">
            Nothing in this selection yet.{scope === 'winners' ? ' Pick a winner on the previous step first, or switch to "Qualified comments".' : ''}
          </Alert>
        )}
      </Card>

      {/* Big Friendly Download Format Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="flex flex-col justify-between transition-all hover:border-zinc-300 dark:hover:border-zinc-700">
          <div>
            <Badge tone="green" className="mb-3">
              Recommended
            </Badge>
            <h3 className="text-base font-semibold tracking-tight">Spreadsheet (.csv)</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
              Opens cleanly in Excel, Google Sheets, and Apple Numbers with UTF-8 emojis and names intact.
            </p>
          </div>
          <Button variant="primary" size="lg" className="mt-6 w-full" disabled={!scopedEntries.length} icon={<FileSpreadsheet className="size-4" />} onClick={dlCsv}>
            Download CSV
          </Button>
        </Card>

        <Card className="flex flex-col justify-between transition-all hover:border-zinc-300 dark:hover:border-zinc-700">
          <div>
            <Badge tone="blue" className="mb-3">
              Complete Bundle
            </Badge>
            <h3 className="text-base font-semibold tracking-tight">Giveaway Archive (.zip)</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
              Includes per-video CSVs, a readable <code>summary.md</code> report (winners &amp; keywords), and fairness proof.
            </p>
          </div>
          <Button variant="secondary" size="lg" className="mt-6 w-full" disabled={!scopedEntries.length} icon={<FileArchive className="size-4" />} onClick={dlZip}>
            Download ZIP
          </Button>
        </Card>

        <Card className="flex flex-col justify-between transition-all hover:border-zinc-300 dark:hover:border-zinc-700">
          <div>
            <Badge tone="zinc" className="mb-3">
              Backup &amp; Audit
            </Badge>
            <h3 className="text-base font-semibold tracking-tight">Structured Data (.json)</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
              Re-import back into this app anytime via “Upload CSV / JSON” without spending API quota again.
            </p>
          </div>
          <div className="mt-6 space-y-2">
            <Button variant="secondary" size="lg" className="w-full" disabled={!scopedEntries.length} icon={<FileBraces className="size-4" />} onClick={dlJson}>
              Download JSON
            </Button>
            {draw && (
              <Button
                variant="ghost"
                size="sm"
                className="w-full"
                icon={<FileText className="size-3.5" />}
                onClick={() => download(`fairness-proof-${stamp()}.json`, JSON.stringify(draw.audit, null, 2), 'application/json')}
              >
                Fairness proof only (.json)
              </Button>
            )}
          </div>
        </Card>
      </div>

      {/* Optional Collapsible Column Picker */}
      <Card>
        <button
          type="button"
          onClick={() => setShowCols((s) => !s)}
          className="flex w-full items-center justify-between text-left text-sm font-bold"
        >
          <span className="flex items-center gap-2">
            <Columns3 className="size-4 text-zinc-500" /> Choose which columns are included ({columns.length || ENTRY_FIELDS.length} selected)
          </span>
          {showCols ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
        </button>

        {showCols && (
          <div className="mt-4 border-t border-zinc-200 pt-4 dark:border-zinc-800">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs text-zinc-500">Your choice is remembered automatically.</span>
              <div className="flex gap-1.5">
                <Button size="sm" variant="ghost" onClick={() => setExportColumns([...ENTRY_FIELDS])}>
                  Select All
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setExportColumns([...DEFAULT_EXPORT_COLUMNS])}>
                  Recommended
                </Button>
              </div>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2 md:grid-cols-3">
              {ENTRY_FIELDS.map((f) => (
                <Checkbox key={f} checked={columns.includes(f)} onChange={(on) => toggleCol(f, on)} label={COLUMN_LABELS[f]} />
              ))}
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
