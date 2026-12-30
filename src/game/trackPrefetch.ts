import { CircuitId, TeamConfig } from '../types/game';
import { getLiverySignature } from './liveryCanvas';
import {
  createTrackPrepStepper,
  getCachedTrackPrep,
  getTrackMaterialConfig,
} from './track';

export interface PrefetchedTeamLiveryRef {
  teamId: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  liverySignature: string;
}

export interface PrefetchedTrackRecord {
  circuitId: CircuitId;
  materialConfig: ReturnType<typeof getTrackMaterialConfig>;
  liveryRefs: PrefetchedTeamLiveryRef[];
  preparedAt: number;
}

type IdleHandle = number;

const prefetchedRecordCache = new Map<CircuitId, PrefetchedTrackRecord>();
let activeToken = 0;
let activeCircuitId: CircuitId | null = null;
let pendingIdleHandle: IdleHandle | null = null;
let pendingTimeoutHandle: number | null = null;
let cachedTeamsRef: TeamConfig[] | null = null;
let cachedLiveryRefs: PrefetchedTeamLiveryRef[] = [];

function cancelPendingHandle(): void {
  if (pendingIdleHandle !== null) {
    const cancelIdle = (
      window as Window & { cancelIdleCallback?: (id: number) => void }
    ).cancelIdleCallback;
    if (typeof cancelIdle === 'function') {
      cancelIdle(pendingIdleHandle);
    }
    pendingIdleHandle = null;
  }
  if (pendingTimeoutHandle !== null) {
    window.clearTimeout(pendingTimeoutHandle);
    pendingTimeoutHandle = null;
  }
}

function scheduleNextSlice(fn: () => void): void {
  if (typeof window === 'undefined') return;
  const reqIdle = (
    window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    }
  ).requestIdleCallback;
  if (typeof reqIdle === 'function') {
    pendingIdleHandle = reqIdle(() => {
      pendingIdleHandle = null;
      fn();
    }, { timeout: 120 });
  } else {
    pendingTimeoutHandle = window.setTimeout(() => {
      pendingTimeoutHandle = null;
      fn();
    }, 16);
  }
}

function resolveLiveryRefs(teams?: TeamConfig[]): PrefetchedTeamLiveryRef[] {
  if (!teams || teams.length === 0) return cachedLiveryRefs;
  if (teams === cachedTeamsRef && cachedLiveryRefs.length === teams.length) {
    return cachedLiveryRefs;
  }
  cachedTeamsRef = teams;
  cachedLiveryRefs = teams.map((team) => ({
    teamId: team.id,
    primaryColor: team.primaryColor,
    secondaryColor: team.secondaryColor,
    accentColor: team.accentColor,
    liverySignature: getLiverySignature(team.liveryLayers),
  }));
  return cachedLiveryRefs;
}

/**
 * Cancels any pending background track preparation without evicting completed LRU entries.
 */
export function cancelTrackPrefetch(): void {
  activeToken++;
  activeCircuitId = null;
  cancelPendingHandle();
}

/**
 * Lightweight, non-blocking background prefetch triggered when selecting a circuit in
 * Simple Race or Championship. Prepares track spline/samples, material config references,
 * and read-only livery signatures without creating a WebGLRenderer or touching car meshes.
 */
export function scheduleTrackPrefetch(circuitId: CircuitId, teams?: TeamConfig[]): void {
  if (typeof window === 'undefined' || !circuitId) return;

  // If already in-flight for the same circuit, let it continue.
  if (activeCircuitId === circuitId && (pendingIdleHandle !== null || pendingTimeoutHandle !== null)) {
    return;
  }

  // Cancel/discard any prior circuit preparation immediately.
  activeToken++;
  const myToken = activeToken;
  activeCircuitId = circuitId;
  cancelPendingHandle();

  // Fast path: reuse cached track preparation if user re-selected a previously prepared track.
  const alreadyCachedTrack = getCachedTrackPrep(circuitId);
  if (alreadyCachedTrack) {
    prefetchedRecordCache.set(circuitId, {
      circuitId,
      materialConfig: getTrackMaterialConfig(circuitId),
      liveryRefs: resolveLiveryRefs(teams),
      preparedAt: Date.now(),
    });
    activeCircuitId = null;
    return;
  }

  const stepTrackPrep = createTrackPrepStepper(circuitId);
  let liveryRefs: PrefetchedTeamLiveryRef[] | null = null;

  const runSlice = () => {
    if (myToken !== activeToken) return;
    try {
      const doneTrack = stepTrackPrep();
      if (myToken !== activeToken) return;
      if (doneTrack) {
        liveryRefs = liveryRefs ?? resolveLiveryRefs(teams);
        prefetchedRecordCache.set(circuitId, {
          circuitId,
          materialConfig: getTrackMaterialConfig(circuitId),
          liveryRefs,
          preparedAt: Date.now(),
        });
        activeCircuitId = null;
        return;
      }
      scheduleNextSlice(runSlice);
    } catch {
      // Never surface background prefetch errors or block menu interaction.
      if (myToken === activeToken) {
        activeCircuitId = null;
      }
    }
  };

  scheduleNextSlice(runSlice);
}

export function getPrefetchedTrackRecord(circuitId: CircuitId): PrefetchedTrackRecord | null {
  return prefetchedRecordCache.get(circuitId) ?? null;
}

export function isTrackPrefetched(circuitId: CircuitId): boolean {
  return getCachedTrackPrep(circuitId) !== null;
}
