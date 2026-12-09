import React from 'react';
import { Crown, Sparkles, TrendingUp, Award } from 'lucide-react';
import { BuyAchievement } from '../types';
import { getPlayerFallbackAvatar } from '../services/playerData';

interface BuyAchievementsSectionProps {
  bestBuy?: BuyAchievement;
  mostExpensiveBuy?: BuyAchievement;
  compact?: boolean;
  onViewProfile?: () => void;
}

function formatLakhs(lakhs: number): string {
  if (lakhs >= 100) {
    return `₹${(lakhs / 100).toFixed(2)} Cr`;
  }
  return `₹${lakhs} L`;
}

const AchievementCard: React.FC<{
  type: 'best' | 'expensive';
  achievement?: BuyAchievement;
  compact?: boolean;
}> = ({ type, achievement, compact }) => {
  const isBest = type === 'best';
  const accentBorder = isBest ? 'border-emerald-400/35' : 'border-amber-400/35';
  const accentBg = isBest
    ? 'from-emerald-500/12 via-[#0e1520] to-cyan-500/10'
    : 'from-amber-500/12 via-[#15121d] to-orange-500/10';
  const accentText = isBest ? 'text-emerald-400' : 'text-amber-400';
  const label = isBest ? 'Best Buy' : 'Most Expensive Buy';
  const subLabel = isBest ? 'Highest Value Steal' : 'Biggest Record Bid';
  const Icon = isBest ? Sparkles : Crown;

  return (
    <div
      className={`rounded-2xl bg-gradient-to-br ${accentBg} border ${accentBorder} ${
        compact ? 'p-3.5' : 'p-4 sm:p-5'
      } text-left flex flex-col justify-between gap-3`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5">
          <Icon className={`w-4 h-4 ${accentText}`} />
          <span className={`text-[11px] font-black uppercase tracking-wider ${accentText}`}>
            {label}
          </span>
        </div>
        <span className="text-[10px] font-bold text-slate-400">{subLabel}</span>
      </div>

      {achievement ? (
        <div className="flex items-center gap-3 min-w-0">
          <img
            src={achievement.photoUrl || getPlayerFallbackAvatar(achievement.playerName)}
            onError={(e) => {
              const target = e.currentTarget;
              const fallback = getPlayerFallbackAvatar(achievement.playerName);
              if (target.src !== fallback) target.src = fallback;
            }}
            alt={achievement.playerName}
            className="w-12 h-12 rounded-xl object-cover object-top bg-white/10 border border-white/15 shrink-0"
          />
          <div className="min-w-0 flex-1">
            <h4 className="text-sm sm:text-base font-black text-white truncate leading-tight">
              {achievement.playerName}
            </h4>
            <p className="text-[11px] font-semibold text-slate-400 truncate mt-0.5">
              {achievement.role} · {achievement.team} · OVR {achievement.auctionScore}
            </p>
            <div className="flex flex-wrap items-center gap-2 mt-1.5 tabular-nums">
              <span className={`text-sm font-black ${accentText}`}>
                {formatLakhs(achievement.priceLakhs)}
              </span>
              {isBest ? (
                <span className="text-[10px] font-bold text-emerald-300/90 inline-flex items-center gap-0.5">
                  <TrendingUp className="w-3 h-3" />
                  {achievement.valueRatio} pts/Cr
                </span>
              ) : (
                <span className="text-[10px] font-bold text-amber-300/90 inline-flex items-center gap-0.5">
                  <Award className="w-3 h-3" />
                  Personal High
                </span>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="py-2 flex items-center gap-3 text-slate-400">
          <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center shrink-0">
            <Icon className="w-4 h-4 text-slate-500" />
          </div>
          <p className="text-xs font-semibold leading-snug">
            Win players in any auction to unlock your {label.toLowerCase()}!
          </p>
        </div>
      )}
    </div>
  );
};

const BuyAchievementsSection: React.FC<BuyAchievementsSectionProps> = ({
  bestBuy,
  mostExpensiveBuy,
  compact = false,
  onViewProfile,
}) => {
  return (
    <div className="w-full space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Award className="w-4 h-4 text-amber-400" />
          <h3 className="text-xs sm:text-sm font-black uppercase tracking-wider text-white">
            Auction Achievements
          </h3>
        </div>
        {onViewProfile && (
          <button
            type="button"
            onClick={onViewProfile}
            className="text-[11px] font-bold text-cyan-400 hover:text-cyan-300 cursor-pointer"
          >
            View Profile →
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <AchievementCard type="best" achievement={bestBuy} compact={compact} />
        <AchievementCard type="expensive" achievement={mostExpensiveBuy} compact={compact} />
      </div>
    </div>
  );
};

export default React.memo(BuyAchievementsSection);
