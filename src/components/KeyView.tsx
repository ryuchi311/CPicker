import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  CircleCheck,
  Copy,
  Database,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Play,
  RefreshCw,
  ThumbsUp,
  Trash,
  Upload,
} from 'lucide-react';
import { useStore } from '../store';
import { looksLikeApiKey, maskKey, type KeyPersistence } from '../lib/keyStorage';
import { DAILY_QUOTA_DEFAULT, msUntilPacificMidnight } from '../lib/quota';
import { cx, fmtHm, fmtNum } from '../lib/format';
import { Alert, Badge, Button, Card, HelpTip, inputCls } from './ui';
import { ImportDialog } from './ImportDialog';
import { PromoGamesShowcase } from './PromoGames';
import { SupportTipBanner } from './SupportTip';

function StatusBadge() {
  const status = useStore((s) => s.keyStatus);
  switch (status) {
    case 'valid':
      return <Badge tone="green">Connected</Badge>;
    case 'invalid':
      return <Badge tone="red">Invalid key</Badge>;
    case 'quota':
      return <Badge tone="amber">Quota reached</Badge>;
    case 'error':
      return <Badge tone="red">Needs attention</Badge>;
    case 'testing':
      return <Badge>Checking…</Badge>;
    case 'untested':
      return <Badge>Saved</Badge>;
    default:
      return null;
  }
}

