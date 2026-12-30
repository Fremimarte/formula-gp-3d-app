import {
  ActiveRaceMode,
  CareerCustomDriver,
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
const LEGACY_CAREER_STORAGE_KEY = 'formula_reborn_career_v2';
const AVATAR_SIZE_PX = 512;

export const DEFAULT_HELMET_COLOR = '#FF6B00';
export const DEFAULT_DRIVER_NUMBER = 27;

export const HELMET_COLOR_PRESETS = [
  '#FF6B00',
  '#DC1E28',
  '#FACC15',
  '#10B981',
  '#38BDF8',
  '#2563EB',
  '#8B5CF6',
  '#F8FAFC',
];

export interface PlayerProfileUpdatePartial {
  name?: string;
  firstName?: string;
  lastName?: string;
  code?: string;
  number?: number;
  flagCode?: string;
  helmetColor?: string;
  avatarDataUrl?: string | null;
}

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

function sanitizeDriverCode(raw: unknown): string {
  return typeof raw === 'string'
    ? raw.replace(/[^a-zA-Z]/g, '').toUpperCase().slice(0, 3)
    : '';
}

function sanitizeDriverNum(raw: unknown, fallback = DEFAULT_DRIVER_NUMBER): number {
  const num = typeof raw === 'number' && Number.isFinite(raw) ? Math.round(raw) : fallback;
  return Math.max(1, Math.min(99, num));
}

function sanitizeHelmetHex(raw: unknown, fallback = DEFAULT_HELMET_COLOR): string {
  return typeof raw === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.trim())
    ? raw.trim().toUpperCase()
    : fallback;
}

function splitLegacyName(fullName: string): { firstName: string; lastName: string } {
  const clean = fullName.trim().replace(/\s+/g, ' ');
  if (!clean) return { firstName: '', lastName: '' };
  const spaceIdx = clean.indexOf(' ');
  if (spaceIdx === -1) return { firstName: clean.slice(0, 16), lastName: '' };
  return {
    firstName: clean.slice(0, spaceIdx).slice(0, 16),
    lastName: clean.slice(spaceIdx + 1).slice(0, 16),
  };
}

function readLegacyCareerCustomDriver(): Partial<CareerCustomDriver> | null {
  try {
    const raw = localStorage.getItem(LEGACY_CAREER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { customDriver?: Partial<CareerCustomDriver> };
    return parsed?.customDriver && typeof parsed.customDriver === 'object'
      ? parsed.customDriver
      : null;
  } catch {
    return null;
  }
}

export function getPlayerFullName(
  profile: Pick<PlayerProfile, 'name' | 'firstName' | 'lastName'>
): string {
  const combined = `${profile.firstName.trim()} ${profile.lastName.trim()}`.trim();
  return combined || profile.name.trim();
}

export function toCareerCustomDriver(profile: PlayerProfile): CareerCustomDriver {
  return {
    firstName: profile.firstName,
    lastName: profile.lastName,
    code: profile.code,
    number: sanitizeDriverNum(profile.number, DEFAULT_DRIVER_NUMBER),
    flagCode: normalizeCountryCode(profile.flagCode),
    helmetColor: sanitizeHelmetHex(profile.helmetColor, DEFAULT_HELMET_COLOR),
  };
}

export function applyProfileUpdate(
  prev: PlayerProfile,
  partial: PlayerProfileUpdatePartial
): PlayerProfile {
  const hasFirst = typeof partial.firstName === 'string';
  const hasLast = typeof partial.lastName === 'string';
  const nextFirst = hasFirst ? partial.firstName!.slice(0, 16) : prev.firstName;
  const nextLast = hasLast ? partial.lastName!.slice(0, 16) : prev.lastName;
  const nextName =
    hasFirst || hasLast
      ? `${nextFirst.trim()} ${nextLast.trim()}`.trim().slice(0, 33)
      : typeof partial.name === 'string'
        ? partial.name.slice(0, 33)
        : prev.name;

  return {
    ...prev,
    name: nextName,
    firstName: nextFirst,
    lastName: nextLast,
    code: typeof partial.code === 'string' ? sanitizeDriverCode(partial.code) : prev.code,
    number: typeof partial.number === 'number' ? sanitizeDriverNum(partial.number, prev.number) : prev.number,
    flagCode:
      typeof partial.flagCode === 'string'
        ? normalizeCountryCode(partial.flagCode)
        : prev.flagCode,
    helmetColor:
      typeof partial.helmetColor === 'string'
        ? sanitizeHelmetHex(partial.helmetColor, prev.helmetColor)
        : prev.helmetColor,
    avatarDataUrl:
      partial.avatarDataUrl !== undefined ? partial.avatarDataUrl : prev.avatarDataUrl,
  };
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
    firstName: '',
    lastName: '',
    code: '',
    number: DEFAULT_DRIVER_NUMBER,
    flagCode: normalizeCountryCode(getDefaultFlagCode()),
    helmetColor: DEFAULT_HELMET_COLOR,
    avatarDataUrl: null,
    stats: { ...DEFAULT_PLAYER_STATS },
    statsByMode,
  };
}

