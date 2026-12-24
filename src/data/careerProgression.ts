import {
  CareerMentorReactionCode,
  CareerMentorTopic,
  CareerRaceMetrics,
  CareerRaceReview,
  CareerReputationTierId,
  CareerSeasonGoal,
  CareerSponsorGoalType,
  CareerSponsorId,
  CareerSponsorProgressEntry,
  CareerSponsorUnlockId,
  CircuitId,
  WeatherMode,
} from '../types/game';

export const CAREER_MENTOR_NAME = 'Marco Bellini';
export const CAREER_MANAGER_NAME = 'Elena Vance';

export const PRO_HELMET_PRESETS = ['#00E5FF', '#D4AF37', '#F43F5E', '#A3E635'] as const;

export interface ReputationTierInfo {
  id: CareerReputationTierId;
  minRep: number;
  nextRep: number | null;
  level: number;
}

export const REPUTATION_TIERS: ReputationTierInfo[] = [
  { id: 'rookie', minRep: 0, nextRep: 150, level: 1 },
  { id: 'challenger', minRep: 150, nextRep: 320, level: 2 },
  { id: 'contender', minRep: 320, nextRep: 550, level: 3 },
  { id: 'factory_ace', minRep: 550, nextRep: 850, level: 4 },
  { id: 'legend', minRep: 850, nextRep: null, level: 5 },
];

export function getReputationTierInfo(reputation: number): ReputationTierInfo {
  for (let i = REPUTATION_TIERS.length - 1; i >= 0; i--) {
    if (reputation >= REPUTATION_TIERS[i].minRep) {
      return REPUTATION_TIERS[i];
    }
  }
  return REPUTATION_TIERS[0];
}

export interface CareerSponsorDefinition {
  id: CareerSponsorId;
  name: string;
  accentColor: string;
  goalType: CareerSponsorGoalType;
  targetCount: number;
  minReputation: number;
  rewardRep: number;
  rewardRating: number;
  unlockPerk?: CareerSponsorUnlockId;
}

export const CAREER_SPONSORS: CareerSponsorDefinition[] = [
  {
    id: 'apex_telemetry',
    name: 'APEX TELEMETRY',
    accentColor: '#38BDF8',
    goalType: 'clean_finish',
    targetCount: 2,
    minReputation: 0,
    rewardRep: 35,
    rewardRating: 1,
    unlockPerk: 'pro_helmets',
  },
  {
    id: 'aeroshield_tires',
    name: 'AEROSHIELD TYRES',
    accentColor: '#10B981',
    goalType: 'tire_care',
    targetCount: 1,
    minReputation: 0,
    rewardRep: 40,
    rewardRating: 1,
    unlockPerk: 'second_sponsor_slot',
  },
  {
    id: 'veloce_chrono',
    name: 'VELOCE CHRONO',
    accentColor: '#F97316',
    goalType: 'gain_positions',
    targetCount: 1,
    minReputation: 140,
    rewardRep: 50,
    rewardRating: 1,
  },
  {
    id: 'kinetix_energy',
    name: 'KINETIX ENERGY',
    accentColor: '#EAB308',
    goalType: 'score_points',
    targetCount: 2,
    minReputation: 220,
    rewardRep: 65,
    rewardRating: 1,
    unlockPerk: 'manager_fast_track',
  },
  {
    id: 'solstice_bank',
    name: 'SOLSTICE BANK',
    accentColor: '#F59E0B',
    goalType: 'podium_finish',
    targetCount: 1,
    minReputation: 360,
    rewardRep: 90,
    rewardRating: 2,
    unlockPerk: 'prestige_crest',
  },
  {
    id: 'titan_motorsport',
    name: 'TITAN MOTORSPORT',
    accentColor: '#EF4444',
    goalType: 'win_or_fastest_lap',
    targetCount: 1,
    minReputation: 540,
    rewardRep: 120,
    rewardRating: 2,
  },
];

export const VALID_SPONSOR_IDS = new Set<CareerSponsorId>(CAREER_SPONSORS.map((s) => s.id));
export const VALID_PERK_IDS = new Set<CareerSponsorUnlockId>([
  'pro_helmets',
  'second_sponsor_slot',
  'manager_fast_track',
  'prestige_crest',
]);

export function createDefaultSponsorProgress(): Record<
  CareerSponsorId,
  CareerSponsorProgressEntry
> {
  return {
    apex_telemetry: { progress: 0, completions: 0 },
    aeroshield_tires: { progress: 0, completions: 0 },
    veloce_chrono: { progress: 0, completions: 0 },
    kinetix_energy: { progress: 0, completions: 0 },
    solstice_bank: { progress: 0, completions: 0 },
    titan_motorsport: { progress: 0, completions: 0 },
  };
}

