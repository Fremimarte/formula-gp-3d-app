import { ArrowLeft, Flag, Play } from 'lucide-react';
import { useEffect } from 'react';
import { CIRCUIT_COUNTRY_CODE } from '../../data/countries';
import { OFFICIAL_CIRCUIT_ORDER } from '../../data/season';
import { getTireCompound, TIRE_COMPOUNDS } from '../../data/tires';
import { TranslationDict } from '../../i18n/translations';
import { CircuitId, GameSettings, LapCount, WeatherMode } from '../../types/game';
import { CountryFlag } from '../CountryFlag';
import { getTireCompoundLabel, TireBadgeIcon } from '../TireBadgeIcon';
import { CircuitOutlineSvg } from './CircuitOutlineSvg';
import { CircuitPreviewWindow } from './CircuitPreviewWindow';

const LAP_OPTIONS: LapCount[] = [1, 3, 5, 10, 15, 20, 25];

interface SimpleRaceScreenProps {
  settings: GameSettings;
  totalLaps: LapCount;
  t: TranslationDict;
  onBack: () => void;
  isLaunching?: boolean;
  onUpdateSettings: (partial: Partial<GameSettings>) => void;
  onChangeTotalLaps: (laps: LapCount) => void;
  onStartSimpleRace: () => void;
  onPrefetchTrack?: (circuitId: CircuitId) => void;
}

