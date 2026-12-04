import React, { useEffect, useState } from 'react';
import {
  Calendar,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Watch,
  Users,
  RefreshCw,
  ArrowRight,
  Lock,
  Sparkles,
  Trophy,
  Pin,
  X,
  Ticket,
} from 'lucide-react';
import { EventTicketSlot, IplTeamCode, TournamentEventDoc, UserProfile } from '../types';
import { IPL_TEAMS, IPL_TEAM_MAP, MINI_AUCTION_CONFIG } from '../data/iplTeams';
import {
  eventService,
  getEventWaveMetrics,
  getTeamAvailability,
  getUserTicketInEvent,
} from '../services/eventService';
import TeamLogo from './TeamLogo';
import MiniAuctionCheckoutModal from './MiniAuctionCheckoutModal';

interface PinnedTournamentEventsProps {
  user: UserProfile | null;
  onRequireLogin: () => void;
  onEnterLiveTournament: (roomId: string) => void;
  onNotify?: (msg: string) => void;
  openSelectorSignal?: number;
}

interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isLiveTime: boolean;
}

export function getCountdownParts(targetIso: string): CountdownParts {
  const diff = new Date(targetIso).getTime() - Date.now();
  if (diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, isLiveTime: true };
  }
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);
  return { days, hours, minutes, seconds, isLiveTime: false };
}

