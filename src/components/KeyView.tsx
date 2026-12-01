import { useState } from 'react';
import {
  CircleCheck,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  RefreshCw,
  Trash,
} from 'lucide-react';
import { useStore } from '../store';
import { looksLikeApiKey, maskKey, type KeyPersistence } from '../lib/keyStorage';
import { DAILY_QUOTA_DEFAULT, msUntilPacificMidnight } from '../lib/quota';
import { cx, fmtHm, fmtNum } from '../lib/format';
import { Alert, Badge, Button, Card, Checkbox, HelpTip, inputCls } from './ui';
import { PromoGamesShowcase } from './PromoGames';
import { SupportTipBanner } from './SupportTip';
import { AgeGateInline } from './AgeGate';
import { ApiKeyTutorial } from './ApiKeyTutorial';
import { hasExternalMediaConsent, isAgeVerified13Plus, setExternalMediaConsent } from '../lib/compliance';

function StatusBadge() {
  const status = useStore((s) => s.keyStatus);
  switch (status) {
    case 'valid':
      return <Badge tone="green">Alive · Connected</Badge>;
    case 'invalid':
      return <Badge tone="red">Dead · Invalid key</Badge>;
    case 'quota':
      return <Badge tone="amber">Alive · Quota reached</Badge>;
    case 'error':
      return <Badge tone="red">Needs attention</Badge>;
    case 'testing':
      return <Badge>Checking status…</Badge>;
    case 'untested':
      return <Badge>Saved · Unchecked</Badge>;
    default:
      return null;
  }
}

