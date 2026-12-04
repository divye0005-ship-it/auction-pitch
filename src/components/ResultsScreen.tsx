import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Room, Player, UserProfile } from '../types';
import { Home, Share2, Wallet, Star, Check } from 'lucide-react';
import AdUnit from './AdUnit';
import { ADSENSE_SLOTS } from '../lib/adsense';

interface ResultsScreenProps {
  room: Room;
  user: UserProfile;
  allPlayers: Player[];
  onHome: () => void;
  onShowSupport?: () => void;
}

const ResultsScreen: React.FC<ResultsScreenProps> = ({ room, user, allPlayers, onHome, onShowSupport }) => {
  const [sharedNotice, setSharedNotice] = useState(false);

  const playerMap = useMemo(() => {
    const map = new Map<string, Player>();
    allPlayers.forEach(p => map.set(p.playerId, p));
    return map;
  }, [allPlayers]);

  const getPlayerSquad = (uid: string) => {
    const playerIds = room.squads[uid] || [];
    return playerIds.map(id => playerMap.get(id)).filter((p): p is Player => Boolean(p));
  };

  const fullLeaderboard = useMemo(() => {
    return (Object.values(room.players) as any[])
      .map(p => {
        const squad = getPlayerSquad(p.uid);
        const totalScore = squad.reduce((sum, player) => sum + player.auctionScore, 0);
        const remainingPurse = room.purses[p.uid] ?? 10000;
        return {
          ...p,
          totalScore,
          spent: Math.max(0, 10000 - remainingPurse),
          squadCount: squad.length,
        };
      })
      .sort((a, b) => b.totalScore - a.totalScore);
  }, [room.players, room.squads, room.purses, playerMap]);

  const myStatsIndex = fullLeaderboard.findIndex(p => p.uid === user.uid);
  const myStats = myStatsIndex >= 0 ? fullLeaderboard[myStatsIndex] : undefined;
  const myRank = myStatsIndex + 1;
  const mySquad = useMemo(() => getPlayerSquad(user.uid), [room.squads, user.uid, playerMap]);
  const leaderboard = fullLeaderboard.slice(0, 50);

  const handleShareResults = async () => {
    const shareText = `I finished #${myRank || 1} in an Auction Pitch IPL Auction with ${myStats?.totalScore || 0} pts (${myStats?.squadCount || 0} players, ₹${((myStats?.spent || 0) / 100).toFixed(2)} Cr spent)! Play free: https://auctionpitch.vercel.app/`;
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
    <div className="flex-1 p-4 sm:p-8 max-w-6xl mx-auto w-full overflow-y-auto">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
        
        {/* Header Section */}
        <div className="md:col-span-12 flex flex-col md:flex-row items-center justify-between gap-8 mb-4">
          <div className="flex flex-col text-center md:text-left">
            <span className="text-[10px] font-black text-slate-500 uppercase tracking-[0.4em] mb-2">Auction Concluded</span>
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

        {/* Leaderboard Section */}
        <div className="md:col-span-8 bento-item glass-dark">
          <h3 className="text-2xl font-black uppercase tracking-tighter mb-8 font-display">Leaderboard</h3>
          <div className="space-y-4">
            {leaderboard.map((p, idx) => (
              <motion.div 
                key={p.uid}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(idx * 0.08, 0.5) }}
                className={`p-5 sm:p-6 rounded-2xl border flex items-center justify-between group transition-all ${p.uid === user.uid ? 'bg-cyan-500/5 border-cyan-500/30' : 'bg-white/5 border-white/5 hover:bg-white/10'}`}
              >
                <div className="flex items-center gap-4 sm:gap-6">
                  <div className={`w-10 h-10 sm:w-12 sm:h-12 rounded-xl flex items-center justify-center font-black text-lg sm:text-xl ${idx === 0 ? 'bg-yellow-400 text-black' : idx === 1 ? 'bg-slate-300 text-black' : idx === 2 ? 'bg-orange-500 text-white' : 'bg-white/10 text-slate-400'}`}>
                    {idx + 1}
                  </div>
                  <div className="flex items-center gap-3 sm:gap-4">
                    <img src={p.photoURL} className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl" alt="" />
                    <div className="flex flex-col">
                      <span className="text-base sm:text-lg font-black uppercase tracking-tight">{p.displayName}</span>
                      <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">{p.squadCount} Players Acquired</span>
                    </div>
                  </div>
                </div>
                
                <div className="flex items-center gap-6 sm:gap-12">
                  <div className="hidden sm:flex flex-col items-end">
                    <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Spent</span>
                    <span className="text-sm font-black font-mono">₹{(p.spent / 100).toFixed(2)} Cr</span>
                  </div>
                  <div className="flex flex-col items-end">
                    <span className="text-[9px] font-black text-cyan-400 uppercase tracking-widest">Squad Score</span>
                    <span className="text-xl sm:text-2xl font-black font-mono text-cyan-400">{p.totalScore}</span>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>

        {/* My Squad Summary */}
        <div className="md:col-span-4 space-y-6">
          <div className="bento-item glass-dark bg-gradient-to-br from-cyan-500/10 to-purple-600/10">
            <h3 className="text-xl font-black uppercase tracking-tighter mb-6 font-display">Your Stats</h3>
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
                <span className="text-xl font-black font-mono">₹{((myStats?.spent || 0) / 100).toFixed(2)} Cr</span>
              </div>
              <div className="p-4 rounded-2xl bg-white/5 border border-white/5">
                <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest block mb-1">Pts / Cr</span>
                <span className="text-xl font-black font-mono">
                  {myStats && myStats.spent > 0 ? (myStats.totalScore / (myStats.spent / 100)).toFixed(1) : '0.0'}
                </span>
              </div>
            </div>
          </div>

          <div className="bento-item glass-dark max-h-[400px] overflow-y-auto">
            <h3 className="text-xl font-black uppercase tracking-tighter mb-6 font-display">Your Squad</h3>
            <div className="space-y-3">
              {mySquad.map(p => (
                <div key={p.playerId} className="flex items-center justify-between p-3 rounded-xl bg-white/5 border border-white/5 group hover:border-cyan-400/30 transition-all">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-cyan-500/20 flex items-center justify-center">
                      <Star className="w-4 h-4 text-cyan-400" />
                    </div>
                    <div className="flex flex-col">
                      <span className="text-xs font-black uppercase tracking-tight">{p.name}</span>
                      <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest">{p.role}</span>
                    </div>
                  </div>
                  <span className="text-xs font-black font-mono text-cyan-400">{p.auctionScore}</span>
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
