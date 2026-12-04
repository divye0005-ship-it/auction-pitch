import React, { useState } from 'react';
import { X, Copy, Check, Wallet, ShieldCheck, Watch, AlertCircle, Sparkles } from 'lucide-react';
import { EventTicketSlot, IplTeamCode, TournamentEventDoc, UserProfile } from '../types';
import { IPL_TEAM_MAP, MINI_AUCTION_CONFIG } from '../data/iplTeams';
import { eventService } from '../services/eventService';
import TeamLogo from './TeamLogo';

interface MiniAuctionCheckoutModalProps {
  isOpen: boolean;
  teamCode: IplTeamCode | null;
  slotNumber: 1 | 2;
  user: UserProfile | null;
  onClose: () => void;
  onRequireLogin: () => void;
  onBooked: (updatedEvent: TournamentEventDoc, ticket: EventTicketSlot) => void;
}

const MiniAuctionCheckoutModal: React.FC<MiniAuctionCheckoutModalProps> = ({
  isOpen,
  teamCode,
  slotNumber,
  user,
  onClose,
  onRequireLogin,
  onBooked,
}) => {
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [utr, setUtr] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen || !teamCode) return null;

  const team = IPL_TEAM_MAP[teamCode];
  const upiDeepLink = `upi://pay?pa=${encodeURIComponent(
    MINI_AUCTION_CONFIG.upiId
  )}&pn=${encodeURIComponent(MINI_AUCTION_CONFIG.upiPayeeName)}&am=${
    MINI_AUCTION_CONFIG.dealPrice
  }&cu=INR&tn=${encodeURIComponent(`AuctionPitch Mini Auction ${teamCode} Seat ${slotNumber}`)}`;

  const handleCopyUpi = async () => {
    try {
      await navigator.clipboard.writeText(MINI_AUCTION_CONFIG.upiId);
      setCopiedUpi(true);
      setTimeout(() => setCopiedUpi(false), 2000);
    } catch {
      setErrorMsg(`Copy manually: ${MINI_AUCTION_CONFIG.upiId}`);
    }
  };

  const handleClaimTicket = async () => {
    if (!user) {
      onRequireLogin();
      return;
    }
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const { event, ticket } = await eventService.claimTeamTicket(teamCode, user, utr);
      setUtr('');
      onBooked(event, ticket);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not allot ticket right now. Please try again.');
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
              <p className="text-[11px] font-semibold text-amber-400 tracking-wide">
                {MINI_AUCTION_CONFIG.title} · {MINI_AUCTION_CONFIG.displayDateLabel}
              </p>
              <h2 className="text-lg sm:text-xl font-black text-white truncate">
                {team.name}
              </h2>
              <p className="text-xs text-slate-300">
                {slotNumber === 1 ? 'Lead Franchise Owner (Seat 1)' : 'Co-Owner Partner (Seat 2)'} ·{' '}
                <span className="text-rose-400 font-bold">Only 1 Slot Left</span>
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
          {/* Deal Price + Smartwatch Prize Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-white/[0.04] border border-white/10">
            <div>
              <span className="block text-[11px] font-bold text-amber-400 uppercase tracking-wider">
                Limited-Time Deal
              </span>
              <div className="flex items-baseline gap-2.5 mt-0.5 tabular-nums">
                <span className="text-sm font-bold text-slate-500 line-through">
                  ₹{MINI_AUCTION_CONFIG.originalPrice}
                </span>
                <span className="text-3xl font-black text-white">
                  ₹{MINI_AUCTION_CONFIG.dealPrice}
                </span>
                <span className="text-xs font-semibold text-emerald-400">Save 82%</span>
              </div>
            </div>
            <div className="text-right">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-300">
                <Watch className="w-4 h-4 text-amber-400" />
                <span>Winning Team Wins Smartwatch</span>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                ₹125 Cr Purse · 18–25 Players · Max 8 Overseas
              </p>
            </div>
          </div>

          {/* QR Code & UPI ID */}
          <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-4 flex flex-col sm:flex-row items-center gap-5">
            <div className="bg-white p-2.5 rounded-2xl shadow-lg shrink-0">
              <img
                src={MINI_AUCTION_CONFIG.upiQrImage}
                alt="Google Pay UPI QR Code for Divye Lalwani (divye64@oksbi)"
                className="w-36 h-36 sm:w-40 sm:h-40 object-contain rounded-lg"
              />
            </div>
            <div className="flex-1 w-full space-y-3 text-center sm:text-left">
              <div>
                <p className="text-xs font-bold text-white">Step 1: Pay ₹{MINI_AUCTION_CONFIG.dealPrice} via any UPI App</p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Scan QR with Google Pay, PhonePe, Paytm, or BHIM — or tap Pay below.
                </p>
              </div>

              <div className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-black/50 border border-white/10">
                <div className="text-left min-w-0">
                  <span className="block text-[10px] text-slate-400">UPI ID</span>
                  <span className="font-mono text-xs sm:text-sm font-bold text-amber-400 truncate block">
                    {MINI_AUCTION_CONFIG.upiId}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleCopyUpi}
                  className="px-3 py-1.5 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 text-amber-300 text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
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

              <a
                href={upiDeepLink}
                className="w-full py-2.5 px-4 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors"
              >
                <Wallet className="w-4 h-4 text-amber-400" />
                <span>Open UPI App to Pay ₹{MINI_AUCTION_CONFIG.dealPrice}</span>
              </a>
            </div>
          </div>

          {/* Step 2: Optional UTR + Claim Pass */}
          <div className="space-y-3">
            <div>
              <label
                htmlFor="mini-auction-utr"
                className="block text-xs font-bold text-slate-200 mb-1.5"
              >
                Step 2: Enter UPI Reference / UTR ID (Optional — Faster Approval)
              </label>
              <input
                id="mini-auction-utr"
                type="text"
                value={utr}
                onChange={(e) => setUtr(e.target.value)}
                placeholder="e.g. 434512987654 or your GPay sender name"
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
              onClick={handleClaimTicket}
              disabled={submitting}
              className="w-full py-3.5 px-5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 hover:brightness-105 disabled:opacity-60 text-black font-black text-sm tracking-wide flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg shadow-amber-500/20"
            >
              <Sparkles className="w-4 h-4" />
              <span>
                {submitting
                  ? 'Allotting Your Franchise Pass...'
                  : user
                    ? `Pay ₹${MINI_AUCTION_CONFIG.dealPrice} & Allot ${teamCode} Pass`
                    : `Sign In to Book ${teamCode} Pass (₹${MINI_AUCTION_CONFIG.dealPrice})`}
              </span>
            </button>

            <p className="text-[11px] text-slate-400 flex items-start gap-1.5 leading-relaxed">
              <ShieldCheck className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
              <span>
                Your {teamCode} pass is allotted immediately and queued for quick admin UPI verification. Unpaid claims are cancelled and released back to the auction pool.
              </span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MiniAuctionCheckoutModal;