const PinnedTournamentEvents: React.FC<PinnedTournamentEventsProps> = ({
  user,
  onRequireLogin,
  onEnterLiveTournament,
  onNotify,
  openSelectorSignal = 0,
}) => {
  const [eventDoc, setEventDoc] = useState<TournamentEventDoc | null>(null);
  const [userBookings, setUserBookings] = useState<EventTicketSlot[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [showTeamModal, setShowTeamModal] = useState(false);
  const [countdown, setCountdown] = useState<CountdownParts>(() =>
    getCountdownParts(MINI_AUCTION_CONFIG.startTimeIso)
  );
  const [checkoutTeam, setCheckoutTeam] = useState<{ code: IplTeamCode; slotNumber: 1 | 2 } | null>(
    null
  );

  const loadEvent = async (force = false) => {
    setRefreshing(true);
    try {
      const data = await eventService.getMiniAuctionEvent(force);
      setEventDoc(data);
      if (user?.uid) {
        const myHistory = await eventService.getUserBookings(user.uid);
        setUserBookings(myHistory);
      }
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadEvent(false);
  }, [user?.uid]);

  useEffect(() => {
    if (openSelectorSignal > 0) {
      setShowTeamModal(true);
      loadEvent(true);
    }
  }, [openSelectorSignal]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setCountdown(getCountdownParts(MINI_AUCTION_CONFIG.startTimeIso));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const currentEvent = eventDoc;
  const waveMetrics = currentEvent ? getEventWaveMetrics(currentEvent) : null;
  const activeTicket = getUserTicketInEvent(currentEvent, user?.uid);
  const latestRejectedBooking = !activeTicket
    ? userBookings.find((b) => b.status === 'rejected')
    : null;

  const pad = (n: number) => String(n).padStart(2, '0');

  const handleOpenTeamPicker = () => {
    setShowTeamModal(true);
    loadEvent(false);
  };

  return (
    <>
      {/* Ultra-Compact Pinned Room Strips — Sit neatly at the top of Rooms */}
      <div aria-label="Pinned Official Auction Rooms" className="space-y-2 mb-4">
        {/* PIN #1 — IPL MINI AUCTION 2026 (Slim Highlighted Pinned Room Row) */}
        <div
          onClick={handleOpenTeamPicker}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handleOpenTeamPicker();
            }
          }}
          className="rounded-xl px-3.5 py-2.5 bg-gradient-to-r from-amber-500/15 via-[#101625] to-cyan-500/10 border border-amber-400/45 hover:border-amber-300 transition-all cursor-pointer group flex flex-wrap items-center justify-between gap-x-4 gap-y-2"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-amber-400/15 border border-amber-400/35 flex items-center justify-center shrink-0">
              <Pin className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <h3 className="text-sm font-extrabold font-display text-white group-hover:text-amber-200 transition-colors truncate">
                  {MINI_AUCTION_CONFIG.title}
                </h3>
                <span className="text-[11px] font-mono font-bold text-amber-300 tabular-nums">
                  {pad(countdown.days)}d:{pad(countdown.hours)}h:{pad(countdown.minutes)}m:{pad(countdown.seconds)}s
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-300">
                <span>12 Dec · 12 PM</span>
                <span className="text-slate-600">·</span>
                <span className="inline-flex items-center gap-1 text-amber-300 font-semibold">
                  <Watch className="w-3 h-3" />
                  Smartwatch
                </span>
                <span className="text-slate-600">·</span>
                <span className="tabular-nums text-cyan-300 font-semibold">
                  {waveMetrics
                    ? waveMetrics.wave === 1
                      ? `${waveMetrics.wave1BookedCount}/10 Teams`
                      : `${waveMetrics.totalBookedCount}/20 Seats`
                    : '20 Seats'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 ml-auto shrink-0">
            {activeTicket ? (
              <>
                <span className="text-[11px] font-bold text-emerald-300 inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {activeTicket.teamCode} #{activeTicket.slotNumber}
                </span>
                {currentEvent?.status === 'live' && currentEvent.liveRoomId ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onEnterLiveTournament(currentEvent.liveRoomId!);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-cyan-400 to-blue-500 text-black font-extrabold text-[11px] inline-flex items-center gap-1 hover:brightness-105 transition-all cursor-pointer whitespace-nowrap"
                  >
                    <span>Enter Live</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleOpenTeamPicker();
                    }}
                    className="px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 font-bold text-[11px] hover:bg-emerald-500/30 transition-all cursor-pointer whitespace-nowrap"
                  >
                    View Pass
                  </button>
                )}
              </>
            ) : (
              <>
                <span className="text-[11px] tabular-nums hidden sm:inline">
                  <span className="line-through text-slate-500 mr-1">₹{MINI_AUCTION_CONFIG.originalPrice}</span>
                  <span className="text-rose-400 font-bold">1 Slot Left</span>
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleOpenTeamPicker();
                  }}
                  className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-amber-400 to-yellow-500 text-black font-extrabold text-[11px] inline-flex items-center gap-1 hover:brightness-105 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
                >
                  <Ticket className="w-3 h-3" />
                  <span>Get Ticket · ₹{MINI_AUCTION_CONFIG.dealPrice}</span>
                </button>
              </>
            )}
          </div>

          {latestRejectedBooking && (
            <div className="w-full text-[11px] text-rose-300 flex items-center gap-1.5 pt-1 border-t border-white/10">
              <AlertTriangle className="w-3 h-3 shrink-0" />
              <span>
                Previous {latestRejectedBooking.teamCode} pass rejected ({latestRejectedBooking.rejectionReason || 'UPI not received'}). Click to re-book.
              </span>
            </div>
          )}
        </div>

        {/* PIN #2 — IPL MEGA AUCTION (Ultra-Compact Coming Soon Row) */}
        <div className="rounded-xl px-3.5 py-2 bg-gradient-to-r from-purple-500/12 via-[#0f1320] to-[#0a0d14] border border-purple-400/30 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-purple-400/15 border border-purple-400/30 flex items-center justify-center shrink-0">
              <Pin className="w-3.5 h-3.5 fill-purple-400 text-purple-400" />
            </div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
              <h3 className="text-sm font-extrabold font-display text-white truncate">
                IPL Mega Auction
              </h3>
              <span className="text-[11px] text-slate-400 hidden sm:inline">
                · 10 IPL Franchises · Mega Rebuild
              </span>
            </div>
          </div>

          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-purple-200 whitespace-nowrap ml-auto">
            <Sparkles className="w-3 h-3 text-amber-300" />
            <span>Coming Soon · Date Reveal Soon</span>
          </span>
        </div>
      </div>

      {/* 10-Team Franchise Picker Modal (Opens on Click so Rooms Tab Stays Clean!) */}
      {showTeamModal && (
        <div
          className="fixed inset-0 z-[1010] bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Choose Your IPL Franchise for Mini Auction 2026"
        >
          <div className="w-full max-w-5xl max-h-[92vh] rounded-3xl bg-[#0c111b] border border-amber-400/35 shadow-2xl overflow-hidden flex flex-col my-auto">
            {/* Modal Header */}
            <div className="px-5 sm:px-7 py-4 border-b border-white/10 bg-gradient-to-r from-amber-500/15 via-[#0c111b] to-cyan-500/10 flex items-center justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-amber-300">
                  <span>Official Live Event · {MINI_AUCTION_CONFIG.displayDateLabel}</span>
                  <span aria-hidden="true" className="text-slate-500">·</span>
                  <span className="inline-flex items-center gap-1 text-white tabular-nums">
                    <Clock className="w-3.5 h-3.5 text-cyan-400" />
                    {pad(countdown.days)}d {pad(countdown.hours)}h {pad(countdown.minutes)}m {pad(countdown.seconds)}s
                  </span>
                </div>
                <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight font-display text-white mt-0.5">
                  {MINI_AUCTION_CONFIG.title} — Pick Your Franchise
                </h2>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => loadEvent(true)}
                  disabled={refreshing}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
                  title="Refresh live seat availability"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                  <span className="hidden sm:inline">Refresh</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowTeamModal(false)}
                  aria-label="Close franchise selector"
                  className="p-2 rounded-xl bg-white/5 hover:bg-white/15 text-slate-300 hover:text-white transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="p-5 sm:p-7 overflow-y-auto space-y-5">
              {/* Rules + Prize + Deal Strip */}
              <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-slate-200">
                  <span className="inline-flex items-center gap-1.5 font-bold text-amber-300">
                    <Watch className="w-4 h-4 text-amber-400" />
                    Highest Team Score Wins Smartwatch
                  </span>
                  <span className="text-slate-600 hidden sm:inline">|</span>
                  <span>
                    <strong className="text-white">₹125 Cr</strong> Purse ·{' '}
                    <strong className="text-white">18–25</strong> Players · Max{' '}
                    <strong className="text-white">8 Overseas</strong>
                  </span>
                  <span className="text-slate-600 hidden sm:inline">|</span>
                  <span className="inline-flex items-center gap-1 text-cyan-300 tabular-nums font-semibold">
                    <Users className="w-3.5 h-3.5" />
                    {waveMetrics
                      ? waveMetrics.wave === 1
                        ? `Wave 1: ${waveMetrics.wave1BookedCount}/10 Lead Owners (Wave 2 opens once all 10 fill)`
                        : `Wave 2 Unlocked: ${waveMetrics.totalBookedCount}/20 Seats`
                      : 'Loading seats...'}
                  </span>
                </div>

                <div className="flex items-baseline gap-1.5 tabular-nums">
                  <span className="text-slate-500 line-through font-bold">
                    ₹{MINI_AUCTION_CONFIG.originalPrice}
                  </span>
                  <span className="text-amber-400 font-black text-base">
                    ₹{MINI_AUCTION_CONFIG.dealPrice}
                  </span>
                  <span className="text-slate-300 font-semibold">Limited-Time Deal</span>
                </div>
              </div>

              {/* Active Pass Banner */}
              {activeTicket && (
                <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-400/35 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <TeamLogo code={activeTicket.teamCode} size="md" />
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                        <span className="text-emerald-300 inline-flex items-center gap-1">
                          <CheckCircle2 className="w-4 h-4" />
                          Your Pass: {IPL_TEAM_MAP[activeTicket.teamCode].name}
                        </span>
                        <span className="text-slate-500">·</span>
                        <span className="text-white">Seat #{activeTicket.slotNumber}</span>
                      </div>
                      <p className="text-xs text-slate-300 mt-1">
                        Status:{' '}
                        {activeTicket.status === 'approved' ? (
                          <strong className="text-emerald-400">Approved &amp; Verified</strong>
                        ) : (
                          <strong className="text-amber-300">
                            Allotted · Pending Admin Payment Review
                          </strong>
                        )}{' '}
                        · Starts <strong className="text-white">12 Dec at 12:00 PM IST</strong>.
                      </p>
                    </div>
                  </div>

                  {currentEvent?.status === 'live' && currentEvent.liveRoomId && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowTeamModal(false);
                        onEnterLiveTournament(currentEvent.liveRoomId!);
                      }}
                      className="px-5 py-3 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 text-black font-black text-xs uppercase tracking-wider inline-flex items-center justify-center gap-2 hover:brightness-105 transition-all cursor-pointer whitespace-nowrap"
                    >
                      <span>Enter Live Auction</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  )}
                </div>
              )}

              {/* Rejected Notice */}
              {latestRejectedBooking && (
                <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-3 text-xs text-rose-200">
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-rose-300">
                      Previous {latestRejectedBooking.teamCode} pass was rejected during review
                    </p>
                    <p className="text-rose-200/80 mt-0.5">
                      Reason: {latestRejectedBooking.rejectionReason || 'UPI payment not received'}. Select any open team below to book again.
                    </p>
                  </div>
                </div>
              )}

              {/* 10 IPL Franchise Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                {IPL_TEAMS.map((team) => {
                  const availability = currentEvent
                    ? getTeamAvailability(currentEvent, team.code)
                    : {
                        canBook: true,
                        nextSlotNumber: 1 as const,
                        label: 'Only 1 Slot Left',
                        slot1: null,
                        slot2: null,
                      };
                  const isMyTeam = activeTicket?.teamCode === team.code;
                  const isOpen =
                    currentEvent?.status !== 'live' &&
                    currentEvent?.status !== 'completed' &&
                    availability.canBook &&
                    !activeTicket;

                  return (
                    <div
                      key={team.code}
                      className={`rounded-2xl p-4 border flex flex-col justify-between gap-3 transition-colors ${
                        isMyTeam
                          ? 'bg-emerald-500/10 border-emerald-400/50'
                          : isOpen
                            ? 'bg-white/[0.03] border-white/10 hover:border-amber-400/50'
                            : 'bg-white/[0.02] border-white/5 opacity-80'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <TeamLogo code={team.code} size="md" />
                        <div className="text-right tabular-nums">
                          <span className="text-[11px] text-slate-500 line-through font-bold block">
                            ₹{MINI_AUCTION_CONFIG.originalPrice}
                          </span>
                          <span className="text-lg font-black text-amber-400 leading-none">
                            ₹{MINI_AUCTION_CONFIG.dealPrice}
                          </span>
                        </div>
                      </div>

                      <div>
                        <h4 className="text-sm font-black text-white leading-tight">{team.name}</h4>
                        <p
                          className={`text-[11px] font-semibold mt-1 ${
                            isMyTeam
                              ? 'text-emerald-400'
                              : availability.canBook
                                ? 'text-rose-400'
                                : 'text-slate-400'
                          }`}
                        >
                          {isMyTeam
                            ? `Your Team · Seat #${activeTicket.slotNumber}`
                            : availability.label}
                        </p>
                        <p className="text-[10px] text-slate-500 mt-1 truncate">
                          {availability.slot1
                            ? `Owner 1: ${availability.slot1.userName}`
                            : 'Owner 1: Open'}
                          {availability.slot2 ? ` · Owner 2: ${availability.slot2.userName}` : ''}
                        </p>
                      </div>

                      {isMyTeam ? (
                        <div className="w-full py-2 px-3 rounded-xl bg-emerald-500/20 text-emerald-300 text-xs font-bold text-center">
                          {activeTicket.status === 'approved' ? 'Pass Confirmed' : 'Pending Review'}
                        </div>
                      ) : currentEvent?.status === 'live' ? (
                        <div className="w-full py-2 px-3 rounded-xl bg-white/5 text-slate-400 text-xs font-semibold text-center">
                          Auction Live
                        </div>
                      ) : availability.canBook && availability.nextSlotNumber ? (
                        <button
                          type="button"
                          disabled={Boolean(activeTicket)}
                          onClick={() => {
                            if (!user) {
                              setShowTeamModal(false);
                              onRequireLogin();
                              return;
                            }
                            if (activeTicket) {
                              onNotify?.(
                                `You already hold ${activeTicket.teamCode} (Seat #${activeTicket.slotNumber}).`
                              );
                              return;
                            }
                            setCheckoutTeam({
                              code: team.code,
                              slotNumber: availability.nextSlotNumber!,
                            });
                          }}
                          className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 hover:brightness-105 disabled:opacity-40 text-black font-black text-xs tracking-wide transition-all cursor-pointer whitespace-nowrap"
                        >
                          Get Pass · ₹{MINI_AUCTION_CONFIG.dealPrice}
                        </button>
                      ) : (
                        <div className="w-full py-2 px-3 rounded-xl bg-white/5 text-slate-400 text-xs font-semibold text-center inline-flex items-center justify-center gap-1">
                          <Lock className="w-3 h-3" />
                          <span>Booked</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <p className="text-[11px] text-slate-500 text-center">
                Wave 1 sells 1 ticket per team first across all 10 teams; Wave 2 unlocks the 2nd co-owner ticket only after all 10 teams fill. Unbooked teams are automatically abandoned at launch.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Checkout Modal */}
      <MiniAuctionCheckoutModal
        isOpen={Boolean(checkoutTeam)}
        teamCode={checkoutTeam?.code || null}
        slotNumber={checkoutTeam?.slotNumber || 1}
        user={user}
        onClose={() => setCheckoutTeam(null)}
        onRequireLogin={() => {
          setCheckoutTeam(null);
          setShowTeamModal(false);
          onRequireLogin();
        }}
        onBooked={(updatedEvent, ticket) => {
          setEventDoc(updatedEvent);
          setCheckoutTeam(null);
          onNotify?.(
            `${ticket.teamCode} Pass (Seat #${ticket.slotNumber}) confirmed! Be ready on 12 Dec at 12:00 PM IST.`
          );
        }}
      />
    </>
  );
};

export default PinnedTournamentEvents;
