import { ArrowLeft, CalendarRange, Check, Play, RotateCcw, Trophy } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { CIRCUIT_COUNTRY_CODE } from '../../data/countries';
import { getAvailableRdCount } from '../../data/rdUpgrades';
import {
  buildDriverLeaderboard,
  buildTeamLeaderboard,
  getChampionshipTargetCount,
  OFFICIAL_CIRCUIT_ORDER,
} from '../../data/season';
import { TranslationDict } from '../../i18n/translations';
import {
  ChampionshipFormat,
  ChampionshipState,
  CircuitId,
  LanguageCode,
  LapCount,
  TeamConfig,
  WeatherMode,
} from '../../types/game';
import { CountryFlag } from '../CountryFlag';
import { CircuitOutlineSvg } from './CircuitOutlineSvg';
import { CircuitPreviewWindow } from './CircuitPreviewWindow';
import { RdDevelopmentPanel } from './RdDevelopmentPanel';

const LAP_OPTIONS: LapCount[] = [1, 3, 5, 10, 15, 20, 25];

interface ChampionshipScreenProps {
  championship: ChampionshipState;
  teams: TeamConfig[];
  selectedTeamIndex: number;
  selectedDriverIndex: 0 | 1;
  language?: LanguageCode;
  t: TranslationDict;
  onBack: () => void;
  isLaunching?: boolean;
  onChangeFormat: (format: ChampionshipFormat) => void;
  onToggleTrack: (circuitId: CircuitId) => void;
  onFillOfficialTracks: () => void;
  onClearTracks: () => void;
  onUpdateChampSettings: (partial: Partial<Pick<ChampionshipState, 'laps' | 'weatherMode'>>) => void;
  onStartChampionship: () => void;
  onResetChampionship: () => void;
  onRunNextRace: () => void;
  onInstallRdPackage: (packageId: string) => void;
  onDismissRdPackage: (packageId: string) => void;
  onPrefetchTrack?: (circuitId: CircuitId) => void;
}

