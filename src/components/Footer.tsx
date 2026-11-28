import { useState } from 'react';
import { ShieldCheck, Trash } from 'lucide-react';
import { useStore } from '../store';
import { Button, Modal } from './ui';

export function Footer() {
  const clearData = useStore((s) => s.clearData);
  const hasData = useStore((s) => s.entries.length > 0 || s.videos.length > 0);
  const toast = useStore((s) => s.toast);
  const [privacy, setPrivacy] = useState(false);
  const [confirm, setConfirm] = useState(false);

  return (
    <footer className="border-t border-zinc-200 bg-white py-6 text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="space-y-1">
          <p>
            Comment data provided by <b>YouTube</b> via the YouTube Data API. This app is not affiliated with or endorsed by YouTube or Google.
          </p>
          <p>
            By using it you agree to the{' '}
            <a className="underline hover:text-zinc-800 dark:hover:text-zinc-200" href="https://www.youtube.com/t/terms" target="_blank" rel="noopener noreferrer">
              YouTube Terms of Service
            </a>{' '}
            and the{' '}
            <a className="underline hover:text-zinc-800 dark:hover:text-zinc-200" href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">
              Google Privacy Policy
            </a>
            .
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="ghost" icon={<ShieldCheck className="size-4" />} onClick={() => setPrivacy(true)}>
            Privacy &amp; data
          </Button>
          <Button size="sm" variant="danger" icon={<Trash className="size-4" />} onClick={() => setConfirm(true)} disabled={!hasData}>
            Clear loaded data
          </Button>
        </div>
      </div>

      <Modal
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Clear all loaded data?"
        footer={
          <>
            <Button onClick={() => setConfirm(false)}>Cancel</Button>
            <Button
              variant="primary"
              onClick={() => {
                clearData();
                setConfirm(false);
                toast('success', 'All fetched comments, draws and filters were cleared from this browser.');
              }}
            >
              Clear data
            </Button>
          </>
        }
      >
        <p className="text-sm">Removes all fetched/imported comments, the current draw and the session history from memory. Your API key and settings are kept (remove the key on the API key page).</p>
      </Modal>

      <Modal open={privacy} onClose={() => setPrivacy(false)} title="Privacy & data handling">
        <div className="space-y-3 text-sm text-zinc-700 dark:text-zinc-300">
          <p>
            <b>Your API key</b> stays in your browser. It is sent only to <code>www.googleapis.com</code>, in a request header (never in a URL). It is never sent to this site's server, never synced
            when you sign in, and never included in exports, audit logs, share links or error messages. “This session only” keeps it in memory; “Remember on this device” stores it in this browser's
            localStorage.
          </p>
          <p>
            <b>Comments</b> are fetched directly from YouTube into your browser's memory and are not stored long-term. They disappear when you close the tab or press “Clear loaded data”. Exports you
            download are your responsibility under the YouTube Terms of Service.
          </p>
          <p>
            <b>Optional sign-in</b> uses Google with the <code>openid email profile</code> scopes only (no YouTube access). It stores saved projects (video IDs, filters), draw audit logs and settings.
            You can delete all of it any time from the account menu.
          </p>
          <p>
            <b>Security:</b> the app ships a strict Content Security Policy and loads no third-party scripts, analytics or trackers.
          </p>
          <p>
            Revoke Google access any time at{' '}
            <a className="underline" href="https://myaccount.google.com/permissions" target="_blank" rel="noopener noreferrer">
              myaccount.google.com/permissions
            </a>
            .
          </p>
        </div>
      </Modal>
    </footer>
  );
}
