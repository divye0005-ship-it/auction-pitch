import React, { useState, useEffect, useRef, Suspense } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { db, auth, googleProvider, signInWithPopup, signOut, onAuthStateChanged, signInAnonymously } from './firebase';
import { collection, query, where, getDocs, onSnapshot, limit } from 'firebase/firestore';
import { dbService } from './services/dbService';
import { IPL_PLAYERS } from './services/playerData';
import { UserProfile, Room, Player, IplTeamCode, BuyAchievement } from './types';
import RoomLobby from './components/RoomLobby';
import AuctionGameplay from './components/AuctionGameplay';
import ChatPanel from './components/ChatPanel';
import CookieConsentBanner from './components/CookieConsentBanner';
import BuyAchievementsSection from './components/BuyAchievementsSection';
import TeamLogo from './components/TeamLogo';
import OfflineEventBanner from './components/OfflineEventBanner';
import OfflineEventBookingModal from './components/OfflineEventBookingModal';
import { Trophy, Plus, Users, LogIn, LogOut, Sun, Moon, Mail, ChevronRight, Play, LayoutDashboard, User as UserIcon, ArrowLeft, Award, Volume2, VolumeX, Zap, MessageSquare, Shield, Sparkles, Star, BookOpen, Info, HelpCircle, CheckCircle2, AlertCircle, Instagram, Send, Trash2, ExternalLink, Wallet, TrendingUp, ShieldCheck, X, Share2, Copy, Check, Heart, Coffee, Layers, Cookie } from 'lucide-react';
import { SEO_PAGES, SEO_SLUGS } from './seo/seoPagesData';
import { LEGAL_PAGES } from './seo/legalPagesData';
import { usePageMetadata } from './seo/usePageMetadata';
import { trackEvent, trackPageView } from './lib/analytics';
import { AUCTION_FORMAT_RULES, IPL_TEAMS, isAdminEmail } from './data/iplTeams';
import { eventService, getEventStartTimeMs, getUserTicketInEvent, isAutoMiniEventId, isMiniAuctionExpired } from './services/eventService';
import { clearPresence, startPresenceHeartbeat, startRoomPresenceHeartbeat } from './services/presenceService';
import {
  isChunkLoadError,
  lazyWithRetry,
  safeGetItem,
  safeJsonParse,
  safeRemoveItem,
  safeSetItem,
  triggerGuardedChunkReload,
} from './lib/safeRuntime';
import { sanitizeUserError } from './lib/errorMessages';
import SeoLandingPage from './seo/SeoLandingPage';
import SeoHubPage from './seo/SeoHubPage';
import LegalPage from './seo/LegalPage';

// Route & modal code splitting with automatic stale-chunk retry for zero-crash deployments
const ResultsScreen = lazyWithRetry(() => import('./components/ResultsScreen'));
const Leaderboard = lazyWithRetry(() => import('./components/Leaderboard'));
const HowIplMegaAuctionWorks = lazyWithRetry(() => import('./pages/HowIplMegaAuctionWorks'));
const IplAuctionRulesGuide = lazyWithRetry(() => import('./pages/IplAuctionRulesGuide'));
const IplAuctionGameFriends = lazyWithRetry(() => import('./pages/IplAuctionGameFriends'));
const CricketManagerGameOnline = lazyWithRetry(() => import('./pages/CricketManagerGameOnline'));
const AboutCreator = lazyWithRetry(() => import('./pages/AboutCreator'));
const PinnedTournamentEvents = lazyWithRetry(() => import('./components/PinnedTournamentEvents'));
const AdminReviewPanel = lazyWithRetry(() => import('./components/AdminReviewPanel'));
const MiniAuctionPromoModal = lazyWithRetry(() => import('./components/MiniAuctionPromoModal'));

