import React, { useEffect, useRef, useState } from 'react';
import {
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Mail,
  MapPin,
  QrCode,
  ShieldCheck,
  Smartphone,
  Ticket,
  UserCheck,
  Wallet,
  X,
} from 'lucide-react';
import { OFFLINE_EVENT_CONFIG } from '../data/offlineEvent';

interface OfflineEventBookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate?: (path: string) => void;
  defaultName?: string;
  defaultEmail?: string;
}

const OfflineEventBookingModal: React.FC<OfflineEventBookingModalProps> = ({
  isOpen,
  onClose,
  onNavigate,
  defaultName = '',
  defaultEmail = '',
}) => {
  const [fullName, setFullName] = useState(defaultName);
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState(defaultEmail);
  const [ticketQty, setTicketQty] = useState(1);
  const [utrRef, setUtrRef] = useState('');
  const [acceptedRefundTerms, setAcceptedRefundTerms] = useState(true);
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [returnedFromUpi, setReturnedFromUpi] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const leftForPaymentAtRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleVisibility = () => {
      if (document.hidden) {
        if (leftForPaymentAtRef.current) {
          leftForPaymentAtRef.current = Date.now();
        }
      } else if (leftForPaymentAtRef.current) {
        const elapsed = Date.now() - leftForPaymentAtRef.current;
        if (elapsed >= 1500) {
          setReturnedFromUpi(true);
        }
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [isOpen]);

  if (!isOpen) return null;

  const totalAmount = ticketQty * OFFLINE_EVENT_CONFIG.ticketPrice;
  const totalMrp = ticketQty * OFFLINE_EVENT_CONFIG.originalPrice;

  const isAndroid =
    typeof navigator !== 'undefined' && /android/i.test(navigator.userAgent);
  const isInIframe =
    typeof window !== 'undefined' && window.self !== window.top;

  const upiQuery = [
    `pa=${encodeURIComponent(OFFLINE_EVENT_CONFIG.upiId)}`,
    `pn=${encodeURIComponent(OFFLINE_EVENT_CONFIG.upiPayeeName)}`,
    `am=${totalAmount}.00`,
    `cu=INR`,
    `tn=${encodeURIComponent(`Real Auction Delhi 27 Dec - ${ticketQty} Ticket${ticketQty > 1 ? 's' : ''}`)}`,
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

  const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(
    upiLinks.any
  )}`;

  const linkTarget = isInIframe ? '_blank' : undefined;

  const handleUpiLaunch = () => {
    setErrorMsg(null);
    leftForPaymentAtRef.current = Date.now();
  };

  const handleCopyUpi = async () => {
    try {
      await navigator.clipboard.writeText(OFFLINE_EVENT_CONFIG.upiId);
      setCopiedUpi(true);
      setTimeout(() => setCopiedUpi(false), 2000);
    } catch {
      setErrorMsg(`UPI ID: ${OFFLINE_EVENT_CONFIG.upiId}`);
    }
  };

  const handleSubmitBooking = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanName = fullName.trim();
    const cleanPhone = phone.replace(/\D/g, '');
    const cleanEmail = email.trim();

    if (cleanName.length < 2) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    if (cleanPhone.length < 10) {
      setErrorMsg('Please enter a valid 10-digit WhatsApp / mobile number.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Please enter a valid email address for ticket confirmation and refund safety.');
      return;
    }
    if (!acceptedRefundTerms) {
      setErrorMsg('Please confirm that you have read the Terms & 100% Refund Guarantee.');
      return;
    }

    const subject = encodeURIComponent(
      `[Real Auction Delhi – 27 Dec Ticket Booking] ${cleanName} (${ticketQty} Ticket${ticketQty > 1 ? 's' : ''} · ₹${totalAmount})`
    );
    const body = encodeURIComponent(
      `Hello Divye,\n\nI have booked / would like to confirm my Audience Ticket(s) for Auction Pitch Presents: Real Auction (Offline IPL-Style Auction Event in Delhi — Tentative Date: ${OFFLINE_EVENT_CONFIG.tentativeDate}, Venue revealing soon).\n\n` +
        `Name: ${cleanName}\n` +
        `Phone / WhatsApp: ${cleanPhone}\n` +
        `Email: ${cleanEmail}\n` +
        `Tickets: ${ticketQty} x ₹${OFFLINE_EVENT_CONFIG.ticketPrice} = ₹${totalAmount}\n` +
        `UPI Payment Reference / UTR: ${utrRef.trim() || 'Will share after UPI payment'}\n\n` +
        `Note: I acknowledge the Terms & Conditions including the 100% Refund Guarantee if the required minimum number of responses is not met.`
    );

    setSubmitted(true);
    window.location.href = `mailto:${OFFLINE_EVENT_CONFIG.contactEmail}?subject=${subject}&body=${body}`;
  };

  const handleLink = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (!onNavigate) return;
    e.preventDefault();
    onClose();
    onNavigate(path);
  };

  return (
    <div
      className="fixed inset-0 z-[1060] bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Book Offline IPL-Style Auction Event Ticket in Delhi"
    >
      <div className="w-full max-w-2xl rounded-3xl bg-[#0b101b] border border-amber-400/45 shadow-2xl overflow-hidden my-auto">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-white/10 bg-gradient-to-r from-amber-500/15 via-[#0e1526] to-cyan-500/10 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-bold text-amber-300">
              <span className="inline-flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 shrink-0" />
                <span>Tentative Date: {OFFLINE_EVENT_CONFIG.tentativeDate}</span>
              </span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                <span>{OFFLINE_EVENT_CONFIG.venueStatus}</span>
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-black text-white font-display tracking-tight truncate mt-0.5">
              Real Auction Delhi — Audience Ticket (₹{OFFLINE_EVENT_CONFIG.ticketPrice})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking dialog"
            className="p-2 rounded-xl bg-white/5 hover:bg-white/15 text-slate-300 hover:text-white transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-6 space-y-5 max-h-[82vh] overflow-y-auto">
          {/* Banner, Price & Organizer Preview */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
            <div className="sm:col-span-5 rounded-2xl overflow-hidden border border-white/10 bg-black">
              <img
                src={OFFLINE_EVENT_CONFIG.bannerPath}
                alt={OFFLINE_EVENT_CONFIG.bannerAlt}
                referrerPolicy="no-referrer"
                className="w-full h-auto object-cover"
              />
            </div>

            <div className="sm:col-span-7 space-y-3 text-left">
              <div className="flex flex-wrap items-baseline justify-between gap-2 tabular-nums">
                <div className="flex items-baseline gap-2">
                  <span className="text-sm text-slate-400 line-through font-bold">
                    ₹{totalMrp.toLocaleString('en-IN')}
                  </span>
                  <span className="text-3xl font-black text-amber-400 font-display">
                    ₹{totalAmount.toLocaleString('en-IN')}
                  </span>
                  <span className="text-xs font-bold text-emerald-300">Save 80%</span>
                </div>

                {/* Quick Ticket Qty Selector right next to Price */}
                <div className="flex items-center gap-1 rounded-xl bg-white/5 border border-white/15 p-1">
                  <span className="text-[10px] font-bold text-slate-400 px-1.5">Qty</span>
                  {[1, 2, 3, 4].map((qty) => (
                    <button
                      key={qty}
                      type="button"
                      onClick={() => setTicketQty(qty)}
                      className={`w-7 h-7 rounded-lg text-xs font-black transition-colors cursor-pointer ${
                        ticketQty === qty
                          ? 'bg-amber-400 text-black'
                          : 'text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {qty}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-xl bg-amber-500/10 border border-amber-400/30 px-3 py-2 flex items-center gap-2 text-xs text-amber-100 font-semibold">
                <Calendar className="w-4 h-4 text-amber-300 shrink-0" />
                <span>
                  Tentative Date: <strong className="text-white">{OFFLINE_EVENT_CONFIG.tentativeDate}</strong> at{' '}
                  <strong className="text-white">Delhi</strong> (Venue revealing soon)
                </span>
              </div>

              <div className="rounded-xl bg-white/[0.04] border border-white/10 p-3 flex items-start gap-2.5 text-xs text-slate-300 leading-relaxed">
                <UserCheck className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                <span>
                  Organized by{' '}
                  <strong className="text-white">{OFFLINE_EVENT_CONFIG.organizerName}</strong>{' '}
                  (Creator of Auction Pitch &amp; Founder of{' '}
                  <a
                    href={OFFLINE_EVENT_CONFIG.organizerCompanyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-cyan-300 underline inline-flex items-center gap-0.5 font-semibold"
                  >
                    <span>{OFFLINE_EVENT_CONFIG.organizerCompany}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                  ).
                </span>
              </div>

              <div className="rounded-xl bg-emerald-500/12 border border-emerald-400/35 p-3 flex items-start gap-2 text-xs text-emerald-100 leading-relaxed">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-white">100% Refund Guarantee:</strong> If we do not receive the required number of responses, your full ₹{totalAmount.toLocaleString('en-IN')} ticket amount will be refunded automatically.
                </span>
              </div>
            </div>
          </div>

          {/* Direct UPI App Instant Payment Box (₹999 Prefilled) */}
          <div className="rounded-2xl bg-gradient-to-br from-amber-500/12 via-black/60 to-cyan-500/10 border border-amber-400/40 p-4 space-y-3 text-left">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Wallet className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="text-xs sm:text-sm font-black text-white uppercase tracking-wider">
                  Step 1 · Pay ₹{totalAmount.toLocaleString('en-IN')} Directly via UPI App
                </span>
              </div>
              <span className="text-[11px] font-mono font-bold text-amber-300">
                {OFFLINE_EVENT_CONFIG.upiId}
              </span>
            </div>

            {/* Primary 1-Tap Direct UPI App Button */}
            <a
              href={upiLinks.any}
              target={linkTarget}
              rel={linkTarget ? 'noopener noreferrer' : undefined}
              onClick={handleUpiLaunch}
              className="w-full py-3.5 px-5 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 hover:brightness-105 active:scale-[0.99] text-black font-black text-xs sm:text-sm uppercase tracking-wider flex items-center justify-center gap-2 transition-all shadow-lg shadow-amber-500/25"
            >
              <Smartphone className="w-4 h-4 shrink-0" />
              <span>Pay ₹{totalAmount.toLocaleString('en-IN')} Now · Open UPI App</span>
            </a>

            {/* Direct GPay / PhonePe / Paytm Quick Launchers */}
            <div className="grid grid-cols-3 gap-2">
              <a
                href={upiLinks.gpay}
                target={linkTarget}
                rel={linkTarget ? 'noopener noreferrer' : undefined}
                onClick={handleUpiLaunch}
                className="py-2.5 px-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs font-bold text-center transition-colors"
              >
                Google Pay
              </a>
              <a
                href={upiLinks.phonepe}
                target={linkTarget}
                rel={linkTarget ? 'noopener noreferrer' : undefined}
                onClick={handleUpiLaunch}
                className="py-2.5 px-2 rounded-xl bg-purple-500/20 hover:bg-purple-500/30 border border-purple-400/35 text-purple-100 text-xs font-bold text-center transition-colors"
              >
                PhonePe
              </a>
              <a
                href={upiLinks.paytm}
                target={linkTarget}
                rel={linkTarget ? 'noopener noreferrer' : undefined}
                onClick={handleUpiLaunch}
                className="py-2.5 px-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/35 text-cyan-100 text-xs font-bold text-center transition-colors"
              >
                Paytm
              </a>
            </div>

            {/* Copy UPI & Desktop QR Toggle */}
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <button
                type="button"
                onClick={handleCopyUpi}
                className="flex-1 py-2 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-slate-200 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                {copiedUpi ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedUpi ? 'UPI ID Copied!' : `Copy ${OFFLINE_EVENT_CONFIG.upiId}`}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowQr((prev) => !prev)}
                className="flex-1 py-2 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-amber-300 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>{showQr ? 'Hide QR Code' : `Scan QR (₹${totalAmount.toLocaleString('en-IN')})`}</span>
              </button>
            </div>

            {showQr && (
              <div className="pt-2 flex flex-col items-center gap-2 border-t border-white/10">
                <div className="p-3 bg-white rounded-2xl shadow-xl">
                  <img
                    src={qrImageUrl}
                    alt={`UPI QR Code for ₹${totalAmount} to ${OFFLINE_EVENT_CONFIG.upiPayeeName}`}
                    className="w-44 h-44"
                  />
                </div>
                <p className="text-[11px] text-slate-300 text-center font-semibold">
                  Scan with Google Pay, PhonePe, Paytm, or BHIM — ₹{totalAmount.toLocaleString('en-IN')} is prefilled automatically.
                </p>
              </div>
            )}

            {returnedFromUpi && (
              <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/40 px-3 py-2 text-xs text-emerald-200 font-semibold">
                Payment done in your UPI app? Enter your details &amp; 12-digit UTR below so we can confirm your ticket immediately!
              </div>
            )}
          </div>

          {submitted ? (
            <div className="rounded-2xl bg-emerald-500/12 border border-emerald-400/40 p-5 text-center space-y-3">
              <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
              <h3 className="text-lg font-black text-white font-display">
                Booking Confirmation Ready!
              </h3>
              <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                Your email draft has been opened for{' '}
                <strong>{ticketQty} ticket{ticketQty > 1 ? 's' : ''} (₹{totalAmount.toLocaleString('en-IN')})</strong> for{' '}
                <strong>27 December (Tentative) · Delhi</strong>. Send the email to{' '}
                <strong className="text-cyan-300">{OFFLINE_EVENT_CONFIG.contactEmail}</strong> for instant pass verification.
              </p>
              <p className="text-[11px] text-emerald-200 font-semibold">
                {OFFLINE_EVENT_CONFIG.refundShort}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSubmitted(false)}
                  className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white cursor-pointer"
                >
                  Edit Details
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2 rounded-xl bg-amber-400 text-black text-xs font-black uppercase tracking-wider cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmitBooking} className="space-y-3.5 text-left">
              <div className="text-xs font-black uppercase tracking-wider text-cyan-300">
                Step 2 · Confirm Your Seat &amp; Ticket Pass
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Your full name"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/15 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1">
                    WhatsApp / Mobile Number *
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="10-digit mobile number"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/15 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/15 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1">
                    UPI UTR / Transaction ID (After Payment)
                  </label>
                  <input
                    type="text"
                    value={utrRef}
                    onChange={(e) => setUtrRef(e.target.value)}
                    placeholder="12-digit UPI UTR number"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/15 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              <label className="flex items-start gap-2.5 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={acceptedRefundTerms}
                  onChange={(e) => setAcceptedRefundTerms(e.target.checked)}
                  className="mt-0.5 accent-amber-400"
                />
                <span>
                  I understand the{' '}
                  <a
                    href="/terms-of-service"
                    onClick={(e) => handleLink(e, '/terms-of-service')}
                    className="text-amber-300 underline hover:text-white font-semibold"
                  >
                    Terms &amp; Conditions
                  </a>{' '}
                  including the <strong className="text-emerald-300">100% Refund Guarantee</strong> if minimum required responses are not reached.
                </span>
              </label>

              {errorMsg && (
                <p className="text-xs font-bold text-red-400 bg-red-500/10 border border-red-400/30 rounded-xl px-3 py-2">
                  {errorMsg}
                </p>
              )}

              <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                <button
                  type="submit"
                  className="flex-1 py-3.5 px-5 rounded-xl bg-white hover:bg-cyan-300 text-black font-black text-xs sm:text-sm uppercase tracking-wider inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  <Mail className="w-4 h-4 shrink-0" />
                  <span>Confirm {ticketQty} Ticket{ticketQty > 1 ? 's' : ''} · ₹{totalAmount.toLocaleString('en-IN')}</span>
                </button>
                <a
                  href={OFFLINE_EVENT_CONFIG.primarySeoSlug}
                  onClick={(e) => handleLink(e, OFFLINE_EVENT_CONFIG.primarySeoSlug)}
                  className="py-3.5 px-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-slate-200 font-bold text-xs uppercase tracking-wider inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <Ticket className="w-3.5 h-3.5" />
                  <span>Event Info</span>
                </a>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export default OfflineEventBookingModal;
