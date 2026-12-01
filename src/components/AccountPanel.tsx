import { useState } from 'react';
import { ClockFading, Download, FolderOpen, LogIn, LogOut, Save, Trash, User } from 'lucide-react';
import { useStore } from '../store';
import { fmtDate } from '../lib/format';
import { download, stamp } from '../lib/export';
import { Alert, Badge, Button, Checkbox, Modal, inputCls } from './ui';
import { AgeGateInline } from './AgeGate';
import { hasExternalMediaConsent, isAgeVerified13Plus } from '../lib/compliance';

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
  const [ageOk, setAgeOk] = useState(() => isAgeVerified13Plus());
  const [oauthConsent, setOauthConsent] = useState(false);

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
    <Modal open={open} onClose={onClose} title={auth.user ? 'Account' : auth.provider === 'auth0' ? 'Sign in with Auth0' : 'Sign in with Google'} wide={!!auth.user}>
      {!auth.user ? (
        <div className="space-y-4 text-sm">
          <p className="text-[13px] leading-5 text-[#525252] dark:text-[#a1a1a6]">
            Signing in is optional — guests can use every feature without an account. This service is not intended for children under 13.
          </p>
          <AgeGateInline onVerified={() => setAgeOk(true)} />
          <Alert tone="info" title="Identity only — no YouTube scopes">
            Requests <code className="font-mono text-xs">openid</code>, <code className="font-mono text-xs">email</code>, and <code className="font-mono text-xs">profile</code> only. Your YouTube API key stays on your device.
          </Alert>
          <Checkbox
            checked={oauthConsent}
            onChange={setOauthConsent}
            label={`I am 13 or older and consent to connecting to ${auth.provider === 'auth0' ? 'Auth0' : 'Google'} to authenticate and store my optional saved projects and draw history.`}
          />
          {auth.provider === 'auth0' && auth.login ? (
            <Button
              variant="primary"
              size="lg"
              className="w-full"
              disabled={!ageOk || !oauthConsent}
              icon={<LogIn className="size-4" strokeWidth={1.5} />}
              onClick={() => auth.login?.()}
            >
              Continue with Auth0
            </Button>
          ) : ageOk && oauthConsent ? (
            <a
              href="/api/auth/login?age_verified=1"
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#c81e1e] px-5 text-sm font-medium text-white transition-colors duration-150 hover:bg-[#b01a1a] dark:bg-[#ededed] dark:text-[#141415] dark:hover:bg-white"
            >
              <LogIn className="size-4" strokeWidth={1.5} /> Continue with Google
            </a>
          ) : (
            <Button variant="primary" size="lg" className="w-full" disabled icon={<LogIn className="size-4" strokeWidth={1.5} />}>
              Continue with Google
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-black/[0.08] bg-[#fafafa] p-3.5 dark:border-white/[0.08] dark:bg-[#141415]">
            <div className="flex items-center gap-3">
              {auth.user.picture && hasExternalMediaConsent() ? (
                <img src={auth.user.picture} alt="" className="size-9 rounded-full" referrerPolicy="no-referrer" />
              ) : (
                <div className="flex size-9 items-center justify-center rounded-full bg-[#f4f4f5] dark:bg-[#232325]">
                  <User className="size-4 text-[#737373]" strokeWidth={1.5} />
                </div>
              )}
              <div>
                <div className="text-sm font-medium text-[#171717] dark:text-[#ededed]">{auth.user.name}</div>
                <div className="text-xs text-[#737373] dark:text-[#85858b]">{auth.user.email}</div>
              </div>
            </div>
            <Button variant="secondary" size="sm" icon={<LogOut className="size-4" strokeWidth={1.5} />} onClick={signOut}>
              Sign out
            </Button>
          </div>

          <section className="space-y-3">
            <h3 className="flex items-center gap-2 text-sm font-medium text-[#171717] dark:text-[#ededed]">
              <FolderOpen className="size-4 text-[#737373] dark:text-[#85858b]" strokeWidth={1.5} /> Saved projects ({projects.length})
            </h3>
            <form onSubmit={onSave} className="flex gap-2">
              <input
                className={inputCls}
                placeholder="Project name"
                value={projName}
                onChange={(e) => setProjName(e.target.value)}
              />
              <Button type="submit" variant="primary" loading={saving} disabled={!projName.trim() || !videos.some((v) => v.source === 'youtube')} icon={<Save className="size-4" strokeWidth={1.5} />}>
                Save
              </Button>
            </form>
            {projects.length === 0 ? (
              <p className="text-xs text-[#737373] dark:text-[#85858b]">No saved projects</p>
            ) : (
              <ul className="divide-y divide-black/[0.08] rounded-xl border border-black/[0.08] dark:divide-white/[0.08] dark:border-white/[0.08]">
                {projects.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
                    <div>
                      <div className="font-medium text-[#171717] dark:text-[#ededed]">{p.name}</div>
                      <div className="font-mono text-xs tabular-nums text-[#737373] dark:text-[#85858b]">
                        {p.videoIds.length} video{p.videoIds.length === 1 ? '' : 's'} · {fmtDate(p.updatedAt, false)}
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
                        <Trash className="size-4 text-[#737373]" strokeWidth={1.5} />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="space-y-2">
            <h3 className="flex items-center gap-2 text-sm font-medium text-[#171717] dark:text-[#ededed]">
              <ClockFading className="size-4 text-[#737373] dark:text-[#85858b]" strokeWidth={1.5} /> Synced draw history ({remoteHistory.length})
            </h3>
            {remoteHistory.length === 0 ? (
              <p className="text-xs text-[#737373] dark:text-[#85858b]">Draws run while signed in appear here</p>
            ) : (
              <ul className="max-h-56 divide-y divide-black/[0.08] overflow-y-auto rounded-xl border border-black/[0.08] dark:divide-white/[0.08] dark:border-white/[0.08]">
                {remoteHistory.map((h) => (
                  <li key={h.drawId} className="flex flex-wrap items-center justify-between gap-2 p-3 text-xs">
                    <div>
                      <div className="font-mono font-medium tabular-nums text-[#171717] dark:text-[#ededed]">{fmtDate(h.timestamp)}</div>
                      <div className="mt-1 flex flex-wrap gap-2 font-mono tabular-nums text-[#737373] dark:text-[#85858b]">
                        <Badge tone="green">{h.winners.length} winner{h.winners.length === 1 ? '' : 's'}</Badge>
                        <span>Pool {h.eligiblePoolSize}</span>
                        <span>{h.sources.length} video{h.sources.length === 1 ? '' : 's'}</span>
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      icon={<Download className="size-4" strokeWidth={1.5} />}
                      onClick={() => download(`audit-${h.drawId.slice(0, 8)}-${stamp()}.json`, JSON.stringify(h, null, 2), 'application/json')}
                    >
                      JSON
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="border-t border-black/[0.08] pt-4 dark:border-white/[0.08]">
            {!confirmDelete ? (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs text-[#737373] dark:text-[#85858b]">Delete all saved projects, draw history, and synced settings from the server</div>
                <Button size="sm" variant="danger" icon={<Trash className="size-4" strokeWidth={1.5} />} onClick={() => setConfirmDelete(true)}>
                  Delete my data
                </Button>
              </div>
            ) : (
              <Alert tone="error" title="Delete server data?">
                <p className="mt-1">Permanently deletes your saved projects, draw history, and synced settings. Your local API key is untouched.</p>
                <div className="mt-3 flex gap-2">
                  <Button size="sm" onClick={() => setConfirmDelete(false)}>
                    Cancel
                  </Button>
                  <Button size="sm" variant="primary" loading={deleting} onClick={onDeleteAll}>
                    Delete data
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
