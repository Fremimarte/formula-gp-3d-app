import {
  ActiveRaceMode,
  PlayerProfile,
  PlayerStats,
  PlayerStatsByMode,
  ProfileStatsScope,
  SimpleModeStats,
  StandingsEntry,
} from '../types/game';
import { normalizeCountryCode } from './countries';
import { F1_POINTS_TABLE } from './season';

const PLAYER_PROFILE_STORAGE_KEY = 'formula_reborn_player_profile_v1';
const AVATAR_SIZE_PX = 512;

export const DEFAULT_PLAYER_STATS: PlayerStats = {
  racesPlayed: 0,
  wins: 0,
  podiums: 0,
  poles: 0,
  totalPoints: 0,
  fastestLaps: 0,
  championshipsWon: 0,
};

export const DEFAULT_SIMPLE_STATS: SimpleModeStats = {
  racesPlayed: 0,
  wins: 0,
  podiums: 0,
  totalPoints: 0,
  fastestLaps: 0,
};

function createDefaultStatsByMode(): PlayerStatsByMode {
  return {
    career: { ...DEFAULT_PLAYER_STATS },
    championship: { ...DEFAULT_PLAYER_STATS },
    simple: { ...DEFAULT_SIMPLE_STATS },
  };
}

function getDefaultFlagCode(): string {
  if (typeof navigator !== 'undefined') {
    const lang = (navigator.language || '').toLowerCase().slice(0, 2);
    if (lang === 'es') return 'ES';
    if (lang === 'pt') return 'BR';
    if (lang === 'it') return 'IT';
    if (lang === 'de') return 'DE';
    if (lang === 'fr') return 'FR';
  }
  return 'GB';
}

function sanitizeStatCount(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.floor(value));
}

function sanitizeModeStats(raw: unknown): PlayerStats {
  const s = raw && typeof raw === 'object' ? (raw as Partial<PlayerStats>) : {};
  return {
    racesPlayed: sanitizeStatCount(s.racesPlayed),
    wins: sanitizeStatCount(s.wins),
    podiums: sanitizeStatCount(s.podiums),
    poles: sanitizeStatCount(s.poles),
    totalPoints: sanitizeStatCount(s.totalPoints),
    fastestLaps: sanitizeStatCount(s.fastestLaps),
    championshipsWon: sanitizeStatCount(s.championshipsWon),
  };
}

function sanitizeSimpleStats(raw: unknown): SimpleModeStats {
  const s = raw && typeof raw === 'object' ? (raw as Partial<SimpleModeStats>) : {};
  return {
    racesPlayed: sanitizeStatCount(s.racesPlayed),
    wins: sanitizeStatCount(s.wins),
    podiums: sanitizeStatCount(s.podiums),
    totalPoints: sanitizeStatCount(s.totalPoints),
    fastestLaps: sanitizeStatCount(s.fastestLaps),
  };
}

export function computeTotalProfileStats(statsByMode: PlayerStatsByMode): PlayerStats {
  return {
    racesPlayed:
      statsByMode.career.racesPlayed +
      statsByMode.championship.racesPlayed +
      statsByMode.simple.racesPlayed,
    wins: statsByMode.career.wins + statsByMode.championship.wins + statsByMode.simple.wins,
    podiums:
      statsByMode.career.podiums +
      statsByMode.championship.podiums +
      statsByMode.simple.podiums,
    poles: statsByMode.career.poles + statsByMode.championship.poles,
    totalPoints:
      statsByMode.career.totalPoints +
      statsByMode.championship.totalPoints +
      statsByMode.simple.totalPoints,
    fastestLaps:
      statsByMode.career.fastestLaps +
      statsByMode.championship.fastestLaps +
      statsByMode.simple.fastestLaps,
    championshipsWon:
      statsByMode.career.championshipsWon + statsByMode.championship.championshipsWon,
  };
}

export function createDefaultPlayerProfile(): PlayerProfile {
  const statsByMode = createDefaultStatsByMode();
  return {
    name: '',
    flagCode: normalizeCountryCode(getDefaultFlagCode()),
    avatarDataUrl: null,
    stats: { ...DEFAULT_PLAYER_STATS },
    statsByMode,
  };
}

export function loadPlayerProfile(): PlayerProfile {
  const fallback = createDefaultPlayerProfile();
  try {
    const raw = localStorage.getItem(PLAYER_PROFILE_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    const validAvatar =
      typeof parsed.avatarDataUrl === 'string' && parsed.avatarDataUrl.startsWith('data:image/')
        ? parsed.avatarDataUrl
        : null;

    const rawByMode =
      parsed.statsByMode && typeof parsed.statsByMode === 'object'
        ? parsed.statsByMode
        : null;

    const statsByMode: PlayerStatsByMode = rawByMode
      ? {
          career: sanitizeModeStats(rawByMode.career),
          championship: sanitizeModeStats(rawByMode.championship),
          simple: sanitizeSimpleStats(rawByMode.simple),
        }
      : createDefaultStatsByMode();

    return {
      name: typeof parsed.name === 'string' ? parsed.name.slice(0, 24) : '',
      flagCode:
        typeof parsed.flagCode === 'string'
          ? normalizeCountryCode(parsed.flagCode)
          : fallback.flagCode,
      avatarDataUrl: validAvatar,
      statsByMode,
      stats: computeTotalProfileStats(statsByMode),
    };
  } catch {
    return fallback;
  }
}

export function savePlayerProfile(profile: PlayerProfile): void {
  try {
    localStorage.setItem(PLAYER_PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage errors
  }
}

/**
 * Center-crops and scales any selected gallery image (JPG/PNG) to a square 512x512 JPEG
 * data URL suitable for persistent localStorage storage.
 */
export function processProfileAvatarFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      try {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        if (w <= 0 || h <= 0) {
          throw new Error('Invalid image dimensions');
        }
        const side = Math.min(w, h);
        const sx = Math.floor((w - side) / 2);
        const sy = Math.floor((h - side) / 2);

        const canvas = document.createElement('canvas');
        canvas.width = AVATAR_SIZE_PX;
        canvas.height = AVATAR_SIZE_PX;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          throw new Error('Canvas 2D context unavailable');
        }
        ctx.fillStyle = '#152032';
        ctx.fillRect(0, 0, AVATAR_SIZE_PX, AVATAR_SIZE_PX);
        ctx.drawImage(img, sx, sy, side, side, 0, 0, AVATAR_SIZE_PX, AVATAR_SIZE_PX);

        const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
        URL.revokeObjectURL(objectUrl);
        resolve(dataUrl);
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Failed to load image'));
    };

    img.src = objectUrl;
  });
}

