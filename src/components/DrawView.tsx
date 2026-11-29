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
  Flame,
  Gauge,
  Gift,
  Hash,
  Lock,
  RefreshCw,
  Search,
  ShieldCheck,
  SkipForward,
  Sparkles,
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

const CONFETTI_COLORS = ['#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#8b5cf6', '#ec4899', '#eab308', '#06b6d4'];
const WHEEL_PALETTE = ['#e11d48', '#d97706', '#059669', '#2563eb', '#7c3aed', '#db2777', '#0891b2', '#ea580c'];
const CAPSULE_COLORS = ['from-rose-500 to-pink-600', 'from-amber-400 to-orange-500', 'from-emerald-400 to-teal-600', 'from-sky-400 to-indigo-600', 'from-violet-500 to-purple-700'];
const AVATAR_GRADIENTS = [
  'from-rose-500 to-orange-500',
  'from-amber-500 to-yellow-500',
  'from-emerald-500 to-teal-500',
  'from-sky-500 to-indigo-500',
  'from-violet-500 to-fuchsia-500',
  'from-pink-500 to-rose-500',
];
const CIPHER_CHARS = '░▒▓█@#$%&*0123456789ABCDEF<>?';

export const DRAW_MODE_OPTIONS: { value: DrawMode; label: string; desc: string; icon: typeof Dices }[] = [
  { value: 'slot', label: 'Slot Drum', desc: '3-row spotlight reel', icon: Dices },
  { value: 'wheel', label: 'Fortune Wheel', desc: 'Spinning prize wheel', icon: CircleDot },
  { value: 'cards', label: 'Mystery Cards', desc: 'Shuffle & 3D flip', icon: Sparkles },
  { value: 'gacha', label: 'Capsule Drop', desc: 'Gacha prize dome', icon: Gift },
  { value: 'race', label: 'Finalist Race', desc: 'Sprint to finish line', icon: Flag },
  { value: 'matrix', label: 'Cyber Decrypt', desc: 'Terminal cipher lock', icon: Hash },
];

export const DRAW_SPEED_OPTIONS: { value: DrawSpeed; label: string; hint: string; mult: number; ticks: number }[] = [
  { value: 'fast', label: 'Fast', hint: '~1.5s', mult: 0.55, ticks: 14 },
  { value: 'normal', label: 'Normal', hint: '~3s', mult: 1, ticks: 24 },
  { value: 'suspense', label: 'Suspense', hint: '~5.5s', mult: 1.75, ticks: 32 },
  { value: 'dramatic', label: 'Dramatic', hint: '~8s', mult: 2.5, ticks: 40 },
];

