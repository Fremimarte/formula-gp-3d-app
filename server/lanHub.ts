import crypto from 'crypto';
import type { Server as HttpServer } from 'http';
import os from 'os';
import { WebSocket, WebSocketServer } from 'ws';
import {
  LAN_RECONNECT_GRACE_MS,
  LAN_TEAM_SLOT_ORDER,
  LAN_WS_PATH,
  LanCarStatePacket,
  LanClientMessage,
  LanErrorCode,
  LanPlayerSlot,
  LanRoomConfig,
  LanRoomPhase,
  LanRoomSnapshot,
  LanServerInfo,
  LanServerMessage,
  LanSyncRateHz,
  MAX_LAN_PLAYERS,
  normalizeRoomCode,
} from '../src/multiplayer/protocol';
import { CircuitId, LapCount, TireCompoundId, WeatherMode } from '../src/types/game';

const VALID_COMPOUNDS = new Set<TireCompoundId>([
  'soft',
  'medium',
  'hard',
  'intermediate',
  'wet',
]);
const VALID_LAPS = new Set<LapCount>([1, 3, 5, 10, 15, 20, 25]);
const VALID_WEATHER = new Set<WeatherMode>(['dry', 'rain', 'dynamic']);
const VALID_SYNC_HZ = new Set<LanSyncRateHz>([10, 15, 20]);
const VALID_CIRCUITS = new Set<CircuitId>([
  'austria',
  'interlagos',
  'hungaroring',
  'spa',
  'monaco',
  'austin',
  'monza',
  'suzuka',
  'silverstone',
  'mexico',
  'shanghai',
  'melbourne',
  'bahrain',
  'barcelona',
  'baku',
  'canada',
  'zandvoort',
  'singapore',
  'sepang',
  'hockenheim',
  'paulRicard',
  'portimao',
  'istanbul',
  'abuDhabi',
]);

interface InternalMember {
  playerId: string;
  sessionToken: string;
  slotIndex: number; // 0..9
  name: string;
  flagCode: string;
  liveryId: string;
  compound: TireCompoundId;
  ready: boolean;
  connected: boolean;
  disconnectedAt: number | null;
  disconnectTimer: NodeJS.Timeout | null;
  socket: WebSocket | null;
  lastStateAtMs: number;
}

interface InternalRoom {
  code: string;
  phase: LanRoomPhase;
  hostPlayerId: string;
  config: LanRoomConfig;
  members: Map<string, InternalMember>;
}

interface SocketMeta {
  roomCode: string | null;
  playerId: string | null;
}

function sanitizeName(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.trim().replace(/[^\p{L}\p{N} _.\-]/gu, '').slice(0, 20);
  return cleaned || fallback;
}

function sanitizeFlagCode(raw: unknown): string {
  if (typeof raw !== 'string') return 'ES';
  const upper = raw.trim().toUpperCase().replace(/[^A-Z]/g, '').slice(0, 2);
  return upper.length === 2 ? upper : 'ES';
}

function sanitizeCompound(raw: unknown): TireCompoundId {
  if (typeof raw === 'string' && VALID_COMPOUNDS.has(raw as TireCompoundId)) {
    return raw as TireCompoundId;
  }
  return 'soft';
}

function sanitizeConfig(raw: Partial<LanRoomConfig> | undefined, base: LanRoomConfig): LanRoomConfig {
  if (!raw || typeof raw !== 'object') return base;
  return {
    circuitId:
      typeof raw.circuitId === 'string' && VALID_CIRCUITS.has(raw.circuitId as CircuitId)
        ? (raw.circuitId as CircuitId)
        : base.circuitId,
    totalLaps:
      typeof raw.totalLaps === 'number' && VALID_LAPS.has(raw.totalLaps as LapCount)
        ? (raw.totalLaps as LapCount)
        : base.totalLaps,
    weatherMode:
      typeof raw.weatherMode === 'string' && VALID_WEATHER.has(raw.weatherMode as WeatherMode)
        ? (raw.weatherMode as WeatherMode)
        : base.weatherMode,
    syncHz:
      typeof raw.syncHz === 'number' && VALID_SYNC_HZ.has(raw.syncHz as LanSyncRateHz)
        ? (raw.syncHz as LanSyncRateHz)
        : base.syncHz,
  };
}

