import React, { useState } from 'react';
import { ArrowRight, Calendar, ExternalLink, MapPin, ShieldCheck, Smartphone, Ticket, UserCheck } from 'lucide-react';
import { OFFLINE_EVENT_CONFIG, buildOfflineEventUpiLinks } from '../data/offlineEvent';

interface OfflineEventBannerProps {
  variant?: 'hero' | 'compact';
  onBookTicket: () => void;
  onNavigate?: (path: string) => void;
  directUpi?: boolean;
  className?: string;
}

const OfflineEventBanner: React.FC<OfflineEventBannerProps> = ({
  variant = 'hero',
  onBookTicket,
  onNavigate,
  directUpi = false,
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const upi = buildOfflineEventUpiLinks(1);

  const handleNav = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (!onNavigate) return;
    e.preventDefault();
    onNavigate(path);
  };

  if (variant === 'compact') {
    return (
      <section
        aria-label="Offline IPL-Style Auction Event in Delhi"
        className={`rounded-2xl bg-gradient-to-br from-[#0e1526] via-[#0b101d] to-[#1a1308] border border-amber-400/45 shadow-[0_10px_30px_rgba(245,158,11,0.12)] overflow-hidden ${className}`}
      >
        <div className="grid grid-cols-1 sm:grid-cols-12 items-stretch">
          <button
            type="button"
            onClick={onBookTicket}
            className="sm:col-span-5 relative block bg-[#060912] overflow-hidden cursor-pointer group text-left"
          >
            {!imgFailed ? (
              <img
                src={OFFLINE_EVENT_CONFIG.bannerPath}
                alt={OFFLINE_EVENT_CONFIG.bannerAlt}
                onError={() => setImgFailed(true)}
                loading="lazy"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover aspect-square sm:aspect-auto group-hover:scale-[1.02] transition-transform duration-300"
              />
            ) : (
              <div className="w-full h-full min-h-[200px] flex flex-col items-center justify-center p-5 bg-gradient-to-br from-blue-950 via-slate-900 to-amber-950 text-center">
                <Ticket className="w-8 h-8 text-amber-400 mb-2" />
                <span className="text-lg font-black text-white font-display">REAL AUCTION · DELHI</span>
                <span className="text-xs font-bold text-amber-300 mt-1">Audience Ticket ₹999 Only</span>
              </div>
            )}
          </button>

          <div className="sm:col-span-7 p-4 sm:p-5 flex flex-col justify-between gap-3 text-left">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-bold text-amber-300">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 shrink-0" />
                  <span>Tentative Date: {OFFLINE_EVENT_CONFIG.tentativeDate}</span>
                </span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 shrink-0" />
                  <span>{OFFLINE_EVENT_CONFIG.venueStatus}</span>
                </span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className="text-slate-300">
                  Organized by{' '}
                  <a
                    href={OFFLINE_EVENT_CONFIG.organizerSeoSlug}
                    onClick={(e) => handleNav(e, OFFLINE_EVENT_CONFIG.organizerSeoSlug)}
                    className="text-white underline decoration-amber-400/50 hover:text-amber-300 transition-colors"
                  >
                    {OFFLINE_EVENT_CONFIG.organizerName}
                  </a>{' '}
                  (Founder,{' '}
                  <a
                    href={OFFLINE_EVENT_CONFIG.organizerCompanyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-cyan-300 hover:underline inline-flex items-center gap-0.5"
                  >
                    {OFFLINE_EVENT_CONFIG.organizerCompany}
                  </a>
                  )
                </span>
              </div>

              <h3 className="text-lg sm:text-xl font-black text-white font-display tracking-tight leading-snug text-balance">
                Real Auction – Offline IPL-Style Event in Delhi
              </h3>

              <div className="flex flex-wrap items-baseline gap-2 tabular-nums">
                <span className="text-xs text-slate-400 line-through font-bold">
                  ₹{OFFLINE_EVENT_CONFIG.originalPrice.toLocaleString('en-IN')}
                </span>
                <span className="text-2xl font-black text-amber-400 font-display">
                  ₹{OFFLINE_EVENT_CONFIG.ticketPrice} Only
                </span>
                <span className="text-[11px] font-bold text-emerald-300">Save 80% · Audience Ticket</span>
              </div>

              <p className="text-xs text-emerald-200/95 bg-emerald-500/10 border border-emerald-400/25 rounded-xl px-3 py-2 leading-relaxed flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-white">100% Refund Guarantee:</strong> If we do not get the required number of responses, your full ₹999 ticket price will be refunded.{' '}
                  <a
                    href="/terms-of-service"
                    onClick={(e) => handleNav(e, '/terms-of-service')}
                    className="text-emerald-300 underline hover:text-white font-semibold"
                  >
                    Terms &amp; Refund Policy
                  </a>
                </span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={onBookTicket}
                className="flex-1 min-w-[170px] py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 hover:brightness-105 active:scale-[0.99] text-black font-black text-xs uppercase tracking-wider inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-lg shadow-amber-500/20 whitespace-nowrap"
              >
                <Ticket className="w-4 h-4 shrink-0" />
                <span>Book ₹999 Ticket</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              </button>

              <a
                href={OFFLINE_EVENT_CONFIG.primarySeoSlug}
                onClick={(e) => handleNav(e, OFFLINE_EVENT_CONFIG.primarySeoSlug)}
                className="py-2.5 px-3.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 hover:text-white font-bold text-xs transition-colors whitespace-nowrap"
              >
                Event Details
              </a>
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Auction Pitch Presents Real Auction – Offline IPL-Style Event in Delhi"
      className={`rounded-3xl bg-gradient-to-br from-[#0c1428] via-[#0a0f1c] to-[#1a1206] border-2 border-amber-400/55 shadow-[0_18px_48px_rgba(245,158,11,0.16)] overflow-hidden ${className}`}
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
        {/* Full Event Poster Visual */}
        <button
          type="button"
          onClick={onBookTicket}
          className="lg:col-span-5 relative block bg-[#050811] overflow-hidden cursor-pointer group text-left"
        >
          {!imgFailed ? (
            <img
              src={OFFLINE_EVENT_CONFIG.bannerPath}
              alt={OFFLINE_EVENT_CONFIG.bannerAlt}
              onError={() => setImgFailed(true)}
              loading="eager"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover aspect-square lg:aspect-auto group-hover:scale-[1.02] transition-transform duration-300"
            />
          ) : (
            <div className="w-full h-full min-h-[280px] flex flex-col items-center justify-center p-6 bg-gradient-to-br from-blue-950 via-slate-900 to-amber-950 text-center">
              <Ticket className="w-10 h-10 text-amber-400 mb-3" />
              <span className="text-2xl font-black text-white font-display">REAL AUCTION · DELHI</span>
              <span className="text-sm font-bold text-amber-300 mt-1">Offline IPL-Style Event · ₹999 Only</span>
            </div>
          )}
        </button>

        {/* Event Details, Organizer & Refund Guarantee */}
        <div className="lg:col-span-7 p-5 sm:p-7 flex flex-col justify-between gap-5 text-left">
          <div className="space-y-3.5">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-bold text-amber-300">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 shrink-0" />
                <span>Tentative Date: {OFFLINE_EVENT_CONFIG.tentativeDate}</span>
              </span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                <span>{OFFLINE_EVENT_CONFIG.venueStatus}</span>
              </span>
            </div>

            <div>
              <h2 className="text-2xl sm:text-3xl font-black text-white font-display tracking-tight leading-tight text-balance">
                Auction Pitch Presents: Real Auction in Delhi
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed mt-2">
                Step off the screen and raise a real bidding paddle in Delhi! Experience live auction action, compete for exciting prizes, and network with passionate cricket fans in person.
              </p>
            </div>

            {/* Organizer Attribution */}
            <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-3.5 flex items-start gap-3">
              <UserCheck className="w-5 h-5 text-cyan-400 shrink-0 mt-0.5" />
              <div className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                Organized by{' '}
                <a
                  href={OFFLINE_EVENT_CONFIG.organizerSeoSlug}
                  onClick={(e) => handleNav(e, OFFLINE_EVENT_CONFIG.organizerSeoSlug)}
                  className="font-bold text-white hover:text-amber-300 underline decoration-white/30 transition-colors"
                >
                  {OFFLINE_EVENT_CONFIG.organizerName}
                </a>{' '}
                — Creator of Auction Pitch &amp; Founder of{' '}
                <a
                  href={OFFLINE_EVENT_CONFIG.organizerCompanyUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold text-cyan-300 hover:text-cyan-200 inline-flex items-center gap-1 underline decoration-cyan-400/40"
                >
                  <span>{OFFLINE_EVENT_CONFIG.organizerCompany}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
                .
              </div>
            </div>

            {/* Pricing & 4 Highlights */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex items-baseline gap-2.5 tabular-nums">
                <span className="text-sm font-bold text-slate-400 line-through">
                  ₹{OFFLINE_EVENT_CONFIG.originalPrice.toLocaleString('en-IN')}
                </span>
                <span className="text-3xl sm:text-4xl font-black text-amber-400 font-display">
                  ₹{OFFLINE_EVENT_CONFIG.ticketPrice}
                </span>
                <span className="text-xs font-bold text-amber-200 uppercase tracking-wider">
                  Audience Ticket · Save 80%
                </span>
              </div>
            </div>

            {/* Explicit 100% Refund Guarantee Box */}
            <div className="rounded-2xl bg-emerald-500/10 border border-emerald-400/30 p-3.5 flex items-start gap-2.5 text-xs text-emerald-100 leading-relaxed">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <strong className="text-white">100% Refund Guarantee:</strong> If we do not receive the required minimum number of responses to host the offline event, your full ₹999 ticket price will be refunded. Read full{' '}
                <a
                  href="/terms-of-service"
                  onClick={(e) => handleNav(e, '/terms-of-service')}
                  className="text-emerald-300 hover:text-white underline font-semibold"
                >
                  Terms &amp; Refund Conditions
                </a>
                .
              </div>
            </div>
          </div>

          {directUpi ? (
            <div className="space-y-2.5 pt-1">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <a
                  href={upi.any}
                  target={upi.linkTarget}
                  rel={upi.linkTarget ? 'noopener noreferrer' : undefined}
                  className="flex-1 py-3.5 px-6 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 hover:brightness-105 active:scale-[0.99] text-black font-black text-xs sm:text-sm uppercase tracking-wider inline-flex items-center justify-center gap-2 transition-all shadow-lg shadow-amber-500/25 whitespace-nowrap"
                >
                  <Smartphone className="w-4 h-4 shrink-0" />
                  <span>Buy Ticket · Pay ₹999 via UPI</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </a>

                <button
                  type="button"
                  onClick={onBookTicket}
                  className="py-3.5 px-5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-white font-bold text-xs uppercase tracking-wider text-center transition-colors cursor-pointer whitespace-nowrap"
                >
                  Confirm Seat / QR
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <a
                  href={upi.gpay}
                  target={upi.linkTarget}
                  rel={upi.linkTarget ? 'noopener noreferrer' : undefined}
                  className="py-2 px-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-[11px] font-bold text-center transition-colors"
                >
                  Pay via GPay · ₹999
                </a>
                <a
                  href={upi.phonepe}
                  target={upi.linkTarget}
                  rel={upi.linkTarget ? 'noopener noreferrer' : undefined}
                  className="py-2 px-2 rounded-xl bg-purple-500/20 hover:bg-purple-500/30 border border-purple-400/35 text-purple-100 text-[11px] font-bold text-center transition-colors"
                >
                  PhonePe · ₹999
                </a>
                <a
                  href={upi.paytm}
                  target={upi.linkTarget}
                  rel={upi.linkTarget ? 'noopener noreferrer' : undefined}
                  className="py-2 px-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/35 text-cyan-100 text-[11px] font-bold text-center transition-colors"
                >
                  Paytm · ₹999
                </a>
              </div>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onBookTicket}
                className="flex-1 py-3.5 px-6 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 hover:brightness-105 active:scale-[0.99] text-black font-black text-xs sm:text-sm uppercase tracking-wider inline-flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg shadow-amber-500/25 whitespace-nowrap"
              >
                <Ticket className="w-4 h-4 shrink-0" />
                <span>Book Your Ticket Now · ₹999</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>

              <a
                href={OFFLINE_EVENT_CONFIG.primarySeoSlug}
                onClick={(e) => handleNav(e, OFFLINE_EVENT_CONFIG.primarySeoSlug)}
                className="py-3.5 px-5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-white font-bold text-xs uppercase tracking-wider text-center transition-colors whitespace-nowrap"
              >
                Full Delhi Event Guide
              </a>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export default OfflineEventBanner;
