/**
 * Client-side legal compliance state (COPPA age screening + GDPR third-party
 * network consent). Stored locally in the user's browser only — never sent to
 * third parties.
 *
 * Per FTC COPPA guidance, age screening uses a neutral birth-year check and
 * sets a session-persistent block flag if an under-13 birth year is entered so
 * a child cannot simply refresh or re-try a higher year immediately.
 */

const AGE_OK_KEY = 'ycp.compliance.age13';
const UNDER13_BLOCK_KEY = 'ycp.compliance.blocked_u13';
const EXTERNAL_MEDIA_KEY = 'ycp.compliance.externalMedia';
const AUTH0_CONSENT_KEY = 'ycp.compliance.auth0Consent';

export const MINIMUM_AGE = 13;

export function isBlockedUnder13(): boolean {
  try {
    return sessionStorage.getItem(UNDER13_BLOCK_KEY) === '1' || localStorage.getItem(UNDER13_BLOCK_KEY) === '1';
  } catch {
    return false;
  }
}

export function isAgeVerified13Plus(): boolean {
  if (isBlockedUnder13()) return false;
  try {
    return localStorage.getItem(AGE_OK_KEY) === '1' || sessionStorage.getItem(AGE_OK_KEY) === '1';
  } catch {
    return false;
  }
}

/**
 * Evaluates a 4-digit birth year neutrally.
 * Uses conservative year math `(currentYear - birthYear)` where `currentYear - 13`
 * requires already having turned 13 — conservatively requires `age >= 14` or
 * explicit confirmation when `currentYear - birthYear === 13`.
 */
export function verifyBirthYear(
  birthYearInput: string,
  turned13ThisYear = false,
): { allowed: boolean; error?: string; blockedUnder13?: boolean } {
  if (isBlockedUnder13()) {
    return {
      allowed: false,
      blockedUnder13: true,
      error: 'Access is restricted because this service is not directed to children under 13.',
    };
  }

  const trimmed = birthYearInput.trim();
  const year = Number(trimmed);
  const currentYear = new Date().getFullYear();

  if (!/^\d{4}$/.test(trimmed) || !Number.isInteger(year) || year < 1900 || year > currentYear) {
    return { allowed: false, error: `Enter a valid 4-digit birth year (1900–${currentYear}).` };
  }

  const diff = currentYear - year;
  if (diff < MINIMUM_AGE || (diff === MINIMUM_AGE && !turned13ThisYear)) {
    try {
      sessionStorage.setItem(UNDER13_BLOCK_KEY, '1');
      localStorage.removeItem(AGE_OK_KEY);
    } catch {
      /* ignore */
    }
    return {
      allowed: false,
      blockedUnder13: true,
      error: 'Sorry, this service is not available to users under 13 years of age (COPPA).',
    };
  }

  try {
    localStorage.setItem(AGE_OK_KEY, '1');
  } catch {
    try {
      sessionStorage.setItem(AGE_OK_KEY, '1');
    } catch {
      /* ignore */
    }
  }
  return { allowed: true };
}

export function hasExternalMediaConsent(): boolean {
  try {
    return localStorage.getItem(EXTERNAL_MEDIA_KEY) === '1';
  } catch {
    return false;
  }
}

export function setExternalMediaConsent(allowed: boolean): void {
  try {
    if (allowed) localStorage.setItem(EXTERNAL_MEDIA_KEY, '1');
    else localStorage.removeItem(EXTERNAL_MEDIA_KEY);
  } catch {
    /* ignore */
  }
}

export function hasAuth0Consent(): boolean {
  try {
    return sessionStorage.getItem(AUTH0_CONSENT_KEY) === '1';
  } catch {
    return false;
  }
}

export function grantAuth0Consent(): void {
  try {
    sessionStorage.setItem(AUTH0_CONSENT_KEY, '1');
  } catch {
    /* ignore */
  }
}