function isFiniteNum(v: unknown, min: number, max: number): v is number {
  return typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
}

function generateRoomCode(existing: Set<string>): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 40; attempt++) {
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += chars[crypto.randomInt(0, chars.length)];
    }
    if (!existing.has(code)) return code;
  }
  return crypto.randomBytes(3).toString('hex').toUpperCase();
}

export function getLocalLanAddresses(): string[] {
  const nets = os.networkInterfaces();
  const ips: string[] = [];
  for (const list of Object.values(nets)) {
    if (!list) continue;
    for (const info of list) {
      if (info.family === 'IPv4' && !info.internal) {
        ips.push(info.address);
      }
    }
  }
  return ips;
}

export class LanHub {
  private rooms = new Map<string, InternalRoom>();
  private socketMeta = new WeakMap<WebSocket, SocketMeta>();
  private wss: WebSocketServer;

  constructor(httpServer: HttpServer) {
    this.wss = new WebSocketServer({
      server: httpServer,
      path: LAN_WS_PATH,
      maxPayload: 8 * 1024, // Keep packets ultra-lightweight (no full JSON livery uploads)
    });

    this.wss.on('connection', (ws) => {
      this.socketMeta.set(ws, { roomCode: null, playerId: null });

      ws.on('message', (raw) => {
        if (typeof raw !== 'string' && !Buffer.isBuffer(raw)) return;
        let msg: LanClientMessage;
        try {
          msg = JSON.parse(raw.toString('utf8')) as LanClientMessage;
        } catch {
          this.sendError(ws, 'invalid_message', 'Mensaje inválido.');
          return;
        }
        if (!msg || typeof msg !== 'object' || typeof msg.type !== 'string') {
          this.sendError(ws, 'invalid_message', 'Formato de mensaje inválido.');
          return;
        }
        this.handleMessage(ws, msg);
      });

      ws.on('close', () => {
        this.handleDisconnect(ws, false);
      });

      ws.on('error', () => {
        this.handleDisconnect(ws, false);
      });
    });
  }

  getServerInfo(port: number): LanServerInfo {
    return {
      port,
      wsPath: LAN_WS_PATH,
      localAddresses: getLocalLanAddresses(),
      activeRooms: this.rooms.size,
      maxPlayersPerRoom: MAX_LAN_PLAYERS,
    };
  }

  close(): void {
    for (const room of this.rooms.values()) {
      for (const m of room.members.values()) {
        if (m.disconnectTimer) clearTimeout(m.disconnectTimer);
      }
    }
    this.rooms.clear();
    this.wss.close();
  }

  private handleMessage(ws: WebSocket, msg: LanClientMessage): void {
    switch (msg.type) {
      case 'ping': {
        if (typeof msg.t === 'number' && Number.isFinite(msg.t)) {
          this.send(ws, { type: 'pong', t: msg.t, serverTimeMs: Date.now() });
        }
        return;
      }
      case 'room:create': {
        this.handleCreateRoom(ws, msg);
        return;
      }
      case 'room:join': {
        this.handleJoinRoom(ws, msg);
        return;
      }
      case 'room:leave': {
        this.handleDisconnect(ws, true);
        return;
      }
      case 'room:ready': {
        const ctx = this.getMemberContext(ws);
        if (!ctx) return;
        ctx.member.ready = Boolean(msg.ready);
        this.broadcastRoomUpdate(ctx.room, 'ready_updated', ctx.member.name);
        return;
      }
      case 'room:compound': {
        const ctx = this.getMemberContext(ws);
        if (!ctx) return;
        ctx.member.compound = sanitizeCompound(msg.compound);
        this.broadcastRoomUpdate(ctx.room, 'config_updated', ctx.member.name);
        return;
      }
      case 'room:config': {
        const ctx = this.getMemberContext(ws);
        if (!ctx) return;
        if (ctx.room.hostPlayerId !== ctx.member.playerId) {
          this.sendError(ws, 'not_host', 'Solo el anfitrión puede cambiar la sala.');
          return;
        }
        ctx.room.config = sanitizeConfig(msg.config, ctx.room.config);
        this.broadcastRoomUpdate(ctx.room, 'config_updated');
        return;
      }
      case 'race:start': {
        const ctx = this.getMemberContext(ws);
        if (!ctx) return;
        if (ctx.room.hostPlayerId !== ctx.member.playerId) {
          this.sendError(ws, 'not_host', 'Solo el anfitrión puede iniciar la carrera.');
          return;
        }
        ctx.room.phase = 'racing';
        const payload: LanServerMessage = {
          type: 'race:started',
          room: this.toSnapshot(ctx.room),
          startAtMs: Date.now() + 800,
        };
        this.broadcast(ctx.room, payload);
        return;
      }
      case 'car:state': {
        this.handleCarState(ws, msg.state);
        return;
      }
      default: {
        this.sendError(ws, 'invalid_message', 'Tipo de mensaje desconocido.');
      }
    }
  }