export function sanitizeSponsorProgress(
  raw: unknown
): Record<CareerSponsorId, CareerSponsorProgressEntry> {
  const base = createDefaultSponsorProgress();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, Partial<CareerSponsorProgressEntry> | undefined>;
  for (const sp of CAREER_SPONSORS) {
    const entry = obj[sp.id];
    if (entry && typeof entry === 'object') {
      base[sp.id] = {
        progress:
          typeof entry.progress === 'number' && Number.isFinite(entry.progress)
            ? Math.max(0, Math.min(sp.targetCount - 1, Math.floor(entry.progress)))
            : 0,
        completions:
          typeof entry.completions === 'number' && Number.isFinite(entry.completions)
            ? Math.max(0, Math.floor(entry.completions))
            : 0,
      };
    }
  }
  return base;
}

export function getMaxSponsorSlots(unlockedPerks: CareerSponsorUnlockId[]): number {
  return unlockedPerks.includes('second_sponsor_slot') ? 2 : 1;
}

export function getSponsorDefinition(id: CareerSponsorId): CareerSponsorDefinition {
  return CAREER_SPONSORS.find((s) => s.id === id) || CAREER_SPONSORS[0];
}

export function createSeasonGoalForTier(tierRank: number): CareerSeasonGoal {
  if (tierRank <= 1) {
    return {
      targetStandingsPos: 14,
      targetPoints: 12,
      targetBeatTeammateRounds: 10,
      beatTeammateRounds: 0,
    };
  }
  if (tierRank <= 4) {
    return {
      targetStandingsPos: 10,
      targetPoints: 45,
      targetBeatTeammateRounds: 12,
      beatTeammateRounds: 0,
    };
  }
  if (tierRank <= 6) {
    return {
      targetStandingsPos: 6,
      targetPoints: 130,
      targetBeatTeammateRounds: 13,
      beatTeammateRounds: 0,
    };
  }
  return {
    targetStandingsPos: 3,
    targetPoints: 260,
    targetBeatTeammateRounds: 14,
    beatTeammateRounds: 0,
  };
}

export type CircuitDrivingProfile =
  | 'street_precision'
  | 'high_speed_braking'
  | 'aero_sweepers'
  | 'traction_technical';

export const CIRCUIT_DRIVING_PROFILE: Record<CircuitId, CircuitDrivingProfile> = {
  monaco: 'street_precision',
  baku: 'street_precision',
  singapore: 'street_precision',
  monza: 'high_speed_braking',
  spa: 'high_speed_braking',
  bahrain: 'high_speed_braking',
  austria: 'high_speed_braking',
  canada: 'high_speed_braking',
  suzuka: 'aero_sweepers',
  silverstone: 'aero_sweepers',
  barcelona: 'aero_sweepers',
  zandvoort: 'aero_sweepers',
  portimao: 'aero_sweepers',
  istanbul: 'aero_sweepers',
  interlagos: 'traction_technical',
  hungaroring: 'traction_technical',
  melbourne: 'traction_technical',
  mexico: 'traction_technical',
  shanghai: 'traction_technical',
  austin: 'traction_technical',
  hockenheim: 'traction_technical',
  paulRicard: 'traction_technical',
  sepang: 'traction_technical',
  abuDhabi: 'traction_technical',
};

export function getRecommendedMentorTopic(
  circuitId: CircuitId,
  weatherMode: WeatherMode,
  lastReview: CareerRaceReview | null
): CareerMentorTopic {
  if (lastReview && (lastReview.offTrackCount ?? 0) >= 5) return 'braking';
  if (lastReview && (lastReview.finishTireWearPct ?? 0) >= 75) return 'tires';
  if (weatherMode === 'rain') return 'tires';
  const profile = CIRCUIT_DRIVING_PROFILE[circuitId] || 'traction_technical';
  if (profile === 'high_speed_braking') return 'braking';
  if (profile === 'aero_sweepers') return 'tires';
  if (profile === 'street_precision') return 'corners';
  return 'pace';
}

