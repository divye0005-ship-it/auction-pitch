import { updateAnalyticsConsent } from './analytics';

export type CookieConsentChoice = 'accepted' | 'essential';

const CONSENT_STORAGE_KEY = 'auctionpitch_cookie_consent';
const ADSENSE_SCRIPT_ID = 'google-adsense-script';

declare global {
  interface Window {
    adsbygoogle?: Record<string, unknown>[] & {
      requestNonPersonalizedAds?: number;
    };
  }
}

export function normalizeAdSenseClientId(rawValue?: string): string {
  const cleaned = (rawValue || '').trim();
  if (/^ca-pub-\d{10,}$/.test(cleaned)) return cleaned;
  if (/^pub-\d{10,}$/.test(cleaned)) return `ca-${cleaned}`;
  return '';
}

export const ADSENSE_CLIENT_ID: string = normalizeAdSenseClientId(
  import.meta.env.VITE_ADSENSE_CLIENT_ID as string | undefined
);

export const ADSENSE_SLOTS = {
  hub: (import.meta.env.VITE_ADSENSE_SLOT_HUB as string | undefined)?.trim() || '',
  article: (import.meta.env.VITE_ADSENSE_SLOT_ARTICLE as string | undefined)?.trim() || '',
  results: (import.meta.env.VITE_ADSENSE_SLOT_RESULTS as string | undefined)?.trim() || '',
};

export function isAdSenseConfigured(): boolean {
  return ADSENSE_CLIENT_ID.length > 0;
}

export function getCookieConsent(): CookieConsentChoice | null {
  if (typeof window === 'undefined') return null;
  try {
    const val = localStorage.getItem(CONSENT_STORAGE_KEY);
    if (val === 'accepted' || val === 'essential') return val;
    return null;
  } catch {
    return null;
  }
}

export function saveCookieConsent(choice: CookieConsentChoice): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(CONSENT_STORAGE_KEY, choice);
  } catch {
    // Ignore storage errors in private browsing modes
  }
  updateAnalyticsConsent(choice);
  syncAdSenseWithConsent(choice);
  window.dispatchEvent(new CustomEvent('auctionpitch:consent-changed', { detail: choice }));
}

export function syncAdSenseWithConsent(choice: CookieConsentChoice | null): void {
  if (typeof window === 'undefined' || !isAdSenseConfigured()) return;
  if (!choice) return;

  window.adsbygoogle = window.adsbygoogle || [];
  // Respect user privacy choice: request non-personalized ads when only essential cookies are allowed
  window.adsbygoogle.requestNonPersonalizedAds = choice === 'essential' ? 1 : 0;

  if (document.getElementById(ADSENSE_SCRIPT_ID)) return;

  const script = document.createElement('script');
  script.id = ADSENSE_SCRIPT_ID;
  script.async = true;
  script.crossOrigin = 'anonymous';
  script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(
    ADSENSE_CLIENT_ID
  )}`;
  document.head.appendChild(script);
}