export default function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [room, setRoom] = useState<Room | null>(null);
  const [loading, setLoading] = useState(true);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [userRank, setUserRank] = useState<number | null>(null);
  const [isDarkMode, setIsDarkMode] = useState(true);
  const [isMuted, setIsMuted] = useState(() => {
    return safeJsonParse<boolean>(safeGetItem('ipl_auction_muted'), false);
  });

  const [lastFinishedRoomId, setLastFinishedRoomId] = useState<string | null>(null);

  const [showBetaError, setShowBetaError] = useState(false);
  const [showSupportModal, setShowSupportModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [selectedTipAmount, setSelectedTipAmount] = useState<number>(50);
  const [activeGuide, setActiveGuide] = useState<string | null>(null);
  const [showCookieSettings, setShowCookieSettings] = useState(false);
  const [showMiniPromo, setShowMiniPromo] = useState(false);
  const [showOfflineEventModal, setShowOfflineEventModal] = useState(false);
  const [miniPromoContext, setMiniPromoContext] = useState<'visit' | 'post_game'>('visit');
  const [pendingOpenRoomsAfterLogin, setPendingOpenRoomsAfterLogin] = useState(false);
  const [openMiniSelectorSignal, setOpenMiniSelectorSignal] = useState(0);
  const [appToast, setAppToast] = useState<{ message: string; isQuota?: boolean } | null>(null);
  const appToastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = (msg: string, fallback = 'Something went wrong. Please try again.') => {
    const { message, isQuota } = sanitizeUserError(msg, fallback);
    setAppToast({ message, isQuota });
    if (appToastTimeoutRef.current) clearTimeout(appToastTimeoutRef.current);
    appToastTimeoutRef.current = setTimeout(() => setAppToast(null), isQuota ? 8000 : 3800);
  };

  // Client-Side Routing for SEO Landing Pages and Hub
  const [currentPath, setCurrentPath] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return window.location.pathname.replace(/\/$/, '') || '/';
    }
    return '/';
  });

  useEffect(() => {
    const handlePopState = () => {
      const path = window.location.pathname.replace(/\/$/, '') || '/';
      setCurrentPath(path);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigateTo = (path: string) => {
    const normalized = path.replace(/\/$/, '') || '/';
    if (normalized !== currentPath) {
      window.history.pushState(null, '', path);
      setCurrentPath(normalized);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Sync homepage metadata ONLY when on root route '/'
  usePageMetadata({
    title: 'Auction Pitch – Free Online IPL & Cricket Auction Game',
    description: 'Play the free IPL & cricket auction game online! Bid live with a ₹100 Cr purse against friends or smart AI bots—no download needed. Start playing now.',
    canonicalUrl: 'https://auctionpitch.vercel.app/',
    enabled: currentPath === '/',
  });

  // Send GA4 virtual page_view on initial load and SPA route changes after route title updates
  useEffect(() => {
    const timer = window.setTimeout(() => {
      trackPageView(currentPath, document.title);
    }, 50);
    return () => window.clearTimeout(timer);
  }, [currentPath]);

  // Quota-safe live presence heartbeat for Admin Panel live online user count
  const activePresenceUidRef = useRef<string | null>(null);
  const isUserInRoom = Boolean(room);
  useEffect(() => {
    const currentUid = user?.uid || null;
    if (activePresenceUidRef.current && activePresenceUidRef.current !== currentUid) {
      void clearPresence(activePresenceUidRef.current);
    }
    activePresenceUidRef.current = currentUid;
    if (!currentUid) return;
    return startPresenceHeartbeat(currentUid, isUserInRoom);
  }, [user?.uid, isUserInRoom]);

  // Multiplayer room player online/offline heartbeat (zero extra Firestore reads)
  const activeCloudRoomId =
    room &&
    room.status !== 'finished' &&
    user?.uid &&
    !room.roomId.startsWith('solo_') &&
    !room.roomId.startsWith('local_') &&
    Boolean(room.players?.[user.uid])
      ? room.roomId
      : null;

  useEffect(() => {
    if (!activeCloudRoomId || !user?.uid) return;
    return startRoomPresenceHeartbeat(activeCloudRoomId, user.uid);
  }, [activeCloudRoomId, user?.uid]);

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText('https://auctionpitch.vercel.app/');
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy!', err);
    }
  };

  const copyUpiId = async () => {
    try {
      await navigator.clipboard.writeText('divye64@oksbi');
      setCopiedUpi(true);
      setTimeout(() => setCopiedUpi(false), 2000);
    } catch (err) {
      console.error('Failed to copy UPI ID', err);
    }
  };

  useEffect(() => {
    if (room?.status === 'finished' && room.roomId !== lastFinishedRoomId) {
      setLastFinishedRoomId(room.roomId);
      if (user?.uid) {
        dbService.flushPendingUserWrites(user.uid).catch(() => {});
      }
      if (room.isTournament && isAutoMiniEventId(room.eventId)) {
        void eventService.markAutoMiniCompleted(room.eventId!, room.roomId);
      }
      if (!room.isTournament) {
        setMiniPromoContext('post_game');
        setShowMiniPromo(true);
      }
      trackEvent('auction_completed', {
        mode: room.isTournament ? 'mini_auction_tournament' : room.roomId.startsWith('solo_') ? 'solo_bot' : 'multiplayer',
        players_count: Object.keys(room.players || {}).length,
      });
    }
  }, [room?.status, room?.roomId, room?.isTournament, room?.eventId, lastFinishedRoomId, user?.uid]);

  // Show IPL Mini Auction promotional popup once per browser session on landing
  useEffect(() => {
    if (loading || room || currentPath !== '/') return;
    try {
      if (sessionStorage.getItem('auctionpitch_mini_promo_seen')) return;
      const timer = window.setTimeout(() => {
        setMiniPromoContext('visit');
        setShowMiniPromo(true);
        try {
          sessionStorage.setItem('auctionpitch_mini_promo_seen', '1');
        } catch {}
      }, 900);
      return () => window.clearTimeout(timer);
    } catch {
      return;
    }
  }, [loading, room, currentPath]);

  // Auto-open Play view after Google sign-in if user clicked a pinned auction CTA
  useEffect(() => {
    if (user && pendingOpenRoomsAfterLogin) {
      setPendingOpenRoomsAfterLogin(false);
      setCurrentView('play');
      setOpenMiniSelectorSignal((n) => n + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [user, pendingOpenRoomsAfterLogin]);
  const [showQR, setShowQR] = useState(false);
  const [resumableRoom, setResumableRoom] = useState<Room | null>(null);
  const [deletingRoomId, setDeletingRoomId] = useState<string | null>(null);
  const lastRoomsRefreshAtRef = useRef<number>(0);

  useEffect(() => {
    const handleError = (event: ErrorEvent) => {
      const errObj = event.error || event.message || '';
      if (isChunkLoadError(errObj)) {
        triggerGuardedChunkReload();
        return;
      }
      // Ignore non-fatal third-party script errors (ad blockers, analytics, extensions, ResizeObserver)
      const msg = typeof event.message === 'string' ? event.message : '';
      if (
        !msg ||
        msg === 'Script error.' ||
        /ResizeObserver|adsbygoogle|googletagmanager|gtag|WebSocket|HMR/i.test(msg)
      ) {
        return;
      }
      console.error('Runtime error caught:', event.error || msg);
    };

    const handleRejection = (event: PromiseRejectionEvent) => {
      if (isChunkLoadError(event.reason)) {
        event.preventDefault();
        triggerGuardedChunkReload();
        return;
      }
      // Log transient async rejections without blocking the entire UI with an error overlay
      console.warn('Unhandled promise rejection:', event.reason);
    };

    window.addEventListener('error', handleError);
    window.addEventListener('unhandledrejection', handleRejection);

    return () => {
      window.removeEventListener('error', handleError);
      window.removeEventListener('unhandledrejection', handleRejection);
    };
  }, []);

  const [guestGamePlayed, setGuestGamePlayed] = useState(() => {
    return safeGetItem('ipl_guest_played') === 'true';
  });

  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [editName, setEditName] = useState('');
  const [editPhoto, setEditPhoto] = useState('');
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  useEffect(() => {
    if (isMuted && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    safeSetItem('ipl_auction_muted', JSON.stringify(isMuted));
  }, [isMuted]);

  const handleUpdateProfile = async () => {
    if (!user || isSavingProfile) return;
    if (!editName.trim()) {
      showToast("Username cannot be empty!");
      return;
    }

    setIsSavingProfile(true);
    try {
      const isUnique = await dbService.isUsernameUnique(editName, user.uid);
      if (!isUnique) {
        showToast("This username is already taken. Please choose another one.");
        return;
      }

      await dbService.updateProfile(user.uid, {
        displayName: editName,
        photoURL: editPhoto || user.photoURL
      });

      setUser({
        ...user,
        displayName: editName,
        photoURL: editPhoto || user.photoURL
      });
      setIsEditingProfile(false);
      showToast("Profile updated!");
    } catch (error) {
      console.error("Failed to update profile:", error);
      showToast("Failed to update profile. Please try again.");
    } finally {
      setIsSavingProfile(false);
    }
  };

  const [joinCode, setJoinCode] = useState('');
  const [showHowToPlay, setShowHowToPlay] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [createOptions, setCreateOptions] = useState({ players: 5, timer: 15, isPublic: true, includeBots: false });
  const [publicRooms, setPublicRooms] = useState<Room[]>([]);
  const [currentView, setCurrentView] = useState<'play' | 'rooms' | 'leaderboard' | 'profile' | 'review'>('play');
  const [roomsTabMode, setRoomsTabMode] = useState<'create' | 'join'>('create');
  const [selectedFreeHomeTeam, setSelectedFreeHomeTeam] = useState<IplTeamCode>('RCB');

  // Keep Best Buy & Most Expensive Buy achievements live-synced in user state right after any win
  useEffect(() => {
    const handleAchievementUpdate = (evt: Event) => {
      const detail = (evt as CustomEvent<{
        uid?: string;
        bestBuy?: BuyAchievement;
        mostExpensiveBuy?: BuyAchievement;
      }>).detail;
      if (!detail?.uid) return;
      setUser((prev) => {
        if (!prev || prev.uid !== detail.uid) return prev;
        return {
          ...prev,
          ...(detail.bestBuy ? { bestBuy: detail.bestBuy } : {}),
          ...(detail.mostExpensiveBuy ? { mostExpensiveBuy: detail.mostExpensiveBuy } : {}),
        };
      });
    };
    window.addEventListener('auctionpitch:profile-achievements-updated', handleAchievementUpdate);
    return () =>
      window.removeEventListener('auctionpitch:profile-achievements-updated', handleAchievementUpdate);
  }, []);

  const handleStartFreeTeamGame = (teamCode: IplTeamCode, mode: 'mini' | 'mega' = 'mini') => {
    if (!user) return;
    if (user.role === 'guest' && guestGamePlayed) {
      showToast("You have already played your free guest game. Please sign in with Google to continue playing!");
      return;
    }
    const freeRoom = eventService.launchSoloBotTournamentTest(user, mode, teamCode);
    setRoom(freeRoom);
    showToast(`Started Free IPL ${mode === 'mega' ? 'Mega' : 'Mini'} Auction as ${teamCode}!`);
  };

  // Background on-time auto-start watcher: even if a ticket holder is on Play/Leaderboard/Profile,
  // automatically starts their scheduled auction right on time and enters the live room.
  const autoEnteredScheduledEventsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!user?.uid || room || currentPath !== '/') return;
    let cancelled = false;
    const timers: number[] = [];

    eventService
      .getPinnedEvents(false)
      .then((pinned) => {
        if (cancelled) return;
        const userIsAdmin = isAdminEmail(user.email);
        const now = Date.now();
        const MAX_TIMEOUT_MS = 24 * 60 * 60 * 1000; // cap timers within 24h

        for (const ev of pinned) {
          if (ev.status !== 'booking_open') continue;
          if (isMiniAuctionExpired(ev, now)) continue;
          if (autoEnteredScheduledEventsRef.current.has(ev.eventId)) continue;

          const hasTicket = Boolean(getUserTicketInEvent(ev, user.uid));
          if (!hasTicket && !userIsAdmin) continue;

          const startMs = getEventStartTimeMs(ev);
          if (!startMs) continue;
          const delay = startMs - now;
          if (delay > MAX_TIMEOUT_MS) continue;

          const timerId = window.setTimeout(async () => {
            if (cancelled || autoEnteredScheduledEventsRef.current.has(ev.eventId)) return;
            if (isMiniAuctionExpired(ev)) return;
            autoEnteredScheduledEventsRef.current.add(ev.eventId);
            const res = await eventService.autoStartScheduledEventIfDue(ev.eventId, user);
            if (!res) {
              autoEnteredScheduledEventsRef.current.delete(ev.eventId);
              return;
            }
            if (hasTicket) {
              showToast(`${res.event.title} is LIVE! Entering auction automatically...`);
              setRoom(res.room);
            } else {
              showToast(`${res.event.title} auto-started on time!`);
            }
          }, Math.max(0, delay));

          timers.push(timerId);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [user?.uid, user?.email, room?.roomId]);

  const testVoice = () => {
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const msg = new SpeechSynthesisUtterance("Welcome to the IPL Auction. Voice test successful.");
    const voices = window.speechSynthesis.getVoices();
    const indianFemaleVoice = voices.find(v => 
      (v.lang.includes('IN') || v.name.toLowerCase().includes('india')) && 
      (v.name.toLowerCase().includes('female') || v.name.toLowerCase().includes('woman') || v.name.toLowerCase().includes('zira') || v.name.toLowerCase().includes('veena')) &&
      !v.name.toLowerCase().includes('google')
    ) || voices.find(v => 
      (v.lang.includes('IN') || v.name.toLowerCase().includes('india')) && 
      (v.name.toLowerCase().includes('female') || v.name.toLowerCase().includes('woman') || v.name.toLowerCase().includes('zira') || v.name.toLowerCase().includes('veena'))
    ) || voices.find(v => v.lang.includes('en-IN')) || voices.find(v => v.lang.includes('en-GB'));
    
    if (indianFemaleVoice) msg.voice = indianFemaleVoice;
    msg.rate = 1.0;
    msg.pitch = 1.05;
    window.speechSynthesis.speak(msg);
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setLoading(true);
      if (firebaseUser) {
        try {
          const profile = await dbService.getUserProfile(firebaseUser.uid);
          if (profile) {
            setUser(profile);
          } else {
            const newProfile: UserProfile = {
              uid: firebaseUser.uid,
              displayName: firebaseUser.isAnonymous ? `Guest_${firebaseUser.uid.substring(0, 4)}` : (firebaseUser.displayName || 'Player'),
              photoURL: firebaseUser.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${firebaseUser.uid}`,
              email: firebaseUser.email || '',
              role: firebaseUser.isAnonymous ? 'guest' : 'user',
              totalWinnings: 0,
              createdAt: null
            };
            await dbService.createUserProfile(newProfile);
            setUser(newProfile);
          }
          // Rank is fetched once via the dedicated userRank effect below (avoids duplicate Firestore reads on login)
        } catch (error: any) {
          console.warn('Auth state fallback:', error);
          // Zero-downtime offline fallback: never lock the user out!
          const fallbackProfile: UserProfile = {
            uid: firebaseUser.uid,
            displayName: firebaseUser.isAnonymous ? `Guest_${firebaseUser.uid.substring(0, 4)}` : (firebaseUser.displayName || 'Player'),
            photoURL: firebaseUser.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${firebaseUser.uid}`,
            email: firebaseUser.email || '',
            role: firebaseUser.isAnonymous ? 'guest' : 'user',
            totalWinnings: 0,
            createdAt: null
          };
          setUser(fallbackProfile);
        }
      } else {
        setUser(null);
        setUserRank(null);
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user?.uid || room) {
      setResumableRoom(null);
      return;
    }

    const fetchResumableRoom = async () => {
      try {
        // FAST PATH: only check localStorage activeRoomId (0 reads when no active session)
        const savedRoomId = safeGetItem('activeRoomId');
        if (!savedRoomId) {
          setResumableRoom(null);
          return;
        }
        const roomData = await dbService.getRoom(savedRoomId);
        if (roomData && ['waiting', 'active'].includes(roomData.status)) {
          if (roomData.players && roomData.players[user.uid]) {
            setResumableRoom(roomData);
            return;
          }
        }
        safeRemoveItem('activeRoomId');
        setResumableRoom(null);
      } catch (err) {
        console.error("Failed to check resumable room", err);
      }
    };

    fetchResumableRoom();
  }, [user?.uid, room?.roomId]);

  useEffect(() => {
    if (room?.roomId && ['waiting', 'active'].includes(room.status)) {
      safeSetItem('activeRoomId', room.roomId);
    } else if (room?.status === 'finished') {
      safeRemoveItem('activeRoomId');
    }
  }, [room?.roomId, room?.status]);

  useEffect(() => {
    if (room?.roomId) {
      const unsubscribe = dbService.subscribeToRoom(room.roomId, (updatedRoom) => {
        if (updatedRoom) {
          setRoom(updatedRoom);
        } else {
          safeRemoveItem('activeRoomId');
          setRoom(null);
        }
      });
      return () => {
        unsubscribe();
      };
    }
  }, [room?.roomId]);

  const fetchPublicRooms = async (forceRefresh = false) => {
    if (!user?.uid) return;
    if (forceRefresh) {
      const now = Date.now();
      if (now - lastRoomsRefreshAtRef.current < 5000) return;
      lastRoomsRefreshAtRef.current = now;
    }
    const rooms = await dbService.getPublicRooms(forceRefresh);
    setPublicRooms(rooms.filter((r) => !r.isTournament));
  };

  // Only query public rooms when the user opens the rooms directory view
  useEffect(() => {
    if (user?.uid && currentView === 'rooms') {
      fetchPublicRooms(false);
    }
  }, [user?.uid, currentView]);

  useEffect(() => {
    const updateRank = async () => {
      if (!user?.uid || currentPath !== '/') return;
      if (currentView !== 'profile' && currentView !== 'leaderboard') return;
      try {
        const rank = await dbService.getUserRank(user.uid, user.totalWinnings || 0);
        if (rank !== null) {
          setUserRank(rank);
        }
      } catch (error) {
        console.error('Failed to update rank:', error);
      }
    };
    updateRank();
  }, [user?.uid, user?.totalWinnings, currentView, currentPath]);

  // Clean local offline rooms for all users; run cloud inactive room cleanup ONLY for admins to preserve Firestore quota
  useEffect(() => {
    dbService.cleanupLocalInactiveRooms();
    if (!user?.uid || !isAdminEmail(user.email)) return;

    dbService.cleanupInactiveRooms().catch((e) => {
      console.error('Inactive room cleanup failed:', e);
    });
  }, [user?.uid, user?.email]);

  // Removed global seedAndCleanup that costs 200 read quotas per session.

  const handleLogin = async () => {
    setLoginError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      trackEvent('login', { method: 'google' });
    } catch (error: any) {
      if (error.code === 'auth/cancelled-popup-request' || error.code === 'auth/popup-closed-by-user') {
        // User cancelled or closed the popup, don't log an error or show message
        return;
      }
      console.error('Login error:', error);
      if (error.code === 'auth/unauthorized-domain') {
        setLoginError('This domain is not authorized in Firebase. Please add your Vercel domain to the "Authorized Domains" list in the Firebase Console.');
      } else {
        setLoginError('Login failed: ' + (error.message || 'Unknown error'));
      }
    }
  };

  const handleGuestLogin = async () => {
    if (guestGamePlayed) {
      showToast("You have already played your free guest game. Please sign in with Google to continue playing!");
      return;
    }
    setLoginError(null);
    try {
      await signInAnonymously(auth);
      trackEvent('login', { method: 'guest' });
    } catch (error: any) {
      console.error('Guest login error:', error);
      if (error.code === 'auth/admin-restricted-operation') {
        setLoginError('Guest Mode (Anonymous Auth) is not enabled in your Firebase Console. \n\nTo fix this:\n1. Go to Firebase Console > Authentication > Sign-in method\n2. Click "Add new provider"\n3. Select "Anonymous" and click "Enable"\n4. Save and try again.');
      } else {
        setLoginError('Guest login failed: ' + (error.message || 'Unknown error'));
      }
    }
  };

  const isAdmin = isAdminEmail(user?.email) || isAdminEmail(auth.currentUser?.email);

  const handleDeleteRoom = async (roomId: string) => {
    if (!isAdmin) return;
    setDeletingRoomId(roomId);
  };

  const confirmDeleteRoom = async () => {
    if (!deletingRoomId) return;
    
    try {
      await dbService.deleteRoom(deletingRoomId);
      setPublicRooms(prev => prev.filter(r => r.roomId !== deletingRoomId));
      setDeletingRoomId(null);
    } catch (error) {
      console.error("Failed to delete room:", error);
      showToast("Failed to delete room.");
      setDeletingRoomId(null);
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
    setRoom(null);
  };

  useEffect(() => {
    if (room?.status === 'finished' && user?.role === 'guest') {
      safeSetItem('ipl_guest_played', 'true');
      setGuestGamePlayed(true);
    }
  }, [room?.status, user?.role]);

  // Removed client-side periodic cleanup to prevent Firestore free-tier read quota exhaustion

  const generateRoomId = () => {
    return Math.random().toString(36).substring(2, 8).toUpperCase();
  };

  const handleCreateRoom = async () => {
    if (!user || isCreating) return;
    if (user.role === 'guest' && guestGamePlayed) {
      showToast("You have already played your free guest game. Please sign in with Google to continue playing!");
      return;
    }
    setIsCreating(true);
    try {
      const roomId = generateRoomId();
      
      const players: any = { [user.uid]: { uid: user.uid, displayName: user.displayName, photoURL: user.photoURL } };
      const squads: any = { [user.uid]: [] };
      const purses: any = { [user.uid]: 10000 };

      const newRoom: Room = {
        roomId,
        title: `${user.displayName}'s Auction`,
        hostId: user.uid,
        playersCount: createOptions.players,
        revealTimer: createOptions.timer,
        isPublic: createOptions.isPublic,
        status: 'waiting',
        players,
        squads,
        purses,
        auctionedPlayerIds: [],
        skipVotes: [],
        createdAt: null
      };
      await dbService.createRoom(newRoom);
      setRoom(newRoom);
      trackEvent('room_created', {
        is_public: createOptions.isPublic,
        players_count: createOptions.players,
        timer_seconds: createOptions.timer,
      });
    } catch (error) {
      console.error('Failed to create room:', error);
      showToast(error instanceof Error ? error.message : String(error), 'Failed to create room. Please try again.');
    } finally {
      setIsCreating(false);
    }
  };

  const handlePlaySolo = async () => {
    if (!user || isCreating) return;
    if (user.role === 'guest' && guestGamePlayed) {
      showToast("You have already played your free guest game. Please sign in with Google to continue playing!");
      return;
    }
    setIsCreating(true);
    try {
      const roomId = `solo_${generateRoomId()}`;
      
      // Solo mode: 1 human + 1 bot (total 2 players)
      const players: any = { [user.uid]: { uid: user.uid, displayName: user.displayName, photoURL: user.photoURL } };
      const squads: any = { [user.uid]: [] };
      const purses: any = { [user.uid]: 10000 };

      const botUid = `bot_${roomId}_1`;
      const bot = { 
        uid: botUid, 
        displayName: `Expert Bot`, 
        photoURL: `https://api.dicebear.com/7.x/bottts/svg?seed=${botUid}`, 
        isBot: true 
      };
      players[bot.uid] = bot;
      squads[bot.uid] = [];
      purses[bot.uid] = 10000;

      const newRoom: Room = {
        roomId,
        title: `${user.displayName}'s Solo Auction`,
        hostId: user.uid,
        playersCount: 2,
        revealTimer: 10, // Faster timer for solo
        isPublic: false,
        status: 'active', // Start immediately
        players,
        squads,
        purses,
        auctionedPlayerIds: [],
        skipVotes: [],
        createdAt: null
      };
      await dbService.createRoom(newRoom);
      setRoom(newRoom);
      trackEvent('solo_auction_started', { mode: 'solo_bot' });
    } catch (error) {
      console.error('Failed to start solo game:', error);
      showToast('Failed to start solo game. Please try again.');
    } finally {
      setIsCreating(false);
    }
  };

  const handleJoinRoomById = async (id: string) => {
    if (!user) return;
    if (user.role === 'guest' && guestGamePlayed) {
      showToast("You have already played your free guest game. Please sign in with Google to continue playing!");
      return;
    }
    try {
      const existingRoom = await dbService.getRoom(id.toUpperCase());
      if (!existingRoom) {
        showToast("Room not found! Check the 6-character room code.");
        return;
      }
      const existingPlayers = existingRoom.players || {};
      const playersArr = Object.values(existingPlayers);
      
      // If already in room, just set it and return
      if (existingPlayers[user.uid]) {
        setRoom(existingRoom);
        return;
      }

      if (playersArr.length >= existingRoom.playersCount) {
        showToast("Room is full!");
        return;
      }

      await dbService.joinRoom(existingRoom.roomId, user);
      setRoom({ 
        ...existingRoom, 
        players: { ...existingPlayers, [user.uid]: { uid: user.uid, displayName: user.displayName, photoURL: user.photoURL } },
        squads: { ...(existingRoom.squads || {}), [user.uid]: [] },
        purses: { ...(existingRoom.purses || {}), [user.uid]: 10000 }
      });
      trackEvent('room_joined', { is_public: Boolean(existingRoom.isPublic) });
    } catch (err) {
      console.error('Failed to join room:', err);
      showToast(err instanceof Error ? err.message : String(err), 'Could not join room right now. Please try again.');
    }
  };

  const handleJoinRoom = async () => {
    if (!user || !joinCode) return;
    await handleJoinRoomById(joinCode);
  };

  const handleEnterLiveTournament = async (roomId: string, eventId?: string) => {
    if (!user) {
      setPendingOpenRoomsAfterLogin(true);
      await handleLogin();
      return;
    }
    try {
      const { room: liveRoom, reason } = await eventService.ensureUserInLiveTournamentRoom(
        roomId,
        user,
        eventId
      );
      if (!liveRoom) {
        showToast(reason || 'The live Mini Auction room has not launched yet. Starts soon!');
        return;
      }
      setRoom(liveRoom);
    } catch (err) {
      console.error('Failed to enter live tournament:', err);
      showToast(err instanceof Error ? err.message : String(err), 'Could not connect to live tournament room. Please try again.');
    }
  };

  const handlePromoBookNow = () => {
    setShowMiniPromo(false);
    if (room) {
      setRoom(null);
    }
    if (!user) {
      setPendingOpenRoomsAfterLogin(true);
      handleLogin();
      return;
    }
    setCurrentView('play');
    setOpenMiniSelectorSignal((n) => n + 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLeaveRoom = async () => {
    if (!room || !user) return;
    dbService.flushPendingUserWrites(user.uid).catch(() => {});
    const playersArr = Object.values(room.players || {}) as any[];
    const humanPlayers = playersArr.filter(p => !p.isBot);
    safeRemoveItem('activeRoomId');
    if (room.hostId === user.uid && room.status === 'waiting' && humanPlayers.length <= 1) {
      await dbService.deleteRoom(room.roomId).catch(() => {});
    } else {
      await dbService.leaveRoom(room.roomId, user.uid);
    }
    setRoom(null);
  };

  const handleVoteTerminate = async () => {
    if (!room || !user) return;
    const humanPlayers = (Object.values(room.players || {}) as any[]).filter(p => !p.isBot);
    const currentVotes = room.terminateVotes || [];
    const isLocalOrSolo =
      room.roomId.startsWith('solo_') ||
      room.roomId.startsWith('local_') ||
      humanPlayers.length <= 1;
    const reachesUnanimous =
      humanPlayers.length > 0 &&
      (currentVotes.includes(user.uid)
        ? currentVotes.length >= humanPlayers.length
        : currentVotes.length + 1 >= humanPlayers.length);

    if (isLocalOrSolo || reachesUnanimous) {
      safeRemoveItem('activeRoomId');
      dbService.flushPendingUserWrites(user.uid).catch(() => {});
      // Immediately transition UI to finished results even if offline/slow network
      setRoom((prev) =>
        prev && prev.roomId === room.roomId
          ? {
              ...prev,
              status: 'finished',
              currentPlayerId: null,
              currentBidderId: null,
              currentBidAmount: 0,
              timerEnd: null,
              skipVotes: [],
            }
          : prev
      );
      try {
        await dbService.terminateRoom(room.roomId);
      } catch (err) {
        console.warn('Terminate room sync fallback:', err);
      }
    } else {
      try {
        await dbService.voteToTerminate(room.roomId, user.uid);
      } catch (err) {
        console.error('Failed to submit terminate vote:', err);
        showToast('Could not submit terminate vote. Please try again.');
      }
    }
  };

  useEffect(() => {
    if (room && room.status === 'active') {
      const humanPlayers = (Object.values(room.players || {}) as any[]).filter(p => !p.isBot);
      const votes = room.terminateVotes || [];
      if (votes.length >= humanPlayers.length && humanPlayers.length > 0) {
        const isLocal = room.roomId.startsWith('solo_') || room.roomId.startsWith('local_');
        if (isLocal || room.hostId === user?.uid) {
          dbService.terminateRoom(room.roomId).catch(() => {});
        }
      }
    }
  }, [room?.terminateVotes, room?.players, room?.status, room?.roomId, room?.hostId, user?.uid]);

  const routeFallback = (
    <div className="min-h-screen bg-[#07090e] flex items-center justify-center">
      <div className="w-12 h-12 border-4 border-cyan-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  // Render Trust & Legal Pages immediately (/about, /privacy-policy, /terms-of-service, /contact, /disclaimer)
  if (LEGAL_PAGES[currentPath]) {
    return (
      <div className={isDarkMode ? 'bg-[#07090e] text-white' : 'bg-slate-50 text-slate-900'}>
        <Suspense fallback={routeFallback}>
          <LegalPage
            page={LEGAL_PAGES[currentPath]}
            onNavigate={navigateTo}
            onStartPlay={() => navigateTo('/')}
            onOpenCookieSettings={() => setShowCookieSettings(true)}
          />
        </Suspense>
        <CookieConsentBanner
          forceOpen={showCookieSettings}
          onCloseForceOpen={() => setShowCookieSettings(false)}
          onNavigate={navigateTo}
        />
      </div>
    );
  }

  // Render Master SEO Hub immediately (never block SEO pages behind auth loading spinner)
  if (currentPath === '/cricket-auction-hub') {
    return (
      <div className={isDarkMode ? 'bg-[#07090e] text-white' : 'bg-slate-50 text-slate-900'}>
        {room && (
          <div className="bg-gradient-to-r from-cyan-500 to-blue-500 text-black font-black text-xs py-2.5 px-4 flex items-center justify-between sticky top-0 z-[70] shadow-lg">
            <span>⚡ You have an active auction in room #{room.roomId} ({room.status})</span>
            <button
              onClick={() => navigateTo('/')}
              className="bg-black text-white hover:bg-slate-900 px-3.5 py-1 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all"
            >
              Return to Table
            </button>
          </div>
        )}
        <Suspense fallback={routeFallback}>
          <SeoHubPage
            onNavigate={navigateTo}
            onStartPlay={() => navigateTo('/')}
            onOpenCookieSettings={() => setShowCookieSettings(true)}
          />
        </Suspense>
        <CookieConsentBanner
          forceOpen={showCookieSettings}
          onCloseForceOpen={() => setShowCookieSettings(false)}
          onNavigate={navigateTo}
        />
      </div>
    );
  }

  // Render individual SEO Landing Page immediately without waiting on Firebase Auth
  if (SEO_PAGES[currentPath]) {
    return (
      <div className={isDarkMode ? 'bg-[#07090e] text-white' : 'bg-slate-50 text-slate-900'}>
        {room && (
          <div className="bg-gradient-to-r from-cyan-500 to-blue-500 text-black font-black text-xs py-2.5 px-4 flex items-center justify-between sticky top-0 z-[70] shadow-lg">
            <span>⚡ You have an active auction in room #{room.roomId} ({room.status})</span>
            <button
              onClick={() => navigateTo('/')}
              className="bg-black text-white hover:bg-slate-900 px-3.5 py-1 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all"
            >
              Return to Table
            </button>
          </div>
        )}
        <Suspense fallback={routeFallback}>
          <SeoLandingPage
            page={SEO_PAGES[currentPath]}
            onNavigate={navigateTo}
            onStartPlay={() => navigateTo('/')}
            onOpenCookieSettings={() => setShowCookieSettings(true)}
          />
        </Suspense>
        <CookieConsentBanner
          forceOpen={showCookieSettings}
          onCloseForceOpen={() => setShowCookieSettings(false)}
          onNavigate={navigateTo}
        />
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#050505] flex items-center justify-center">
        <div className="relative">
          <div className="w-24 h-24 border-4 border-white/10 rounded-full"></div>
          <div className="w-24 h-24 border-4 border-cyan-500 border-t-transparent rounded-full animate-spin absolute inset-0"></div>
          <div className="absolute inset-0 flex items-center justify-center">
            <Trophy className="w-8 h-8 text-cyan-500 animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen ${isDarkMode ? 'bg-[#050505] text-white' : 'bg-slate-50 text-slate-900'} transition-colors duration-500`}>
      {!user ? (
        <div className="min-h-[100dvh] flex flex-col items-center p-4 sm:p-6 relative overflow-x-clip">
          {/* Lightweight Hardware-Accelerated Background Glow (Zero Blur Jank) */}
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_15%_10%,rgba(6,182,212,0.12),transparent_42%),radial-gradient(circle_at_85%_88%,rgba(168,85,247,0.12),transparent_42%)]"></div>

          <motion.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            className="w-full max-w-6xl relative z-10 pt-12 md:pt-20"
          >
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
              <div className="flex flex-col items-center lg:items-start">
                <motion.div 
                  animate={{ rotate: [0, 10, -10, 0] }}
                  transition={{ duration: 4, repeat: Infinity }}
                  className="w-20 h-20 bg-gradient-to-br from-cyan-400 to-purple-600 rounded-[1.5rem] flex items-center justify-center mb-8 shadow-[0_0_50px_rgba(0,242,255,0.3)]"
                >
                  <Trophy className="w-10 h-10 text-white" />
                </motion.div>
                
                <h1 className="text-[12vw] lg:text-[80px] font-black leading-[0.9] uppercase tracking-tighter text-center lg:text-left mb-8 font-display">
                  IPL Auction Simulator<br/>
                  <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-purple-500 to-pink-500">
                    Bid. Build. Win.
                  </span>
                </h1>
                
                <p className="text-slate-500 font-bold uppercase tracking-[0.3em] text-xs md:text-sm mb-12 text-center lg:text-left max-w-lg">
                  The Ultimate Real-Time Multiplayer Experience for the Next Generation of Fans. Join thousands of players in the most realistic IPL auction simulation.
                </p>
                
                <div className="flex flex-col sm:flex-row gap-4 w-full max-w-md">
                  <motion.button 
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={handleLogin}
                    className="flex-1 group relative px-8 py-5 rounded-2xl bg-white text-black font-black text-sm tracking-widest uppercase flex items-center justify-center gap-3 overflow-hidden shadow-2xl"
                  >
                    <div className="absolute inset-0 bg-gradient-to-r from-cyan-400 to-purple-600 opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
                    <span className="relative z-10 group-hover:text-white transition-colors">Sign in with Google</span>
                    <LogIn className="w-5 h-5 relative z-10 group-hover:text-white transition-colors" />
                  </motion.button>

                  <motion.button 
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={handleGuestLogin}
                    disabled={guestGamePlayed}
                    className={`flex-1 px-8 py-5 rounded-2xl glass font-black text-sm tracking-widest uppercase flex items-center justify-center gap-3 transition-all ${guestGamePlayed ? 'opacity-50 grayscale cursor-not-allowed' : 'hover:bg-white/10 text-white'}`}
                  >
                    <span>{guestGamePlayed ? 'Guest Limit Reached' : 'Play as Guest'}</span>
                    <Play className="w-5 h-5" />
                  </motion.button>
                </div>

                {guestGamePlayed && (
                  <p className="mt-4 text-[10px] font-black text-orange-400 uppercase tracking-widest">
                    Free guest game used. Please sign in to continue!
                  </p>
                )}

                {loginError && (
                  <div className="mt-8 max-w-md w-full p-6 rounded-3xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm font-medium text-center space-y-2">
                    <p>{loginError}</p>
                  </div>
                )}
                <div className="mt-12 hidden lg:block">
                  <div className="relative">
                    <div className="absolute -inset-4 bg-gradient-to-r from-cyan-500 to-purple-600 rounded-[3rem] blur-2xl opacity-20 animate-pulse"></div>
                    <div className="relative glass-dark rounded-[2.5rem] p-4 border border-white/10 scale-90 origin-left">
                      <div className="flex items-center gap-4 mb-4">
                        <div className="w-3 h-3 rounded-full bg-red-500 animate-pulse"></div>
                        <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">Live Preview</span>
                      </div>
                      <div className="flex gap-6">
                        <div className="w-48 aspect-[3/4] rounded-3xl bg-gradient-to-br from-yellow-400 to-yellow-600 p-1">
                          <div className="w-full h-full rounded-[1.4rem] bg-[#050505] overflow-hidden flex flex-col">
                            <div className="h-1/2 bg-slate-800 relative">
                              <div className="absolute inset-0 flex items-center justify-center">
                                <Star className="w-12 h-12 text-yellow-400/20" />
                              </div>
                            </div>
                            <div className="p-4 flex-1 flex flex-col justify-between">
                              <div>
                                <div className="h-4 w-24 bg-white/10 rounded mb-2"></div>
                                <div className="h-2 w-12 bg-cyan-400/20 rounded"></div>
                              </div>
                              <div className="grid grid-cols-3 gap-2">
                                <div className="h-6 bg-white/5 rounded"></div>
                                <div className="h-6 bg-white/5 rounded"></div>
                                <div className="h-6 bg-white/5 rounded"></div>
                              </div>
                            </div>
                          </div>
                        </div>
                        <div className="flex-1 space-y-4">
                          <div className="p-4 rounded-2xl bg-white/5 border border-white/10">
                            <div className="text-[8px] font-black text-slate-500 uppercase mb-1">Current Bid</div>
                            <div className="text-2xl font-black text-white">₹14.50 Cr</div>
                          </div>
                          <div className="p-4 rounded-2xl bg-white/5 border border-white/10">
                            <div className="text-[8px] font-black text-slate-500 uppercase mb-1">Highest Bidder</div>
                            <div className="flex items-center gap-2">
                              <div className="w-6 h-6 rounded-full bg-purple-500/20"></div>
                              <div className="h-2 w-16 bg-white/20 rounded"></div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-4">
                  <div className="bento-item glass-dark p-6 group hover:border-cyan-400/50 transition-all">
                    <div className="w-12 h-12 rounded-xl bg-cyan-500/10 flex items-center justify-center mb-4">
                      <Zap className="w-6 h-6 text-cyan-400" />
                    </div>
                    <h3 className="text-lg font-black uppercase tracking-tight mb-2">Real-Time Bidding</h3>
                    <p className="text-xs text-slate-500 font-bold leading-relaxed">Experience the thrill of a live auction with millisecond-precision bidding against friends or AI.</p>
                  </div>
                  <div className="bento-item glass-dark p-6 group hover:border-purple-400/50 transition-all">
                    <div className="w-12 h-12 rounded-xl bg-purple-500/10 flex items-center justify-center mb-4">
                      <MessageSquare className="w-6 h-6 text-purple-400" />
                    </div>
                    <h3 className="text-lg font-black uppercase tracking-tight mb-2">Live Chat</h3>
                    <p className="text-xs text-slate-500 font-bold leading-relaxed">Sledge your opponents and discuss strategies in real-time with the built-in game chat.</p>
                  </div>
                </div>
                <div className="space-y-4 pt-0 sm:pt-8">
                  <div className="bento-item glass-dark p-6 group hover:border-orange-400/50 transition-all">
                    <div className="w-12 h-12 rounded-xl bg-orange-500/10 flex items-center justify-center mb-4">
                      <Star className="w-6 h-6 text-orange-400" />
                    </div>
                    <h3 className="text-lg font-black uppercase tracking-tight mb-2">Player Cards</h3>
                    <p className="text-xs text-slate-500 font-bold leading-relaxed">Detailed player stats, auction scores, and high-quality visuals for over 200+ IPL stars.</p>
                  </div>
                  <div className="bento-item glass-dark p-6 group hover:border-green-400/50 transition-all">
                    <div className="w-12 h-12 rounded-xl bg-green-500/10 flex items-center justify-center mb-4">
                      <Shield className="w-6 h-6 text-green-400" />
                    </div>
                    <h3 className="text-lg font-black uppercase tracking-tight mb-2">Smart AI Bots</h3>
                    <p className="text-xs text-slate-500 font-bold leading-relaxed">Challenge our advanced AI strategists that analyze budget and player quality like pro managers.</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-20 grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: 'Purse Cap', value: '₹100 Cr', icon: Wallet },
                { label: 'T20 Stars', value: '200+', icon: Sparkles },
                { label: 'Live Bidding', value: '15s Gavel', icon: Zap },
                { label: 'Multiplayer', value: 'Rooms & Bots', icon: Users },
              ].map((stat) => (
                <div key={stat.label} className="p-6 rounded-3xl bg-white/5 border border-white/5 flex flex-col items-center text-center">
                  <stat.icon className="w-5 h-5 text-slate-500 mb-3" />
                  <div className="text-2xl font-black font-display text-white">{stat.value}</div>
                  <div className="text-[9px] font-black text-slate-500 uppercase tracking-widest mt-1">{stat.label}</div>
                </div>
              ))}
            </div>

            {/* Featured Offline Delhi Event Banner (Auction Pitch Presents: Real Auction) */}
            <div className="mt-14 w-full text-left">
              <OfflineEventBanner
                variant="hero"
                onBookTicket={() => setShowOfflineEventModal(true)}
                onNavigate={navigateTo}
              />
            </div>

            {/* Live Pinned IPL Mini & Mega Auction Events visible directly on Landing Page */}
            <div className="mt-12 w-full text-left">
              <Suspense fallback={null}>
                <PinnedTournamentEvents
                  user={null}
                  maxDisplay={3}
                  onRequireLogin={() => {
                    setPendingOpenRoomsAfterLogin(true);
                    handleLogin();
                  }}
                  onEnterLiveTournament={handleEnterLiveTournament}
                  onNotify={showToast}
                />
              </Suspense>
            </div>

            {/* Public Cricket Auction Knowledge Base & SEO Guides */}
            <div className="mt-16 w-full max-w-4xl p-6 sm:p-8 rounded-3xl bg-white/5 border border-white/10 text-center">
              <span className="text-[10px] font-black text-cyan-400 uppercase tracking-[0.25em] block mb-2">Cricket Auction Knowledge Base &amp; Delhi Event</span>
              <h3 className="text-xl sm:text-2xl font-black text-white uppercase tracking-tight mb-3 font-display">Master the IPL Auction Dynamics</h3>
              <p className="text-xs text-slate-400 max-w-xl mx-auto mb-6">
                Explore in-depth auction strategies, team builder formulas, Delhi offline event tickets organized by Divye Lalwani (Founder of numystic.in), and gavel tactics.
              </p>
              
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-6">
                <a
                  href="/offline-ipl-auction-delhi"
                  onClick={(e) => { e.preventDefault(); navigateTo('/offline-ipl-auction-delhi'); }}
                  className="p-3.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-amber-300 text-xs font-bold text-center transition-all col-span-2 sm:col-span-1"
                >
                  ★ Real Auction Delhi (₹999)
                </a>
                <a
                  href="/divye-lalwani-auction-pitch"
                  onClick={(e) => { e.preventDefault(); navigateTo('/divye-lalwani-auction-pitch'); }}
                  className="p-3.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white text-xs font-bold text-center transition-all"
                >
                  Divye Lalwani · numystic.in
                </a>
                <a
                  href="/offline-cricket-auction-tickets"
                  onClick={(e) => { e.preventDefault(); navigateTo('/offline-cricket-auction-tickets'); }}
                  className="p-3.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white text-xs font-bold text-center transition-all"
                >
                  Delhi Event Tickets &amp; Refund
                </a>
                <a
                  href="/cricket-auction-hub"
                  onClick={(e) => { e.preventDefault(); navigateTo('/cricket-auction-hub'); }}
                  className="p-3.5 rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 text-cyan-400 text-xs font-bold text-center transition-all"
                >
                  ★ Master Topic Hub
                </a>
                <a
                  href="/ipl-auction-game"
                  onClick={(e) => { e.preventDefault(); navigateTo('/ipl-auction-game'); }}
                  className="p-3.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white text-xs font-bold text-center transition-all"
                >
                  IPL Auction Game
                </a>
                <a
                  href="/best-ipl-auction-game"
                  onClick={(e) => { e.preventDefault(); navigateTo('/best-ipl-auction-game'); }}
                  className="p-3.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white text-xs font-bold text-center transition-all"
                >
                  Best IPL Auction Game
                </a>
              </div>

              <a
                href="/cricket-auction-hub"
                onClick={(e) => { e.preventDefault(); navigateTo('/cricket-auction-hub'); }}
                className="inline-flex items-center gap-1.5 text-xs font-black text-cyan-400 hover:text-white uppercase tracking-wider transition-colors"
              >
                <span>View All {SEO_SLUGS.length} Cricket Auction &amp; Event Guides</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </a>
            </div>

            {/* Editorial Overview: How Auction Pitch Works (Helpful User Guide & Publisher Content) */}
            <section aria-label="How Auction Pitch Works" className="mt-12 w-full max-w-4xl mx-auto p-6 sm:p-8 rounded-3xl bg-white/[0.03] border border-white/10 text-left">
              <span className="text-[10px] font-black text-cyan-400 uppercase tracking-[0.25em] block mb-2">
                How It Works
              </span>
              <h2 className="text-xl sm:text-2xl font-black text-white uppercase tracking-tight mb-4 font-display">
                Live ₹100 Crore Cricket Auction Simulation in 3 Steps
              </h2>
              <p className="text-xs sm:text-sm text-slate-400 leading-relaxed mb-6">
                Auction Pitch is an independent, free-to-play browser simulation where cricket fans manage virtual franchise budgets, scout T20 player statistics, and compete under a live countdown gavel with friends or adaptive AI bots. No real money or app downloads are involved.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs text-slate-300">
                <div className="p-4 rounded-2xl bg-white/5 border border-white/5">
                  <div className="text-cyan-400 font-black font-display text-lg mb-1">01. Create or Join</div>
                  <p className="text-slate-400 leading-relaxed">
                    Start solo against budget-aware AI bots or share a private 6-character room code with friends on WhatsApp or Telegram.
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-white/5 border border-white/5">
                  <div className="text-cyan-400 font-black font-display text-lg mb-1">02. Bid Under the Clock</div>
                  <p className="text-slate-400 leading-relaxed">
                    Evaluate Batters, Bowlers, All-Rounders, and Keepers by strike rate, economy, and Auction Score while guarding your ₹100 Cr purse.
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-white/5 border border-white/5">
                  <div className="text-cyan-400 font-black font-display text-lg mb-1">03. Win on Squad Points</div>
                  <p className="text-slate-400 leading-relaxed">
                    Every signed cricketer adds their Auction Score to your franchise tally. Outscore rivals and climb the global Hall of Fame.
                  </p>
                </div>
              </div>
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-400/25 text-emerald-200 font-semibold">
                  {AUCTION_FORMAT_RULES.miniFull}
                </div>
                <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-400/25 text-amber-200 font-semibold">
                  {AUCTION_FORMAT_RULES.megaFull}
                </div>
              </div>
            </section>
            
            {/* Public Legal & Trust Footer */}
            <footer className="mt-14 w-full max-w-4xl mx-auto pt-8 border-t border-white/10 flex flex-col items-center gap-4 pb-12 text-center">
              <nav aria-label="Footer Legal Links" className="flex flex-wrap items-center justify-center gap-5 text-xs font-bold text-slate-400">
                <a href="/about" onClick={(e) => { e.preventDefault(); navigateTo('/about'); }} className="hover:text-white transition-colors">
                  About Us
                </a>
                <a href="/privacy-policy" onClick={(e) => { e.preventDefault(); navigateTo('/privacy-policy'); }} className="hover:text-white transition-colors">
                  Privacy Policy
                </a>
                <a href="/terms-of-service" onClick={(e) => { e.preventDefault(); navigateTo('/terms-of-service'); }} className="hover:text-white transition-colors">
                  Terms of Service
                </a>
                <a href="/disclaimer" onClick={(e) => { e.preventDefault(); navigateTo('/disclaimer'); }} className="hover:text-white transition-colors">
                  Disclaimer
                </a>
                <a href="/contact" onClick={(e) => { e.preventDefault(); navigateTo('/contact'); }} className="hover:text-white transition-colors">
                  Contact Us
                </a>
                <button
                  type="button"
                  onClick={() => setShowCookieSettings(true)}
                  className="inline-flex items-center gap-1 hover:text-cyan-400 transition-colors cursor-pointer"
                >
                  <Cookie className="w-3.5 h-3.5" />
                  <span>Cookie Settings</span>
                </button>
              </nav>

              <a 
                href="mailto:divye0005@gmail.com?subject=Auction%20Pitch%20Feedback"
                className="text-[11px] font-black text-slate-500 uppercase tracking-[0.2em] hover:text-cyan-400 transition-all flex items-center gap-2 group"
              >
                <Mail className="w-4 h-4" />
                divye0005@gmail.com
              </a>

              <p className="text-[10px] text-slate-500 max-w-xl">
                Auction Pitch &amp; Real Auction Delhi — Organized by Divye Lalwani (Founder,{' '}
                <a href="https://numystic.in" target="_blank" rel="noopener noreferrer" className="text-cyan-400 hover:underline">
                  numystic.in
                </a>
                ). Offline event tickets carry a 100% refund guarantee if required responses are not met. Not affiliated with BCCI or IPL.
              </p>
            </footer>
          </motion.div>
        </div>
      ) : !room ? (
        <div className="min-h-[100dvh] flex flex-col p-4 sm:p-8 max-w-5xl mx-auto">
          {/* Header (Desktop Only) */}
          <div className="hidden md:flex items-center justify-between mt-12 mb-20">
            <div className="flex items-center gap-5">
              <div className="relative cursor-pointer group" onClick={() => setCurrentView('profile')}>
                <img src={user.photoURL} className="w-16 h-16 rounded-[1.5rem] border-2 border-cyan-500/50 p-1 group-hover:border-cyan-400 transition-all" alt="" />
                <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-green-500 rounded-full border-4 border-[#050505]"></div>
              </div>
              <div className="flex flex-col">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-widest">Welcome, Champ</span>
                <span className="text-2xl font-black uppercase font-display tracking-tight">{user.displayName}</span>
              </div>
            </div>

            <div className="flex items-center gap-4">
              {isAdmin && (
                <button
                  onClick={() => setCurrentView('review')}
                  className={`flex items-center gap-2 px-5 py-3.5 rounded-2xl border font-black text-xs uppercase tracking-wider transition-all ${
                    currentView === 'review'
                      ? 'bg-emerald-400 text-black border-emerald-400'
                      : 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300 hover:bg-emerald-500/25'
                  }`}
                  title="Admin Payment Review Console"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>Review</span>
                </button>
              )}
              <button 
                onClick={() => {
                  setSelectedTipAmount(50);
                  setShowSupportModal(true);
                }}
                className="flex items-center gap-2 px-5 py-3.5 rounded-2xl bg-gradient-to-r from-amber-500/20 via-yellow-500/20 to-orange-500/20 border border-yellow-500/40 text-yellow-400 hover:from-amber-500/30 hover:to-yellow-500/30 hover:scale-105 active:scale-95 transition-all font-black text-xs uppercase tracking-wider shadow-[0_0_20px_rgba(234,179,8,0.2)]"
                title="Support & Donate"
              >
                <Heart className="w-4 h-4 fill-yellow-400 text-yellow-400 animate-pulse" />
                <span>Support / Donate</span>
              </button>
              <button 
                onClick={() => setShowShareModal(true)}
                className="p-4 rounded-2xl glass text-cyan-400 hover:bg-cyan-500/10 transition-all"
                title="Share"
              >
                <Share2 className="w-6 h-6" />
              </button>
              <button 
                onClick={() => setIsMuted(!isMuted)} 
                className={`p-4 rounded-2xl glass transition-all ${isMuted ? 'text-red-500 bg-red-500/10' : 'text-cyan-500 hover:bg-cyan-500/10'}`}
                title={isMuted ? "Unmute" : "Mute"}
              >
                {isMuted ? <VolumeX className="w-6 h-6" /> : <Volume2 className="w-6 h-6" />}
              </button>
              <button 
                onClick={handleLogout} 
                className="p-4 rounded-2xl glass text-slate-500 hover:text-red-500 hover:bg-red-500/10 transition-all"
              >
                <LogOut className="w-6 h-6" />
              </button>
            </div>
          </div>

          {/* Mobile Header */}
          <div className="md:hidden flex items-center justify-between mt-3 mb-7">
            <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tighter font-display text-cyan-400">Auction Pitch</h1>
            <div className="flex items-center gap-2 sm:gap-3">
              {isAdmin && (
                <button
                  onClick={() => setCurrentView('review')}
                  className={`p-3 rounded-xl border flex items-center gap-1 text-xs font-black ${
                    currentView === 'review'
                      ? 'bg-emerald-400 text-black border-emerald-400'
                      : 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300'
                  }`}
                  title="Admin Console"
                >
                  <ShieldCheck className="w-4 h-4" />
                </button>
              )}
              <button 
                onClick={() => {
                  setSelectedTipAmount(50);
                  setShowSupportModal(true);
                }}
                className="p-3 rounded-xl bg-gradient-to-r from-amber-500/20 to-yellow-500/20 border border-yellow-500/40 text-yellow-400 flex items-center gap-1.5 text-xs font-black"
                title="Support & Donate"
              >
                <Heart className="w-4 h-4 fill-yellow-400 text-yellow-400 animate-pulse" />
                <span className="hidden sm:inline">Donate</span>
              </button>
              <button 
                onClick={() => setShowShareModal(true)}
                className="p-3 rounded-xl glass text-cyan-400"
              >
                <Share2 className="w-5 h-5" />
              </button>
              <button 
                onClick={() => setIsMuted(!isMuted)} 
                className={`p-3 rounded-xl glass transition-all ${isMuted ? 'text-red-500' : 'text-cyan-500'}`}
              >
                {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
              </button>
              <button 
                onClick={handleLogout} 
                className="p-3 rounded-xl glass text-slate-500"
              >
                <LogOut className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="flex-1 pb-24 md:pb-0">
            {currentView === 'leaderboard' ? (
              <div className="space-y-6">
                <Suspense fallback={routeFallback}>
                  <Leaderboard 
                    onBack={() => setCurrentView('play')} 
                    currentUser={user}
                    currentUserRank={userRank}
                  />
                </Suspense>
                <OfflineEventBanner
                  variant="compact"
                  onBookTicket={() => setShowOfflineEventModal(true)}
                  onNavigate={navigateTo}
                />
              </div>
            ) : currentView === 'profile' ? (
              <div className="flex-1 flex flex-col items-center justify-center py-12">
                <div className="w-full max-w-2xl bento-item glass-dark relative overflow-hidden">
                  <div className="pointer-events-none absolute top-0 right-0 w-64 h-64 bg-[radial-gradient(circle,rgba(168,85,247,0.12),transparent_65%)] -mr-24 -mt-24"></div>
                  
                  <button 
                    onClick={() => setCurrentView('play')}
                    className="absolute top-8 left-8 p-3 rounded-xl glass hover:bg-white/10 transition-all text-slate-400 hover:text-white"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </button>

                  {/* Theme Toggle in Profile */}
                  <button 
                    onClick={() => setIsDarkMode(!isDarkMode)}
                    className="absolute top-8 right-8 p-3 rounded-xl glass text-cyan-400 hover:scale-110 transition-all"
                  >
                    {isDarkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
                  </button>

                  <div className="flex flex-col items-center text-center pt-12 pb-8">
                    <div className="relative mb-8 group">
                      <img src={user.photoURL} className="w-32 h-32 rounded-[2.5rem] border-4 border-cyan-500/30 p-2 object-cover" alt="" />
                      <div className="absolute -bottom-2 -right-2 bg-gradient-to-br from-cyan-400 to-purple-600 p-3 rounded-2xl shadow-xl">
                        <Award className="w-6 h-6 text-white" />
                      </div>
                    </div>
                                   {isEditingProfile ? (
                      <div className="w-full max-w-md space-y-6 mb-8">
                        <div className="flex flex-col items-start gap-2">
                          <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-2">Username</label>
                          <input 
                            type="text"
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-4 text-lg font-black tracking-tight focus:outline-none focus:border-cyan-500 focus:bg-white/10 transition-all"
                            placeholder="Enter unique username"
                          />
                        </div>
                        
                        <div className="flex flex-col items-start gap-4">
                          <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-2">Choose Avatar</label>
                          <div className="grid grid-cols-4 gap-3 w-full">
                            {[
                              'https://api.dicebear.com/7.x/avataaars/svg?seed=Felix',
                              'https://api.dicebear.com/7.x/avataaars/svg?seed=Aneka',
                              'https://api.dicebear.com/7.x/avataaars/svg?seed=Jack',
                              'https://api.dicebear.com/7.x/avataaars/svg?seed=Mimi',
                              'https://api.dicebear.com/7.x/avataaars/svg?seed=Casper',
                              'https://api.dicebear.com/7.x/avataaars/svg?seed=Toby',
                              'https://api.dicebear.com/7.x/avataaars/svg?seed=Luna',
                              'https://api.dicebear.com/7.x/avataaars/svg?seed=Oliver'
                            ].map((avatar) => (
                              <button
                                key={avatar}
                                onClick={() => setEditPhoto(avatar)}
                                className={`relative aspect-square rounded-xl overflow-hidden border-2 transition-all ${editPhoto === avatar ? 'border-cyan-400 scale-110 shadow-lg shadow-cyan-400/20' : 'border-transparent opacity-50 hover:opacity-100'}`}
                              >
                                <img src={avatar} className="w-full h-full object-cover" alt="Avatar" />
                              </button>
                            ))}
                          </div>
                          <div className="w-full flex flex-col gap-2">
                            <span className="text-[9px] font-bold text-slate-600 uppercase text-center">Or provide custom URL</span>
                            <input 
                              type="text"
                              value={editPhoto}
                              onChange={(e) => setEditPhoto(e.target.value)}
                              className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-xs font-medium focus:outline-none focus:border-cyan-500 transition-all"
                              placeholder="https://example.com/photo.jpg"
                            />
                          </div>
                        </div>

                        <div className="flex gap-4 pt-4">
                          <button 
                            onClick={handleUpdateProfile}
                            disabled={isSavingProfile}
                            className="flex-1 py-4 rounded-2xl bg-cyan-500 text-black font-black uppercase tracking-widest text-xs hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50"
                          >
                            {isSavingProfile ? 'Saving...' : 'Save Profile'}
                          </button>
                          <button 
                            onClick={() => setIsEditingProfile(false)}
                            className="flex-1 py-4 rounded-2xl glass text-slate-400 font-black uppercase tracking-widest text-xs hover:bg-white/10 transition-all"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <h2 className="text-4xl font-black uppercase tracking-tighter font-display mb-2">{user.displayName}</h2>
                        <p className="text-slate-500 font-bold uppercase tracking-[0.3em] text-xs mb-8">{user.email || 'Guest Account'}</p>

                        <div className="flex flex-wrap justify-center gap-4 mb-12">
                          {user.role !== 'guest' ? (
                            <button 
                              onClick={() => {
                                setEditName(user.displayName);
                                setEditPhoto(user.photoURL || '');
                                setIsEditingProfile(true);
                              }}
                              className="px-6 py-3 rounded-xl glass hover:bg-white/10 text-white text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2"
                            >
                              <UserIcon className="w-4 h-4" />
                              Edit Profile
                            </button>
                          ) : (
                            <div className="px-6 py-3 rounded-xl bg-orange-500/10 text-orange-400 text-[10px] font-black uppercase tracking-widest flex items-center gap-2">
                              <Shield className="w-4 h-4" />
                              Guest (No Editing)
                            </div>
                          )}
                          <button 
                            onClick={() => setShowHowToPlay(!showHowToPlay)}
                            className="px-6 py-3 rounded-xl glass hover:bg-purple-500/10 text-purple-400 text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2"
                          >
                            <BookOpen className="w-4 h-4" />
                            How to Play
                          </button>
                          <button 
                            onClick={testVoice}
                            className="px-6 py-3 rounded-xl glass hover:bg-cyan-500/10 text-cyan-400 text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2"
                          >
                            <Volume2 className="w-4 h-4" />
                            Test Voice
                          </button>
                        </div>
                        
                        <AnimatePresence>
                          {showHowToPlay && (
                            <motion.div 
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: 'auto' }}
                              exit={{ opacity: 0, height: 0 }}
                              className="w-full mb-8 overflow-hidden"
                            >
                              <div className="p-8 rounded-3xl bg-white/5 border border-cyan-500/20 text-slate-300 text-sm space-y-6 leading-relaxed text-left">
                                <div className="flex flex-col md:flex-row items-center justify-between gap-4 p-6 rounded-2xl bg-white/5 border border-white/10">
                                  <div className="flex flex-col">
                                    <span className="text-xs font-black uppercase text-cyan-400 tracking-wider">Video Tutorial</span>
                                    <span className="text-[10px] font-bold text-slate-400">Watch our quick guide for better understanding</span>
                                  </div>
                                  <a 
                                    href="https://youtube.com/shorts/QCKFZFwpIck?si=pPPDq674_eN4PJex" 
                                    target="_blank" 
                                    rel="noopener noreferrer"
                                    className="flex items-center gap-2 px-6 py-3 rounded-2xl bg-red-500 text-white hover:bg-red-600 transition-all text-[10px] font-black uppercase tracking-widest shadow-lg shadow-red-500/20"
                                  >
                                    <Play className="w-3 h-3 fill-current" />
                                    Watch Now
                                  </a>
                                </div>

                                <div>
                                  <h3 className="text-cyan-400 font-black uppercase tracking-widest text-xs mb-4">Quick Rules</h3>
                                  <ol className="space-y-3 list-decimal list-inside font-bold">
                                    <li><span className="text-emerald-300">{AUCTION_FORMAT_RULES.miniFull}</span></li>
                                    <li><span className="text-amber-300">{AUCTION_FORMAT_RULES.megaFull}</span></li>
                                    <li>Create or join a custom auction room in the Rooms tab using number of players, bid timer, or a friend's 6-character code.</li>
                                    <li>No players available? Play an offline auction anytime on the Play tab against smart AI bots.</li>
                                    <li>Place bids and win to add that player to your dream team — highest total squad score wins!</li>
                                    <li>Track your Best Buy and Most Expensive Buy achievements right on the Play tab and in your Profile.</li>
                                  </ol>
                                </div>
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </>
                    )}

                    <div className="grid grid-cols-2 gap-6 w-full">
                      <div className="p-8 rounded-3xl bg-white/5 border border-white/10 flex flex-col items-center">
                        <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-3">Total Points</span>
                        <div className="text-5xl font-black font-display text-cyan-400">{user.totalWinnings || 0} <span className="text-xl font-bold font-sans">PTS</span></div>
                        <span className="text-[9px] font-bold text-cyan-500/50 uppercase mt-2">Points Earned</span>
                      </div>
                      <div className="p-8 rounded-3xl bg-white/5 border border-white/10 flex flex-col items-center">
                        <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-3">Rank</span>
                        <div className="text-5xl font-black font-display text-purple-400">#{userRank || '--'}</div>
                        <span className="text-[9px] font-bold text-purple-500/50 uppercase mt-2">Global Standing</span>
                      </div>
                    </div>

                    {/* Best Buy & Most Expensive Buy Achievements in Profile */}
                    <div className="w-full mt-6">
                      <BuyAchievementsSection
                        bestBuy={user.bestBuy}
                        mostExpensiveBuy={user.mostExpensiveBuy}
                      />
                    </div>

                    {/* Offline Delhi Event Banner in Profile */}
                    <div className="w-full mt-6">
                      <OfflineEventBanner
                        variant="compact"
                        onBookTicket={() => setShowOfflineEventModal(true)}
                        onNavigate={navigateTo}
                      />
                    </div>

                    {/* Supporter Badge & Donate Card */}
                    <div className="w-full mt-6 p-6 rounded-3xl bg-gradient-to-r from-amber-500/10 via-yellow-500/10 to-orange-500/10 border border-yellow-500/30 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-2xl bg-yellow-400/20 border border-yellow-400/30 flex items-center justify-center flex-shrink-0">
                          <Heart className="w-6 h-6 text-yellow-400 fill-yellow-400 animate-pulse" />
                        </div>
                        <div>
                          <span className="text-[10px] font-black text-yellow-400 uppercase tracking-widest block">VIP Community Supporter</span>
                          <h4 className="text-sm font-black text-white uppercase tracking-tight">Support Server & Dev Costs</h4>
                          <p className="text-xs text-slate-400">Keep Auction Pitch 100% free and lightning-fast with a small UPI tip!</p>
                        </div>
                      </div>
                      <button 
                        onClick={() => {
                          setSelectedTipAmount(50);
                          setShowSupportModal(true);
                        }}
                        className="w-full sm:w-auto px-6 py-3 rounded-2xl bg-gradient-to-r from-yellow-400 to-amber-400 text-black font-black uppercase text-xs tracking-widest hover:scale-105 active:scale-95 transition-all shadow-[0_0_20px_rgba(245,158,11,0.25)] flex items-center justify-center gap-2 flex-shrink-0"
                      >
                        <Wallet className="w-4 h-4" />
                        Tip / Donate
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ) : isAdmin && currentView === 'review' ? (
              <Suspense fallback={routeFallback}>
                <AdminReviewPanel
                  user={user}
                  onLaunchedRoom={(launchedRoom) => {
                    setRoom(launchedRoom);
                  }}
                  onNotify={showToast}
                />
              </Suspense>
            ) : currentView === 'rooms' ? (
              <div className="space-y-6">
                {/* Create / Join Auction Card (Segmented Toggle defaulting to Create) */}
                <div className="bento-item glass-dark space-y-5 text-left">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h2 className="text-2xl sm:text-3xl font-black uppercase tracking-tighter font-display text-white">
                        Create or Join Auction
                      </h2>
                      <p className="text-xs text-slate-400 font-semibold mt-0.5">
                        Host a custom room with friends or join instantly with a room code.
                      </p>
                    </div>

                    {/* Segmented Toggle: Create (Default) | Join */}
                    <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-black/50 border border-white/10 w-full sm:w-56 shrink-0">
                      <button
                        type="button"
                        onClick={() => setRoomsTabMode('create')}
                        className={`py-2.5 px-4 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
                          roomsTabMode === 'create'
                            ? 'bg-cyan-400 text-black shadow-[0_0_16px_rgba(34,211,238,0.3)]'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        Create
                      </button>
                      <button
                        type="button"
                        onClick={() => setRoomsTabMode('join')}
                        className={`py-2.5 px-4 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
                          roomsTabMode === 'join'
                            ? 'bg-purple-500 text-white shadow-[0_0_16px_rgba(168,85,247,0.3)]'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        Join
                      </button>
                    </div>
                  </div>

                  {roomsTabMode === 'create' ? (
                    <div className="space-y-5">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div className="flex flex-col">
                          <span className="text-[11px] text-slate-300 uppercase font-black tracking-widest mb-2.5">
                            Number of Players
                          </span>
                          <div className="grid grid-cols-4 gap-2">
                            {[2, 3, 5, 10].map((n) => (
                              <button
                                key={n}
                                type="button"
                                onClick={() => setCreateOptions({ ...createOptions, players: n })}
                                className={`py-3 rounded-xl text-sm font-black transition-all cursor-pointer ${
                                  createOptions.players === n
                                    ? 'bg-cyan-400 text-black shadow-[0_0_15px_rgba(34,211,238,0.3)]'
                                    : 'bg-white/5 text-slate-400 hover:bg-white/10'
                                }`}
                              >
                                {n}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="flex flex-col">
                          <span className="text-[11px] text-slate-300 uppercase font-black tracking-widest mb-2.5">
                            Bid Timer
                          </span>
                          <div className="grid grid-cols-3 gap-2">
                            {[10, 15, 20].map((n) => (
                              <button
                                key={n}
                                type="button"
                                onClick={() => setCreateOptions({ ...createOptions, timer: n })}
                                className={`py-3 rounded-xl text-sm font-black transition-all cursor-pointer ${
                                  createOptions.timer === n
                                    ? 'bg-purple-500 text-white shadow-[0_0_15px_rgba(168,85,247,0.3)]'
                                    : 'bg-white/5 text-slate-400 hover:bg-white/10'
                                }`}
                              >
                                {n}s
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="flex flex-col">
                          <span className="text-[11px] text-slate-300 uppercase font-black tracking-widest mb-2.5">
                            Room Visibility
                          </span>
                          <div className="grid grid-cols-2 gap-2">
                            {[true, false].map((v) => (
                              <button
                                key={v ? 'public' : 'private'}
                                type="button"
                                onClick={() => setCreateOptions({ ...createOptions, isPublic: v })}
                                className={`py-3 rounded-xl text-sm font-black transition-all cursor-pointer ${
                                  createOptions.isPublic === v
                                    ? 'bg-amber-400 text-black shadow-[0_0_15px_rgba(251,191,36,0.3)]'
                                    : 'bg-white/5 text-slate-400 hover:bg-white/10'
                                }`}
                              >
                                {v ? 'Public' : 'Private'}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={handleCreateRoom}
                        disabled={isCreating}
                        className="w-full py-4 rounded-2xl bg-gradient-to-r from-cyan-400 to-purple-600 text-white font-black text-sm sm:text-base tracking-widest uppercase flex items-center justify-center gap-3 shadow-[0_0_24px_rgba(34,211,238,0.25)] hover:brightness-105 active:scale-[0.99] transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                      >
                        {isCreating ? (
                          <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        ) : (
                          <Plus className="w-5 h-5" />
                        )}
                        <span>
                          {isCreating
                            ? 'Launching...'
                            : createOptions.isPublic
                              ? 'Create Public Auction'
                              : 'Create Private Auction'}
                        </span>
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <p className="text-xs text-slate-400 font-semibold">
                        Enter the 6-character room code shared by your friend to join immediately.
                      </p>
                      <div className="flex flex-col sm:flex-row gap-3">
                        <input
                          type="text"
                          value={joinCode}
                          onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                          maxLength={8}
                          placeholder="ENTER CODE"
                          className="flex-1 bg-white/5 border border-white/15 rounded-2xl px-6 py-4 text-xl font-black tracking-[0.4em] uppercase focus:outline-none focus:border-cyan-400 focus:bg-white/10 transition-all text-center text-white placeholder:text-slate-500"
                        />
                        <button
                          type="button"
                          onClick={handleJoinRoom}
                          disabled={!joinCode.trim()}
                          className="sm:w-48 py-4 px-6 rounded-2xl bg-white text-black font-black text-sm tracking-widest uppercase flex items-center justify-center gap-2 hover:bg-cyan-400 transition-all disabled:opacity-40 cursor-pointer"
                        >
                          <span>Join Now</span>
                          <ChevronRight className="w-5 h-5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Available Created Rooms ONLY (No IPL Mini or Mega Auctions here) */}
                <div className="bento-item glass-dark">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                    <div className="text-left">
                      <h3 className="text-2xl font-black uppercase tracking-tighter font-display text-white">
                        Available Rooms
                      </h3>
                      <p className="text-[11px] font-bold text-slate-500 mt-0.5">
                        Live player-created auction rooms (inactive rooms auto-delete after 1 hr)
                      </p>
                    </div>
                    <div className="flex items-center gap-3 self-start sm:self-auto">
                      <button
                        type="button"
                        onClick={() => fetchPublicRooms(true)}
                        className="px-4 py-2 rounded-xl glass hover:bg-white/10 transition-all text-slate-300 text-[10px] font-black uppercase tracking-widest flex items-center gap-2 cursor-pointer"
                      >
                        <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                        </svg>
                        Refresh
                      </button>
                      <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-green-500/10 text-green-400 text-[10px] font-black uppercase tracking-widest">
                        <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                        {publicRooms.length} Rooms
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    <AnimatePresence mode="popLayout">
                      {publicRooms.map((r, idx) => (
                        <motion.div
                          key={r.roomId}
                          initial={{ opacity: 0, scale: 0.95 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.95 }}
                          transition={{ delay: idx * 0.04 }}
                          className="p-5 rounded-3xl bg-white/5 border border-white/10 hover:border-cyan-400/35 transition-all group flex flex-col justify-between"
                        >
                          <div className="flex items-center justify-between mb-5">
                            <div className="flex flex-col text-left">
                              <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-0.5">
                                {r.title || `Room ${r.roomId}`}
                              </span>
                              <span className="text-xl font-black font-display text-cyan-400">{r.roomId}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              {isAdmin && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleDeleteRoom(r.roomId);
                                  }}
                                  className="p-2 rounded-lg bg-red-500/10 text-red-500 hover:bg-red-500 hover:text-white transition-all z-20 cursor-pointer"
                                  title="Delete Room (Admin Only)"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                              <div className="flex -space-x-3">
                                {(Object.values(r.players || {}) as any[]).slice(0, 3).map((p) => (
                                  <img key={p.uid} src={p.photoURL} className="w-8 h-8 rounded-full border-2 border-[#050505]" alt="" />
                                ))}
                                {Object.values(r.players || {}).length > 3 && (
                                  <div className="w-8 h-8 rounded-full bg-slate-800 border-2 border-[#050505] flex items-center justify-center text-[10px] font-black">
                                    +{Object.values(r.players || {}).length - 3}
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center justify-between mb-5">
                            <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
                              <Users className="w-4 h-4" />
                              {Object.values(r.players || {}).length}/{r.playersCount}
                            </div>
                            <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
                              <Play className="w-4 h-4" />
                              {r.revealTimer}s
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleJoinRoomById(r.roomId)}
                            className="w-full py-3 rounded-xl bg-white/5 group-hover:bg-cyan-400 group-hover:text-black text-white font-black text-[10px] uppercase tracking-widest transition-all cursor-pointer"
                          >
                            Join Auction
                          </button>
                        </motion.div>
                      ))}
                    </AnimatePresence>

                    {publicRooms.length === 0 && (
                      <div className="col-span-full py-10 flex flex-col items-center justify-center text-slate-500 gap-3 opacity-70">
                        <Users className="w-10 h-10" />
                        <p className="text-xs font-black uppercase tracking-widest">
                          No created rooms available right now. Create one above!
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Offline Delhi Event Banner in Rooms Tab */}
                <OfflineEventBanner
                  variant="compact"
                  onBookTicket={() => setShowOfflineEventModal(true)}
                  onNavigate={navigateTo}
                />
              </div>
            ) : (
              /* PLAY TAB — STRICT SEQUENCE: 1) Small Resume Bar -> 2) Pinned Auctions -> 3) Free Offline Auction -> 4) Best Buy & Most Expensive Buy */
              <div className="space-y-4">
                {/* 1. Compact Small Resume Bar (only if an active auction is running) */}
                <AnimatePresence mode="wait">
                  {resumableRoom && (
                    <motion.div
                      key="resume-compact"
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      className="px-4 py-2.5 rounded-2xl bg-gradient-to-r from-cyan-500/20 to-purple-600/20 border border-cyan-400/40 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-xl bg-cyan-500/20 flex items-center justify-center shrink-0">
                          <Zap className="w-4 h-4 text-cyan-400 animate-pulse" />
                        </div>
                        <div className="text-left min-w-0">
                          <div className="text-xs font-black text-white uppercase tracking-tight truncate">
                            Resume Auction · #{resumableRoom.roomId}
                          </div>
                          <div className="text-[10px] font-bold text-slate-300 truncate">
                            {Object.keys(resumableRoom.players || {}).length} Players · Live now
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setRoom(resumableRoom)}
                        className="px-4 py-2 rounded-xl bg-cyan-400 hover:brightness-105 text-black font-black text-[11px] uppercase tracking-wider shrink-0 cursor-pointer"
                      >
                        Resume
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* 2. Pinned Auctions by Admin (silently capped at 3) */}
                <Suspense fallback={null}>
                  <PinnedTournamentEvents
                    user={user}
                    maxDisplay={3}
                    onRequireLogin={() => {
                      setPendingOpenRoomsAfterLogin(true);
                      handleLogin();
                    }}
                    onEnterLiveTournament={handleEnterLiveTournament}
                    onNotify={showToast}
                    openSelectorSignal={openMiniSelectorSignal}
                  />
                </Suspense>

                {/* 3. Free-to-Play Offline Auction */}
                <div className="bento-item bg-gradient-to-br from-emerald-500/12 via-[#0d151d] to-cyan-500/10 border border-emerald-400/35 space-y-4 text-left">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-black text-emerald-400 uppercase tracking-[0.22em] block">
                        Free to Play · Offline Mode
                      </span>
                      <h2 className="text-lg sm:text-2xl font-black uppercase tracking-tight font-display text-white">
                        No Players Available? Play Offline Auction
                      </h2>
                      <p className="text-xs text-slate-300 font-semibold mt-0.5">
                        Pick your free IPL team and bid instantly against smart AI bots — no ticket or wait needed.
                      </p>
                    </div>
                    <span className="text-xs font-bold text-slate-300 shrink-0">
                      ₹125 Cr Purse · 10 IPL Teams
                    </span>
                  </div>

                  <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
                    {IPL_TEAMS.map((team) => {
                      const active = selectedFreeHomeTeam === team.code;
                      return (
                        <button
                          key={team.code}
                          type="button"
                          onClick={() => setSelectedFreeHomeTeam(team.code)}
                          className={`p-2 rounded-xl border flex flex-col items-center gap-1 transition-all cursor-pointer ${
                            active
                              ? 'bg-emerald-400/20 border-emerald-400 text-white scale-[1.03]'
                              : 'bg-black/40 border-white/10 text-slate-400 hover:border-white/25 hover:text-white'
                          }`}
                        >
                          <TeamLogo code={team.code} size={22} />
                          <span className="text-[10px] font-extrabold">{team.code}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleStartFreeTeamGame(selectedFreeHomeTeam, 'mini')}
                      className="flex-1 py-3.5 px-5 rounded-2xl bg-gradient-to-r from-emerald-400 to-cyan-400 hover:brightness-105 active:scale-[0.99] text-black font-black text-xs sm:text-sm uppercase tracking-widest flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg shadow-emerald-500/20"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>Play Offline as {selectedFreeHomeTeam}</span>
                    </button>
                    <button
                      type="button"
                      id="tour-solo-play"
                      onClick={handlePlaySolo}
                      disabled={isCreating}
                      className="sm:w-auto py-3.5 px-5 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2 transition-all disabled:opacity-50 cursor-pointer"
                    >
                      <Zap className="w-4 h-4 text-amber-400" />
                      <span>Quick 1v1 Bot</span>
                    </button>
                  </div>
                </div>

                {/* 4. Best Buy & Most Expensive Buy */}
                <div className="bento-item glass-dark">
                  <BuyAchievementsSection
                    bestBuy={user.bestBuy}
                    mostExpensiveBuy={user.mostExpensiveBuy}
                    compact
                    onViewProfile={() => setCurrentView('profile')}
                  />
                </div>

                {/* 5. Featured Real Auction – Offline Delhi Event Banner */}
                <OfflineEventBanner
                  variant="compact"
                  onBookTicket={() => setShowOfflineEventModal(true)}
                  onNavigate={navigateTo}
                />
              </div>
            )}
          </div>

          {/* Bottom Navigation Bar — Solid high-opacity mobile surface for zero scroll lag */}
          <div className="fixed bottom-0 left-0 right-0 bg-[#070a10]/96 md:backdrop-blur-md border-t border-white/10 px-4 sm:px-6 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] z-50">
            <div className="max-w-md mx-auto flex items-center justify-between">
              <button 
                onClick={() => setCurrentView('play')}
                className={`flex flex-col items-center gap-1 transition-all ${currentView === 'play' ? 'text-cyan-400' : 'text-slate-500'}`}
              >
                <div className={`p-2 rounded-xl ${currentView === 'play' ? 'bg-cyan-400/10' : ''}`}>
                  <Play className="w-6 h-6" />
                </div>
                <span className="text-[9px] font-black uppercase tracking-widest">Play</span>
              </button>
              
              <button 
                onClick={() => setCurrentView('rooms')}
                className={`flex flex-col items-center gap-1 transition-all ${currentView === 'rooms' ? 'text-purple-400' : 'text-slate-500'}`}
              >
                <div className={`p-2 rounded-xl ${currentView === 'rooms' ? 'bg-purple-400/10' : ''}`}>
                  <Users className="w-6 h-6" />
                </div>
                <span className="text-[9px] font-black uppercase tracking-widest">Rooms</span>
              </button>

              <button 
                onClick={() => setCurrentView('leaderboard')}
                className={`flex flex-col items-center gap-1 transition-all ${currentView === 'leaderboard' ? 'text-yellow-400' : 'text-slate-500'}`}
              >
                <div className={`p-2 rounded-xl ${currentView === 'leaderboard' ? 'bg-yellow-400/10' : ''}`}>
                  <Trophy className="w-6 h-6" />
                </div>
                <span className="text-[9px] font-black uppercase tracking-widest">Ranks</span>
              </button>

              <button 
                onClick={() => setCurrentView('profile')}
                className={`flex flex-col items-center gap-1 transition-all ${currentView === 'profile' ? 'text-cyan-400' : 'text-slate-500'}`}
              >
                <div className={`p-2 rounded-xl ${currentView === 'profile' ? 'bg-cyan-400/10' : ''}`}>
                  <UserIcon className="w-6 h-6" />
                </div>
                <span className="text-[9px] font-black uppercase tracking-widest">Profile</span>
              </button>

              {isAdmin && (
                <button
                  onClick={() => setCurrentView('review')}
                  className={`flex flex-col items-center gap-1 transition-all ${currentView === 'review' ? 'text-emerald-400' : 'text-slate-500'}`}
                >
                  <div className={`p-2 rounded-xl ${currentView === 'review' ? 'bg-emerald-400/10' : ''}`}>
                    <ShieldCheck className="w-6 h-6" />
                  </div>
                  <span className="text-[9px] font-black uppercase tracking-widest">Review</span>
                </button>
              )}
            </div>
          </div>

          {currentView === 'profile' && (
          <div className="mt-14 text-center pb-12 flex flex-col items-center gap-6">
             <button 
                onClick={() => {
                  setShowSupportModal(true);
                  setShowQR(false);
                }}
                className="px-10 py-5 rounded-[2rem] bg-gradient-to-r from-cyan-500/10 via-purple-500/10 to-cyan-500/10 border-2 border-cyan-500/30 hover:border-cyan-400 transition-all group flex items-center gap-4 shadow-[0_0_50px_rgba(34,211,238,0.1)]"
             >
                <ShieldCheck className="w-6 h-6 text-cyan-400 group-hover:scale-110 transition-transform" />
                <div className="flex flex-col items-start">
                  <span className="text-[10px] font-black text-white/40 uppercase tracking-[0.2em] mb-0.5">Beta Support</span>
                  <span className="text-sm font-black text-white uppercase tracking-widest">Feedback & Support</span>
                </div>
                <ChevronRight className="w-5 h-5 text-cyan-400 ml-2" />
             </button>

             <div className="flex flex-col items-center gap-6">
               <div className="flex flex-wrap justify-center gap-4">
                 <a 
                   href="https://www.instagram.com/divyay_18" 
                   target="_blank" 
                   rel="noopener noreferrer"
                   className="px-6 py-3 rounded-2xl bg-white/5 hover:bg-pink-500/20 hover:text-pink-500 transition-all text-slate-300 flex items-center gap-3 border border-white/5"
                 >
                   <Instagram className="w-5 h-5" />
                   <span className="text-xs font-black uppercase tracking-widest">Join Us</span>
                 </a>
                 <a 
                   href="https://t.me/+SFengSbGUOUyNmQ1" 
                   target="_blank" 
                   rel="noopener noreferrer"
                   className="px-6 py-3 rounded-2xl bg-white/5 hover:bg-blue-500/20 hover:text-blue-500 transition-all text-slate-300 flex items-center gap-3 border border-white/5"
                 >
                   <Send className="w-5 h-5" />
                   <span className="text-xs font-black uppercase tracking-widest">Join Us</span>
                 </a>
               </div>
             </div>
             
             {/* Crawlable Internal Links for SEO and Players */}
             <div className="flex flex-wrap justify-center gap-3 text-xs text-slate-400 font-bold max-w-xl mx-auto my-4">
               <a 
                 href="/offline-ipl-auction-delhi"
                 onClick={(e) => { e.preventDefault(); navigateTo('/offline-ipl-auction-delhi'); }}
                 className="text-amber-300 hover:text-amber-200 transition-colors cursor-pointer"
               >
                 Real Auction Delhi (₹999)
               </a>
               <span className="text-slate-600">•</span>
               <a 
                 href="/divye-lalwani-auction-pitch"
                 onClick={(e) => { e.preventDefault(); navigateTo('/divye-lalwani-auction-pitch'); }}
                 className="hover:text-cyan-400 transition-colors cursor-pointer"
               >
                 Divye Lalwani (numystic.in)
               </a>
               <span className="text-slate-600">•</span>
               <a 
                 href="/cricket-auction-hub"
                 onClick={(e) => { e.preventDefault(); navigateTo('/cricket-auction-hub'); }}
                 className="hover:text-cyan-400 transition-colors cursor-pointer"
               >
                 Cricket Auction Hub
               </a>
               <span className="text-slate-600">•</span>
               <a 
                 href="/ipl-auction-game"
                 onClick={(e) => { e.preventDefault(); navigateTo('/ipl-auction-game'); }}
                 className="hover:text-cyan-400 transition-colors cursor-pointer"
               >
                 IPL Auction Game
               </a>
               <span className="text-slate-600">•</span>
               <a 
                 href="/ipl-auction-strategy"
                 onClick={(e) => { e.preventDefault(); navigateTo('/ipl-auction-strategy'); }}
                 className="hover:text-cyan-400 transition-colors cursor-pointer"
               >
                 Auction Strategy
               </a>
             </div>

              {/* Legal & Trust Footer Links */}
              <div className="flex flex-wrap justify-center gap-4 text-[11px] text-slate-500 font-bold max-w-xl mx-auto">
                <a href="/about" onClick={(e) => { e.preventDefault(); navigateTo('/about'); }} className="hover:text-white transition-colors">
                  About
                </a>
                <a href="/privacy-policy" onClick={(e) => { e.preventDefault(); navigateTo('/privacy-policy'); }} className="hover:text-white transition-colors">
                  Privacy Policy
                </a>
                <a href="/terms-of-service" onClick={(e) => { e.preventDefault(); navigateTo('/terms-of-service'); }} className="hover:text-white transition-colors">
                  Terms
                </a>
                <a href="/disclaimer" onClick={(e) => { e.preventDefault(); navigateTo('/disclaimer'); }} className="hover:text-white transition-colors">
                  Disclaimer
                </a>
                <a href="/contact" onClick={(e) => { e.preventDefault(); navigateTo('/contact'); }} className="hover:text-white transition-colors">
                  Contact
                </a>
                <button
                  type="button"
                  onClick={() => setShowCookieSettings(true)}
                  className="inline-flex items-center gap-1 hover:text-cyan-400 transition-colors cursor-pointer"
                >
                  <Cookie className="w-3 h-3" />
                  <span>Cookie Settings</span>
                </button>
              </div>

             <a 
                href="mailto:divye0005@gmail.com?subject=IPL Auction Donation"
                className="text-[11px] font-black text-slate-500 uppercase tracking-[0.2em] hover:text-cyan-400 transition-all flex items-center justify-center gap-3"
              >
                <Mail className="w-4 h-4" />
                Support the developer
              </a>
          </div>
          )}
        </div>
      ) : (
        <div className="min-h-[100dvh] flex flex-col">
          {room.status === 'waiting' ? (
            <RoomLobby 
              room={room} 
              user={user} 
              onLeave={handleLeaveRoom}
              onShowSupport={() => setShowSupportModal(true)}
            />
          ) : room.status === 'active' ? (
            <AuctionGameplay 
              room={room} 
              user={user} 
              setRoom={setRoom}
              allPlayers={IPL_PLAYERS} 
              isMuted={isMuted}
              onToggleMute={() => setIsMuted(!isMuted)}
              onQuit={() => {
                dbService.flushPendingUserWrites(user.uid).catch(() => {});
                setRoom(null);
              }} 
              onVoteTerminate={handleVoteTerminate}

            />
          ) : (
            <Suspense fallback={routeFallback}>
              <ResultsScreen 
                room={room} 
                user={user} 
                allPlayers={IPL_PLAYERS} 
                onHome={() => {
                  const finishedId = room.roomId;
                  const finishedEventId = room.eventId;
                  const wasAutoMini = Boolean(room.isTournament && isAutoMiniEventId(finishedEventId));
                  safeRemoveItem('activeRoomId');
                  if (finishedId.startsWith('solo_') || finishedId.startsWith('local_')) {
                    dbService.deleteRoom(finishedId).catch(() => {});
                  } else if (wasAutoMini) {
                    void eventService.abandonFinishedAutoMiniRoom(finishedEventId, finishedId);
                  }
                  setRoom(null);
                }}
                onShowSupport={() => setShowSupportModal(true)}
                onOpenMiniAuction={() => {
                  const finishedId = room.roomId;
                  const finishedEventId = room.eventId;
                  const wasAutoMini = Boolean(room.isTournament && isAutoMiniEventId(finishedEventId));
                  safeRemoveItem('activeRoomId');
                  if (finishedId.startsWith('solo_') || finishedId.startsWith('local_')) {
                    dbService.deleteRoom(finishedId).catch(() => {});
                  } else if (wasAutoMini) {
                    void eventService.abandonFinishedAutoMiniRoom(finishedEventId, finishedId);
                  }
                  setRoom(null);
                  setCurrentView('play');
                  setOpenMiniSelectorSignal((n) => n + 1);
                }}
                onBookOfflineEvent={() => setShowOfflineEventModal(true)}
                onNavigate={navigateTo}
              />
            </Suspense>
          )}
          
          {room.status !== 'finished' && (
            <ChatPanel
              roomId={room.roomId}
              userId={user.uid}
              userName={user.displayName}
              hasOtherHumans={
                (Object.values(room.players || {}) as any[]).filter((p) => !p.isBot && p.uid !== user.uid).length > 0
              }
            />
          )}
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {deletingRoomId && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
          >
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="w-full max-w-md glass-dark p-8 rounded-[2.5rem] border border-red-500/20 text-center"
            >
              <div className="w-20 h-20 rounded-3xl bg-red-500/10 flex items-center justify-center mx-auto mb-6">
                <Trash2 className="w-10 h-10 text-red-500" />
              </div>
              <h3 className="text-2xl font-black uppercase tracking-tight text-white mb-2">Delete Room?</h3>
              <p className="text-slate-400 font-bold text-sm mb-8">Are you sure you want to delete room <span className="text-red-400">{deletingRoomId}</span>? This action cannot be undone.</p>
              
              <div className="flex flex-col sm:flex-row gap-3">
                <button 
                  onClick={() => setDeletingRoomId(null)}
                  className="flex-1 py-4 rounded-2xl glass hover:bg-white/10 transition-all text-xs font-black uppercase tracking-widest"
                >
                  Cancel
                </button>
                <button 
                  onClick={confirmDeleteRoom}
                  className="flex-1 py-4 rounded-2xl bg-red-500 text-white font-black uppercase tracking-widest hover:bg-red-600 transition-all shadow-[0_0_20px_rgba(239,68,68,0.3)]"
                >
                  Delete Now
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Beta Error Modal */}
      <AnimatePresence>
        {showBetaError && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-black/80 backdrop-blur-md"
          >
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="w-full max-w-md glass-dark p-8 rounded-[2.5rem] border border-red-500/20 text-center"
            >
              <div className="w-20 h-20 bg-red-500/10 rounded-3xl flex items-center justify-center mx-auto mb-6">
                <AlertCircle className="w-10 h-10 text-red-500" />
              </div>
              <h2 className="text-2xl font-black uppercase tracking-tight mb-4">System Interruption</h2>
              <p className="text-slate-400 font-bold mb-8">
                Sorry for interruption we are in beta phase now.
              </p>
              <button 
                onClick={() => setShowBetaError(false)}
                className="w-full py-4 rounded-2xl bg-white/5 hover:bg-white/10 text-white font-black uppercase tracking-widest transition-all"
              >
                Dismiss
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Share Modal */}
      <AnimatePresence>
        {showShareModal && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[1000] flex items-center justify-center p-6 bg-black/80 backdrop-blur-md"
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.9, y: 20, opacity: 0 }}
              className="w-full max-w-sm glass-dark p-8 rounded-[2.5rem] border border-cyan-500/20 text-center relative"
            >
              <button 
                onClick={() => setShowShareModal(false)}
                className="absolute top-6 right-6 p-2 rounded-xl hover:bg-white/10 text-slate-400 transition-all"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="w-16 h-16 rounded-2xl bg-cyan-500/10 flex items-center justify-center mx-auto mb-6">
                <Share2 className="w-8 h-8 text-cyan-400" />
              </div>

              <h2 className="text-2xl font-black uppercase italic mb-2">Share Arena</h2>
              <p className="text-slate-400 text-sm mb-8 font-bold">Invite your friends to the ultimate auction!</p>

              <div className="grid grid-cols-2 gap-4 mb-8">
                <a
                  href={`https://wa.me/?text=${encodeURIComponent("Check out this amazing IPL Auction Simulator! Build your dream team and compete with friends: https://auctionpitch.vercel.app/")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex flex-col items-center gap-3 p-4 rounded-2xl bg-green-500/10 border border-green-500/20 hover:bg-green-500/20 transition-all group"
                >
                  <div className="w-10 h-10 rounded-full bg-green-500 flex items-center justify-center text-white shadow-lg group-hover:scale-110 transition-transform">
                    <Send className="w-5 h-5" />
                  </div>
                  <span className="text-[10px] font-black uppercase tracking-widest text-green-400">WhatsApp</span>
                </a>

                <button 
                  onClick={() => {
                    copyToClipboard();
                    showToast('Link copied! Paste it in your Instagram story or bio.');
                  }}
                  className="flex flex-col items-center gap-3 p-4 rounded-2xl bg-pink-500/10 border border-pink-500/20 hover:bg-pink-500/20 transition-all group cursor-pointer"
                >
                  <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-yellow-500 via-pink-500 to-purple-500 flex items-center justify-center text-white shadow-lg group-hover:scale-110 transition-transform">
                    <Instagram className="w-5 h-5" />
                  </div>
                  <span className="text-[10px] font-black uppercase tracking-widest text-pink-400">Instagram</span>
                </button>
              </div>

              <div className="relative group">
                <div className="absolute inset-x-0 -top-px h-px bg-gradient-to-r from-transparent via-cyan-400/50 to-transparent"></div>
                <div className="flex items-center gap-3 p-4 rounded-2xl bg-white/5 border border-white/10 group-hover:bg-white/10 transition-all">
                  <div className="flex-1 truncate text-left text-xs font-mono text-slate-400">
                    https://auctionpitch.vercel.app/
                  </div>
                  <button 
                    onClick={copyToClipboard}
                    className="p-2 rounded-lg bg-cyan-500 text-black shadow-lg hover:scale-110 active:scale-95 transition-all"
                  >
                    {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Interactive SEO & Knowledge Guide Reader Modal */}
      <AnimatePresence>
        {activeGuide && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[160] flex items-center justify-center p-2 sm:p-6 bg-black/90 backdrop-blur-2xl overflow-y-auto"
          >
            <motion.div 
              initial={{ scale: 0.95, y: 30, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.95, y: 30, opacity: 0 }}
              className="w-full max-w-4xl max-h-[90vh] glass-dark rounded-[2.5rem] border border-cyan-500/30 overflow-hidden flex flex-col shadow-2xl relative my-auto"
            >
              {/* Modal Header */}
              <div className="p-6 border-b border-white/10 flex items-center justify-between bg-black/40 backdrop-blur-md sticky top-0 z-20">
                <button 
                  onClick={() => setActiveGuide(null)}
                  className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-cyan-400 hover:text-white transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back to Auction Game
                </button>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => {
                      setActiveGuide(null);
                      setSelectedTipAmount(50);
                      setShowSupportModal(true);
                    }}
                    className="hidden sm:flex items-center gap-1.5 px-4 py-2 rounded-xl bg-yellow-400/10 border border-yellow-400/30 text-yellow-400 text-xs font-black uppercase"
                  >
                    <Heart className="w-3.5 h-3.5 fill-yellow-400" />
                    Support
                  </button>
                  <button 
                    onClick={() => setActiveGuide(null)}
                    className="p-2.5 rounded-full bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white transition-all"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Guide Content Scroll Area */}
              <div className="p-6 sm:p-10 overflow-y-auto flex-1">
                <Suspense fallback={<div className="py-12 text-center text-slate-400 text-xs font-bold uppercase tracking-widest">Loading guide...</div>}>
                  {activeGuide === 'how-it-works' && <HowIplMegaAuctionWorks />}
                  {activeGuide === 'rules' && <IplAuctionRulesGuide />}
                  {activeGuide === 'friends' && <IplAuctionGameFriends />}
                  {activeGuide === 'strategy' && <CricketManagerGameOnline />}
                  {activeGuide === 'about' && <AboutCreator />}
                </Suspense>
              </div>

              {/* Modal Footer */}
              <div className="p-6 border-t border-white/10 bg-black/50 backdrop-blur-md flex flex-col sm:flex-row items-center justify-between gap-4">
                <span className="text-xs text-slate-400 font-bold">Ready to build your dream IPL squad?</span>
                <button
                  onClick={() => setActiveGuide(null)}
                  className="w-full sm:w-auto px-8 py-3.5 rounded-2xl bg-gradient-to-r from-cyan-400 to-blue-500 text-black font-black uppercase text-xs tracking-widest hover:scale-105 active:scale-95 transition-all shadow-[0_0_20px_rgba(34,211,238,0.3)] flex items-center justify-center gap-2"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Start Playing Auction Now
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Support & Donation Modal */}
      <AnimatePresence>
        {showSupportModal && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[150] flex items-center justify-center p-4 sm:p-6 bg-black/90 backdrop-blur-xl overflow-y-auto"
          >
            <motion.div 
              initial={{ scale: 0.9, y: 50, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.9, y: 50, opacity: 0 }}
              className="w-full max-w-lg glass-dark p-6 sm:p-10 rounded-[3rem] border border-yellow-500/30 relative overflow-hidden shadow-2xl my-auto"
            >
              <button 
                onClick={() => {
                  setShowSupportModal(false);
                  setShowQR(false);
                }}
                className="absolute top-6 right-6 p-3 rounded-full bg-black/80 hover:bg-black transition-all text-white border border-white/20 z-[10] shadow-2xl"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="text-center">
                <div className="inline-flex items-center gap-2 mb-4 px-4 py-1.5 rounded-full bg-yellow-400/10 border border-yellow-400/30">
                  <Heart className="w-4 h-4 text-yellow-400 fill-yellow-400 animate-pulse" />
                  <span className="text-[10px] font-black text-yellow-400 uppercase tracking-[0.2em]">Support The Creator</span>
                </div>

                <h2 className="text-3xl sm:text-4xl font-black uppercase text-white mb-2 italic font-display leading-tight">
                  SUPPORT <br />
                  <span className="text-yellow-400">AUCTION PITCH</span>
                </h2>

                <p className="text-slate-400 font-bold text-xs sm:text-sm mb-6 leading-relaxed">
                  Auction Pitch is built by <strong className="text-white">Divye Lalwani</strong> as a free simulator for cricket lovers. Donations keep our Firestore database & servers fast for 20,000+ players!
                </p>

                {/* Amount Selector */}
                <div className="mb-6">
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-3 text-left">Choose Tip Amount</span>
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                    {[
                      { label: '₹20', desc: 'Chai ☕', amount: 20 },
                      { label: '₹50', desc: 'Coffee ☕', amount: 50 },
                      { label: '₹100', desc: 'Pro 🏏', amount: 100 },
                      { label: '₹250', desc: 'Owner 🏆', amount: 250 },
                      { label: '₹500', desc: 'VIP 👑', amount: 500 },
                    ].map((item) => (
                      <button
                        key={item.amount}
                        onClick={() => setSelectedTipAmount(item.amount)}
                        className={`p-3 rounded-2xl border text-center transition-all ${
                          selectedTipAmount === item.amount 
                            ? 'bg-yellow-400 text-black border-yellow-400 font-black shadow-[0_0_15px_rgba(245,158,11,0.4)] scale-105' 
                            : 'bg-white/5 border-white/10 text-slate-300 hover:border-yellow-400/50 hover:bg-yellow-400/10'
                        }`}
                      >
                        <span className="block text-sm font-black">{item.label}</span>
                        <span className="block text-[9px] uppercase tracking-wider opacity-80">{item.desc}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Main Action Box */}
                <div className="p-6 rounded-[2rem] bg-yellow-400/5 border border-yellow-400/20 relative overflow-hidden mb-6">
                  {/* Tap to Pay via UPI apps */}
                  <a 
                    href={`upi://pay?pa=divye64@oksbi&pn=Divye%20Lalwani&am=${selectedTipAmount}&cu=INR&tn=AuctionPitch%20Support`}
                    className="w-full py-4 rounded-2xl bg-gradient-to-r from-yellow-400 via-amber-400 to-yellow-500 text-black font-black uppercase tracking-widest text-xs sm:text-sm hover:scale-105 active:scale-95 transition-all shadow-[0_0_25px_rgba(245,158,11,0.35)] flex items-center justify-center gap-2 mb-4"
                  >
                    <Wallet className="w-5 h-5" />
                    Pay ₹{selectedTipAmount} via UPI (GPay / PhonePe / Paytm)
                  </a>

                  {/* Copy UPI ID */}
                  <div className="flex items-center justify-between p-3 rounded-xl bg-white/5 border border-white/10 mb-4">
                    <div className="flex flex-col text-left pl-1">
                      <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">UPI ID</span>
                      <span className="text-sm font-mono font-black text-yellow-400">divye64@oksbi</span>
                    </div>
                    <button
                      onClick={copyUpiId}
                      className="px-4 py-2 rounded-xl bg-yellow-400/20 hover:bg-yellow-400/30 text-yellow-400 font-black text-xs uppercase tracking-wider transition-all flex items-center gap-1.5"
                    >
                      {copiedUpi ? (
                        <>
                          <Check className="w-4 h-4 text-green-400" />
                          <span className="text-green-400">Copied!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* QR Code Toggle / Display */}
                  {!showQR ? (
                    <button 
                      onClick={() => setShowQR(true)}
                      className="w-full py-3 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 text-xs font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2"
                    >
                      <ExternalLink className="w-4 h-4 text-yellow-400" />
                      Show QR Code for ₹{selectedTipAmount}
                    </button>
                  ) : (
                    <motion.div 
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="flex flex-col items-center gap-4 pt-2"
                    >
                      <div className="p-4 bg-white rounded-2xl shadow-2xl relative">
                        <img 
                          src={`https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=upi://pay?pa=divye64@oksbi%26pn=Divye%20Lalwani%26am=${selectedTipAmount}%26cu=INR%26tn=AuctionPitch%20Support`} 
                          alt="Support QR Code"
                          className="w-44 h-44 sm:w-48 sm:h-48"
                        />
                      </div>
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                        Scan with GPay, PhonePe, Paytm, or any banking app
                      </p>
                      <button 
                        onClick={() => setShowQR(false)}
                        className="text-slate-400 hover:text-white text-[10px] font-bold uppercase tracking-widest flex items-center gap-2 transition-all"
                      >
                        <ArrowLeft className="w-3 h-3" />
                        Hide QR Code
                      </button>
                    </motion.div>
                  )}
                </div>

                {/* Feedback & Community */}
                <div className="flex items-center justify-center gap-4 pt-2 text-xs">
                  <a 
                    href="mailto:divye0005@gmail.com?subject=Auction Pitch Feedback / Donation"
                    className="text-slate-400 hover:text-white transition-colors flex items-center gap-1.5 font-bold"
                  >
                    <Mail className="w-3.5 h-3.5 text-cyan-400" />
                    divye0005@gmail.com
                  </a>
                  <span className="text-slate-600">•</span>
                  <a 
                    href="https://t.me/auctionpitch"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-slate-400 hover:text-blue-400 transition-colors flex items-center gap-1.5 font-bold"
                  >
                    <Send className="w-3.5 h-3.5 text-blue-400" />
                    Telegram Community
                  </a>
                </div>

                {/* Crawlable Internal Links for SEO and Players */}
                <div className="flex flex-wrap justify-center gap-3 text-xs text-slate-400 font-bold max-w-xl mx-auto pt-2">
                  <a 
                    href="/cricket-auction-hub"
                    onClick={(e) => { e.preventDefault(); navigateTo('/cricket-auction-hub'); }}
                    className="hover:text-cyan-400 transition-colors cursor-pointer"
                  >
                    Cricket Auction Hub
                  </a>
                  <span className="text-slate-600">•</span>
                  <a 
                    href="/ipl-auction-game"
                    onClick={(e) => { e.preventDefault(); navigateTo('/ipl-auction-game'); }}
                    className="hover:text-cyan-400 transition-colors cursor-pointer"
                  >
                    IPL Auction Game
                  </a>
                  <span className="text-slate-600">•</span>
                  <a 
                    href="/build-your-ipl-team"
                    onClick={(e) => { e.preventDefault(); navigateTo('/build-your-ipl-team'); }}
                    className="hover:text-cyan-400 transition-colors cursor-pointer"
                  >
                    Build Your Team
                  </a>
                  <span className="text-slate-600">•</span>
                  <a 
                    href="/ipl-auction-strategy"
                    onClick={(e) => { e.preventDefault(); navigateTo('/ipl-auction-strategy'); }}
                    className="hover:text-cyan-400 transition-colors cursor-pointer"
                  >
                    Auction Strategy
                  </a>
                  <span className="text-slate-600">•</span>
                  <a 
                    href="/virtual-ipl-auction"
                    onClick={(e) => { e.preventDefault(); navigateTo('/virtual-ipl-auction'); }}
                    className="hover:text-cyan-400 transition-colors cursor-pointer"
                  >
                    Virtual Auction
                  </a>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Non-Blocking App Notification Toast */}
      <AnimatePresence>
        {appToast && (
          <motion.div
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            className={`fixed top-5 left-1/2 -translate-x-1/2 z-[1100] max-w-md w-[calc(100%-2rem)] px-5 py-4 rounded-2xl bg-[#0c1017]/95 backdrop-blur-xl text-white text-xs font-bold text-center shadow-2xl border ${
              appToast.isQuota ? 'border-amber-400/60' : 'border-cyan-500/40'
            }`}
          >
            <div className="flex flex-col items-center gap-2.5">
              <p className="leading-relaxed text-slate-100">{appToast.message}</p>
              {appToast.isQuota && (
                <div className="flex items-center justify-center gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setAppToast(null);
                      setShowSupportModal(true);
                    }}
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 text-black font-black text-[11px] uppercase tracking-wider inline-flex items-center gap-1.5 hover:brightness-105 transition-all cursor-pointer"
                  >
                    <Heart className="w-3.5 h-3.5 fill-black" />
                    <span>Support Us</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAppToast(null)}
                    className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-slate-300 font-bold text-[11px] cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Promotional Popup Banner: Shown on Visit & After Normal Auction Completion */}
      <Suspense fallback={null}>
        <MiniAuctionPromoModal
          isOpen={showMiniPromo}
          triggerContext={miniPromoContext}
          onClose={() => setShowMiniPromo(false)}
          onBookNow={handlePromoBookNow}
          onBookOfflineEvent={() => {
            setShowMiniPromo(false);
            setShowOfflineEventModal(true);
          }}
        />
      </Suspense>

      {/* Offline Delhi Event Ticket Booking Modal (100% Refund Guarantee) */}
      <OfflineEventBookingModal
        isOpen={showOfflineEventModal}
        onClose={() => setShowOfflineEventModal(false)}
        onNavigate={navigateTo}
        defaultName={user?.displayName || ''}
        defaultEmail={user?.email || ''}
      />

      {/* Global GDPR/AdSense Cookie Consent Banner */}
      <CookieConsentBanner
        forceOpen={showCookieSettings}
        onCloseForceOpen={() => setShowCookieSettings(false)}
        onNavigate={navigateTo}
      />
    </div>
  );
}
