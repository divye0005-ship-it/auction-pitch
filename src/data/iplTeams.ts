import { IplTeamCode } from '../types';

export interface IplTeamMeta {
  code: IplTeamCode;
  name: string;
  shortName: string;
  city: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  tagline: string;
}

export const IPL_TEAMS: IplTeamMeta[] = [
  {
    code: 'RCB',
    name: 'Royal Challengers Bengaluru',
    shortName: 'Bengaluru',
    city: 'Bengaluru',
    primaryColor: '#D71920',
    secondaryColor: '#1B1B1B',
    accentColor: '#D4AF37',
    tagline: 'Play Bold',
  },
  {
    code: 'MI',
    name: 'Mumbai Indians',
    shortName: 'Mumbai',
    city: 'Mumbai',
    primaryColor: '#004BA0',
    secondaryColor: '#0A1E46',
    accentColor: '#D1AB3E',
    tagline: 'Duniya Hila Denge',
  },
  {
    code: 'KKR',
    name: 'Kolkata Knight Riders',
    shortName: 'Kolkata',
    city: 'Kolkata',
    primaryColor: '#3A225D',
    secondaryColor: '#1E1133',
    accentColor: '#F2C029',
    tagline: 'Korbo Lorbo Jeetbo',
  },
  {
    code: 'RR',
    name: 'Rajasthan Royals',
    shortName: 'Rajasthan',
    city: 'Jaipur',
    primaryColor: '#EA1A85',
    secondaryColor: '#254AA5',
    accentColor: '#FFD166',
    tagline: 'Halla Bol',
  },
  {
    code: 'GT',
    name: 'Gujarat Titans',
    shortName: 'Gujarat',
    city: 'Ahmedabad',
    primaryColor: '#1B2133',
    secondaryColor: '#0D1321',
    accentColor: '#DBBE6E',
    tagline: 'Aava De',
  },
  {
    code: 'PBKS',
    name: 'Punjab Kings',
    shortName: 'Punjab',
    city: 'Mullanpur',
    primaryColor: '#ED1B24',
    secondaryColor: '#8B0000',
    accentColor: '#E5E7EB',
    tagline: 'Sadda Punjab',
  },
  {
    code: 'DC',
    name: 'Delhi Capitals',
    shortName: 'Delhi',
    city: 'New Delhi',
    primaryColor: '#004C93',
    secondaryColor: '#172554',
    accentColor: '#EF1B23',
    tagline: 'Roar Macha',
  },
  {
    code: 'CSK',
    name: 'Chennai Super Kings',
    shortName: 'Chennai',
    city: 'Chennai',
    primaryColor: '#F9CD05',
    secondaryColor: '#B45309',
    accentColor: '#0081E9',
    tagline: 'Whistle Podu',
  },
  {
    code: 'SRH',
    name: 'Sunrisers Hyderabad',
    shortName: 'Hyderabad',
    city: 'Hyderabad',
    primaryColor: '#F26522',
    secondaryColor: '#7C2D12',
    accentColor: '#FACC15',
    tagline: 'Orange Army',
  },
  {
    code: 'LSG',
    name: 'Lucknow Super Giants',
    shortName: 'Lucknow',
    city: 'Lucknow',
    primaryColor: '#0057E2',
    secondaryColor: '#0A2540',
    accentColor: '#FF6B00',
    tagline: 'Ab Apni Baari Hai',
  },
];

export const IPL_TEAM_MAP: Record<IplTeamCode, IplTeamMeta> = IPL_TEAMS.reduce(
  (acc, team) => {
    acc[team.code] = team;
    return acc;
  },
  {} as Record<IplTeamCode, IplTeamMeta>
);

export const AUCTION_FORMAT_RULES = {
  miniShort: 'Mini Auction: FREE · Auto-starts every 1 hour (24/7)',
  miniFull: 'Mini Auction is 100% FREE, runs 24/7 every 1 hour automatically, and closes when all players finish.',
  megaShort: 'Mega Auction: ₹9 Ticket · Win Smartwatch, Gaming Console, Cricket Bat & more!',
  megaFull:
    'Mega Auction entry ticket is ₹9 — grab a chance to win exciting prizes like Smartwatch, Gaming Console, Cricket Bat & more!',
  megaPrizeLabel: 'Smartwatch, Gaming Console, Cricket Bat & more',
  miniPrizeLabel: 'Daily Champion Trophy',
} as const;

export const AUTO_MINI_AUCTION_CONFIG = {
  intervalMs: 60 * 60 * 1000, // Every 1 hour, 24/7 (1:00, 2:00, 3:00 ... IST)
  joinGraceMs: 60 * 60 * 1000, // Entire 1-hour block maps to current slot (e.g. 1:00–1:59 -> 1:00 PM, 2:00 -> 2:00 PM)
  istOffsetMs: 330 * 60 * 1000, // UTC+05:30 so slots align strictly on IST clock hours
  idPrefix: 'auto-mini-',
  titlePrefix: 'IPL Mini Auction',
  prizeLabel: 'Champion Trophy',
  purseCrore: 125,
  purseLakhs: 12500,
  minSquadSize: 18,
  maxSquadSize: 25,
  maxOverseas: 8,
} as const;

export const MINI_AUCTION_CONFIG = {
  eventId: 'ipl-mini-auction-2026',
  title: 'IPL Mega Auction 2026',
  subtitle: '₹9 Ticket · Grab a chance to win Smartwatch, Gaming Console, Cricket Bat & more',
  // 12 December 2026, 12:00 PM IST (+05:30)
  startTimeIso: '2026-12-12T12:00:00+05:30',
  displayDateLabel: '12 Dec 2026 · 12:00 PM IST',
  originalPrice: 49,
  dealPrice: 9,
  megaOriginalPrice: 49,
  megaDealPrice: 9,
  purseCrore: 125,
  purseLakhs: 12500,
  minSquadSize: 18,
  maxSquadSize: 25,
  maxOverseas: 8,
  maxUsersPerTeam: 2,
  maxTotalUsers: 20,
  prizeLabel: 'Smartwatch, Gaming Console, Cricket Bat & more',
  upiId: 'divye64@oksbi',
  upiPayeeName: 'Divye Lalwani',
  upiQrImage: '/assets/aistudio/GooglePay_QR__1__324ef936.png',
  adminEmail: 'divye0005@gmail.com',
  liveRoomCode: 'MINI26',
} as const;

export const ADMIN_EMAILS = ['divye0005@gmail.com', 'divye64@gmail.com'] as const;

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return (ADMIN_EMAILS as readonly string[]).includes(email.toLowerCase().trim());
}
