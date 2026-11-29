import { useState } from 'react';
import { Copy, ExternalLink, Heart } from 'lucide-react';
import { useStore } from '../store';
import { Badge, Button, Modal } from './ui';

export const PAYPAL_URL = 'https://paypal.me/checago';
export const PAYPAL_LABEL = 'paypal.me/checago';
export const TIP_QR_SRC = '/tip-qr.jpg';

export function TipModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useStore((s) => s.toast);

  return (
    <Modal open={open} onClose={onClose} title="Tip & Support the Creator">
      <div className="space-y-4 text-sm">
        <p className="leading-relaxed text-zinc-600 dark:text-zinc-300">
          This giveaway tool is <b>100% free</b> with no subscriptions or paywalls. If it helped your stream, channel, or event, tips are hugely appreciated!
        </p>

        {/* PayPal Card */}
        <div className="rounded-2xl border border-sky-200/80 bg-gradient-to-br from-sky-50/80 via-white to-indigo-50/60 p-4 dark:border-sky-900/60 dark:from-sky-950/35 dark:via-zinc-900 dark:to-indigo-950/25">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <Badge tone="blue">PayPal</Badge>
              <div className="mt-1 text-base font-bold text-zinc-900 dark:text-white">{PAYPAL_LABEL}</div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Button
                size="sm"
                variant="secondary"
                icon={<Copy className="size-3.5" />}
                onClick={() => navigator.clipboard?.writeText(PAYPAL_URL).then(() => toast('success', 'Copied PayPal link!'))}
              >
                Copy
              </Button>
              <a
                href={PAYPAL_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#0070ba] px-3 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#005ea6]"
              >
                Tip via PayPal <ExternalLink className="size-3" />
              </a>
            </div>
          </div>
        </div>

        {/* InstaPay QR Code Card */}
        <div className="rounded-2xl border border-zinc-200/80 bg-zinc-50/80 p-4 text-center dark:border-zinc-800 dark:bg-zinc-950/60">
          <div className="mb-3 flex items-center justify-center gap-2">
            <Badge tone="red">InstaPay QR</Badge>
            <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400">Scan with your banking or e-wallet app</span>
          </div>
          <div className="mx-auto inline-block rounded-2xl border border-zinc-200 bg-white p-3 shadow-sm">
            <img src={TIP_QR_SRC} alt="InstaPay Tip QR Code" className="size-56 object-contain sm:size-60" />
          </div>
        </div>
      </div>
    </Modal>
  );
}

/** Compact header button */
export function TipHeaderButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex items-center gap-1.5 rounded-xl border border-rose-200/90 bg-rose-50/80 px-2.5 py-1.5 text-xs font-semibold text-rose-700 transition-all hover:bg-rose-100/80 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-950/70"
        title="Leave a tip to support the creator"
      >
        <Heart className="size-3.5 fill-rose-500 text-rose-500" />
        <span className="hidden sm:inline">Tip</span>
      </button>
      <TipModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}

/** Inline tasteful support card with live QR preview + PayPal link */
export function SupportTipBanner() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-rose-200/70 bg-gradient-to-r from-rose-50/70 via-white to-amber-50/60 p-4 sm:px-5 dark:border-rose-900/40 dark:from-rose-950/25 dark:via-zinc-900 dark:to-amber-950/20">
        <div className="flex items-center gap-3.5">
          <button
            type="button"
            onClick={() => setOpen(true)}
            title="Click to enlarge InstaPay QR Code"
            className="group shrink-0 rounded-xl border border-zinc-200 bg-white p-1.5 shadow-2xs transition-transform hover:scale-105"
          >
            <img src={TIP_QR_SRC} alt="InstaPay QR Code" className="size-14 object-contain" />
          </button>
          <div>
            <div className="flex items-center gap-1.5 text-sm font-bold tracking-tight">
              <Heart className="size-3.5 fill-rose-500 text-rose-500" /> Support the Creator
            </div>
            <div className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
              Free tool — leave a tip via <b>{PAYPAL_LABEL}</b> or click the QR code to scan with InstaPay.
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={PAYPAL_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-[#0070ba] px-3.5 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-[#005ea6]"
          >
            PayPal ({PAYPAL_LABEL}) <ExternalLink className="size-3" />
          </a>
          <Button size="sm" variant="secondary" onClick={() => setOpen(true)}>
            Enlarge QR Code
          </Button>
        </div>
      </div>
      <TipModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}