export function SimpleRaceScreen({
  settings,
  totalLaps,
  t,
  onBack,
  isLaunching = false,
  onUpdateSettings,
  onChangeTotalLaps,
  onStartSimpleRace,
  onPrefetchTrack,
}: SimpleRaceScreenProps) {
  const activeCircuit = t.circuits[settings.circuitId] || t.circuits.melbourne;
  const activeIdx = Math.max(0, OFFICIAL_CIRCUIT_ORDER.indexOf(settings.circuitId));

  useEffect(() => {
    onPrefetchTrack?.(settings.circuitId);
  }, [settings.circuitId, onPrefetchTrack]);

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
            <Flag className="w-4 h-4 text-red-400 shrink-0" />
            <h1 className="font-display text-sm sm:text-lg font-bold tracking-wider uppercase truncate">
              {t.simpleRaceTitle}
            </h1>
          </div>
        </div>

        <button
          type="button"
          disabled={isLaunching}
          onClick={onStartSimpleRace}
          className="flex items-center gap-1.5 px-4 sm:px-5 py-1.5 rounded-lg bg-gradient-to-r from-[#ff4500] to-[#ff6a00] hover:brightness-110 disabled:opacity-60 disabled:cursor-wait font-display text-xs sm:text-sm font-bold italic tracking-wider text-white shadow-lg transition-all shrink-0"
        >
          <Play className="w-3.5 h-3.5 fill-current" />
          <span>{t.raceBtn}</span>
        </button>
      </header>

      {/* Horizontal Landscape Split Workspace */}
      <div className="flex-1 min-h-0 p-2.5 sm:p-4">
        <div className="max-w-7xl mx-auto h-full grid grid-cols-1 min-[520px]:grid-cols-12 gap-2.5 sm:gap-4">
          {/* Left Column: All 24 Circuits in Dense Multi-Column Grid */}
          <div className="min-[520px]:col-span-7 p-2.5 sm:p-3.5 rounded-xl bg-[#152032] border border-white/12 flex flex-col gap-2 min-h-0">
            <div className="flex items-center justify-between gap-2 shrink-0">
              <span className="text-[11px] font-display font-bold uppercase tracking-wider text-white/75">
                {t.circuitModalTitle} (24)
              </span>
              <span className="text-[10px] sm:text-[11px] text-white/55 truncate">
                {t.simpleRaceDesc}
              </span>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto modal-scroll grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-1.5 pr-1 content-start">
              {OFFICIAL_CIRCUIT_ORDER.map((cid: CircuitId, idx) => {
                const active = settings.circuitId === cid;
                const info = t.circuits[cid];
                return (
                  <button
                    key={cid}
                    type="button"
                    onClick={() => onUpdateSettings({ circuitId: cid })}
                    className={`flex flex-col gap-0.5 px-2 py-1.5 rounded-lg border text-left transition-colors ${
                      active
                        ? 'bg-red-600 border-red-400 text-white shadow'
                        : 'bg-[#101827] border-white/10 text-white/80 hover:bg-white/10'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10px] font-display font-bold opacity-85 tabular-nums">
                      <span>{String(idx + 1).padStart(2, '0')}</span>
                      <span className="inline-flex items-center gap-1 min-w-0 ml-1">
                        <CountryFlag code={CIRCUIT_COUNTRY_CODE[cid]} size="xs" />
                        <span className="truncate">{info.country}</span>
                      </span>
                    </div>
                    <div className="font-display text-[11px] font-bold truncate">{info.name}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Column: Live Track Preview + Compact Laps, Weather & Starting Tire */}
          <div className="min-[520px]:col-span-5 flex flex-col gap-2 min-h-0 overflow-y-auto modal-scroll pr-0.5">
            <div className="p-2.5 sm:p-3 rounded-xl bg-[#152032] border border-white/12 flex items-center gap-2.5 sm:gap-3 shrink-0">
              <div className="flex items-center gap-2 sm:gap-2.5 flex-1 min-w-0">
                <CircuitOutlineSvg
                  circuitId={settings.circuitId}
                  className="hidden sm:block w-11 h-11 lg:w-14 lg:h-14 shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] font-display font-bold uppercase tracking-wider text-red-400">
                    <span>{String(activeIdx + 1).padStart(2, '0')} ·</span>
                    <CountryFlag code={CIRCUIT_COUNTRY_CODE[settings.circuitId]} size="xs" />
                    <span className="truncate">{activeCircuit.country}</span>
                  </div>
                  <div className="font-display text-sm sm:text-base font-bold text-white truncate">
                    {activeCircuit.name}
                  </div>
                  <div className="text-[11px] text-white/70 truncate">{activeCircuit.stats}</div>
                  <div className="text-[10px] text-white/55 truncate">
                    {activeCircuit.direction} · {activeCircuit.pitLaneSide}
                  </div>
                </div>
              </div>
              <CircuitPreviewWindow
                circuitId={settings.circuitId}
                alt={activeCircuit.name}
                className="w-[116px] sm:w-[136px] lg:w-[168px] shrink-0"
              />
            </div>

            <div className="flex-1 min-h-0 p-2.5 sm:p-3.5 rounded-xl bg-[#152032] border border-white/12 flex flex-col justify-between gap-2">
              {/* Laps */}
              <div className="flex flex-col gap-1">
                <span className="text-[10px] font-semibold text-white/60 uppercase tracking-wider">
                  {t.lapsLabel}
                </span>
                <div className="grid grid-cols-7 gap-1">
                  {LAP_OPTIONS.map((laps) => {
                    const active = totalLaps === laps;
                    return (
                      <button
                        key={laps}
                        type="button"
                        onClick={() => onChangeTotalLaps(laps)}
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

              {/* Weather */}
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
                    const active = settings.weatherMode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onUpdateSettings({ weatherMode: opt.id })}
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

              {/* Starting Tire */}
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="font-semibold text-white/60 uppercase tracking-wider">
                    {t.startingTireLabel}
                  </span>
                  <span
                    className="font-display font-bold uppercase"
                    style={{ color: getTireCompound(settings.tireCompound).color }}
                  >
                    {getTireCompoundLabel(settings.tireCompound, t)}
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1">
                  {TIRE_COMPOUNDS.map((cmp) => {
                    const selected = settings.tireCompound === cmp.id;
                    return (
                      <button
                        key={cmp.id}
                        type="button"
                        onClick={() => onUpdateSettings({ tireCompound: cmp.id })}
                        className={`flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-md border transition-colors ${
                          selected
                            ? 'bg-white/15 border-white text-white'
                            : 'bg-[#0f1726] border-white/10 text-white/70 hover:bg-white/10'
                        }`}
                      >
                        <TireBadgeIcon compound={cmp} size={18} />
                        <span className="text-[9px] sm:text-[10px] font-semibold truncate max-w-full">
                          {getTireCompoundLabel(cmp.id, t)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
