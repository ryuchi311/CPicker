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
  ShieldCheck,
  Sparkles,
  Trash,
  Trophy,
  Upload,
  Video,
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
      return <Badge tone="green">Connected &amp; Working</Badge>;
    case 'invalid':
      return <Badge tone="red">Invalid Key</Badge>;
    case 'quota':
      return <Badge tone="amber">Daily Limit Reached</Badge>;
    case 'error':
      return <Badge tone="red">Needs Attention</Badge>;
    case 'testing':
      return <Badge tone="blue">Checking…</Badge>;
    case 'untested':
      return <Badge>Saved</Badge>;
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
        <label htmlFor="apikey" className="mb-1.5 block text-xs font-semibold tracking-wide text-zinc-700 uppercase dark:text-zinc-300">
          Paste your Google YouTube Key
          <HelpTip text="A 39-character code starting with 'AIza' from Google Cloud Console. Follow the 3 easy steps below if you don't have one yet." />
        </label>
        <div className="relative">
          <input
            id="apikey"
            name="ycp-api-key"
            type={show ? 'text' : 'password'}
            className={cx(inputCls, 'pr-10 font-mono text-sm sm:text-base')}
            placeholder="AIzaSy..."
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
            className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800"
            onClick={() => setShow((s) => !s)}
            aria-label={show ? 'Hide key' : 'Show key'}
          >
            {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
        {trimmed && !shapeOk && (
          <p className="mt-1.5 text-xs text-amber-600 dark:text-amber-400">
            Heads up: Google keys usually start with “AIza” and are 39 characters long. Double-check that you copied the whole code.
          </p>
        )}
      </div>

      <fieldset>
        <legend className="mb-2 text-xs font-semibold tracking-wide text-zinc-600 uppercase dark:text-zinc-400">Storage preference</legend>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {(
            [
              ['session', 'This session only (Safest)', 'Survives page refreshes, clears automatically when you close this tab.'],
              ['device', 'Remember on this device', 'Saves in this browser so you don’t need to paste it next time.'],
            ] as const
          ).map(([v, title, desc]) => (
            <label
              key={v}
              className={cx(
                'cursor-pointer rounded-xl border p-3.5 text-sm transition-all',
                persistence === v
                  ? 'border-brand-500 bg-brand-50/60 ring-1 ring-brand-500/40 dark:bg-brand-600/10'
                  : 'border-zinc-200 hover:border-zinc-300 dark:border-zinc-800 dark:hover:border-zinc-700',
              )}
            >
              <input type="radio" className="sr-only" name="persistence" checked={persistence === v} onChange={() => setPersistence(v)} />
              <div className="font-semibold">{title}</div>
              <div className="mt-0.5 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">{desc}</div>
            </label>
          ))}
        </div>
        {persistence === 'device' && (
          <Alert tone="warn" className="mt-3" title="Personal devices only">
            Avoid saving your key on a shared or public computer. Adding the optional website lock in Step 4 below keeps your key extra safe.
          </Alert>
        )}
      </fieldset>

      <div className="flex flex-wrap gap-2 pt-1">
        <Button type="submit" variant="primary" size="lg" disabled={!trimmed} loading={status === 'testing'} icon={<KeyRound className="size-4" />}>
          Verify &amp; Connect Key →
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
      className="inline-flex items-center gap-1 rounded-md bg-zinc-100 px-2 py-0.5 text-xs font-semibold text-zinc-900 underline decoration-brand-500/50 underline-offset-2 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
    >
      {text}
      <ExternalLink className="size-3 text-brand-500" />
    </a>
  );

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/60 p-3.5 text-xs leading-relaxed text-emerald-950 dark:border-emerald-900/50 dark:bg-emerald-950/25 dark:text-emerald-200">
        <b>100% Free:</b> Google gives every account a free YouTube API key — <b>no credit card or billing</b> is required, and you only create it once.
      </div>

      <ol className="relative space-y-4 before:absolute before:top-3 before:bottom-3 before:left-3.5 before:w-px before:bg-zinc-200 dark:before:bg-zinc-800">
        <li className="relative flex gap-3.5 pl-0">
          <span className="relative z-10 flex size-7 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-xs font-bold text-white ring-4 ring-white dark:bg-white dark:text-zinc-950 dark:ring-zinc-900">
            1
          </span>
          <div className="space-y-1 pt-0.5 text-sm">
            <div className="font-semibold">Create a free Google project</div>
            <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
              Open {linkBtn('https://console.cloud.google.com/projectcreate', 'New Project Page')}, enter any name (e.g. <i>Giveaway</i>), and click <b>Create</b>.
            </p>
          </div>
        </li>

        <li className="relative flex gap-3.5 pl-0">
          <span className="relative z-10 flex size-7 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-xs font-bold text-white ring-4 ring-white dark:bg-white dark:text-zinc-950 dark:ring-zinc-900">
            2
          </span>
          <div className="space-y-1 pt-0.5 text-sm">
            <div className="font-semibold">Enable “YouTube Data API v3”</div>
            <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
              Open {linkBtn('https://console.cloud.google.com/apis/library/youtube.googleapis.com', 'YouTube API Library')} and press <b>Enable</b>.
            </p>
          </div>
        </li>

        <li className="relative flex gap-3.5 pl-0">
          <span className="relative z-10 flex size-7 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-xs font-bold text-white ring-4 ring-white dark:bg-white dark:text-zinc-950 dark:ring-zinc-900">
            3
          </span>
          <div className="space-y-1 pt-0.5 text-sm">
            <div className="font-semibold">Create &amp; copy your key</div>
            <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
              Open {linkBtn('https://console.cloud.google.com/apis/credentials', 'Credentials Page')}, click <b>+ Create Credentials → API key</b>, copy the <code>AIza…</code> code, and paste it above.
            </p>
          </div>
        </li>
      </ol>

      <div className="border-t border-zinc-200/80 pt-3 dark:border-zinc-800">
        <button
          type="button"
          onClick={() => setShowOptional((s) => !s)}
          className="flex w-full items-center justify-between text-left text-xs font-semibold text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
        >
          <span>Step 4 (Optional): Lock key to this website only</span>
          {showOptional ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
        </button>
        {showOptional && (
          <div className="mt-2.5 space-y-2 rounded-xl bg-zinc-50 p-3.5 text-xs leading-relaxed text-zinc-600 dark:bg-zinc-950/60 dark:text-zinc-400">
            <p>
              In Google’s Credentials page, click your key:
              <br />• Under <b>Application restrictions</b>, choose <b>Websites</b> and add:
            </p>
            <div className="flex items-center gap-2">
              <code className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1 font-mono text-xs dark:border-zinc-800 dark:bg-zinc-900">{referrer}</code>
              <Button
                size="sm"
                variant="secondary"
                icon={<Copy className="size-3" />}
                onClick={() => navigator.clipboard?.writeText(referrer).then(() => toast('success', 'Website address copied!'))}
              >
                Copy
              </Button>
            </div>
            <p>
              • Under <b>API restrictions</b>, pick <b>Restrict key → YouTube Data API v3</b>, then click <b>Save</b>.
            </p>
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
    <div className="space-y-6">
      {/* Studio Editorial Hero */}
      {!apiKey && (
        <div className="relative overflow-hidden rounded-3xl border border-zinc-200/80 bg-white p-6 shadow-sm sm:p-9 dark:border-zinc-800 dark:bg-zinc-900/90">
          <div aria-hidden className="pointer-events-none absolute -top-24 -right-24 size-80 rounded-full bg-brand-500/10 blur-3xl" />
          <div aria-hidden className="pointer-events-none absolute -bottom-24 left-1/3 size-72 rounded-full bg-amber-500/10 blur-3xl" />

          <div className="relative z-10 grid items-center gap-6 lg:grid-cols-[1fr_auto]">
            <div className="max-w-2xl">
              <Badge tone="amber" className="mb-3">
                <Sparkles className="size-3" /> Free · Fair · Verifiable
              </Badge>
              <h1 className="text-3xl font-extrabold tracking-tight text-zinc-950 sm:text-4xl dark:text-white">
                YouTube Giveaway &amp; Comment Picker
              </h1>
              <p className="mt-2.5 text-sm leading-relaxed text-zinc-600 sm:text-base dark:text-zinc-300">
                Load comments from any Video or Short, apply fair giveaway rules in one click, and reveal winners on a live-stream-ready stage.
              </p>
              <div className="mt-5 flex flex-wrap gap-2 text-xs font-medium text-zinc-600 dark:text-zinc-300">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200/80 bg-zinc-50 px-3 py-1 dark:border-zinc-800 dark:bg-zinc-950">
                  <Video className="size-3.5 text-brand-500" /> 1. Paste Video Link
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200/80 bg-zinc-50 px-3 py-1 dark:border-zinc-800 dark:bg-zinc-950">
                  <ShieldCheck className="size-3.5 text-emerald-500" /> 2. Pick Rules
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200/80 bg-zinc-50 px-3 py-1 dark:border-zinc-800 dark:bg-zinc-950">
                  <Trophy className="size-3.5 text-amber-500" /> 3. Spin &amp; Reveal
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2.5 rounded-2xl border border-zinc-200/80 bg-zinc-50/90 p-4 sm:min-w-72 dark:border-zinc-800 dark:bg-zinc-950/70">
              <div className="text-xs font-semibold tracking-wide text-zinc-500 uppercase">Try instantly (no key needed)</div>
              <Button
                variant="primary"
                size="lg"
                className="w-full"
                icon={<Play className="size-4" />}
                onClick={() => {
                  loadSample();
                  setView('draw');
                }}
              >
                Launch Interactive Demo →
              </Button>
              <Button variant="secondary" className="w-full" icon={<Upload className="size-4" />} onClick={() => setImportOpen(true)}>
                Upload CSV / JSON File
              </Button>
            </div>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_minmax(0,24rem)]">
        <div className="space-y-6">
          <Card
            title={apiKey ? 'YouTube Key Connected' : 'Connect Your Free YouTube Key'}
            actions={apiKey ? <StatusBadge /> : <Badge tone="green">Free · ~2 min setup</Badge>}
            subtitle={
              apiKey
                ? persistence === 'device'
                  ? 'Remembered in this browser'
                  : 'Active for this browser tab session'
                : 'Required once to fetch live comments directly from YouTube'
            }
          >
            {apiKey && !replacing ? (
              <div className="space-y-4">
                <div className="flex items-center gap-3 rounded-xl border border-zinc-200/80 bg-zinc-50 px-4 py-3 dark:border-zinc-800 dark:bg-zinc-950">
                  <Lock className="size-4 text-emerald-500" />
                  <code className="font-mono text-sm font-semibold">{maskKey(apiKey)}</code>
                </div>
                {message && (
                  <Alert tone={status === 'valid' ? 'success' : status === 'quota' ? 'warn' : status === 'testing' ? 'info' : 'error'}>
                    {message}
                  </Alert>
                )}
                <div className="flex flex-wrap gap-2">
                  <Button variant="primary" size="lg" onClick={() => setView('videos')}>
                    Continue to Add Video →
                  </Button>
                  <Button onClick={testKey} loading={status === 'testing'} icon={<RefreshCw className="size-4" />}>
                    Test key
                  </Button>
                  <Button onClick={() => setReplacing(true)} icon={<KeyRound className="size-4" />}>
                    Replace
                  </Button>
                  <Button variant="danger" onClick={removeKey} icon={<Trash className="size-4" />}>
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

          <Card title="How to get your free Google Key" subtitle="Follow these 3 quick steps once">
            <BeginnerGuide />
          </Card>
        </div>

        <aside className="space-y-6">
          {apiKey && (
            <Card title="Practice mode">
              <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">Want to test your draw animation before going live? Load built-in demo comments anytime.</p>
              <Button
                className="mt-3 w-full"
                variant="subtle"
                icon={<Database className="size-4" />}
                onClick={() => {
                  loadSample();
                  setView('draw');
                }}
              >
                Load Demo Comments
              </Button>
            </Card>
          )}

          <Card title="Daily Free Allowance">
            <div className="space-y-2.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
              <p>
                Every Google Cloud key includes <b>{fmtNum(DAILY_QUOTA_DEFAULT)} free points/day</b> — enough for roughly <b>1,000,000 comments</b> per day.
              </p>
              <p>
                Resets automatically at midnight Pacific Time (in <b>{fmtHm(msUntilPacificMidnight())}</b>).
              </p>
              <div className="mt-2 flex items-center justify-between rounded-xl bg-zinc-100/80 px-3 py-2 dark:bg-zinc-950">
                <span>Used this session</span>
                <b className="text-zinc-900 tabular-nums dark:text-zinc-100">
                  {fmtNum(units)} / {fmtNum(DAILY_QUOTA_DEFAULT)}
                </b>
              </div>
            </div>
          </Card>

          <PromoGamesShowcase compact />

          <Card title="Privacy & Security">
            <ul className="space-y-2.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
              {[
                'Your API key stays in your browser — never sent to our server.',
                'Comments load directly from YouTube into your screen.',
                'Never included in exports, audit logs, or error reports.',
                'Protected by a strict Content Security Policy (zero trackers).',
              ].map((t) => (
                <li key={t} className="flex gap-2">
                  <CircleCheck className="mt-0.5 size-3.5 shrink-0 text-emerald-500" /> <span>{t}</span>
                </li>
              ))}
            </ul>
          </Card>
        </aside>
      </div>

      <SupportTipBanner />

      <ImportDialog open={importOpen} onClose={() => setImportOpen(false)} />
    </div>
  );
}
