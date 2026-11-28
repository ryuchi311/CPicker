import { useMemo, useState } from 'react';
import { Columns3, Download, FileArchive, FileBraces, FileSpreadsheet, FileText } from 'lucide-react';
import { useStore } from '../store';
import { useFilterResult } from '../hooks';
import { ENTRY_FIELDS, type Entry } from '../types';
import { COLUMN_LABELS, DEFAULT_EXPORT_COLUMNS, buildZip, download, entriesToCsv, entriesToJson, multiVideoJson, stamp } from '../lib/export';
import { fmtNum } from '../lib/format';
import { Alert, Badge, Button, Card, Checkbox, EmptyState, Segmented } from './ui';

type Scope = 'all' | 'filtered' | 'selected' | 'winners';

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

  const [scope, setScope] = useState<Scope>('filtered');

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
        title="Nothing to export yet"
        action={
          <Button variant="primary" onClick={() => setView('videos')}>
            Add videos
          </Button>
        }
      >
        Load comments from YouTube, import a file, or use the sample dataset first.
      </EmptyState>
    );
  }

  const activeVideos = videos.filter((v) => scopedEntries.some((e) => e.videoId === v.id));
  const multi = videos.length > 1;
  const cols = columns.length ? columns : ENTRY_FIELDS;

  const dlCsv = () => {
    const csvCols = multi && !cols.includes('videoId') ? (['videoId', ...cols] as (keyof Entry)[]) : cols;
    download(`comments-${scope}-${stamp()}.csv`, entriesToCsv(scopedEntries, csvCols), 'text/csv;charset=utf-8');
    toast('success', `Downloaded CSV (${fmtNum(scopedEntries.length)} rows).`);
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
    download(`youtube-comments-${scope}-${stamp()}.zip`, zip, 'application/zip');
    toast('success', 'Downloaded ZIP archive with per-video CSVs and summary.md.');
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Export</h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">Your API key is never included in any export. Column choices are remembered automatically.</p>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-5">
          <Card title="1. Scope" subtitle="Choose which entries to include">
            <Segmented<Scope>
              value={scope}
              onChange={setScope}
              options={[
                { value: 'all', label: `All (${fmtNum(entries.length)})` },
                { value: 'filtered', label: `Filtered (${fmtNum(eligible.length)})` },
                { value: 'selected', label: `Selected (${fmtNum(selectedIds.size)})` },
                { value: 'winners', label: `Winners (${fmtNum((draw?.winners.length ?? 0) + (draw?.alternates.length ?? 0))})` },
              ]}
            />
            {scopedEntries.length === 0 && (
              <Alert tone="warn" className="mt-3">
                No entries match this scope.{scope === 'selected' ? ' Select rows in the table on the Filter & analyze step.' : scope === 'winners' ? ' Run a draw first.' : ''}
              </Alert>
            )}
          </Card>

          <Card
            title={
              <span className="flex items-center gap-2">
                <Columns3 className="size-4" /> 2. Columns
              </span>
            }
            subtitle="Remembered for next time"
            actions={
              <div className="flex gap-1.5">
                <Button size="sm" variant="ghost" onClick={() => setExportColumns([...ENTRY_FIELDS])}>
                  All
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setExportColumns([...DEFAULT_EXPORT_COLUMNS])}>
                  Default
                </Button>
              </div>
            }
          >
            <div className="grid gap-2.5 sm:grid-cols-2 md:grid-cols-3">
              {ENTRY_FIELDS.map((f) => (
                <Checkbox key={f} checked={columns.includes(f)} onChange={(on) => toggleCol(f, on)} label={COLUMN_LABELS[f]} />
              ))}
            </div>
            {columns.length === 0 && <p className="mt-2 text-xs text-amber-600">No columns selected — all columns will be exported.</p>}
          </Card>
        </div>

        <aside className="space-y-4">
          <Card title="3. Download" subtitle={`${fmtNum(scopedEntries.length)} entries ready`}>
            <div className="space-y-2.5">
              <Button variant="primary" size="lg" className="w-full justify-start" disabled={!scopedEntries.length} icon={<FileSpreadsheet className="size-4" />} onClick={dlCsv}>
                <span className="flex-1 text-left">{multi ? 'Merged CSV (UTF-8 BOM)' : 'CSV (UTF-8 with BOM)'}</span>
                <Badge tone="zinc">Excel-safe</Badge>
              </Button>
              <Button variant="secondary" size="lg" className="w-full justify-start" disabled={!scopedEntries.length} icon={<FileBraces className="size-4" />} onClick={dlJson}>
                <span className="flex-1 text-left">{multi ? 'JSON archive (grouped)' : 'JSON'}</span>
              </Button>
              <Button variant="secondary" size="lg" className="w-full justify-start" disabled={!scopedEntries.length} icon={<FileArchive className="size-4" />} onClick={dlZip}>
                <span className="flex-1 text-left">ZIP bundle</span>
                <Badge tone="blue">CSV + summary.md</Badge>
              </Button>
              {draw && (
                <Button
                  variant="ghost"
                  className="w-full justify-start"
                  icon={<FileText className="size-4" />}
                  onClick={() => download(`audit-log-${stamp()}.json`, JSON.stringify(draw.audit, null, 2), 'application/json')}
                >
                  Audit log only (JSON)
                </Button>
              )}
            </div>
            <p className="mt-3 text-xs text-zinc-500">
              ZIP includes one CSV per video under <code>comments/</code>, <code>summary.md</code> (counts, top keywords, winners, audit log), and <code>audit-log.json</code> if a draw was run.
            </p>
          </Card>
        </aside>
      </div>
    </div>
  );
}
