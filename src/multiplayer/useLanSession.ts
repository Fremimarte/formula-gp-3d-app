import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { TireCompoundId } from '../types/game';
import { LanStateInterpolator } from './interpolator';
import {
  LanCarStatePacket,
  LanClientMessage,
  LanConnectionStatus,
  LanRaceBridge,
  LanRoomConfig,
  LanRoomSnapshot,
  LanServerInfo,
  LanServerMessage,
  normalizeRoomCode,
  resolveLanWsUrl,
} from './protocol';
import { LanTransport, WebSocketLanTransport } from './transport';

interface PendingAction {
  type: 'create' | 'join';
  payload: LanClientMessage;
}

interface UseLanSessionOptions {
  playerName: string;
  flagCode: string;
  defaultCompound: TireCompoundId;
  onRaceStartFromHost?: (room: LanRoomSnapshot) => void;
  transportFactory?: () => LanTransport;
}

export interface LanSessionController {
  status: LanConnectionStatus;
  statusDetail: string | null;
  errorMessage: string | null;
  noticeMessage: string | null;
  room: LanRoomSnapshot | null;
  playerId: string | null;
  localSlotIndex: number | null;
  pingMs: number | null;
  serverInfo: LanServerInfo | null;
  isHost: boolean;
  connectedUrl: string;
  createRoom: (config: LanRoomConfig, hostInput?: string) => void;
  joinRoom: (code: string, hostInput?: string) => void;
  leaveRoom: () => void;
  setReady: (ready: boolean) => void;
  setCompound: (compound: TireCompoundId) => void;
  updateConfig: (partial: Partial<LanRoomConfig>) => void;
  startRace: () => void;
  clearError: () => void;
  refreshServerInfo: () => void;
  raceBridge: LanRaceBridge | null;
}

