import { db, auth, runTransaction, increment, arrayUnion } from '../firebase';
import { 
  doc, getDoc, setDoc, collection, query, where, onSnapshot, addDoc, updateDoc, deleteDoc, getDocs, serverTimestamp, getCountFromServer, orderBy, limit, limitToLast, Timestamp
} from 'firebase/firestore';
import { UserProfile, Room, Player, Message, BuyAchievement } from '../types';
import { getNextBidAmount } from '../lib/auctionUtils';

const devLog = (...args: unknown[]) => {
  if (import.meta.env.DEV) {
    console.log(...args);
  }
};

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errStr = error instanceof Error ? error.message : String(error);
  const errInfo: FirestoreErrorInfo = {
    error: errStr,
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData.map(provider => ({
        providerId: provider.providerId,
        displayName: provider.displayName,
        email: provider.email,
        photoUrl: provider.photoURL
      })) || []
    },
    operationType,
    path
  }
  if (errStr.includes('Quota') || errStr.includes('RESOURCE_EXHAUSTED')) {
    tripCircuitBreaker();
  } else {
    console.error('Firestore Error: ', JSON.stringify(errInfo));
  }
  throw new Error(JSON.stringify(errInfo));
}

// -------------------------------------------------------------
// CACHING & IN-FLIGHT PROMISE DEDUPLICATION (Saves 95%+ of reads)
// -------------------------------------------------------------
const profileCache = new Map<string, { data: UserProfile; timestamp: number }>();
const inFlightProfiles = new Map<string, Promise<UserProfile | null>>();
const LOCAL_PROFILE_KEY = 'cricket_profile_';
const LOCAL_RANK_KEY = 'cricket_rank_';

let cachedLeaderboard: UserProfile[] | null = null;
let lastLeaderboardFetch = 0;
let inFlightLeaderboard: Promise<UserProfile[]> | null = null;

let cachedPublicRooms: Room[] | null = null;
let lastPublicRoomsFetch = 0;
let inFlightPublicRooms: Promise<Room[]> | null = null;

const roomDocCache = new Map<string, { data: Room; timestamp: number }>();
const rankCache = new Map<string, { rank: number; winnings: number; timestamp: number }>();

// Batched user profile write buffer: collapses 20-30 per-player buys into 1 single Firestore write!
const pendingUserWrites = new Map<
  string,
  {
    winningsDelta: number;
    bestBuy?: BuyAchievement;
    mostExpensiveBuy?: BuyAchievement;
    timerId?: ReturnType<typeof setTimeout>;
  }
>();

// -------------------------------------------------------------
// INACTIVE ROOM CLEANUP HELPERS (Auto-delete after 1 hour)
// -------------------------------------------------------------
export const INACTIVE_ROOM_TTL_MS = 60 * 60 * 1000; // 1 hour
const INACTIVE_CLEANUP_INTERVAL_MS = 6 * 60 * 60 * 1000; // Run cloud sweep at most once per 6 hrs (admin only)
const INACTIVE_CLEANUP_STORAGE_KEY = 'ipl_last_inactive_rooms_cleanup';
let inFlightInactiveCleanup: Promise<number> | null = null;

function getTimestampMillis(val: any): number {
  if (!val) return 0;
  if (typeof val === 'number') return val;
  if (typeof val.toMillis === 'function') return val.toMillis();
  if (typeof val.seconds === 'number') return val.seconds * 1000;
  if (val instanceof Date) return val.getTime();
  if (typeof val === 'string') {
    const parsed = Date.parse(val);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}

export function getRoomLastActivityMs(room: Partial<Room> | null | undefined): number {
  if (!room) return 0;
  const activityMs = getTimestampMillis(room.lastActivityAt);
  if (activityMs > 0) return activityMs;
  return getTimestampMillis(room.createdAt);
}

export function isRoomInactive(room: Partial<Room> | null | undefined, now = Date.now()): boolean {
  if (!room) return false;
  // Never auto-purge official tournament rooms while active
  if (room.isTournament && room.status !== 'finished') return false;
  const lastActiveMs = getRoomLastActivityMs(room);
  if (lastActiveMs <= 0) return false;
  return now - lastActiveMs >= INACTIVE_ROOM_TTL_MS;
}

// -------------------------------------------------------------
// CIRCUIT BREAKER: Stops runaway reads and endless reconnection storms
// If Firestore quota is hit, gracefully switch to 100% offline-safe mode
// -------------------------------------------------------------
const CIRCUIT_BREAKER_KEY = 'ipl_fs_circuit_breaker_active';
const CIRCUIT_BREAKER_TIMESTAMP = 'ipl_fs_circuit_breaker_time';

export function isCircuitBreakerActive(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const active = sessionStorage.getItem(CIRCUIT_BREAKER_KEY);
    if (!active) return false;
    const time = parseInt(sessionStorage.getItem(CIRCUIT_BREAKER_TIMESTAMP) || '0', 10);
    // Auto-reset after 1 hour to test if quota has reset
    if (Date.now() - time > 60 * 60 * 1000) {
      sessionStorage.removeItem(CIRCUIT_BREAKER_KEY);
      sessionStorage.removeItem(CIRCUIT_BREAKER_TIMESTAMP);
      return false;
    }
    return true;
  } catch (e) {
    return false;
  }
}

export function tripCircuitBreaker(): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(CIRCUIT_BREAKER_KEY, 'true');
    sessionStorage.setItem(CIRCUIT_BREAKER_TIMESTAMP, Date.now().toString());
    console.warn('⚠️ [Circuit Breaker Tripped] Firestore read quota hit or exhausted. Diverting all operations to zero-read offline engine.');
  } catch (e) {}
}

// -------------------------------------------------------------
// 100% ZERO-FIRESTORE IN-MEMORY ENGINE FOR SOLO & BOT MATCHES
// Eliminates thousands of reads & writes effortlessly!
// -------------------------------------------------------------
const localRooms = new Map<string, Room>();
const localRoomListeners = new Map<string, Set<(room: Room | null) => void>>();
const localRoomMessages = new Map<string, Message[]>();
const localMessageListeners = new Map<string, Set<(msgs: Message[]) => void>>();
const LOCAL_ROOM_STORAGE_KEY = 'ipl_solo_room_data_';

function isLocalRoom(roomId: string | undefined): boolean {
  if (!roomId) return false;
  if (roomId.startsWith('solo_') || roomId.startsWith('local_')) return true;
  if (localRooms.has(roomId)) return true;
  if (isCircuitBreakerActive()) return true;
  if (typeof window !== 'undefined') {
    try {
      if (sessionStorage.getItem(LOCAL_ROOM_STORAGE_KEY + roomId) || localStorage.getItem(LOCAL_ROOM_STORAGE_KEY + roomId)) {
        return true;
      }
    } catch (e) {}
  }
  return false;
}

function getLocalRoom(roomId: string): Room | null {
  let r = localRooms.get(roomId);
  if (!r && typeof window !== 'undefined') {
    try {
      const stored = sessionStorage.getItem(LOCAL_ROOM_STORAGE_KEY + roomId) || localStorage.getItem(LOCAL_ROOM_STORAGE_KEY + roomId);
      if (stored) {
        r = JSON.parse(stored);
        if (r) localRooms.set(roomId, r);
      }
    } catch (e) {}
  }
  return r || null;
}

