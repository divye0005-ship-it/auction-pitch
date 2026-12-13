import {
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../firebase';
import { isCircuitBreakerActive, tripCircuitBreaker } from './dbService';
import { isQuotaExceededError } from '../lib/errorMessages';

// Heartbeat interval & active window tuned for ultra-low Firestore write/read usage:
// - Each signed-in user writes 1 tiny doc every 2 minutes ONLY while tab is visible (0 reads).
// - Admin live count uses `getCountFromServer` (1 read unit total per 1,000 online users!).
const HEARTBEAT_INTERVAL_MS = 2 * 60 * 1000;
const MIN_HEARTBEAT_GAP_MS = 45 * 1000;
export const LIVE_USER_ACTIVE_WINDOW_MS = 3 * 60 * 1000;

// In-room multiplayer presence (reuses the room's existing onSnapshot — 0 extra reads!)
const ROOM_HEARTBEAT_INTERVAL_MS = 35 * 1000;
const ROOM_HIDDEN_OFFLINE_DELAY_MS = 12 * 1000;
export const ROOM_PLAYER_OFFLINE_THRESHOLD_MS = 75 * 1000;

let lastHeartbeatAt = 0;
let lastHeartbeatUid: string | null = null;
let lastHeartbeatInRoom: boolean | null = null;

async function writePresenceHeartbeat(uid: string, inRoom: boolean, force = false): Promise<void> {
  if (!uid || isCircuitBreakerActive()) return;
  if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;

  const now = Date.now();
  const stateChanged = lastHeartbeatUid !== uid || lastHeartbeatInRoom !== inRoom;
  if (!force && !stateChanged && now - lastHeartbeatAt < MIN_HEARTBEAT_GAP_MS) {
    return;
  }

  lastHeartbeatAt = now;
  lastHeartbeatUid = uid;
  lastHeartbeatInRoom = inRoom;

  try {
    await setDoc(doc(db, 'presence', uid), {
      uid,
      inRoom,
      lastActiveAt: now,
    });
  } catch (err) {
    if (isQuotaExceededError(err)) {
      tripCircuitBreaker();
    }
  }
}

export async function clearPresence(uid: string): Promise<void> {
  if (!uid || isCircuitBreakerActive()) return;
  try {
    await deleteDoc(doc(db, 'presence', uid));
  } catch {
    // Best-effort cleanup on sign-out / tab close
  }
}

/**
 * Starts a quota-friendly online presence heartbeat for the signed-in user.
 * Pauses automatically when the tab is hidden and cleans up on tab close.
 */
export function startPresenceHeartbeat(uid: string, inRoom: boolean): () => void {
  if (!uid) return () => {};

  void writePresenceHeartbeat(uid, inRoom, false);

  const intervalId = window.setInterval(() => {
    if (document.visibilityState === 'visible') {
      void writePresenceHeartbeat(uid, inRoom, true);
    }
  }, HEARTBEAT_INTERVAL_MS);

  const handleVisibilityChange = () => {
    if (document.visibilityState === 'visible') {
      const elapsed = Date.now() - lastHeartbeatAt;
      if (elapsed >= 90 * 1000) {
        void writePresenceHeartbeat(uid, inRoom, true);
      }
    }
  };

  const handlePageHide = () => {
    void clearPresence(uid);
  };

  document.addEventListener('visibilitychange', handleVisibilityChange);
  window.addEventListener('pagehide', handlePageHide);

  return () => {
    window.clearInterval(intervalId);
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    window.removeEventListener('pagehide', handlePageHide);
  };
}

/**
 * Admin-only: Fetches the live online user count using Firestore `getCountFromServer`.
 * Costs only 1 single read unit total (per 1,000 active users) and needs zero composite indexes!
 */
export async function getLiveOnlineUserCount(): Promise<number | null> {
  if (isCircuitBreakerActive()) return null;
  try {
    const cutoff = Date.now() - LIVE_USER_ACTIVE_WINDOW_MS;
    const q = query(collection(db, 'presence'), where('lastActiveAt', '>=', cutoff));
    const snap = await getCountFromServer(q);
    return snap.data().count;
  } catch (err) {
    if (isQuotaExceededError(err)) {
      tripCircuitBreaker();
    }
    console.warn('Could not fetch live online user count:', err);
    return null;
  }
}

export interface RoomPresencePlayer {
  uid: string;
  isBot?: boolean;
  lastSeen?: number;
  isOffline?: boolean;
}

/**
 * Computes whether a multiplayer room participant is currently online.
 * - Bots return true (callers display a separate AI Bot label).
 * - Current signed-in user is always Online while viewing the room.
 * - Tournament ticket holders who haven't opened the live room yet (no lastSeen) show Offline until they enter.
 */
export function isRoomPlayerOnline(
  player: RoomPresencePlayer,
  currentUserUid?: string,
  nowMs: number = Date.now(),
  isTournament = false
): boolean {
  if (!player) return false;
  if (player.isBot) return true;
  if (currentUserUid && player.uid === currentUserUid) return true;
  if (player.isOffline === true) return false;
  if (typeof player.lastSeen === 'number') {
    return nowMs - player.lastSeen <= ROOM_PLAYER_OFFLINE_THRESHOLD_MS;
  }
  return !isTournament;
}

/**
 * Starts a lightweight in-room online/offline heartbeat stored directly on `rooms/{roomId}.players.{uid}`.
 * Uses zero extra Firestore listeners/reads because all room participants already subscribe to the room doc.
 */
export function startRoomPresenceHeartbeat(roomId: string, uid: string): () => void {
  if (!roomId || !uid || roomId.startsWith('solo_') || roomId.startsWith('local_')) {
    return () => {};
  }

  let disposed = false;
  let hiddenTimer: number | null = null;
  let lastWriteAt = 0;

  const writeRoomStatus = async (offline: boolean, force = false) => {
    if (disposed || isCircuitBreakerActive()) return;
    const now = Date.now();
    if (!force && !offline && now - lastWriteAt < 15 * 1000) return;
    lastWriteAt = now;

    try {
      await updateDoc(doc(db, 'rooms', roomId), {
        [`players.${uid}.lastSeen`]: now,
        [`players.${uid}.isOffline`]: offline,
      });
    } catch (err) {
      if (isQuotaExceededError(err)) {
        tripCircuitBreaker();
      }
      // Ignore if room was deleted or user already left
    }
  };

  // Mark online immediately on entering the room
  void writeRoomStatus(false, true);

  const intervalId = window.setInterval(() => {
    if (document.visibilityState === 'visible') {
      void writeRoomStatus(false, true);
    }
  }, ROOM_HEARTBEAT_INTERVAL_MS);

  const handleVisibilityChange = () => {
    if (document.visibilityState === 'visible') {
      if (hiddenTimer !== null) {
        window.clearTimeout(hiddenTimer);
        hiddenTimer = null;
      }
      void writeRoomStatus(false, true);
    } else {
      // Wait briefly so quick mobile notification peeks don't flicker Offline
      if (hiddenTimer !== null) window.clearTimeout(hiddenTimer);
      hiddenTimer = window.setTimeout(() => {
        if (document.visibilityState !== 'visible') {
          void writeRoomStatus(true, true);
        }
      }, ROOM_HIDDEN_OFFLINE_DELAY_MS);
    }
  };

  const handleOnline = () => {
    if (document.visibilityState === 'visible') {
      void writeRoomStatus(false, true);
    }
  };

  const handleOffline = () => {
    void writeRoomStatus(true, true);
  };

  const handlePageHide = () => {
    void writeRoomStatus(true, true);
  };

  document.addEventListener('visibilitychange', handleVisibilityChange);
  window.addEventListener('online', handleOnline);
  window.addEventListener('offline', handleOffline);
  window.addEventListener('pagehide', handlePageHide);

  return () => {
    disposed = true;
    window.clearInterval(intervalId);
    if (hiddenTimer !== null) window.clearTimeout(hiddenTimer);
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    window.removeEventListener('online', handleOnline);
    window.removeEventListener('offline', handleOffline);
    window.removeEventListener('pagehide', handlePageHide);
  };
}

