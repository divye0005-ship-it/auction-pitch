import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Room, Player, UserProfile, IplTeamCode } from '../types';
import { dbService } from '../services/dbService';
import AuctionCard, { SoldStatus } from './AuctionCard';
import { getNextBidAmount } from '../lib/auctionUtils';
import { buildPlayerBotPlan, BotBidPlanEntry } from '../lib/botBiddingAi';
import { IPL_TEAM_MAP } from '../data/iplTeams';
import { getPlayerFallbackAvatar } from '../services/playerData';
import { isRoomPlayerOnline } from '../services/presenceService';
import { eventService, isAutoMiniEventId } from '../services/eventService';
import TeamLogo from './TeamLogo';
import { Zap, Plus, Timer as TimerIcon, Wallet, Users, SkipForward, Trophy, TrendingUp, Volume2, VolumeX, Globe, Gift, Shield, ChevronDown, ChevronUp } from 'lucide-react';



interface AuctionGameplayProps {
  room: Room;
  user: UserProfile;
  setRoom: React.Dispatch<React.SetStateAction<Room | null>>;
  allPlayers: Player[];
  isMuted: boolean;
  onToggleMute: () => void;
  onQuit: () => void;
  onVoteTerminate: () => void;
}

const AuctionGameplay: React.FC<AuctionGameplayProps> = ({ 
  room, 
  user, 
  setRoom, 
  allPlayers, 
  isMuted, 
  onToggleMute, 
  onQuit, 
  onVoteTerminate
}) => {


  const [currentPlayer, setCurrentPlayer] = useState<Player | null>(null);
  const [isEnding, setIsEnding] = useState(false);
  const isEndingRef = useRef(false);
  const [soldStatus, setSoldStatus] = useState<SoldStatus | null>(null);
  const [timeLeft, setTimeLeft] = useState(room.revealTimer);
  const [bidPulse, setBidPulse] = useState(false);
  const [showSquads, setShowSquads] = useState(false);
  const [expandAllTeams, setExpandAllTeams] = useState(true);
  const [bidNotice, setBidNotice] = useState<string | null>(null);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const bidNoticeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const botTimeoutsRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const activeUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const currentPlayerIdRef = useRef(room.currentPlayerId);
  const roomTimerEndRef = useRef(room.timerEnd);
  roomTimerEndRef.current = room.timerEnd;

  const showBidNotice = React.useCallback((msg: string) => {
    setBidNotice(msg);
    if (bidNoticeTimeoutRef.current) clearTimeout(bidNoticeTimeoutRef.current);
    bidNoticeTimeoutRef.current = setTimeout(() => setBidNotice(null), 2600);
  }, []);

  // Optimization: Create a player lookup map for O(1) access
  const playerMap = React.useMemo(() => {
    const map = new Map<string, Player>();
    allPlayers.forEach(p => map.set(p.playerId, p));
    return map;
  }, [allPlayers]);

  const fallbackCompleteTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Reset isEnding, soldStatus and clear pending bot bids when player changes
  useEffect(() => {
    currentPlayerIdRef.current = room.currentPlayerId;
    isEndingRef.current = false;
    setIsEnding(false);
    setSoldStatus(null);
    // Clear pending bot timeouts & fallback completion timers when player changes
    botTimeoutsRef.current.forEach(t => clearTimeout(t));
    botTimeoutsRef.current = [];
    if (fallbackCompleteTimeoutRef.current) {
      clearTimeout(fallbackCompleteTimeoutRef.current);
      fallbackCompleteTimeoutRef.current = null;
    }
  }, [room.currentPlayerId]);

  useEffect(() => {
    const loadVoices = () => {
      if (!window.speechSynthesis) return;
      const availableVoices = window.speechSynthesis.getVoices();
      if (availableVoices.length > 0) {
        setVoices(availableVoices);
      }
    };
    loadVoices();
    if (typeof window !== 'undefined' && window.speechSynthesis && window.speechSynthesis.onvoiceschanged !== undefined) {
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }
    const handleVisibilityFlush = () => {
      if (document.hidden) {
        dbService.flushPendingUserWrites(user.uid).catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityFlush);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityFlush);
      if (bidNoticeTimeoutRef.current) clearTimeout(bidNoticeTimeoutRef.current);
      if (fallbackCompleteTimeoutRef.current) clearTimeout(fallbackCompleteTimeoutRef.current);
      botTimeoutsRef.current.forEach(t => clearTimeout(t));
      botTimeoutsRef.current = [];
      if (window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
      // Flush batched winnings & buy achievements cleanly once on exit
      dbService.flushPendingUserWrites(user.uid).catch(() => {});
    };
  }, [user.uid]);

  useEffect(() => {
    const id = setInterval(() => setNowTick(Date.now()), 10_000);
    return () => clearInterval(id);
  }, []);

  const playersArr = React.useMemo(() => Object.values(room.players || {}) as any[], [room.players]);
  const isTournament = Boolean(room.isTournament);
  const isMultiplayerCloud = !room.roomId.startsWith('solo_') && !room.roomId.startsWith('local_');
  const myTeamCode = isTournament ? room.teamAssignments?.[user.uid] : undefined;
  const myEntityId = myTeamCode || user.uid;
  const isSpectatorHost = isTournament && !myTeamCode;
  const maxSquadSize = room.maxSquadSize || 25;
  const minSquadSize = room.minSquadSize || 0;
  const maxOverseas = room.maxOverseas || 0;

  const mySquadIds = (room.squads || {})[myEntityId] || [];
  const myOverseasCount = React.useMemo(() => {
    return mySquadIds.reduce((count, id) => {
      const p = playerMap.get(id);
      return count + (p && p.country && p.country !== 'India' ? 1 : 0);
    }, 0);
  }, [mySquadIds, playerMap]);

  const tournamentTeamsList = React.useMemo(() => {
    if (!isTournament) return [];
    const teamCodes = Object.keys(room.squads || {}) as IplTeamCode[];
    return teamCodes
      .map((code) => {
        const meta = IPL_TEAM_MAP[code];
        const coOwners = playersArr.filter((p) => p.teamCode === code);
        const humanOwners = coOwners.filter((p) => !p.isBot);
        const isBotTeam = coOwners.length > 0 && humanOwners.length === 0;
        const isOnline = humanOwners.some((p) => isRoomPlayerOnline(p, user.uid, nowTick, true));
        const squadIds = (room.squads || {})[code] || [];
        const overseasCount = squadIds.reduce((acc, id) => {
          const pl = playerMap.get(id);
          return acc + (pl && pl.country && pl.country !== 'India' ? 1 : 0);
        }, 0);
        return {
          code,
          name: meta?.name || code,
          shortName: meta?.shortName || code,
          coOwners,
          isBotTeam,
          hasHumanOwner: humanOwners.length > 0,
          isOnline,
          purse: (room.purses || {})[code] ?? (room.purseLimit || 12500),
          squadIds,
          overseasCount,
        };
      })
      .sort((a, b) => {
        // Highest remaining purse first, tie-break by squad size
        if (b.purse !== a.purse) return b.purse - a.purse;
        return b.squadIds.length - a.squadIds.length;
      });
  }, [isTournament, room.squads, room.purses, room.purseLimit, playersArr, playerMap, user.uid, nowTick]);

  const visiblePlayers = React.useMemo(() => {
    // Show current user first, then host, then others, max 50 to prevent UI lag
    const userFirst = [...playersArr].sort((a, b) => {
      if (a.uid === user.uid) return -1;
      if (b.uid === user.uid) return 1;
      if (a.uid === room.hostId) return -1;
      if (b.uid === room.hostId) return 1;
      return 0;
    });
    return userFirst.slice(0, 50);
  }, [playersArr, user.uid, room.hostId]);
  const currentBid = room.currentBidAmount || 0;
  const currentBidderId = room.currentBidderId;
  const currentBidderTeam = React.useMemo(
    () => (isTournament && currentBidderId ? IPL_TEAM_MAP[currentBidderId as IplTeamCode] || null : null),
    [isTournament, currentBidderId]
  );
  const currentBidder = React.useMemo(() => {
    if (!currentBidderId) return null;
    if (isTournament && IPL_TEAM_MAP[currentBidderId as IplTeamCode]) {
      const team = IPL_TEAM_MAP[currentBidderId as IplTeamCode];
      return {
        uid: team.code,
        displayName: team.name,
        photoURL: '',
        teamCode: team.code,
      };
    }
    return (room.players || {})[currentBidderId] || null;
  }, [currentBidderId, room.players, isTournament]);
  const myPurse = (room.purses || {})[myEntityId] || 0;
  const hasVotedToSkip = room.skipVotes?.includes(user.uid);
  const humanPlayers = React.useMemo(() => playersArr.filter(p => !p.isBot), [playersArr]);
  const onlineHumanCount = React.useMemo(
    () => humanPlayers.filter((p) => isRoomPlayerOnline(p, user.uid, nowTick, isTournament)).length,
    [humanPlayers, user.uid, nowTick, isTournament]
  );

  const speak = React.useCallback((text: string) => {
    if (!window.speechSynthesis || isMuted) return;
    
    try {
      const isSoldMessage = text.toLowerCase().includes('sold') || text.toLowerCase().includes('unsold');
      
      if (!isSoldMessage && window.speechSynthesis.speaking) {
        window.speechSynthesis.cancel();
      }
      
      const msg = new SpeechSynthesisUtterance(text);
      activeUtteranceRef.current = msg;
      
      msg.onend = () => {
        if (activeUtteranceRef.current === msg) activeUtteranceRef.current = null;
      };
      msg.onerror = () => {
        if (activeUtteranceRef.current === msg) activeUtteranceRef.current = null;
      };
      
      // Prioritize high-quality Indian Female voices
      const indianFemaleVoice = voices.find(v => 
        (v.lang.includes('IN') || v.name.toLowerCase().includes('india')) && 
        (v.name.toLowerCase().includes('female') || v.name.toLowerCase().includes('woman') || v.name.toLowerCase().includes('zira') || v.name.toLowerCase().includes('veena')) &&
        !v.name.toLowerCase().includes('google')
      ) || voices.find(v => 
        (v.lang.includes('IN') || v.name.toLowerCase().includes('india')) && 
        (v.name.toLowerCase().includes('female') || v.name.toLowerCase().includes('woman') || v.name.toLowerCase().includes('zira') || v.name.toLowerCase().includes('veena'))
      ) || voices.find(v => v.lang.includes('en-IN')) || voices.find(v => v.lang.includes('en-GB'));
      
      if (indianFemaleVoice) {
        msg.voice = indianFemaleVoice;
      }
      
      msg.rate = 1.15;
      msg.pitch = 1.05;
      msg.volume = 1.0;
      
      window.speechSynthesis.speak(msg);
    } catch (e) {
      console.warn("Speech synthesis error bypassed:", e);
    }
  }, [isMuted, voices]);

  // Audio announcements for bids
  useEffect(() => {
    if (currentBid > 0 && !isMuted) {
      let text = "";
      if (currentBid >= 100) {
        const cr = (currentBid / 100).toFixed(2);
        text = `${parseFloat(cr)} Crore`;
      } else {
        text = `${currentBid} Lakhs`;
      }
      speak(text);
    }
  }, [currentBid, isMuted, speak]);

  // Cancel speech immediately when muted
  useEffect(() => {
    if (isMuted && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
  }, [isMuted]);

  // Select next player if none active - with celebration buffer and non-host fallback
  useEffect(() => {
    if (room.status === 'active' && !room.currentPlayerId) {
      const isHost = room.hostId === user.uid;
      // Fast next-lot transition: 650ms for host, 2000ms fallback for clients
      const delayMs = isHost ? 650 : 2000;
      
      const timeoutId = setTimeout(() => {
        const availablePlayers = allPlayers.filter(p => !room.auctionedPlayerIds.includes(p.playerId));
        if (availablePlayers.length === 0) {
          dbService.updateRoom(room.roomId, { status: 'finished' });
          if (room.isTournament && isAutoMiniEventId(room.eventId)) {
            void eventService.markAutoMiniCompleted(room.eventId!, room.roomId);
          }
          return;
        }
        const nextPlayer = availablePlayers[Math.floor(Math.random() * availablePlayers.length)];
        dbService.updateRoom(room.roomId, { 
          currentPlayerId: nextPlayer.playerId,
          currentBidAmount: 0,
          currentBidderId: null,
          timerEnd: Date.now() + (room.revealTimer * 1000),
          skipVotes: []
        }).catch(err => console.log('Next player selection handled:', err.message));
      }, delayMs);
      
      return () => clearTimeout(timeoutId);
    }
  }, [room.status, room.currentPlayerId, room.hostId, user.uid, allPlayers, room.auctionedPlayerIds, room.revealTimer, room.roomId]);

  // Sync current player and announce
  useEffect(() => {
    if (room.currentPlayerId) {
      const p = playerMap.get(room.currentPlayerId);
      if (p && p.playerId !== currentPlayer?.playerId) {
        setCurrentPlayer(p);
        setSoldStatus(null);
        // Immediate announcement
        speak(`Next player: ${p.name}. Base price: ${p.basePrice >= 100 ? (p.basePrice/100).toFixed(2) + ' Crore' : p.basePrice + ' Lakhs'}`);
      }
    }
  }, [room.currentPlayerId, playerMap, currentPlayer, speak]);

  // Reset hammer state immediately if a last-second bid extends timerEnd into the future
  useEffect(() => {
    if (
      room.timerEnd &&
      room.timerEnd > Date.now() + 250 &&
      room.status === 'active' &&
      room.currentPlayerId &&
      (isEndingRef.current || soldStatus)
    ) {
      isEndingRef.current = false;
      setIsEnding(false);
      setSoldStatus(null);
      if (fallbackCompleteTimeoutRef.current) {
        clearTimeout(fallbackCompleteTimeoutRef.current);
        fallbackCompleteTimeoutRef.current = null;
      }
    }
  }, [room.timerEnd, room.status, room.currentPlayerId, soldStatus]);

  // Crisp timer logic with 1.2s gavel grace buffer so last-second mobile/4G bids always land fairly
  const HOST_GAVEL_GRACE_MS = 1200;
  useEffect(() => {
    if (room.timerEnd && room.status === 'active' && room.currentPlayerId) {
      const updateTimer = () => {
        const now = Date.now();
        const diff = Math.max(0, Math.ceil((room.timerEnd! - now) / 1000));
        setTimeLeft((prev) => (prev === diff ? prev : diff));

        // Wait 1.2s past 0 ("Going once...") before committing gavel so in-flight last-second bids succeed!
        if (now >= room.timerEnd! + HOST_GAVEL_GRACE_MS) {
          if (!isEndingRef.current) {
            handleAuctionEnd();
          }
        }
      };

      updateTimer();
      const interval = setInterval(updateTimer, 150);
      return () => clearInterval(interval);
    }
  }, [room.timerEnd, room.hostId, user.uid, room.status, room.currentPlayerId, currentPlayer, currentBidderId, currentBid]);

  const handleAuctionEnd = async () => {
    if (isEndingRef.current || !currentPlayer || !room.currentPlayerId) return;
    // Double-check timerEnd wasn't just extended by a last-second bid
    if (roomTimerEndRef.current && Date.now() < roomTimerEndRef.current + HOST_GAVEL_GRACE_MS - 100) {
      return;
    }
    isEndingRef.current = true;
    setIsEnding(true);

    // Cancel all scheduled bot bids immediately!
    botTimeoutsRef.current.forEach(t => clearTimeout(t));
    botTimeoutsRef.current = [];

    const endingPlayerId = room.currentPlayerId;
    const endingPlayerScore = currentPlayer.auctionScore;
    const endingBidAmount = currentBid;
    const endingBidderId = currentBidderId;
    const buyerTeam = isTournament && endingBidderId ? IPL_TEAM_MAP[endingBidderId as IplTeamCode] : null;
    const buyer = endingBidderId ? room.players[endingBidderId] : null;
    const buyerName = buyerTeam?.name || buyer?.displayName || (endingBidderId ? "Winner" : null);

    const runComplete = async () => {
      try {
        const res = await dbService.completeAuction(
          room.roomId,
          endingPlayerId,
          endingPlayerScore,
          endingBidderId,
          endingBidAmount,
          Boolean(buyer?.isBot)
        );
        // If a last-second bid extended the timer on the server before we committed, abort hammer & keep bidding!
        if (!res.finalized && res.extendedTimerEnd && res.extendedTimerEnd > Date.now()) {
          isEndingRef.current = false;
          setIsEnding(false);
          setSoldStatus(null);
          return;
        }
        if (res.finalized) {
          const authWinnerId = res.bidderId;
          const authWinnerAmt = res.bidAmount;
          const authTeam = isTournament && authWinnerId ? IPL_TEAM_MAP[authWinnerId as IplTeamCode] : null;
          const authBuyer = authWinnerId ? room.players[authWinnerId] : null;
          const authName = authTeam?.name || authBuyer?.displayName || (authWinnerId ? 'Winner' : null);
          if (res.sold && authWinnerId && authName) {
            setSoldStatus({
              isSold: true,
              isUnsold: false,
              winnerName: authName,
              amount: authWinnerAmt,
            });
            speak(`${currentPlayer.name} sold to ${authName} for ${authWinnerAmt >= 100 ? (authWinnerAmt / 100).toFixed(2) + ' Crore' : authWinnerAmt + ' Lakhs'}!`);
            if (authWinnerId === myEntityId && !isSpectatorHost) {
              dbService.recordUserBuyAchievement(user.uid, currentPlayer, authWinnerAmt);
              if (room.hostId !== user.uid) {
                dbService.updateUserWinnings(user.uid, endingPlayerScore);
              }
            }
          } else {
            setSoldStatus({ isSold: false, isUnsold: true });
            speak(`${currentPlayer.name} remained unsold!`);
          }
        }
      } catch (error) {
        console.error("Failed to complete auction:", error);
        isEndingRef.current = false;
        setIsEnding(false);
      }
    };

    const isLocalEngine = room.roomId.startsWith('solo_') || room.roomId.startsWith('local_');
    const isHost = room.hostId === user.uid;

    // Show instant hammer anticipation while atomic transaction confirms authoritative winner
    if (endingBidderId && buyerName) {
      setSoldStatus({
        isSold: true,
        isUnsold: false,
        winnerName: buyerName,
        amount: endingBidAmount,
      });
    } else {
      setSoldStatus({ isSold: false, isUnsold: true });
    }

    // Only the room host writes completeAuction immediately!
    // Non-host failover waits 5.5s (atomic transaction guarantees zero double-debit even if both run!)
    if (isLocalEngine || isHost) {
      await runComplete();
    } else {
      if (fallbackCompleteTimeoutRef.current) {
        clearTimeout(fallbackCompleteTimeoutRef.current);
      }
      fallbackCompleteTimeoutRef.current = setTimeout(() => {
        if (currentPlayerIdRef.current === endingPlayerId) {
          runComplete();
        }
      }, 5500);
    }
  };

  const isBiddingRef = React.useRef(false);

  const isCurrentPlayerOverseas = Boolean(currentPlayer?.country && currentPlayer.country !== 'India');
  const overseasLimitReached = maxOverseas > 0 && isCurrentPlayerOverseas && myOverseasCount >= maxOverseas;
  const squadFull = mySquadIds.length >= maxSquadSize;
  const nextBidPreview = getNextBidAmount(currentBid, currentPlayer?.basePrice || 50);
  const minReserveRequired =
    minSquadSize > 0 && mySquadIds.length + 1 < minSquadSize
      ? (minSquadSize - (mySquadIds.length + 1)) * 50
      : 0;
  const safeMyPurse = Math.max(0, myPurse);
  const canAffordNextBid = safeMyPurse - nextBidPreview >= minReserveRequired && safeMyPurse >= nextBidPreview;
  const isInLastSecondGrace =
    Boolean(room.timerEnd) &&
    !isEnding &&
    !soldStatus &&
    Date.now() <= (room.timerEnd || 0) + 1050;

  const isBidButtonDisabled =
    isSpectatorHost ||
    currentBidderId === myEntityId ||
    (!isInLastSecondGrace && timeLeft <= 0) ||
    isEnding ||
    Boolean(soldStatus) ||
    squadFull ||
    overseasLimitReached ||
    !canAffordNextBid;

  const bidButtonLabel = (() => {
    if (isSpectatorHost) return 'Host Observer Mode';
    if (soldStatus?.isSold) return 'Player Sold!';
    if (soldStatus?.isUnsold) return 'Unsold';
    if (isEnding) return 'Hammer Down...';
    if (currentBidderId === myEntityId) return isTournament ? `${myTeamCode} Leading` : 'Leading Bid';
    if (squadFull) return `Squad Full (${maxSquadSize}/${maxSquadSize})`;
    if (overseasLimitReached) return `Overseas Full (${maxOverseas}/${maxOverseas})`;
    if (safeMyPurse < nextBidPreview) return 'Insufficient Purse';
    if (!canAffordNextBid) return `Reserve for Min ${minSquadSize}`;
    if (timeLeft <= 0 && isInLastSecondGrace) return `Bid ₹${nextBidPreview}L (Final Call!)`;
    return `Bid ₹${nextBidPreview}L`;
  })();

  const handleBid = async () => {
    const nowClick = Date.now();
    const stillInGrace = !room.timerEnd || nowClick <= room.timerEnd + 1100;
    if (
      isSpectatorHost ||
      !currentPlayer || 
      currentBidderId === myEntityId || 
      isBiddingRef.current || 
      !stillInGrace ||
      isEndingRef.current || 
      isEnding || 
      Boolean(soldStatus)
    ) {
      return;
    }
    isBiddingRef.current = true;
    
    try {
      if (squadFull) {
        showBidNotice(`Maximum squad size (${maxSquadSize}) reached!`);
        return;
      }

      if (overseasLimitReached) {
        showBidNotice(`Overseas player limit (${maxOverseas}/${maxOverseas}) reached!`);
        return;
      }

      const nextBid = getNextBidAmount(currentBid, currentPlayer.basePrice);

      if (safeMyPurse < nextBid) {
        showBidNotice("Not enough purse remaining for this bid!");
        return;
      }

      if (safeMyPurse - nextBid < minReserveRequired) {
        showBidNotice(`Keep ₹${(minReserveRequired / 100).toFixed(2)} Cr reserved to reach Min ${minSquadSize} players!`);
        return;
      }

      setBidPulse(true);
      setTimeout(() => setBidPulse(false), 300);

      // Optimistic UI Update with smooth +5s overtime rule for last-second bids
      const originalRoom = { ...room };
      const now = Date.now();
      const remaining = (room.timerEnd || 0) - now;
      const optimisticTimerEnd = remaining < 4500 ? now + 5000 : room.timerEnd;
      setRoom({
        ...room,
        currentBidAmount: nextBid,
        currentBidderId: myEntityId,
        timerEnd: optimisticTimerEnd,
      });

      try {
        const res = await dbService.bidOnPlayer(
          room.roomId,
          myEntityId,
          nextBid,
          room.revealTimer,
          currentPlayer.basePrice,
          0,
          currentPlayer.playerId,
          {
            isBot: false,
            maxSquadSize,
            minSquadSize,
            isOverseas: isCurrentPlayerOverseas,
            maxOverseas,
            currentOverseasCount: myOverseasCount,
          }
        );
        if (remaining < 4500 && res?.timerEnd) {
          showBidNotice('Last-second bid placed! Timer extended +5s');
        }
      } catch (error: any) {
        // Revert optimistic update on error
        setRoom(originalRoom);

        const msg = error instanceof Error ? error.message : String(error);
        if (msg.includes('Auction already ended') || msg.includes('No player being auctioned')) {
          showBidNotice('Hammer just fell! Lot already closed.');
        } else if (msg.includes('Bid too low')) {
          showBidNotice('Someone just outbid you! Tap again for next bid.');
        } else if (msg.includes('Already highest bidder')) {
          // Safe no-op
        } else if (msg.includes('Insufficient funds')) {
          showBidNotice("Not enough purse remaining for this bid!");
        } else if (msg.includes('Maximum squad size') || msg.includes('Overseas player limit')) {
          showBidNotice(msg);
        } else {
          showBidNotice('Could not place bid — check connection & retry.');
          console.error("Bid failed:", error);
        }
      }
    } finally {
      isBiddingRef.current = false;
    }
  };

  const handleSkipVote = async () => {
    if (hasVotedToSkip) return;
    
    try {
      // Count only human players for the skip vote
      const currentVotes = room.skipVotes || [];
      
      if (currentVotes.length + 1 >= humanPlayers.length) {
        // Skip player
        await dbService.skipPlayer(room.roomId, currentPlayer?.playerId || '');
      } else {
        // Use atomic update
        await dbService.voteToSkip(room.roomId, user.uid);
      }
    } catch (error) {
      console.error("Failed to skip player:", error);
    }
  };

  // Refs for bot logic to avoid constant re-rendering
  const timeLeftRef = React.useRef(timeLeft);
  const currentBidRef = React.useRef(currentBid);
  const currentBidderIdRef = React.useRef(currentBidderId);
  const roomPursesRef = React.useRef(room.purses);
  const roomSquadsRef = React.useRef(room.squads);
  const botPlayersRef = React.useRef<any[]>([]);
  const botBidsCountRef = React.useRef<Record<string, number>>({});
  const totalBotBidsThisLotRef = React.useRef<number>(0);
  const botLotPlanRef = React.useRef<{ playerId: string | null; entries: Map<string, BotBidPlanEntry> }>({
    playerId: null,
    entries: new Map(),
  });

  useEffect(() => {
    botPlayersRef.current = playersArr.filter(p => p.isBot);
  }, [playersArr]);

  useEffect(() => {
    // Reset bot bid quota & rebuild per-lot selective franchise bidding plan when a new player enters
    botBidsCountRef.current = {};
    totalBotBidsThisLotRef.current = 0;
    botLotPlanRef.current = { playerId: null, entries: new Map() };
  }, [currentPlayer?.playerId]);

  useEffect(() => {
    timeLeftRef.current = timeLeft;
    currentBidRef.current = currentBid;
    currentBidderIdRef.current = currentBidderId;
    roomPursesRef.current = room.purses;
    roomSquadsRef.current = room.squads;
  }, [timeLeft, currentBid, currentBidderId, room.purses, room.squads]);

  // Selective, Budget-Aware IPL Franchise AI:
  // Only 0–4 genuinely interested franchises compete per player lot and every team strictly reserves
  // purse to build at least a Min-18 player squad with balanced roles & overseas discipline.
  useEffect(() => {
    if (room.hostId === user.uid && room.status === 'active' && currentPlayer) {
      const isSolo =
        room.roomId.startsWith('solo_') ||
        room.roomId.startsWith('local_') ||
        playersArr.filter(p => !p.isBot).length <= 1;

      const botInterval = setInterval(() => {
        const botPlayers = botPlayersRef.current;
        if (!botPlayers || botPlayers.length === 0) return;

        const tLeft = timeLeftRef.current;
        const cBid = currentBidRef.current;
        const cBidderId = currentBidderIdRef.current;

        // Never bid if timer expired, auction ending, or no active player
        if (tLeft <= 0 || isEndingRef.current || isEnding || !currentPlayerIdRef.current) return;
        const latestTimerEnd = roomTimerEndRef.current;
        if (latestTimerEnd && Date.now() >= latestTimerEnd) return;

        // Lazily compute the selective bidding plan once per player lot
        if (botLotPlanRef.current.playerId !== currentPlayer.playerId) {
          botLotPlanRef.current = {
            playerId: currentPlayer.playerId,
            entries: buildPlayerBotPlan({
              player: currentPlayer,
              botPlayers,
              isTournament,
              purses: roomPursesRef.current || {},
              squads: roomSquadsRef.current || {},
              playerMap,
              minSquadSize,
              maxSquadSize,
              maxOverseas,
              defaultPurse: room.purseLimit || 12500,
            }),
          };
        }

        const planEntries = botLotPlanRef.current.entries;
        if (planEntries.size === 0) return;

        const nextBid = getNextBidAmount(cBid, currentPlayer.basePrice);
        const targetMinSquad = minSquadSize > 0 ? minSquadSize : 12;

        // Evaluate only the pre-selected interested franchises for this lot
        const willingCandidates: {
          entityId: string;
          nextBid: number;
          headroom: number;
          probability: number;
          delay: number;
        }[] = [];

        if (!isSolo && totalBotBidsThisLotRef.current >= 4) return;

        planEntries.forEach((entry, entityId) => {
          if (cBidderId === entityId) return;

          const botBidCount = botBidsCountRef.current[entityId] || 0;
          // In cloud multiplayer, cap bot writes per lot to slash Firestore read-unit fan-out
          if (!isSolo && botBidCount >= 2) return;

          const botPurse = roomPursesRef.current[entityId] ?? (room.purseLimit || 12500);
          const botSquad = roomSquadsRef.current[entityId] || [];

          // Real-time guard: never break squad limit or Min-18 ₹50L/slot reserve
          if (botSquad.length >= maxSquadSize) return;
          const remainingAfterBuy = Math.max(0, targetMinSquad - (botSquad.length + 1));
          const hardReserve = remainingAfterBuy * 50;
          if (botPurse - nextBid < hardReserve) return;

          // Respect this franchise's realistic max price for this player — drop out cleanly once exceeded!
          if (nextBid > entry.maxCap) return;

          const headroom = (entry.maxCap - cBid) / Math.max(50, entry.maxCap);
          const urgency = tLeft <= 2 ? 0.96 : tLeft <= 4 ? 0.85 : cBid === 0 ? 0.72 : 0.64;
          let probability = Math.min(0.96, Math.max(0.38, urgency * (0.55 + headroom * 0.55)));
          if (!isSolo && Math.random() > 0.72) probability *= 0.55;

          const jitter = Math.round((1 - entry.aggressiveness) * 260);
          willingCandidates.push({
            entityId,
            nextBid,
            headroom,
            probability,
            delay: isSolo ? 180 + jitter : 260 + jitter,
          });
        });

        if (willingCandidates.length === 0) return;

        // Pick among willing suitors weighted toward higher remaining headroom (natural back-and-forth duel)
        willingCandidates.sort(
          (a, b) => b.headroom + Math.random() * 0.22 - (a.headroom + Math.random() * 0.22)
        );
        const chosen = willingCandidates[0];

        if (chosen && Math.random() < chosen.probability) {
          const { entityId, delay } = chosen;
          const timeUntilEnd = (roomTimerEndRef.current || 0) - Date.now();
          if (timeUntilEnd <= 400 || delay >= timeUntilEnd) return;

          const timerId = setTimeout(() => {
            const freshTimerEnd = roomTimerEndRef.current;
            const freshPurse = roomPursesRef.current[entityId] ?? (room.purseLimit || 12500);
            const freshSquad = roomSquadsRef.current[entityId] || [];
            const freshHardReserve = Math.max(0, targetMinSquad - (freshSquad.length + 1)) * 50;

            if (
              freshPurse - nextBid >= freshHardReserve &&
              freshSquad.length < maxSquadSize &&
              currentBidRef.current === cBid &&
              currentBidderIdRef.current !== entityId &&
              currentPlayerIdRef.current === currentPlayer.playerId &&
              !isEndingRef.current &&
              timeLeftRef.current > 1 &&
              (!freshTimerEnd || Date.now() < freshTimerEnd - 1100)
            ) {
              botBidsCountRef.current[entityId] = (botBidsCountRef.current[entityId] || 0) + 1;
              totalBotBidsThisLotRef.current += 1;
              dbService
                .bidOnPlayer(
                  room.roomId,
                  entityId,
                  nextBid,
                  room.revealTimer,
                  currentPlayer.basePrice,
                  0,
                  currentPlayer.playerId,
                  { isBot: true, maxSquadSize, minSquadSize }
                )
                .catch(() => {});
            }
          }, delay);
          botTimeoutsRef.current.push(timerId);
        }
      }, isSolo ? 780 : 1700);

      return () => {
        clearInterval(botInterval);
        botTimeoutsRef.current.forEach(t => clearTimeout(t));
        botTimeoutsRef.current = [];
      };
    }
  }, [room.hostId, user.uid, currentPlayer?.playerId, room.revealTimer, room.roomId, room.status, room.purseLimit, isEnding, isTournament, maxOverseas, maxSquadSize, minSquadSize, playerMap]);

  const safeRevealTimer = room.revealTimer > 0 ? room.revealTimer : 15;
  const timerPercentage = (timeLeft / safeRevealTimer) * 100;

  return (
    <div className="flex-1 p-3 sm:p-4 md:p-10 max-w-7xl mx-auto w-full pb-28 md:pb-12 relative">
      {/* Lightweight Hardware-Accelerated Stadium Glow (Zero Gaussian Blur Jank) */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(6,182,212,0.12),transparent_58%)]"></div>
        <div className="absolute bottom-0 left-0 w-full h-1/2 bg-gradient-to-t from-green-500/[0.06] to-transparent"></div>
      </div>

      {/* Non-Blocking Bid Validation Toast */}
      <AnimatePresence>
        {bidNotice && (
          <motion.div
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            className="fixed top-4 left-1/2 -translate-x-1/2 z-[120] px-5 py-3 rounded-2xl bg-red-500/95 text-white text-xs font-black uppercase tracking-wider shadow-2xl border border-red-300/30"
          >
            {bidNotice}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Same Clean Layout as Normal Auction: Player Card First! */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 md:gap-8 relative z-10">
        
        {/* Left Column: Player Card */}
        <div className="lg:col-span-5 flex flex-col items-center justify-center gap-6 md:gap-8">
          <div className="relative w-full max-w-[280px] sm:max-w-md">
            <AuctionCard 
              player={currentPlayer} 
              isRevealed={true} 
              soldStatus={soldStatus}
            />
            
            {/* Timer Ring */}
            <div className="absolute -top-4 -right-4 md:-top-6 md:-right-6 w-16 h-16 md:w-24 md:h-24 z-20 rounded-full bg-[#080c14]/90 shadow-xl">
              <svg className="w-full h-full rotate-[-90deg]" viewBox="0 0 100 100">
                <circle
                  cx="50" cy="50" r="40"
                  className="stroke-white/10 fill-none"
                  strokeWidth="8"
                />
                <motion.circle
                  cx="50" cy="50" r="40"
                  className={`fill-none ${timeLeft <= 5 ? 'stroke-red-500' : 'stroke-cyan-400'}`}
                  strokeWidth="8"
                  strokeDasharray="251.33"
                  animate={{ strokeDashoffset: 251.33 - (251.33 * timerPercentage) / 100 }}
                  transition={{ duration: 1, ease: "linear" }}
                  strokeLinecap="round"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className={`text-lg md:text-2xl font-black font-mono ${timeLeft <= 5 ? 'text-red-500 animate-pulse' : 'text-white'}`}>
                  {timeLeft === 0 ? '...' : timeLeft}
                </span>
              </div>
            </div>

            {/* Mute Button */}
            <div className="absolute -bottom-2 -right-2 md:-bottom-4 md:-right-4">
              <button 
                onClick={onToggleMute}
                className={`p-3 rounded-xl glass backdrop-blur-md border border-white/10 shadow-xl active:scale-90 transition-all ${isMuted ? 'text-red-500' : 'text-cyan-400'}`}
              >
                {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
              </button>
            </div>
          </div>

          {/* Skip Button */}
          <div className="w-full flex flex-col gap-3">
            {/* Mobile Bid Button */}
            <div className="lg:hidden w-full relative">
              <button 
                id="tour-bid-button-mobile"
                onClick={handleBid}
                disabled={isBidButtonDisabled}
                className={`w-full py-5 rounded-2xl bg-gradient-to-r from-cyan-400 to-purple-600 text-white font-black text-lg tracking-widest uppercase flex items-center justify-center gap-3 shadow-2xl active:scale-[0.98] disabled:opacity-50 disabled:grayscale transition-all ${isBidButtonDisabled ? 'cursor-not-allowed' : ''}`}
              >
                <Plus className="w-6 h-6" />
                {bidButtonLabel}
              </button>

            </div>

            <button 
              onClick={handleSkipVote}
              disabled={hasVotedToSkip}
              className={`w-full px-8 py-4 rounded-2xl glass flex items-center justify-center gap-3 transition-all ${hasVotedToSkip ? 'opacity-50 grayscale' : 'hover:bg-white/10 text-slate-400 hover:text-white'}`}
            >
              <SkipForward className="w-5 h-5" />
              <span className="text-[10px] font-black uppercase tracking-widest">
                Skip ({room.skipVotes?.length || 0}/{humanPlayers.length})
              </span>
            </button>
          </div>
        </div>

        {/* Right Column: Bidding Controls & Stats */}
        <div className="lg:col-span-7 flex flex-col gap-4 md:gap-6">
          
          {/* Current Bid Price & Highest Bidder */}
          <div className={`bento-item glass-dark relative overflow-hidden transition-all duration-300 ${bidPulse ? 'border-cyan-400/50' : ''}`}>
            <div className="pointer-events-none absolute top-0 right-0 w-56 h-56 bg-[radial-gradient(circle,rgba(6,182,212,0.12),transparent_65%)] -mr-20 -mt-20"></div>
            
            <div className="flex flex-col sm:flex-row items-center justify-between gap-5 md:gap-8 relative z-10">
              <div className="flex flex-col items-center sm:items-start">
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></div>
                  <span className="text-[10px] font-black text-slate-500 uppercase tracking-[0.3em]">Current Price</span>
                </div>
                <div className="flex items-baseline gap-2 md:gap-3">
                  <span className="text-5xl md:text-7xl font-black font-display tracking-tighter text-white tabular-nums">
                    ₹{currentBid || 0}
                  </span>
                  <span className="text-xl md:text-2xl font-black text-cyan-400 uppercase font-display">Lakhs</span>
                </div>
              </div>

              <div className="flex flex-col items-center sm:items-end">
                <span className="text-[10px] font-black text-slate-500 uppercase tracking-[0.3em] mb-3">Highest Bid</span>
                {currentBidder ? (
                  <div className="flex items-center gap-3 md:gap-4 p-3 rounded-2xl bg-white/5 border border-white/10">
                    {currentBidderTeam ? (
                      <TeamLogo code={currentBidderTeam.code} size={28} />
                    ) : (
                      <img src={currentBidder.photoURL} className="w-8 h-8 md:w-10 md:h-10 rounded-xl" alt="" />
                    )}
                    <div className="flex flex-col">
                      <span className="text-xs md:text-sm font-black uppercase tracking-tight">{currentBidder.displayName}</span>
                      <span className="text-[8px] md:text-[9px] font-black text-cyan-400 uppercase tracking-widest">Leading</span>
                    </div>
                  </div>
                ) : (
                  <div className="px-6 py-3 rounded-2xl border border-dashed border-white/10 text-slate-500 text-[10px] font-black uppercase tracking-widest">
                    No Bids Yet
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Total Purse, Squad (Min 18 · Max 25) & Expandable Teams */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 md:gap-6">
            <div className="bento-item glass-dark flex flex-col justify-between p-5 sm:p-6">
              <div className="flex items-start justify-between gap-3 mb-5 md:mb-7">
                <div className="flex flex-col">
                  <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1 flex items-center gap-1.5">
                    {isTournament && myTeamCode ? (
                      <>
                        <TeamLogo code={myTeamCode} size={16} />
                        <span>{myTeamCode} Purse</span>
                      </>
                    ) : (
                      <span>Total Purse</span>
                    )}
                  </span>
                  <div className="flex items-center gap-2 text-xl md:text-2xl font-black font-mono text-green-400 tabular-nums">
                    <Wallet className="w-4 h-4 md:w-5 md:h-5" />
                    ₹{(myPurse / 100).toFixed(2)} Cr
                  </div>
                </div>
                <div className="flex flex-col items-end">
                  <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1">
                    Squad {minSquadSize > 0 ? `(Min ${minSquadSize} · Max ${maxSquadSize})` : ''}
                  </span>
                  <div className={`text-lg md:text-xl font-black font-mono tabular-nums ${mySquadIds.length < (minSquadSize || 11) ? 'text-orange-400' : 'text-cyan-400'}`}>
                    {mySquadIds.length}/{maxSquadSize}
                  </div>
                  {maxOverseas > 0 && (
                    <span className={`text-[10px] font-bold tabular-nums mt-0.5 ${myOverseasCount >= maxOverseas ? 'text-red-400' : 'text-slate-400'}`}>
                      Overseas: {myOverseasCount}/{maxOverseas}
                    </span>
                  )}
                </div>
              </div>
              
              {/* Desktop Bid Button */}
              <div className="relative w-full">
                <button 
                  id="tour-bid-button-desktop"
                  onClick={handleBid}
                  disabled={isBidButtonDisabled}
                  className={`hidden lg:flex w-full py-5 md:py-6 rounded-[1.5rem] bg-gradient-to-r from-cyan-400 to-purple-600 text-white font-black text-lg md:text-xl tracking-widest uppercase items-center justify-center gap-3 md:gap-4 shadow-2xl hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 disabled:grayscale transition-all ${isBidButtonDisabled ? 'cursor-not-allowed' : ''}`}
                >
                  <Plus className="w-6 h-6 md:w-8 md:h-8" />
                  {bidButtonLabel}
                </button>
              </div>
            </div>

            {/* Teams Card: Small Logos, Top 10 Teams Shown by Default (Sorted by Remaining Purse) */}
            <div className="bento-item glass-dark p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-2">
                    <Users className="w-4 h-4 text-cyan-400" />
                    {isTournament ? `Top ${Math.min(10, tournamentTeamsList.length)} Teams` : 'Live Participants'}
                  </h3>
                  {isMultiplayerCloud && humanPlayers.length > 0 && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-400/25 text-[9px] font-black uppercase tracking-wider text-emerald-300 tabular-nums">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      {onlineHumanCount}/{humanPlayers.length} Online
                    </span>
                  )}
                </div>
                {isTournament && tournamentTeamsList.length > 3 && (
                  <button
                    type="button"
                    onClick={() => setExpandAllTeams((v) => !v)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[10px] font-bold text-cyan-300 transition-colors cursor-pointer"
                  >
                    <span>{expandAllTeams ? 'Compact (Top 3)' : `Show Top 10`}</span>
                    {expandAllTeams ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                  </button>
                )}
              </div>

              {isTournament ? (
                <div className="space-y-1.5">
                  {(expandAllTeams ? tournamentTeamsList.slice(0, 10) : tournamentTeamsList.slice(0, 3)).map((team) => {
                    const isMine = team.code === myTeamCode;
                    const isLeading = currentBidderId === team.code;
                    const isOfflineHuman = isMultiplayerCloud && team.hasHumanOwner && !team.isOnline;
                    return (
                      <div
                        key={team.code}
                        className={`flex items-center justify-between px-2 py-1.5 rounded-xl border transition-opacity ${
                          isLeading
                            ? 'bg-amber-400/10 border-amber-400/40'
                            : isMine
                              ? 'bg-cyan-500/10 border-cyan-400/30'
                              : isOfflineHuman
                                ? 'bg-white/[0.02] border-white/5 opacity-70'
                                : 'bg-white/5 border-white/5'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="relative flex-shrink-0">
                            <TeamLogo code={team.code} size={20} />
                            {isMultiplayerCloud && (
                              <span
                                title={team.isBotTeam ? 'AI Bot' : team.isOnline ? 'Online' : 'Offline'}
                                className={`absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full ring-1 ring-[#0b1020] ${
                                  team.isBotTeam
                                    ? 'bg-purple-400'
                                    : team.isOnline
                                      ? 'bg-emerald-400'
                                      : 'bg-rose-500'
                                }`}
                              />
                            )}
                          </div>
                          <div className="flex flex-col min-w-0">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="text-[10px] font-black uppercase tracking-tight text-white truncate">
                                {team.code} {isMine ? '(You)' : `· ${team.shortName}`}
                              </span>
                              {isMultiplayerCloud && (
                                <span
                                  className={`text-[8px] font-black uppercase tracking-wider shrink-0 ${
                                    team.isBotTeam
                                      ? 'text-purple-300'
                                      : team.isOnline
                                        ? 'text-emerald-400'
                                        : 'text-rose-400'
                                  }`}
                                >
                                  {team.isBotTeam ? 'AI' : team.isOnline ? 'Online' : 'Offline'}
                                </span>
                              )}
                            </div>
                            <span className="text-[9px] font-bold text-slate-400 tabular-nums">
                              Squad {team.squadIds.length}/{maxSquadSize}
                              {maxOverseas > 0 ? ` · OS ${team.overseasCount}/${maxOverseas}` : ''}
                            </span>
                          </div>
                        </div>
                        <span className="text-[10px] font-black font-mono text-emerald-400 tabular-nums shrink-0">
                          ₹{(team.purse / 100).toFixed(2)} Cr
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-2">
                  {visiblePlayers.slice(0, 10).map(p => {
                    const isBot = Boolean(p.isBot);
                    const isOnline = !isBot && isRoomPlayerOnline(p, user.uid, nowTick, false);
                    const isOfflineHuman = isMultiplayerCloud && !isBot && !isOnline;
                    return (
                      <div
                        key={p.uid}
                        className={`flex items-center justify-between gap-2 p-2 rounded-xl border transition-opacity ${
                          isOfflineHuman
                            ? 'bg-white/[0.02] border-white/5 opacity-70'
                            : 'bg-white/5 border-white/5'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="relative flex-shrink-0">
                            <img src={p.photoURL} className="w-6 h-6 rounded-lg object-cover" alt="" />
                            <span
                              title={isBot ? 'AI Bot' : isOnline ? 'Online' : 'Offline'}
                              className={`absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full ring-1 ring-[#0b1020] ${
                                isBot
                                  ? 'bg-purple-400'
                                  : isOnline
                                    ? 'bg-emerald-400'
                                    : 'bg-rose-500'
                              }`}
                            />
                          </div>
                          <div className="flex flex-col min-w-0">
                            <span className="text-[10px] font-black uppercase tracking-tight truncate max-w-[115px]">
                              {p.displayName}{p.uid === user.uid ? ' (You)' : ''}
                            </span>
                            <span
                              className={`text-[8px] font-black uppercase tracking-wider leading-none ${
                                isBot
                                  ? 'text-purple-300'
                                  : isOnline
                                    ? 'text-emerald-400'
                                    : 'text-rose-400'
                              }`}
                            >
                              {isBot ? 'AI Bot' : isOnline ? 'Online' : 'Offline'}
                            </span>
                          </div>
                        </div>
                        <span className="text-[9px] font-black font-mono text-slate-400 shrink-0 tabular-nums">
                          ₹{((room.purses[p.uid] || 0) / 100).toFixed(1)} Cr
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Quick Stats / Info: Sold, Remaining in Auction, Base, Inc */}
          <div className="bento-item glass-dark bg-gradient-to-br from-cyan-500/5 to-purple-500/5 grid grid-cols-4 items-center text-center py-4 md:py-6 divide-x divide-white/10">
            <div className="flex flex-col items-center gap-0.5 px-1">
              <span className="text-[8px] font-black text-slate-500 uppercase tracking-widest">Sold</span>
              <span className="text-lg md:text-2xl font-black font-display tabular-nums">{room.auctionedPlayerIds.length}</span>
            </div>
            <div className="flex flex-col items-center gap-0.5 px-1">
              <span className="text-[8px] font-black text-slate-500 uppercase tracking-widest">Remaining</span>
              <span className="text-lg md:text-2xl font-black font-display text-emerald-400 tabular-nums">
                {Math.max(0, allPlayers.length - room.auctionedPlayerIds.length)}
              </span>
            </div>
            <div className="flex flex-col items-center gap-0.5 px-1">
              <span className="text-[8px] font-black text-slate-500 uppercase tracking-widest">Base</span>
              <span className="text-lg md:text-2xl font-black font-display text-cyan-400 tabular-nums">₹{Math.max(50, currentPlayer?.basePrice || 50)}L</span>
            </div>
            <div className="flex flex-col items-center gap-0.5 px-1">
              <span className="text-[8px] font-black text-slate-500 uppercase tracking-widest">Inc</span>
              <span className="text-lg md:text-2xl font-black font-display text-purple-400 tabular-nums">
                ₹{(() => {
                  const refPrice = currentBid > 0 ? currentBid : Math.max(50, currentPlayer?.basePrice || 50);
                  return getNextBidAmount(refPrice, currentPlayer?.basePrice || 50) - refPrice;
                })()}L
              </span>
            </div>
          </div>

          {/* Actions */}
          <div className="grid grid-cols-2 sm:flex sm:flex-row justify-center items-center gap-3 mt-1">
            <button 
              onClick={() => setShowSquads(true)}
              className="w-full sm:w-auto px-4 py-3 rounded-xl glass text-cyan-400 hover:text-white hover:bg-cyan-500/10 text-[9px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2"
            >
              <Trophy className="w-4 h-4" />
              Squads
            </button>
            <button 
              onClick={onQuit}
              className="w-full sm:w-auto px-4 py-3 rounded-xl glass text-slate-500 hover:text-white hover:bg-white/5 text-[9px] font-black uppercase tracking-widest transition-all flex items-center justify-center"
            >
              Quit
            </button>
            <button 
              type="button"
              onClick={onVoteTerminate}
              disabled={humanPlayers.length > 1 && Boolean(room.terminateVotes?.includes(user.uid))}
              className={`col-span-2 sm:w-auto px-4 py-3 rounded-xl glass text-red-500 hover:text-white hover:bg-red-500/10 text-[9px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2 cursor-pointer ${humanPlayers.length > 1 && room.terminateVotes?.includes(user.uid) ? 'opacity-50 grayscale cursor-not-allowed' : ''}`}
            >
              {humanPlayers.length > 1
                ? `Terminate (${room.terminateVotes?.length || 0}/${humanPlayers.length})`
                : 'Terminate'}
            </button>
          </div>

          {/* Subtle Tournament Info Footer (Below All Controls) */}
          {isTournament && (
            <div className="rounded-xl bg-white/[0.03] border border-white/10 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
              <span className="font-semibold text-slate-300 truncate">
                {room.title || 'IPL Auction Tournament'}
              </span>
              <span className="inline-flex items-center gap-1.5 text-amber-300 font-bold">
                <Gift className="w-3.5 h-3.5" />
                <span>#1 Highest Score Wins {room.prizeLabel || 'Smartwatch'}</span>
              </span>
            </div>
          )}

        </div>
      </div>

      {/* Squads Modal */}
      <AnimatePresence>
        {showSquads && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 md:p-8 bg-[#050505]/95 backdrop-blur-xl"
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="w-full max-w-5xl h-full max-h-[85vh] glass-dark rounded-[2.5rem] overflow-hidden flex flex-col relative"
            >
              <div className="p-8 border-b border-white/10 flex items-center justify-between">
                <h2 className="text-3xl font-black uppercase tracking-tighter font-display">Auction Squads</h2>
                <button 
                  onClick={() => setShowSquads(false)}
                  className="p-4 rounded-2xl glass hover:bg-white/10 transition-all text-slate-400 hover:text-white"
                >
                  <Plus className="w-6 h-6 rotate-45" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-8">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  {isTournament ? (
                    tournamentTeamsList.map((team) => {
                      const squadPlayers = team.squadIds.map(id => playerMap.get(id)).filter(Boolean) as Player[];
                      const teamScore = squadPlayers.reduce((sum, pl) => sum + pl.auctionScore, 0);
                      return (
                        <div key={team.code} className="bento-item glass-dark border-white/5">
                          <div className="flex items-center justify-between mb-6 gap-3">
                            <div className="flex items-center gap-4 min-w-0">
                              <TeamLogo code={team.code} size={46} />
                              <div className="flex flex-col min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-lg font-black uppercase tracking-tight truncate">{team.name}</span>
                                  {isMultiplayerCloud && (
                                    <span
                                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[9px] font-black uppercase tracking-wider ${
                                        team.isBotTeam
                                          ? 'bg-purple-500/15 border-purple-400/25 text-purple-300'
                                          : team.isOnline
                                            ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300'
                                            : 'bg-rose-500/10 border-rose-400/25 text-rose-300'
                                      }`}
                                    >
                                      <span
                                        className={`w-1.5 h-1.5 rounded-full ${
                                          team.isBotTeam
                                            ? 'bg-purple-400'
                                            : team.isOnline
                                              ? 'bg-emerald-400 animate-pulse'
                                              : 'bg-rose-500'
                                        }`}
                                      />
                                      {team.isBotTeam ? 'AI Bot' : team.isOnline ? 'Online' : 'Offline'}
                                    </span>
                                  )}
                                </div>
                                <span className="text-[10px] font-black text-cyan-400 uppercase tracking-widest">
                                  Purse: ₹{(team.purse / 100).toFixed(2)} Cr · Score: {teamScore}
                                </span>
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <div className="px-3 py-1 rounded-xl bg-white/5 text-[10px] font-black uppercase tracking-widest text-slate-300">
                                {squadPlayers.length}/{maxSquadSize}
                              </div>
                              <div className="text-[9px] font-bold text-purple-300 mt-1">
                                OS {team.overseasCount}/{maxOverseas}
                              </div>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {squadPlayers.map(player => (
                              <div key={player.playerId} className="flex items-center gap-3 p-2 rounded-xl bg-white/5 border border-white/5">
                                <img
                                  src={player.photoUrl}
                                  onError={(e) => {
                                    const fallback = getPlayerFallbackAvatar(player.name);
                                    if (e.currentTarget.src !== fallback) e.currentTarget.src = fallback;
                                  }}
                                  loading="lazy"
                                  decoding="async"
                                  className="w-10 h-10 rounded-lg object-cover object-top bg-slate-900"
                                  alt={player.name}
                                  referrerPolicy="no-referrer"
                                />
                                <div className="flex flex-col min-w-0">
                                  <span className="text-[11px] font-black uppercase tracking-tight truncate">{player.name}</span>
                                  <span className="text-[9px] font-bold text-slate-500 uppercase">
                                    {player.role} {player.country !== 'India' ? '· OS' : ''}
                                  </span>
                                </div>
                              </div>
                            ))}
                            {squadPlayers.length === 0 && (
                              <div className="col-span-full py-8 text-center text-slate-600 text-[10px] font-black uppercase tracking-widest border border-dashed border-white/5 rounded-2xl">
                                No players bought yet
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    visiblePlayers.map(p => {
                      const squadIds = room.squads[p.uid] || [];
                      const squadPlayers = squadIds.map(id => playerMap.get(id)).filter(Boolean) as Player[];
                      const isBot = Boolean(p.isBot);
                      const isOnline = !isBot && isRoomPlayerOnline(p, user.uid, nowTick, false);
                      
                      return (
                        <div key={p.uid} className="bento-item glass-dark border-white/5">
                          <div className="flex items-center justify-between mb-6 gap-3">
                            <div className="flex items-center gap-4 min-w-0">
                              <div className="relative flex-shrink-0">
                                <img src={p.photoURL} className="w-12 h-12 rounded-2xl border-2 border-cyan-500/30 object-cover" alt="" />
                                <span
                                  className={`absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full ring-2 ring-[#0b1020] ${
                                    isBot
                                      ? 'bg-purple-400'
                                      : isOnline
                                        ? 'bg-emerald-400'
                                        : 'bg-rose-500'
                                  }`}
                                />
                              </div>
                              <div className="flex flex-col min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-lg font-black uppercase tracking-tight truncate">{p.displayName}</span>
                                  <span
                                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[9px] font-black uppercase tracking-wider ${
                                      isBot
                                        ? 'bg-purple-500/15 border-purple-400/25 text-purple-300'
                                        : isOnline
                                          ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300'
                                          : 'bg-rose-500/10 border-rose-400/25 text-rose-300'
                                    }`}
                                  >
                                    <span
                                      className={`w-1.5 h-1.5 rounded-full ${
                                        isBot
                                          ? 'bg-purple-400'
                                          : isOnline
                                            ? 'bg-emerald-400 animate-pulse'
                                            : 'bg-rose-500'
                                      }`}
                                    />
                                    {isBot ? 'AI Bot' : isOnline ? 'Online' : 'Offline'}
                                  </span>
                                </div>
                                <span className="text-[10px] font-black text-cyan-400 uppercase tracking-widest">
                                  Purse: ₹{((room.purses[p.uid] || 0) / 100).toFixed(2)} Cr
                                </span>
                              </div>
                            </div>
                            <div className="px-4 py-2 rounded-xl bg-white/5 text-[10px] font-black uppercase tracking-widest text-slate-500 shrink-0">
                              {squadPlayers.length} Players
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {squadPlayers.map(player => (
                              <div key={player.playerId} className="flex items-center gap-3 p-2 rounded-xl bg-white/5 border border-white/5">
                                <img
                                  src={player.photoUrl}
                                  onError={(e) => {
                                    const fallback = getPlayerFallbackAvatar(player.name);
                                    if (e.currentTarget.src !== fallback) e.currentTarget.src = fallback;
                                  }}
                                  loading="lazy"
                                  decoding="async"
                                  className="w-10 h-10 rounded-lg object-cover object-top bg-slate-900"
                                  alt={player.name}
                                  referrerPolicy="no-referrer"
                                />
                                <div className="flex flex-col min-w-0">
                                  <span className="text-[11px] font-black uppercase tracking-tight truncate">{player.name}</span>
                                  <span className="text-[9px] font-bold text-slate-500 uppercase">{player.role}</span>
                                </div>
                              </div>
                            ))}
                            {squadPlayers.length === 0 && (
                              <div className="col-span-full py-8 text-center text-slate-600 text-[10px] font-black uppercase tracking-widest border border-dashed border-white/5 rounded-2xl">
                                No players bought yet
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
};

export default AuctionGameplay;
