import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Copy,
  Check,
  Wallet,
  ShieldCheck,
  Watch,
  AlertCircle,
  ExternalLink,
  CheckCircle2,
  QrCode,
  Smartphone,
  Gift,
} from 'lucide-react';
import { EventTicketSlot, IplTeamCode, TournamentEventDoc, UserProfile } from '../types';
import { AUCTION_FORMAT_RULES, IPL_TEAM_MAP, MINI_AUCTION_CONFIG } from '../data/iplTeams';
import { eventService, formatEventStartLabel } from '../services/eventService';
import { sanitizeUserError } from '../lib/errorMessages';
import TeamLogo from './TeamLogo';

interface MiniAuctionCheckoutModalProps {
  isOpen: boolean;
  eventDoc: TournamentEventDoc | null;
  teamCode: IplTeamCode | null;
  slotNumber: 1 | 2;
  user: UserProfile | null;
  onClose: () => void;
  onRequireLogin: () => void;
  onBooked: (updatedEvent: TournamentEventDoc, ticket: EventTicketSlot) => void;
}

const MiniAuctionCheckoutModal: React.FC<MiniAuctionCheckoutModalProps> = ({
  isOpen,
  eventDoc,
  teamCode,
  slotNumber,
  user,
  onClose,
  onRequireLogin,
  onBooked,
}) => {
  const [step, setStep] = useState<'pay' | 'confirm'>('pay');
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [showQrOnMobile, setShowQrOnMobile] = useState(false);
  const [returnedFromApp, setReturnedFromApp] = useState(false);
  const [utr, setUtr] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const leftForPaymentAtRef = useRef<number | null>(null);

  useEffect(() => {
    if (isOpen) {
      setStep('pay');
      setShowQrOnMobile(false);
      setReturnedFromApp(false);
      setUtr('');
      setErrorMsg(null);
      setSubmitting(false);
      leftForPaymentAtRef.current = null;
    }
  }, [isOpen, teamCode, slotNumber, eventDoc?.eventId]);

  useEffect(() => {
    if (!isOpen || step !== 'confirm') return;
    const handleVisibility = () => {
      if (document.hidden) {
        leftForPaymentAtRef.current = Date.now();
      } else if (leftForPaymentAtRef.current) {
        const elapsed = Date.now() - leftForPaymentAtRef.current;
        if (elapsed >= 2000) {
          setReturnedFromApp(true);
        }
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [isOpen, step]);

  if (!isOpen || !teamCode || !eventDoc) return null;

  const team = IPL_TEAM_MAP[teamCode];
  const isFreeEvent = eventDoc.dealPrice === 0;
  const dealPrice = eventDoc.dealPrice ?? MINI_AUCTION_CONFIG.dealPrice;
  const originalPrice = eventDoc.originalPrice ?? (isFreeEvent ? 0 : MINI_AUCTION_CONFIG.megaOriginalPrice);
  const dateLabel = formatEventStartLabel(eventDoc.startTimeIso);

  const isAndroid =
    typeof navigator !== 'undefined' && /android/i.test(navigator.userAgent);
  const isInIframe =
    typeof window !== 'undefined' && window.self !== window.top;

  const upiQuery = [
    `pa=${encodeURIComponent(MINI_AUCTION_CONFIG.upiId)}`,
    `pn=${encodeURIComponent(MINI_AUCTION_CONFIG.upiPayeeName)}`,
    `am=${dealPrice}.00`,
    `cu=INR`,
    `tn=${encodeURIComponent(`${eventDoc.title} ${teamCode} Seat ${slotNumber}`)}`,
  ].join('&');

  const upiLinks = {
    any: `upi://pay?${upiQuery}`,
    gpay: isAndroid
      ? `intent://pay?${upiQuery}#Intent;scheme=upi;package=com.google.android.apps.nbu.paisa.user;end`
      : `tez://upi/pay?${upiQuery}`,
    phonepe: isAndroid
      ? `intent://pay?${upiQuery}#Intent;scheme=upi;package=com.phonepe.app;end`
      : `phonepe://pay?${upiQuery}`,
    paytm: isAndroid
      ? `intent://pay?${upiQuery}#Intent;scheme=upi;package=net.one97.paytm;end`
      : `paytmmp://pay?${upiQuery}`,
  };

  const linkTarget = isInIframe ? '_blank' : undefined;

  const handleCopyUpi = async () => {
    try {
      await navigator.clipboard.writeText(MINI_AUCTION_CONFIG.upiId);
      setCopiedUpi(true);
      setTimeout(() => setCopiedUpi(false), 2000);
    } catch {
      setErrorMsg(`Copy manually: ${MINI_AUCTION_CONFIG.upiId}`);
    }
  };

  const handleUpiLinkClick = () => {
    setErrorMsg(null);
    leftForPaymentAtRef.current = Date.now();
    window.setTimeout(() => {
      setStep('confirm');
    }, 600);
  };

  const handleConfirmPass = async () => {
    if (!user) {
      onRequireLogin();
      return;
    }
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const { event, ticket } = await eventService.claimTeamTicket(
        teamCode,
        user,
        isFreeEvent ? 'FREE_ENTRY' : utr,
        eventDoc.eventId
      );
      setUtr('');
      onBooked(event, ticket);
    } catch (err: any) {
      const { message } = sanitizeUserError(
        err,
        'Could not confirm your pass right now. Please try again.'
      );
      setErrorMsg(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[1050] bg-black/85 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`Book ${team.name} Team Pass`}
    >
      <div className="w-full max-w-lg rounded-3xl bg-[#0b0f17] border border-white/15 shadow-2xl overflow-hidden my-auto">
        {/* Top Franchise Header */}
        <div
          className="relative px-6 py-5 border-b border-white/10 flex items-center justify-between gap-4"
          style={{
            background: `linear-gradient(135deg, ${team.primaryColor}33 0%, #0b0f17 75%)`,
          }}
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <TeamLogo code={teamCode} size="md" />
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-amber-400 tracking-wide truncate">
                {eventDoc.title} · {dateLabel}
              </p>
              <h2 className="text-lg sm:text-xl font-extrabold text-white truncate font-display">
                {team.name}
              </h2>
              <p className="text-xs text-slate-300">
                {slotNumber === 1 ? 'Lead Franchise Owner (Seat 1)' : 'Co-Owner Partner (Seat 2)'} ·{' '}
                <span className={isFreeEvent ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                  {isFreeEvent ? 'Free Open Seat' : 'Only 1 Slot Left'}
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close checkout"
            className="p-2 rounded-xl bg-white/5 hover:bg-white/15 text-slate-300 hover:text-white transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[82vh] overflow-y-auto">
          {/* Deal Price + Prize Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-white/[0.04] border border-white/10">
            <div>
              <span
                className={`block text-[11px] font-bold uppercase tracking-wider ${
                  isFreeEvent ? 'text-emerald-400' : 'text-amber-400'
                }`}
              >
                {isFreeEvent ? 'Free Official Event' : 'Limited-Time Deal'}
              </span>
              <div className="flex items-baseline gap-2.5 mt-0.5 tabular-nums">
                {!isFreeEvent && originalPrice > dealPrice && (
                  <span className="text-sm font-bold text-slate-500 line-through">
                    ₹{originalPrice}
                  </span>
                )}
                <span className="text-3xl font-extrabold text-white font-display">
                  {isFreeEvent ? 'FREE' : `₹${dealPrice}`}
                </span>
                {isFreeEvent ? (
                  <span className="text-xs font-semibold text-emerald-400">₹0 Entry</span>
                ) : (
                  <span className="text-xs font-semibold text-emerald-400">Save 82%</span>
                )}
              </div>
            </div>
            <div className="text-right">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-300">
                <Watch className="w-4 h-4 text-amber-400" />
                <span>Prize: {eventDoc.prizeLabel}</span>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                ₹{eventDoc.purseCrore} Cr Purse · {eventDoc.minSquadSize}–{eventDoc.maxSquadSize} Players · Max {eventDoc.maxOverseas} OS
              </p>
            </div>
          </div>

          <div
            className={`px-3.5 py-2.5 rounded-xl border text-[11px] font-semibold leading-relaxed ${
              isFreeEvent
                ? 'bg-emerald-500/10 border-emerald-400/25 text-emerald-200'
                : 'bg-amber-500/10 border-amber-400/25 text-amber-200'
            }`}
          >
            {eventDoc.auctionType === 'mega' || !isFreeEvent
              ? AUCTION_FORMAT_RULES.megaFull
              : AUCTION_FORMAT_RULES.miniFull}
          </div>

          {isFreeEvent ? (
            /* FREE (₹0) INSTANT 1-CLICK CLAIM FLOW */
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-400/30 flex items-start gap-3 text-xs text-emerald-100">
                <Gift className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-bold text-white text-sm">
                    Free Entry — Instant Franchise Allotment
                  </p>
                  <p className="text-slate-300 leading-relaxed">
                    No payment needed! Confirm below to immediately lock <strong className="text-white">{team.name}</strong> (Seat #{slotNumber}) for{' '}
                    <strong className="text-emerald-300">{eventDoc.title}</strong>.
                  </p>
                </div>
              </div>

              {errorMsg && (
                <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-200 text-xs font-semibold flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <button
                type="button"
                onClick={handleConfirmPass}
                disabled={submitting}
                className="w-full py-4 px-5 rounded-2xl bg-gradient-to-r from-emerald-400 to-cyan-400 hover:brightness-105 disabled:opacity-60 text-black font-extrabold text-sm tracking-wide flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg shadow-emerald-500/20"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {!user
                    ? `Sign In to Claim Free ${teamCode} Pass`
                    : submitting
                      ? `Locking ${teamCode} Pass...`
                      : eventDoc.status === 'live'
                        ? `Claim Free ${teamCode} Pass & Join Live`
                        : `Claim Free ${teamCode} Pass (₹0)`}
                </span>
              </button>
            </div>
          ) : step === 'pay' ? (
            /* ₹9 PAID UPI FLOW — STEP 1 */
            <div className="space-y-4">
              {user ? (
                <a
                  href={upiLinks.any}
                  target={linkTarget}
                  rel={linkTarget ? 'noopener noreferrer' : undefined}
                  onClick={handleUpiLinkClick}
                  className="w-full py-4 px-5 rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-500 hover:brightness-105 active:scale-[0.99] text-black font-extrabold text-sm tracking-wide flex items-center justify-center gap-2.5 transition-all cursor-pointer shadow-lg shadow-amber-500/20 no-underline"
                >
                  <Smartphone className="w-5 h-5" />
                  <span>Pay ₹{dealPrice} Now (Opens UPI App)</span>
                  <ExternalLink className="w-4 h-4" />
                </a>
              ) : (
                <button
                  type="button"
                  onClick={onRequireLogin}
                  className="w-full py-4 px-5 rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-500 hover:brightness-105 active:scale-[0.99] text-black font-extrabold text-sm tracking-wide flex items-center justify-center gap-2.5 transition-all cursor-pointer shadow-lg shadow-amber-500/20"
                >
                  <Smartphone className="w-5 h-5" />
                  <span>Sign In to Pay ₹{dealPrice}</span>
                </button>
              )}

              {user && (
                <div className="grid grid-cols-3 gap-2">
                  <a
                    href={upiLinks.gpay}
                    target={linkTarget}
                    rel={linkTarget ? 'noopener noreferrer' : undefined}
                    onClick={handleUpiLinkClick}
                    className="py-2.5 px-2 rounded-xl bg-white/[0.05] hover:bg-white/10 border border-white/10 text-xs font-bold text-white text-center transition-colors cursor-pointer no-underline"
                  >
                    Google Pay · ₹{dealPrice}
                  </a>
                  <a
                    href={upiLinks.phonepe}
                    target={linkTarget}
                    rel={linkTarget ? 'noopener noreferrer' : undefined}
                    onClick={handleUpiLinkClick}
                    className="py-2.5 px-2 rounded-xl bg-white/[0.05] hover:bg-white/10 border border-white/10 text-xs font-bold text-white text-center transition-colors cursor-pointer no-underline"
                  >
                    PhonePe · ₹{dealPrice}
                  </a>
                  <a
                    href={upiLinks.paytm}
                    target={linkTarget}
                    rel={linkTarget ? 'noopener noreferrer' : undefined}
                    onClick={handleUpiLinkClick}
                    className="py-2.5 px-2 rounded-xl bg-white/[0.05] hover:bg-white/10 border border-white/10 text-xs font-bold text-white text-center transition-colors cursor-pointer no-underline"
                  >
                    Paytm · ₹{dealPrice}
                  </a>
                </div>
              )}

              <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-200 inline-flex items-center gap-1.5">
                    <QrCode className="w-4 h-4 text-cyan-400" />
                    On Laptop / Or Scan UPI QR Code
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowQrOnMobile((v) => !v)}
                    className="text-[11px] font-bold text-cyan-400 hover:text-cyan-300 cursor-pointer"
                  >
                    {showQrOnMobile ? 'Hide QR' : 'Show QR'}
                  </button>
                </div>

                {(showQrOnMobile || (typeof window !== 'undefined' && window.innerWidth >= 640)) && (
                  <div className="flex flex-col sm:flex-row items-center gap-4 pt-1">
                    <div className="bg-white p-2 rounded-2xl shadow-lg shrink-0">
                      <img
                        src={MINI_AUCTION_CONFIG.upiQrImage}
                        alt="Google Pay UPI QR Code for Divye Lalwani (divye64@oksbi)"
                        className="w-36 h-36 object-contain rounded-lg"
                      />
                    </div>
                    <div className="flex-1 w-full space-y-2.5 text-center sm:text-left">
                      <p className="text-xs text-slate-300 leading-relaxed">
                        Scan with any UPI app and pay <strong className="text-amber-300">₹{dealPrice}</strong> to{' '}
                        <strong className="text-white">{MINI_AUCTION_CONFIG.upiPayeeName}</strong>.
                      </p>
                      <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-black/50 border border-white/10">
                        <span className="font-mono text-xs font-bold text-amber-400 truncate">
                          {MINI_AUCTION_CONFIG.upiId}
                        </span>
                        <button
                          type="button"
                          onClick={handleCopyUpi}
                          className="px-2.5 py-1 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 text-amber-300 text-xs font-bold flex items-center gap-1 shrink-0 cursor-pointer"
                        >
                          {copiedUpi ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                              <span className="text-emerald-400">Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (!user) {
                            onRequireLogin();
                            return;
                          }
                          setStep('confirm');
                        }}
                        className="w-full py-2.5 px-3 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white transition-colors cursor-pointer"
                      >
                        Already Scanned &amp; Paid ₹{dealPrice}? Continue →
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <p className="text-[11px] text-slate-400 flex items-start gap-1.5 leading-relaxed">
                <ShieldCheck className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                <span>
                  On mobile phones, tapping Pay opens your UPI app directly with ₹{dealPrice} pre-filled to <strong className="text-slate-200">{MINI_AUCTION_CONFIG.upiId}</strong>. On PC/laptop, scan the QR code above.
                </span>
              </p>
            </div>
          ) : (
            /* ₹9 PAID UPI FLOW — STEP 2 */
            <div className="space-y-4">
              <div
                className={`p-4 rounded-2xl border flex items-start gap-3 text-xs ${
                  returnedFromApp
                    ? 'bg-emerald-500/10 border-emerald-400/35 text-emerald-200'
                    : 'bg-cyan-500/10 border-cyan-400/30 text-cyan-100'
                }`}
              >
                {returnedFromApp ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <Wallet className="w-5 h-5 text-cyan-400 shrink-0 mt-0.5" />
                )}
                <div className="space-y-1">
                  <p className="font-bold text-white text-sm">
                    {returnedFromApp
                      ? 'Welcome back! Ready to unlock your pass?'
                      : `Complete ₹${dealPrice} in your UPI App`}
                  </p>
                  <p className="text-slate-300 leading-relaxed">
                    Pay <strong className="text-amber-300">₹{dealPrice}</strong> to{' '}
                    <span className="font-mono text-amber-300">{MINI_AUCTION_CONFIG.upiId}</span>. Once paid, tap confirm below to lock your{' '}
                    <strong className="text-white">{teamCode}</strong> seat immediately.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={upiLinks.any}
                  target={linkTarget}
                  rel={linkTarget ? 'noopener noreferrer' : undefined}
                  className="flex-1 py-2.5 px-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer no-underline"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-amber-400" />
                  <span>Open UPI App (₹{dealPrice})</span>
                </a>
                <button
                  type="button"
                  onClick={handleCopyUpi}
                  className="py-2.5 px-3.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-amber-300 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedUpi ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedUpi ? 'Copied UPI' : MINI_AUCTION_CONFIG.upiId}</span>
                </button>
              </div>

              <div>
                <label
                  htmlFor="mini-auction-utr"
                  className="block text-xs font-bold text-slate-200 mb-1.5"
                >
                  UPI Reference / UTR or Sender Name (Optional)
                </label>
                <input
                  id="mini-auction-utr"
                  type="text"
                  value={utr}
                  onChange={(e) => setUtr(e.target.value)}
                  placeholder="e.g. 434512987654 or your GPay name"
                  maxLength={40}
                  className="w-full px-4 py-3 rounded-xl bg-black/50 border border-white/15 focus:border-cyan-400 outline-none text-sm text-white placeholder:text-slate-500"
                />
              </div>

              {errorMsg && (
                <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-200 text-xs font-semibold flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <button
                type="button"
                onClick={handleConfirmPass}
                disabled={submitting}
                className="w-full py-4 px-5 rounded-2xl bg-gradient-to-r from-emerald-400 to-cyan-400 hover:brightness-105 disabled:opacity-60 text-black font-extrabold text-sm tracking-wide flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg shadow-emerald-500/20"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {submitting
                    ? `Confirming ${teamCode} Pass...`
                    : `I Have Paid ₹${dealPrice} — Confirm ${teamCode} Pass`}
                </span>
              </button>

              <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
                <button
                  type="button"
                  onClick={() => setStep('pay')}
                  className="text-slate-400 hover:text-white font-semibold cursor-pointer"
                >
                  ← Back to QR / UPI Apps
                </button>
                <span>Unpaid claims are rejected by admin</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default MiniAuctionCheckoutModal;