export function pickMentorReaction(params: {
  playerPos: number;
  positionsGained: number;
  posMet: boolean;
  mateMet: boolean;
  offTrackCount: number;
  finishTireWearPct: number;
  hadFastestLap: boolean;
}): CareerMentorReactionCode {
  const {
    playerPos,
    positionsGained,
    posMet,
    mateMet,
    offTrackCount,
    finishTireWearPct,
    hadFastestLap,
  } = params;

  if (playerPos <= 3) return 'podium_masterclass';
  if (offTrackCount >= 5) return 'offtrack_warning';
  if (finishTireWearPct >= 78) return 'high_tire_wear';
  if (positionsGained >= 3 && (posMet || mateMet)) return 'charge_through_pack';
  if (hadFastestLap || (playerPos <= 10 && posMet)) return 'points_breakthrough';
  if (finishTireWearPct <= 55 && offTrackCount <= 2) return 'tire_whisperer';
  if (!posMet && !mateMet) return 'missed_targets';
  if (offTrackCount <= 1 && mateMet) return 'clean_precision';
  return 'solid_progress';
}

export function evaluateSponsorGoalsForRace(params: {
  activeSponsorIds: CareerSponsorId[];
  sponsorProgress: Record<CareerSponsorId, CareerSponsorProgressEntry>;
  unlockedPerks: CareerSponsorUnlockId[];
  playerPos: number;
  pointsEarned: number;
  metrics: CareerRaceMetrics;
}): {
  nextProgress: Record<CareerSponsorId, CareerSponsorProgressEntry>;
  nextUnlockedPerks: CareerSponsorUnlockId[];
  completedSponsorIds: CareerSponsorId[];
  newlyUnlockedPerks: CareerSponsorUnlockId[];
  bonusRep: number;
  bonusRating: number;
} {
  const nextProgress: Record<CareerSponsorId, CareerSponsorProgressEntry> = {
    ...params.sponsorProgress,
  };
  const perkSet = new Set<CareerSponsorUnlockId>(params.unlockedPerks);
  const completedSponsorIds: CareerSponsorId[] = [];
  const newlyUnlockedPerks: CareerSponsorUnlockId[] = [];
  let bonusRep = 0;
  let bonusRating = 0;

  const positionsGained = Math.max(0, params.metrics.startPos - params.playerPos);

  for (const sponsorId of params.activeSponsorIds) {
    const def = getSponsorDefinition(sponsorId);
    let qualifies = false;

    switch (def.goalType) {
      case 'clean_finish':
        qualifies = params.metrics.offTrackCount <= 3;
        break;
      case 'tire_care':
        qualifies =
          params.metrics.finishTireWearPct <= 68 && params.metrics.offTrackCount <= 4;
        break;
      case 'gain_positions':
        qualifies =
          positionsGained >= 3 || (params.metrics.startPos <= 2 && params.playerPos === 1);
        break;
      case 'score_points':
        qualifies = params.pointsEarned > 0 || params.playerPos <= 10;
        break;
      case 'podium_finish':
        qualifies = params.playerPos <= 3;
        break;
      case 'win_or_fastest_lap':
        qualifies = params.playerPos === 1 || params.metrics.hadFastestLap;
        break;
    }

    if (!qualifies) continue;

    const prevEntry = nextProgress[sponsorId] || { progress: 0, completions: 0 };
    const nextCount = prevEntry.progress + 1;
    if (nextCount >= def.targetCount) {
      nextProgress[sponsorId] = {
        progress: 0,
        completions: prevEntry.completions + 1,
      };
      completedSponsorIds.push(sponsorId);
      bonusRep += def.rewardRep;
      bonusRating += def.rewardRating;
      if (def.unlockPerk && !perkSet.has(def.unlockPerk)) {
        perkSet.add(def.unlockPerk);
        newlyUnlockedPerks.push(def.unlockPerk);
      }
    } else {
      nextProgress[sponsorId] = {
        progress: nextCount,
        completions: prevEntry.completions,
      };
    }
  }

  return {
    nextProgress,
    nextUnlockedPerks: Array.from(perkSet),
    completedSponsorIds,
    newlyUnlockedPerks,
    bonusRep,
    bonusRating,
  };
}

export function getManagerSeatStatus(
  driverRating: number,
  tierRank: number,
  resultsCount: number,
  seasonGoal: CareerSeasonGoal,
  currentPoints: number
): 'secured' | 'solid' | 'at_risk' {
  const expectedRating = 58 + tierRank * 3;
  const expectedPointsPace =
    resultsCount > 0 ? Math.round((seasonGoal.targetPoints / 24) * resultsCount) : 0;

  if (driverRating >= expectedRating + 2 || currentPoints >= expectedPointsPace + 4) {
    return 'secured';
  }
  if (driverRating < expectedRating - 3 && resultsCount >= 3 && currentPoints < expectedPointsPace * 0.5) {
    return 'at_risk';
  }
  return 'solid';
}
