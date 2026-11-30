import { useState } from 'react';
import { Heart, ShieldCheck, Trash } from 'lucide-react';
import { useStore } from '../store';
import { Button, Modal } from './ui';
import { PAYPAL_LABEL, PAYPAL_URL, TipModal } from './SupportTip';

export function Footer() {
  const clearData = useStore((s) => s.clearData);
  const hasData = useStore((s) => s.entries.length > 0 || s.videos.length > 0);
  const toast = useStore((s) => s.toast);
  const [privacy, setPrivacy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [tipOpen, setTipOpen] = useState(false);

  return (
    <footer className="border-t border-black/[0.08] bg-white py-6 text-xs text-[#737373] dark:border-white/[0.08] dark:bg-[#19191b] dark:text-[#85858b]">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-4 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <div className="space-y-1 leading-5">
          <p>
            Comment data provided by YouTube via the YouTube Data API. Not affiliated with or endorsed by YouTube or Google.
          </p>
          <p>
            Subject to the{' '}
            <a className="underline underline-offset-2 hover:text-[#171717] dark:hover:text-[#ededed]" href="https://www.youtube.com/t/terms" target="_blank" rel="noopener noreferrer">
              YouTube Terms of Service
            </a>{' '}
            and{' '}
            <a className="underline underline-offset-2 hover:text-[#171717] dark:hover:text-[#ededed]" href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">
              Google Privacy Policy
            </a>
            . More games:{' '}
            <a className="underline underline-offset-2 hover:text-[#171717] dark:hover:text-[#ededed]" href="https://wheel.chiprojects.com/" target="_blank" rel="noopener noreferrer">
              Prize Wheel
            </a>
            {' · '}
            <a className="underline underline-offset-2 hover:text-[#171717] dark:hover:text-[#ededed]" href="https://ducks.chiprojects.com/" target="_blank" rel="noopener noreferrer">
              Duck Race
            </a>
            {' · Tip: '}
            <a className="underline underline-offset-2 hover:text-[#171717] dark:hover:text-[#ededed]" href={PAYPAL_URL} target="_blank" rel="noopener noreferrer">
              {PAYPAL_LABEL}
            </a>
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="ghost" icon={<Heart className="size-4 text-[#737373] dark:text-[#85858b]" strokeWidth={1.5} />} onClick={() => setTipOpen(true)}>
            Tip
          </Button>
          <Button size="sm" variant="ghost" icon={<ShieldCheck className="size-4 text-[#737373] dark:text-[#85858b]" strokeWidth={1.5} />} onClick={() => setPrivacy(true)}>
            Privacy
          </Button>
          <Button size="sm" variant="danger" icon={<Trash className="size-4" strokeWidth={1.5} />} onClick={() => setConfirm(true)} disabled={!hasData}>
            Clear loaded data
          </Button>
        </div>
      </div>

      <Modal
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Clear loaded data"
        footer={
          <>
            <Button onClick={() => setConfirm(false)}>Cancel</Button>
            <Button
              variant="primary"
              onClick={() => {
                clearData();
                setConfirm(false);
                toast('success', 'Cleared loaded comments, draws, and filters');
              }}
            >
              Clear data
            </Button>
          </>
        }
      >
        <p className="text-sm text-[#525252] dark:text-[#a1a1a6]">
          Removes all fetched or imported comments, the active draw, and session history from this browser. Your API key and settings stay intact.
        </p>
      </Modal>

      <Modal open={privacy} onClose={() => setPrivacy(false)} title="Privacy & data handling">
        <div className="space-y-3 text-sm leading-6 text-[#525252] dark:text-[#a1a1a6]">
          <p>
            <span className="font-medium text-[#171717] dark:text-[#ededed]">Your API key</span> stays in your browser and is sent only to <code className="font-mono text-xs">www.googleapis.com</code> in a request header. It is never sent to this server, synced on sign-in, or included in exports or audit logs.
          </p>
          <p>
            <span className="font-medium text-[#171717] dark:text-[#ededed]">Comments</span> are fetched directly from YouTube into your browser, cached locally for up to 24 hours so refreshes keep your workspace, and never stored on our server.
          </p>
          <p>
            <span className="font-medium text-[#171717] dark:text-[#ededed]">Optional sign-in</span> requests <code className="font-mono text-xs">openid email profile</code> only (no YouTube scopes) to sync saved projects, draw audit logs, and settings.
          </p>
          <p>
            Revoke Google access anytime at{' '}
            <a className="underline underline-offset-2 text-[#171717] dark:text-[#ededed]" href="https://myaccount.google.com/permissions" target="_blank" rel="noopener noreferrer">
              myaccount.google.com/permissions
            </a>
            .
          </p>
        </div>
      </Modal>

      <TipModal open={tipOpen} onClose={() => setTipOpen(false)} />
    </footer>
  );
}
