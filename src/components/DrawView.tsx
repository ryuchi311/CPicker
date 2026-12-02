import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  CircleDot,
  ClockFading,
  Copy,
  Dices,
  Download,
  ExternalLink,
  Flag,
  Gauge,
  Gift,
  Hash,
  Lock,
  RefreshCw,
  Search,
  ShieldCheck,
  Shuffle,
  SkipForward,
  Star,
  ThumbsUp,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useStore } from '../store';
import { useFilterResult, uniqueAuthors } from '../hooks';
import { remainingPool, rerollSlot, runDraw, type DrawState } from '../lib/picker';
import { download, stamp } from '../lib/export';
import { cx, fmtDate, fmtNum } from '../lib/format';
import { playFanfare, playLock, playTick } from '../lib/sound';
import type { AuditLog, DrawMode, DrawSpeed, Entry } from '../types';
import { Alert, Badge, Button, Card, Checkbox, EmptyState, Field, Modal, NumberInput, Progress, Segmented, Toggle, inputCls } from './ui';
import { PromoGamesShowcase } from './PromoGames';
import { SupportTipBanner } from './SupportTip';

const CONFETTI_COLORS = ['#c81e1e', '#d97706', '#16a34a', '#2563eb', '#ededed'];
const WHEEL_PALETTE = ['#c81e1e', '#d97706', '#15803d', '#1d4ed8', '#b45309', '#0f766e', '#374151', '#991b1b'];
const CAPSULE_FILLS = ['#c81e1e', '#d97706', '#15803d', '#1d4ed8', '#52525b'];
const CIPHER_CHARS = '0123456789ABCDEF#/-:';

export const DRAW_MODE_OPTIONS: { value: DrawMode; label: string; desc: string; icon: typeof Dices }[] = [
  { value: 'slot', label: 'Slot drum', desc: 'Three-row reel', icon: Dices },
  { value: 'wheel', label: 'Fortune wheel', desc: 'Segmented prize wheel', icon: CircleDot },
  { value: 'cards', label: 'Mystery cards', desc: 'Shuffle & card flip', icon: Shuffle },
  { value: 'gacha', label: 'Capsule drop', desc: 'Prize dome release', icon: Gift },
  { value: 'race', label: 'Finalist race', desc: 'Five-lane sprint', icon: Flag },
  { value: 'matrix', label: 'Cipher lock', desc: 'Character decode', icon: Hash },
];

export const DRAW_SPEED_OPTIONS: { value: DrawSpeed; label: string; hint: string; seconds: number }[] = [
  { value: 'fast', label: 'Fast', hint: '1.5s', seconds: 1.5 },
  { value: 'normal', label: 'Normal', hint: '3s', seconds: 3 },
  { value: 'suspense', label: 'Suspense', hint: '5.5s', seconds: 5.5 },
  { value: 'dramatic', label: 'Dramatic', hint: '8s', seconds: 8 },
  { value: 'custom', label: 'Custom', hint: 'Custom', seconds: 10 },
];

function resolveSpeedSeconds(speed: DrawSpeed, customSeconds: number): number {
  if (speed === 'custom') return Math.max(1, Math.min(30, customSeconds || 10));
  return DRAW_SPEED_OPTIONS.find((s) => s.value === speed)?.seconds ?? 8;
}

function formatSecondsHint(sec: number): string {
  return `${Number.isInteger(sec) ? sec : sec.toFixed(1)}s`;
}

function initials(name: string): string {
  const clean = name.replace(/^@/, '').trim();
  return (clean.slice(0, 2) || '?').toUpperCase();
}

function scrambleText(target: string, progress01: number, seed: number): string {
  const len = Math.min(target.length, 44);
  const lockedCount = Math.floor(progress01 * len);
  let out = '';
  for (let i = 0; i < len; i++) {
    if (i < lockedCount || target[i] === ' ') out += target[i];
    else out += CIPHER_CHARS[(seed * 17 + i * 31) % CIPHER_CHARS.length];
  }
  return out;
}