function KeyForm({ onDone }: { onDone?: () => void }) {
  const saveKey = useStore((s) => s.saveKey);
  const status = useStore((s) => s.keyStatus);
  const current = useStore((s) => s.keyPersistence);
  const setView = useStore((s) => s.setView);
  const [value, setValue] = useState('');
  const [show, setShow] = useState(false);
  const [persistence, setPersistence] = useState<KeyPersistence>(current);
  const [ageOk, setAgeOk] = useState(() => isAgeVerified13Plus());
  const [apiConsent, setApiConsent] = useState(true);
  const trimmed = value.trim();
  const shapeOk = looksLikeApiKey(trimmed);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trimmed || !ageOk || !apiConsent) return;
    const ok = await saveKey(trimmed, persistence);
    setValue('');
    if (ok) {
      if (onDone) onDone();
      else setView('videos');
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4" autoComplete="off">
      <AgeGateInline onVerified={() => setAgeOk(true)} />

      <div>
        <label htmlFor="apikey" className="mb-1.5 block text-xs font-normal text-[#525252] dark:text-[#a1a1a6]">
          YouTube Data API v3 key
          <HelpTip text="A 39-character key starting with AIza from Google Cloud Console. Follow the three steps below if you need to create one." />
        </label>
        <div className="relative">
          <input
            id="apikey"
            name="ycp-api-key"
            type={show ? 'text' : 'password'}
            className={cx(inputCls, 'pr-10 font-mono')}
            placeholder="AIzaSy…"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            autoComplete="off"
            data-1p-ignore
            data-lpignore="true"
          />
          <button
            type="button"
            className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-[#737373] transition-colors duration-150 hover:text-[#171717] dark:text-[#85858b] dark:hover:text-[#ededed]"
            onClick={() => setShow((s) => !s)}
            aria-label={show ? 'Hide key' : 'Show key'}
          >
            {show ? <EyeOff className="size-4" strokeWidth={1.5} /> : <Eye className="size-4" strokeWidth={1.5} />}
          </button>
        </div>
        {trimmed && !shapeOk && (
          <p className="mt-1.5 text-xs text-amber-700 dark:text-amber-300">
            Google API keys are typically 39 characters starting with AIza — check that the full string was copied
          </p>
        )}
      </div>

      <fieldset>
        <legend className="mb-2 text-xs font-normal text-[#525252] dark:text-[#a1a1a6]">Where to keep this key</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {(
            [
              ['device', 'Remember on this device', 'Saved in localStorage in this browser so it stays ready next time', true],
              ['session', 'This tab session only', 'Kept in sessionStorage so refreshes work, cleared when you close this tab', false],
            ] as const
          ).map(([v, title, desc, isDefault]) => (
            <label
              key={v}
              className={cx(
                'cursor-pointer rounded-lg border p-3.5 text-sm transition-colors duration-150',
                persistence === v
                  ? 'border-[#171717] bg-[#f4f4f5] dark:border-[#ededed] dark:bg-[#232325]'
                  : 'border-black/[0.08] hover:bg-[#f4f4f5]/50 dark:border-white/[0.08] dark:hover:bg-[#232325]/50',
              )}
            >
              <input type="radio" className="sr-only" name="persistence" checked={persistence === v} onChange={() => setPersistence(v)} />
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-[#171717] dark:text-[#ededed]">{title}</span>
                {isDefault && <Badge tone="green">Default</Badge>}
              </div>
              <div className="mt-1 text-xs leading-5 text-[#525252] dark:text-[#a1a1a6]">{desc}</div>
            </label>
          ))}
        </div>
        {persistence === 'device' && (
          <Alert tone="warn" className="mt-3" title="Personal devices only">
            Avoid saving your key on a shared computer. Restricting the key to this website in Step 4 prevents misuse elsewhere.
          </Alert>
        )}
      </fieldset>

      <Checkbox
        checked={apiConsent}
        onChange={setApiConsent}
        label="I consent to my browser connecting directly to Google's YouTube Data API (www.googleapis.com) to verify this key and load video comments."
      />

      <div className="flex flex-wrap gap-2 pt-1">
        <Button type="submit" variant="primary" size="lg" disabled={!trimmed || !ageOk || !apiConsent} loading={status === 'testing'} icon={<KeyRound className="size-4" strokeWidth={1.5} />}>
          Verify &amp; connect key
        </Button>
        {onDone && (
          <Button variant="ghost" size="lg" onClick={onDone}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}

export function KeyView() {
  const apiKey = useStore((s) => s.apiKey);
  const persistence = useStore((s) => s.keyPersistence);
  const status = useStore((s) => s.keyStatus);
  const message = useStore((s) => s.keyMessage);
  const keyCheckedAt = useStore((s) => s.keyCheckedAt);
  const testKey = useStore((s) => s.testKey);
  const removeKey = useStore((s) => s.removeKey);
  const setView = useStore((s) => s.setView);
  const units = useStore((s) => s.quota.units);
  const [replacing, setReplacing] = useState(false);
  const [externalMedia, setExternalMedia] = useState(() => hasExternalMediaConsent());

  const toggleExternalMedia = (on: boolean) => {
    setExternalMediaConsent(on);
    setExternalMedia(on);
  };
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] leading-[1.15] font-medium text-[#171717] sm:text-[32px] dark:text-[#ededed]">Settings</h1>
          <p className="mt-1 text-sm text-[#525252] dark:text-[#a1a1a6]">Manage your YouTube Data API v3 key, storage preference, and daily quota</p>
        </div>
        <Button variant="secondary" onClick={() => setView('videos')}>
          Go to videos
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-6">
          <Card
            title={apiKey ? 'YouTube API key' : 'Connect your YouTube API key'}
            actions={apiKey ? <StatusBadge /> : <Badge>Free · 2 min setup</Badge>}
            subtitle={
              apiKey
                ? persistence === 'device'
                  ? 'Remembered in this browser'
                  : 'Stored for this tab session'
                : 'Uses your own Google Cloud quota so comments load directly from YouTube'
            }
          >
            {apiKey && !replacing ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-black/[0.08] bg-[#f4f4f5] px-3.5 py-2.5 dark:border-white/[0.08] dark:bg-[#232325]">
                  <div className="flex items-center gap-3">
                    <Lock className="size-4 text-[#737373] dark:text-[#85858b]" strokeWidth={1.5} />
                    <code className="font-mono text-sm text-[#171717] dark:text-[#ededed]">{maskKey(apiKey)}</code>
                  </div>
                  <div className="flex items-center gap-2 font-mono text-xs tabular-nums">
                    <span
                      className={cx(
                        'size-2 rounded-full',
                        status === 'valid'
                          ? 'bg-[#16a34a] dark:bg-[#4cc38a]'
                          : status === 'quota' || status === 'testing'
                            ? 'bg-amber-500'
                            : status === 'invalid' || status === 'error'
                              ? 'bg-[#dc2626] dark:bg-[#e5484d]'
                              : 'bg-[#737373] dark:bg-[#85858b]',
                      )}
                    />
                    <span className="text-[#525252] dark:text-[#a1a1a6]">
                      {status === 'valid'
                        ? 'Alive'
                        : status === 'testing'
                          ? 'Checking…'
                          : status === 'quota'
                            ? 'Quota reached'
                            : status === 'invalid' || status === 'error'
                              ? 'Inactive'
                              : 'Unchecked'}
                      {keyCheckedAt
                        ? ` · checked ${new Date(keyCheckedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`
                        : ''}
                    </span>
                  </div>
                </div>
                {message && (
                  <Alert tone={status === 'valid' ? 'success' : status === 'quota' ? 'warn' : status === 'testing' ? 'info' : 'error'}>
                    {message}
                  </Alert>
                )}
                <div className="flex flex-wrap gap-2">
                  <Button variant="primary" onClick={() => setView('videos')}>
                    Continue to videos
                  </Button>
                  <Button onClick={testKey} loading={status === 'testing'} icon={<RefreshCw className="size-4" strokeWidth={1.5} />}>
                    Check status
                  </Button>
                  <Button onClick={() => setReplacing(true)} icon={<KeyRound className="size-4" strokeWidth={1.5} />}>
                    Replace
                  </Button>
                  <Button variant="danger" onClick={removeKey} icon={<Trash className="size-4" strokeWidth={1.5} />}>
                    Remove
                  </Button>
                </div>
              </div>
            ) : (
              <>
                {message && status !== 'valid' && (
                  <Alert tone={status === 'quota' ? 'warn' : 'error'} className="mb-4">
                    {message}
                  </Alert>
                )}
                <KeyForm onDone={apiKey ? () => setReplacing(false) : undefined} />
              </>
            )}
          </Card>

          <Card
            title="Beginner step-by-step tutorial: Get a free Google API key"
            subtitle="Follow the visual screen mockups or watch the HyperFrames video guide"
          >
            <ApiKeyTutorial />
          </Card>
        </div>

        <aside className="space-y-6">
          <Card title="Quota allowance">
            <div className="space-y-2.5 text-[13px] leading-5 text-[#525252] dark:text-[#a1a1a6]">
              <p>Each Google Cloud project includes {fmtNum(DAILY_QUOTA_DEFAULT)} units per day — roughly 1,000,000 fetched comments.</p>
              <p>Resets at midnight Pacific Time ({fmtHm(msUntilPacificMidnight())} from now).</p>
              <div className="mt-3 flex items-center justify-between rounded-lg bg-[#f4f4f5] px-3 py-2 text-xs dark:bg-[#232325]">
                <span>Used today</span>
                <span className="font-mono font-medium tabular-nums text-[#171717] dark:text-[#ededed]">
                  {fmtNum(units)} / {fmtNum(DAILY_QUOTA_DEFAULT)}
                </span>
              </div>
            </div>
          </Card>

          <Card title="Privacy & security">
            <ul className="space-y-2.5 text-[13px] leading-5 text-[#525252] dark:text-[#a1a1a6]">
              {[
                'Sent only to googleapis.com in a request header, never in URLs',
                'Never sent to this site’s server or synced to your account',
                'Excluded from exports, audit logs, and error reports',
                'Protected by a strict Content Security Policy with zero third-party scripts',
              ].map((t) => (
                <li key={t} className="flex gap-2.5">
                  <CircleCheck className="mt-0.5 size-4 shrink-0 text-[#737373] dark:text-[#85858b]" strokeWidth={1.5} />
                  <span>{t}</span>
                </li>
              ))}
            </ul>
            <div className="mt-4 border-t border-black/[0.08] pt-3.5 dark:border-white/[0.08]">
              <Checkbox
                checked={externalMedia}
                onChange={toggleExternalMedia}
                label="Load external thumbnails & profile images (i.ytimg.com, Google/Auth0 avatars)"
              />
              <p className="mt-1 pl-6 text-xs text-[#737373] dark:text-[#85858b]">
                Off by default for GDPR privacy so external image CDNs never receive your IP address unless you opt in.
              </p>
            </div>
          </Card>

          <PromoGamesShowcase compact />
        </aside>
      </div>

      <SupportTipBanner />
    </div>
  );
}
