import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Rocket,
  Users,
  Clock,
  AlertCircle,
  Bot,
  Trash2,
  Zap,
  Calendar,
  Pin,
  PinOff,
  Ticket,
  IndianRupee,
  Gift,
  ArrowRight,
  Activity,
} from 'lucide-react';
import { EventTicketSlot, IplTeamCode, Room, TournamentEventDoc, UserProfile } from '../types';
import { ADMIN_EMAILS, AUCTION_FORMAT_RULES, IPL_TEAMS, MINI_AUCTION_CONFIG } from '../data/iplTeams';
import {
  MINI_AUCTION_EXPIRY_MS,
  eventService,
  formatEventStartLabel,
  getEventWaveMetrics,
  getMiniAuctionExpiryTimeMs,
  isMiniAuctionExpired,
} from '../services/eventService';
import { getLiveOnlineUserCount } from '../services/presenceService';
import TeamLogo from './TeamLogo';

interface AdminReviewPanelProps {
  user: UserProfile;
  onLaunchedRoom: (room: Room) => void;
  onNotify: (msg: string) => void;
}

function toLocalDateTimeInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

function defaultScheduleDateInput(): string {
  const d = new Date(Date.now() + 60 * 60 * 1000);
  d.setMinutes(0, 0, 0);
  return toLocalDateTimeInputValue(d);
}

