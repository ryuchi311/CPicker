import { useState } from 'react';
import { CircleCheck, CircleExclamationPoint, Copy, Database, ExternalLink, Eye, EyeOff, KeyRound, Lock, RefreshCw, Trash } from 'lucide-react';
import { useStore } from '../store';
import { looksLikeApiKey, maskKey, type KeyPersistence } from '../lib/keyStorage';
import { DAILY_QUOTA_DEFAULT, msUntilPacificMidnight } from '../lib/quota';
import { cx, fmtHm, fmtNum } from '../lib/format';
import { Alert, Badge, Button, Card, inputCls } from './ui';

function StatusBadge() {
  const status = useStore((s) => s.keyStatus);
  switch (status) {
    case 'valid':
      return <Badge tone="green">Valid</Badge>;
    case 'invalid':
      return <Badge tone="red">Invalid</Badge>;
    case 'quota':
      return <Badge tone="amber">Quota exceeded</Badge>;
    case 'error':
      return <Badge tone="red">Problem</Badge>;
    case 'testing':
      return <Badge tone="blue">Testing…</Badge>;
    case 'untested':
      return <Badge>Not tested</Badge>;
    default:
      return null;
  }
}

function KeyForm({ onDone }: { onDone?: () => void }) {
  const saveKey = useStore((s) => s.saveKey);
  const status = useStore((s) => s.keyStatus);
  const current = useStore((s) => s.keyPersistence);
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
    if (ok) onDone?.();
  };

  return (
    <form onSubmit={submit} className="space-y-4" autoComplete="off">
      <div>
        <label htmlFor="apikey" className="mb-1 block text-sm font-medium">
          YouTube Data API v3 key
        </label>
        <div className="relative">
          <input
            id="apikey"
            name="ycp-api-key"
            type={show ? 'text' : 'password'}
            className={cx(inputCls, 'pr-10 font-mono')}
            placeholder="AIza…"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            autoComplete="off"
            data-1p-ignore
            data-lpignore="true"
          />
          <button type="button" className="absolute top-1/2 right-2 -translate-y-1/2 p-1 text-zinc-500" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide key' : 'Show key'}>
            {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
        {trimmed && !shapeOk && <p className="mt-1 text-xs text-amber-600 dark:text-amber-400">This doesn't look like a typical Google API key (39 characters starting with “AIza”). You can still test it.</p>}
      </div>

      <fieldset>
        <legend className="mb-2 text-sm font-medium">Where should the key be kept?</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {(
            [
              ['session', 'This session only', 'Kept in memory. Gone when you reload or close the tab. (Default, safest.)'],
              ['device', 'Remember on this device', 'Saved in this browser’s localStorage until you remove it.'],
            ] as const
          ).map(([v, title, desc]) => (
            <label
              key={v}
              className={cx(
                'cursor-pointer rounded-xl border p-3 text-sm transition-colors',
                persistence === v ? 'border-brand-500 bg-brand-50 ring-1 ring-brand-500 dark:bg-brand-600/10' : 'border-zinc-200 hover:border-zinc-300 dark:border-zinc-700',
              )}
            >
              <input type="radio" className="sr-only" name="persistence" checked={persistence === v} onChange={() => setPersistence(v)} />
              <div className="font-medium">{title}</div>
              <div className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">{desc}</div>
            </label>
          ))}
        </div>
        {persistence === 'device' && (
          <Alert tone="warn" className="mt-3" title="Only on a device you trust">
            Anyone using this browser profile — or a malicious browser extension — could read a remembered key. Restrict the key to the YouTube Data API and to this website (step 4 below) so a leaked key
            is useless elsewhere. You can remove it any time.
          </Alert>
        )}
      </fieldset>

      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="primary" disabled={!trimmed} loading={status === 'testing'} icon={<KeyRound className="size-4" />}>
          Test &amp; save key
        </Button>
        {onDone && (
          <Button variant="ghost" onClick={onDone}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}

function Guide() {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const referrer = `${origin}/*`;
  const toast = useStore((s) => s.toast);
  const link = (href: string, text: string) => (
    <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 font-medium text-brand-600 underline-offset-2 hover:underline dark:text-brand-500">
      {text}
      <ExternalLink className="size-3" />
    </a>
  );
  const steps = [
    {
      t: 'Create a Google Cloud project',
      d: <>Open {link('https://console.cloud.google.com/projectcreate', 'Google Cloud Console')} and create a project (free, no billing needed for the default quota).</>,
    },
    {
      t: 'Enable the YouTube Data API v3',
      d: <>Go to {link('https://console.cloud.google.com/apis/library/youtube.googleapis.com', 'APIs & Services → Library → YouTube Data API v3')} and click <b>Enable</b>.</>,
    },
    {
      t: 'Create an API key',
      d: <>In {link('https://console.cloud.google.com/apis/credentials', 'APIs & Services → Credentials')}, click <b>Create credentials → API key</b> and copy it.</>,
    },
    {
      t: 'Restrict the key (recommended)',
      d: (
        <>
          Edit the key: under <b>API restrictions</b> choose “Restrict key” → <i>YouTube Data API v3</i>. Under <b>Application restrictions</b> choose “Websites” and add:
          <span className="mt-1.5 flex items-center gap-2">
            <code className="rounded bg-zinc-100 px-2 py-1 text-xs dark:bg-zinc-800">{referrer}</code>
            <button
              type="button"
              className="rounded p-1 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              aria-label="Copy referrer"
              onClick={() => navigator.clipboard?.writeText(referrer).then(() => toast('success', 'Copied.'))}
            >
              <Copy className="size-3.5" />
            </button>
          </span>
        </>
      ),
    },
    { t: 'Paste it here and press “Test & save key”', d: <>The test makes one cheap <code>videos.list</code> call (1 unit).</> },
  ];
  return (
    <ol className="space-y-4">
      {steps.map((s, i) => (
        <li key={i} className="flex gap-3">
          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-600 text-xs font-bold text-white">{i + 1}</span>
          <div className="text-sm">
            <div className="font-medium">{s.t}</div>
            <div className="mt-0.5 text-zinc-600 dark:text-zinc-400">{s.d}</div>
          </div>
        </li>
      ))}
    </ol>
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

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_minmax(0,26rem)]">
      <div className="space-y-5">
        {!apiKey && (
          <div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Add your YouTube API key</h1>
            <p className="mt-2 max-w-2xl text-zinc-600 dark:text-zinc-400">
              This app runs entirely in your browser and talks to YouTube with <b>your own</b> free API key, so the quota is yours and nobody else can see your data. It takes about 3 minutes.
            </p>
          </div>
        )}

        <Card
          title={apiKey ? 'Your API key' : 'Paste your key'}
          actions={apiKey ? <StatusBadge /> : undefined}
          subtitle={apiKey ? (persistence === 'device' ? 'Remembered on this device (localStorage)' : 'Stored for this session only (memory)') : undefined}
        >
          {apiKey && !replacing ? (
            <div className="space-y-4">
              <div className="flex items-center gap-3 rounded-xl bg-zinc-100 px-4 py-3 dark:bg-zinc-800">
                <Lock className="size-4 text-zinc-500" />
                <code className="font-mono text-sm">{maskKey(apiKey)}</code>
              </div>
              {message && (
                <Alert tone={status === 'valid' ? 'success' : status === 'quota' ? 'warn' : status === 'testing' ? 'info' : 'error'}>
                  {message}
                </Alert>
              )}
              <div className="flex flex-wrap gap-2">
                <Button onClick={testKey} loading={status === 'testing'} icon={<RefreshCw className="size-4" />}>
                  Test key
                </Button>
                <Button onClick={() => setReplacing(true)} icon={<KeyRound className="size-4" />}>
                  Replace
                </Button>
                <Button variant="danger" onClick={removeKey} icon={<Trash className="size-4" />}>
                  Remove key
                </Button>
                <Button variant="primary" className="sm:ml-auto" onClick={() => setView('videos')}>
                  Continue to videos →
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

        <Card title="How to get a key" subtitle="Step-by-step, about 3 minutes">
          <Guide />
        </Card>
      </div>

      <aside className="space-y-5">
        <Card title="No key yet?">
          <p className="text-sm text-zinc-600 dark:text-zinc-400">Explore every feature with a built-in sample dataset of fictional comments. No API key or sign-in needed.</p>
          <Button
            className="mt-3 w-full"
            variant="subtle"
            icon={<Database className="size-4" />}
            onClick={() => {
              loadSample();
              setView('analyze');
            }}
          >
            Try the sample dataset
          </Button>
        </Card>

        <Card title="About quota">
          <div className="space-y-2 text-sm text-zinc-600 dark:text-zinc-400">
            <p>
              Each Google Cloud project gets <b>{fmtNum(DAILY_QUOTA_DEFAULT)} units per day</b> by default. It resets at <b>midnight Pacific Time</b> (in {fmtHm(msUntilPacificMidnight())}).
            </p>
            <p>Fetching 100 comments costs about 1 unit, so 10,000 units ≈ up to 1 million comments per day.</p>
            <p>
              Used in this session: <b className="text-zinc-900 tabular-nums dark:text-zinc-100">{fmtNum(units)}</b> units (estimate).
            </p>
          </div>
        </Card>

        <Card title="Your key stays private">
          <ul className="space-y-2 text-sm text-zinc-600 dark:text-zinc-400">
            {[
              'Sent only to googleapis.com, in a header — never in a URL.',
              'Never sent to this site’s server or synced to your account.',
              'Never included in exports, audit logs, share links or error reports.',
              'Strict Content Security Policy, zero third-party scripts.',
            ].map((t) => (
              <li key={t} className="flex gap-2">
                <CircleCheck className="mt-0.5 size-4 shrink-0 text-emerald-500" /> {t}
              </li>
            ))}
            <li className="flex gap-2">
              <CircleExclamationPoint className="mt-0.5 size-4 shrink-0 text-amber-500" /> Restrict your key to this website so it is useless if leaked.
            </li>
          </ul>
        </Card>
      </aside>
    </div>
  );
}
