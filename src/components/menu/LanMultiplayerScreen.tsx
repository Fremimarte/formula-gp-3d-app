import {
  AlertCircle,
  ArrowLeft,
  Check,
  Copy,
  Crown,
  LogOut,
  Play,
  RefreshCw,
  ShieldCheck,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useState } from 'react';
import { CIRCUIT_COUNTRY_CODE } from '../../data/countries';
import { OFFICIAL_CIRCUIT_ORDER } from '../../data/season';
import { DEFAULT_TEAMS } from '../../data/teams';
import { getTireCompound, TIRE_COMPOUNDS } from '../../data/tires';
import { TranslationDict } from '../../i18n/translations';
import {
  LAN_DEFAULT_SYNC_HZ,
  LAN_TEAM_SLOT_ORDER,
  LanRoomConfig,
  LanSyncRateHz,
  MAX_LAN_PLAYERS,
  normalizeRoomCode,
} from '../../multiplayer/protocol';
import { LanSessionController } from '../../multiplayer/useLanSession';
import {
  CircuitId,
  GameSettings,
  LapCount,
  TireCompoundId,
  WeatherMode,
} from '../../types/game';
import { CountryFlag } from '../CountryFlag';
import { getTireCompoundLabel, TireBadgeIcon } from '../TireBadgeIcon';

const LAP_OPTIONS: LapCount[] = [1, 3, 5, 10, 15, 20, 25];
const SYNC_RATE_OPTIONS: LanSyncRateHz[] = [10, 15, 20];

interface LanMultiplayerScreenProps {
  lan: LanSessionController;
  settings: GameSettings;
  totalLaps: LapCount;
  t: TranslationDict;
  onBack: () => void;
}

function getTeamByLiveryId(liveryId: string) {
  return DEFAULT_TEAMS.find((team) => team.id === liveryId) ?? DEFAULT_TEAMS[0];
}

