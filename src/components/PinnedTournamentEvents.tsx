import React, { useEffect, useRef, useState } from 'react';
import {
  Clock,
  CheckCircle2,
  AlertTriangle,
  Watch,
  Users,
  RefreshCw,
  ArrowRight,
  Lock,
  Sparkles,
  Pin,
  X,
  Ticket,
  Gift,
  Trophy,
} from 'lucide-react';
import { EventTicketSlot, IplTeamCode, TournamentEventDoc, UserProfile } from '../types';
import { AUCTION_FORMAT_RULES, IPL_TEAMS, IPL_TEAM_MAP, MINI_AUCTION_CONFIG, isAdminEmail } from '../data/iplTeams';
import {
  buildAutoMiniEventDoc,
  eventService,
  formatEventStartLabel,
  getAutoMiniSlotInfo,
  getEventStartTimeMs,
  getEventWaveMetrics,
  getTeamAvailability,
  getUserTicketInEvent,
  isAutoMiniEventId,
  isMiniAuctionExpired,
} from '../services/eventService';
import TeamLogo from './TeamLogo';
import MiniAuctionCheckoutModal from './MiniAuctionCheckoutModal';
import { sanitizeUserError } from '../lib/errorMessages';
import { safeGetItem, safeJsonParse, safeRemoveItem, safeSetItem } from '../lib/safeRuntime';

const AUTO_MINI_MY_SLOT_KEY = 'auctionpitch_auto_mini_my_slot_v1';

