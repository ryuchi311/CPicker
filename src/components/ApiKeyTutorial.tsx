import { useEffect, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  KeyRound,
  MousePointerClick,
  Pause,
  Play,
  ShieldCheck,
  Video,
} from 'lucide-react';
import { useStore } from '../store';
import { cx } from '../lib/format';
import { Badge, Button, Segmented } from './ui';

type GuideMode = 'interactive' | 'video';

interface StepSpec {
  num: number;
  shortTitle: string;
  title: string;
  summary: string;
  beginnerNote: string;
  actionUrl?: string;
  actionLabel?: string;
}

const STEPS: StepSpec[] = [
  {
    num: 1,
    shortTitle: 'Create project',
    title: 'Step 1: Create a free Google Cloud project',
    summary:
      'Open Google Cloud with your regular Gmail account, type Giveaway as the project name, and click the blue Create button.',
    beginnerNote:
      'First time opening Google Cloud? A welcome popup may ask you to accept the Terms of Service — tick the checkbox and click Agree. No credit card or billing setup is needed.',
    actionUrl: 'https://console.cloud.google.com/projectcreate',
    actionLabel: 'Open Google Cloud: New Project',
  },
  {
    num: 2,
    shortTitle: 'Enable API',
    title: 'Step 2: Turn on YouTube Data API v3',
    summary:
      'Wait about 5 seconds for your project to finish creating, open the YouTube Data API v3 page below, and click the blue Enable button.',
    beginnerNote:
      'Check the top bar next to Google Cloud to make sure your new Giveaway project is selected before clicking Enable.',
    actionUrl: 'https://console.cloud.google.com/apis/library/youtube.googleapis.com',
    actionLabel: 'Open Google Cloud: YouTube Data API v3',
  },
  {
    num: 3,
    shortTitle: 'Create key',
    title: 'Step 3: Create and copy your API key',
    summary:
      'Open the Credentials page below, click + Create credentials at the top of the screen, select API key from the menu, and click Copy in the popup.',
    beginnerNote:
      'Your new key starts with the letters AIza and is 39 characters long. Keep that copied text on your clipboard for Step 4.',
    actionUrl: 'https://console.cloud.google.com/apis/credentials',
    actionLabel: 'Open Google Cloud: Credentials',
  },
  {
    num: 4,
    shortTitle: 'Paste & connect',
    title: 'Step 4: Paste your key above and connect',
    summary:
      'Return to this browser tab, paste your copied AIza… key into the input box above, enter your birth year (13+), and click Verify & connect key.',
    beginnerNote:
      'Remember on this device is selected by default, so your key stays saved in this browser and you will not have to repeat these steps next time.',
  },
  {
    num: 5,
    shortTitle: 'Optional lock',
    title: 'Step 5 (optional): Restrict key to this website',
    summary:
      'For extra safety, click your API key name in Google Cloud Credentials, choose Websites under Application restrictions, add this website address, and save.',
    beginnerNote:
      'You can also select Restrict key → YouTube Data API v3 under API restrictions so the key cannot be used for any other Google service.',
    actionUrl: 'https://console.cloud.google.com/apis/credentials',
    actionLabel: 'Open Credentials to restrict key',
  },
];

