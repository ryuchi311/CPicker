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
    <Modal open={open} onClose={onClose} title="Support the creator">
      <div className="space-y-4 text-sm">
        <p className="text-[13px] leading-5 text-[#525252] dark:text-[#a1a1a6]">
          This tool is free with no subscriptions or paywalls. If it helped your channel or stream, you can leave a tip via PayPal or InstaPay.
        </p>

        <div className="rounded-xl border border-black/[0.08] bg-[#fafafa] p-4 dark:border-white/[0.08] dark:bg-[#141415]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <Badge>PayPal</Badge>
              <div className="mt-1.5 font-mono text-sm font-medium text-[#171717] dark:text-[#ededed]">{PAYPAL_LABEL}</div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="secondary"
                icon={<Copy className="size-4" strokeWidth={1.5} />}
                onClick={() => navigator.clipboard?.writeText(PAYPAL_URL).then(() => toast('success', 'Copied PayPal link'))}
              >
                Copy
              </Button>
              <a
                href={PAYPAL_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-8 items-center gap-1.5 rounded-[6px] bg-[#171717] px-3 text-xs font-medium text-white transition-colors duration-150 hover:bg-black dark:bg-[#ededed] dark:text-[#141415] dark:hover:bg-white"
              >
                Open PayPal <ExternalLink className="size-3.5" strokeWidth={1.5} />
              </a>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-black/[0.08] bg-[#fafafa] p-4 text-center dark:border-white/[0.08] dark:bg-[#141415]">
          <div className="mb-3 flex items-center justify-center gap-2">
            <Badge>InstaPay QR</Badge>
            <span className="text-xs text-[#525252] dark:text-[#a1a1a6]">Scan with your banking or e-wallet app</span>
          </div>
          <div className="mx-auto inline-block rounded-xl border border-black/[0.08] bg-white p-3">
            <img src={TIP_QR_SRC} alt="InstaPay Tip QR Code" className="size-56 object-contain sm:size-60" />
          </div>
        </div>
      </div>
    </Modal>
  );
}

export function TipHeaderButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs text-[#525252] transition-colors duration-150 hover:bg-[#f4f4f5] hover:text-[#171717] dark:text-[#a1a1a6] dark:hover:bg-[#232325] dark:hover:text-[#ededed]"
        title="Support the creator"
      >
        <Heart className="size-4 text-[#737373] dark:text-[#85858b]" strokeWidth={1.5} />
        <span className="hidden sm:inline">Tip</span>
      </button>
      <TipModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}

export function SupportTipBanner() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-black/[0.08] bg-white p-4 sm:px-5 dark:border-white/[0.08] dark:bg-[#19191b]">
        <div className="flex items-center gap-3.5">
          <button
            type="button"
            onClick={() => setOpen(true)}
            title="Enlarge InstaPay QR code"
            className="shrink-0 rounded-lg border border-black/[0.08] bg-white p-1 transition-colors duration-150 hover:border-black/[0.2]"
          >
            <img src={TIP_QR_SRC} alt="InstaPay QR code" className="size-12 object-contain" />
          </button>
          <div>
            <div className="text-sm font-medium text-[#171717] dark:text-[#ededed]">Support the creator</div>
            <div className="mt-0.5 text-xs text-[#525252] dark:text-[#a1a1a6]">
              Leave a tip via <span className="font-mono">{PAYPAL_LABEL}</span> or scan the InstaPay QR code
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={PAYPAL_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-black/[0.08] bg-[#f4f4f5] px-3 text-xs font-medium text-[#171717] transition-colors duration-150 hover:bg-zinc-200/70 dark:border-white/[0.08] dark:bg-[#232325] dark:text-[#ededed] dark:hover:bg-[#2b2b2e]"
          >
            PayPal ({PAYPAL_LABEL}) <ExternalLink className="size-3.5 text-[#737373] dark:text-[#85858b]" strokeWidth={1.5} />
          </a>
          <Button size="sm" variant="secondary" onClick={() => setOpen(true)}>
            Enlarge QR
          </Button>
        </div>
      </div>
      <TipModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}
