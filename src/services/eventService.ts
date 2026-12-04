import {
  db,
  doc,
  getDoc,
  setDoc,
  collection,
  getDocs,
  runTransaction,
  serverTimestamp,
  query,
  where,
} from '../firebase';
import { orderBy, limit } from 'firebase/firestore';
import {
  EventTicketSlot,
  IplTeamCode,
  Room,
  TournamentEventDoc,
  UserProfile,
} from '../types';
import { IPL_TEAMS, MINI_AUCTION_CONFIG } from '../data/iplTeams';
import { safeGetItem, safeJsonParse, safeSetItem } from '../lib/safeRuntime';

const EVENT_CACHE_KEY = 'auctionpitch_mini_event_cache_v1';
const EVENT_CACHE_TTL_MS = 60 * 1000; // 60s cache keeps 100k+ viral Reels visits quota-safe

let memoryEventCache: { data: TournamentEventDoc; fetchedAt: number } | null = null;
let inFlightEventFetch: Promise<TournamentEventDoc> | null = null;

export function buildDefaultMiniEventDoc(): TournamentEventDoc {
  const seats: Record<string, EventTicketSlot | null> = {};
  IPL_TEAMS.forEach((t) => {
    seats[`${t.code}_1`] = null;
    seats[`${t.code}_2`] = null;
  });
  return {
    eventId: MINI_AUCTION_CONFIG.eventId,
    title: MINI_AUCTION_CONFIG.title,
    startTimeIso: MINI_AUCTION_CONFIG.startTimeIso,
    status: 'booking_open',
    liveRoomId: null,
    originalPrice: MINI_AUCTION_CONFIG.originalPrice,
    dealPrice: MINI_AUCTION_CONFIG.dealPrice,
    prizeLabel: MINI_AUCTION_CONFIG.prizeLabel,
    purseCrore: MINI_AUCTION_CONFIG.purseCrore,
    minSquadSize: MINI_AUCTION_CONFIG.minSquadSize,
    maxSquadSize: MINI_AUCTION_CONFIG.maxSquadSize,
    maxOverseas: MINI_AUCTION_CONFIG.maxOverseas,
    seats,
    updatedAt: Date.now(),
  };
}

export interface EventWaveMetrics {
  wave: 1 | 2;
  wave1BookedCount: number;
  wave2BookedCount: number;
  totalBookedCount: number;
  activeTeamsCount: number;
  isSoldOut: boolean;
}

export function getEventWaveMetrics(eventDoc: TournamentEventDoc): EventWaveMetrics {
  const seats = eventDoc.seats || {};
  let wave1BookedCount = 0;
  let wave2BookedCount = 0;

  for (const team of IPL_TEAMS) {
    const s1 = seats[`${team.code}_1`];
    const s2 = seats[`${team.code}_2`];
    if (s1 && s1.status !== 'rejected') wave1BookedCount++;
    if (s2 && s2.status !== 'rejected') wave2BookedCount++;
  }

  const wave: 1 | 2 = wave1BookedCount >= IPL_TEAMS.length ? 2 : 1;
  const totalBookedCount = wave1BookedCount + wave2BookedCount;
  const isSoldOut = wave1BookedCount >= IPL_TEAMS.length && wave2BookedCount >= IPL_TEAMS.length;

  return {
    wave,
    wave1BookedCount,
    wave2BookedCount,
    totalBookedCount,
    activeTeamsCount: wave1BookedCount,
    isSoldOut,
  };
}

export function getUserTicketInEvent(
  eventDoc: TournamentEventDoc | null,
  uid?: string
): EventTicketSlot | null {
  if (!eventDoc || !uid) return null;
  const seats = eventDoc.seats || {};
  for (const slot of Object.values(seats)) {
    if (slot && slot.userId === uid && slot.status !== 'rejected') {
      return slot;
    }
  }
  return null;
}

