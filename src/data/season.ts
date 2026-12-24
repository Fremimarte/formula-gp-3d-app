import {
  AiDifficulty,
  CareerCustomDriver,
  CareerHistoryEntry,
  CareerObjective,
  CareerRaceMetrics,
  CareerRaceReview,
  CareerSeasonGoal,
  CareerSponsorId,
  CareerSponsorUnlockId,
  CareerState,
  ChampionshipFormat,
  ChampionshipState,
  CircuitId,
  ContractOffer,
  DrivingMode,
  LapCount,
  QualifyingResultEntry,
  StandingsEntry,
  TeamConfig,
  TrackCondition,
  WeatherMode,
} from '../types/game';
import {
  createDefaultSponsorProgress,
  createSeasonGoalForTier,
  evaluateSponsorGoalsForRace,
  getMaxSponsorSlots,
  pickMentorReaction,
  sanitizeSponsorProgress,
  VALID_PERK_IDS,
  VALID_SPONSOR_IDS,
} from './careerProgression';
import { normalizeCountryCode } from './countries';
import {
  advanceRdAfterRace,
  createInitialRdState,
  getInstalledRdCount,
  sanitizeRdState,
} from './rdUpgrades';
import { DEFAULT_TEAMS, sanitizeDriverNumber } from './teams';

/**
 * Exact 24-track official default calendar order for Championship, Simple Race & Career:
 * 1. Australia (Melbourne) -> ... -> 24. UAE (Abu Dhabi)
 */
export const OFFICIAL_CIRCUIT_ORDER: CircuitId[] = [
  'melbourne',
  'shanghai',
  'suzuka',
  'bahrain',
  'canada',
  'monaco',
  'barcelona',
  'austria',
  'silverstone',
  'spa',
  'portimao',
  'zandvoort',
  'hungaroring',
  'monza',
  'paulRicard',
  'hockenheim',
  'baku',
  'istanbul',
  'sepang',
  'singapore',
  'austin',
  'mexico',
  'interlagos',
  'abuDhabi',
];

export const BARCELONA_TRIAL_CIRCUIT_ID: CircuitId = 'barcelona';
export const BARCELONA_TRIAL_TARGET_ARCADE_MS = 75_000; // 1:15.00 Arcade target
export const BARCELONA_TRIAL_TARGET_SIM_MS = 80_000; // 1:20.00 Simulator target
export const BARCELONA_TRIAL_TARGET_MS = BARCELONA_TRIAL_TARGET_ARCADE_MS;

export function getTrialTargetLapMs(drivingMode: DrivingMode): number {
  return drivingMode === 'simulator'
    ? BARCELONA_TRIAL_TARGET_SIM_MS
    : BARCELONA_TRIAL_TARGET_ARCADE_MS;
}

export const CIRCUIT_ACCENT: Record<CircuitId, string> = {
  melbourne: '#0284c7',
  shanghai: '#e2231a',
  suzuka: '#ef4444',
  bahrain: '#dc2626',
  canada: '#ef4444',
  monaco: '#ef4444',
  barcelona: '#eab308',
  austria: '#dc2626',
  silverstone: '#2563eb',
  spa: '#eab308',
  portimao: '#dc2626',
  zandvoort: '#f97316',
  hungaroring: '#e11d48',
  monza: '#15803d',
  paulRicard: '#2563eb',
  hockenheim: '#eab308',
  baku: '#0ea5e9',
  istanbul: '#e2231a',
  sepang: '#dc2626',
  singapore: '#e11d48',
  austin: '#2563eb',
  mexico: '#15803d',
  interlagos: '#16a34a',
  abuDhabi: '#0ea5e9',
};

export const CIRCUIT_DYNAMIC_RAIN_CHANCE: Record<CircuitId, number> = {
  bahrain: 0.04,
  abuDhabi: 0.04,
  mexico: 0.10,
  barcelona: 0.11,
  paulRicard: 0.11,
  baku: 0.12,
  monaco: 0.12,
  monza: 0.14,
  portimao: 0.15,
  austin: 0.16,
  melbourne: 0.18,
  hungaroring: 0.18,
  istanbul: 0.20,
  hockenheim: 0.22,
  canada: 0.24,
  shanghai: 0.24,
  austria: 0.24,
  zandvoort: 0.26,
  suzuka: 0.35,
  silverstone: 0.36,
  singapore: 0.36,
  interlagos: 0.38,
  sepang: 0.38,
  spa: 0.40,
};

export function getCircuitDynamicRainChance(circuitId: CircuitId): number {
  return CIRCUIT_DYNAMIC_RAIN_CHANCE[circuitId] ?? 0.2;
}

export const F1_POINTS_TABLE = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1] as const;

export function getChampionshipTargetCount(format: ChampionshipFormat): number {
  if (format === '25') return 6;
  if (format === '50') return 12;
  return OFFICIAL_CIRCUIT_ORDER.length; // 24
}

export function getCircuitCountLabel(format: ChampionshipFormat): number {
  return getChampionshipTargetCount(format);
}

const CAREER_STORAGE_KEY = 'formula_reborn_career_v2';
const CHAMPIONSHIP_STORAGE_KEY = 'formula_reborn_championship_v1';

export const CAREER_PLAYER_DRIVER_ID = 'career_player';

export function createDefaultCareerCustomDriver(): CareerCustomDriver {
  return {
    firstName: '',
    lastName: '',
    code: '',
    number: 27,
    flagCode: 'ES',
    helmetColor: '#FF6B00',
  };
}

