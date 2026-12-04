import type { CookieConsentChoice } from './adsense';

export const GA_MEASUREMENT_ID = 'G-XFEWD7NTE6';

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

let lastTrackedPath: string | null = null;

function callGtag(...args: unknown[]): void {
  if (typeof window === 'undefined') return;
  if (typeof window.gtag === 'function') {
    window.gtag(...args);
  } else {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push(args);
  }
}

/**
 * Syncs Google Consent Mode v2 signals whenever the user updates cookie preferences.
 */
export function updateAnalyticsConsent(choice: CookieConsentChoice): void {
  const state = choice === 'accepted' ? 'granted' : 'denied';
  callGtag('consent', 'update', {
    analytics_storage: state,
    ad_storage: state,
    ad_user_data: state,
    ad_personalization: state,
  });
}

/**
 * Sends a deduplicated GA4 page_view event for SPA route transitions.
 */
export function trackPageView(path: string, title?: string): void {
  if (typeof window === 'undefined') return;
  const normalizedPath = path || '/';
  if (lastTrackedPath === normalizedPath) return;
  lastTrackedPath = normalizedPath;

  callGtag('event', 'page_view', {
    send_to: GA_MEASUREMENT_ID,
    page_path: normalizedPath,
    page_title: title || document.title,
    page_location: window.location.href,
  });
}

/**
 * Sends non-PII product & gameplay analytics events to GA4.
 */
export function trackEvent(
  eventName: string,
  params?: Record<string, string | number | boolean>
): void {
  if (typeof window === 'undefined') return;
  callGtag('event', eventName, {
    send_to: GA_MEASUREMENT_ID,
    ...params,
  });
}