const AdminReviewPanel: React.FC<AdminReviewPanelProps> = ({
  user,
  onLaunchedRoom,
  onNotify,
}) => {
  const [events, setEvents] = useState<TournamentEventDoc[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string>('');
  const [bookings, setBookings] = useState<EventTicketSlot[]>([]);
  const [filter, setFilter] = useState<'all' | 'pending_review' | 'approved' | 'rejected'>('all');
  const [loading, setLoading] = useState(true);
  const [busyBookingId, setBusyBookingId] = useState<string | null>(null);
  const [busyEventId, setBusyEventId] = useState<string | null>(null);
  const [selectedTestTeam, setSelectedTestTeam] = useState<IplTeamCode>('RCB');
  const [liveUsersCount, setLiveUsersCount] = useState<number | null>(null);
  const [loadingLiveCount, setLoadingLiveCount] = useState<boolean>(true);
  const [liveCountUpdatedAt, setLiveCountUpdatedAt] = useState<number | null>(null);

  // Launch / Schedule IPL Auction Form State
  const [auctionType, setAuctionType] = useState<'mini' | 'mega'>('mini');
  const [entryPrice, setEntryPrice] = useState<0 | 9>(0);
  const [customTitle, setCustomTitle] = useState<string>('IPL Mini Auction Live');
  const [titleTouched, setTitleTouched] = useState<boolean>(false);
  const [prizeLabel, setPrizeLabel] = useState<string>(AUCTION_FORMAT_RULES.miniPrizeLabel);
  const [prizeTouched, setPrizeTouched] = useState<boolean>(false);
  const [scheduleDateTime, setScheduleDateTime] = useState<string>(() => defaultScheduleDateInput());
  const [pinOnRooms, setPinOnRooms] = useState<boolean>(true);
  const [fillBotsOnLaunch, setFillBotsOnLaunch] = useState<boolean>(false);
  const [submittingAction, setSubmittingAction] = useState<'schedule' | 'launch' | null>(null);

  const selectedEvent =
    events.find((e) => e.eventId === selectedEventId) || events[0] || null;

  const refreshLiveCount = async () => {
    setLoadingLiveCount(true);
    try {
      const count = await getLiveOnlineUserCount();
      if (count !== null) {
        setLiveUsersCount(count);
        setLiveCountUpdatedAt(Date.now());
      }
    } finally {
      setLoadingLiveCount(false);
    }
  };

  const loadData = async (targetEventId?: string) => {
    setLoading(true);
    try {
      const [allEvents] = await Promise.all([
        eventService.getAllEvents(true),
        refreshLiveCount(),
      ]);
      setEvents(allEvents);
      const activeId =
        targetEventId && allEvents.some((e) => e.eventId === targetEventId)
          ? targetEventId
          : allEvents.some((e) => e.eventId === selectedEventId)
            ? selectedEventId
            : allEvents[0]?.eventId || '';
      setSelectedEventId(activeId);
      if (activeId) {
        const list = await eventService.getAllBookingsForAdmin(activeId);
        setBookings(list);
      } else {
        setBookings([]);
      }
    } catch (err: any) {
      onNotify(err?.message || 'Failed to load admin events & bookings.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Auto-refresh live online users count every 30s while Admin Panel is open (1 read unit per check)
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void refreshLiveCount();
      }
    }, 30_000);
    return () => window.clearInterval(id);
  }, []);

  // Live check (zero Firestore reads) to remove & clean up expired Mini Auctions 2 hrs after start time
  useEffect(() => {
    const id = window.setInterval(() => {
      setEvents((prev) => {
        const now = Date.now();
        const expired = prev.filter((ev) => isMiniAuctionExpired(ev, now));
        if (expired.length === 0) return prev;
        void eventService.cleanupExpiredMiniAuctions(expired);
        const expiredIds = new Set(expired.map((ev) => ev.eventId));
        return prev.filter((ev) => !expiredIds.has(ev.eventId));
      });
    }, 30_000);
    return () => window.clearInterval(id);
  }, []);

  const handleSelectEventForReview = async (eventId: string) => {
    setSelectedEventId(eventId);
    try {
      const list = await eventService.getAllBookingsForAdmin(eventId);
      setBookings(list);
    } catch (err: any) {
      onNotify(err?.message || 'Could not load bookings for selected event.');
    }
  };

  const handleAuctionTypeChange = (nextType: 'mini' | 'mega') => {
    setAuctionType(nextType);
    const defaultPrice: 0 | 9 = nextType === 'mega' ? 9 : 0;
    setEntryPrice(defaultPrice);
    if (!titleTouched) {
      setCustomTitle(nextType === 'mega' ? 'IPL Mega Auction 2026' : 'IPL Mini Auction 2026');
    }
    if (!prizeTouched) {
      setPrizeLabel(
        nextType === 'mega'
          ? AUCTION_FORMAT_RULES.megaPrizeLabel
          : AUCTION_FORMAT_RULES.miniPrizeLabel
      );
    }
  };

  const handleEntryPriceChange = (nextPrice: 0 | 9) => {
    setEntryPrice(nextPrice);
    if (!prizeTouched) {
      setPrizeLabel(
        nextPrice === 0 ? AUCTION_FORMAT_RULES.miniPrizeLabel : AUCTION_FORMAT_RULES.megaPrizeLabel
      );
    }
  };

  const applySchedulePreset = (preset: '30m' | 'tonight8' | 'tomorrow12') => {
    const now = new Date();
    if (preset === '30m') {
      const d = new Date(now.getTime() + 30 * 60 * 1000);
      setScheduleDateTime(toLocalDateTimeInputValue(d));
    } else if (preset === 'tonight8') {
      const d = new Date(now);
      d.setHours(20, 0, 0, 0);
      if (d.getTime() <= now.getTime()) d.setDate(d.getDate() + 1);
      setScheduleDateTime(toLocalDateTimeInputValue(d));
    } else {
      const d = new Date(now);
      d.setDate(d.getDate() + 1);
      d.setHours(12, 0, 0, 0);
      setScheduleDateTime(toLocalDateTimeInputValue(d));
    }
  };

  const handleScheduleEvent = async () => {
    const parsedDate = new Date(scheduleDateTime);
    if (Number.isNaN(parsedDate.getTime())) {
      onNotify('Please pick a valid date & time to schedule the auction.');
      return;
    }
    if (auctionType === 'mini' && parsedDate.getTime() + MINI_AUCTION_EXPIRY_MS <= Date.now()) {
      onNotify('Mini Auctions auto-delete 2 hours after start time. Please pick a current or upcoming time.');
      return;
    }
    setSubmittingAction('schedule');
    try {
      const created = await eventService.createScheduledEvent({
        title: customTitle,
        auctionType,
        dealPrice: entryPrice,
        startTimeIso: parsedDate.toISOString(),
        prizeLabel,
        isPinned: pinOnRooms,
      });
      setEvents((prev) => [created, ...prev.filter((e) => e.eventId !== created.eventId)]);
      setSelectedEventId(created.eventId);
      setBookings([]);
      onNotify(
        `Scheduled "${created.title}" (${entryPrice === 0 ? 'FREE' : '₹9'}) for ${formatEventStartLabel(
          created.startTimeIso
        )}${pinOnRooms ? ' and pinned on Play tab!' : '!'}`
      );
    } catch (err: any) {
      onNotify(err?.message || 'Failed to schedule IPL auction.');
    } finally {
      setSubmittingAction(null);
    }
  };

  const handleLaunchNewAuctionNow = async () => {
    setSubmittingAction('launch');
    try {
      const { event, room } = await eventService.launchInstantAuctionNow(user, {
        title: customTitle,
        auctionType,
        dealPrice: entryPrice,
        startTimeIso: new Date().toISOString(),
        prizeLabel,
        isPinned: pinOnRooms,
        adminTeamCode: selectedTestTeam,
        fillWithBots: fillBotsOnLaunch,
      });
      setEvents((prev) => [event, ...prev.filter((e) => e.eventId !== event.eventId)]);
      setSelectedEventId(event.eventId);
      onNotify(
        `Launched "${event.title}" (${entryPrice === 0 ? 'FREE' : '₹9'}) LIVE!${
          pinOnRooms ? ' Pinned on Play tab.' : ''
        }`
      );
      onLaunchedRoom(room);
    } catch (err: any) {
      onNotify(err?.message || 'Could not launch IPL auction right now.');
    } finally {
      setSubmittingAction(null);
    }
  };

  const handleLaunchExistingEvent = async (
    ev: TournamentEventDoc,
    mode: 'lobby' | 'bots'
  ) => {
    setBusyEventId(ev.eventId);
    try {
      const { event, room } = await eventService.launchMiniAuctionRoom(user, ev.eventId, {
        fillUnbookedWithBots: mode === 'bots',
        startAsWaitingLobby: mode === 'lobby',
      });
      setEvents((prev) => prev.map((item) => (item.eventId === event.eventId ? event : item)));
      onNotify(`"${event.title}" is now LIVE! Room ${room.roomId} opened.`);
      onLaunchedRoom(room);
    } catch (err: any) {
      onNotify(err?.message || 'Could not launch tournament room.');
    } finally {
      setBusyEventId(null);
    }
  };

  const handleAbandonEvent = async (ev: TournamentEventDoc) => {
    setBusyEventId(ev.eventId);
    try {
      const updated = await eventService.abandonLiveTournament(ev.eventId);
      setEvents((prev) => prev.map((item) => (item.eventId === updated.eventId ? updated : item)));
      onNotify(`Abandoned live room for "${ev.title}" and reopened bookings.`);
    } catch (err: any) {
      onNotify(err?.message || 'Failed to abandon live auction.');
    } finally {
      setBusyEventId(null);
    }
  };

  const handleToggleEventPrice = async (ev: TournamentEventDoc) => {
    const nextPrice: 0 | 9 = ev.dealPrice === 0 ? 9 : 0;
    setBusyEventId(ev.eventId);
    try {
      const updated = await eventService.updateEventSettings(ev.eventId, {
        dealPrice: nextPrice,
      });
      setEvents((prev) => prev.map((item) => (item.eventId === updated.eventId ? updated : item)));
      onNotify(`Updated "${ev.title}" entry fee to ${nextPrice === 0 ? 'FREE (₹0)' : '₹9'}.`);
    } catch (err: any) {
      onNotify(err?.message || 'Failed to switch entry fee.');
    } finally {
      setBusyEventId(null);
    }
  };

  const handleToggleEventPin = async (ev: TournamentEventDoc) => {
    const nextPinned = ev.isPinned === false;
    setBusyEventId(ev.eventId);
    try {
      const updated = await eventService.updateEventSettings(ev.eventId, {
        isPinned: nextPinned,
      });
      setEvents((prev) => prev.map((item) => (item.eventId === updated.eventId ? updated : item)));
      onNotify(
        nextPinned
          ? `Pinned "${ev.title}" to Play tab.`
          : `Unpinned "${ev.title}" from Play tab.`
      );
    } catch (err: any) {
      onNotify(err?.message || 'Failed to toggle pin.');
    } finally {
      setBusyEventId(null);
    }
  };

  const handleDeleteEvent = async (ev: TournamentEventDoc) => {
    setBusyEventId(ev.eventId);
    try {
      await eventService.deleteScheduledEvent(ev.eventId);
      const remaining = events.filter((item) => item.eventId !== ev.eventId);
      setEvents(remaining);
      if (selectedEventId === ev.eventId) {
        const nextId = remaining[0]?.eventId || '';
        setSelectedEventId(nextId);
        if (nextId) {
          const list = await eventService.getAllBookingsForAdmin(nextId);
          setBookings(list);
        } else {
          setBookings([]);
        }
      }
      onNotify(`Deleted scheduled auction "${ev.title}".`);
    } catch (err: any) {
      onNotify(err?.message || 'Could not delete event.');
    } finally {
      setBusyEventId(null);
    }
  };

  const handleDecision = async (
    booking: EventTicketSlot,
    decision: 'approved' | 'rejected'
  ) => {
    setBusyBookingId(booking.bookingId);
    try {
      const updatedEvent = await eventService.reviewBooking(
        booking,
        decision,
        decision === 'rejected' ? 'UPI payment not received' : undefined
      );
      setEvents((prev) =>
        prev.map((item) => (item.eventId === updatedEvent.eventId ? updatedEvent : item))
      );
      setBookings((prev) =>
        prev.map((b) =>
          b.bookingId === booking.bookingId
            ? {
                ...b,
                status: decision,
                reviewedAt: Date.now(),
                rejectionReason: decision === 'rejected' ? 'UPI payment not received' : '',
              }
            : b
        )
      );
      onNotify(
        decision === 'approved'
          ? `Approved ${booking.teamCode} Seat #${booking.slotNumber} (${booking.userName})`
          : `Rejected ${booking.teamCode} Seat #${booking.slotNumber} — seat freed for re-booking!`
      );
    } catch (err: any) {
      onNotify(err?.message || 'Action failed. Check admin login & rules.');
    } finally {
      setBusyBookingId(null);
    }
  };

  const handleLaunchSoloTest = (mode: 'mini' | 'mega') => {
    const room = eventService.launchSoloBotTournamentTest(user, mode, selectedTestTeam);
    onNotify(
      `Started Solo ${mode === 'mega' ? 'IPL Mega' : 'IPL Mini'} Auction Test as ${selectedTestTeam} vs 9 AI Franchise Bots!`
    );
    onLaunchedRoom(room);
  };

  const metrics = selectedEvent ? getEventWaveMetrics(selectedEvent) : null;
  const pendingCount = bookings.filter((b) => b.status === 'pending_review').length;
  const approvedCount = bookings.filter((b) => b.status === 'approved').length;
  const rejectedCount = bookings.filter((b) => b.status === 'rejected').length;

  const filteredBookings =
    filter === 'all' ? bookings : bookings.filter((b) => b.status === filter);

  return (
    <div className="bento-item glass-dark space-y-6 text-left">
      {/* Admin Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-amber-400">
            <ShieldCheck className="w-4 h-4" />
            <span>Admin Control Console · {ADMIN_EMAILS.join(' & ')}</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-black uppercase tracking-tight font-display text-white mt-1">
            IPL Auction Launcher &amp; Admin
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Launch any IPL Mini or Mega Auction anytime for <strong className="text-emerald-300">FREE</strong> or{' '}
            <strong className="text-amber-300">₹9</strong>, schedule &amp; pin events on the Play tab, or manage UPI claims on{' '}
            <span className="font-mono text-amber-300">{MINI_AUCTION_CONFIG.upiId}</span>.
          </p>
        </div>

        <button
          type="button"
          onClick={() => loadData(selectedEventId)}
          disabled={loading}
          className="px-3.5 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh All</span>
        </button>
      </div>

      {/* LIVE PLAYERS / USERS ON WEBSITE CARD */}
      <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-emerald-500/15 via-[#0d161b] to-cyan-500/12 border border-emerald-400/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center shrink-0 relative">
            <Activity className="w-6 h-6 text-emerald-300" />
            <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-emerald-400 animate-ping opacity-75" />
            <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-emerald-400 border-2 border-[#0d161b]" />
          </div>
          <div>
            <div className="flex items-center gap-2 text-[11px] font-black uppercase tracking-wider text-emerald-300">
              <span>Live Players on Website</span>
              <span className="text-slate-500">·</span>
              <span className="text-slate-300 font-semibold normal-case tracking-normal">
                Active in last 3 min
              </span>
            </div>
            <div className="flex items-baseline gap-2.5 mt-0.5 tabular-nums">
              <span className="text-3xl sm:text-4xl font-black font-display text-white leading-none">
                {liveUsersCount === null ? (loadingLiveCount ? '...' : '0') : liveUsersCount}
              </span>
              <span className="text-xs font-bold text-emerald-300">
                {liveUsersCount === 1 ? 'player online right now' : 'players online right now'}
              </span>
            </div>
            {liveCountUpdatedAt && (
              <p className="text-[10px] text-slate-400 mt-1">
                Updated {new Date(liveCountUpdatedAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', second: '2-digit' })} · Auto-refreshes every 30s
              </p>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={refreshLiveCount}
          disabled={loadingLiveCount}
          className="px-3.5 py-2 rounded-xl bg-emerald-400/15 hover:bg-emerald-400/25 border border-emerald-400/35 text-xs font-extrabold text-emerald-200 inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loadingLiveCount ? 'animate-spin' : ''}`} />
          <span>Refresh Live Count</span>
        </button>
      </div>

      {/* Official Rules Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
        <div className="px-3.5 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-400/25 text-emerald-200 font-semibold">
          {AUCTION_FORMAT_RULES.miniFull}
        </div>
        <div className="px-3.5 py-2.5 rounded-xl bg-amber-500/10 border border-amber-400/25 text-amber-200 font-semibold">
          {AUCTION_FORMAT_RULES.megaFull}
        </div>
      </div>

      {/* LAUNCH OR SCHEDULE IPL AUCTION (FREE ₹0 vs ₹9 TOGGLE + PIN TO PLAY TAB) */}
      <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-cyan-500/12 via-[#0d1422] to-emerald-500/10 border border-cyan-400/35 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-cyan-300 uppercase tracking-wider">
              <Rocket className="w-4 h-4 text-cyan-400" />
              <span>Launch Anytime or Schedule &amp; Pin IPL Auction</span>
            </div>
            <p className="text-[11px] text-slate-300 mt-0.5">
              Toggle Free (₹0) or ₹9 entry, launch right now or pick a future date/time—scheduled auctions pin directly on the Play tab.
            </p>
          </div>
        </div>

        {/* Row 1: Format Toggle + Free vs ₹9 Entry Fee Toggle */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Format Toggle */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-slate-300 block">
              Auction Format
            </label>
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-black/50 border border-white/10">
              <button
                type="button"
                onClick={() => handleAuctionTypeChange('mini')}
                className={`py-2 px-3 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
                  auctionType === 'mini'
                    ? 'bg-amber-400 text-black'
                    : 'text-slate-300 hover:bg-white/5'
                }`}
              >
                IPL Mini Auction
              </button>
              <button
                type="button"
                onClick={() => handleAuctionTypeChange('mega')}
                className={`py-2 px-3 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
                  auctionType === 'mega'
                    ? 'bg-purple-500 text-white'
                    : 'text-slate-300 hover:bg-white/5'
                }`}
              >
                IPL Mega Auction
              </button>
            </div>
          </div>

          {/* Entry Fee Toggle: FREE (₹0) vs Paid (₹9) */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-slate-300 block">
              Entry Fee Mode
            </label>
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-black/50 border border-white/10">
              <button
                type="button"
                onClick={() => handleEntryPriceChange(0)}
                className={`py-2 px-3 rounded-lg text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  entryPrice === 0
                    ? 'bg-emerald-400 text-black'
                    : 'text-slate-300 hover:bg-white/5'
                }`}
              >
                <Gift className="w-3.5 h-3.5" />
                <span>FREE (₹0)</span>
              </button>
              <button
                type="button"
                onClick={() => handleEntryPriceChange(9)}
                className={`py-2 px-3 rounded-lg text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  entryPrice === 9
                    ? 'bg-amber-400 text-black'
                    : 'text-slate-300 hover:bg-white/5'
                }`}
              >
                <IndianRupee className="w-3.5 h-3.5" />
                <span>Paid Pass (₹9)</span>
              </button>
            </div>
          </div>
        </div>

        {/* Row 2: Title + Prize + Schedule Date/Time */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label
              htmlFor="admin-auction-title"
              className="text-[11px] font-bold text-slate-300 block mb-1"
            >
              Auction Title
            </label>
            <input
              id="admin-auction-title"
              type="text"
              maxLength={120}
              value={customTitle}
              onChange={(e) => {
                setTitleTouched(true);
                setCustomTitle(e.target.value);
              }}
              placeholder="e.g. Sunday Night IPL Mini Auction"
              className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/15 focus:border-cyan-400 outline-none text-xs font-semibold text-white placeholder:text-slate-500"
            />
          </div>

          <div>
            <label
              htmlFor="admin-auction-prize"
              className="text-[11px] font-bold text-slate-300 block mb-1"
            >
              Prize / Reward Label
            </label>
            <input
              id="admin-auction-prize"
              type="text"
              maxLength={80}
              value={prizeLabel}
              onChange={(e) => {
                setPrizeTouched(true);
                setPrizeLabel(e.target.value);
              }}
              placeholder="e.g. Smartwatch or Trophy"
              className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/15 focus:border-cyan-400 outline-none text-xs font-semibold text-white placeholder:text-slate-500"
            />
          </div>

          <div>
            <label
              htmlFor="admin-schedule-datetime"
              className="text-[11px] font-bold text-slate-300 block mb-1"
            >
              Schedule Date &amp; Time
            </label>
            <input
              id="admin-schedule-datetime"
              type="datetime-local"
              value={scheduleDateTime}
              onChange={(e) => setScheduleDateTime(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-black/50 border border-white/15 focus:border-cyan-400 outline-none text-xs font-semibold text-white [color-scheme:dark]"
            />
            {auctionType === 'mini' && (
              <p className="text-[10px] text-cyan-300/80 mt-1">
                Auto-deletes 2 hrs after start time (e.g., 6:00 PM removes at 8:00 PM).
              </p>
            )}
          </div>
        </div>

        {/* Quick Time Presets + Options */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-0.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mr-1">
              Quick Time:
            </span>
            <button
              type="button"
              onClick={() => applySchedulePreset('30m')}
              className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 text-[11px] font-bold text-slate-200 cursor-pointer"
            >
              +30 Mins
            </button>
            <button
              type="button"
              onClick={() => applySchedulePreset('tonight8')}
              className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 text-[11px] font-bold text-slate-200 cursor-pointer"
            >
              Tonight 8 PM
            </button>
            <button
              type="button"
              onClick={() => applySchedulePreset('tomorrow12')}
              className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 text-[11px] font-bold text-slate-200 cursor-pointer"
            >
              Tomorrow 12 PM
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex items-center gap-2 text-[11px] font-bold text-slate-200 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={pinOnRooms}
                onChange={(e) => setPinOnRooms(e.target.checked)}
                className="w-4 h-4 accent-amber-400 rounded cursor-pointer"
              />
              <span>Pin on Play tab</span>
            </label>

            <label className="inline-flex items-center gap-2 text-[11px] font-bold text-slate-200 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={fillBotsOnLaunch}
                onChange={(e) => setFillBotsOnLaunch(e.target.checked)}
                className="w-4 h-4 accent-cyan-400 rounded cursor-pointer"
              />
              <span>Auto-fill bots on instant launch</span>
            </label>
          </div>
        </div>

        {/* Two Primary Actions: Schedule & Pin vs Launch Now */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            disabled={submittingAction !== null}
            onClick={handleScheduleEvent}
            className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 hover:brightness-105 disabled:opacity-60 text-black font-extrabold text-xs uppercase tracking-wider inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Calendar className="w-4 h-4" />
            <span>
              {submittingAction === 'schedule'
                ? 'Scheduling...'
                : `Schedule & Pin (${entryPrice === 0 ? 'FREE' : '₹9'})`}
            </span>
          </button>

          <button
            type="button"
            disabled={submittingAction !== null}
            onClick={handleLaunchNewAuctionNow}
            className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 hover:brightness-105 disabled:opacity-60 text-black font-extrabold text-xs uppercase tracking-wider inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Rocket className="w-4 h-4" />
            <span>
              {submittingAction === 'launch'
                ? 'Launching Live...'
                : `Launch ${auctionType === 'mega' ? 'Mega' : 'Mini'} Now (${
                    entryPrice === 0 ? 'FREE' : '₹9'
                  })`}
            </span>
          </button>
        </div>
      </div>

      {/* SCHEDULED & PINNED IPL AUCTIONS MANAGER */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Pin className="w-4 h-4 text-amber-400" />
            <span>Scheduled &amp; Active IPL Auctions ({events.length})</span>
          </h3>
          <span className="text-[11px] text-slate-400">
            Click any event to inspect its seats &amp; claims below
          </span>
        </div>

        <div className="space-y-2.5">
          {events.length === 0 ? (
            <div className="p-6 rounded-2xl bg-white/[0.02] border border-white/10 text-center space-y-1.5">
              <p className="text-xs font-bold text-slate-300">
                No active scheduled IPL auctions right now.
              </p>
              <p className="text-[11px] text-slate-400">
                Use the launcher above to schedule or launch a new IPL Mini or Mega Auction anytime.
              </p>
            </div>
          ) : events.map((ev) => {
            const evMetrics = getEventWaveMetrics(ev);
            const isSelected = selectedEvent?.eventId === ev.eventId;
            const isBusy = busyEventId === ev.eventId;
            const isFree = ev.dealPrice === 0;

            return (
              <div
                key={ev.eventId}
                onClick={() => handleSelectEventForReview(ev.eventId)}
                className={`p-3.5 rounded-2xl border transition-colors cursor-pointer flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${
                  isSelected
                    ? 'bg-cyan-500/10 border-cyan-400/50'
                    : 'bg-white/[0.03] border-white/10 hover:border-white/25'
                }`}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-extrabold text-white truncate">
                      {ev.title}
                    </span>
                    <span
                      className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md ${
                        isFree
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-amber-500/20 text-amber-300'
                      }`}
                    >
                      {isFree ? 'FREE ₹0' : '₹9 PASS'}
                    </span>
                    <span
                      className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md ${
                        ev.auctionType === 'mega'
                          ? 'bg-purple-500/20 text-purple-300'
                          : 'bg-cyan-500/20 text-cyan-300'
                      }`}
                    >
                      {ev.auctionType === 'mega' ? 'Mega' : 'Mini'}
                    </span>
                    {ev.status === 'live' && (
                      <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-rose-500/25 text-rose-300">
                        LIVE · {ev.liveRoomId}
                      </span>
                    )}
                    {ev.isPinned !== false && (
                      <span className="text-[10px] font-bold text-amber-300 inline-flex items-center gap-0.5">
                        <Pin className="w-3 h-3 fill-amber-400" /> Pinned
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {formatEventStartLabel(ev.startTimeIso)}
                    </span>
                    {(() => {
                      const expiryMs = getMiniAuctionExpiryTimeMs(ev);
                      if (!expiryMs) return null;
                      return (
                        <>
                          <span>·</span>
                          <span className="text-rose-300/90 font-semibold">
                            Auto-deletes {formatEventStartLabel(new Date(expiryMs).toISOString())}
                          </span>
                        </>
                      );
                    })()}
                    <span>·</span>
                    <span className="text-slate-300">Prize: {ev.prizeLabel}</span>
                    <span>·</span>
                    <span className="text-cyan-300 font-semibold tabular-nums">
                      {evMetrics.activeTeamsCount}/10 Teams ({evMetrics.totalBookedCount}/20 Seats)
                    </span>
                  </div>
                </div>

                {/* Quick Admin Controls per Event */}
                <div
                  className="flex flex-wrap items-center gap-1.5 shrink-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleToggleEventPrice(ev)}
                    className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 text-[11px] font-bold text-slate-200 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    title="Switch between FREE and ₹9"
                  >
                    <Ticket className="w-3 h-3 text-amber-400" />
                    <span>{isFree ? 'Set ₹9' : 'Set FREE'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleToggleEventPin(ev)}
                    className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 text-[11px] font-bold text-slate-200 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    {ev.isPinned !== false ? (
                      <>
                        <PinOff className="w-3 h-3 text-slate-400" />
                        <span>Unpin</span>
                      </>
                    ) : (
                      <>
                        <Pin className="w-3 h-3 text-amber-400" />
                        <span>Pin</span>
                      </>
                    )}
                  </button>

                  {ev.status === 'live' ? (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleAbandonEvent(ev)}
                      className="px-2.5 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500 border border-rose-500/40 text-[11px] font-extrabold text-rose-200 hover:text-white inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Abandon Live</span>
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleLaunchExistingEvent(ev, 'lobby')}
                        className="px-2.5 py-1.5 rounded-lg bg-cyan-400 hover:brightness-105 text-black text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        title="Open live lobby so players can join"
                      >
                        <ArrowRight className="w-3 h-3" />
                        <span>Open Live</span>
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleLaunchExistingEvent(ev, 'bots')}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-400 hover:brightness-105 text-black text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        title="Start immediately with bots filling empty franchises"
                      >
                        <Rocket className="w-3 h-3" />
                        <span>Start w/ Bots</span>
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleDeleteEvent(ev)}
                    className="p-1.5 rounded-lg bg-white/5 hover:bg-rose-500/25 border border-white/10 text-slate-400 hover:text-rose-300 cursor-pointer disabled:opacity-50"
                    title="Delete scheduled event"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* SOLO TESTING SANDBOX — PLAY ALONE VS 9 IPL FRANCHISE BOTS */}
      <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-amber-500/12 via-[#0f1522] to-purple-500/12 border border-amber-400/35 space-y-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-300">
            <Bot className="w-4 h-4 text-amber-400" />
            <span>Admin Solo Test Mode · 10 IPL Teams (You + 9 Smart AI Bots)</span>
          </div>
          <p className="text-[11px] text-slate-300 mt-0.5">
            Pick your franchise for instant solo testing (also used as your team when launching a new auction above).
          </p>
        </div>

        <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
          {IPL_TEAMS.map((team) => {
            const active = selectedTestTeam === team.code;
            return (
              <button
                key={team.code}
                type="button"
                onClick={() => setSelectedTestTeam(team.code)}
                className={`p-2 rounded-xl border flex flex-col items-center gap-1 transition-colors cursor-pointer ${
                  active
                    ? 'bg-amber-400/20 border-amber-400 text-white'
                    : 'bg-black/40 border-white/10 text-slate-400 hover:border-white/25 hover:text-white'
                }`}
              >
                <TeamLogo code={team.code} size={24} />
                <span className="text-[10px] font-extrabold">{team.code}</span>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => handleLaunchSoloTest('mini')}
            className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 hover:brightness-105 text-black font-extrabold text-xs uppercase tracking-wider inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Zap className="w-4 h-4" />
            <span>Test IPL Mini Auction ({selectedTestTeam} vs 9 Bots)</span>
          </button>
          <button
            type="button"
            onClick={() => handleLaunchSoloTest('mega')}
            className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-purple-500 to-cyan-400 hover:brightness-105 text-black font-extrabold text-xs uppercase tracking-wider inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Rocket className="w-4 h-4" />
            <span>Test IPL Mega Auction ({selectedTestTeam} vs 9 Bots)</span>
          </button>
        </div>
      </div>

      {/* SELECTED EVENT SEAT MATRIX & TICKET CLAIMS */}
      {selectedEvent && (
        <div className="space-y-5 pt-2 border-t border-white/10">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-400 block">
                Inspecting Event
              </span>
              <h3 className="text-lg font-black text-white">
                {selectedEvent.title}{' '}
                <span className="text-xs font-bold text-slate-400">
                  ({selectedEvent.dealPrice === 0 ? 'FREE' : '₹9'} ·{' '}
                  {formatEventStartLabel(selectedEvent.startTimeIso)})
                </span>
              </h3>
            </div>
          </div>

          {/* KPI Summary Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
            <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10">
              <span className="text-[11px] text-slate-400 font-semibold block">Pending Review</span>
              <span className="text-2xl font-black text-amber-400 mt-1 block">{pendingCount}</span>
            </div>
            <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10">
              <span className="text-[11px] text-slate-400 font-semibold block">Approved Passes</span>
              <span className="text-2xl font-black text-emerald-400 mt-1 block">{approvedCount}</span>
            </div>
            <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10">
              <span className="text-[11px] text-slate-400 font-semibold block">Rejected Claims</span>
              <span className="text-2xl font-black text-rose-400 mt-1 block">{rejectedCount}</span>
            </div>
            <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10">
              <span className="text-[11px] text-slate-400 font-semibold block">Active Teams (of 10)</span>
              <span className="text-2xl font-black text-cyan-400 mt-1 block">
                {metrics ? `${metrics.activeTeamsCount}/10` : '--'}
              </span>
            </div>
          </div>

          {/* Live 10-Team Seat Occupancy Board */}
          <div>
            <h4 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
              <Users className="w-4 h-4 text-cyan-400" />
              <span>10-Franchise Live Seat Matrix</span>
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {IPL_TEAMS.map((team) => {
                const s1 = selectedEvent.seats?.[`${team.code}_1`] || null;
                const s2 = selectedEvent.seats?.[`${team.code}_2`] || null;
                return (
                  <div
                    key={team.code}
                    className="p-3 rounded-xl bg-black/40 border border-white/10 space-y-2"
                  >
                    <div className="flex items-center gap-2">
                      <TeamLogo code={team.code} size={24} />
                      <span className="text-xs font-black text-white">{team.code}</span>
                    </div>
                    <div className="text-[11px] space-y-1">
                      <div className="truncate text-slate-300">
                        S1:{' '}
                        {s1 ? (
                          <span
                            className={
                              s1.status === 'approved'
                                ? 'text-emerald-400 font-bold'
                                : 'text-amber-300 font-bold'
                            }
                          >
                            {s1.userName}
                          </span>
                        ) : (
                          <span className="text-slate-500">Empty</span>
                        )}
                      </div>
                      <div className="truncate text-slate-300">
                        S2:{' '}
                        {s2 ? (
                          <span
                            className={
                              s2.status === 'approved'
                                ? 'text-emerald-400 font-bold'
                                : 'text-amber-300 font-bold'
                            }
                          >
                            {s2.userName}
                          </span>
                        ) : (
                          <span className="text-slate-500">Empty</span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Filter Tabs */}
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { key: 'all', label: `All (${bookings.length})` },
                { key: 'pending_review', label: `Pending (${pendingCount})` },
                { key: 'approved', label: `Approved (${approvedCount})` },
                { key: 'rejected', label: `Rejected (${rejectedCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilter(tab.key)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  filter === tab.key
                    ? 'bg-cyan-400 text-black'
                    : 'bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Bookings List */}
          {loading ? (
            <div className="py-10 text-center text-xs text-slate-400">Loading claims...</div>
          ) : filteredBookings.length === 0 ? (
            <div className="py-10 rounded-2xl bg-white/[0.02] border border-white/10 text-center space-y-2">
              <AlertCircle className="w-6 h-6 text-slate-500 mx-auto" />
              <p className="text-xs font-semibold text-slate-400">
                No ticket claims in this category for {selectedEvent.title}.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredBookings.map((booking) => {
                const isBusy = busyBookingId === booking.bookingId;
                return (
                  <div
                    key={booking.bookingId}
                    className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <TeamLogo code={booking.teamCode} size={28} />
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-black text-white">{booking.userName}</span>
                          <span className="text-slate-500">·</span>
                          <span className="font-bold text-cyan-300">
                            {booking.teamCode} Seat #{booking.slotNumber}
                          </span>
                          <span className="text-slate-500">·</span>
                          <span className="font-bold text-slate-300">
                            {booking.amountPaid === 0 ? 'FREE' : `₹${booking.amountPaid ?? 9}`}
                          </span>
                          <span className="text-slate-500">·</span>
                          <span
                            className={`font-bold ${
                              booking.status === 'approved'
                                ? 'text-emerald-400'
                                : booking.status === 'rejected'
                                  ? 'text-rose-400'
                                  : 'text-amber-300'
                            }`}
                          >
                            {booking.status === 'approved'
                              ? 'Approved'
                              : booking.status === 'rejected'
                                ? 'Rejected'
                                : 'Pending Review'}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400">
                          <span>{booking.userEmail}</span>
                          <span>·</span>
                          <span className="font-mono text-slate-200">
                            UTR/Ref: {booking.utr || 'Not entered'}
                          </span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Clock className="w-3 h-3" />
                            {new Date(booking.claimedAt).toLocaleString()}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {booking.status !== 'approved' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDecision(booking, 'approved')}
                          className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-black font-black text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Approve</span>
                        </button>
                      )}
                      {booking.status !== 'rejected' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDecision(booking, 'rejected')}
                          className="px-4 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500 text-rose-200 hover:text-white border border-rose-500/40 disabled:opacity-50 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Reject &amp; Free Seat</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default AdminReviewPanel;
