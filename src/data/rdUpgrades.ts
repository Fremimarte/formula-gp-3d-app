import {
  RdComponentCategory,
  RdEngineerMessage,
  RdSeasonState,
  RdUpgradePackage,
  RdUpgradeStatus,
} from '../types/game';

/**
 * Purely narrative / team-management seasonal component R&D system.
 * NEVER imported by physics or RaceViewport: zero impact on speed, grip,
 * downforce, drag, or lap times.
 */
export const RD_ENGINEER_NAME = 'Sofia Conti';

export const RD_COMPONENT_CATEGORIES: readonly RdComponentCategory[] = [
  'front_wing',
  'floor',
  'diffuser',
  'cooling',
  'suspension',
  'brakes',
  'gearbox',
  'bodywork',
] as const;

const VALID_CATEGORIES = new Set<string>(RD_COMPONENT_CATEGORIES);
const VALID_STATUSES = new Set<string>(['available', 'installed', 'skipped']);
const VALID_MSG_TYPES = new Set<string>(['season_start', 'arrival', 'approved', 'skipped']);

const CATEGORY_SPEC_PREFIX: Record<RdComponentCategory, string> = {
  front_wing: 'FW',
  floor: 'FL',
  diffuser: 'DF',
  cooling: 'CL',
  suspension: 'SP',
  brakes: 'BR',
  gearbox: 'GB',
  bodywork: 'BW',
};

const CATEGORY_BASE_COST_M: Record<RdComponentCategory, number> = {
  front_wing: 18,
  floor: 24,
  diffuser: 22,
  cooling: 15,
  suspension: 19,
  brakes: 14,
  gearbox: 20,
  bodywork: 17,
};

export interface TeamRdProfile {
  budgetTotalM: number;
  maxPackagesFullSeason: number;
  costMultiplier: number;
}

/**
 * Maps team tier rank (0 = smallest/backmarker, 9 = top factory team)
 * to R&D budget and package capacity.
 */
export function getTeamRdProfile(teamTierRank: number): TeamRdProfile {
  const rank = Math.max(0, Math.min(9, Math.round(teamTierRank)));
  if (rank >= 8) {
    return { budgetTotalM: 150, maxPackagesFullSeason: 7, costMultiplier: 1.05 };
  }
  if (rank === 7) {
    return { budgetTotalM: 138, maxPackagesFullSeason: 6, costMultiplier: 1.02 };
  }
  if (rank >= 5) {
    return { budgetTotalM: 118, maxPackagesFullSeason: 5, costMultiplier: 0.96 };
  }
  if (rank >= 3) {
    return { budgetTotalM: 98, maxPackagesFullSeason: 4, costMultiplier: 0.9 };
  }
  return { budgetTotalM: 82, maxPackagesFullSeason: 3, costMultiplier: 0.86 };
}

function getScaledMaxPackages(teamTierRank: number, totalRounds: number): number {
  const profile = getTeamRdProfile(teamTierRank);
  const safeRounds = Math.max(1, totalRounds);
  if (safeRounds <= 6) {
    // 25% Championship (6 GPs): 2 to 4 packages based on team tier
    return Math.max(2, Math.min(4, Math.round(profile.maxPackagesFullSeason * 0.55)));
  }
  if (safeRounds <= 12) {
    // 50% Championship (12 GPs): 2 to 5 packages based on team tier
    return Math.max(2, Math.min(5, Math.round(profile.maxPackagesFullSeason * 0.72)));
  }
  return profile.maxPackagesFullSeason;
}

function getScaledBudgetM(teamTierRank: number, totalRounds: number): number {
  const profile = getTeamRdProfile(teamTierRank);
  const safeRounds = Math.max(1, totalRounds);
  if (safeRounds <= 6) {
    return Math.round(profile.budgetTotalM * 0.52);
  }
  if (safeRounds <= 12) {
    return Math.round(profile.budgetTotalM * 0.74);
  }
  return profile.budgetTotalM;
}

/**
 * Picks a random upcoming round index (1-based display / 0-based currentRound threshold)
 * for the next R&D drop, avoiding fixed round intervals.
 */
export function pickNextRdDropRound(
  currentRound: number,
  totalRounds: number,
  packagesOffered: number,
  maxPackages: number
): number | null {
  if (packagesOffered >= maxPackages) return null;
  const remainingPackages = Math.max(1, maxPackages - packagesOffered);
  const remainingRounds = Math.max(0, totalRounds - 1 - currentRound);
  if (remainingRounds <= 0) return null;

  // Dynamic random interval scaled to remaining calendar & remaining drops
  const avgGap = remainingRounds / remainingPackages;
  const minStep = remainingRounds <= 2 ? 1 : Math.max(1, Math.floor(avgGap * 0.65));
  const maxStep = Math.max(
    minStep,
    Math.min(remainingRounds, Math.max(2, Math.ceil(avgGap * 1.25)))
  );
  const jitterStep = minStep + Math.floor(Math.random() * (maxStep - minStep + 1));
  const nextRound = Math.min(totalRounds - 1, currentRound + jitterStep);
  return nextRound > currentRound ? nextRound : null;
}