export function loadPlayerProfile(): PlayerProfile {
  const fallback = createDefaultPlayerProfile();
  const legacyCareer = readLegacyCareerCustomDriver();
  try {
    const raw = localStorage.getItem(PLAYER_PROFILE_STORAGE_KEY);
    if (!raw) {
      if (legacyCareer) {
        const firstName =
          typeof legacyCareer.firstName === 'string' ? legacyCareer.firstName.slice(0, 16) : '';
        const lastName =
          typeof legacyCareer.lastName === 'string' ? legacyCareer.lastName.slice(0, 16) : '';
        return {
          ...fallback,
          firstName,
          lastName,
          name: `${firstName.trim()} ${lastName.trim()}`.trim(),
          code: sanitizeDriverCode(legacyCareer.code),
          number: sanitizeDriverNum(legacyCareer.number, fallback.number),
          flagCode:
            typeof legacyCareer.flagCode === 'string'
              ? normalizeCountryCode(legacyCareer.flagCode, fallback.flagCode)
              : fallback.flagCode,
          helmetColor: sanitizeHelmetHex(legacyCareer.helmetColor, fallback.helmetColor),
        };
      }
      return fallback;
    }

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

    const hasUnifiedFirst = typeof parsed.firstName === 'string';
    const hasUnifiedLast = typeof parsed.lastName === 'string';
    const legacyNameStr = typeof parsed.name === 'string' ? parsed.name.slice(0, 33) : '';
    const split = splitLegacyName(legacyNameStr);

    let firstName = hasUnifiedFirst ? parsed.firstName!.slice(0, 16) : split.firstName;
    let lastName = hasUnifiedLast ? parsed.lastName!.slice(0, 16) : split.lastName;
    let code = typeof parsed.code === 'string' ? sanitizeDriverCode(parsed.code) : '';
    let number =
      typeof parsed.number === 'number'
        ? sanitizeDriverNum(parsed.number, fallback.number)
        : fallback.number;
    let helmetColor =
      typeof parsed.helmetColor === 'string'
        ? sanitizeHelmetHex(parsed.helmetColor, fallback.helmetColor)
        : fallback.helmetColor;
    let flagCode =
      typeof parsed.flagCode === 'string'
        ? normalizeCountryCode(parsed.flagCode, fallback.flagCode)
        : fallback.flagCode;

    // One-time seamless migration for saves created before profile & career unification
    if (!hasUnifiedFirst && !hasUnifiedLast && legacyCareer) {
      if (!firstName && typeof legacyCareer.firstName === 'string') {
        firstName = legacyCareer.firstName.slice(0, 16);
      }
      if (!lastName && typeof legacyCareer.lastName === 'string') {
        lastName = legacyCareer.lastName.slice(0, 16);
      }
      if (!code && typeof legacyCareer.code === 'string') {
        code = sanitizeDriverCode(legacyCareer.code);
      }
      if (typeof parsed.number !== 'number' && typeof legacyCareer.number === 'number') {
        number = sanitizeDriverNum(legacyCareer.number, fallback.number);
      }
      if (typeof parsed.helmetColor !== 'string' && typeof legacyCareer.helmetColor === 'string') {
        helmetColor = sanitizeHelmetHex(legacyCareer.helmetColor, fallback.helmetColor);
      }
      if (!parsed.flagCode && typeof legacyCareer.flagCode === 'string') {
        flagCode = normalizeCountryCode(legacyCareer.flagCode, fallback.flagCode);
      }
    }

    const fullName = `${firstName.trim()} ${lastName.trim()}`.trim() || legacyNameStr;

    return {
      name: fullName,
      firstName,
      lastName,
      code,
      number,
      flagCode,
      helmetColor,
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
