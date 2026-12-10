import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Mail,
  MapPin,
  ShieldCheck,
  Ticket,
  UserCheck,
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
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  if (!isOpen) return null;

  const totalAmount = ticketQty * OFFLINE_EVENT_CONFIG.ticketPrice;
  const totalMrp = ticketQty * OFFLINE_EVENT_CONFIG.originalPrice;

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
      `[Real Auction Delhi – Offline Ticket Booking] ${cleanName} (${ticketQty} Ticket${ticketQty > 1 ? 's' : ''} · ₹${totalAmount})`
    );
    const body = encodeURIComponent(
      `Hello Divye,\n\nI would like to book my Audience Ticket(s) for Auction Pitch Presents: Real Auction (Offline IPL-Style Auction Event in Delhi).\n\n` +
        `Name: ${cleanName}\n` +
        `Phone / WhatsApp: ${cleanPhone}\n` +
        `Email: ${cleanEmail}\n` +
        `Tickets: ${ticketQty} x ₹${OFFLINE_EVENT_CONFIG.ticketPrice} = ₹${totalAmount}\n` +
        `UPI Payment Reference / UTR (if paid): ${utrRef.trim() || 'Requesting confirmation & payment link'}\n\n` +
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
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-300">
              <MapPin className="w-3.5 h-3.5 shrink-0" />
              <span>Offline IPL-Style Event · Delhi</span>
            </div>
            <h2 className="text-lg sm:text-xl font-black text-white font-display tracking-tight truncate">
              Real Auction Delhi — Audience Ticket (₹999)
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
          {/* Banner & Organizer Preview */}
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
              <div className="flex items-baseline gap-2 tabular-nums">
                <span className="text-sm text-slate-400 line-through font-bold">
                  ₹{totalMrp.toLocaleString('en-IN')}
                </span>
                <span className="text-3xl font-black text-amber-400 font-display">
                  ₹{totalAmount.toLocaleString('en-IN')}
                </span>
                <span className="text-xs font-bold text-emerald-300">Save 80%</span>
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
                  <strong className="text-white">100% Refund Guarantee:</strong> If we do not receive the required number of responses, your full ticket amount will be refunded automatically.
                </span>
              </div>
            </div>
          </div>

          {/* Direct UPI Payment Option */}
          <div className="rounded-2xl bg-black/50 border border-white/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-left">
              <p className="text-xs font-bold text-slate-300">
                Optional Direct UPI Payment (Pay ₹{totalAmount.toLocaleString('en-IN')} &amp; paste UTR below)
              </p>
              <p className="text-sm font-black font-mono text-amber-300 mt-0.5">
                {OFFLINE_EVENT_CONFIG.upiId}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyUpi}
              className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold text-white inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              {copiedUpi ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedUpi ? 'UPI Copied' : 'Copy UPI ID'}</span>
            </button>
          </div>

          {submitted ? (
            <div className="rounded-2xl bg-emerald-500/12 border border-emerald-400/40 p-5 text-center space-y-3">
              <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
              <h3 className="text-lg font-black text-white font-display">
                Booking Request Ready!
              </h3>
              <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                Your email app has been opened with your pre-filled booking details for{' '}
                <strong>{ticketQty} ticket{ticketQty > 1 ? 's' : ''} (₹{totalAmount.toLocaleString('en-IN')})</strong>.
                Send the email to <strong className="text-cyan-300">{OFFLINE_EVENT_CONFIG.contactEmail}</strong> or message us on Telegram/Instagram for instant confirmation.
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

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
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
                    Tickets (₹999 each)
                  </label>
                  <div className="flex items-center rounded-xl bg-white/5 border border-white/15 overflow-hidden">
                    {[1, 2, 3, 4].map((qty) => (
                      <button
                        key={qty}
                        type="button"
                        onClick={() => setTicketQty(qty)}
                        className={`flex-1 py-2.5 text-xs font-black transition-colors cursor-pointer ${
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
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">
                  UPI UTR / Transaction ID (Optional — if already paid)
                </label>
                <input
                  type="text"
                  value={utrRef}
                  onChange={(e) => setUtrRef(e.target.value)}
                  placeholder="12-digit UTR or leave blank to reserve seat first"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/15 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
                />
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
                  className="flex-1 py-3.5 px-5 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 hover:brightness-105 text-black font-black text-xs sm:text-sm uppercase tracking-wider inline-flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg shadow-amber-500/25"
                >
                  <Mail className="w-4 h-4 shrink-0" />
                  <span>Reserve {ticketQty} Ticket{ticketQty > 1 ? 's' : ''} · ₹{totalAmount.toLocaleString('en-IN')}</span>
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