  private handleCreateRoom(
    ws: WebSocket,
    msg: Extract<LanClientMessage, { type: 'room:create' }>
  ): void {
    // Cleanly detach if socket was already in another room
    this.handleDisconnect(ws, true);

    const code = generateRoomCode(new Set(this.rooms.keys()));
    const playerId = crypto.randomUUID();
    const sessionToken = crypto.randomBytes(16).toString('hex');
    const slotIndex = 0;
    const defaultConfig: LanRoomConfig = {
      circuitId: 'melbourne',
      totalLaps: 3,
      weatherMode: 'dry',
      syncHz: 15,
    };

    const host: InternalMember = {
      playerId,
      sessionToken,
      slotIndex,
      name: sanitizeName(msg.name, 'HOST'),
      flagCode: sanitizeFlagCode(msg.flagCode),
      liveryId: LAN_TEAM_SLOT_ORDER[slotIndex] ?? 'rossa',
      compound: sanitizeCompound(msg.compound),
      ready: true,
      connected: true,
      disconnectedAt: null,
      disconnectTimer: null,
      socket: ws,
      lastStateAtMs: 0,
    };

    const room: InternalRoom = {
      code,
      phase: 'lobby',
      hostPlayerId: playerId,
      config: sanitizeConfig(msg.config, defaultConfig),
      members: new Map([[playerId, host]]),
    };

    this.rooms.set(code, room);
    this.socketMeta.set(ws, { roomCode: code, playerId });

    this.send(ws, {
      type: 'room:joined',
      room: this.toSnapshot(room),
      playerId,
      slotIndex,
      sessionToken,
      reconnected: false,
    });
  }

  private handleJoinRoom(
    ws: WebSocket,
    msg: Extract<LanClientMessage, { type: 'room:join' }>
  ): void {
    const code = normalizeRoomCode(typeof msg.code === 'string' ? msg.code : '');
    if (code.length < 4) {
      this.sendError(ws, 'invalid_code', 'Código de sala inválido.');
      return;
    }
    const room = this.rooms.get(code);
    if (!room) {
      this.sendError(ws, 'room_not_found', `No se encontró la sala ${code}.`);
      return;
    }

    // Check reconnect token first so dropped players reclaim their exact slot
    if (typeof msg.sessionToken === 'string' && msg.sessionToken.length >= 16) {
      const existing = [...room.members.values()].find(
        (m) => m.sessionToken === msg.sessionToken
      );
      if (existing) {
        if (existing.disconnectTimer) {
          clearTimeout(existing.disconnectTimer);
          existing.disconnectTimer = null;
        }
        if (existing.socket && existing.socket !== ws) {
          try {
            existing.socket.close(1000, 'reconnected_elsewhere');
          } catch {
            // Ignore
          }
        }
        existing.socket = ws;
        existing.connected = true;
        existing.disconnectedAt = null;
        existing.name = sanitizeName(msg.name, existing.name);
        existing.flagCode = sanitizeFlagCode(msg.flagCode);
        existing.compound = sanitizeCompound(msg.compound);

        this.socketMeta.set(ws, { roomCode: room.code, playerId: existing.playerId });

        this.send(ws, {
          type: 'room:joined',
          room: this.toSnapshot(room),
          playerId: existing.playerId,
          slotIndex: existing.slotIndex,
          sessionToken: existing.sessionToken,
          reconnected: true,
        });
        this.broadcastRoomUpdate(room, 'player_reconnected', existing.name, existing.playerId);
        return;
      }
    }

    // Cleanly detach from previous room before claiming a new slot
    this.handleDisconnect(ws, true);

    if (room.members.size >= MAX_LAN_PLAYERS) {
      this.sendError(ws, 'room_full', 'Sala llena (máx. 10 jugadores).');
      return;
    }

    const usedSlots = new Set<number>();
    for (const m of room.members.values()) usedSlots.add(m.slotIndex);
    let slotIndex = -1;
    for (let i = 0; i < MAX_LAN_PLAYERS; i++) {
      if (!usedSlots.has(i)) {
        slotIndex = i;
        break;
      }
    }
    if (slotIndex < 0) {
      this.sendError(ws, 'room_full', 'Sala llena (máx. 10 jugadores).');
      return;
    }

    const playerId = crypto.randomUUID();
    const sessionToken = crypto.randomBytes(16).toString('hex');
    const member: InternalMember = {
      playerId,
      sessionToken,
      slotIndex,
      name: sanitizeName(msg.name, `PILOTO ${slotIndex + 1}`),
      flagCode: sanitizeFlagCode(msg.flagCode),
      liveryId: LAN_TEAM_SLOT_ORDER[slotIndex] ?? 'rossa',
      compound: sanitizeCompound(msg.compound),
      ready: false,
      connected: true,
      disconnectedAt: null,
      disconnectTimer: null,
      socket: ws,
      lastStateAtMs: 0,
    };

    room.members.set(playerId, member);
    this.socketMeta.set(ws, { roomCode: room.code, playerId });

    this.send(ws, {
      type: 'room:joined',
      room: this.toSnapshot(room),
      playerId,
      slotIndex,
      sessionToken,
      reconnected: false,
    });
    this.broadcastRoomUpdate(room, 'player_joined', member.name, member.playerId);
  }

