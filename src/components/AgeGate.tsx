import { useState } from 'react';
import { MINIMUM_AGE, isAgeVerified13Plus, isBlockedUnder13, verifyBirthYear } from '../lib/compliance';
import { cx } from '../lib/format';
import { Alert, Button, Checkbox, inputCls } from './ui';

/**
 * Neutral COPPA birth-year gate rendered inline wherever personal data,
 * credentials, sign-in, or user-uploaded files are submitted.
 * Once verified (13+), renders nothing so returning adult users have zero friction.
 */
export function AgeGateInline({ onVerified }: { onVerified?: () => void }) {
  const [verified, setVerified] = useState(() => isAgeVerified13Plus());
  const [blocked, setBlocked] = useState(() => isBlockedUnder13());
  const [year, setYear] = useState('');
  const [turned13, setTurned13] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (verified && !blocked) return null;

  if (blocked) {
    return (
      <Alert tone="error" title="Age restriction (13+)">
        This service is not directed to children under {MINIMUM_AGE} years of age, and personal data or uploads cannot be accepted in this session.
      </Alert>
    );
  }

  const currentYear = new Date().getFullYear();
  const isBorderlineYear = /^\d{4}$/.test(year.trim()) && currentYear - Number(year.trim()) === MINIMUM_AGE;

  const check = () => {
    const res = verifyBirthYear(year, turned13);
    if (!res.allowed) {
      setError(res.error ?? 'Age verification failed.');
      if (res.blockedUnder13) setBlocked(true);
      return;
    }
    setError(null);
    setVerified(true);
    onVerified?.();
  };

  return (
    <div className="rounded-xl border border-black/[0.08] bg-[#fafafa] p-3.5 text-xs dark:border-white/[0.08] dark:bg-[#141415]">
      <div className="font-medium text-[#171717] dark:text-[#ededed]">Age verification (13+ required)</div>
      <p className="mt-1 leading-5 text-[#525252] dark:text-[#a1a1a6]">
        To comply with children&apos;s privacy laws (COPPA), enter your birth year before continuing. This app is not intended for children under 13.
      </p>
      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <label htmlFor="coppa-birth-year" className="sr-only">
          Birth year
        </label>
        <input
          id="coppa-birth-year"
          type="text"
          inputMode="numeric"
          maxLength={4}
          placeholder="YYYY"
          value={year}
          onChange={(e) => {
            setYear(e.target.value.replace(/[^\d]/g, '').slice(0, 4));
            setError(null);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              check();
            }
          }}
          className={cx(inputCls, 'h-8 w-28 font-mono text-xs tabular-nums')}
        />
        <Button type="button" size="sm" variant="secondary" onClick={check} disabled={year.length < 4}>
          Confirm age
        </Button>
      </div>
      {isBorderlineYear && (
        <div className="mt-2">
          <Checkbox checked={turned13} onChange={setTurned13} label="I have already had my 13th birthday" />
        </div>
      )}
      {error && <p className="mt-2 text-xs text-[#dc2626] dark:text-[#e5484d]">{error}</p>}
    </div>
  );
}