export function getTeamAvailability(
  eventDoc: TournamentEventDoc,
  teamCode: IplTeamCode
): {
  canBook: boolean;
  nextSlotNumber: 1 | 2 | null;
  label: string;
  slot1: EventTicketSlot | null;
  slot2: EventTicketSlot | null;
} {
  const seats = eventDoc.seats || {};
  const raw1 = seats[`${teamCode}_1`] || null;
  const raw2 = seats[`${teamCode}_2`] || null;
  const slot1 = raw1 && raw1.status !== 'rejected' ? raw1 : null;
  const slot2 = raw2 && raw2.status !== 'rejected' ? raw2 : null;
  const { wave } = getEventWaveMetrics(eventDoc);

  if (wave === 1) {
    if (!slot1) {
      return {
        canBook: true,
        nextSlotNumber: 1,
        label: 'Only 1 Slot Left',
        slot1,
        slot2,
      };
    }
    return {
      canBook: false,
      nextSlotNumber: null,
      label: 'Wave 1 Booked · Wave 2 Unlocks Next',
      slot1,
      slot2,
    };
  }

  // Wave 2 is active (all 10 teams have Seat 1 booked)
  if (!slot1) {
    return {
      canBook: true,
      nextSlotNumber: 1,
      label: 'Only 1 Slot Left',
      slot1,
      slot2,
    };
  }
  if (!slot2) {
    return {
      canBook: true,
      nextSlotNumber: 2,
      label: 'Only 1 Co-Owner Slot Left',
      slot1,
      slot2,
    };
  }
  return {
    canBook: false,
    nextSlotNumber: null,
    label: 'Sold Out (2/2)',
    slot1,
    slot2,
  };
}

function saveCache(docData: TournamentEventDoc) {
  memoryEventCache = { data: docData, fetchedAt: Date.now() };
  safeSetItem(EVENT_CACHE_KEY, JSON.stringify(memoryEventCache));
}