export function sanitizeCareerCustomDriver(
  raw: Partial<CareerCustomDriver> | undefined
): CareerCustomDriver {
  const firstName = typeof raw?.firstName === 'string' ? raw.firstName.slice(0, 16) : '';
  const lastName = typeof raw?.lastName === 'string' ? raw.lastName.slice(0, 16) : '';
  const code =
    typeof raw?.code === 'string'
      ? raw.code.replace(/[^a-zA-Z]/g, '').toUpperCase().slice(0, 3)
      : '';
  const number = sanitizeDriverNumber(raw?.number, 27);
  const flagCode = normalizeCountryCode(raw?.flagCode, 'ES');
  const helmetColor =
    typeof raw?.helmetColor === 'string' && raw.helmetColor.startsWith('#')
      ? raw.helmetColor
      : '#FF6B00';
  return { firstName, lastName, code, number, flagCode, helmetColor };
}

export function isCareerCustomDriverValid(driver: CareerCustomDriver): boolean {
  return (
    driver.firstName.trim().length > 0 &&
    driver.lastName.trim().length > 0 &&
    driver.code.trim().length === 3 &&
    Number.isFinite(driver.number) &&
    driver.number >= 1 &&
    driver.number <= 99
  );
}

export function buildCareerTeams(
  baseTeams: TeamConfig[],
  career: CareerState
): TeamConfig[] {
  const worstIdx = getWorstTeamIndex(baseTeams);
  const activeTeamIdx = career.phase === 'trial' ? worstIdx : career.teamIndex;
  const fullName =
    `${career.customDriver.firstName.trim()} ${career.customDriver.lastName.trim()}`.trim() ||
    'Career Driver';
  const cleanCode =
    career.customDriver.code.trim().toUpperCase().slice(0, 3) || 'YOU';
  const safeNum = sanitizeDriverNumber(career.customDriver.number, 27);
  const safeFlag = normalizeCountryCode(career.customDriver.flagCode, 'ES');

  return baseTeams.map((team, idx) => {
    if (idx !== activeTeamIdx) return team;
    const seatIdx = career.driverIndex;
    const nextDrivers: [TeamConfig['drivers'][0], TeamConfig['drivers'][1]] = [
      { ...team.drivers[0] },
      { ...team.drivers[1] },
    ];
    nextDrivers[seatIdx] = {
      ...nextDrivers[seatIdx],
      id: CAREER_PLAYER_DRIVER_ID,
      name: fullName,
      code: cleanCode,
      number: safeNum,
      flagCode: safeFlag,
      helmetColor: career.customDriver.helmetColor || nextDrivers[seatIdx].helmetColor,
    };
    return {
      ...team,
      drivers: nextDrivers,
    };
  });
}

export interface RankedTeamEntry {
  teamIndex: number;
  team: TeamConfig;
  avgPace: number;
  tierRank: number; // 0 = worst team, length-1 = fastest team
}

export function rankTeamsByTier(teams: TeamConfig[]): RankedTeamEntry[] {
  const list = teams.map((team, teamIndex) => ({
    teamIndex,
    team,
    avgPace: (team.drivers[0].paceFactor + team.drivers[1].paceFactor) * 0.5,
    tierRank: 0,
  }));
  list.sort((a, b) => a.avgPace - b.avgPace || b.teamIndex - a.teamIndex);
  return list.map((entry, idx) => ({ ...entry, tierRank: idx }));
}

export function getWorstTeamIndex(teams: TeamConfig[]): number {
  const ranked = rankTeamsByTier(teams);
  return ranked[0]?.teamIndex ?? Math.max(0, teams.length - 1);
}

export function getTierLabelForRank(
  tierRank: number
): 'backmarker' | 'midfield' | 'upper_midfield' | 'top' {
  if (tierRank <= 1) return 'backmarker';
  if (tierRank <= 4) return 'midfield';
  if (tierRank <= 6) return 'upper_midfield';
  return 'top';
}

export function getTargetFinishForTier(tierRank: number): number {
  const table = [15, 14, 12, 11, 10, 8, 6, 5, 3, 2];
  return table[Math.max(0, Math.min(table.length - 1, tierRank))];
}

export function generateCareerObjectives(
  teams: TeamConfig[],
  teamIndex: number,
  round: number
): CareerObjective[] {
  const ranked = rankTeamsByTier(teams);
  const entry = ranked.find((r) => r.teamIndex === teamIndex) || ranked[0];
  const baseTarget = getTargetFinishForTier(entry?.tierRank ?? 0);
  // Subtle round-to-round variation (-1 on occasional rounds for variety, never unfair)
  const targetPos =
    round > 0 && round % 4 === 3 && baseTarget > 2 ? baseTarget - 1 : baseTarget;

  return [
    {
      id: `r${round + 1}_pos`,
      type: 'finish_pos',
      targetPos,
    },
    {
      id: `r${round + 1}_mate`,
      type: 'beat_teammate',
    },
  ];
}

export function generateInitialContractOffers(teams: TeamConfig[]): ContractOffer[] {
  const ranked = rankTeamsByTier(teams);
  return ranked.slice(0, 2).map((entry) => ({
    teamIndex: entry.teamIndex,
    teamId: entry.team.id,
    teamName: entry.team.name,
    flagCode: entry.team.flagCode,
    primaryColor: entry.team.primaryColor,
    secondaryColor: entry.team.secondaryColor,
    tierLabel: getTierLabelForRank(entry.tierRank),
    targetFinishPos: getTargetFinishForTier(entry.tierRank),
    isRenewal: false,
    minRatingRequired: 55,
    managerReasonCode: 'rookie_seat',
  }));
}

