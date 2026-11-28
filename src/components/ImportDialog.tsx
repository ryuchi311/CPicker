import { useMemo, useState } from 'react';
import { Upload } from 'lucide-react';
import { useStore } from '../store';
import { guessMapping, readImportFile, rowsToEntries, type ColumnMapping, type ImportTable } from '../lib/importer';
import { ENTRY_FIELDS, type Entry } from '../types';
import { COLUMN_LABELS } from '../lib/export';
import { Alert, Button, Field, Modal, Segmented, inputCls } from './ui';
import { fmtNum } from '../lib/format';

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
      if (!t.rows.length) throw new Error('No rows found in the file.');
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
    if (!table) return;
    const { entries, videos, skipped } = rowsToEntries(table, mapping, defaultVideo.trim() || 'imported');
    if (!entries.length) {
      setError('No usable rows — map at least the comment text column.');
      return;
    }
    importData(videos, entries, mode === 'replace');
    toast('success', `Imported ${fmtNum(entries.length)} entries${skipped ? ` (${skipped} empty rows skipped)` : ''}.`);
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
            <Button variant="primary" onClick={doImport} disabled={REQUIRED.some((f) => !mapping[f])}>
              Import {fmtNum(table.rows.length)} rows
            </Button>
          </>
        ) : undefined
      }
    >
      {!table ? (
        <div className="space-y-4">
          <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-zinc-300 px-6 py-12 text-center hover:border-brand-500 dark:border-zinc-700">
            <Upload className="size-6 text-zinc-400" />
            <span className="font-medium">{loading ? 'Reading…' : 'Choose a .csv or .json file'}</span>
            <span className="text-xs text-zinc-500">Processed locally in your browser — nothing is uploaded.</span>
            <input type="file" accept=".csv,.json,.tsv,.txt,text/csv,application/json" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
          </label>
          {error && <Alert tone="error">{error}</Alert>}
          <p className="text-xs text-zinc-500">
            CSV: first row must be headers (comma, semicolon or tab separated). JSON: an array of objects, or an object with an <code>entries</code>/<code>comments</code> array. Files exported by this app
            can be re-imported.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          <p className="text-sm">
            <b>{fileName}</b> — {fmtNum(table.rows.length)} rows, {table.headers.length} columns. Map your columns to the entry fields:
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {ENTRY_FIELDS.map((f) => (
              <Field key={f} label={`${COLUMN_LABELS[f]}${REQUIRED.includes(f) ? ' *' : ''}`}>
                <select className={inputCls} value={mapping[f] ?? ''} onChange={(e) => setMapping((m) => ({ ...m, [f]: e.target.value || undefined }))}>
                  <option value="">— not mapped —</option>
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
              <Field label="Video ID for all rows" hint="Used because no video ID column is mapped.">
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
              <div className="mb-1 text-xs font-medium text-zinc-500 uppercase">Preview</div>
              <div className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
                <table className="w-full text-xs">
                  <thead className="bg-zinc-50 dark:bg-zinc-800/50">
                    <tr>
                      {['authorName', 'text', 'publishedAt', 'likeCount', 'type', 'videoId'].map((c) => (
                        <th key={c} className="px-2 py-1.5 text-left font-medium">
                          {COLUMN_LABELS[c as keyof Entry]}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {preview.entries.map((e) => (
                      <tr key={e.id} className="border-t border-zinc-200 dark:border-zinc-800">
                        <td className="px-2 py-1.5">{e.authorName}</td>
                        <td className="max-w-xs truncate px-2 py-1.5">{e.text}</td>
                        <td className="px-2 py-1.5">{e.publishedAt || '—'}</td>
                        <td className="px-2 py-1.5">{e.likeCount}</td>
                        <td className="px-2 py-1.5">{e.type}</td>
                        <td className="px-2 py-1.5">{e.videoId}</td>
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
