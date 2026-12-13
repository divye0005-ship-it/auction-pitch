export interface BuyAchievement {
  playerId: string;
  playerName: string;
  role: 'Batter' | 'Bowler' | 'All-Rounder' | 'Wicket-Keeper';
  team: string;
  photoUrl?: string;
  priceLakhs: number;
  auctionScore: number;
  valueRatio: number;
  achievedAt: number;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  photoURL?: string;
  email: string;
  role: 'admin' | 'user' | 'guest';
  totalWinnings: number;
  bestBuy?: BuyAchievement;
  mostExpensiveBuy?: BuyAchievement;
  createdAt: any;
}

export interface Player {
  playerId: string;
  name: string;
  team: string;
  role: 'Batter' | 'Bowler' | 'All-Rounder' | 'Wicket-Keeper';
  photoUrl?: string;
  country: string;
  stats: {
    runs?: number;
    avg?: number;
    sr?: number;
    centuries?: number;
    fifties?: number;
    wickets?: number;
    economy?: number;
    bowlAvg?: number;
    hauls?: number;
  };
  auctionScore: number;
  basePrice: number;
}

export type IplTeamCode = 'RCB' | 'MI' | 'KKR' | 'RR' | 'GT' | 'PBKS' | 'DC' | 'CSK' | 'SRH' | 'LSG';

export interface EventTicketSlot {
  bookingId: string;
  eventId?: string;
  teamCode: IplTeamCode;
  slotNumber: 1 | 2;
  userId: string;
  userName: string;
  userEmail: string;
  photoURL?: string;
  utr?: string;
  amountPaid?: number;
  status: 'pending_review' | 'approved' | 'rejected';
  claimedAt: number;
  reviewedAt?: number;
  rejectionReason?: string;
}

export interface TournamentEventDoc {
  eventId: string;
  title: string;
  auctionType?: 'mini' | 'mega';
  isPinned?: boolean;
  startTimeIso: string;
  startTimeMs?: number;
  status: 'booking_open' | 'live' | 'completed';
  liveRoomId?: string | null;
  originalPrice: number;
  dealPrice: number;
  prizeLabel: string;
  purseCrore: number;
  minSquadSize: number;
  maxSquadSize: number;
  maxOverseas: number;
  seats: Record<string, EventTicketSlot | null>;
  createdAt?: number;
  updatedAt?: number;
}

export interface Room {
  roomId: string;
  title?: string;
  hostId: string;
  playersCount: number;
  revealTimer: number;
  isPublic: boolean;
  status: 'waiting' | 'active' | 'finished';
  currentBidderId?: string | null;
  currentBidAmount?: number | null;
  currentPlayerId?: string | null;
  timerEnd?: number | null;
  players: {
    [uid: string]: {
      uid: string;
      displayName: string;
      photoURL?: string;
      isBot?: boolean;
      teamCode?: IplTeamCode;
      lastSeen?: number;
      isOffline?: boolean;
    };
  };
  squads: { [entityId: string]: string[] };
  purses: { [entityId: string]: number };
  auctionedPlayerIds: string[];
  skipVotes: string[];
  terminateVotes?: string[];
  createdAt: any;
  lastActivityAt?: any;
  // Optional Tournament / Mini Auction Configuration
  isTournament?: boolean;
  eventId?: string;
  purseLimit?: number; // in Lakhs (10000 = ₹100 Cr, 12500 = ₹125 Cr)
  minSquadSize?: number;
  maxSquadSize?: number;
  maxOverseas?: number;
  prizeLabel?: string;
  teamAssignments?: { [uid: string]: IplTeamCode };
}

export interface Message {
  id?: string;
  userId: string;
  userName: string;
  text: string;
  timestamp: any;
  reactions?: { [emoji: string]: number };
}
