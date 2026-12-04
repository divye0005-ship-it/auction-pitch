import React, { useEffect, useState } from 'react';
import { X, Watch, Calendar, ArrowRight, Sparkles } from 'lucide-react';
import { IPL_TEAMS, MINI_AUCTION_CONFIG } from '../data/iplTeams';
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
      aria-label="IPL Mini Auction 2026 Live Event Announcement"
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
        <div className="px-6 pt-7 pb-5 bg-gradient-to-br from-amber-500/20 via-[#0c111b] to-cyan-500/15 border-b border-white/10">
          <p className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>
              {triggerContext === 'post_game'
                ? 'Ready for the Real Auction Championship?'
                : 'Official Live Championship · Limited Seats'}
            </span>
          </p>

          <h2 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-white font-display mt-2 text-balance">
            IPL Mini Auction 2026
          </h2>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-200 mt-2">
            <span className="inline-flex items-center gap-1.5 font-bold text-cyan-300">
              <Calendar className="w-3.5 h-3.5" />
              12 December 2026 · 12:00 PM IST
            </span>
            <span aria-hidden="true" className="text-slate-500">·</span>
            <span className="inline-flex items-center gap-1.5 font-bold text-amber-300">
              <Watch className="w-3.5 h-3.5" />
              Winning Team Wins a Smartwatch
            </span>
          </div>

          {/* 10 Team Logos Strip */}
          <div className="mt-4 flex flex-wrap items-center gap-1.5">
            {IPL_TEAMS.map((team) => (
              <TeamLogo key={team.code} code={team.code} size="sm" />
            ))}
          </div>
        </div>

        <div className="p-6 space-y-5">
          {/* Countdown & Rules Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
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

            <div className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/10 text-left">
              <span className="block text-[11px] font-bold text-rose-400">
                Only 1 Slot Left per Team (Wave 1)
              </span>
              <div className="flex items-baseline gap-2 mt-1 tabular-nums">
                <span className="text-sm font-bold text-slate-500 line-through">
                  ₹{MINI_AUCTION_CONFIG.originalPrice}
                </span>
                <span className="text-2xl font-black text-amber-400">
                  ₹{MINI_AUCTION_CONFIG.dealPrice}
                </span>
                <span className="text-xs font-semibold text-emerald-400">Limited-Time Deal</span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                ₹125 Cr Purse · 18–25 Players · Max 8 Overseas
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={onBookNow}
              className="flex-1 py-3.5 px-5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 hover:brightness-105 text-black font-black text-xs sm:text-sm uppercase tracking-wider inline-flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg shadow-amber-500/20"
            >
              <span>Book Franchise Pass · ₹9</span>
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