function pickPackageCategory(existing: RdUpgradePackage[]): RdComponentCategory {
  const counts = new Map<RdComponentCategory, number>();
  for (const cat of RD_COMPONENT_CATEGORIES) {
    counts.set(cat, 0);
  }
  for (const pkg of existing) {
    counts.set(pkg.category, (counts.get(pkg.category) ?? 0) + 1);
  }
  const minCount = Math.min(...Array.from(counts.values()));
  const pool = RD_COMPONENT_CATEGORIES.filter((cat) => (counts.get(cat) ?? 0) === minCount);
  const idx = Math.floor(Math.random() * pool.length);
  return pool[idx] ?? 'front_wing';
}

function computePackageCostM(category: RdComponentCategory, teamTierRank: number): number {
  const profile = getTeamRdProfile(teamTierRank);
  const base = CATEGORY_BASE_COST_M[category] ?? 18;
  const variance = 0.9 + Math.random() * 0.22;
  return Math.max(10, Math.round(base * profile.costMultiplier * variance));
}

export function createInitialRdState(
  teamTierRank: number,
  totalRounds = 24,
  seasonNumber = 1
): RdSeasonState {
  const budgetTotalM = getScaledBudgetM(teamTierRank, totalRounds);
  const maxPackages = getScaledMaxPackages(teamTierRank, totalRounds);
  const firstDrop =
    totalRounds <= 6
      ? Math.min(totalRounds - 1, 1 + Math.floor(Math.random() * 2))
      : Math.min(totalRounds - 1, 1 + Math.floor(Math.random() * 3));

  const introMessage: RdEngineerMessage = {
    id: `rd_init_s${seasonNumber}`,
    round: 1,
    type: 'season_start',
  };

  return {
    budgetTotalM,
    budgetRemainingM: budgetTotalM,
    maxPackages,
    nextDropRound: maxPackages > 0 && totalRounds > 1 ? firstDrop : null,
    packages: [],
    messages: [introMessage],
    specVersion: 0,
  };
}

export function sanitizeRdState(
  raw: Partial<RdSeasonState> | undefined | null,
  teamTierRank: number,
  totalRounds = 24,
  seasonNumber = 1
): RdSeasonState {
  if (!raw || typeof raw !== 'object') {
    return createInitialRdState(teamTierRank, totalRounds, seasonNumber);
  }
  const fallback = createInitialRdState(teamTierRank, totalRounds, seasonNumber);
  const budgetTotalM =
    typeof raw.budgetTotalM === 'number' && Number.isFinite(raw.budgetTotalM) && raw.budgetTotalM > 0
      ? Math.round(raw.budgetTotalM)
      : fallback.budgetTotalM;
  const budgetRemainingM =
    typeof raw.budgetRemainingM === 'number' && Number.isFinite(raw.budgetRemainingM)
      ? Math.max(0, Math.min(budgetTotalM, Math.round(raw.budgetRemainingM)))
      : budgetTotalM;
  const maxPackages =
    typeof raw.maxPackages === 'number' && Number.isFinite(raw.maxPackages) && raw.maxPackages >= 1
      ? Math.min(10, Math.round(raw.maxPackages))
      : fallback.maxPackages;

  const packages: RdUpgradePackage[] = Array.isArray(raw.packages)
    ? raw.packages
        .filter(
          (p): p is RdUpgradePackage =>
            Boolean(p) &&
            typeof p.id === 'string' &&
            VALID_CATEGORIES.has(p.category) &&
            VALID_STATUSES.has(p.status)
        )
        .map((p) => ({
          id: p.id,
          roundOffered:
            typeof p.roundOffered === 'number' && Number.isFinite(p.roundOffered)
              ? Math.max(1, Math.round(p.roundOffered))
              : 1,
          category: p.category,
          code: typeof p.code === 'string' && p.code.length > 0 ? p.code : 'SPEC',
          costM:
            typeof p.costM === 'number' && Number.isFinite(p.costM) && p.costM > 0
              ? Math.round(p.costM)
              : 16,
          status: p.status as RdUpgradeStatus,
          installedRound:
            typeof p.installedRound === 'number' && Number.isFinite(p.installedRound)
              ? Math.max(1, Math.round(p.installedRound))
              : undefined,
          variantIndex:
            typeof p.variantIndex === 'number' && Number.isFinite(p.variantIndex)
              ? Math.max(0, Math.round(p.variantIndex))
              : 0,
          seasonNumber:
            typeof p.seasonNumber === 'number' && Number.isFinite(p.seasonNumber)
              ? Math.max(1, Math.round(p.seasonNumber))
              : seasonNumber,
        }))
    : [];

  const messages: RdEngineerMessage[] = Array.isArray(raw.messages)
    ? raw.messages
        .filter(
          (m): m is RdEngineerMessage =>
            Boolean(m) && typeof m.id === 'string' && VALID_MSG_TYPES.has(m.type)
        )
        .slice(-16)
    : fallback.messages;

  const nextDropRound =
    typeof raw.nextDropRound === 'number' && Number.isFinite(raw.nextDropRound)
      ? Math.max(1, Math.round(raw.nextDropRound))
      : raw.nextDropRound === null
        ? null
        : fallback.nextDropRound;

  const specVersion =
    typeof raw.specVersion === 'number' && Number.isFinite(raw.specVersion)
      ? Math.max(0, Math.round(raw.specVersion))
      : packages.filter((p) => p.status === 'installed').length;

  return {
    budgetTotalM,
    budgetRemainingM,
    maxPackages,
    nextDropRound,
    packages,
    messages: messages.length > 0 ? messages : fallback.messages,
    specVersion,
  };
}