/** Real product preview built in code: shows the eligible pool + signature perforated winner ticket */
function HeroTicketPreview() {
  return (
    <div className="rounded-2xl border border-black/[0.08] bg-[#f4f4f5] p-4 sm:p-5 dark:border-white/[0.08] dark:bg-[#0f0f10]">
      <div className="flex items-center justify-between border-b border-black/[0.08] pb-3 text-xs text-[#525252] dark:border-white/[0.08] dark:text-[#a1a1a6]">
        <span className="truncate font-medium text-[#171717] dark:text-[#ededed]">Studio Desk Tour + Autumn Giveaway</span>
        <span className="font-mono tabular-nums text-[#737373] dark:text-[#85858b]">412 / 600 eligible</span>
      </div>

      {/* Signature Moment: Perforated Raffle Winner Ticket */}
      <div className="mt-4 flex overflow-hidden rounded-xl border border-black/[0.08] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.05)] dark:border-white/[0.08] dark:bg-[#19191b] dark:shadow-none">
        <div className="ticket-perf flex w-20 shrink-0 flex-col items-center justify-center bg-[#fafafa] px-3 py-4 text-center dark:bg-[#141415]">
          <span className="font-mono text-xs text-[#737373] dark:text-[#85858b]">Ticket</span>
          <span className="mt-1 font-mono text-xl font-medium tabular-nums text-[#c81e1e] dark:text-[#e5484d]">#001</span>
          <span className="mt-1 font-mono text-[11px] text-[#16a34a] dark:text-[#4cc38a]">Verified</span>
        </div>
        <div className="min-w-0 flex-1 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-sm font-medium text-[#171717] dark:text-[#ededed]">@MellowOtter418</span>
            <span className="inline-flex items-center gap-1 font-mono text-xs tabular-nums text-[#737373] dark:text-[#85858b]">
              <ThumbsUp className="size-3.5" strokeWidth={1.5} /> 47
            </span>
          </div>
          <p className="mt-1.5 text-[13px] leading-5 text-[#525252] dark:text-[#a1a1a6]">
            Entering the studio giveaway — the cable tray tip at 04:18 cleaned up my whole desk setup.
          </p>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-[#737373] dark:text-[#85858b]">
            <span>1 entry per channel · owner excluded</span>
            <span>sha256: 9f4c…e81a</span>
          </div>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between px-1 font-mono text-[11px] text-[#737373] dark:text-[#85858b]">
        <span>6 draw stages · Slot, Wheel, Cards, Capsule, Race, Cipher</span>
        <span>crypto.getRandomValues</span>
      </div>
    </div>
  );
}

function KeyForm({ onDone }: { onDone?: () => void }) {
  const saveKey = useStore((s) => s.saveKey);
  const status = useStore((s) => s.keyStatus);
  const current = useStore((s) => s.keyPersistence);
  const setView = useStore((s) => s.setView);
  const [value, setValue] = useState('');
  const [show, setShow] = useState(false);
  const [persistence, setPersistence] = useState<KeyPersistence>(current);
  const trimmed = value.trim();
  const shapeOk = looksLikeApiKey(trimmed);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trimmed) return;
    const ok = await saveKey(trimmed, persistence);
    setValue('');
    if (ok) {
      if (onDone) onDone();
      else setView('videos');
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4" autoComplete="off">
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
              ['session', 'This tab session only', 'Kept in sessionStorage so refreshes work, cleared when you close this tab'],
              ['device', 'Remember on this device', 'Saved in localStorage in this browser so it stays ready next time'],
            ] as const
          ).map(([v, title, desc]) => (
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
              <div className="font-medium text-[#171717] dark:text-[#ededed]">{title}</div>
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

      <div className="flex flex-wrap gap-2 pt-1">
        <Button type="submit" variant="primary" size="lg" disabled={!trimmed} loading={status === 'testing'} icon={<KeyRound className="size-4" strokeWidth={1.5} />}>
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

function BeginnerGuide() {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const referrer = `${origin}/*`;
  const toast = useStore((s) => s.toast);
  const [showOptional, setShowOptional] = useState(false);

  const linkBtn = (href: string, text: string) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 font-medium text-[#171717] underline decoration-black/25 underline-offset-2 transition-colors duration-150 hover:decoration-[#c81e1e] dark:text-[#ededed] dark:decoration-white/25 dark:hover:decoration-[#e5484d]"
    >
      {text}
      <ExternalLink className="size-3.5 text-[#737373] dark:text-[#85858b]" strokeWidth={1.5} />
    </a>
  );

  return (
    <div className="space-y-4">
      <p className="text-[13px] leading-5 text-[#525252] dark:text-[#a1a1a6]">
        Google provides a free daily allowance of 10,000 units per project with no credit card required. You only set this up once.
      </p>

      <ol className="space-y-3">
        <li className="flex gap-3">
          <span className="flex size-6 shrink-0 items-center justify-center rounded-[6px] bg-[#f4f4f5] font-mono text-xs tabular-nums text-[#525252] dark:bg-[#232325] dark:text-[#a1a1a6]">
            1
          </span>
          <div className="space-y-0.5 text-sm">
            <div className="font-medium text-[#171717] dark:text-[#ededed]">Create a Google Cloud project</div>
            <p className="text-[13px] leading-5 text-[#525252] dark:text-[#a1a1a6]">
              Open {linkBtn('https://console.cloud.google.com/projectcreate', 'New Project')}, enter a name such as <span className="font-medium">Giveaway</span>, and click Create.
            </p>
          </div>
        </li>

        <li className="flex gap-3">
          <span className="flex size-6 shrink-0 items-center justify-center rounded-[6px] bg-[#f4f4f5] font-mono text-xs tabular-nums text-[#525252] dark:bg-[#232325] dark:text-[#a1a1a6]">
            2
          </span>
          <div className="space-y-0.5 text-sm">
            <div className="font-medium text-[#171717] dark:text-[#ededed]">Enable YouTube Data API v3</div>
            <p className="text-[13px] leading-5 text-[#525252] dark:text-[#a1a1a6]">
              Open {linkBtn('https://console.cloud.google.com/apis/library/youtube.googleapis.com', 'YouTube Data API v3')} and click Enable.
            </p>
          </div>
        </li>

        <li className="flex gap-3">
          <span className="flex size-6 shrink-0 items-center justify-center rounded-[6px] bg-[#f4f4f5] font-mono text-xs tabular-nums text-[#525252] dark:bg-[#232325] dark:text-[#a1a1a6]">
            3
          </span>
          <div className="space-y-0.5 text-sm">
            <div className="font-medium text-[#171717] dark:text-[#ededed]">Create and paste your API key</div>
            <p className="text-[13px] leading-5 text-[#525252] dark:text-[#a1a1a6]">
              Open {linkBtn('https://console.cloud.google.com/apis/credentials', 'Credentials')}, choose Create Credentials → API key, and paste the <code className="font-mono text-xs">AIza…</code> string above.
            </p>
          </div>
        </li>
      </ol>

      <div className="border-t border-black/[0.08] pt-3 dark:border-white/[0.08]">
        <button
          type="button"
          onClick={() => setShowOptional((s) => !s)}
          className="flex w-full items-center justify-between text-left text-xs font-medium text-[#525252] transition-colors duration-150 hover:text-[#171717] dark:text-[#a1a1a6] dark:hover:text-[#ededed]"
        >
          <span>Step 4 (optional): Restrict key to this website</span>
          {showOptional ? <ChevronUp className="size-4" strokeWidth={1.5} /> : <ChevronDown className="size-4" strokeWidth={1.5} />}
        </button>
        {showOptional && (
          <div className="mt-3 space-y-2 rounded-lg bg-[#f4f4f5] p-3.5 text-xs leading-5 text-[#525252] dark:bg-[#232325] dark:text-[#a1a1a6]">
            <p>In Credentials, open your key, choose Websites under Application restrictions, and add:</p>
            <div className="flex items-center gap-2">
              <code className="rounded-[6px] border border-black/[0.08] bg-white px-2.5 py-1 font-mono text-xs text-[#171717] dark:border-white/[0.08] dark:bg-[#141415] dark:text-[#ededed]">
                {referrer}
              </code>
              <Button
                size="sm"
                variant="secondary"
                icon={<Copy className="size-4" strokeWidth={1.5} />}
                onClick={() => navigator.clipboard?.writeText(referrer).then(() => toast('success', 'Copied website referrer'))}
              >
                Copy
              </Button>
            </div>
            <p>Under API restrictions, select Restrict key → YouTube Data API v3, then save.</p>
          </div>
        )}
      </div>
    </div>
  );
}

export function KeyView() {
  const apiKey = useStore((s) => s.apiKey);
  const persistence = useStore((s) => s.keyPersistence);
  const status = useStore((s) => s.keyStatus);
  const message = useStore((s) => s.keyMessage);
  const testKey = useStore((s) => s.testKey);
  const removeKey = useStore((s) => s.removeKey);
  const loadSample = useStore((s) => s.loadSample);
  const setView = useStore((s) => s.setView);
  const units = useStore((s) => s.quota.units);
  const [replacing, setReplacing] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  return (
    <div className="space-y-8">
      {/* Asymmetric Split Hero: calm text + two actions on left, real product ticket preview on right */}
      {!apiKey && (
        <section className="grid items-center gap-8 py-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-12 lg:py-8">
          <div>
            <h1 className="text-[36px] leading-[1.08] font-medium tracking-[-0.02em] text-[#171717] sm:text-[48px] dark:text-[#ededed]">
              Pick verifiable giveaway winners from YouTube comments
            </h1>
            <p className="mt-4 max-w-[34rem] text-[16px] leading-7 text-[#525252] dark:text-[#a1a1a6]">
              Load comments from any YouTube video or Short in your browser, filter duplicate channels or hashtags, and draw winners with a SHA-256 audit log.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Button
                variant="primary"
                size="lg"
                icon={<Play className="size-4" strokeWidth={1.5} />}
                onClick={() => {
                  loadSample();
                  setView('draw');
                }}
              >
                Try demo draw
              </Button>
              <Button variant="secondary" size="lg" icon={<Upload className="size-4" strokeWidth={1.5} />} onClick={() => setImportOpen(true)}>
                Upload CSV or JSON
              </Button>
            </div>
          </div>

          <HeroTicketPreview />
        </section>
      )}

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
                <div className="flex items-center gap-3 rounded-lg border border-black/[0.08] bg-[#f4f4f5] px-3.5 py-2.5 dark:border-white/[0.08] dark:bg-[#232325]">
                  <Lock className="size-4 text-[#737373] dark:text-[#85858b]" strokeWidth={1.5} />
                  <code className="font-mono text-sm text-[#171717] dark:text-[#ededed]">{maskKey(apiKey)}</code>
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
                    Test key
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

          <Card title="How to create a free Google API key" subtitle="Three steps in Google Cloud Console">
            <BeginnerGuide />
          </Card>
        </div>

        <aside className="space-y-6">
          {apiKey && (
            <Card title="Demo dataset">
              <p className="text-[13px] leading-5 text-[#525252] dark:text-[#a1a1a6]">
                Load 600 synthetic comments across a video and a Short to test your draw stage before going live.
              </p>
              <Button
                className="mt-4 w-full"
                variant="subtle"
                icon={<Database className="size-4" strokeWidth={1.5} />}
                onClick={() => {
                  loadSample();
                  setView('draw');
                }}
              >
                Load demo comments
              </Button>
            </Card>
          )}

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
          </Card>

          <PromoGamesShowcase compact />
        </aside>
      </div>

      <SupportTipBanner />

      <ImportDialog open={importOpen} onClose={() => setImportOpen(false)} />
    </div>
  );
}