export function useLanSession({
  playerName,
  flagCode,
  defaultCompound,
  onRaceStartFromHost,
  transportFactory,
}: UseLanSessionOptions): LanSessionController {
  const [status, setStatus] = useState<LanConnectionStatus>('idle');
  const [statusDetail, setStatusDetail] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null);
  const [room, setRoom] = useState<LanRoomSnapshot | null>(null);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [localSlotIndex, setLocalSlotIndex] = useState<number | null>(null);
  const [pingMs, setPingMs] = useState<number | null>(null);
  const [serverInfo, setServerInfo] = useState<LanServerInfo | null>(null);
  const [connectedUrl, setConnectedUrl] = useState('');

  const transportRef = useRef<LanTransport | null>(null);
  const interpolatorRef = useRef<LanStateInterpolator>(new LanStateInterpolator());
  const sessionTokenRef = useRef<string | null>(null);
  const roomRef = useRef<LanRoomSnapshot | null>(null);
  const localSlotRef = useRef<number | null>(null);
  const pendingActionRef = useRef<PendingAction | null>(null);
  const lastStateSendMsRef = useRef(0);
  const noticeTimerRef = useRef<number | null>(null);
  const onRaceStartRef = useRef(onRaceStartFromHost);
  onRaceStartRef.current = onRaceStartFromHost;
  const playerNameRef = useRef(playerName);
  playerNameRef.current = playerName;
  const flagCodeRef = useRef(flagCode);
  flagCodeRef.current = flagCode;
  const defaultCompoundRef = useRef(defaultCompound);
  defaultCompoundRef.current = defaultCompound;

  roomRef.current = room;
  localSlotRef.current = localSlotIndex;

  const showNotice = useCallback((msg: string) => {
    setNoticeMessage(msg);
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setNoticeMessage(null);
      noticeTimerRef.current = null;
    }, 3500);
  }, []);

  const refreshServerInfo = useCallback(() => {
    fetch('/api/lan/info')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: LanServerInfo | null) => {
        if (data && Array.isArray(data.localAddresses)) {
          setServerInfo(data);
        }
      })
      .catch(() => {
        // Standalone client without local server info endpoint
      });
  }, []);

  useEffect(() => {
    refreshServerInfo();
  }, [refreshServerInfo]);

  const ensureTransport = useCallback((): LanTransport => {
    if (transportRef.current) return transportRef.current;
    const transport = transportFactory ? transportFactory() : new WebSocketLanTransport();

    transport.onStatus((nextStatus, detail) => {
      setStatus(nextStatus);
      setStatusDetail(detail ?? null);

      if (nextStatus === 'connected') {
        setErrorMessage(null);
        if (pendingActionRef.current) {
          const action = pendingActionRef.current;
          pendingActionRef.current = null;
          transport.send(action.payload);
        } else if (roomRef.current && sessionTokenRef.current) {
          // Automatic clean reconnection into exact previous slot
          transport.send({
            type: 'room:join',
            code: roomRef.current.code,
            name: playerNameRef.current.trim().slice(0, 20) || 'PILOTO',
            flagCode: flagCodeRef.current,
            compound: defaultCompoundRef.current,
            sessionToken: sessionTokenRef.current,
          });
        }
      } else if (nextStatus === 'error') {
        if (detail === 'connection_lost') {
          setErrorMessage('Conexión perdida con la sala LAN.');
        } else if (detail === 'invalid_url') {
          setErrorMessage('Dirección IP o URL inválida.');
        }
      }
    });

    transport.onMessage((msg: LanServerMessage) => {
      switch (msg.type) {
        case 'room:joined': {
          sessionTokenRef.current = msg.sessionToken;
          setPlayerId(msg.playerId);
          setLocalSlotIndex(msg.slotIndex);
          setRoom(msg.room);
          setErrorMessage(null);
          if (msg.reconnected) {
            showNotice(`Reconectado al slot P${msg.slotIndex + 1}`);
          }
          break;
        }
        case 'room:updated': {
          const prev = roomRef.current;
          setRoom(msg.room);
          // Prune interpolator buffers for departed players
          if (prev) {
            const activeSlots = new Set(msg.room.players.map((p) => p.slotIndex));
            prev.players.forEach((p) => {
              if (!activeSlots.has(p.slotIndex)) {
                interpolatorRef.current.removeSlot(p.slotIndex);
              }
            });
          }
          if (msg.event === 'player_disconnected' && msg.affectedName) {
            showNotice(`${msg.affectedName} perdió conexión (esperando reconexión...)`);
          } else if (msg.event === 'player_reconnected' && msg.affectedName) {
            showNotice(`${msg.affectedName} se reconectó`);
          } else if (msg.event === 'player_left' && msg.affectedName) {
            showNotice(`${msg.affectedName} salió de la sala`);
          } else if (msg.event === 'host_changed' && msg.affectedName) {
            showNotice(`Nuevo anfitrión: ${msg.affectedName}`);
          }
          break;
        }
        case 'race:started': {
          setRoom(msg.room);
          interpolatorRef.current.clear();
          lastStateSendMsRef.current = 0;
          onRaceStartRef.current?.(msg.room);
          break;
        }
        case 'car:state': {
          if (msg.state.slot !== localSlotRef.current) {
            interpolatorRef.current.push(msg.state, performance.now());
          }
          break;
        }
        case 'room:error': {
          setErrorMessage(msg.message);
          if (msg.code === 'room_not_found' || msg.code === 'room_full') {
            pendingActionRef.current = null;
          }
          break;
        }
        case 'pong': {
          const rtt = Math.max(0, Math.round(performance.now() - msg.t));
          setPingMs(rtt);
          break;
        }
      }
    });

    transportRef.current = transport;
    return transport;
  }, [showNotice, transportFactory]);

  // Lightweight heartbeat ping every 4s while connected in a room
  useEffect(() => {
    if (status !== 'connected' || !room) {
      setPingMs(null);
      return;
    }
    const timer = window.setInterval(() => {
      transportRef.current?.send({ type: 'ping', t: performance.now() });
    }, 4000);
    return () => window.clearInterval(timer);
  }, [status, room]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
      transportRef.current?.disconnect(true);
      transportRef.current = null;
      interpolatorRef.current.clear();
    };
  }, []);

  const createRoom = useCallback(
    (config: LanRoomConfig, hostInput = '') => {
      const transport = ensureTransport();
      const wsUrl = resolveLanWsUrl(hostInput);
      setErrorMessage(null);
      setConnectedUrl(wsUrl);
      sessionTokenRef.current = null;
      interpolatorRef.current.clear();

      const msg: LanClientMessage = {
        type: 'room:create',
        name: playerNameRef.current.trim().slice(0, 20) || 'HOST',
        flagCode: flagCodeRef.current,
        compound: defaultCompoundRef.current,
        config,
      };
      pendingActionRef.current = { type: 'create', payload: msg };

      if (transport.getStatus() === 'connected' && transport.getUrl() === wsUrl) {
        pendingActionRef.current = null;
        transport.send(msg);
      } else {
        transport.connect(wsUrl);
      }
    },
    [ensureTransport]
  );

  const joinRoom = useCallback(
    (code: string, hostInput = '') => {
      const cleanCode = normalizeRoomCode(code);
      if (cleanCode.length < 4) {
        setErrorMessage('Introduce un código de sala válido (4-6 caracteres).');
        return;
      }
      const transport = ensureTransport();
      const wsUrl = resolveLanWsUrl(hostInput);
      setErrorMessage(null);
      setConnectedUrl(wsUrl);
      sessionTokenRef.current = null;
      interpolatorRef.current.clear();

      const msg: LanClientMessage = {
        type: 'room:join',
        code: cleanCode,
        name: playerNameRef.current.trim().slice(0, 20) || 'PILOTO',
        flagCode: flagCodeRef.current,
        compound: defaultCompoundRef.current,
      };
      pendingActionRef.current = { type: 'join', payload: msg };

      if (transport.getStatus() === 'connected' && transport.getUrl() === wsUrl) {
        pendingActionRef.current = null;
        transport.send(msg);
      } else {
        transport.connect(wsUrl);
      }
    },
    [ensureTransport]
  );

  const leaveRoom = useCallback(() => {
    pendingActionRef.current = null;
    sessionTokenRef.current = null;
    if (transportRef.current?.getStatus() === 'connected') {
      transportRef.current.send({ type: 'room:leave' });
    }
    transportRef.current?.disconnect(true);
    interpolatorRef.current.clear();
    setRoom(null);
    setPlayerId(null);
    setLocalSlotIndex(null);
    setPingMs(null);
    setErrorMessage(null);
  }, []);

  const setReady = useCallback((ready: boolean) => {
    transportRef.current?.send({ type: 'room:ready', ready });
  }, []);

  const setCompound = useCallback((compound: TireCompoundId) => {
    transportRef.current?.send({ type: 'room:compound', compound });
  }, []);

  const updateConfig = useCallback((partial: Partial<LanRoomConfig>) => {
    transportRef.current?.send({ type: 'room:config', config: partial });
  }, []);

  const startRace = useCallback(() => {
    transportRef.current?.send({ type: 'race:start' });
  }, []);

  const clearError = useCallback(() => {
    setErrorMessage(null);
  }, []);

  const isHost = Boolean(room && playerId && room.hostPlayerId === playerId);

  const raceBridge = useMemo<LanRaceBridge | null>(() => {
    if (!room || localSlotIndex === null || room.phase !== 'racing') return null;
    return {
      localSlotIndex,
      getRemoteRoster: () =>
        (roomRef.current?.players ?? []).filter(
          (p) => p.slotIndex !== localSlotRef.current && p.connected
        ),
      sampleLocalState: (sample) => {
        const transport = transportRef.current;
        const activeRoom = roomRef.current;
        const slot = localSlotRef.current;
        if (!transport || !activeRoom || slot === null) return;
        if (transport.getStatus() !== 'connected') return;
        const nowMs = performance.now();
        const intervalMs = 1000 / (activeRoom.config.syncHz || 15);
        if (nowMs - lastStateSendMsRef.current < intervalMs) return;
        lastStateSendMsRef.current = nowMs;

        const packet: LanCarStatePacket = {
          slot,
          x: Math.round(sample.x * 100) / 100,
          y: Math.round(sample.y * 100) / 100,
          z: Math.round(sample.z * 100) / 100,
          yaw: Math.round(sample.yaw * 1000) / 1000,
          speed: Math.round(sample.speed * 100) / 100,
          gear: Math.max(1, Math.min(8, Math.round(sample.gear))),
          compound: sample.compound,
          t: Math.round(nowMs),
        };
        transport.send({ type: 'car:state', state: packet });
      },
      sampleRemoteState: (slotIndex: number, nowMs: number) =>
        interpolatorRef.current.sample(slotIndex, nowMs),
    };
  }, [room?.code, room?.phase, localSlotIndex]);

  return {
    status,
    statusDetail,
    errorMessage,
    noticeMessage,
    room,
    playerId,
    localSlotIndex,
    pingMs,
    serverInfo,
    isHost,
    connectedUrl,
    createRoom,
    joinRoom,
    leaveRoom,
    setReady,
    setCompound,
    updateConfig,
    startRace,
    clearError,
    refreshServerInfo,
    raceBridge,
  };
}
