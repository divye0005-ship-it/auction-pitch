import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Zap, Target, TrendingUp, Trophy, CheckCircle, XCircle, Globe } from 'lucide-react';
import { Player } from '../types';
import { getPlayerFallbackAvatar } from '../services/playerData';

export interface SoldStatus {
  isSold: boolean;
  isUnsold: boolean;
  winnerName?: string;
  amount?: number;
}

interface AuctionCardProps {
  player: Player | null;
  isRevealed: boolean;
  onReveal?: () => void;
  soldStatus?: SoldStatus | null;
}

const AuctionCard: React.FC<AuctionCardProps> = React.memo(({ player, soldStatus }) => {
  const [useFallbackAvatar, setUseFallbackAvatar] = useState(false);

  useEffect(() => {
    setUseFallbackAvatar(false);
  }, [player?.playerId]);

  if (!player) {
    return (
      <div className="w-full max-w-sm mx-auto relative">
        <div className="w-full aspect-[3/4] rounded-[2.2rem] p-1 bg-gradient-to-br from-cyan-500/20 via-purple-500/10 to-slate-800/30 border border-white/10 shadow-2xl">
          <div className="w-full h-full rounded-[2rem] bg-[#050505] flex flex-col items-center justify-center p-8 text-center relative overflow-hidden">
            <div className="w-16 h-16 rounded-full border-4 border-cyan-400 border-t-transparent animate-spin mb-5 flex items-center justify-center">
              <Trophy className="w-7 h-7 text-cyan-400" />
            </div>
            <h3 className="text-xl md:text-2xl font-black uppercase tracking-tight font-display text-white mb-2">
              Next Player Entering
            </h3>
            <p className="text-xs text-slate-400 uppercase tracking-widest font-mono">
              Preparing next auction lot...
            </p>
          </div>
        </div>
      </div>
    );
  }

  const isOverseas = Boolean(player.country && player.country !== 'India');
  const avatarFallback = getPlayerFallbackAvatar(player.name);
  const resolvedPhotoSrc =
    useFallbackAvatar || !player.photoUrl ? avatarFallback : player.photoUrl;

  const getGlowClass = (score: number) => {
    if (score >= 900) return 'shadow-[0_0_32px_rgba(255,215,0,0.25)] border-yellow-500/50';
    if (score >= 750) return 'shadow-[0_0_24px_rgba(192,192,192,0.22)] border-slate-400/50';
    if (score >= 500) return 'shadow-[0_0_16px_rgba(205,127,50,0.22)] border-orange-600/50';
    return 'border-white/10';
  };

  const getTierColor = (score: number) => {
    if (score >= 900) return 'from-yellow-400 to-yellow-600';
    if (score >= 750) return 'from-slate-300 to-slate-500';
    if (score >= 500) return 'from-orange-400 to-orange-700';
    return 'from-slate-700 to-slate-900';
  };

  return (
    <div className="w-full max-w-sm mx-auto relative">
      <motion.div
        key={player.playerId}
        initial={{ opacity: 0.4, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.18, ease: 'easeOut' }}
        className={`w-full aspect-[3/4] rounded-[2.2rem] p-1 bg-gradient-to-br ${getTierColor(player.auctionScore)} ${getGlowClass(player.auctionScore)} relative overflow-hidden`}
      >
        <div className="w-full h-full rounded-[2rem] bg-[#080c14] overflow-hidden relative flex flex-col">
          {/* Player Image Header with automatic stylish cartoon face fallback */}
          <div className="h-[54%] relative overflow-hidden bg-gradient-to-b from-slate-800/80 via-[#0d1424] to-[#080c14]">
            <img
              src={resolvedPhotoSrc}
              onLoad={(e) => {
                if (!useFallbackAvatar && e.currentTarget.naturalWidth === 0) {
                  setUseFallbackAvatar(true);
                }
              }}
              onError={() => {
                if (!useFallbackAvatar) setUseFallbackAvatar(true);
              }}
              loading="eager"
              decoding="async"
              className={`w-full h-full ${
                useFallbackAvatar ? 'object-contain pt-3' : 'object-cover object-top'
              }`}
              alt={player.name}
              referrerPolicy="no-referrer"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#080c14] via-transparent to-transparent pointer-events-none"></div>

            {/* Overseas / Indian Badge (Top Left) */}
            <div
              className={`absolute top-3.5 left-3.5 px-2.5 py-1 rounded-lg border text-[9px] font-black uppercase tracking-wider inline-flex items-center gap-1 ${
                isOverseas
                  ? 'bg-purple-950/90 border-purple-400/50 text-purple-200'
                  : 'bg-emerald-950/90 border-emerald-400/45 text-emerald-200'
              }`}
            >
              {isOverseas && <Globe className="w-3 h-3 text-purple-300" />}
              <span>{isOverseas ? `OS · ${player.country}` : 'India'}</span>
            </div>

            {/* Score Badge (Positioned below India/OS badge so top-right countdown timer never overlaps it) */}
            <div className="absolute top-12 left-3.5 w-11 h-11 md:w-12 md:h-12 rounded-xl bg-black/85 border border-white/15 flex flex-col items-center justify-center shadow-lg">
              <span className="text-[8px] font-black text-slate-400 uppercase leading-none">Score</span>
              <span className="text-sm md:text-base font-black font-mono text-white leading-tight">{player.auctionScore}</span>
            </div>
          </div>

          {/* Instant Sold / Unsold Hammer Stamp Overlay */}
          <AnimatePresence>
            {soldStatus?.isSold && (
              <motion.div
                key="sold-overlay"
                initial={{ scale: 1.5, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16, ease: 'easeOut' }}
                className="absolute inset-0 z-40 bg-black/85 flex flex-col items-center justify-center p-6 text-center"
              >
                <div className="px-6 py-4 rounded-3xl border-4 border-green-400 bg-gradient-to-b from-green-500/30 to-green-950/80 shadow-[0_0_40px_rgba(74,222,128,0.45)] transform -rotate-3 flex flex-col items-center">
                  <div className="flex items-center gap-2 mb-1">
                    <CheckCircle className="w-6 h-6 text-green-400" />
                    <span className="text-4xl md:text-5xl font-black font-display tracking-widest text-green-400 uppercase">
                      SOLD!
                    </span>
                  </div>
                  {soldStatus.winnerName && (
                    <span className="text-sm md:text-base font-black text-white uppercase tracking-wider mt-1">
                      Winner: <span className="text-cyan-300">{soldStatus.winnerName}</span>
                    </span>
                  )}
                  {soldStatus.amount ? (
                    <span className="text-base md:text-lg font-black font-mono text-yellow-300 mt-1">
                      ₹{soldStatus.amount >= 100 ? (soldStatus.amount / 100).toFixed(2) + ' Crore' : soldStatus.amount + ' Lakhs'}
                    </span>
                  ) : null}
                </div>
              </motion.div>
            )}

            {soldStatus?.isUnsold && (
              <motion.div
                key="unsold-overlay"
                initial={{ scale: 1.5, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16, ease: 'easeOut' }}
                className="absolute inset-0 z-40 bg-black/85 flex flex-col items-center justify-center p-6 text-center"
              >
                <div className="px-6 py-4 rounded-3xl border-4 border-red-500 bg-gradient-to-b from-red-500/30 to-red-950/80 shadow-[0_0_40px_rgba(239,68,68,0.45)] transform rotate-2 flex flex-col items-center">
                  <div className="flex items-center gap-2 mb-1">
                    <XCircle className="w-6 h-6 text-red-500" />
                    <span className="text-4xl md:text-5xl font-black font-display tracking-widest text-red-500 uppercase">
                      UNSOLD
                    </span>
                  </div>
                  <span className="text-xs md:text-sm font-bold text-slate-300 uppercase tracking-widest mt-1">
                    No Bids Received
                  </span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Player Info */}
          <div className="flex-1 p-5 sm:p-6 flex flex-col justify-between">
            <div>
              <h3 className="text-2xl sm:text-3xl font-black uppercase tracking-tight leading-none mb-2 font-display truncate">
                {player.name}
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-1 rounded-lg bg-white/10 text-[10px] font-black uppercase tracking-widest text-white border border-white/10">
                  {player.role}
                </span>
                <span className={`text-[10px] font-black uppercase tracking-widest ${isOverseas ? 'text-purple-300' : 'text-cyan-400'}`}>
                  {player.country}
                </span>
              </div>
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-3 gap-3 pt-2 border-t border-white/10">
              <div className="flex flex-col gap-0.5">
                <div className="flex items-center gap-1.5 text-slate-400">
                  <Zap className="w-3 h-3" />
                  <span className="text-[9px] font-black uppercase tracking-widest">
                    {player.role === 'Bowler' ? 'Econ' : 'SR'}
                  </span>
                </div>
                <span className="text-base sm:text-lg font-black font-mono tabular-nums">
                  {player.role === 'Bowler'
                    ? player.stats.economy || '-'
                    : player.stats.sr || player.stats.economy || '-'}
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <div className="flex items-center gap-1.5 text-slate-400">
                  <Target className="w-3 h-3" />
                  <span className="text-[9px] font-black uppercase tracking-widest">
                    {player.role === 'Bowler' ? 'Wkts' : 'Avg'}
                  </span>
                </div>
                <span className="text-base sm:text-lg font-black font-mono tabular-nums">
                  {player.role === 'Bowler'
                    ? player.stats.wickets || player.stats.bowlAvg || '-'
                    : player.stats.avg || player.stats.bowlAvg || '-'}
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <div className="flex items-center gap-1.5 text-slate-400">
                  <TrendingUp className="w-3 h-3" />
                  <span className="text-[9px] font-black uppercase tracking-widest">Base</span>
                </div>
                <span className="text-base sm:text-lg font-black font-mono tabular-nums text-amber-300">
                  ₹{player.basePrice}L
                </span>
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
});

export default AuctionCard;
