import React, { useEffect, useRef, useState } from 'react';
import {
  ADSENSE_CLIENT_ID,
  getCookieConsent,
  isAdSenseConfigured,
  syncAdSenseWithConsent,
} from '../lib/adsense';

interface AdUnitProps {
  slot: string;
  format?: 'auto' | 'horizontal' | 'rectangle';
  className?: string;
}

/**
 * Policy-safe Google AdSense responsive display container.
 * - Renders nothing until VITE_ADSENSE_CLIENT_ID and slot are configured (no empty placeholders).
 * - Waits for user cookie consent before loading or pushing ads.
 * - Strictly intended for content pages & post-game screens, never near live bidding buttons.
 */
const AdUnit: React.FC<AdUnitProps> = ({ slot, format = 'auto', className = '' }) => {
  const pushedRef = useRef(false);
  const [consent, setConsent] = useState(() => getCookieConsent());

  useEffect(() => {
    const onConsentChange = () => setConsent(getCookieConsent());
    window.addEventListener('auctionpitch:consent-changed', onConsentChange);
    return () => window.removeEventListener('auctionpitch:consent-changed', onConsentChange);
  }, []);

  useEffect(() => {
    if (!isAdSenseConfigured() || !slot || !consent || pushedRef.current) return;
    syncAdSenseWithConsent(consent);
    try {
      window.adsbygoogle = window.adsbygoogle || [];
      window.adsbygoogle.push({});
      pushedRef.current = true;
    } catch {
      // Silently ignore duplicate/blocked ad pushes (e.g. ad blockers)
    }
  }, [slot, consent]);

  if (!isAdSenseConfigured() || !slot || !consent) {
    return null;
  }

  return (
    <aside
      aria-label="Advertisement"
      className={`my-8 w-full rounded-2xl bg-[#0c1017]/60 border border-white/5 p-4 text-center overflow-hidden ${className}`}
    >
      <span className="block text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500 mb-2">
        Advertisement
      </span>
      <ins
        className="adsbygoogle block"
        style={{ display: 'block', minHeight: format === 'horizontal' ? '90px' : '250px' }}
        data-ad-client={ADSENSE_CLIENT_ID}
        data-ad-slot={slot}
        data-ad-format={format}
        data-full-width-responsive="true"
      />
    </aside>
  );
};

export default AdUnit;