  private handleCarState(ws: WebSocket, raw: LanCarStatePacket): void {
    const ctx = this.getMemberContext(ws);
    if (!ctx || ctx.room.phase !== 'racing') return;
    if (!raw || typeof raw !== 'object') return;

    // Rate-guard per sender so a client cannot flood the LAN room
    const nowMs = Date.now();
    const minIntervalMs = Math.max(35, Math.floor(1000 / Math.max(10, ctx.room.config.syncHz) * 0.72));
    if (nowMs - ctx.member.lastStateAtMs < minIntervalMs) return;

    if (
      !isFiniteNum(raw.x, -50_000, 50_000) ||
      !isFiniteNum(raw.y, -2_000, 5_000) ||
      !isFiniteNum(raw.z, -50_000, 50_000) ||
      !isFiniteNum(raw.yaw, -Math.PI * 8, Math.PI * 8) ||
      !isFiniteNum(raw.speed, -60, 160) ||
      !isFiniteNum(raw.gear, 1, 8)
    ) {
      return;
    }

    ctx.member.lastStateAtMs = nowMs;
    const compound = sanitizeCompound(raw.compound);
    ctx.member.compound = compound;

    const cleanPacket: LanCarStatePacket = {
      slot: ctx.member.slotIndex,
      x: raw.x,
      y: raw.y,
      z: raw.z,
      yaw: raw.yaw,
      speed: raw.speed,
      gear: Math.round(raw.gear),
      compound,
      t: typeof raw.t === 'number' && Number.isFinite(raw.t) ? raw.t : nowMs,
    };

    const msg: LanServerMessage = { type: 'car:state', state: cleanPacket };
    this.broadcast(ctx.room, msg, ctx.member.playerId);
  }

  private handleDisconnect(ws: WebSocket, intentional: boolean): void {
    const meta = this.socketMeta.get(ws);
    if (!meta || !meta.roomCode || !meta.playerId) return;
    const room = this.rooms.get(meta.roomCode);
    this.socketMeta.set(ws, { roomCode: null, playerId: null });
    if (!room) return;
    const member = room.members.get(meta.playerId);
    if (!member) return;
    if (member.socket && member.socket !== ws) return;

    member.socket = null;

    if (intentional) {
      this.removeMember(room, member.playerId, 'player_left');
      return;
    }

    // Keep slot briefly for seamless reconnection without crashing the room
    member.connected = false;
    member.disconnectedAt = Date.now();
    if (member.disconnectTimer) clearTimeout(member.disconnectTimer);

    const anyConnected = [...room.members.values()].some((m) => m.connected);
    if (!anyConnected && room.phase === 'lobby') {
      // If nobody is connected in a lobby, still allow grace window before deleting room
    }

    // If host disconnected, immediately migrate host to an active connected player if available
    if (room.hostPlayerId === member.playerId) {
      const nextHost = this.pickNextHost(room, member.playerId);
      if (nextHost) {
        room.hostPlayerId = nextHost.playerId;
        this.broadcastRoomUpdate(room, 'host_changed', nextHost.name);
      }
    }

    this.broadcastRoomUpdate(room, 'player_disconnected', member.name);

    member.disconnectTimer = setTimeout(() => {
      member.disconnectTimer = null;
      if (!member.connected) {
        this.removeMember(room, member.playerId, 'player_left');
      }
    }, LAN_RECONNECT_GRACE_MS);
  }

