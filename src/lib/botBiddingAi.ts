import { Player } from '../types';

export interface BotParticipant {
  uid: string;
  teamCode?: string;
  isBot?: boolean;
}

export interface BotBidPlanEntry {
  entityId: string;
  maxCap: number; // Maximum bid in Lakhs this franchise is willing to pay for this player
  priority: number; // Motivation score (higher = quicker to enter)
  aggressiveness: number; // 0..1 response tempo factor
}

export interface BuildBotPlanParams {
  player: Player;
  botPlayers: BotParticipant[];
  isTournament: boolean;
  purses: Record<string, number>;
  squads: Record<string, string[]>;
  playerMap: Map<string, Player>;
  minSquadSize: number;
  maxSquadSize: number;
  maxOverseas: number;
  defaultPurse: number;
}

// Target IPL 18–25 squad role distribution per franchise
const ROLE_TARGETS: Record<Player['role'], { ideal: number; softMax: number }> = {
  Batter: { ideal: 6, softMax: 8 },
  Bowler: { ideal: 7, softMax: 9 },
  'All-Rounder': { ideal: 4, softMax: 6 },
  'Wicket-Keeper': { ideal: 2, softMax: 3 },
};

// Deterministic hash in [0, 1) so each franchise has consistent scouting opinions per player
function seededUnitHash(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10000) / 10000;
}

/**
 * Calibrated IPL market valuation (in Lakhs) based on the actual curated player score range (810–990)
 * and ₹125 Cr (12,500L) purse for an 18–25 player squad.
 */
function getBaseMarketValueLakhs(player: Player): number {
  const score = player.auctionScore;
  const base = Math.max(50, player.basePrice || 50);

  // Generational icons (950–990): ₹13.5 Cr – ₹20.5 Cr
  if (score >= 950) {
    const t = Math.min(1, (score - 950) / 40);
    return Math.round(1350 + t * 700);
  }
  // Marquee stars (920–949): ₹8.5 Cr – ₹13.5 Cr
  if (score >= 920) {
    const t = (score - 920) / 30;
    return Math.round(850 + t * 500);
  }
  // Core First-XI starters (890–919): ₹4.8 Cr – ₹8.5 Cr
  if (score >= 890) {
    const t = (score - 890) / 30;
    return Math.round(480 + t * 370);
  }
  // Solid utility / impact players (860–889): ₹2.2 Cr – ₹4.8 Cr
  if (score >= 860) {
    const t = (score - 860) / 30;
    return Math.round(220 + t * 260);
  }
  // Emerging / bench depth (835–859): ₹0.9 Cr – ₹2.2 Cr
  if (score >= 835) {
    const t = (score - 835) / 25;
    return Math.round(Math.max(base, 90 + t * 130));
  }
  // Budget / fringe squad fillers (<= 834): ₹50L – ₹1.2 Cr
  const t = Math.max(0, Math.min(1, (score - 810) / 25));
  return Math.round(Math.max(base, base + t * 70));
}

/**
 * Computes a realistic per-lot bidding plan for AI franchises:
 * - Strictly reserves budget so every team can afford at least `minSquadSize` (18) players.
 * - Evaluates genuine role need (e.g., never hoarding 5 wicketkeepers) & overseas limit.
 * - Selects ONLY the 0–4 franchises genuinely interested in THIS player instead of all 9 teams bidding on everyone.
 */