interface PinnedTournamentEventsProps {
  user: UserProfile | null;
  onRequireLogin: () => void;
  onEnterLiveTournament: (roomId: string, eventId?: string) => void;
  onNotify?: (msg: string) => void;
  openSelectorSignal?: number;
  maxDisplay?: number;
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
  if (Number.isNaN(diff) || diff <= 0) {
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
  maxDisplay,
}) => {
  const [pinnedEvents, setPinnedEvents] = useState<TournamentEventDoc[]>([]);
  const [userBookings, setUserBookings] = useState<EventTicketSlot[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [activeModalEventId, setActiveModalEventId] = useState<string | null>(null);
  const [nowTick, setNowTick] = useState<number>(() => Date.now());
  const [claimingFreeTeam, setClaimingFreeTeam] = useState<IplTeamCode | null>(null);
  const [autoStartingEventId, setAutoStartingEventId] = useState<string | null>(null);
  const autoStartedIdsRef = useRef<Set<string>>(new Set());
  const lastManualRefreshRef = useRef<number>(0);
  const [checkoutTeam, setCheckoutTeam] = useState<{
    eventId: string;
    code: IplTeamCode;
    slotNumber: 1 | 2;
  } | null>(null);

  // 24/7 Automatic Mini Auction (Every 30 Mins — zero Firestore reads when idle!)
  const [autoMiniDoc, setAutoMiniDoc] = useState<TournamentEventDoc | null>(null);
  const [myAutoMiniHint, setMyAutoMiniHint] = useState<{
    eventId: string;
    teamCode: IplTeamCode;
    slotNumber: 1 | 2;
    uid: string;
  } | null>(() => {
    const raw = safeJsonParse<any>(safeGetItem(AUTO_MINI_MY_SLOT_KEY), null);
    if (raw && typeof raw.eventId === 'string' && raw.teamCode && raw.uid) return raw;
    return null;
  });

  const autoSlotInfo = getAutoMiniSlotInfo(nowTick);
  const activeAutoMiniEvent: TournamentEventDoc =
    autoMiniDoc && autoMiniDoc.eventId === autoSlotInfo.targetEventId
      ? autoMiniDoc
      : buildAutoMiniEventDoc(autoSlotInfo.targetSlotStartMs);
  const myAutoMiniTicketInActiveSlot =
    getUserTicketInEvent(activeAutoMiniEvent, user?.uid) ||
    (myAutoMiniHint &&
    user?.uid &&
    myAutoMiniHint.uid === user.uid &&
    myAutoMiniHint.eventId === autoSlotInfo.targetEventId
      ? {
          bookingId: '',
          teamCode: myAutoMiniHint.teamCode,
          slotNumber: myAutoMiniHint.slotNumber,
          userId: user.uid,
          userName: user.displayName || 'Player',
          userEmail: '',
          status: 'approved' as const,
          claimedAt: Date.now(),
        }
      : null);

  // Keep autoMiniDoc aligned & clear stale local hint when slot rolls forward (or from old 30-min IDs)
  useEffect(() => {
    if (myAutoMiniHint && myAutoMiniHint.eventId !== autoSlotInfo.targetEventId) {
      const myIdx = parseInt(myAutoMiniHint.eventId.replace('auto-mini-', ''), 10);
      const targetIdx = parseInt(autoSlotInfo.targetEventId.replace('auto-mini-', ''), 10);
      if (Number.isFinite(myIdx) && Number.isFinite(targetIdx) && (myIdx < targetIdx || myIdx > targetIdx + 1)) {
        setMyAutoMiniHint(null);
        safeRemoveItem(AUTO_MINI_MY_SLOT_KEY);
      }
    }
  }, [autoSlotInfo.targetEventId, myAutoMiniHint]);

  // If the user has a booked team for this auto-mini slot, ensure the room is live on time
  // WITHOUT auto-entering — the user must explicitly tap "Enter Live".
  useEffect(() => {
    if (!user?.uid || !myAutoMiniTicketInActiveSlot) return;
    if (autoStartedIdsRef.current.has(autoSlotInfo.targetEventId)) return;
    if (activeAutoMiniEvent.status === 'completed' || activeAutoMiniEvent.status === 'live') return;
    if (nowTick < autoSlotInfo.targetSlotStartMs) return;

    autoStartedIdsRef.current.add(autoSlotInfo.targetEventId);
    setAutoStartingEventId(autoSlotInfo.targetEventId);

    eventService
      .autoStartScheduledEventIfDue(autoSlotInfo.targetEventId, user, { backgroundOnly: true })
      .then((res) => {
        if (!res) {
          autoStartedIdsRef.current.delete(autoSlotInfo.targetEventId);
          return;
        }
        setAutoMiniDoc(res.event);
        onNotify?.(`IPL Mini Auction (${autoSlotInfo.labelTime}) is LIVE! Tap "Enter Live" when ready.`);
      })
      .catch(() => {
        autoStartedIdsRef.current.delete(autoSlotInfo.targetEventId);
      })
      .finally(() => {
        setAutoStartingEventId((cur) => (cur === autoSlotInfo.targetEventId ? null : cur));
      });
  }, [
    nowTick,
    user?.uid,
    myAutoMiniTicketInActiveSlot?.teamCode,
    autoSlotInfo.targetEventId,
    autoSlotInfo.targetSlotStartMs,
    autoSlotInfo.labelTime,
    activeAutoMiniEvent.status,
  ]);

  const loadEvents = async (
    force = false,
    includeUserBookings = false
  ): Promise<TournamentEventDoc[]> => {
    if (force && Date.now() - lastManualRefreshRef.current < 5000) {
      return pinnedEvents;
    }
    if (force) lastManualRefreshRef.current = Date.now();
    setRefreshing(true);
    try {
      const list = await eventService.getPinnedEvents(force);
      setPinnedEvents(list);
      if (includeUserBookings && user?.uid) {
        const myHistory = await eventService.getUserBookings(user.uid, force);
        setUserBookings(myHistory);
      }
      return list;
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    // Only read pinned events (cached 15m); defer userBookings read until a user opens an event modal
    loadEvents(false, false);
  }, [user?.uid]);

  useEffect(() => {
    if (openSelectorSignal > 0) {
      loadEvents(false, true).then((list) => {
        const firstId = list[0]?.eventId || null;
        if (firstId) {
          setActiveModalEventId((prev) => prev || firstId);
        }
      });
    }
  }, [openSelectorSignal]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setNowTick(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  // Auto-remove & delete Mini Auctions as soon as 2 hours pass after their scheduled start time (e.g. 6 PM -> 8 PM)
  useEffect(() => {
    if (pinnedEvents.length === 0) return;
    const expired = pinnedEvents.filter((ev) => isMiniAuctionExpired(ev, nowTick));
    if (expired.length === 0) return;

    const expiredIds = new Set(expired.map((ev) => ev.eventId));
    setPinnedEvents((prev) => prev.filter((ev) => !expiredIds.has(ev.eventId)));
    setActiveModalEventId((prev) => (prev && expiredIds.has(prev) ? null : prev));
    setCheckoutTeam((prev) => (prev && expiredIds.has(prev.eventId) ? null : prev));
    void eventService.cleanupExpiredMiniAuctions(expired);
  }, [nowTick, pinnedEvents]);

  // Automatically start scheduled auctions the exact moment their scheduled time arrives
  useEffect(() => {
    if (!user?.uid || pinnedEvents.length === 0) return;
    const userIsAdmin = isAdminEmail(user.email);

    for (const ev of pinnedEvents) {
      if (ev.status !== 'booking_open') continue;
      if (isMiniAuctionExpired(ev, nowTick)) continue;
      if (autoStartedIdsRef.current.has(ev.eventId)) continue;

      const startMs = getEventStartTimeMs(ev);
      if (!startMs || nowTick < startMs) continue;

      const hasTicket = Boolean(getUserTicketInEvent(ev, user.uid));
      if (!hasTicket && !userIsAdmin) continue;

      autoStartedIdsRef.current.add(ev.eventId);
      setAutoStartingEventId(ev.eventId);

      eventService
        .autoStartScheduledEventIfDue(ev.eventId, user)
        .then((res) => {
          if (!res) {
            // If 0 seats booked or not ready yet, allow retrying once someone books
            autoStartedIdsRef.current.delete(ev.eventId);
            return;
          }
          setPinnedEvents((prev) =>
            prev.map((item) => (item.eventId === res.event.eventId ? res.event : item))
          );
          if (hasTicket) {
            onNotify?.(`${res.event.title} is LIVE! Tap "Enter Live" when ready.`);
          } else {
            onNotify?.(`${res.event.title} auto-started on time (Room ${res.room.roomId})!`);
          }
        })
        .catch(() => {
          autoStartedIdsRef.current.delete(ev.eventId);
        })
        .finally(() => {
          setAutoStartingEventId((cur) => (cur === ev.eventId ? null : cur));
        });
    }
  }, [nowTick, pinnedEvents, user?.uid, user?.email]);

  const handleInstantFreeClaim = async (ev: TournamentEventDoc, teamCode: IplTeamCode) => {
    if (!user) {
      setActiveModalEventId(null);
      onRequireLogin();
      return;
    }
    setClaimingFreeTeam(teamCode);
    try {
      const { event: updatedEvent, ticket } = await eventService.claimTeamTicket(
        teamCode,
        user,
        'FREE_ENTRY',
        ev.eventId
      );
      if (isAutoMiniEventId(updatedEvent.eventId)) {
        setAutoMiniDoc(updatedEvent);
        const hint = {
          eventId: updatedEvent.eventId,
          teamCode: ticket.teamCode,
          slotNumber: ticket.slotNumber,
          uid: user.uid,
        };
        setMyAutoMiniHint(hint);
        safeSetItem(AUTO_MINI_MY_SLOT_KEY, JSON.stringify(hint));
      } else {
        setPinnedEvents((prev) =>
          prev.map((item) => (item.eventId === updatedEvent.eventId ? updatedEvent : item))
        );
      }

      // If auction is already live, jump straight into the live room
      if (updatedEvent.status === 'live' && updatedEvent.liveRoomId) {
        setActiveModalEventId(null);
        onNotify?.(`${ticket.teamCode} Free Pass auto-confirmed! Entering live auction...`);
        onEnterLiveTournament(updatedEvent.liveRoomId, updatedEvent.eventId);
        return;
      }

      // If scheduled start time has already arrived (e.g. exact 11:00 AM slot!), auto-start immediately and enter
      const startMs = getEventStartTimeMs(updatedEvent);
      if (startMs > 0 && Date.now() >= startMs) {
        const started = await eventService.autoStartScheduledEventIfDue(updatedEvent.eventId, user);
        if (started) {
          autoStartedIdsRef.current.add(updatedEvent.eventId);
          if (isAutoMiniEventId(started.event.eventId)) {
            setAutoMiniDoc(started.event);
          } else {
            setPinnedEvents((prev) =>
              prev.map((item) => (item.eventId === started.event.eventId ? started.event : item))
            );
          }
          setActiveModalEventId(null);
          onNotify?.(`${ticket.teamCode} confirmed! Live auction started — entering now...`);
          onEnterLiveTournament(started.room.roomId, started.event.eventId);
          return;
        }
      }

      onNotify?.(
        `${ticket.teamCode} Free Team (Seat #${ticket.slotNumber}) locked! Starts automatically at ${formatEventStartLabel(
          updatedEvent.startTimeIso
        )}.`
      );
    } catch (err: any) {
      const { message } = sanitizeUserError(
        err,
        'Could not claim free pass right now. Please try again.'
      );
      onNotify?.(message);
    } finally {
      setClaimingFreeTeam(null);
    }
  };

  const pad = (n: number) => String(n).padStart(2, '0');

  const modalEvent = activeModalEventId
    ? isAutoMiniEventId(activeModalEventId)
      ? autoMiniDoc && autoMiniDoc.eventId === activeModalEventId
        ? autoMiniDoc
        : activeAutoMiniEvent
      : pinnedEvents.find((e) => e.eventId === activeModalEventId) || pinnedEvents[0] || null
    : null;
  const modalWaveMetrics = modalEvent ? getEventWaveMetrics(modalEvent) : null;
  const modalActiveTicket = getUserTicketInEvent(modalEvent, user?.uid);
  const modalRejectedBooking =
    modalEvent && !modalActiveTicket
      ? userBookings.find(
          (b) =>
            b.status === 'rejected' &&
            (b.eventId || MINI_AUCTION_CONFIG.eventId) === modalEvent.eventId
        )
      : null;

  const checkoutEvent = checkoutTeam
    ? pinnedEvents.find((e) => e.eventId === checkoutTeam.eventId) || modalEvent
    : null;

  // Guarantee IPL Mega Auction (₹9) is ALWAYS prioritized and shown within maxDisplay (max 3 on Play tab)
  const displayedPinnedEvents = (() => {
    const activeEvents = pinnedEvents.filter((e) => !isMiniAuctionExpired(e, nowTick));
    const megaEvents = activeEvents.filter((e) => e.auctionType === 'mega' || e.dealPrice > 0);
    const otherEvents = activeEvents.filter((e) => !(e.auctionType === 'mega' || e.dealPrice > 0));
    const ordered = [...megaEvents, ...otherEvents];
    return typeof maxDisplay === 'number' && maxDisplay > 0 ? ordered.slice(0, maxDisplay) : ordered;
  })();

  const hasPinnedMega = displayedPinnedEvents.some((e) => e.auctionType === 'mega' || e.dealPrice > 0);
  const showStaticMegaStrip =
    !hasPinnedMega && (typeof maxDisplay !== 'number' || displayedPinnedEvents.length < maxDisplay);

  const handleOpenTeamPicker = (eventId: string) => {
    setActiveModalEventId(eventId);
    // Always fetch this single event fresh (1 doc read) so live status & liveRoomId are never stale from cache
    eventService.getFreshEvent(eventId).then((fresh) => {
      if (!fresh) return;
      if (isAutoMiniEventId(fresh.eventId)) {
        setAutoMiniDoc(fresh);
        if (
          myAutoMiniHint &&
          myAutoMiniHint.eventId === fresh.eventId &&
          !getUserTicketInEvent(fresh, user?.uid)
        ) {
          setMyAutoMiniHint(null);
          safeRemoveItem(AUTO_MINI_MY_SLOT_KEY);
        }
        return;
      }
      setPinnedEvents((prev) => {
        const exists = prev.some((e) => e.eventId === fresh.eventId);
        return exists ? prev.map((e) => (e.eventId === fresh.eventId ? fresh : e)) : [fresh, ...prev];
      });
    });
    if (user?.uid && !isAutoMiniEventId(eventId)) {
      eventService.getUserBookings(user.uid, false).then((myHistory) => {
        setUserBookings(myHistory);
      });
    }
  };

  const handleCheckAndEnterLive = async (ev: TournamentEventDoc) => {
    if (!user) {
      setActiveModalEventId(null);
      onRequireLogin();
      return;
    }
    setAutoStartingEventId(ev.eventId);
    try {
      const fresh = (await eventService.getFreshEvent(ev.eventId)) || ev;
      const isAutoMini = isAutoMiniEventId(fresh.eventId);
      if (isAutoMini) {
        setAutoMiniDoc(fresh);
        if (
          myAutoMiniHint &&
          myAutoMiniHint.eventId === fresh.eventId &&
          !getUserTicketInEvent(fresh, user.uid)
        ) {
          setMyAutoMiniHint(null);
          safeRemoveItem(AUTO_MINI_MY_SLOT_KEY);
        }
      } else {
        setPinnedEvents((prev) =>
          prev.map((item) => (item.eventId === fresh.eventId ? fresh : item))
        );
      }

      if (fresh.status === 'live' && fresh.liveRoomId) {
        setActiveModalEventId(null);
        onEnterLiveTournament(fresh.liveRoomId, fresh.eventId);
        return;
      }

      const startMs = getEventStartTimeMs(fresh);
      if (isAutoMini || (startMs > 0 && Date.now() >= startMs)) {
        const started = await eventService.autoStartScheduledEventIfDue(fresh.eventId, user, {
          forceReplaceRoom: isAutoMini,
          preferredTeamCode: myAutoMiniHint?.teamCode,
        });
        if (started) {
          autoStartedIdsRef.current.add(fresh.eventId);
          if (isAutoMiniEventId(started.event.eventId)) {
            setAutoMiniDoc(started.event);
          } else {
            setPinnedEvents((prev) =>
              prev.map((item) => (item.eventId === started.event.eventId ? started.event : item))
            );
          }
          setActiveModalEventId(null);
          onEnterLiveTournament(started.room.roomId, started.event.eventId);
          return;
        }
      }

      if (startMs > 0 && Date.now() >= startMs) {
        onNotify?.('Creating a fresh live auction room for you — please tap Enter Live again!');
        return;
      }

      onNotify?.(
        `Your seat is locked! ${fresh.title} live multiplayer room opens automatically at ${formatEventStartLabel(
          fresh.startTimeIso
        )}.`
      );
    } finally {
      setAutoStartingEventId((cur) => (cur === ev.eventId ? null : cur));
    }
  };

  // Ensure nowTick is referenced so countdowns update every second
  void nowTick;

  return (
    <>
      {/* Pinned Official Auctions — 24/7 Every-30-Min Auto Mini Auction + Featured ₹9 Mega Spotlight */}
      <div aria-label="Pinned Official Auction Rooms" className="space-y-2.5">
        {/* 24/7 AUTOMATIC MINI IPL AUCTION BANNER (1:30–1:59 -> 1:30 slot, 2:00 -> 2:00 slot) */}
        {(() => {
          const isCurrentCompleted =
            autoMiniDoc?.eventId === autoSlotInfo.currentEventId && autoMiniDoc.status === 'completed';
          const effectiveEventId = isCurrentCompleted ? autoSlotInfo.nextEventId : autoSlotInfo.currentEventId;
          const effectiveSlotStartMs = isCurrentCompleted
            ? autoSlotInfo.nextSlotStartMs
            : autoSlotInfo.currentSlotStartMs;
          const effectiveLabelTime = isCurrentCompleted ? autoSlotInfo.nextLabelTime : autoSlotInfo.labelTime;
          const effectiveDoc: TournamentEventDoc =
            autoMiniDoc && autoMiniDoc.eventId === effectiveEventId
              ? autoMiniDoc
              : buildAutoMiniEventDoc(effectiveSlotStartMs);
          const nextMins = Math.floor(autoSlotInfo.msUntilNextSlot / 60000);
          const nextSecs = Math.floor((autoSlotInfo.msUntilNextSlot % 60000) / 1000);
          const autoIsLive = !isCurrentCompleted;
          const autoWave = getEventWaveMetrics(effectiveDoc);
          const hasLoadedAutoSeats = Boolean(autoMiniDoc && autoMiniDoc.eventId === effectiveEventId);
          const myTicketForCard =
            getUserTicketInEvent(effectiveDoc, user?.uid) ||
            (myAutoMiniHint &&
            user?.uid &&
            myAutoMiniHint.uid === user.uid &&
            myAutoMiniHint.eventId === effectiveEventId
              ? myAutoMiniHint
              : null);
          return (
            <div
              onClick={() => handleOpenTeamPicker(effectiveEventId)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleOpenTeamPicker(effectiveEventId);
                }
              }}
              className="relative overflow-hidden rounded-2xl p-4 sm:p-5 bg-gradient-to-br from-emerald-500/20 via-[#0a1618] to-cyan-500/15 border-2 border-emerald-400/60 hover:border-emerald-300 shadow-[0_10px_32px_rgba(16,185,129,0.14)] transition-all cursor-pointer group text-left space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-bold">
                    <span className="inline-flex items-center gap-1.5 text-emerald-300 uppercase tracking-wider">
                      <span className={`w-2 h-2 rounded-full ${autoIsLive ? 'bg-rose-400 animate-ping' : 'bg-emerald-400 animate-pulse'}`} />
                      24/7 Auto Mini Auction
                    </span>
                    <span aria-hidden="true" className="text-emerald-500/50">·</span>
                    <span className="text-cyan-300 uppercase tracking-wide">Every 1 Hour</span>
                    <span aria-hidden="true" className="text-emerald-500/50">·</span>
                    <span className="text-emerald-400 font-black uppercase">Free</span>
                  </div>

                  <h3 className="text-xl sm:text-2xl font-black uppercase tracking-tight font-display text-white group-hover:text-emerald-100 transition-colors">
                    {autoIsLive
                      ? `Live Now · ${effectiveLabelTime} Mini Auction`
                      : `Next Slot · ${effectiveLabelTime} Mini Auction`}
                  </h3>

                  <p className="text-xs text-slate-300 font-semibold">
                    {autoIsLive ? (
                      <>
                        Active until <strong className="text-white">{autoSlotInfo.nextLabelTime}</strong> — pick any free team to jump straight into the <strong className="text-white">{effectiveLabelTime}</strong> live auction. Auto-closes once all players finish.
                      </>
                    ) : (
                      <>
                        <strong className="text-white">{autoSlotInfo.labelTime}</strong> slot finished early! Pick your free team for <strong className="text-white">{effectiveLabelTime}</strong>.
                      </>
                    )}
                  </p>
                </div>

                {/* Next Slot Countdown Block */}
                <div className="flex flex-col items-end gap-1 shrink-0 tabular-nums self-start">
                  <span className="text-[9px] font-black uppercase tracking-wider text-slate-400">
                    Next {autoSlotInfo.nextLabelTime} in
                  </span>
                  <div className="flex items-center gap-1.5">
                    {[
                      { v: pad(nextMins), l: 'MIN' },
                      { v: pad(nextSecs), l: 'SEC' },
                    ].map((unit) => (
                      <div
                        key={unit.l}
                        className="px-3 py-1.5 rounded-xl bg-black/55 border border-emerald-400/35 text-center min-w-[52px]"
                      >
                        <div className="text-sm sm:text-base font-black font-mono text-emerald-300 leading-none">
                          {unit.v}
                        </div>
                        <div className="text-[9px] font-bold text-slate-400 mt-0.5">{unit.l}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="pt-2.5 border-t border-emerald-400/20 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-300">
                  <div className="flex items-center gap-1">
                    {IPL_TEAMS.slice(0, 6).map((team) => (
                      <TeamLogo key={team.code} code={team.code} size={18} />
                    ))}
                    <span className="text-[10px] font-bold text-slate-400 ml-0.5">+4</span>
                  </div>
                  <span className="text-slate-600">·</span>
                  <span className="tabular-nums font-semibold">₹125 Cr Purse · 18–25 Squad</span>
                  {hasLoadedAutoSeats && (
                    <>
                      <span className="text-slate-600">·</span>
                      <span className="text-cyan-300 font-bold tabular-nums">
                        {autoWave.wave === 1
                          ? `${autoWave.wave1BookedCount}/10 Teams`
                          : `${autoWave.totalBookedCount}/20 Seats`}
                      </span>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {myTicketForCard ? (
                    <>
                      <span className="text-xs font-bold text-emerald-300 inline-flex items-center gap-1">
                        <CheckCircle2 className="w-4 h-4" />
                        {myTicketForCard.teamCode} #{myTicketForCard.slotNumber}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (autoIsLive && effectiveDoc.liveRoomId) {
                            onEnterLiveTournament(effectiveDoc.liveRoomId, effectiveDoc.eventId);
                          } else if (autoIsLive) {
                            void handleCheckAndEnterLive(effectiveDoc);
                          } else {
                            handleOpenTeamPicker(effectiveEventId);
                          }
                        }}
                        className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 text-black font-black text-xs uppercase tracking-wider inline-flex items-center justify-center gap-1.5 hover:brightness-105 transition-all cursor-pointer whitespace-nowrap"
                      >
                        <span>{autoStartingEventId === effectiveEventId ? 'Entering...' : autoIsLive ? `Enter ${effectiveLabelTime} Live` : `Locked for ${effectiveLabelTime}`}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOpenTeamPicker(effectiveEventId);
                      }}
                      className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 text-black font-black text-xs uppercase tracking-wider inline-flex items-center justify-center gap-1.5 hover:brightness-105 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap shadow-lg shadow-emerald-500/20"
                    >
                      <Gift className="w-3.5 h-3.5" />
                      <span>{autoIsLive ? `Join ${effectiveLabelTime} Live` : `Pick Team for ${effectiveLabelTime}`}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })()}

        {displayedPinnedEvents.map((ev) => {
          const countdown = getCountdownParts(ev.startTimeIso);
          const waveMetrics = getEventWaveMetrics(ev);
          const activeTicket = getUserTicketInEvent(ev, user?.uid);
          const latestRejected = !activeTicket
            ? userBookings.find(
                (b) =>
                  b.status === 'rejected' &&
                  (b.eventId || MINI_AUCTION_CONFIG.eventId) === ev.eventId
              )
            : null;
          const isFree = ev.dealPrice === 0;
          const isMega = ev.auctionType === 'mega' || !isFree;
          const isLive = ev.status === 'live' && Boolean(ev.liveRoomId);

          /* HIGHLIGHTED SPOTLIGHT CARD FOR IPL MEGA AUCTION (₹9 TICKET) */
          if (isMega) {
            const seatFillPct = Math.min(
              100,
              Math.round(
                ((waveMetrics.wave === 1 ? waveMetrics.wave1BookedCount : waveMetrics.totalBookedCount) /
                  (waveMetrics.wave === 1 ? 10 : 20)) *
                  100
              )
            );

            return (
              <div
                key={ev.eventId}
                onClick={() => handleOpenTeamPicker(ev.eventId)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleOpenTeamPicker(ev.eventId);
                  }
                }}
                className="relative overflow-hidden rounded-2xl p-4 sm:p-5 bg-gradient-to-br from-amber-500/22 via-[#15110a] to-yellow-600/12 border-2 border-amber-400/75 hover:border-amber-300 shadow-[0_12px_36px_rgba(245,158,11,0.18)] transition-all cursor-pointer group text-left space-y-3.5"
              >
                {/* Top Row: Championship Kicker + Title + Live Countdown */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-bold text-amber-300">
                      <span className="inline-flex items-center gap-1 uppercase tracking-wider">
                        <Trophy className="w-3.5 h-3.5 text-amber-400" />
                        Featured Championship
                      </span>
                      <span aria-hidden="true" className="text-amber-500/60">·</span>
                      <span className="text-slate-200">{formatEventStartLabel(ev.startTimeIso)}</span>
                      {isLive && (
                        <>
                          <span aria-hidden="true" className="text-amber-500/60">·</span>
                          <span className="text-rose-400 font-black uppercase">Live Now</span>
                        </>
                      )}
                    </div>

                    <h3 className="text-xl sm:text-2xl font-black uppercase tracking-tight font-display text-white group-hover:text-amber-100 transition-colors text-balance">
                      {ev.title}
                    </h3>

                    <p className="text-xs sm:text-sm font-bold text-amber-200 flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
                      <span>
                        Win {ev.prizeLabel || AUCTION_FORMAT_RULES.megaPrizeLabel}!
                      </span>
                    </p>
                  </div>

                  {/* Tabular Countdown Block */}
                  {!isLive && (
                    <div className="flex items-center gap-1.5 shrink-0 tabular-nums self-start">
                      {autoStartingEventId === ev.eventId || countdown.isLiveTime ? (
                        <span className="px-3 py-1.5 rounded-xl bg-amber-400 text-black text-xs font-black uppercase">
                          Starting Now
                        </span>
                      ) : (
                        [
                          { v: pad(countdown.days), l: 'D' },
                          { v: pad(countdown.hours), l: 'H' },
                          { v: pad(countdown.minutes), l: 'M' },
                          { v: pad(countdown.seconds), l: 'S' },
                        ].map((unit) => (
                          <div
                            key={unit.l}
                            className="px-2 py-1.5 rounded-lg bg-black/55 border border-amber-400/30 text-center min-w-[40px]"
                          >
                            <div className="text-xs sm:text-sm font-black font-mono text-amber-300 leading-none">
                              {unit.v}
                            </div>
                            <div className="text-[9px] font-bold text-slate-400 mt-0.5">{unit.l}</div>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>

                {/* 10 IPL Franchise Logos Strip + Purse Metadata */}
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {IPL_TEAMS.map((team) => (
                      <TeamLogo key={team.code} code={team.code} size={22} />
                    ))}
                  </div>
                  <span className="text-[11px] font-semibold text-slate-300 tabular-nums">
                    ₹{ev.purseCrore} Cr Purse · {ev.minSquadSize}–{ev.maxSquadSize} Squad
                  </span>
                </div>

                {/* Seat Urgency Bar + Bold Conversion CTA */}
                <div className="pt-3 border-t border-amber-400/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 tabular-nums">
                      {!isFree ? (
                        <>
                          {ev.originalPrice > ev.dealPrice && (
                            <span className="text-xs font-bold text-slate-400 line-through">
                              ₹{ev.originalPrice}
                            </span>
                          )}
                          <span className="text-2xl font-black font-display text-amber-300 leading-none">
                            ₹{ev.dealPrice}
                          </span>
                          <span className="text-xs font-bold text-emerald-400">
                            Ticket · Save 82%
                          </span>
                        </>
                      ) : (
                        <span className="text-xl font-black font-display text-emerald-400 leading-none">
                          FREE ENTRY
                        </span>
                      )}
                      <span aria-hidden="true" className="text-slate-600">·</span>
                      <span className="text-[11px] font-bold text-rose-300">
                        {waveMetrics.wave === 1
                          ? `${waveMetrics.wave1BookedCount}/10 Teams Filled · Limited Seats`
                          : `${waveMetrics.totalBookedCount}/20 Seats Filled`}
                      </span>
                    </div>

                    <div className="w-full max-w-xs h-1.5 rounded-full bg-black/60 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-amber-400 to-yellow-300 transition-all duration-300"
                        style={{ width: `${Math.max(12, seatFillPct)}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    {activeTicket ? (
                      <>
                        <span className="text-xs font-bold text-emerald-300 inline-flex items-center gap-1">
                          <CheckCircle2 className="w-4 h-4" />
                          {activeTicket.teamCode} #{activeTicket.slotNumber}
                        </span>
                        {isLive ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onEnterLiveTournament(ev.liveRoomId!, ev.eventId);
                            }}
                            className="w-full sm:w-auto px-5 py-3 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 text-black font-black text-xs sm:text-sm uppercase tracking-wider inline-flex items-center justify-center gap-2 hover:brightness-105 transition-all cursor-pointer shadow-lg shadow-amber-500/25 whitespace-nowrap"
                          >
                            <span>Enter Live Mega Auction</span>
                            <ArrowRight className="w-4 h-4" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenTeamPicker(ev.eventId);
                            }}
                            className="w-full sm:w-auto px-5 py-3 rounded-xl bg-emerald-500/20 border border-emerald-400/45 text-emerald-200 font-extrabold text-xs uppercase tracking-wider hover:bg-emerald-500/30 transition-all cursor-pointer whitespace-nowrap"
                          >
                            View Confirmed Pass
                          </button>
                        )}
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenTeamPicker(ev.eventId);
                        }}
                        className="w-full sm:w-auto px-6 py-3 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 text-black font-black text-xs sm:text-sm uppercase tracking-wider inline-flex items-center justify-center gap-2 hover:brightness-105 active:scale-[0.98] transition-all cursor-pointer shadow-lg shadow-amber-500/30 whitespace-nowrap"
                      >
                        <Ticket className="w-4 h-4" />
                        <span>
                          {isFree
                            ? isLive
                              ? 'Join Free Mega Auction'
                              : 'Claim Free Team'
                            : isLive
                              ? `Join Mega Now · ₹${ev.dealPrice}`
                              : `Book ₹${ev.dealPrice} Ticket Now`}
                        </span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {latestRejected && (
                  <div className="w-full text-[11px] text-rose-300 flex items-center gap-1.5 pt-2 border-t border-white/10">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      Previous {latestRejected.teamCode} pass rejected (
                      {latestRejected.rejectionReason || 'UPI not received'}). Tap to re-book your ₹{ev.dealPrice} ticket.
                    </span>
                  </div>
                )}
              </div>
            );
          }

          /* COMPACT SECONDARY STRIP FOR DAILY FREE MINI AUCTIONS */
          return (
            <div
              key={ev.eventId}
              onClick={() => handleOpenTeamPicker(ev.eventId)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleOpenTeamPicker(ev.eventId);
                }
              }}
              className="rounded-xl px-3.5 py-2.5 bg-gradient-to-r from-emerald-500/12 via-[#0d1517] to-cyan-500/8 border border-emerald-400/30 hover:border-emerald-300/60 transition-all cursor-pointer group flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-left"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-7 h-7 rounded-lg border bg-emerald-400/15 border-emerald-400/30 text-emerald-400 flex items-center justify-center shrink-0">
                  <Pin className="w-3.5 h-3.5 fill-current" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <h3 className="text-sm font-extrabold font-display text-white group-hover:text-emerald-200 transition-colors truncate">
                      {ev.title}
                    </h3>
                    {isLive ? (
                      <span className="text-[10px] font-black uppercase text-rose-400">
                        LIVE NOW
                      </span>
                    ) : autoStartingEventId === ev.eventId ? (
                      <span className="text-[10px] font-black uppercase text-cyan-300">
                        STARTING...
                      </span>
                    ) : (
                      <span className="text-[11px] font-mono font-bold text-slate-300 tabular-nums">
                        {countdown.isLiveTime
                          ? 'Auto-Starting...'
                          : `${pad(countdown.days)}d:${pad(countdown.hours)}h:${pad(countdown.minutes)}m:${pad(countdown.seconds)}s`}
                      </span>
                    )}
                    <span className="text-[10px] font-black uppercase text-emerald-400">
                      FREE
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-300">
                    <span>{formatEventStartLabel(ev.startTimeIso)}</span>
                    <span className="text-slate-600">·</span>
                    <span className="text-emerald-300 font-semibold">
                      Free · Organised by Admin daily
                    </span>
                    <span className="text-slate-600">·</span>
                    <span className="tabular-nums text-cyan-300 font-semibold">
                      {waveMetrics.wave === 1
                        ? `${waveMetrics.wave1BookedCount}/10 Teams`
                        : `${waveMetrics.totalBookedCount}/20 Seats`}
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
                    {isLive ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onEnterLiveTournament(ev.liveRoomId!, ev.eventId);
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
                          handleOpenTeamPicker(ev.eventId);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 font-bold text-[11px] hover:bg-emerald-500/30 transition-all cursor-pointer whitespace-nowrap"
                      >
                        Your Team
                      </button>
                    )}
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleOpenTeamPicker(ev.eventId);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-emerald-400 to-cyan-400 text-black font-extrabold text-[11px] inline-flex items-center gap-1 hover:brightness-105 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
                  >
                    <Gift className="w-3 h-3" />
                    <span>{isLive ? 'Choose Team & Play' : 'Choose Free Team'}</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}

        {/* Static Mega Auction spotlight fallback ONLY if somehow no Mega Auction exists */}
        {showStaticMegaStrip && (
          <div className="rounded-2xl p-4 bg-gradient-to-r from-amber-500/18 via-[#14110b] to-yellow-600/10 border-2 border-amber-400/55 flex flex-wrap items-center justify-between gap-2 text-left">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-amber-400/20 border border-amber-400/40 flex items-center justify-center shrink-0">
                <Trophy className="w-4 h-4 text-amber-400" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <h3 className="text-base font-black font-display uppercase text-white truncate">
                    IPL Mega Auction
                  </h3>
                  <span className="text-xs font-black text-amber-300">₹9 Ticket</span>
                </div>
                <p className="text-xs text-amber-100/90 truncate">
                  Grab a chance to win Smartwatch, Gaming Console, Cricket Bat &amp; more
                </p>
              </div>
            </div>

            <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-300 whitespace-nowrap ml-auto">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Coming Soon</span>
            </span>
          </div>
        )}

        {/* Compact Mini & Mega Official Rules Strip */}
        <div className="rounded-xl px-3.5 py-2 bg-white/[0.02] border border-white/10 text-[11px] text-slate-300 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 text-left">
          <span>
            <strong className="text-amber-300">Mega Auction:</strong> ₹9 Ticket · Win Smartwatch, Gaming Console, Cricket Bat &amp; more
          </span>
          <span className="hidden sm:inline text-slate-600">|</span>
          <span>
            <strong className="text-emerald-400">Mini Auction:</strong> Free · Auto-starts every 1 hour (24/7)
          </span>
        </div>
      </div>

      {/* 10-Team Franchise Picker Modal */}
      {modalEvent && (
        <div
          className="fixed inset-0 z-[1010] bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={`Choose Your IPL Franchise for ${modalEvent.title}`}
        >
          {(() => {
            const modalCountdown = getCountdownParts(modalEvent.startTimeIso);
            const isFree = modalEvent.dealPrice === 0;
            const isLive = modalEvent.status === 'live' && Boolean(modalEvent.liveRoomId);
            return (
              <div className="w-full max-w-5xl max-h-[92vh] rounded-3xl bg-[#0c111b] border border-amber-400/35 shadow-2xl overflow-hidden flex flex-col my-auto">
                {/* Modal Header */}
                <div className="px-5 sm:px-7 py-4 border-b border-white/10 bg-gradient-to-r from-amber-500/15 via-[#0c111b] to-cyan-500/10 flex items-center justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-amber-300">
                      <span>
                        Official {modalEvent.auctionType === 'mega' ? 'Mega' : 'Mini'} Event ·{' '}
                        {formatEventStartLabel(modalEvent.startTimeIso)}
                      </span>
                      <span aria-hidden="true" className="text-slate-500">
                        ·
                      </span>
                      <span className="inline-flex items-center gap-1 text-white tabular-nums">
                        <Clock className="w-3.5 h-3.5 text-cyan-400" />
                        {isLive
                          ? 'LIVE NOW'
                          : modalCountdown.isLiveTime
                            ? 'Starting Soon'
                            : `${pad(modalCountdown.days)}d ${pad(modalCountdown.hours)}h ${pad(
                                modalCountdown.minutes
                              )}m ${pad(modalCountdown.seconds)}s`}
                      </span>
                    </div>
                    <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight font-display text-white mt-0.5">
                      {modalEvent.title} — Pick Your Franchise
                    </h2>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => loadEvents(true, true)}
                      disabled={refreshing}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
                      title="Refresh live seat availability"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                      <span className="hidden sm:inline">Refresh</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveModalEventId(null)}
                      aria-label="Close franchise selector"
                      className="p-2 rounded-xl bg-white/5 hover:bg-white/15 text-slate-300 hover:text-white transition-colors cursor-pointer"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                </div>

                {/* Scrollable Body */}
                <div className="p-5 sm:p-7 overflow-y-auto space-y-5">
                  {/* Format Rules Callout */}
                  <div className="rounded-2xl bg-white/[0.03] border border-white/10 px-4 py-3 text-xs text-slate-300 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <span>
                      <strong className="text-emerald-400">Mini Auction:</strong> {AUCTION_FORMAT_RULES.miniFull}
                    </span>
                    <span className="hidden sm:inline text-slate-600">|</span>
                    <span>
                      <strong className="text-amber-300">Mega Auction:</strong> {AUCTION_FORMAT_RULES.megaFull}
                    </span>
                  </div>

                  {/* Rules + Prize + Deal Strip */}
                  <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-slate-200">
                      <span className="inline-flex items-center gap-1.5 font-bold text-amber-300">
                        <Watch className="w-4 h-4 text-amber-400" />
                        Prize: {modalEvent.auctionType === 'mega' ? (modalEvent.prizeLabel || AUCTION_FORMAT_RULES.megaPrizeLabel) : modalEvent.prizeLabel}
                      </span>
                      <span className="text-slate-600 hidden sm:inline">|</span>
                      <span>
                        <strong className="text-white">₹{modalEvent.purseCrore} Cr</strong> Purse ·{' '}
                        <strong className="text-white">
                          {modalEvent.minSquadSize}–{modalEvent.maxSquadSize}
                        </strong>{' '}
                        Players · Max <strong className="text-white">{modalEvent.maxOverseas} Overseas</strong>
                      </span>
                      <span className="text-slate-600 hidden sm:inline">|</span>
                      <span className="inline-flex items-center gap-1 text-cyan-300 tabular-nums font-semibold">
                        <Users className="w-3.5 h-3.5" />
                        {modalWaveMetrics
                          ? modalWaveMetrics.wave === 1
                            ? `Wave 1: ${modalWaveMetrics.wave1BookedCount}/10 Lead Owners`
                            : `Wave 2 Unlocked: ${modalWaveMetrics.totalBookedCount}/20 Seats`
                          : 'Loading seats...'}
                      </span>
                    </div>

                    <div className="flex items-baseline gap-1.5 tabular-nums">
                      {isFree ? (
                        <>
                          <span className="text-emerald-400 font-black text-base">FREE GAME</span>
                          <span className="text-slate-300 font-semibold">Organised by Admin Daily</span>
                        </>
                      ) : (
                        <>
                          {modalEvent.originalPrice > modalEvent.dealPrice && (
                            <span className="text-slate-500 line-through font-bold">
                              ₹{modalEvent.originalPrice}
                            </span>
                          )}
                          <span className="text-amber-400 font-black text-base">
                            ₹{modalEvent.dealPrice}
                          </span>
                          <span className="text-slate-300 font-semibold">Mega Auction Ticket</span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Active Team / Pass Banner */}
                  {modalActiveTicket && (
                    <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-400/35 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-center gap-3.5">
                        <TeamLogo code={modalActiveTicket.teamCode} size="md" />
                        <div>
                          <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                            <span className="text-emerald-300 inline-flex items-center gap-1">
                              <CheckCircle2 className="w-4 h-4" />
                              {isFree ? 'Your Free Team' : 'Your Pass'}: {IPL_TEAM_MAP[modalActiveTicket.teamCode].name}
                            </span>
                            <span className="text-slate-500">·</span>
                            <span className="text-white">Seat #{modalActiveTicket.slotNumber}</span>
                          </div>
                          <p className="text-xs text-slate-300 mt-1">
                            {isFree ? (
                              <strong className="text-emerald-400">Ready (No Ticket Needed)</strong>
                            ) : modalActiveTicket.status === 'approved' ? (
                              <strong className="text-emerald-400">Approved &amp; Confirmed</strong>
                            ) : (
                              <strong className="text-amber-300">Allotted · Pending Review</strong>
                            )}{' '}
                            · Scheduled <strong className="text-white">{formatEventStartLabel(modalEvent.startTimeIso)}</strong>.
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {isLive ? (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveModalEventId(null);
                              onEnterLiveTournament(modalEvent.liveRoomId!, modalEvent.eventId);
                            }}
                            className="px-5 py-3 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 text-black font-black text-xs uppercase tracking-wider inline-flex items-center justify-center gap-2 hover:brightness-105 transition-all cursor-pointer whitespace-nowrap"
                          >
                            <span>Enter Live Auction</span>
                            <ArrowRight className="w-4 h-4" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={autoStartingEventId === modalEvent.eventId}
                            onClick={() => handleCheckAndEnterLive(modalEvent)}
                            className="px-5 py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-emerald-400/40 text-emerald-200 font-extrabold text-xs uppercase tracking-wider inline-flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60 whitespace-nowrap"
                          >
                            <RefreshCw
                              className={`w-3.5 h-3.5 ${
                                autoStartingEventId === modalEvent.eventId ? 'animate-spin' : ''
                              }`}
                            />
                            <span>
                              {autoStartingEventId === modalEvent.eventId
                                ? 'Checking Live Room...'
                                : 'Check & Enter Live Room'}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Rejected Notice */}
                  {modalRejectedBooking && (
                    <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-3 text-xs text-rose-200">
                      <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-bold text-rose-300">
                          Previous {modalRejectedBooking.teamCode} pass was rejected during review
                        </p>
                        <p className="text-rose-200/80 mt-0.5">
                          Reason: {modalRejectedBooking.rejectionReason || 'UPI payment not received'}. Select any open team below to book again.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* 10 IPL Franchise Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                    {IPL_TEAMS.map((team) => {
                      const availability = getTeamAvailability(modalEvent, team.code);
                      const isMyTeam = modalActiveTicket?.teamCode === team.code;
                      const isOpen =
                        modalEvent.status !== 'completed' &&
                        availability.canBook &&
                        !modalActiveTicket;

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
                              {isFree ? (
                                <span className="text-sm font-black text-emerald-400 leading-none">
                                  FREE
                                </span>
                              ) : (
                                <>
                                  {modalEvent.originalPrice > modalEvent.dealPrice && (
                                    <span className="text-[11px] text-slate-500 line-through font-bold block">
                                      ₹{modalEvent.originalPrice}
                                    </span>
                                  )}
                                  <span className="text-lg font-black text-amber-400 leading-none">
                                    ₹{modalEvent.dealPrice}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>

                          <div>
                            <h4 className="text-sm font-black text-white leading-tight">{team.name}</h4>
                            <p
                              className={`text-[11px] font-semibold mt-1 ${
                                isMyTeam
                                  ? 'text-emerald-400'
                                  : availability.canBook
                                    ? isFree
                                      ? 'text-emerald-300'
                                      : 'text-rose-400'
                                    : 'text-slate-400'
                              }`}
                            >
                              {isMyTeam
                                ? `Your Team · Seat #${modalActiveTicket.slotNumber}`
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
                              {isFree
                                ? 'Team Selected'
                                : modalActiveTicket.status === 'approved'
                                  ? 'Pass Confirmed'
                                  : 'Pending Review'}
                            </div>
                          ) : availability.canBook && availability.nextSlotNumber ? (
                            <button
                              type="button"
                              disabled={Boolean(modalActiveTicket) || claimingFreeTeam !== null}
                              onClick={() => {
                                if (!user) {
                                  setActiveModalEventId(null);
                                  onRequireLogin();
                                  return;
                                }
                                if (modalActiveTicket) {
                                  onNotify?.(
                                    `You already hold ${modalActiveTicket.teamCode} (Seat #${modalActiveTicket.slotNumber}).`
                                  );
                                  return;
                                }
                                // Free game: no ticket needed — immediately choose team and start/lock!
                                if (isFree) {
                                  handleInstantFreeClaim(modalEvent, team.code);
                                  return;
                                }
                                setCheckoutTeam({
                                  eventId: modalEvent.eventId,
                                  code: team.code,
                                  slotNumber: availability.nextSlotNumber!,
                                });
                              }}
                              className={`w-full py-2.5 px-3 rounded-xl hover:brightness-105 disabled:opacity-40 text-black font-black text-xs tracking-wide transition-all cursor-pointer whitespace-nowrap ${
                                isFree
                                  ? 'bg-gradient-to-r from-emerald-400 to-cyan-400'
                                  : 'bg-gradient-to-r from-amber-400 to-yellow-500'
                              }`}
                            >
                              {claimingFreeTeam === team.code
                                ? 'Starting...'
                                : isFree
                                  ? isLive
                                    ? 'Choose & Start'
                                    : 'Choose Free Team'
                                  : `Get Pass · ₹${modalEvent.dealPrice}`}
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
                    Wave 1 fills 1 lead owner per franchise across all 10 teams; Wave 2 unlocks the 2nd co-owner seat once all 10 teams fill.
                  </p>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* Checkout / Free Claim Modal */}
      <MiniAuctionCheckoutModal
        isOpen={Boolean(checkoutTeam && checkoutEvent)}
        eventDoc={checkoutEvent}
        teamCode={checkoutTeam?.code || null}
        slotNumber={checkoutTeam?.slotNumber || 1}
        user={user}
        onClose={() => setCheckoutTeam(null)}
        onRequireLogin={() => {
          setCheckoutTeam(null);
          setActiveModalEventId(null);
          onRequireLogin();
        }}
        onBooked={(updatedEvent, ticket) => {
          setPinnedEvents((prev) =>
            prev.map((e) => (e.eventId === updatedEvent.eventId ? updatedEvent : e))
          );
          setCheckoutTeam(null);
          if (updatedEvent.status === 'live' && updatedEvent.liveRoomId) {
            setActiveModalEventId(null);
            onNotify?.(
              `${ticket.teamCode} Pass confirmed! Entering ${updatedEvent.title} live room...`
            );
            onEnterLiveTournament(updatedEvent.liveRoomId, updatedEvent.eventId);
          } else {
            onNotify?.(
              `${ticket.teamCode} Pass (Seat #${ticket.slotNumber}) confirmed for ${updatedEvent.title} (${formatEventStartLabel(
                updatedEvent.startTimeIso
              )})!`
            );
          }
        }}
      />
    </>
  );
};

export default PinnedTournamentEvents;
