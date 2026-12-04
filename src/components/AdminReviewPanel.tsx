import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Rocket,
  RotateCcw,
  Users,
  Clock,
  AlertCircle,
} from 'lucide-react';
import { EventTicketSlot, Room, TournamentEventDoc, UserProfile } from '../types';
import { IPL_TEAMS, MINI_AUCTION_CONFIG } from '../data/iplTeams';
import { eventService, getEventWaveMetrics } from '../services/eventService';
import TeamLogo from './TeamLogo';

interface AdminReviewPanelProps {
  user: UserProfile;
  onLaunchedRoom: (room: Room) => void;
  onNotify: (msg: string) => void;
}

const AdminReviewPanel: React.FC<AdminReviewPanelProps> = ({
  user,
  onLaunchedRoom,
  onNotify,
}) => {
  const [eventDoc, setEventDoc] = useState<TournamentEventDoc | null>(null);
  const [bookings, setBookings] = useState<EventTicketSlot[]>([]);
  const [filter, setFilter] = useState<'all' | 'pending_review' | 'approved' | 'rejected'>('all');
  const [loading, setLoading] = useState(true);
  const [busyBookingId, setBusyBookingId] = useState<string | null>(null);
  const [launching, setLaunching] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [ev, list] = await Promise.all([
        eventService.getMiniAuctionEvent(true),
        eventService.getAllBookingsForAdmin(),
      ]);
      setEventDoc(ev);
      setBookings(list);
    } catch (err: any) {
      onNotify(err?.message || 'Failed to load bookings.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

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
      setEventDoc(updatedEvent);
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

  const handleLaunchTournament = async () => {
    setLaunching(true);
    try {
      const { event, room } = await eventService.launchMiniAuctionRoom(user);
      setEventDoc(event);
      onNotify(
        `IPL Mini Auction launched! Active teams loaded (unbooked teams abandoned).`
      );
      onLaunchedRoom(room);
    } catch (err: any) {
      onNotify(err?.message || 'Could not launch tournament room.');
    } finally {
      setLaunching(false);
    }
  };

  const handleReopenBooking = async () => {
    try {
      const updated = await eventService.setEventStatus('booking_open');
      setEventDoc(updated);
      onNotify('Mini Auction ticket bookings reopened.');
    } catch (err: any) {
      onNotify(err?.message || 'Failed to reopen bookings.');
    }
  };

  const metrics = eventDoc ? getEventWaveMetrics(eventDoc) : null;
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
          <div className="flex items-center gap-2 text-xs font-bold text-amber-400">
            <ShieldCheck className="w-4 h-4" />
            <span>Admin Payment Review Console · {MINI_AUCTION_CONFIG.adminEmail}</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-black uppercase tracking-tight font-display text-white mt-1">
            Mini Auction Ticket Review
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Confirmed passes auto-approve in backend once users complete ₹9 UPI on <span className="font-mono text-amber-300">{MINI_AUCTION_CONFIG.upiId}</span>. Only <strong className="text-white">{MINI_AUCTION_CONFIG.adminEmail}</strong> can reject unpaid claims and release the seat.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          {eventDoc?.status === 'live' ? (
            <button
              type="button"
              onClick={handleReopenBooking}
              className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-amber-300 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reopen Bookings</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleLaunchTournament}
              disabled={launching}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 hover:brightness-105 disabled:opacity-60 text-black font-black text-xs uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer"
            >
              <Rocket className="w-4 h-4" />
              <span>{launching ? 'Launching...' : 'Launch Mini Auction (MINI26)'}</span>
            </button>
          )}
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
        <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
          <Users className="w-4 h-4 text-cyan-400" />
          <span>10-Franchise Live Seat Matrix (Unbooked Teams Auto-Abandoned on Launch)</span>
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          {IPL_TEAMS.map((team) => {
            const s1 = eventDoc?.seats?.[`${team.code}_1`] || null;
            const s2 = eventDoc?.seats?.[`${team.code}_2`] || null;
            return (
              <div
                key={team.code}
                className="p-3 rounded-xl bg-black/40 border border-white/10 space-y-2"
              >
                <div className="flex items-center gap-2">
                  <TeamLogo code={team.code} size="sm" />
                  <span className="text-xs font-black text-white">{team.code}</span>
                </div>
                <div className="text-[11px] space-y-1">
                  <div className="truncate text-slate-300">
                    S1:{' '}
                    {s1 ? (
                      <span
                        className={
                          s1.status === 'approved' ? 'text-emerald-400 font-bold' : 'text-amber-300 font-bold'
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
                          s2.status === 'approved' ? 'text-emerald-400 font-bold' : 'text-amber-300 font-bold'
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
        <div className="py-10 text-center text-xs text-slate-400">Loading payment claims...</div>
      ) : filteredBookings.length === 0 ? (
        <div className="py-10 rounded-2xl bg-white/[0.02] border border-white/10 text-center space-y-2">
          <AlertCircle className="w-6 h-6 text-slate-500 mx-auto" />
          <p className="text-xs font-semibold text-slate-400">No ticket claims in this category yet.</p>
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
                  <TeamLogo code={booking.teamCode} size="sm" />
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-black text-white">{booking.userName}</span>
                      <span className="text-slate-500">·</span>
                      <span className="font-bold text-cyan-300">
                        {booking.teamCode} Seat #{booking.slotNumber}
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
  );
};

export default AdminReviewPanel;