export function buildPlayerBotPlan(params: BuildBotPlanParams): Map<string, BotBidPlanEntry> {
  const {
    player,
    botPlayers,
    isTournament,
    purses,
    squads,
    playerMap,
    minSquadSize,
    maxSquadSize,
    maxOverseas,
    defaultPurse,
  } = params;

  const plan = new Map<string, BotBidPlanEntry>();
  if (!botPlayers.length) return plan;

  const targetMinSquad = minSquadSize > 0 ? minSquadSize : 12;
  const basePrice = Math.max(50, player.basePrice || 50);
  const isOverseasPlayer = Boolean(player.country && player.country !== 'India');
  const marketVal = getBaseMarketValueLakhs(player);
  const roleTarget = ROLE_TARGETS[player.role] || { ideal: 5, softMax: 8 };
  const playerDemandRoll = seededUnitHash(`demand_${player.playerId}`);

  interface Candidate {
    entityId: string;
    maxCap: number;
    desire: number;
    aggressiveness: number;
  }

  const candidates: Candidate[] = [];

  for (const bot of botPlayers) {
    const entityId = isTournament && bot.teamCode ? bot.teamCode : bot.uid;
    const purse = purses[entityId] ?? defaultPurse;
    const squad = squads[entityId] || [];

    // 1. Hard squad size cap
    if (squad.length >= maxSquadSize) continue;

    // 2. Hard overseas cap
    let overseasCount = 0;
    let roleCount = 0;
    let marqueeCount = 0;

    for (const id of squad) {
      const pl = playerMap.get(id);
      if (!pl) continue;
      if (pl.country && pl.country !== 'India') overseasCount++;
      if (pl.role === player.role) roleCount++;
      if (pl.auctionScore >= 920) marqueeCount++;
    }

    if (maxOverseas > 0 && isOverseasPlayer && overseasCount >= maxOverseas) continue;

    // 3. Hard legal Min-18 reserve rule (matches human player rule: ₹50L per remaining required slot)
    const remainingRequiredAfterBuy = Math.max(0, targetMinSquad - (squad.length + 1));
    const hardReserve = remainingRequiredAfterBuy * 50;
    const maxLegalBid = purse - hardReserve;
    if (maxLegalBid < basePrice) continue;

    // 4. Smart GM budget-per-slot planning (125 Cr / 18 = ₹6.94 Cr avg at start)
    const slotsStillNeeded =
      squad.length < targetMinSquad
        ? targetMinSquad - squad.length
        : Math.max(1, maxSquadSize - squad.length);
    const avgBudgetPerSlot = purse / slotsStillNeeded;

    // Keep realistic cushion per remaining required slot so the team doesn't go broke buying 12 ₹50L scraps
    const desiredReservePerSlot =
      player.auctionScore >= 935 ? 115 : player.auctionScore >= 890 ? 145 : 165;
    const smartReserve = remainingRequiredAfterBuy * desiredReservePerSlot;

    // In late-stage survival mode (purse tight & need cheap fillers to reach 18), relax smart cushion toward hard reserve
    const isBudgetSurvival = squad.length < targetMinSquad && avgBudgetPerSlot <= 220 && basePrice <= 100;
    const effectiveMaxSpend = isBudgetSurvival
      ? Math.min(maxLegalBid, Math.max(basePrice, Math.round(avgBudgetPerSlot * 1.15)))
      : Math.max(0, purse - smartReserve);

    if (effectiveMaxSpend < basePrice) continue;

    // 5. Role saturation check — realistic franchise squad balance
    if (roleCount >= roleTarget.softMax) {
      // Only consider saturated role if desperate to hit 18 on a cheap ₹50L–₹100L base deal
      if (!isBudgetSurvival) continue;
    }

    // Overseas slot preservation: if already at 6–7 overseas, skip mid/low overseas players
    if (maxOverseas > 0 && isOverseasPlayer && overseasCount >= maxOverseas - 2 && player.auctionScore < 900) {
      continue;
    }

    // 6. Franchise scouting preference & personality (deterministic per team + player)
    const scoutingRoll = seededUnitHash(`${entityId}_${player.playerId}`);
    const teamStyleRoll = seededUnitHash(`style_${entityId}`);
    // Style multiplier: Value-Hunter (0.86) · Balanced (1.0) · Aggressive (1.14)
    const styleMult = teamStyleRoll < 0.33 ? 0.86 : teamStyleRoll < 0.67 ? 1.0 : 1.14;

    // Role need multiplier
    let roleNeedMult = 1.0;
    let roleDesireBoost = 1.0;
    if (roleCount === 0) {
      roleNeedMult = 1.12;
      roleDesireBoost = 1.35;
    } else if (roleCount < roleTarget.ideal) {
      roleNeedMult = 1.0;
      roleDesireBoost = 1.08;
    } else {
      // Already met ideal count for this role: only interested as a cheap backup
      roleNeedMult = 0.62;
      roleDesireBoost = 0.42;
    }

    // Budget health multiplier: teams with healthy purse/slot bid closer to full value;
    // teams that already splurged tighten up automatically
    const budgetHealth = Math.max(0.42, Math.min(1.18, avgBudgetPerSlot / 650));

    // Prevent one team from hoarding 4+ marquee stars while starving the rest of its 18-man squad
    let splurgePenalty = 1.0;
    if (player.auctionScore >= 920 && marqueeCount >= 3 && avgBudgetPerSlot < 600) {
      splurgePenalty = 0.68;
    } else if (player.auctionScore >= 920 && marqueeCount >= 2 && avgBudgetPerSlot < 500) {
      splurgePenalty = 0.78;
    }

    // Per-slot ceiling so a single player can't destroy a team's 18-player economy
    const singlePlayerSlotCeiling =
      player.auctionScore >= 950
        ? Math.min(2250, avgBudgetPerSlot * 3.1)
        : player.auctionScore >= 920
          ? Math.min(1600, avgBudgetPerSlot * 2.35)
          : player.auctionScore >= 890
            ? Math.min(1050, avgBudgetPerSlot * 1.65)
            : player.auctionScore >= 860
              ? Math.min(600, avgBudgetPerSlot * 1.1)
              : Math.min(300, Math.max(basePrice * 2, avgBudgetPerSlot * 0.6));

    // Scouting variance around market value (0.72x to 1.24x)
    const scoutingMult = 0.72 + scoutingRoll * 0.52;
    const rawValuation = marketVal * styleMult * roleNeedMult * budgetHealth * splurgePenalty * scoutingMult;

    // Final personal cap for this franchise on this lot
    let maxCap = Math.min(rawValuation, singlePlayerSlotCeiling, effectiveMaxSpend, maxLegalBid);
    // Round cleanly to 10L / 25L steps
    maxCap = maxCap < 200 ? Math.floor(maxCap / 10) * 10 : Math.floor(maxCap / 25) * 25;

    if (maxCap < basePrice) continue;

    // Overall desire score decides WHICH 1–4 franchises enter this player's lot
    const marginRatio = (maxCap - basePrice) / Math.max(100, marketVal);
    const desire =
      (0.45 + scoutingRoll * 0.55) *
      roleDesireBoost *
      Math.max(0.5, budgetHealth) *
      splurgePenalty *
      (0.75 + Math.min(0.6, marginRatio));

    candidates.push({
      entityId,
      maxCap,
      desire,
      aggressiveness: 0.4 + teamStyleRoll * 0.6,
    });
  }

  if (candidates.length === 0) return plan;

  // Sort by genuine desire (highest first)
  candidates.sort((a, b) => b.desire - a.desire);

  // Special case: 1v1 Quick Solo (only 1 bot total)
  if (botPlayers.length === 1) {
    const soloBot = candidates[0];
    // Occasionally pass on low-tier unneeded players so user gets steals or unsold lots
    if (player.auctionScore < 855 && soloBot.desire < 0.72) {
      return plan;
    }
    plan.set(soloBot.entityId, {
      entityId: soloBot.entityId,
      maxCap: soloBot.maxCap,
      priority: soloBot.desire,
      aggressiveness: soloBot.aggressiveness,
    });
    return plan;
  }

  // Multi-team IPL Auction (e.g., 9 AI bots + 1 human):
  // Cap active bidders to a realistic 0–4 teams per player — NEVER all 9 teams piling in!
  let maxInterestedTeams: number;
  if (player.auctionScore >= 950) {
    maxInterestedTeams = playerDemandRoll > 0.4 ? 4 : 3;
  } else if (player.auctionScore >= 915) {
    maxInterestedTeams = playerDemandRoll > 0.45 ? 3 : 2;
  } else if (player.auctionScore >= 875) {
    maxInterestedTeams = playerDemandRoll > 0.65 ? 3 : 2;
  } else if (player.auctionScore >= 845) {
    maxInterestedTeams = playerDemandRoll > 0.55 ? 2 : 1;
  } else {
    // Low-tier / fringe player: 0, 1, or 2 teams (allows genuine base-price steals & occasional UNSOLD!)
    if (playerDemandRoll < 0.22) maxInterestedTeams = 0;
    else if (playerDemandRoll < 0.78) maxInterestedTeams = 1;
    else maxInterestedTeams = 2;
  }

  // Filter out lukewarm teams unless they're the sole value-hunter
  const minDesireThreshold = player.auctionScore >= 900 ? 0.52 : 0.6;
  const selected = candidates
    .filter((c, idx) => c.desire >= minDesireThreshold || (idx === 0 && maxInterestedTeams >= 1 && player.auctionScore >= 860))
    .slice(0, maxInterestedTeams);

  for (const s of selected) {
    plan.set(s.entityId, {
      entityId: s.entityId,
      maxCap: s.maxCap,
      priority: s.desire,
      aggressiveness: s.aggressiveness,
    });
  }

  return plan;
}