function avatarGradient(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return AVATAR_GRADIENTS[h % AVATAR_GRADIENTS.length];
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

/* ------------------------------------------------------------------ */
/* Confetti burst                                                      */
/* ------------------------------------------------------------------ */

function ConfettiBurst() {
  const pieces = useMemo(
    () =>
      Array.from({ length: 40 }, (_, i) => ({
        left: `${(i * 97) % 100}%`,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        delay: `${(i % 9) * 50}ms`,
        dur: `${1.5 + (i % 5) * 0.22}s`,
        dx: `${((i % 7) - 3) * 28}px`,
        rot: `${(i % 2 === 0 ? 1 : -1) * (420 + (i % 5) * 110)}deg`,
        round: i % 3 === 0,
        wide: i % 4 === 1,
      })),
    [],
  );
  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-2 z-20 h-80 overflow-hidden">
      {pieces.map((p, i) => (
        <span
          key={i}
          className={cx('confetti absolute top-0 inline-block', p.round ? 'size-2.5 rounded-full' : p.wide ? 'h-2 w-4 rounded-xs' : 'size-2.5 rounded-xs')}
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
/* Winner / Alternate Card                                             */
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

  return (
    <article
      style={{ animationDelay: `${delayMs}ms` }}
      className={cx(
        'animate-pop-in relative overflow-hidden rounded-2xl border p-4 shadow-sm transition-shadow sm:p-5',
        kind === 'winner'
          ? 'border-amber-300/90 bg-gradient-to-br from-amber-50/90 via-white to-rose-50/40 shadow-amber-500/5 dark:border-amber-700/70 dark:from-amber-950/35 dark:via-zinc-900 dark:to-zinc-900'
          : 'border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900',
      )}
    >
      {kind === 'winner' && slot === 1 && !miniSpin && (
        <div aria-hidden className="animate-shimmer pointer-events-none absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-transparent via-amber-300/20 to-transparent" />
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className={cx('flex size-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-xs font-bold text-white shadow-sm', avatarGradient(shown.authorName))}>
            {initials(shown.authorName)}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={kind === 'winner' ? 'amber' : 'zinc'}>
                {kind === 'winner' ? (
                  <>
                    <Trophy className="size-3" /> Winner #{slot}
                  </>
                ) : (
                  `Alternate #${slot}`
                )}
              </Badge>
              <span key={shown.id} className={cx('truncate font-semibold', miniSpin && 'animate-slot text-brand-600 dark:text-brand-400')}>
                {shown.authorName}
              </span>
              {shown.type === 'reply' && <Badge tone="blue">Reply</Badge>}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2 py-0.5 text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
            <ThumbsUp className="size-3" /> {fmtNum(shown.likeCount)}
          </span>
          {!miniSpin && onCopyAnnouncement && (
            <Button size="sm" variant="subtle" onClick={onCopyAnnouncement} icon={<Copy className="size-3.5" />} title="Copy congratulation post for YouTube">
              Copy post
            </Button>
          )}
          {!miniSpin && shown.commentUrl && (
            <a
              href={shown.commentUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-brand-600 hover:bg-brand-50 dark:text-brand-500 dark:hover:bg-brand-600/10"
            >
              Open <ExternalLink className="size-3" />
            </a>
          )}
          {!confirming ? (
            <Button
              size="sm"
              variant="ghost"
              disabled={!canReroll || !!miniSpin}
              onClick={() => setConfirming(true)}
              icon={<RefreshCw className={cx('size-3.5', miniSpin && 'animate-spin')} />}
              title={canReroll ? 'Re-roll this slot (asks confirmation)' : 'No remaining eligible entries'}
            >
              Re-roll
            </Button>
          ) : (
            <div className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 p-0.5 dark:border-amber-800 dark:bg-amber-950/60">
              <Button size="sm" variant="primary" onClick={triggerReroll} icon={<RefreshCw className="size-3" />}>
                Confirm re-roll
              </Button>
              <button
                type="button"
                onClick={() => setConfirming(false)}
                className="rounded p-1 text-zinc-500 hover:bg-zinc-200/60 dark:hover:bg-zinc-800"
                aria-label="Cancel re-roll"
              >
                <X className="size-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>

      <p className={cx('mt-3 whitespace-pre-wrap text-sm leading-relaxed text-zinc-800 dark:text-zinc-200', miniSpin && 'line-clamp-2 opacity-60')}>{shown.text}</p>

      {!miniSpin && (
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-500">
          <span>Video: {entry.videoId}</span>
          {entry.publishedAt && <span>Posted: {fmtDate(entry.publishedAt)}</span>}
          <span className="font-mono text-[11px]">ID: {entry.id}</span>
        </div>
      )}
    </article>
  );
}

/* ------------------------------------------------------------------ */
/* Shared Stage State + 6 Distinct Visual Stages                       */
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
    <div className="relative z-10 mb-5 flex flex-wrap justify-center gap-2">
      {locked.map((l, i) => (
        <div
          key={i}
          className={cx(
            'animate-pop-in inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold',
            l.isWinner ? 'border-amber-400/50 bg-amber-400/15 text-amber-200' : 'border-zinc-600 bg-zinc-800/80 text-zinc-200',
          )}
        >
          {l.isWinner ? <Trophy className="size-3 text-amber-400" /> : <Star className="size-3 text-zinc-400" />}
          <span>{l.label}:</span>
          <span className="text-white">{l.entry.authorName}</span>
        </div>
      ))}
    </div>
  );
}

/** Mode 2: SVG Spinning Fortune Wheel */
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
    <div className="relative z-10 my-5 flex flex-col items-center">
      <div className="relative flex items-center justify-center">
        {stage.justLocked && (
          <div aria-hidden className="animate-shockwave pointer-events-none absolute inset-0 rounded-full border-4 border-amber-400/60" />
        )}

        <div
          className={cx(
            'pointer-events-none absolute -top-3 left-1/2 z-20 -translate-x-1/2 drop-shadow-[0_4px_8px_rgba(0,0,0,0.7)] transition-transform duration-75',
            !stage.justLocked && stage.tickSeed % 2 === 0 && '-rotate-6',
          )}
        >
          <svg width="32" height="34" viewBox="0 0 32 34">
            <polygon points="16,32 3,4 29,4" fill="#fbbf24" stroke="#78350f" strokeWidth="2.5" strokeLinejoin="round" />
            <circle cx="16" cy="9" r="3" fill="#fef3c7" />
          </svg>
        </div>

        <svg viewBox="0 0 300 300" className="size-68 drop-shadow-2xl sm:size-76">
          <circle cx={cx0} cy={cy0} r={r + 10} fill="#18181b" stroke="#fbbf24" strokeWidth="4" />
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
                    <path d={path} fill={isWinSlice ? '#f59e0b' : WHEEL_PALETTE[i % WHEEL_PALETTE.length]} stroke="#18181b" strokeWidth="1.5" />
                  )}
                  <g transform={`rotate(${midDeg} ${cx0} ${cy0})`}>
                    <text x={cx0 + r * 0.62} y={cy0 + 3.5} fill="#fff" fontSize={n > 12 ? '8.5' : '10'} fontWeight="700" textAnchor="middle">
                      {label}
                    </text>
                  </g>
                  <circle cx={x0} cy={y0} r="2.8" fill="#fde68a" stroke="#78350f" strokeWidth="1" />
                </g>
              );
            })}
          </g>
          <circle cx={cx0} cy={cy0} r="24" fill="#18181b" stroke="#fbbf24" strokeWidth="3.5" />
          <circle cx={cx0} cy={cy0} r="10" fill="#fbbf24" />
        </svg>
      </div>

      {stage.justLocked && (
        <div className="animate-lock-flash mt-3 inline-flex items-center gap-2 rounded-xl border border-amber-400 bg-amber-400/20 px-4 py-2 text-sm font-bold text-amber-200">
          <Trophy className="size-4 text-amber-400" /> {stage.target.authorName}
        </div>
      )}
    </div>
  );
}

