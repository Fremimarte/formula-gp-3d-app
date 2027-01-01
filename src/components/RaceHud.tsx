import { CloudRain, Droplets, Pause, Video } from 'lucide-react';
import { memo, useEffect, useMemo, useRef } from 'react';
import { getTireCompound, TIRE_COMPOUNDS } from '../data/tires';
import { MinimapPoint } from '../game/track';
import { TranslationDict } from '../i18n/translations';
import {
  CameraMode,
  DrsMode,
  PitStopMode,
  PitTireCorner,
  RaceSessionType,
  RaceTelemetry,
  TireCompoundId,
} from '../types/game';
import { CountryFlag } from './CountryFlag';
import { ManualPitStopOverlay } from './ManualPitStopOverlay';
import { getTireCompoundLabel, TireBadgeIcon } from './TireBadgeIcon';

export interface StartLightsSyncTarget {
  update: (visible: boolean, litCount: number, seqTimestampMs?: number) => void;
}

interface RaceHudProps {
  telemetry: RaceTelemetry;
  sessionType?: RaceSessionType;
  targetLapMs?: number | null;
  minimapPath: MinimapPoint[];
  cameraMode: CameraMode;
  rearViewBtnRef: React.MutableRefObject<HTMLButtonElement | null>;
  drsMode: DrsMode;
  pendingPitCompound: TireCompoundId;
  pitStopMode?: PitStopMode;
  manualPitPhase?: 'select' | 'changing' | 'done';
  manualPitChanged?: PitTireCorner[];
  manualPitActiveTire?: PitTireCorner | null;
  manualPitDoneMs?: number | null;
  pitStopToastMs?: number | null;
  startLightsSyncRef?: React.MutableRefObject<StartLightsSyncTarget | null>;
  t: TranslationDict;
  onSelectPitCompound: (compound: TireCompoundId) => void;
  onConfirmManualPit?: () => void;
  onManualPitTireClick?: (corner: PitTireCorner) => void;
  onCycleCamera: () => void;
  onRearViewPointerDown: (pointerId: number) => void;
  onRearViewPointerUp: (pointerId: number) => void;
  onToggleDrs: () => void;
  onPause: () => void;
  onSkipFormation?: () => void;
}

