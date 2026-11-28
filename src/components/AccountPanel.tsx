import { useState } from 'react';
import { ClockFading, Download, FolderOpen, LogIn, LogOut, Save, Trash, User } from 'lucide-react';
import { useStore } from '../store';
import { fmtDate } from '../lib/format';
import { download, stamp } from '../lib/export';
import { Alert, Badge, Button, Modal, inputCls } from './ui';

export function AccountPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const auth = useStore((s) => s.auth);
  const signOut = useStore((s) => s.signOut);
  const projects = useStore((s) => s.projects);
  const remoteHistory = useStore((s) => s.remoteHistory);
  const saveProject = useStore((s) => s.saveProject);
  const loadProject = useStore((s) => s.loadProject);
  const deleteProject = useStore((s) => s.deleteProject);
  const deleteMyData = useStore((s) => s.deleteMyData);
  const videos = useStore((s) => s.videos);
  const toast = useStore((s) => s.toast);

  const [projName, setProjName] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const onSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projName.trim()) return;
    setSaving(true);
    try {
      await saveProject(projName);
      setProjName('');
    } catch (err) {
      toast('error', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const onDeleteAll = async () => {
    setDeleting(true);
    try {
      await deleteMyData();
      setConfirmDelete(false);
    } catch (err) {
      toast('error', (err as Error).message);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={auth.user ? 'Your account' : auth.provider === 'auth0' ? 'Sign in with Auth0' : 'Sign in with Google'} wide={!!auth.user}>
      {!auth.user ? (
        <div className="space-y-4 text-sm">
          <p className="text-zinc-600 dark:text-zinc-400">
            Signing in is <b>optional</b> — guests can use the entire app without an account.
          </p>
          <Alert tone="info" title="Identity only — no YouTube access">
            We only request <code>openid</code>, <code>email</code>, and <code>profile</code>. Your YouTube API key is <b>never</b> synced or sent to the server — it stays on your device.
          </Alert>
          {auth.provider === 'auth0' && auth.login ? (
            <Button variant="primary" size="lg" className="w-full" icon={<LogIn className="size-4" />} onClick={() => auth.login?.()}>
              Continue with Auth0
            </Button>
          ) : (
            <a
              href="/api/auth/login"
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 font-medium text-white shadow-sm hover:bg-brand-700"
            >
              <LogIn className="size-4" /> Continue with Google
            </a>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-zinc-50 p-3 dark:bg-zinc-800/50">
            <div className="flex items-center gap-3">
              {auth.user.picture ? (
                <img src={auth.user.picture} alt="" className="size-10 rounded-full" referrerPolicy="no-referrer" />
              ) : (
                <div className="flex size-10 items-center justify-center rounded-full bg-zinc-200 dark:bg-zinc-700">
                  <User className="size-5" />
                </div>
              )}
              <div>
                <div className="font-semibold">{auth.user.name}</div>
                <div className="text-xs text-zinc-500">{auth.user.email}</div>
              </div>
            </div>
            <Button variant="secondary" size="sm" icon={<LogOut className="size-4" />} onClick={signOut}>
              Sign out
            </Button>
          </div>

          <section className="space-y-3">
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <FolderOpen className="size-4" /> Saved projects ({projects.length})
            </h3>
            <form onSubmit={onSave} className="flex gap-2">
              <input
                className={inputCls}
                placeholder="Project name (saves current video IDs, filters & draw config)"
                value={projName}
                onChange={(e) => setProjName(e.target.value)}
              />
              <Button type="submit" variant="primary" loading={saving} disabled={!projName.trim() || !videos.some((v) => v.source === 'youtube')} icon={<Save className="size-4" />}>
                Save
              </Button>
            </form>
            {projects.length === 0 ? (
              <p className="text-xs text-zinc-500">No saved projects yet.</p>
            ) : (
              <ul className="divide-y divide-zinc-200 rounded-xl border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
                {projects.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
                    <div>
                      <div className="font-medium">{p.name}</div>
                      <div className="text-xs text-zinc-500">
                        {p.videoIds.length} video{p.videoIds.length === 1 ? '' : 's'} · updated {fmtDate(p.updatedAt, false)}
                      </div>
                    </div>
                    <div className="flex gap-1.5">
                      <Button
                        size="sm"
                        onClick={() => {
                          loadProject(p);
                          onClose();
                        }}
                      >
                        Load
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => deleteProject(p.id)} aria-label={`Delete ${p.name}`}>
                        <Trash className="size-4 text-zinc-500" />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="space-y-2">
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <ClockFading className="size-4" /> Synced draw history ({remoteHistory.length})
            </h3>
            {remoteHistory.length === 0 ? (
              <p className="text-xs text-zinc-500">Draws you run while signed in appear here (audit logs only, no API key).</p>
            ) : (
              <ul className="max-h-56 divide-y divide-zinc-200 overflow-y-auto rounded-xl border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
                {remoteHistory.map((h) => (
                  <li key={h.drawId} className="flex flex-wrap items-center justify-between gap-2 p-3 text-xs">
                    <div>
                      <div className="font-medium">{fmtDate(h.timestamp)}</div>
                      <div className="mt-0.5 flex flex-wrap gap-1.5 text-zinc-500">
                        <Badge tone="green">{h.winners.length} winner{h.winners.length === 1 ? '' : 's'}</Badge>
                        <span>Pool: {h.eligiblePoolSize}</span>
                        <span>{h.sources.length} video{h.sources.length === 1 ? '' : 's'}</span>
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      icon={<Download className="size-3.5" />}
                      onClick={() => download(`audit-${h.drawId.slice(0, 8)}-${stamp()}.json`, JSON.stringify(h, null, 2), 'application/json')}
                    >
                      JSON
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="border-t border-zinc-200 pt-4 dark:border-zinc-800">
            {!confirmDelete ? (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs text-zinc-500">Remove all saved projects, draw history, and synced settings from the server.</div>
                <Button size="sm" variant="danger" icon={<Trash className="size-4" />} onClick={() => setConfirmDelete(true)}>
                  Delete my data
                </Button>
              </div>
            ) : (
              <Alert tone="error" title="Delete all your server data?">
                <p className="mt-1">This permanently deletes your saved projects, draw history, and synced settings. Your local API key is untouched.</p>
                <div className="mt-3 flex gap-2">
                  <Button size="sm" onClick={() => setConfirmDelete(false)}>
                    Cancel
                  </Button>
                  <Button size="sm" variant="primary" loading={deleting} onClick={onDeleteAll}>
                    Yes, delete my data
                  </Button>
                </div>
              </Alert>
            )}
          </section>
        </div>
      )}
    </Modal>
  );
}