export function recordPolePosition(prev: PlayerProfile, mode: ActiveRaceMode): PlayerProfile {
  if (mode !== 'career' && mode !== 'championship') {
    return prev;
  }
  const prevByMode = prev.statsByMode || createDefaultStatsByMode();
  const nextByMode: PlayerStatsByMode = {
    ...prevByMode,
    [mode]: {
      ...prevByMode[mode],
      poles: prevByMode[mode].poles + 1,
    },
  };
  return {
    ...prev,
    statsByMode: nextByMode,
    stats: computeTotalProfileStats(nextByMode),
  };
}

export function recordRaceStats(
  prev: PlayerProfile,
  mode: ActiveRaceMode,
  standings: StandingsEntry[],
  wonChampionship: boolean
): PlayerProfile {
  const prevByMode = prev.statsByMode || createDefaultStatsByMode();
  const playerRow = standings.find((row) => row.isPlayer);

  if (!playerRow) {
    if (!wonChampionship || mode === 'simple') return prev;
    const nextByMode: PlayerStatsByMode = {
      ...prevByMode,
      [mode]: {
        ...prevByMode[mode],
        championshipsWon: prevByMode[mode].championshipsWon + 1,
      },
    };
    return {
      ...prev,
      statsByMode: nextByMode,
      stats: computeTotalProfileStats(nextByMode),
    };
  }

  const isWin = playerRow.position === 1;
  const isPodium = playerRow.position >= 1 && playerRow.position <= 3;
  const pointsEarned =
    playerRow.position >= 1 && playerRow.position <= F1_POINTS_TABLE.length
      ? F1_POINTS_TABLE[playerRow.position - 1]
      : 0;

  const validBestLaps = standings
    .map((row) => row.bestLapMs)
    .filter((ms): ms is number => typeof ms === 'number' && Number.isFinite(ms) && ms > 0);
  const fastestSessionLapMs = validBestLaps.length > 0 ? Math.min(...validBestLaps) : null;
  const hasFastestLap =
    fastestSessionLapMs !== null &&
    typeof playerRow.bestLapMs === 'number' &&
    Number.isFinite(playerRow.bestLapMs) &&
    playerRow.bestLapMs > 0 &&
    playerRow.bestLapMs <= fastestSessionLapMs;

  if (mode === 'simple') {
    const nextByMode: PlayerStatsByMode = {
      ...prevByMode,
      simple: {
        racesPlayed: prevByMode.simple.racesPlayed + 1,
        wins: prevByMode.simple.wins + (isWin ? 1 : 0),
        podiums: prevByMode.simple.podiums + (isPodium ? 1 : 0),
        totalPoints: prevByMode.simple.totalPoints + pointsEarned,
        fastestLaps: prevByMode.simple.fastestLaps + (hasFastestLap ? 1 : 0),
      },
    };
    return {
      ...prev,
      statsByMode: nextByMode,
      stats: computeTotalProfileStats(nextByMode),
    };
  }

  const target = prevByMode[mode];
  const nextByMode: PlayerStatsByMode = {
    ...prevByMode,
    [mode]: {
      ...target,
      racesPlayed: target.racesPlayed + 1,
      wins: target.wins + (isWin ? 1 : 0),
      podiums: target.podiums + (isPodium ? 1 : 0),
      totalPoints: target.totalPoints + pointsEarned,
      fastestLaps: target.fastestLaps + (hasFastestLap ? 1 : 0),
      championshipsWon: target.championshipsWon + (wonChampionship ? 1 : 0),
    },
  };

  return {
    ...prev,
    statsByMode: nextByMode,
    stats: computeTotalProfileStats(nextByMode),
  };
}

export function clearProfileStats(
  prev: PlayerProfile,
  scope: ProfileStatsScope
): PlayerProfile {
  const prevByMode = prev.statsByMode || createDefaultStatsByMode();
  let nextByMode: PlayerStatsByMode;

  if (scope === 'all') {
    nextByMode = createDefaultStatsByMode();
  } else if (scope === 'simple') {
    nextByMode = {
      ...prevByMode,
      simple: { ...DEFAULT_SIMPLE_STATS },
    };
  } else {
    nextByMode = {
      ...prevByMode,
      [scope]: { ...DEFAULT_PLAYER_STATS },
    };
  }

  return {
    ...prev,
    statsByMode: nextByMode,
    stats: computeTotalProfileStats(nextByMode),
  };
}
