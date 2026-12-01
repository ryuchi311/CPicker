import { useMemo, useState } from 'react';
import { Upload } from 'lucide-react';
import { useStore } from '../store';
import { guessMapping, readImportFile, rowsToEntries, type ColumnMapping, type ImportTable } from '../lib/importer';
import { ENTRY_FIELDS, type Entry } from '../types';
import { COLUMN_LABELS } from '../lib/export';
import { Alert, Button, Checkbox, Field, Modal, Segmented, inputCls } from './ui';
import { fmtNum } from '../lib/format';
import { AgeGateInline } from './AgeGate';
import { isAgeVerified13Plus } from '../lib/compliance';

const REQUIRED: (keyof Entry)[] = ['text'];

export function ImportDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const importData = useStore((s) => s.importData);
  const toast = useStore((s) => s.toast);
  const setView = useStore((s) => s.setView);
  const [table, setTable] = useState<ImportTable | null>(null);
  const [fileName, setFileName] = useState('');
  const [mapping, setMapping] = useState<ColumnMapping>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<'replace' | 'merge'>('replace');
  const [defaultVideo, setDefaultVideo] = useState('imported');
  const [ageOk, setAgeOk] = useState(() => isAgeVerified13Plus());
  const [rightsOk, setRightsOk] = useState(false);

  const reset = () => {
    setTable(null);
    setFileName('');
    setMapping({});
    setError(null);
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setLoading(true);
    setError(null);
    try {
      const t = await readImportFile(file);
      if (!t.rows.length) throw new Error('No rows found in file');
      setTable(t);
      setFileName(file.name);
      setMapping(guessMapping(t.headers));
    } catch (e) {
      setError((e as Error).message);
      setTable(null);
    } finally {
      setLoading(false);
    }
  };

  const preview = useMemo(() => (table ? rowsToEntries({ headers: table.headers, rows: table.rows.slice(0, 3) }, mapping, defaultVideo) : null), [table, mapping, defaultVideo]);

  const doImport = () => {
    if (!table || !ageOk || !rightsOk) return;
    const { entries, videos, skipped } = rowsToEntries(table, mapping, defaultVideo.trim() || 'imported');
    if (!entries.length) {
      setError('No usable rows — map at least the comment text column');
      return;
    }
    importData(videos, entries, mode === 'replace');
    toast('success', `Imported ${fmtNum(entries.length)} entries${skipped ? ` (${skipped} empty skipped)` : ''}`);
    reset();
    onClose();
    setView('analyze');
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        reset();
        onClose();
      }}
      title="Import comments from CSV or JSON"
      wide
      footer={
        table ? (
          <>
            <Button onClick={reset}>Choose another file</Button>
            <Button variant="primary" onClick={doImport} disabled={!ageOk || !rightsOk || REQUIRED.some((f) => !mapping[f])}>
              Import {fmtNum(table.rows.length)} rows
            </Button>
          </>
        ) : undefined
      }
    >
      <div className="mb-4 space-y-3">
        <AgeGateInline onVerified={() => setAgeOk(true)} />
        <Checkbox
          checked={rightsOk}
          onChange={setRightsOk}
          label="I confirm I am 13+, have permission to process this file, and it contains no infringing content or children's personal data."
        />
      </div>
      {!table ? (
        <div className="space-y-4">
          <label
            className={`flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-black/[0.16] bg-[#fafafa] px-6 py-12 text-center transition-colors duration-150 dark:border-white/[0.16] dark:bg-[#141415] ${
              ageOk && rightsOk ? 'cursor-pointer hover:border-[#171717] dark:hover:border-[#ededed]' : 'cursor-not-allowed opacity-50'
            }`}
          >
            <Upload className="size-4 text-[#737373] dark:text-[#85858b]" strokeWidth={1.5} />
            <span className="text-sm font-medium text-[#171717] dark:text-[#ededed]">{loading ? 'Reading…' : 'Select a .csv or .json file'}</span>
            <span className="text-xs text-[#737373] dark:text-[#85858b]">Processed locally in your browser — never uploaded to our server</span>
            <input
              type="file"
              disabled={!ageOk || !rightsOk}
              accept=".csv,.json,.tsv,.txt,text/csv,application/json"
              className="sr-only"
              onChange={(e) => onFile(e.target.files?.[0])}
            />
          </label>
          {error && <Alert tone="error">{error}</Alert>}
          <p className="text-xs leading-5 text-[#737373] dark:text-[#85858b]">
            CSV requires a header row (comma, semicolon, or tab separated). JSON accepts an array of objects or an object containing an <code className="font-mono">entries</code> or <code className="font-mono">comments</code> array.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          <p className="text-sm text-[#525252] dark:text-[#a1a1a6]">
            <span className="font-medium text-[#171717] dark:text-[#ededed]">{fileName}</span> — <span className="font-mono tabular-nums">{fmtNum(table.rows.length)}</span> rows,{' '}
            <span className="font-mono tabular-nums">{table.headers.length}</span> columns
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {ENTRY_FIELDS.map((f) => (
              <Field key={f} label={`${COLUMN_LABELS[f]}${REQUIRED.includes(f) ? ' *' : ''}`}>
                <select className={inputCls} value={mapping[f] ?? ''} onChange={(e) => setMapping((m) => ({ ...m, [f]: e.target.value || undefined }))}>
                  <option value="">Not mapped</option>
                  {table.headers.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </Field>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {!mapping.videoId && (
              <Field label="Default video ID" hint="Used when no video ID column is mapped">
                <input className={inputCls} value={defaultVideo} onChange={(e) => setDefaultVideo(e.target.value)} />
              </Field>
            )}
            <Field label="Existing data">
              <Segmented
                value={mode}
                onChange={setMode}
                options={[
                  { value: 'replace', label: 'Replace' },
                  { value: 'merge', label: 'Merge' },
                ]}
              />
            </Field>
          </div>
          {preview && preview.entries.length > 0 && (
            <div>
              <div className="mb-1.5 text-xs font-medium text-[#737373] dark:text-[#85858b]">Preview</div>
              <div className="overflow-x-auto rounded-lg border border-black/[0.08] dark:border-white/[0.08]">
                <table className="w-full text-xs">
                  <thead className="bg-[#f4f4f5] text-[#737373] dark:bg-[#232325] dark:text-[#85858b]">
                    <tr>
                      {['authorName', 'text', 'publishedAt', 'likeCount', 'type', 'videoId'].map((c) => (
                        <th key={c} className="px-2.5 py-2 text-left font-normal">
                          {COLUMN_LABELS[c as keyof Entry]}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/[0.06] dark:divide-white/[0.06]">
                    {preview.entries.map((e) => (
                      <tr key={e.id}>
                        <td className="px-2.5 py-2 font-medium">{e.authorName}</td>
                        <td className="max-w-xs truncate px-2.5 py-2">{e.text}</td>
                        <td className="px-2.5 py-2 font-mono tabular-nums">{e.publishedAt || '—'}</td>
                        <td className="px-2.5 py-2 font-mono tabular-nums">{e.likeCount}</td>
                        <td className="px-2.5 py-2">{e.type}</td>
                        <td className="px-2.5 py-2 font-mono">{e.videoId}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          {error && <Alert tone="error">{error}</Alert>}
        </div>
      )}
    </Modal>
  );
}
