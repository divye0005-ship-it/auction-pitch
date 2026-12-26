import React, { useEffect, useState } from 'react';
import { X, Trophy, Gift, ArrowRight, Sparkles } from 'lucide-react';
import { AUCTION_FORMAT_RULES, IPL_TEAMS, MINI_AUCTION_CONFIG } from '../data/iplTeams';
import { getCountdownParts } from './PinnedTournamentEvents';
import TeamLogo from './TeamLogo';

interface MiniAuctionPromoModalProps {
  isOpen: boolean;
  triggerContext: 'visit' | 'post_game';
  onClose: () => void;
  onBookNow: () => void;
}

const MiniAuctionPromoModal: React.FC<MiniAuctionPromoModalProps> = ({
  isOpen,
  triggerContext,
  onClose,
  onBookNow,
}) => {
  const [countdown, setCountdown] = useState(() =>
    getCountdownParts(MINI_AUCTION_CONFIG.startTimeIso)
  );

  useEffect(() => {
    if (!isOpen) return;
    const id = window.setInterval(() => {
      setCountdown(getCountdownParts(MINI_AUCTION_CONFIG.startTimeIso));
    }, 1000);
    return () => window.clearInterval(id);
  }, [isOpen]);

  if (!isOpen) return null;

  const pad = (n: number) => String(n).padStart(2, '0');

  return (
    <div
      className="fixed inset-0 z-[1020] bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Official IPL Mini and Mega Auction Rules"
    >
      <div className="w-full max-w-xl rounded-3xl bg-[#0c111b] border border-amber-400/35 shadow-2xl overflow-hidden relative">
        <button
          type="button"
          onClick={onClose}
          aria-label="Dismiss announcement"
          className="absolute top-4 right-4 z-10 p-2 rounded-xl bg-white/5 hover:bg-white/15 text-slate-300 hover:text-white transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Banner Hero */}
        <div className="px-6 pt-7 pb-5 bg-gradient-to-br from-amber-500/20 via-[#0c111b] to-emerald-500/15 border-b border-white/10">
          <p className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>
              {triggerContext === 'post_game'
                ? 'Ready for Official IPL Auctions?'
                : 'Official Live IPL Mini & Mega Auctions'}
            </span>
          </p>

          <h2 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-white font-display mt-2 text-balance">
            IPL Mega Auction 2026 · ₹9 Ticket
          </h2>

          {/* 10 Team Logos Strip */}
          <div className="mt-4 flex flex-wrap items-center gap-1.5">
            {IPL_TEAMS.map((team) => (
              <TeamLogo key={team.code} code={team.code} size="sm" />
            ))}
          </div>
        </div>

        <div className="p-6 space-y-4">
          {/* Official Mega (Highlighted) & Mini Rules Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
            <div className="p-3.5 rounded-2xl bg-amber-500/18 border-2 border-amber-400/60 space-y-1">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-amber-300">
                <Trophy className="w-3.5 h-3.5" />
                <span>IPL Mega Auction · ₹9 Ticket</span>
              </div>
              <p className="text-xs text-white leading-relaxed font-semibold">
                {AUCTION_FORMAT_RULES.megaFull}
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-400/30 space-y-1">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-emerald-300">
                <Gift className="w-3.5 h-3.5" />
                <span>IPL Mini Auction · FREE</span>
              </div>
              <p className="text-xs text-slate-200 leading-relaxed font-semibold">
                {AUCTION_FORMAT_RULES.miniFull}
              </p>
            </div>
          </div>

          {/* Countdown Strip (shown only while upcoming) */}
          {!countdown.isLiveTime && (
            <div className="grid grid-cols-4 gap-2 tabular-nums">
              {[
                { label: 'Days', value: pad(countdown.days) },
                { label: 'Hrs', value: pad(countdown.hours) },
                { label: 'Min', value: pad(countdown.minutes) },
                { label: 'Sec', value: pad(countdown.seconds) },
              ].map((u) => (
                <div
                  key={u.label}
                  className="p-2.5 rounded-xl bg-black/60 border border-white/10 text-center"
                >
                  <div className="text-lg font-black text-white leading-none">{u.value}</div>
                  <div className="text-[10px] text-slate-400 mt-1">{u.label}</div>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={onBookNow}
              className="flex-1 py-3.5 px-5 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 hover:brightness-105 text-black font-black text-xs sm:text-sm uppercase tracking-wider inline-flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg shadow-amber-500/30"
            >
              <span>Book IPL Mega Auction · ₹9</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="sm:w-auto py-3.5 px-5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 font-bold text-xs uppercase tracking-wider transition-colors cursor-pointer"
            >
              Maybe Later
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MiniAuctionPromoModal;
