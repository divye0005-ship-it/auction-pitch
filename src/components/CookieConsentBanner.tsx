import React, { useEffect, useState } from 'react';
import { Cookie, ShieldCheck, X } from 'lucide-react';
import {
  CookieConsentChoice,
  getCookieConsent,
  saveCookieConsent,
  syncAdSenseWithConsent,
} from '../lib/adsense';

interface CookieConsentBannerProps {
  forceOpen?: boolean;
  onCloseForceOpen?: () => void;
  onNavigate: (path: string) => void;
}

const CookieConsentBanner: React.FC<CookieConsentBannerProps> = ({
  forceOpen = false,
  onCloseForceOpen,
  onNavigate,
}) => {
  const [choice, setChoice] = useState<CookieConsentChoice | null>(() => getCookieConsent());

  useEffect(() => {
    if (choice) {
      syncAdSenseWithConsent(choice);
    }
  }, [choice]);

  const isVisible = forceOpen || choice === null;
  if (!isVisible) return null;

  const handleSelect = (nextChoice: CookieConsentChoice) => {
    saveCookieConsent(nextChoice);
    setChoice(nextChoice);
    onCloseForceOpen?.();
  };

  return (
    <div
      role="dialog"
      aria-label="Cookie and Privacy Preferences"
      data-nosnippet
      className="fixed bottom-4 inset-x-4 z-[900] max-w-3xl mx-auto"
    >
      <div className="rounded-2xl bg-[#0c1017]/95 backdrop-blur-xl border border-cyan-500/30 shadow-[0_12px_45px_rgba(0,0,0,0.75)] p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3 pr-4">
          <div className="w-9 h-9 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center shrink-0 mt-0.5">
            <Cookie className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-xs text-slate-300 leading-relaxed">
            <div className="font-black text-white uppercase tracking-wider text-[11px] flex items-center gap-1.5 mb-1">
              <ShieldCheck className="w-3.5 h-3.5 text-cyan-400" />
              <span>Privacy &amp; Cookie Notice</span>
            </div>
            <p>
              Auction Pitch uses essential storage for game rooms and preferences, Google Analytics 4 to understand site traffic, and may use Google AdSense cookies to keep the game 100% free. Read our{' '}
              <a
                href="/privacy-policy"
                onClick={(e) => {
                  e.preventDefault();
                  onCloseForceOpen?.();
                  onNavigate('/privacy-policy');
                }}
                className="text-cyan-400 underline hover:text-cyan-300 font-bold cursor-pointer"
              >
                Privacy Policy
              </a>
              .
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
          <button
            type="button"
            onClick={() => handleSelect('essential')}
            className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 text-xs font-bold transition-all cursor-pointer"
          >
            Essential Only
          </button>
          <button
            type="button"
            onClick={() => handleSelect('accepted')}
            className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 text-black text-xs font-black uppercase tracking-wider hover:opacity-95 transition-all cursor-pointer"
          >
            Accept All
          </button>
          {forceOpen && onCloseForceOpen && (
            <button
              type="button"
              onClick={onCloseForceOpen}
              aria-label="Close cookie preferences"
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default CookieConsentBanner;
