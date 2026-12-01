import { useState } from 'react';
import { FileBraces, Heart, ShieldCheck, Trash } from 'lucide-react';
import { useStore } from '../store';
import { Button, Checkbox, Modal } from './ui';
import { PAYPAL_LABEL, PAYPAL_URL, TipModal } from './SupportTip';
import { hasExternalMediaConsent, setExternalMediaConsent } from '../lib/compliance';

export function Footer() {
  const clearData = useStore((s) => s.clearData);
  const hasData = useStore((s) => s.entries.length > 0 || s.videos.length > 0);
  const toast = useStore((s) => s.toast);
  const [privacy, setPrivacy] = useState(false);
  const [dmca, setDmca] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [tipOpen, setTipOpen] = useState(false);
  const [externalMedia, setExternalMedia] = useState(() => hasExternalMediaConsent());

  const toggleMedia = (on: boolean) => {
    setExternalMediaConsent(on);
    setExternalMedia(on);
  };

  return (
    <footer className="border-t border-black/[0.08] bg-white py-6 text-xs text-[#737373] dark:border-white/[0.08] dark:bg-[#19191b] dark:text-[#85858b]">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-4 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <div className="space-y-1 leading-5">
          <p>
            Comment data provided by YouTube via the YouTube Data API. Not affiliated with or endorsed by YouTube or Google. Intended for users age 13 and older.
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
          <Button
            size="sm"
            variant="ghost"
            icon={<ShieldCheck className="size-4 text-[#737373] dark:text-[#85858b]" strokeWidth={1.5} />}
            onClick={() => {
              setExternalMedia(hasExternalMediaConsent());
              setPrivacy(true);
            }}
          >
            Privacy
          </Button>
          <Button size="sm" variant="ghost" icon={<FileBraces className="size-4 text-[#737373] dark:text-[#85858b]" strokeWidth={1.5} />} onClick={() => setDmca(true)}>
            Copyright / DMCA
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

      <Modal open={privacy} onClose={() => setPrivacy(false)} title="Privacy policy & data handling" wide>
        <div className="space-y-4 text-sm leading-6 text-[#525252] dark:text-[#a1a1a6]">
          <div>
            <div className="font-medium text-[#171717] dark:text-[#ededed]">Children&apos;s privacy (COPPA — 13+ only)</div>
            <p className="mt-0.5 text-[13px]">
              This service is not directed to or intended for children under 13 years of age. We do not knowingly collect, store, or process personal information from children under 13, and age verification blocks under-13 submissions on API key setup, CSV/JSON imports, and optional account sign-in. If you believe a child under 13 has submitted personal information, contact us so we can delete it promptly.
            </p>
          </div>

          <div>
            <div className="font-medium text-[#171717] dark:text-[#ededed]">Your API key &amp; loaded comments</div>
            <p className="mt-0.5 text-[13px]">
              Your YouTube Data API v3 key stays in your browser (<code className="font-mono text-xs">localStorage</code> or <code className="font-mono text-xs">sessionStorage</code>) and is sent only to <code className="font-mono text-xs">www.googleapis.com</code> after your consent. Comments and CSV/JSON imports are processed locally in your browser (cached up to 24 hours in IndexedDB) and are never uploaded to our server.
            </p>
          </div>

          <div>
            <div className="font-medium text-[#171717] dark:text-[#ededed]">Third-party network requests (GDPR)</div>
            <p className="mt-0.5 text-[13px]">
              All fonts, icons, styles, and scripts are self-hosted (<code className="font-mono text-xs">script-src &apos;self&apos;</code>, <code className="font-mono text-xs">font-src &apos;self&apos;</code>) with zero analytics, ad pixels, or session-recording tools (CIPA). External domains are contacted only after explicit user action or opt-in:
            </p>
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs">
              <li>
                <code className="font-mono">www.googleapis.com</code> — contacted only when you connect an API key and fetch YouTube videos/comments
              </li>
              <li>
                <code className="font-mono">i.ytimg.com</code> &amp; profile avatar CDNs (<code className="font-mono">lh3.googleusercontent.com</code>, <code className="font-mono">s.gravatar.com</code>, <code className="font-mono">cdn.auth0.com</code>) — blocked by default; loaded only after click-to-load opt-in below
              </li>
              <li>
                <code className="font-mono">accounts.google.com</code> / configured Auth0 domain — contacted only if you initiate optional sign-in (<code className="font-mono">openid email profile</code>)
              </li>
            </ul>
            <div className="mt-3 rounded-lg border border-black/[0.08] bg-[#fafafa] p-3 dark:border-white/[0.08] dark:bg-[#141415]">
              <Checkbox
                checked={externalMedia}
                onChange={toggleMedia}
                label="Allow loading external video thumbnails and profile avatars"
              />
            </div>
          </div>

          <div>
            <div className="font-medium text-[#171717] dark:text-[#ededed]">Account deletion &amp; revocation</div>
            <p className="mt-0.5 text-[13px]">
              Signed-in users can delete all server-synced project names, draw audit logs, and settings anytime from the Account menu (Delete my data) and revoke Google OAuth permissions at{' '}
              <a className="underline underline-offset-2 text-[#171717] dark:text-[#ededed]" href="https://myaccount.google.com/permissions" target="_blank" rel="noopener noreferrer">
                myaccount.google.com/permissions
              </a>
              .
            </p>
          </div>
        </div>
      </Modal>

      <Modal open={dmca} onClose={() => setDmca(false)} title="Copyright & DMCA takedown policy" wide>
        <div className="space-y-4 text-sm leading-6 text-[#525252] dark:text-[#a1a1a6]">
          <p className="text-[13px]">
            YouTube Comment Picker does not host public user-generated content galleries. Imported CSV/JSON files and fetched YouTube comments remain locally inside the user&apos;s own browser session. If optional cloud sync is enabled on a deployment, only project titles, YouTube video IDs, and winner audit metadata are stored privately per user account.
          </p>

          <div>
            <div className="font-medium text-[#171717] dark:text-[#ededed]">Reporting copyright infringement (17 U.S.C. § 512)</div>
            <p className="mt-0.5 text-[13px]">
              If you believe any material stored or referenced on this service infringes your copyright, send a written DMCA notice to the designated Copyright Agent listed by the site operator (including: identification of the copyrighted work, identification/location of the allegedly infringing material, your contact details, a good-faith belief statement, a statement under penalty of perjury of accuracy and authority, and your physical or electronic signature).
            </p>
          </div>

          <div>
            <div className="font-medium text-[#171717] dark:text-[#ededed]">Takedown &amp; repeat-infringer policy</div>
            <p className="mt-0.5 text-[13px]">
              Upon receipt of a valid DMCA notice, we expeditiously remove or disable access to any infringing synced data and notify the affected account holder. Accounts subject to repeat valid infringement notices are permanently terminated and blocked from server storage.
            </p>
          </div>

          {hasData && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-black/[0.08] bg-[#fafafa] p-3 text-xs dark:border-white/[0.08] dark:bg-[#141415]">
              <span>Remove all locally imported or fetched comment data from this browser now:</span>
              <Button
                size="sm"
                variant="danger"
                icon={<Trash className="size-3.5" strokeWidth={1.5} />}
                onClick={() => {
                  clearData();
                  setDmca(false);
                  toast('success', 'Removed all loaded content from this browser');
                }}
              >
                Remove local content
              </Button>
            </div>
          )}
        </div>
      </Modal>

      <TipModal open={tipOpen} onClose={() => setTipOpen(false)} />
    </footer>
  );
}