export function generateContractOffers(
  teams: TeamConfig[],
  currentTeamIndex: number,
  driverRating: number,
  stage: 'midseason' | 'endseason',
  reputation = 60,
  unlockedPerks: CareerSponsorUnlockId[] = []
): ContractOffer[] {
  const ranked = rankTeamsByTier(teams);
  const currentEntry = ranked.find((r) => r.teamIndex === currentTeamIndex) || ranked[0];

  let maxUnlockedTier = 2;
  if (driverRating >= 86) maxUnlockedTier = 9;
  else if (driverRating >= 80) maxUnlockedTier = 7;
  else if (driverRating >= 73) maxUnlockedTier = 6;
  else if (driverRating >= 66) maxUnlockedTier = 4;
  else if (driverRating >= 60) maxUnlockedTier = 3;

  const hasFastTrack = unlockedPerks.includes('manager_fast_track');
  if (hasFastTrack || reputation >= 380) {
    maxUnlockedTier = Math.min(9, maxUnlockedTier + 1);
  }

  if (stage === 'endseason' && driverRating >= 82) {
    maxUnlockedTier = Math.min(9, maxUnlockedTier + 1);
  }

  // Always offer current team renewal first
  const offers: ContractOffer[] = [
    {
      teamIndex: currentEntry.teamIndex,
      teamId: currentEntry.team.id,
      teamName: currentEntry.team.name,
      flagCode: currentEntry.team.flagCode,
      primaryColor: currentEntry.team.primaryColor,
      secondaryColor: currentEntry.team.secondaryColor,
      tierLabel: getTierLabelForRank(currentEntry.tierRank),
      targetFinishPos: getTargetFinishForTier(currentEntry.tierRank),
      isRenewal: true,
      minRatingRequired: 50,
      managerReasonCode: 'team_renewal',
    },
  ];

  // Add up to 3 progressive offers from other teams eligible for driverRating & reputation (preferring upgrades)
  const candidates = ranked
    .filter(
      (r) =>
        r.teamIndex !== currentTeamIndex &&
        r.tierRank <= maxUnlockedTier &&
        r.tierRank >= Math.max(1, currentEntry.tierRank)
    )
    .sort((a, b) => b.tierRank - a.tierRank);

  const chosen = candidates.slice(0, 3);
  if (chosen.length === 0) {
    // Fallback: offer next tier team above current or closest peer
    const nextUp =
      ranked.find((r) => r.tierRank > currentEntry.tierRank) ||
      ranked.find((r) => r.teamIndex !== currentTeamIndex);
    if (nextUp) chosen.push(nextUp);
  }

  for (const entry of chosen) {
    const reqRating =
      entry.tierRank >= 8
        ? 85
        : entry.tierRank >= 6
          ? 76
          : entry.tierRank >= 4
            ? 68
            : 60;
    const isSponsorDoor = hasFastTrack && entry.tierRank === maxUnlockedTier;
    offers.push({
      teamIndex: entry.teamIndex,
      teamId: entry.team.id,
      teamName: entry.team.name,
      flagCode: entry.team.flagCode,
      primaryColor: entry.team.primaryColor,
      secondaryColor: entry.team.secondaryColor,
      tierLabel: getTierLabelForRank(entry.tierRank),
      targetFinishPos: getTargetFinishForTier(entry.tierRank),
      isRenewal: false,
      minRatingRequired: reqRating,
      managerReasonCode: isSponsorDoor ? 'sponsor_backing' : 'rating_upgrade',
    });
  }

  return offers;
}

export function createInitialCareerState(
  teams: TeamConfig[] = DEFAULT_TEAMS,
  driverIndex: 0 | 1 = 0,
  laps: LapCount = 5,
  weatherMode: WeatherMode = 'dynamic'
): CareerState {
  const worstIdx = getWorstTeamIndex(teams);
  const ranked = rankTeamsByTier(teams);
  const worstTier = ranked.find((r) => r.teamIndex === worstIdx)?.tierRank ?? 0;
  return {
    started: false,
    phase: 'trial',
    seasonNumber: 1,
    driverRating: 60,
    reputation: 60,
    teamIndex: worstIdx,
    driverIndex,
    customDriver: createDefaultCareerCustomDriver(),
    currentRound: 0,
    laps,
    weatherMode,
    driverPoints: {},
    teamPoints: {},
    results: [],
    trialTargetLapMs: BARCELONA_TRIAL_TARGET_MS,
    trialBestLapMs: null,
    trialPassed: false,
    activeObjectives: generateCareerObjectives(teams, worstIdx, 0),
    lastRaceReview: null,
    pendingOffers: [],
    activeSponsorIds: ['apex_telemetry'],
    sponsorProgress: createDefaultSponsorProgress(),
    unlockedPerks: [],
    seasonGoal: createSeasonGoalForTier(worstTier),
    rdState: createInitialRdState(worstTier, OFFICIAL_CIRCUIT_ORDER.length, 1),
    seasonHistory: [],
  };
}

export function createInitialChampionshipState(
  format: ChampionshipFormat = '25',
  laps: LapCount = 5,
  weatherMode: WeatherMode = 'dry',
  teamTierRank = 5
): ChampionshipState {
  const count = getChampionshipTargetCount(format);
  return {
    started: false,
    format,
    selectedCircuits: OFFICIAL_CIRCUIT_ORDER.slice(0, count),
    currentRound: 0,
    laps,
    weatherMode,
    driverPoints: {},
    teamPoints: {},
    results: [],
    rdState: createInitialRdState(teamTierRank, count, 1),
  };
}