function saveLocalRoom(roomId: string, r: Room | null) {
  if (r) {
    localRooms.set(roomId, r);
    if (typeof window !== 'undefined') {
      try {
        sessionStorage.setItem(LOCAL_ROOM_STORAGE_KEY + roomId, JSON.stringify(r));
      } catch (e) {}
    }
  } else {
    localRooms.delete(roomId);
    if (typeof window !== 'undefined') {
      try {
        sessionStorage.removeItem(LOCAL_ROOM_STORAGE_KEY + roomId);
        localStorage.removeItem(LOCAL_ROOM_STORAGE_KEY + roomId);
      } catch (e) {}
    }
  }
}

function notifyLocalRoom(roomId: string) {
  const r = getLocalRoom(roomId);
  const listeners = localRoomListeners.get(roomId);
  if (listeners) {
    listeners.forEach(cb => {
      try {
        cb(r ? JSON.parse(JSON.stringify(r)) : null);
      } catch (err) {
        console.error("Local room listener error:", err);
      }
    });
  }
}

function notifyLocalMessages(roomId: string) {
  const msgs = localRoomMessages.get(roomId) || [];
  const listeners = localMessageListeners.get(roomId);
  if (listeners) {
    listeners.forEach(cb => {
      try { cb([...msgs]); } catch (e) {}
    });
  }
}

function discardLocalRoom(roomId: string) {
  saveLocalRoom(roomId, null);
  notifyLocalRoom(roomId);
  localRoomListeners.delete(roomId);
  localRoomMessages.delete(roomId);
  localMessageListeners.delete(roomId);
}