function CalloutTag({ text }: { text: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-[6px] bg-[#c81e1e] px-2 py-0.5 font-sans text-[11px] font-medium text-white shadow-sm dark:bg-[#e5484d]">
      <MousePointerClick className="size-3.5" strokeWidth={1.5} />
      <span>{text}</span>
    </span>
  );
}

/** Crisp visual mockup of each exact Google Cloud Console screen so beginners see where to click */
function ConsoleMockup({
  step,
  referrer,
  onCopyText,
  onFocusKeyInput,
}: {
  step: number;
  referrer: string;
  onCopyText: (val: string, label: string) => void;
  onFocusKeyInput: () => void;
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-black/[0.1] bg-[#f8f9fa] text-[#202124] dark:border-white/[0.1] dark:bg-[#141416] dark:text-[#e8eaed]">
      {/* Mock Browser / Google Cloud Top Chrome */}
      <div className="flex items-center justify-between border-b border-black/[0.08] bg-white px-3.5 py-2 text-xs dark:border-white/[0.08] dark:bg-[#1c1c1f]">
        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1.5" aria-hidden>
            <span className="size-2.5 rounded-full bg-black/15 dark:bg-white/20" />
            <span className="size-2.5 rounded-full bg-black/15 dark:bg-white/20" />
            <span className="size-2.5 rounded-full bg-black/15 dark:bg-white/20" />
          </div>
          <span className="font-medium text-[#171717] dark:text-[#ededed]">
            {step === 4 ? 'Comment Picker · Settings' : 'Google Cloud Console'}
          </span>
          {step !== 4 && (
            <span className="rounded border border-black/[0.12] bg-[#f8f9fa] px-2 py-0.5 font-mono text-[11px] text-[#525252] dark:border-white/[0.12] dark:bg-[#252529] dark:text-[#a1a1a6]">
              {step === 1 ? 'Select a project ▾' : 'Giveaway ▾'}
            </span>
          )}
        </div>
        <span className="hidden font-mono text-[11px] text-[#737373] sm:inline dark:text-[#85858b]">
          {step === 1 && 'console.cloud.google.com/projectcreate'}
          {step === 2 && 'console.cloud.google.com/apis/library/youtube.googleapis.com'}
          {(step === 3 || step === 5) && 'console.cloud.google.com/apis/credentials'}
          {step === 4 && 'Settings → Connect your YouTube API key'}
        </span>
      </div>

      {/* Step 1 Mockup: New Project */}
      {step === 1 && (
        <div className="p-4 sm:p-6">
          <div className="mx-auto max-w-md rounded-lg border border-black/[0.08] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] sm:p-5 dark:border-white/[0.08] dark:bg-[#19191b]">
            <div className="text-base font-medium text-[#171717] dark:text-[#ededed]">New Project</div>
            <p className="mt-1 text-xs text-[#737373] dark:text-[#85858b]">12 projects remaining in your quota.</p>

            <div className="mt-4 space-y-3">
              <div>
                <div className="mb-1 flex items-center justify-between text-xs text-[#525252] dark:text-[#a1a1a6]">
                  <span>Project name *</span>
                  <button
                    type="button"
                    onClick={() => onCopyText('Giveaway', 'project name')}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1a73e8] hover:underline dark:text-[#669df6]"
                  >
                    <Copy className="size-3" strokeWidth={1.5} /> Copy &ldquo;Giveaway&rdquo;
                  </button>
                </div>
                <div className="flex h-9 items-center rounded border-2 border-[#1a73e8] bg-white px-3 font-mono text-xs text-[#171717] dark:bg-[#141415] dark:text-[#ededed]">
                  Giveaway
                </div>
              </div>

              <div>
                <div className="mb-1 text-xs text-[#525252] dark:text-[#a1a1a6]">Location</div>
                <div className="flex h-9 items-center justify-between rounded border border-black/[0.12] bg-[#f4f4f5] px-3 text-xs text-[#737373] dark:border-white/[0.1] dark:bg-[#232325] dark:text-[#85858b]">
                  <span>No organization</span>
                  <span>Leave as default</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <span className="inline-flex h-8 items-center rounded bg-[#1a73e8] px-4 text-xs font-medium text-white ring-2 ring-[#c81e1e] ring-offset-2 dark:ring-[#e5484d] dark:ring-offset-[#19191b]">
                  Create
                </span>
                <span className="inline-flex h-8 items-center px-2 text-xs text-[#737373] dark:text-[#85858b]">Cancel</span>
                <CalloutTag text="Click Create" />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Step 2 Mockup: Enable YouTube Data API v3 */}
      {step === 2 && (
        <div className="p-4 sm:p-6">
          <div className="mx-auto max-w-md rounded-lg border border-black/[0.08] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] sm:p-5 dark:border-white/[0.08] dark:bg-[#19191b]">
            <div className="flex items-start gap-3.5">
              <div className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-[#c81e1e]/10 text-[#c81e1e] dark:bg-[#e5484d]/15 dark:text-[#e5484d]">
                <Video className="size-5" strokeWidth={1.5} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-base font-medium text-[#171717] dark:text-[#ededed]">YouTube Data API v3</div>
                <div className="mt-0.5 text-xs text-[#737373] dark:text-[#85858b]">Google · Free public comment &amp; video metadata API</div>
                <p className="mt-2 text-xs leading-5 text-[#525252] dark:text-[#a1a1a6]">
                  Allows apps to retrieve public YouTube video details and comment threads.
                </p>

                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <span className="inline-flex h-8 items-center rounded bg-[#1a73e8] px-4 text-xs font-medium text-white ring-2 ring-[#c81e1e] ring-offset-2 dark:ring-[#e5484d] dark:ring-offset-[#19191b]">
                    Enable
                  </span>
                  <CalloutTag text="Click Enable" />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Step 3 Mockup: Credentials -> + Create Credentials -> API key */}
      {step === 3 && (
        <div className="space-y-3 p-4 sm:p-6">
          <div className="mx-auto max-w-lg rounded-lg border border-black/[0.08] bg-white p-4 dark:border-white/[0.08] dark:bg-[#19191b]">
            <div className="flex flex-wrap items-center gap-2 border-b border-black/[0.08] pb-3 dark:border-white/[0.08]">
              <span className="text-sm font-medium text-[#171717] dark:text-[#ededed]">Credentials</span>
              <span className="ml-auto inline-flex h-7 items-center gap-1 rounded border border-[#1a73e8] bg-[#1a73e8]/10 px-2.5 text-xs font-medium text-[#1a73e8] dark:text-[#669df6]">
                + Create credentials
              </span>
            </div>

            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {/* Dropdown menu visual */}
              <div className="rounded-lg border border-black/[0.1] bg-[#fafafa] p-2 text-xs dark:border-white/[0.1] dark:bg-[#141415]">
                <div className="mb-1 px-2 py-0.5 text-[11px] text-[#737373] dark:text-[#85858b]">1. In the dropdown menu:</div>
                <div className="flex items-center justify-between rounded bg-[#1a73e8]/15 px-2.5 py-2 font-medium text-[#1a73e8] ring-1 ring-[#c81e1e] dark:text-[#669df6] dark:ring-[#e5484d]">
                  <span>API key</span>
                  <span className="text-[11px]">Pick this</span>
                </div>
                <div className="px-2.5 py-1.5 text-[#737373] opacity-60 dark:text-[#85858b]">OAuth client ID</div>
                <div className="px-2.5 py-1.5 text-[#737373] opacity-60 dark:text-[#85858b]">Service account</div>
              </div>

              {/* Created modal visual */}
              <div className="rounded-lg border border-black/[0.1] bg-[#fafafa] p-3 text-xs dark:border-white/[0.1] dark:bg-[#141415]">
                <div className="font-medium text-[#171717] dark:text-[#ededed]">2. API key created popup</div>
                <div className="mt-2 flex items-center justify-between gap-2 rounded border border-black/[0.1] bg-white px-2.5 py-1.5 font-mono text-[11px] dark:border-white/[0.1] dark:bg-[#19191b]">
                  <span className="truncate">AIzaSyD9exampleKey7xQ2m</span>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded bg-[#c81e1e] px-1.5 py-0.5 font-sans text-[10px] font-medium text-white dark:bg-[#e5484d]">
                    <Copy className="size-3" strokeWidth={1.5} /> Copy
                  </span>
                </div>
                <p className="mt-2 text-[11px] text-[#737373] dark:text-[#85858b]">Click Copy, then return to this tab.</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Step 4 Mockup: Paste into Settings card above */}
      {step === 4 && (
        <div className="p-4 sm:p-6">
          <div className="mx-auto max-w-md rounded-lg border border-black/[0.08] bg-white p-4 sm:p-5 dark:border-white/[0.08] dark:bg-[#19191b]">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-[#171717] dark:text-[#ededed]">YouTube Data API v3 key</span>
              <Badge tone="green">Alive · Connected</Badge>
            </div>
            <div className="mt-2 flex h-9 items-center justify-between rounded-lg border-2 border-[#16a34a] bg-[#f4f4f5] px-3 font-mono text-xs text-[#171717] dark:border-[#4cc38a] dark:bg-[#141415] dark:text-[#ededed]">
              <span>AIzaSy••••••••••••••••••••••••7xQ2m</span>
              <Check className="size-4 text-[#16a34a] dark:text-[#4cc38a]" strokeWidth={1.75} />
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <Button size="sm" variant="primary" icon={<KeyRound className="size-3.5" strokeWidth={1.5} />} onClick={onFocusKeyInput}>
                Jump to API key box above
              </Button>
              <span className="text-xs text-[#737373] dark:text-[#85858b]">Press Ctrl+V (or Cmd+V) to paste</span>
            </div>
          </div>
        </div>
      )}

      {/* Step 5 Mockup: Optional Website Referrer Restriction */}
      {step === 5 && (
        <div className="p-4 sm:p-6">
          <div className="mx-auto max-w-lg space-y-3 rounded-lg border border-black/[0.08] bg-white p-4 dark:border-white/[0.08] dark:bg-[#19191b]">
            <div className="flex items-center gap-2 text-sm font-medium text-[#171717] dark:text-[#ededed]">
              <ShieldCheck className="size-4 text-[#16a34a] dark:text-[#4cc38a]" strokeWidth={1.5} />
              <span>Application restrictions → Websites</span>
            </div>
            <p className="text-xs text-[#525252] dark:text-[#a1a1a6]">
              Click Add under Website restrictions and paste this exact website address:
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <code className="rounded-[6px] border border-black/[0.1] bg-[#fafafa] px-2.5 py-1.5 font-mono text-xs text-[#171717] dark:border-white/[0.1] dark:bg-[#141415] dark:text-[#ededed]">
                {referrer}
              </code>
              <Button
                size="sm"
                variant="secondary"
                icon={<Copy className="size-3.5" strokeWidth={1.5} />}
                onClick={() => onCopyText(referrer, 'website referrer')}
              >
                Copy website address
              </Button>
            </div>
            <p className="text-xs text-[#737373] dark:text-[#85858b]">
              Under API restrictions, choose Restrict key → select YouTube Data API v3 → click Save.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export function ApiKeyTutorial() {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://cpicker.chiprojects.com';
  const referrer = `${origin}/*`;
  const toast = useStore((s) => s.toast);

  const [mode, setMode] = useState<GuideMode>('interactive');
  const [stepIdx, setStepIdx] = useState(0);
  const [autoPlay, setAutoPlay] = useState(false);

  const active = STEPS[stepIdx];

  useEffect(() => {
    if (!autoPlay || mode !== 'interactive') return;
    const id = window.setInterval(() => {
      setStepIdx((i) => (i + 1) % STEPS.length);
    }, 5500);
    return () => window.clearInterval(id);
  }, [autoPlay, mode]);

  const copyText = (val: string, label: string) => {
    navigator.clipboard?.writeText(val).then(() => toast('success', `Copied ${label}`));
  };

  const focusKeyInput = () => {
    const el = document.getElementById('apikey');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      window.setTimeout(() => el.focus(), 250);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top reassurance + Mode Toggle (Interactive Mockup vs HyperFrames Video) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13px] leading-5 text-[#525252] dark:text-[#a1a1a6]">
          Free 10,000 daily units from Google · No credit card needed · One-time 2-minute setup
        </p>
        <Segmented
          size="sm"
          value={mode}
          onChange={(m) => {
            setMode(m);
            setAutoPlay(false);
          }}
          options={[
            { value: 'interactive', label: 'Interactive mockup' },
            { value: 'video', label: 'Video tutorial' },
          ]}
        />
      </div>

      {mode === 'video' ? (
        <div className="space-y-4">
          <div className="overflow-hidden rounded-xl border border-black/[0.1] bg-[#0f0f11] dark:border-white/[0.1]">
            <video
              controls
              playsInline
              preload="metadata"
              className="aspect-video w-full bg-[#0f0f11]"
              src="/api-key-tutorial.mp4"
            >
              Your browser does not support embedded MP4 video. Switch to Interactive mockup above.
            </video>
          </div>

          {/* Direct companion links beneath the video so users can click along as they watch */}
          <div className="rounded-xl border border-black/[0.08] bg-[#fafafa] p-4 dark:border-white/[0.08] dark:bg-[#141415]">
            <div className="text-xs font-medium text-[#171717] dark:text-[#ededed]">
              Direct Google Cloud links shown in the video (open in order):
            </div>
            <div className="mt-2.5 flex flex-wrap gap-2">
              <a
                href="https://console.cloud.google.com/projectcreate"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-black/[0.08] bg-white px-3 text-xs font-medium text-[#171717] transition-colors duration-150 hover:bg-[#f4f4f5] dark:border-white/[0.08] dark:bg-[#232325] dark:text-[#ededed] dark:hover:bg-[#2b2b2e]"
              >
                <span>1. New Project</span>
                <ExternalLink className="size-3.5 text-[#737373] dark:text-[#85858b]" strokeWidth={1.5} />
              </a>
              <a
                href="https://console.cloud.google.com/apis/library/youtube.googleapis.com"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-black/[0.08] bg-white px-3 text-xs font-medium text-[#171717] transition-colors duration-150 hover:bg-[#f4f4f5] dark:border-white/[0.08] dark:bg-[#232325] dark:text-[#ededed] dark:hover:bg-[#2b2b2e]"
              >
                <span>2. Enable YouTube API</span>
                <ExternalLink className="size-3.5 text-[#737373] dark:text-[#85858b]" strokeWidth={1.5} />
              </a>
              <a
                href="https://console.cloud.google.com/apis/credentials"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-black/[0.08] bg-white px-3 text-xs font-medium text-[#171717] transition-colors duration-150 hover:bg-[#f4f4f5] dark:border-white/[0.08] dark:bg-[#232325] dark:text-[#ededed] dark:hover:bg-[#2b2b2e]"
              >
                <span>3. Create API Key</span>
                <ExternalLink className="size-3.5 text-[#737373] dark:text-[#85858b]" strokeWidth={1.5} />
              </a>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Clickable Stepper Pills */}
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
            {STEPS.map((s, idx) => {
              const isCurrent = idx === stepIdx;
              const isPast = idx < stepIdx;
              return (
                <button
                  key={s.num}
                  type="button"
                  onClick={() => {
                    setStepIdx(idx);
                    setAutoPlay(false);
                  }}
                  className={cx(
                    'flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-xs transition-colors duration-150',
                    isCurrent
                      ? 'border-[#171717] bg-[#f4f4f5] font-medium text-[#171717] dark:border-[#ededed] dark:bg-[#232325] dark:text-[#ededed]'
                      : 'border-black/[0.08] bg-white text-[#525252] hover:bg-[#f4f4f5]/60 dark:border-white/[0.08] dark:bg-[#19191b] dark:text-[#a1a1a6] dark:hover:bg-[#232325]/60',
                  )}
                >
                  <span
                    className={cx(
                      'flex size-5 shrink-0 items-center justify-center rounded-[5px] font-mono text-[11px] tabular-nums',
                      isCurrent
                        ? 'bg-[#171717] text-white dark:bg-[#ededed] dark:text-[#141415]'
                        : isPast
                          ? 'bg-[#16a34a]/15 text-[#16a34a] dark:text-[#4cc38a]'
                          : 'bg-[#f4f4f5] text-[#737373] dark:bg-[#232325] dark:text-[#85858b]',
                    )}
                  >
                    {isPast ? <Check className="size-3" strokeWidth={2} /> : s.num}
                  </span>
                  <span className="truncate">{s.shortTitle}</span>
                </button>
              );
            })}
          </div>

          {/* Active Step Instructions + Direct Google Cloud Link */}
          <div className="rounded-xl border border-black/[0.08] bg-[#fafafa] p-4 dark:border-white/[0.08] dark:bg-[#141415]">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="max-w-xl space-y-1.5">
                <h3 className="text-sm font-medium text-[#171717] dark:text-[#ededed]">{active.title}</h3>
                <p className="text-[13px] leading-5 text-[#171717] dark:text-[#ededed]">{active.summary}</p>
                <p className="text-xs leading-5 text-[#525252] dark:text-[#a1a1a6]">{active.beginnerNote}</p>
              </div>

              {active.actionUrl && active.actionLabel && (
                <a
                  href={active.actionUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-[#171717] px-3.5 text-xs font-medium text-white transition-colors duration-150 hover:bg-black dark:bg-[#ededed] dark:text-[#141415] dark:hover:bg-white"
                >
                  <span>{active.actionLabel}</span>
                  <ExternalLink className="size-3.5" strokeWidth={1.5} />
                </a>
              )}
            </div>
          </div>

          {/* Visual Mockup Screen */}
          <ConsoleMockup
            step={active.num}
            referrer={referrer}
            onCopyText={copyText}
            onFocusKeyInput={focusKeyInput}
          />

          {/* Bottom Navigation Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="secondary"
                disabled={stepIdx === 0}
                icon={<ChevronLeft className="size-4" strokeWidth={1.5} />}
                onClick={() => {
                  setAutoPlay(false);
                  setStepIdx((i) => Math.max(0, i - 1));
                }}
              >
                Previous
              </Button>
              <Button
                size="sm"
                variant={stepIdx < STEPS.length - 1 ? 'primary' : 'secondary'}
                disabled={stepIdx === STEPS.length - 1}
                onClick={() => {
                  setAutoPlay(false);
                  setStepIdx((i) => Math.min(STEPS.length - 1, i + 1));
                }}
              >
                <span>Next step</span>
                <ChevronRight className="size-4" strokeWidth={1.5} />
              </Button>
            </div>

            <Button
              size="sm"
              variant="ghost"
              icon={autoPlay ? <Pause className="size-3.5" strokeWidth={1.5} /> : <Play className="size-3.5" strokeWidth={1.5} />}
              onClick={() => setAutoPlay((a) => !a)}
            >
              {autoPlay ? 'Pause slideshow' : 'Auto-play steps'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