/** Mode 3: 3D Mystery Cards Pack Flip */
function CardsStageBody({ stage }: { stage: StageState }) {
  const winningCardIdx = stage.slotIndex % 6;
  return (
    <div className="relative z-10 my-6">
      {!stage.justLocked ? (
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
          {Array.from({ length: 6 }, (_, i) => {
            const active = stage.tickSeed % 6 === i;
            return (
              <div
                key={i}
                style={{ animationDelay: `${i * 55}ms` }}
                className={cx(
                  'animate-card-shuffle flex aspect-[3/4] flex-col items-center justify-center rounded-2xl border p-2 text-center transition-all',
                  active
                    ? 'scale-105 border-amber-400 bg-gradient-to-br from-amber-500/30 via-brand-600/30 to-violet-600/30 shadow-lg shadow-amber-500/20'
                    : 'border-white/15 bg-gradient-to-br from-zinc-800 to-zinc-900 opacity-75',
                )}
              >
                <Sparkles className={cx('size-6', active ? 'text-amber-300' : 'text-zinc-500')} />
                <span className="mt-2 font-mono text-[10px] tracking-widest text-zinc-400 uppercase">Mystery</span>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="animate-card-reveal relative mx-auto max-w-md rounded-2xl border-2 border-amber-400 bg-gradient-to-br from-amber-500/25 via-zinc-900 to-rose-500/20 p-5 text-center shadow-2xl shadow-amber-500/20">
          <div className="mx-auto inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-0.5 text-[11px] font-bold text-zinc-950">
            <Sparkles className="size-3" /> CARD #{winningCardIdx + 1} REVEALED
          </div>
          <div className={cx('mx-auto mt-3 flex size-12 items-center justify-center rounded-full bg-gradient-to-br text-base font-bold text-white shadow', avatarGradient(stage.target.authorName))}>
            {initials(stage.target.authorName)}
          </div>
          <div className="mt-2 text-2xl font-extrabold">{stage.target.authorName}</div>
          <p className="mt-1 line-clamp-2 text-xs text-zinc-300">{stage.target.text}</p>
        </div>
      )}
    </div>
  );
}

/** Mode 4: Capsule / Gacha Prize Drop */
function GachaStageBody({ stage }: { stage: StageState }) {
  return (
    <div className="relative z-10 my-6 flex flex-col items-center">
      {!stage.justLocked ? (
        <div className="relative flex h-44 w-full max-w-md items-center justify-center overflow-hidden rounded-3xl border-2 border-white/15 bg-gradient-to-b from-white/10 to-black/40 p-4 backdrop-blur">
          <div className="flex flex-wrap items-center justify-center gap-3">
            {CAPSULE_COLORS.map((grad, i) => {
              const hot = stage.tickSeed % CAPSULE_COLORS.length === i;
              return (
                <div
                  key={i}
                  style={{ animationDelay: `${i * 75}ms` }}
                  className={cx(
                    'animate-gacha-bounce relative flex size-14 items-center justify-center rounded-full bg-gradient-to-br shadow-lg transition-transform',
                    grad,
                    hot && 'scale-115 ring-3 ring-amber-300',
                  )}
                >
                  <div className="h-0.5 w-full bg-black/30" />
                  <div className="absolute size-4 rounded-full border-2 border-white/70 bg-white/30" />
                </div>
              );
            })}
          </div>
          <div className="absolute inset-x-0 bottom-2 text-center font-mono text-[11px] tracking-widest text-amber-300/80 uppercase">
            Mixing capsules… {stage.curr.authorName}
          </div>
        </div>
      ) : (
        <div className="animate-capsule-drop relative mx-auto w-full max-w-md rounded-2xl border-2 border-amber-400 bg-gradient-to-b from-amber-500/20 via-zinc-900 to-zinc-950 p-5 text-center shadow-2xl">
          <div aria-hidden className="animate-shockwave pointer-events-none absolute top-1/2 left-1/2 size-32 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-amber-400" />
          <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-gradient-to-br from-amber-400 to-orange-500 text-zinc-950 shadow-lg">
            <Gift className="size-7" />
          </div>
          <div className="mt-3 text-xs font-bold tracking-wider text-amber-300 uppercase">Golden Capsule Opened!</div>
          <div className="mt-1 text-2xl font-extrabold">{stage.target.authorName}</div>
          <p className="mt-1 line-clamp-2 text-xs text-zinc-300">{stage.target.text}</p>
        </div>
      )}
    </div>
  );
}

/** Mode 5: Finalist Sprint Race */
function RaceStageBody({ stage }: { stage: StageState }) {
  const racers = stage.contenders;
  const p = stage.justLocked ? 1 : stage.slotProgress01;

  return (
    <div className="relative z-10 my-5 space-y-2.5 rounded-2xl border border-white/10 bg-black/45 p-4">
      <div className="flex items-center justify-between text-[11px] font-semibold text-zinc-400 uppercase">
        <span>Start</span>
        <span className="flex items-center gap-1 text-amber-300">
          <Flag className="size-3" /> Finish Line
        </span>
      </div>

      {racers.map((r, i) => {
        const isWinner = r.id === stage.target.id;
        // Deterministic bouncy lane progress; winner surges ahead near the finish
        const wave = Math.sin(stage.tickSeed * 0.9 + i * 2.1) * 4;
        const rawPct = isWinner
          ? p * 92 + (p > 0.72 ? (p - 0.72) * 28 : 0)
          : Math.min(86, p * (72 + ((i * 11) % 14)) + wave);
        const pct = stage.justLocked ? (isWinner ? 100 : 72 + ((i * 7) % 16)) : Math.max(4, Math.min(96, rawPct));

        return (
          <div key={`${r.id}-${i}`} className="relative flex items-center gap-2.5">
            <div className="relative h-8 flex-1 overflow-hidden rounded-full border border-white/10 bg-zinc-900/90">
              {/* Checkered finish line */}
              <div aria-hidden className="absolute inset-y-0 right-2 w-1.5 bg-gradient-to-b from-amber-400 via-white to-amber-400 opacity-60" />
              {/* Racer bar */}
              <div
                className={cx(
                  'flex h-full items-center justify-end rounded-full pr-2 transition-[width] duration-75',
                  isWinner && stage.justLocked ? 'bg-gradient-to-r from-amber-500 to-rose-500' : 'bg-gradient-to-r from-zinc-700 to-zinc-600',
                )}
                style={{ width: `${pct}%` }}
              >
                <span className={cx('flex size-6 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-[10px] font-bold text-white shadow', avatarGradient(r.authorName))}>
                  {initials(r.authorName)}
                </span>
              </div>
              <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-xs font-semibold text-white drop-shadow">
                {r.authorName}
              </span>
            </div>
            {stage.justLocked && isWinner && (
              <Badge tone="amber" className="shrink-0">
                <Trophy className="size-3" /> 1st
              </Badge>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** Mode 6: Cyber Matrix / Hacker Decrypt */
function MatrixStageBody({ stage }: { stage: StageState }) {
  const p = stage.justLocked ? 1 : stage.slotProgress01 * 0.88;
  const handle = scrambleText(stage.target.authorName, p, stage.tickSeed);
  const snippet = scrambleText(stage.target.text || '…', p * 0.9, stage.tickSeed + 7);

  return (
    <div className="relative z-10 my-6 rounded-2xl border border-emerald-500/40 bg-black/80 p-5 font-mono text-left shadow-inner">
      <div className="flex items-center justify-between border-b border-emerald-500/20 pb-2 text-[11px] text-emerald-400/80">
        <span>root@csprng://decrypt-winner --slot={stage.slotIndex + 1}</span>
        <span>{Math.round(p * 100)}%</span>
      </div>
      <div className="mt-4 space-y-2">
        <div className="text-xs text-emerald-500/70">&gt; resolving sha256 pool &amp; rejection-sampled uint32…</div>
        <div
          className={cx(
            'rounded-xl border px-4 py-3 text-xl font-bold tracking-wider sm:text-2xl',
            stage.justLocked ? 'animate-lock-flash border-amber-400 bg-amber-400/15 text-amber-300' : 'border-emerald-500/30 bg-emerald-950/30 text-emerald-300',
          )}
        >
          {handle}
        </div>
        <div className="line-clamp-1 text-xs text-emerald-200/70">&gt; payload: {snippet}</div>
      </div>
    </div>
  );
}

/** Stage Shell */
function DrawStage({ stage, onSkip }: { stage: StageState; onSkip: () => void }) {
  const isSuspensePhase = !stage.justLocked && stage.slotProgress01 > 0.72 && (stage.speed === 'suspense' || stage.speed === 'dramatic');

  return (
    <div
      className={cx(
        'relative overflow-hidden rounded-3xl border bg-gradient-to-b from-zinc-900 via-zinc-950 to-zinc-900 p-6 text-white shadow-2xl transition-colors sm:p-8',
        isSuspensePhase ? 'border-rose-500/70' : 'border-amber-500/40',
      )}
    >
      <div aria-hidden className="animate-stage-pulse pointer-events-none absolute -top-24 left-1/2 size-72 -translate-x-1/2 rounded-full bg-brand-600/25 blur-3xl" />
      <div aria-hidden className="animate-stage-pulse pointer-events-none absolute -bottom-24 left-1/3 size-64 rounded-full bg-amber-500/20 blur-3xl" />

      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-xs font-semibold text-amber-300">
          <Sparkles className="size-3.5" /> {stage.slotLabel} ({stage.slotIndex + 1} of {stage.totalSlots})
        </span>
        {isSuspensePhase ? (
          <span className="inline-flex animate-pulse items-center gap-1 rounded-full bg-rose-500/20 px-2.5 py-0.5 text-xs font-bold text-rose-300">
            <Flame className="size-3.5" /> FINAL LOCK…
          </span>
        ) : (
          <span className="font-mono text-xs text-zinc-400">CSPRNG · {stage.speed.toUpperCase()}</span>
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
        <div className="relative z-10 my-6 overflow-hidden rounded-2xl border border-white/10 bg-black/40 p-4 backdrop-blur">
          <div className="flex items-center justify-center gap-2 py-1.5 text-xs text-zinc-500 opacity-50 select-none">
            <span className="truncate font-medium">{stage.prev.authorName}</span>
            <span>—</span>
            <span className="max-w-xs truncate">{stage.prev.text}</span>
          </div>

          <div
            key={`${stage.slotIndex}-${stage.curr.id}-${stage.justLocked ? 'lock' : 'spin'}`}
            className={cx(
              'relative my-2 rounded-xl border px-4 py-4 text-center transition-colors',
              stage.justLocked
                ? 'animate-lock-flash border-amber-400 bg-gradient-to-r from-amber-500/25 via-amber-400/15 to-amber-500/25'
                : isSuspensePhase
                  ? 'animate-slot border-rose-400/40 bg-rose-500/10'
                  : 'animate-slot border-white/15 bg-white/5',
            )}
          >
            <div className="flex items-center justify-center gap-3">
              <div className={cx('flex size-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-sm font-bold text-white shadow', avatarGradient(stage.curr.authorName))}>
                {initials(stage.curr.authorName)}
              </div>
              <div className="min-w-0 text-left">
                <div className="flex items-center gap-2">
                  <span className="truncate text-xl font-extrabold tracking-tight sm:text-2xl">{stage.curr.authorName}</span>
                  {stage.justLocked && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2 py-0.5 text-[11px] font-bold text-zinc-950">
                      <Check className="size-3" /> LOCKED
                    </span>
                  )}
                </div>
                <p className="mt-0.5 line-clamp-1 max-w-xl text-xs text-zinc-300">{stage.curr.text}</p>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-center gap-2 py-1.5 text-xs text-zinc-500 opacity-50 select-none">
            <span className="truncate font-medium">{stage.next.authorName}</span>
            <span>—</span>
            <span className="max-w-xs truncate">{stage.next.text}</span>
          </div>
        </div>
      )}

      <LockedStrip locked={stage.locked} />

      <div className="relative z-10 space-y-3">
        <Progress value={stage.progressPct} max={100} className="bg-white/10" />
        <div className="flex justify-center">
          <Button variant="secondary" size="sm" icon={<SkipForward className="size-4" />} onClick={onSkip}>
            Skip animation
          </Button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Press-and-Hold / Safety Confirm Modal                              */
/* ------------------------------------------------------------------ */

function ConfirmDrawModal({
  open,
  onClose,
  onConfirm,
  isRedraw,
  mode,
  speed,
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
  const speedInfo = DRAW_SPEED_OPTIONS.find((s) => s.value === speed) ?? DRAW_SPEED_OPTIONS[1];

  return (
    <Modal open={open} onClose={onClose} title={isRedraw ? 'Confirm new draw (redraw)' : 'Ready to pick winners?'}>
      <div className="space-y-4 text-sm">
        {isRedraw && (
          <Alert tone="warn" title="Replacing active draw on stage">
            Your previous draw winners are automatically saved in <b>Winner &amp; Redraw History</b> below so nothing is lost.
          </Alert>
        )}

        <div className="grid grid-cols-4 gap-2 rounded-xl bg-zinc-100 p-3 text-center dark:bg-zinc-800/70">
          <div>
            <div className="text-[11px] text-zinc-500">Pool</div>
            <div className="mt-0.5 text-base font-bold tabular-nums">{fmtNum(eligibleCount)}</div>
          </div>
          <div>
            <div className="text-[11px] text-zinc-500">Winners</div>
            <div className="mt-0.5 text-base font-bold tabular-nums">{fmtNum(winnersCount)}</div>
          </div>
          <div>
            <div className="text-[11px] text-zinc-500">Style</div>
            <div className="mt-0.5 truncate text-xs font-bold">{modeInfo.label}</div>
          </div>
          <div>
            <div className="text-[11px] text-zinc-500">Speed</div>
            <div className="mt-0.5 truncate text-xs font-bold">
              {speedInfo.label} ({speedInfo.hint})
            </div>
          </div>
        </div>

        <p className="text-xs text-zinc-500">
          Alternates: <b>{alternatesCount}</b> · One prize per person: <b>{onePrizePerPerson ? 'Yes' : 'No'}</b>. To prevent accidental clicks, <b>press &amp; hold</b> the launch button below.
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
          className="relative flex h-12 w-full select-none items-center justify-center overflow-hidden rounded-xl bg-brand-600 font-semibold text-white shadow-md transition-transform active:scale-[0.99]"
        >
          <span aria-hidden className="pointer-events-none absolute inset-y-0 left-0 bg-amber-400/35 transition-none" style={{ width: `${holdPct}%` }} />
          <span className="relative z-10 flex items-center gap-2">
            <Dices className={cx('size-5', holdPct > 0 && 'animate-spin')} />
            {holdPct > 0 ? `Hold… ${Math.ceil(((100 - holdPct) / 100) * 0.8 * 10) / 10}s` : isRedraw ? `Press & Hold to Redraw (${modeInfo.label})` : `Press & Hold to Start (${modeInfo.label})`}
          </span>
        </button>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200 pt-3 dark:border-zinc-800">
          <Checkbox checked={unlocked} onChange={setUnlocked} label={<span className="text-xs text-zinc-500">Or unlock single-click button</span>} />
          <div className="flex gap-2">
            <Button size="sm" onClick={onClose}>
              Cancel
            </Button>
            {unlocked && (
              <Button size="sm" variant="primary" onClick={onConfirm}>
                Start draw now
              </Button>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Winner & Redraw History Section                                     */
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
          <ClockFading className="size-4 text-brand-600 dark:text-brand-500" /> Winner &amp; redraw history
        </span>
      }
      subtitle="Every replaced slot and previous draw in this session (or synced account) is preserved here"
      actions={
        <Button size="sm" variant="ghost" onClick={() => setNewestFirst((v) => !v)}>
          {newestFirst ? 'Newest first' : 'Oldest first'}
        </Button>
      }
    >
      {/* Filter & Search Toolbar */}
      <div className="mb-4 flex flex-wrap items-center gap-2.5">
        <Segmented<HistoryFilter>
          size="sm"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'all', label: `All (${rerolls.length + pastDraws.length})` },
            { value: 'draws', label: `Previous Draws (${pastDraws.length})` },
            { value: 'rerolls', label: `Slot Re-rolls (${rerolls.length})` },
          ]}
        />
        <div className="relative min-w-[12rem] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-zinc-400" />
          <input
            className={cx(inputCls, 'h-8 py-1 pr-8 pl-8 text-xs')}
            placeholder="Filter by winner name, comment, or video…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear history search"
              className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Scrollable History Body */}
      <div className="max-h-96 space-y-5 overflow-y-auto pr-1">
        {nothingFound && (
          <p className="py-8 text-center text-xs text-zinc-500">
            No history entries match {q ? `“${query.trim()}”` : 'this filter'}.
          </p>
        )}

        {showRerolls && (
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold tracking-wide text-zinc-500 uppercase">
              Replaced in current draw ({filteredRerolls.length}
              {filteredRerolls.length !== rerolls.length ? ` of ${rerolls.length}` : ''})
            </h3>
            <ol className="space-y-2">
              {filteredRerolls.map(({ r, idx }) => {
                const fullOld = replacedById.get(r.replaced.entryId) ?? entryById.get(r.replaced.entryId);
                return (
                  <li key={idx} className="rounded-xl border border-amber-200/80 bg-amber-50/40 p-3 text-xs dark:border-amber-900/50 dark:bg-amber-950/20">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge tone="amber">
                          Re-roll #{idx + 1} · {r.kind === 'winner' ? `Winner #${r.slot}` : `Alternate #${r.slot}`}
                        </Badge>
                        <span className="line-through opacity-75">{r.replaced.authorName}</span>
                        <span className="text-zinc-400">→</span>
                        <b className="text-zinc-900 dark:text-zinc-100">{r.replacement ? r.replacement.authorName : '(no eligible left)'}</b>
                      </div>
                      <div className="flex items-center gap-2 text-zinc-500">
                        <span>{fmtDate(r.at)}</span>
                        {r.replaced.commentUrl && (
                          <a href={r.replaced.commentUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 text-brand-600 hover:underline dark:text-brand-400">
                            Original <ExternalLink className="size-3" />
                          </a>
                        )}
                      </div>
                    </div>
                    {fullOld?.text && <p className="mt-1.5 line-clamp-2 text-zinc-600 dark:text-zinc-400">“{fullOld.text}”</p>}
                  </li>
                );
              })}
            </ol>
          </div>
        )}

        {showDraws && (
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold tracking-wide text-zinc-500 uppercase">
              Previous draws ({filteredDraws.length}
              {filteredDraws.length !== pastDraws.length ? ` of ${pastDraws.length}` : ''})
            </h3>
            <ul className="divide-y divide-zinc-200 rounded-xl border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
              {filteredDraws.map(({ h, drawNumber }) => {
                const open = expandedId === h.drawId;
                return (
                  <li key={h.drawId} className="p-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button type="button" onClick={() => setExpandedId(open ? null : h.drawId)} className="flex min-w-0 flex-1 items-center gap-2 text-left">
                        <Badge tone="zinc">Draw #{drawNumber}</Badge>
                        <span className="font-semibold">{fmtDate(h.timestamp)}</span>
                        <span className="truncate text-zinc-500">
                          — Winners: <b className="text-zinc-800 dark:text-zinc-200">{h.winners.map((w) => w.authorName).join(', ') || 'none'}</b>
                        </span>
                        {open ? <ChevronUp className="ml-auto size-4 shrink-0 text-zinc-400" /> : <ChevronDown className="ml-auto size-4 shrink-0 text-zinc-400" />}
                      </button>
                      <Button
                        size="sm"
                        variant="ghost"
                        icon={<Download className="size-3.5" />}
                        onClick={() => download(`audit-${h.drawId.slice(0, 8)}-${stamp()}.json`, JSON.stringify(h, null, 2), 'application/json')}
                      >
                        Audit JSON
                      </Button>
                    </div>

                    {open && (
                      <div className="mt-3 space-y-2 rounded-lg bg-zinc-50 p-3 dark:bg-zinc-800/50">
                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-zinc-500">
                          <span>Eligible pool: {fmtNum(h.eligiblePoolSize)}</span>
                          <span>Re-rolls: {h.rerolls.length}</span>
                          <span className="font-mono">SHA-256: {h.eligibleHash.value.slice(0, 16)}…</span>
                        </div>
                        <div className="space-y-1.5">
                          {h.winners.map((w) => {
                            const full = entryById.get(w.entryId);
                            return (
                              <div key={w.entryId} className="flex flex-wrap items-start justify-between gap-2 rounded-md bg-white p-2 dark:bg-zinc-900">
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5">
                                    <Badge tone="amber">Winner #{w.slot}</Badge>
                                    <b>{w.authorName}</b>
                                  </div>
                                  {full?.text && <p className="mt-1 line-clamp-2 text-zinc-600 dark:text-zinc-400">{full.text}</p>}
                                </div>
                                {w.commentUrl && (
                                  <a href={w.commentUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 text-brand-600 hover:underline dark:text-brand-400">
                                    Open <ExternalLink className="size-3" />
                                  </a>
                                )}
                              </div>
                            );
                          })}
                          {h.alternates.map((a) => (
                            <div key={a.entryId} className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-white/70 px-2 py-1.5 dark:bg-zinc-900/60">
                              <div className="flex items-center gap-1.5">
                                <Badge tone="zinc">Alternate #{a.slot}</Badge>
                                <span className="font-medium">{a.authorName}</span>
                              </div>
                              {a.commentUrl && (
                                <a href={a.commentUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 text-brand-600 hover:underline dark:text-brand-400">
                                  Open <ExternalLink className="size-3" />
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

/** Build up to 12 wheel wedges containing the true target winner plus sampled eligible entries. */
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

/** Build 5 contenders for the Finalist Race mode (winner + 4 sampled). */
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

/* ------------------------------------------------------------------ */
/* Main DrawView                                                       */
/* ------------------------------------------------------------------ */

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
      const speedSpec = DRAW_SPEED_OPTIONS.find((s) => s.value === speed) ?? DRAW_SPEED_OPTIONS[1];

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

      const baseTicks = animatedTargets.length === 1 ? speedSpec.ticks : Math.max(10, Math.floor((speedSpec.ticks + 8) / animatedTargets.length));
      const ticksPerSlot = mode === 'wheel' ? Math.round(baseTicks * 1.25) : baseTicks;
      const totalTicks = animatedTargets.length * (ticksPerSlot + 1);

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
          const holdMs = Math.round((slotIdx >= animatedTargets.length ? 850 : 620) * Math.min(1.4, speedSpec.mult));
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
          tickInSlot++;
          // Exponential deceleration for suspense & dramatic modes
          const exp = speed === 'dramatic' || speed === 'suspense' ? 3.0 : 2.1;
          const baseDelay = mode === 'wheel' ? 42 : 34;
          const delay = Math.round((baseDelay + Math.pow(progress, exp) * 185) * speedSpec.mult);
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
      toast('info', `Re-rolled ${kind} #${slot}. Replaced entry saved in Winner History.`);
    } catch (e) {
      toast('error', (e as Error).message);
    }
  };

  if (!entries.length) {
    return (
      <EmptyState
        icon={<Trophy className="size-6" />}
        title="No comments loaded yet"
        action={
          <Button variant="primary" onClick={() => setView('videos')}>
            Add videos
          </Button>
        }
      >
        Load comments from YouTube, import a file, or try the sample dataset before running a draw.
      </EmptyState>
    );
  }

  const spinning = stage !== null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Pick Your Giveaway Winner</h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            100% fair random draw — every qualified entry has an equal chance, with a downloadable fairness proof.
          </p>
        </div>
        <Badge tone={eligible.length ? 'green' : 'red'} className="px-3 py-1 text-xs">
          {fmtNum(eligible.length)} qualified entries
        </Badge>
      </div>

      <div className="grid gap-6 lg:grid-cols-[22rem_minmax(0,1fr)]">
        <Card title="Draw settings" className="h-fit">
          <div className="space-y-4">
            {/* 6 Animation Modes */}
            <div>
              <span className="mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400">Draw animation style</span>
              <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Draw animation style">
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
                        'flex flex-col items-start rounded-xl border p-2.5 text-left transition-all',
                        active
                          ? 'border-brand-500 bg-brand-50/70 ring-1 ring-brand-500/40 dark:bg-brand-600/15'
                          : 'border-zinc-200 hover:border-zinc-300 dark:border-zinc-800 dark:hover:border-zinc-700',
                      )}
                    >
                      <span className="flex items-center gap-1.5 text-xs font-semibold">
                        <Icon className={cx('size-3.5', active ? 'text-brand-600 dark:text-brand-400' : 'text-zinc-500')} />
                        {m.label}
                      </span>
                      <span className="mt-0.5 line-clamp-1 text-[10px] text-zinc-500 dark:text-zinc-400">{m.desc}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Speed & Suspense Control */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="flex items-center gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  <Gauge className="size-3.5" /> Speed &amp; suspense
                </span>
                <span className="text-[11px] font-medium text-zinc-500">{DRAW_SPEED_OPTIONS.find((s) => s.value === drawSpeed)?.hint}</span>
              </div>
              <Segmented<DrawSpeed>
                size="sm"
                value={drawSpeed}
                onChange={setDrawSpeed}
                options={DRAW_SPEED_OPTIONS.map((s) => ({ value: s.value, label: s.label }))}
              />
            </div>

            {/* Sound Effects Toggle */}
            <Toggle
              checked={drawSound}
              onChange={setDrawSound}
              disabled={spinning}
              label={
                <span className="inline-flex items-center gap-1.5">
                  {drawSound ? <Volume2 className="size-3.5 text-brand-500" /> : <VolumeX className="size-3.5 text-zinc-400" />}
                  Stage sound effects
                </span>
              }
              description="Tick, lock-in chime, and fanfare (synth audio)."
            />

            <div className="grid grid-cols-2 gap-3 border-t border-zinc-200/80 pt-3 dark:border-zinc-800">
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
              description="Once an author wins, their other comments are removed."
            />

            {eligible.length === 0 ? (
              <Alert tone="warn">No entries match your current filters. Adjust filters on the previous step.</Alert>
            ) : config.winners + config.alternates > maxPickable ? (
              <Alert tone="info">Only {fmtNum(maxPickable)} unique picks available — will fill as many slots as possible.</Alert>
            ) : null}

            <Button
              variant={draw ? 'secondary' : 'primary'}
              size="lg"
              className="w-full"
              disabled={!eligible.length || spinning}
              icon={<Lock className="size-4" />}
              onClick={() => setConfirmModal(true)}
            >
              {draw ? 'Prepare new draw…' : 'Prepare draw…'}
            </Button>
            <p className="text-center text-[11px] text-zinc-500">Protected against accidental clicks — asks confirmation before spinning.</p>
          </div>
        </Card>

        <div className="space-y-5">
          {stage && <DrawStage stage={stage} onSkip={() => pendingRef.current && finishReveal(pendingRef.current)} />}

          {!spinning && !draw && (
            <EmptyState
              icon={<Dices className="size-6" />}
              title="Stage armed & waiting"
              action={
                <Button variant="primary" disabled={!eligible.length} icon={<Dices className="size-4" />} onClick={() => setConfirmModal(true)}>
                  Prepare draw ({fmtNum(eligible.length)} eligible)
                </Button>
              }
            >
              Mode: <b>{DRAW_MODE_OPTIONS.find((m) => m.value === drawMode)?.label}</b> · Speed: <b>{DRAW_SPEED_OPTIONS.find((s) => s.value === drawSpeed)?.label}</b>. Nothing starts until you confirm.
            </EmptyState>
          )}

          {!spinning && draw && (
            <div className="relative space-y-5">
              {showConfetti && <ConfettiBurst />}

              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-bold tracking-tight">🎉 Winners ({draw.winners.length})</h2>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-zinc-500">{fmtNum(remaining)} left for re-rolls</span>
                    <Button size="sm" variant="secondary" icon={<Download className="size-3.5" />} onClick={() => setView('export')}>
                      Save / Export →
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
                    delayMs={i * 90}
                    onCopyAnnouncement={() => {
                      const msg = `🎉 Congratulations ${w.authorName}! You won Winner #${i + 1} in our giveaway!\nWinning comment: "${w.text.slice(0, 180)}"`;
                      navigator.clipboard?.writeText(msg).then(() => toast('success', 'Copied winner announcement! Ready to paste on YouTube.'));
                    }}
                    onReroll={() => onReroll('winner', i + 1)}
                  />
                ))}
              </div>

              {draw.alternates.length > 0 && (
                <div className="space-y-3">
                  <h2 className="text-base font-semibold text-zinc-600 dark:text-zinc-400">Backup alternates ({draw.alternates.length})</h2>
                  {draw.alternates.map((a, i) => (
                    <WinnerCard
                      key={`${a.id}-${i}`}
                      entry={a}
                      slot={i + 1}
                      kind="alternate"
                      canReroll={remaining > 0}
                      eligible={eligible}
                      delayMs={(draw.winners.length + i) * 80}
                      onReroll={() => onReroll('alternate', i + 1)}
                    />
                  ))}
                </div>
              )}

              <Card
                title={
                  <span className="flex items-center gap-2">
                    <ShieldCheck className="size-4 text-emerald-500" /> Verifiable audit log
                  </span>
                }
                subtitle={`Draw ID: ${draw.audit.drawId}`}
                actions={
                  <>
                    <Button
                      size="sm"
                      variant="ghost"
                      icon={<Copy className="size-3.5" />}
                      onClick={() => navigator.clipboard?.writeText(draw.audit.eligibleHash.value).then(() => toast('success', 'Copied SHA-256 hash.'))}
                    >
                      Copy hash
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      icon={<Download className="size-3.5" />}
                      onClick={() => download(`audit-${draw.audit.drawId.slice(0, 8)}-${stamp()}.json`, JSON.stringify(draw.audit, null, 2), 'application/json')}
                    >
                      Export JSON
                    </Button>
                  </>
                }
              >
                <dl className="grid gap-3 text-xs sm:grid-cols-3">
                  <div>
                    <dt className="text-zinc-500">Timestamp</dt>
                    <dd className="mt-0.5 font-medium">{fmtDate(draw.audit.timestamp)}</dd>
                  </div>
                  <div>
                    <dt className="text-zinc-500">Eligible pool</dt>
                    <dd className="mt-0.5 font-medium">{fmtNum(draw.audit.eligiblePoolSize)} entries</dd>
                  </div>
                  <div>
                    <dt className="text-zinc-500">Re-rolls</dt>
                    <dd className="mt-0.5 font-medium">{draw.audit.rerolls.length}</dd>
                  </div>
                </dl>
                <div className="mt-3 rounded-lg bg-zinc-100 p-2.5 font-mono text-[11px] break-all dark:bg-zinc-800">
                  <span className="text-zinc-500">SHA-256: </span>
                  {draw.audit.eligibleHash.value}
                </div>
                <button className="mt-3 text-xs font-medium text-brand-600 hover:underline dark:text-brand-500" onClick={() => setShowAudit((s) => !s)}>
                  {showAudit ? 'Hide raw JSON' : 'Show raw JSON (no API key inside)'}
                </button>
                {showAudit && <pre className="mt-2 max-h-72 overflow-auto rounded-lg bg-zinc-100 p-3 text-[11px] dark:bg-zinc-950">{JSON.stringify(draw.audit, null, 2)}</pre>}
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
        winnersCount={config.winners}
        alternatesCount={config.alternates}
        eligibleCount={eligible.length}
        onePrizePerPerson={config.onePrizePerPerson}
      />
    </div>
  );
}
