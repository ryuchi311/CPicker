import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Columns3, Download, FileArchive, FileBraces, FileSpreadsheet, FileText } from 'lucide-react';
import { useStore } from '../store';
import { useFilterResult } from '../hooks';
import { ENTRY_FIELDS, type Entry } from '../types';
import { COLUMN_LABELS, DEFAULT_EXPORT_COLUMNS, buildZip, download, entriesToCsv, entriesToJson, multiVideoJson, stamp } from '../lib/export';
import { fmtNum } from '../lib/format';
import { Alert, Button, Card, Checkbox, EmptyState, Segmented } from './ui';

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
        icon={<Download className="size-4" strokeWidth={1.5} />}
        title="Nothing to export"
        action={
          <Button variant="primary" onClick={() => setView('videos')}>
            Go to videos
          </Button>
        }
      >
        Load comments from YouTube, upload a file, or use the demo dataset first
      </EmptyState>
    );
  }

  const activeVideos = videos.filter((v) => scopedEntries.some((e) => e.videoId === v.id));
  const multi = videos.length > 1;
  const cols = columns.length ? columns : ENTRY_FIELDS;

  const dlCsv = () => {
    const csvCols = multi && !cols.includes('videoId') ? (['videoId', ...cols] as (keyof Entry)[]) : cols;
    download(`comments-${scope}-${stamp()}.csv`, entriesToCsv(scopedEntries, csvCols), 'text/csv;charset=utf-8');
    toast('success', `Downloaded CSV (${fmtNum(scopedEntries.length)} rows)`);
  };

  const dlJson = () => {
    const content = multi
      ? multiVideoJson(activeVideos.length ? activeVideos : videos, scopedEntries, cols, draw?.audit)
      : entriesToJson(scopedEntries, cols, { scope, videoIds: activeVideos.map((v) => v.id) });
    download(`comments-${scope}-${stamp()}.json`, content, 'application/json');
    toast('success', `Downloaded JSON (${fmtNum(scopedEntries.length)} entries)`);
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
    toast('success', 'Downloaded ZIP archive');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[28px] leading-[1.15] font-medium text-[#171717] sm:text-[32px] dark:text-[#ededed]">Export</h1>
        <p className="mt-1 text-sm text-[#525252] dark:text-[#a1a1a6]">
          Download winners or comments for spreadsheets and archives — your API key is never included
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <Card title="Scope" subtitle="Choose which entries to include in the download">
            <Segmented<Scope>
              value={scope}
              onChange={setScope}
              options={[
                { value: 'winners', label: `Winners (${fmtNum((draw?.winners.length ?? 0) + (draw?.alternates.length ?? 0))})` },
                { value: 'filtered', label: `Eligible (${fmtNum(eligible.length)})` },
                { value: 'all', label: `All (${fmtNum(entries.length)})` },
                { value: 'selected', label: `Selected (${fmtNum(selectedIds.size)})` },
              ]}
            />
            {scopedEntries.length === 0 && (
              <Alert tone="warn" className="mt-4">
                No entries in this scope{scope === 'winners' ? ' — run a draw first or select Eligible' : ''}
              </Alert>
            )}
          </Card>

          <Card>
            <button
              type="button"
              onClick={() => setShowCols((s) => !s)}
              className="flex w-full items-center justify-between text-left text-sm font-medium text-[#171717] dark:text-[#ededed]"
            >
              <span className="flex items-center gap-2">
                <Columns3 className="size-4 text-[#737373] dark:text-[#85858b]" strokeWidth={1.5} />
                <span>Columns ({columns.length || ENTRY_FIELDS.length} of {ENTRY_FIELDS.length})</span>
              </span>
              {showCols ? <ChevronUp className="size-4 text-[#737373]" strokeWidth={1.5} /> : <ChevronDown className="size-4 text-[#737373]" strokeWidth={1.5} />}
            </button>

            {showCols && (
              <div className="mt-4 border-t border-black/[0.08] pt-4 dark:border-white/[0.08]">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-xs text-[#737373] dark:text-[#85858b]">Saved automatically in this browser</span>
                  <div className="flex gap-1.5">
                    <Button size="sm" variant="ghost" onClick={() => setExportColumns([...ENTRY_FIELDS])}>
                      All
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setExportColumns([...DEFAULT_EXPORT_COLUMNS])}>
                      Default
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

        <Card title="Download format" subtitle={`${fmtNum(scopedEntries.length)} rows ready`} className="h-fit">
          <div className="space-y-3">
            <div className="rounded-lg border border-black/[0.08] bg-[#fafafa] p-3.5 dark:border-white/[0.08] dark:bg-[#141415]">
              <div className="text-sm font-medium text-[#171717] dark:text-[#ededed]">Spreadsheet (.csv)</div>
              <p className="mt-0.5 text-xs leading-5 text-[#525252] dark:text-[#a1a1a6]">UTF-8 with BOM so Excel, Numbers, and Google Sheets keep emojis and non-Latin names</p>
              <Button variant="primary" className="mt-3 w-full" disabled={!scopedEntries.length} icon={<FileSpreadsheet className="size-4" strokeWidth={1.5} />} onClick={dlCsv}>
                Download CSV
              </Button>
            </div>

            <div className="rounded-lg border border-black/[0.08] bg-[#fafafa] p-3.5 dark:border-white/[0.08] dark:bg-[#141415]">
              <div className="text-sm font-medium text-[#171717] dark:text-[#ededed]">Giveaway archive (.zip)</div>
              <p className="mt-0.5 text-xs leading-5 text-[#525252] dark:text-[#a1a1a6]">Per-video CSVs, summary.md report, and audit-log.json</p>
              <Button variant="secondary" className="mt-3 w-full" disabled={!scopedEntries.length} icon={<FileArchive className="size-4" strokeWidth={1.5} />} onClick={dlZip}>
                Download ZIP
              </Button>
            </div>

            <div className="rounded-lg border border-black/[0.08] bg-[#fafafa] p-3.5 dark:border-white/[0.08] dark:bg-[#141415]">
              <div className="text-sm font-medium text-[#171717] dark:text-[#ededed]">Structured data (.json)</div>
              <p className="mt-0.5 text-xs leading-5 text-[#525252] dark:text-[#a1a1a6]">Can be re-imported later without spending YouTube API quota</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button variant="secondary" className="flex-1" disabled={!scopedEntries.length} icon={<FileBraces className="size-4" strokeWidth={1.5} />} onClick={dlJson}>
                  Download JSON
                </Button>
                {draw && (
                  <Button
                    variant="ghost"
                    icon={<FileText className="size-4" strokeWidth={1.5} />}
                    onClick={() => download(`audit-log-${stamp()}.json`, JSON.stringify(draw.audit, null, 2), 'application/json')}
                  >
                    Audit only
                  </Button>
                )}
              </div>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