export function loadCareerState(teams: TeamConfig[] = DEFAULT_TEAMS): CareerState {
  try {
    const raw = localStorage.getItem(CAREER_STORAGE_KEY);
    if (!raw) return createInitialCareerState(teams);
    const parsed = JSON.parse(raw) as Partial<CareerState>;
    const worstIdx = getWorstTeamIndex(teams);
    const teamIdx =
      typeof parsed.teamIndex === 'number' && parsed.teamIndex >= 0 && parsed.teamIndex < teams.length
        ? parsed.teamIndex
        : worstIdx;
    const round =
      typeof parsed.currentRound === 'number' && parsed.currentRound >= 0
        ? Math.min(OFFICIAL_CIRCUIT_ORDER.length, parsed.currentRound)
        : 0;
    const validPhases = new Set([
      'trial',
      'initial_offers',
      'active',
      'midseason_offers',
      'endseason_offers',
      'completed',
    ]);
    const phase =
      typeof parsed.phase === 'string' && validPhases.has(parsed.phase)
        ? (parsed.phase as CareerState['phase'])
        : parsed.started
          ? 'active'
          : 'trial';

    const ranked = rankTeamsByTier(teams);
    const teamTier = ranked.find((r) => r.teamIndex === teamIdx)?.tierRank ?? 0;
    const defaultSeasonGoal = createSeasonGoalForTier(teamTier);
    const unlockedPerks = Array.isArray(parsed.unlockedPerks)
      ? parsed.unlockedPerks.filter((p): p is CareerSponsorUnlockId => VALID_PERK_IDS.has(p))
      : [];
    const maxSlots = getMaxSponsorSlots(unlockedPerks);
    const rawActiveSponsors = Array.isArray(parsed.activeSponsorIds)
      ? parsed.activeSponsorIds.filter((s): s is CareerSponsorId => VALID_SPONSOR_IDS.has(s))
      : [];
    const activeSponsorIds: CareerSponsorId[] =
      rawActiveSponsors.length > 0
        ? Array.from(new Set(rawActiveSponsors)).slice(0, maxSlots)
        : ['apex_telemetry'];

    const rawGoal: Partial<CareerSeasonGoal> =
      parsed.seasonGoal && typeof parsed.seasonGoal === 'object' ? parsed.seasonGoal : {};

    const safeSeasonNumber =
      typeof parsed.seasonNumber === 'number' && parsed.seasonNumber >= 1
        ? parsed.seasonNumber
        : 1;
    const rawHistory = Array.isArray(parsed.seasonHistory) ? parsed.seasonHistory : [];
    const seasonHistory: CareerHistoryEntry[] = rawHistory
      .filter(
        (h): h is CareerHistoryEntry =>
          Boolean(h) && typeof h === 'object' && typeof h.seasonNumber === 'number'
      )
      .map((h) => ({
        seasonNumber: Math.max(1, Math.round(h.seasonNumber)),
        teamId: typeof h.teamId === 'string' ? h.teamId : teams[teamIdx]?.id || 'team',
        teamName: typeof h.teamName === 'string' ? h.teamName : teams[teamIdx]?.name || 'Team',
        teamColor: typeof h.teamColor === 'string' ? h.teamColor : '#dc2626',
        flagCode: normalizeCountryCode(h.flagCode, 'IT'),
        finalPos: typeof h.finalPos === 'number' ? Math.max(1, Math.round(h.finalPos)) : 20,
        points: typeof h.points === 'number' ? Math.max(0, Math.round(h.points)) : 0,
        wins: typeof h.wins === 'number' ? Math.max(0, Math.round(h.wins)) : 0,
        podiums: typeof h.podiums === 'number' ? Math.max(0, Math.round(h.podiums)) : 0,
        upgradesInstalled:
          typeof h.upgradesInstalled === 'number' ? Math.max(0, Math.round(h.upgradesInstalled)) : 0,
      }));

    return {
      started: Boolean(parsed.started),
      phase,
      seasonNumber: safeSeasonNumber,
      driverRating:
        typeof parsed.driverRating === 'number'
          ? Math.max(50, Math.min(99, Math.round(parsed.driverRating)))
          : 60,
      reputation:
        typeof parsed.reputation === 'number' && Number.isFinite(parsed.reputation)
          ? Math.max(0, Math.round(parsed.reputation))
          : 60,
      teamIndex: teamIdx,
      driverIndex: parsed.driverIndex === 1 ? 1 : 0,
      customDriver: sanitizeCareerCustomDriver(parsed.customDriver),
      currentRound: round,
      laps: typeof parsed.laps === 'number' ? parsed.laps : 5,
      weatherMode:
        parsed.weatherMode && ['dry', 'rain', 'dynamic'].includes(parsed.weatherMode)
          ? parsed.weatherMode
          : 'dynamic',
      driverPoints:
        parsed.driverPoints && typeof parsed.driverPoints === 'object' ? parsed.driverPoints : {},
      teamPoints:
        parsed.teamPoints && typeof parsed.teamPoints === 'object' ? parsed.teamPoints : {},
      results: Array.isArray(parsed.results) ? parsed.results : [],
      trialTargetLapMs: BARCELONA_TRIAL_TARGET_MS,
      trialBestLapMs:
        typeof parsed.trialBestLapMs === 'number' ? parsed.trialBestLapMs : null,
      trialPassed: Boolean(parsed.trialPassed),
      activeObjectives:
        Array.isArray(parsed.activeObjectives) && parsed.activeObjectives.length > 0
          ? parsed.activeObjectives
          : generateCareerObjectives(teams, teamIdx, round),
      lastRaceReview: parsed.lastRaceReview || null,
      pendingOffers: Array.isArray(parsed.pendingOffers) ? parsed.pendingOffers : [],
      activeSponsorIds,
      sponsorProgress: sanitizeSponsorProgress(parsed.sponsorProgress),
      unlockedPerks,
      seasonGoal: {
        targetStandingsPos:
          typeof rawGoal.targetStandingsPos === 'number'
            ? rawGoal.targetStandingsPos
            : defaultSeasonGoal.targetStandingsPos,
        targetPoints:
          typeof rawGoal.targetPoints === 'number'
            ? rawGoal.targetPoints
            : defaultSeasonGoal.targetPoints,
        targetBeatTeammateRounds:
          typeof rawGoal.targetBeatTeammateRounds === 'number'
            ? rawGoal.targetBeatTeammateRounds
            : defaultSeasonGoal.targetBeatTeammateRounds,
        beatTeammateRounds:
          typeof rawGoal.beatTeammateRounds === 'number'
            ? Math.max(0, Math.round(rawGoal.beatTeammateRounds))
            : 0,
      },
      rdState: sanitizeRdState(
        parsed.rdState,
        teamTier,
        OFFICIAL_CIRCUIT_ORDER.length,
        safeSeasonNumber
      ),
      seasonHistory,
    };
  } catch {
    return createInitialCareerState(teams);
  }
}