  private removeMember(
    room: InternalRoom,
    playerId: string,
    event: 'player_left'
  ): void {
    const member = room.members.get(playerId);
    if (!member) return;
    if (member.disconnectTimer) {
      clearTimeout(member.disconnectTimer);
      member.disconnectTimer = null;
    }
    const leftName = member.name;
    room.members.delete(playerId);

    if (room.members.size === 0) {
      this.rooms.delete(room.code);
      return;
    }

    if (room.hostPlayerId === playerId) {
      const nextHost = this.pickNextHost(room);
      if (nextHost) {
        room.hostPlayerId = nextHost.playerId;
        this.broadcastRoomUpdate(room, 'host_changed', nextHost.name);
      }
    }
    this.broadcastRoomUpdate(room, event, leftName);
  }

  private pickNextHost(room: InternalRoom, excludeId?: string): InternalMember | null {
    const sorted = [...room.members.values()]
      .filter((m) => m.playerId !== excludeId)
      .sort((a, b) => a.slotIndex - b.slotIndex);
    return sorted.find((m) => m.connected) ?? sorted[0] ?? null;
  }

  private getMemberContext(
    ws: WebSocket
  ): { room: InternalRoom; member: InternalMember } | null {
    const meta = this.socketMeta.get(ws);
    if (!meta || !meta.roomCode || !meta.playerId) return null;
    const room = this.rooms.get(meta.roomCode);
    if (!room) return null;
    const member = room.members.get(meta.playerId);
    if (!member) return null;
    return { room, member };
  }

  private toSnapshot(room: InternalRoom): LanRoomSnapshot {
    const players: LanPlayerSlot[] = [...room.members.values()]
      .sort((a, b) => a.slotIndex - b.slotIndex)
      .map((m) => ({
        slotIndex: m.slotIndex,
        playerId: m.playerId,
        name: m.name,
        flagCode: m.flagCode,
        liveryId: m.liveryId,
        compound: m.compound,
        ready: m.ready,
        isHost: m.playerId === room.hostPlayerId,
        connected: m.connected,
        disconnectedAt: m.disconnectedAt,
      }));

    return {
      code: room.code,
      phase: room.phase,
      hostPlayerId: room.hostPlayerId,
      maxPlayers: MAX_LAN_PLAYERS,
      config: { ...room.config },
      players,
      serverTimeMs: Date.now(),
    };
  }

  private broadcastRoomUpdate(
    room: InternalRoom,
    event: NonNullable<Extract<LanServerMessage, { type: 'room:updated' }>['event']>,
    affectedName?: string,
    excludePlayerId?: string
  ): void {
    this.broadcast(
      room,
      {
        type: 'room:updated',
        room: this.toSnapshot(room),
        event,
        affectedName,
      },
      excludePlayerId
    );
  }

  private broadcast(room: InternalRoom, message: LanServerMessage, excludePlayerId?: string): void {
    const serialized = JSON.stringify(message);
    for (const member of room.members.values()) {
      if (excludePlayerId && member.playerId === excludePlayerId) continue;
      if (member.socket && member.socket.readyState === WebSocket.OPEN) {
        try {
          member.socket.send(serialized);
        } catch {
          // Disconnect handler will clean up
        }
      }
    }
  }

  private send(ws: WebSocket, message: LanServerMessage): void {
    if (ws.readyState === WebSocket.OPEN) {
      try {
        ws.send(JSON.stringify(message));
      } catch {
        // Ignore send errors
      }
    }
  }

  private sendError(ws: WebSocket, code: LanErrorCode, message: string): void {
    this.send(ws, { type: 'room:error', code, message });
  }
}
