import React from 'react';
import { Plus, Users, ArrowRight, Hash } from 'lucide-react';

interface CreateRoomBannerProps {
  variant?: 'hero' | 'compact';
  onCreateRoom: () => void;
  onJoinRoom?: () => void;
}

const CreateRoomBanner: React.FC<CreateRoomBannerProps> = ({
  variant = 'compact',
  onCreateRoom,
  onJoinRoom,
}) => {
  if (variant === 'hero') {
    return (
      <div className="relative overflow-hidden rounded-3xl p-6 sm:p-8 bg-gradient-to-br from-cyan-500/18 via-[#0a131f] to-purple-600/18 border-2 border-cyan-400/50 shadow-[0_14px_40px_rgba(34,211,238,0.12)] text-left">
        <div className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-[radial-gradient(circle,rgba(34,211,238,0.16),transparent_65%)]" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-[radial-gradient(circle,rgba(168,85,247,0.16),transparent_65%)]" />

        <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-xl">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-[0.2em] text-cyan-300">
              <Users className="w-3.5 h-3.5" />
              Multiplayer Auction Rooms · 100% Free
            </span>
            <h3 className="text-2xl sm:text-3xl font-black uppercase tracking-tight font-display text-white">
              Create Your Own Private IPL Auction Room
            </h3>
            <p className="text-xs sm:text-sm text-slate-300 font-medium leading-relaxed">
              Pick 2, 3, 5, or 10 players, customize your bid timer, share the 6-digit room code with friends, and run a live real-time bidding war anytime.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onCreateRoom}
              className="px-6 py-4 rounded-2xl bg-gradient-to-r from-cyan-400 to-purple-500 text-black font-black text-xs sm:text-sm uppercase tracking-wider inline-flex items-center justify-center gap-2 hover:brightness-105 active:scale-[0.98] transition-all shadow-[0_0_24px_rgba(34,211,238,0.28)] cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              <span>Create Room</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            {onJoinRoom && (
              <button
                type="button"
                onClick={onJoinRoom}
                className="px-5 py-4 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/15 text-slate-200 font-extrabold text-xs uppercase tracking-wider inline-flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap"
              >
                <Hash className="w-4 h-4 text-purple-300" />
                <span>Join Code</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onCreateRoom}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onCreateRoom();
        }
      }}
      className="relative overflow-hidden rounded-2xl p-4 sm:p-5 bg-gradient-to-r from-cyan-500/14 via-[#0b1320] to-purple-600/14 border border-cyan-400/40 hover:border-cyan-300/70 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-left cursor-pointer group"
    >
      <div className="flex items-center gap-3.5 min-w-0">
        <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-cyan-400/20 to-purple-500/25 border border-cyan-400/40 flex items-center justify-center shrink-0">
          <Plus className="w-5 h-5 text-cyan-300" />
        </div>
        <div className="min-w-0">
          <div className="text-[10px] font-black uppercase tracking-[0.2em] text-cyan-300">
            Play With Friends · Free
          </div>
          <h4 className="text-base sm:text-lg font-black uppercase tracking-tight font-display text-white group-hover:text-cyan-100 transition-colors truncate">
            Create Your Own Auction Room
          </h4>
          <p className="text-[11px] text-slate-300 truncate">
            Choose 2–10 players, set bid timer &amp; share a room code instantly.
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {onJoinRoom && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onJoinRoom();
            }}
            className="px-3.5 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-slate-200 font-bold text-[11px] uppercase tracking-wider transition-all cursor-pointer whitespace-nowrap"
          >
            Join
          </button>
        )}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onCreateRoom();
          }}
          className="flex-1 sm:flex-none px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-purple-500 text-black font-black text-xs uppercase tracking-wider inline-flex items-center justify-center gap-1.5 hover:brightness-105 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5 stroke-[3]" />
          <span>Create Room</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

export default CreateRoomBanner;