export function ChampionshipScreen({
  championship,
  teams,
  selectedTeamIndex,
  selectedDriverIndex,
  t,
  onBack,
  isLaunching = false,
  onChangeFormat,
  onToggleTrack,
  onFillOfficialTracks,
  onClearTracks,
  onUpdateChampSettings,
  onStartChampionship,
  onResetChampionship,
  onRunNextRace,
  onInstallRdPackage,
  onDismissRdPackage,
  onPrefetchTrack,
}: ChampionshipScreenProps) {
  const [subTab, setSubTab] = useState<'calendar' | 'rd' | 'drivers' | 'teams'>('calendar');
  const activeTeam = teams[selectedTeamIndex] || teams[0];
  const activeDriver = activeTeam.drivers[selectedDriverIndex];
  const availableRdCount = getAvailableRdCount(championship.rdState);

  const targetCount = getChampionshipTargetCount(championship.format);
  const calendar =
    championship.format === '100'
      ? OFFICIAL_CIRCUIT_ORDER
      : championship.selectedCircuits;
  const canStart = calendar.length === targetCount;
  const isCompleted =
    championship.started && championship.currentRound >= calendar.length;
  const nextCircuitId =
    calendar[Math.min(championship.currentRound, Math.max(0, calendar.length - 1))] ||
    'melbourne';
  const nextCircuitInfo = t.circuits[nextCircuitId];
  const [previewCircuitId, setPreviewCircuitId] = useState<CircuitId>(nextCircuitId);

  useEffect(() => {
    setPreviewCircuitId(nextCircuitId);
  }, [nextCircuitId]);

  const previewCircuitInfo = t.circuits[previewCircuitId] || nextCircuitInfo;

  useEffect(() => {
    if (!isCompleted && nextCircuitId) {
      onPrefetchTrack?.(nextCircuitId);
    }
  }, [isCompleted, nextCircuitId, onPrefetchTrack]);

  const driverLeaderboard = useMemo(
    () => buildDriverLeaderboard(teams, championship.driverPoints, activeDriver.id),
    [teams, championship.driverPoints, activeDriver.id]
  );

  const teamLeaderboard = useMemo(
    () => buildTeamLeaderboard(teams, championship.teamPoints, activeTeam.id),
    [teams, championship.teamPoints, activeTeam.id]
  );

  const formatOptions: Array<{
    id: ChampionshipFormat;
    label: string;
    desc: string;
  }> = [
    { id: '25', label: t.champ25Label, desc: t.champ25Desc },
    { id: '50', label: t.champ50Label, desc: t.champ50Desc },
    { id: '100', label: t.champ100Label, desc: t.champ100Desc },
  ];

  const activeFormatInfo =
    formatOptions.find((f) => f.id === championship.format) || formatOptions[0];

  return (
    <div className="fixed inset-0 z-30 flex flex-col bg-[#0e1522] text-white">
      {/* Compact Dedicated Header with Clear VOLVER Button */}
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
            <CalendarRange className="w-4 h-4 text-red-400 shrink-0" />
            <h1 className="font-display text-sm sm:text-lg font-bold tracking-wider uppercase truncate">
              {t.championshipTitle}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {championship.started && (
            <button
              type="button"
              onClick={onResetChampionship}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/8 hover:bg-white/15 border border-white/12 text-xs font-semibold text-white/85 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.champNewBtn}</span>
            </button>
          )}
          <button
            type="button"
            disabled={isLaunching || (championship.started ? isCompleted : !canStart)}
            onClick={championship.started ? onRunNextRace : onStartChampionship}
            className={`flex items-center gap-1.5 px-4 py-1.5 rounded-lg font-display text-xs sm:text-sm font-bold italic tracking-wider transition-all ${
              !isLaunching && (championship.started ? !isCompleted : canStart)
                ? 'bg-gradient-to-r from-[#ff4500] to-[#ff6a00] hover:brightness-110 text-white shadow-lg'
                : isLaunching
                  ? 'bg-gradient-to-r from-[#ff4500] to-[#ff6a00] opacity-60 text-white cursor-wait'
                  : 'bg-white/10 text-white/35 cursor-not-allowed'
            }`}
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>
              {championship.started
                ? `${t.startQualifyingBtn} · ${Math.min(championship.currentRound + 1, calendar.length)}`
                : t.champStartBtn}
            </span>
          </button>
        </div>
      </header>

      {/* Horizontal Landscape Split Workspace */}
      <div className="flex-1 min-h-0 p-2.5 sm:p-4">
        {!championship.started ? (
          <div className="max-w-7xl mx-auto h-full grid grid-cols-1 min-[520px]:grid-cols-12 gap-2.5 sm:gap-4">
            {/* Left Column: Horizontal Format Cards (25%, 50%, 100%) + Laps + Weather */}
            <div className="min-[520px]:col-span-5 flex flex-col gap-2 min-h-0 overflow-y-auto modal-scroll pr-0.5">
              <div className="p-2.5 sm:p-3 rounded-xl bg-[#152032] border border-white/12 flex flex-col gap-2 shrink-0">
                <span className="text-[10px] font-display font-bold uppercase tracking-wider text-white/65">
                  {t.championshipFormatLabel}
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {formatOptions.map((opt) => {
                    const active = championship.format === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onChangeFormat(opt.id)}
                        className={`min-h-[42px] px-2 py-1.5 rounded-lg border text-center transition-colors ${
                          active
                            ? 'bg-red-600 border-red-400 text-white shadow'
                            : 'bg-[#0f1726] border-white/10 text-white/80 hover:bg-white/10'
                        }`}
                      >
                        <div className="font-display text-xs font-bold leading-tight truncate">
                          {opt.label}
                        </div>
                      </button>
                    );
                  })}
                </div>
                <div className="text-[11px] text-white/65 leading-snug">
                  {activeFormatInfo.desc}
                </div>
              </div>

              <div className="p-2.5 sm:p-3 rounded-xl bg-[#152032] border border-white/12 flex flex-col gap-2 shrink-0">
                <div className="flex flex-col gap-1">
                  <span className="text-[10px] font-semibold text-white/60 uppercase tracking-wider">
                    {t.lapsLabel}
                  </span>
                  <div className="grid grid-cols-7 gap-1">
                    {LAP_OPTIONS.map((laps) => {
                      const active = championship.laps === laps;
                      return (
                        <button
                          key={laps}
                          type="button"
                          onClick={() => onUpdateChampSettings({ laps })}
                          className={`min-h-[34px] py-1 rounded-md text-xs font-display font-bold tabular-nums border transition-colors ${
                            active
                              ? 'bg-red-600 border-red-400 text-white'
                              : 'bg-[#0f1726] border-white/10 text-white/75 hover:bg-white/10'
                          }`}
                        >
                          {laps}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-col gap-1">
                  <span className="text-[10px] font-semibold text-white/60 uppercase tracking-wider">
                    {t.weatherModeLabel}
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {([
                      { id: 'dry', label: t.weatherDry },
                      { id: 'rain', label: t.weatherRain },
                      { id: 'dynamic', label: t.weatherDynamic },
                    ] as Array<{ id: WeatherMode; label: string }>).map((opt) => {
                      const active = championship.weatherMode === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onUpdateChampSettings({ weatherMode: opt.id })}
                          className={`min-h-[34px] py-1 px-2 rounded-md text-xs font-semibold border transition-colors truncate ${
                            active
                              ? 'bg-red-600 border-red-400 text-white'
                              : 'bg-[#0f1726] border-white/10 text-white/75 hover:bg-white/10'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Interactive 24-Track Multi-Column Grid */}
            <div className="min-[520px]:col-span-7 p-2.5 sm:p-3.5 rounded-xl bg-[#152032] border border-white/12 flex flex-col gap-2 min-h-0">
              <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
                <div className="text-[11px] font-display font-bold uppercase tracking-wider text-white/70">
                  {t.champSelectTracksLabel}:{' '}
                  <span className="text-white tabular-nums">
                    {calendar.length} / {targetCount}
                  </span>
                </div>
                {championship.format !== '100' && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={onFillOfficialTracks}
                      className="px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/15 text-[11px] font-semibold text-white"
                    >
                      {t.champFillOfficial}
                    </button>
                    <button
                      type="button"
                      onClick={onClearTracks}
                      className="px-2.5 py-1 rounded-md bg-white/5 hover:bg-white/15 text-[11px] font-semibold text-white/75"
                    >
                      {t.champClearTracks}
                    </button>
                  </div>
                )}
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto modal-scroll grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-1.5 pr-1 content-start">
                {OFFICIAL_CIRCUIT_ORDER.map((cid, idx) => {
                  const selectedIdx = calendar.indexOf(cid);
                  const selected = selectedIdx !== -1;
                  const info = t.circuits[cid];
                  const locked = championship.format === '100';
                  const disabled = locked || (!selected && calendar.length >= targetCount);

                  return (
                    <button
                      key={cid}
                      type="button"
                      disabled={disabled && !selected}
                      onClick={() => !locked && onToggleTrack(cid)}
                      className={`flex flex-col gap-0.5 px-2 py-1.5 rounded-lg border text-left transition-colors ${
                        selected
                          ? 'bg-red-600/22 border-red-400 text-white'
                          : disabled
                            ? 'bg-[#0f1623] border-white/5 text-white/35 cursor-not-allowed'
                            : 'bg-[#101929] border-white/10 text-white/80 hover:bg-white/10'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 text-[10px] font-display font-bold">
                        <span className="text-white/55 tabular-nums">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        {selected && (
                          <span className="text-red-300 tabular-nums">#{selectedIdx + 1}</span>
                        )}
                      </div>
                      <div className="flex items-center gap-1 font-display text-[11px] font-bold">
                        <CountryFlag code={CIRCUIT_COUNTRY_CODE[cid]} size="xs" />
                        <span className="truncate">{info.country}</span>
                      </div>
                      <div className="text-[10px] text-white/60 truncate">{info.name}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="max-w-7xl mx-auto h-full grid grid-cols-1 min-[520px]:grid-cols-12 gap-2.5 sm:gap-4">
            {/* Active Championship Left Info */}
            <div className="min-[520px]:col-span-5 flex flex-col gap-2 min-h-0 overflow-y-auto modal-scroll pr-0.5">
              <div className="p-2.5 sm:p-3 rounded-xl bg-[#152032] border border-white/12 flex flex-col gap-2 shrink-0">
                <div className="flex items-center justify-between text-xs font-display font-bold">
                  <span className="text-white/75">
                    {championship.format}% · {calendar.length} GP
                  </span>
                  <span className="text-white tabular-nums">
                    {t.roundLabel} {Math.min(championship.currentRound + 1, calendar.length)} /{' '}
                    {calendar.length}
                  </span>
                </div>
                <div className="h-1.5 w-full rounded bg-black/40 overflow-hidden">
                  <div
                    className="h-full bg-red-600 transition-all"
                    style={{
                      width: `${(championship.currentRound / Math.max(1, calendar.length)) * 100}%`,
                    }}
                  />
                </div>
              </div>

              {!isCompleted ? (
                <>
                  <div className="p-2.5 sm:p-3 rounded-xl bg-[#152032] border border-white/12 flex items-center gap-3 shrink-0">
                    <CircuitOutlineSvg
                      circuitId={nextCircuitId}
                      className="w-14 h-14 sm:w-16 sm:h-16 shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-[10px] font-display font-bold uppercase tracking-wider text-red-400">
                        {t.nextGpLabel} · {String(championship.currentRound + 1).padStart(2, '0')}
                      </div>
                      <div className="flex items-center gap-1.5 font-display text-xs sm:text-sm font-bold text-white">
                        <CountryFlag code={CIRCUIT_COUNTRY_CODE[nextCircuitId]} size="xs" />
                        <span className="truncate">
                          {nextCircuitInfo.country} · {nextCircuitInfo.name}
                        </span>
                      </div>
                      <div className="text-[11px] text-white/65 truncate">{nextCircuitInfo.stats}</div>
                    </div>
                  </div>
                  <div className="p-2 sm:p-2.5 rounded-xl bg-[#152032] border border-white/12 shrink-0 flex flex-col gap-1.5">
                    <CircuitPreviewWindow
                      circuitId={previewCircuitId}
                      alt={previewCircuitInfo.name}
                      className="w-full"
                    />
                    {previewCircuitId !== nextCircuitId && (
                      <div className="flex items-center justify-between gap-2 px-0.5 text-[11px] text-white/75">
                        <div className="flex items-center gap-1.5 min-w-0 font-display font-bold truncate">
                          <CountryFlag code={CIRCUIT_COUNTRY_CODE[previewCircuitId]} size="xs" />
                          <span className="truncate">
                            {previewCircuitInfo.country} · {previewCircuitInfo.name}
                          </span>
                        </div>
                        <span className="text-[10px] text-white/55 truncate shrink-0">
                          {previewCircuitInfo.stats}
                        </span>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-400/40 flex items-center gap-3 shrink-0">
                  <Trophy className="w-5 h-5 text-amber-400 shrink-0" />
                  <div className="font-display text-xs sm:text-sm font-bold tracking-wider text-white">
                    {t.champCompletedTitle}
                  </div>
                </div>
              )}
            </div>

            {/* Active Championship Standings & Calendar */}
            <div className="min-[520px]:col-span-7 p-2.5 sm:p-3.5 rounded-xl bg-[#152032] border border-white/12 flex flex-col gap-2 min-h-0">
              <div className="grid grid-cols-4 gap-1 bg-[#0f1726] p-1 rounded-lg border border-white/10 shrink-0">
                {([
                  { id: 'calendar', label: t.calendarLabel },
                  { id: 'rd', label: t.rdTabLabel },
                  { id: 'drivers', label: t.standingsDriversLabel },
                  { id: 'teams', label: t.standingsTeamsLabel },
                ] as const).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSubTab(tab.id)}
                    className={`relative py-1 px-1 rounded-md text-[10px] sm:text-xs font-display font-bold tracking-wide transition-colors truncate ${
                      subTab === tab.id ? 'bg-white text-slate-900' : 'text-white/70 hover:text-white'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1 justify-center">
                      {tab.label}
                      {tab.id === 'rd' && availableRdCount > 0 && (
                        <span className="w-1.5 h-1.5 rounded-full bg-teal-400 shrink-0" />
                      )}
                    </span>
                  </button>
                ))}
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto modal-scroll pr-1 content-start">
                {subTab === 'rd' && (
                  <RdDevelopmentPanel
                    rdState={championship.rdState}
                    teamName={activeTeam.name}
                    teamColor={activeTeam.primaryColor}
                    seasonNumber={1}
                    currentRound={championship.currentRound}
                    totalRounds={calendar.length}
                    t={t}
                    onInstallPackage={onInstallRdPackage}
                    onDismissPackage={onDismissRdPackage}
                  />
                )}
                {subTab === 'calendar' && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                    {calendar.map((cid, idx) => {
                      const res = championship.results[idx];
                      const isNext = idx === championship.currentRound && !isCompleted;
                      const info = t.circuits[cid];
                      const isPreviewed = previewCircuitId === cid;
                      return (
                        <button
                          key={`${cid}-${idx}`}
                          type="button"
                          onClick={() => setPreviewCircuitId(cid)}
                          className={`flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-lg border text-left text-xs transition-colors cursor-pointer ${
                            isPreviewed
                              ? 'bg-red-600/25 border-red-400 text-white'
                              : isNext
                                ? 'bg-red-600/20 border-red-500/60 text-white hover:bg-red-600/30'
                                : res
                                  ? 'bg-[#1a263b] border-white/12 text-white/90 hover:bg-white/10'
                                  : 'bg-[#101827] border-white/8 text-white/65 hover:bg-white/10'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="font-display text-[10px] font-bold tabular-nums text-white/55 shrink-0">
                              {String(idx + 1).padStart(2, '0')}
                            </span>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1 font-semibold text-[11px]">
                                <CountryFlag code={CIRCUIT_COUNTRY_CODE[cid]} size="xs" />
                                <span className="truncate">{info.country}</span>
                              </div>
                              <div className="text-[10px] text-white/55 truncate">{info.name}</div>
                            </div>
                          </div>
                          {res ? (
                            <span className="font-display text-[10px] font-bold tabular-nums text-emerald-400 shrink-0">
                              P{res.playerPos}
                            </span>
                          ) : isNext ? (
                            <span className="font-display text-[10px] font-bold text-red-400 shrink-0">
                              NEXT
                            </span>
                          ) : (
                            <Check className="w-3 h-3 text-transparent shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}

                {subTab === 'drivers' && (
                  <div className="grid grid-cols-1 min-[520px]:grid-cols-2 gap-1.5">
                    {[
                      driverLeaderboard.slice(0, Math.ceil(driverLeaderboard.length / 2)),
                      driverLeaderboard.slice(Math.ceil(driverLeaderboard.length / 2)),
                    ].map((colRows, colIdx) => {
                      const colOffset = colIdx * Math.ceil(driverLeaderboard.length / 2);
                      return (
                        <div key={colIdx} className="flex flex-col gap-1.5">
                          {colRows.map((row, idx) => (
                            <div
                              key={row.id}
                              className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-xs ${
                                row.isPlayer
                                  ? 'bg-red-600/25 border-red-500/60 text-white font-bold'
                                  : 'bg-[#101827] border-white/8 text-white/85'
                              }`}
                            >
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="font-display font-bold tabular-nums w-5 text-white/60 shrink-0">
                                  {colOffset + idx + 1}
                                </span>
                                <span
                                  className="w-2 h-3.5 rounded-sm shrink-0"
                                  style={{ backgroundColor: row.teamColor }}
                                />
                                <CountryFlag code={row.flagCode} size="xs" />
                                <span className="truncate">{row.name}</span>
                              </div>
                              <span className="font-display font-bold tabular-nums shrink-0">
                                {row.points} {t.ptsShort}
                              </span>
                            </div>
                          ))}
                        </div>
                      );
                    })}
                  </div>
                )}

                {subTab === 'teams' && (
                  <div className="grid grid-cols-1 min-[520px]:grid-cols-2 gap-1.5">
                    {[
                      teamLeaderboard.slice(0, Math.ceil(teamLeaderboard.length / 2)),
                      teamLeaderboard.slice(Math.ceil(teamLeaderboard.length / 2)),
                    ].map((colRows, colIdx) => {
                      const colOffset = colIdx * Math.ceil(teamLeaderboard.length / 2);
                      return (
                        <div key={colIdx} className="flex flex-col gap-1.5">
                          {colRows.map((row, idx) => (
                            <div
                              key={row.id}
                              className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border text-xs ${
                                row.isPlayer
                                  ? 'bg-red-600/25 border-red-500/60 text-white font-bold'
                                  : 'bg-[#101827] border-white/8 text-white/85'
                              }`}
                            >
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="font-display font-bold tabular-nums w-5 text-white/60 shrink-0">
                                  {colOffset + idx + 1}
                                </span>
                                <span
                                  className="w-2.5 h-4 rounded-sm shrink-0"
                                  style={{ backgroundColor: row.color }}
                                />
                                <CountryFlag code={row.flagCode} size="xs" />
                                <span className="truncate">{row.name}</span>
                              </div>
                              <span className="font-display font-bold tabular-nums shrink-0">
                                {row.points} {t.ptsShort}
                              </span>
                            </div>
                          ))}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