export function formatLapTime(ms: number | null): string {
  if (ms === null || ms <= 0) return '--:--.--';
  const totalSec = ms / 1000;
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  const hundredths = Math.floor((ms % 1000) / 10);
  return `${mins}:${String(secs).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

export function formatSector(ms: number | null): string {
  if (ms === null || ms <= 0) return '--.-';
  return (ms / 1000).toFixed(1);
}

// Crisp F1 rearview mirror silhouette matching reference icon
function RearviewMirrorIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 2v3.5" />
      <rect x="2.5" y="5.5" width="19" height="11.5" rx="3" />
      <rect x="5.2" y="8" width="13.6" height="6.5" rx="1.5" strokeWidth="1.35" />
    </svg>
  );
}

const NO_TOUCH_STYLE: React.CSSProperties = {
  touchAction: 'none',
  userSelect: 'none',
  WebkitUserSelect: 'none',
};

export const RaceHud = memo(function RaceHud({
  telemetry,
  sessionType = 'race',
  targetLapMs = null,
  minimapPath,
  cameraMode,
  rearViewBtnRef,
  drsMode,
  pendingPitCompound,
  pitStopMode = 'auto',
  manualPitPhase = 'select',
  manualPitChanged = [],
  manualPitActiveTire = null,
  manualPitDoneMs = null,
  pitStopToastMs = null,
  t,
  onSelectPitCompound,
  onConfirmManualPit,
  onManualPitTireClick,
  onCycleCamera,
  onRearViewPointerDown,
  onRearViewPointerUp,
  onToggleDrs,
  onPause,
  onSkipFormation,
  startLightsSyncRef,
}: RaceHudProps) {
  const lightsContainerRef = useRef<HTMLDivElement | null>(null);
  const lightBulbRefs = useRef<Array<HTMLSpanElement | null>>([null, null, null, null, null]);
  const lastAppliedVisibleRef = useRef<boolean | null>(null);
  const lastAppliedLitCountRef = useRef<number>(-99);

  useEffect(() => {
    if (!startLightsSyncRef) return;
    const target: StartLightsSyncTarget = {
      update(visible: boolean, litCount: number) {
        if (
          lastAppliedVisibleRef.current === visible &&
          lastAppliedLitCountRef.current === litCount
        ) {
          return;
        }
        lastAppliedVisibleRef.current = visible;
        lastAppliedLitCountRef.current = litCount;
        const container = lightsContainerRef.current;
        if (container) {
          container.style.display = visible ? 'flex' : 'none';
        }
        const bulbs = lightBulbRefs.current;
        for (let i = 0; i < 5; i++) {
          const el = bulbs[i];
          if (!el) continue;
          const lit = visible && i < litCount;
          el.style.backgroundColor = lit ? '#dc2626' : 'rgba(63, 63, 70, 0.8)';
          el.style.borderColor = lit ? '#fca5a5' : '#71717a';
          el.style.boxShadow = lit ? '0 0 18px rgba(239,68,68,0.85)' : 'none';
        }
      },
    };
    startLightsSyncRef.current = target;
    return () => {
      if (startLightsSyncRef.current === target) {
        startLightsSyncRef.current = null;
      }
      lastAppliedVisibleRef.current = null;
      lastAppliedLitCountRef.current = -99;
    };
  }, [startLightsSyncRef]);

  const { standings, position, totalCars, lap, totalLaps } = telemetry;
  const isFormation = telemetry.phase === 'formation';
  const isTimeTrial = sessionType === 'timeTrial';
  const isQualifying = sessionType === 'qualifying';

  // Race: compact 5-row window around player. Qualifying: P1 pinned + live timing window around player
  const playerIdx = standings.findIndex((s) => s.isPlayer);
  let sliceStart = 0;
  if (isQualifying) {
    const windowSize = 6;
    if (playerIdx > windowSize - 1) {
      sliceStart = Math.min(Math.max(1, standings.length - windowSize), Math.max(1, playerIdx - 3));
    }
  } else if (playerIdx > 4) {
    sliceStart = Math.min(standings.length - 5, playerIdx - 4);
  }
  const visibleRows = isQualifying
    ? sliceStart > 0 && standings.length > 0
      ? [standings[0], ...standings.slice(sliceStart, sliceStart + 5)]
      : standings.slice(0, 6)
    : standings.slice(sliceStart, sliceStart + 5);

  const svgPoints = useMemo(
    () =>
      minimapPath
        .map((pt) => `${(pt.x * 100).toFixed(1)},${(pt.y * 100).toFixed(1)}`)
        .join(' '),
    [minimapPath]
  );

  const camLabel =
    cameraMode === 'tcam'
      ? t.cameraTcam
      : cameraMode === 'cockpit'
      ? t.cameraCockpit
      : t.cameraChase;

  const launchBanner =
    telemetry.phase === 'racing' &&
    telemetry.lap === 1 &&
    telemetry.currentLapMs < 2200 &&
    telemetry.launchStatus !== 'none';

  const showPitTireSelector =
    telemetry.pitState === 'limiter' || telemetry.pitState === 'servicing';
  const activeCompoundConfig = getTireCompound(telemetry.activeCompound);
  const tireLifePct = Math.max(0, Math.min(100, 100 - telemetry.tireWearPct));
  const tireLifeColor =
    tireLifePct > 65 ? '#22c55e' : tireLifePct > 35 ? '#facc15' : '#ef4444';
  const formationTemp = Math.max(0, Math.min(1, telemetry.formationTireTemp ?? 0.28));
  const formationTempPct = Math.round(formationTemp * 100);
  const formationTempColor =
    formationTemp > 0.72 ? '#22c55e' : formationTemp >= 0.45 ? '#f59e0b' : '#38bdf8';

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-2 sm:p-3.5 select-none">
      {/* Top Row */}
      <div className="flex items-start justify-between gap-2">
        {/* Top-Left: Position, Camera Button, Rearview Mirror Button, Leaderboard & Minimap */}
        <div className="flex flex-col gap-1 sm:gap-1.5">
          <div className="flex items-center gap-1.5 sm:gap-2">
            {!isTimeTrial && (
              <div className="bg-black/65 border border-white/15 px-2 sm:px-2.5 py-0.5 sm:py-1 rounded flex items-baseline gap-1 font-display tabular-nums">
                <span className="text-sm sm:text-lg font-bold italic text-white">P{position}</span>
                <span className="text-[11px] sm:text-xs text-white/60">{totalCars}</span>
              </div>
            )}
            {(isTimeTrial || isQualifying) && (
              <div
                className={`px-2 sm:px-2.5 py-0.5 sm:py-1 rounded border font-display text-[10px] sm:text-xs font-bold tracking-wider uppercase ${
                  isTimeTrial
                    ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                    : 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200'
                }`}
              >
                {isTimeTrial && targetLapMs
                  ? `${t.timeTrialBadge} ${formatLapTime(targetLapMs)}`
                  : t.qualifyingBadge}
              </div>
            )}

            <button
              type="button"
              tabIndex={-1}
              style={NO_TOUCH_STYLE}
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onCycleCamera();
              }}
              onClick={(e) => {
                if (e.detail === 0) onCycleCamera();
              }}
              className="pointer-events-auto touch-none select-none flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1 sm:py-1.5 rounded bg-black/65 hover:bg-black/80 border border-white/15 text-white transition-colors"
              title={t.cameraMode}
            >
              <Video className="w-3.5 h-3.5 sm:w-4 sm:h-4 pointer-events-none" />
              <span className="text-[10px] sm:text-[11px] font-display font-semibold uppercase tracking-wide pointer-events-none">
                {camLabel}
              </span>
            </button>

            {/* Rearview Mirror Button (beside T-CAM) */}
            <button
              ref={rearViewBtnRef}
              type="button"
              tabIndex={-1}
              data-active="false"
              style={NO_TOUCH_STYLE}
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onRearViewPointerDown(e.pointerId);
              }}
              onPointerUp={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onRearViewPointerUp(e.pointerId);
              }}
              onPointerCancel={(e) => {
                onRearViewPointerUp(e.pointerId);
              }}
              onContextMenu={(e) => e.preventDefault()}
              aria-label={t.rearViewLabel}
              aria-pressed={false}
              title={t.rearViewLabel}
              className="pointer-events-auto touch-none select-none flex items-center justify-center px-2 sm:px-2.5 py-1 sm:py-1.5 rounded border bg-black/65 hover:bg-black/80 border-white/15 text-white data-[active=true]:bg-cyan-400 data-[active=true]:border-cyan-200 data-[active=true]:text-slate-950 data-[active=true]:shadow-[0_0_12px_rgba(34,211,238,0.65)]"
            >
              <RearviewMirrorIcon className="w-4 h-3.5 sm:w-5 sm:h-4 pointer-events-none" />
            </button>
          </div>

          {/* Live Standings / Qualifying Timing Tower on Left */}
          {!isTimeTrial && visibleRows.length > 0 && (
            <div
              style={{ contain: 'layout style' }}
              className={`${
                isQualifying ? 'w-38 sm:w-52' : 'w-32 sm:w-44'
              } bg-black/68 border border-white/14 rounded overflow-hidden`}
            >
              {isQualifying && (
                <div className="px-1.5 py-0.5 bg-cyan-500/18 border-b border-cyan-400/25 text-[8.5px] sm:text-[9.5px] font-display font-bold tracking-wider uppercase text-cyan-200 flex items-center justify-between">
                  <span>{t.liveTimingTitle}</span>
                  <span>P1–P{totalCars}</span>
                </div>
              )}
              {visibleRows.map((row, rowIdx) => {
                const showGapDivider =
                  isQualifying && rowIdx === 1 && row.position > 2;
                const qualiTimeStr = row.isPlayer
                  ? formatLapTime(
                      row.finished && row.bestLapMs ? row.bestLapMs : telemetry.currentLapMs
                    )
                  : row.finished && row.bestLapMs
                    ? formatLapTime(row.bestLapMs)
                    : '--:--.--';
                return (
                  <div key={row.id}>
                    {showGapDivider && (
                      <div className="h-[1px] bg-white/15 mx-1.5 my-[1px]" />
                    )}
                    <div
                      className={`flex items-center justify-between px-1.5 py-0.5 text-[10px] sm:text-[11px] font-display tabular-nums ${
                        row.isPlayer
                          ? isQualifying
                            ? 'bg-cyan-400 text-slate-950 font-bold'
                            : 'bg-white text-slate-950 font-bold'
                          : 'text-white/90'
                      }`}
                    >
                      <div className="flex items-center gap-1 sm:gap-1.5 min-w-0">
                        <span className="w-3.5 sm:w-4 text-right opacity-75">
                          {row.position}
                        </span>
                        <span
                          className="w-1 h-2.5 sm:h-3 rounded-full shrink-0"
                          style={{ backgroundColor: row.teamColor }}
                        />
                        <span className="truncate">
                          {row.isPlayer ? (isQualifying ? row.code : t.youLabel) : row.code}
                        </span>
                      </div>
                      <span
                        className={`text-[9px] sm:text-[10px] ml-1 shrink-0 ${
                          isQualifying && !row.isPlayer && !row.finished
                            ? 'opacity-45'
                            : 'opacity-85'
                        }`}
                      >
                        {isQualifying
                          ? qualiTimeStr
                          : row.position === 1
                            ? t.leaderLabel
                            : `+${row.gapSeconds.toFixed(1)}S`}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Minimap */}
          <div style={{ contain: 'layout style' }} className="w-16 h-16 sm:w-24 sm:h-24 p-1">
            <svg viewBox="-6 -6 112 112" className="w-full h-full overflow-visible">
              <polygon
                points={svgPoints}
                fill="none"
                stroke="rgba(255,255,255,0.85)"
                strokeWidth="3.2"
                strokeLinejoin="round"
              />
              {telemetry.minimapDots.map((dot) =>
                dot.isPlayer ? null : (
                  <circle
                    key={dot.id}
                    cx={dot.x * 100}
                    cy={dot.y * 100}
                    r="3.2"
                    fill="#4b5563"
                    stroke="rgba(255,255,255,0.65)"
                    strokeWidth="0.65"
                  />
                )
              )}
              {(() => {
                const playerDot = telemetry.minimapDots.find((d) => d.isPlayer);
                return playerDot ? (
                  <circle
                    key={playerDot.id}
                    cx={playerDot.x * 100}
                    cy={playerDot.y * 100}
                    r="4.5"
                    fill="#ff2424"
                    stroke="#ffffff"
                    strokeWidth="1.4"
                  />
                ) : null;
              })()}
            </svg>
          </div>
        </div>

        {/* Top-Center (Fixed True Horizontal Center): AI Winner Plate */}
        {!isTimeTrial && !isQualifying && telemetry.aiWinner && (
          <div
            role="status"
            aria-live="polite"
            className="winner-banner-in pointer-events-none fixed top-2 sm:top-3.5 left-1/2 z-20 flex items-center winner-plate-carbon border border-white/25 rounded-md overflow-hidden shadow-[0_6px_18px_rgba(0,0,0,0.48)]"
          >
            {/* Subtle orange/amber top accent strip matching the reference HUD plate */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-[#d96926] via-[#f2873d] to-[#c4521c]"
            />

            {/* Integrated faded checkered pattern at right corner */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 w-12 sm:w-16 winner-checkered-fade"
            />

            <div className="relative z-10 flex items-center gap-2 sm:gap-2.5 pl-2.5 pr-4 sm:pl-3 sm:pr-5 py-1.5 sm:py-2 whitespace-nowrap">
              {/* Tilted black-and-white checkered racing flag */}
              <svg
                viewBox="0 0 28 24"
                aria-hidden="true"
                className="w-6 h-5 sm:w-7 sm:h-6 shrink-0 drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]"
              >
                <line
                  x1="3.2"
                  y1="22.5"
                  x2="9.2"
                  y2="3"
                  stroke="#f1f5f9"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                />
                <g transform="translate(8.5, 2) rotate(16)">
                  <rect x="0" y="0" width="16" height="12" rx="0.8" fill="#0f172a" stroke="#e2e8f0" strokeWidth="0.9" />
                  <rect x="0" y="0" width="4" height="4" fill="#f8fafc" />
                  <rect x="8" y="0" width="4" height="4" fill="#f8fafc" />
                  <rect x="4" y="4" width="4" height="4" fill="#f8fafc" />
                  <rect x="12" y="4" width="4" height="4" fill="#f8fafc" />
                  <rect x="0" y="8" width="4" height="4" fill="#f8fafc" />
                  <rect x="8" y="8" width="4" height="4" fill="#f8fafc" />
                </g>
              </svg>

              <span className="font-display text-xs sm:text-sm font-bold tracking-[0.06em] uppercase text-white leading-none">
                {t.winnerBannerLabel}:
              </span>
              <CountryFlag
                code={telemetry.aiWinner.flagCode}
                size="sm"
                className="rounded-[2px] shadow-[0_1px_2px_rgba(0,0,0,0.6)] ring-1 ring-white/25 shrink-0"
              />
              <span className="font-display text-xs sm:text-sm font-bold tracking-[0.06em] uppercase text-white leading-none">
                {telemetry.aiWinner.lastName}
              </span>
            </div>
          </div>
        )}

        {/* Top-Center: Formation Lap / 5 Red Start Lights / Launch Feedback / Pit Banner */}
        <div className="flex flex-col items-center pt-0.5 sm:pt-1 gap-1">

          {isFormation && (
            <div className="flex flex-col items-center gap-1 bg-black/78 border border-amber-400/35 rounded-lg px-2.5 sm:px-3.5 py-1.5 shadow-xl max-w-[340px] sm:max-w-none">
              <div className="flex items-center gap-1.5 sm:gap-2 flex-nowrap">
                <span className="px-1.5 sm:px-2 py-0.5 rounded bg-amber-400 text-slate-950 font-display text-[9.5px] sm:text-[11px] font-bold tracking-wider uppercase whitespace-nowrap">
                  {t.formationBadge}
                </span>
                <span
                  className={`px-1.5 sm:px-2 py-0.5 rounded border font-display tabular-nums text-[9.5px] sm:text-[11px] font-bold tracking-wider uppercase whitespace-nowrap ${
                    telemetry.formationOverspeed
                      ? 'bg-red-600/90 border-red-300 text-white animate-pulse'
                      : 'bg-white/10 border-white/20 text-white/90'
                  }`}
                >
                  {telemetry.formationOverspeed
                    ? t.formationOverspeed
                    : `${t.formationSpeedLimit} · ${telemetry.formationSpeedLimitKph ?? 220} ${t.kphLabel}`}
                </span>
                <button
                  type="button"
                  tabIndex={-1}
                  data-ui-click="true"
                  style={NO_TOUCH_STYLE}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onSkipFormation?.();
                  }}
                  onClick={(e) => {
                    if (e.detail === 0) onSkipFormation?.();
                  }}
                  className="pointer-events-auto touch-none select-none px-2.5 sm:px-3 py-0.5 rounded bg-white hover:bg-amber-300 active:bg-amber-400 text-slate-950 font-display text-[9.5px] sm:text-[11px] font-extrabold tracking-wider uppercase transition-colors whitespace-nowrap shrink-0"
                >
                  {t.formationSkip}
                </button>
              </div>

              <div className="flex items-center gap-2 sm:gap-3 w-full justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="text-[8.5px] sm:text-[9.5px] font-display font-semibold uppercase tracking-wider text-white/75 whitespace-nowrap">
                    {t.formationWarmup}
                  </span>
                  <div className="w-16 sm:w-20 h-1.5 bg-white/15 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-[width,background-color] duration-150"
                      style={{
                        width: `${formationTempPct}%`,
                        backgroundColor: formationTempColor,
                      }}
                    />
                  </div>
                </div>

                {telemetry.formationApproachingBox && (
                  <span
                    className={`px-1.5 sm:px-2 py-0.5 rounded font-display text-[9px] sm:text-[10px] font-bold tracking-wider uppercase whitespace-nowrap ${
                      telemetry.formationInBox
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-cyan-400/90 text-slate-950'
                    }`}
                  >
                    {telemetry.formationInBox
                      ? t.formationInBox
                      : `${t.formationGridPrompt} · P${position}`}
                  </span>
                )}
              </div>
            </div>
          )}

          <div
            ref={lightsContainerRef}
            style={{ display: telemetry.phase === 'countdown' ? 'flex' : 'none' }}
            className="items-center gap-1.5 sm:gap-2.5 px-3 sm:px-4 py-1.5 sm:py-2 rounded-full bg-black/70 border border-white/15"
          >
            {[1, 2, 3, 4, 5].map((num, idx) => {
              const lit = telemetry.phase === 'countdown' && telemetry.lightsCount >= num;
              return (
                <span
                  key={num}
                  ref={(node) => {
                    lightBulbRefs.current[idx] = node;
                  }}
                  style={{
                    backgroundColor: lit ? '#dc2626' : 'rgba(63, 63, 70, 0.8)',
                    borderColor: lit ? '#fca5a5' : '#71717a',
                    boxShadow: lit ? '0 0 18px rgba(239,68,68,0.85)' : 'none',
                  }}
                  className="w-5 h-5 sm:w-8 sm:h-8 rounded-full border-2 transition-none"
                />
              );
            })}
          </div>

          {launchBanner && (
            <div
              className={`px-3 py-0.5 sm:py-1 rounded font-display text-[11px] sm:text-sm font-bold tracking-wider uppercase ${
                telemetry.launchStatus === 'perfect'
                  ? 'bg-emerald-500 text-slate-950'
                  : telemetry.launchStatus === 'good'
                  ? 'bg-cyan-400 text-slate-950'
                  : 'bg-amber-400 text-slate-950'
              }`}
            >
              {telemetry.launchStatus === 'perfect'
                ? t.perfectLaunch
                : telemetry.launchStatus === 'good'
                ? t.goodLaunch
                : t.jumpStart}
            </div>
          )}

          {telemetry.offTrack && telemetry.phase === 'racing' && telemetry.pitState === 'track' && (
            <div className="mt-1 px-2 py-0.5 rounded bg-amber-500/90 text-slate-950 font-display text-[10px] sm:text-[11px] font-bold tracking-wider">
              {t.offTrackWarning}
            </div>
          )}

          {telemetry.phase === 'racing' &&
            telemetry.pitState !== 'track' &&
            !(telemetry.pitState === 'servicing' && pitStopMode === 'manual') && (
              <div className="flex flex-col items-center gap-1 bg-black/82 border border-white/20 rounded-lg px-2.5 sm:px-3.5 py-1.5 shadow-xl">
                <span
                  className={`px-2 py-0.5 rounded font-display tabular-nums text-[10px] sm:text-xs font-bold tracking-wider uppercase ${
                    telemetry.pitState === 'servicing'
                      ? 'bg-emerald-500 text-slate-950'
                      : telemetry.pitState === 'released'
                      ? 'bg-cyan-400 text-slate-950'
                      : 'bg-amber-400 text-slate-950'
                  }`}
                >
                  {telemetry.pitState === 'servicing'
                    ? `${t.pitServicing} · ${(telemetry.pitTimerMs / 1000).toFixed(1)}s`
                    : telemetry.pitState === 'released'
                    ? `${t.pitExitGo} · ${telemetry.pitSpeedLimitKph} ${t.kphLabel}`
                    : `${t.pitLimiter} · ${telemetry.pitSpeedLimitKph} ${t.kphLabel}`}
                </span>

                {telemetry.pitState === 'limiter' && (
                  <span className="text-[9px] sm:text-[10px] font-display font-semibold tracking-wider text-white/80 uppercase">
                    {t.pitBoxPrompt}
                  </span>
                )}

                {showPitTireSelector && (
                  <div
                    style={NO_TOUCH_STYLE}
                    className="pointer-events-auto touch-none select-none flex flex-col items-center gap-1 pt-0.5"
                  >
                    <span className="text-[8.5px] sm:text-[9.5px] font-display font-semibold tracking-wider text-white/75 uppercase">
                      {t.pitSelectTire}
                    </span>
                    <div className="grid grid-cols-5 gap-1">
                      {TIRE_COMPOUNDS.map((cmp) => {
                        const isQueued = pendingPitCompound === cmp.id;
                        return (
                          <button
                            key={cmp.id}
                            type="button"
                            tabIndex={-1}
                            style={NO_TOUCH_STYLE}
                            onPointerDown={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              onSelectPitCompound(cmp.id);
                            }}
                            onClick={(e) => {
                              if (e.detail === 0) onSelectPitCompound(cmp.id);
                            }}
                            onContextMenu={(e) => e.preventDefault()}
                            aria-label={getTireCompoundLabel(cmp.id, t)}
                            aria-pressed={isQueued}
                            className={`touch-none select-none flex items-center justify-center p-1 sm:p-1.5 rounded border transition-colors ${
                              isQueued
                                ? 'bg-white/25 border-white shadow-sm'
                                : 'bg-white/5 border-white/15 hover:bg-white/15 active:bg-white/25'
                            }`}
                          >
                            <TireBadgeIcon compound={cmp} size={19} />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

          {telemetry.phase === 'racing' &&
            telemetry.pitState !== 'servicing' &&
            pitStopToastMs !== null && (
              <div className="pointer-events-none select-none mt-1 flex items-center gap-1.5 px-3 py-1 rounded-md bg-emerald-500/95 border border-emerald-200/70 text-slate-950 font-display tabular-nums text-[11px] sm:text-xs font-black tracking-wider uppercase shadow-lg">
                <span className="whitespace-nowrap">
                  {`${t.pitServicing} · ${(pitStopToastMs / 1000).toFixed(1)}S`}
                </span>
              </div>
            )}

          {telemetry.phase === 'racing' &&
            telemetry.pitState === 'servicing' &&
            pitStopMode === 'manual' &&
            manualPitPhase !== 'done' &&
            onManualPitTireClick && (
              <div className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center px-3 py-2">
                <div className="flex flex-col items-center gap-1.5 sm:gap-2.5 bg-[rgba(15,20,28,0.68)] border border-white/45 rounded-[18px] px-5 sm:px-8 py-3 sm:py-4 shadow-[0_14px_40px_rgba(0,0,0,0.42)]">
                  <div className="flex items-center gap-2.5">
                    <TireBadgeIcon
                      compound={getTireCompound(pendingPitCompound)}
                      size={22}
                    />
                    <span className="px-3 sm:px-4 py-0.5 sm:py-1 rounded-md bg-emerald-500 text-slate-950 font-display tabular-nums text-[11px] sm:text-[13px] font-black tracking-wide uppercase shadow-sm">
                      {`${t.pitServicing} · ${(telemetry.pitTimerMs / 1000).toFixed(1)}s`}
                    </span>
                  </div>

                  <ManualPitStopOverlay
                    compound={pendingPitCompound}
                    changedTires={manualPitChanged}
                    activeTire={manualPitActiveTire}
                    doneMs={manualPitDoneMs}
                    t={t}
                    onTireClick={onManualPitTireClick}
                  />
                </div>
              </div>
            )}
        </div>

        {/* Top-Right: Weather Condition (when damp/wet/raining), Lap Counter, Pause, Timing, Speed/Gear/DRS & Compact Active Tire Life */}
        <div className="flex flex-col items-end gap-1 sm:gap-1.5">
          <div className="flex items-center gap-1.5 sm:gap-2">
            {(telemetry.weatherCondition !== 'dry' || telemetry.isRaining) && (
              <div
                className={`flex items-center gap-1 px-2 py-0.5 sm:py-1 rounded border font-display text-[10px] sm:text-xs font-bold tracking-wide ${
                  telemetry.weatherCondition === 'wet'
                    ? 'bg-sky-500/25 border-sky-400/50 text-sky-200'
                    : 'bg-cyan-500/20 border-cyan-300/40 text-cyan-100'
                }`}
              >
                {telemetry.isRaining ? (
                  <CloudRain className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-sky-300 shrink-0" />
                ) : (
                  <Droplets className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-cyan-300 shrink-0" />
                )}
                <span>
                  {telemetry.weatherCondition === 'wet' ? t.trackWet : t.trackDamp}
                </span>
              </div>
            )}
            <div className="bg-black/65 border border-white/15 px-2 sm:px-2.5 py-0.5 sm:py-1 rounded font-display text-xs sm:text-base font-bold italic tabular-nums">
              {isFormation ? (
                <span className="text-amber-300 tracking-wider">FORM</span>
              ) : (
                <>
                  <span>{lap}</span>
                  <span className="mx-1 sm:mx-1.5 text-white/40">|</span>
                  <span className="text-white/75">
                    {totalLaps}
                    {t.lapsShort}
                  </span>
                </>
              )}
            </div>
            <button
              type="button"
              tabIndex={-1}
              data-ui-click="true"
              style={NO_TOUCH_STYLE}
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onPause();
              }}
              onClick={(e) => {
                if (e.detail === 0) onPause();
              }}
              aria-label="Pause"
              className="pointer-events-auto touch-none select-none p-1.5 sm:p-2 rounded bg-black/65 hover:bg-black/80 border border-white/15 text-white transition-colors"
            >
              <Pause className="w-3.5 h-3.5 sm:w-4 sm:h-4 pointer-events-none" />
            </button>
          </div>

          {/* Current / Best / Sectors Box */}
          <div
            style={{ contain: 'layout style' }}
            className="w-40 sm:w-48 bg-black/65 border border-white/12 rounded p-1 sm:p-1.5 text-[9px] sm:text-[11px] font-display tabular-nums"
          >
            <div className="flex items-center justify-between text-white/85 pb-0.5 sm:pb-1 border-b border-white/10 gap-1">
              <span className="truncate">
                {t.currentLap}: <strong className="text-white">{formatLapTime(telemetry.currentLapMs)}</strong>
              </span>
              <span className="truncate">
                {t.bestLap}: <strong className="text-emerald-400">{formatLapTime(telemetry.bestLapMs)}</strong>
              </span>
            </div>
            <div className="grid grid-cols-3 divide-x divide-white/15 pt-0.5 sm:pt-1 text-center text-white/80">
              <span>S1 {formatSector(telemetry.sectors[0])}</span>
              <span>S2 {formatSector(telemetry.sectors[1])}</span>
              <span>S3 {formatSector(telemetry.sectors[2])}</span>
            </div>
          </div>

          {/* Gear, Speed, RPM, DRS Auto/Manual Mode & DRS Button */}
          <div
            style={{ contain: 'layout style' }}
            className="w-40 sm:w-48 shrink-0 flex items-center justify-between gap-1 sm:gap-1.5 bg-black/65 border border-white/15 rounded-full pl-1 pr-1 sm:pr-1.5 py-0.5 sm:py-1 font-display tabular-nums"
          >
            <div className="w-6 h-6 sm:w-7 sm:h-7 shrink-0 rounded-full bg-zinc-800 border border-white/25 flex items-center justify-center text-[11px] sm:text-sm font-bold italic text-white">
              {telemetry.gear}
            </div>
            <div className="flex-1 min-w-0 flex flex-col leading-tight">
              <div className="flex items-center gap-1 text-[8.5px] sm:text-[9.5px] whitespace-nowrap">
                <span
                  className={`font-bold ${
                    telemetry.drsActive
                      ? 'text-emerald-400'
                      : telemetry.drsAvailable
                      ? 'text-cyan-300'
                      : 'text-red-400'
                  }`}
                >
                  {telemetry.drsActive ? t.drsOpen : telemetry.drsAvailable ? t.drsReady : t.drsOff}
                </span>
              </div>
              <div className="flex items-baseline gap-1 text-white whitespace-nowrap">
                <span className="inline-flex items-baseline gap-[1px] text-[10px] sm:text-xs font-bold">
                  <span className="inline-block w-[20px] sm:w-[24px] text-right">
                    {telemetry.speedKph}
                  </span>
                  <span className="text-[7px] sm:text-[8px] text-white/60">{t.kphLabel}</span>
                </span>
                <span className="inline-flex items-baseline gap-[1px] text-[9px] sm:text-[10.5px] font-semibold text-white/85">
                  <span className="inline-block w-[31px] sm:w-[35px] text-right">
                    {telemetry.rpm}
                  </span>
                  <span className="text-[6.5px] sm:text-[7.5px] text-white/60">{t.rpmLabel}</span>
                </span>
              </div>
            </div>

            {/* DRS Activation Button (Manual trigger or live Auto indicator) */}
            <button
              type="button"
              tabIndex={-1}
              style={NO_TOUCH_STYLE}
              onPointerDown={(e) => {
                if (drsMode !== 'manual') return;
                if (!telemetry.drsAvailable && !telemetry.drsActive) return;
                e.preventDefault();
                e.stopPropagation();
                onToggleDrs();
              }}
              onClick={(e) => {
                if (e.detail === 0 && drsMode === 'manual') onToggleDrs();
              }}
              disabled={drsMode === 'auto' || (!telemetry.drsAvailable && !telemetry.drsActive)}
              className={`pointer-events-auto touch-none select-none px-1.5 py-0.5 rounded text-[8px] sm:text-[9px] font-bold tracking-wide transition-colors shrink-0 ${
                telemetry.drsActive
                  ? 'bg-emerald-500 text-slate-950'
                  : telemetry.drsAvailable
                  ? 'bg-cyan-400 text-slate-950'
                  : 'bg-white/10 text-white/35'
              }`}
            >
              DRS
            </button>
          </div>

          {/* Compact Active Tire Compound & Remaining Life % Indicator */}
          <div className="w-40 sm:w-48 bg-black/65 border border-white/12 rounded px-1.5 sm:px-2 py-1 flex items-center justify-between gap-2 font-display tabular-nums">
            <div className="flex items-center gap-1.5 min-w-0">
              <TireBadgeIcon compound={activeCompoundConfig} size={16} />
              <span className="text-[9.5px] sm:text-[11px] font-bold uppercase tracking-wide text-white truncate">
                {getTireCompoundLabel(telemetry.activeCompound, t)}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <div className="w-10 sm:w-12 h-1.5 bg-white/15 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-[width] duration-150"
                  style={{
                    width: `${tireLifePct}%`,
                    backgroundColor: tireLifeColor,
                  }}
                />
              </div>
              <span
                className="text-[10px] sm:text-[11px] font-bold w-8 text-right"
                style={{ color: tireLifeColor }}
              >
                {tireLifePct}%
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