export const dbService = {
  // Register a brand-new 100% local in-memory room (e.g. Solo 10-Team IPL Bot Test)
  registerLocalRoom(room: Room): Room {
    saveLocalRoom(room.roomId, room);
    notifyLocalRoom(room.roomId);
    return room;
  },

  // Promote room to 100% local in-memory (Zero reads / writes for games with only bots)
  makeRoomLocal(roomId: string): Room | null {
    let r = localRooms.get(roomId) || roomDocCache.get(roomId)?.data;
    if (!r && typeof window !== 'undefined') {
      try {
        const stored = sessionStorage.getItem(LOCAL_ROOM_STORAGE_KEY + roomId);
        if (stored) r = JSON.parse(stored);
      } catch (e) {}
    }
    if (r) {
      r.status = 'active';
      r.lastActivityAt = Date.now();
      saveLocalRoom(roomId, r);
      if (cachedPublicRooms) {
        cachedPublicRooms = cachedPublicRooms.filter(pr => pr.roomId !== roomId);
      }
      // Clean up Firestore doc in background to avoid leftover waiting rooms
      if (!roomId.startsWith('solo_') && !roomId.startsWith('local_')) {
        updateDoc(doc(db, 'rooms', roomId), { status: 'finished' }).catch(() => {});
      }
      notifyLocalRoom(roomId);
      return r;
    }
    return null;
  },

  // User Profile
  async getUserProfile(uid: string): Promise<UserProfile | null> {
    const now = Date.now();
    const cached = profileCache.get(uid);
    if (cached && (now - cached.timestamp < 30 * 60 * 1000)) {
      return cached.data;
    }

    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem(LOCAL_PROFILE_KEY + uid);
        if (stored) {
          const parsed = JSON.parse(stored);
          if (now - parsed.timestamp < 24 * 60 * 60 * 1000) {
            profileCache.set(uid, { data: parsed.data, timestamp: parsed.timestamp });
            return parsed.data;
          }
        }
      } catch (e) {}
    }

    if (isCircuitBreakerActive()) {
      if (cached) return cached.data;
      return null;
    }

    if (inFlightProfiles.has(uid)) {
      return inFlightProfiles.get(uid)!;
    }

    const fetchPromise = (async () => {
      try {
        devLog(`🔥 FIRESTORE READ TRIGGERED: [getUserProfile] for UID: ${uid}`);
        const docRef = doc(db, 'users', uid);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          const profile = docSnap.data() as UserProfile;
          profileCache.set(uid, { data: profile, timestamp: Date.now() });
          if (typeof window !== 'undefined') {
            try {
              localStorage.setItem(LOCAL_PROFILE_KEY + uid, JSON.stringify({ data: profile, timestamp: Date.now() }));
            } catch (e) {}
          }
          return profile;
        }
        return null;
      } catch (error: any) {
        const msg = String(error?.message || error);
        if (msg.includes('Quota') || msg.includes('RESOURCE_EXHAUSTED')) {
          tripCircuitBreaker();
        }
        if (typeof window !== 'undefined') {
          try {
            const stored = localStorage.getItem(LOCAL_PROFILE_KEY + uid);
            if (stored) {
              const parsed = JSON.parse(stored);
              return parsed.data as UserProfile;
            }
          } catch (e) {}
        }
        return null;
      } finally {
        inFlightProfiles.delete(uid);
      }
    })();

    inFlightProfiles.set(uid, fetchPromise);
    return fetchPromise;
  },

  async createUserProfile(profile: UserProfile): Promise<void> {
    try {
      profileCache.set(profile.uid, { data: profile, timestamp: Date.now() });
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(LOCAL_PROFILE_KEY + profile.uid, JSON.stringify({ data: profile, timestamp: Date.now() }));
        } catch (e) {}
      }
      if (isCircuitBreakerActive()) return;

      await setDoc(doc(db, 'users', profile.uid), {
        ...profile,
        totalWinnings: profile.totalWinnings || 0,
        createdAt: serverTimestamp()
      });
    } catch (error: any) {
      const msg = String(error?.message || error);
      if (msg.includes('Quota') || msg.includes('RESOURCE_EXHAUSTED')) {
        tripCircuitBreaker();
        return;
      }
      console.warn("Create user profile warning:", error);
    }
  },

  async flushPendingUserWrites(uid?: string): Promise<void> {
    const targetUids = uid ? [uid] : Array.from(pendingUserWrites.keys());
    for (const id of targetUids) {
      const entry = pendingUserWrites.get(id);
      if (!entry) continue;
      if (entry.timerId) {
        clearTimeout(entry.timerId);
      }
      pendingUserWrites.delete(id);

      const hasWinnings = entry.winningsDelta > 0;
      const hasBest = Boolean(entry.bestBuy);
      const hasExpensive = Boolean(entry.mostExpensiveBuy);
      if (!hasWinnings && !hasBest && !hasExpensive) continue;
      if (isCircuitBreakerActive()) continue;

      const payload: Record<string, any> = {};
      if (hasWinnings) payload.totalWinnings = increment(entry.winningsDelta);
      if (entry.bestBuy) payload.bestBuy = entry.bestBuy;
      if (entry.mostExpensiveBuy) payload.mostExpensiveBuy = entry.mostExpensiveBuy;

      try {
        await updateDoc(doc(db, 'users', id), payload);
      } catch (error: any) {
        const msg = String(error?.message || error);
        if (msg.includes('Quota') || msg.includes('RESOURCE_EXHAUSTED')) {
          tripCircuitBreaker();
        } else {
          console.warn('Batched user stats flush warning:', error);
        }
      }
    }
  },

  async updateUserWinnings(uid: string, score: number): Promise<void> {
    if (!uid || !score) return;
    try {
      const cached = profileCache.get(uid);
      if (cached) {
        cached.data.totalWinnings = (cached.data.totalWinnings || 0) + score;
        cached.timestamp = Date.now();
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem(LOCAL_PROFILE_KEY + uid, JSON.stringify({ data: cached.data, timestamp: Date.now() }));
          } catch (e) {}
        }
      }
      if (isCircuitBreakerActive()) return;

      // Batch winnings in memory and flush once every 45s or on match finish/exit (saves 95% of user writes!)
      const existing = pendingUserWrites.get(uid) || { winningsDelta: 0 };
      existing.winningsDelta += score;
      if (existing.timerId) clearTimeout(existing.timerId);
      existing.timerId = setTimeout(() => {
        this.flushPendingUserWrites(uid).catch(() => {});
      }, 45000);
      pendingUserWrites.set(uid, existing);
    } catch (error: any) {
      console.warn("Update user winnings warning:", error);
    }
  },

  async updateProfile(uid: string, data: { displayName?: string, photoURL?: string }): Promise<void> {
    try {
      const cached = profileCache.get(uid);
      if (cached) {
        if (data.displayName) cached.data.displayName = data.displayName;
        if (data.photoURL) cached.data.photoURL = data.photoURL;
        cached.timestamp = Date.now();
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem(LOCAL_PROFILE_KEY + uid, JSON.stringify({ data: cached.data, timestamp: Date.now() }));
          } catch (e) {}
        }
      }
      await updateDoc(doc(db, 'users', uid), data);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
    }
  },

  async recordUserBuyAchievement(
    uid: string,
    player: Player,
    priceLakhs: number
  ): Promise<{ bestBuy?: BuyAchievement; mostExpensiveBuy?: BuyAchievement } | null> {
    if (!uid || !player || priceLakhs <= 0) return null;
    try {
      let currentProfile: UserProfile | null = profileCache.get(uid)?.data || null;
      if (!currentProfile && typeof window !== 'undefined') {
        try {
          const raw = localStorage.getItem(LOCAL_PROFILE_KEY + uid);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed?.data) currentProfile = parsed.data as UserProfile;
          }
        } catch {}
      }

      const priceCrore = Math.max(priceLakhs / 100, 0.25);
      const valueRatio = Number(((player.auctionScore || 75) / priceCrore).toFixed(2));
      const candidate: BuyAchievement = {
        playerId: player.playerId,
        playerName: player.name,
        role: player.role,
        team: player.team,
        photoUrl: player.photoUrl || '',
        priceLakhs,
        auctionScore: player.auctionScore || 75,
        valueRatio,
        achievedAt: Date.now(),
      };

      const prevBest = currentProfile?.bestBuy;
      const prevExpensive = currentProfile?.mostExpensiveBuy;

      const isNewBest =
        !prevBest ||
        candidate.valueRatio > (prevBest.valueRatio || 0) ||
        (candidate.valueRatio === prevBest.valueRatio && candidate.auctionScore > prevBest.auctionScore);

      const isNewMostExpensive =
        !prevExpensive || candidate.priceLakhs > (prevExpensive.priceLakhs || 0);

      if (!isNewBest && !isNewMostExpensive) {
        return null;
      }

      const patch: { bestBuy?: BuyAchievement; mostExpensiveBuy?: BuyAchievement } = {};
      if (isNewBest) patch.bestBuy = candidate;
      if (isNewMostExpensive) patch.mostExpensiveBuy = candidate;

      if (currentProfile) {
        const updatedProfile: UserProfile = {
          ...currentProfile,
          ...(patch.bestBuy ? { bestBuy: patch.bestBuy } : {}),
          ...(patch.mostExpensiveBuy ? { mostExpensiveBuy: patch.mostExpensiveBuy } : {}),
        };
        profileCache.set(uid, { data: updatedProfile, timestamp: Date.now() });
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem(
              LOCAL_PROFILE_KEY + uid,
              JSON.stringify({ data: updatedProfile, timestamp: Date.now() })
            );
          } catch {}
        }
      }

      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('auctionpitch:profile-achievements-updated', {
            detail: { uid, ...patch },
          })
        );
      }

      // Coalesce with winnings buffer so rapid record-breaking buys merge into 1 single write!
      if (!isCircuitBreakerActive()) {
        const existing = pendingUserWrites.get(uid) || { winningsDelta: 0 };
        if (patch.bestBuy) existing.bestBuy = patch.bestBuy;
        if (patch.mostExpensiveBuy) existing.mostExpensiveBuy = patch.mostExpensiveBuy;
        if (existing.timerId) clearTimeout(existing.timerId);
        existing.timerId = setTimeout(() => {
          this.flushPendingUserWrites(uid).catch(() => {});
        }, 30000);
        pendingUserWrites.set(uid, existing);
      }

      return patch;
    } catch (err) {
      console.warn('recordUserBuyAchievement warning:', err);
      return null;
    }
  },

  async isUsernameUnique(username: string, currentUid: string): Promise<boolean> {
    try {
      devLog(`🔥 FIRESTORE READ TRIGGERED: [isUsernameUnique] checking: "${username}"`);
      const q = query(collection(db, 'users'), where('displayName', '==', username), limit(2));
      const querySnapshot = await getDocs(q);
      if (querySnapshot.empty) return true;
      return querySnapshot.docs.every(d => d.id === currentUid);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'users');
      return false;
    }
  },

  async getLeaderboard(forceRefresh = false): Promise<UserProfile[]> {
    const now = Date.now();
    // Cache for 30 minutes to preserve quota unless explicitly requested after cooldown
    if (!forceRefresh && cachedLeaderboard && now - lastLeaderboardFetch < 30 * 60 * 1000) {
      return cachedLeaderboard;
    }

    if (!forceRefresh && typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('ipl_leaderboard_cache');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (now - parsed.timestamp < 60 * 60 * 1000) {
            cachedLeaderboard = parsed.data;
            lastLeaderboardFetch = parsed.timestamp;
            return parsed.data;
          }
        }
      } catch (e) {}
    }

    if (isCircuitBreakerActive()) {
      return cachedLeaderboard || [];
    }

    if (inFlightLeaderboard) {
      return inFlightLeaderboard;
    }

    inFlightLeaderboard = (async () => {
      try {
        devLog("🔥 FIRESTORE READ TRIGGERED: [getLeaderboard] querying top 20 users");
        const q = query(
          collection(db, 'users'),
          orderBy('totalWinnings', 'desc'),
          limit(20) // Strictly top 20 to protect Firestore quota
        );
        const querySnapshot = await getDocs(q);
        const results = querySnapshot.docs
          .map(d => d.data() as UserProfile)
          .filter(u => u.role !== 'guest')
          .slice(0, 20);
          
        cachedLeaderboard = results;
        lastLeaderboardFetch = Date.now();
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem('ipl_leaderboard_cache', JSON.stringify({ data: results, timestamp: Date.now() }));
          } catch (e) {}
        }
        return results;
      } catch (error: any) {
        const msg = String(error?.message || error);
        if (msg.includes('Quota') || msg.includes('RESOURCE_EXHAUSTED')) {
          tripCircuitBreaker();
        }
        return cachedLeaderboard || [];
      } finally {
        inFlightLeaderboard = null;
      }
    })();

    return inFlightLeaderboard;
  },

  async getUserRank(uid: string, totalWinnings: number): Promise<number | null> {
    // 1. If user has 0 winnings, no need to query Firestore aggregation (saves 1 read per new user)
    if (!totalWinnings || totalWinnings <= 0) {
      return null;
    }

    // 2. Check if user is already inside the cached top 20 leaderboard (ZERO Firestore reads)
    if (cachedLeaderboard && cachedLeaderboard.length > 0) {
      const idx = cachedLeaderboard.findIndex(u => u.uid === uid);
      if (idx !== -1) {
        return idx + 1;
      }
    }

    const now = Date.now();
    const cached = rankCache.get(uid);
    if (cached && now - cached.timestamp < 60 * 60 * 1000 && cached.winnings === totalWinnings) {
      return cached.rank;
    }

    // Check localStorage cache (24 hours TTL)
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem(LOCAL_RANK_KEY + uid);
        if (stored) {
          const parsed = JSON.parse(stored);
          if (now - parsed.timestamp < 24 * 60 * 60 * 1000 && parsed.winnings === totalWinnings) {
            rankCache.set(uid, parsed);
            return parsed.rank;
          }
        }
      } catch (e) {}
    }

    if (isCircuitBreakerActive()) {
      return cached ? cached.rank : null;
    }

    try {
      devLog(`🔥 FIRESTORE READ TRIGGERED: [getUserRank] count query for UID: ${uid}`);
      const q = query(
        collection(db, 'users'),
        where('totalWinnings', '>', totalWinnings)
      );
      const snapshot = await getCountFromServer(q);
      const rank = snapshot.data().count + 1;
      const rankObj = { rank, winnings: totalWinnings, timestamp: now };
      rankCache.set(uid, rankObj);
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(LOCAL_RANK_KEY + uid, JSON.stringify(rankObj));
        } catch (e) {}
      }
      return rank;
    } catch (error: any) {
      const msg = String(error?.message || error);
      if (msg.includes('Quota') || msg.includes('RESOURCE_EXHAUSTED')) {
        tripCircuitBreaker();
      }
      return cached ? cached.rank : null;
    }
  },

  // Players
  async getAllPlayers(): Promise<Player[]> {
    return [];
  },

  async terminateRoom(roomId: string): Promise<void> {
    if (isLocalRoom(roomId)) {
      const r = getLocalRoom(roomId);
      if (r) {
        r.status = 'finished';
        r.currentPlayerId = null;
        r.currentBidderId = null;
        r.currentBidAmount = 0;
        r.timerEnd = null;
        r.skipVotes = [];
        r.lastActivityAt = Date.now();
        saveLocalRoom(roomId, r);
        notifyLocalRoom(roomId);
      }
      return;
    }
    try {
      roomDocCache.delete(roomId);
      if (cachedPublicRooms) {
        cachedPublicRooms = cachedPublicRooms.filter(r => r.roomId !== roomId);
      }
      await updateDoc(doc(db, 'rooms', roomId), {
        status: 'finished',
        currentPlayerId: null,
        currentBidderId: null,
        currentBidAmount: 0,
        timerEnd: null,
        skipVotes: [],
        lastActivityAt: serverTimestamp()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
    }
  },

  async voteToTerminate(roomId: string, userId: string): Promise<void> {
    if (isLocalRoom(roomId)) {
      await this.terminateRoom(roomId);
      return;
    }
    try {
      const roomRef = doc(db, 'rooms', roomId);
      await updateDoc(roomRef, {
        terminateVotes: arrayUnion(userId),
        lastActivityAt: serverTimestamp()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}/terminate`);
    }
  },

  async voteToSkip(roomId: string, userId: string): Promise<void> {
    if (isLocalRoom(roomId)) {
      const r = getLocalRoom(roomId);
      if (r) {
        if (!r.skipVotes) r.skipVotes = [];
        if (!r.skipVotes.includes(userId)) r.skipVotes.push(userId);
        r.lastActivityAt = Date.now();
        saveLocalRoom(roomId, r);
        notifyLocalRoom(roomId);
      }
      return;
    }
    try {
      const roomRef = doc(db, 'rooms', roomId);
      await updateDoc(roomRef, {
        skipVotes: arrayUnion(userId),
        lastActivityAt: serverTimestamp()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}/skip`);
    }
  },

  async seedPlayers(players: Player[]): Promise<void> {
    try {
      const { writeBatch } = await import('firebase/firestore');
      const batch = writeBatch(db);
      players.forEach((player) => {
        const docRef = doc(db, 'players', player.playerId);
        batch.set(docRef, player);
      });
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'players');
    }
  },

  async deletePlayer(playerId: string): Promise<void> {
    try {
      await deleteDoc(doc(db, 'players', playerId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `players/${playerId}`);
    }
  },

  // Rooms
  async createRoom(room: Room): Promise<void> {
    const now = Date.now();
    if (isLocalRoom(room.roomId)) {
      saveLocalRoom(room.roomId, {
        ...room,
        createdAt: room.createdAt || now,
        lastActivityAt: now
      });
      notifyLocalRoom(room.roomId);
      return;
    }
    try {
      const cachedRoom = { ...room, createdAt: room.createdAt || now, lastActivityAt: now };
      roomDocCache.set(room.roomId, { data: cachedRoom, timestamp: now });
      if (room.isPublic) {
        if (!cachedPublicRooms) cachedPublicRooms = [];
        cachedPublicRooms = [cachedRoom, ...cachedPublicRooms.filter(r => r.roomId !== room.roomId)];
      }
      await setDoc(doc(db, 'rooms', room.roomId), {
        ...room,
        createdAt: serverTimestamp(),
        lastActivityAt: serverTimestamp()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `rooms/${room.roomId}`);
    }
  },

  async getRoom(roomId: string): Promise<Room | null> {
    const now = Date.now();
    if (isLocalRoom(roomId)) {
      const local = getLocalRoom(roomId);
      if (local && isRoomInactive(local, now)) {
        saveLocalRoom(roomId, null);
        localRoomListeners.delete(roomId);
        localRoomMessages.delete(roomId);
        localMessageListeners.delete(roomId);
        return null;
      }
      return local;
    }
    const cached = roomDocCache.get(roomId);
    if (cached && now - cached.timestamp < 60000) {
      if (isRoomInactive(cached.data, now)) {
        roomDocCache.delete(roomId);
      } else {
        return cached.data;
      }
    }

    try {
      devLog(`🔥 FIRESTORE READ TRIGGERED: [getRoom] single get for RoomID: ${roomId}`);
      const docRef = doc(db, 'rooms', roomId);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        const data = docSnap.data() as Room;
        if (isRoomInactive(data, now)) {
          // Room has been inactive for >= 1 hour: auto-delete it
          roomDocCache.delete(roomId);
          if (cachedPublicRooms) {
            cachedPublicRooms = cachedPublicRooms.filter(r => r.roomId !== roomId);
          }
          if (typeof window !== 'undefined' && localStorage.getItem('activeRoomId') === roomId) {
            localStorage.removeItem('activeRoomId');
          }
          deleteDoc(docRef).catch(() => {});
          return null;
        }
        roomDocCache.set(roomId, { data, timestamp: Date.now() });
        return data;
      }
      return null;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `rooms/${roomId}`);
      return null;
    }
  },

  subscribeToRoom(roomId: string, callback: (room: Room | null) => void) {
    if (isLocalRoom(roomId) || isCircuitBreakerActive()) {
      if (!localRoomListeners.has(roomId)) {
        localRoomListeners.set(roomId, new Set());
      }
      localRoomListeners.get(roomId)!.add(callback);
      const local = getLocalRoom(roomId) || roomDocCache.get(roomId)?.data || null;
      callback(local);
      return () => {
        localRoomListeners.get(roomId)?.delete(callback);
      };
    }

    try {
      devLog(`🔥 FIRESTORE READ TRIGGERED: [subscribeToRoom] Attached real-time listener for RoomID: ${roomId}`);
      return onSnapshot(doc(db, 'rooms', roomId), (docSnap) => {
        devLog(`🔥 FIRESTORE READ TRIGGERED: [subscribeToRoom Snapshot Update] RoomID: ${roomId}`);
        const data = docSnap.exists() ? (docSnap.data() as Room) : null;
        if (data) {
          roomDocCache.set(roomId, { data, timestamp: Date.now() });
        }
        callback(data);
      }, (error) => {
        const msg = String(error?.message || error);
        if (msg.includes('Quota') || msg.includes('RESOURCE_EXHAUSTED')) {
          tripCircuitBreaker();
          const cached = roomDocCache.get(roomId)?.data || null;
          if (cached) {
            saveLocalRoom(roomId, cached);
            callback(cached);
          }
          return;
        }
        console.warn("Room listener error:", error);
      });
    } catch (e) {
      tripCircuitBreaker();
      const cached = roomDocCache.get(roomId)?.data || null;
      callback(cached);
      return () => {};
    }
  },

  async updateRoom(roomId: string, updates: any): Promise<void> {
    if (isLocalRoom(roomId)) {
      const r = getLocalRoom(roomId);
      if (r) {
        // Never allow late next-player timers to mutate an already finished room
        if (r.status === 'finished' && updates.status !== 'finished') {
          return;
        }
        for (const key of Object.keys(updates)) {
          if (key.includes('.')) {
            const parts = key.split('.');
            if (parts.length === 2) {
              const [parent, child] = parts;
              if (!(r as any)[parent]) (r as any)[parent] = {};
              (r as any)[parent][child] = updates[key];
            }
          } else {
            (r as any)[key] = updates[key];
          }
        }
        r.lastActivityAt = Date.now();
        saveLocalRoom(roomId, r);
        notifyLocalRoom(roomId);
      }
      return;
    }

    try {
      const cached = roomDocCache.get(roomId);
      if (cached) {
        Object.assign(cached.data, updates, { lastActivityAt: Date.now() });
        cached.timestamp = Date.now();
      }
      if (updates.status && updates.status !== 'waiting' && cachedPublicRooms) {
        cachedPublicRooms = cachedPublicRooms.filter(r => r.roomId !== roomId);
      }
      await updateDoc(doc(db, 'rooms', roomId), {
        ...updates,
        lastActivityAt: serverTimestamp()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
    }
  },

  async joinRoom(roomId: string, user: UserProfile): Promise<void> {
    if (isLocalRoom(roomId)) return;
    try {
      await updateDoc(doc(db, 'rooms', roomId), {
        [`players.${user.uid}`]: {
          uid: user.uid,
          displayName: user.displayName,
          photoURL: user.photoURL,
          lastSeen: Date.now(),
          isOffline: false,
        },
        [`squads.${user.uid}`]: [],
        [`purses.${user.uid}`]: 10000,
        lastActivityAt: serverTimestamp()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
    }
  },

  async leaveRoom(roomId: string, userId: string): Promise<void> {
    if (isLocalRoom(roomId)) {
      discardLocalRoom(roomId);
      return;
    }
    try {
      roomDocCache.delete(roomId);
      const { deleteField } = await import('firebase/firestore');
      await updateDoc(doc(db, 'rooms', roomId), {
        [`players.${userId}`]: deleteField(),
        [`squads.${userId}`]: deleteField(),
        [`purses.${userId}`]: deleteField(),
        lastActivityAt: serverTimestamp()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
    }
  },

  async bidOnPlayer(
    roomId: string,
    userId: string,
    amount: number,
    revealTimer: number,
    basePrice: number,
    retryCount = 0,
    expectedPlayerId?: string,
    options?: {
      isBot?: boolean;
      maxSquadSize?: number;
      minSquadSize?: number;
      isOverseas?: boolean;
      maxOverseas?: number;
      currentOverseasCount?: number;
    }
  ): Promise<{ timerEnd: number; amount: number }> {
    const LAST_SECOND_GRACE_MS = 1200; // Allow human taps during final second / 4G latency before gavel commits
    const OVERTIME_TRIGGER_MS = 4500;
    const OVERTIME_EXTENSION_MS = 5000;
    const BOT_CUTOFF_MS = 1100; // Bots never snipe inside the final second of a human lot
    const isBot = Boolean(options?.isBot);
    const cleanAmount = Math.round(Number(amount) || 0);

    if (cleanAmount <= 0) {
      throw new Error('Bid too low');
    }

    if (isLocalRoom(roomId)) {
      const r = getLocalRoom(roomId);
      if (!r) throw new Error('Room not found');
      if (r.status !== 'active' || !r.currentPlayerId) throw new Error('No player being auctioned');
      if (expectedPlayerId && r.currentPlayerId !== expectedPlayerId) {
        throw new Error('No player being auctioned');
      }
      if (r.currentBidderId === userId) {
        throw new Error('Already highest bidder');
      }

      const now = Date.now();
      const remaining = (r.timerEnd || now + 10000) - now;
      if (isBot && remaining <= BOT_CUTOFF_MS) {
        throw new Error('Auction already ended');
      }
      if (!isBot && r.timerEnd && remaining < -LAST_SECOND_GRACE_MS) {
        throw new Error('Auction already ended');
      }

      const currentBidAmt = r.currentBidAmount || 0;
      if (cleanAmount <= currentBidAmt) {
        throw new Error('Bid too low');
      }

      const defaultPurse = r.purseLimit || 10000;
      const userPurse = Math.max(0, r.purses?.[userId] ?? defaultPurse);
      const userSquad = r.squads?.[userId] || [];
      const maxSquad = options?.maxSquadSize ?? r.maxSquadSize ?? 25;
      const minSquad = options?.minSquadSize ?? r.minSquadSize ?? 0;

      if (userSquad.length >= maxSquad) {
        throw new Error(`Maximum squad size (${maxSquad}) reached!`);
      }
      if (
        options?.isOverseas &&
        options?.maxOverseas &&
        options.maxOverseas > 0 &&
        (options.currentOverseasCount || 0) >= options.maxOverseas
      ) {
        throw new Error(`Overseas player limit (${options.maxOverseas}) reached!`);
      }
      const hardReserve =
        minSquad > 0 && userSquad.length + 1 < minSquad
          ? (minSquad - (userSquad.length + 1)) * 50
          : 0;
      if (cleanAmount > userPurse || userPurse - cleanAmount < hardReserve) {
        throw new Error('Insufficient funds');
      }

      const nextTimerEnd =
        remaining < OVERTIME_TRIGGER_MS ? now + OVERTIME_EXTENSION_MS : (r.timerEnd || now + revealTimer * 1000);
      r.currentBidAmount = cleanAmount;
      r.currentBidderId = userId;
      r.timerEnd = nextTimerEnd;
      r.lastActivityAt = now;

      saveLocalRoom(roomId, r);
      notifyLocalRoom(roomId);
      return { timerEnd: nextTimerEnd, amount: cleanAmount };
    }

    try {
      const roomRef = doc(db, 'rooms', roomId);
      const authUid = auth.currentUser?.uid;

      const txResult = await runTransaction(db, async (tx) => {
        const snap = await tx.get(roomRef);
        if (!snap.exists()) {
          throw new Error('Room not found');
        }
        const data = snap.data() as Room;
        if (data.status !== 'active' || !data.currentPlayerId) {
          throw new Error('No player being auctioned');
        }
        if (expectedPlayerId && data.currentPlayerId !== expectedPlayerId) {
          throw new Error('No player being auctioned');
        }
        if (data.auctionedPlayerIds?.includes(data.currentPlayerId)) {
          throw new Error('Auction already ended');
        }
        if (data.currentBidderId === userId) {
          throw new Error('Already highest bidder');
        }

        const now = Date.now();
        const serverTimerEnd = typeof data.timerEnd === 'number' ? data.timerEnd : now + revealTimer * 1000;
        const remaining = serverTimerEnd - now;

        if (isBot && remaining <= BOT_CUTOFF_MS) {
          throw new Error('Auction already ended');
        }
        if (!isBot && remaining < -LAST_SECOND_GRACE_MS) {
          throw new Error('Auction already ended');
        }

        const currentBidAmt = Number(data.currentBidAmount) || 0;
        const minRequiredBid = getNextBidAmount(currentBidAmt, basePrice);
        if (cleanAmount <= currentBidAmt || cleanAmount < minRequiredBid) {
          throw new Error('Bid too low');
        }

        const defaultPurse = data.purseLimit || 10000;
        const rawPurse = data.purses?.[userId];
        const authoritativePurse = Math.max(0, typeof rawPurse === 'number' ? rawPurse : defaultPurse);
        const authoritativeSquad = Array.isArray(data.squads?.[userId]) ? data.squads[userId] : [];
        const maxSquad = options?.maxSquadSize ?? data.maxSquadSize ?? 25;
        const minSquad = options?.minSquadSize ?? data.minSquadSize ?? 0;

        if (authoritativeSquad.length >= maxSquad) {
          throw new Error(`Maximum squad size (${maxSquad}) reached!`);
        }
        if (
          options?.isOverseas &&
          options?.maxOverseas &&
          options.maxOverseas > 0 &&
          (options.currentOverseasCount || 0) >= options.maxOverseas
        ) {
          throw new Error(`Overseas player limit (${options.maxOverseas}) reached!`);
        }
        const hardReserve =
          minSquad > 0 && authoritativeSquad.length + 1 < minSquad
            ? (minSquad - (authoritativeSquad.length + 1)) * 50
            : 0;
        if (cleanAmount > authoritativePurse || authoritativePurse - cleanAmount < hardReserve) {
          throw new Error('Insufficient funds');
        }

        const nextTimerEnd =
          remaining < OVERTIME_TRIGGER_MS ? now + OVERTIME_EXTENSION_MS : serverTimerEnd;

        const bidPatch: Record<string, any> = {
          currentBidAmount: cleanAmount,
          currentBidderId: userId,
          timerEnd: nextTimerEnd,
          lastActivityAt: serverTimestamp(),
        };
        if (authUid && data.players?.[authUid]) {
          bidPatch[`players.${authUid}.lastSeen`] = now;
          bidPatch[`players.${authUid}.isOffline`] = false;
        }

        tx.update(roomRef, bidPatch);
        return { timerEnd: nextTimerEnd, amount: cleanAmount, now };
      });

      const cached = roomDocCache.get(roomId)?.data;
      if (cached) {
        cached.currentBidAmount = txResult.amount;
        cached.currentBidderId = userId;
        cached.timerEnd = txResult.timerEnd;
        cached.lastActivityAt = txResult.now;
      }

      return { timerEnd: txResult.timerEnd, amount: txResult.amount };
    } catch (error: any) {
      const msg = (error instanceof Error ? error.message : String(error)) || '';
      const businessLogicErrors = [
        'Bid too low',
        'Insufficient funds',
        'Auction already ended',
        'Room not found',
        'No player being auctioned',
        'Already highest bidder',
      ];

      if (
        businessLogicErrors.includes(msg) ||
        msg.startsWith('Maximum squad size') ||
        msg.startsWith('Overseas player limit')
      ) {
        throw error;
      }
      handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}/bid`);
      throw error;
    }
  },

  async skipPlayer(roomId: string, playerId: string): Promise<void> {
    if (isLocalRoom(roomId)) {
      const r = getLocalRoom(roomId);
      if (r) {
        if (!r.auctionedPlayerIds.includes(playerId)) r.auctionedPlayerIds.push(playerId);
        r.currentPlayerId = null;
        r.currentBidAmount = 0;
        r.currentBidderId = null;
        r.skipVotes = [];
        r.lastActivityAt = Date.now();
        saveLocalRoom(roomId, r);
        notifyLocalRoom(roomId);
      }
      return;
    }

    try {
      await updateDoc(doc(db, 'rooms', roomId), {
        auctionedPlayerIds: arrayUnion(playerId),
        currentPlayerId: null,
        currentBidAmount: 0,
        currentBidderId: null,
        skipVotes: [],
        lastActivityAt: serverTimestamp()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
    }
  },

  async getPublicRooms(forceRefresh = false): Promise<Room[]> {
    const now = Date.now();
    // Cache for 5 minutes to preserve read quota
    if (!forceRefresh && cachedPublicRooms && now - lastPublicRoomsFetch < 5 * 60 * 1000) {
      return cachedPublicRooms.filter(r => !isRoomInactive(r, now));
    }

    if (isCircuitBreakerActive()) {
      return (cachedPublicRooms || []).filter(r => !isRoomInactive(r, now));
    }

    if (inFlightPublicRooms) {
      return inFlightPublicRooms;
    }

    inFlightPublicRooms = (async () => {
      try {
        devLog("🔥 FIRESTORE READ TRIGGERED: [getPublicRooms] Querying waiting public rooms");
        // Avoid multi-field composite index dependency: query equality filters and sort in-memory
        const q = query(
          collection(db, 'rooms'), 
          where('isPublic', '==', true),
          where('status', '==', 'waiting'),
          limit(8)
        );
        const snapshot = await getDocs(q);
        const currentNow = Date.now();
        const activeRooms: Room[] = [];

        snapshot.docs.forEach((d) => {
          const roomData = d.data() as Room;
          if (isRoomInactive(roomData, currentNow)) {
            // Opportunistically delete inactive waiting rooms (0 extra reads)
            roomDocCache.delete(roomData.roomId);
            deleteDoc(d.ref).catch(() => {});
            return;
          }
          if (Object.keys(roomData.players || {}).length > 0) {
            activeRooms.push(roomData);
          }
        });

        const rooms = activeRooms
          .sort((a, b) => {
            const timeA = a.createdAt?.toMillis ? a.createdAt.toMillis() : (a.createdAt?.seconds ? a.createdAt.seconds * 1000 : 0);
            const timeB = b.createdAt?.toMillis ? b.createdAt.toMillis() : (b.createdAt?.seconds ? b.createdAt.seconds * 1000 : 0);
            return timeB - timeA;
          })
          .slice(0, 10);
        cachedPublicRooms = rooms;
        lastPublicRoomsFetch = Date.now();
        return rooms;
      } catch (error: any) {
        const msg = String(error?.message || error);
        if (msg.includes('Quota') || msg.includes('RESOURCE_EXHAUSTED')) {
          tripCircuitBreaker();
        }
        return cachedPublicRooms || [];
      } finally {
        inFlightPublicRooms = null;
      }
    })();

    return inFlightPublicRooms;
  },

  // Messages
  subscribeToMessages(roomId: string, callback: (messages: Message[]) => void) {
    if (isLocalRoom(roomId) || isCircuitBreakerActive()) {
      if (!localMessageListeners.has(roomId)) {
        localMessageListeners.set(roomId, new Set());
      }
      localMessageListeners.get(roomId)!.add(callback);
      callback(localRoomMessages.get(roomId) || []);
      return () => {
        localMessageListeners.get(roomId)?.delete(callback);
      };
    }

    try {
      devLog(`🔥 FIRESTORE READ TRIGGERED: [subscribeToMessages] Listener attached for RoomID: ${roomId}`);
      const q = query(
        collection(db, 'rooms', roomId, 'messages'),
        orderBy('timestamp', 'asc'),
        limitToLast(12)
      );
      return onSnapshot(q, (snapshot) => {
        devLog(`🔥 FIRESTORE READ TRIGGERED: [subscribeToMessages Snapshot Update] RoomID: ${roomId}`);
        const messages = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Message));
        callback(messages);
      }, (error) => {
        const msg = String(error?.message || error);
        if (msg.includes('Quota') || msg.includes('RESOURCE_EXHAUSTED')) {
          tripCircuitBreaker();
          callback(localRoomMessages.get(roomId) || []);
          return;
        }
        console.warn("Message listener error:", error);
      });
    } catch (e) {
      tripCircuitBreaker();
      callback([]);
      return () => {};
    }
  },

  async sendMessage(roomId: string, message: Message): Promise<void> {
    if (isLocalRoom(roomId)) {
      const msgs = localRoomMessages.get(roomId) || [];
      msgs.push({
        ...message,
        id: message.id || `local_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        timestamp: { toDate: () => new Date() } as any
      });
      localRoomMessages.set(roomId, msgs);
      notifyLocalMessages(roomId);
      return;
    }

    try {
      await addDoc(collection(db, 'rooms', roomId, 'messages'), {
        ...message,
        timestamp: serverTimestamp()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `rooms/${roomId}/messages`);
    }
  },

  async completeAuction(
    roomId: string,
    playerId: string,
    score: number,
    winnerId?: string | null,
    bidAmount?: number,
    isBot?: boolean
  ): Promise<{ finalized: boolean; sold: boolean; bidderId: string | null; bidAmount: number; extendedTimerEnd?: number }> {
    if (isLocalRoom(roomId)) {
      const r = getLocalRoom(roomId);
      if (
        r &&
        r.status === 'active' &&
        r.currentPlayerId === playerId &&
        !r.auctionedPlayerIds.includes(playerId)
      ) {
        // Respect last-second timer extensions
        if (r.timerEnd && Date.now() < r.timerEnd - 150) {
          return { finalized: false, sold: false, bidderId: null, bidAmount: 0, extendedTimerEnd: r.timerEnd };
        }

        const bidderId = r.currentBidderId || winnerId || null;
        const finalBidAmount = Math.max(0, Number(r.currentBidAmount ?? bidAmount ?? 0));

        r.auctionedPlayerIds.push(playerId);
        r.currentPlayerId = null;
        r.currentBidAmount = 0;
        r.currentBidderId = null;
        r.skipVotes = [];
        r.lastActivityAt = Date.now();

        let sold = false;
        if (bidderId && finalBidAmount > 0) {
          if (!r.squads[bidderId]) r.squads[bidderId] = [];
          const defaultPurse = r.purseLimit || 10000;
          const currentPurse = Math.max(0, r.purses[bidderId] ?? defaultPurse);
          const maxSquad = r.maxSquadSize || 25;
          if (!r.squads[bidderId].includes(playerId) && r.squads[bidderId].length < maxSquad && currentPurse >= finalBidAmount) {
            r.squads[bidderId].push(playerId);
            r.purses[bidderId] = Math.max(0, currentPurse - finalBidAmount);
            sold = true;

            if (r.isTournament) {
              const coOwners = Object.values(r.players || {}).filter(
                (p: any) => !p.isBot && p.teamCode === bidderId
              );
              coOwners.forEach((owner: any) => {
                this.updateUserWinnings(owner.uid, score).catch(() => {});
              });
            } else {
              const isHuman = r.players[bidderId] && !r.players[bidderId].isBot;
              if (isHuman) {
                this.updateUserWinnings(bidderId, score).catch(() => {});
              }
            }
          }
        }
        saveLocalRoom(roomId, r);
        notifyLocalRoom(roomId);
        return { finalized: true, sold, bidderId: sold ? bidderId : null, bidAmount: sold ? finalBidAmount : 0 };
      }
      return { finalized: false, sold: false, bidderId: null, bidAmount: 0 };
    }

    try {
      const roomRef = doc(db, 'rooms', roomId);

      // Atomic transaction guarantees each lot can ONLY ever be sold & deducted ONCE (zero negative purses!)
      const txResult = await runTransaction(db, async (tx) => {
        const snap = await tx.get(roomRef);
        if (!snap.exists()) {
          return { finalized: false, sold: false, bidderId: null as string | null, bidAmount: 0, isTournament: false, players: {} as Room['players'] };
        }
        const data = snap.data() as Room;

        // If already finished, moved to next player, or already auctioned: abort as safe no-op!
        if (
          data.status !== 'active' ||
          data.currentPlayerId !== playerId ||
          (Array.isArray(data.auctionedPlayerIds) && data.auctionedPlayerIds.includes(playerId))
        ) {
          return { finalized: false, sold: false, bidderId: null as string | null, bidAmount: 0, isTournament: Boolean(data.isTournament), players: data.players || {} };
        }

        // If a last-second bid JUST extended timerEnd into the future, abort so bidding continues!
        if (typeof data.timerEnd === 'number' && Date.now() < data.timerEnd - 250) {
          return {
            finalized: false,
            sold: false,
            bidderId: null as string | null,
            bidAmount: 0,
            extendedTimerEnd: data.timerEnd,
            isTournament: Boolean(data.isTournament),
            players: data.players || {},
          };
        }

        // Always read authoritative winning bid & bidder from Firestore (never stale client args)
        const authBidderId = data.currentBidderId || null;
        const authBidAmount = Math.max(0, Number(data.currentBidAmount) || 0);

        const updates: Record<string, any> = {
          auctionedPlayerIds: arrayUnion(playerId),
          currentPlayerId: null,
          currentBidAmount: 0,
          currentBidderId: null,
          skipVotes: [],
          lastActivityAt: serverTimestamp(),
        };

        let sold = false;
        if (authBidderId && authBidAmount > 0) {
          const defaultPurse = data.purseLimit || 10000;
          const rawPurse = data.purses?.[authBidderId];
          const currentPurse = typeof rawPurse === 'number' ? rawPurse : defaultPurse;
          const currentSquad = Array.isArray(data.squads?.[authBidderId]) ? data.squads[authBidderId] : [];
          const maxSquad = data.maxSquadSize || 25;

          if (
            !currentSquad.includes(playerId) &&
            currentSquad.length < maxSquad &&
            currentPurse >= authBidAmount
          ) {
            updates[`squads.${authBidderId}`] = arrayUnion(playerId);
            // Set exact computed non-negative purse instead of increment() so negative purse is impossible
            updates[`purses.${authBidderId}`] = Math.max(0, currentPurse - authBidAmount);
            sold = true;
          } else if (currentPurse < 0) {
            // Self-heal any corrupted legacy negative purse without deducting further
            updates[`purses.${authBidderId}`] = 0;
          }
        }

        tx.update(roomRef, updates);
        return {
          finalized: true,
          sold,
          bidderId: sold ? authBidderId : null,
          bidAmount: sold ? authBidAmount : 0,
          isTournament: Boolean(data.isTournament),
          players: data.players || {},
        };
      });

      const cached = roomDocCache.get(roomId)?.data;
      if (cached && txResult.finalized) {
        cached.lastActivityAt = Date.now();
      }

      // Batch winnings locally for the active winning human user
      if (txResult.finalized && txResult.sold && txResult.bidderId) {
        const isWinnerBot = Boolean(isBot || txResult.players[txResult.bidderId]?.isBot);
        if (!isWinnerBot) {
          if (txResult.isTournament) {
            const coOwners = Object.values(txResult.players).filter(
              (p: any) => !p.isBot && p.teamCode === txResult.bidderId
            );
            coOwners.forEach((owner: any) => {
              if (owner.uid === auth.currentUser?.uid) {
                this.updateUserWinnings(owner.uid, score).catch(() => {});
              }
            });
          } else if (txResult.bidderId === auth.currentUser?.uid) {
            this.updateUserWinnings(txResult.bidderId, score).catch(() => {});
          }
        }
      }

      return {
        finalized: txResult.finalized,
        sold: txResult.sold,
        bidderId: txResult.bidderId,
        bidAmount: txResult.bidAmount,
        extendedTimerEnd: txResult.extendedTimerEnd,
      };
    } catch (error: any) {
      handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}/complete`);
      return { finalized: false, sold: false, bidderId: null, bidAmount: 0 };
    }
  },

  cleanupLocalInactiveRooms(): number {
    if (typeof window === 'undefined') return 0;
    const now = Date.now();
    let cleanedCount = 0;

    // 1. Clean in-memory localRooms map
    for (const [rId, r] of localRooms.entries()) {
      if (isRoomInactive(r, now)) {
        saveLocalRoom(rId, null);
        localRoomListeners.delete(rId);
        localRoomMessages.delete(rId);
        localMessageListeners.delete(rId);
        if (localStorage.getItem('activeRoomId') === rId) {
          localStorage.removeItem('activeRoomId');
        }
        cleanedCount++;
      }
    }

    // 2. Clean persisted local/session storage rooms
    const cleanStorage = (storage: Storage) => {
      try {
        const keysToRemove: string[] = [];
        for (let i = 0; i < storage.length; i++) {
          const key = storage.key(i);
          if (key && key.startsWith(LOCAL_ROOM_STORAGE_KEY)) {
            const raw = storage.getItem(key);
            if (!raw) continue;
            try {
              const parsed = JSON.parse(raw) as Room;
              if (isRoomInactive(parsed, now)) {
                keysToRemove.push(key);
                const rId = key.slice(LOCAL_ROOM_STORAGE_KEY.length);
                localRooms.delete(rId);
                localRoomListeners.delete(rId);
                localRoomMessages.delete(rId);
                localMessageListeners.delete(rId);
                if (localStorage.getItem('activeRoomId') === rId) {
                  localStorage.removeItem('activeRoomId');
                }
              }
            } catch {
              keysToRemove.push(key);
            }
          }
        }
        keysToRemove.forEach((k) => {
          storage.removeItem(k);
          cleanedCount++;
        });
      } catch (e) {}
    };

    cleanStorage(sessionStorage);
    cleanStorage(localStorage);

    return cleanedCount;
  },

  async cleanupInactiveRooms(options?: { force?: boolean }): Promise<number> {
    const localCleaned = this.cleanupLocalInactiveRooms();

    if (isCircuitBreakerActive() || !auth.currentUser) {
      return localCleaned;
    }

    const now = Date.now();
    if (!options?.force && typeof window !== 'undefined') {
      try {
        const lastRun = parseInt(localStorage.getItem(INACTIVE_CLEANUP_STORAGE_KEY) || '0', 10);
        if (lastRun && now - lastRun < INACTIVE_CLEANUP_INTERVAL_MS) {
          return localCleaned;
        }
      } catch (e) {}
    }

    if (inFlightInactiveCleanup) {
      return inFlightInactiveCleanup;
    }

    inFlightInactiveCleanup = (async () => {
      let deletedCount = localCleaned;
      try {
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem(INACTIVE_CLEANUP_STORAGE_KEY, now.toString());
          } catch (e) {}
        }

        const cutoffTimestamp = Timestamp.fromMillis(now - INACTIVE_ROOM_TTL_MS);
        const docsToDelete = new Map<string, { ref: any; room: Room }>();

        // Single bounded query (limit 10) instead of dual 20-doc sweeps to protect Firestore read quota
        devLog("🔥 FIRESTORE READ TRIGGERED: [cleanupInactiveRooms] Querying up to 10 inactive rooms");
        const activityQuery = query(
          collection(db, 'rooms'),
          where('lastActivityAt', '<=', cutoffTimestamp),
          limit(10)
        );
        const activitySnap = await getDocs(activityQuery);
        activitySnap.forEach((docSnap) => {
          const roomData = docSnap.data() as Room;
          if (isRoomInactive(roomData, now)) {
            docsToDelete.set(docSnap.id, { ref: docSnap.ref, room: roomData });
          }
        });

        if (docsToDelete.size > 0) {
          const entries = Array.from(docsToDelete.entries());
          const results = await Promise.allSettled(
            entries.map(([, entry]) => deleteDoc(entry.ref))
          );

          const activeSavedRoomId = typeof window !== 'undefined' ? localStorage.getItem('activeRoomId') : null;
          results.forEach((res, idx) => {
            if (res.status === 'fulfilled') {
              const [roomId] = entries[idx];
              roomDocCache.delete(roomId);
              if (cachedPublicRooms) {
                cachedPublicRooms = cachedPublicRooms.filter(r => r.roomId !== roomId);
              }
              if (activeSavedRoomId === roomId && typeof window !== 'undefined') {
                localStorage.removeItem('activeRoomId');
              }
              deletedCount++;
            }
          });

          if (deletedCount > 0) {
            console.log(`Auto-deleted ${deletedCount} inactive room(s) (>1 hr).`);
          }
        }
      } catch (error: any) {
        const msg = String(error?.message || error);
        if (msg.includes('Quota') || msg.includes('RESOURCE_EXHAUSTED')) {
          tripCircuitBreaker();
        } else {
          console.warn("Inactive room cleanup failed:", error);
        }
      } finally {
        inFlightInactiveCleanup = null;
      }

      return deletedCount;
    })();

    return inFlightInactiveCleanup;
  },

  async cleanupEmptyRooms(): Promise<void> {
    await this.cleanupInactiveRooms();
  },

  async deleteRoom(roomId: string): Promise<void> {
    if (isLocalRoom(roomId)) {
      discardLocalRoom(roomId);
      return;
    }
    try {
      roomDocCache.delete(roomId);
      if (cachedPublicRooms) {
        cachedPublicRooms = cachedPublicRooms.filter(r => r.roomId !== roomId);
      }
      await deleteDoc(doc(db, 'rooms', roomId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `rooms/${roomId}`);
    }
  }
};