function ConfettiBurst() {
  const pieces = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => ({
        left: `${(i * 97) % 100}%`,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        delay: `${(i % 6) * 45}ms`,
        dur: `${1.5 + (i % 4) * 0.2}s`,
        dx: `${((i % 7) - 3) * 24}px`,
        rot: `${(i % 2 === 0 ? 1 : -1) * (360 + (i % 5) * 90)}deg`,
      })),
    [],
  );
  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-2 z-20 h-72 overflow-hidden">
      {pieces.map((p, i) => (
        <span
          key={i}
          className="confetti absolute top-0 inline-block h-2 w-3 rounded-[2px]"
          style={
            {
              left: p.left,
              background: p.color,
              animationDelay: p.delay,
              '--confetti-dur': p.dur,
              '--confetti-x': p.dx,
              '--confetti-rot': p.rot,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Signature Perforated Raffle Ticket Winner Card                      */
/* ------------------------------------------------------------------ */

function WinnerCard({
  entry,
  slot,
  kind,
  canReroll,
  eligible,
  onReroll,
  onCopyAnnouncement,
  delayMs = 0,
}: {
  entry: Entry;
  slot: number;
  kind: 'winner' | 'alternate';
  canReroll: boolean;
  eligible: Entry[];
  onReroll: () => void;
  onCopyAnnouncement?: () => void;
  delayMs?: number;
}) {
  const [confirming, setConfirming] = useState(false);
  const [miniSpin, setMiniSpin] = useState<Entry | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!confirming) return;
    const id = window.setTimeout(() => setConfirming(false), 4500);
    return () => window.clearTimeout(id);
  }, [confirming]);

  useEffect(
    () => () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    },
    [],
  );

  const triggerReroll = () => {
    setConfirming(false);
    if (!eligible.length) {
      onReroll();
      return;
    }
    let step = 0;
    const total = 10;
    const tick = () => {
      setMiniSpin(eligible[(step * 7 + slot) % eligible.length]);
      step++;
      if (step >= total) {
        setMiniSpin(null);
        onReroll();
      } else {
        timerRef.current = window.setTimeout(tick, 55 + step * 12);
      }
    };
    tick();
  };

  const shown = miniSpin ?? entry;
  const stubCode = `#${String(slot).padStart(3, '0')}`;

  return (
    <article
      style={{ animationDelay: `${delayMs}ms` }}
      className="animate-pop-in flex overflow-hidden rounded-xl border border-black/[0.08] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:border-white/[0.08] dark:bg-[#19191b] dark:shadow-none"
    >
      {/* Signature Raffle Ticket Stub */}
      <div className="ticket-perf flex w-20 shrink-0 flex-col items-center justify-center bg-[#fafafa] px-2 py-4 text-center sm:w-24 dark:bg-[#141415]">
        <span className="font-mono text-[11px] text-[#737373] dark:text-[#85858b]">{kind === 'winner' ? 'Winner' : 'Alternate'}</span>
        <span
          className={cx(
            'mt-1 font-mono text-xl font-medium tabular-nums',
            kind === 'winner' ? 'text-[#c81e1e] dark:text-[#e5484d]' : 'text-[#525252] dark:text-[#a1a1a6]',
          )}
        >
          {stubCode}
        </span>
      </div>

      <div className="min-w-0 flex-1 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#f4f4f5] font-mono text-xs font-medium text-[#525252] dark:bg-[#232325] dark:text-[#a1a1a6]">
              {initials(shown.authorName)}
            </div>
            <span key={shown.id} className={cx('truncate text-[15px] font-medium text-[#171717] dark:text-[#ededed]', miniSpin && 'animate-slot')}>
              {shown.authorName}
            </span>
            {shown.type === 'reply' && <Badge>Reply</Badge>}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 px-2 font-mono text-xs tabular-nums text-[#737373] dark:text-[#85858b]">
              <ThumbsUp className="size-3.5" strokeWidth={1.5} /> {fmtNum(shown.likeCount)}
            </span>
            {!miniSpin && onCopyAnnouncement && (
              <Button size="sm" variant="subtle" onClick={onCopyAnnouncement} icon={<Copy className="size-4" strokeWidth={1.5} />}>
                Copy post
              </Button>
            )}
            {!miniSpin && shown.commentUrl && (
              <a
                href={shown.commentUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-8 items-center gap-1 rounded-[6px] px-2.5 text-xs text-[#525252] transition-colors duration-150 hover:bg-[#f4f4f5] hover:text-[#171717] dark:text-[#a1a1a6] dark:hover:bg-[#232325] dark:hover:text-[#ededed]"
              >
                Comment <ExternalLink className="size-3.5" strokeWidth={1.5} />
              </a>
            )}
            {!confirming ? (
              <Button
                size="sm"
                variant="ghost"
                disabled={!canReroll || !!miniSpin}
                onClick={() => setConfirming(true)}
                icon={<RefreshCw className={cx('size-4', miniSpin && 'animate-spin')} strokeWidth={1.5} />}
                title={canReroll ? 'Re-roll this slot' : 'No remaining eligible entries'}
              >
                Re-roll
              </Button>
            ) : (
              <div className="inline-flex items-center gap-1 rounded-lg border border-black/[0.08] bg-[#f4f4f5] p-0.5 dark:border-white/[0.08] dark:bg-[#232325]">
                <Button size="sm" variant="primary" onClick={triggerReroll}>
                  Confirm
                </Button>
                <button
                  type="button"
                  onClick={() => setConfirming(false)}
                  className="rounded p-1 text-[#737373] hover:text-[#171717] dark:text-[#85858b] dark:hover:text-[#ededed]"
                  aria-label="Cancel re-roll"
                >
                  <X className="size-4" strokeWidth={1.5} />
                </button>
              </div>
            )}
          </div>
        </div>

        <p className={cx('mt-3 whitespace-pre-wrap text-sm leading-6 text-[#171717] dark:text-[#ededed]', miniSpin && 'line-clamp-2 opacity-60')}>{shown.text}</p>

        {!miniSpin && (
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 font-mono text-xs tabular-nums text-[#737373] dark:text-[#85858b]">
            <span>Video {entry.videoId}</span>
            {entry.publishedAt && <span>{fmtDate(entry.publishedAt)}</span>}
            <span>ID {entry.id}</span>
          </div>
        )}
      </div>
    </article>
  );
}

/* ------------------------------------------------------------------ */
/* Live Draw Stage (The Rich Moment)                                   */
/* ------------------------------------------------------------------ */

interface StageState {
  mode: DrawMode;
  speed: DrawSpeed;
  prev: Entry;
  curr: Entry;
  next: Entry;
  target: Entry;
  slotIndex: number;
  totalSlots: number;
  slotLabel: string;
  slotProgress01: number;
  tickSeed: number;
  locked: { label: string; entry: Entry; isWinner: boolean }[];
  justLocked: boolean;
  progressPct: number;
  wheelSlices: Entry[];
  wheelWinIndex: number;
  contenders: Entry[];
}

function LockedStrip({ locked }: { locked: StageState['locked'] }) {
  if (!locked.length) return null;
  return (
    <div className="mb-5 flex flex-wrap justify-center gap-2">
      {locked.map((l, i) => (
        <div
          key={i}
          className="animate-pop-in inline-flex items-center gap-1.5 rounded-[6px] border border-white/[0.08] bg-[#19191b] px-2.5 py-1 text-xs text-[#ededed]"
        >
          {l.isWinner ? <Trophy className="size-3.5 text-amber-400" strokeWidth={1.5} /> : <Star className="size-3.5 text-[#85858b]" strokeWidth={1.5} />}
          <span className="text-[#a1a1a6]">{l.label}:</span>
          <span className="font-medium">{l.entry.authorName}</span>
        </div>
      ))}
    </div>
  );
}

function WheelStageBody({ stage }: { stage: StageState }) {
  const slices = stage.wheelSlices;
  const n = slices.length;
  const sliceDeg = 360 / n;
  const turns = stage.speed === 'dramatic' ? 8 : stage.speed === 'suspense' ? 7 : stage.speed === 'fast' ? 3 : 5;
  const targetCenterDeg = stage.wheelWinIndex * sliceDeg + sliceDeg / 2;
  const finalAngle = 360 * turns + (360 - targetCenterDeg);
  const power = stage.speed === 'dramatic' ? 4.2 : stage.speed === 'suspense' ? 3.8 : 3.2;
  const eased = 1 - Math.pow(1 - stage.slotProgress01, power);
  const rotation = stage.justLocked ? finalAngle : eased * finalAngle;

  const r = 132;
  const cx0 = 150;
  const cy0 = 150;

  return (
    <div className="my-5 flex flex-col items-center">
      <div className="relative flex items-center justify-center">
        {stage.justLocked && <div aria-hidden className="animate-shockwave pointer-events-none absolute inset-0 rounded-full border-2 border-amber-400/50" />}

        <div
          className={cx(
            'pointer-events-none absolute -top-3 left-1/2 z-20 -translate-x-1/2 transition-transform duration-75',
            !stage.justLocked && stage.tickSeed % 2 === 0 && '-rotate-6',
          )}
        >
          <svg width="28" height="30" viewBox="0 0 32 34">
            <polygon points="16,32 4,4 28,4" fill="#fbbf24" stroke="#141415" strokeWidth="2.5" strokeLinejoin="round" />
          </svg>
        </div>

        <svg viewBox="0 0 300 300" className="size-68 sm:size-76">
          <circle cx={cx0} cy={cy0} r={r + 8} fill="#19191b" stroke="rgba(255,255,255,0.14)" strokeWidth="2" />
          <g transform={`rotate(${rotation} ${cx0} ${cy0})`}>
            {slices.map((s, i) => {
              const a0 = ((i * sliceDeg - 90) * Math.PI) / 180;
              const a1 = (((i + 1) * sliceDeg - 90) * Math.PI) / 180;
              const x0 = cx0 + r * Math.cos(a0);
              const y0 = cy0 + r * Math.sin(a0);
              const x1 = cx0 + r * Math.cos(a1);
              const y1 = cy0 + r * Math.sin(a1);
              const largeArc = sliceDeg > 180 ? 1 : 0;
              const path = n === 1 ? '' : `M ${cx0} ${cy0} L ${x0} ${y0} A ${r} ${r} 0 ${largeArc} 1 ${x1} ${y1} Z`;
              const midDeg = i * sliceDeg + sliceDeg / 2 - 90;
              const isWinSlice = stage.justLocked && i === stage.wheelWinIndex;
              const label = s.authorName.length > 13 ? `${s.authorName.slice(0, 12)}…` : s.authorName;

              return (
                <g key={`${s.id}-${i}`}>
                  {n === 1 ? (
                    <circle cx={cx0} cy={cy0} r={r} fill={WHEEL_PALETTE[0]} />
                  ) : (
                    <path d={path} fill={isWinSlice ? '#d97706' : WHEEL_PALETTE[i % WHEEL_PALETTE.length]} stroke="#0f0f10" strokeWidth="1.5" />
                  )}
                  <g transform={`rotate(${midDeg} ${cx0} ${cy0})`}>
                    <text x={cx0 + r * 0.62} y={cy0 + 3.5} fill="#fff" fontSize={n > 12 ? '8.5' : '10'} fontWeight="500" textAnchor="middle">
                      {label}
                    </text>
                  </g>
                  <circle cx={x0} cy={y0} r="2.2" fill="#ededed" />
                </g>
              );
            })}
          </g>
          <circle cx={cx0} cy={cy0} r="22" fill="#0f0f10" stroke="rgba(255,255,255,0.2)" strokeWidth="2" />
          <circle cx={cx0} cy={cy0} r="6" fill="#e5484d" />
        </svg>
      </div>

      {stage.justLocked && (
        <div className="animate-lock-flash mt-3 inline-flex items-center gap-2 rounded-lg border border-white/[0.12] bg-[#19191b] px-4 py-2 text-sm font-medium text-[#ededed]">
          <Trophy className="size-4 text-amber-400" strokeWidth={1.5} /> {stage.target.authorName}
        </div>
      )}
    </div>
  );
}

function CardsStageBody({ stage }: { stage: StageState }) {
  const winningCardIdx = stage.slotIndex % 6;
  return (
    <div className="my-6">
      {!stage.justLocked ? (
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
          {Array.from({ length: 6 }, (_, i) => {
            const active = stage.tickSeed % 6 === i;
            return (
              <div
                key={i}
                style={{ animationDelay: `${i * 50}ms` }}
                className={cx(
                  'animate-card-shuffle flex aspect-[3/4] flex-col items-center justify-center rounded-xl border p-2 text-center transition-colors duration-150',
                  active ? 'border-[#e5484d] bg-[#232325]' : 'border-white/[0.08] bg-[#19191b]',
                )}
              >
                <span className="font-mono text-xs tabular-nums text-[#85858b]">#{i + 1}</span>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="animate-card-reveal mx-auto max-w-md rounded-xl border border-white/[0.16] bg-[#19191b] p-5 text-center">
          <div className="font-mono text-xs text-[#a1a1a6]">Card #{winningCardIdx + 1}</div>
          <div className="mt-2 text-2xl font-medium text-[#ededed]">{stage.target.authorName}</div>
          <p className="mt-1.5 line-clamp-2 text-xs text-[#a1a1a6]">{stage.target.text}</p>
        </div>
      )}
    </div>
  );
}

function GachaStageBody({ stage }: { stage: StageState }) {
  return (
    <div className="my-6 flex flex-col items-center">
      {!stage.justLocked ? (
        <div className="relative flex h-44 w-full max-w-md items-center justify-center overflow-hidden rounded-xl border border-white/[0.08] bg-[#141415] p-4">
          <div className="flex flex-wrap items-center justify-center gap-3">
            {CAPSULE_FILLS.map((fill, i) => {
              const hot = stage.tickSeed % CAPSULE_FILLS.length === i;
              return (
                <div
                  key={i}
                  style={{ animationDelay: `${i * 60}ms`, backgroundColor: fill }}
                  className={cx(
                    'animate-gacha-bounce relative flex size-13 items-center justify-center rounded-full transition-transform duration-150',
                    hot && 'ring-2 ring-white',
                  )}
                >
                  <div className="h-0.5 w-full bg-black/35" />
                  <div className="absolute size-3.5 rounded-full bg-white/80" />
                </div>
              );
            })}
          </div>
          <div className="absolute inset-x-0 bottom-2.5 text-center font-mono text-xs text-[#a1a1a6]">{stage.curr.authorName}</div>
        </div>
      ) : (
        <div className="animate-capsule-drop relative mx-auto w-full max-w-md rounded-xl border border-white/[0.16] bg-[#19191b] p-5 text-center">
          <div className="mx-auto flex size-11 items-center justify-center rounded-full bg-[#232325] text-amber-400">
            <Gift className="size-5" strokeWidth={1.5} />
          </div>
          <div className="mt-3 text-xs text-[#a1a1a6]">Selected capsule</div>
          <div className="mt-1 text-2xl font-medium text-[#ededed]">{stage.target.authorName}</div>
          <p className="mt-1 line-clamp-2 text-xs text-[#a1a1a6]">{stage.target.text}</p>
        </div>
      )}
    </div>
  );
}

function RaceStageBody({ stage }: { stage: StageState }) {
  const racers = stage.contenders;
  const p = stage.justLocked ? 1 : stage.slotProgress01;

  return (
    <div className="my-5 space-y-2.5 rounded-xl border border-white/[0.08] bg-[#141415] p-4">
      <div className="flex items-center justify-between font-mono text-xs text-[#85858b]">
        <span>Start</span>
        <span className="inline-flex items-center gap-1.5 text-[#a1a1a6]">
          <Flag className="size-3.5" strokeWidth={1.5} /> Finish
        </span>
      </div>

      {racers.map((r, i) => {
        const isWinner = r.id === stage.target.id;
        const wave = Math.sin(stage.tickSeed * 0.9 + i * 2.1) * 4;
        const rawPct = isWinner ? p * 92 + (p > 0.72 ? (p - 0.72) * 28 : 0) : Math.min(86, p * (72 + ((i * 11) % 14)) + wave);
        const ratio = (stage.justLocked ? (isWinner ? 100 : 72 + ((i * 7) % 16)) : Math.max(6, Math.min(96, rawPct))) / 100;

        return (
          <div key={`${r.id}-${i}`} className="flex items-center gap-2.5">
            <div className="relative h-8 flex-1 overflow-hidden rounded-lg border border-white/[0.08] bg-[#19191b]">
              <div
                className={cx(
                  'h-full w-full origin-left transition-transform duration-75',
                  isWinner && stage.justLocked ? 'bg-[#e5484d]' : 'bg-[#2b2b2e]',
                )}
                style={{ transform: `scaleX(${ratio})` }}
              />
              <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-xs font-medium text-[#ededed]">
                {r.authorName}
              </span>
            </div>
            {stage.justLocked && isWinner && <Badge tone="amber">1st</Badge>}
          </div>
        );
      })}
    </div>
  );
}

function MatrixStageBody({ stage }: { stage: StageState }) {
  const p = stage.justLocked ? 1 : stage.slotProgress01 * 0.88;
  const handle = scrambleText(stage.target.authorName, p, stage.tickSeed);
  const snippet = scrambleText(stage.target.text || '…', p * 0.9, stage.tickSeed + 7);

  return (
    <div className="my-6 rounded-xl border border-white/[0.08] bg-[#0a0a0b] p-5 font-mono text-left">
      <div className="flex items-center justify-between border-b border-white/[0.08] pb-2 text-xs tabular-nums text-[#85858b]">
        <span>csprng://slot-{stage.slotIndex + 1}</span>
        <span>{Math.round(p * 100)}%</span>
      </div>
      <div className="mt-4 space-y-2">
        <div className="text-xs text-[#85858b]">Resolving SHA-256 pool &amp; rejection-sampled uint32</div>
        <div
          className={cx(
            'rounded-lg border px-4 py-3 text-xl font-medium sm:text-2xl',
            stage.justLocked ? 'animate-lock-flash border-[#4cc38a]/40 bg-[#4cc38a]/10 text-[#4cc38a]' : 'border-white/[0.08] bg-[#141415] text-[#ededed]',
          )}
        >
          {handle}
        </div>
        <div className="line-clamp-1 text-xs text-[#a1a1a6]">{snippet}</div>
      </div>
    </div>
  );
}

function DrawStage({ stage, onSkip }: { stage: StageState; onSkip: () => void }) {
  const isSuspensePhase = !stage.justLocked && stage.slotProgress01 > 0.72 && (stage.speed === 'suspense' || stage.speed === 'dramatic');

  return (
    <div className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0f0f10] p-6 text-[#ededed] sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-xs tabular-nums text-[#a1a1a6]">
          {stage.slotLabel} · {stage.slotIndex + 1} of {stage.totalSlots}
        </span>
        {isSuspensePhase ? (
          <span className="inline-flex items-center gap-1.5 font-mono text-xs text-[#e5484d]">
            <span className="size-1.5 rounded-full bg-[#e5484d]" /> Final lock
          </span>
        ) : (
          <span className="font-mono text-xs text-[#85858b]">crypto.getRandomValues · {stage.speed}</span>
        )}
      </div>

      {stage.mode === 'wheel' ? (
        <WheelStageBody stage={stage} />
      ) : stage.mode === 'cards' ? (
        <CardsStageBody stage={stage} />
      ) : stage.mode === 'gacha' ? (
        <GachaStageBody stage={stage} />
      ) : stage.mode === 'race' ? (
        <RaceStageBody stage={stage} />
      ) : stage.mode === 'matrix' ? (
        <MatrixStageBody stage={stage} />
      ) : (
        <div className="my-6 overflow-hidden rounded-xl border border-white/[0.08] bg-[#141415] p-4">
          <div className="flex items-center justify-center gap-2 py-1.5 text-xs text-[#85858b] select-none">
            <span className="truncate font-medium">{stage.prev.authorName}</span>
            <span>—</span>
            <span className="max-w-xs truncate">{stage.prev.text}</span>
          </div>

          <div
            key={`${stage.slotIndex}-${stage.curr.id}-${stage.justLocked ? 'lock' : 'spin'}`}
            className={cx(
              'my-2 rounded-lg border px-4 py-4 text-center transition-colors duration-150',
              stage.justLocked ? 'animate-lock-flash border-white/25 bg-[#232325]' : 'animate-slot border-white/[0.08] bg-[#19191b]',
            )}
          >
            <div className="flex items-center justify-center gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#232325] font-mono text-xs font-medium text-[#ededed]">
                {initials(stage.curr.authorName)}
              </div>
              <div className="min-w-0 text-left">
                <div className="flex items-center gap-2">
                  <span className="truncate text-xl font-medium sm:text-2xl">{stage.curr.authorName}</span>
                  {stage.justLocked && (
                    <span className="inline-flex items-center gap-1 rounded-[4px] bg-[#4cc38a]/15 px-2 py-0.5 font-mono text-xs text-[#4cc38a]">
                      <Check className="size-3.5" strokeWidth={1.5} /> Locked
                    </span>
                  )}
                </div>
                <p className="mt-0.5 line-clamp-1 max-w-xl text-xs text-[#a1a1a6]">{stage.curr.text}</p>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-center gap-2 py-1.5 text-xs text-[#85858b] select-none">
            <span className="truncate font-medium">{stage.next.authorName}</span>
            <span>—</span>
            <span className="max-w-xs truncate">{stage.next.text}</span>
          </div>
        </div>
      )}

      <LockedStrip locked={stage.locked} />

      <div className="space-y-3">
        <Progress value={stage.progressPct} max={100} className="bg-[#232325]" />
        <div className="flex justify-center">
          <Button variant="secondary" size="sm" icon={<SkipForward className="size-4" strokeWidth={1.5} />} onClick={onSkip}>
            Skip animation
          </Button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Press-and-Hold Safety Confirm Modal                                 */
/* ------------------------------------------------------------------ */

function ConfirmDrawModal({
  open,
  onClose,
  onConfirm,
  isRedraw,
  mode,
  speed,
  customSeconds,
  winnersCount,
  alternatesCount,
  eligibleCount,
  onePrizePerPerson,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  isRedraw: boolean;
  mode: DrawMode;
  speed: DrawSpeed;
  customSeconds: number;
  winnersCount: number;
  alternatesCount: number;
  eligibleCount: number;
  onePrizePerPerson: boolean;
}) {
  const [holdPct, setHoldPct] = useState(0);
  const [unlocked, setUnlocked] = useState(false);
  const rafRef = useRef<number | null>(null);
  const startRef = useRef<number | null>(null);
  const HOLD_MS = 750;

  useEffect(() => {
    if (!open) {
      setHoldPct(0);
      setUnlocked(false);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    }
  }, [open]);

  const stopHold = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    startRef.current = null;
    setHoldPct(0);
  };

  const startHold = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    startRef.current = performance.now();
    const frame = (now: number) => {
      const elapsed = now - (startRef.current ?? now);
      const pct = Math.min(100, (elapsed / HOLD_MS) * 100);
      setHoldPct(pct);
      if (pct >= 100) {
        stopHold();
        onConfirm();
      } else {
        rafRef.current = requestAnimationFrame(frame);
      }
    };
    rafRef.current = requestAnimationFrame(frame);
  };

  const modeInfo = DRAW_MODE_OPTIONS.find((m) => m.value === mode) ?? DRAW_MODE_OPTIONS[0];
  const speedHint = formatSecondsHint(resolveSpeedSeconds(speed, customSeconds));

  return (
    <Modal open={open} onClose={onClose} title={isRedraw ? 'Confirm new draw' : 'Confirm draw'}>
      <div className="space-y-4 text-sm">
        {isRedraw && (
          <Alert tone="warn" title="Replacing current winners on stage">
            Previous draw winners stay recorded in Winner &amp; redraw history below.
          </Alert>
        )}

        <div className="grid grid-cols-4 gap-2 rounded-lg bg-[#f4f4f5] p-3 text-center dark:bg-[#232325]">
          <div>
            <div className="text-xs text-[#737373] dark:text-[#85858b]">Pool</div>
            <div className="mt-1 font-mono text-sm font-medium tabular-nums">{fmtNum(eligibleCount)}</div>
          </div>
          <div>
            <div className="text-xs text-[#737373] dark:text-[#85858b]">Winners</div>
            <div className="mt-1 font-mono text-sm font-medium tabular-nums">{fmtNum(winnersCount)}</div>
          </div>
          <div>
            <div className="text-xs text-[#737373] dark:text-[#85858b]">Style</div>
            <div className="mt-1 truncate text-xs font-medium">{modeInfo.label}</div>
          </div>
          <div>
            <div className="text-xs text-[#737373] dark:text-[#85858b]">Speed</div>
            <div className="mt-1 truncate font-mono text-xs font-medium tabular-nums">{speedHint}</div>
          </div>
        </div>

        <p className="text-xs leading-5 text-[#525252] dark:text-[#a1a1a6]">
          Alternates: <span className="font-mono tabular-nums">{alternatesCount}</span> · One prize per person: {onePrizePerPerson ? 'Yes' : 'No'}. Hold the button below for 0.8s to start.
        </p>

        <button
          type="button"
          onPointerDown={startHold}
          onPointerUp={stopHold}
          onPointerLeave={stopHold}
          onPointerCancel={stopHold}
          onKeyDown={(e) => {
            if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) startHold();
          }}
          onKeyUp={(e) => {
            if (e.key === ' ' || e.key === 'Enter') stopHold();
          }}
          className="relative flex h-11 w-full select-none items-center justify-center overflow-hidden rounded-lg bg-[#c81e1e] font-medium text-white transition-transform duration-150 active:scale-[0.98] dark:bg-[#ededed] dark:text-[#141415]"
        >
          <span
            aria-hidden
            className="pointer-events-none absolute inset-0 origin-left bg-black/20 dark:bg-black/15"
            style={{ transform: `scaleX(${holdPct / 100})` }}
          />
          <span className="relative z-10 flex items-center gap-2 text-sm">
            <Dices className={cx('size-4', holdPct > 0 && 'animate-spin')} strokeWidth={1.5} />
            {holdPct > 0 ? `Hold… ${Math.ceil(((100 - holdPct) / 100) * 0.8 * 10) / 10}s` : isRedraw ? `Press & hold to redraw` : `Press & hold to start draw`}
          </span>
        </button>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-black/[0.08] pt-3 dark:border-white/[0.08]">
          <Checkbox checked={unlocked} onChange={setUnlocked} label={<span className="text-xs text-[#737373] dark:text-[#85858b]">Unlock single-click start</span>} />
          <div className="flex gap-2">
            <Button size="sm" onClick={onClose}>
              Cancel
            </Button>
            {unlocked && (
              <Button size="sm" variant="primary" onClick={onConfirm}>
                Start draw
              </Button>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Winner & Redraw History (Scrollable + Filterable)                   */
/* ------------------------------------------------------------------ */

type HistoryFilter = 'all' | 'draws' | 'rerolls';

function WinnerHistorySection({
  currentDraw,
  pastDraws,
  entryById,
}: {
  currentDraw: DrawState | null;
  pastDraws: AuditLog[];
  entryById: Map<string, Entry>;
}) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [tab, setTab] = useState<HistoryFilter>('all');
  const [query, setQuery] = useState('');
  const [newestFirst, setNewestFirst] = useState(true);

  const rerolls = currentDraw?.audit.rerolls ?? [];
  const replacedById = useMemo(() => new Map((currentDraw?.replaced ?? []).map((e) => [e.id, e])), [currentDraw]);

  const q = query.trim().toLowerCase();

  const filteredRerolls = useMemo(() => {
    const indexed = rerolls.map((r, idx) => ({ r, idx }));
    const list = !q
      ? indexed
      : indexed.filter(({ r }) => {
          const oldText = (replacedById.get(r.replaced.entryId) ?? entryById.get(r.replaced.entryId))?.text ?? '';
          return (
            r.replaced.authorName.toLowerCase().includes(q) ||
            (r.replacement?.authorName.toLowerCase().includes(q) ?? false) ||
            oldText.toLowerCase().includes(q) ||
            r.replaced.videoId.toLowerCase().includes(q)
          );
        });
    return newestFirst ? [...list].reverse() : list;
  }, [rerolls, q, replacedById, entryById, newestFirst]);

  const filteredDraws = useMemo(() => {
    const indexed = pastDraws.map((h, idx) => ({ h, drawNumber: pastDraws.length - idx }));
    const list = !q
      ? indexed
      : indexed.filter(({ h }) => {
          if (h.drawId.toLowerCase().includes(q)) return true;
          const picks = [...h.winners, ...h.alternates, ...h.rerolls.map((x) => x.replaced)];
          return picks.some((p) => {
            const text = entryById.get(p.entryId)?.text ?? '';
            return p.authorName.toLowerCase().includes(q) || text.toLowerCase().includes(q) || p.videoId.toLowerCase().includes(q);
          });
        });
    return newestFirst ? list : [...list].reverse();
  }, [pastDraws, q, entryById, newestFirst]);

  if (!rerolls.length && !pastDraws.length) return null;

  const showRerolls = (tab === 'all' || tab === 'rerolls') && filteredRerolls.length > 0;
  const showDraws = (tab === 'all' || tab === 'draws') && filteredDraws.length > 0;
  const nothingFound = !showRerolls && !showDraws;

  return (
    <Card
      title={
        <span className="flex items-center gap-2">
          <ClockFading className="size-4 text-[#737373] dark:text-[#85858b]" strokeWidth={1.5} /> Winner &amp; redraw history
        </span>
      }
      subtitle="Replaced slots and earlier draws in this session"
      actions={
        <Button size="sm" variant="ghost" onClick={() => setNewestFirst((v) => !v)}>
          {newestFirst ? 'Newest first' : 'Oldest first'}
        </Button>
      }
    >
      <div className="mb-4 flex flex-wrap items-center gap-2.5">
        <Segmented<HistoryFilter>
          size="sm"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'all', label: `All (${rerolls.length + pastDraws.length})` },
            { value: 'draws', label: `Draws (${pastDraws.length})` },
            { value: 'rerolls', label: `Re-rolls (${rerolls.length})` },
          ]}
        />
        <div className="relative min-w-[12rem] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#737373] dark:text-[#85858b]" strokeWidth={1.5} />
          <input
            className={cx(inputCls, 'h-8 py-1 pr-8 pl-9 text-xs')}
            placeholder="Filter history"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-[#737373] hover:text-[#171717] dark:text-[#85858b] dark:hover:text-[#ededed]"
            >
              <X className="size-3.5" strokeWidth={1.5} />
            </button>
          )}
        </div>
      </div>

      <div className="max-h-96 space-y-5 overflow-y-auto pr-1">
        {nothingFound && <p className="py-8 text-center text-xs text-[#737373] dark:text-[#85858b]">No matching history entries</p>}

        {showRerolls && (
          <div className="space-y-2">
            <h3 className="text-xs font-medium text-[#737373] dark:text-[#85858b]">
              Replaced in current draw ({filteredRerolls.length}
              {filteredRerolls.length !== rerolls.length ? ` of ${rerolls.length}` : ''})
            </h3>
            <ol className="space-y-2">
              {filteredRerolls.map(({ r, idx }) => {
                const fullOld = replacedById.get(r.replaced.entryId) ?? entryById.get(r.replaced.entryId);
                return (
                  <li key={idx} className="rounded-lg border border-black/[0.08] bg-[#fafafa] p-3 text-xs dark:border-white/[0.08] dark:bg-[#141415]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge>
                          Re-roll #{idx + 1} · {r.kind === 'winner' ? `Winner #${r.slot}` : `Alternate #${r.slot}`}
                        </Badge>
                        <span className="line-through text-[#737373] dark:text-[#85858b]">{r.replaced.authorName}</span>
                        <span className="text-[#737373]">→</span>
                        <span className="font-medium text-[#171717] dark:text-[#ededed]">{r.replacement ? r.replacement.authorName : 'None'}</span>
                      </div>
                      <div className="flex items-center gap-2 font-mono tabular-nums text-[#737373] dark:text-[#85858b]">
                        <span>{fmtDate(r.at)}</span>
                        {r.replaced.commentUrl && (
                          <a href={r.replaced.commentUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-sans hover:text-[#171717] dark:hover:text-[#ededed]">
                            Original <ExternalLink className="size-3" strokeWidth={1.5} />
                          </a>
                        )}
                      </div>
                    </div>
                    {fullOld?.text && <p className="mt-1.5 line-clamp-2 text-[#525252] dark:text-[#a1a1a6]">{fullOld.text}</p>}
                  </li>
                );
              })}
            </ol>
          </div>
        )}

        {showDraws && (
          <div className="space-y-2">
            <h3 className="text-xs font-medium text-[#737373] dark:text-[#85858b]">
              Previous draws ({filteredDraws.length}
              {filteredDraws.length !== pastDraws.length ? ` of ${pastDraws.length}` : ''})
            </h3>
            <ul className="divide-y divide-black/[0.08] rounded-lg border border-black/[0.08] dark:divide-white/[0.08] dark:border-white/[0.08]">
              {filteredDraws.map(({ h, drawNumber }) => {
                const open = expandedId === h.drawId;
                return (
                  <li key={h.drawId} className="p-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button type="button" onClick={() => setExpandedId(open ? null : h.drawId)} className="flex min-w-0 flex-1 items-center gap-2 text-left">
                        <Badge>Draw #{drawNumber}</Badge>
                        <span className="font-mono tabular-nums text-[#525252] dark:text-[#a1a1a6]">{fmtDate(h.timestamp)}</span>
                        <span className="truncate text-[#737373] dark:text-[#85858b]">
                          — <span className="font-medium text-[#171717] dark:text-[#ededed]">{h.winners.map((w) => w.authorName).join(', ') || 'None'}</span>
                        </span>
                        {open ? <ChevronUp className="ml-auto size-4 shrink-0 text-[#737373]" strokeWidth={1.5} /> : <ChevronDown className="ml-auto size-4 shrink-0 text-[#737373]" strokeWidth={1.5} />}
                      </button>
                      <Button
                        size="sm"
                        variant="ghost"
                        icon={<Download className="size-4" strokeWidth={1.5} />}
                        onClick={() => download(`audit-${h.drawId.slice(0, 8)}-${stamp()}.json`, JSON.stringify(h, null, 2), 'application/json')}
                      >
                        JSON
                      </Button>
                    </div>

                    {open && (
                      <div className="mt-3 space-y-2 rounded-lg bg-[#f4f4f5] p-3 dark:bg-[#232325]">
                        <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-[11px] tabular-nums text-[#737373] dark:text-[#85858b]">
                          <span>Pool {fmtNum(h.eligiblePoolSize)}</span>
                          <span>Re-rolls {h.rerolls.length}</span>
                          <span>SHA-256 {h.eligibleHash.value.slice(0, 16)}…</span>
                        </div>
                        <div className="space-y-1.5">
                          {h.winners.map((w) => {
                            const full = entryById.get(w.entryId);
                            return (
                              <div key={w.entryId} className="flex flex-wrap items-start justify-between gap-2 rounded-[6px] bg-white p-2.5 dark:bg-[#19191b]">
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-2">
                                    <span className="font-mono text-[11px] text-[#c81e1e] dark:text-[#e5484d]">#{String(w.slot).padStart(3, '0')}</span>
                                    <span className="font-medium text-[#171717] dark:text-[#ededed]">{w.authorName}</span>
                                  </div>
                                  {full?.text && <p className="mt-1 line-clamp-2 text-[#525252] dark:text-[#a1a1a6]">{full.text}</p>}
                                </div>
                                {w.commentUrl && (
                                  <a href={w.commentUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[#525252] hover:text-[#171717] dark:text-[#a1a1a6] dark:hover:text-[#ededed]">
                                    Open <ExternalLink className="size-3" strokeWidth={1.5} />
                                  </a>
                                )}
                              </div>
                            );
                          })}
                          {h.alternates.map((a) => (
                            <div key={a.entryId} className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] bg-white/70 px-2.5 py-1.5 dark:bg-[#19191b]/70">
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-[11px] text-[#737373]">Alt #{a.slot}</span>
                                <span className="font-medium text-[#171717] dark:text-[#ededed]">{a.authorName}</span>
                              </div>
                              {a.commentUrl && (
                                <a href={a.commentUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[#525252] hover:text-[#171717] dark:text-[#a1a1a6] dark:hover:text-[#ededed]">
                                  Open <ExternalLink className="size-3" strokeWidth={1.5} />
                                </a>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </Card>
  );
}

function buildWheelSlices(eligible: Entry[], winner: Entry, slotSeed: number): { slices: Entry[]; winIndex: number } {
  const maxSlices = Math.min(12, Math.max(1, eligible.length));
  if (eligible.length <= maxSlices) {
    const idx = Math.max(0, eligible.findIndex((e) => e.id === winner.id));
    return { slices: eligible, winIndex: idx };
  }
  const others = eligible.filter((e) => e.id !== winner.id);
  const slices: Entry[] = [];
  const step = Math.max(1, Math.floor(others.length / (maxSlices - 1)));
  for (let i = 0; i < maxSlices - 1; i++) {
    slices.push(others[(i * step + slotSeed * 5) % others.length]);
  }
  const winIndex = (slotSeed * 3 + 2) % maxSlices;
  slices.splice(winIndex, 0, winner);
  return { slices, winIndex };
}

function buildContenders(eligible: Entry[], winner: Entry, slotSeed: number): Entry[] {
  const others = eligible.filter((e) => e.id !== winner.id).slice(0, 40);
  const picked: Entry[] = [];
  for (let i = 0; i < 4 && i < others.length; i++) {
    picked.push(others[(i * 7 + slotSeed * 3) % others.length]);
  }
  const pos = slotSeed % (picked.length + 1);
  picked.splice(pos, 0, winner);
  return picked;
}

export function DrawView() {
  const videos = useStore((s) => s.videos);
  const entries = useStore((s) => s.entries);
  const filters = useStore((s) => s.filters);
  const excludedIds = useStore((s) => s.excludedIds);
  const config = useStore((s) => s.drawConfig);
  const setConfig = useStore((s) => s.setDrawConfig);
  const drawMode = useStore((s) => s.settings.drawMode ?? 'slot');
  const setDrawMode = useStore((s) => s.setDrawMode);
  const drawSpeed = useStore((s) => s.settings.drawSpeed ?? 'dramatic');
  const setDrawSpeed = useStore((s) => s.setDrawSpeed);
  const drawCustomSeconds = useStore((s) => s.settings.drawCustomSeconds ?? 10);
  const setDrawCustomSeconds = useStore((s) => s.setDrawCustomSeconds);
  const drawSound = useStore((s) => s.settings.drawSound ?? true);
  const setDrawSound = useStore((s) => s.setDrawSound);
  const draw = useStore((s) => s.draw);
  const setDraw = useStore((s) => s.setDraw);
  const recordHistory = useStore((s) => s.recordHistory);
  const sessionHistory = useStore((s) => s.sessionHistory);
  const remoteHistory = useStore((s) => s.remoteHistory);
  const setView = useStore((s) => s.setView);
  const toast = useStore((s) => s.toast);

  const { eligible } = useFilterResult();
  const [confirmModal, setConfirmModal] = useState(false);
  const [stage, setStage] = useState<StageState | null>(null);
  const [showConfetti, setShowConfetti] = useState(false);
  const [showAudit, setShowAudit] = useState(false);

  const pendingRef = useRef<DrawState | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    },
    [],
  );

  const entryById = useMemo(() => new Map(entries.map((e) => [e.id, e])), [entries]);
  const maxPickable = useMemo(() => (config.onePrizePerPerson ? uniqueAuthors(eligible) : eligible.length), [eligible, config.onePrizePerPerson]);
  const remaining = useMemo(() => (draw ? remainingPool(eligible, draw).length : 0), [draw, eligible]);

  const pastDraws = useMemo(() => {
    const map = new Map<string, AuditLog>();
    for (const h of [...sessionHistory, ...remoteHistory]) {
      if (h.drawId !== draw?.audit.drawId && !map.has(h.drawId)) map.set(h.drawId, h);
    }
    return [...map.values()].sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));
  }, [sessionHistory, remoteHistory, draw]);

  const finishReveal = (result: DrawState) => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = null;
    pendingRef.current = null;
    setStage(null);
    setDraw(result);
    recordHistory(result.audit);
    if (drawSound) playFanfare();
    setShowConfetti(true);
    window.setTimeout(() => setShowConfetti(false), 2400);
  };

  const launchConfirmedDraw = async () => {
    setConfirmModal(false);
    if (!eligible.length) return;
    try {
      const mode = drawMode;
      const speed = drawSpeed;
      const sound = drawSound;
      const targetSec = resolveSpeedSeconds(speed, drawCustomSeconds);

      const result = await runDraw(eligible, config, {
        filters,
        videos: videos.map((v) => ({ id: v.id, title: v.title })),
        manualExclusions: excludedIds.size,
      });
      pendingRef.current = result;

      const allTargets: { label: string; entry: Entry; isWinner: boolean }[] = [
        ...result.winners.map((e, i) => ({ label: `Winner #${i + 1}`, entry: e, isWinner: true })),
        ...result.alternates.map((e, i) => ({ label: `Alternate #${i + 1}`, entry: e, isWinner: false })),
      ];
      const animatedTargets = allTargets.slice(0, 5);
      const wheelSpec = animatedTargets.map((t, idx) => buildWheelSlices(eligible, t.entry, idx + 1));
      const raceSpec = animatedTargets.map((t, idx) => buildContenders(eligible, t.entry, idx + 1));

      const slotTargetMs = Math.max(800, Math.round((targetSec * 1000) / Math.max(1, animatedTargets.length === 1 ? 1 : animatedTargets.length * 0.65)));
      const baseTicks = Math.max(12, Math.min(64, Math.round((slotTargetMs / 1000) * (mode === 'wheel' ? 6.5 : 5.5))));
      const ticksPerSlot = baseTicks;
      const totalTicks = animatedTargets.length * (ticksPerSlot + 1);
      const exp = targetSec >= 5 ? 3.0 : 2.1;
      const rawWeights = Array.from({ length: ticksPerSlot }, (_, i) => 1 + 4.5 * Math.pow(i / ticksPerSlot, exp));
      const weightSum = rawWeights.reduce((a, b) => a + b, 0) || 1;
      const tickDelays = rawWeights.map((w) => Math.max(24, Math.round((w / weightSum) * slotTargetMs)));
      const holdScale = Math.max(0.65, Math.min(1.4, targetSec / 5));

      let slotIdx = 0;
      let tickInSlot = 0;
      let globalTick = 0;
      const locked: StageState['locked'] = [];

      const pickNeighbor = (offset: number) => eligible[(globalTick + offset + eligible.length) % eligible.length];

      const step = () => {
        if (!pendingRef.current) return;
        const target = animatedTargets[slotIdx];
        if (!target) {
          finishReveal(pendingRef.current);
          return;
        }

        const isLockFrame = tickInSlot >= ticksPerSlot;
        const curr = isLockFrame ? target.entry : pickNeighbor(slotIdx * 13);
        const prev = pickNeighbor(slotIdx * 13 - 1);
        const next = pickNeighbor(slotIdx * 13 + 1);
        const wSpec = wheelSpec[slotIdx];
        const rSpec = raceSpec[slotIdx];
        globalTick++;

        if (isLockFrame) {
          if (sound) playLock();
          locked.push(target);
          setStage({
            mode,
            speed,
            prev,
            curr,
            next,
            target: target.entry,
            slotIndex: slotIdx,
            totalSlots: allTargets.length,
            slotLabel: target.label,
            slotProgress01: 1,
            tickSeed: globalTick,
            locked: [...locked],
            justLocked: true,
            progressPct: Math.round((globalTick / totalTicks) * 100),
            wheelSlices: wSpec.slices,
            wheelWinIndex: wSpec.winIndex,
            contenders: rSpec,
          });
          slotIdx++;
          tickInSlot = 0;
          const holdMs = Math.round((slotIdx >= animatedTargets.length ? 850 : 620) * holdScale);
          timerRef.current = window.setTimeout(step, holdMs);
        } else {
          const progress = tickInSlot / ticksPerSlot;
          if (sound && (tickInSlot % 2 === 0 || progress > 0.65)) {
            playTick(440 + Math.round(progress * 260));
          }
          setStage({
            mode,
            speed,
            prev,
            curr,
            next,
            target: target.entry,
            slotIndex: slotIdx,
            totalSlots: allTargets.length,
            slotLabel: target.label,
            slotProgress01: progress,
            tickSeed: globalTick,
            locked: [...locked],
            justLocked: false,
            progressPct: Math.round((globalTick / totalTicks) * 100),
            wheelSlices: wSpec.slices,
            wheelWinIndex: wSpec.winIndex,
            contenders: rSpec,
          });
          const delay = tickDelays[tickInSlot] ?? 80;
          tickInSlot++;
          timerRef.current = window.setTimeout(step, delay);
        }
      };

      step();
    } catch (e) {
      toast('error', (e as Error).message);
    }
  };

  const onReroll = (kind: 'winner' | 'alternate', slot: number) => {
    if (!draw) return;
    try {
      const next = rerollSlot(eligible, draw, kind, slot);
      setDraw(next);
      recordHistory(next.audit);
      if (drawSound) playLock();
      toast('info', `Re-rolled ${kind} #${slot}`);
    } catch (e) {
      toast('error', (e as Error).message);
    }
  };

  if (!entries.length) {
    return (
      <EmptyState
        icon={<Trophy className="size-4" strokeWidth={1.5} />}
        title="No comments loaded"
        action={
          <Button variant="primary" onClick={() => setView('videos')}>
            Go to videos
          </Button>
        }
      >
        Load comments from YouTube or upload a CSV or JSON file before running a draw
      </EmptyState>
    );
  }

  const spinning = stage !== null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] leading-[1.15] font-medium text-[#171717] sm:text-[32px] dark:text-[#ededed]">Pick winner</h1>
          <p className="mt-1 text-sm text-[#525252] dark:text-[#a1a1a6]">
            Unbiased random draw with a downloadable SHA-256 verification log
          </p>
        </div>
        <span className="font-mono text-xs tabular-nums text-[#525252] dark:text-[#a1a1a6]">
          <span className="font-medium text-[#171717] dark:text-[#ededed]">{fmtNum(eligible.length)}</span> eligible entries
        </span>
      </div>

      <div className="grid gap-6 lg:grid-cols-[21rem_minmax(0,1fr)]">
        <Card title="Draw settings" className="h-fit">
          <div className="space-y-4">
            <div>
              <span className="mb-1.5 block text-xs text-[#525252] dark:text-[#a1a1a6]">Stage style</span>
              <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Stage style">
                {DRAW_MODE_OPTIONS.map((m) => {
                  const Icon = m.icon;
                  const active = drawMode === m.value;
                  return (
                    <button
                      key={m.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      disabled={spinning}
                      onClick={() => setDrawMode(m.value)}
                      className={cx(
                        'flex flex-col items-start rounded-lg border p-2.5 text-left transition-colors duration-150',
                        active
                          ? 'border-[#171717] bg-[#f4f4f5] dark:border-[#ededed] dark:bg-[#232325]'
                          : 'border-black/[0.08] hover:bg-[#f4f4f5]/50 dark:border-white/[0.08] dark:hover:bg-[#232325]/50',
                      )}
                    >
                      <span className="flex items-center gap-2 text-xs font-medium text-[#171717] dark:text-[#ededed]">
                        <Icon className="size-4 text-[#737373] dark:text-[#85858b]" strokeWidth={1.5} />
                        {m.label}
                      </span>
                      <span className="mt-0.5 line-clamp-1 text-[11px] text-[#737373] dark:text-[#85858b]">{m.desc}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs text-[#525252] dark:text-[#a1a1a6]">
                  <Gauge className="size-4 text-[#737373] dark:text-[#85858b]" strokeWidth={1.5} /> Speed
                </span>
                <span className="font-mono text-xs tabular-nums text-[#737373] dark:text-[#85858b]">
                  {formatSecondsHint(resolveSpeedSeconds(drawSpeed, drawCustomSeconds))}
                </span>
              </div>
              <Segmented<DrawSpeed>
                size="sm"
                value={drawSpeed}
                onChange={setDrawSpeed}
                options={DRAW_SPEED_OPTIONS.map((s) => ({ value: s.value, label: s.label }))}
              />
              {drawSpeed === 'custom' && (
                <div className="mt-2.5 space-y-2 rounded-lg border border-black/[0.08] bg-[#fafafa] p-3 dark:border-white/[0.08] dark:bg-[#141415]">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <label htmlFor="custom-speed-range" className="text-[#525252] dark:text-[#a1a1a6]">
                      Custom duration
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={1}
                        max={30}
                        step={0.5}
                        disabled={spinning}
                        value={drawCustomSeconds}
                        onChange={(e) => {
                          const v = parseFloat(e.target.value);
                          if (!Number.isNaN(v)) setDrawCustomSeconds(v);
                        }}
                        aria-label="Custom duration in seconds"
                        className="h-7 w-16 rounded-[6px] border border-black/[0.12] bg-white px-2 text-right font-mono text-xs tabular-nums text-[#171717] dark:border-white/[0.12] dark:bg-[#19191b] dark:text-[#ededed]"
                      />
                      <span className="font-mono text-xs text-[#737373] dark:text-[#85858b]">sec</span>
                    </div>
                  </div>
                  <input
                    id="custom-speed-range"
                    type="range"
                    min={1}
                    max={30}
                    step={0.5}
                    disabled={spinning}
                    value={drawCustomSeconds}
                    onChange={(e) => setDrawCustomSeconds(parseFloat(e.target.value))}
                    className="h-1.5 w-full cursor-pointer accent-[#c81e1e] dark:accent-[#e5484d]"
                  />
                  <div className="flex justify-between font-mono text-[11px] tabular-nums text-[#737373] dark:text-[#85858b]">
                    <span>1s</span>
                    <span>15s</span>
                    <span>30s</span>
                  </div>
                </div>
              )}
            </div>

            <Toggle
              checked={drawSound}
              onChange={setDrawSound}
              disabled={spinning}
              label={
                <span className="inline-flex items-center gap-2">
                  {drawSound ? <Volume2 className="size-4 text-[#737373] dark:text-[#85858b]" strokeWidth={1.5} /> : <VolumeX className="size-4 text-[#737373] dark:text-[#85858b]" strokeWidth={1.5} />}
                  Sound effects
                </span>
              }
              description="Mechanical ticks, lock chime, and reveal chord"
            />

            <div className="grid grid-cols-2 gap-3 border-t border-black/[0.08] pt-3 dark:border-white/[0.08]">
              <Field label="Winners">
                <NumberInput value={config.winners} min={1} max={100} onChange={(winners) => setConfig({ winners })} />
              </Field>
              <Field label="Alternates">
                <NumberInput value={config.alternates} min={0} max={100} onChange={(alternates) => setConfig({ alternates })} />
              </Field>
            </div>

            <Toggle
              checked={config.onePrizePerPerson}
              onChange={(onePrizePerPerson) => setConfig({ onePrizePerPerson })}
              label="One prize per person"
              description="Removes an author's other comments once drawn"
            />

            {eligible.length === 0 ? (
              <Alert tone="warn">No entries match your rules. Adjust rules on the previous step.</Alert>
            ) : config.winners + config.alternates > maxPickable ? (
              <Alert tone="info">Only {fmtNum(maxPickable)} unique picks available</Alert>
            ) : null}

            <Button
              variant={draw ? 'secondary' : 'primary'}
              size="lg"
              className="w-full"
              disabled={!eligible.length || spinning}
              icon={<Lock className="size-4" strokeWidth={1.5} />}
              onClick={() => setConfirmModal(true)}
            >
              {draw ? 'Prepare new draw' : 'Prepare draw'}
            </Button>
            <p className="text-center text-xs text-[#737373] dark:text-[#85858b]">Opens hold-to-start confirmation</p>
          </div>
        </Card>

        <div className="space-y-6">
          {stage && <DrawStage stage={stage} onSkip={() => pendingRef.current && finishReveal(pendingRef.current)} />}

          {!spinning && !draw && (
            <EmptyState
              icon={<Dices className="size-4" strokeWidth={1.5} />}
              title="Stage ready"
              action={
                <Button variant="primary" disabled={!eligible.length} icon={<Dices className="size-4" strokeWidth={1.5} />} onClick={() => setConfirmModal(true)}>
                  Prepare draw ({fmtNum(eligible.length)})
                </Button>
              }
            >
              {DRAW_MODE_OPTIONS.find((m) => m.value === drawMode)?.label} ·{' '}
              {drawSpeed === 'custom'
                ? `${formatSecondsHint(drawCustomSeconds)} custom speed`
                : `${DRAW_SPEED_OPTIONS.find((s) => s.value === drawSpeed)?.label} speed`}
            </EmptyState>
          )}

          {!spinning && draw && (
            <div className="relative space-y-6">
              {showConfetti && <ConfettiBurst />}

              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-[16px] font-medium text-[#171717] dark:text-[#ededed]">Winners ({draw.winners.length})</h2>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xs tabular-nums text-[#737373] dark:text-[#85858b]">{fmtNum(remaining)} left for re-rolls</span>
                    <Button size="sm" variant="secondary" icon={<Download className="size-4" strokeWidth={1.5} />} onClick={() => setView('export')}>
                      Export
                    </Button>
                  </div>
                </div>
                {draw.winners.map((w, i) => (
                  <WinnerCard
                    key={`${w.id}-${i}`}
                    entry={w}
                    slot={i + 1}
                    kind="winner"
                    canReroll={remaining > 0}
                    eligible={eligible}
                    delayMs={Math.min(i, 5) * 50}
                    onCopyAnnouncement={() => {
                      const msg = `Congratulations ${w.authorName} — Winner #${i + 1} in our giveaway.\nComment: "${w.text.slice(0, 180)}"`;
                      navigator.clipboard?.writeText(msg).then(() => toast('success', 'Copied winner announcement'));
                    }}
                    onReroll={() => onReroll('winner', i + 1)}
                  />
                ))}
              </div>

              {draw.alternates.length > 0 && (
                <div className="space-y-3">
                  <h2 className="text-[15px] font-medium text-[#525252] dark:text-[#a1a1a6]">Alternates ({draw.alternates.length})</h2>
                  {draw.alternates.map((a, i) => (
                    <WinnerCard
                      key={`${a.id}-${i}`}
                      entry={a}
                      slot={i + 1}
                      kind="alternate"
                      canReroll={remaining > 0}
                      eligible={eligible}
                      delayMs={Math.min(i, 5) * 50}
                      onReroll={() => onReroll('alternate', i + 1)}
                    />
                  ))}
                </div>
              )}

              <Card
                title={
                  <span className="flex items-center gap-2">
                    <ShieldCheck className="size-4 text-[#737373] dark:text-[#85858b]" strokeWidth={1.5} /> Audit log
                  </span>
                }
                subtitle={`Draw ID ${draw.audit.drawId}`}
                actions={
                  <>
                    <Button
                      size="sm"
                      variant="ghost"
                      icon={<Copy className="size-4" strokeWidth={1.5} />}
                      onClick={() => navigator.clipboard?.writeText(draw.audit.eligibleHash.value).then(() => toast('success', 'Copied SHA-256 hash'))}
                    >
                      Copy hash
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      icon={<Download className="size-4" strokeWidth={1.5} />}
                      onClick={() => download(`audit-${draw.audit.drawId.slice(0, 8)}-${stamp()}.json`, JSON.stringify(draw.audit, null, 2), 'application/json')}
                    >
                      Download JSON
                    </Button>
                  </>
                }
              >
                <dl className="grid gap-3 text-xs sm:grid-cols-3">
                  <div>
                    <dt className="text-[#737373] dark:text-[#85858b]">Timestamp</dt>
                    <dd className="mt-0.5 font-mono tabular-nums text-[#171717] dark:text-[#ededed]">{fmtDate(draw.audit.timestamp)}</dd>
                  </div>
                  <div>
                    <dt className="text-[#737373] dark:text-[#85858b]">Eligible pool</dt>
                    <dd className="mt-0.5 font-mono tabular-nums text-[#171717] dark:text-[#ededed]">{fmtNum(draw.audit.eligiblePoolSize)}</dd>
                  </div>
                  <div>
                    <dt className="text-[#737373] dark:text-[#85858b]">Re-rolls</dt>
                    <dd className="mt-0.5 font-mono tabular-nums text-[#171717] dark:text-[#ededed]">{draw.audit.rerolls.length}</dd>
                  </div>
                </dl>
                <div className="mt-3 rounded-lg bg-[#f4f4f5] p-2.5 font-mono text-xs break-all text-[#525252] dark:bg-[#232325] dark:text-[#a1a1a6]">
                  <span className="text-[#737373] dark:text-[#85858b]">sha256: </span>
                  {draw.audit.eligibleHash.value}
                </div>
                <button
                  type="button"
                  className="mt-3 text-xs font-medium text-[#525252] underline decoration-black/25 underline-offset-2 hover:text-[#171717] dark:text-[#a1a1a6] dark:decoration-white/25 dark:hover:text-[#ededed]"
                  onClick={() => setShowAudit((s) => !s)}
                >
                  {showAudit ? 'Hide raw JSON' : 'Show raw JSON'}
                </button>
                {showAudit && (
                  <pre className="mt-2 max-h-72 overflow-auto rounded-lg bg-[#f4f4f5] p-3 font-mono text-xs text-[#171717] dark:bg-[#0f0f10] dark:text-[#ededed]">
                    {JSON.stringify(draw.audit, null, 2)}
                  </pre>
                )}
              </Card>
            </div>
          )}

          {!spinning && <WinnerHistorySection currentDraw={draw} pastDraws={pastDraws} entryById={entryById} />}

          {!spinning && <PromoGamesShowcase eligibleNames={eligible.map((e) => e.authorName)} />}

          {!spinning && <SupportTipBanner />}
        </div>
      </div>

      <ConfirmDrawModal
        open={confirmModal}
        onClose={() => setConfirmModal(false)}
        onConfirm={launchConfirmedDraw}
        isRedraw={!!draw}
        mode={drawMode}
        speed={drawSpeed}
        customSeconds={drawCustomSeconds}
        winnersCount={config.winners}
        alternatesCount={config.alternates}
        eligibleCount={eligible.length}
        onePrizePerPerson={config.onePrizePerPerson}
      />
    </div>
  );
}