export const eventService = {
  /**
   * Viral-traffic-safe fetch: 1 single Firestore doc read with 60s cache + request deduplication.
   */
  async getMiniAuctionEvent(forceRefresh = false): Promise<TournamentEventDoc> {
    const now = Date.now();
    if (!forceRefresh && memoryEventCache && now - memoryEventCache.fetchedAt < EVENT_CACHE_TTL_MS) {
      return memoryEventCache.data;
    }

    if (!forceRefresh && !memoryEventCache) {
      const persisted = safeJsonParse<{ data: TournamentEventDoc; fetchedAt: number } | null>(
        safeGetItem(EVENT_CACHE_KEY),
        null
      );
      if (persisted?.data && now - persisted.fetchedAt < EVENT_CACHE_TTL_MS) {
        memoryEventCache = persisted;
        return persisted.data;
      }
    }

    if (inFlightEventFetch && !forceRefresh) {
      return inFlightEventFetch;
    }

    inFlightEventFetch = (async () => {
      try {
        const ref = doc(db, 'events', MINI_AUCTION_CONFIG.eventId);
        const snap = await getDoc(ref);
        if (snap.exists()) {
          const data = snap.data() as TournamentEventDoc;
          const merged: TournamentEventDoc = {
            ...buildDefaultMiniEventDoc(),
            ...data,
            seats: {
              ...buildDefaultMiniEventDoc().seats,
              ...(data.seats || {}),
            },
          };
          saveCache(merged);
          return merged;
        }
        const fallback = buildDefaultMiniEventDoc();
        saveCache(fallback);
        return fallback;
      } catch (err) {
        console.warn('Could not load live Mini Auction event doc, using cached/default state:', err);
        return memoryEventCache?.data || buildDefaultMiniEventDoc();
      } finally {
        inFlightEventFetch = null;
      }
    })();

    return inFlightEventFetch;
  },

  /**
   * Atomically claims an available franchise seat via Firestore transaction so
   * simultaneous viral clicks can never double-book the same team slot.
   */
  async claimTeamTicket(
    teamCode: IplTeamCode,
    user: UserProfile,
    utrInput?: string
  ): Promise<{ event: TournamentEventDoc; ticket: EventTicketSlot }> {
    const cleanUtr = (utrInput || '').trim().slice(0, 40);
    const eventRef = doc(db, 'events', MINI_AUCTION_CONFIG.eventId);
    const bookingId = `${MINI_AUCTION_CONFIG.eventId}_${teamCode}_${user.uid.slice(0, 8)}_${Date.now()}`;
    const bookingRef = doc(db, 'eventBookings', bookingId);

    const result = await runTransaction(db, async (tx) => {
      const snap = await tx.get(eventRef);
      const currentEvent: TournamentEventDoc = snap.exists()
        ? {
            ...buildDefaultMiniEventDoc(),
            ...(snap.data() as TournamentEventDoc),
            seats: {
              ...buildDefaultMiniEventDoc().seats,
              ...((snap.data() as TournamentEventDoc).seats || {}),
            },
          }
        : buildDefaultMiniEventDoc();

      if (currentEvent.status !== 'booking_open') {
        throw new Error('Ticket booking is closed because the auction has already started.');
      }

      // Check if user already holds an active seat in this tournament
      const existingUserTicket = getUserTicketInEvent(currentEvent, user.uid);
      if (existingUserTicket) {
        throw new Error(
          `You already hold ${existingUserTicket.teamCode} (Seat ${existingUserTicket.slotNumber})!`
        );
      }

      const availability = getTeamAvailability(currentEvent, teamCode);
      if (!availability.canBook || !availability.nextSlotNumber) {
        throw new Error(`${teamCode} is currently booked. Please pick another open franchise!`);
      }

      const slotNumber = availability.nextSlotNumber;
      const seatKey = `${teamCode}_${slotNumber}`;
      const publicSeat: EventTicketSlot = {
        bookingId,
        teamCode,
        slotNumber,
        userId: user.uid,
        userName: user.displayName || 'Cricket Owner',
        userEmail: '',
        photoURL: user.photoURL || '',
        utr: '',
        status: 'pending_review',
        claimedAt: Date.now(),
      };

      const privateBooking: EventTicketSlot = {
        ...publicSeat,
        userEmail: user.email || 'guest@auctionpitch.app',
        utr: cleanUtr,
      };

      const updatedSeats = {
        ...currentEvent.seats,
        [seatKey]: publicSeat,
      };

      const updatedEvent: TournamentEventDoc = {
        ...currentEvent,
        seats: updatedSeats,
        updatedAt: Date.now(),
      };

      tx.set(eventRef, updatedEvent);
      tx.set(bookingRef, {
        ...privateBooking,
        eventId: MINI_AUCTION_CONFIG.eventId,
        amountPaid: MINI_AUCTION_CONFIG.dealPrice,
        createdAt: serverTimestamp(),
      });

      return { event: updatedEvent, ticket: privateBooking };
    });

    saveCache(result.event);
    return result;
  },

  /**
   * Fetches all bookings for the Admin Manual Review tab (divye0005@gmail.com only).
   */
  async getAllBookingsForAdmin(): Promise<EventTicketSlot[]> {
    const q = query(
      collection(db, 'eventBookings'),
      where('eventId', '==', MINI_AUCTION_CONFIG.eventId),
      orderBy('claimedAt', 'desc'),
      limit(100)
    );
    try {
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as EventTicketSlot);
    } catch {
      // Fallback if composite index is still building: simple query without orderBy
      const fallbackSnap = await getDocs(
        query(collection(db, 'eventBookings'), where('eventId', '==', MINI_AUCTION_CONFIG.eventId), limit(100))
      );
      return fallbackSnap.docs
        .map((d) => d.data() as EventTicketSlot)
        .sort((a, b) => (b.claimedAt || 0) - (a.claimedAt || 0));
    }
  },

  /**
   * Fetches the current user's own booking history (so rejected users see why they were rejected).
   */
  async getUserBookings(uid: string): Promise<EventTicketSlot[]> {
    if (!uid) return [];
    try {
      const snap = await getDocs(
        query(collection(db, 'eventBookings'), where('userId', '==', uid), limit(10))
      );
      return snap.docs
        .map((d) => d.data() as EventTicketSlot)
        .sort((a, b) => (b.claimedAt || 0) - (a.claimedAt || 0));
    } catch {
      return [];
    }
  },

  /**
   * Admin-only review action (Approve payment or Reject & immediately release the seat).
   */
  async reviewBooking(
    booking: EventTicketSlot,
    decision: 'approved' | 'rejected',
    rejectionReason?: string
  ): Promise<TournamentEventDoc> {
    const eventRef = doc(db, 'events', MINI_AUCTION_CONFIG.eventId);
    const bookingRef = doc(db, 'eventBookings', booking.bookingId);
    const seatKey = `${booking.teamCode}_${booking.slotNumber}`;

    const updatedEvent = await runTransaction(db, async (tx) => {
      const snap = await tx.get(eventRef);
      const currentEvent: TournamentEventDoc = snap.exists()
        ? {
            ...buildDefaultMiniEventDoc(),
            ...(snap.data() as TournamentEventDoc),
            seats: {
              ...buildDefaultMiniEventDoc().seats,
              ...((snap.data() as TournamentEventDoc).seats || {}),
            },
          }
        : buildDefaultMiniEventDoc();

      const reviewedAt = Date.now();
      const updatedPublicSeat: EventTicketSlot = {
        bookingId: booking.bookingId,
        teamCode: booking.teamCode,
        slotNumber: booking.slotNumber,
        userId: booking.userId,
        userName: booking.userName,
        userEmail: '',
        photoURL: booking.photoURL || '',
        utr: '',
        status: decision,
        claimedAt: booking.claimedAt,
        reviewedAt,
        rejectionReason: '',
      };

      const updatedBooking: EventTicketSlot = {
        ...booking,
        status: decision,
        reviewedAt,
        rejectionReason: decision === 'rejected' ? (rejectionReason || 'UPI payment not received') : '',
      };

      const nextSeats = { ...currentEvent.seats };
      const currentSeat = nextSeats[seatKey];

      if (decision === 'approved') {
        nextSeats[seatKey] = updatedPublicSeat;
      } else {
        // Free the seat ONLY if this booking is currently occupying it
        if (!currentSeat || currentSeat.bookingId === booking.bookingId) {
          nextSeats[seatKey] = null;
        }
      }

      const nextEvent: TournamentEventDoc = {
        ...currentEvent,
        seats: nextSeats,
        updatedAt: reviewedAt,
      };

      tx.set(eventRef, nextEvent);
      tx.set(
        bookingRef,
        {
          ...updatedBooking,
          eventId: MINI_AUCTION_CONFIG.eventId,
          amountPaid: MINI_AUCTION_CONFIG.dealPrice,
        },
        { merge: true }
      );

      return nextEvent;
    });

    saveCache(updatedEvent);
    return updatedEvent;
  },

  /**
   * Admin-only launch control for Dec 12, 12:00 PM IST.
   * - Includes ONLY booked franchises (unbooked teams are automatically abandoned).
   * - Configures ₹125 Cr purse (12500 Lakhs), Min 18 / Max 25 players, Max 8 Overseas, Smartwatch Prize.
   * - Links 1–2 co-owners per team via teamAssignments so co-owners share the franchise purse & squad.
   */
  async launchMiniAuctionRoom(adminUser: UserProfile): Promise<{ event: TournamentEventDoc; room: Room }> {
    const eventDoc = await this.getMiniAuctionEvent(true);
    const seats = eventDoc.seats || {};

    const activeTeamsMap = new Map<IplTeamCode, EventTicketSlot[]>();
    for (const team of IPL_TEAMS) {
      const holders: EventTicketSlot[] = [];
      const s1 = seats[`${team.code}_1`];
      const s2 = seats[`${team.code}_2`];
      if (s1 && s1.status !== 'rejected') holders.push(s1);
      if (s2 && s2.status !== 'rejected') holders.push(s2);
      if (holders.length > 0) {
        activeTeamsMap.set(team.code, holders);
      }
    }

    if (activeTeamsMap.size < 2) {
      throw new Error('Need at least 2 booked teams to launch the Mini Auction! Unbooked teams are automatically abandoned.');
    }

    const roomId = MINI_AUCTION_CONFIG.liveRoomCode;
    const players: Room['players'] = {};
    const squads: Room['squads'] = {};
    const purses: Room['purses'] = {};
    const teamAssignments: Record<string, IplTeamCode> = {};

    activeTeamsMap.forEach((holders, teamCode) => {
      // Each active franchise gets a shared ₹125 Cr purse & squad
      squads[teamCode] = [];
      purses[teamCode] = MINI_AUCTION_CONFIG.purseLakhs;
      holders.forEach((h) => {
        teamAssignments[h.userId] = teamCode;
        players[h.userId] = {
          uid: h.userId,
          displayName: `${teamCode} · ${h.userName}`,
          photoURL:
            h.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(h.userId)}`,
          teamCode,
        };
      });
    });

    // Ensure admin can also observe/host smoothly even if admin didn't book a seat
    if (!players[adminUser.uid]) {
      players[adminUser.uid] = {
        uid: adminUser.uid,
        displayName: `Host · ${adminUser.displayName}`,
        photoURL: adminUser.photoURL,
      };
    }

    const tournamentRoom: Room = {
      roomId,
      title: `${MINI_AUCTION_CONFIG.title} (Official)`,
      hostId: adminUser.uid,
      playersCount: Math.max(Object.keys(players).length, MINI_AUCTION_CONFIG.maxTotalUsers),
      revealTimer: 15,
      isPublic: false,
      status: 'active',
      players,
      squads,
      purses,
      auctionedPlayerIds: [],
      skipVotes: [],
      createdAt: serverTimestamp(),
      lastActivityAt: serverTimestamp(),
      isTournament: true,
      eventId: MINI_AUCTION_CONFIG.eventId,
      purseLimit: MINI_AUCTION_CONFIG.purseLakhs,
      minSquadSize: MINI_AUCTION_CONFIG.minSquadSize,
      maxSquadSize: MINI_AUCTION_CONFIG.maxSquadSize,
      maxOverseas: MINI_AUCTION_CONFIG.maxOverseas,
      prizeLabel: MINI_AUCTION_CONFIG.prizeLabel,
      teamAssignments,
    };

    await setDoc(doc(db, 'rooms', roomId), tournamentRoom);

    const updatedEvent: TournamentEventDoc = {
      ...eventDoc,
      status: 'live',
      liveRoomId: roomId,
      updatedAt: Date.now(),
    };
    await setDoc(doc(db, 'events', MINI_AUCTION_CONFIG.eventId), updatedEvent);
    saveCache(updatedEvent);

    return { event: updatedEvent, room: tournamentRoom };
  },

  /**
   * Admin-only helper to reopen bookings if needed before Dec 12.
   */
  async setEventStatus(status: TournamentEventDoc['status']): Promise<TournamentEventDoc> {
    const current = await this.getMiniAuctionEvent(true);
    const updated: TournamentEventDoc = {
      ...current,
      status,
      liveRoomId: status === 'booking_open' ? null : current.liveRoomId,
      updatedAt: Date.now(),
    };
    await setDoc(doc(db, 'events', MINI_AUCTION_CONFIG.eventId), updated);
    saveCache(updated);
    return updated;
  },
};
