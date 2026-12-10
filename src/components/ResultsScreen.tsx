import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Room, Player, UserProfile, IplTeamCode } from '../types';
import { Home, Share2, Wallet, Star, Check, Trophy, Gift, Ticket } from 'lucide-react';
import AdUnit from './AdUnit';
import { ADSENSE_SLOTS } from '../lib/adsense';
import { AUCTION_FORMAT_RULES, IPL_TEAM_MAP } from '../data/iplTeams';
import TeamLogo from './TeamLogo';
import OfflineEventBanner from './OfflineEventBanner';

interface ResultsScreenProps {
  room: Room;
  user: UserProfile;
  allPlayers: Player[];
  onHome: () => void;
  onShowSupport?: () => void;
  onOpenMiniAuction?: () => void;
  onBookOfflineEvent?: () => void;
  onNavigate?: (path: string) => void;
}

const ResultsScreen: React.FC<ResultsScreenProps> = ({
  room,
  user,
  allPlayers,
  onHome,
  onShowSupport,
  onOpenMiniAuction,
  onBookOfflineEvent,
  onNavigate,
}) => {
  const [sharedNotice, setSharedNotice] = useState(false);

  const isTournament = Boolean(room.isTournament);
  const purseLimit = room.purseLimit || 10000;
  const minSquadSize = room.minSquadSize || 0;
  const maxOverseas = room.maxOverseas || 0;
  const myTeamCode = isTournament ? room.teamAssignments?.[user.uid] : undefined;
  const myEntityId = myTeamCode || user.uid;

  const playerMap = useMemo(() => {
    const map = new Map<string, Player>();
    allPlayers.forEach(p => map.set(p.playerId, p));
    return map;
  }, [allPlayers]);

  const getEntitySquad = (entityId: string) => {
    const playerIds = (room.squads || {})[entityId] || [];
    return playerIds.map(id => playerMap.get(id)).filter((p): p is Player => Boolean(p));
  };

  const fullLeaderboard = useMemo(() => {
    if (isTournament) {
      const teamCodes = Object.keys(room.squads || {}) as IplTeamCode[];
      const allParticipants = Object.values(room.players || {}) as any[];
      return teamCodes
        .map((code) => {
          const teamMeta = IPL_TEAM_MAP[code];
          const squad = getEntitySquad(code);
          const totalScore = squad.reduce((sum, pl) => sum + pl.auctionScore, 0);
          const remainingPurse = (room.purses || {})[code] ?? purseLimit;
          const overseasCount = squad.filter((pl) => pl.country && pl.country !== 'India').length;
          const coOwners = allParticipants
            .filter((p) => p.teamCode === code)
            .map((p) => p.displayName.replace(`${code} · `, ''));
          return {
            uid: code,
            teamCode: code,
            displayName: teamMeta?.name || code,
            coOwnersLabel: coOwners.join(' & ') || 'Franchise Owners',
            photoURL: '',
            totalScore,
            spent: Math.max(0, purseLimit - remainingPurse),
            squadCount: squad.length,
            overseasCount,
            qualifiedMinSquad: minSquadSize > 0 ? squad.length >= minSquadSize : true,
          };
        })
        .sort((a, b) => b.totalScore - a.totalScore);
    }

    return (Object.values(room.players || {}) as any[])
      .map(p => {
        const squad = getEntitySquad(p.uid);
        const totalScore = squad.reduce((sum, player) => sum + player.auctionScore, 0);
        const remainingPurse = (room.purses || {})[p.uid] ?? purseLimit;
        return {
          ...p,
          teamCode: undefined as IplTeamCode | undefined,
          coOwnersLabel: '',
          totalScore,
          spent: Math.max(0, purseLimit - remainingPurse),
          squadCount: squad.length,
          overseasCount: squad.filter((pl) => pl.country && pl.country !== 'India').length,
          qualifiedMinSquad: true,
        };
      })
      .sort((a, b) => b.totalScore - a.totalScore);
  }, [isTournament, room.players, room.squads, room.purses, purseLimit, minSquadSize, playerMap]);

  const myStatsIndex = fullLeaderboard.findIndex(p => p.uid === myEntityId);
  const myStats = myStatsIndex >= 0 ? fullLeaderboard[myStatsIndex] : undefined;
  const myRank = myStatsIndex + 1;
  const mySquad = useMemo(() => getEntitySquad(myEntityId), [room.squads, myEntityId, playerMap]);
  const leaderboard = fullLeaderboard.slice(0, 50);
  const champion = leaderboard[0];

  const handleShareResults = async () => {
    const shareText = isTournament && myTeamCode
      ? `My team ${IPL_TEAM_MAP[myTeamCode]?.name || myTeamCode} finished #${myRank || 1} in the Official IPL Mini Auction 2026 on Auction Pitch with ${myStats?.totalScore || 0} pts! Play now: https://auctionpitch.vercel.app/`
      : `I finished #${myRank || 1} in an Auction Pitch IPL Auction with ${myStats?.totalScore || 0} pts (${myStats?.squadCount || 0} players, ₹${((myStats?.spent || 0) / 100).toFixed(2)} Cr spent)! Play free: https://auctionpitch.vercel.app/`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: 'Auction Pitch – IPL Auction Results',
          text: shareText,
          url: 'https://auctionpitch.vercel.app/',
        });
      } else {
        await navigator.clipboard.writeText(shareText);
      }
      setSharedNotice(true);
      setTimeout(() => setSharedNotice(false), 2500);
    } catch {
      try {
        await navigator.clipboard.writeText(shareText);
        setSharedNotice(true);
        setTimeout(() => setSharedNotice(false), 2500);
      } catch {
        // Ignore user-cancelled share dialog
      }
    }
  };

  return (
    <div className="flex-1 p-4 sm:p-8 max-w-6xl mx-auto w-full pb-20">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
        
        {/* Header Section */}
        <div className="md:col-span-12 flex flex-col md:flex-row items-center justify-between gap-8 mb-2">
          <div className="flex flex-col text-center md:text-left">
            <span className="text-[10px] font-black text-slate-500 uppercase tracking-[0.4em] mb-2">
              {room.title ? `${room.title} Concluded` : isTournament ? 'IPL Auction Concluded' : 'Auction Concluded'}
            </span>
            <h2 className="text-4xl sm:text-6xl font-black font-display tracking-tighter uppercase">Final Standings</h2>
          </div>
          <div className="flex gap-4">
            <button 
              onClick={handleShareResults}
              className="px-6 sm:px-8 py-4 rounded-2xl glass text-cyan-400 hover:bg-cyan-400/10 transition-all font-black uppercase text-xs tracking-widest flex items-center gap-3 cursor-pointer"
            >
              {sharedNotice ? <Check className="w-4 h-4 text-emerald-400" /> : <Share2 className="w-4 h-4" />}
              {sharedNotice ? 'Copied!' : 'Share'}
            </button>
            <button 
              onClick={onHome}
              className="px-6 sm:px-8 py-4 rounded-2xl bg-white text-black font-black uppercase text-xs tracking-widest flex items-center gap-3 hover:scale-105 transition-all cursor-pointer"
            >
              <Home className="w-4 h-4" />
              Home
            </button>
          </div>
        </div>

        {/* Tournament Smartwatch Champion Banner */}
        {isTournament && champion && (
          <div className="md:col-span-12 rounded-3xl bg-gradient-to-r from-amber-500/15 via-yellow-400/10 to-orange-500/15 border border-amber-400/35 p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-5 text-left">
              {champion.teamCode ? (
                <TeamLogo code={champion.teamCode} size={64} />
              ) : (
                <div className="w-16 h-16 rounded-2xl bg-amber-400/20 flex items-center justify-center">
                  <Trophy className="w-8 h-8 text-amber-300" />
                </div>
              )}
              <div>
                <div className="flex items-center gap-2 text-amber-300 text-xs font-black uppercase tracking-widest mb-1">
                  <Gift className="w-4 h-4" />
                  <span>Highest Score · {room.prizeLabel || AUCTION_FORMAT_RULES.miniPrizeLabel} Champion</span>
                </div>
                <h3 className="text-2xl sm:text-3xl font-black font-display uppercase text-white">
                  {champion.displayName}
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 mt-1">
                  Owners: <strong className="text-white">{champion.coOwnersLabel}</strong> · {champion.squadCount} Players ({champion.overseasCount} Overseas)
                </p>
              </div>
            </div>

            <div className="text-center md:text-right px-6 py-4 rounded-2xl bg-black/40 border border-amber-400/30">
              <div className="text-[10px] font-black uppercase tracking-widest text-amber-300">Winning Squad Score</div>
              <div className="text-4xl font-black font-mono text-white tabular-nums">{champion.totalScore}</div>
            </div>
          </div>
        )}

        {/* Leaderboard Section */}
        <div className="md:col-span-8 bento-item glass-dark">
          <h3 className="text-2xl font-black uppercase tracking-tighter mb-8 font-display">
            {isTournament ? 'Franchise Score Leaderboard' : 'Leaderboard'}
          </h3>
          <div className="space-y-4">
            {leaderboard.map((p, idx) => (
              <motion.div 
                key={p.uid}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(idx * 0.08, 0.5) }}
                className={`p-5 sm:p-6 rounded-2xl border flex items-center justify-between group transition-all ${p.uid === myEntityId ? 'bg-cyan-500/5 border-cyan-500/30' : 'bg-white/5 border-white/5 hover:bg-white/10'}`}
              >
                <div className="flex items-center gap-4 sm:gap-6">
                  <div className={`w-10 h-10 sm:w-12 sm:h-12 rounded-xl flex items-center justify-center font-black text-lg sm:text-xl ${idx === 0 ? 'bg-yellow-400 text-black' : idx === 1 ? 'bg-slate-300 text-black' : idx === 2 ? 'bg-orange-500 text-white' : 'bg-white/10 text-slate-400'}`}>
                    {idx + 1}
                  </div>
                  <div className="flex items-center gap-3 sm:gap-4">
                    {p.teamCode ? (
                      <TeamLogo code={p.teamCode} size={44} />
                    ) : (
                      <img src={p.photoURL} className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl" alt="" />
                    )}
                    <div className="flex flex-col">
                      <span className="text-base sm:text-lg font-black uppercase tracking-tight">{p.displayName}</span>
                      <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">
                        {p.squadCount} Players
                        {isTournament && maxOverseas > 0 ? ` · ${p.overseasCount}/${maxOverseas} OS` : ''}
                        {isTournament && p.coOwnersLabel ? ` · ${p.coOwnersLabel}` : ''}
                      </span>
                    </div>
                  </div>
                </div>
                
                <div className="flex items-center gap-6 sm:gap-12">
                  <div className="hidden sm:flex flex-col items-end">
                    <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Spent</span>
                    <span className="text-sm font-black font-mono tabular-nums">₹{(p.spent / 100).toFixed(2)} Cr</span>
                  </div>
                  <div className="flex flex-col items-end">
                    <span className="text-[9px] font-black text-cyan-400 uppercase tracking-widest">
                      {idx === 0 && isTournament ? 'Champion Lead' : 'Squad Score'}
                    </span>
                    <span className="text-xl sm:text-2xl font-black font-mono text-cyan-400 tabular-nums">{p.totalScore}</span>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>

        {/* My Squad Summary */}
        <div className="md:col-span-4 space-y-6">
          <div className="bento-item glass-dark bg-gradient-to-br from-cyan-500/10 to-purple-600/10">
            <h3 className="text-xl font-black uppercase tracking-tighter mb-6 font-display">
              {isTournament && myTeamCode ? `${myTeamCode} Stats` : 'Your Stats'}
            </h3>
            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-white/5 border border-white/5">
                <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest block mb-1">Rank</span>
                <span className="text-2xl font-black font-display">#{myRank || '--'}</span>
              </div>
              <div className="p-4 rounded-2xl bg-white/5 border border-white/5">
                <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest block mb-1">Squad Size</span>
                <span className="text-2xl font-black font-display">{myStats?.squadCount || 0}</span>
              </div>
              <div className="p-4 rounded-2xl bg-white/5 border border-white/5">
                <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest block mb-1">Total Spent</span>
                <span className="text-xl font-black font-mono tabular-nums">₹{((myStats?.spent || 0) / 100).toFixed(2)} Cr</span>
              </div>
              <div className="p-4 rounded-2xl bg-white/5 border border-white/5">
                <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest block mb-1">Pts / Cr</span>
                <span className="text-xl font-black font-mono tabular-nums">
                  {myStats && myStats.spent > 0 ? (myStats.totalScore / (myStats.spent / 100)).toFixed(1) : '0.0'}
                </span>
              </div>
            </div>
          </div>

          <div className="bento-item glass-dark">
            <h3 className="text-xl font-black uppercase tracking-tighter mb-6 font-display">
              {isTournament && myTeamCode ? `${myTeamCode} Squad` : 'Your Squad'}
            </h3>
            <div className="space-y-3">
              {mySquad.map(p => (
                <div key={p.playerId} className="flex items-center justify-between p-3 rounded-xl bg-white/5 border border-white/5 group hover:border-cyan-400/30 transition-all">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-cyan-500/20 flex items-center justify-center">
                      <Star className="w-4 h-4 text-cyan-400" />
                    </div>
                    <div className="flex flex-col">
                      <span className="text-xs font-black uppercase tracking-tight">{p.name}</span>
                      <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest">
                        {p.role} {p.country !== 'India' ? '· Overseas' : ''}
                      </span>
                    </div>
                  </div>
                  <span className="text-xs font-black font-mono text-cyan-400 tabular-nums">{p.auctionScore}</span>
                </div>
              ))}
              {mySquad.length === 0 && (
                <div className="text-center py-8 text-slate-500 text-xs font-bold uppercase tracking-widest">
                  No players acquired
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Normal Game -> Official IPL Mini & Mega Auction Rules Callout */}
        {!isTournament && onOpenMiniAuction && (
          <div className="md:col-span-12 flex flex-col sm:flex-row items-center justify-between p-6 rounded-3xl bg-gradient-to-r from-emerald-500/12 via-cyan-500/10 to-amber-500/15 border border-amber-400/35 gap-6">
            <div className="flex items-center gap-4 text-left">
              <div className="w-14 h-14 rounded-2xl bg-amber-400/20 border border-amber-400/30 flex items-center justify-center flex-shrink-0">
                <Trophy className="w-7 h-7 text-amber-300" />
              </div>
              <div className="space-y-1">
                <span className="text-[10px] font-black text-emerald-300 uppercase tracking-widest block">
                  {AUCTION_FORMAT_RULES.miniShort}
                </span>
                <h4 className="text-base sm:text-lg font-black text-white uppercase tracking-tight">
                  Play Daily Free Mini Auctions &amp; ₹9 Mega Auctions!
                </h4>
                <p className="text-xs text-amber-200 font-semibold">
                  {AUCTION_FORMAT_RULES.megaFull}
                </p>
              </div>
            </div>
            <button
              onClick={onOpenMiniAuction}
              className="w-full sm:w-auto px-7 py-4 rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-400 text-black font-black uppercase text-xs tracking-widest hover:brightness-105 active:scale-95 transition-all flex items-center justify-center gap-2 flex-shrink-0 cursor-pointer"
            >
              <Ticket className="w-4 h-4" />
              View Official Auctions
            </button>
          </div>
        )}

        {/* Real Auction – Offline Delhi Event Banner */}
        {onBookOfflineEvent && (
          <div className="md:col-span-12">
            <OfflineEventBanner
              variant="compact"
              onBookTicket={onBookOfflineEvent}
              onNavigate={onNavigate}
            />
          </div>
        )}

        {/* Policy-Safe Post-Auction Ad Slot (far from active bidding controls) */}
        <div className="md:col-span-12">
          <AdUnit slot={ADSENSE_SLOTS.results} format="horizontal" className="my-2" />
        </div>

        {onShowSupport && (
          <div className="md:col-span-12 flex flex-col sm:flex-row items-center justify-between p-6 rounded-3xl bg-gradient-to-r from-amber-500/10 via-yellow-500/10 to-orange-500/10 border border-yellow-400/30 gap-6 mt-2">
            <div className="flex items-center gap-4 text-left">
              <div className="w-14 h-14 rounded-2xl bg-yellow-400/20 border border-yellow-400/30 flex items-center justify-center flex-shrink-0">
                <span className="text-2xl">☕</span>
              </div>
              <div>
                <span className="text-[10px] font-black text-yellow-400 uppercase tracking-widest block">Enjoyed this IPL Auction?</span>
                <h4 className="text-base sm:text-lg font-black text-white uppercase tracking-tight">Support Developer & Keep Servers Fast</h4>
                <p className="text-xs text-slate-400">Tip the creator a Chai (₹20) or Coffee (₹50) via UPI to fuel new cricket updates!</p>
              </div>
            </div>
            <button 
              onClick={onShowSupport}
              className="w-full sm:w-auto px-8 py-4 rounded-2xl bg-gradient-to-r from-yellow-400 to-amber-400 text-black font-black uppercase text-xs tracking-widest hover:scale-105 active:scale-95 transition-all shadow-[0_0_25px_rgba(245,158,11,0.3)] flex items-center justify-center gap-2 flex-shrink-0 cursor-pointer"
            >
              <Wallet className="w-4 h-4" />
              Tip / Donate UPI (₹20+)
            </button>
          </div>
        )}

      </div>
    </div>
  );
};

export default ResultsScreen;
