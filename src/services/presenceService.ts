import { collection, deleteDoc, doc, getCountFromServer, query, setDoc, where } from 'firebase/firestore';
import { db } from '../firebase';
import { isCircuitBreakerActive, tripCircuitBreaker } from './dbService';
import { isQuotaExceededError } from '../lib/errorMessages';

// Heartbeat interval & active window tuned for ultra-low Firestore write/read usage:
// - Each signed-in user writes 1 tiny doc every 2 minutes ONLY while tab is visible (0 reads).
// - Admin live count uses `getCountFromServer` (1 read unit total per 1,000 online users!).
const HEARTBEAT_INTERVAL_MS = 2 * 60 * 1000;
const MIN_HEARTBEAT_GAP_MS = 45 * 1000;
export const LIVE_USER_ACTIVE_WINDOW_MS = 3 * 60 * 1000;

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