/**
 * Advances R&D schedule after completing a race round.
 * Randomly releases a new component upgrade package when `nextRound` reaches `nextDropRound`.
 */
export function advanceRdAfterRace(
  rdState: RdSeasonState,
  nextRound: number,
  totalRounds: number,
  teamTierRank: number,
  seasonNumber = 1
): RdSeasonState {
  if (nextRound >= totalRounds) {
    return {
      ...rdState,
      nextDropRound: null,
    };
  }
  if (
    rdState.nextDropRound === null ||
    rdState.packages.length >= rdState.maxPackages ||
    nextRound < rdState.nextDropRound
  ) {
    return rdState;
  }

  const category = pickPackageCategory(rdState.packages);
  const existingSameCat = rdState.packages.filter((p) => p.category === category).length;
  const specLetter = String.fromCharCode(65 + (existingSameCat % 26));
  const code = `${CATEGORY_SPEC_PREFIX[category]}-${seasonNumber}${specLetter}`;
  const costM = computePackageCostM(category, teamTierRank);
  const variantIndex = existingSameCat % 2;

  const newPkg: RdUpgradePackage = {
    id: `rd_s${seasonNumber}_r${nextRound + 1}_${category}_${rdState.packages.length + 1}`,
    roundOffered: nextRound + 1,
    category,
    code,
    costM,
    status: 'available',
    variantIndex,
    seasonNumber,
  };

  const arrivalMessage: RdEngineerMessage = {
    id: `msg_arr_${newPkg.id}`,
    round: nextRound + 1,
    type: 'arrival',
    category,
    packageCode: code,
    variantIndex,
    costM,
  };

  const nextPackages = [newPkg, ...rdState.packages];
  const nextDropRound = pickNextRdDropRound(
    nextRound,
    totalRounds,
    nextPackages.length,
    rdState.maxPackages
  );

  return {
    ...rdState,
    nextDropRound,
    packages: nextPackages,
    messages: [arrivalMessage, ...rdState.messages].slice(0, 12),
  };
}

export function installRdPackage(
  rdState: RdSeasonState,
  packageId: string,
  currentRoundDisplay: number
): RdSeasonState {
  const pkg = rdState.packages.find((p) => p.id === packageId);
  if (!pkg || pkg.status !== 'available') return rdState;
  if (rdState.budgetRemainingM < pkg.costM) return rdState;

  const installedRound = Math.max(1, currentRoundDisplay);
  const nextPackages = rdState.packages.map((item) =>
    item.id === packageId
      ? { ...item, status: 'installed' as const, installedRound }
      : item
  );

  const approveMsg: RdEngineerMessage = {
    id: `msg_ok_${packageId}`,
    round: installedRound,
    type: 'approved',
    category: pkg.category,
    packageCode: pkg.code,
    variantIndex: pkg.variantIndex,
    costM: pkg.costM,
  };

  return {
    ...rdState,
    budgetRemainingM: Math.max(0, rdState.budgetRemainingM - pkg.costM),
    specVersion: rdState.specVersion + 1,
    packages: nextPackages,
    messages: [approveMsg, ...rdState.messages].slice(0, 12),
  };
}

export function dismissRdPackage(
  rdState: RdSeasonState,
  packageId: string,
  currentRoundDisplay: number
): RdSeasonState {
  const pkg = rdState.packages.find((p) => p.id === packageId);
  if (!pkg || pkg.status !== 'available') return rdState;

  const skippedRound = Math.max(1, currentRoundDisplay);
  const nextPackages = rdState.packages.map((item) =>
    item.id === packageId ? { ...item, status: 'skipped' as const } : item
  );

  const skipMsg: RdEngineerMessage = {
    id: `msg_skip_${packageId}`,
    round: skippedRound,
    type: 'skipped',
    category: pkg.category,
    packageCode: pkg.code,
    variantIndex: pkg.variantIndex,
    costM: pkg.costM,
  };

  return {
    ...rdState,
    packages: nextPackages,
    messages: [skipMsg, ...rdState.messages].slice(0, 12),
  };
}

export function getAvailableRdCount(rdState: RdSeasonState | undefined): number {
  if (!rdState) return 0;
  return rdState.packages.filter((p) => p.status === 'available').length;
}

export function getInstalledRdCount(rdState: RdSeasonState | undefined): number {
  if (!rdState) return 0;
  return rdState.packages.filter((p) => p.status === 'installed').length;
}
