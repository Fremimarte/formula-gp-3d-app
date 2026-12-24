import { CircuitId, LapCount, TireCompoundId, WeatherMode } from '../types/game';

export const MAX_LAN_PLAYERS = 10;
export const LAN_WS_PATH = '/ws/lan';
export const LAN_DEFAULT_SYNC_HZ = 15;
export const LAN_RECONNECT_GRACE_MS = 12_000;

/**
 * Factory team IDs assigned deterministically to LAN slots 0..9.
 * Only this short identifier is transmitted over the network on join/roster sync
 * (never the full JSON livery layers per frame).
 */
export const LAN_TEAM_SLOT_ORDER: readonly string[] = Object.freeze([
  'rossa',
  'solaris',
  'trident',
  'silvercrest',
  'verdant',
  'lumiere',
  'vanguard',
  'torovolt',
  'grove',
  'krypton',
]);

export type LanSyncRateHz = 10 | 15 | 20;

export type LanRoomPhase = 'lobby' | 'racing';

export type LanConnectionStatus =
  | 'idle'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'error'
  | 'closed';

export type LanErrorCode =
  | 'room_full'
  | 'room_not_found'
  | 'race_in_progress'
  | 'invalid_message'
  | 'not_host'
  | 'invalid_code'
  | 'server_error';

export interface LanPlayerSlot {
  slotIndex: number; // 0..9
  playerId: string;
  name: string;
  flagCode: string;
  liveryId: string; // factory team id ONLY (e.g. 'rossa', 'silvercrest', ...)
  compound: TireCompoundId;
  ready: boolean;
  isHost: boolean;
  connected: boolean;
  disconnectedAt?: number | null;
}

export interface LanRoomConfig {
  circuitId: CircuitId;
  totalLaps: LapCount;
  weatherMode: WeatherMode;
  syncHz: LanSyncRateHz;
}

export interface LanRoomSnapshot {
  code: string;
  phase: LanRoomPhase;
  hostPlayerId: string;
  maxPlayers: number;
  config: LanRoomConfig;
  players: LanPlayerSlot[];
  serverTimeMs: number;
}

/**
 * Minimal per-tick car state packet sent at a controlled rate (10-20 Hz).
 * Contains zero livery JSON, names, or redundant metadata.
 */
export interface LanCarStatePacket {
  slot: number; // 0..9
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number; // m/s
  gear: number; // 1..8
  compound: TireCompoundId;
  t: number; // sender timestamp ms
}

export interface LanServerInfo {
  port: number;
  wsPath: string;
  localAddresses: string[];
  activeRooms: number;
  maxPlayersPerRoom: number;
}

// ---------------- Client -> Server Messages ----------------

export type LanClientMessage =
  | {
      type: 'room:create';
      name: string;
      flagCode: string;
      compound: TireCompoundId;
      config: LanRoomConfig;
    }
  | {
      type: 'room:join';
      code: string;
      name: string;
      flagCode: string;
      compound: TireCompoundId;
      sessionToken?: string;
    }
  | {
      type: 'room:leave';
    }
  | {
      type: 'room:ready';
      ready: boolean;
    }
  | {
      type: 'room:compound';
      compound: TireCompoundId;
    }
  | {
      type: 'room:config';
      config: Partial<LanRoomConfig>;
    }
  | {
      type: 'race:start';
    }
  | {
      type: 'car:state';
      state: LanCarStatePacket;
    }
  | {
      type: 'ping';
      t: number;
    };

// ---------------- Server -> Client Messages ----------------

export type LanServerMessage =
  | {
      type: 'room:joined';
      room: LanRoomSnapshot;
      playerId: string;
      slotIndex: number;
      sessionToken: string;
      reconnected: boolean;
    }
  | {
      type: 'room:updated';
      room: LanRoomSnapshot;
      event?: 'player_joined' | 'player_left' | 'player_disconnected' | 'player_reconnected' | 'host_changed' | 'config_updated' | 'ready_updated';
      affectedName?: string;
    }
  | {
      type: 'race:started';
      room: LanRoomSnapshot;
      startAtMs: number;
    }
  | {
      type: 'car:state';
      state: LanCarStatePacket;
    }
  | {
      type: 'room:error';
      code: LanErrorCode;
      message: string;
    }
  | {
      type: 'pong';
      t: number;
      serverTimeMs: number;
    };

/**
 * Bridge object passed optionally to RaceViewport during an active LAN session.
 * All methods operate through mutable refs / callbacks with zero React re-renders per frame.
 */
export interface LanRaceBridge {
  localSlotIndex: number;
  getRemoteRoster: () => readonly LanPlayerSlot[];
  sampleLocalState: (sample: Omit<LanCarStatePacket, 'slot' | 't'>) => void;
  sampleRemoteState: (slotIndex: number, nowMs: number) => LanInterpolatedState | null;
}

export interface LanInterpolatedState {
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  gear: number;
  compound: TireCompoundId;
  stale: boolean;
}

/**
 * Normalizes a user-supplied LAN IP / host / URL into a full WebSocket URL.
 * Empty input connects to the current origin (`ws(s)://<host>/ws/lan`).
 */
export function resolveLanWsUrl(rawInput: string): string {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}${LAN_WS_PATH}`;
  }
  if (/^wss?:\/\//i.test(trimmed)) {
    const parsed = new URL(trimmed);
    if (!parsed.pathname || parsed.pathname === '/') {
      parsed.pathname = LAN_WS_PATH;
    }
    return parsed.toString();
  }
  if (/^https?:\/\//i.test(trimmed)) {
    const parsed = new URL(trimmed);
    parsed.protocol = parsed.protocol === 'https:' ? 'wss:' : 'ws:';
    if (!parsed.pathname || parsed.pathname === '/') {
      parsed.pathname = LAN_WS_PATH;
    }
    return parsed.toString();
  }
  // Plain IP or host:port (e.g. "192.168.1.42" or "192.168.1.42:3000")
  const hasPort = /:\d+$/.test(trimmed);
  const host = hasPort ? trimmed : `${trimmed}:3000`;
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${host}${LAN_WS_PATH}`;
}

export function normalizeRoomCode(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);
}