export function saveCareerState(state: CareerState): void {
  try {
    localStorage.setItem(CAREER_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage errors
  }
}

export function loadChampionshipState(): ChampionshipState {
  try {
    const raw = localStorage.getItem(CHAMPIONSHIP_STORAGE_KEY);
    if (!raw) return createInitialChampionshipState();
    const parsed = JSON.parse(raw) as Partial<ChampionshipState>;
    const format: ChampionshipFormat =
      parsed.format === '25' || parsed.format === '50' || parsed.format === '100'
        ? parsed.format
        : '25';
    const validCircuits = Array.isArray(parsed.selectedCircuits)
      ? parsed.selectedCircuits.filter((c): c is CircuitId => OFFICIAL_CIRCUIT_ORDER.includes(c))
      : OFFICIAL_CIRCUIT_ORDER.slice(0, getChampionshipTargetCount(format));
    const resolvedCircuits =
      format === '100'
        ? [...OFFICIAL_CIRCUIT_ORDER]
        : validCircuits.length > 0
          ? validCircuits
          : OFFICIAL_CIRCUIT_ORDER.slice(0, getChampionshipTargetCount(format));
    return {
      started: Boolean(parsed.started),
      format,
      selectedCircuits: resolvedCircuits,
      currentRound:
        typeof parsed.currentRound === 'number' && parsed.currentRound >= 0
          ? parsed.currentRound
          : 0,
      laps: typeof parsed.laps === 'number' ? parsed.laps : 5,
      weatherMode:
        parsed.weatherMode && ['dry', 'rain', 'dynamic'].includes(parsed.weatherMode)
          ? parsed.weatherMode
          : 'dry',
      driverPoints: parsed.driverPoints && typeof parsed.driverPoints === 'object' ? parsed.driverPoints : {},
      teamPoints: parsed.teamPoints && typeof parsed.teamPoints === 'object' ? parsed.teamPoints : {},
      results: Array.isArray(parsed.results) ? parsed.results : [],
      rdState: sanitizeRdState(parsed.rdState, 5, resolvedCircuits.length, 1),
    };
  } catch {
    return createInitialChampionshipState();
  }
}

export function saveChampionshipState(state: ChampionshipState): void {
  try {
    localStorage.setItem(CHAMPIONSHIP_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage errors
  }
}

export function applyStandingsPoints<
  T extends {
    currentRound: number;
    driverPoints: Record<string, number>;
    teamPoints: Record<string, number>;
    results: Array<{
      round: number;
      circuitId: CircuitId;
      playerPos: number;
      winnerName: string;
      winnerTeam: string;
      pointsEarned: number;
    }>;
  },
>(state: T, circuitId: CircuitId, standings: StandingsEntry[]): T {
  const nextDriverPts = { ...state.driverPoints };
  const nextTeamPts = { ...state.teamPoints };
  let playerPos = standings.length;
  let pointsEarned = 0;

  for (const row of standings) {
    const pts = row.position >= 1 && row.position <= F1_POINTS_TABLE.length ? F1_POINTS_TABLE[row.position - 1] : 0;
    if (pts > 0) {
      nextDriverPts[row.id] = (nextDriverPts[row.id] || 0) + pts;
      nextTeamPts[row.teamId] = (nextTeamPts[row.teamId] || 0) + pts;
    }
    if (row.isPlayer) {
      playerPos = row.position;
      pointsEarned = pts;
    }
  }

  const winner = standings[0];
  return {
    ...state,
    currentRound: state.currentRound + 1,
    driverPoints: nextDriverPts,
    teamPoints: nextTeamPts,
    results: [
      ...state.results,
      {
        round: state.currentRound + 1,
        circuitId,
        playerPos,
        winnerName: winner?.name || '-',
        winnerTeam: winner?.teamName || '-',
        pointsEarned,
      },
    ],
  };
}

export function evaluateCareerRaceAndAdvance(
  prev: CareerState,
  teams: TeamConfig[],
  circuitId: CircuitId,
  standings: StandingsEntry[],
  metrics?: CareerRaceMetrics
): CareerState {
  if (!prev.started || prev.currentRound >= OFFICIAL_CIRCUIT_ORDER.length) return prev;
  const withPoints = applyStandingsPoints(prev, circuitId, standings);
  const playerRow = standings.find((s) => s.isPlayer);
  const playerPos = playerRow?.position ?? standings.length;
  const playerTeam = teams[prev.teamIndex] || teams[0];
  const teammateIdx: 0 | 1 = prev.driverIndex === 0 ? 1 : 0;
  const teammateId = playerTeam.drivers[teammateIdx].id;
  const teammateRow = standings.find((s) => s.id === teammateId);
  const teammatePos = teammateRow?.position ?? standings.length;

  const evaluatedObjectives: CareerObjective[] = prev.activeObjectives.map((obj) => {
    if (obj.type === 'finish_pos') {
      const target = obj.targetPos ?? 15;
      return { ...obj, completed: playerPos <= target };
    }
    return { ...obj, completed: playerPos < teammatePos };
  });

  const posMet = evaluatedObjectives.find((o) => o.type === 'finish_pos')?.completed ?? false;
  const mateMet = evaluatedObjectives.find((o) => o.type === 'beat_teammate')?.completed ?? false;
  const targetPos =
    evaluatedObjectives.find((o) => o.type === 'finish_pos')?.targetPos ?? 15;

  const safeMetrics: CareerRaceMetrics = metrics ?? {
    startPos: playerPos,
    offTrackCount: 0,
    finishTireWearPct: 45,
    hadFastestLap: false,
    launchStatus: 'good',
  };
  const positionsGained = safeMetrics.startPos - playerPos;
  const pointsEarned =
    playerPos >= 1 && playerPos <= F1_POINTS_TABLE.length ? F1_POINTS_TABLE[playerPos - 1] : 0;

  // Evaluate active Sponsors against race outcome & telemetry
  const sponsorOutcome = evaluateSponsorGoalsForRace({
    activeSponsorIds: prev.activeSponsorIds,
    sponsorProgress: prev.sponsorProgress,
    unlockedPerks: prev.unlockedPerks,
    playerPos,
    pointsEarned,
    metrics: safeMetrics,
  });

  let ratingDelta = 0;
  if (posMet) {
    ratingDelta += 3;
    if (playerPos === 1 || targetPos - playerPos >= 3) {
      ratingDelta += 1;
    }
  }
  if (mateMet) {
    ratingDelta += 2;
  }
  if (!posMet && !mateMet) {
    ratingDelta = -1;
  }
  ratingDelta += sponsorOutcome.bonusRating;

  // Reputation progression (base race points + clean driving + objectives + sponsor completions)
  let baseRepGain = 8 + Math.round(pointsEarned * 1.4);
  if (posMet) baseRepGain += 12;
  if (mateMet) baseRepGain += 8;
  if (safeMetrics.offTrackCount <= 2) baseRepGain += 6;
  if (positionsGained >= 3) baseRepGain += 6;
  if (safeMetrics.hadFastestLap) baseRepGain += 8;
  const rawRepDelta = baseRepGain + sponsorOutcome.bonusRep;
  const hasPrestigeCrest = sponsorOutcome.nextUnlockedPerks.includes('prestige_crest');
  const reputationDelta = hasPrestigeCrest ? Math.round(rawRepDelta * 1.2) : rawRepDelta;

  const ratingBefore = prev.driverRating;
  const ratingAfter = Math.max(50, Math.min(99, ratingBefore + ratingDelta));
  const reputationAfter = Math.max(0, prev.reputation + reputationDelta);

  const mentorReaction = pickMentorReaction({
    playerPos,
    positionsGained,
    posMet,
    mateMet,
    offTrackCount: safeMetrics.offTrackCount,
    finishTireWearPct: safeMetrics.finishTireWearPct,
    hadFastestLap: safeMetrics.hadFastestLap,
  });

  const nextSeasonGoal = {
    ...prev.seasonGoal,
    beatTeammateRounds: prev.seasonGoal.beatTeammateRounds + (mateMet ? 1 : 0),
  };

  const review: CareerRaceReview = {
    round: prev.currentRound + 1,
    playerPos,
    ratingBefore,
    ratingAfter,
    objectives: evaluatedObjectives,
    reputationDelta,
    reputationAfter,
    positionsGained,
    offTrackCount: safeMetrics.offTrackCount,
    finishTireWearPct: safeMetrics.finishTireWearPct,
    mentorReaction,
    completedSponsorIds: sponsorOutcome.completedSponsorIds,
    unlockedPerks: sponsorOutcome.newlyUnlockedPerks,
  };

  const nextRound = withPoints.currentRound;
  const totalRounds = OFFICIAL_CIRCUIT_ORDER.length;
  const rankedTeams = rankTeamsByTier(teams);
  const currentTierRank =
    rankedTeams.find((r) => r.teamIndex === prev.teamIndex)?.tierRank ?? 0;
  const nextRdState = advanceRdAfterRace(
    prev.rdState,
    nextRound,
    totalRounds,
    currentTierRank,
    prev.seasonNumber
  );

  if (nextRound >= totalRounds) {
    const endOffers = generateContractOffers(
      teams,
      prev.teamIndex,
      ratingAfter,
      'endseason',
      reputationAfter,
      sponsorOutcome.nextUnlockedPerks
    );
    return {
      ...withPoints,
      phase: 'endseason_offers',
      driverRating: ratingAfter,
      reputation: reputationAfter,
      lastRaceReview: review,
      pendingOffers: endOffers,
      activeObjectives: [],
      sponsorProgress: sponsorOutcome.nextProgress,
      unlockedPerks: sponsorOutcome.nextUnlockedPerks,
      seasonGoal: nextSeasonGoal,
      rdState: nextRdState,
    };
  }

  if (nextRound === 12) {
    const midOffers = generateContractOffers(
      teams,
      prev.teamIndex,
      ratingAfter,
      'midseason',
      reputationAfter,
      sponsorOutcome.nextUnlockedPerks
    );
    return {
      ...withPoints,
      phase: 'midseason_offers',
      driverRating: ratingAfter,
      reputation: reputationAfter,
      lastRaceReview: review,
      pendingOffers: midOffers,
      activeObjectives: generateCareerObjectives(teams, prev.teamIndex, nextRound),
      sponsorProgress: sponsorOutcome.nextProgress,
      unlockedPerks: sponsorOutcome.nextUnlockedPerks,
      seasonGoal: nextSeasonGoal,
      rdState: nextRdState,
    };
  }

  return {
    ...withPoints,
    phase: 'active',
    driverRating: ratingAfter,
    reputation: reputationAfter,
    lastRaceReview: review,
    pendingOffers: [],
    activeObjectives: generateCareerObjectives(teams, prev.teamIndex, nextRound),
    sponsorProgress: sponsorOutcome.nextProgress,
    unlockedPerks: sponsorOutcome.nextUnlockedPerks,
    seasonGoal: nextSeasonGoal,
    rdState: nextRdState,
  };
}

export function advanceChampionshipAfterRace(
  prev: ChampionshipState,
  teams: TeamConfig[],
  playerTeamIndex: number,
  circuitId: CircuitId,
  standings: StandingsEntry[]
): ChampionshipState {
  const totalRounds =
    prev.format === '100'
      ? OFFICIAL_CIRCUIT_ORDER.length
      : prev.selectedCircuits.length;
  if (!prev.started || prev.currentRound >= totalRounds) return prev;
  const withPoints = applyStandingsPoints(prev, circuitId, standings);
  const rankedTeams = rankTeamsByTier(teams);
  const tierRank =
    rankedTeams.find((r) => r.teamIndex === playerTeamIndex)?.tierRank ?? 5;
  const nextRdState = advanceRdAfterRace(
    prev.rdState,
    withPoints.currentRound,
    totalRounds,
    tierRank,
    1
  );
  return {
    ...withPoints,
    rdState: nextRdState,
  };
}

export function buildCareerHistoryEntry(
  career: CareerState,
  baseTeams: TeamConfig[]
): CareerHistoryEntry {
  const roster = buildCareerTeams(baseTeams, career);
  const team = roster[career.teamIndex] || roster[0];
  const board = buildDriverLeaderboard(roster, career.driverPoints, CAREER_PLAYER_DRIVER_ID);
  const playerIdx = board.findIndex((r) => r.isPlayer);
  const finalPos = playerIdx >= 0 ? playerIdx + 1 : board.length;
  const points = career.driverPoints[CAREER_PLAYER_DRIVER_ID] || 0;
  let wins = 0;
  let podiums = 0;
  for (const res of career.results) {
    if (res.playerPos === 1) wins++;
    if (res.playerPos <= 3) podiums++;
  }
  return {
    seasonNumber: career.seasonNumber,
    teamId: team.id,
    teamName: team.name,
    teamColor: team.primaryColor,
    flagCode: team.flagCode,
    finalPos,
    points,
    wins,
    podiums,
    upgradesInstalled: getInstalledRdCount(career.rdState),
  };
}

export interface AiQualiBenchmark {
  id: string;
  code: string;
  name: string;
  flagCode: string;
  teamId: string;
  teamName: string;
  teamColor: string;
  teamFlagCode: string;
  paceFactor: number;
  lapTimeMs: number;
  postAtMs: number;
}

export function generateAiQualifyingBenchmarks(
  teams: TeamConfig[],
  playerTeamIdx: number,
  playerDriverIdx: 0 | 1,
  estimatedRefLapMs: number,
  aiDifficulty: AiDifficulty,
  weatherCondition: TrackCondition,
  paceSpreadMs?: number,
  drivingMode?: DrivingMode
): AiQualiBenchmark[] {
  const refRacePoleMs = Math.max(30_000, Math.round(estimatedRefLapMs));
  const defaultSpreadRatio =
    aiDifficulty === 'hard' ? 0.013 : aiDifficulty === 'medium' ? 0.016 : 0.019;
  const resolvedSpreadMs =
    typeof paceSpreadMs === 'number' && Number.isFinite(paceSpreadMs) && paceSpreadMs > 0
      ? paceSpreadMs
      : Math.round(refRacePoleMs * defaultSpreadRatio);

  const weatherScale =
    weatherCondition === 'wet' ? 1.020 : weatherCondition === 'damp' ? 1.008 : 1.0;

  // Qualifying attack delta (low fuel + soft tire + full push): strictly 1.0s to 2.2s faster than race pace
  const baseQualiGainMs = Math.max(
    1250,
    Math.min(1950, Math.round(refRacePoleMs * 0.0245))
  );
  // Apply -1.5s discount only in Arcade; Simulator AI qualifying times reflect true calibrated pace
  const aiQualiLapReductionMs = drivingMode === 'simulator' ? 0 : 1500;
  const list: AiQualiBenchmark[] = [];

  teams.forEach((team, tIdx) => {
    ([0, 1] as const).forEach((dIdx) => {
      if (tIdx === playerTeamIdx && dIdx === playerDriverIdx) return;
      const drv = team.drivers[dIdx];
      const paceGapRatio = Math.max(0, 1.0 - drv.paceFactor) / 0.05;
      const driverRaceLapMs = refRacePoleMs + resolvedSpreadMs * paceGapRatio;
      const jitterMs = Math.round((Math.random() - 0.5) * 160);
      const qualiGainMs = Math.max(1150, Math.min(2100, baseQualiGainMs + jitterMs));
      const lapTimeMs = Math.max(
        25_000,
        Math.round(driverRaceLapMs * weatherScale - qualiGainMs - aiQualiLapReductionMs)
      );
      list.push({
        id: drv.id,
        code: drv.code,
        name: drv.name,
        flagCode: drv.flagCode,
        teamId: team.id,
        teamName: team.name,
        teamColor: team.primaryColor,
        teamFlagCode: team.flagCode,
        paceFactor: drv.paceFactor,
        lapTimeMs,
        postAtMs: 0,
      });
    });
  });

  // Assign staggered live posting timestamps: 6 early bankers visible immediately, rest post live during the lap
  const maxStaggerMs = Math.max(18_000, Math.min(54_000, Math.round(refRacePoleMs * 0.72)));
  const shuffledIndices = list.map((_, i) => i).sort(() => Math.random() - 0.5);
  shuffledIndices.forEach((origIdx, seqIdx) => {
    if (seqIdx < 6) {
      list[origIdx].postAtMs = 0;
    } else {
      const frac = (seqIdx - 5) / Math.max(1, shuffledIndices.length - 6);
      list[origIdx].postAtMs = Math.round(2_800 + frac * maxStaggerMs);
    }
  });

  return list;
}

export function mergeQualifyingWithBenchmarks(
  teams: TeamConfig[],
  playerTeamIdx: number,
  playerDriverIdx: 0 | 1,
  playerLapMs: number,
  aiBenchmarks: AiQualiBenchmark[]
): { grid: QualifyingResultEntry[]; startingGridOrder: string[] } {
  const playerTeam = teams[playerTeamIdx] || teams[0];
  const playerDriver = playerTeam.drivers[playerDriverIdx] || playerTeam.drivers[0];

  const rows: QualifyingResultEntry[] = [
    ...aiBenchmarks.map((ai) => ({
      id: ai.id,
      code: ai.code,
      name: ai.name,
      flagCode: ai.flagCode,
      teamId: ai.teamId,
      teamName: ai.teamName,
      teamColor: ai.teamColor,
      teamFlagCode: ai.teamFlagCode,
      position: 1,
      lapTimeMs: ai.lapTimeMs,
      gapMs: 0,
      isPlayer: false,
    })),
    {
      id: playerDriver.id,
      code: playerDriver.code,
      name: playerDriver.name,
      flagCode: playerDriver.flagCode,
      teamId: playerTeam.id,
      teamName: playerTeam.name,
      teamColor: playerTeam.primaryColor,
      teamFlagCode: playerTeam.flagCode,
      position: 1,
      lapTimeMs: Math.max(25_000, Math.round(playerLapMs)),
      gapMs: 0,
      isPlayer: true,
    },
  ];

  rows.sort((a, b) => a.lapTimeMs - b.lapTimeMs || (a.isPlayer ? -1 : 1));
  const poleMs = rows[0]?.lapTimeMs ?? playerLapMs;
  const grid = rows.map((row, idx) => ({
    ...row,
    position: idx + 1,
    gapMs: Math.max(0, row.lapTimeMs - poleMs),
  }));

  return {
    grid,
    startingGridOrder: grid.map((r) => r.id),
  };
}

export function generateQualifyingGrid(
  teams: TeamConfig[],
  playerTeamIdx: number,
  playerDriverIdx: 0 | 1,
  playerLapMs: number,
  estimatedRefLapMs: number,
  aiDifficulty: AiDifficulty,
  weatherCondition: TrackCondition,
  paceSpreadMs?: number,
  drivingMode?: DrivingMode
): { grid: QualifyingResultEntry[]; startingGridOrder: string[] } {
  const benchmarks = generateAiQualifyingBenchmarks(
    teams,
    playerTeamIdx,
    playerDriverIdx,
    estimatedRefLapMs,
    aiDifficulty,
    weatherCondition,
    paceSpreadMs,
    drivingMode
  );
  return mergeQualifyingWithBenchmarks(
    teams,
    playerTeamIdx,
    playerDriverIdx,
    playerLapMs,
    benchmarks
  );
}

/**
 * Generates a unique, non-duplicated 20-car starting grid order for Simple Race mode.
 * The player's starting slot is drawn randomly inside a window matching their selected
 * team & car performance tier (top cars start near the front, midfield in the middle,
 * slower cars further back, with race-to-race variation).
 */
export function generateSimpleRaceStartingGrid(
  teams: TeamConfig[],
  playerTeamIdx: number,
  playerDriverIdx: 0 | 1
): string[] {
  const entries: Array<{
    id: string;
    carPerf: number;
    isPlayer: boolean;
  }> = [];

  teams.forEach((team, tIdx) => {
    const teamAvgPace = (team.drivers[0].paceFactor + team.drivers[1].paceFactor) * 0.5;
    ([0, 1] as const).forEach((dIdx) => {
      const driver = team.drivers[dIdx];
      const carPerf = 0.65 * teamAvgPace + 0.35 * driver.paceFactor;
      entries.push({
        id: driver.id,
        carPerf,
        isPlayer: tIdx === playerTeamIdx && dIdx === playerDriverIdx,
      });
    });
  });

  if (entries.length === 0) return [];

  const perfSorted = entries
    .slice()
    .sort((a, b) => b.carPerf - a.carPerf || (a.isPlayer ? -1 : 1));
  const playerNaturalIdx = Math.max(
    0,
    perfSorted.findIndex((e) => e.isPlayer)
  );

  const playerEntry = entries.find((e) => e.isPlayer) || entries[0];
  const spread = playerNaturalIdx <= 4 ? 3 : 4;
  const minSlot = Math.max(0, playerNaturalIdx - spread);
  const maxSlot = Math.min(entries.length - 1, playerNaturalIdx + spread);
  const playerSlot = minSlot + Math.floor(Math.random() * (maxSlot - minSlot + 1));

  const aiSorted = entries
    .filter((e) => !e.isPlayer)
    .map((e) => ({
      id: e.id,
      score: e.carPerf + (Math.random() - 0.5) * 0.008,
    }))
    .sort((a, b) => b.score - a.score);

  const slots: Array<string | null> = new Array(entries.length).fill(null);
  slots[playerSlot] = playerEntry.id;

  let aiCursor = 0;
  for (let s = 0; s < slots.length; s++) {
    if (slots[s] === null && aiCursor < aiSorted.length) {
      slots[s] = aiSorted[aiCursor++].id;
    }
  }

  return slots.filter((id): id is string => id !== null);
}

export function buildDriverLeaderboard(
  teams: TeamConfig[],
  driverPoints: Record<string, number>,
  playerDriverId: string
) {
  const rows: Array<{
    id: string;
    name: string;
    code: string;
    number: number;
    flagCode: string;
    teamId: string;
    teamName: string;
    teamColor: string;
    teamFlagCode: string;
    points: number;
    isPlayer: boolean;
  }> = [];

  for (const team of teams) {
    for (const drv of team.drivers) {
      rows.push({
        id: drv.id,
        name: drv.name,
        code: drv.code,
        number: drv.number,
        flagCode: drv.flagCode,
        teamId: team.id,
        teamName: team.name,
        teamColor: team.primaryColor,
        teamFlagCode: team.flagCode,
        points: driverPoints[drv.id] || 0,
        isPlayer: drv.id === playerDriverId,
      });
    }
  }
  rows.sort((a, b) => b.points - a.points || (a.isPlayer ? -1 : 1));
  return rows;
}

export function buildTeamLeaderboard(
  teams: TeamConfig[],
  teamPoints: Record<string, number>,
  playerTeamId: string
) {
  const rows = teams.map((team) => ({
    id: team.id,
    name: team.name,
    flagCode: team.flagCode,
    color: team.primaryColor,
    points: teamPoints[team.id] || 0,
    isPlayer: team.id === playerTeamId,
  }));
  rows.sort((a, b) => b.points - a.points || (a.isPlayer ? -1 : 1));
  return rows;
}