export function LanMultiplayerScreen({
  lan,
  settings,
  totalLaps,
  t,
  onBack,
}: LanMultiplayerScreenProps) {
  const [entryMode, setEntryMode] = useState<'host' | 'join'>('host');
  const [hostAddress, setHostAddress] = useState('');
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [hostCircuit, setHostCircuit] = useState<CircuitId>(settings.circuitId);
  const [hostLaps, setHostLaps] = useState<LapCount>(totalLaps);
  const [hostWeather, setHostWeather] = useState<WeatherMode>(settings.weatherMode);
  const [hostSyncHz, setHostSyncHz] = useState<LanSyncRateHz>(LAN_DEFAULT_SYNC_HZ);
  const [copiedCode, setCopiedCode] = useState(false);

  const activeRoom = lan.room;
  const localMember = activeRoom?.players.find((p) => p.playerId === lan.playerId) ?? null;
  const isBusy = lan.status === 'connecting' || lan.status === 'reconnecting';
  const primaryLanIp = lan.serverInfo?.localAddresses[0] ?? '';

  const handleCopyCode = (value: string) => {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 1500);
  };

  const handleHostCreate = () => {
    const config: LanRoomConfig = {
      circuitId: hostCircuit,
      totalLaps: hostLaps,
      weatherMode: hostWeather,
      syncHz: hostSyncHz,
    };
    lan.createRoom(config, hostAddress);
  };

  const handleJoin = () => {
    lan.joinRoom(roomCodeInput, hostAddress);
  };

  return (
    <div className="fixed inset-0 z-30 flex flex-col bg-[#0e1522] text-white">
      {/* Header */}
      <header className="flex items-center justify-between gap-3 px-3 py-2 sm:px-6 sm:py-2.5 bg-[#141e2f] border-b border-white/12 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1e2c44] hover:bg-[#273957] border border-white/15 font-display text-xs font-bold tracking-wider text-white transition-colors shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t.backBtn}</span>
          </button>
          <div className="flex items-center gap-2 min-w-0">
            <Wifi className="w-4 h-4 text-sky-400 shrink-0" />
            <h1 className="font-display text-sm sm:text-lg font-bold tracking-wider uppercase truncate">
              {t.menuLan}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {activeRoom ? (
            <>
              <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#101827] border border-white/12 text-[11px] font-display font-bold tabular-nums text-sky-300">
                <Users className="w-3.5 h-3.5" />
                {activeRoom.players.length}/{MAX_LAN_PLAYERS}
              </span>
              {lan.pingMs !== null && (
                <span className="px-2 py-1 rounded-md bg-[#101827] border border-white/12 text-[10px] font-display font-bold tabular-nums text-emerald-300">
                  {lan.pingMs} ms
                </span>
              )}
              <button
                type="button"
                onClick={lan.leaveRoom}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600/20 hover:bg-red-600/35 border border-red-400/40 font-display text-xs font-bold text-red-200 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">SALIR</span>
              </button>
            </>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#101827] border border-white/12 text-[10px] sm:text-[11px] font-display font-bold text-white/70">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              Wi-Fi / LAN · Máx. {MAX_LAN_PLAYERS}
            </span>
          )}
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 min-h-0 overflow-y-auto modal-scroll p-2.5 sm:p-4">
        <div className="max-w-7xl mx-auto flex flex-col gap-2.5 sm:gap-3 h-full">
          {/* Notice / Error Banners */}
          {lan.errorMessage && (
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-red-600/20 border border-red-400/50 text-xs text-red-100 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <AlertCircle className="w-4 h-4 text-red-300 shrink-0" />
                <span className="truncate">{lan.errorMessage}</span>
              </div>
              <button
                type="button"
                onClick={lan.clearError}
                className="text-[10px] font-display font-bold uppercase text-red-200 hover:text-white shrink-0"
              >
                OK
              </button>
            </div>
          )}

          {lan.noticeMessage && (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-sky-600/20 border border-sky-400/40 text-xs text-sky-100 shrink-0">
              <Wifi className="w-3.5 h-3.5 text-sky-300 shrink-0" />
              <span className="truncate">{lan.noticeMessage}</span>
            </div>
          )}

          {lan.status === 'reconnecting' && (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-amber-600/20 border border-amber-400/45 text-xs text-amber-100 shrink-0">
              <RefreshCw className="w-3.5 h-3.5 text-amber-300 animate-spin shrink-0" />
              <span>
                Reconectando a la sala LAN {lan.statusDetail ? `(${lan.statusDetail})` : ''}...
              </span>
            </div>
          )}

          {/* ==================== ENTRY VIEW (HOST / JOIN) ==================== */}
          {!activeRoom && (
            <div className="grid grid-cols-1 min-[640px]:grid-cols-12 gap-3 flex-1 min-h-0">
              {/* Left Column: Mode Switch + Form */}
              <div className="min-[640px]:col-span-7 p-3 sm:p-4 rounded-xl bg-[#152032] border border-white/12 flex flex-col gap-3">
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-[#0f1726] border border-white/10">
                  <button
                    type="button"
                    onClick={() => setEntryMode('host')}
                    className={`py-2 rounded-md font-display text-xs font-bold tracking-wider uppercase transition-colors ${
                      entryMode === 'host'
                        ? 'bg-red-600 text-white shadow'
                        : 'text-white/65 hover:text-white'
                    }`}
                  >
                    Crear Sala (Host)
                  </button>
                  <button
                    type="button"
                    onClick={() => setEntryMode('join')}
                    className={`py-2 rounded-md font-display text-xs font-bold tracking-wider uppercase transition-colors ${
                      entryMode === 'join'
                        ? 'bg-sky-600 text-white shadow'
                        : 'text-white/65 hover:text-white'
                    }`}
                  >
                    Unirse por IP / Código
                  </button>
                </div>

                {entryMode === 'host' ? (
                  <div className="flex flex-col gap-2.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <label className="flex flex-col gap-1">
                        <span className="text-[10px] font-display font-bold uppercase tracking-wider text-white/65">
                          Circuito
                        </span>
                        <select
                          value={hostCircuit}
                          onChange={(e) => setHostCircuit(e.target.value as CircuitId)}
                          className="px-2.5 py-2 rounded-lg bg-[#0f1726] border border-white/15 text-xs font-display font-bold text-white focus:outline-none focus:border-red-400"
                        >
                          {OFFICIAL_CIRCUIT_ORDER.map((cid, idx) => (
                            <option key={cid} value={cid}>
                              {String(idx + 1).padStart(2, '0')} · {t.circuits[cid]?.name ?? cid}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="flex flex-col gap-1">
                        <span className="text-[10px] font-display font-bold uppercase tracking-wider text-white/65">
                          {t.lapsLabel}
                        </span>
                        <select
                          value={hostLaps}
                          onChange={(e) => setHostLaps(Number(e.target.value) as LapCount)}
                          className="px-2.5 py-2 rounded-lg bg-[#0f1726] border border-white/15 text-xs font-display font-bold text-white focus:outline-none focus:border-red-400"
                        >
                          {LAP_OPTIONS.map((lap) => (
                            <option key={lap} value={lap}>
                              {lap} {t.lapsShort}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="flex flex-col gap-1">
                        <span className="text-[10px] font-display font-bold uppercase tracking-wider text-white/65">
                          {t.weatherModeLabel}
                        </span>
                        <div className="grid grid-cols-3 gap-1">
                          {(['dry', 'rain', 'dynamic'] as WeatherMode[]).map((w) => (
                            <button
                              key={w}
                              type="button"
                              onClick={() => setHostWeather(w)}
                              className={`py-1.5 rounded-md border text-[10px] font-display font-bold uppercase transition-colors ${
                                hostWeather === w
                                  ? 'bg-white text-slate-900 border-white'
                                  : 'bg-[#0f1726] text-white/70 border-white/10 hover:bg-white/10'
                              }`}
                            >
                              {w === 'dry' ? 'Seco' : w === 'rain' ? 'Lluvia' : 'Din.'}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex flex-col gap-1">
                        <span className="text-[10px] font-display font-bold uppercase tracking-wider text-white/65">
                          Frecuencia Sync
                        </span>
                        <div className="grid grid-cols-3 gap-1">
                          {SYNC_RATE_OPTIONS.map((hz) => (
                            <button
                              key={hz}
                              type="button"
                              onClick={() => setHostSyncHz(hz)}
                              className={`py-1.5 rounded-md border text-[10px] font-display font-bold tabular-nums transition-colors ${
                                hostSyncHz === hz
                                  ? 'bg-sky-500 text-white border-sky-300'
                                  : 'bg-[#0f1726] text-white/70 border-white/10 hover:bg-white/10'
                              }`}
                            >
                              {hz} Hz
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="p-2.5 rounded-lg bg-[#0f1726] border border-white/10 flex items-center justify-between gap-2 text-[11px]">
                      <div className="min-w-0">
                        <div className="text-[10px] font-display uppercase text-white/55">
                          IP Local Detectada (mismo Wi-Fi / LAN)
                        </div>
                        <div className="font-display font-bold text-sky-300 tabular-nums truncate">
                          {primaryLanIp
                            ? `${primaryLanIp}:${lan.serverInfo?.port ?? 3000}`
                            : window.location.host}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyCode(
                            primaryLanIp
                              ? `${primaryLanIp}:${lan.serverInfo?.port ?? 3000}`
                              : window.location.host
                          )
                        }
                        className="px-2.5 py-1.5 rounded-md bg-white/10 hover:bg-white/20 text-[10px] font-display font-bold flex items-center gap-1 shrink-0"
                      >
                        {copiedCode ? <Check className="w-3 h-3 text-emerald-300" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedCode ? 'OK' : 'COPIAR'}</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={handleHostCreate}
                      className="mt-1 flex items-center justify-center gap-2 py-2.5 rounded-lg bg-gradient-to-r from-[#ff4500] to-[#ff6a00] hover:brightness-110 disabled:opacity-50 font-display text-sm font-bold italic tracking-wider text-white shadow-lg transition-all"
                    >
                      <Wifi className="w-4 h-4" />
                      <span>{isBusy ? 'CONECTANDO...' : 'CREAR SALA LAN'}</span>
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2.5">
                    <label className="flex flex-col gap-1">
                      <span className="text-[10px] font-display font-bold uppercase tracking-wider text-white/65">
                        IP local o servidor LAN (opcional en esta misma red)
                      </span>
                      <input
                        type="text"
                        value={hostAddress}
                        onChange={(e) => setHostAddress(e.target.value)}
                        placeholder={`Ej: ${primaryLanIp || '192.168.1.42'}:3000`}
                        className="px-3 py-2 rounded-lg bg-[#0f1726] border border-white/15 text-xs font-display font-bold text-white placeholder:text-white/30 focus:outline-none focus:border-sky-400"
                      />
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="text-[10px] font-display font-bold uppercase tracking-wider text-white/65">
                        Código de sala local (6 caracteres)
                      </span>
                      <input
                        type="text"
                        maxLength={6}
                        value={roomCodeInput}
                        onChange={(e) => setRoomCodeInput(normalizeRoomCode(e.target.value))}
                        placeholder="EJ: A7K2M9"
                        className="px-3 py-2.5 rounded-lg bg-[#0f1726] border border-white/15 text-base font-display font-bold tracking-[0.25em] uppercase text-center text-sky-300 placeholder:text-white/25 focus:outline-none focus:border-sky-400"
                      />
                    </label>

                    <p className="text-[11px] text-white/55 leading-snug">
                      Si dejas el campo IP vacío, se conectará directamente al servidor local actual
                      (`{window.location.host}`). No usa servidores externos de pago ni Bluetooth.
                    </p>

                    <button
                      type="button"
                      disabled={isBusy || roomCodeInput.length < 4}
                      onClick={handleJoin}
                      className="mt-1 flex items-center justify-center gap-2 py-2.5 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-45 font-display text-sm font-bold italic tracking-wider text-white shadow-lg transition-all"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>{isBusy ? 'UNIENDO...' : 'UNIRSE A LA SALA'}</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Right Column: Fixed 10-Slot Factory Livery Map */}
              <div className="min-[640px]:col-span-5 p-3 sm:p-4 rounded-xl bg-[#152032] border border-white/12 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-display font-bold uppercase tracking-wider text-white/80">
                    Escuderías por Slot (1–{MAX_LAN_PLAYERS})
                  </span>
                  <span className="text-[10px] font-display text-emerald-300 uppercase">
                    Solo ID livery
                  </span>
                </div>
                <p className="text-[10px] text-white/55 leading-snug">
                  Cada slot recibe automáticamente la livery de fábrica ya integrada. Al unirse
                  solo se sincroniza el identificador corto de equipo (no el JSON por frame).
                </p>
                <div className="grid grid-cols-2 gap-1.5 mt-0.5">
                  {LAN_TEAM_SLOT_ORDER.map((liveryId, idx) => {
                    const team = getTeamByLiveryId(liveryId);
                    return (
                      <div
                        key={liveryId}
                        className="flex items-center gap-2 px-2 py-1.5 rounded-lg bg-[#0f1726] border border-white/10 min-w-0"
                      >
                        <span className="text-[10px] font-display font-bold text-white/45 tabular-nums w-4 shrink-0">
                          P{idx + 1}
                        </span>
                        <span
                          className="w-2.5 h-5 rounded-sm shrink-0 border border-white/15"
                          style={{ backgroundColor: team.primaryColor }}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-[10px] font-display font-bold text-white truncate">
                            {team.name}
                          </div>
                          <div className="text-[9px] text-white/45 font-mono truncate">
                            id: {liveryId}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ==================== ACTIVE ROOM LOBBY (MAX 10 SLOTS) ==================== */}
          {activeRoom && (
            <div className="grid grid-cols-1 min-[640px]:grid-cols-12 gap-3 flex-1 min-h-0">
              {/* Left: 10 Player Slots */}
              <div className="min-[640px]:col-span-8 p-3 rounded-xl bg-[#152032] border border-white/12 flex flex-col gap-2 min-h-0">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-display font-bold uppercase tracking-wider text-white/80">
                      Sala LAN:
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyCode(activeRoom.code)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#0f1726] hover:bg-white/10 border border-sky-400/40 font-display text-sm font-black tracking-[0.2em] text-sky-300"
                    >
                      <span>{activeRoom.code}</span>
                      {copiedCode ? (
                        <Check className="w-3.5 h-3.5 text-emerald-300" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 text-white/60" />
                      )}
                    </button>
                  </div>
                  <span className="text-[10px] font-display font-bold uppercase text-white/60 tabular-nums">
                    {activeRoom.players.length >= MAX_LAN_PLAYERS
                      ? 'SALA LLENA (10/10)'
                      : `${MAX_LAN_PLAYERS - activeRoom.players.length} cupos libres`}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 flex-1 min-h-0 overflow-y-auto modal-scroll pr-0.5 content-start">
                  {LAN_TEAM_SLOT_ORDER.map((defaultLiveryId, slotIdx) => {
                    const occupant = activeRoom.players.find((p) => p.slotIndex === slotIdx);
                    const team = getTeamByLiveryId(occupant?.liveryId ?? defaultLiveryId);
                    const isSelf = occupant?.playerId === lan.playerId;

                    if (!occupant) {
                      return (
                        <div
                          key={slotIdx}
                          className="flex items-center gap-2 px-2.5 py-2 rounded-lg bg-[#0d1421]/70 border border-dashed border-white/12 text-white/35"
                        >
                          <span className="font-display text-[11px] font-bold w-6 tabular-nums">
                            P{slotIdx + 1}
                          </span>
                          <span
                            className="w-2 h-6 rounded-sm opacity-35 shrink-0"
                            style={{ backgroundColor: team.primaryColor }}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-[11px] font-display font-semibold truncate">
                              Libre · {team.name}
                            </div>
                            <div className="text-[9px] font-mono">liveryId: {defaultLiveryId}</div>
                          </div>
                        </div>
                      );
                    }

                    const cmp = getTireCompound(occupant.compound);
                    return (
                      <div
                        key={slotIdx}
                        className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border transition-colors ${
                          isSelf
                            ? 'bg-[#1f2e47] border-sky-400/60'
                            : 'bg-[#101827] border-white/15'
                        } ${!occupant.connected ? 'opacity-60' : ''}`}
                      >
                        <span className="font-display text-[11px] font-bold text-white/70 w-6 tabular-nums shrink-0">
                          P{slotIdx + 1}
                        </span>
                        <span
                          className="w-2 h-7 rounded-sm shrink-0 border border-white/20"
                          style={{ backgroundColor: team.primaryColor }}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <CountryFlag code={occupant.flagCode} size="xs" />
                            <span className="font-display text-xs font-bold text-white truncate">
                              {occupant.name}
                            </span>
                            {occupant.isHost && (
                              <Crown className="w-3 h-3 text-amber-400 shrink-0" />
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 text-[9.5px] text-white/55 truncate mt-0.5">
                            <span className="truncate">{team.name}</span>
                            <span>·</span>
                            <span className="font-mono text-sky-300/80">{occupant.liveryId}</span>
                            <span>·</span>
                            <span
                              className="font-display font-bold uppercase"
                              style={{ color: cmp.color }}
                            >
                              {cmp.code}
                            </span>
                          </div>
                        </div>
                        <div className="shrink-0">
                          {!occupant.connected ? (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-[9px] font-display font-bold text-amber-200">
                              <WifiOff className="w-2.5 h-2.5" />
                              RECON
                            </span>
                          ) : occupant.ready ? (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-[9px] font-display font-bold text-emerald-200">
                              LISTO
                            </span>
                          ) : (
                            <span className="px-1.5 py-0.5 rounded bg-white/10 text-[9px] font-display font-bold text-white/55">
                              ESPERA
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Right: Room Config + Compound + Ready/Start */}
              <div className="min-[640px]:col-span-4 p-3 rounded-xl bg-[#152032] border border-white/12 flex flex-col gap-2.5 justify-between">
                <div className="flex flex-col gap-2.5">
                  <div className="p-2.5 rounded-lg bg-[#0f1726] border border-white/10 flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-[10px] font-display font-bold uppercase text-white/60">
                      <span>Circuito</span>
                      <span className="text-sky-300">{activeRoom.config.syncHz} Hz</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <CountryFlag code={CIRCUIT_COUNTRY_CODE[activeRoom.config.circuitId]} size="xs" />
                      <span className="font-display text-sm font-bold text-white truncate">
                        {t.circuits[activeRoom.config.circuitId]?.name ?? activeRoom.config.circuitId}
                      </span>
                    </div>
                    <div className="text-[10px] text-white/60 font-display uppercase">
                      {activeRoom.config.totalLaps} {t.lapsShort} ·{' '}
                      {activeRoom.config.weatherMode === 'dry'
                        ? 'Seco'
                        : activeRoom.config.weatherMode === 'rain'
                          ? 'Lluvia'
                          : 'Clima dinámico'}
                    </div>
                  </div>

                  {lan.isHost && (
                    <div className="flex flex-col gap-1.5">
                      <select
                        value={activeRoom.config.circuitId}
                        onChange={(e) =>
                          lan.updateConfig({ circuitId: e.target.value as CircuitId })
                        }
                        className="px-2.5 py-1.5 rounded-lg bg-[#0f1726] border border-white/15 text-[11px] font-display font-bold text-white"
                      >
                        {OFFICIAL_CIRCUIT_ORDER.map((cid, idx) => (
                          <option key={cid} value={cid}>
                            {String(idx + 1).padStart(2, '0')} · {t.circuits[cid]?.name ?? cid}
                          </option>
                        ))}
                      </select>
                      <div className="grid grid-cols-2 gap-1.5">
                        <select
                          value={activeRoom.config.totalLaps}
                          onChange={(e) =>
                            lan.updateConfig({ totalLaps: Number(e.target.value) as LapCount })
                          }
                          className="px-2 py-1.5 rounded-lg bg-[#0f1726] border border-white/15 text-[11px] font-display font-bold text-white"
                        >
                          {LAP_OPTIONS.map((lap) => (
                            <option key={lap} value={lap}>
                              {lap} {t.lapsShort}
                            </option>
                          ))}
                        </select>
                        <select
                          value={activeRoom.config.syncHz}
                          onChange={(e) =>
                            lan.updateConfig({ syncHz: Number(e.target.value) as LanSyncRateHz })
                          }
                          className="px-2 py-1.5 rounded-lg bg-[#0f1726] border border-white/15 text-[11px] font-display font-bold text-sky-300"
                        >
                          {SYNC_RATE_OPTIONS.map((hz) => (
                            <option key={hz} value={hz}>
                              Sync {hz} Hz
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}

                  {/* Local Tire Compound Picker */}
                  <div className="flex flex-col gap-1.5">
                    <span className="text-[10px] font-display font-bold uppercase tracking-wider text-white/65">
                      {t.startingTireLabel}
                    </span>
                    <div className="grid grid-cols-5 gap-1">
                      {TIRE_COMPOUNDS.map((cmp) => {
                        const selected = (localMember?.compound ?? settings.tireCompound) === cmp.id;
                        return (
                          <button
                            key={cmp.id}
                            type="button"
                            title={getTireCompoundLabel(cmp.id as TireCompoundId, t)}
                            onClick={() => lan.setCompound(cmp.id as TireCompoundId)}
                            className={`flex flex-col items-center gap-0.5 py-1.5 rounded-lg border transition-colors ${
                              selected
                                ? 'bg-white/15 border-white text-white'
                                : 'bg-[#0f1726] border-white/10 text-white/60 hover:bg-white/10'
                            }`}
                          >
                            <TireBadgeIcon compound={cmp} size={20} />
                            <span className="text-[9px] font-display font-bold">{cmp.code}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-2 pt-2 border-t border-white/10">
                  {!lan.isHost && (
                    <button
                      type="button"
                      onClick={() => lan.setReady(!(localMember?.ready ?? false))}
                      className={`py-2 rounded-lg border font-display text-xs font-bold uppercase tracking-wider transition-colors ${
                        localMember?.ready
                          ? 'bg-emerald-600 border-emerald-400 text-white'
                          : 'bg-[#101827] border-white/20 text-white/85 hover:bg-white/10'
                      }`}
                    >
                      {localMember?.ready ? 'LISTO ✓' : 'MARCAR LISTO'}
                    </button>
                  )}

                  {lan.isHost && (
                    <button
                      type="button"
                      onClick={lan.startRace}
                      className="flex items-center justify-center gap-2 py-2.5 rounded-lg bg-gradient-to-r from-[#ff4500] to-[#ff6a00] hover:brightness-110 font-display text-sm font-bold italic tracking-wider text-white shadow-lg transition-all"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>INICIAR CARRERA LAN</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
