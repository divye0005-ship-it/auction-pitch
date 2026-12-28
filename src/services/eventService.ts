import {
  auth,
  db,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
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
import {
  AUCTION_FORMAT_RULES,
  AUTO_MINI_AUCTION_CONFIG,
  IPL_TEAMS,
  MINI_AUCTION_CONFIG,
  isAdminEmail,
} from '../data/iplTeams';
import { safeGetItem, safeJsonParse, safeSetItem } from '../lib/safeRuntime';
import { dbService, isCircuitBreakerActive, tripCircuitBreaker } from './dbService';
import { isQuotaExceededError } from '../lib/errorMessages';

const EVENTS_LIST_CACHE_KEY = 'auctionpitch_pinned_events_cache_v5';
const EVENT_CACHE_TTL_MS = 15 * 60 * 1000; // 15-minute cache cuts repeat event reads by 3x while instant local updates keep UI live
const USER_BOOKINGS_CACHE_TTL_MS = 15 * 60 * 1000; // 15-minute cache per user
const ENDED_LEGACY_EVENT_ID = MINI_AUCTION_CONFIG.eventId; // 12 Dec 12:00 PM Mega Auction (ended)

export const MINI_AUCTION_EXPIRY_MS = 2 * 60 * 60 * 1000; // Auto-delete mini auctions 2 hours after scheduled start time

let memoryEventsCache: { data: TournamentEventDoc[]; fetchedAt: number } | null = null;
let inFlightEventsFetch: Promise<TournamentEventDoc[]> | null = null;
const attemptedExpiredDeletes = new Set<string>();
let attemptedLegacyEventDelete = false;
const userBookingsCache = new Map<string, { data: EventTicketSlot[]; fetchedAt: number }>();
const inFlightUserBookings = new Map<string, Promise<EventTicketSlot[]>>();
const inFlightAutoStarts = new Map<
  string,
  Promise<{ event: TournamentEventDoc; room: Room; startedByMe: boolean } | null>
>();

export function deriveDeterministicRoomId(eventId: string, auctionType?: 'mini' | 'mega'): string {
  if (eventId === MINI_AUCTION_CONFIG.eventId) {
    return MINI_AUCTION_CONFIG.liveRoomCode;
  }
  let hash = 2166136261;
  for (let i = 0; i < eventId.length; i++) {
    hash ^= eventId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const code = (hash >>> 0).toString(36).toUpperCase().padStart(6, '0').slice(0, 6);
  return `${auctionType === 'mega' ? 'MG' : 'MN'}${code}`;
}

export function deriveReplacementRoomId(eventId: string, auctionType?: 'mini' | 'mega'): string {
  let hash = 2166136261;
  for (let i = 0; i < eventId.length; i++) {
    hash ^= eventId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const prefix = auctionType === 'mega' ? 'MG' : 'MN';
  const base = (hash >>> 0).toString(36).toUpperCase().padStart(4, '0').slice(0, 4);
  const rand = Math.random().toString(36).toUpperCase().replace(/[^A-Z0-9]/g, '').padStart(3, 'X').slice(0, 3);
  return `${prefix}${base}${rand}`;
}

async function createInstantAutoMiniFallbackRoom(
  eventDoc: TournamentEventDoc,
  user: UserProfile,
  preferredTeamCode?: IplTeamCode
): Promise<Room> {
  const chosenTeam: IplTeamCode =
    preferredTeamCode && IPL_TEAMS.some((t) => t.code === preferredTeamCode)
      ? preferredTeamCode
      : 'MI';
  const purseLakhs = (eventDoc.purseCrore || AUTO_MINI_AUCTION_CONFIG.purseCrore) * 100;
  const suffix = Math.random().toString(36).toUpperCase().slice(2, 6);
  const players: Room['players'] = {
    [user.uid]: {
      uid: user.uid,
      displayName: `${chosenTeam} · ${user.displayName || 'Cricket Owner'}`,
      photoURL:
        user.photoURL ||
        `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(user.uid)}`,
      teamCode: chosenTeam,
    },
  };
  const squads: Room['squads'] = { [chosenTeam]: [] };
  const purses: Room['purses'] = { [chosenTeam]: purseLakhs };
  const teamAssignments: Record<string, IplTeamCode> = { [user.uid]: chosenTeam };

  IPL_TEAMS.forEach((team) => {
    if (team.code === chosenTeam) return;
    const botUid = `bot_${team.code}_${suffix}`;
    players[botUid] = {
      uid: botUid,
      displayName: `${team.code} AI Manager`,
      photoURL: `https://api.dicebear.com/7.x/bottts/svg?seed=${team.code}`,
      teamCode: team.code,
      isBot: true,
    };
    squads[team.code] = [];
    purses[team.code] = purseLakhs;
    teamAssignments[botUid] = team.code;
  });

  // First try creating a live public Firestore multiplayer room (isTournament: false bypasses any stuck event doc)
  if (!isCircuitBreakerActive()) {
    try {
      const freshMpId = deriveReplacementRoomId(`${eventDoc.eventId}-${Date.now()}`, 'mini');
      const mpRoom: Room = {
        roomId: freshMpId,
        title: `${eventDoc.title} (FREE)`,
        hostId: user.uid,
        playersCount: 10,
        revealTimer: 15,
        isPublic: true,
        status: 'active',
        players,
        squads,
        purses,
        auctionedPlayerIds: [],
        skipVotes: [],
        createdAt: serverTimestamp(),
        lastActivityAt: serverTimestamp(),
        isTournament: false,
        purseLimit: purseLakhs,
        minSquadSize: eventDoc.minSquadSize || AUTO_MINI_AUCTION_CONFIG.minSquadSize,
        maxSquadSize: eventDoc.maxSquadSize || AUTO_MINI_AUCTION_CONFIG.maxSquadSize,
        maxOverseas: eventDoc.maxOverseas || AUTO_MINI_AUCTION_CONFIG.maxOverseas,
        prizeLabel: eventDoc.prizeLabel || AUTO_MINI_AUCTION_CONFIG.prizeLabel,
        teamAssignments,
      };
      await setDoc(doc(db, 'rooms', freshMpId), mpRoom);
      return mpRoom;
    } catch (err) {
      if (isQuotaExceededError(err)) {
        tripCircuitBreaker();
      }
    }
  }

  // Absolute last-resort guarantee: local instant AI room so the user can ALWAYS play
  const localRoomId = `solo_auto_${Date.now().toString(36).toUpperCase()}_${suffix}`;
  const localRoom: Room = {
    roomId: localRoomId,
    title: `${eventDoc.title} (FREE)`,
    hostId: user.uid,
    playersCount: 10,
    revealTimer: 15,
    isPublic: false,
    status: 'active',
    players,
    squads,
    purses,
    auctionedPlayerIds: [],
    skipVotes: [],
    createdAt: null,
    isTournament: false,
    purseLimit: purseLakhs,
    minSquadSize: eventDoc.minSquadSize || AUTO_MINI_AUCTION_CONFIG.minSquadSize,
    maxSquadSize: eventDoc.maxSquadSize || AUTO_MINI_AUCTION_CONFIG.maxSquadSize,
    maxOverseas: eventDoc.maxOverseas || AUTO_MINI_AUCTION_CONFIG.maxOverseas,
    prizeLabel: eventDoc.prizeLabel || AUTO_MINI_AUCTION_CONFIG.prizeLabel,
    teamAssignments,
  };
  await dbService.createRoom(localRoom);
  return localRoom;
}

export function getEventStartTimeMs(ev: Pick<TournamentEventDoc, 'startTimeIso' | 'startTimeMs'>): number {
  if (typeof ev.startTimeMs === 'number' && !Number.isNaN(ev.startTimeMs)) {
    return ev.startTimeMs;
  }
  const parsed = new Date(ev.startTimeIso).getTime();
  return Number.isNaN(parsed) ? 0 : parsed;
}

export function getMiniAuctionExpiryTimeMs(
  ev: Pick<TournamentEventDoc, 'eventId' | 'auctionType' | 'startTimeIso' | 'startTimeMs'>
): number | null {
  if (ev.eventId === MINI_AUCTION_CONFIG.eventId || ev.auctionType !== 'mini') {
    return null;
  }
  const startMs = getEventStartTimeMs(ev);
  if (!startMs) return null;
  return startMs + MINI_AUCTION_EXPIRY_MS;
}

export function isMiniAuctionExpired(
  ev: Pick<TournamentEventDoc, 'eventId' | 'auctionType' | 'startTimeIso' | 'startTimeMs'>,
  nowMs: number = Date.now()
): boolean {
  const expiryMs = getMiniAuctionExpiryTimeMs(ev);
  return expiryMs !== null && nowMs >= expiryMs;
}

// ============================================================================
// 24/7 Automatic Mini IPL Auction (Every 1 Hour — IST :00)
// ============================================================================

export function isAutoMiniEventId(eventId?: string | null): boolean {
  return Boolean(eventId && /^auto-mini-\d+$/.test(eventId));
}

export function getAutoMiniSlotIndex(ms: number): number {
  return Math.floor(
    (ms + AUTO_MINI_AUCTION_CONFIG.istOffsetMs) / AUTO_MINI_AUCTION_CONFIG.intervalMs
  );
}

export function getAutoMiniEventId(slotStartMs: number): string {
  return `${AUTO_MINI_AUCTION_CONFIG.idPrefix}${getAutoMiniSlotIndex(slotStartMs)}`;
}

export function getAutoMiniSlotStartMsFromEventId(eventId: string): number | null {
  if (!isAutoMiniEventId(eventId)) return null;
  const idx = parseInt(eventId.slice(AUTO_MINI_AUCTION_CONFIG.idPrefix.length), 10);
  if (!Number.isFinite(idx) || idx <= 0) return null;
  return idx * AUTO_MINI_AUCTION_CONFIG.intervalMs - AUTO_MINI_AUCTION_CONFIG.istOffsetMs;
}

export function formatSlotTimeOnly(ms: number): string {
  const dt = new Date(ms);
  if (Number.isNaN(dt.getTime())) return 'Soon';
  return dt.toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  });
}

export interface AutoMiniSlotInfo {
  currentSlotStartMs: number;
  currentEventId: string;
  nextSlotStartMs: number;
  nextEventId: string;
  targetSlotStartMs: number;
  targetEventId: string;
  isInStartWindow: boolean;
  labelTime: string;
  nextLabelTime: string;
  msUntilTarget: number;
  msUntilNextSlot: number;
}

/**
 * Pure zero-read deterministic 1-hour slot calculator (IST clock hours):
 * - Arrive at 1:00 PM -> joins 1:00 PM auction
 * - Arrive at 1:59 PM -> still joins 1:00 PM auction
 * - Arrive at 2:00 PM -> joins 2:00 PM auction
 */
export function getAutoMiniSlotInfo(nowMs: number = Date.now()): AutoMiniSlotInfo {
  const interval = AUTO_MINI_AUCTION_CONFIG.intervalMs;
  const offset = AUTO_MINI_AUCTION_CONFIG.istOffsetMs;
  const currentSlotStartMs = Math.floor((nowMs + offset) / interval) * interval - offset;
  const nextSlotStartMs = currentSlotStartMs + interval;
  const targetSlotStartMs = currentSlotStartMs;
  const targetEventId = getAutoMiniEventId(targetSlotStartMs);

  return {
    currentSlotStartMs,
    currentEventId: getAutoMiniEventId(currentSlotStartMs),
    nextSlotStartMs,
    nextEventId: getAutoMiniEventId(nextSlotStartMs),
    targetSlotStartMs,
    targetEventId,
    isInStartWindow: true,
    labelTime: formatSlotTimeOnly(targetSlotStartMs),
    nextLabelTime: formatSlotTimeOnly(nextSlotStartMs),
    msUntilTarget: 0,
    msUntilNextSlot: Math.max(0, nextSlotStartMs - nowMs),
  };
}

export function buildAutoMiniEventDoc(slotStartMs: number): TournamentEventDoc {
  const interval = AUTO_MINI_AUCTION_CONFIG.intervalMs;
  const offset = AUTO_MINI_AUCTION_CONFIG.istOffsetMs;
  const alignedStartMs = Math.floor((slotStartMs + offset) / interval) * interval - offset;
  const eventId = getAutoMiniEventId(alignedStartMs);
  const slotLabel = formatSlotTimeOnly(alignedStartMs);
  return {
    eventId,
    title: `${AUTO_MINI_AUCTION_CONFIG.titlePrefix} · ${slotLabel}`,
    auctionType: 'mini',
    isPinned: true,
    startTimeIso: new Date(alignedStartMs).toISOString(),
    startTimeMs: alignedStartMs,
    status: 'booking_open',
    liveRoomId: null,
    originalPrice: 0,
    dealPrice: 0,
    prizeLabel: AUTO_MINI_AUCTION_CONFIG.prizeLabel,
    purseCrore: AUTO_MINI_AUCTION_CONFIG.purseCrore,
    minSquadSize: AUTO_MINI_AUCTION_CONFIG.minSquadSize,
    maxSquadSize: AUTO_MINI_AUCTION_CONFIG.maxSquadSize,
    maxOverseas: AUTO_MINI_AUCTION_CONFIG.maxOverseas,
    seats: createEmptySeats(),
    createdAt: alignedStartMs,
    updatedAt: Date.now(),
  };
}

function createEmptySeats(): Record<string, EventTicketSlot | null> {
  const seats: Record<string, EventTicketSlot | null> = {};
  IPL_TEAMS.forEach((t) => {
    seats[`${t.code}_1`] = null;
    seats[`${t.code}_2`] = null;
  });
  return seats;
}

export function buildDefaultMiniEventDoc(): TournamentEventDoc {
  return {
    eventId: MINI_AUCTION_CONFIG.eventId,
    title: MINI_AUCTION_CONFIG.title,
    auctionType: 'mega',
    isPinned: true,
    startTimeIso: MINI_AUCTION_CONFIG.startTimeIso,
    startTimeMs: new Date(MINI_AUCTION_CONFIG.startTimeIso).getTime(),
    status: 'booking_open',
    liveRoomId: null,
    originalPrice: MINI_AUCTION_CONFIG.megaOriginalPrice,
    dealPrice: MINI_AUCTION_CONFIG.megaDealPrice,
    prizeLabel: AUCTION_FORMAT_RULES.megaPrizeLabel,
    purseCrore: MINI_AUCTION_CONFIG.purseCrore,
    minSquadSize: MINI_AUCTION_CONFIG.minSquadSize,
    maxSquadSize: MINI_AUCTION_CONFIG.maxSquadSize,
    maxOverseas: MINI_AUCTION_CONFIG.maxOverseas,
    seats: createEmptySeats(),
    createdAt: 1765000000000,
    updatedAt: Date.now(),
  };
}

function normalizeEventDoc(raw: Partial<TournamentEventDoc>, fallbackId?: string): TournamentEventDoc {
  const base = buildDefaultMiniEventDoc();
  const eventId = raw.eventId || fallbackId || base.eventId;
  const isDefaultEvent = eventId === MINI_AUCTION_CONFIG.eventId;
  const dealPrice: 0 | 9 =
    raw.dealPrice === 0
      ? 0
      : raw.dealPrice === 9
        ? 9
        : isDefaultEvent || raw.auctionType === 'mega'
          ? 9
          : 0;
  const isPaidTicket = dealPrice > 0;
  const auctionType: 'mini' | 'mega' =
    raw.auctionType === 'mega' || isPaidTicket ? 'mega' : 'mini';
  const rawTitle = (raw.title || '').trim();
  const title = isPaidTicket
    ? !rawTitle || /mini\s*auction/i.test(rawTitle)
      ? rawTitle
        ? rawTitle.replace(/mini\s*auction/i, 'Mega Auction')
        : 'IPL Mega Auction 2026'
      : rawTitle
    : rawTitle || (auctionType === 'mega' ? 'IPL Mega Auction 2026' : 'IPL Mini Auction 2026');
  const rawPrize = (raw.prizeLabel || '').trim();
  const prizeLabel =
    auctionType === 'mega' || isPaidTicket
      ? !rawPrize || /^smartwatch$/i.test(rawPrize)
        ? AUCTION_FORMAT_RULES.megaPrizeLabel
        : rawPrize
      : rawPrize || AUCTION_FORMAT_RULES.miniPrizeLabel;
  const startTimeIso = raw.startTimeIso || base.startTimeIso;
  const normalized: TournamentEventDoc = {
    ...base,
    ...raw,
    eventId,
    title,
    auctionType,
    isPinned: raw.isPinned !== undefined ? raw.isPinned : true,
    startTimeIso,
    dealPrice,
    originalPrice:
      raw.originalPrice !== undefined && (!isPaidTicket || raw.originalPrice > dealPrice)
        ? raw.originalPrice
        : dealPrice === 0
          ? 0
          : MINI_AUCTION_CONFIG.megaOriginalPrice,
    prizeLabel,
    seats: {
      ...createEmptySeats(),
      ...(raw.seats || {}),
    },
    updatedAt: raw.updatedAt || Date.now(),
  };
  if (typeof raw.startTimeMs === 'number') {
    normalized.startTimeMs = raw.startTimeMs;
  } else {
    normalized.startTimeMs = new Date(startTimeIso).getTime();
  }
  return normalized;
}

export function formatEventStartLabel(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return MINI_AUCTION_CONFIG.displayDateLabel;
  return dt.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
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

function sortEventsForDisplay(list: TournamentEventDoc[]): TournamentEventDoc[] {
  return [...list].sort((a, b) => {
    // Featured paid ₹9 / Mega Auctions always appear at the very top so they are always visible & highlighted
    const aIsMega = a.auctionType === 'mega' || a.dealPrice > 0;
    const bIsMega = b.auctionType === 'mega' || b.dealPrice > 0;
    if (aIsMega && !bIsMega) return -1;
    if (bIsMega && !aIsMega) return 1;
    // Live events come before upcoming events within the same tier
    if (a.status === 'live' && b.status !== 'live') return -1;
    if (b.status === 'live' && a.status !== 'live') return 1;
    // Then upcoming scheduled events ordered by soonest start time
    const ta = new Date(a.startTimeIso).getTime() || 0;
    const tb = new Date(b.startTimeIso).getTime() || 0;
    if (ta !== tb) return ta - tb;
    return (b.updatedAt || 0) - (a.updatedAt || 0);
  });
}

function saveEventsCache(events: TournamentEventDoc[]) {
  memoryEventsCache = { data: events, fetchedAt: Date.now() };
  safeSetItem(EVENTS_LIST_CACHE_KEY, JSON.stringify(memoryEventsCache));
}

function upsertEventInCache(updated: TournamentEventDoc) {
  const existing = memoryEventsCache?.data || [];
  const idx = existing.findIndex((e) => e.eventId === updated.eventId);
  const next =
    idx >= 0
      ? existing.map((e, i) => (i === idx ? updated : e))
      : [...existing, updated];
  saveEventsCache(sortEventsForDisplay(next));
}

function removeEventFromCache(eventId: string) {
  if (!memoryEventsCache) return;
  const next = memoryEventsCache.data.filter((e) => e.eventId !== eventId);
  saveEventsCache(next);
}

function removeEventsFromCache(eventIds: string[]) {
  if (!memoryEventsCache || eventIds.length === 0) return;
  const idSet = new Set(eventIds);
  const next = memoryEventsCache.data.filter((e) => !idSet.has(e.eventId));
  if (next.length !== memoryEventsCache.data.length) {
    saveEventsCache(next);
  }
}

function generateTournamentRoomCode(type: 'mini' | 'mega'): string {
  const prefix = type === 'mega' ? 'MG' : 'MN';
  const suffix = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `${prefix}${suffix}`;
}

export interface CreateScheduleAuctionInput {
  title: string;
  auctionType: 'mini' | 'mega';
  dealPrice: 0 | 9;
  startTimeIso: string;
  prizeLabel: string;
  isPinned: boolean;
  purseCrore?: number;
}

export const eventService = {
  /**
   * Automatically removes expired scheduled Mini Auctions (2 hours after scheduled start time)
   * from local cache AND Firestore (deduplicated per session to protect Firestore quota).
   */
  async cleanupExpiredMiniAuctions(expiredEvents: TournamentEventDoc[]): Promise<void> {
    const validExpired = expiredEvents.filter((ev) => isMiniAuctionExpired(ev));
    if (validExpired.length === 0) return;

    removeEventsFromCache(validExpired.map((ev) => ev.eventId));

    // Only attempt Firestore deletion when signed in; unauthenticated visitors still have expired events hidden in UI
    if (!auth.currentUser) return;

    for (const ev of validExpired) {
      if (attemptedExpiredDeletes.has(ev.eventId)) continue;
      attemptedExpiredDeletes.add(ev.eventId);

      // Clean up any spawned live room first (if it exists)
      const roomIdToDelete = ev.liveRoomId || deriveDeterministicRoomId(ev.eventId, 'mini');
      if (roomIdToDelete && roomIdToDelete !== MINI_AUCTION_CONFIG.liveRoomCode) {
        try {
          await deleteDoc(doc(db, 'rooms', roomIdToDelete));
        } catch {
          // Ignore if room was never created or already deleted
        }
      }

      try {
        await deleteDoc(doc(db, 'events', ev.eventId));
      } catch {
        // Ignore if another client already deleted it or server clock differs slightly
      }
    }
  },

  /**
   * One-time cleanup for the ended 12 Dec 12:00 PM Mega Auction doc (`events/ipl-mini-auction-2026`)
   * and its room (`rooms/MINI26`) when an admin visits.
   */
  async cleanupEndedLegacyEvent(): Promise<void> {
    if (attemptedLegacyEventDelete) return;
    if (!auth.currentUser || !isAdminEmail(auth.currentUser.email)) return;
    attemptedLegacyEventDelete = true;

    try {
      await deleteDoc(doc(db, 'rooms', MINI_AUCTION_CONFIG.liveRoomCode));
    } catch {
      // Ignore if already deleted or never created
    }
    try {
      await deleteDoc(doc(db, 'events', ENDED_LEGACY_EVENT_ID));
    } catch {
      // Ignore if already deleted
    }
  },

  /**
   * Fetches all active tournament events (1 bounded Firestore query, 15m cache + deduplication).
   * Filters out the ended 12 Dec 12 PM legacy Mega Auction and automatically deletes expired Mini Auctions
   * 2 hours after their scheduled start time.
   */
  async getAllEvents(forceRefresh = false): Promise<TournamentEventDoc[]> {
    const now = Date.now();
    const pruneExpired = (list: TournamentEventDoc[]): TournamentEventDoc[] => {
      const active: TournamentEventDoc[] = [];
      const expired: TournamentEventDoc[] = [];
      let sawEndedLegacy = false;
      for (const ev of list) {
        if (ev.eventId === ENDED_LEGACY_EVENT_ID) {
          sawEndedLegacy = true;
          continue;
        }
        if (isAutoMiniEventId(ev.eventId) && ev.status === 'completed') {
          expired.push(ev);
          continue;
        }
        if (isMiniAuctionExpired(ev, now)) {
          expired.push(ev);
        } else {
          active.push(ev);
        }
      }
      if (sawEndedLegacy) {
        removeEventFromCache(ENDED_LEGACY_EVENT_ID);
        void this.cleanupEndedLegacyEvent();
      }
      if (expired.length > 0) {
        void this.cleanupExpiredMiniAuctions(expired);
      }
      return active;
    };

    const hasNearOrPastStartOpenEvent = (list: TournamentEventDoc[]): boolean =>
      list.some((ev) => {
        if (ev.status !== 'booking_open') return false;
        const startMs = getEventStartTimeMs(ev);
        return startMs > 0 && now >= startMs - 2 * 60 * 1000;
      });

    if (!forceRefresh && memoryEventsCache) {
      const effectiveTtl = hasNearOrPastStartOpenEvent(memoryEventsCache.data)
        ? 30 * 1000
        : EVENT_CACHE_TTL_MS;
      if (now - memoryEventsCache.fetchedAt < effectiveTtl) {
        return pruneExpired(memoryEventsCache.data);
      }
    }

    if (!forceRefresh && !memoryEventsCache) {
      const persisted = safeJsonParse<{ data: TournamentEventDoc[]; fetchedAt: number } | null>(
        safeGetItem(EVENTS_LIST_CACHE_KEY),
        null
      );
      if (persisted && Array.isArray(persisted.data)) {
        const effectiveTtl = hasNearOrPastStartOpenEvent(persisted.data)
          ? 30 * 1000
          : EVENT_CACHE_TTL_MS;
        if (now - persisted.fetchedAt < effectiveTtl) {
          const activeCached = pruneExpired(persisted.data);
          memoryEventsCache = { data: activeCached, fetchedAt: persisted.fetchedAt };
          if (activeCached.length !== persisted.data.length) {
            safeSetItem(EVENTS_LIST_CACHE_KEY, JSON.stringify(memoryEventsCache));
          }
          return activeCached;
        }
      }
    }

    if (isCircuitBreakerActive() && !forceRefresh) {
      const fallback = memoryEventsCache?.data || [];
      return pruneExpired(fallback);
    }

    if (inFlightEventsFetch && !forceRefresh) {
      return inFlightEventsFetch;
    }

    inFlightEventsFetch = (async () => {
      try {
        const snap = await getDocs(query(collection(db, 'events'), limit(10)));
        const loaded: TournamentEventDoc[] = snap.docs.map((d) =>
          normalizeEventDoc(d.data() as Partial<TournamentEventDoc>, d.id)
        );

        const activeLoaded = pruneExpired(loaded);
        const sorted = sortEventsForDisplay(activeLoaded);
        saveEventsCache(sorted);
        return sorted;
      } catch (err) {
        if (isQuotaExceededError(err)) {
          tripCircuitBreaker();
        }
        console.warn('Could not load tournament events, using cached state:', err);
        const fallback = memoryEventsCache?.data || [];
        return pruneExpired(fallback);
      } finally {
        inFlightEventsFetch = null;
      }
    })();

    return inFlightEventsFetch;
  },

  /**
   * Returns only events pinned for the Play section (excludes completed, unpinned, or expired mini events).
   */
  async getPinnedEvents(forceRefresh = false): Promise<TournamentEventDoc[]> {
    const all = await this.getAllEvents(forceRefresh);
    const now = Date.now();
    // Auto 30-min Mini Auctions are displayed cleanly via the dedicated 24/7 live banner
    return all.filter(
      (e) =>
        e.isPinned !== false &&
        e.status !== 'completed' &&
        !isAutoMiniEventId(e.eventId) &&
        !isMiniAuctionExpired(e, now)
    );
  },

  /**
   * Backward-compatible single-event getter (fetches default or specific eventId).
   */
  async getMiniAuctionEvent(
    forceRefresh = false,
    eventId: string = MINI_AUCTION_CONFIG.eventId
  ): Promise<TournamentEventDoc> {
    const all = await this.getAllEvents(forceRefresh);
    const found = all.find((e) => e.eventId === eventId);
    if (found) return found;
    try {
      const snap = await getDoc(doc(db, 'events', eventId));
      if (snap.exists()) {
        const normalized = normalizeEventDoc(snap.data() as Partial<TournamentEventDoc>, snap.id);
        if (isMiniAuctionExpired(normalized)) {
          void this.cleanupExpiredMiniAuctions([normalized]);
        } else {
          upsertEventInCache(normalized);
        }
        return normalized;
      }
    } catch {
      // Fallback below
    }
    return buildDefaultMiniEventDoc();
  },

  /**
   * Fetches 1 fresh single event document directly from Firestore and updates local cache.
   * Ensures users opening an event modal always see live status & liveRoomId immediately (no stale cache).
   */
  async getFreshEvent(eventId: string): Promise<TournamentEventDoc | null> {
    if (!eventId || eventId === ENDED_LEGACY_EVENT_ID) return null;
    const isAutoMini = isAutoMiniEventId(eventId);
    const autoSlotStart = isAutoMini ? getAutoMiniSlotStartMsFromEventId(eventId) : null;
    if (isCircuitBreakerActive()) {
      const cached = memoryEventsCache?.data.find((e) => e.eventId === eventId);
      if (cached) return cached;
      return autoSlotStart ? buildAutoMiniEventDoc(autoSlotStart) : null;
    }
    try {
      const snap = await getDoc(doc(db, 'events', eventId));
      if (!snap.exists()) {
        if (autoSlotStart) {
          // Slot has not had its first booking yet — return virtual open FREE event (0 writes!)
          return buildAutoMiniEventDoc(autoSlotStart);
        }
        removeEventFromCache(eventId);
        return null;
      }
      const normalized = normalizeEventDoc(snap.data() as Partial<TournamentEventDoc>, snap.id);
      if (normalized.status === 'completed' || isMiniAuctionExpired(normalized)) {
        if (isMiniAuctionExpired(normalized)) {
          void this.cleanupExpiredMiniAuctions([normalized]);
        }
        return normalized.status === 'completed' ? normalized : null;
      }
      upsertEventInCache(normalized);
      return normalized;
    } catch (err) {
      if (isQuotaExceededError(err)) {
        tripCircuitBreaker();
      }
      const cached = memoryEventsCache?.data.find((e) => e.eventId === eventId);
      if (cached) return cached;
      return autoSlotStart ? buildAutoMiniEventDoc(autoSlotStart) : null;
    }
  },

  /**
   * Marks a 24/7 Auto Mini IPL Auction as completed right after all players finish
   * so no new users enter the finished slot.
   */
  async markAutoMiniCompleted(eventId: string, roomId?: string): Promise<void> {
    if (!isAutoMiniEventId(eventId) || !auth.currentUser || isCircuitBreakerActive()) return;
    try {
      const eventRef = doc(db, 'events', eventId);
      const snap = await getDoc(eventRef);
      if (!snap.exists()) return;
      const ev = snap.data() as Partial<TournamentEventDoc>;
      if (ev.status === 'completed') {
        removeEventFromCache(eventId);
        return;
      }
      if (roomId && ev.liveRoomId && ev.liveRoomId !== roomId) return;
      await updateDoc(eventRef, {
        status: 'completed',
        liveRoomId: null,
        updatedAt: Date.now(),
      });
      removeEventFromCache(eventId);
    } catch {
      // Safe best-effort cleanup (another player or 2h rule may already handle it)
    }
  },

  /**
   * Deletes a finished 24/7 Auto Mini Auction room & event once players exit the results screen.
   */
  async abandonFinishedAutoMiniRoom(eventId?: string | null, roomId?: string | null): Promise<void> {
    if (!eventId || !isAutoMiniEventId(eventId) || !auth.currentUser || isCircuitBreakerActive()) return;
    await this.markAutoMiniCompleted(eventId, roomId || undefined);
    if (roomId && !roomId.startsWith('solo_') && !roomId.startsWith('local_')) {
      try {
        await deleteDoc(doc(db, 'rooms', roomId));
      } catch {
        // Ignore if another player already cleaned it up
      }
    }
    try {
      await deleteDoc(doc(db, 'events', eventId));
    } catch {
      // Ignore if already removed
    }
    removeEventFromCache(eventId);
  },

  /**
   * Ensures a confirmed ticket holder (or admin) can enter the live multiplayer tournament room.
   * Self-heals race conditions where the user claimed a seat right as the room launched or while live.
   */
  async ensureUserInLiveTournamentRoom(
    roomId: string,
    user: UserProfile,
    eventIdHint?: string,
    preferredTeamCode?: IplTeamCode
  ): Promise<{ room: Room | null; reason?: string }> {
    const isAutoMiniHint = isAutoMiniEventId(eventIdHint);
    const roomRef = doc(db, 'rooms', roomId);
    let roomSnap;
    try {
      roomSnap = await getDoc(roomRef);
    } catch {
      roomSnap = null;
    }

    // If room is missing or finished or unreachable on an auto-mini slot -> automatically create a brand-new working room!
    if (!roomSnap || !roomSnap.exists() || (roomSnap.data() as Room).status === 'finished') {
      if (isAutoMiniHint && eventIdHint) {
        const started = await this.autoStartScheduledEventIfDue(eventIdHint, user, {
          forceReplaceRoom: true,
          preferredTeamCode,
        });
        if (started?.room) {
          return { room: started.room };
        }
        const slotStart = getAutoMiniSlotStartMsFromEventId(eventIdHint) || Date.now();
        const fallback = await createInstantAutoMiniFallbackRoom(
          buildAutoMiniEventDoc(slotStart),
          user,
          preferredTeamCode
        );
        return { room: fallback };
      }
      return { room: null, reason: 'The live auction room has not launched yet. Starts soon!' };
    }

    const liveRoom = roomSnap.data() as Room;
    const userIsAdmin = isAdminEmail(user.email);

    if (liveRoom.players?.[user.uid] || userIsAdmin) {
      return { room: liveRoom };
    }

    // Check if the user actually holds an active seat in the event doc (handles launch-time race conditions)
    const targetEventId = eventIdHint || liveRoom.eventId;
    if (targetEventId) {
      const freshEvent = await this.getFreshEvent(targetEventId);
      const userTicket = getUserTicketInEvent(freshEvent, user.uid);
      if (freshEvent && (userTicket || (isAutoMiniEventId(targetEventId) && freshEvent.dealPrice === 0))) {
        const canJoinLive =
          liveRoom.status === 'waiting' ||
          (liveRoom.status === 'active' && freshEvent.dealPrice === 0);

        if (canJoinLive) {
          const teamCode: IplTeamCode =
            userTicket?.teamCode ||
            preferredTeamCode ||
            IPL_TEAMS.find((t) =>
              Object.values(liveRoom.players || {}).some((p) => p?.isBot && p?.teamCode === t.code)
            )?.code ||
            'MI';
          const purseLakhs = liveRoom.purseLimit || freshEvent.purseCrore * 100;
          const nextPlayers = { ...(liveRoom.players || {}) };
          const nextTeamAssignments = { ...(liveRoom.teamAssignments || {}) };

          // Replace any AI bot currently holding this user's franchise
          for (const [existingUid, existingPlayer] of Object.entries(nextPlayers)) {
            if (existingPlayer?.isBot && existingPlayer?.teamCode === teamCode) {
              delete nextPlayers[existingUid];
              delete nextTeamAssignments[existingUid];
            }
          }

          nextPlayers[user.uid] = {
            uid: user.uid,
            displayName: `${teamCode} · ${user.displayName || 'Cricket Owner'}`,
            photoURL:
              user.photoURL ||
              `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(user.uid)}`,
            teamCode,
          };
          nextTeamAssignments[user.uid] = teamCode;

          const patch: Record<string, any> = {
            players: nextPlayers,
            teamAssignments: nextTeamAssignments,
            lastActivityAt: serverTimestamp(),
          };
          if (!liveRoom.squads?.[teamCode]) {
            patch[`squads.${teamCode}`] = [];
          }
          if (liveRoom.purses?.[teamCode] === undefined) {
            patch[`purses.${teamCode}`] = purseLakhs;
          }

          try {
            await updateDoc(roomRef, patch);
            return {
              room: {
                ...liveRoom,
                players: nextPlayers,
                teamAssignments: nextTeamAssignments,
                squads: liveRoom.squads?.[teamCode]
                  ? liveRoom.squads
                  : { ...(liveRoom.squads || {}), [teamCode]: [] },
                purses:
                  liveRoom.purses?.[teamCode] !== undefined
                    ? liveRoom.purses
                    : { ...(liveRoom.purses || {}), [teamCode]: purseLakhs },
              },
            };
          } catch {
            if (isAutoMiniEventId(targetEventId)) {
              const fallback = await createInstantAutoMiniFallbackRoom(
                freshEvent,
                user,
                teamCode
              );
              return { room: fallback };
            }
          }
        }
      }
    }

    if (targetEventId && isAutoMiniEventId(targetEventId)) {
      const slotStart = getAutoMiniSlotStartMsFromEventId(targetEventId) || Date.now();
      const fallback = await createInstantAutoMiniFallbackRoom(
        buildAutoMiniEventDoc(slotStart),
        user,
        preferredTeamCode
      );
      return { room: fallback };
    }

    return {
      room: null,
      reason: 'Only confirmed franchise ticket holders can enter this official tournament room.',
    };
  },

  /**
   * Admin-only: Schedule a new IPL Mini or Mega Auction (Free ₹0 or ₹9) and pin it in Rooms.
   */
  async createScheduledEvent(input: CreateScheduleAuctionInput): Promise<TournamentEventDoc> {
    const cleanTitle = input.title.trim().slice(0, 120) ||
      (input.auctionType === 'mega' ? 'IPL Mega Auction 2026' : 'IPL Mini Auction 2026');
    const cleanPrize =
      input.prizeLabel.trim().slice(0, 80) ||
      (input.dealPrice === 0
        ? AUCTION_FORMAT_RULES.miniPrizeLabel
        : AUCTION_FORMAT_RULES.megaPrizeLabel);

    const shortRand = Math.random().toString(36).substring(2, 6);
    const eventId = `ipl-${input.auctionType}-${Date.now().toString(36)}-${shortRand}`;
    const now = Date.now();
    const startMs = new Date(input.startTimeIso).getTime();

    const newEvent: TournamentEventDoc = {
      eventId,
      title: cleanTitle,
      auctionType: input.auctionType,
      isPinned: input.isPinned,
      startTimeIso: input.startTimeIso,
      startTimeMs: Number.isNaN(startMs) ? now : startMs,
      status: 'booking_open',
      liveRoomId: null,
      originalPrice: input.dealPrice === 0 ? 0 : MINI_AUCTION_CONFIG.megaOriginalPrice,
      dealPrice: input.dealPrice,
      prizeLabel: cleanPrize,
      purseCrore: input.purseCrore || MINI_AUCTION_CONFIG.purseCrore,
      minSquadSize: MINI_AUCTION_CONFIG.minSquadSize,
      maxSquadSize: MINI_AUCTION_CONFIG.maxSquadSize,
      maxOverseas: MINI_AUCTION_CONFIG.maxOverseas,
      seats: createEmptySeats(),
      createdAt: now,
      updatedAt: now,
    };

    await setDoc(doc(db, 'events', eventId), newEvent);
    upsertEventInCache(newEvent);
    return newEvent;
  },

  /**
   * Admin-only: Launch a brand-new IPL Mini or Mega Auction RIGHT NOW (Free ₹0 or ₹9)
   * and pin it LIVE at the top of the Rooms section.
   * - When fillWithBots is true: starts immediately ('active') with Admin's team + 9 AI bots.
   * - When fillWithBots is false: opens a live tournament waiting lobby ('waiting') pinned in Rooms
   *   so users can pick any open franchise (Free instant or ₹9) and jump right into the lobby!
   */
  async launchInstantAuctionNow(
    adminUser: UserProfile,
    input: CreateScheduleAuctionInput & {
      adminTeamCode: IplTeamCode;
      fillWithBots: boolean;
    }
  ): Promise<{ event: TournamentEventDoc; room: Room }> {
    const cleanTitle = input.title.trim().slice(0, 120) ||
      (input.auctionType === 'mega' ? 'IPL Mega Auction Live' : 'IPL Mini Auction Live');
    const cleanPrize =
      input.prizeLabel.trim().slice(0, 80) ||
      (input.dealPrice === 0 ? 'Champion Trophy' : MINI_AUCTION_CONFIG.prizeLabel);

    const shortRand = Math.random().toString(36).substring(2, 6);
    const eventId = `ipl-${input.auctionType}-${Date.now().toString(36)}-${shortRand}`;
    const roomId = generateTournamentRoomCode(input.auctionType);
    const purseCrore = input.purseCrore || MINI_AUCTION_CONFIG.purseCrore;
    const purseLakhs = purseCrore * 100;
    const now = Date.now();

    const seats = createEmptySeats();
    const adminBookingId = `${eventId}_${input.adminTeamCode}_${adminUser.uid.slice(0, 8)}_${now}`;
    seats[`${input.adminTeamCode}_1`] = {
      bookingId: adminBookingId,
      eventId,
      teamCode: input.adminTeamCode,
      slotNumber: 1,
      userId: adminUser.uid,
      userName: adminUser.displayName || 'Admin Host',
      userEmail: '',
      photoURL: adminUser.photoURL || '',
      utr: '',
      amountPaid: input.dealPrice,
      status: 'approved',
      claimedAt: now,
    };

    const players: Room['players'] = {};
    const squads: Room['squads'] = {};
    const purses: Room['purses'] = {};
    const teamAssignments: Record<string, IplTeamCode> = {};

    // Seat Admin on their chosen franchise
    squads[input.adminTeamCode] = [];
    purses[input.adminTeamCode] = purseLakhs;
    teamAssignments[adminUser.uid] = input.adminTeamCode;
    players[adminUser.uid] = {
      uid: adminUser.uid,
      displayName: `${input.adminTeamCode} · ${adminUser.displayName}`,
      photoURL:
        adminUser.photoURL ||
        `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(adminUser.uid)}`,
      teamCode: input.adminTeamCode,
      isBot: false,
    };

    if (input.fillWithBots) {
      IPL_TEAMS.forEach((team) => {
        if (team.code === input.adminTeamCode) return;
        const botUid = `bot_${team.code}_${shortRand}`;
        squads[team.code] = [];
        purses[team.code] = purseLakhs;
        teamAssignments[botUid] = team.code;
        players[botUid] = {
          uid: botUid,
          displayName: `${team.code} AI Manager`,
          photoURL: `https://api.dicebear.com/7.x/bottts/svg?seed=${team.code}`,
          teamCode: team.code,
          isBot: true,
        };
      });
    }

    const tournamentRoom: Room = {
      roomId,
      title: `${cleanTitle} (${input.dealPrice === 0 ? 'FREE' : '₹9'})`,
      hostId: adminUser.uid,
      playersCount: MINI_AUCTION_CONFIG.maxTotalUsers,
      revealTimer: 15,
      isPublic: false,
      status: input.fillWithBots ? 'active' : 'waiting',
      players,
      squads,
      purses,
      auctionedPlayerIds: [],
      skipVotes: [],
      createdAt: serverTimestamp(),
      lastActivityAt: serverTimestamp(),
      isTournament: true,
      eventId,
      purseLimit: purseLakhs,
      minSquadSize: MINI_AUCTION_CONFIG.minSquadSize,
      maxSquadSize: MINI_AUCTION_CONFIG.maxSquadSize,
      maxOverseas: MINI_AUCTION_CONFIG.maxOverseas,
      prizeLabel: cleanPrize,
      teamAssignments,
    };

    const newEvent: TournamentEventDoc = {
      eventId,
      title: cleanTitle,
      auctionType: input.auctionType,
      isPinned: input.isPinned,
      startTimeIso: new Date(now).toISOString(),
      startTimeMs: now,
      status: 'live',
      liveRoomId: roomId,
      originalPrice: input.dealPrice === 0 ? 0 : MINI_AUCTION_CONFIG.megaOriginalPrice,
      dealPrice: input.dealPrice,
      prizeLabel: cleanPrize,
      purseCrore,
      minSquadSize: MINI_AUCTION_CONFIG.minSquadSize,
      maxSquadSize: MINI_AUCTION_CONFIG.maxSquadSize,
      maxOverseas: MINI_AUCTION_CONFIG.maxOverseas,
      seats,
      createdAt: now,
      updatedAt: now,
    };

    await setDoc(doc(db, 'events', eventId), newEvent);
    await setDoc(doc(db, 'rooms', roomId), tournamentRoom);
    upsertEventInCache(newEvent);

    return { event: newEvent, room: tournamentRoom };
  },

  /**
   * Admin-only: Toggle Free (₹0) vs ₹9, Pin/Unpin in Rooms, or reschedule any event.
   */
  async updateEventSettings(
    eventId: string,
    updates: {
      dealPrice?: 0 | 9;
      isPinned?: boolean;
      startTimeIso?: string;
      title?: string;
      prizeLabel?: string;
    }
  ): Promise<TournamentEventDoc> {
    const current = await this.getMiniAuctionEvent(true, eventId);
    const nextDealPrice =
      updates.dealPrice !== undefined ? updates.dealPrice : current.dealPrice === 0 ? 0 : 9;
    const nextStartIso = updates.startTimeIso || current.startTimeIso;
    const nextStartMs = new Date(nextStartIso).getTime();
    const updated: TournamentEventDoc = {
      ...current,
      ...updates,
      startTimeIso: nextStartIso,
      startTimeMs: Number.isNaN(nextStartMs) ? Date.now() : nextStartMs,
      dealPrice: nextDealPrice,
      originalPrice: nextDealPrice === 0 ? 0 : MINI_AUCTION_CONFIG.megaOriginalPrice,
      updatedAt: Date.now(),
    };
    await setDoc(doc(db, 'events', eventId), updated);
    upsertEventInCache(updated);
    return updated;
  },

  /**
   * Admin-only: Delete any scheduled event (and clean up any live room it spawned).
   */
  async deleteScheduledEvent(eventId: string): Promise<void> {
    try {
      const snap = await getDoc(doc(db, 'events', eventId));
      const liveRoomId = snap.exists() ? (snap.data() as Partial<TournamentEventDoc>).liveRoomId : null;
      if (liveRoomId) {
        try {
          await deleteDoc(doc(db, 'rooms', liveRoomId));
        } catch {
          // Ignore if room already deleted
        }
      }
    } catch {
      // Continue deleting event doc
    }
    await deleteDoc(doc(db, 'events', eventId));
    removeEventFromCache(eventId);
  },

  /**
   * Atomically claims an available franchise seat via Firestore transaction so
   * simultaneous clicks can never double-book the same team slot.
   * Works for BOTH Free (₹0) and Paid (₹9) events across any eventId.
   */
  async claimTeamTicket(
    teamCode: IplTeamCode,
    user: UserProfile,
    utrInput?: string,
    eventId: string = MINI_AUCTION_CONFIG.eventId
  ): Promise<{ event: TournamentEventDoc; ticket: EventTicketSlot }> {
    const cleanUtr = (utrInput || '').trim().slice(0, 40);
    const eventRef = doc(db, 'events', eventId);
    const bookingId = `${eventId}_${teamCode}_${user.uid.slice(0, 8)}_${Date.now()}`;
    const bookingRef = doc(db, 'eventBookings', bookingId);

    let result: { event: TournamentEventDoc; ticket: EventTicketSlot };
    try {
      result = await runTransaction(db, async (tx) => {
      const snap = await tx.get(eventRef);
      const isAutoMini = isAutoMiniEventId(eventId);
      const autoSlotStart = isAutoMini ? getAutoMiniSlotStartMsFromEventId(eventId) : null;
      if (!snap.exists() && eventId !== MINI_AUCTION_CONFIG.eventId && !autoSlotStart) {
        throw new Error('This scheduled auction event no longer exists.');
      }

      const currentEvent: TournamentEventDoc = snap.exists()
        ? normalizeEventDoc(snap.data() as Partial<TournamentEventDoc>, eventId)
        : autoSlotStart
          ? buildAutoMiniEventDoc(autoSlotStart)
          : buildDefaultMiniEventDoc();

      if (currentEvent.status === 'completed') {
        throw new Error('This auction has already completed.');
      }

      if (isMiniAuctionExpired(currentEvent)) {
        throw new Error('This Mini Auction has expired (auto-deleted 2 hours after start time).');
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
      const isFree = currentEvent.dealPrice === 0;
      if (!isFree && !cleanUtr) {
        throw new Error('Please enter a valid UPI transaction reference (UTR) for paid entries.');
      }
      const claimStatus = isFree ? 'approved' : 'pending_review';
      const now = Date.now();

      const publicSeat: EventTicketSlot = {
        bookingId,
        teamCode,
        slotNumber,
        userId: user.uid,
        userName: user.displayName || 'Cricket Owner',
        userEmail: '',
        photoURL: user.photoURL || '',
        utr: '',
        status: claimStatus,
        claimedAt: now,
      };

      const privateBooking: EventTicketSlot = {
        ...publicSeat,
        eventId,
        userEmail: user.email || 'guest@auctionpitch.app',
        utr: isFree ? 'FREE_ENTRY' : cleanUtr,
        amountPaid: currentEvent.dealPrice,
      };

      const updatedSeats = {
        ...currentEvent.seats,
        [seatKey]: publicSeat,
      };

      const updatedEvent: TournamentEventDoc = {
        ...currentEvent,
        seats: updatedSeats,
        updatedAt: now,
      };

      if (snap.exists()) {
        // Only touch seats & updatedAt so non-admin rule affectedKeys().hasOnly(['seats', 'updatedAt']) always passes
        tx.update(eventRef, {
          seats: updatedSeats,
          updatedAt: now,
        });
      } else {
        tx.set(eventRef, updatedEvent);
      }
      tx.set(bookingRef, {
        bookingId,
        eventId,
        teamCode,
        slotNumber,
        userId: user.uid,
        userName: user.displayName || 'Cricket Owner',
        userEmail: user.email || 'guest@auctionpitch.app',
        photoURL: user.photoURL || '',
        utr: isFree ? 'FREE_ENTRY' : cleanUtr,
        amountPaid: currentEvent.dealPrice,
        status: claimStatus,
        claimedAt: now,
        createdAt: serverTimestamp(),
      });

      return { event: updatedEvent, ticket: privateBooking };
      });
    } catch (err) {
      if (isQuotaExceededError(err)) {
        tripCircuitBreaker();
      }
      throw err;
    }

    // If the event is already live, automatically add the new franchise owner to the room
    // (works for waiting lobbies AND active Free games so users can pick a Free team and play immediately!)
    if (result.event.status === 'live' && result.event.liveRoomId) {
      try {
        const roomRef = doc(db, 'rooms', result.event.liveRoomId);
        const roomSnap = await getDoc(roomRef);
        if (roomSnap.exists()) {
          const roomData = roomSnap.data() as Room;
          const canJoinLiveRoom =
            roomData.status === 'waiting' ||
            (roomData.status === 'active' && result.event.dealPrice === 0);

          if (canJoinLiveRoom && !roomData.players?.[user.uid]) {
            const purseLakhs = roomData.purseLimit || result.event.purseCrore * 100;
            const nextPlayers = { ...(roomData.players || {}) };
            const nextTeamAssignments = { ...(roomData.teamAssignments || {}) };

            // If an AI bot was holding this IPL franchise in a Free live game, hand control over to the human player
            for (const [existingUid, existingPlayer] of Object.entries(nextPlayers)) {
              if (existingPlayer?.isBot && existingPlayer?.teamCode === teamCode) {
                delete nextPlayers[existingUid];
                delete nextTeamAssignments[existingUid];
              }
            }

            nextPlayers[user.uid] = {
              uid: user.uid,
              displayName: `${teamCode} · ${user.displayName || 'Cricket Owner'}`,
              photoURL:
                user.photoURL ||
                `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(user.uid)}`,
              teamCode,
            };
            nextTeamAssignments[user.uid] = teamCode;

            const patch: Record<string, any> = {
              players: nextPlayers,
              teamAssignments: nextTeamAssignments,
              lastActivityAt: serverTimestamp(),
            };
            if (!roomData.squads?.[teamCode]) {
              patch[`squads.${teamCode}`] = [];
            }
            if (roomData.purses?.[teamCode] === undefined) {
              patch[`purses.${teamCode}`] = purseLakhs;
            }
            await updateDoc(roomRef, patch);
          }
        }
      } catch (err) {
        console.warn('Could not auto-add new franchise owner to live room:', err);
      }
    }

    userBookingsCache.delete(user.uid);
    upsertEventInCache(result.event);
    return result;
  },

  /**
   * Automatic On-Time Auction Starter:
   * When a scheduled event reaches its start time (`Date.now() >= startTimeMs`), the first online
   * ticket holder (or admin) atomically transitions `events/{eventId}` from 'booking_open' -> 'live'
   * and creates the deterministic tournament room so every ticket holder enters the SAME live room!
   * - If only 1 human franchise is booked at start time, automatically fills remaining franchises with AI bots
   *   so the auction ALWAYS starts smoothly on time.
   */
  async autoStartScheduledEventIfDue(
    eventId: string,
    triggerUser: UserProfile,
    options?: { forceReplaceRoom?: boolean; preferredTeamCode?: IplTeamCode; backgroundOnly?: boolean }
  ): Promise<{ event: TournamentEventDoc; room: Room; startedByMe: boolean } | null> {
    if (!triggerUser?.uid) return null;

    const existingPromise = !options?.forceReplaceRoom ? inFlightAutoStarts.get(eventId) : null;
    if (existingPromise) return existingPromise;

    const isAutoMini = isAutoMiniEventId(eventId);
    const autoSlotStart = isAutoMini ? getAutoMiniSlotStartMsFromEventId(eventId) : null;

    const task = (async () => {
      try {
        const eventRef = doc(db, 'events', eventId);
        let initialSnap = await getDoc(eventRef);

        // If the 24/7 auto-mini event doc doesn't exist yet (deleted after finish or fresh slot), create it automatically on user click!
        if (!initialSnap.exists()) {
          if (!isAutoMini || !autoSlotStart || options?.backgroundOnly) return null;
          const teamToClaim: IplTeamCode = options?.preferredTeamCode || 'MI';
          try {
            await this.claimTeamTicket(teamToClaim, triggerUser, 'FREE_ENTRY', eventId);
            initialSnap = await getDoc(eventRef);
          } catch {
            const fallbackRoom = await createInstantAutoMiniFallbackRoom(
              buildAutoMiniEventDoc(autoSlotStart),
              triggerUser,
              teamToClaim
            );
            return {
              event: {
                ...buildAutoMiniEventDoc(autoSlotStart),
                status: 'live' as const,
                liveRoomId: fallbackRoom.roomId,
              },
              room: fallbackRoom,
              startedByMe: true,
            };
          }
          if (!initialSnap.exists()) {
            const fallbackRoom = await createInstantAutoMiniFallbackRoom(
              buildAutoMiniEventDoc(autoSlotStart),
              triggerUser,
              teamToClaim
            );
            return {
              event: {
                ...buildAutoMiniEventDoc(autoSlotStart),
                status: 'live' as const,
                liveRoomId: fallbackRoom.roomId,
              },
              room: fallbackRoom,
              startedByMe: true,
            };
          }
        }

        const initialEvent = normalizeEventDoc(
          initialSnap.data() as Partial<TournamentEventDoc>,
          eventId
        );

        if (isMiniAuctionExpired(initialEvent) && !isAutoMini) {
          void this.cleanupExpiredMiniAuctions([initialEvent]);
          return null;
        }

        // If the event is completed on an auto-mini slot, still let this user play immediately in a fresh room
        if (initialEvent.status === 'completed') {
          if (isAutoMini && !options?.backgroundOnly) {
            const fallbackRoom = await createInstantAutoMiniFallbackRoom(
              initialEvent,
              triggerUser,
              options?.preferredTeamCode
            );
            return {
              event: { ...initialEvent, status: 'live' as const, liveRoomId: fallbackRoom.roomId },
              room: fallbackRoom,
              startedByMe: true,
            };
          }
          return null;
        }

        // If already live, verify the room actually exists and isn't finished; otherwise auto-replace it!
        let needsReplacementRoom = false;
        if (initialEvent.status === 'live' && initialEvent.liveRoomId) {
          const liveRoomSnap = await getDoc(doc(db, 'rooms', initialEvent.liveRoomId));
          const liveRoomData = liveRoomSnap.exists() ? (liveRoomSnap.data() as Room) : null;
          if (liveRoomData && liveRoomData.status !== 'finished') {
            upsertEventInCache(initialEvent);
            return {
              event: initialEvent,
              room: liveRoomData,
              startedByMe: false,
            };
          }
          if (!isAutoMini || options?.backgroundOnly) return null;
          needsReplacementRoom = true;
        }

        if (initialEvent.status !== 'booking_open' && !needsReplacementRoom) return null;

        const startMs = getEventStartTimeMs(initialEvent);
        if (!isAutoMini && (!startMs || Date.now() < startMs)) return null;

        const userIsAdmin = isAdminEmail(triggerUser.email);
        const userTicket = getUserTicketInEvent(initialEvent, triggerUser.uid);
        if (!userTicket && !userIsAdmin && !isAutoMini) {
          return null;
        }

        const roomId = needsReplacementRoom
          ? deriveReplacementRoomId(eventId, initialEvent.auctionType)
          : deriveDeterministicRoomId(eventId, initialEvent.auctionType);
        const roomRef = doc(db, 'rooms', roomId);

        const txResult = await runTransaction(db, async (tx) => {
          const evSnap = await tx.get(eventRef);
          if (!evSnap.exists()) return null;

          const currentEvent = normalizeEventDoc(
            evSnap.data() as Partial<TournamentEventDoc>,
            eventId
          );

          // Another participant may have just started/replaced it milliseconds ago
          if (currentEvent.status === 'live' && currentEvent.liveRoomId && !needsReplacementRoom) {
            const existingRoomSnap = await tx.get(doc(db, 'rooms', currentEvent.liveRoomId));
            if (existingRoomSnap.exists() && (existingRoomSnap.data() as Room).status !== 'finished') {
              return {
                event: currentEvent,
                room: existingRoomSnap.data() as Room,
                startedByMe: false,
              };
            }
            if (!isAutoMini) return null;
          }

          if (currentEvent.status !== 'booking_open' && !(isAutoMini && currentEvent.status === 'live')) {
            return null;
          }

          const seats = currentEvent.seats || {};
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

          if (activeTeamsMap.size === 0 && !userIsAdmin && !isAutoMini) {
            return null;
          }

          const purseLakhs = (currentEvent.purseCrore || MINI_AUCTION_CONFIG.purseCrore) * 100;
          const players: Room['players'] = {};
          const squads: Room['squads'] = {};
          const purses: Room['purses'] = {};
          const teamAssignments: Record<string, IplTeamCode> = {};

          activeTeamsMap.forEach((holders, teamCode) => {
            squads[teamCode] = [];
            purses[teamCode] = purseLakhs;
            holders.forEach((h) => {
              teamAssignments[h.userId] = teamCode;
              players[h.userId] = {
                uid: h.userId,
                displayName: `${teamCode} · ${h.userName}`,
                photoURL:
                  h.photoURL ||
                  `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(h.userId)}`,
                teamCode,
              };
            });
          });

          // Ensure trigger user is always placed in the room on their preferred or first open franchise
          if (!players[triggerUser.uid]) {
            const preferredOpen =
              options?.preferredTeamCode && !squads[options.preferredTeamCode]
                ? IPL_TEAMS.find((t) => t.code === options.preferredTeamCode)
                : null;
            const openTeam = preferredOpen || IPL_TEAMS.find((t) => !squads[t.code]);
            if (openTeam && (activeTeamsMap.size < 2 || isAutoMini || userIsAdmin)) {
              squads[openTeam.code] = [];
              purses[openTeam.code] = purseLakhs;
              teamAssignments[triggerUser.uid] = openTeam.code;
              players[triggerUser.uid] = {
                uid: triggerUser.uid,
                displayName: `${openTeam.code} · ${triggerUser.displayName}`,
                photoURL: triggerUser.photoURL,
                teamCode: openTeam.code,
              };
            } else {
              players[triggerUser.uid] = {
                uid: triggerUser.uid,
                displayName: `Host · ${triggerUser.displayName}`,
                photoURL: triggerUser.photoURL,
              };
            }
          }

          // Auto-fill remaining IPL franchises with AI bots so the auction ALWAYS starts smoothly!
          if (Object.keys(squads).length < 2) {
            const botSuffix = roomId.slice(-4);
            IPL_TEAMS.forEach((team) => {
              if (squads[team.code]) return;
              const botUid = `bot_${team.code}_${botSuffix}`;
              squads[team.code] = [];
              purses[team.code] = purseLakhs;
              teamAssignments[botUid] = team.code;
              players[botUid] = {
                uid: botUid,
                displayName: `${team.code} AI Manager`,
                photoURL: `https://api.dicebear.com/7.x/bottts/svg?seed=${team.code}`,
                teamCode: team.code,
                isBot: true,
              };
            });
          }

          const now = Date.now();
          const tournamentRoom: Room = {
            roomId,
            title: `${currentEvent.title} (${currentEvent.dealPrice === 0 ? 'FREE' : '₹9'})`,
            hostId: triggerUser.uid,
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
            eventId,
            purseLimit: purseLakhs,
            minSquadSize: currentEvent.minSquadSize || MINI_AUCTION_CONFIG.minSquadSize,
            maxSquadSize: currentEvent.maxSquadSize || MINI_AUCTION_CONFIG.maxSquadSize,
            maxOverseas: currentEvent.maxOverseas || MINI_AUCTION_CONFIG.maxOverseas,
            prizeLabel: currentEvent.prizeLabel || MINI_AUCTION_CONFIG.prizeLabel,
            teamAssignments,
          };

          const existingRoomSnap = await tx.get(roomRef);
          const existingRoomData = existingRoomSnap.exists()
            ? (existingRoomSnap.data() as Room)
            : null;
          const finalRoom =
            existingRoomData && existingRoomData.status !== 'finished'
              ? existingRoomData
              : tournamentRoom;

          if (!existingRoomData || existingRoomData.status === 'finished') {
            tx.set(roomRef, tournamentRoom);
          }

          tx.update(eventRef, {
            status: 'live',
            liveRoomId: roomId,
            updatedAt: now,
          });

          const updatedEvent: TournamentEventDoc = {
            ...currentEvent,
            status: 'live',
            liveRoomId: roomId,
            updatedAt: now,
          };

          return {
            event: updatedEvent,
            room: finalRoom,
            startedByMe: !existingRoomData || existingRoomData.status === 'finished',
          };
        });

        if (txResult) {
          upsertEventInCache(txResult.event);
          return txResult;
        }

        if (isAutoMini && autoSlotStart && !options?.backgroundOnly) {
          const fallbackRoom = await createInstantAutoMiniFallbackRoom(
            initialEvent,
            triggerUser,
            options?.preferredTeamCode
          );
          return {
            event: { ...initialEvent, status: 'live' as const, liveRoomId: fallbackRoom.roomId },
            room: fallbackRoom,
            startedByMe: true,
          };
        }
        return null;
      } catch (err) {
        console.warn('Auto-start check skipped/failed:', err);
        if (isAutoMini && autoSlotStart && !options?.backgroundOnly) {
          try {
            const fallbackRoom = await createInstantAutoMiniFallbackRoom(
              buildAutoMiniEventDoc(autoSlotStart),
              triggerUser,
              options?.preferredTeamCode
            );
            return {
              event: {
                ...buildAutoMiniEventDoc(autoSlotStart),
                status: 'live' as const,
                liveRoomId: fallbackRoom.roomId,
              },
              room: fallbackRoom,
              startedByMe: true,
            };
          } catch {
            return null;
          }
        }
        return null;
      } finally {
        inFlightAutoStarts.delete(eventId);
      }
    })();

    if (!options?.forceReplaceRoom) {
      inFlightAutoStarts.set(eventId, task);
    }
    return task;
  },

  /**
   * Fetches all bookings for the Admin Manual Review tab (scoped by eventId when provided).
   */
  async getAllBookingsForAdmin(eventId?: string): Promise<EventTicketSlot[]> {
    if (!eventId) return [];
    const targetEventId = eventId;
    const q = query(
      collection(db, 'eventBookings'),
      where('eventId', '==', targetEventId),
      orderBy('claimedAt', 'desc'),
      limit(100)
    );
    try {
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as EventTicketSlot);
    } catch {
      const fallbackSnap = await getDocs(
        query(collection(db, 'eventBookings'), where('eventId', '==', targetEventId), limit(100))
      );
      return fallbackSnap.docs
        .map((d) => d.data() as EventTicketSlot)
        .sort((a, b) => (b.claimedAt || 0) - (a.claimedAt || 0));
    }
  },

  /**
   * Fetches the current user's own booking history (cached 10 minutes + deduplicated to save reads).
   */
  async getUserBookings(uid: string, forceRefresh = false): Promise<EventTicketSlot[]> {
    if (!uid) return [];
    const now = Date.now();
    const cached = userBookingsCache.get(uid);
    if (!forceRefresh && cached && now - cached.fetchedAt < USER_BOOKINGS_CACHE_TTL_MS) {
      return cached.data;
    }

    if (!forceRefresh && inFlightUserBookings.has(uid)) {
      return inFlightUserBookings.get(uid)!;
    }

    const fetchPromise = (async () => {
      try {
        const snap = await getDocs(
          query(collection(db, 'eventBookings'), where('userId', '==', uid), limit(10))
        );
        const list = snap.docs
          .map((d) => d.data() as EventTicketSlot)
          .sort((a, b) => (b.claimedAt || 0) - (a.claimedAt || 0));
        userBookingsCache.set(uid, { data: list, fetchedAt: Date.now() });
        return list;
      } catch {
        return cached?.data || [];
      } finally {
        inFlightUserBookings.delete(uid);
      }
    })();

    inFlightUserBookings.set(uid, fetchPromise);
    return fetchPromise;
  },

  /**
   * Admin-only review action (Approve payment or Reject & immediately release the seat).
   */
  async reviewBooking(
    booking: EventTicketSlot,
    decision: 'approved' | 'rejected',
    rejectionReason?: string
  ): Promise<TournamentEventDoc> {
    const targetEventId = booking.eventId || MINI_AUCTION_CONFIG.eventId;
    const eventRef = doc(db, 'events', targetEventId);
    const bookingRef = doc(db, 'eventBookings', booking.bookingId);
    const seatKey = `${booking.teamCode}_${booking.slotNumber}`;

    const updatedEvent = await runTransaction(db, async (tx) => {
      const snap = await tx.get(eventRef);
      const currentEvent: TournamentEventDoc = snap.exists()
        ? normalizeEventDoc(snap.data() as Partial<TournamentEventDoc>, targetEventId)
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
        eventId: targetEventId,
        status: decision,
        reviewedAt,
        rejectionReason: decision === 'rejected' ? (rejectionReason || 'UPI payment not received') : '',
      };

      const nextSeats = { ...currentEvent.seats };
      const currentSeat = nextSeats[seatKey];

      if (decision === 'approved') {
        nextSeats[seatKey] = updatedPublicSeat;
      } else {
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
          eventId: targetEventId,
          amountPaid: booking.amountPaid ?? currentEvent.dealPrice,
        },
        { merge: true }
      );

      return nextEvent;
    });

    upsertEventInCache(updatedEvent);
    return updatedEvent;
  },

  /**
   * Admin-only launch control for ANY scheduled or default event.
   * - Includes all booked franchises.
   * - If fillUnbookedWithBots is true (or < 2 booked teams), automatically fills remaining franchises with AI bots
   *   so the admin can launch ANYTIME without ever being blocked!
   */
  async launchMiniAuctionRoom(
    adminUser: UserProfile,
    eventId: string = MINI_AUCTION_CONFIG.eventId,
    options?: { fillUnbookedWithBots?: boolean; startAsWaitingLobby?: boolean }
  ): Promise<{ event: TournamentEventDoc; room: Room }> {
    const eventDoc = await this.getMiniAuctionEvent(true, eventId);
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

    const fillWithBots = Boolean(options?.fillUnbookedWithBots);
    const startAsWaitingLobby = Boolean(options?.startAsWaitingLobby);

    if (activeTeamsMap.size < 2 && !fillWithBots && !startAsWaitingLobby) {
      throw new Error(
        'Need at least 2 booked teams to launch—or enable "Fill Unbooked with Bots" / "Open Live Lobby" to launch anytime!'
      );
    }

    const roomId =
      eventId === MINI_AUCTION_CONFIG.eventId
        ? MINI_AUCTION_CONFIG.liveRoomCode
        : generateTournamentRoomCode(eventDoc.auctionType === 'mega' ? 'mega' : 'mini');
    const purseLakhs = (eventDoc.purseCrore || MINI_AUCTION_CONFIG.purseCrore) * 100;
    const shortRand = Math.random().toString(36).substring(2, 6);

    const players: Room['players'] = {};
    const squads: Room['squads'] = {};
    const purses: Room['purses'] = {};
    const teamAssignments: Record<string, IplTeamCode> = {};

    activeTeamsMap.forEach((holders, teamCode) => {
      squads[teamCode] = [];
      purses[teamCode] = purseLakhs;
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

    // Ensure admin can always host/participate cleanly
    if (!players[adminUser.uid]) {
      const openTeam = IPL_TEAMS.find((t) => !activeTeamsMap.has(t.code));
      if (fillWithBots && openTeam) {
        squads[openTeam.code] = [];
        purses[openTeam.code] = purseLakhs;
        teamAssignments[adminUser.uid] = openTeam.code;
        players[adminUser.uid] = {
          uid: adminUser.uid,
          displayName: `${openTeam.code} · ${adminUser.displayName}`,
          photoURL: adminUser.photoURL,
          teamCode: openTeam.code,
        };
        activeTeamsMap.set(openTeam.code, []);
      } else {
        players[adminUser.uid] = {
          uid: adminUser.uid,
          displayName: `Host · ${adminUser.displayName}`,
          photoURL: adminUser.photoURL,
        };
      }
    }

    if (fillWithBots) {
      IPL_TEAMS.forEach((team) => {
        if (squads[team.code]) return;
        const botUid = `bot_${team.code}_${shortRand}`;
        squads[team.code] = [];
        purses[team.code] = purseLakhs;
        teamAssignments[botUid] = team.code;
        players[botUid] = {
          uid: botUid,
          displayName: `${team.code} AI Manager`,
          photoURL: `https://api.dicebear.com/7.x/bottts/svg?seed=${team.code}`,
          teamCode: team.code,
          isBot: true,
        };
      });
    }

    const tournamentRoom: Room = {
      roomId,
      title: `${eventDoc.title} (${eventDoc.dealPrice === 0 ? 'FREE' : '₹9'})`,
      hostId: adminUser.uid,
      playersCount: Math.max(Object.keys(players).length, MINI_AUCTION_CONFIG.maxTotalUsers),
      revealTimer: 15,
      isPublic: false,
      status: startAsWaitingLobby ? 'waiting' : 'active',
      players,
      squads,
      purses,
      auctionedPlayerIds: [],
      skipVotes: [],
      createdAt: serverTimestamp(),
      lastActivityAt: serverTimestamp(),
      isTournament: true,
      eventId,
      purseLimit: purseLakhs,
      minSquadSize: eventDoc.minSquadSize || MINI_AUCTION_CONFIG.minSquadSize,
      maxSquadSize: eventDoc.maxSquadSize || MINI_AUCTION_CONFIG.maxSquadSize,
      maxOverseas: eventDoc.maxOverseas || MINI_AUCTION_CONFIG.maxOverseas,
      prizeLabel: eventDoc.prizeLabel || MINI_AUCTION_CONFIG.prizeLabel,
      teamAssignments,
    };

    await setDoc(doc(db, 'rooms', roomId), tournamentRoom);

    const updatedEvent: TournamentEventDoc = {
      ...eventDoc,
      status: 'live',
      liveRoomId: roomId,
      isPinned: true,
      updatedAt: Date.now(),
    };
    await setDoc(doc(db, 'events', eventId), updatedEvent);
    upsertEventInCache(updatedEvent);

    return { event: updatedEvent, room: tournamentRoom };
  },

  /**
   * Admin-only helper to update an event status.
   */
  async setEventStatus(
    status: TournamentEventDoc['status'],
    eventId: string = MINI_AUCTION_CONFIG.eventId
  ): Promise<TournamentEventDoc> {
    const current = await this.getMiniAuctionEvent(true, eventId);
    const updated: TournamentEventDoc = {
      ...current,
      status,
      liveRoomId: status === 'booking_open' ? null : current.liveRoomId,
      updatedAt: Date.now(),
    };
    await setDoc(doc(db, 'events', eventId), updated);
    upsertEventInCache(updated);
    return updated;
  },

  /**
   * Admin-only abandon control: terminates/deletes any active live tournament room
   * and resets the event cleanly back to booking_open.
   */
  async abandonLiveTournament(
    eventId: string = MINI_AUCTION_CONFIG.eventId
  ): Promise<TournamentEventDoc> {
    const current = await this.getMiniAuctionEvent(true, eventId);
    const activeRoomId =
      current.liveRoomId ||
      (eventId === MINI_AUCTION_CONFIG.eventId ? MINI_AUCTION_CONFIG.liveRoomCode : null);

    if (activeRoomId) {
      try {
        await deleteDoc(doc(db, 'rooms', activeRoomId));
      } catch {
        // Room might already be removed or never created
      }
    }

    const updated: TournamentEventDoc = {
      ...current,
      status: 'booking_open',
      liveRoomId: null,
      updatedAt: Date.now(),
    };
    await setDoc(doc(db, 'events', eventId), updated);
    upsertEventInCache(updated);
    return updated;
  },

  /**
   * Admin Solo 10-Team Testing Mode (You + 9 IPL Franchise Bots).
   * Runs 100% locally in-memory (zero Firestore quota impact, never alters real user tickets).
   */
  launchSoloBotTournamentTest(
    adminUser: UserProfile,
    mode: 'mini' | 'mega',
    userTeamCode: IplTeamCode = 'RCB'
  ): Room {
    const shortRand = Math.random().toString(36).substring(2, 6).toUpperCase();
    const roomId = `solo_${mode}_${shortRand}`;
    const purseLakhs = MINI_AUCTION_CONFIG.purseLakhs; // ₹125 Cr

    const players: Room['players'] = {};
    const squads: Room['squads'] = {};
    const purses: Room['purses'] = {};
    const teamAssignments: Record<string, IplTeamCode> = {};

    squads[userTeamCode] = [];
    purses[userTeamCode] = purseLakhs;
    teamAssignments[adminUser.uid] = userTeamCode;
    players[adminUser.uid] = {
      uid: adminUser.uid,
      displayName: `${userTeamCode} · ${adminUser.displayName}`,
      photoURL: adminUser.photoURL,
      teamCode: userTeamCode,
      isBot: false,
    };

    IPL_TEAMS.forEach((team) => {
      if (team.code === userTeamCode) return;
      const botUid = `bot_${team.code}_${shortRand}`;
      squads[team.code] = [];
      purses[team.code] = purseLakhs;
      teamAssignments[botUid] = team.code;
      players[botUid] = {
        uid: botUid,
        displayName: `${team.code} AI Manager`,
        photoURL: `https://api.dicebear.com/7.x/bottts/svg?seed=${team.code}`,
        teamCode: team.code,
        isBot: true,
      };
    });

    const testRoom: Room = {
      roomId,
      title:
        mode === 'mega'
          ? 'IPL Mega Auction 2026 (Solo Test vs 9 Bots)'
          : 'IPL Mini Auction 2026 (Solo Test vs 9 Bots)',
      hostId: adminUser.uid,
      playersCount: 10,
      revealTimer: 12,
      isPublic: false,
      status: 'active',
      players,
      squads,
      purses,
      auctionedPlayerIds: [],
      skipVotes: [],
      createdAt: Date.now(),
      lastActivityAt: Date.now(),
      isTournament: true,
      eventId: mode === 'mega' ? 'ipl-mega-auction-test' : MINI_AUCTION_CONFIG.eventId,
      purseLimit: purseLakhs,
      minSquadSize: MINI_AUCTION_CONFIG.minSquadSize,
      maxSquadSize: MINI_AUCTION_CONFIG.maxSquadSize,
      maxOverseas: MINI_AUCTION_CONFIG.maxOverseas,
      prizeLabel: mode === 'mega' ? 'Grand Trophy (Test)' : MINI_AUCTION_CONFIG.prizeLabel,
      teamAssignments,
    };

    return dbService.registerLocalRoom(testRoom);
  },
};
