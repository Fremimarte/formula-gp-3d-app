import { forwardRef, memo, type MutableRefObject, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { raceAudio } from '../game/audio';
import {
  createF1CarRig,
  CarRig,
  markSharedCarTexturesDirty,
  setCarTextureAnisotropy,
  setF1RainLightLit,
} from '../game/carModel';
import { markAllLiveryTexturesDirty } from '../game/liveryCanvas';
import { CountryFlag } from './CountryFlag';
import type { StartLightsSyncTarget } from './RaceHud';
import {
  drawFormulaGpLogoToCanvas,
  FORMULA_GP_LOGO_VIEWBOX,
} from './FormulaGpLogo';
import {
  AiQualiBenchmark,
  generateAiQualifyingBenchmarks,
  generateSimpleRaceStartingGrid,
  getCircuitDynamicRainChance,
} from '../data/season';
import { DEFAULT_TEAMS, getDefaultLiveryLayers } from '../data/teams';
import { getTireCompound } from '../data/tires';
import type { LanRaceBridge } from '../multiplayer/protocol';
import {
  afterDraw,
  applyOutdoorEnvironment,
  createContactShadowTexture,
  createStudioRenderer,
  detectSoftwareWebGL,
  resolveTargetPixelRatio,
} from '../game/rendererUtils';
import {
  acquireCachedCircuitTrack,
  BuiltTrack,
  getCachedTrackPrep,
  invalidateBuiltTrackCache,
  LateralBoundsResult,
  MinimapPoint,
  ProjectPointResult,
  releaseCachedCircuitTrack,
  TRACK_LIGHTING,
} from '../game/track';
import {
  AiDifficulty,
  CameraMode,
  GameScreen,
  GameSettings,
  LapCount,
  MinimapDot,
  PitLaneState,
  RaceSessionType,
  RaceTelemetry,
  StandingsEntry,
  TeamConfig,
  TireCompoundId,
  TrackCondition,
} from '../types/game';
import { resolveSimPhysics, resolveTcamOffset } from '../i18n/translations';

export interface ControlInputState {
  throttle: boolean;
  brake: boolean;
  steerTarget: number; // -1 (left) .. +1 (right)
  drsRequested: boolean;
}

const PIT_SPEED_LIMIT_KPH = 80;
const PIT_SPEED_LIMIT_MS = PIT_SPEED_LIMIT_KPH / 3.6;
const FORMATION_SPEED_LIMIT_KPH = 220;
const FORMATION_SPEED_LIMIT_MS = FORMATION_SPEED_LIMIT_KPH / 3.6;
const FORMATION_AI_CRUISE_MS = FORMATION_SPEED_LIMIT_MS * 0.92;
const PIT_STOP_DURATION_SEC = 2.4;
// Global real-world displacement scale applied equally to Player & AI in both Simulator & Arcade
// for calmer, cleaner visual legibility on mobile while keeping realistic F1 km/h on HUD/gauges.
const TRACK_DISPLACEMENT_SCALE = 0.78;

interface QualiRawSortRow {
  id: string;
  code: string;
  name: string;
  flagCode: string;
  teamId: string;
  teamName: string;
  teamColor: string;
  teamFlagCode: string;
  isPlayer: boolean;
  posted: boolean;
  sortMs: number;
  displayLapMs: number | null;
}

function compareQualiRawSortRows(a: QualiRawSortRow, b: QualiRawSortRow): number {
  return a.sortMs - b.sortMs || (a.isPlayer ? -1 : 1);
}

function compareRacersForStandings(
  a: { finished: boolean; finishTimeMs: number; totalProgress: number },
  b: { finished: boolean; finishTimeMs: number; totalProgress: number }
): number {
  if (a.finished && b.finished) return a.finishTimeMs - b.finishTimeMs;
  if (a.finished) return -1;
  if (b.finished) return 1;
  return b.totalProgress - a.totalProgress;
}

function syncEmitBuffer<T>(pool: readonly T[], dst: T[]): T[] {
  dst.length = pool.length;
  for (let i = 0; i < pool.length; i++) {
    dst[i] = pool[i];
  }
  return dst;
}

export interface ManualPitControl {
  addGunTimeSec: (sec: number) => void;
  completeStop: () => number;
  reset: () => void;
}

interface RaceViewportProps {
  screen: GameScreen;
  sessionType?: RaceSessionType;
  enableFormationLap?: boolean;
  skipFormationRef?: React.MutableRefObject<(() => void) | null>;
  startingGridOrder?: string[];
  raceSeed: number;
  teams: TeamConfig[];
  selectedTeamIndex: number;
  selectedDriverIndex: 0 | 1;
  totalLaps: LapCount;
  settings: GameSettings;
  paused: boolean;
  tcamPreviewActive?: boolean;
  photoModeActive?: boolean;
  photoControlModeRef?: React.MutableRefObject<'orbit' | 'pan'>;
  photoHeightOffsetRef?: React.MutableRefObject<number>;
  photoPitchTiltRef?: React.MutableRefObject<number>;
  photoResetToken?: number;
  photoCaptureRef?: React.MutableRefObject<(() => boolean) | null>;
  steerResetToken: number;
  inputRef: React.MutableRefObject<ControlInputState>;
  pendingPitCompoundRef: React.MutableRefObject<TireCompoundId>;
  manualPitControlRef?: React.MutableRefObject<ManualPitControl | null>;
  rearViewActiveRef: React.MutableRefObject<boolean>;
  startLightsSyncRef?: React.MutableRefObject<StartLightsSyncTarget | null>;
  startFromPresentationRef?: React.MutableRefObject<(() => boolean) | null>;
  syncPreRaceCompoundRef?: React.MutableRefObject<((compound: TireCompoundId) => void) | null>;
  onPitStopComplete: (compound: TireCompoundId) => void;
  onPreRaceWeather?: (condition: TrackCondition, isRaining: boolean) => void;
  onMinimapReady: (path: MinimapPoint[]) => void;
  onLoadProgress?: (progress: number) => void;
  onSceneReady: () => void;
  onSceneError: (message: string) => void;
  onTelemetry: (telemetry: RaceTelemetry) => void;
  onRaceFinished: (standings: StandingsEntry[]) => void;
  onQualifyingFinished?: (
    playerLapMs: number,
    estimatedRefLapMs: number,
    weatherCondition: TrackCondition,
    aiBenchmarks?: AiQualiBenchmark[]
  ) => void;
  onTimeTrialFinished?: (playerLapMs: number, trackLengthMeters: number) => void;
  lanBridge?: LanRaceBridge | null;
}

interface RacerEntity {
  id: string;
  code: string;
  name: string;
  flagCode: string;
  teamId: string;
  teamName: string;
  teamColor: string;
  teamFlagCode: string;
  isPlayer: boolean;
  rig: CarRig;
  pos: THREE.Vector3;
  yaw: number;
  speed: number; // m/s
  steerAngle: number;
  sampleIndex: number;
  prevT: number;
  lap: number; // 1-based current lap
  totalProgress: number; // lap - 1 + t
  laneOffset: number;
  targetLaneOffset: number;
  paceFactor: number;
  finished: boolean;
  finishTimeMs: number;
  lapStartMs: number;
  bestLapMs: number | null;
  lastLapMs: number | null;
  sectors: [number | null, number | null, number | null];
  bestSectors: [number | null, number | null, number | null];
  lastSectorIdx: number;
  sectorStartMs: number;
  hasCrossedStartLine: boolean;
  checkpointStage: 0 | 1 | 2 | 3;
  drsActive: boolean;
  drsBlend: number;
  drsDetectedZone: number;
  drsDetectedEligible: boolean;
  prevDrsZone: number;
  smoothedSteerInput: number;
  prevSpeed: number;
  longG: number;
  latG: number;
  pitch: number;
  roll: number;
  latSpeed: number;
  pushVx: number;
  pushVz: number;
  yawKnock: number;
  slopePitch: number;
  slopeRoll: number;
  tireWear: number; // 0 = fresh, 1 = fully worn
  tireCompound: TireCompoundId;
  throttleLoad: number;
  brakeLoad: number;
  teamIndex: number;
  aiPitState: 'none' | 'entering' | 'lane' | 'servicing' | 'exiting';
  aiPitTimerSec: number;
  aiPitTargetCompound: TireCompoundId;
  aiPlannedPitLap: number | null;
  aiPitPending: boolean;
  aiHasDonePlannedStop: boolean;
  aiWeatherReactLap: number | null;
  inPitTunnel: boolean;
  simSlipYawRate: number;
  simActiveYawRate: number;
  simPrevSteer: number;
  aiErrorTimer: number;
  aiErrorSpeedMult: number;
  aiErrorLaneDelta: number;
  aiErrorZoneCheck: number;
  aiFinishStage: 'active' | 'coasting' | 'fading' | 'retired';
  aiFinishTimer: number;
  gridRow: number;
  gridT: number;
  gridLane: number;
  gridYaw: number;
  gridX: number;
  gridZ: number;
  gridFx: number;
  gridFz: number;
  formationCheckpoint: 0 | 1 | 2 | 3;
  formationDone: boolean;
}

interface WeatherGripProfile {
  gripScale: number;
  brakeScale: number;
  steerScale: number;
  dragAdd: number;
}

function getWeatherGripProfile(
  compoundId: TireCompoundId,
  wetness: number,
  out: WeatherGripProfile
): WeatherGripProfile {
  if (wetness <= 0.001) {
    out.gripScale = 1;
    out.brakeScale = 1;
    out.steerScale = 1;
    out.dragAdd = 0;
    return out;
  }
  const w = THREE.MathUtils.clamp(wetness, 0, 1);
  if (compoundId === 'intermediate') {
    const dampPeak = Math.sin(Math.min(1, w / 0.88) * Math.PI);
    out.gripScale = 1 + 0.085 * dampPeak - Math.max(0, w - 0.72) * 0.22;
    out.brakeScale = 1 - w * 0.08;
    out.steerScale = 1 - w * 0.03;
    out.dragAdd = Math.max(0, w - 0.55) * 0.32;
    return out;
  }
  if (compoundId === 'wet') {
    out.gripScale = 1 + Math.min(1, w / 0.65) * 0.14;
    out.brakeScale = 1 - w * 0.04;
    out.steerScale = 1.0;
    out.dragAdd = 0;
    return out;
  }
  // Slicks (Soft / Medium / Hard) lose grip, braking stability & turn-in bite on wet asphalt
  out.gripScale = 1 - w * 0.27;
  out.brakeScale = 1 - w * 0.28;
  out.steerScale = 1 - w * 0.14;
  out.dragAdd = w * 0.55;
  return out;
}

// Pre-allocated math helpers outside animation loop (zero GC)
const _camPosTarget = new THREE.Vector3();
const _camLookTarget = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _camForward = new THREE.Vector3();
const _camUp = new THREE.Vector3();
const _camUpBanked = new THREE.Vector3();

interface ClosestAiDriverInfo {
  id: string;
  code: string;
  flagCode: string;
}

interface ClosestAiLabelHandle {
  setDriver: (drv: ClosestAiDriverInfo | null) => void;
}

const ClosestAiLabelBadge = memo(
  forwardRef<HTMLDivElement, { handleRef: MutableRefObject<ClosestAiLabelHandle | null> }>(
    function ClosestAiLabelBadge({ handleRef }, ref) {
      const [driver, setDriver] = useState<ClosestAiDriverInfo | null>(null);
      useImperativeHandle(
        handleRef,
        () => ({
          setDriver: (next) => {
            setDriver((prev) => {
              if (!prev && !next) return prev;
              if (prev && next && prev.id === next.id && prev.code === next.code && prev.flagCode === next.flagCode) {
                return prev;
              }
              return next;
            });
          },
        }),
        []
      );
      return (
        <div
          ref={ref}
          style={{
            opacity: 0,
            transform: 'translate3d(-9999px, -9999px, 0) translate(-50%, -100%)',
            willChange: 'transform, opacity',
          }}
          className="absolute top-0 left-0 inline-flex items-center gap-1 px-1.5 py-[2px] rounded-[4px] bg-[#0a101b]/88 border border-white/22 shadow-sm select-none"
        >
          {driver ? (
            <>
              <CountryFlag code={driver.flagCode} size="xs" />
              <span className="font-display text-[10px] font-extrabold tracking-wider text-white/95 leading-none">
                {driver.code}
              </span>
            </>
          ) : null}
        </div>
      );
    }
  )
);

// 2D OBB SAT footprint matching the F1 car chassis/wheels (2.02m wide x 4.76m long)
const CAR_HALF_W = 1.01;
const CAR_HALF_L = 2.38;
const CAR_BROADPHASE_SQ = (CAR_HALF_W * CAR_HALF_W + CAR_HALF_L * CAR_HALF_L) * 4.15;
const _satAxesX = [0, 0, 0, 0];
const _satAxesZ = [0, 0, 0, 0];

// F1 Chassis, Mass, Low Forward CoM, 55/45 Brake Bias & Speed-Squared Aero Reference Spec
const F1_CHASSIS_SPEC = {
  massKg: 800,
  simMassScale: 1.07,
  comHeightM: 0.28,
  comFrontBias: 0.525,
  baseBrakeFrontBias: 0.55,
  aeroDownforceCoeff: 0.000274, // F_downforce = v^2 * C_aero (~2.30 G at ~330 km/h, ~0.13 G at 80 km/h)
} as const;

// 8-speed gearbox with slightly longer 1st/2nd/3rd ratios on slow-corner exits to prevent runaway wheelspin
const GEAR_THRESHOLDS = [0, 78, 126, 170, 212, 248, 278, 298, 358];
const GEAR_MIN_RPM = [4800, 8200, 9000, 9600, 10100, 10450, 10700, 10850];

interface GearRpmResult {
  gear: number;
  rpm: number;
  ratio: number;
}
const _gearRpmOut: GearRpmResult = { gear: 1, rpm: 4800, ratio: 0 };
const _lanPresentSlots = new Set<number>();

function getGearAndRpm(
  speedKph: number,
  prevGear?: number,
  throttleActive = true,
  out: GearRpmResult = _gearRpmOut
): GearRpmResult {
  let gear = 1;
  if (typeof prevGear === 'number' && prevGear >= 1 && prevGear <= 8) {
    gear = prevGear;
    const downHyst = throttleActive ? 7.5 : 3.0;
    while (gear < 8 && speedKph >= GEAR_THRESHOLDS[gear]) {
      gear++;
    }
    while (gear > 1 && speedKph < GEAR_THRESHOLDS[gear - 1] - downHyst) {
      gear--;
    }
  } else {
    for (let g = 1; g <= 8; g++) {
      if (speedKph >= GEAR_THRESHOLDS[g - 1]) gear = g;
    }
  }
  const low = GEAR_THRESHOLDS[gear - 1];
  const high = GEAR_THRESHOLDS[gear];
  const ratio = Math.max(0, Math.min(1, (speedKph - low) / Math.max(1, high - low)));
  const minRpm = GEAR_MIN_RPM[gear - 1];
  out.gear = gear;
  out.rpm = Math.round(minRpm + ratio * (12700 - minRpm));
  out.ratio = ratio;
  return out;
}

function getTopGearRpmBreath(gear: number, throttleActive: boolean, elapsedMs: number): number {
  if (gear !== 8 || !throttleActive) return 0;
  return Math.round(Math.sin(elapsedMs * 0.0054) * 38 + Math.sin(elapsedMs * 0.0141) * 20);
}

export const RaceViewport = memo(function RaceViewport({
  screen,
  sessionType = 'race',
  enableFormationLap = false,
  skipFormationRef,
  startingGridOrder,
  raceSeed,
  teams,
  selectedTeamIndex,
  selectedDriverIndex,
  totalLaps,
  settings,
  paused,
  tcamPreviewActive = false,
  photoModeActive = false,
  photoControlModeRef,
  photoHeightOffsetRef,
  photoPitchTiltRef,
  photoResetToken = 0,
  photoCaptureRef,
  steerResetToken,
  inputRef,
  pendingPitCompoundRef,
  manualPitControlRef,
  rearViewActiveRef,
  startLightsSyncRef,
  startFromPresentationRef,
  syncPreRaceCompoundRef,
  onPitStopComplete,
  onPreRaceWeather,
  onMinimapReady,
  onLoadProgress,
  onSceneReady,
  onSceneError,
  onTelemetry,
  onRaceFinished,
  onQualifyingFinished,
  onTimeTrialFinished,
  lanBridge = null,
}: RaceViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const singleAiLabelElRef = useRef<HTMLDivElement | null>(null);
  const closestAiLabelHandleRef = useRef<ClosestAiLabelHandle | null>(null);
  const tcamWheelOverlayRef = useRef<HTMLDivElement | null>(null);
  const tcamWheelGearRef = useRef<HTMLSpanElement | null>(null);
  const tcamWheelSpeedRef = useRef<HTMLSpanElement | null>(null);
  const screenRef = useRef(screen);
  const sessionTypeRef = useRef<RaceSessionType>(sessionType);
  const startLightsSyncRefRef = useRef(startLightsSyncRef);
  startLightsSyncRefRef.current = startLightsSyncRef;
  const startFromPresentationRefRef = useRef(startFromPresentationRef);
  startFromPresentationRefRef.current = startFromPresentationRef;
  const syncPreRaceCompoundRefRef = useRef(syncPreRaceCompoundRef);
  syncPreRaceCompoundRefRef.current = syncPreRaceCompoundRef;
  const enteredFromPresentationSeedRef = useRef<number | null>(null);
  const enableFormationLapRef = useRef(enableFormationLap);
  const startingGridOrderRef = useRef<string[] | undefined>(startingGridOrder);
  const raceSeedRef = useRef(raceSeed);
  const settingsRef = useRef(settings);
  const pausedRef = useRef(paused);
  const tcamPreviewActiveRef = useRef(tcamPreviewActive);
  const photoModeActiveRef = useRef(photoModeActive);
  const photoControlModePropRef = useRef(photoControlModeRef);
  const photoHeightOffsetPropRef = useRef(photoHeightOffsetRef);
  const photoPitchTiltPropRef = useRef(photoPitchTiltRef);
  const photoResetTokenRef = useRef(photoResetToken);
  const photoCapturePropRef = useRef(photoCaptureRef);
  const steerResetTokenRef = useRef(steerResetToken);
  const resetPlayerSteerRef = useRef<(() => void) | null>(null);
  const totalLapsRef = useRef(totalLaps);
  const teamsRef = useRef(teams);
  const selectedTeamIdxRef = useRef(selectedTeamIndex);
  const selectedDriverIdxRef = useRef(selectedDriverIndex);
  const manualPitControlRefRef = useRef(manualPitControlRef);
  manualPitControlRefRef.current = manualPitControlRef;
  const onPitStopCompleteRef = useRef(onPitStopComplete);
  const onPreRaceWeatherRef = useRef(onPreRaceWeather);
  const onTelemetryRef = useRef(onTelemetry);
  const onRaceFinishedRef = useRef(onRaceFinished);
  const onQualifyingFinishedRef = useRef(onQualifyingFinished);
  const onTimeTrialFinishedRef = useRef(onTimeTrialFinished);
  const onMinimapReadyRef = useRef(onMinimapReady);
  const onLoadProgressRef = useRef(onLoadProgress);
  const onSceneReadyRef = useRef(onSceneReady);
  const onSceneErrorRef = useRef(onSceneError);
  const lanBridgeRef = useRef<LanRaceBridge | null>(lanBridge);
  lanBridgeRef.current = lanBridge;

  screenRef.current = screen;
  sessionTypeRef.current = sessionType;
  enableFormationLapRef.current = enableFormationLap;
  startingGridOrderRef.current = startingGridOrder;
  raceSeedRef.current = raceSeed;
  settingsRef.current = settings;
  pausedRef.current = paused;
  tcamPreviewActiveRef.current = tcamPreviewActive;
  photoModeActiveRef.current = photoModeActive;
  photoControlModePropRef.current = photoControlModeRef;
  photoHeightOffsetPropRef.current = photoHeightOffsetRef;
  photoPitchTiltPropRef.current = photoPitchTiltRef;
  photoResetTokenRef.current = photoResetToken;
  photoCapturePropRef.current = photoCaptureRef;
  steerResetTokenRef.current = steerResetToken;
  totalLapsRef.current = totalLaps;
  teamsRef.current = teams;
  selectedTeamIdxRef.current = selectedTeamIndex;
  selectedDriverIdxRef.current = selectedDriverIndex;
  onPitStopCompleteRef.current = onPitStopComplete;
  onPreRaceWeatherRef.current = onPreRaceWeather;
  onTelemetryRef.current = onTelemetry;
  onRaceFinishedRef.current = onRaceFinished;
  onQualifyingFinishedRef.current = onQualifyingFinished;
  onTimeTrialFinishedRef.current = onTimeTrialFinished;
  onMinimapReadyRef.current = onMinimapReady;
  onLoadProgressRef.current = onLoadProgress;
  onSceneReadyRef.current = onSceneReady;
  onSceneErrorRef.current = onSceneError;

  const trackRef = useRef<BuiltTrack | null>(null);
  const racerRigsRef = useRef<CarRig[]>([]);
  const resetRaceRef = useRef<((rerollWeather: boolean) => void) | null>(null);
  const lastWeatherRollSeedRef = useRef<number | null>(null);
  const sceneReadyRef = useRef(false);
  const prevCameraModeRef = useRef<CameraMode>(settings.cameraMode);
  const prevRearViewRef = useRef<boolean>(false);

  // Sync racing line visibility, Halo visibility & audio toggle immediately (audio only plays when race is active)
  useEffect(() => {
    if (trackRef.current) {
      trackRef.current.setRacingLineVisible(settings.racingLineEnabled);
    }
    const rigs = racerRigsRef.current;
    for (let i = 0; i < rigs.length; i++) {
      rigs[i].setHaloVisible(settings.haloEnabled);
    }
    raceAudio.setEnabled(settings.soundEnabled);
  }, [settings.racingLineEnabled, settings.haloEnabled, settings.soundEnabled]);

  // Sync floating pit box indicator color immediately if team or custom bodywork color changes
  useEffect(() => {
    if (trackRef.current) {
      trackRef.current.setActivePitTeam(
        selectedTeamIndex,
        teams[selectedTeamIndex]?.primaryColor
      );
    }
  }, [teams, selectedTeamIndex]);

  // Immediately clear internal player steering state on reset token, mode switch, or pause
  useEffect(() => {
    resetPlayerSteerRef.current?.();
  }, [steerResetToken, settings.steeringMode, paused, screen]);

  // Reset grid whenever raceSeed changes or entering racing from loading/garage
  useEffect(() => {
    if (screen === 'racing' && sceneReadyRef.current && resetRaceRef.current) {
      if (enteredFromPresentationSeedRef.current === raceSeed) {
        enteredFromPresentationSeedRef.current = null;
        return;
      }
      const reroll = lastWeatherRollSeedRef.current !== raceSeed;
      resetRaceRef.current(reroll);
    }
  }, [raceSeed, screen]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    sceneReadyRef.current = false;
    raceAudio.setRaceActive(false);

    let disposed = false;
    let frameId = 0;
    let frameTimerId = 0;
    let rearWarmupTimerId = 0;
    let rearWarmupRafId = 0;
    let rearWarmupDelayTimerId = 0;
    let postGridAudioRafId = 0;
    let bgAiTimerId = 0;
    let contextLostTimerId = 0;
    let firstPresentationRendered = false;
    let firstGridFrameRendered = false;
    let deferBgAiUntilFirstGridFrame = false;
    let deferRearWarmupUntilAfterGrid = false;
    let deferRaceAudioUnlockUntilAfterGrid = false;
    let postStartVisualSyncPending = false;
    let presentationDirty = true;
    let rearViewWarmupDone = false;
    let loadStage = 'init';
    const nowPerf = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
    const loadStartMs = nowPerf();
    const loadTiming = {
      circuitId: settingsRef.current.circuitId,
      sessionType: sessionTypeRef.current,
      trackPrepCacheHit: false,
      trackCacheHit: false,
      dataMs: 0,
      envAndTexturesMs: 0,
      geometryMs: 0,
      playerCarMs: 0,
      shadersWarmupMs: 0,
      presentationMountMs: 0,
      totalToPresentationMs: 0,
      rearWarmupMs: 0,
      bgAiCarsMs: 0,
      bgAiCarsCount: 0,
    };
    let activeCleanup: (() => void) | null = null;
    let renderer: THREE.WebGLRenderer | null = null;
    let envTex: THREE.Texture | null = null;
    let shadowTex: THREE.Texture | null = null;
    let track: BuiltTrack | null = null;
    let resizeObserver: ResizeObserver | null = null;

    const markLoadStage = (stage: string) => {
      loadStage = stage;
      if (!disposed) {
        const elapsed = Math.round(nowPerf() - loadStartMs);
        console.debug(`[RaceLoad] ${stage} (${elapsed}ms)`);
      }
    };
    const reportProgress = (pct: number) => {
      if (disposed) return;
      onLoadProgressRef.current?.(Math.max(0, Math.min(100, Math.round(pct))));
    };
    const yieldToPaint = (): Promise<void> =>
      new Promise<void>((resolve) => {
        if (disposed) {
          resolve();
          return;
        }
        let settled = false;
        let postRafTid = 0;
        const finish = () => {
          if (settled) return;
          settled = true;
          if (postRafTid) {
            window.clearTimeout(postRafTid);
            postRafTid = 0;
          }
          window.clearTimeout(fallbackTid);
          resolve();
        };
        const fallbackTid = window.setTimeout(finish, 40);
        if (typeof requestAnimationFrame === 'function') {
          requestAnimationFrame(() => {
            if (settled) return;
            postRafTid = window.setTimeout(finish, 0);
          });
        }
      });
    const clearPendingTimers = () => {
      if (frameId) {
        cancelAnimationFrame(frameId);
        frameId = 0;
      }
      if (frameTimerId) {
        window.clearTimeout(frameTimerId);
        frameTimerId = 0;
      }
      if (rearWarmupRafId) {
        cancelAnimationFrame(rearWarmupRafId);
        rearWarmupRafId = 0;
      }
      if (rearWarmupTimerId) {
        window.clearTimeout(rearWarmupTimerId);
        rearWarmupTimerId = 0;
      }
      if (rearWarmupDelayTimerId) {
        window.clearTimeout(rearWarmupDelayTimerId);
        rearWarmupDelayTimerId = 0;
      }
      if (postGridAudioRafId) {
        cancelAnimationFrame(postGridAudioRafId);
        postGridAudioRafId = 0;
      }
      if (bgAiTimerId) {
        window.clearTimeout(bgAiTimerId);
        bgAiTimerId = 0;
      }
      if (contextLostTimerId) {
        window.clearTimeout(contextLostTimerId);
        contextLostTimerId = 0;
      }
    };
    const isSoftwareGl = detectSoftwareWebGL();
    const isMobileViewport =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(pointer: coarse)').matches ||
        Math.min(window.innerWidth, window.innerHeight) <= 768);
    try {
      renderer = createStudioRenderer(
        container,
        isSoftwareGl,
        settingsRef.current.graphics?.preset !== 'low'
      );
    } catch (err) {
      console.error('Failed to create Race WebGLRenderer:', err);
      onSceneErrorRef.current('WebGL initialization failed');
      return;
    }

    const isNightRace =
      settingsRef.current.circuitId === 'bahrain' ||
      settingsRef.current.circuitId === 'singapore' ||
      settingsRef.current.circuitId === 'abuDhabi';
    const isSingapore = settingsRef.current.circuitId === 'singapore';
    const baseFogHex = isNightRace ? 0x090f1d : TRACK_LIGHTING.fogHex;
    const baseFogDensity = isSingapore
      ? 0.00070
      : isNightRace
        ? 0.00056
        : TRACK_LIGHTING.fogDensity;

    const activeRenderer = renderer;
    const initialPr = resolveTargetPixelRatio(
      isSoftwareGl,
      isMobileViewport,
      settingsRef.current.graphics?.resolutionScale ?? 'normal'
    );
    activeRenderer.setPixelRatio(initialPr);
    if (isMobileViewport && !isSoftwareGl) {
      activeRenderer.shadowMap.type = THREE.PCFShadowMap;
    }
    activeRenderer.toneMappingExposure = isNightRace ? 1.12 : 0.96;
    activeRenderer.setClearColor(baseFogHex, 1);
    container.appendChild(activeRenderer.domElement);

    let contextLost = false;
    let restoreEnvAndTextures: (() => void) | null = null;
    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
      invalidateBuiltTrackCache(false);
      raceAudio.stop();
      console.warn(`[RaceLoad] WebGL context lost during stage "${loadStage}"`);
      if (!contextLostTimerId && !disposed) {
        contextLostTimerId = window.setTimeout(() => {
          contextLostTimerId = 0;
          if (!disposed && contextLost && !firstPresentationRendered) {
            onSceneErrorRef.current('WebGL context lost while loading track presentation');
          }
        }, 2000);
      }
    };
    const onContextRestored = () => {
      if (disposed) return;
      contextLost = false;
      if (contextLostTimerId) {
        window.clearTimeout(contextLostTimerId);
        contextLostTimerId = 0;
      }
      try {
        activeRenderer.state.reset();
      } catch {
        // ignore if context is still settling
      }
      restoreEnvAndTextures?.();
      presentationDirty = true;
    };
    activeRenderer.domElement.addEventListener('webglcontextlost', onContextLost);
    activeRenderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const disposeRendererOnly = () => {
      clearPendingTimers();
      activeRenderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      activeRenderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      activeRenderer.dispose();
      if (activeRenderer.domElement.parentElement === container) {
        container.removeChild(activeRenderer.domElement);
      }
    };

    const initScene = async () => {
      markLoadStage('init-start');
      reportProgress(14);
      if (disposed) {
        disposeRendererOnly();
        return;
      }

      const scene = new THREE.Scene();
      const skyHorizonColor = new THREE.Color(baseFogHex);
      scene.background = skyHorizonColor;
      scene.fog = new THREE.FogExp2(baseFogHex, baseFogDensity);

    // Lightweight atmospheric sky dome so distant mountains & clouds blend softly into the sky horizon
    const skyRadius = isSingapore ? 1320 : 2050;
    const skyGeo = new THREE.SphereGeometry(skyRadius, 24, 12);
    const skyPos = skyGeo.attributes.position;
    const skyColors = new Float32Array(skyPos.count * 3);
    const skyCol = new THREE.Color();
    const colHorizonDry = new THREE.Color(baseFogHex);
    const colMidSkyDry = new THREE.Color(isNightRace ? 0x050914 : 0x469fed);
    const colZenithDry = new THREE.Color(isNightRace ? 0x02040a : 0x1f6dc2);
    const colHorizonRain = new THREE.Color(isNightRace ? 0x131d30 : 0x6b8096);
    const colMidSkyRain = new THREE.Color(isNightRace ? 0x0b1220 : 0x52657a);
    const colZenithRain = new THREE.Color(isNightRace ? 0x060a14 : 0x3a4a5c);
    const colHorizon = new THREE.Color();
    const colMidSky = new THREE.Color();
    const colZenith = new THREE.Color();
    const skyColorAttr = new THREE.BufferAttribute(skyColors, 3);
    skyGeo.setAttribute('color', skyColorAttr);
    const skyMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    });
    const skyDome = new THREE.Mesh(skyGeo, skyMat);
    scene.add(skyDome);

    const updateSkyDomeColors = (wetBlend: number) => {
      const b = THREE.MathUtils.clamp(wetBlend, 0, 1);
      colHorizon.copy(colHorizonDry).lerp(colHorizonRain, b);
      colMidSky.copy(colMidSkyDry).lerp(colMidSkyRain, b);
      colZenith.copy(colZenithDry).lerp(colZenithRain, b);
      for (let i = 0; i < skyPos.count; i++) {
        const ny = THREE.MathUtils.clamp(skyPos.getY(i) / skyRadius, 0, 1);
        if (ny < 0.24) {
          skyCol.copy(colHorizon).lerp(colMidSky, ny / 0.24);
        } else {
          skyCol.copy(colMidSky).lerp(colZenith, (ny - 0.24) / 0.76);
        }
        skyColors[i * 3] = skyCol.r;
        skyColors[i * 3 + 1] = skyCol.g;
        skyColors[i * 3 + 2] = skyCol.b;
      }
      skyColorAttr.needsUpdate = true;
      skyHorizonColor.copy(colHorizon);
      (scene.fog as THREE.FogExp2).color.copy(colHorizon);
      (scene.fog as THREE.FogExp2).density = THREE.MathUtils.lerp(
        baseFogDensity,
        isSingapore ? 0.00102 : isNightRace ? 0.00095 : 0.00112,
        b
      );
      activeRenderer.setClearColor(colHorizon, 1);
    };
    updateSkyDomeColors(0);

    // Ultra-lightweight single-draw-call 3D rain streaks wrapped smoothly around camera
    const RAIN_COUNT = 180;
    const rainLocalOffsets = new Float32Array(RAIN_COUNT * 3);
    const rainPositions = new Float32Array(RAIN_COUNT * 6);
    for (let i = 0; i < RAIN_COUNT; i++) {
      rainLocalOffsets[i * 3] = (Math.random() - 0.5) * 60;
      rainLocalOffsets[i * 3 + 1] = Math.random() * 22;
      rainLocalOffsets[i * 3 + 2] = (Math.random() - 0.5) * 60;
    }
    const rainGeo = new THREE.BufferGeometry();
    const rainPosAttr = new THREE.BufferAttribute(rainPositions, 3);
    rainGeo.setAttribute('position', rainPosAttr);
    const rainMat = new THREE.LineBasicMaterial({
      color: 0xdbeafe,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    const rainLines = new THREE.LineSegments(rainGeo, rainMat);
    rainLines.frustumCulled = false;
    rainLines.visible = false;
    scene.add(rainLines);

    // Subtle single-draw-call water spray wake behind cars in rain/wet conditions (fixed zero-GC pool, capped for packed starts)
    const SPRAY_PER_CAR = 7;
    const MAX_SPRAY_CARS = 12;
    const SPRAY_TOTAL = SPRAY_PER_CAR * MAX_SPRAY_CARS;
    const sprayPositions = new Float32Array(SPRAY_TOTAL * 3);
    const sprayVelocities = new Float32Array(SPRAY_TOTAL * 3);
    const sprayAges = new Float32Array(SPRAY_TOTAL);
    const sprayMaxAges = new Float32Array(SPRAY_TOTAL);
    const sprayAlphas = new Float32Array(SPRAY_TOTAL);
    const spraySizes = new Float32Array(SPRAY_TOTAL);
    for (let s = 0; s < SPRAY_TOTAL; s++) {
      sprayAges[s] = -99;
      sprayMaxAges[s] = 0.28;
      sprayAlphas[s] = 0;
      spraySizes[s] = 1.0;
    }
    const sprayGeo = new THREE.BufferGeometry();
    const sprayPosAttr = new THREE.BufferAttribute(sprayPositions, 3);
    const sprayAlphaAttr = new THREE.BufferAttribute(sprayAlphas, 1);
    const spraySizeAttr = new THREE.BufferAttribute(spraySizes, 1);
    sprayPosAttr.setUsage(THREE.DynamicDrawUsage);
    sprayAlphaAttr.setUsage(THREE.DynamicDrawUsage);
    spraySizeAttr.setUsage(THREE.DynamicDrawUsage);
    sprayGeo.setAttribute('position', sprayPosAttr);
    sprayGeo.setAttribute('aAlpha', sprayAlphaAttr);
    sprayGeo.setAttribute('aSize', spraySizeAttr);

    const sprayCanvas = document.createElement('canvas');
    sprayCanvas.width = 64;
    sprayCanvas.height = 64;
    const sprayCtx = sprayCanvas.getContext('2d');
    if (sprayCtx) {
      const grad = sprayCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
      grad.addColorStop(0, 'rgba(235, 245, 255, 0.96)');
      grad.addColorStop(0.42, 'rgba(220, 236, 252, 0.56)');
      grad.addColorStop(0.76, 'rgba(205, 224, 245, 0.16)');
      grad.addColorStop(1, 'rgba(205, 224, 245, 0)');
      sprayCtx.fillStyle = grad;
      sprayCtx.fillRect(0, 0, 64, 64);
    }
    const sprayTex = new THREE.CanvasTexture(sprayCanvas);
    sprayTex.colorSpace = THREE.SRGBColorSpace;
    sprayTex.needsUpdate = true;

    const sprayMat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: sprayTex },
        uHeightHalf: {
          value: Math.max(
            120,
            (container.clientHeight || 390) * activeRenderer.getPixelRatio() * 0.5
          ),
        },
        uFogColor: { value: new THREE.Color(TRACK_LIGHTING.fogHex) },
        uFogDensity: { value: TRACK_LIGHTING.fogDensity },
      },
      vertexShader: `
        attribute float aAlpha;
        attribute float aSize;
        uniform float uHeightHalf;
        uniform float uFogDensity;
        varying float vAlpha;
        varying float vFogFactor;
        void main() {
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          float dist = -mvPosition.z;
          float nearFade = smoothstep(2.4, 5.8, dist);
          vAlpha = aAlpha * nearFade;
          float fogDist = max(0.0, dist);
          vFogFactor = 1.0 - exp(-uFogDensity * uFogDensity * fogDist * fogDist);
          gl_PointSize = clamp(aSize * (uHeightHalf / max(1.0, dist)), 1.5, 56.0);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform sampler2D uMap;
        uniform vec3 uFogColor;
        varying float vAlpha;
        varying float vFogFactor;
        void main() {
          if (vAlpha <= 0.004) discard;
          vec4 tex = texture2D(uMap, gl_PointCoord);
          float alpha = tex.a * vAlpha;
          if (alpha <= 0.004) discard;
          vec3 mistColor = mix(tex.rgb, uFogColor, clamp(vFogFactor, 0.0, 0.85));
          gl_FragColor = vec4(mistColor, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      depthTest: true,
    });
    const sprayPoints = new THREE.Points(sprayGeo, sprayMat);
    sprayPoints.frustumCulled = false;
    sprayPoints.visible = false;
    scene.add(sprayPoints);

    const camera = new THREE.PerspectiveCamera(
      67,
      (container.clientWidth || 844) / (container.clientHeight || 390),
      0.1,
      isSingapore ? 1450 : 2600
    );

    let lastSizeW = container.clientWidth || window.innerWidth;
    let lastSizeH = container.clientHeight || window.innerHeight;
    let lastPixelRatio = activeRenderer.getPixelRatio();

    const handleResize = () => {
      if (!container || !activeRenderer || disposed) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      if (w <= 0 || h <= 0) return;
      const targetPr = resolveTargetPixelRatio(
        isSoftwareGl,
        isMobileViewport,
        settingsRef.current.graphics?.resolutionScale ?? 'normal'
      );
      if (w === lastSizeW && h === lastSizeH && targetPr === lastPixelRatio) return;
      lastSizeW = w;
      lastSizeH = h;
      lastPixelRatio = targetPr;
      activeRenderer.setPixelRatio(targetPr);
      sprayMat.uniforms.uHeightHalf.value = Math.max(120, h * targetPr * 0.5);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      lastAppliedCameraFov = camera.fov;
      activeRenderer.setSize(w, h);
      if (sceneReadyRef.current) {
        presentationDirty = true;
        if (screenRef.current === 'loading') {
          activeRenderer.render(scene, camera);
          presentationDirty = false;
        }
      }
    };
    window.addEventListener('resize', handleResize);
    resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    resizeObserver?.observe(container);

    const racers: RacerEntity[] = [];
    let sunLight: THREE.DirectionalLight;
    let hemiLight: THREE.HemisphereLight;
    let nightFillLight: THREE.PointLight | null = null;
    const hemiSkyDry = new THREE.Color(isNightRace ? 0xe6f0ff : TRACK_LIGHTING.hemiSkyHex);
    const hemiSkyRain = new THREE.Color(isNightRace ? 0xb4c4d8 : 0xa9bdd1);
    const sunColorDry = new THREE.Color(isNightRace ? 0xfff8e8 : TRACK_LIGHTING.sunColorHex);
    const sunColorRain = new THREE.Color(isNightRace ? 0xdde6f2 : 0xdce6f2);

    try {
      // 1. Glare-free Outdoor Environment & Balanced Key/Fill Lighting (synchronized with terrain/floodlight calibration)
      const envStartMs = nowPerf();
      envTex = applyOutdoorEnvironment(scene, activeRenderer, isNightRace);
      loadTiming.envAndTexturesMs += Math.round(nowPerf() - envStartMs);

      hemiLight = new THREE.HemisphereLight(
        isNightRace ? 0xe6f0ff : TRACK_LIGHTING.hemiSkyHex,
        isNightRace
          ? isSingapore
            ? 0x404c60
            : 0x57442d
          : TRACK_LIGHTING.hemiGroundHex,
        isSingapore ? 1.24 : isNightRace ? 1.18 : TRACK_LIGHTING.hemiIntensity
      );
      scene.add(hemiLight);

      const [sunOx, sunOy, sunOz] = TRACK_LIGHTING.sunOffset;
      sunLight = new THREE.DirectionalLight(
        isNightRace ? 0xfff8e8 : TRACK_LIGHTING.sunColorHex,
        isSingapore ? 2.75 : isNightRace ? 2.65 : TRACK_LIGHTING.sunIntensity
      );
      sunLight.position.set(sunOx, sunOy, sunOz);
      if (!isSoftwareGl) {
        sunLight.castShadow = true;
        const shadowRes = isMobileViewport ? 512 : 1024;
        sunLight.shadow.mapSize.set(shadowRes, shadowRes);
        sunLight.shadow.camera.near = 20;
        sunLight.shadow.camera.far = isMobileViewport ? 360 : 520;
        const d = isMobileViewport ? 68 : 120;
        sunLight.shadow.camera.left = -d;
        sunLight.shadow.camera.right = d;
        sunLight.shadow.camera.top = d;
        sunLight.shadow.camera.bottom = -d;
        sunLight.shadow.bias = -0.0005;
        sunLight.shadow.normalBias = 0.024;
      }
      scene.add(sunLight);
      scene.add(sunLight.target);

      if (isSingapore) {
        // Single zero-shadow overhead floodlight fill tracking player car for crisp nearby night illumination
        nightFillLight = new THREE.PointLight(0xfff6e0, 14, 92, 1.0);
        nightFillLight.castShadow = false;
        scene.add(nightFillLight);
      }

      markLoadStage('env-lighting');
      reportProgress(28);
      await yieldToPaint();
      if (disposed) {
        window.removeEventListener('resize', handleResize);
        resizeObserver?.disconnect();
        nightFillLight?.dispose();
        envTex?.dispose();
        skyGeo.dispose();
        skyMat.dispose();
        rainGeo.dispose();
        rainMat.dispose();
        sprayGeo.dispose();
        sprayMat.dispose();
        sprayTex.dispose();
        disposeRendererOnly();
        return;
      }

      // 2. Acquire Selected Circuit Track (reuses cached geometries, base materials & textures when available)
      const dataStartMs = nowPerf();
      loadTiming.trackPrepCacheHit = getCachedTrackPrep(settingsRef.current.circuitId) !== null;
      loadTiming.dataMs = Math.round(nowPerf() - dataStartMs);

      const maxAniso = activeRenderer.capabilities.getMaxAnisotropy();
      setCarTextureAnisotropy(maxAniso);
      const geoStartMs = nowPerf();
      const acquiredTrack = acquireCachedCircuitTrack(
        settingsRef.current.circuitId,
        maxAniso,
        !isSoftwareGl
      );
      track = acquiredTrack.track;
      loadTiming.trackCacheHit = acquiredTrack.cacheHit;
      loadTiming.geometryMs = Math.round(nowPerf() - geoStartMs);

      track.setRacingLineVisible(settingsRef.current.racingLineEnabled);
      scene.add(track.group);
      trackRef.current = track;
      onMinimapReadyRef.current(track.minimapPath);

      const shadowTexStartMs = nowPerf();
      shadowTex = createContactShadowTexture();
      loadTiming.envAndTexturesMs += Math.round(nowPerf() - shadowTexStartMs);

      restoreEnvAndTextures = () => {
        if (disposed) return;
        try {
          const oldEnv = envTex;
          envTex = applyOutdoorEnvironment(scene, activeRenderer, isNightRace);
          if (oldEnv && oldEnv !== envTex) {
            oldEnv.dispose();
          }
          if (shadowTex) shadowTex.needsUpdate = true;
          markAllLiveryTexturesDirty();
          markSharedCarTexturesDirty();
          for (let i = 0; i < racers.length; i++) {
            racers[i].rig.refreshTextures();
          }
          if (sunLight.castShadow) {
            sunLight.shadow.needsUpdate = true;
          }
        } catch (restoreErr) {
          console.warn('Race context restore warning:', restoreErr);
        }
      };

      markLoadStage(acquiredTrack.cacheHit ? 'track-cache-hit' : 'track-built');
      reportProgress(58);
      await yieldToPaint();
      if (disposed) {
        window.removeEventListener('resize', handleResize);
        resizeObserver?.disconnect();
        nightFillLight?.dispose();
        envTex?.dispose();
        shadowTex?.dispose();
        skyGeo.dispose();
        skyMat.dispose();
        rainGeo.dispose();
        rainMat.dispose();
        sprayGeo.dispose();
        sprayMat.dispose();
        sprayTex.dispose();
        releaseCachedCircuitTrack(track);
        disposeRendererOnly();
        return;
      }
    } catch (err) {
      console.error('Failed to build 3D race track/environment:', err);
      onSceneErrorRef.current('Track scene build failed');
      activeCleanup = () => {
        disposed = true;
        window.removeEventListener('resize', handleResize);
        resizeObserver?.disconnect();
        activeRenderer.domElement.removeEventListener('webglcontextlost', onContextLost);
        activeRenderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
        nightFillLight?.dispose();
        envTex?.dispose();
        shadowTex?.dispose();
        skyGeo.dispose();
        skyMat.dispose();
        rainGeo.dispose();
        rainMat.dispose();
        sprayGeo.dispose();
        sprayMat.dispose();
        sprayTex.dispose();
        releaseCachedCircuitTrack(track);
        activeRenderer.dispose();
        if (activeRenderer.domElement.parentElement === container) {
          container.removeChild(activeRenderer.domElement);
        }
      };
      return;
    }

    const activeTrack = track;
    const pitSide = activeTrack.pitSide;
    const isOnPitSide = (lat: number, threshold: number) =>
      pitSide < 0 ? lat <= -threshold : lat >= threshold;
    const { s1: s1Gate, s2: s2Gate, s3: s3Gate } = activeTrack.sectorGates;
    const totalTrackSamples = activeTrack.samples.length;
    const buildMaxCurvTable = (horizon: number) => {
      const table = new Float32Array(totalTrackSamples);
      for (let i = 0; i < totalTrackSamples; i++) {
        let maxC = 0;
        for (let k = 0; k <= horizon; k += 2) {
          const c = Math.abs(activeTrack.samples[(i + k) % totalTrackSamples].curvature);
          if (c > maxC) maxC = c;
        }
        table[i] = maxC;
      }
      return table;
    };
    const isMonza = activeTrack.circuitId === 'monza';
    const sampleArcM = activeTrack.totalLength / totalTrackSamples;
    const maxCurvEasy = buildMaxCurvTable(isMonza ? 24 : 20);
    const localCurvShort = buildMaxCurvTable(Math.max(4, Math.min(8, Math.round(28 / sampleArcM))));

    // Precompute true track & racing-line corner geometry (radius, turn closure, chicanes, exit openness) — zero per-frame cost
    const kappaCenter = new Float32Array(totalTrackSamples);
    const rlXArr = new Float64Array(totalTrackSamples);
    const rlZArr = new Float64Array(totalTrackSamples);
    for (let i = 0; i < totalTrackSamples; i++) {
      const s = activeTrack.samples[i];
      kappaCenter[i] = s.curvature / 32;
      const rlOff = activeTrack.racingOffsets[i] ?? 0;
      rlXArr[i] = s.point.x + s.right.x * rlOff;
      rlZArr[i] = s.point.z + s.right.z * rlOff;
    }

    const kappaRLRaw = new Float32Array(totalTrackSamples);
    const kappaRLSmooth = new Float32Array(totalTrackSamples);
    for (let i = 0; i < totalTrackSamples; i++) {
      const iPrev = (i - 1 + totalTrackSamples) % totalTrackSamples;
      const iNext = (i + 1) % totalTrackSamples;
      const dx1 = rlXArr[i] - rlXArr[iPrev];
      const dz1 = rlZArr[i] - rlZArr[iPrev];
      const len1 = Math.hypot(dx1, dz1) || 1;
      const dx2 = rlXArr[iNext] - rlXArr[i];
      const dz2 = rlZArr[iNext] - rlZArr[i];
      const len2 = Math.hypot(dx2, dz2) || 1;
      const crossY = (dx1 / len1) * (dz2 / len2) - (dz1 / len1) * (dx2 / len2);
      const stepDistRL = (len1 + len2) * 0.5;
      kappaRLRaw[i] = crossY / Math.max(1.0, stepDistRL);
    }
    for (let i = 0; i < totalTrackSamples; i++) {
      const iPrev = (i - 1 + totalTrackSamples) % totalTrackSamples;
      const iNext = (i + 1) % totalTrackSamples;
      kappaRLSmooth[i] = kappaRLRaw[iPrev] * 0.2 + kappaRLRaw[i] * 0.6 + kappaRLRaw[iNext] * 0.2;
    }

    const closureFactor = new Float32Array(totalTrackSamples);
    const chicaneFactor = new Float32Array(totalTrackSamples);
    const cornerExitOpen = new Float32Array(totalTrackSamples);
    const closureHalf = Math.max(3, Math.min(9, Math.round(24 / Math.max(2.0, sampleArcM))));
    const chicaneHalf = Math.max(4, Math.min(11, Math.round(32 / Math.max(2.0, sampleArcM))));
    const exitBackSteps = Math.max(3, Math.min(9, Math.round(26 / Math.max(2.0, sampleArcM))));
    const exitAheadSteps = Math.max(4, Math.min(12, Math.round(36 / Math.max(2.0, sampleArcM))));

    for (let i = 0; i < totalTrackSamples; i++) {
      let netTurnRad = 0;
      for (let k = -closureHalf; k <= closureHalf; k++) {
        const idx = (i + k + totalTrackSamples) % totalTrackSamples;
        netTurnRad += kappaCenter[idx] * sampleArcM;
      }
      closureFactor[i] = THREE.MathUtils.clamp((Math.abs(netTurnRad) - 0.65) / 1.85, 0, 1);

      let maxPosK = 0;
      let maxNegK = 0;
      for (let k = -chicaneHalf; k <= chicaneHalf; k++) {
        const idx = (i + k + totalTrackSamples) % totalTrackSamples;
        const kc = kappaCenter[idx];
        if (kc > maxPosK) maxPosK = kc;
        if (-kc > maxNegK) maxNegK = -kc;
      }
      const opposingMinK = Math.min(maxPosK, maxNegK);
      const iPrev = (i - 1 + totalTrackSamples) % totalTrackSamples;
      const iNext = (i + 1) % totalTrackSamples;
      const dkds = Math.abs(kappaCenter[iNext] - kappaCenter[iPrev]) / Math.max(2.0, 2 * sampleArcM);
      chicaneFactor[i] = THREE.MathUtils.clamp(
        (opposingMinK - 0.011) / 0.026 + Math.max(0, dkds - 0.0012) * 140,
        0,
        1
      );

      let behindMaxK = 0;
      for (let k = 1; k <= exitBackSteps; k++) {
        const idx = (i - k + totalTrackSamples) % totalTrackSamples;
        const ak = Math.abs(kappaCenter[idx]);
        if (ak > behindMaxK) behindMaxK = ak;
      }
      let aheadMaxK = 0;
      for (let k = 1; k <= exitAheadSteps; k++) {
        const idx = (i + k) % totalTrackSamples;
        const ak = Math.abs(kappaCenter[idx]);
        if (ak > aheadMaxK) aheadMaxK = ak;
      }
      const cameFromCorner = THREE.MathUtils.clamp((behindMaxK - 0.016) / 0.028, 0, 1);
      const straightAhead = THREE.MathUtils.clamp((0.022 - aheadMaxK) / 0.014, 0, 1);
      cornerExitOpen[i] = cameFromCorner * straightAhead;
    }

    // Identify red racing-line braking & apex corner zones matching track.ts (aheadMaxCurv > 0.52)
    const redLineFactor = new Float32Array(totalTrackSamples);
    const yellowLineFactor = new Float32Array(totalTrackSamples);
    for (let i = 0; i < totalTrackSamples; i++) {
      let aheadMaxCurv = Math.abs(activeTrack.samples[i].curvature);
      for (let k = 0; k <= 26; k++) {
        const future = activeTrack.samples[(i + k) % totalTrackSamples];
        const weight = 1 - k * 0.016;
        aheadMaxCurv = Math.max(aheadMaxCurv, Math.abs(future.curvature) * weight);
      }
      redLineFactor[i] = THREE.MathUtils.smoothstep(aheadMaxCurv, 0.48, 0.62);
      yellowLineFactor[i] = THREE.MathUtils.smoothstep(aheadMaxCurv, 0.21, 0.42);
    }
    const redZoneAndExit = new Float32Array(totalTrackSamples);
    for (let i = 0; i < totalTrackSamples; i++) {
      let mx = redLineFactor[i];
      for (let k = 1; k <= 10; k++) {
        const prev = redLineFactor[(i - k + totalTrackSamples) % totalTrackSamples];
        mx = Math.max(mx, prev * (1 - k * 0.08));
      }
      redZoneAndExit[i] = mx;
    }

    // Precompute physics-calibrated cornering & braking envelopes and per-difficulty pace calibration
    const buildCornerSpeedRatioTableWithParams = (
      centerWeight: number,
      baseMechLat: number,
      kAero: number,
      envBrakeBase: number,
      envBrakeSlope: number,
      envAccel: number,
      closurePenalty: number,
      chicanePenalty: number,
      medBoost: number,
      minCornerSpeed: number,
      monzaBoost: boolean,
      redCurveBoost = 0,
      redMask: Float32Array = redLineFactor,
      redExitAccelGain = 0,
      yellowCurveBoost = 0
    ) => {
      const refStraight = 86.7;
      const vEnv = new Float32Array(totalTrackSamples);

      for (let i = 0; i < totalTrackSamples; i++) {
        const s = activeTrack.samples[i];
        const prev1 = (i - 1 + totalTrackSamples) % totalTrackSamples;
        const next1 = (i + 1) % totalTrackSamples;
        const kCenter = Math.max(
          Math.abs(kappaCenter[i]),
          Math.abs(kappaCenter[prev1]) * 0.88,
          Math.abs(kappaCenter[next1]) * 0.88
        );
        const kRL = Math.max(
          Math.abs(kappaRLSmooth[i]),
          Math.abs(kappaRLSmooth[prev1]) * 0.88,
          Math.abs(kappaRLSmooth[next1]) * 0.88
        );
        const kappaEff = Math.max(kRL, kCenter * centerWeight);

        if (kappaEff <= 0.0038 && chicaneFactor[i] < 0.15) {
          vEnv[i] = refStraight;
          continue;
        }

        const bankCornerMult = s.bankAngle !== 0 ? 1 + Math.abs(s.bankAngle) * 0.62 : 1;
        const denom = kappaEff - kAero;
        let vCorner = denom <= 0.0005 ? refStraight : Math.sqrt((baseMechLat * bankCornerMult) / denom);

        const closureScale = 1 - closureFactor[i] * closurePenalty;
        const chicaneScale = 1 - chicaneFactor[i] * chicanePenalty;
        vCorner *= closureScale * chicaneScale;

        const midLow = THREE.MathUtils.smoothstep(kappaEff, 0.0048, 0.0105);
        const midHigh = 1 - THREE.MathUtils.smoothstep(kappaEff, 0.022, 0.035);
        const mediumCornerBand = midLow * midHigh;
        if (mediumCornerBand > 0) {
          vCorner *= 1 + medBoost * mediumCornerBand;
        }

        if (monzaBoost && isMonza && kappaEff < 0.022) {
          vCorner = Math.min(refStraight, vCorner * 1.04);
        }
        const redWeight = redMask[i];
        const cornerGain = Math.max(
          redCurveBoost * redWeight,
          yellowCurveBoost * yellowLineFactor[i]
        );
        if (cornerGain > 0) {
          vCorner *= 1 + cornerGain;
        }
        const minRedCorner = minCornerSpeed * (1 + redCurveBoost * 0.85 * redWeight);
        vEnv[i] = THREE.MathUtils.clamp(vCorner, minRedCorner, refStraight);
      }

      const effEnvBrakeBase = envBrakeBase * (1 + redCurveBoost * 0.55);
      for (let pass = 0; pass < 2; pass++) {
        for (let step = totalTrackSamples - 1; step >= 0; step--) {
          const nextIdx = (step + 1) % totalTrackSamples;
          const vNext = vEnv[nextIdx];
          const vNorm = THREE.MathUtils.clamp(vNext / refStraight, 0, 1);
          const envBrake = effEnvBrakeBase + envBrakeSlope * vNorm;
          const vMaxStep = Math.sqrt(vNext * vNext + 2 * envBrake * sampleArcM);
          if (vMaxStep < vEnv[step]) {
            vEnv[step] = vMaxStep;
          }
        }
      }

      for (let step = 0; step < totalTrackSamples; step++) {
        const prevIdx = (step - 1 + totalTrackSamples) % totalTrackSamples;
        const vPrev = vEnv[prevIdx];
        const effEnvAccel = envAccel * (1 + redExitAccelGain * redMask[step]);
        const vMaxFwd = Math.sqrt(vPrev * vPrev + 2 * effEnvAccel * sampleArcM);
        if (vMaxFwd < vEnv[step]) {
          vEnv[step] = vMaxFwd;
        }
      }

      const ratios = new Float32Array(totalTrackSamples);
      for (let i = 0; i < totalTrackSamples; i++) {
        ratios[i] = THREE.MathUtils.clamp(vEnv[i] / refStraight, 0.16, 1.0);
      }
      return ratios;
    };

    const legacyCornerRatioMedium = buildCornerSpeedRatioTableWithParams(
      0.82, 23.1, 0.00338, 33.0, 13.0, 22.5, 0.090, 0.106, 0.062, 16.7, true
    );
    const legacyCornerRatioHard = buildCornerSpeedRatioTableWithParams(
      0.77, 26.2, 0.00370, 42.5, 16.5, 25.5, 0.064, 0.070, 0.075, 18.0, true
    );

    const simulateLegacyBaselineMs = (diff: AiDifficulty): number => {
      const straightScale = diff === 'easy' ? 1.006 : diff === 'hard' ? 1.036 : 1.014;
      const straightTarget = 85.8 * straightScale;
      const accelScale = diff === 'easy' ? 1.07 : diff === 'hard' ? 1.26 : 1.14;
      const lineCommitment = diff === 'hard' ? 0.92 : diff === 'easy' ? 0.72 : 0.83;

      let speed = straightTarget * 0.85;
      let totalSec = 0;
      for (let pass = 0; pass < 2; pass++) {
        totalSec = 0;
        for (let i = 0; i < totalTrackSamples; i++) {
          const next = (i + 1) % totalTrackSamples;
          const sCurr = activeTrack.samples[i];
          const sNext = activeTrack.samples[next];
          const rlCurr = (activeTrack.racingOffsets[i] ?? 0) * lineCommitment;
          const rlNext = (activeTrack.racingOffsets[next] ?? 0) * lineCommitment;
          const ds = Math.hypot(
            sNext.point.x + sNext.right.x * rlNext - (sCurr.point.x + sCurr.right.x * rlCurr),
            sNext.point.z + sNext.right.z * rlNext - (sCurr.point.z + sCurr.right.z * rlCurr)
          );

          let ts = straightTarget;
          let envR = 1.0;
          if (diff === 'easy') {
            const lc = maxCurvEasy[i];
            const bM = sCurr.bankAngle !== 0 ? 1 + Math.abs(sCurr.bankAngle) * 0.62 : 1;
            const cs = 1.05 * bM;
            if (isMonza && lc < 0.72) ts *= 1.05;
            if (lc > 1.8) ts *= 0.25 * cs;
            else if (lc > 1.35) ts *= 0.35 * cs;
            else if (lc > 0.95) ts *= 0.41 * cs;
            else if (lc > 0.72) ts *= 0.52 * cs;
            else if (lc > 0.45) ts *= 0.65 * cs;
            else if (lc > 0.24) ts *= 0.77 * cs;
            ts = Math.min(ts, straightTarget);
          } else {
            envR = diff === 'hard' ? legacyCornerRatioHard[i] : legacyCornerRatioMedium[i];
            ts = Math.min(straightTarget, straightTarget * envR);
          }
          if (sCurr.drsZone > 0 && ts > 37.5) ts += 2.1;

          const spR = THREE.MathUtils.clamp(speed / 88, 0, 1);
          const brakeD =
            diff === 'easy'
              ? 39.4
              : diff === 'hard'
                ? 46.5 + 17.5 * spR
                : 36.5 + 14.0 * spR;
          let nextSpeed = speed;
          if (speed < ts) {
            const exitOpen = cornerExitOpen[i];
            const exitBand =
              THREE.MathUtils.smoothstep(speed, 12, 19) *
              (1 - THREE.MathUtils.smoothstep(speed, 44, 68));
            const exitPunch =
              diff === 'easy'
                ? 1.0
                : 1.0 +
                  (diff === 'hard' ? 0.42 : 0.28) *
                    exitBand *
                    ((diff === 'hard' ? 0.52 : 0.50) +
                      (diff === 'hard' ? 0.48 : 0.50) * exitOpen);
            const fastCurve = diff === 'hard' && envR > 0.78 && speed > 45 ? 1.06 : 1.0;
            const accel = Math.max(
              4.0,
              (21.0 - speed * 0.19) * accelScale * exitPunch * fastCurve
            );
            nextSpeed = Math.min(ts, Math.sqrt(speed * speed + 2 * accel * ds));
          } else {
            nextSpeed = Math.max(ts, Math.sqrt(Math.max(100, speed * speed - 2 * brakeD * ds)));
          }
          const avgV = Math.max(10, (speed + nextSpeed) * 0.5) * TRACK_DISPLACEMENT_SCALE;
          totalSec += ds / avgV;
          speed = nextSpeed;
        }
      }
      return Math.round(totalSec * 1000);
    };

    interface AiCalibratedProfile {
      straightScale: number;
      accelScale: number;
      brakeBase: number;
      brakeSlope: number;
      lineCommitment: number;
      exitPunchGain: number;
      fastCurveGain: number;
      cornerRatios: Float32Array;
      poleMs: number;
      spreadMs: number;
    }

    const simulateDryAiLapFromProfile = (
      diff: AiDifficulty,
      profile: Omit<AiCalibratedProfile, 'poleMs' | 'spreadMs'>,
      paceFactor: number
    ): number => {
      const effPace =
        diff === 'hard'
          ? THREE.MathUtils.lerp(paceFactor, 1.0, 0.72)
          : diff === 'medium'
            ? THREE.MathUtils.lerp(paceFactor, 1.0, 0.62)
            : THREE.MathUtils.lerp(paceFactor, 1.0, 0.54);
      const straightTarget = 85.8 * effPace * profile.straightScale;

      let speed = straightTarget * 0.85;
      let totalSec = 0;
      for (let pass = 0; pass < 2; pass++) {
        totalSec = 0;
        for (let i = 0; i < totalTrackSamples; i++) {
          const next = (i + 1) % totalTrackSamples;
          const sCurr = activeTrack.samples[i];
          const sNext = activeTrack.samples[next];
          const rlCurr = (activeTrack.racingOffsets[i] ?? 0) * profile.lineCommitment;
          const rlNext = (activeTrack.racingOffsets[next] ?? 0) * profile.lineCommitment;
          const ds = Math.hypot(
            sNext.point.x + sNext.right.x * rlNext - (sCurr.point.x + sCurr.right.x * rlCurr),
            sNext.point.z + sNext.right.z * rlNext - (sCurr.point.z + sCurr.right.z * rlCurr)
          );

          const envR = profile.cornerRatios[i];
          let ts = Math.min(straightTarget, straightTarget * envR);
          if (sCurr.drsZone > 0 && ts > 37.5) ts += 2.1;

          const spR = THREE.MathUtils.clamp(speed / 88, 0, 1);
          const brakeD = profile.brakeBase + profile.brakeSlope * spR;
          let nextSpeed = speed;
          if (speed < ts) {
            const exitOpen = cornerExitOpen[i];
            const exitBand =
              THREE.MathUtils.smoothstep(speed, 12, 19) *
              (1 - THREE.MathUtils.smoothstep(speed, 44, 68));
            const exitPunch = 1.0 + profile.exitPunchGain * exitBand * (0.52 + 0.48 * exitOpen);
            const fastCurve = envR > 0.78 && speed > 45 ? profile.fastCurveGain : 1.0;
            const accel = Math.max(
              4.0,
              (21.0 - speed * 0.19) * effPace * profile.accelScale * exitPunch * fastCurve
            );
            nextSpeed = Math.min(ts, Math.sqrt(speed * speed + 2 * accel * ds));
          } else {
            nextSpeed = Math.max(ts, Math.sqrt(Math.max(100, speed * speed - 2 * brakeD * ds)));
          }
          const avgV = Math.max(10, (speed + nextSpeed) * 0.5) * TRACK_DISPLACEMENT_SCALE;
          totalSec += ds / avgV;
          speed = nextSpeed;
        }
      }
      return Math.round(totalSec * 1000);
    };

    const buildCalibratedProfileForAlpha = (
      diff: AiDifficulty,
      alpha: number,
      redCurveBoost = 0,
      redMask: Float32Array = redLineFactor,
      redExitAccelGain = 0,
      yellowCurveBoost = 0,
      raceAccelBoost = 0
    ): Omit<AiCalibratedProfile, 'poleMs' | 'spreadMs'> => {
      const baseStraight = diff === 'easy' ? 1.010 : diff === 'medium' ? 1.024 : 1.036;
      const straightScale = THREE.MathUtils.clamp(
        baseStraight + (alpha - 0.5) * (diff === 'easy' ? 0.08 : 0.07),
        0.96,
        1.068
      );
      const mechBase = diff === 'easy' ? 23.0 : diff === 'medium' ? 28.5 : 30.2;
      const baseMechLat = mechBase + (alpha - 0.5) * 14.0;
      const kAero =
        (diff === 'easy' ? 0.00335 : diff === 'medium' ? 0.00380 : 0.00395) +
        (alpha - 0.5) * 0.0008;
      const envBrakeBase = (diff === 'easy' ? 35 : diff === 'medium' ? 42 : 47) + (alpha - 0.5) * 16;
      const envAccel =
        (diff === 'easy' ? 21.5 : diff === 'medium' ? 25 : 27) + (alpha - 0.5) * 8;
      const cornerRatios = buildCornerSpeedRatioTableWithParams(
        diff === 'hard' ? 0.77 : diff === 'medium' ? 0.80 : 0.83,
        baseMechLat,
        kAero,
        envBrakeBase,
        15.0,
        envAccel,
        diff === 'hard' ? 0.045 : diff === 'medium' ? 0.058 : 0.085,
        diff === 'hard' ? 0.052 : diff === 'medium' ? 0.068 : 0.098,
        diff === 'hard' ? 0.09 : diff === 'medium' ? 0.08 : 0.05,
        diff === 'hard' ? 18.6 : diff === 'medium' ? 17.6 : 16.0,
        true,
        redCurveBoost,
        redMask,
        redExitAccelGain,
        yellowCurveBoost
      );
      return {
        straightScale,
        accelScale:
          ((diff === 'easy' ? 1.16 : diff === 'medium' ? 1.25 : 1.31) + (alpha - 0.5) * 0.22) *
          (1 + raceAccelBoost),
        brakeBase:
          (diff === 'easy' ? 38 : diff === 'medium' ? 44 : 49) +
          (alpha - 0.5) * 16 +
          redCurveBoost * 18,
        brakeSlope: 16.0,
        lineCommitment: diff === 'hard' ? 0.94 : diff === 'medium' ? 0.89 : 0.80,
        exitPunchGain: diff === 'hard' ? 0.44 : diff === 'medium' ? 0.36 : 0.20,
        fastCurveGain: diff === 'hard' ? 1.06 : diff === 'medium' ? 1.04 : 1.0,
        cornerRatios,
      };
    };

    // Target per-difficulty lap-time reduction while preserving player-AI straight-line parity
    const AI_DIFFICULTY_LAP_REDUCTION_MS: Record<AiDifficulty, number> = {
      easy: 7000,
      medium: 7000,
      hard: 3000,
    };
    // Qualifying red-line curve baseline (unchanged) vs in-race corner attack & consistency boost (-0.7s to -0.9s race gain)
    const AI_RED_LINE_CORNER_BOOST: Record<AiDifficulty, number> = {
      easy: 0.065,
      medium: 0.075,
      hard: 0.085,
    };
    const AI_RACE_RED_LINE_CORNER_BOOST: Record<AiDifficulty, number> = {
      easy: 0.136,
      medium: 0.157,
      hard: 0.182,
    };
    const AI_RACE_YELLOW_LINE_CORNER_BOOST: Record<AiDifficulty, number> = {
      easy: 0.016,
      medium: 0.022,
      hard: 0.032,
    };
    const AI_RACE_RED_LINE_EXIT_ACCEL_GAIN = 0.28;
    const AI_RACE_ACCEL_CONSISTENCY_BOOST = 0.020;

    const aiCalibratedProfileCache = new Map<string, AiCalibratedProfile>();
    const getBaseCalibratedProfile = (diff: AiDifficulty): AiCalibratedProfile => {
      const cacheKey = `base_${diff}`;
      const cached = aiCalibratedProfileCache.get(cacheKey);
      if (cached) return cached;

      const legacyMs = simulateLegacyBaselineMs(diff);
      const targetMs = Math.max(25_000, legacyMs - AI_DIFFICULTY_LAP_REDUCTION_MS[diff]);
      let lo = -0.1;
      let hi = 1.1;
      for (let iter = 0; iter < 10; iter++) {
        const mid = (lo + hi) * 0.5;
        const candidate = buildCalibratedProfileForAlpha(diff, mid);
        const ms = simulateDryAiLapFromProfile(diff, candidate, 1.0);
        if (ms > targetMs) lo = mid;
        else hi = mid;
      }

      const bestAlpha = (lo + hi) * 0.5;
      // Preserve qualifying benchmark poleMs & spreadMs at existing calibration
      const qualiSolved = buildCalibratedProfileForAlpha(
        diff,
        bestAlpha,
        AI_RED_LINE_CORNER_BOOST[diff]
      );
      const poleMs = simulateDryAiLapFromProfile(diff, qualiSolved, 1.0);
      const floorMs = simulateDryAiLapFromProfile(diff, qualiSolved, 0.95);

      // Race AI drives with stronger red/medium cornering speed & smooth race-pace consistency
      const raceSolved = buildCalibratedProfileForAlpha(
        diff,
        bestAlpha,
        AI_RACE_RED_LINE_CORNER_BOOST[diff],
        redZoneAndExit,
        AI_RACE_RED_LINE_EXIT_ACCEL_GAIN,
        AI_RACE_YELLOW_LINE_CORNER_BOOST[diff],
        AI_RACE_ACCEL_CONSISTENCY_BOOST
      );
      const entry: AiCalibratedProfile = {
        ...raceSolved,
        poleMs,
        spreadMs: Math.max(600, floorMs - poleMs),
      };
      aiCalibratedProfileCache.set(cacheKey, entry);
      return entry;
    };

    // Exclusively in Simulator mode, rescale the AI ladder against the base (Arcade) profiles:
    //   1. Previous midpoint ladder: Hard = mid(Med, Hard), Med = mid(Easy, Med), Easy = baseEasy + 0.9s
    //   2. Additional Simulator slow-down: Hard +3.0s, Medium +2.5s, Easy +2.0s in qualy & fastest laps (+1.0s added)
    //   3. Race pace scales proportionally (straight, accel & brake together) so corner/straight balance stays natural.
    const SIM_AI_EXTRA_SLOW_MS: Record<AiDifficulty, number> = {
      hard: 3000,
      medium: 2500,
      easy: 2000,
    };

    const getAiCalibratedProfile = (
      diff: AiDifficulty,
      isSimModeActive: boolean
    ): AiCalibratedProfile => {
      if (!isSimModeActive) return getBaseCalibratedProfile(diff);

      const cacheKey = `sim_${diff}`;
      const cached = aiCalibratedProfileCache.get(cacheKey);
      if (cached) return cached;

      const baseEasy = getBaseCalibratedProfile('easy');
      const baseMed = getBaseCalibratedProfile('medium');
      const baseHard = getBaseCalibratedProfile('hard');

      const baseRaceEasy = simulateDryAiLapFromProfile('easy', baseEasy, 1.0);
      const baseRaceMed = simulateDryAiLapFromProfile('medium', baseMed, 1.0);
      const baseRaceHard = simulateDryAiLapFromProfile('hard', baseHard, 1.0);

      const prevSimMedRaceMs = Math.round((baseRaceEasy + baseRaceMed) * 0.5);
      const prevSimHardRaceMs = Math.round((baseRaceMed + baseRaceHard) * 0.5);
      const prevSimEasyRaceMs = Math.max(baseRaceEasy + 900, prevSimMedRaceMs + 1500);
      const prevSimRaceMs =
        diff === 'hard' ? prevSimHardRaceMs : diff === 'medium' ? prevSimMedRaceMs : prevSimEasyRaceMs;

      // Solve previous midpoint race profile first (preserves exact corner-vs-straight shape)
      let loAlpha = -0.9;
      let hiAlpha = 1.1;
      for (let iter = 0; iter < 14; iter++) {
        const mid = (loAlpha + hiAlpha) * 0.5;
        const candidate = buildCalibratedProfileForAlpha(
          diff,
          mid,
          AI_RACE_RED_LINE_CORNER_BOOST[diff],
          redZoneAndExit,
          AI_RACE_RED_LINE_EXIT_ACCEL_GAIN,
          AI_RACE_YELLOW_LINE_CORNER_BOOST[diff],
          AI_RACE_ACCEL_CONSISTENCY_BOOST
        );
        const ms = simulateDryAiLapFromProfile(diff, candidate, 1.0);
        if (ms > prevSimRaceMs) loAlpha = mid;
        else hiAlpha = mid;
      }

      const prevSolvedRace = buildCalibratedProfileForAlpha(
        diff,
        (loAlpha + hiAlpha) * 0.5,
        AI_RACE_RED_LINE_CORNER_BOOST[diff],
        redZoneAndExit,
        AI_RACE_RED_LINE_EXIT_ACCEL_GAIN,
        AI_RACE_YELLOW_LINE_CORNER_BOOST[diff],
        AI_RACE_ACCEL_CONSISTENCY_BOOST
      );

      // Compute previous and new Simulator qualy/fastest-lap reference poles with guaranteed strict ordering
      const prevSimMedPoleMs = Math.round((baseEasy.poleMs + baseMed.poleMs) * 0.5);
      const prevSimHardPoleMs = Math.round((baseMed.poleMs + baseHard.poleMs) * 0.5);
      const prevSimEasyPoleMs = Math.max(baseEasy.poleMs + 900, prevSimMedPoleMs + 1500);

      const newSimHardPoleMs = prevSimHardPoleMs + SIM_AI_EXTRA_SLOW_MS.hard;
      const newSimMedPoleMs = Math.max(
        newSimHardPoleMs + 500,
        prevSimMedPoleMs + SIM_AI_EXTRA_SLOW_MS.medium
      );
      const newSimEasyPoleMs = Math.max(
        newSimMedPoleMs + 500,
        prevSimEasyPoleMs + SIM_AI_EXTRA_SLOW_MS.easy
      );

      const prevPoleMs =
        diff === 'hard'
          ? prevSimHardPoleMs
          : diff === 'medium'
            ? prevSimMedPoleMs
            : prevSimEasyPoleMs;
      const poleMs =
        diff === 'hard'
          ? newSimHardPoleMs
          : diff === 'medium'
            ? newSimMedPoleMs
            : newSimEasyPoleMs;

      const simTimeRatio = poleMs / Math.max(25_000, prevPoleMs);
      const targetSimRaceMs = Math.round(prevSimRaceMs * simTimeRatio);

      // Solve a smooth proportional pace multiplier across straight, accel & braking (no straight-only clamping)
      let loScale = 0.82;
      let hiScale = 1.0;
      for (let iter = 0; iter < 14; iter++) {
        const s = (loScale + hiScale) * 0.5;
        const candidate: Omit<AiCalibratedProfile, 'poleMs' | 'spreadMs'> = {
          ...prevSolvedRace,
          straightScale: prevSolvedRace.straightScale * s,
          accelScale: prevSolvedRace.accelScale * Math.pow(s, 1.35),
          brakeBase: prevSolvedRace.brakeBase * s,
        };
        const ms = simulateDryAiLapFromProfile(diff, candidate, 1.0);
        if (ms > targetSimRaceMs) loScale = s;
        else hiScale = s;
      }
      const bestScale = (loScale + hiScale) * 0.5;

      const prevSpreadMs =
        diff === 'hard'
          ? Math.round((baseMed.spreadMs + baseHard.spreadMs) * 0.5)
          : diff === 'medium'
            ? Math.round((baseEasy.spreadMs + baseMed.spreadMs) * 0.5)
            : baseEasy.spreadMs;

      const entry: AiCalibratedProfile = {
        ...prevSolvedRace,
        straightScale: prevSolvedRace.straightScale * bestScale,
        accelScale: prevSolvedRace.accelScale * Math.pow(bestScale, 1.35),
        brakeBase: prevSolvedRace.brakeBase * bestScale,
        poleMs,
        spreadMs: Math.max(600, Math.round(prevSpreadMs * simTimeRatio)),
      };
      aiCalibratedProfileCache.set(cacheKey, entry);
      return entry;
    };

    const getAiReferenceRacePace = (
      diff: AiDifficulty,
      isSimModeActive: boolean
    ): { poleMs: number; spreadMs: number } => {
      const p = getAiCalibratedProfile(diff, isSimModeActive);
      return { poleMs: p.poleMs, spreadMs: p.spreadMs };
    };
    let activeRefRace = getAiReferenceRacePace(
      settingsRef.current.aiDifficulty,
      settingsRef.current.drivingMode === 'simulator'
    );
    let estimatedRefLapMs = activeRefRace.poleMs;
    const _minimapOut: MinimapPoint = { x: 0, y: 0 };
    const _labelProjVec = new THREE.Vector3();
    let activeAiLabelId: string | null = null;
    let activeAiLabelVisible = false;
    let smoothAiLabelX = -9999;
    let smoothAiLabelY = -9999;
    let lastAiLabelOpacity = -1;
    let lastAiLabelScale = -1;
    let lastAiLabelWrittenX = -9999;
    let lastAiLabelWrittenY = -9999;
    const hideSingleAiLabel = () => {
      const el = singleAiLabelElRef.current;
      if (el && lastAiLabelOpacity !== 0) {
        el.style.opacity = '0';
      }
      lastAiLabelOpacity = 0;
      activeAiLabelVisible = false;
    };
    const _wheelCenterVec = new THREE.Vector3();
    const _wheelLeftVec = new THREE.Vector3();
    const _wheelRightVec = new THREE.Vector3();
    let lastWheelOverlayVisible = false;
    let lastWheelOverlayGear = -99;
    let lastWheelOverlayKph = -99;
    let lastWheelOverlayX = -9999;
    let lastWheelOverlayY = -9999;
    let lastWheelOverlayScale = -1;
    let lastWheelOverlayRot = -9999;
    let latestPlayerDashGear = 1;
    let latestPlayerDashKph = 0;
    const hideTcamWheelOverlay = () => {
      const el = tcamWheelOverlayRef.current;
      if (el && lastWheelOverlayVisible) {
        el.style.opacity = '0';
      }
      lastWheelOverlayVisible = false;
    };

    const _projOut: ProjectPointResult = {
      sampleIndex: 0,
      t: 0,
      distance: 0,
      lateralOffset: 0,
      groundY: 0,
      bankAngle: 0,
      tangent: activeTrack.samples[0].tangent.clone(),
      right: activeTrack.samples[0].right.clone(),
      closestPoint: activeTrack.samples[0].point.clone(),
    };
    const _postProjOut: ProjectPointResult = {
      sampleIndex: 0,
      t: 0,
      distance: 0,
      lateralOffset: 0,
      groundY: 0,
      bankAngle: 0,
      tangent: activeTrack.samples[0].tangent.clone(),
      right: activeTrack.samples[0].right.clone(),
      closestPoint: activeTrack.samples[0].point.clone(),
    };
    const _boundsOut: LateralBoundsResult = { minLat: -10, maxLat: 10 };

    const buildGridEntries = () => {
      const currentTeams = teamsRef.current;
      const pTeamIdx = selectedTeamIdxRef.current;
      const pDriverIdx = selectedDriverIdxRef.current;

      const playerEntry = {
        team: currentTeams[pTeamIdx],
        teamIndex: pTeamIdx,
        driverIdx: pDriverIdx,
        isPlayer: true,
      };

      if (sessionTypeRef.current !== 'race') {
        return [playerEntry];
      }

      const list: Array<{
        team: TeamConfig;
        teamIndex: number;
        driverIdx: 0 | 1;
        isPlayer: boolean;
      }> = [];

      currentTeams.forEach((team, tIdx) => {
        ([0, 1] as const).forEach((dIdx) => {
          const isPlayer = tIdx === pTeamIdx && dIdx === pDriverIdx;
          list.push({ team, teamIndex: tIdx, driverIdx: dIdx, isPlayer });
        });
      });

      // In LAN mode, spawn only the local player in physics racers; remote peers render via interpolated lanRemoteRigs
      if (lanBridgeRef.current) {
        return list.filter((e) => e.isPlayer);
      }

      const customOrder = startingGridOrderRef.current;
      if (customOrder && customOrder.length > 0) {
        const orderIndex = new Map<string, number>();
        customOrder.forEach((id, idx) => orderIndex.set(id, idx));
        list.sort((a, b) => {
          const aId = a.team.drivers[a.driverIdx].id;
          const bId = b.team.drivers[b.driverIdx].id;
          const ai = orderIndex.get(aId) ?? 999;
          const bi = orderIndex.get(bId) ?? 999;
          return ai - bi;
        });
        return list;
      }

      // Default Simple Race order: performance-relative randomized grid (no fixed P14)
      const fallbackOrder = generateSimpleRaceStartingGrid(currentTeams, pTeamIdx, pDriverIdx);
      const fallbackIndex = new Map<string, number>();
      fallbackOrder.forEach((id, idx) => fallbackIndex.set(id, idx));
      list.sort((a, b) => {
        const aId = a.team.drivers[a.driverIdx].id;
        const bId = b.team.drivers[b.driverIdx].id;
        const ai = fallbackIndex.get(aId) ?? 999;
        const bi = fallbackIndex.get(bId) ?? 999;
        return ai - bi;
      });
      return list;
    };

    // Remote LAN peer rigs (max 9 extra cars, created only when lanBridge is active)
    interface RemoteLanRigEntry {
      slotIndex: number;
      rig: CarRig;
      compound: TireCompoundId;
      lastX: number;
      lastZ: number;
    }
    const remoteLanRigs = new Map<number, RemoteLanRigEntry>();

    type GridEntryDef = {
      team: TeamConfig;
      teamIndex: number;
      driverIdx: 0 | 1;
      isPlayer: boolean;
    };
    const initialGridEntries: GridEntryDef[] = buildGridEntries();
    const totalGridCount = Math.max(1, initialGridEntries.length);
    const builtGridRacers: Array<RacerEntity | null> = new Array(totalGridCount).fill(null);
    const pendingAiSlots: number[] = [];
    let fullGridHydrated = false;
    let bgAiStartMs = 0;

    const createRacerForEntry = (entry: GridEntryDef, gridPos: number): RacerEntity => {
      const driver = entry.team.drivers[entry.driverIdx];
      const rig = createF1CarRig(
        entry.team,
        driver,
        shadowTex,
        !isSoftwareGl,
        entry.isPlayer,
        'medium',
        settingsRef.current.haloEnabled,
        true,
        !isMobileViewport && (entry.isPlayer || settingsRef.current.graphics?.preset === 'high'),
        entry.isPlayer || (!isMobileViewport && settingsRef.current.graphics?.preset === 'high')
      );
      scene.add(rig.root);
      racerRigsRef.current.push(rig);

      const racer: RacerEntity = {
        id: driver.id,
        code: driver.code,
        name: driver.name,
        flagCode: driver.flagCode,
        teamId: entry.team.id,
        teamName: entry.team.name,
        teamColor: entry.team.primaryColor,
        teamFlagCode: entry.team.flagCode,
        isPlayer: entry.isPlayer,
        rig,
        pos: new THREE.Vector3(),
        yaw: 0,
        speed: 0,
        steerAngle: 0,
        sampleIndex: 0,
        prevT: 0.99,
        lap: 1,
        totalProgress: 0,
        laneOffset: 0,
        targetLaneOffset: 0,
        paceFactor: driver.paceFactor,
        finished: false,
        finishTimeMs: 0,
        lapStartMs: 0,
        bestLapMs: null,
        lastLapMs: null,
        sectors: [null, null, null],
        bestSectors: [null, null, null],
        lastSectorIdx: 0,
        sectorStartMs: 0,
        hasCrossedStartLine: false,
        checkpointStage: 0,
        drsActive: false,
        drsBlend: 0,
        drsDetectedZone: 0,
        drsDetectedEligible: false,
        prevDrsZone: 0,
        smoothedSteerInput: 0,
        prevSpeed: 0,
        longG: 0,
        latG: 0,
        pitch: 0,
        roll: 0,
        latSpeed: 0,
        pushVx: 0,
        pushVz: 0,
        yawKnock: 0,
        slopePitch: 0,
        slopeRoll: 0,
        tireWear: 0,
        tireCompound: settingsRef.current.tireCompound,
        throttleLoad: 0,
        brakeLoad: 0,
        teamIndex: entry.teamIndex,
        aiPitState: 'none',
        aiPitTimerSec: 0,
        aiPitTargetCompound: 'medium',
        aiPlannedPitLap: null,
        aiPitPending: false,
        aiHasDonePlannedStop: false,
        aiWeatherReactLap: null,
        inPitTunnel: false,
        simSlipYawRate: 0,
        simActiveYawRate: 0,
        simPrevSteer: 0,
        aiErrorTimer: 0,
        aiErrorSpeedMult: 1,
        aiErrorLaneDelta: 0,
        aiErrorZoneCheck: -1,
        aiFinishStage: 'active',
        aiFinishTimer: 0,
        gridRow: 0,
        gridT: 0,
        gridLane: 0,
        gridYaw: 0,
        gridX: 0,
        gridZ: 0,
        gridFx: 0,
        gridFz: -1,
        formationCheckpoint: 0,
        formationDone: false,
      };
      builtGridRacers[gridPos] = racer;
      return racer;
    };

    const _prePosPt = new THREE.Vector3();
    const _prePosTang = new THREE.Vector3();
    const _prePosRt = new THREE.Vector3();
    const _prePosUp = new THREE.Vector3(0, 1, 0);
    const positionCarVisuallyAtGridSlot = (racer: RacerEntity, gridPos: number) => {
      const isSoloHotlap = sessionTypeRef.current !== 'race';
      const row = Math.floor(gridPos / 2);
      const col = gridPos % 2 === 0 ? -1 : 1;
      const distBack = isSoloHotlap
        ? Math.min(115, activeTrack.totalLength * 0.03)
        : 9 + row * 7.2 + (col === 1 ? 2.8 : 0);
      const uBack = (((1 - distBack / activeTrack.totalLength) % 1) + 1) % 1;
      activeTrack.curve.getPointAt(uBack, _prePosPt);
      activeTrack.curve.getTangentAt(uBack, _prePosTang).normalize();
      _prePosRt.crossVectors(_prePosTang, _prePosUp).normalize();
      const lane = isSoloHotlap ? 0 : col * 3.1;
      racer.pos.copy(_prePosPt).addScaledVector(_prePosRt, lane);
      racer.yaw = Math.atan2(-_prePosTang.x, -_prePosTang.z);
      racer.slopePitch = Math.asin(THREE.MathUtils.clamp(_prePosTang.y, -0.42, 0.42));
      racer.rig.root.visible = true;
      racer.rig.root.scale.setScalar(1);
      racer.rig.root.position.copy(racer.pos);
      racer.rig.root.rotation.order = 'YXZ';
      racer.rig.root.rotation.set(racer.slopePitch, racer.yaw, 0);
    };

    let playerGridSlotIdx = initialGridEntries.findIndex((e) => e.isPlayer);
    if (playerGridSlotIdx < 0) playerGridSlotIdx = 0;
    let usedInitialGridOrder = false;

    try {
      // Mount ONLY the player car before showing static presentation; spawn remaining AI cars in background
      const playerBuildStartMs = nowPerf();

      for (let g = 0; g < initialGridEntries.length; g++) {
        if (g === playerGridSlotIdx) {
          const pRacer = createRacerForEntry(initialGridEntries[g], g);
          positionCarVisuallyAtGridSlot(pRacer, g);
          racers.push(pRacer);
        } else {
          pendingAiSlots.push(g);
        }
      }
      loadTiming.playerCarMs = Math.round(nowPerf() - playerBuildStartMs);
      loadTiming.bgAiCarsCount = pendingAiSlots.length;
      if (pendingAiSlots.length === 0) {
        fullGridHydrated = true;
      }
      reportProgress(82);
    } catch (err) {
      console.error('Failed to build 3D player car:', err);
      onSceneErrorRef.current('Car model build failed');
      activeCleanup = () => {
        disposed = true;
        clearPendingTimers();
        window.removeEventListener('resize', handleResize);
        resizeObserver?.disconnect();
        activeRenderer.domElement.removeEventListener('webglcontextlost', onContextLost);
        activeRenderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
        const disposeSet = new Set<CarRig>();
        for (let ri = 0; ri < racers.length; ri++) disposeSet.add(racers[ri].rig);
        for (let gi = 0; gi < builtGridRacers.length; gi++) {
          const gr = builtGridRacers[gi];
          if (gr) disposeSet.add(gr.rig);
        }
        disposeSet.forEach((rRig) => {
          if (rRig.root.parent === scene) scene.remove(rRig.root);
          rRig.dispose();
        });
        racers.length = 0;
        racerRigsRef.current = [];
        envTex?.dispose();
        shadowTex?.dispose();
        skyGeo.dispose();
        skyMat.dispose();
        rainGeo.dispose();
        rainMat.dispose();
        sprayGeo.dispose();
        sprayMat.dispose();
        sprayTex.dispose();
        releaseCachedCircuitTrack(activeTrack);
        activeRenderer.dispose();
        if (activeRenderer.domElement.parentElement === container) {
          container.removeChild(activeRenderer.domElement);
        }
      };
      return;
    }

    await yieldToPaint();
    if (disposed) {
      clearPendingTimers();
      window.removeEventListener('resize', handleResize);
      resizeObserver?.disconnect();
      activeRenderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      activeRenderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      const disposeSet = new Set<CarRig>();
      for (let ri = 0; ri < racers.length; ri++) disposeSet.add(racers[ri].rig);
      for (let gi = 0; gi < builtGridRacers.length; gi++) {
        const gr = builtGridRacers[gi];
        if (gr) disposeSet.add(gr.rig);
      }
      disposeSet.forEach((rRig) => {
        if (rRig.root.parent === scene) scene.remove(rRig.root);
        rRig.dispose();
      });
      racers.length = 0;
      racerRigsRef.current = [];
      nightFillLight?.dispose();
      envTex?.dispose();
      shadowTex?.dispose();
      skyGeo.dispose();
      skyMat.dispose();
      rainGeo.dispose();
      rainMat.dispose();
      sprayGeo.dispose();
      sprayMat.dispose();
      sprayTex.dispose();
      releaseCachedCircuitTrack(activeTrack);
      disposeRendererOnly();
      return;
    }

    const carCollided: boolean[] = new Array(totalGridCount).fill(false);
    const carNeedContainment: boolean[] = new Array(totalGridCount).fill(false);
    const carCachedT = new Float64Array(totalGridCount);
    const carCachedLat = new Float64Array(totalGridCount);
    const carCachedGroundY = new Float64Array(totalGridCount);
    const carPreFrameT = new Float64Array(totalGridCount);
    const carPreFrameLat = new Float64Array(totalGridCount);
    const carPreFrameSpeed = new Float64Array(totalGridCount);
    const carPrePitBusy = new Uint8Array(totalGridCount);
    const carFx = new Float32Array(totalGridCount);
    const carFz = new Float32Array(totalGridCount);
    const carPitBusy = new Uint8Array(totalGridCount);
    const carInPitDivideZone = new Uint8Array(totalGridCount);
    const sortedRacers: RacerEntity[] = racers.slice();
    const minimapDotsPool: MinimapDot[] = racers.map((r) => ({
      id: r.id,
      x: 0,
      y: 0,
      isPlayer: r.isPlayer,
      color: r.isPlayer ? '#ff2424' : '#4b5563',
    }));
    const raceStandingsPool: StandingsEntry[] = racers.map((r, idx) => ({
      id: r.id,
      code: r.code,
      name: r.name,
      flagCode: r.flagCode,
      teamId: r.teamId,
      teamName: r.teamName,
      teamColor: r.teamColor,
      teamFlagCode: r.teamFlagCode,
      position: idx + 1,
      lap: 1,
      progress: 0,
      gapSeconds: 0,
      isPlayer: r.isPlayer,
      finished: false,
      finishTimeMs: 0,
      bestLapMs: null,
    }));
    const qualiRawSortPool: QualiRawSortRow[] = [];
    const qualiStandingsPool: StandingsEntry[] = [];
    const qualiStandingsEmitA: StandingsEntry[] = [];
    const qualiStandingsEmitB: StandingsEntry[] = [];
    const raceStandingsEmitA: StandingsEntry[] = [];
    const raceStandingsEmitB: StandingsEntry[] = [];
    const minimapDotsEmitA: MinimapDot[] = [];
    const minimapDotsEmitB: MinimapDot[] = [];
    let emitFlipStandings = false;
    let emitFlipMinimap = false;
    let telemetryEmitCount = 0;
    let cachedStandingsEmission: StandingsEntry[] = [];
    let cachedMinimapDotsEmission: MinimapDot[] = [];
    let cachedSectorsEmission: [number | null, number | null, number | null] = [null, null, null];
    let cachedBestSectorsEmission: [number | null, number | null, number | null] = [null, null, null];
    let lastPerfNowMs = typeof performance !== 'undefined' ? performance.now() : 0;
    let perfFrameMsEma = 16.6;
    let perfSlowAccum = 0;
    let perfFastAccum = 0;
    let lastSunPosX = Number.NaN;
    let lastSunPosZ = Number.NaN;
    let playerRacerIndex = Math.max(0, racers.findIndex((r) => r.isPlayer));
    let lastAppliedCameraFov = 67;
    let sprayDirty = false;
    let playerLatestLat = 0;
    let playerLatestT = 0;

    // Lightweight 3D pit-box style target marker shown at the player's assigned grid slot during Formation Lap
    const formationBoxGroup = new THREE.Group();
    formationBoxGroup.visible = false;
    const fBoxPadGeo = new THREE.PlaneGeometry(3.2, 6.2);
    fBoxPadGeo.rotateX(-Math.PI / 2);
    const fBoxPadMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const fBoxPad = new THREE.Mesh(fBoxPadGeo, fBoxPadMat);
    fBoxPad.renderOrder = 4;
    formationBoxGroup.add(fBoxPad);

    const fBoxLineMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const fBoxSideGeo = new THREE.PlaneGeometry(0.24, 6.4);
    fBoxSideGeo.rotateX(-Math.PI / 2);
    const fBoxFrontGeo = new THREE.PlaneGeometry(3.44, 0.28);
    fBoxFrontGeo.rotateX(-Math.PI / 2);
    const fBoxLeft = new THREE.Mesh(fBoxSideGeo, fBoxLineMat);
    fBoxLeft.position.set(-1.6, 0.01, 0);
    const fBoxRight = new THREE.Mesh(fBoxSideGeo, fBoxLineMat);
    fBoxRight.position.set(1.6, 0.01, 0);
    const fBoxFront = new THREE.Mesh(fBoxFrontGeo, fBoxLineMat);
    fBoxFront.position.set(0, 0.01, -3.1);
    const fBoxBack = new THREE.Mesh(fBoxFrontGeo, fBoxLineMat);
    fBoxBack.position.set(0, 0.01, 3.1);
    const fBoxChevronGeo = new THREE.PlaneGeometry(1.5, 0.22);
    fBoxChevronGeo.rotateX(-Math.PI / 2);
    const fBoxChevL = new THREE.Mesh(fBoxChevronGeo, fBoxLineMat);
    fBoxChevL.position.set(-0.5, 0.015, -4.2);
    fBoxChevL.rotation.y = Math.PI / 5;
    const fBoxChevR = new THREE.Mesh(fBoxChevronGeo, fBoxLineMat);
    fBoxChevR.position.set(0.5, 0.015, -4.2);
    fBoxChevR.rotation.y = -Math.PI / 5;
    fBoxLeft.renderOrder = fBoxRight.renderOrder = fBoxFront.renderOrder = fBoxBack.renderOrder = 5;
    fBoxChevL.renderOrder = fBoxChevR.renderOrder = 5;
    formationBoxGroup.add(fBoxLeft, fBoxRight, fBoxFront, fBoxBack, fBoxChevL, fBoxChevR);
    scene.add(formationBoxGroup);

    const playerGridSlot = {
      x: 0,
      y: 0,
      z: 0,
      yaw: 0,
      fx: 0,
      fz: -1,
      rx: 1,
      rz: 0,
      t: 0,
      lane: 0,
    };

    // Race timing state
    let phase: 'formation' | 'countdown' | 'racing' | 'finished' = 'countdown';
    let formationElapsedSec = 0;
    let formationCheckpoint: 0 | 1 | 2 | 3 = 0;
    let formationApproachingBox = false;
    let formationInBox = false;
    let formationInBoxHoldTimer = 0;
    let formationOverspeed = false;
    let formationTireTemp = 0.28;
    let countdownTimer = 0;
    let countdownStartTimestampMs = 0;
    let lightsCount = 0;
    let lightsOutDelay = 0.75;
    let lastLightsSentVisible = false;
    let lastLightsSentCount = -99;
    let raceElapsedMs = 0;
    let launchBoostTimer = 0;
    let launchStatus: 'none' | 'perfect' | 'good' | 'early' = 'none';
    const PLAYER_POST_FINISH_COAST_SEC = 3.0;
    let raceFinished = false;
    let playerFinishCoastTimer = 0;
    let resultsCaptured = false;
    let raceWinnerCaptured = false;
    let raceAiWinner: { lastName: string; flagCode: string } | null = null;
    let capturedFinishStandings: StandingsEntry[] | null = null;
    let capturedRecordedLapMs = 0;
    let finishedNotified = false;
    let telemetryAccumulator = 0;
    let cameraInitialized = false;
    let simChaseYaw = 0;
    let camAccelSmoothG = 0;
    let pitState: PitLaneState = 'track';
    let pitTimerSec = 0;
    let pitTargetSec = PIT_STOP_DURATION_SEC;
    let pitVisitServiced = false;
    let lastQueuedPitCompound: TireCompoundId = settingsRef.current.tireCompound;
    let pitSwapExtended = false;
    let manualPitDone = false;
    let manualPitReleaseTimerSec = 0;
    let playerGear = 1;
    let activeAiDifficulty: AiDifficulty = settingsRef.current.aiDifficulty;

    // Weather simulation state (zero-flash, smooth wet/dry transitions)
    let rainIntensity = 0;
    let targetRainIntensity = 0;
    let trackWetness = 0;
    let initialRainIntensity = 0;
    let initialTargetRain = 0;
    let initialTrackWetness = 0;
    let lastVisualWeatherBlend = -1;
    let rainLightBlinkTimer = 0;
    let lastRainLightLit = false;
    let dynamicStartsWet = false;
    let dynamicScenario: 'dry_all' | 'wet_all' | 'dry_to_wet' | 'dry_wet_dry' | 'wet_to_dry' | 'wet_dry_wet' = 'dry_to_wet';
    let dynamicRainStartFrac = 0.28;
    let dynamicRainEndFrac = 0.85;
    let dynamicSecondStartFrac = 1.05;
    let dynamicPeakRain = 0.85;
    let dynamicBaseRain = 0.55;
    const _weatherProfileOut: WeatherGripProfile = {
      gripScale: 1,
      brakeScale: 1,
      steerScale: 1,
      dragAdd: 0,
    };

    const syncWeatherVisuals = (force = false) => {
      const visualBlend = THREE.MathUtils.clamp(
        trackWetness * 0.62 + rainIntensity * 0.38,
        0,
        1
      );
      if (force || Math.abs(visualBlend - lastVisualWeatherBlend) > 0.012 || (visualBlend === 0 && lastVisualWeatherBlend !== 0)) {
        lastVisualWeatherBlend = visualBlend;
        updateSkyDomeColors(visualBlend);
        activeTrack.setWetness(trackWetness);
        hemiLight.color.copy(hemiSkyDry).lerp(hemiSkyRain, visualBlend);
        hemiLight.intensity = THREE.MathUtils.lerp(
          isSingapore ? 1.24 : isNightRace ? 1.18 : TRACK_LIGHTING.hemiIntensity,
          isSingapore ? 0.98 : isNightRace ? 0.95 : 0.66,
          visualBlend
        );
        sunLight.color.copy(sunColorDry).lerp(sunColorRain, visualBlend);
        sunLight.intensity = THREE.MathUtils.lerp(
          isSingapore ? 2.75 : isNightRace ? 2.65 : TRACK_LIGHTING.sunIntensity,
          isSingapore ? 2.00 : isNightRace ? 1.95 : 1.12,
          visualBlend
        );
        if (nightFillLight) {
          nightFillLight.intensity = THREE.MathUtils.lerp(14, 10.5, visualBlend);
        }
        sprayMat.uniforms.uFogColor.value.copy(colHorizon);
        sprayMat.uniforms.uFogDensity.value = (scene.fog as THREE.FogExp2).density;
      }
      rainLines.visible = rainIntensity > 0.03;
      if (rainLines.visible) {
        rainMat.opacity = 0.14 + rainIntensity * 0.26;
      }
    };

    const syncRainLight = (dt: number) => {
      const active = trackWetness > 0.16 || rainIntensity > 0.15;
      if (active) {
        rainLightBlinkTimer += dt;
        const lit = Math.floor(rainLightBlinkTimer / 0.18) % 2 === 0;
        if (lit !== lastRainLightLit) {
          lastRainLightLit = lit;
          setF1RainLightLit(lit);
        }
      } else {
        rainLightBlinkTimer = 0;
        if (lastRainLightLit) {
          lastRainLightLit = false;
          setF1RainLightLit(false);
        }
      }
    };

    let aiQualiBenchmarks: AiQualiBenchmark[] = [];

    const placeCarsOnGrid = (rerollWeather = true, skipFormation = false) => {
      const isSoloHotlap = sessionTypeRef.current !== 'race';
      const useFormation = !isSoloHotlap && !skipFormation && enableFormationLapRef.current;
      const isTimeTrial = sessionTypeRef.current === 'timeTrial';
      const freshGrid = !usedInitialGridOrder ? initialGridEntries : buildGridEntries();
      if (fullGridHydrated) {
        usedInitialGridOrder = true;
      }
      const totalSamples = activeTrack.samples.length;
      const wMode = isTimeTrial ? 'dry' : settingsRef.current.weatherMode;
      const raceLaps = isSoloHotlap ? 1 : totalLapsRef.current;
      const shouldRollWeather =
        rerollWeather || lastWeatherRollSeedRef.current !== raceSeedRef.current;

      if (shouldRollWeather) {
        lastWeatherRollSeedRef.current = raceSeedRef.current;
        if (wMode === 'dry') {
          rainIntensity = 0;
          targetRainIntensity = 0;
          trackWetness = 0;
        } else if (wMode === 'rain') {
          rainIntensity = 0.88;
          targetRainIntensity = 0.88;
          trackWetness = 0.86;
        } else {
          // Circuit-aware truly randomized Dynamic weather: dry ALWAYS predominates over rain
          const rainChance = getCircuitDynamicRainChance(activeTrack.circuitId);
          const willHaveRain = Math.random() < rainChance;
          dynamicPeakRain = 0.62 + Math.random() * 0.34;

          if (!willHaveRain) {
            dynamicStartsWet = false;
            dynamicBaseRain = 0;
            rainIntensity = 0;
            targetRainIntensity = 0;
            trackWetness = 0;
            dynamicScenario = 'dry_all';
            dynamicRainStartFrac = 1.1;
            dynamicRainEndFrac = 1.1;
            dynamicSecondStartFrac = 1.1;
          } else if (raceLaps <= 1) {
            dynamicStartsWet = true;
            dynamicBaseRain = 0.44 + Math.random() * 0.34;
            rainIntensity = dynamicBaseRain;
            targetRainIntensity = dynamicBaseRain;
            trackWetness = THREE.MathUtils.clamp(dynamicBaseRain * 0.92, 0.38, 0.86);
            dynamicScenario = 'wet_all';
            dynamicRainStartFrac = 0.2;
            dynamicRainEndFrac = 1.1;
            dynamicSecondStartFrac = 1.1;
          } else {
            const scenarioRoll = Math.random();
            if (scenarioRoll < 0.30) {
              dynamicStartsWet = true;
              const heavyStart = Math.random() < 0.38;
              dynamicBaseRain = heavyStart
                ? 0.68 + Math.random() * 0.18
                : 0.42 + Math.random() * 0.18;
              rainIntensity = dynamicBaseRain;
              targetRainIntensity = dynamicBaseRain;
              trackWetness = THREE.MathUtils.clamp(dynamicBaseRain * 0.94, 0.40, 0.88);

              if (scenarioRoll < 0.09) {
                dynamicScenario = 'wet_all';
                dynamicRainStartFrac = 0.2 + Math.random() * 0.25;
                dynamicRainEndFrac = 1.1;
                dynamicSecondStartFrac = 1.1;
              } else if (scenarioRoll < 0.24 || raceLaps < 5) {
                dynamicScenario = 'wet_to_dry';
                dynamicRainStartFrac = 0.12 + Math.random() * 0.14;
                dynamicRainEndFrac = 0.24 + Math.random() * 0.28;
                dynamicSecondStartFrac = 1.1;
              } else {
                dynamicScenario = 'wet_dry_wet';
                dynamicRainStartFrac = 0.10;
                dynamicRainEndFrac = 0.20 + Math.random() * 0.14;
                dynamicSecondStartFrac = dynamicRainEndFrac + 0.28 + Math.random() * 0.14;
              }
            } else {
              dynamicStartsWet = false;
              dynamicBaseRain = 0;
              rainIntensity = 0;
              targetRainIntensity = 0;
              trackWetness = 0;

              if (scenarioRoll < 0.62 || raceLaps < 5) {
                dynamicScenario = 'dry_to_wet';
                dynamicRainStartFrac = 0.18 + Math.random() * 0.36;
                dynamicRainEndFrac = 1.1;
                dynamicSecondStartFrac = 1.1;
              } else {
                dynamicScenario = 'dry_wet_dry';
                dynamicRainStartFrac = 0.14 + Math.random() * 0.20;
                dynamicRainEndFrac = Math.min(
                  0.72,
                  dynamicRainStartFrac + 0.24 + Math.random() * 0.18
                );
                dynamicSecondStartFrac = 1.1;
              }
            }
          }
        }
        initialRainIntensity = rainIntensity;
        initialTargetRain = targetRainIntensity;
        initialTrackWetness = trackWetness;
      } else {
        // Restore exact pre-race weather state when transitioning from Presentation -> Racing
        rainIntensity = initialRainIntensity;
        targetRainIntensity = initialTargetRain;
        trackWetness = initialTrackWetness;
      }
      syncWeatherVisuals(true);
      rainLightBlinkTimer = 0;
      lastRainLightLit = false;
      setF1RainLightLit(false);
      syncRainLight(0);
      const initCond: TrackCondition =
        trackWetness > 0.58 ? 'wet' : trackWetness > 0.16 ? 'damp' : 'dry';
      onPreRaceWeatherRef.current?.(initCond, rainIntensity > 0.15);

      // Build randomized, staggered pit-stop window for AI cars in 10+ lap races
      const aiIndices: number[] = [];
      for (let idx = 0; idx < freshGrid.length; idx++) {
        if (!freshGrid[idx].isPlayer) aiIndices.push(idx);
      }
      const plannedLapMap = new Map<number, number>();
      if (raceLaps >= 10) {
        const winMin = raceLaps === 10 ? 4 : Math.max(4, Math.round(raceLaps * 0.34));
        const winMax = raceLaps === 10 ? 7 : Math.min(raceLaps - 3, Math.round(raceLaps * 0.76));
        const winSpan = Math.max(1, winMax - winMin + 1);
        const dryPoolForPlan: TireCompoundId[] = ['soft', 'medium', 'hard'];
        const teamAssignedLap = new Map<number, number>();
        aiIndices.forEach((gridIdx, order) => {
          const isDryPlan = trackWetness <= 0.28;
          const startCmp = isDryPlan ? dryPoolForPlan[gridIdx % dryPoolForPlan.length] : 'intermediate';
          const jitter = Math.floor(Math.random() * 2);
          let candidateLap: number;
          if (!isDryPlan) {
            candidateLap = winMin + (order % winSpan);
          } else if (startCmp === 'soft') {
            candidateLap = Math.min(winMax, winMin + Math.floor(winSpan * 0.15) + jitter);
          } else if (startCmp === 'medium') {
            candidateLap = Math.min(winMax, winMin + Math.floor(winSpan * 0.45) + jitter);
          } else {
            candidateLap = Math.max(winMin, winMax - jitter);
          }
          const teamIdx = freshGrid[gridIdx].teamIndex;
          const mateLap = teamAssignedLap.get(teamIdx);
          if (mateLap !== undefined && mateLap === candidateLap && winSpan > 1) {
            candidateLap = candidateLap < winMax ? candidateLap + 1 : candidateLap - 1;
          }
          teamAssignedLap.set(teamIdx, candidateLap);
          plannedLapMap.set(gridIdx, candidateLap);
        });
      }

      activeRefRace = getAiReferenceRacePace(
        settingsRef.current.aiDifficulty,
        settingsRef.current.drivingMode === 'simulator'
      );
      estimatedRefLapMs = activeRefRace.poleMs;

      if (sessionTypeRef.current === 'qualifying') {
        const initQualiWeather: TrackCondition =
          trackWetness > 0.58 ? 'wet' : trackWetness > 0.16 ? 'damp' : 'dry';
        aiQualiBenchmarks = generateAiQualifyingBenchmarks(
          teamsRef.current,
          selectedTeamIdxRef.current,
          selectedDriverIdxRef.current,
          activeRefRace.poleMs,
          settingsRef.current.aiDifficulty,
          initQualiWeather,
          activeRefRace.spreadMs,
          settingsRef.current.drivingMode
        );
      } else {
        aiQualiBenchmarks = [];
      }

      // Re-map racers to fresh team names/colors & starting grid slots
      const _gridPt = new THREE.Vector3();
      const _gridTang = new THREE.Vector3();
      const _gridRt = new THREE.Vector3();
      const _gridUp = new THREE.Vector3(0, 1, 0);
      freshGrid.forEach((entry, gridPos) => {
        const racer = fullGridHydrated
          ? racers[gridPos]
          : gridPos === playerGridSlotIdx
            ? racers[0]
            : undefined;
        if (!racer) return;
        const driver = entry.team.drivers[entry.driverIdx];
        const liveryChanged = racer.teamId !== entry.team.id || racer.id !== driver.id;
        racer.id = driver.id;
        racer.code = driver.code;
        racer.name = driver.name;
        racer.flagCode = driver.flagCode;
        racer.teamId = entry.team.id;
        racer.teamName = entry.team.name;
        racer.teamColor = entry.team.primaryColor;
        racer.teamFlagCode = entry.team.flagCode;
        racer.teamIndex = entry.teamIndex;
        racer.isPlayer = entry.isPlayer;
        racer.paceFactor = driver.paceFactor;
        if (liveryChanged) {
          racer.rig.updateLivery(entry.team, driver);
        }

        const row = Math.floor(gridPos / 2);
        const col = gridPos % 2 === 0 ? -1 : 1;
        const distBack = isSoloHotlap
          ? Math.min(115, activeTrack.totalLength * 0.03)
          : 9 + row * 7.2 + (col === 1 ? 2.8 : 0);
        const uBack = (((1 - distBack / activeTrack.totalLength) % 1) + 1) % 1;
        activeTrack.curve.getPointAt(uBack, _gridPt);
        activeTrack.curve.getTangentAt(uBack, _gridTang).normalize();
        _gridRt.crossVectors(_gridTang, _gridUp).normalize();
        const sIdx = Math.floor(uBack * totalSamples) % totalSamples;
        const lane = isSoloHotlap ? 0 : col * 3.1;
        const rollingStartSpeed = isSoloHotlap ? 58.0 : 0;

        racer.pos.copy(_gridPt).addScaledVector(_gridRt, lane);
        racer.yaw = Math.atan2(-_gridTang.x, -_gridTang.z);
        racer.speed = rollingStartSpeed;
        racer.steerAngle = 0;
        racer.sampleIndex = sIdx;
        racer.prevT = uBack;
        racer.lap = 1;
        racer.totalProgress = uBack - 1; // behind finish line (< 0)
        racer.laneOffset = lane;
        racer.targetLaneOffset = lane;
        racer.finished = false;
        racer.finishTimeMs = 0;
        racer.lapStartMs = 0;
        racer.bestLapMs = null;
        racer.lastLapMs = null;
        racer.sectors = [null, null, null];
        racer.bestSectors = [null, null, null];
        racer.lastSectorIdx = 0;
        racer.sectorStartMs = 0;
        racer.hasCrossedStartLine = false;
        racer.checkpointStage = 0;
        racer.drsActive = false;
        racer.drsBlend = 0;
        racer.drsDetectedZone = 0;
        racer.drsDetectedEligible = false;
        racer.prevDrsZone = 0;
        racer.smoothedSteerInput = 0;
        racer.prevSpeed = rollingStartSpeed;
        racer.longG = 0;
        racer.latG = 0;
        racer.pitch = 0;
        racer.roll = 0;
        racer.latSpeed = 0;
        racer.pushVx = 0;
        racer.pushVz = 0;
        racer.yawKnock = 0;
        racer.slopePitch = Math.asin(THREE.MathUtils.clamp(_gridTang.y, -0.42, 0.42));
        racer.slopeRoll = 0;
        racer.tireWear = 0;
        if (entry.isPlayer) {
          racer.tireCompound = settingsRef.current.tireCompound;
        } else if (trackWetness > 0.65) {
          racer.tireCompound = Math.random() < 0.72 ? 'wet' : 'intermediate';
        } else if (trackWetness > 0.28) {
          racer.tireCompound = Math.random() < 0.75 ? 'intermediate' : 'wet';
        } else {
          const dryPool: TireCompoundId[] = ['soft', 'medium', 'hard'];
          racer.tireCompound = dryPool[gridPos % dryPool.length];
        }
        racer.rig.setTireCompound(racer.tireCompound);
        racer.throttleLoad = 0;
        racer.brakeLoad = 0;
        racer.aiPitState = 'none';
        racer.aiPitTimerSec = 0;
        racer.aiPitTargetCompound = racer.tireCompound;
        racer.aiPlannedPitLap = entry.isPlayer ? null : (plannedLapMap.get(gridPos) ?? null);
        racer.aiPitPending = false;
        racer.aiHasDonePlannedStop = false;
        racer.aiWeatherReactLap = null;
        racer.inPitTunnel = false;
        racer.simSlipYawRate = 0;
        racer.simActiveYawRate = 0;
        racer.simPrevSteer = 0;
        racer.aiErrorTimer = 0;
        racer.aiErrorSpeedMult = 1;
        racer.aiErrorLaneDelta = 0;
        racer.aiErrorZoneCheck = -1;
        racer.aiFinishStage = 'active';
        racer.aiFinishTimer = 0;

        if (racer.rig.root.parent !== scene) {
          scene.add(racer.rig.root);
        }
        racer.rig.root.visible = true;
        racer.rig.root.scale.setScalar(1);
        racer.rig.root.position.copy(racer.pos);
        racer.rig.root.rotation.order = 'YXZ';
        racer.rig.root.rotation.set(racer.slopePitch, racer.yaw, 0);
        racer.rig.setSteerAngle(0);
        racer.rig.setSuspensionAttitude(0, 0);
        carCachedT[gridPos] = uBack;
        carCachedLat[gridPos] = lane;
        carCachedGroundY[gridPos] = _gridPt.y;
        carFx[gridPos] = -Math.sin(racer.yaw);
        carFz[gridPos] = -Math.cos(racer.yaw);
        carPitBusy[gridPos] = 0;
        carNeedContainment[gridPos] = false;
        const camMode = settingsRef.current.cameraMode;
        racer.rig.setCockpitView(entry.isPlayer && camMode === 'cockpit');
        racer.rig.setTcamRearCulled(
          entry.isPlayer && camMode === 'tcam' && screenRef.current === 'racing'
        );
        racer.rig.setDashboardActive(entry.isPlayer);
        racer.gridRow = row;
        racer.gridT = uBack;
        racer.gridLane = lane;
        racer.gridYaw = racer.yaw;
        racer.gridX = racer.pos.x;
        racer.gridZ = racer.pos.z;
        racer.gridFx = -Math.sin(racer.yaw);
        racer.gridFz = -Math.cos(racer.yaw);
        racer.formationCheckpoint = 0;
        racer.formationDone = false;

        if (entry.isPlayer) {
          playerRacerIndex = fullGridHydrated ? gridPos : 0;
          playerLatestT = uBack;
          playerLatestLat = lane;
          playerGridSlot.x = racer.pos.x;
          playerGridSlot.y = _gridPt.y;
          playerGridSlot.z = racer.pos.z;
          playerGridSlot.yaw = racer.yaw;
          playerGridSlot.fx = racer.gridFx;
          playerGridSlot.fz = racer.gridFz;
          playerGridSlot.rx = -racer.gridFz;
          playerGridSlot.rz = racer.gridFx;
          playerGridSlot.t = uBack;
          playerGridSlot.lane = lane;
          formationBoxGroup.position.set(racer.pos.x, _gridPt.y + 0.08, racer.pos.z);
          formationBoxGroup.rotation.set(0, racer.yaw, 0);
          racer.rig.setDashboardTelemetry(isSoloHotlap ? 6 : 1, Math.round(rollingStartSpeed * 3.6), isSoloHotlap ? 10500 : 4000);
        }
      });

      phase = isSoloHotlap ? 'racing' : useFormation ? 'formation' : 'countdown';
      formationElapsedSec = 0;
      formationCheckpoint = 0;
      formationApproachingBox = false;
      formationInBox = false;
      formationInBoxHoldTimer = 0;
      formationOverspeed = false;
      formationTireTemp = 0.28;
      formationBoxGroup.visible = useFormation;
      countdownTimer = 0;
      countdownStartTimestampMs = 0;
      lightsCount = isSoloHotlap ? -1 : 0;
      lightsOutDelay = 0.55 + Math.random() * 0.85;
      lastLightsSentVisible = false;
      lastLightsSentCount = -99;
      raceElapsedMs = 0;
      launchBoostTimer = 0;
      launchStatus = 'none';
      raceFinished = false;
      playerFinishCoastTimer = 0;
      resultsCaptured = false;
      raceWinnerCaptured = false;
      raceAiWinner = null;
      capturedFinishStandings = null;
      capturedRecordedLapMs = 0;
      finishedNotified = false;
      telemetryAccumulator = 0.085;
      telemetryEmitCount = 0;
      cachedStandingsEmission = [];
      cachedMinimapDotsEmission = [];
      cachedSectorsEmission = [null, null, null];
      cachedBestSectorsEmission = [null, null, null];
      lastSunPosX = Number.NaN;
      lastSunPosZ = Number.NaN;
      cameraInitialized = false;
      camAccelSmoothG = 0;
      pitState = 'track';
      pitTimerSec = 0;
      pitTargetSec = PIT_STOP_DURATION_SEC;
      pitVisitServiced = false;
      lastQueuedPitCompound = settingsRef.current.tireCompound;
      pendingPitCompoundRef.current = settingsRef.current.tireCompound;
      pitSwapExtended = false;
      manualPitDone = false;
      manualPitReleaseTimerSec = 0;
      playerGear = isSoloHotlap ? 6 : 1;
      activeAiDifficulty = settingsRef.current.aiDifficulty;

      activeTrack.setActivePitTeam(
        selectedTeamIdxRef.current,
        teamsRef.current[selectedTeamIdxRef.current]?.primaryColor
      );

      activeTrack.startLightsBulbs.forEach((mat) => {
        mat.color.setHex(0x3f3f46);
        mat.emissive.setHex(0x000000);
      });
      startLightsSyncRefRef.current?.current?.update(phase === 'countdown', 0, countdownStartTimestampMs);
      sprayAges.fill(-99);
      sprayAlphas.fill(0);
      sprayPosAttr.needsUpdate = true;
      sprayAlphaAttr.needsUpdate = true;
      sprayDirty = false;
      sprayPoints.visible = false;
    };

    const applyPlayerStartingCompound = (compound: TireCompoundId) => {
      const pCar = racers.find((r) => r.isPlayer) || racers[0];
      if (!pCar) return;
      pCar.tireCompound = compound;
      pCar.tireWear = 0;
      pCar.rig.setTireCompound(compound);
      lastQueuedPitCompound = compound;
      pendingPitCompoundRef.current = compound;
    };

    const _liveAiPt = new THREE.Vector3();
    const _liveAiTang = new THREE.Vector3();
    const _liveAiRt = new THREE.Vector3();
    const _liveAiUp = new THREE.Vector3(0, 1, 0);
    const hydrateAiSlotForLiveGrid = (racer: RacerEntity, gridPos: number) => {
      const isSoloHotlap = sessionTypeRef.current !== 'race';
      const raceLaps = isSoloHotlap ? 1 : totalLapsRef.current;
      const totalSamples = activeTrack.samples.length;
      const row = Math.floor(gridPos / 2);
      const col = gridPos % 2 === 0 ? -1 : 1;
      const distBack = isSoloHotlap
        ? Math.min(115, activeTrack.totalLength * 0.03)
        : 9 + row * 7.2 + (col === 1 ? 2.8 : 0);
      const uBack = (((1 - distBack / activeTrack.totalLength) % 1) + 1) % 1;
      activeTrack.curve.getPointAt(uBack, _liveAiPt);
      activeTrack.curve.getTangentAt(uBack, _liveAiTang).normalize();
      _liveAiRt.crossVectors(_liveAiTang, _liveAiUp).normalize();
      const sIdx = Math.floor(uBack * totalSamples) % totalSamples;
      const lane = isSoloHotlap ? 0 : col * 3.1;

      racer.pos.copy(_liveAiPt).addScaledVector(_liveAiRt, lane);
      racer.yaw = Math.atan2(-_liveAiTang.x, -_liveAiTang.z);
      racer.speed = 0;
      racer.steerAngle = 0;
      racer.sampleIndex = sIdx;
      racer.prevT = uBack;
      racer.lap = 1;
      racer.totalProgress = uBack - 1;
      racer.laneOffset = lane;
      racer.targetLaneOffset = lane;
      racer.finished = false;
      racer.finishTimeMs = 0;
      racer.lapStartMs = 0;
      racer.bestLapMs = null;
      racer.lastLapMs = null;
      racer.sectors = [null, null, null];
      racer.bestSectors = [null, null, null];
      racer.lastSectorIdx = 0;
      racer.sectorStartMs = 0;
      racer.hasCrossedStartLine = false;
      racer.checkpointStage = 0;
      racer.drsActive = false;
      racer.drsBlend = 0;
      racer.drsDetectedZone = 0;
      racer.drsDetectedEligible = false;
      racer.prevDrsZone = 0;
      racer.smoothedSteerInput = 0;
      racer.prevSpeed = 0;
      racer.longG = 0;
      racer.latG = 0;
      racer.pitch = 0;
      racer.roll = 0;
      racer.latSpeed = 0;
      racer.pushVx = 0;
      racer.pushVz = 0;
      racer.yawKnock = 0;
      racer.slopePitch = Math.asin(THREE.MathUtils.clamp(_liveAiTang.y, -0.42, 0.42));
      racer.slopeRoll = 0;
      racer.tireWear = 0;
      if (trackWetness > 0.65) {
        racer.tireCompound = Math.random() < 0.72 ? 'wet' : 'intermediate';
      } else if (trackWetness > 0.28) {
        racer.tireCompound = Math.random() < 0.75 ? 'intermediate' : 'wet';
      } else {
        const dryPool: TireCompoundId[] = ['soft', 'medium', 'hard'];
        racer.tireCompound = dryPool[gridPos % dryPool.length];
      }
      racer.rig.setTireCompound(racer.tireCompound);
      racer.throttleLoad = 0;
      racer.brakeLoad = 0;
      racer.aiPitState = 'none';
      racer.aiPitTimerSec = 0;
      racer.aiPitTargetCompound = racer.tireCompound;
      if (raceLaps >= 10) {
        const winMin = raceLaps === 10 ? 4 : Math.max(4, Math.round(raceLaps * 0.34));
        const winMax = raceLaps === 10 ? 7 : Math.min(raceLaps - 3, Math.round(raceLaps * 0.76));
        const winSpan = Math.max(1, winMax - winMin + 1);
        const jitter = gridPos % 2;
        if (trackWetness > 0.28) {
          racer.aiPlannedPitLap = winMin + (gridPos % winSpan);
        } else if (racer.tireCompound === 'soft') {
          racer.aiPlannedPitLap = Math.min(winMax, winMin + Math.floor(winSpan * 0.15) + jitter);
        } else if (racer.tireCompound === 'medium') {
          racer.aiPlannedPitLap = Math.min(winMax, winMin + Math.floor(winSpan * 0.45) + jitter);
        } else {
          racer.aiPlannedPitLap = Math.max(winMin, winMax - jitter);
        }
      } else {
        racer.aiPlannedPitLap = null;
      }
      racer.aiPitPending = false;
      racer.aiHasDonePlannedStop = false;
      racer.aiWeatherReactLap = null;
      racer.inPitTunnel = false;
      racer.simSlipYawRate = 0;
      racer.simActiveYawRate = 0;
      racer.simPrevSteer = 0;
      racer.aiErrorTimer = 0;
      racer.aiErrorSpeedMult = 1;
      racer.aiErrorLaneDelta = 0;
      racer.aiErrorZoneCheck = -1;
      racer.aiFinishStage = 'active';
      racer.aiFinishTimer = 0;
      if (racer.rig.root.parent !== scene) {
        scene.add(racer.rig.root);
      }
      racer.rig.root.visible = true;
      racer.rig.root.scale.setScalar(1);
      racer.rig.root.position.copy(racer.pos);
      racer.rig.root.rotation.order = 'YXZ';
      racer.rig.root.rotation.set(racer.slopePitch, racer.yaw, 0);
      racer.rig.setSteerAngle(0);
      racer.rig.setSuspensionAttitude(0, 0);
      racer.rig.setCockpitView(false);
      racer.rig.setDashboardActive(false);
      racer.gridRow = row;
      racer.gridT = uBack;
      racer.gridLane = lane;
      racer.gridYaw = racer.yaw;
      racer.gridX = racer.pos.x;
      racer.gridZ = racer.pos.z;
      racer.gridFx = -Math.sin(racer.yaw);
      racer.gridFz = -Math.cos(racer.yaw);
      racer.formationCheckpoint = 0;
      racer.formationDone = false;

      carCachedT[gridPos] = uBack;
      carCachedLat[gridPos] = lane;
      carCachedGroundY[gridPos] = _liveAiPt.y;
      carFx[gridPos] = racer.gridFx;
      carFz[gridPos] = racer.gridFz;
      carPitBusy[gridPos] = 0;
      carNeedContainment[gridPos] = false;
    };

    const finalizeFullGrid = () => {
      if (fullGridHydrated) return;
      const prevPlayerIdx = playerRacerIndex;
      const pCachedT = carCachedT[prevPlayerIdx];
      const pCachedLat = carCachedLat[prevPlayerIdx];
      const pCachedGroundY = carCachedGroundY[prevPlayerIdx];
      const pFx = carFx[prevPlayerIdx];
      const pFz = carFz[prevPlayerIdx];
      const pPitBusy = carPitBusy[prevPlayerIdx];
      const pNeedContain = carNeedContainment[prevPlayerIdx];
      const alreadyOnGrid = screenRef.current !== 'loading';

      fullGridHydrated = true;
      usedInitialGridOrder = true;
      racers.length = 0;
      sortedRacers.length = 0;
      minimapDotsPool.length = 0;
      raceStandingsPool.length = 0;
      let nextPlayerIdx = 0;
      for (let g = 0; g < initialGridEntries.length; g++) {
        const r = builtGridRacers[g];
        if (!r) continue;
        if (r.isPlayer) {
          nextPlayerIdx = racers.length;
        } else if (alreadyOnGrid) {
          hydrateAiSlotForLiveGrid(r, racers.length);
        }
        racers.push(r);
        sortedRacers.push(r);
        minimapDotsPool.push({
          id: r.id,
          x: 0,
          y: 0,
          isPlayer: r.isPlayer,
          color: r.isPlayer ? '#ff2424' : '#4b5563',
        });
        raceStandingsPool.push({
          id: r.id,
          code: r.code,
          name: r.name,
          flagCode: r.flagCode,
          teamId: r.teamId,
          teamName: r.teamName,
          teamColor: r.teamColor,
          teamFlagCode: r.teamFlagCode,
          position: racers.length,
          lap: 1,
          progress: 0,
          gapSeconds: 0,
          isPlayer: r.isPlayer,
          finished: false,
          finishTimeMs: 0,
          bestLapMs: null,
        });
      }
      playerRacerIndex = nextPlayerIdx;
      if (alreadyOnGrid) {
        carCachedT[nextPlayerIdx] = pCachedT;
        carCachedLat[nextPlayerIdx] = pCachedLat;
        carCachedGroundY[nextPlayerIdx] = pCachedGroundY;
        carFx[nextPlayerIdx] = pFx;
        carFz[nextPlayerIdx] = pFz;
        carPitBusy[nextPlayerIdx] = pPitBusy;
        carNeedContainment[nextPlayerIdx] = pNeedContain;
        telemetryAccumulator = 0.085;
      } else {
        placeCarsOnGrid(false);
        if (firstPresentationRendered) {
          presentationDirty = true;
        }
      }
      if (bgAiStartMs > 0) {
        loadTiming.bgAiCarsMs = Math.round(nowPerf() - bgAiStartMs);
        (window as unknown as { __fgpLastLoadTiming?: typeof loadTiming }).__fgpLastLoadTiming = {
          ...loadTiming,
        };
        console.info('[RaceLoad] Background AI grid ready (ms)', {
          bgAiCarsMs: loadTiming.bgAiCarsMs,
          bgAiCarsCount: loadTiming.bgAiCarsCount,
          totalRacers: racers.length,
        });
      }
    };

    const ensureAllAiCarsReady = () => {
      if (fullGridHydrated || disposed) return;
      if (bgAiTimerId) {
        window.clearTimeout(bgAiTimerId);
        bgAiTimerId = 0;
      }
      if (bgAiStartMs === 0) bgAiStartMs = nowPerf();
      while (pendingAiSlots.length > 0) {
        const slotIdx = pendingAiSlots.shift()!;
        const entry = initialGridEntries[slotIdx];
        if (!entry) continue;
        const aiRacer = createRacerForEntry(entry, slotIdx);
        positionCarVisuallyAtGridSlot(aiRacer, slotIdx);
      }
      finalizeFullGrid();
    };

    const scheduleBackgroundAiCars = () => {
      if (disposed || fullGridHydrated || bgAiTimerId) return;
      if (bgAiStartMs === 0) bgAiStartMs = nowPerf();
      const paceMs = isMobileViewport ? 28 : 16;
      const spawnNextSlice = () => {
        bgAiTimerId = 0;
        if (disposed || fullGridHydrated) return;
        if (deferBgAiUntilFirstGridFrame) return;
        const slotIdx = pendingAiSlots.shift();
        if (slotIdx !== undefined) {
          const entry = initialGridEntries[slotIdx];
          if (entry) {
            const aiRacer = createRacerForEntry(entry, slotIdx);
            positionCarVisuallyAtGridSlot(aiRacer, slotIdx);
          }
        }
        if (pendingAiSlots.length > 0) {
          bgAiTimerId = window.setTimeout(spawnNextSlice, paceMs);
        } else {
          finalizeFullGrid();
        }
      };
      bgAiTimerId = window.setTimeout(spawnNextSlice, paceMs);
    };

    const safePlaceCarsOnGrid = (rerollWeather = false) => {
      ensureAllAiCarsReady();
      placeCarsOnGrid(rerollWeather);
    };

    try {
      placeCarsOnGrid(true);
      resetRaceRef.current = safePlaceCarsOnGrid;

      const completeFormationToGrid = () => {
        if (phase !== 'formation') return;
        inputRef.current.throttle = false;
        inputRef.current.brake = false;
        inputRef.current.drsRequested = false;
        inputRef.current.steerTarget = 0;
        placeCarsOnGrid(false, true);
      };
      if (skipFormationRef) {
        skipFormationRef.current = completeFormationToGrid;
      }
      if (manualPitControlRefRef.current) {
        manualPitControlRefRef.current.current = {
          addGunTimeSec(sec: number) {
            if (pitState !== 'servicing' || manualPitDone) return;
            pitTimerSec += Math.max(0, sec);
          },
          completeStop() {
            if (pitState !== 'servicing') return Math.round(pitTimerSec * 1000);
            manualPitDone = false;
            manualPitReleaseTimerSec = 0;
            const pCar = racers.find((r) => r.isPlayer);
            if (pCar) {
              pCar.tireCompound = pendingPitCompoundRef.current;
              pCar.tireWear = 0;
              pCar.latSpeed = 0;
              pCar.pushVx = 0;
              pCar.pushVz = 0;
              pCar.yawKnock = 0;
              pCar.simSlipYawRate = 0;
              pCar.simActiveYawRate = 0;
              pCar.simPrevSteer = 0;
              pCar.rig.setTireCompound(pCar.tireCompound);
              onPitStopCompleteRef.current(pCar.tireCompound);
            }
            pitState = 'released';
            return Math.max(0, Math.round(pitTimerSec * 1000));
          },
          reset() {
            manualPitDone = false;
            manualPitReleaseTimerSec = 0;
          },
        };
      }

      // Complete all pending AI cars in tiny non-blocking slices DURING loading so
      // the presentation screen opens completely idle and instantly responsive.
      const disposeOnMidLoadCancel = () => {
        window.removeEventListener('resize', handleResize);
        resizeObserver?.disconnect();
        const disposeSet = new Set<CarRig>();
        for (let ri = 0; ri < racers.length; ri++) disposeSet.add(racers[ri].rig);
        for (let gi = 0; gi < builtGridRacers.length; gi++) {
          const gr = builtGridRacers[gi];
          if (gr) disposeSet.add(gr.rig);
        }
        disposeSet.forEach((rRig) => {
          if (rRig.root.parent === scene) scene.remove(rRig.root);
          rRig.dispose();
        });
        racers.length = 0;
        racerRigsRef.current = [];
        scene.remove(formationBoxGroup);
        fBoxPadGeo.dispose();
        fBoxPadMat.dispose();
        fBoxLineMat.dispose();
        fBoxSideGeo.dispose();
        fBoxFrontGeo.dispose();
        fBoxChevronGeo.dispose();
        nightFillLight?.dispose();
        envTex?.dispose();
        shadowTex?.dispose();
        skyGeo.dispose();
        skyMat.dispose();
        rainGeo.dispose();
        rainMat.dispose();
        sprayGeo.dispose();
        sprayMat.dispose();
        sprayTex.dispose();
        releaseCachedCircuitTrack(activeTrack);
        disposeRendererOnly();
      };

      if (pendingAiSlots.length > 0 && !fullGridHydrated) {
        if (bgAiStartMs === 0) bgAiStartMs = nowPerf();
        const totalAiPending = pendingAiSlots.length;
        const aiSliceSize = isMobileViewport ? 2 : 3;
        let aiBuiltCount = 0;
        while (pendingAiSlots.length > 0 && !disposed) {
          for (let s = 0; s < aiSliceSize && pendingAiSlots.length > 0; s++) {
            const slotIdx = pendingAiSlots.shift();
            if (slotIdx === undefined) break;
            const entry = initialGridEntries[slotIdx];
            if (!entry) continue;
            const aiRacer = createRacerForEntry(entry, slotIdx);
            positionCarVisuallyAtGridSlot(aiRacer, slotIdx);
            aiBuiltCount++;
          }
          const frac = aiBuiltCount / Math.max(1, totalAiPending);
          reportProgress(82 + Math.round(frac * 10));
          await yieldToPaint();
        }
        if (disposed) {
          disposeOnMidLoadCancel();
          return;
        }
        finalizeFullGrid();
      } else if (!isSoftwareGl && !loadTiming.trackCacheHit) {
        await yieldToPaint();
        if (disposed) {
          disposeOnMidLoadCancel();
          return;
        }
      }

      markLoadStage('compile-scene');
      const compileStartMs = nowPerf();
      if (!isSoftwareGl && !loadTiming.trackCacheHit) {
        try {
          activeRenderer.compile(scene, camera);
        } catch (compileErr) {
          console.warn('[RaceLoad] Shader pre-compile warning:', compileErr);
        }
      }
      loadTiming.shadersWarmupMs = Math.round(nowPerf() - compileStartMs);
      reportProgress(94);
      await yieldToPaint();
      if (disposed) {
        window.removeEventListener('resize', handleResize);
        resizeObserver?.disconnect();
        const disposeSet = new Set<CarRig>();
        for (let ri = 0; ri < racers.length; ri++) disposeSet.add(racers[ri].rig);
        for (let gi = 0; gi < builtGridRacers.length; gi++) {
          const gr = builtGridRacers[gi];
          if (gr) disposeSet.add(gr.rig);
        }
        disposeSet.forEach((rRig) => {
          if (rRig.root.parent === scene) scene.remove(rRig.root);
          rRig.dispose();
        });
        racers.length = 0;
        racerRigsRef.current = [];
        scene.remove(formationBoxGroup);
        fBoxPadGeo.dispose();
        fBoxPadMat.dispose();
        fBoxLineMat.dispose();
        fBoxSideGeo.dispose();
        fBoxFrontGeo.dispose();
        fBoxChevronGeo.dispose();
        nightFillLight?.dispose();
        envTex?.dispose();
        shadowTex?.dispose();
        skyGeo.dispose();
        skyMat.dispose();
        rainGeo.dispose();
        rainMat.dispose();
        sprayGeo.dispose();
        sprayMat.dispose();
        sprayTex.dispose();
        releaseCachedCircuitTrack(activeTrack);
        disposeRendererOnly();
        return;
      }
    } catch (err) {
      console.warn('[RaceLoad] Grid/compile warning:', err);
    }

      // Deferred rear-view roll-hoop warmup: runs asynchronously AFTER the first visible presentation frame
      // so shader/renderTarget warmup never blocks the loading -> track presentation transition.
      const runDeferredRearViewWarmup = () => {
        if (disposed || contextLost || rearViewWarmupDone || rearViewActiveRef.current) return;
        const warmPlayer = racers[playerRacerIndex] || racers[0];
        if (!warmPlayer) return;
        rearViewWarmupDone = true;

        let rearWarmupTarget: THREE.WebGLRenderTarget | null = null;
        const savedFov = camera.fov;
        const savedFar = camera.far;
        const savedCamPos = camera.position.clone();
        const savedCamQuat = camera.quaternion.clone();
        const savedCamUp = camera.up.clone();
        const savedSkyPos = skyDome.position.clone();
        const savedSunPos = sunLight.position.clone();
        const savedSunTargetPos = sunLight.target.position.clone();
        const savedShadowAuto = activeRenderer.shadowMap.autoUpdate;
        const savedCullFlags: Array<{ obj: THREE.Object3D; culled: boolean }> = [];

        try {
          const warmPreset = settingsRef.current.graphics?.preset ?? 'medium';
          const warmBaseFar =
            warmPreset === 'low'
              ? isSingapore
                ? 950
                : 1400
              : warmPreset === 'medium'
                ? isSingapore
                  ? 1250
                  : 2000
                : isSingapore
                  ? 1450
                  : 2600;
          const warmRearFar = Math.max(420, Math.round(warmBaseFar * 0.58));

          const [sunOx, sunOy, sunOz] = TRACK_LIGHTING.sunOffset;
          sunLight.position.set(warmPlayer.pos.x + sunOx, warmPlayer.pos.y + sunOy, warmPlayer.pos.z + sunOz);
          sunLight.target.position.copy(warmPlayer.pos);
          sunLight.updateMatrixWorld();
          sunLight.target.updateMatrixWorld();

          _forward.set(-Math.sin(warmPlayer.yaw), 0, -Math.cos(warmPlayer.yaw));
          _camUp.set(0, 1, 0);
          _camPosTarget
            .copy(warmPlayer.pos)
            .addScaledVector(_camUp, 1.16)
            .addScaledVector(_forward, -0.35);
          _camLookTarget
            .copy(warmPlayer.pos)
            .addScaledVector(_camUp, 0.56)
            .addScaledVector(_forward, -16.0);

          warmPlayer.rig.root.traverse((obj) => {
            savedCullFlags.push({ obj, culled: obj.frustumCulled });
            obj.frustumCulled = false;
          });

          warmPlayer.rig.setCockpitView(false);
          warmPlayer.rig.setTcamRearCulled(false);
          warmPlayer.rig.root.updateMatrixWorld(true);
          camera.fov = 74;
          camera.far = warmRearFar;
          camera.updateProjectionMatrix();
          camera.up.set(0, 1, 0);
          camera.position.copy(_camPosTarget);
          camera.lookAt(_camLookTarget);
          skyDome.position.set(camera.position.x, 0, camera.position.z);

          const rearWarmStartMs = nowPerf();
          activeRenderer.shadowMap.autoUpdate = false;
          if (!isSoftwareGl && warmPreset !== 'low') {
            rearWarmupTarget = new THREE.WebGLRenderTarget(128, 72, {
              depthBuffer: true,
              stencilBuffer: false,
            });
            activeRenderer.setRenderTarget(rearWarmupTarget);
            activeRenderer.render(scene, camera);
            activeRenderer.setRenderTarget(null);
          }
          activeRenderer.render(scene, camera);
          loadTiming.rearWarmupMs = Math.round(nowPerf() - rearWarmStartMs);
          (window as unknown as { __fgpLastLoadTiming?: typeof loadTiming }).__fgpLastLoadTiming = {
            ...loadTiming,
          };
          console.info('[RaceLoad] Deferred rear-view warmup complete (ms)', loadTiming.rearWarmupMs);
        } catch (err) {
          console.warn('[RaceLoad] Deferred rear-view warmup warning:', err);
        } finally {
          for (let ci = 0; ci < savedCullFlags.length; ci++) {
            savedCullFlags[ci].obj.frustumCulled = savedCullFlags[ci].culled;
          }
          if (rearWarmupTarget) {
            rearWarmupTarget.dispose();
            rearWarmupTarget = null;
          }
          activeRenderer.setRenderTarget(null);
          activeRenderer.shadowMap.autoUpdate = savedShadowAuto;
          warmPlayer.rig.setCockpitView(settingsRef.current.cameraMode === 'cockpit');
          warmPlayer.rig.setTcamRearCulled(
            settingsRef.current.cameraMode === 'tcam' &&
              !rearViewActiveRef.current &&
              screenRef.current === 'racing'
          );
          sunLight.position.copy(savedSunPos);
          sunLight.target.position.copy(savedSunTargetPos);
          sunLight.updateMatrixWorld();
          sunLight.target.updateMatrixWorld();
          camera.fov = savedFov;
          camera.far = savedFar;
          camera.up.copy(savedCamUp);
          camera.position.copy(savedCamPos);
          camera.quaternion.copy(savedCamQuat);
          camera.updateProjectionMatrix();
          skyDome.position.copy(savedSkyPos);
          if (screenRef.current === 'loading') {
            presentationDirty = true;
          }
        }
      };

      const signalPresentationReady = () => {
        if (disposed || firstPresentationRendered) return;
        firstPresentationRendered = true;
        if (contextLostTimerId) {
          window.clearTimeout(contextLostTimerId);
          contextLostTimerId = 0;
        }
        loadTiming.totalToPresentationMs = Math.round(nowPerf() - loadStartMs);
        (window as unknown as { __fgpLastLoadTiming?: typeof loadTiming }).__fgpLastLoadTiming = {
          ...loadTiming,
        };
        console.info('[RaceLoad] Stage timings (ms)', { ...loadTiming });
        markLoadStage('presentation-ready');
        reportProgress(100);
        sceneReadyRef.current = true;
        onSceneReadyRef.current();
        if (!fullGridHydrated) {
          scheduleBackgroundAiCars();
        }
        // Keep presentation completely responsive: defer heavy rear-view renderTarget warmup until after grid paint
        if (!rearViewWarmupDone) {
          deferRearWarmupUntilAfterGrid = true;
        }
      };

      const applyStaticPresentationCamera = () => {
        const s0 = activeTrack.samples[0];
        const openSide = -activeTrack.pitSide;
        camera.up.set(0, 1, 0);
        if (Math.abs(camera.fov - 64) > 0.05) {
          camera.fov = 64;
          camera.updateProjectionMatrix();
          lastAppliedCameraFov = 64;
        }
        if (s0) {
          // Elevated static diagonal view over the start/finish straight from the open side opposite pit lane
          const px = s0.point.x + s0.tangent.x * 26 + s0.right.x * openSide * 19;
          const py = s0.point.y + 9.5;
          const pz = s0.point.z + s0.tangent.z * 26 + s0.right.z * openSide * 19;
          const lx = s0.point.x - s0.tangent.x * 16;
          const ly = s0.point.y + 1.1;
          const lz = s0.point.z - s0.tangent.z * 16;
          camera.position.set(px, py, pz);
          camera.lookAt(lx, ly, lz);
        } else {
          const previewPt = activeTrack.curve.getPointAt(0.03);
          const previewLook = activeTrack.curve.getPointAt(0.985);
          camera.position.set(previewPt.x + openSide * 16, previewPt.y + 9.5, previewPt.z + 16);
          camera.lookAt(previewLook.x, previewLook.y + 1.1, previewLook.z);
        }
        skyDome.position.set(camera.position.x, 0, camera.position.z);
      };

      // Position static presentation camera cleanly before entering loop (never block transition on heavy rear warmup)
      try {
        handleResize();
        applyStaticPresentationCamera();
      } catch (err) {
        console.warn('[RaceLoad] Preview camera setup warning:', err);
      }

      markLoadStage('setup-loop');
      if (disposed) {
        window.removeEventListener('resize', handleResize);
        resizeObserver?.disconnect();
        for (let ri = 0; ri < racers.length; ri++) {
          const rRig = racers[ri].rig;
          if (rRig.root.parent === scene) scene.remove(rRig.root);
          rRig.dispose();
        }
        racers.length = 0;
        racerRigsRef.current = [];
        scene.remove(formationBoxGroup);
        fBoxPadGeo.dispose();
        fBoxPadMat.dispose();
        fBoxLineMat.dispose();
        fBoxSideGeo.dispose();
        fBoxFrontGeo.dispose();
        fBoxChevronGeo.dispose();
        nightFillLight?.dispose();
        envTex?.dispose();
        shadowTex?.dispose();
        skyGeo.dispose();
        skyMat.dispose();
        rainGeo.dispose();
        rainMat.dispose();
        sprayGeo.dispose();
        sprayMat.dispose();
        sprayTex.dispose();
        releaseCachedCircuitTrack(activeTrack);
        disposeRendererOnly();
        return;
      }

    const syncStartLights = (activePhase: typeof phase, count: number) => {
      const visible = activePhase === 'countdown';
      const safeCount = visible ? count : 0;
      const bulbs = activeTrack.startLightsBulbs;
      for (let idx = 0; idx < bulbs.length; idx++) {
        const mat = bulbs[idx];
        if (idx < safeCount) {
          mat.color.setHex(0xef4444);
          mat.emissive.setHex(0xdc2626);
        } else {
          mat.color.setHex(0x3f3f46);
          mat.emissive.setHex(0x000000);
        }
      }
      startLightsSyncRefRef.current?.current?.update(
        visible,
        safeCount,
        countdownStartTimestampMs
      );
      if (visible !== lastLightsSentVisible || safeCount !== lastLightsSentCount) {
        lastLightsSentVisible = visible;
        lastLightsSentCount = safeCount;
        telemetryAccumulator = 0.085;
      }
    };

    if (syncPreRaceCompoundRefRef.current) {
      syncPreRaceCompoundRefRef.current.current = (compound: TireCompoundId) => {
        if (disposed) return;
        try {
          applyPlayerStartingCompound(compound);
        } catch (err) {
          console.warn('[RaceLoad] Pre-race tire sync warning:', err);
        }
      };
    }

    if (startFromPresentationRefRef.current) {
      startFromPresentationRefRef.current.current = () => {
        if (disposed || contextLost || !sceneReadyRef.current) return false;
        try {
          // Pause pending background work until the first grid frame paints cleanly
          if (bgAiTimerId) {
            window.clearTimeout(bgAiTimerId);
            bgAiTimerId = 0;
          }
          if (!fullGridHydrated) {
            deferBgAiUntilFirstGridFrame = true;
          }
          if (rearWarmupRafId) {
            cancelAnimationFrame(rearWarmupRafId);
            rearWarmupRafId = 0;
          }
          if (rearWarmupTimerId) {
            window.clearTimeout(rearWarmupTimerId);
            rearWarmupTimerId = 0;
          }
          if (!rearViewWarmupDone) {
            deferRearWarmupUntilAfterGrid = true;
          }

          enteredFromPresentationSeedRef.current = raceSeedRef.current;

          const isSoloHotlap = sessionTypeRef.current !== 'race';
          const useFormation = !isSoloHotlap && enableFormationLapRef.current;
          phase = isSoloHotlap ? 'racing' : useFormation ? 'formation' : 'countdown';
          lightsCount = isSoloHotlap ? -1 : 0;
          countdownTimer = 0;
          countdownStartTimestampMs = phase === 'countdown' ? performance.now() : 0;
          lightsOutDelay = 0.55 + Math.random() * 0.85;
          lastLightsSentVisible = false;
          lastLightsSentCount = -99;
          raceElapsedMs = 0;
          launchBoostTimer = 0;
          launchStatus = 'none';
          raceFinished = false;
          playerFinishCoastTimer = 0;
          resultsCaptured = false;
          raceWinnerCaptured = false;
          raceAiWinner = null;
          capturedFinishStandings = null;
          capturedRecordedLapMs = 0;
          finishedNotified = false;
          formationElapsedSec = 0;
          formationCheckpoint = 0;
          formationApproachingBox = false;
          formationInBox = false;
          formationInBoxHoldTimer = 0;
          formationOverspeed = false;
          formationTireTemp = 0.28;
          formationBoxGroup.visible = useFormation;
          pitState = 'track';
          pitTimerSec = 0;
          pitTargetSec = PIT_STOP_DURATION_SEC;
          pitVisitServiced = false;
          pitSwapExtended = false;
          manualPitDone = false;
          manualPitReleaseTimerSec = 0;
          playerGear = isSoloHotlap ? 6 : 1;
          activeAiDifficulty = settingsRef.current.aiDifficulty;
          cameraInitialized = false;
          camAccelSmoothG = 0;
          telemetryAccumulator = 0.085;
          firstGridFrameRendered = false;

          // Flip camera/HUD/lights state immediately; defer compound material & 2D dashboard canvas work to next frame
          const pCar = racers[playerRacerIndex] || racers[0];
          if (pCar) {
            pCar.rig.setCockpitView(settingsRef.current.cameraMode === 'cockpit');
            pCar.rig.setTcamRearCulled(
              settingsRef.current.cameraMode === 'tcam' && !rearViewActiveRef.current
            );
            pCar.rig.setDashboardActive(true);
          }

          inputRef.current.throttle = false;
          inputRef.current.brake = false;
          inputRef.current.steerTarget = 0;
          inputRef.current.drsRequested = false;

          syncStartLights(phase, 0);
          screenRef.current = 'racing';
          if (lastAppliedRaceShadows && !rearViewActiveRef.current) {
            activeRenderer.shadowMap.autoUpdate = true;
            sunLight.shadow.needsUpdate = true;
          }
          lastRaceTickMs = 0;
          postStartVisualSyncPending = true;
          deferRaceAudioUnlockUntilAfterGrid = true;
          clock.getDelta();
          return true;
        } catch (err) {
          console.warn('[RaceStart] Immediate presentation -> grid start warning:', err);
          return false;
        }
      };
    }

    const updateLapProgress = (racer: RacerEntity, newT: number) => {
      const prevT = racer.prevT;
      const effectiveTotalLaps = sessionTypeRef.current === 'race' ? totalLapsRef.current : 1;

      // Initial start-line crossing from the starting grid (never completes a lap!)
      if (!racer.hasCrossedStartLine) {
        if ((prevT > 0.8 && newT < 0.25) || (newT >= 0.01 && newT < 0.25)) {
          racer.hasCrossedStartLine = true;
          racer.checkpointStage = 0;
          racer.lap = 1;
          racer.lapStartMs = raceElapsedMs;
          racer.sectorStartMs = raceElapsedMs;
          racer.lastSectorIdx = 0;
        }
      } else if (!racer.finished) {
        // Ordered Checkpoints around circuit: S1 -> S2 -> S3 -> Finish
        if (racer.checkpointStage === 0 && newT >= s1Gate[0] && newT <= s1Gate[1]) {
          const s1 = raceElapsedMs - racer.sectorStartMs;
          racer.sectors[0] = s1;
          if (racer.bestSectors[0] === null || s1 < racer.bestSectors[0]) {
            racer.bestSectors[0] = s1;
          }
          racer.checkpointStage = 1;
          racer.lastSectorIdx = 1;
          racer.sectorStartMs = raceElapsedMs;
        } else if (racer.checkpointStage === 1 && newT >= s2Gate[0] && newT <= s2Gate[1]) {
          const s2 = raceElapsedMs - racer.sectorStartMs;
          racer.sectors[1] = s2;
          if (racer.bestSectors[1] === null || s2 < racer.bestSectors[1]) {
            racer.bestSectors[1] = s2;
          }
          racer.checkpointStage = 2;
          racer.lastSectorIdx = 2;
          racer.sectorStartMs = raceElapsedMs;
        } else if (racer.checkpointStage === 2 && newT >= s3Gate[0] && newT <= s3Gate[1]) {
          racer.checkpointStage = 3;
        }

        // Only count a completed lap when crossing finish line AFTER passing S1, S2, and S3 in order
        if (prevT > 0.85 && newT < 0.15 && racer.checkpointStage === 3) {
          const lapDuration = raceElapsedMs - racer.lapStartMs;
          const s3Duration = raceElapsedMs - racer.sectorStartMs;
          racer.sectors[2] = s3Duration;
          if (racer.bestSectors[2] === null || s3Duration < racer.bestSectors[2]) {
            racer.bestSectors[2] = s3Duration;
          }
          if (lapDuration > 5000) {
            racer.lastLapMs = lapDuration;
            const isSimModeLap = settingsRef.current.drivingMode === 'simulator';
            const recordedBestLapMs =
              racer.isPlayer || isSimModeLap
                ? lapDuration
                : Math.max(20_000, lapDuration - 1500);
            if (racer.bestLapMs === null || recordedBestLapMs < racer.bestLapMs) {
              racer.bestLapMs = recordedBestLapMs;
            }
          }
          if (racer.lap >= effectiveTotalLaps) {
            racer.finished = true;
            racer.finishTimeMs = raceElapsedMs;
            if (!raceWinnerCaptured && sessionTypeRef.current === 'race') {
              raceWinnerCaptured = true;
              if (!racer.isPlayer) {
                const nameParts = racer.name.trim().split(/\s+/);
                const lastName = (nameParts[nameParts.length - 1] || racer.name).toUpperCase();
                raceAiWinner = {
                  lastName,
                  flagCode: racer.flagCode,
                };
                telemetryAccumulator = 0.085;
              }
            }
            if (!racer.isPlayer && racer.aiFinishStage === 'active') {
              racer.aiFinishStage = 'coasting';
              racer.aiFinishTimer = 0;
              racer.drsActive = false;
              racer.pushVx = 0;
              racer.pushVz = 0;
              racer.yawKnock = 0;
            }
          } else {
            racer.lap += 1;
            racer.checkpointStage = 0;
            racer.lapStartMs = raceElapsedMs;
            racer.sectorStartMs = raceElapsedMs;
            racer.lastSectorIdx = 0;
            racer.sectors = [null, null, null];
          }
        }
      }

      racer.prevT = newT;
      if (!racer.hasCrossedStartLine) {
        racer.totalProgress = newT > 0.7 ? newT - 1 : newT;
      } else if (racer.checkpointStage === 0 && newT > 0.8) {
        // Guard against tiny reverse across start line right after launch
        racer.totalProgress = (racer.lap - 1) + (newT - 1);
      } else if (racer.finished) {
        racer.totalProgress = effectiveTotalLaps + (newT < 0.5 ? newT : 0);
      } else {
        racer.totalProgress = (racer.lap - 1) + newT;
      }
    };

    const clock = new THREE.Clock();
    let lastAppliedResetToken = steerResetTokenRef.current;

    resetPlayerSteerRef.current = () => {
      const playerCar = racers.find((r) => r.isPlayer) || racers[0];
      if (!playerCar) return;
      playerCar.smoothedSteerInput = 0;
      playerCar.steerAngle = 0;
      playerCar.rig.setSteerAngle(0);
    };

    // Lightweight Photo Mode free camera state & input handlers (zero duplicate scene/textures)
    let wasPhotoModeActive = false;
    let lastPhotoResetToken = photoResetTokenRef.current;
    const photoCam = {
      yaw: 0,
      pitch: 0.24,
      distance: 7.4,
      target: new THREE.Vector3(),
      right: new THREE.Vector3(),
      up: new THREE.Vector3(),
      forward: new THREE.Vector3(),
      lookDir: new THREE.Vector3(),
      lookPt: new THREE.Vector3(),
    };
    const resetPhotoCameraToPlayer = () => {
      const p = racers[playerRacerIndex] || racers[0];
      if (!p) return;
      photoCam.target.set(p.pos.x, p.pos.y + 0.95, p.pos.z);
      // Hero front-3/4 angle showcasing the car and surrounding circuit
      photoCam.yaw = p.yaw + Math.PI + 0.58;
      photoCam.pitch = 0.22;
      photoCam.distance = 7.4;
    };
    const applyPhotoPan = (dx: number, dy: number) => {
      const panScale = Math.max(0.004, photoCam.distance * 0.0018);
      camera.matrixWorld.extractBasis(photoCam.right, photoCam.up, photoCam.forward);
      photoCam.target.addScaledVector(photoCam.right, -dx * panScale);
      photoCam.target.addScaledVector(photoCam.up, dy * panScale);
    };

    const activePhotoPointers = new Map<number, { x: number; y: number }>();
    let photoPinchPrevDist: number | null = null;
    let photoPinchPrevMidX = 0;
    let photoPinchPrevMidY = 0;
    let photoDragIsPan = false;

    const onPhotoPointerDown = (e: PointerEvent) => {
      if (!photoModeActiveRef.current) return;
      if (e.button === 2 || e.button === 1 || e.shiftKey) {
        photoDragIsPan = true;
      } else {
        photoDragIsPan = (photoControlModePropRef.current?.current ?? 'orbit') === 'pan';
      }
      activePhotoPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try {
        container.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture errors on unsupported browsers
      }
      if (activePhotoPointers.size === 2) {
        const pts = Array.from(activePhotoPointers.values());
        photoPinchPrevDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        photoPinchPrevMidX = (pts[0].x + pts[1].x) * 0.5;
        photoPinchPrevMidY = (pts[0].y + pts[1].y) * 0.5;
      }
    };
    const onPhotoPointerMove = (e: PointerEvent) => {
      if (!photoModeActiveRef.current) return;
      const prev = activePhotoPointers.get(e.pointerId);
      if (!prev) return;
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      activePhotoPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (activePhotoPointers.size >= 2) {
        const pts = Array.from(activePhotoPointers.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const midX = (pts[0].x + pts[1].x) * 0.5;
        const midY = (pts[0].y + pts[1].y) * 0.5;
        if (photoPinchPrevDist !== null && photoPinchPrevDist > 4) {
          const ratio = photoPinchPrevDist / Math.max(4, dist);
          photoCam.distance = THREE.MathUtils.clamp(photoCam.distance * ratio, 2.2, 52);
        }
        applyPhotoPan(midX - photoPinchPrevMidX, midY - photoPinchPrevMidY);
        photoPinchPrevDist = dist;
        photoPinchPrevMidX = midX;
        photoPinchPrevMidY = midY;
      } else {
        const wantPan =
          photoDragIsPan ||
          (e.buttons & 2) !== 0 ||
          (e.buttons & 4) !== 0 ||
          e.shiftKey ||
          (photoControlModePropRef.current?.current ?? 'orbit') === 'pan';
        if (wantPan) {
          applyPhotoPan(dx, dy);
        } else {
          photoCam.yaw -= dx * 0.0068;
          photoCam.pitch = THREE.MathUtils.clamp(photoCam.pitch + dy * 0.0056, -0.18, 1.38);
        }
      }
    };
    const onPhotoPointerUp = (e: PointerEvent) => {
      activePhotoPointers.delete(e.pointerId);
      if (activePhotoPointers.size < 2) {
        photoPinchPrevDist = null;
      }
    };
    const onPhotoWheel = (e: WheelEvent) => {
      if (!photoModeActiveRef.current) return;
      e.preventDefault();
      const zoomFactor = 1 + THREE.MathUtils.clamp(e.deltaY, -180, 180) * 0.0014;
      photoCam.distance = THREE.MathUtils.clamp(photoCam.distance * zoomFactor, 2.2, 52);
    };
    const onPhotoContextMenu = (e: MouseEvent) => {
      if (photoModeActiveRef.current) e.preventDefault();
    };
    container.addEventListener('pointerdown', onPhotoPointerDown);
    window.addEventListener('pointermove', onPhotoPointerMove);
    window.addEventListener('pointerup', onPhotoPointerUp);
    window.addEventListener('pointercancel', onPhotoPointerUp);
    container.addEventListener('wheel', onPhotoWheel, { passive: false });
    container.addEventListener('contextmenu', onPhotoContextMenu);

    const capturePhotoToPng = (): boolean => {
      if (disposed) return false;
      try {
        // Render synchronously right before reading back so preserveDrawingBuffer stays false (zero GPU penalty)
        activeRenderer.render(scene, camera);
        const src = activeRenderer.domElement;
        if (!src || src.width <= 0 || src.height <= 0) return false;
        const maxExportW = 2560;
        const exportScale = src.width > maxExportW ? maxExportW / src.width : 1;
        const exportW = Math.max(1, Math.round(src.width * exportScale));
        const exportH = Math.max(1, Math.round(src.height * exportScale));

        const out = document.createElement('canvas');
        out.width = exportW;
        out.height = exportH;
        const ctx = out.getContext('2d');
        if (!ctx) return false;

        ctx.drawImage(src, 0, 0, exportW, exportH);

        // Top-right compact Formula GP vector signature (exact main menu style, zero external textures)
        const sigW = Math.round(THREE.MathUtils.clamp(exportW * 0.16, 128, 320));
        const sigH = Math.round(sigW * (FORMULA_GP_LOGO_VIEWBOX.height / FORMULA_GP_LOGO_VIEWBOX.width));
        const pad = Math.round(Math.max(14, exportW * 0.022));
        drawFormulaGpLogoToCanvas(ctx, exportW - pad - sigW, pad, sigW);

        // Keep signature dimensions referenced cleanly
        void sigH;

        const filename = `formula-gp-${Date.now()}.png`;
        if (typeof out.toBlob === 'function') {
          out.toBlob((blob) => {
            if (!blob) return;
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = filename;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            setTimeout(() => URL.revokeObjectURL(url), 1500);
          }, 'image/png');
        } else {
          const dataUrl = out.toDataURL('image/png');
          const link = document.createElement('a');
          link.href = dataUrl;
          link.download = filename;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
        }
        return true;
      } catch (err) {
        console.error('Photo capture failed:', err);
        return false;
      }
    };
    if (photoCapturePropRef.current) {
      photoCapturePropRef.current.current = capturePhotoToPng;
    }

    const updateCarPitTunnelState = (car: RacerEntity, p: number, lat: number) => {
      if (!activeTrack.hasPitExitTunnel) {
        car.inPitTunnel = false;
        return;
      }
      if (!car.inPitTunnel) {
        if (p >= 0.039 && p <= 0.052 && (car.aiPitState === 'exiting' || lat >= 13.8)) {
          car.inPitTunnel = true;
        }
      } else if (p < 0.037 || p > 0.0872) {
        car.inPitTunnel = false;
      }
    };

    const getCarGroundY = (car: RacerEntity, t: number, baseGroundY: number): number => {
      if (!car.inPitTunnel || !activeTrack.getPitTunnelFloorOffsetY) return baseGroundY;
      const p = t > 0.5 ? t - 1 : t;
      return baseGroundY + activeTrack.getPitTunnelFloorOffsetY(p);
    };

    const getAbuDhabiExitLane = (pVal: number): number => {
      const leftMergeLat = -Math.min(5.0, activeTrack.halfWidth - 2.6);
      if (pVal <= 0.040) return pitSide * 17.4;
      if (pVal <= 0.053) {
        return THREE.MathUtils.lerp(17.4, 20.1, THREE.MathUtils.smoothstep(pVal, 0.040, 0.053));
      }
      if (pVal <= 0.074) {
        return THREE.MathUtils.lerp(20.1, -20.1, THREE.MathUtils.smoothstep(pVal, 0.053, 0.074));
      }
      if (pVal <= 0.087) return -20.1;
      if (pVal <= 0.106) {
        return THREE.MathUtils.lerp(-20.1, leftMergeLat, THREE.MathUtils.smoothstep(pVal, 0.087, 0.106));
      }
      return leftMergeLat;
    };

    const hasCarWithinOneSecAhead = (
      carIdx: number,
      myT: number,
      mySpeed: number
    ): boolean => {
      const trackLen = activeTrack.totalLength;
      const maxGapMeters = Math.max(42, mySpeed) * 1.0;
      const invTrackLen = 1 / trackLen;
      const maxGapT = maxGapMeters * invTrackLen;
      for (let j = 0; j < racers.length; j++) {
        if (j === carIdx || carPitBusy[j] || racers[j].inPitTunnel) continue;
        if (!racers[j].hasCrossedStartLine || racers[j].finished) continue;
        if (isOnPitSide(carCachedLat[j], 14.1)) continue;
        let dtTrack = carCachedT[j] - myT;
        if (dtTrack < 0) dtTrack += 1;
        if (dtTrack > 0.00025 && dtTrack <= maxGapT) {
          return true;
        }
      }
      return false;
    };

    // Precompute DRS Detection Point indices (~75m ahead of every DRS zone start) for all 24 circuits
    const drsSampleCount = activeTrack.samples.length;
    const drsDetectionAtSample = new Int8Array(drsSampleCount);
    {
      const samples = activeTrack.samples;
      const drsZoneRanges: Array<{ zoneId: number; startIdx: number }> = [];
      let zeroOrigin = 0;
      for (let k = 0; k < drsSampleCount; k++) {
        if (samples[k].drsZone === 0) {
          zeroOrigin = k;
          break;
        }
      }
      let iScan = 0;
      while (iScan < drsSampleCount) {
        const idx = (zeroOrigin + iScan) % drsSampleCount;
        const z = samples[idx].drsZone;
        if (z > 0) {
          drsZoneRanges.push({ zoneId: z, startIdx: idx });
          let len = 1;
          while (
            iScan + len < drsSampleCount &&
            samples[(zeroOrigin + iScan + len) % drsSampleCount].drsZone === z
          ) {
            len++;
          }
          iScan += len;
        } else {
          iScan++;
        }
      }
      const sampleStepMeters = activeTrack.totalLength / Math.max(1, drsSampleCount);
      const leadSamplesDefault = Math.round(75 / Math.max(0.5, sampleStepMeters));
      for (let rIdx = 0; rIdx < drsZoneRanges.length; rIdx++) {
        const zone = drsZoneRanges[rIdx];
        let clearBack = 0;
        while (clearBack < drsSampleCount) {
          const probe = (zone.startIdx - 1 - clearBack + drsSampleCount) % drsSampleCount;
          if (samples[probe].drsZone !== 0) break;
          clearBack++;
        }
        const leadSamples = Math.max(
          4,
          Math.min(leadSamplesDefault, Math.floor(clearBack * 0.65))
        );
        const detectIdx = (zone.startIdx - leadSamples + drsSampleCount) % drsSampleCount;
        drsDetectionAtSample[detectIdx] = zone.zoneId;
      }
    }
    const carFrameStartSampleIdx = new Int16Array(Math.max(1, totalGridCount));

    let lastAppliedRaceResScale = settingsRef.current.graphics?.resolutionScale ?? 'normal';
    let lastAppliedRaceShadows = !isSoftwareGl && (settingsRef.current.graphics?.shadowsEnabled ?? true);
    let lastAppliedRacePreset = settingsRef.current.graphics?.preset ?? 'medium';
    let lastRaceTickMs = 0;
    let rearViewFrameCount = 0;
    let rearViewProjectionDirty = false;
    let rearViewFirstDebugLogged = false;
    let rearViewDebugFrameStartMs = 0;
    let packedOptFrameCount = 0;

    // Zero-GC 1D track-sector spatial hash for fast AI proximity & collision broadphase
    const TRACK_HASH_BUCKETS = 32;
    const carHashHead = new Int16Array(TRACK_HASH_BUCKETS);
    const carHashNext = new Int16Array(Math.max(1, totalGridCount));
    const carHashBucket = new Int16Array(Math.max(1, totalGridCount));
    const preHashHead = new Int16Array(TRACK_HASH_BUCKETS);
    const preHashNext = new Int16Array(Math.max(1, totalGridCount));
    const preHashBucket = new Int16Array(Math.max(1, totalGridCount));
    const hashBucketForT = (tVal: number) => {
      const wrapped = ((tVal % 1) + 1) % 1;
      const b = Math.floor(wrapped * TRACK_HASH_BUCKETS);
      return b >= TRACK_HASH_BUCKETS ? TRACK_HASH_BUCKETS - 1 : b;
    };
    const resolveBaseCameraFar = (preset: string) =>
      preset === 'low'
        ? isSingapore
          ? 950
          : 1400
        : preset === 'medium'
          ? isSingapore
            ? 1250
            : 2000
          : isSingapore
            ? 1450
            : 2600;
    let baseCameraFar = resolveBaseCameraFar(lastAppliedRacePreset);

    // Initial shadow, draw distance & particle state match
    if (!lastAppliedRaceShadows) {
      activeRenderer.shadowMap.enabled = false;
      activeRenderer.shadowMap.autoUpdate = false;
      sunLight.castShadow = false;
    }
    camera.far = baseCameraFar;
    camera.updateProjectionMatrix();
    rainGeo.setDrawRange(
      0,
      (lastAppliedRacePreset === 'low' ? Math.floor(RAIN_COUNT * 0.4) : RAIN_COUNT) * 2
    );

    const tick = () => {
      if (disposed) return;
      if (contextLost) {
        frameId = requestAnimationFrame(tick);
        return;
      }

      const gfx = settingsRef.current.graphics;
      const activePreset = gfx?.preset ?? 'medium';
      const activeResScale = gfx?.resolutionScale ?? 'normal';
      const activeShadows = !isSoftwareGl && (gfx?.shadowsEnabled ?? true);
      const fpsLimit = gfx?.fpsLimit ?? 60;

      const bypassCapForFirstGrid =
        screenRef.current === 'racing' && !firstGridFrameRendered;
      if (!isSoftwareGl && fpsLimit === 30 && !bypassCapForFirstGrid) {
        const nowTick = performance.now();
        if (nowTick - lastRaceTickMs < 32.0) {
          frameId = requestAnimationFrame(tick);
          return;
        }
        lastRaceTickMs = nowTick;
      } else {
        lastRaceTickMs = performance.now();
      }

      // Apply live resolution scale without recreating WebGL context
      if (activeResScale !== lastAppliedRaceResScale) {
        lastAppliedRaceResScale = activeResScale;
        const nextPr = resolveTargetPixelRatio(isSoftwareGl, isMobileViewport, activeResScale);
        lastPixelRatio = nextPr;
        activeRenderer.setPixelRatio(nextPr);
        sprayMat.uniforms.uHeightHalf.value = Math.max(120, lastSizeH * nextPr * 0.5);
      }

      // Apply live shadows toggle safely
      if (activeShadows !== lastAppliedRaceShadows) {
        lastAppliedRaceShadows = activeShadows;
        activeRenderer.shadowMap.enabled = activeShadows;
        activeRenderer.shadowMap.autoUpdate = activeShadows;
        sunLight.castShadow = activeShadows;
        if (activeShadows) {
          sunLight.shadow.needsUpdate = true;
        }
      }

      // Apply live preset draw distance & rain particle budget
      if (activePreset !== lastAppliedRacePreset) {
        lastAppliedRacePreset = activePreset;
        baseCameraFar = resolveBaseCameraFar(activePreset);
        camera.far = prevRearViewRef.current
          ? Math.max(420, Math.round(baseCameraFar * 0.58))
          : baseCameraFar;
        camera.updateProjectionMatrix();
        rainGeo.setDrawRange(
          0,
          (activePreset === 'low' ? Math.floor(RAIN_COUNT * 0.4) : RAIN_COUNT) * 2
        );
      }

      try {
        const dt = Math.min(clock.getDelta(), 0.05);
        const currScreen = screenRef.current;
        const canRunRaceAudio =
          sceneReadyRef.current &&
          currScreen === 'racing' &&
          !pausedRef.current &&
          !deferRaceAudioUnlockUntilAfterGrid;
        raceAudio.setRaceActive(canRunRaceAudio);

        if (currScreen === 'loading' || !sceneReadyRef.current) {
          // Static elevated presentation frame: keep shadow autoUpdate paused so no wasted shadow passes run
          if (activeRenderer.shadowMap.autoUpdate) {
            activeRenderer.shadowMap.autoUpdate = false;
          }
          if (!firstPresentationRendered || presentationDirty) {
            if (Math.abs(camera.far - baseCameraFar) > 0.5) {
              camera.far = baseCameraFar;
              camera.updateProjectionMatrix();
            }
            applyStaticPresentationCamera();
            raceAudio.updateEngine(4000, 0, false);
            if (lastAppliedRaceShadows) {
              sunLight.shadow.needsUpdate = true;
            }
            const presRenderStartMs = nowPerf();
            activeRenderer.render(scene, camera);
            loadTiming.presentationMountMs = Math.round(nowPerf() - presRenderStartMs);
            presentationDirty = false;
            signalPresentationReady();
          }
        } else {
          const player = racers[playerRacerIndex] || racers[0];
          if (player) {
            if (lastAppliedResetToken !== steerResetTokenRef.current) {
              lastAppliedResetToken = steerResetTokenRef.current;
              player.smoothedSteerInput = 0;
              player.steerAngle = 0;
              player.simSlipYawRate = 0;
              player.simActiveYawRate = 0;
              player.simPrevSteer = 0;
              player.rig.setSteerAngle(0);
            }
            const isPaused =
              pausedRef.current ||
              currScreen === 'podium' ||
              currScreen === 'results' ||
              currScreen === 'qualiResults' ||
              currScreen === 'trialResults';

            if (!isPaused) {
              activeTrack.updateEnvironment(dt);

              // Weather progression (Dry / Rain / Dynamic)
              const activeWeatherMode = settingsRef.current.weatherMode;
              if (activeWeatherMode === 'dry') {
                targetRainIntensity = 0;
                rainIntensity = THREE.MathUtils.damp(rainIntensity, 0, 1.5, dt);
                trackWetness = Math.max(0, trackWetness - 0.12 * dt);
              } else if (activeWeatherMode === 'rain') {
                targetRainIntensity = 0.9;
                rainIntensity = THREE.MathUtils.damp(rainIntensity, targetRainIntensity, 1.2, dt);
                trackWetness = Math.min(0.95, trackWetness + 0.08 * dt);
              } else {
                // Dynamic mode driven cleanly by leading race progress across randomized scenarios
                let leaderFrac = 0;
                const totalRaceLaps = Math.max(
                  1,
                  sessionTypeRef.current === 'race' ? totalLapsRef.current : 1
                );
                for (let k = 0; k < racers.length; k++) {
                  const f = racers[k].totalProgress / totalRaceLaps;
                  if (f > leaderFrac) leaderFrac = f;
                }
                if (phase === 'racing') {
                  if (dynamicScenario === 'dry_all') {
                    targetRainIntensity = 0;
                  } else if (dynamicScenario === 'wet_all') {
                    targetRainIntensity =
                      leaderFrac < dynamicRainStartFrac ? dynamicBaseRain : dynamicPeakRain;
                  } else if (dynamicScenario === 'dry_to_wet' || dynamicScenario === 'dry_wet_dry') {
                    targetRainIntensity =
                      leaderFrac >= dynamicRainStartFrac && leaderFrac < dynamicRainEndFrac
                        ? dynamicPeakRain
                        : 0;
                  } else if (dynamicScenario === 'wet_to_dry') {
                    targetRainIntensity =
                      leaderFrac < dynamicRainEndFrac
                        ? leaderFrac < dynamicRainStartFrac
                          ? dynamicBaseRain
                          : dynamicPeakRain
                        : 0;
                  } else {
                    // wet_dry_wet
                    targetRainIntensity =
                      leaderFrac < dynamicRainEndFrac
                        ? dynamicBaseRain
                        : leaderFrac >= dynamicSecondStartFrac
                          ? dynamicPeakRain
                          : 0;
                  }
                }
                rainIntensity = THREE.MathUtils.damp(rainIntensity, targetRainIntensity, 0.42, dt);
                if (rainIntensity > 0.08) {
                  trackWetness = Math.min(0.96, trackWetness + rainIntensity * 0.056 * dt);
                } else {
                  trackWetness = Math.max(0, trackWetness - 0.032 * dt);
                }
              }
              syncWeatherVisuals(false);
              syncRainLight(dt);

              // 1. Formation Lap / Lights Out Countdown
              if (phase === 'formation') {
                formationElapsedSec += dt;
                const pulse = 0.55 + 0.35 * Math.sin(formationElapsedSec * 5.4);
                const boxColor = formationInBox
                  ? 0x10b981
                  : formationApproachingBox
                    ? 0x22d3ee
                    : 0xf59e0b;
                fBoxPadMat.color.setHex(boxColor);
                fBoxPadMat.opacity = formationInBox ? 0.34 : 0.14 + pulse * 0.12;
                fBoxLineMat.color.setHex(boxColor);
                fBoxLineMat.opacity = formationInBox ? 0.98 : 0.58 + pulse * 0.36;
              } else if (phase === 'countdown') {
                if (countdownStartTimestampMs === 0) {
                  countdownStartTimestampMs = performance.now() - countdownTimer * 1000;
                }
                countdownTimer += dt;
                const nextLight = Math.min(5, Math.floor(countdownTimer / 0.85));
                if (nextLight > lightsCount) {
                  lightsCount = nextLight;
                  syncStartLights(phase, lightsCount);
                  raceAudio.playLightBeep(false);
                } else {
                  // Ensure HUD stays locked to exact gantry state even on the very first mounted frame
                  startLightsSyncRefRef.current?.current?.update(
                    true,
                    lightsCount,
                    countdownStartTimestampMs
                  );
                }
                if (countdownTimer >= 5 * 0.85 + lightsOutDelay) {
                  phase = 'racing';
                  lightsCount = -1;
                  countdownStartTimestampMs = 0;
                  syncStartLights(phase, 0);
                  raceAudio.playLightBeep(true);
                  if (inputRef.current.throttle) {
                    launchStatus = 'early';
                  }
                }
                // Allow revving engine on grid only while racing screen is active
                const revTarget = inputRef.current.throttle ? 11200 : 4200;
                raceAudio.updateEngine(revTarget, inputRef.current.throttle ? 0.65 : 0.1, true);
          } else if (phase === 'racing') {
            raceElapsedMs += dt * 1000;
            if (!raceFinished) {
              if (launchStatus === 'none' && raceElapsedMs < 700 && inputRef.current.throttle) {
                launchStatus = raceElapsedMs < 320 ? 'perfect' : 'good';
                launchBoostTimer = raceElapsedMs < 320 ? 1.4 : 0.8;
              }
              if (launchStatus !== 'none' && raceElapsedMs > 2400) {
                launchStatus = 'none';
              }
              if (launchBoostTimer > 0) launchBoostTimer -= dt;
            } else {
              playerFinishCoastTimer += dt;
              if (playerFinishCoastTimer >= PLAYER_POST_FINISH_COAST_SEC) {
                phase = 'finished';
              }
            }
          }

          // 2. Step Physics for All 20 Cars (real-time track displacement scaled equally for Player & AI)
          const totalSamples = activeTrack.samples.length;
          const physDt = dt * TRACK_DISPLACEMENT_SCALE;
          preHashHead.fill(-1);
          for (let snapIdx = 0; snapIdx < racers.length; snapIdx++) {
            const snapT = carCachedT[snapIdx];
            carPreFrameT[snapIdx] = snapT;
            carPreFrameLat[snapIdx] = carCachedLat[snapIdx];
            carPreFrameSpeed[snapIdx] = racers[snapIdx].speed;
            carPrePitBusy[snapIdx] = carPitBusy[snapIdx];
            const bk = hashBucketForT(snapT);
            preHashBucket[snapIdx] = bk;
            preHashNext[snapIdx] = preHashHead[bk];
            preHashHead[bk] = snapIdx;
          }
          const AI_POST_FINISH_COAST_SEC = 2.0;
          const AI_POST_FINISH_FADE_SEC = 1.0;
          for (let i = 0; i < racers.length; i++) {
            const car = racers[i];
            carFrameStartSampleIdx[i] = car.sampleIndex;

            if (!car.isPlayer && car.aiFinishStage === 'retired') {
              continue;
            }
            if (!car.isPlayer && car.finished && phase !== 'countdown') {
              car.aiFinishTimer += physDt;
              if (car.aiFinishTimer >= AI_POST_FINISH_COAST_SEC + AI_POST_FINISH_FADE_SEC) {
                car.aiFinishStage = 'retired';
                car.aiFinishTimer = 0;
                car.speed = 0;
                car.latSpeed = 0;
                car.pushVx = 0;
                car.pushVz = 0;
                car.yawKnock = 0;
                car.drsActive = false;
                car.aiPitState = 'none';
                car.aiPitTimerSec = 0;
                car.aiErrorTimer = 0;
                car.throttleLoad = 0;
                car.brakeLoad = 0;
                carPitBusy[i] = 0;
                carNeedContainment[i] = false;
                car.rig.root.visible = false;
                if (car.rig.root.parent === scene) {
                  scene.remove(car.rig.root);
                }
                continue;
              } else if (car.aiFinishTimer >= AI_POST_FINISH_COAST_SEC) {
                car.aiFinishStage = 'fading';
              }
            }

            const prevSpeed = car.speed;
            const prevYaw = car.yaw;

            if (phase === 'countdown') {
              car.simSlipYawRate = 0;
              car.simActiveYawRate = 0;
              car.simPrevSteer = 0;
              car.latSpeed = 0;
              car.pushVx = 0;
              car.pushVz = 0;
              car.yawKnock = 0;
              car.steerAngle = 0;
              car.smoothedSteerInput = 0;
              if (!car.isPlayer) {
                car.laneOffset = car.gridLane;
                car.targetLaneOffset = car.gridLane;
              }
              car.longG = 0;
              car.latG = 0;
              car.pitch = 0;
              car.roll = 0;
              car.prevSpeed = car.speed;
              car.rig.setSteerAngle(0);
              car.rig.setDrsOpen(false, dt);
              car.rig.setSuspensionAttitude(0, 0);
              continue;
            }

            const isSimMode = settingsRef.current.drivingMode === 'simulator';
            if (car.isPlayer && !car.finished) {
              const inp = inputRef.current;
              const proj = activeTrack.projectPointInto(car.pos, car.sampleIndex, _projOut);
              car.sampleIndex = proj.sampleIndex;
              const sample = activeTrack.samples[proj.sampleIndex];
              const p = proj.t > 0.5 ? proj.t - 1 : proj.t;
              updateCarPitTunnelState(car, p, proj.lateralOffset);
              const onPitSurface = activeTrack.isOnPitSurface(
                proj.t,
                proj.lateralOffset,
                car.inPitTunnel
              );
              const inActivePitCorridorZone = activeTrack.hasPitExitTunnel
                ? car.inPitTunnel ||
                  (p <= 0.041 && isOnPitSide(proj.lateralOffset, 14.1)) ||
                  (p >= 0.085 && proj.lateralOffset <= -13.0 && onPitSurface)
                : isOnPitSide(proj.lateralOffset, 14.1);
              const inPitCorridor =
                phase !== 'formation' &&
                p >= activeTrack.pitLimiterStartP &&
                p <= activeTrack.pitLimiterEndP &&
                inActivePitCorridorZone;
              const absLat = Math.abs(proj.lateralOffset);
              const offTrackMargin = absLat - activeTrack.halfWidth;
              // Arcade: forgiving curb margin; Simulator: stricter off-line / curb penalties
              const offTrackDepth =
                !onPitSurface && offTrackMargin > (isSimMode ? 0.15 : 0.45)
                  ? isSimMode
                    ? THREE.MathUtils.clamp((offTrackMargin - 0.15) / 0.85, 0, 1) * 0.34 +
                      THREE.MathUtils.smoothstep(offTrackMargin, 1.0, 2.7) * 0.66
                    : THREE.MathUtils.clamp((offTrackMargin - 0.45) / 1.0, 0, 1) * 0.15 +
                      THREE.MathUtils.smoothstep(offTrackMargin, 1.45, 3.6) * 0.85
                  : 0;
              const offTrack = !onPitSurface && offTrackMargin > 1.25;

              if (!inPitCorridor) {
                pitState = 'track';
                pitTimerSec = 0;
                pitTargetSec = PIT_STOP_DURATION_SEC;
                pitVisitServiced = false;
                pitSwapExtended = false;
                manualPitDone = false;
                manualPitReleaseTimerSec = 0;
              } else {
                car.drsActive = false;
                car.drsBlend = THREE.MathUtils.damp(car.drsBlend, 0, 7.5, dt);
                if (pitState === 'track') {
                  pitState = pitVisitServiced ? 'released' : 'limiter';
                  lastQueuedPitCompound = pendingPitCompoundRef.current;
                  pitSwapExtended = false;
                  manualPitDone = false;
                  manualPitReleaseTimerSec = 0;
                }
                const targetBox =
                  activeTrack.pitBoxes[selectedTeamIdxRef.current] || activeTrack.pitBoxes[0];
                const dxBox = targetBox ? car.pos.x - targetBox.x : 0;
                const dzBox = targetBox ? car.pos.z - targetBox.z : 0;
                const alongBoxErr = dxBox * proj.tangent.x + dzBox * proj.tangent.z;

                if (pitState === 'limiter' && !pitVisitServiced && targetBox) {
                  const inTargetPitBox =
                    Math.abs(alongBoxErr) <= 2.65 && isOnPitSide(proj.lateralOffset, 19.6);
                  if (inTargetPitBox) {
                    pitState = 'servicing';
                    pitTimerSec = 0;
                    pitTargetSec = PIT_STOP_DURATION_SEC;
                    pitVisitServiced = true;
                    pitSwapExtended = false;
                    manualPitDone = false;
                    manualPitReleaseTimerSec = 0;
                    lastQueuedPitCompound = pendingPitCompoundRef.current;
                    car.speed = 0;
                    car.latSpeed = 0;
                    car.pushVx = 0;
                    car.pushVz = 0;
                    car.steerAngle = 0;
                    car.simSlipYawRate = 0;
                    car.simActiveYawRate = 0;
                    car.simPrevSteer = 0;
                  }
                }
              }

              if (pitState === 'servicing') {
                car.speed = 0;
                car.latSpeed = 0;
                car.pushVx = 0;
                car.pushVz = 0;
                car.steerAngle = 0;
                car.smoothedSteerInput = 0;
                car.simSlipYawRate = 0;
                car.simActiveYawRate = 0;
                car.simPrevSteer = 0;
                car.throttleLoad = 0;
                car.brakeLoad = 0;
                car.drsActive = false;
                car.drsBlend = 0;

                const trackYaw = Math.atan2(-proj.tangent.x, -proj.tangent.z);
                let diff = trackYaw - car.yaw;
                while (diff > Math.PI) diff -= Math.PI * 2;
                while (diff < -Math.PI) diff += Math.PI * 2;
                car.yaw += diff * Math.min(1, dt * 8);

                const targetBox =
                  activeTrack.pitBoxes[selectedTeamIdxRef.current] || activeTrack.pitBoxes[0];
                if (targetBox) {
                  car.pos.set(
                    THREE.MathUtils.damp(car.pos.x, targetBox.x, 7.5, dt),
                    proj.groundY,
                    THREE.MathUtils.damp(car.pos.z, targetBox.z, 7.5, dt)
                  );
                }

                const isManualPit = (settingsRef.current.pitStopMode ?? 'auto') === 'manual';
                if (!isManualPit && pendingPitCompoundRef.current !== lastQueuedPitCompound) {
                  lastQueuedPitCompound = pendingPitCompoundRef.current;
                  if (pitTargetSec - pitTimerSec < 0.85 && !pitSwapExtended) {
                    pitTargetSec = pitTimerSec + 0.85;
                    pitSwapExtended = true;
                  }
                }

                if (!manualPitDone) {
                  pitTimerSec += dt;
                } else {
                  manualPitReleaseTimerSec -= dt;
                }
                playerGear = 1;
                raceAudio.updateEngine(
                  5800 + Math.sin(raceElapsedMs * 0.03) * 350,
                  0.22,
                  true,
                  1,
                  false,
                  0.1
                );

                carNeedContainment[i] = true;
                carCachedT[i] = proj.t;
                carCachedLat[i] = proj.lateralOffset;
                carCachedGroundY[i] = proj.groundY;
                carFx[i] = -Math.sin(car.yaw);
                carFz[i] = -Math.cos(car.yaw);
                carPitBusy[i] = 1;
                playerLatestT = proj.t;
                playerLatestLat = proj.lateralOffset;

                if (manualPitDone) {
                  if (manualPitReleaseTimerSec <= 0) {
                    manualPitDone = false;
                    manualPitReleaseTimerSec = 0;
                    pitState = 'released';
                  }
                } else if (!isManualPit && pitTimerSec >= pitTargetSec) {
                  pitTimerSec = pitTargetSec;
                  car.tireCompound = pendingPitCompoundRef.current;
                  car.tireWear = 0;
                  car.latSpeed = 0;
                  car.pushVx = 0;
                  car.pushVz = 0;
                  car.yawKnock = 0;
                  car.simSlipYawRate = 0;
                  car.simActiveYawRate = 0;
                  car.simPrevSteer = 0;
                  car.rig.setTireCompound(car.tireCompound);
                  onPitStopCompleteRef.current(car.tireCompound);
                  pitState = 'released';
                }
              } else {
              const pitActive = pitState === 'limiter' || pitState === 'released';
              const trackIsDryForDrs = trackWetness <= 0.16 && rainIntensity <= 0.15;
              const inDrsZone =
                sample.drsZone > 0 &&
                !pitActive &&
                !car.inPitTunnel &&
                !(onPitSurface && isOnPitSide(proj.lateralOffset, 14.1));
              const canHoldDrs =
                inDrsZone &&
                trackIsDryForDrs &&
                (sessionTypeRef.current !== 'race' || car.lap >= 2) &&
                car.speed > 37.5;
              const isFreeDrsSession = sessionTypeRef.current !== 'race';
              const canActivateDrs =
                canHoldDrs &&
                (isFreeDrsSession ||
                  (car.drsDetectedZone === sample.drsZone && car.drsDetectedEligible));
              const drsMode = settingsRef.current.drsMode;
              if (!canHoldDrs || inp.brake) {
                car.drsActive = false;
                if (drsMode === 'manual') {
                  inp.drsRequested = false;
                }
              } else if (car.drsActive) {
                car.drsActive = drsMode === 'manual' ? inp.drsRequested : true;
              } else if (drsMode === 'auto') {
                if (canActivateDrs && (inp.throttle || car.speed > 40)) {
                  car.drsActive = true;
                }
              } else if (inp.drsRequested) {
                if (canActivateDrs) {
                  car.drsActive = true;
                } else {
                  inp.drsRequested = false;
                  car.drsActive = false;
                }
              }

              car.drsBlend = THREE.MathUtils.damp(car.drsBlend, car.drsActive ? 1 : 0, 7.5, dt);

              const carSetup = settingsRef.current.carSetup;
              const aeroGripScale =
                carSetup.aero === 'high' ? 1.055 : carSetup.aero === 'low' ? 0.945 : 1.0;
              const aeroDragScale =
                carSetup.aero === 'high' ? 1.085 : carSetup.aero === 'low' ? 0.915 : 1.0;
              const aeroTopDeltaMs =
                carSetup.aero === 'high' ? -1.7 : carSetup.aero === 'low' ? 1.9 : 0;
              const gearAccelScale =
                carSetup.gearing === 'short' ? 1.072 : carSetup.gearing === 'long' ? 0.94 : 1.0;
              const gearTopDeltaMs =
                carSetup.gearing === 'short' ? -1.8 : carSetup.gearing === 'long' ? 2.05 : 0;
              const gearRatioScale =
                carSetup.gearing === 'short' ? 0.978 : carSetup.gearing === 'long' ? 1.022 : 1.0;
              const tireWearScale =
                carSetup.tires === 'high' ? 1.24 : carSetup.tires === 'low' ? 0.78 : 1.0;
              const tireAgilityScale =
                carSetup.tires === 'high' ? 1.075 : carSetup.tires === 'low' ? 0.935 : 1.0;
              const simCfg = isSimMode ? resolveSimPhysics(settingsRef.current.simPhysics) : undefined;
              const simMassScale = isSimMode ? (simCfg?.massKg ?? 880) / 800 : 1.0;
              const simComFront = isSimMode ? (simCfg?.comFrontBias ?? 0.525) : F1_CHASSIS_SPEC.comFrontBias;
              const simAeroScale = isSimMode ? (simCfg?.downforceScale ?? 1.38) : 1.0;
              const simRearGrip = isSimMode ? (simCfg?.rearGripScale ?? 1.35) : 1.0;
              const simRearTraction = isSimMode ? (simCfg?.rearTractionScale ?? 1.0) : 1.0;
              const simBrakeTransfer = isSimMode ? (simCfg?.brakeTransferScale ?? 0.735) : 1.0;
              const simOversteerWhip = isSimMode ? (simCfg?.oversteerWhipScale ?? 1.0925) : 1.0;
              const simRecoveryCatch = isSimMode ? (simCfg?.recoveryCatchScale ?? 1.2) : 1.0;
              const simSuspStiffness = isSimMode ? (simCfg?.suspensionStiffness ?? 1.15) : 1.0;
              const simBaseBrakeBias = isSimMode
                ? (simCfg?.brakeFrontBias ?? 0.58)
                : F1_CHASSIS_SPEC.baseBrakeFrontBias;

              const brakeBal = carSetup.brakeBalance ?? 'balanced';
              const activeBrakeFrontBias =
                simBaseBrakeBias +
                (brakeBal === 'front' ? 0.035 : brakeBal === 'rear' ? -0.035 : 0);
              const brakeForceScale = 0.94 + (activeBrakeFrontBias - 0.50) * 1.2;
              const brakeTurnScale = 1.0 + (0.55 - activeBrakeFrontBias) * 1.4;
              const fuelLoad = carSetup.fuelLoad ?? 'standard';
              const fuelAccelScale =
                fuelLoad === 'light' ? 1.032 : fuelLoad === 'heavy' ? 0.972 : 1.0;
              const fuelWearScale =
                fuelLoad === 'light' ? 0.95 : fuelLoad === 'heavy' ? 1.05 : 1.0;

              const tireCompound = getTireCompound(car.tireCompound);
              const boostMultiplier = launchBoostTimer > 0 && !pitActive ? 1.22 : 1.0;
              const v = Math.max(0, car.speed);

              // Progressive tire wear based on distance, cornering G-load, braking & off-track sliding
              // Simulator mode gives the player a contained, realistic tire-wear edge over AI (1.01 vs AI 1.12)
              const loadStress =
                (1 +
                  Math.max(0, Math.abs(car.latG) - 1.35) * (isSimMode ? 0.34 : 0.28) +
                  (inp.brake ? (isSimMode ? 0.3 : 0.24) : 0) +
                  offTrackDepth * (isSimMode ? 0.55 : 0.42)) *
                (isSimMode ? 1.01 : 1.0);
              const distKm = (v * physDt) / 1000;
              car.tireWear = THREE.MathUtils.clamp(
                car.tireWear +
                  distKm * tireCompound.wearPerKm * loadStress * tireWearScale * fuelWearScale,
                0,
                1
              );
              // Grip degrades smoothly early, then drops noticeably near end of stint (slightly gentler for player in Sim)
              const cliffStart = isSimMode ? 0.74 : 0.70;
              const cliffSlope = isSimMode ? 0.19 : 0.22;
              const wearSlope = isSimMode ? 0.105 : 0.12;
              const cliffExtra = car.tireWear > cliffStart ? (car.tireWear - cliffStart) * cliffSlope : 0;
              const wearGripLoss = car.tireWear * wearSlope + cliffExtra;
              const weatherProf = getWeatherGripProfile(
                car.tireCompound,
                trackWetness,
                _weatherProfileOut
              );
              const effectiveAeroGrip =
                aeroGripScale === 1.0
                  ? 1.0
                  : 1 + (aeroGripScale - 1) * (1 + trackWetness * 0.45);
              const isWetTire = car.tireCompound === 'intermediate' || car.tireCompound === 'wet';
              const drySlickFactor = !isWetTire ? Math.max(0, 1 - trackWetness * 1.8) : 0;

              let simCompoundGrip = 1.0;
              let simCompoundTraction = 1.0;
              let simCompoundSlipResist = 1.0;
              let simCompoundBrake = 1.0;
              if (isSimMode) {
                if (car.tireCompound === 'soft') {
                  simCompoundGrip = 1.012;
                  simCompoundTraction = 1.012;
                  simCompoundSlipResist = 1.02;
                  simCompoundBrake = 1.0;
                } else if (car.tireCompound === 'medium') {
                  simCompoundGrip = 1.0;
                  simCompoundTraction = 1.0;
                  simCompoundSlipResist = 1.0;
                  simCompoundBrake = 1.0;
                } else if (car.tireCompound === 'hard') {
                  simCompoundGrip = 0.988;
                  simCompoundTraction = 0.988;
                  simCompoundSlipResist = 0.98;
                  simCompoundBrake = 1.0;
                } else if (car.tireCompound === 'intermediate') {
                  if (trackWetness < 0.16) {
                    simCompoundGrip = 0.91;
                    simCompoundTraction = 0.9;
                    simCompoundSlipResist = 0.84;
                    simCompoundBrake = 0.93;
                  } else if (trackWetness <= 0.68) {
                    simCompoundGrip = 1.05;
                    simCompoundTraction = 1.04;
                    simCompoundSlipResist = 1.08;
                    simCompoundBrake = 1.04;
                  } else {
                    simCompoundGrip = 0.93;
                    simCompoundTraction = 0.92;
                    simCompoundSlipResist = 0.9;
                    simCompoundBrake = 0.94;
                  }
                } else {
                  // Full Wet
                  if (trackWetness < 0.22) {
                    simCompoundGrip = 0.86;
                    simCompoundTraction = 0.86;
                    simCompoundSlipResist = 0.78;
                    simCompoundBrake = 0.89;
                  } else {
                    simCompoundGrip = 1.06;
                    simCompoundTraction = 1.05;
                    simCompoundSlipResist = 1.12;
                    simCompoundBrake = 1.05;
                  }
                }
                if (!isWetTire && trackWetness > 0.08) {
                  const wetMismatch = THREE.MathUtils.clamp((trackWetness - 0.08) / 0.92, 0, 1);
                  simCompoundGrip *= 1 - wetMismatch * 0.14;
                  simCompoundTraction *= 1 - wetMismatch * 0.18;
                  simCompoundSlipResist *= 1 - wetMismatch * 0.22;
                  simCompoundBrake *= 1 - wetMismatch * 0.16;
                }
              }

              const effectiveTireGrip = Math.max(
                isSimMode ? 0.54 : 0.62,
                (tireCompound.gripMultiplier - wearGripLoss) *
                  weatherProf.gripScale *
                  effectiveAeroGrip *
                  simCompoundGrip
              );

              const isFlyingStartSteerLocked =
                sessionTypeRef.current !== 'race' && !car.hasCrossedStartLine;
              const speedRatio = THREE.MathUtils.clamp(v / 90, 0, 1);
              const setupTopDeltaMs = aeroTopDeltaMs + gearTopDeltaMs;
              const steerMode = settingsRef.current.steeringMode;
              const safeInput = isFlyingStartSteerLocked
                ? 0
                : Number.isFinite(inp.steerTarget)
                  ? inp.steerTarget
                  : 0;
              const rawSteerTarget = THREE.MathUtils.clamp(safeInput, -1, 1);
              const returningToCenter =
                Math.abs(rawSteerTarget) < Math.abs(car.smoothedSteerInput) ||
                Math.sign(rawSteerTarget) !== Math.sign(car.smoothedSteerInput);
              if (isFlyingStartSteerLocked) {
                car.smoothedSteerInput = 0;
                car.steerAngle = 0;
                car.latSpeed = 0;
                car.pushVx = 0;
                car.pushVz = 0;
                car.yawKnock = 0;
                car.simSlipYawRate = 0;
                car.simActiveYawRate = 0;
                car.simPrevSteer = 0;
              }

              if (isSimMode) {
                // =========================================================================
                // SIMULATOR DRIVING MODEL (2-Axle Dynamic F1 Bicycle Model + Kamm Friction Circle)
                // Clean realistic base: 800kg mass, 52.5% F CoM, v^2 downforce, differentiated
                // longitudinal vs lateral grip, weight-transfer rear breakaway, countersteer recovery.
                // =========================================================================
                car.throttleLoad = THREE.MathUtils.damp(
                  car.throttleLoad,
                  inp.throttle ? 1 : 0,
                  inp.throttle ? 11.5 : 22.0,
                  dt
                );
                car.brakeLoad = THREE.MathUtils.damp(
                  car.brakeLoad,
                  inp.brake ? 1 : 0,
                  inp.brake ? 8.8 : 16.5,
                  dt
                );

                const downforceSq = speedRatio * speedRatio;
                const effAeroScale = 0.65 + 0.35 * simAeroScale;
                const aeroDownforceG =
                  Math.min(3.5, Math.pow(speedRatio, 1.82) * 2.25 * effAeroScale) *
                  (1 - car.drsBlend * 0.14);
                const kphPre = (v * 3.6) / gearRatioScale;
                const { ratio: rpmBand } = getGearAndRpm(
                  kphPre,
                  playerGear,
                  inp.throttle
                );
                const torqueFactor = 0.965 + Math.sin(rpmBand * Math.PI * 0.88) * 0.095;
                const aeroCoeff =
                  (0.00158 - car.drsBlend * (0.00158 - 0.00124)) * aeroDragScale;
                const dynamicAeroDragMult = inp.throttle ? 1.0 : inp.brake ? 1.22 : 1.15;
                const aeroDrag = aeroCoeff * v * v * dynamicAeroDragMult;
                const rollingResistance =
                  1.12 +
                  offTrackDepth * (6.4 + 0.004 * v * v) +
                  tireCompound.dragPenalty +
                  weatherProf.dragAdd;
                const cornerInducedDrag =
                  Math.abs(car.latG) > 1.55
                    ? Math.min(5.4, (Math.abs(car.latG) - 1.55) * 1.55) * (1 - offTrackDepth)
                    : 0;
                const tSec = raceElapsedMs * 0.001;
                // Smooth organic wind/elevation/aero oscillation (~±2.3 km/h) active with and without DRS
                const aeroWaveMs =
                  Math.sin(tSec * 0.85 + proj.t * 10.5) * 0.34 +
                  Math.sin(tSec * 1.92 + proj.t * 19.0) * 0.20 +
                  Math.sin(tSec * 3.35) * 0.11;
                const offTrackTopScale = 1.0 - offTrackDepth * 0.30;
                // Player top speed: +10 km/h non-DRS (~320 km/h) and +5 km/h DRS (~340 km/h), identical across Soft/Medium/Hard
                const nonDrsTopMs = (88.86 + setupTopDeltaMs) * offTrackTopScale;
                const drsTopMs = (94.39 + setupTopDeltaMs) * offTrackTopScale;
                const targetCeilingMs = pitActive
                  ? PIT_SPEED_LIMIT_MS
                  : nonDrsTopMs +
                    (drsTopMs - nonDrsTopMs) * car.drsBlend +
                    aeroWaveMs;
                const excessFromTarget = !pitActive ? v - targetCeilingMs : 0;
                const bandApproach = !pitActive
                  ? THREE.MathUtils.smoothstep(excessFromTarget, -3.6, 1.2)
                  : 0;
                const targetEquilDrag = THREE.MathUtils.lerp(1.85, 2.98, car.drsBlend);
                const highSpeedAeroTaper =
                  bandApproach * (targetEquilDrag / 0.844) * aeroDragScale;
                const overspeed = !pitActive ? Math.max(0, excessFromTarget) : 0;
                const overspeedAeroDrag = overspeed > 0 ? overspeed * 4.2 : 0;
                const hardCapMs = pitActive
                  ? PIT_SPEED_LIMIT_MS
                  : Math.max(drsTopMs, nonDrsTopMs) + 3.5;
                const offTrackTractionLoss = Math.max(
                  0.05,
                  0.28 - tireCompound.offTrackBonus
                );
                const effRearTraction = Math.pow(Math.max(0.55, simRearTraction), 0.60);
                // Taper dry slick compound delta out at high speed so Soft, Medium, and Hard share identical straight-line top speed
                const slickStraightParityBlend = !isWetTire
                  ? 1 - THREE.MathUtils.smoothstep(v, 28, 58)
                  : 1.0;
                const slickWetMismatch =
                  !isWetTire && trackWetness > 0.08
                    ? THREE.MathUtils.clamp((trackWetness - 0.08) / 0.92, 0, 1)
                    : 0;
                const mediumBaseGrip = Math.max(
                  0.54,
                  (1.015 - wearGripLoss) *
                    weatherProf.gripScale *
                    effectiveAeroGrip *
                    (1 - slickWetMismatch * 0.14)
                );
                const driveTireGrip = !isWetTire
                  ? THREE.MathUtils.lerp(mediumBaseGrip, effectiveTireGrip, slickStraightParityBlend)
                  : effectiveTireGrip;
                const driveSimCompoundTraction = !isWetTire
                  ? THREE.MathUtils.lerp(
                      1 - slickWetMismatch * 0.18,
                      simCompoundTraction,
                      slickStraightParityBlend
                    )
                  : simCompoundTraction;
                const tractionScale =
                  (1.0 - offTrackDepth * offTrackTractionLoss) *
                  (0.94 + (driveTireGrip - 1.0) * 0.65) *
                  (0.80 + 0.20 * effRearTraction) *
                  driveSimCompoundTraction;
                const slopeGravity =
                  -9.81 *
                  Math.sin(car.slopePitch) *
                  0.56 *
                  simMassScale *
                  F1_CHASSIS_SPEC.simMassScale;

                const isCounterSteer =
                  rawSteerTarget !== 0 &&
                  ((Math.abs(car.simSlipYawRate) > 0.05 &&
                    Math.sign(-rawSteerTarget) !== Math.sign(car.simSlipYawRate)) ||
                    (Math.abs(car.simActiveYawRate) > 0.12 &&
                      Math.sign(-rawSteerTarget) !== Math.sign(car.simActiveYawRate)) ||
                    (Math.abs(car.latSpeed) > 0.45 &&
                      Math.sign(rawSteerTarget) === Math.sign(car.latSpeed)));

                const tiltDelta = Math.abs(rawSteerTarget - car.smoothedSteerInput);
                const inputSmoothRate =
                  steerMode === 'arrows'
                    ? returningToCenter
                      ? 24.0
                      : isCounterSteer
                        ? 38.0
                        : 17.5
                    : steerMode === 'wheel'
                      ? returningToCenter
                        ? 26.0
                        : isCounterSteer
                          ? 40.0
                          : 21.5
                      : returningToCenter
                        ? 21.0
                        : isCounterSteer
                          ? 35.0
                          : THREE.MathUtils.lerp(
                              13.0,
                              21.5,
                              THREE.MathUtils.smoothstep(tiltDelta, 0.06, 0.28)
                            );
                car.smoothedSteerInput = THREE.MathUtils.damp(
                  car.smoothedSteerInput,
                  rawSteerTarget,
                  inputSmoothRate,
                  dt
                );
                if (rawSteerTarget === 0 && Math.abs(car.smoothedSteerInput) < 0.004) {
                  car.smoothedSteerInput = 0;
                }

                const steerDemand = Math.abs(car.smoothedSteerInput);
                const activeSlipAbsPre = Math.abs(car.simSlipYawRate);
                const simMassAccelFactor = 1 / Math.pow(simMassScale, 0.58);

                // Longitudinal dynamics (speed integration; traction & brake scaled independently by mass/traction/brake bias)
                if (inp.throttle) {
                  const rearSlipDriveLoss = THREE.MathUtils.clamp(
                    activeSlipAbsPre * (isCounterSteer ? 0.05 / Math.max(0.6, simRecoveryCatch) : 0.14),
                    0,
                    isCounterSteer ? 0.10 : 0.30
                  );
                  const exitTractionEnvelope = 1.0 - rearSlipDriveLoss;
                  const driveForce =
                    (23.8 *
                      torqueFactor *
                      tractionScale *
                      exitTractionEnvelope *
                      gearAccelScale *
                      fuelAccelScale *
                      simMassAccelFactor *
                      Math.max(0.35, car.throttleLoad) -
                      0.092 * v) *
                    boostMultiplier;
                  const netAccel =
                    driveForce +
                    slopeGravity -
                    aeroDrag -
                    rollingResistance -
                    cornerInducedDrag -
                    highSpeedAeroTaper -
                    overspeedAeroDrag;
                  car.speed += netAccel * physDt;
                } else if (inp.brake) {
                  if (car.speed > 1.5) {
                    const brakeGrip =
                      (1.0 -
                        offTrackDepth *
                          Math.max(0.05, 0.26 - tireCompound.offTrackBonus)) *
                      (0.96 + (effectiveTireGrip - 1.0) * 0.55) *
                      simCompoundBrake;
                    const steerBrakeBalance =
                      1.0 - Math.min(0.12, steerDemand * 0.12);
                    const brakeBase = (34.4 + 0.215 * v) * simMassAccelFactor;
                    const brakeForce =
                      brakeBase *
                        brakeGrip *
                        steerBrakeBalance *
                        brakeForceScale *
                        weatherProf.brakeScale *
                        Math.max(0.45, car.brakeLoad) +
                      aeroDrag +
                      rollingResistance;
                    car.speed -= brakeForce * physDt;
                  } else {
                    car.speed = Math.max(-14, car.speed - 18 * physDt);
                  }
                } else {
                  const engineBraking = 4.6 + 0.03 * v;
                  if (car.speed > 0) {
                    car.speed = Math.max(
                      0,
                      car.speed -
                        (aeroDrag +
                          rollingResistance +
                          engineBraking +
                          overspeedAeroDrag -
                          slopeGravity) *
                          physDt
                    );
                  } else {
                    car.speed = Math.min(0, car.speed + 6.5 * physDt);
                  }
                }
                if (pitActive && car.speed > PIT_SPEED_LIMIT_MS) {
                  car.speed = Math.max(PIT_SPEED_LIMIT_MS, car.speed - 44 * physDt);
                }
                if (phase === 'formation') {
                  if (car.speed > FORMATION_SPEED_LIMIT_MS) {
                    formationOverspeed = car.speed > FORMATION_SPEED_LIMIT_MS + 0.35;
                    car.speed = Math.max(FORMATION_SPEED_LIMIT_MS, car.speed - 28 * physDt);
                  } else {
                    formationOverspeed = false;
                  }
                }
                car.speed = THREE.MathUtils.clamp(car.speed, -14, hardCapMs);

                // Steering geometry (progressive high-speed taper eliminates inward jerks while keeping low-DF turn-in)
                const curveExp =
                  steerMode === 'tilt' ? 1.46 : steerMode === 'wheel' ? 1.22 : 1.26;
                const curvedInput =
                  Math.sign(car.smoothedSteerInput) *
                  Math.pow(Math.abs(car.smoothedSteerInput), curveExp);

                const lowDfSteerSupport =
                  simAeroScale < 1.0
                    ? 1.0 + (1.0 - simAeroScale) * 0.14 * (1 - 0.35 * speedRatio)
                    : 1.0;
                const maxSteerAngle =
                  0.45 *
                  (1 - (0.64 - 0.03 * drySlickFactor) * Math.pow(speedRatio, 1.12)) *
                  (1 + (tireAgilityScale - 1) * 0.65) *
                  lowDfSteerSupport;
                const targetSteer = -curvedInput * maxSteerAngle;
                const reversingDir =
                  targetSteer !== 0 &&
                  car.steerAngle !== 0 &&
                  Math.sign(targetSteer) !== Math.sign(car.steerAngle);
                const steerDeltaMag = Math.abs(targetSteer - car.steerAngle);
                const steerDamp =
                  (returningToCenter
                    ? steerMode === 'tilt'
                      ? 21.5
                      : 24.0
                    : isCounterSteer
                      ? 36.0
                      : steerMode === 'tilt'
                        ? 14.5 + 4.5 * Math.min(1, steerDeltaMag / 0.10)
                        : 16.5) *
                  tireAgilityScale *
                  (1 + drySlickFactor * (reversingDir ? 0.24 : 0.08));
                car.steerAngle = THREE.MathUtils.damp(
                  car.steerAngle,
                  targetSteer,
                  steerDamp,
                  dt
                );
                if (rawSteerTarget === 0 && Math.abs(car.steerAngle) < 0.00025) {
                  car.steerAngle = 0;
                }

                // =========================================================================
                // 2-AXLE F1 BICYCLE MODEL: PROGRESSIVE LOADS & KAMM FRICTION CIRCLE
                // =========================================================================
                const wheelbaseL = 3.60;
                const axleFrontA = wheelbaseL * (1 - simComFront);
                const axleRearB = wheelbaseL * simComFront;
                const mRel = simMassScale;
                const yawInertiaKz2 = 1.48;

                const wFrontStatic = mRel * simComFront;
                const wRearStatic = mRel * (1 - simComFront);
                const aeroPitchShift = 0.024 * car.brakeLoad;
                const wFrontAero = aeroDownforceG * (0.470 + aeroPitchShift);
                const wRearAero = aeroDownforceG * (0.530 - aeroPitchShift);

                const wFrontBase = wFrontStatic + wFrontAero;
                const wRearBase = wRearStatic + wRearAero;

                // Progressive longitudinal weight transfer (bounded symmetrically so braking never starves the rear)
                const suspTransferGain = 0.88 + 0.12 * simSuspStiffness;
                let effLongG = car.longG;
                if (inp.brake && v > 2.0) {
                  const targetBrakeG = -car.brakeLoad * (2.1 + 1.3 * speedRatio);
                  effLongG = THREE.MathUtils.lerp(car.longG, targetBrakeG, 0.42);
                } else if (inp.throttle && v > 1.5) {
                  const targetDriveG = car.throttleLoad * (1.65 - 0.75 * speedRatio);
                  effLongG = THREE.MathUtils.lerp(car.longG, targetDriveG, 0.45);
                }
                const effBrakeTransfer = 0.45 + 0.55 * simBrakeTransfer;
                const rawDeltaWLong =
                  effLongG < 0
                    ? mRel * effLongG * 0.052 * effBrakeTransfer * suspTransferGain
                    : mRel * effLongG * 0.068 * suspTransferGain;
                const maxBrakeTransfer = wRearBase * 0.36;
                const maxAccelTransfer = wFrontBase * 0.32;
                const deltaWLong = THREE.MathUtils.clamp(
                  rawDeltaWLong,
                  -maxBrakeTransfer,
                  maxAccelTransfer
                );

                const wFront = Math.max(0.26, wFrontBase - deltaWLong);
                const wRear = Math.max(0.26, wRearBase + deltaWLong);

                const surfaceGrip =
                  1.0 -
                  offTrackDepth *
                    Math.max(0.05, 0.28 - tireCompound.offTrackBonus);
                const bankTurnAlign =
                  proj.bankAngle !== 0
                    ? THREE.MathUtils.clamp(
                        (-car.steerAngle * proj.bankAngle) / (0.14 * 0.28),
                        0,
                        1
                      )
                    : 0;
                const bankGripScale = 1 + bankTurnAlign * Math.abs(proj.bankAngle) * 1.45;
                const muBase =
                  2.06 *
                  surfaceGrip *
                  effectiveTireGrip *
                  bankGripScale *
                  (1 + 0.08 * drySlickFactor) *
                  (1 + 0.04 * downforceSq);

                // Kamm Friction Circle: smooth braking & throttle utilization without instant lockup snaps
                const uXFrontBrake =
                  inp.brake && v > 1.5
                    ? THREE.MathUtils.clamp(
                        (car.brakeLoad * activeBrakeFrontBias * 1.95 * (0.80 + 0.35 * speedRatio)) /
                          Math.max(0.55, muBase * wFront),
                        0,
                        0.72
                      )
                    : 0;
                const frontTurnComp =
                  simAeroScale < 1.0 ? 1.0 + (1.0 - simAeroScale) * 0.18 : 1.0;
                const fYFrontMax =
                  muBase *
                  wFront *
                  0.98 *
                  frontTurnComp *
                  weatherProf.steerScale *
                  Math.sqrt(Math.max(0.45, 1 - uXFrontBrake * uXFrontBrake * 0.55));

                const uXRearBrake =
                  inp.brake && v > 1.5
                    ? THREE.MathUtils.clamp(
                        (car.brakeLoad * (1 - activeBrakeFrontBias) * 2.15 * (0.80 + 0.35 * speedRatio)) /
                          Math.max(0.48, muBase * wRear),
                        0,
                        0.76
                      )
                    : 0;
                const uXRearDrive =
                  inp.throttle && v > 1.5
                    ? THREE.MathUtils.clamp(
                        (car.throttleLoad * (0.72 / (1.0 + v / 42))) /
                          (effRearTraction * (0.85 + 0.15 * muBase * wRear * 0.55)),
                        0,
                        0.75
                      )
                    : 0;
                const uXRear = Math.max(uXRearBrake, uXRearDrive);
                const effRearGrip = Math.pow(Math.max(0.60, simRearGrip), 0.58);
                const rearWearGrip = 1.0 - car.tireWear * 0.10;
                const wetRearScale =
                  trackWetness > 0.10 ? 1 - trackWetness * (isWetTire ? 0.04 : 0.24) : 1.0;
                const fYRearMax =
                  muBase *
                  wRear *
                  1.08 *
                  effRearGrip *
                  rearWearGrip *
                  wetRearScale *
                  Math.sqrt(Math.max(0.36, 1 - uXRear * uXRear));

                // 4-substep Newton-Euler integration (rock-solid at any frame rate)
                const SIM_SUBSTEPS = 4;
                const subDt = physDt / SIM_SUBSTEPS;
                let vx = car.speed;
                let vy = car.latSpeed;
                let yawRate = car.simActiveYawRate;
                let lastSlipR = 0;

                const peakSlipF = 0.126 + 0.038 * speedRatio;
                const peakSlipR = 0.165;

                for (let sub = 0; sub < SIM_SUBSTEPS; sub++) {
                  if (Math.abs(vx) < 2.5) {
                    yawRate = car.steerAngle * 2.2 * (vx / 2.5);
                    vy *= Math.exp(-16.0 * subDt);
                    car.yaw += (yawRate + car.yawKnock) * subDt;
                    lastSlipR = 0;
                    continue;
                  }

                  const vDen = Math.max(9.0, Math.abs(vx));
                  const vPerpF = (vy - axleFrontA * yawRate) + vx * car.steerAngle;
                  const vPerpR = vy + axleRearB * yawRate;
                  const slipF = vPerpF / vDen;
                  const slipR = vPerpR / vDen;
                  lastSlipR = slipR;

                  const uF = Math.abs(slipF) / peakSlipF;
                  const curveF =
                    uF <= 1.0
                      ? Math.sin(uF * Math.PI * 0.5)
                      : 0.94 + 0.06 * Math.exp(-(uF - 1.0) * 1.4);

                  const uR = Math.abs(slipR) / peakSlipR;
                  const rearDrop =
                    uR > 1.0
                      ? Math.min(0.28, 0.135 * simOversteerWhip) *
                        THREE.MathUtils.smoothstep(uR, 1.0, 2.85)
                      : 0;
                  const curveR =
                    uR <= 1.0
                      ? Math.sin(uR * Math.PI * 0.5)
                      : Math.max(0.68, 1.0 - rearDrop);

                  const fYF = -(slipF >= 0 ? 1 : -1) * curveF * fYFrontMax;
                  let fYR = -(slipR >= 0 ? 1 : -1) * curveR * fYRearMax;

                  const subCounterActive =
                    rawSteerTarget !== 0 &&
                    ((Math.abs(yawRate) > 0.10 &&
                      Math.sign(-rawSteerTarget) !== Math.sign(yawRate)) ||
                      (Math.abs(vy) > 0.45 &&
                        Math.sign(rawSteerTarget) === Math.sign(vy)));

                  let extraYawDamp =
                    (0.88 + 0.56 * downforceSq) * (0.78 + 0.22 * simSuspStiffness);
                  if (subCounterActive) {
                    const counterMag = Math.abs(rawSteerTarget);
                    const catchThrottleGain = inp.throttle
                      ? 1.0 + 0.30 * Math.max(0.4, car.throttleLoad)
                      : 1.0;
                    const catchBrakePenalty = inp.brake ? 0.72 : 1.0;
                    if (uR > 0.80) {
                      const catchBoost =
                        1.0 +
                        0.45 *
                          THREE.MathUtils.smoothstep(counterMag, 0.10, 0.65) *
                          catchThrottleGain *
                          catchBrakePenalty *
                          simRecoveryCatch;
                      fYR *= catchBoost;
                    }
                    const slipExcess = Math.max(0, Math.abs(slipR) - 0.08);
                    extraYawDamp +=
                      (2.8 + 3.2 * counterMag) *
                      catchThrottleGain *
                      catchBrakePenalty *
                      simRecoveryCatch *
                      Math.min(1.8, slipExcess * 3.5);
                  }

                  const ay = ((fYF + fYR) / mRel) * 9.81 + yawRate * vx;
                  const yawAccel =
                    ((-axleFrontA * fYF + axleRearB * fYR) / (mRel * yawInertiaKz2)) * 9.81 -
                    yawRate * extraYawDamp;

                  vy = THREE.MathUtils.clamp(vy + ay * subDt, -22, 22);
                  yawRate = THREE.MathUtils.clamp(yawRate + yawAccel * subDt, -4.4, 4.4);

                  // Induced lateral tire scrub slows longitudinal velocity mildly during big slides
                  if (uR > 1.08 && vx > 0) {
                    const scrubScale = subCounterActive
                      ? 0.32 / Math.max(0.6, simRecoveryCatch)
                      : 1.0;
                    const scrubDecel =
                      Math.min(8.5, (uR - 1.08) * 3.4 + Math.max(0, Math.abs(vy) - 2.5) * 0.32) *
                      scrubScale;
                    vx = Math.max(0, vx - scrubDecel * subDt);
                  }

                  car.yaw += (yawRate + car.yawKnock) * subDt;
                }

                car.speed = THREE.MathUtils.clamp(vx, -14, hardCapMs);
                car.latSpeed = vy;
                car.simActiveYawRate = yawRate;
                const excessRearSlip = Math.max(0, Math.abs(lastSlipR) - peakSlipR);
                car.simSlipYawRate =
                  excessRearSlip > 0.004
                    ? Math.sign(yawRate || -car.steerAngle || 1) *
                      Math.min(3.2, excessRearSlip * 9.0)
                    : 0;
                car.simPrevSteer = car.steerAngle;

                car.pushVx *= Math.exp(-10.5 * physDt);
                car.pushVz *= Math.exp(-10.5 * physDt);
                car.yawKnock *= Math.exp(-13.5 * physDt);

                _forward.set(-Math.sin(car.yaw), 0, -Math.cos(car.yaw));
                _right.set(Math.cos(car.yaw), 0, -Math.sin(car.yaw));
                car.pos.addScaledVector(_forward, car.speed * physDt);
                car.pos.addScaledVector(_right, car.latSpeed * physDt);
                car.pos.x += car.pushVx * physDt;
                car.pos.z += car.pushVz * physDt;
              } else {
                // =========================================================================
                // ARCADE DRIVING MODEL (Preserved intact, stepped at global track speed scale)
                // =========================================================================
                car.throttleLoad = THREE.MathUtils.damp(
                  car.throttleLoad,
                  inp.throttle ? 1 : 0,
                  inp.throttle ? 14.0 : 22.0,
                  dt
                );
                car.brakeLoad = THREE.MathUtils.damp(
                  car.brakeLoad,
                  inp.brake ? 1 : 0,
                  inp.brake ? 18.0 : 24.0,
                  dt
                );

                const downforceSq = speedRatio * speedRatio;
                const kphPre = (v * 3.6) / gearRatioScale;
                const { ratio: rpmBand } = getGearAndRpm(
                  kphPre,
                  playerGear,
                  inp.throttle
                );
                const torqueFactor = 0.965 + Math.sin(rpmBand * Math.PI * 0.88) * 0.095;
                const aeroCoeff =
                  (0.00158 - car.drsBlend * (0.00158 - 0.00124)) * aeroDragScale;
                const aeroDrag = aeroCoeff * v * v;
                const rollingResistance =
                  1.05 +
                  offTrackDepth * (5.2 + 0.0032 * v * v) +
                  tireCompound.dragPenalty +
                  weatherProf.dragAdd;
                const cornerInducedDrag =
                  Math.abs(car.latG) > 1.85
                    ? Math.min(4.4, (Math.abs(car.latG) - 1.85) * 1.4) * (1 - offTrackDepth)
                    : 0;
                const tSec = raceElapsedMs * 0.001;
                // Smooth organic wind/elevation/aero oscillation (~±2.3 km/h) active with and without DRS
                const aeroWaveMs =
                  Math.sin(tSec * 0.85 + proj.t * 10.5) * 0.34 +
                  Math.sin(tSec * 1.92 + proj.t * 19.0) * 0.20 +
                  Math.sin(tSec * 3.35) * 0.11;
                const offTrackTopScale = 1.0 - offTrackDepth * 0.26;
                // Player top speed: +10 km/h non-DRS (~320 km/h) and +5 km/h DRS (~340 km/h), identical across Soft/Medium/Hard
                const nonDrsTopMs = (88.86 + setupTopDeltaMs) * offTrackTopScale;
                const drsTopMs = (94.39 + setupTopDeltaMs) * offTrackTopScale;
                const targetCeilingMs = pitActive
                  ? PIT_SPEED_LIMIT_MS
                  : nonDrsTopMs +
                    (drsTopMs - nonDrsTopMs) * car.drsBlend +
                    aeroWaveMs;
                const excessFromTarget = !pitActive ? v - targetCeilingMs : 0;
                const bandApproach = !pitActive
                  ? THREE.MathUtils.smoothstep(excessFromTarget, -3.6, 1.2)
                  : 0;
                const targetEquilDrag = THREE.MathUtils.lerp(1.81, 2.94, car.drsBlend);
                const highSpeedAeroTaper =
                  bandApproach * (targetEquilDrag / 0.844) * aeroDragScale;
                const overspeed = !pitActive ? Math.max(0, excessFromTarget) : 0;
                const overspeedAeroDrag = overspeed > 0 ? overspeed * 4.2 : 0;
                const hardCapMs = pitActive
                  ? PIT_SPEED_LIMIT_MS
                  : Math.max(drsTopMs, nonDrsTopMs) + 3.5;
                const offTrackTractionLoss = Math.max(
                  0.06,
                  0.24 - tireCompound.offTrackBonus
                );
                // Taper dry slick compound delta out at high speed so Soft, Medium, and Hard share identical straight-line top speed
                const arcadeSlickParityBlend = !isWetTire
                  ? 1 - THREE.MathUtils.smoothstep(v, 28, 58)
                  : 1.0;
                const arcadeMediumBaseGrip = Math.max(
                  0.62,
                  (1.015 - wearGripLoss) * weatherProf.gripScale * effectiveAeroGrip
                );
                const arcadeDriveTireGrip = !isWetTire
                  ? THREE.MathUtils.lerp(
                      arcadeMediumBaseGrip,
                      effectiveTireGrip,
                      arcadeSlickParityBlend
                    )
                  : effectiveTireGrip;
                const tractionScale =
                  (1.0 - offTrackDepth * offTrackTractionLoss) *
                  (0.94 + (arcadeDriveTireGrip - 1.0) * 0.65);
                const slopeGravity = -9.81 * Math.sin(car.slopePitch) * 0.42;

                const steerDemand = Math.abs(car.smoothedSteerInput);
                const lowSpeedFraction =
                  1 - THREE.MathUtils.clamp((v - 8) / 44, 0, 1);

                if (inp.throttle) {
                  const exitTractionEnvelope =
                    1.0 -
                    Math.min(0.24, steerDemand * lowSpeedFraction * 0.24) *
                      (1.08 - effectiveTireGrip * 0.35);
                  const driveForce =
                    (23.6 *
                      torqueFactor *
                      tractionScale *
                      exitTractionEnvelope *
                      gearAccelScale *
                      fuelAccelScale *
                      Math.max(0.35, car.throttleLoad) -
                      0.091 * v) *
                    boostMultiplier;
                  const netAccel =
                    driveForce +
                    slopeGravity -
                    aeroDrag -
                    rollingResistance -
                    cornerInducedDrag -
                    highSpeedAeroTaper -
                    overspeedAeroDrag;
                  car.speed += netAccel * physDt;
                } else if (inp.brake) {
                  if (car.speed > 1.5) {
                    const brakeGrip =
                      (1.0 -
                        offTrackDepth *
                          Math.max(0.05, 0.22 - tireCompound.offTrackBonus)) *
                      (0.95 + (effectiveTireGrip - 1.0) * 0.55);
                    const steerBrakeBalance =
                      1.0 - Math.min(0.14, steerDemand * 0.14);
                    const brakeBase = 38.5 + 0.23 * v;
                    const brakeForce =
                      brakeBase *
                        brakeGrip *
                        steerBrakeBalance *
                        brakeForceScale *
                        weatherProf.brakeScale *
                        Math.max(0.45, car.brakeLoad) +
                      aeroDrag +
                      rollingResistance;
                    car.speed -= brakeForce * physDt;
                  } else {
                    car.speed = Math.max(-14, car.speed - 18 * physDt);
                  }
                } else {
                  const engineBraking = 4.0;
                  if (car.speed > 0) {
                    car.speed = Math.max(
                      0,
                      car.speed -
                        (aeroDrag +
                          rollingResistance +
                          engineBraking +
                          overspeedAeroDrag -
                          slopeGravity) *
                          physDt
                    );
                  } else {
                    car.speed = Math.min(0, car.speed + 6.5 * physDt);
                  }
                }
                if (pitActive && car.speed > PIT_SPEED_LIMIT_MS) {
                  car.speed = Math.max(PIT_SPEED_LIMIT_MS, car.speed - 44 * physDt);
                }
                if (phase === 'formation') {
                  if (car.speed > FORMATION_SPEED_LIMIT_MS) {
                    formationOverspeed = car.speed > FORMATION_SPEED_LIMIT_MS + 0.35;
                    car.speed = Math.max(FORMATION_SPEED_LIMIT_MS, car.speed - 28 * physDt);
                  } else {
                    formationOverspeed = false;
                  }
                }
                car.speed = THREE.MathUtils.clamp(car.speed, -14, hardCapMs);

                const inputSmoothRate =
                  steerMode === 'arrows'
                    ? returningToCenter
                      ? 24.0
                      : 15.5
                    : steerMode === 'wheel'
                      ? returningToCenter
                        ? 27.0
                        : 24.0
                      : 46.0;
                car.smoothedSteerInput = THREE.MathUtils.damp(
                  car.smoothedSteerInput,
                  rawSteerTarget,
                  inputSmoothRate,
                  dt
                );
                if (rawSteerTarget === 0 && Math.abs(car.smoothedSteerInput) < 0.004) {
                  car.smoothedSteerInput = 0;
                }

                const curveExp = steerMode === 'tilt' ? 1.16 : 1.24;
                const curvedInput =
                  Math.sign(car.smoothedSteerInput) *
                  Math.pow(Math.abs(car.smoothedSteerInput), curveExp);

                const maxSteerAngleRad =
                  0.47 *
                  (1 - (0.52 - 0.03 * drySlickFactor) * Math.pow(speedRatio, 1.18)) *
                  (1 + (tireAgilityScale - 1) * 0.65);
                const targetSteer = -curvedInput * maxSteerAngleRad;

                const reversingDir =
                  targetSteer !== 0 &&
                  car.steerAngle !== 0 &&
                  Math.sign(targetSteer) !== Math.sign(car.steerAngle);
                const steerDamp =
                  (returningToCenter
                    ? 26.0
                    : steerMode === 'tilt'
                      ? 26.0
                      : 19.5) *
                  tireAgilityScale *
                  (1 + drySlickFactor * (reversingDir ? 0.28 : 0.12));
                car.steerAngle = THREE.MathUtils.damp(
                  car.steerAngle,
                  targetSteer,
                  steerDamp,
                  dt
                );
                if (rawSteerTarget === 0 && Math.abs(car.steerAngle) < 0.00025) {
                  car.steerAngle = 0;
                }

                const speedFactor = Math.min(1, Math.abs(car.speed) / 7.0);
                const highSpeedAuthority =
                  1.0 -
                  Math.min(
                    0.20 - 0.05 * drySlickFactor,
                    Math.pow(speedRatio, 1.2) * (0.20 - 0.05 * drySlickFactor)
                  );
                const frontLoadBonus =
                  car.longG < -0.2
                    ? Math.min(0.11, -car.longG * 0.035) * brakeTurnScale
                    : 0;
                const surfaceGrip =
                  1.0 -
                  offTrackDepth *
                    Math.max(0.04, 0.18 - tireCompound.offTrackBonus);
                const turnSign = car.speed >= -0.1 ? 1 : -1;
                const dryFrontBite = 1 + 0.11 * drySlickFactor;
                const baseYawRate =
                  car.steerAngle *
                  3.24 *
                  dryFrontBite *
                  speedFactor *
                  highSpeedAuthority *
                  (1 + frontLoadBonus) *
                  surfaceGrip *
                  effectiveTireGrip *
                  weatherProf.steerScale *
                  turnSign;

                const bankTurnAlign =
                  proj.bankAngle !== 0
                    ? THREE.MathUtils.clamp(
                        (-car.steerAngle * proj.bankAngle) / (0.14 * 0.28),
                        0,
                        1
                      )
                    : 0;
                const bankGripBonus =
                  bankTurnAlign * Math.abs(proj.bankAngle) * 3.4;
                const availableLatG =
                  (2.35 + 1.95 * downforceSq) *
                    (1 + 0.16 * drySlickFactor) *
                    surfaceGrip *
                    effectiveTireGrip +
                  bankGripBonus;
                const demandLatG = Math.abs(car.speed * baseYawRate) / 9.81;
                const limitExcess = THREE.MathUtils.clamp(
                  (demandLatG / Math.max(1.2, availableLatG) - 0.78) / 0.48,
                  0,
                  1.35
                );
                const satMax = 0.18 - 0.07 * drySlickFactor;
                const satSlope = 0.14 - 0.055 * drySlickFactor;
                const limitSaturation =
                  1.0 - Math.min(satMax, limitExcess * satSlope);

                const yawRate = baseYawRate * limitSaturation;
                car.simSlipYawRate = 0;
                car.simActiveYawRate = yawRate;
                car.simPrevSteer = car.steerAngle;

                const wetSlipBoost =
                  trackWetness > 0.05
                    ? 1 + trackWetness * (isWetTire ? 0.12 : 0.45)
                    : 1;
                const slipCoeff =
                  0.048 *
                  (1 - 0.28 * drySlickFactor) *
                  Math.pow(limitExcess, 1.35) *
                  wetSlipBoost;
                const exitCalm =
                  inp.throttle && Math.abs(car.speed) < 46 ? 0.84 : 1.0;
                const cornerLoadSlip =
                  yawRate *
                  Math.min(26, Math.abs(car.speed) * 0.24) *
                  slipCoeff *
                  exitCalm *
                  (1 - bankTurnAlign * 0.45);
                const brakeStabilize = inp.brake ? 1.18 : 1.0;
                const baseLatDamp = THREE.MathUtils.lerp(
                  19.0 + 6.5 * downforceSq,
                  11.5 + tireCompound.offTrackBonus * 14,
                  offTrackDepth
                );
                const latGripDamp =
                  baseLatDamp *
                  (1 + 0.22 * drySlickFactor) *
                  effectiveTireGrip *
                  brakeStabilize;
                car.latSpeed += cornerLoadSlip * 14.0 * physDt;
                car.latSpeed *= Math.exp(-latGripDamp * physDt);
                car.latSpeed = THREE.MathUtils.clamp(car.latSpeed, -8.5, 8.5);

                car.pushVx *= Math.exp(-10.5 * physDt);
                car.pushVz *= Math.exp(-10.5 * physDt);
                car.yawKnock *= Math.exp(-13.5 * physDt);

                car.yaw += (yawRate + car.yawKnock) * physDt;

                _forward.set(-Math.sin(car.yaw), 0, -Math.cos(car.yaw));
                _right.set(Math.cos(car.yaw), 0, -Math.sin(car.yaw));
                car.pos.addScaledVector(_forward, car.speed * physDt);
                car.pos.addScaledVector(_right, car.latSpeed * physDt);
                car.pos.x += car.pushVx * physDt;
                car.pos.z += car.pushVz * physDt;
              }

              // Angle-aware barrier deflection (respects open Pit Entry / Pit Lane / Pit Exit & dividing Pit Wall)
              const postProj = activeTrack.projectPointInto(car.pos, car.sampleIndex, _postProjOut);
              car.sampleIndex = postProj.sampleIndex;
              const pPost = postProj.t > 0.5 ? postProj.t - 1 : postProj.t;
              updateCarPitTunnelState(car, pPost, postProj.lateralOffset);
              const bounds = activeTrack.getLateralBoundsInto(
                postProj.t,
                postProj.lateralOffset,
                true,
                _boundsOut,
                car.inPitTunnel
              );
              let finalPlayerLat = postProj.lateralOffset;
              if (isFlyingStartSteerLocked) {
                car.pos.x = postProj.closestPoint.x;
                car.pos.z = postProj.closestPoint.z;
                car.yaw = Math.atan2(-postProj.tangent.x, -postProj.tangent.z);
                car.steerAngle = 0;
                car.smoothedSteerInput = 0;
                car.latSpeed = 0;
                car.pushVx = 0;
                car.pushVz = 0;
                car.yawKnock = 0;
                car.simSlipYawRate = 0;
                car.simActiveYawRate = 0;
                car.simPrevSteer = 0;
                finalPlayerLat = 0;
              } else if (postProj.lateralOffset < bounds.minLat || postProj.lateralOffset > bounds.maxLat) {
                const hitRight = postProj.lateralOffset > bounds.maxLat;
                const wallOutSign = hitRight ? 1 : -1;
                const clampedLat = THREE.MathUtils.clamp(
                  postProj.lateralOffset,
                  bounds.minLat,
                  bounds.maxLat
                );
                const corrLat = clampedLat - postProj.lateralOffset;
                const corrHoriz = postProj.bankAngle !== 0 ? corrLat * Math.cos(postProj.bankAngle) : corrLat;
                finalPlayerLat = clampedLat;
                car.pos.x += postProj.right.x * corrHoriz;
                car.pos.z += postProj.right.z * corrHoriz;

                const rDotRight =
                  Math.cos(car.yaw) * postProj.right.x + -Math.sin(car.yaw) * postProj.right.z;
                if (car.latSpeed * rDotRight * wallOutSign > 0) {
                  car.latSpeed = 0;
                }
                const pushOut = car.pushVx * postProj.right.x + car.pushVz * postProj.right.z;
                if (pushOut * wallOutSign > 0) {
                  car.pushVx -= postProj.right.x * pushOut;
                  car.pushVz -= postProj.right.z * pushOut;
                }
                if (car.yawKnock * wallOutSign < 0) {
                  car.yawKnock = 0;
                }
                if (isSimMode) {
                  car.simSlipYawRate = 0;
                  car.simActiveYawRate *= 0.4;
                }

                const fDotRight =
                  -Math.sin(car.yaw) * postProj.right.x + -Math.cos(car.yaw) * postProj.right.z;
                if (fDotRight * wallOutSign > 0.015) {
                  const trackYaw = Math.atan2(-postProj.tangent.x, -postProj.tangent.z);
                  let diff = trackYaw - car.yaw;
                  while (diff > Math.PI) diff -= Math.PI * 2;
                  while (diff < -Math.PI) diff += Math.PI * 2;
                  const impactRatio = Math.min(1, Math.abs(Math.sin(diff)));
                  car.speed *= 1 - impactRatio * 0.28;
                  car.yaw += diff * 0.48;
                }
              }
              carNeedContainment[i] = false;
              carCachedT[i] = postProj.t;
              carCachedLat[i] = finalPlayerLat;
              carCachedGroundY[i] = getCarGroundY(car, postProj.t, postProj.groundY);
              carFx[i] = -Math.sin(car.yaw);
              carFz[i] = -Math.cos(car.yaw);
              carPitBusy[i] = 0;
              playerLatestT = postProj.t;
              playerLatestLat = finalPlayerLat;

              if (phase === 'formation') {
                car.drsActive = false;
                car.tireWear = 0;
                const ft = postProj.t;
                if (formationCheckpoint === 0 && ft >= s1Gate[0] && ft <= s1Gate[1]) {
                  formationCheckpoint = 1;
                } else if (formationCheckpoint === 1 && ft >= s2Gate[0] && ft <= s2Gate[1]) {
                  formationCheckpoint = 2;
                } else if (formationCheckpoint === 2 && ft >= s3Gate[0] && ft <= s3Gate[1]) {
                  formationCheckpoint = 3;
                }
                const approaching = formationCheckpoint === 3 && (ft >= 0.85 || ft <= 0.06);
                formationApproachingBox = approaching;
                const speedNorm = THREE.MathUtils.clamp(
                  Math.abs(car.speed) / FORMATION_SPEED_LIMIT_MS,
                  0,
                  1
                );
                const heatDelta =
                  car.speed > 4
                    ? (0.0085 * speedNorm +
                        0.032 * Math.abs(car.smoothedSteerInput) +
                        (inp.brake && car.speed > 9 ? 0.038 : 0)) *
                      dt
                    : -0.005 * dt;
                formationTireTemp = THREE.MathUtils.clamp(formationTireTemp + heatDelta, 0.2, 1.0);
                if (approaching) {
                  const dxBox = car.pos.x - playerGridSlot.x;
                  const dzBox = car.pos.z - playerGridSlot.z;
                  const alongErr = dxBox * playerGridSlot.fx + dzBox * playerGridSlot.fz;
                  const latErr = dxBox * playerGridSlot.rx + dzBox * playerGridSlot.rz;
                  const insideBox = Math.abs(alongErr) <= 5.4 && Math.abs(latErr) <= 2.75;
                  formationInBox = insideBox;
                  if (insideBox && Math.abs(car.speed) <= 4.2) {
                    formationInBoxHoldTimer += dt;
                    if (formationInBoxHoldTimer >= 0.55) {
                      inputRef.current.throttle = false;
                      inputRef.current.brake = false;
                      inputRef.current.drsRequested = false;
                      inputRef.current.steerTarget = 0;
                      placeCarsOnGrid(false, true);
                      continue;
                    }
                  } else {
                    formationInBoxHoldTimer = Math.max(0, formationInBoxHoldTimer - dt * 2);
                  }
                  if (alongErr > 22 && ft > 0.02 && ft < 0.25) {
                    inputRef.current.throttle = false;
                    inputRef.current.brake = false;
                    inputRef.current.drsRequested = false;
                    inputRef.current.steerTarget = 0;
                    placeCarsOnGrid(false, true);
                    continue;
                  }
                } else {
                  formationInBox = false;
                  formationInBoxHoldTimer = 0;
                }
              } else {
                updateLapProgress(car, postProj.t);
                if (car.finished && !raceFinished && phase === 'racing') {
                  raceFinished = true;
                  playerFinishCoastTimer = 0;
                  car.drsActive = false;
                  // Release manual controls so the car glides smoothly past the checkered line
                  inputRef.current.throttle = false;
                  inputRef.current.brake = false;
                  inputRef.current.drsRequested = false;
                  inputRef.current.steerTarget = 0;
                }
              }

              // Engine audio (passes throttle, gear, brake, and normalized speed for V6 + MGU-K + Turbo layers)
              const kph = Math.abs(car.speed) * 3.6;
              const { gear, rpm: rawRpm } = getGearAndRpm(
                kph / gearRatioScale,
                playerGear,
                inp.throttle
              );
              playerGear = gear;
              const rpm = THREE.MathUtils.clamp(
                rawRpm + getTopGearRpmBreath(gear, inp.throttle && !pitActive, raceElapsedMs),
                4800,
                12700
              );
              raceAudio.updateEngine(rpm, inp.throttle ? 1 : 0, true, gear, inp.brake, Math.min(1, kph / 340));
              }
            } else {
              // AI Racer Logic (uses pre-cached sample/T/lat from previous frame end — zero redundant projection)
              const curSample = activeTrack.samples[car.sampleIndex];
              const preT = carCachedT[i];
              const preLat = carCachedLat[i];
              const preGroundY = carCachedGroundY[i];
              const pCur = preT > 0.5 ? preT - 1 : preT;
              const totalRaceLaps = totalLapsRef.current;

              // Evaluate AI pit strategy (10+ lap races OR dynamic weather switches dry <-> rain)
              if (!car.isPlayer && phase === 'racing' && !car.finished) {
                const onSlicks =
                  car.tireCompound === 'soft' ||
                  car.tireCompound === 'medium' ||
                  car.tireCompound === 'hard';
                const trackNeedsWet =
                  trackWetness > 0.24 || (rainIntensity > 0.24 && targetRainIntensity > 0.30);
                const heavyWetNow = trackWetness > 0.52 || rainIntensity > 0.55;
                const trackIsDry = trackWetness < 0.26 && rainIntensity < 0.08 && targetRainIntensity < 0.1;

                if (car.aiPitState === 'none') {
                  if (onSlicks && trackNeedsWet && car.lap < totalRaceLaps) {
                    if (car.aiWeatherReactLap === null) {
                      const canMakeThisLap = preT < 0.86;
                      const minLap = canMakeThisLap ? car.lap : car.lap + 1;
                      const maxStagger = heavyWetNow
                        ? 0
                        : totalRaceLaps - car.lap >= 4
                          ? 1
                          : 0;
                      let mateReactLap: number | null = null;
                      for (let k = 0; k < racers.length; k++) {
                        const other = racers[k];
                        if (other !== car && !other.isPlayer && other.teamIndex === car.teamIndex) {
                          mateReactLap = other.aiWeatherReactLap;
                          break;
                        }
                      }
                      const rawOffset = Math.floor(Math.random() * (maxStagger + 1));
                      let targetLap = Math.min(totalRaceLaps - 1, minLap + rawOffset);
                      if (mateReactLap !== null && mateReactLap === targetLap && totalRaceLaps - 1 > minLap) {
                        targetLap = targetLap < totalRaceLaps - 1 ? targetLap + 1 : targetLap - 1;
                      }
                      car.aiWeatherReactLap = targetLap;
                    }
                    if (car.lap >= car.aiWeatherReactLap) {
                      car.aiPitPending = true;
                      car.aiPitTargetCompound =
                        trackWetness > 0.64 || rainIntensity > 0.65 || targetRainIntensity > 0.72
                          ? 'wet'
                          : 'intermediate';
                    }
                  } else if (!onSlicks && trackIsDry && car.lap < totalRaceLaps) {
                    if (car.aiWeatherReactLap === null) {
                      const canMakeThisLap = preT < 0.845;
                      const minLap = canMakeThisLap ? car.lap : car.lap + 1;
                      const maxStagger = totalRaceLaps - car.lap >= 4 ? 2 : 1;
                      let mateReactLap: number | null = null;
                      for (let k = 0; k < racers.length; k++) {
                        const other = racers[k];
                        if (other !== car && !other.isPlayer && other.teamIndex === car.teamIndex) {
                          mateReactLap = other.aiWeatherReactLap;
                          break;
                        }
                      }
                      const rawOffset = Math.floor(Math.random() * (maxStagger + 1));
                      let targetLap = Math.min(totalRaceLaps - 1, minLap + rawOffset);
                      if (mateReactLap !== null && mateReactLap === targetLap && totalRaceLaps - 1 > minLap) {
                        targetLap = targetLap < totalRaceLaps - 1 ? targetLap + 1 : targetLap - 1;
                      }
                      car.aiWeatherReactLap = targetLap;
                    }
                    if (car.lap >= car.aiWeatherReactLap) {
                      const remLaps = totalRaceLaps - car.lap;
                      car.aiPitPending = true;
                      car.aiPitTargetCompound =
                        remLaps <= 5 ? 'soft' : remLaps <= 12 ? 'medium' : 'hard';
                    }
                  } else {
                    if (
                      car.aiPitPending &&
                      !car.aiHasDonePlannedStop &&
                      (car.aiPlannedPitLap === null || car.lap < car.aiPlannedPitLap)
                    ) {
                      car.aiPitPending = false;
                    }
                    car.aiWeatherReactLap = null;

                    const wearTriggeredStop =
                      onSlicks &&
                      !car.aiHasDonePlannedStop &&
                      car.aiPlannedPitLap !== null &&
                      car.tireWear >= 0.72 &&
                      car.lap < totalRaceLaps;
                    const plannedTriggeredStop =
                      !car.aiHasDonePlannedStop &&
                      car.aiPlannedPitLap !== null &&
                      car.lap >= car.aiPlannedPitLap &&
                      car.lap < totalRaceLaps;
                    if (plannedTriggeredStop || wearTriggeredStop) {
                      const remLaps = totalRaceLaps - car.lap;
                      car.aiPitPending = true;
                      if (trackNeedsWet) {
                        car.aiPitTargetCompound =
                          trackWetness > 0.64 || rainIntensity > 0.65 ? 'wet' : 'intermediate';
                      } else if (car.tireCompound === 'soft') {
                        car.aiPitTargetCompound = remLaps >= 7 ? 'hard' : 'medium';
                      } else if (car.tireCompound === 'medium') {
                        car.aiPitTargetCompound = remLaps <= 4 ? 'soft' : 'hard';
                      } else {
                        car.aiPitTargetCompound = remLaps <= 5 ? 'soft' : 'medium';
                      }
                    }
                  }

                  // Check clean left-side pit entry window & anti-congestion cap (never bunch up or double-stack)
                  if (car.aiPitPending && pCur >= -0.122 && pCur <= -0.088 && car.lap < totalRaceLaps) {
                    let activePitCars = 0;
                    let mateBusy =
                      (pitState === 'limiter' || pitState === 'servicing') &&
                      car.teamIndex === selectedTeamIdxRef.current;
                    for (let k = 0; k < racers.length; k++) {
                      const other = racers[k];
                      if (other === car || other.isPlayer) continue;
                      if (other.aiPitState !== 'none') {
                        activePitCars++;
                        if (other.teamIndex === car.teamIndex) {
                          mateBusy = true;
                        }
                      }
                    }
                    const maxPitConcurrency = trackNeedsWet ? 6 : 4;
                    if (!mateBusy && activePitCars < maxPitConcurrency) {
                      car.aiPitState = 'entering';
                      car.aiPitPending = false;
                    }
                  }
                }
              }

              // Execute AI Pit Stop Lane / Box / Exit State Machine
              if (!car.isPlayer && car.aiPitState !== 'none') {
                car.drsActive = false;
                const targetBox =
                  activeTrack.pitBoxes[car.teamIndex] || activeTrack.pitBoxes[0];

                if (car.aiPitState === 'servicing') {
                  car.speed = 0;
                  car.pushVx = 0;
                  car.pushVz = 0;
                  car.steerAngle = 0;
                  const trackYaw = Math.atan2(-curSample.tangent.x, -curSample.tangent.z);
                  let diff = trackYaw - car.yaw;
                  while (diff > Math.PI) diff -= Math.PI * 2;
                  while (diff < -Math.PI) diff += Math.PI * 2;
                  car.yaw += diff * Math.min(1, dt * 8);
                  if (targetBox) {
                    car.pos.set(
                      THREE.MathUtils.damp(car.pos.x, targetBox.x, 7.5, dt),
                      preGroundY,
                      THREE.MathUtils.damp(car.pos.z, targetBox.z, 7.5, dt)
                    );
                  }
                  car.aiPitTimerSec -= dt;
                  if (car.aiPitTimerSec <= 0) {
                    car.tireCompound = car.aiPitTargetCompound;
                    car.tireWear = 0;
                    car.rig.setTireCompound(car.tireCompound);
                    car.aiHasDonePlannedStop = true;
                    car.aiWeatherReactLap = null;
                    car.aiPitPending = false;
                    car.aiPitState = 'exiting';
                  }
                  const postPitProj = activeTrack.projectPointInto(car.pos, car.sampleIndex, _postProjOut);
                  car.sampleIndex = postPitProj.sampleIndex;
                  car.inPitTunnel = false;
                  carCachedT[i] = postPitProj.t;
                  carCachedLat[i] = postPitProj.lateralOffset;
                  carCachedGroundY[i] = postPitProj.groundY;
                  carFx[i] = -Math.sin(car.yaw);
                  carFz[i] = -Math.cos(car.yaw);
                  carPitBusy[i] = car.aiPitState === 'servicing' ? 1 : 0;
                  carNeedContainment[i] = false;
                  updateLapProgress(car, postPitProj.t);
                } else {
                  let pitTargetSpeed = PIT_SPEED_LIMIT_MS * 0.96;
                  if (car.aiPitState === 'entering') {
                    const entryFlare = THREE.MathUtils.smoothstep(pCur, -0.092, -0.056);
                    const pitEntryTrackLat = Math.min(6.2, activeTrack.halfWidth - 2.0);
                    car.targetLaneOffset = THREE.MathUtils.lerp(pitSide * pitEntryTrackLat, pitSide * 17.4, entryFlare);
                    const slowBlend = THREE.MathUtils.smoothstep(pCur, -0.100, activeTrack.pitLimiterStartP);
                    pitTargetSpeed = THREE.MathUtils.lerp(50, PIT_SPEED_LIMIT_MS * 0.95, slowBlend);
                    if (pCur >= activeTrack.pitLimiterStartP) {
                      car.aiPitState = 'lane';
                    }
                  } else if (car.aiPitState === 'lane') {
                    const boxP = targetBox ? targetBox.p : 0;
                    if (pCur < boxP - 0.008) {
                      car.targetLaneOffset = pitSide * 17.4;
                      pitTargetSpeed = PIT_SPEED_LIMIT_MS * 0.96;
                    } else {
                      car.targetLaneOffset = pitSide * 22.85;
                      const distToBox = targetBox
                        ? Math.hypot(car.pos.x - targetBox.x, car.pos.z - targetBox.z)
                        : 10;
                      pitTargetSpeed = THREE.MathUtils.clamp(distToBox * 1.1, 4.5, 16.0);
                      if ((targetBox && distToBox <= 2.3) || pCur >= boxP + 0.001) {
                        car.aiPitState = 'servicing';
                        car.aiPitTimerSec = 2.4 + Math.random() * 0.55;
                        car.speed = 0;
                      }
                    }
                  } else if (car.aiPitState === 'exiting') {
                    const pitMergeTrackLat = Math.min(5.0, activeTrack.halfWidth - 2.6);
                    if (activeTrack.hasPitExitTunnel) {
                      if (pCur >= -0.056 && pCur <= 0.087) {
                        car.targetLaneOffset = getAbuDhabiExitLane(pCur);
                        pitTargetSpeed =
                          pCur < activeTrack.pitLimiterEndP
                            ? PIT_SPEED_LIMIT_MS * 0.96
                            : 56;
                      } else if (pCur > 0.087 && pCur <= 0.106) {
                        car.targetLaneOffset = getAbuDhabiExitLane(pCur);
                        if (pCur < activeTrack.pitLimiterEndP) {
                          pitTargetSpeed = PIT_SPEED_LIMIT_MS * 0.96;
                        } else {
                          const mergeU = THREE.MathUtils.smoothstep(
                            pCur,
                            activeTrack.pitLimiterEndP,
                            0.106
                          );
                          pitTargetSpeed = THREE.MathUtils.lerp(
                            PIT_SPEED_LIMIT_MS * 0.96,
                            76,
                            mergeU
                          );
                        }
                      } else {
                        car.aiPitState = 'none';
                        car.targetLaneOffset = -Math.min(4.2, activeTrack.halfWidth - 3.2);
                        pitTargetSpeed = 76;
                      }
                    } else if (pCur >= -0.056 && pCur <= 0.040) {
                      car.targetLaneOffset = pitSide * 17.4;
                      pitTargetSpeed =
                        pCur < activeTrack.pitLimiterEndP
                          ? PIT_SPEED_LIMIT_MS * 0.96
                          : 56;
                    } else if (pCur > 0.040 && pCur <= 0.078) {
                      const mergeBlend = THREE.MathUtils.smoothstep(pCur, 0.040, 0.078);
                      car.targetLaneOffset = THREE.MathUtils.lerp(pitSide * 17.4, pitSide * pitMergeTrackLat, mergeBlend);
                      pitTargetSpeed = THREE.MathUtils.lerp(56, 76, mergeBlend);
                    } else {
                      car.aiPitState = 'none';
                      car.targetLaneOffset = pitSide * Math.min(4.2, activeTrack.halfWidth - 3.2);
                      pitTargetSpeed = 76;
                    }
                  }

                  const trackTightTunnel =
                    activeTrack.hasPitExitTunnel &&
                    car.aiPitState === 'exiting' &&
                    pCur > 0.040 &&
                    pCur <= 0.088;
                  car.laneOffset = trackTightTunnel
                    ? car.targetLaneOffset
                    : THREE.MathUtils.damp(car.laneOffset, car.targetLaneOffset, 7.2, physDt);
                  if (car.speed < pitTargetSpeed) {
                    car.speed = Math.min(pitTargetSpeed, car.speed + 18 * physDt);
                  } else {
                    car.speed = Math.max(pitTargetSpeed, car.speed - 38 * physDt);
                  }

                  const lookSteps = 2;
                  const lookSample = activeTrack.samples[(car.sampleIndex + lookSteps) % totalSamples];
                  const lookP = lookSample.t > 0.5 ? lookSample.t - 1 : lookSample.t;
                  const lookLane =
                    activeTrack.hasPitExitTunnel &&
                    car.aiPitState === 'exiting' &&
                    pCur > 0.040 &&
                    pCur <= 0.106
                      ? getAbuDhabiExitLane(lookP)
                      : car.laneOffset;
                  const targetX = lookSample.point.x + lookSample.right.x * lookLane;
                  const targetZ = lookSample.point.z + lookSample.right.z * lookLane;
                  const desiredYaw = Math.atan2(-(targetX - car.pos.x), -(targetZ - car.pos.z));
                  let yawDiff = desiredYaw - car.yaw;
                  while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
                  while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
                  car.steerAngle = THREE.MathUtils.clamp(yawDiff * 0.65, -0.35, 0.35);
                  car.yaw += yawDiff * Math.min(1, physDt * (trackTightTunnel ? 15.0 : 10.5));

                  _forward.set(-Math.sin(car.yaw), 0, -Math.cos(car.yaw));
                  car.pos.addScaledVector(_forward, car.speed * physDt);

                  const proj = activeTrack.projectPointInto(car.pos, car.sampleIndex, _postProjOut);
                  car.sampleIndex = proj.sampleIndex;
                  const pProj = proj.t > 0.5 ? proj.t - 1 : proj.t;
                  updateCarPitTunnelState(car, pProj, proj.lateralOffset);
                  carCachedT[i] = proj.t;
                  carCachedLat[i] = proj.lateralOffset;
                  carCachedGroundY[i] = getCarGroundY(car, proj.t, proj.groundY);
                  carFx[i] = -Math.sin(car.yaw);
                  carFz[i] = -Math.cos(car.yaw);
                  carPitBusy[i] =
                    car.aiPitState === 'lane' ||
                    car.aiPitState === 'servicing' ||
                    (car.aiPitState === 'entering' && pProj >= -0.068) ||
                    (car.aiPitState === 'exiting' &&
                      (activeTrack.hasPitExitTunnel ? pProj <= 0.090 : pProj <= 0.044))
                      ? 1
                      : 0;
                  carNeedContainment[i] = true;
                  updateLapProgress(car, proj.t);
                }
              } else if (phase === 'formation' && !car.isPlayer && car.formationDone) {
                car.pos.x = car.gridX;
                car.pos.z = car.gridZ;
                car.yaw = car.gridYaw;
                car.speed = 0;
                car.prevSpeed = 0;
                car.steerAngle = 0;
                car.longG = 0;
                car.latG = 0;
                car.latSpeed = 0;
                car.pushVx = 0;
                car.pushVz = 0;
                car.yawKnock = 0;
                car.laneOffset = car.gridLane;
                car.targetLaneOffset = car.gridLane;
                car.drsActive = false;
                car.tireWear = 0;
                carCachedT[i] = car.gridT;
                carCachedLat[i] = car.gridLane;
                carCachedGroundY[i] = getCarGroundY(
                  car,
                  car.gridT,
                  activeTrack.samples[car.sampleIndex].point.y
                );
                carFx[i] = car.gridFx;
                carFz[i] = car.gridFz;
                carPitBusy[i] = 0;
                carNeedContainment[i] = false;
              } else {
              const aiDiff: AiDifficulty = !car.isPlayer ? activeAiDifficulty : 'medium';
              const aiProfile = getAiCalibratedProfile(aiDiff, isSimMode);
              const localCurv = localCurvShort[car.sampleIndex];

              // Speed & curvature-adaptive lookahead keeps apex tracking tight in slow hairpins and steady at 300+ km/h
              const lookMeters =
                localCurv > 1.35 || car.speed < 25
                  ? 13.5
                  : localCurv > 0.85 || car.speed < 40
                    ? 19.5
                    : localCurv > 0.4
                      ? 28
                      : 42;
              const lookSteps = Math.max(2, Math.min(11, Math.round(lookMeters / Math.max(2.0, sampleArcM))));
              const lookSample = activeTrack.samples[(car.sampleIndex + lookSteps) % totalSamples];
              const laneLookSteps = Math.max(1, Math.round(lookSteps * (aiDiff === 'easy' ? 0.62 : 0.48)));
              const laneSampleIdx = (car.sampleIndex + laneLookSteps) % totalSamples;

              const aiTireComp = getTireCompound(car.tireCompound);
              // Progressive AI tire wear matching the player's distance/load/compound formula
              if (!car.isPlayer && phase === 'racing' && !car.finished) {
                const aiDistKm = (Math.max(0, car.speed) * physDt) / 1000;
                const aiIsBraking = car.longG < -0.55;
                const aiOffTrackDepth = THREE.MathUtils.clamp(
                  (Math.abs(preLat) - activeTrack.halfWidth) / 2.2,
                  0,
                  1
                );
                const aiLoadStress =
                  (1 +
                    Math.max(0, Math.abs(car.latG) - 1.35) * (isSimMode ? 0.34 : 0.28) +
                    (aiIsBraking ? (isSimMode ? 0.3 : 0.24) : 0) +
                    aiOffTrackDepth * (isSimMode ? 0.55 : 0.42)) *
                  (isSimMode ? 1.12 : 1.0);
                car.tireWear = THREE.MathUtils.clamp(
                  car.tireWear + aiDistKm * aiTireComp.wearPerKm * aiLoadStress,
                  0,
                  1
                );
              }
              const aiCliffExtra = car.tireWear > 0.70 ? (car.tireWear - 0.70) * 0.22 : 0;
              const aiWearGripLoss = car.tireWear * 0.12 + aiCliffExtra;
              const aiWornGripMult = aiTireComp.gripMultiplier - aiWearGripLoss;
              const aiWeatherProf = getWeatherGripProfile(
                car.tireCompound,
                trackWetness,
                _weatherProfileOut
              );
              const isAiWetTire =
                car.tireCompound === 'intermediate' || car.tireCompound === 'wet';
              const aiWetActivation = isAiWetTire
                ? 1.0
                : THREE.MathUtils.clamp((trackWetness - 0.02) / 0.12, 0, 1);
              const aiWetMismatch =
                !isAiWetTire && trackWetness > 0.08
                  ? THREE.MathUtils.clamp((trackWetness - 0.08) / 0.92, 0, 1)
                  : 0;
              const aiDrySlickFactor = !isAiWetTire
                ? Math.max(0, 1 - trackWetness * 1.8)
                : 0;

              let aiSimGrip = 1.0;
              let aiSimTraction = 1.0;
              let aiSimSlipResist = 1.0;
              let aiSimBrake = 1.0;
              if (isSimMode) {
                if (car.tireCompound === 'soft') {
                  aiSimGrip = 1.012;
                  aiSimTraction = 1.012;
                  aiSimSlipResist = 1.02;
                  aiSimBrake = 1.0;
                } else if (car.tireCompound === 'hard') {
                  aiSimGrip = 0.988;
                  aiSimTraction = 0.988;
                  aiSimSlipResist = 0.98;
                  aiSimBrake = 1.0;
                } else if (car.tireCompound === 'intermediate') {
                  if (aiWetActivation > 0) {
                    if (trackWetness < 0.16) {
                      aiSimGrip = 0.91;
                      aiSimTraction = 0.9;
                      aiSimSlipResist = 0.84;
                      aiSimBrake = 0.93;
                    } else if (trackWetness <= 0.68) {
                      aiSimGrip = 1.05;
                      aiSimTraction = 1.04;
                      aiSimSlipResist = 1.08;
                      aiSimBrake = 1.04;
                    } else {
                      aiSimGrip = 0.93;
                      aiSimTraction = 0.92;
                      aiSimSlipResist = 0.9;
                      aiSimBrake = 0.94;
                    }
                  }
                } else if (car.tireCompound === 'wet') {
                  if (aiWetActivation > 0) {
                    if (trackWetness < 0.22) {
                      aiSimGrip = 0.86;
                      aiSimTraction = 0.86;
                      aiSimSlipResist = 0.78;
                      aiSimBrake = 0.89;
                    } else {
                      aiSimGrip = 1.06;
                      aiSimTraction = 1.05;
                      aiSimSlipResist = 1.12;
                      aiSimBrake = 1.05;
                    }
                  }
                }
                if (aiWetMismatch > 0) {
                  aiSimGrip *= 1 - aiWetMismatch * 0.14;
                  aiSimTraction *= 1 - aiWetMismatch * 0.18;
                  aiSimSlipResist *= 1 - aiWetMismatch * 0.22;
                  aiSimBrake *= 1 - aiWetMismatch * 0.16;
                }
              }

              // Exact dry-slick compound & tire-wear parity with the player (Medium fresh = 1.0 neutral baseline, identical straight-line top speed)
              const aiDrySlickCompGrip = !isAiWetTire
                ? (aiWornGripMult / 1.015) * (isSimMode ? aiSimGrip : 1.0)
                : 1.0;
              const aiDrySlickCompCorner = !isAiWetTire
                ? Math.sqrt(THREE.MathUtils.clamp(aiDrySlickCompGrip, 0.78, 1.05))
                : 1.0;
              const aiSlickParityBlend = !isAiWetTire
                ? 1 - THREE.MathUtils.smoothstep(car.speed, 28, 58)
                : 1.0;
              const aiDrySlickCompTractionRaw = !isAiWetTire
                ? ((0.94 + (aiWornGripMult - 1.0) * 0.65) /
                    (0.94 + (1.015 - 1.0) * 0.65)) *
                  (isSimMode ? aiSimTraction : 1.0)
                : 1.0;
              const aiDrySlickCompTraction = THREE.MathUtils.lerp(
                1.0,
                THREE.MathUtils.clamp(aiDrySlickCompTractionRaw, 0.72, 1.04),
                aiSlickParityBlend
              );

              const aiEffectiveTireGrip = Math.max(
                isSimMode ? 0.54 : 0.62,
                aiWornGripMult * aiWeatherProf.gripScale * aiSimGrip
              );
              const dryBaselineLat = (isSimMode ? 1.06 : 1.16) * 1.015;
              const aiLatAvail =
                (1 + (isSimMode ? 0.06 : 0.16) * aiDrySlickFactor) * aiEffectiveTireGrip;
              const rawWetLatRatio = THREE.MathUtils.clamp(aiLatAvail / dryBaselineLat, 0.40, 0.98);
              const aiCornerLatRatio = THREE.MathUtils.lerp(1.0, rawWetLatRatio, aiWetActivation);
              const wetCornerSpeedFactor =
                aiWetActivation > 0
                  ? Math.sqrt(aiCornerLatRatio) *
                    (1 - aiWetMismatch * (isSimMode ? 0.11 : 0.06))
                  : aiDrySlickCompCorner;

              const aiDryWearBrakeMult = THREE.MathUtils.clamp(
                1.0 - aiWearGripLoss * 0.55,
                0.84,
                1.0
              );
              const rawAiBrakeMult =
                ((0.95 + (aiEffectiveTireGrip - 1.0) * 0.55) / 0.95825) *
                aiWeatherProf.brakeScale *
                aiSimBrake *
                (1 - aiWetMismatch * (isSimMode ? 0.22 : 0.08));
              const aiBrakeMult = THREE.MathUtils.lerp(
                aiDryWearBrakeMult,
                THREE.MathUtils.clamp(rawAiBrakeMult, 0.36, 0.985),
                aiWetActivation
              );

              const rawAiTractionMult =
                ((0.94 + (aiEffectiveTireGrip - 1.0) * 0.65) / 0.94975) *
                aiSimTraction *
                (1 - aiWetMismatch * (isSimMode ? 0.40 : 0.20));
              const aiTractionMult = THREE.MathUtils.lerp(
                aiDrySlickCompTraction,
                !isAiWetTire
                  ? THREE.MathUtils.lerp(
                      1 - aiWetMismatch * (isSimMode ? 0.40 : 0.20),
                      THREE.MathUtils.clamp(rawAiTractionMult, 0.36, 1.04),
                      aiSlickParityBlend
                    )
                  : THREE.MathUtils.clamp(rawAiTractionMult, 0.36, 0.985),
                aiWetActivation
              );

              const aiWeatherPace =
                aiWetActivation > 0
                  ? isAiWetTire
                    ? THREE.MathUtils.clamp(
                        0.985 -
                          aiTireComp.dragPenalty * 0.045 -
                          aiWeatherProf.dragAdd * 0.06 -
                          (1 - rawWetLatRatio) * 0.08,
                        0.86,
                        0.985
                      )
                    : THREE.MathUtils.clamp(
                        1.0 -
                          trackWetness * (isSimMode ? 0.18 : 0.13) -
                          Math.max(0, 1.015 - aiTireComp.gripMultiplier) * trackWetness * 0.45,
                        0.72,
                        1.0
                      )
                  : 1.0;

              const straightScale = aiProfile.straightScale;
              const effectivePace =
                aiDiff === 'hard'
                  ? THREE.MathUtils.lerp(car.paceFactor, 1.0, 0.72)
                  : aiDiff === 'medium'
                    ? THREE.MathUtils.lerp(car.paceFactor, 1.0, 0.62)
                    : THREE.MathUtils.lerp(car.paceFactor, 1.0, 0.54);

              const straightTarget = 85.8 * effectivePace * straightScale * aiWeatherPace;
              const envRatio = aiProfile.cornerRatios[car.sampleIndex];
              const activeEnvRatio = envRatio;
              const cornerDepth = Math.max(0, 1 - envRatio);
              const wetCornerBlend = THREE.MathUtils.smoothstep(cornerDepth, 0.01, 0.22);
              const wetCornerFactor = THREE.MathUtils.lerp(1.0, wetCornerSpeedFactor, wetCornerBlend);
              const simRedZoneMask = redZoneAndExit[car.sampleIndex];
              const simRedCornerScale = isSimMode ? 1 - 0.135 * simRedZoneMask : 1.0;
              let targetSpeed = Math.min(
                straightTarget,
                straightTarget * envRatio * wetCornerFactor * simRedCornerScale
              );

              // Occasional Medium margin of error OR real wet-slick slide/overshoot risk across all difficulties
              const wetSlickSlipRisk = !isAiWetTire && trackWetness > 0.20;
              if (!car.isPlayer && phase === 'racing' && !car.finished) {
                const zoneBucket = Math.floor(car.sampleIndex / 14);
                const triggerWetSlip =
                  wetSlickSlipRisk &&
                  (localCurv > 0.34 || activeEnvRatio < 0.80) &&
                  zoneBucket !== car.aiErrorZoneCheck;
                const triggerDryMediumErr =
                  !wetSlickSlipRisk &&
                  aiDiff === 'medium' &&
                  activeEnvRatio < 0.68 &&
                  zoneBucket !== car.aiErrorZoneCheck;

                if (triggerWetSlip || triggerDryMediumErr) {
                  car.aiErrorZoneCheck = zoneBucket;
                  const errProb = triggerWetSlip
                    ? THREE.MathUtils.clamp(
                        0.12 + (trackWetness - 0.20) * (isSimMode ? 0.38 : 0.26) + (car.speed > targetSpeed * 1.06 ? 0.22 : 0),
                        0.12,
                        0.52
                      )
                    : 0.045;
                  if (car.aiErrorTimer <= 0 && Math.random() < errProb) {
                    const turnDir = Math.sign(curSample.curvature || lookSample.curvature || 1);
                    if (triggerWetSlip) {
                      car.aiErrorTimer = 1.15 + Math.random() * 0.65;
                      car.aiErrorSpeedMult = 0.83 + Math.random() * 0.09;
                      car.aiErrorLaneDelta = -turnDir * (1.25 + Math.random() * 1.15);
                      car.yawKnock += turnDir * (0.24 + Math.random() * 0.26) * (0.6 + aiWetMismatch * 0.6);
                    } else {
                      car.aiErrorTimer = 0.72 + Math.random() * 0.32;
                      car.aiErrorSpeedMult = 0.965 + Math.random() * 0.020;
                      car.aiErrorLaneDelta = -turnDir * (0.55 + Math.random() * 0.42);
                    }
                  }
                } else if (activeEnvRatio > 0.86 && localCurv < 0.22) {
                  car.aiErrorZoneCheck = -1;
                }

                if (car.aiErrorTimer > 0) {
                  car.aiErrorTimer = Math.max(0, car.aiErrorTimer - dt);
                  if (car.aiErrorTimer === 0) {
                    car.aiErrorSpeedMult = 1;
                    car.aiErrorLaneDelta = 0;
                  }
                } else {
                  car.aiErrorSpeedMult = THREE.MathUtils.damp(car.aiErrorSpeedMult, 1, 5.0, dt);
                  car.aiErrorLaneDelta = THREE.MathUtils.damp(car.aiErrorLaneDelta, 0, 5.0, dt);
                }
              } else {
                car.aiErrorTimer = 0;
                car.aiErrorSpeedMult = 1;
                car.aiErrorLaneDelta = 0;
              }

              targetSpeed *= car.aiErrorSpeedMult;

              const speedRatioAi = THREE.MathUtils.clamp(car.speed / 88, 0, 1);
              const brakeDecel =
                (aiProfile.brakeBase + aiProfile.brakeSlope * speedRatioAi) * aiBrakeMult;

              // Wet-track, worn-tire, formation & Simulation red-zone early braking look-ahead
              if (aiBrakeMult < 0.96 || wetCornerSpeedFactor < 0.97 || isSimMode || phase === 'formation') {
                const isWetLook = aiBrakeMult < 0.96 || wetCornerSpeedFactor < 0.97;
                const isFormationLook = phase === 'formation';
                const safeLookBrake = isWetLook
                  ? Math.max(11.5, brakeDecel * 0.88)
                  : isFormationLook
                    ? Math.max(14.5, brakeDecel * 0.82)
                    : Math.max(14.0, brakeDecel * 0.84);
                const lookSamplesAhead = Math.min(44, Math.round(230 / Math.max(2.5, sampleArcM)));
                for (let k = 2; k <= lookSamplesAhead; k += 3) {
                  const fwdIdx = (car.sampleIndex + k) % totalSamples;
                  const fwdCornerRatio = aiProfile.cornerRatios[fwdIdx];
                  if (fwdCornerRatio >= 0.96) continue;
                  const fwdRedMask = redZoneAndExit[fwdIdx];
                  if (!isWetLook && !isFormationLook && fwdRedMask <= 0.05) continue;
                  const fwdBlend = THREE.MathUtils.smoothstep(1 - fwdCornerRatio, 0.01, 0.22);
                  const fwdWetScale = THREE.MathUtils.lerp(1.0, wetCornerSpeedFactor, fwdBlend);
                  const fwdSimRedScale = isSimMode ? 1 - 0.135 * fwdRedMask : 1.0;
                  const vAheadCorner =
                    straightTarget * fwdCornerRatio * fwdWetScale * fwdSimRedScale;
                  const distAhead = k * sampleArcM;
                  const vBrakeLimit = Math.sqrt(
                    vAheadCorner * vAheadCorner + 2 * safeLookBrake * distAhead
                  );
                  if (vBrakeLimit < targetSpeed) {
                    targetSpeed = vBrakeLimit;
                  }
                }
              }

              const trackIsDryForDrs = trackWetness <= 0.16 && rainIntensity <= 0.15;
              const aiDrsLapUnlocked = sessionTypeRef.current !== 'race' || car.lap >= 2;
              const canHoldAiDrs =
                curSample.drsZone > 0 &&
                !car.finished &&
                aiDrsLapUnlocked &&
                trackIsDryForDrs &&
                car.speed > 37.5;
              const canActivateAiDrs =
                canHoldAiDrs &&
                (sessionTypeRef.current !== 'race' ||
                  (car.drsDetectedZone === curSample.drsZone && car.drsDetectedEligible));
              if (canHoldAiDrs && (car.drsActive || canActivateAiDrs)) {
                car.drsActive = true;
                targetSpeed += 4.2;
              } else {
                car.drsActive = false;
              }
              if (car.finished) {
                targetSpeed = Math.max(12, car.speed - 14 * physDt);
              }
              const isAiFormation = phase === 'formation' && !car.isPlayer;
              let aiFormationAligning = false;
              let aiFormationParking = false;
              let aiTrackDistToSlot = 9999;
              if (isAiFormation) {
                car.drsActive = false;
                if (formationElapsedSec < car.gridRow * 0.14) {
                  targetSpeed = 0;
                } else {
                  // Keep crisp formation pace under the new limit while preserving corner safety
                  targetSpeed = Math.min(Math.max(targetSpeed, 14.0), FORMATION_AI_CRUISE_MS);
                  if (car.formationCheckpoint === 3) {
                    let tToSlot = car.gridT - preT;
                    if (tToSlot < -0.5) tToSlot += 1;
                    else if (tToSlot > 0.5) tToSlot -= 1;
                    aiTrackDistToSlot = tToSlot * activeTrack.totalLength;
                    const dxBox = car.pos.x - car.gridX;
                    const dzBox = car.pos.z - car.gridZ;
                    const alongErr = dxBox * car.gridFx + dzBox * car.gridFz;
                    aiFormationAligning = aiTrackDistToSlot <= 240 && aiTrackDistToSlot >= -20;
                    aiFormationParking = aiFormationAligning && aiTrackDistToSlot <= 40;
                    if (aiFormationAligning && aiTrackDistToSlot <= 72) {
                      const approachBrake = wetCornerSpeedFactor < 0.9 ? 11.5 : 15.5;
                      const vStop = Math.sqrt(
                        Math.max(0, 2 * approachBrake * Math.max(0, aiTrackDistToSlot))
                      );
                      const brakeTarget =
                        aiTrackDistToSlot <= 1.25
                          ? 0
                          : Math.max(3.2, Math.min(FORMATION_AI_CRUISE_MS, vStop));
                      targetSpeed = Math.min(targetSpeed, brakeTarget);
                    }
                    const reachedSlot =
                      aiFormationAligning &&
                      (aiTrackDistToSlot <= 1.35 ||
                        (alongErr >= -0.8 && Math.abs(aiTrackDistToSlot) < 12) ||
                        (aiTrackDistToSlot < -1.8 && Math.abs(aiTrackDistToSlot) < 22));
                    if (reachedSlot) {
                      car.pos.x = car.gridX;
                      car.pos.z = car.gridZ;
                      car.yaw = car.gridYaw;
                      car.laneOffset = car.gridLane;
                      car.targetLaneOffset = car.gridLane;
                      car.steerAngle = 0;
                      car.speed = 0;
                      car.prevSpeed = 0;
                      car.longG = 0;
                      car.latG = 0;
                      car.pushVx = 0;
                      car.pushVz = 0;
                      car.yawKnock = 0;
                      car.formationDone = true;
                      carCachedT[i] = car.gridT;
                      carCachedLat[i] = car.gridLane;
                      carCachedGroundY[i] = getCarGroundY(
                        car,
                        car.gridT,
                        activeTrack.samples[car.sampleIndex].point.y
                      );
                      carFx[i] = car.gridFx;
                      carFz[i] = car.gridFz;
                      carPitBusy[i] = 0;
                      carNeedContainment[i] = false;
                      car.rig.root.position.set(car.gridX, carCachedGroundY[i], car.gridZ);
                      car.rig.root.rotation.set(car.slopePitch, car.gridYaw, 0);
                      car.rig.setSteerAngle(0);
                      car.rig.setSuspensionAttitude(0, 0);
                      continue;
                    }
                  }
                }
              }

              const aiDefendClamp = activeTrack.halfWidth < 8.0 ? 3.5 : 4.6;
              const aiLaneMax = activeTrack.halfWidth < 8.0 ? 5.1 : 6.2;
              const safeLaneLimit = Math.min(
                activeTrack.halfWidth - 1.55,
                activeTrack.halfWidth < 8.0 ? 5.65 : 7.15
              );

              const redLineAssist = redZoneAndExit[car.sampleIndex];
              const redAheadIdx =
                (car.sampleIndex + Math.max(2, Math.round(28 / Math.max(2.0, sampleArcM)))) %
                totalSamples;
              const inCornerOrBrakeZone =
                redLineAssist > 0.18 || redZoneAndExit[redAheadIdx] > 0.22 || localCurv > 0.42;

              // Clean-launch stabilization window: hold assigned grid column straight off the line
              // before blending smoothly into racing-line tracking, overtaking, and defensive moves.
              let launchDistFromGridM = 999;
              if (phase === 'racing' && !isAiFormation && car.lap === 1 && !car.finished) {
                let gridDeltaT = preT - car.gridT;
                if (gridDeltaT > 0.8) gridDeltaT -= 1;
                else if (gridDeltaT < -0.2) gridDeltaT += 1;
                launchDistFromGridM = Math.max(0, gridDeltaT * activeTrack.totalLength);
              }
              const isLaunchWindow =
                phase === 'racing' &&
                !isAiFormation &&
                car.lap === 1 &&
                !car.finished &&
                (raceElapsedMs < 4600 || launchDistFromGridM < 90);
              const launchTimeRelease = isLaunchWindow
                ? THREE.MathUtils.smoothstep(raceElapsedMs, 2000, 4400)
                : 1.0;
              const launchDistRelease = isLaunchWindow
                ? THREE.MathUtils.smoothstep(launchDistFromGridM, 30, 88)
                : 1.0;
              const launchRelease = Math.min(launchTimeRelease, launchDistRelease);
              const launchHold = 1.0 - launchRelease;
              const prevTargetLane = car.targetLaneOffset;
              let desiredLaneOffset = prevTargetLane;

              let isDefendingPlayer = false;
              const playerPreT = carPreFrameT[playerRacerIndex];
              const playerPreLat = carPreFrameLat[playerRacerIndex];
              const playerPreSpd = carPreFrameSpeed[playerRacerIndex];
              if (
                aiDiff === 'hard' &&
                !car.isPlayer &&
                !car.finished &&
                phase === 'racing' &&
                localCurv < 0.65 &&
                launchRelease > 0.72
              ) {
                let gapAheadT = preT - playerPreT;
                if (gapAheadT < 0) gapAheadT += 1;
                const gapMeters = gapAheadT * activeTrack.totalLength;
                if (gapMeters > 8.5 && gapMeters < 24.0 && car.speed >= playerPreSpd - 1.5) {
                  desiredLaneOffset = THREE.MathUtils.clamp(playerPreLat * 0.75, -aiDefendClamp, aiDefendClamp);
                  isDefendingPlayer = true;
                }
              }

              // Recover immediately onto asphalt if pushed wide near curbs or walls
              const needsEdgeRecovery = Math.abs(preLat) > activeTrack.halfWidth - 0.8;
              if (needsEdgeRecovery) {
                desiredLaneOffset = -Math.sign(preLat) * 2.4;
              } else if (isAiFormation) {
                // Hold assigned staggered grid column throughout formation and lock exact gridLane in S3
                const formationCruiseLane =
                  Math.sign(car.gridLane) *
                  Math.min(Math.abs(car.gridLane), Math.max(2.2, activeTrack.halfWidth - 2.2));
                desiredLaneOffset = aiFormationAligning ? car.gridLane : formationCruiseLane;
              }

              // Proactive multi-threat forward detection, independent longitudinal braking & agile lateral evasion
              let trafficShifted = false;
              let isLaunchStallPass = false;
              let launchCriticalClose = false;
              let evadeUrgency = 0;
              let emergencyBrakeScale = 1.0;
              const cornerTargetSpeed = targetSpeed;

              let threatIdx = -1;
              let threatAheadM = 999;
              let threatBumperGap = 999;
              let threatLat = 0;
              let threatClosing = 0;
              let threatUrgencyScore = 1e9;

              let sideBlockLeftLat = -999;
              let sideBlockRightLat = 999;

              const baseCorridorW = inCornerOrBrakeZone ? 3.1 : 2.8;
              const sideGuardDist = launchHold > 0.25 ? 2.45 : 3.75;
              const trackLen = activeTrack.totalLength;

              const aiBaseBucket = preHashBucket[i];
              for (let bOff = -1; bOff <= 2; bOff++) {
                const bk = (aiBaseBucket + bOff + TRACK_HASH_BUCKETS) % TRACK_HASH_BUCKETS;
                for (let j = preHashHead[bk]; j !== -1; j = preHashNext[j]) {
                  if (j === i || carPrePitBusy[j] || racers[j].inPitTunnel) continue;
                  const other = racers[j];
                  if (other.aiPitState === 'servicing' || (!other.isPlayer && other.finished)) continue;

                  let tDelta = carPreFrameT[j] - preT;
                  if (tDelta < -0.5) tDelta += 1;
                  else if (tDelta > 0.5) tDelta -= 1;
                  const trackAheadM = tDelta * trackLen;

                if (trackAheadM < -5.8 || trackAheadM > 92.0) continue;

                const otherLat = carPreFrameLat[j];
                const otherSpeed = carPreFrameSpeed[j];

                // Side-by-side spatial guard: keep clear lateral room when running alongside another car
                if (trackAheadM <= 1.2) {
                  if (trackAheadM >= -5.2) {
                    const sideLatDiff = otherLat - preLat;
                    if (sideLatDiff < 0 && sideLatDiff > -sideGuardDist && otherLat > sideBlockLeftLat) {
                      sideBlockLeftLat = otherLat;
                    } else if (sideLatDiff >= 0 && sideLatDiff < sideGuardDist && otherLat < sideBlockRightLat) {
                      sideBlockRightLat = otherLat;
                    }
                  }
                  continue;
                }

                const bumperGap = Math.max(0, trackAheadM - CAR_HALF_L * 2);
                const closing = car.speed - otherSpeed;
                const otherDecelRaw =
                  other.longG < -0.35 ? Math.min(44, -other.longG * 9.81) : 0;
                // Suppress aggressive brake-light extrapolation during clean launch so one lift
                // never cascades into chain-reaction phantom braking down the grid.
                const decelPredScale =
                  isLaunchWindow && !inCornerOrBrakeZone ? launchRelease : 1.0;
                const otherDecelMs2 = otherDecelRaw * decelPredScale;
                const effectiveOtherSpeed = Math.max(
                  isLaunchWindow ? 0 : 6,
                  otherSpeed - otherDecelMs2 * 0.34
                );
                const effectiveClosing = Math.max(closing, car.speed - effectiveOtherSpeed);

                const corridorW =
                  baseCorridorW + (other.isPlayer ? 0.3 : 0);
                const latGapFromCar = Math.abs(otherLat - preLat);
                const latGapFromTarget = Math.abs(otherLat - prevTargetLane);
                const minPathLatGap = Math.min(latGapFromCar, latGapFromTarget);

                if (minPathLatGap < corridorW) {
                  const ttc =
                    effectiveClosing > 0.5 ? bumperGap / effectiveClosing : 99;
                  const isThreat =
                    bumperGap < 25.0 ||
                    ttc < 2.85 ||
                    (inCornerOrBrakeZone && bumperGap < 42.0 && effectiveClosing > -1.0);

                  if (isThreat) {
                    // Prioritize direct physical overlap and lowest time-to-collision
                    const overlapWeight = latGapFromCar < corridorW ? 0.72 : 1.0;
                    const score =
                      (bumperGap / Math.max(4.0, effectiveClosing + 7.5)) * overlapWeight;
                    if (score < threatUrgencyScore) {
                      threatUrgencyScore = score;
                      threatIdx = j;
                      threatAheadM = trackAheadM;
                      threatBumperGap = bumperGap;
                      threatLat = otherLat;
                      threatClosing = effectiveClosing;
                    }
                  }
                }

                // Independent longitudinal braking & lift-off protection for EVERY blocking car ahead
                const baseBlockWidth = inCornerOrBrakeZone
                  ? 2.75
                  : THREE.MathUtils.lerp(2.15, 2.52, launchRelease);
                const blockWidth = baseBlockWidth + (other.isPlayer ? 0.18 : 0);
                const isPhysicallyBlocking =
                  latGapFromCar < blockWidth ||
                  (bumperGap < 18.0 && latGapFromTarget < blockWidth * 0.92);

                if (isPhysicallyBlocking) {
                  const inLaunchStraight =
                    isLaunchWindow && !inCornerOrBrakeZone && launchHold > 0.05;

                  if (inLaunchStraight) {
                    // On the launch straight, never slam emergency brakes for normal grid spacing.
                    // Only gently modulate throttle if closing in, or apply controlled braking
                    // if a stalled/much-slower car is critically close right on the nose.
                    const isCriticalClose =
                      (closing > 4.2 && bumperGap < 8.5) ||
                      (closing > 2.2 && bumperGap < 1.8);
                    const isMildClosing =
                      bumperGap < THREE.MathUtils.lerp(1.9, 3.6, launchRelease) &&
                      closing > 0.35;

                    if (isCriticalClose) {
                      launchCriticalClose = true;
                      const gentleSafeSpd = Math.max(
                        0,
                        otherSpeed - THREE.MathUtils.clamp((1.8 - bumperGap) * 1.4, 0, 3.0)
                      );
                      targetSpeed = Math.min(targetSpeed, gentleSafeSpd);
                    } else if (isMildClosing) {
                      const modulatedCap = Math.max(otherSpeed, car.speed - 1.2);
                      targetSpeed = Math.min(targetSpeed, modulatedCap);
                    }
                  } else {
                    const isStandingLaunch =
                      raceElapsedMs < 2200 &&
                      closing <= 1.2 &&
                      otherSpeed >= car.speed - 1.2 &&
                      bumperGap >= 1.2;

                    if (!isStandingLaunch) {
                      const fullSafeBuffer = isAiFormation
                        ? aiFormationParking && other.formationDone
                          ? 0.65
                          : 2.8
                        : (inCornerOrBrakeZone ? 4.4 : 3.4) +
                          (other.isPlayer ? 1.1 : 0.3);
                      const safeBuffer = isAiFormation
                        ? fullSafeBuffer
                        : THREE.MathUtils.lerp(1.4, fullSafeBuffer, launchRelease);
                      const comfortBrake =
                        brakeDecel * (inCornerOrBrakeZone ? 0.66 : 0.72);
                      const netGap = Math.max(0, bumperGap - safeBuffer);
                      const safeApproachSpeed =
                        bumperGap < safeBuffer
                          ? Math.max(
                              0,
                              effectiveOtherSpeed - (safeBuffer - bumperGap) * 4.5
                            )
                          : Math.sqrt(
                              Math.max(
                                0,
                                effectiveOtherSpeed * effectiveOtherSpeed +
                                  2 * comfortBrake * netGap * 0.88
                              )
                            );

                      const posClosing = Math.max(0, effectiveClosing);
                      const reactStopDist =
                        (posClosing * posClosing) / (2 * Math.max(8, comfortBrake)) +
                        posClosing * 0.30;
                      const stage1Span = 11.0;

                      if (bumperGap <= reactStopDist + safeBuffer) {
                        targetSpeed = Math.min(targetSpeed, safeApproachSpeed);
                        if (
                          bumperGap < safeBuffer + 0.4 &&
                          car.speed > effectiveOtherSpeed + 0.2
                        ) {
                          emergencyBrakeScale = Math.max(
                            emergencyBrakeScale,
                            bumperGap < 2.2 ? 1.75 : 1.42
                          );
                        }
                      } else if (
                        posClosing > 0.5 &&
                        bumperGap < reactStopDist + safeBuffer + stage1Span
                      ) {
                        const stage1Ratio = THREE.MathUtils.clamp(
                          (bumperGap - (reactStopDist + safeBuffer)) / stage1Span,
                          0,
                          1
                        );
                        const stagedCap = THREE.MathUtils.lerp(
                          safeApproachSpeed,
                          Math.max(safeApproachSpeed, effectiveOtherSpeed + 4.0),
                          stage1Ratio
                        );
                        targetSpeed = Math.min(targetSpeed, stagedCap);
                      }
                    }
                  }
                }
                }
              }

              // If a threat is ahead and closing (or close), try to pick a clean lateral escape lane inside track bounds
              let pickedPassLane = false;
              if (threatIdx >= 0) {
                const desiredPassSep = 3.35;
                const minPassSep = 2.65;
                const isStalledAhead =
                  raceElapsedMs > 900 && threatClosing > 3.2 && threatBumperGap < 20.0;
                const canSeekPass =
                  !isAiFormation && (launchRelease > 0.45 || isStalledAhead);
                const shouldSeekPass =
                  canSeekPass && (threatClosing > -1.5 || threatBumperGap < 24.0);
                if (isStalledAhead && launchHold > 0.05) {
                  isLaunchStallPass = true;
                }

                if (shouldSeekPass && !needsEdgeRecovery) {
                  let bestPassLat: number | null = null;
                  let bestPassCost = 1e9;

                  for (let side = -1; side <= 1; side += 2) {
                    const candLat = THREE.MathUtils.clamp(
                      threatLat + side * desiredPassSep,
                      -safeLaneLimit,
                      safeLaneLimit
                    );
                    if (Math.abs(candLat - threatLat) < minPassSep) continue;
                    if (sideBlockLeftLat > -900 && candLat < sideBlockLeftLat + 2.85) continue;
                    if (sideBlockRightLat < 900 && candLat > sideBlockRightLat - 2.85) continue;

                    // Verify no other car blocks the lateral lane or the transition corridor across track
                    let laneBlocked = false;
                    let secondCarPenalty = 0;
                    for (let k = 0; k < racers.length; k++) {
                      if (k === i || k === threatIdx || carPrePitBusy[k] || racers[k].inPitTunnel) {
                        continue;
                      }
                      const other = racers[k];
                      if (other.aiPitState === 'servicing') continue;
                      let tDeltaK = carPreFrameT[k] - preT;
                      if (tDeltaK < -0.5) tDeltaK += 1;
                      else if (tDeltaK > 0.5) tDeltaK -= 1;
                      const aheadK = tDeltaK * trackLen;
                      if (aheadK < -5.5 || aheadK > Math.min(48.0, threatAheadM + 16.0)) {
                        continue;
                      }
                      const otherLatK = carPreFrameLat[k];

                      // Car alongside or near target lane
                      if (aheadK <= 22.0 && Math.abs(otherLatK - candLat) < 2.68) {
                        laneBlocked = true;
                        break;
                      }
                      // Car alongside sitting between current lateral position and candidate lane
                      if (aheadK <= 6.5) {
                        const dir = candLat - preLat;
                        const relK = otherLatK - preLat;
                        if (dir * relK > 0 && Math.abs(relK) < Math.abs(dir) + 2.48) {
                          laneBlocked = true;
                          break;
                        }
                      }
                      // Slower car further ahead in candidate lane
                      if (
                        aheadK > 16.0 &&
                        Math.abs(otherLatK - candLat) < 2.68 &&
                        carPreFrameSpeed[k] < car.speed + 2.5
                      ) {
                        secondCarPenalty += (48 - aheadK) * 0.14;
                      }
                    }

                    if (laneBlocked) continue;

                    // Prefer side that avoids crossing behind the car ahead, stays off extreme edge, and strongly resists left/right oscillation
                    const shiftCost = Math.abs(candLat - preLat);
                    const crossPenalty =
                      (candLat - preLat) * (threatLat - preLat) > 0 &&
                      Math.abs(threatLat - preLat) < 2.35
                        ? 2.2
                        : 0;
                    const edgeCost = Math.abs(candLat) * 0.10;
                    const hystCost = Math.abs(candLat - prevTargetLane) * 1.1;
                    const totalCost =
                      shiftCost + crossPenalty + edgeCost + hystCost + secondCarPenalty;

                    if (totalCost < bestPassCost) {
                      bestPassCost = totalCost;
                      bestPassLat = candLat;
                    }
                  }

                  if (bestPassLat !== null) {
                    desiredLaneOffset = bestPassLat;
                    trafficShifted = true;
                    pickedPassLane = true;
                    evadeUrgency = THREE.MathUtils.clamp(
                      Math.max(
                        1 - (threatBumperGap - 2.0) / 28.0,
                        threatClosing / 22.0
                      ),
                      0.25,
                      1.0
                    ) * THREE.MathUtils.lerp(0.35, 1.0, launchRelease);
                  }
                }
              }

              // Hold grid column straight off the line and blend smoothly into the out-in-out apex line
              if (!isDefendingPlayer && !trafficShifted && !needsEdgeRecovery && phase === 'racing') {
                const lineCommitment = aiProfile.lineCommitment;
                const idealOffset =
                  activeTrack.racingOffsets[laneSampleIdx] * lineCommitment + car.aiErrorLaneDelta;
                const straightSpread =
                  ((i % 5) - 2) *
                  0.42 *
                  (1 - Math.min(1, localCurv * 1.4)) *
                  launchRelease;
                const racingTarget = idealOffset + straightSpread;
                const launchGridAnchor =
                  Math.sign(car.gridLane) *
                  Math.min(Math.abs(car.gridLane), Math.max(2.2, safeLaneLimit));
                const candidateTarget =
                  launchHold > 0.001
                    ? THREE.MathUtils.lerp(launchGridAnchor, racingTarget, launchRelease)
                    : racingTarget;
                const returningDirectlyIntoThreat =
                  launchRelease > 0.35 &&
                  threatIdx >= 0 &&
                  !pickedPassLane &&
                  threatBumperGap < 18.0 &&
                  Math.abs(candidateTarget - threatLat) < 2.45;
                if (!returningDirectlyIntoThreat) {
                  desiredLaneOffset = candidateTarget;
                }
              }

              // Enforce side-by-side clearance so AI never chops across or squeezes an adjacent car
              const sideClearance = launchHold > 0.25 ? 2.55 : 2.95;
              if (sideBlockLeftLat > -900) {
                const minSafeRight = Math.min(safeLaneLimit, sideBlockLeftLat + sideClearance);
                if (desiredLaneOffset < minSafeRight) {
                  desiredLaneOffset = minSafeRight;
                  evadeUrgency = Math.max(evadeUrgency, 0.42 * THREE.MathUtils.lerp(0.25, 1.0, launchRelease));
                }
              }
              if (sideBlockRightLat < 900) {
                const maxSafeLeft = Math.max(-safeLaneLimit, sideBlockRightLat - sideClearance);
                if (desiredLaneOffset > maxSafeLeft) {
                  desiredLaneOffset = maxSafeLeft;
                  evadeUrgency = Math.max(evadeUrgency, 0.42 * THREE.MathUtils.lerp(0.25, 1.0, launchRelease));
                }
              }

              const activeLaneClamp = trafficShifted || evadeUrgency > 0 ? safeLaneLimit : aiLaneMax;
              desiredLaneOffset = THREE.MathUtils.clamp(
                desiredLaneOffset,
                -activeLaneClamp,
                activeLaneClamp
              );

              // Smoothly damp targetLaneOffset to eliminate frame-to-frame left/right snap changes
              const targetDamp = needsEdgeRecovery
                ? 8.5
                : isAiFormation
                  ? aiFormationAligning
                    ? 8.0
                    : 5.5
                  : THREE.MathUtils.lerp(
                      2.6,
                      trafficShifted
                        ? 4.4 + 2.4 * evadeUrgency
                        : aiDiff === 'hard'
                          ? 4.6
                          : 3.9,
                      launchRelease
                    );
              car.targetLaneOffset = THREE.MathUtils.clamp(
                THREE.MathUtils.damp(prevTargetLane, desiredLaneOffset, targetDamp, physDt),
                -activeLaneClamp,
                activeLaneClamp
              );

              const laneDamp =
                (aiFormationAligning
                  ? aiTrackDistToSlot < 80
                    ? 9.5
                    : 6.8
                  : THREE.MathUtils.lerp(
                      3.2,
                      aiDiff === 'hard'
                        ? 5.6
                        : aiDiff === 'easy'
                          ? 4.2
                          : 4.8,
                      launchRelease
                    )) +
                0.85 * redLineAssist +
                (trafficShifted || evadeUrgency > 0 ? 1.8 + 4.2 * evadeUrgency : 0);

              const dampedLane = THREE.MathUtils.damp(
                car.laneOffset,
                car.targetLaneOffset,
                laneDamp,
                physDt
              );
              // Clamp lateral velocity (m/s) so AI never snaps sideways or zigzags,
              // while letting it glide around a clearly slower starter smoothly.
              const maxLatRateMs = needsEdgeRecovery
                ? 5.5
                : isAiFormation
                  ? 4.2
                  : isLaunchStallPass && trafficShifted
                    ? Math.max(2.35, THREE.MathUtils.lerp(2.35, 4.8, launchRelease))
                    : THREE.MathUtils.lerp(
                        0.75,
                        trafficShifted || evadeUrgency > 0.25 ? 4.8 : 3.4,
                        launchRelease
                      );
              const maxLaneStep = maxLatRateMs * physDt;
              car.laneOffset = THREE.MathUtils.clamp(
                car.laneOffset +
                  THREE.MathUtils.clamp(dampedLane - car.laneOffset, -maxLaneStep, maxLaneStep),
                -activeLaneClamp,
                activeLaneClamp
              );

              const accelScale = aiProfile.accelScale;
              // Share an even, smooth initial launch curve across the grid so cars don't bunch up
              // or trigger brake-checks off the line, then blend into driver/tire pace progressively.
              const launchEvenBlend = isLaunchWindow ? launchHold : 0;
              const launchPace = THREE.MathUtils.lerp(effectivePace, 1.0, launchEvenBlend);
              const launchAccelScale = THREE.MathUtils.lerp(accelScale, 1.0, launchEvenBlend);
              const launchTraction =
                aiWetMismatch > 0.15
                  ? aiTractionMult
                  : THREE.MathUtils.lerp(aiTractionMult, 1.0, launchEvenBlend);
              car.speed = Math.max(0, car.speed);
              if (car.speed < targetSpeed) {
                const launchKick = 7.5 * (1 - THREE.MathUtils.smoothstep(car.speed, 6, 16));
                // Progressive corner-exit throttle scaled by steering lock & exit openness, plus wet-slick throttle modulation
                const afterStartLaunch = raceElapsedMs > 4500 || car.lap > 1 ? 1 : 0;
                const exitOpen = cornerExitOpen[car.sampleIndex];
                const steerLockFrac = THREE.MathUtils.clamp(Math.abs(car.steerAngle) / 0.24, 0, 1);
                const dryProgressiveTraction =
                  aiDiff === 'easy' || car.speed >= 48
                    ? 1.0
                    : 1.0 -
                      steerLockFrac *
                        (aiDiff === 'hard' ? 0.05 : 0.065) *
                        (1 - exitOpen * 0.65);
                const wetLowSpeedFrac = 1 - THREE.MathUtils.clamp((car.speed - 8) / 46, 0, 1);
                const wetThrottleMod =
                  aiWetMismatch > 0
                    ? 1.0 -
                      aiWetMismatch *
                        ((isSimMode ? 0.24 : 0.12) +
                          steerLockFrac * wetLowSpeedFrac * (isSimMode ? 0.26 : 0.16))
                    : 1.0;
                const progressiveTraction = dryProgressiveTraction * wetThrottleMod;
                const exitBand =
                  afterStartLaunch *
                  THREE.MathUtils.smoothstep(car.speed, 12, 19) *
                  (1 - THREE.MathUtils.smoothstep(car.speed, 44, 68));
                const exitWetScale = isAiWetTire
                  ? 1 - trackWetness * 0.18
                  : Math.max(0.12, 1 - trackWetness * 1.05);
                const exitPunch =
                  1.0 +
                  aiProfile.exitPunchGain *
                    exitBand *
                    (0.52 + 0.48 * exitOpen) *
                    exitWetScale;
                const fastCurveDrive =
                  activeEnvRatio > 0.78 && car.speed > 45 && aiWetMismatch < 0.2
                    ? aiProfile.fastCurveGain
                    : 1.0;
                const wetDragLoss =
                  aiWetActivation > 0
                    ? (aiWeatherProf.dragAdd + (isAiWetTire ? aiTireComp.dragPenalty : 0)) * 1.45
                    : 0;
                const redCurveDrive =
                  1 +
                  AI_RACE_RED_LINE_EXIT_ACCEL_GAIN *
                    (isSimMode ? 0.35 : 1.0) *
                    redLineAssist *
                    (aiWetMismatch > 0 ? 0.45 : 1.0);
                const accel = Math.max(
                  3.2,
                  (21.0 - car.speed * 0.19) *
                    launchPace *
                    launchAccelScale *
                    launchTraction *
                    progressiveTraction *
                    exitPunch *
                    fastCurveDrive *
                    redCurveDrive -
                    wetDragLoss +
                    launchKick
                );
                car.speed = Math.min(targetSpeed, car.speed + accel * physDt);
              } else {
                const isTrafficOnlySlow = targetSpeed < cornerTargetSpeed - 0.05;
                const effBrakeDecel =
                  aiFormationAligning && aiTrackDistToSlot <= 28
                    ? Math.max(brakeDecel, 18.0)
                    : isLaunchWindow && !inCornerOrBrakeZone && isTrafficOnlySlow && launchHold > 0.05
                      ? launchCriticalClose
                        ? Math.min(brakeDecel, 12.5)
                        : THREE.MathUtils.lerp(4.2, brakeDecel, launchRelease)
                      : brakeDecel;
                car.speed = Math.max(
                  targetSpeed,
                  car.speed - effBrakeDecel * emergencyBrakeScale * physDt
                );
              }
              if (isAiFormation && car.speed > FORMATION_SPEED_LIMIT_MS) {
                car.speed = FORMATION_SPEED_LIMIT_MS;
              }

              // Steer toward curvature-adapted (and evasion-sharpened) lookAhead point + laneOffset
              const evadeLookMeters =
                trafficShifted && evadeUrgency > 0.15
                  ? THREE.MathUtils.lerp(lookMeters, Math.min(lookMeters, 15.5), evadeUrgency * 0.8)
                  : lookMeters;
              const activeLookSteps =
                evadeLookMeters !== lookMeters
                  ? Math.max(2, Math.min(11, Math.round(evadeLookMeters / Math.max(2.0, sampleArcM))))
                  : lookSteps;
              const activeLookSample =
                activeLookSteps === lookSteps
                  ? lookSample
                  : activeTrack.samples[(car.sampleIndex + activeLookSteps) % totalSamples];
              let targetX = activeLookSample.point.x + activeLookSample.right.x * car.laneOffset;
              let targetZ = activeLookSample.point.z + activeLookSample.right.z * car.laneOffset;
              let desiredYaw = Math.atan2(-(targetX - car.pos.x), -(targetZ - car.pos.z));
              if (aiFormationAligning && aiTrackDistToSlot <= 28 && aiTrackDistToSlot >= -10) {
                const dxSlot = car.gridX - car.pos.x;
                const dzSlot = car.gridZ - car.pos.z;
                if (dxSlot * dxSlot + dzSlot * dzSlot > 0.36) {
                  targetX = car.gridX;
                  targetZ = car.gridZ;
                  desiredYaw = Math.atan2(-dxSlot, -dzSlot);
                } else {
                  desiredYaw = car.gridYaw;
                }
                if (aiTrackDistToSlot <= 10) {
                  let slotYawDiff = car.gridYaw - desiredYaw;
                  while (slotYawDiff > Math.PI) slotYawDiff -= Math.PI * 2;
                  while (slotYawDiff < -Math.PI) slotYawDiff += Math.PI * 2;
                  const alignBlend = THREE.MathUtils.clamp(1 - aiTrackDistToSlot / 10, 0, 1);
                  desiredYaw += slotYawDiff * alignBlend;
                }
              }
              let yawDiff = desiredYaw - car.yaw;
              while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
              while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;

              car.pushVx *= Math.exp(-11.5 * physDt);
              car.pushVz *= Math.exp(-11.5 * physDt);
              car.yawKnock *= Math.exp(-15.0 * physDt);

              const baseYawGain =
                Math.abs(yawDiff) > 0.3
                  ? 13.5
                  : 9.4;
              const wetYawAuthority = THREE.MathUtils.lerp(
                1.0,
                THREE.MathUtils.clamp(
                  (aiEffectiveTireGrip / 1.015) * aiWeatherProf.steerScale * (0.94 + 0.06 * aiSimSlipResist),
                  0.58,
                  0.98
                ),
                aiWetActivation
              );
              const yawGain =
                baseYawGain *
                (aiDiff === 'hard' ? 1.28 : aiDiff === 'easy' ? 1.18 : 1.24) *
                (1 + 0.16 * redLineAssist + (trafficShifted ? 0.22 * evadeUrgency : 0)) *
                wetYawAuthority;
              const targetSteerAngle = THREE.MathUtils.clamp(yawDiff * 0.65, -0.35, 0.35);
              car.steerAngle = THREE.MathUtils.damp(
                car.steerAngle,
                targetSteerAngle,
                launchHold > 0.25 ? 8.5 : 13.0,
                physDt
              );
              car.yaw += yawDiff * Math.min(1, physDt * yawGain) + car.yawKnock * physDt;

              const fx = -Math.sin(car.yaw);
              const fz = -Math.cos(car.yaw);
              carFx[i] = fx;
              carFz[i] = fz;
              car.pos.x += (fx * car.speed + car.pushVx) * physDt;
              car.pos.z += (fz * car.speed + car.pushVz) * physDt;

              const proj = activeTrack.projectPointInto(car.pos, car.sampleIndex, _postProjOut);
              car.sampleIndex = proj.sampleIndex;
              const pProj = proj.t > 0.5 ? proj.t - 1 : proj.t;
              updateCarPitTunnelState(car, pProj, proj.lateralOffset);
              carCachedT[i] = proj.t;
              carCachedLat[i] = proj.lateralOffset;
              carCachedGroundY[i] = getCarGroundY(car, proj.t, proj.groundY);
              carPitBusy[i] = 0;
              carNeedContainment[i] =
                proj.lateralOffset < -activeTrack.halfWidth ||
                proj.lateralOffset > activeTrack.halfWidth;
              if (car.isPlayer) {
                playerLatestT = proj.t;
                playerLatestLat = proj.lateralOffset;
                if (raceFinished) {
                  const finishGearScale =
                    settingsRef.current.carSetup.gearing === 'short'
                      ? 0.978
                      : settingsRef.current.carSetup.gearing === 'long'
                        ? 1.022
                        : 1.0;
                  const kph = Math.abs(car.speed) * 3.6;
                  const { gear, rpm: rawRpm } = getGearAndRpm(
                    kph / finishGearScale,
                    playerGear,
                    false
                  );
                  playerGear = gear;
                  const rpm = THREE.MathUtils.clamp(rawRpm, 4200, 12200);
                  raceAudio.updateEngine(rpm, 0, true, gear, false, Math.min(1, kph / 340));
                }
              }
              if (phase === 'formation' && !car.isPlayer) {
                car.drsActive = false;
                car.tireWear = 0;
                const ft = proj.t;
                if (car.formationCheckpoint === 0 && ft >= s1Gate[0] && ft <= s1Gate[1]) {
                  car.formationCheckpoint = 1;
                } else if (car.formationCheckpoint === 1 && ft >= s2Gate[0] && ft <= s2Gate[1]) {
                  car.formationCheckpoint = 2;
                } else if (car.formationCheckpoint === 2 && ft >= s3Gate[0] && ft <= s3Gate[1]) {
                  car.formationCheckpoint = 3;
                }
              } else {
                updateLapProgress(car, proj.t);
              }
              }
            }

            // Longitudinal & Lateral Weight Transfer + G-Force Suspension Attitude (in real F1 G-units)
            const safePhysDt = Math.max(physDt, 0.001);
            const simTransferScale =
              car.isPlayer && settingsRef.current.drivingMode === 'simulator';
            const isStandstill = Math.abs(car.speed) < 0.25 && Math.abs(prevSpeed) < 0.25;
            const rawLongG = isStandstill
              ? 0
              : THREE.MathUtils.clamp(
                  (car.speed - prevSpeed) / (safePhysDt * 9.81),
                  simTransferScale ? -5.8 : -2.6,
                  3.8
                );
            let yawDelta = car.yaw - prevYaw;
            while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
            while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
            const rawLatG = isStandstill
              ? 0
              : THREE.MathUtils.clamp(
                  (car.speed * (yawDelta / safePhysDt)) / 9.81,
                  simTransferScale ? -5.0 : -4.0,
                  simTransferScale ? 5.0 : 4.0
                );

            car.longG = isStandstill
              ? 0
              : THREE.MathUtils.damp(car.longG, rawLongG, simTransferScale ? 10.5 : 10, dt);
            car.latG = isStandstill
              ? 0
              : THREE.MathUtils.damp(car.latG, rawLatG, simTransferScale ? 11.0 : 10, dt);
            car.prevSpeed = car.speed;

            // Low CoM (0.28m) + short-travel stiff pushrod suspension with smooth anti-squat on acceleration
            const comRollScale = F1_CHASSIS_SPEC.comHeightM / 0.30;
            const simSuspCfg = simTransferScale
              ? resolveSimPhysics(settingsRef.current.simPhysics).suspensionStiffness
              : 1.0;
            const simSuspInv = 1 / Math.max(0.55, simSuspCfg);
            // Acceleration/braking chassis pitch disabled (keep lateral cornering roll & full physics intact)
            const targetRoll = isStandstill
              ? 0
              : THREE.MathUtils.clamp(
                  -car.latG * (simTransferScale ? 0.0021 * comRollScale * simSuspInv : 0.0022),
                  simTransferScale ? -0.0088 * simSuspInv : -0.009,
                  simTransferScale ? 0.0088 * simSuspInv : 0.009
                );
            car.pitch = 0;
            car.roll = THREE.MathUtils.damp(
              car.roll,
              targetRoll,
              simTransferScale ? 24.0 * simSuspCfg : 16,
              dt
            );
            if (isStandstill && Math.abs(car.roll) < 0.00008) {
              car.roll = 0;
            }
          }

          // 3. Physical 2D OBB Car-to-Car Collisions (2-Pass Separation + Momentum & Bounce, Zero Sticking)
          if (phase === 'racing' || phase === 'formation') {
            carCollided.fill(false);
            carHashHead.fill(-1);
            for (let i = 0; i < racers.length; i++) {
              const tVal = carCachedT[i];
              const pVal = tVal > 0.5 ? tVal - 1 : tVal;
              carInPitDivideZone[i] = pVal >= -0.056 && pVal <= 0.040 ? 1 : 0;
              const cb = hashBucketForT(tVal);
              carHashBucket[i] = cb;
              carHashNext[i] = carHashHead[cb];
              carHashHead[cb] = i;
            }
            for (let iter = 0; iter < 2; iter++) {
              let anyCollisionThisPass = false;
              for (let i = 0; i < racers.length; i++) {
                const a = racers[i];
                if (
                  a.aiPitState === 'servicing' ||
                  (!a.isPlayer && a.finished) ||
                  (phase === 'formation' && a.formationDone)
                ) {
                  continue;
                }
                const aInPit = carPitBusy[i] && isOnPitSide(carCachedLat[i], 13.5);
                const fax = carFx[i];
                const faz = carFz[i];
                const rax = -faz;
                const raz = fax;
                const baseBucket = carHashBucket[i];

                for (let bOff = -1; bOff <= 1; bOff++) {
                  const bk = (baseBucket + bOff + TRACK_HASH_BUCKETS) % TRACK_HASH_BUCKETS;
                  for (let j = carHashHead[bk]; j !== -1; j = carHashNext[j]) {
                    if (j <= i) continue;
                    const b = racers[j];
                    // Pit-lane, servicing, finished AI & parked formation cars pass cleanly without blocking or piling up
                    if (
                      b.aiPitState === 'servicing' ||
                      (!b.isPlayer && b.finished) ||
                      (phase === 'formation' && b.formationDone)
                    ) {
                      continue;
                    }
                  if (a.inPitTunnel !== b.inPitTunnel) continue;
                  if (aInPit || (carPitBusy[j] && isOnPitSide(carCachedLat[j], 13.5))) {
                    continue;
                  }
                  const dx = b.pos.x - a.pos.x;
                  const dz = b.pos.z - a.pos.z;
                  const distSq = dx * dx + dz * dz;
                  if (distSq > CAR_BROADPHASE_SQ) continue;
                  if (Math.abs(a.pos.y - b.pos.y) > 2.5) continue;

                  // Prevent car-to-car ghost collisions across the dividing concrete pit wall
                  if (
                    (carInPitDivideZone[i] || carInPitDivideZone[j]) &&
                    isOnPitSide(carCachedLat[i], 14.1) !== isOnPitSide(carCachedLat[j], 14.1)
                  ) {
                    continue;
                  }

                  const fbx = carFx[j];
                  const fbz = carFz[j];
                  const rbx = -fbz;
                  const rbz = fbx;

                  _satAxesX[0] = fax; _satAxesZ[0] = faz;
                  _satAxesX[1] = rax; _satAxesZ[1] = raz;
                  _satAxesX[2] = fbx; _satAxesZ[2] = fbz;
                  _satAxesX[3] = rbx; _satAxesZ[3] = rbz;

                  let minOverlap = 1e9;
                  let bestNx = 0;
                  let bestNz = 0;
                  let separated = false;

                  for (let axIdx = 0; axIdx < 4; axIdx++) {
                    const ax = _satAxesX[axIdx];
                    const az = _satAxesZ[axIdx];
                    const centerDist = Math.abs(dx * ax + dz * az);
                    const extA =
                      CAR_HALF_L * Math.abs(fax * ax + faz * az) +
                      CAR_HALF_W * Math.abs(rax * ax + raz * az);
                    const extB =
                      CAR_HALF_L * Math.abs(fbx * ax + fbz * az) +
                      CAR_HALF_W * Math.abs(rbx * ax + rbz * az);
                    const overlap = extA + extB - centerDist;
                    if (overlap <= 0) {
                      separated = true;
                      break;
                    }
                    if (overlap < minOverlap) {
                      minOverlap = overlap;
                      bestNx = ax;
                      bestNz = az;
                    }
                  }

                  if (separated || minOverlap <= 0) continue;

                  // Orient normal from car A toward car B
                  if (dx * bestNx + dz * bestNz < 0) {
                    bestNx = -bestNx;
                    bestNz = -bestNz;
                  }

                  const massA = a.isPlayer ? 1.12 : 1.0;
                  const massB = b.isPlayer ? 1.12 : 1.0;
                  const invA = 1 / massA;
                  const invB = 1 / massB;
                  const invSum = invA + invB;
                  const ratioA = invA / invSum;
                  const ratioB = invB / invSum;

                  // Immediate positional separation (prevents pass-through and wedging)
                  anyCollisionThisPass = true;
                  carCollided[i] = true;
                  carCollided[j] = true;
                  const sepDist = minOverlap + 0.025;
                  a.pos.x -= bestNx * sepDist * ratioA;
                  a.pos.z -= bestNz * sepDist * ratioA;
                  b.pos.x += bestNx * sepDist * ratioB;
                  b.pos.z += bestNz * sepDist * ratioB;

                  if (iter === 0) {
                    const vax = fax * a.speed + rax * a.latSpeed + a.pushVx;
                    const vaz = faz * a.speed + raz * a.latSpeed + a.pushVz;
                    const vbx = fbx * b.speed + rbx * b.latSpeed + b.pushVx;
                    const vbz = fbz * b.speed + rbz * b.latSpeed + b.pushVz;
                    const relVn = (vbx - vax) * bestNx + (vbz - vaz) * bestNz;

                    // Elastic bounce on genuine closing impacts only (parallel rubs separate cleanly without sideways kicks)
                    const restitution = Math.abs(relVn) > 10 ? 0.36 : 0.22;
                    const impulse =
                      relVn < -0.15 ? Math.min(24, -(1 + restitution) * relVn) : 0;

                    if (impulse > 0) {
                      const jAx = -bestNx * impulse * ratioA;
                      const jAz = -bestNz * impulse * ratioA;
                      const jBx = bestNx * impulse * ratioB;
                      const jBz = bestNz * impulse * ratioB;

                      // Longitudinal speed transfer along each car's heading (AI never knocked into reverse pile-ups)
                      const aLongImpulse = jAx * fax + jAz * faz;
                      const bLongImpulse = jBx * fbx + jBz * fbz;
                      const aMinSpd = a.isPlayer ? -12 : raceElapsedMs > 1200 ? 6.0 : 0.0;
                      const bMinSpd = b.isPlayer ? -12 : raceElapsedMs > 1200 ? 6.0 : 0.0;
                      a.speed = THREE.MathUtils.clamp(a.speed + aLongImpulse * (a.isPlayer ? 0.92 : 0.62), aMinSpd, 96);
                      b.speed = THREE.MathUtils.clamp(b.speed + bLongImpulse * (b.isPlayer ? 0.92 : 0.62), bMinSpd, 96);

                      // Lateral push velocity perpendicular to heading (softened on AI during launch to prevent pinball jerks)
                      const aiLaunchCalm =
                        phase === 'racing' && raceElapsedMs < 2800
                          ? THREE.MathUtils.smoothstep(raceElapsedMs, 400, 2800)
                          : 1.0;
                      const aLatScale = a.isPlayer ? 1.05 : THREE.MathUtils.lerp(0.22, 1.05, aiLaunchCalm);
                      const bLatScale = b.isPlayer ? 1.05 : THREE.MathUtils.lerp(0.22, 1.05, aiLaunchCalm);
                      const aLatImpulse = jAx * rax + jAz * raz;
                      const bLatImpulse = jBx * rbx + jBz * rbz;
                      a.pushVx = THREE.MathUtils.clamp(a.pushVx + rax * aLatImpulse * aLatScale, -12, 12);
                      a.pushVz = THREE.MathUtils.clamp(a.pushVz + raz * aLatImpulse * aLatScale, -12, 12);
                      b.pushVx = THREE.MathUtils.clamp(b.pushVx + rbx * bLatImpulse * bLatScale, -12, 12);
                      b.pushVz = THREE.MathUtils.clamp(b.pushVz + rbz * bLatImpulse * bLatScale, -12, 12);

                      // Subtle realistic yaw deflection on glancing hits (damped for AI so they stay pointed down-track)
                      if (impulse > 0.6) {
                        const aForwardCross = fax * bestNz - faz * bestNx;
                        const bForwardCross = fbx * -bestNz - fbz * -bestNx;
                        const impactStrength = Math.min(0.95, impulse * 0.075);
                        const aYawScale = a.isPlayer ? 0.85 : THREE.MathUtils.lerp(0.06, 0.32, aiLaunchCalm);
                        const bYawScale = b.isPlayer ? 0.85 : THREE.MathUtils.lerp(0.06, 0.32, aiLaunchCalm);
                        a.yawKnock = THREE.MathUtils.clamp(a.yawKnock + aForwardCross * impactStrength * aYawScale, -1.1, 1.1);
                        b.yawKnock = THREE.MathUtils.clamp(b.yawKnock + bForwardCross * impactStrength * bYawScale, -1.1, 1.1);
                      }
                    }

                    // Nudge AI target lane slightly clear of contact so AI steers out instead of grinding (gentle at launch)
                    const contactCalm =
                      phase === 'racing' && raceElapsedMs < 2800
                        ? THREE.MathUtils.smoothstep(raceElapsedMs, 600, 2800)
                        : 1.0;
                    const contactNudge = THREE.MathUtils.lerp(0.32, 1.25, contactCalm);
                    const contactClamp = activeTrack.halfWidth < 8.0 ? 4.8 : 6.0;
                    if (!a.isPlayer) {
                      const aSide = rax * -bestNx + raz * -bestNz;
                      a.targetLaneOffset = THREE.MathUtils.clamp(
                        a.targetLaneOffset + Math.sign(aSide || 1) * contactNudge,
                        -contactClamp,
                        contactClamp
                      );
                    }
                    if (!b.isPlayer) {
                      const bSide = rbx * bestNx + rbz * bestNz;
                      b.targetLaneOffset = THREE.MathUtils.clamp(
                        b.targetLaneOffset + Math.sign(bSide || 1) * contactNudge,
                        -contactClamp,
                        contactClamp
                      );
                    }
                  }
                }
                }
              }
              if (!anyCollisionThisPass) break;
            }
          }

          // Final Barrier Containment + Elevation/Slope Sync + Visual Rig Sync AFTER Collision Resolution
          if (phase !== 'countdown') {
            for (let i = 0; i < racers.length; i++) {
              const car = racers[i];
              if (!car.isPlayer && car.aiFinishStage === 'retired') continue;
              let finalSample = activeTrack.samples[car.sampleIndex];
              let finalGroundY = carCachedGroundY[i];

              if (carCollided[i] || carNeedContainment[i]) {
                const finalProj = activeTrack.projectPointInto(car.pos, car.sampleIndex, _projOut);
                car.sampleIndex = finalProj.sampleIndex;
                const pFinal = finalProj.t > 0.5 ? finalProj.t - 1 : finalProj.t;
                updateCarPitTunnelState(car, pFinal, finalProj.lateralOffset);
                finalSample = activeTrack.samples[finalProj.sampleIndex];
                finalGroundY = getCarGroundY(car, finalProj.t, finalProj.groundY);
                let updatedLat = finalProj.lateralOffset;

                if (phase === 'racing') {
                  const bounds = activeTrack.getLateralBoundsInto(
                    finalProj.t,
                    finalProj.lateralOffset,
                    car.isPlayer || car.aiPitState !== 'none',
                    _boundsOut,
                    car.inPitTunnel
                  );
                  if (finalProj.lateralOffset < bounds.minLat || finalProj.lateralOffset > bounds.maxLat) {
                    const hitRight = finalProj.lateralOffset > bounds.maxLat;
                    const wallOutSign = hitRight ? 1 : -1;
                    const clampedLat = THREE.MathUtils.clamp(
                      finalProj.lateralOffset,
                      bounds.minLat,
                      bounds.maxLat
                    );
                    const corrLat = clampedLat - finalProj.lateralOffset;
                    const corrHoriz =
                      finalProj.bankAngle !== 0 ? corrLat * Math.cos(finalProj.bankAngle) : corrLat;
                    updatedLat = clampedLat;
                    car.pos.x += finalProj.right.x * corrHoriz;
                    car.pos.z += finalProj.right.z * corrHoriz;
                    const pushOut = car.pushVx * finalProj.right.x + car.pushVz * finalProj.right.z;
                    if (pushOut * wallOutSign > 0) {
                      car.pushVx -= finalProj.right.x * pushOut;
                      car.pushVz -= finalProj.right.z * pushOut;
                    }
                    if (car.isPlayer) {
                      const rDotRight =
                        Math.cos(car.yaw) * finalProj.right.x + -Math.sin(car.yaw) * finalProj.right.z;
                      if (car.latSpeed * rDotRight * wallOutSign > 0) {
                        car.latSpeed = 0;
                      }
                      if (car.yawKnock * wallOutSign < 0) {
                        car.yawKnock = 0;
                      }
                    } else {
                      const fDotRight =
                        -Math.sin(car.yaw) * finalProj.right.x + -Math.cos(car.yaw) * finalProj.right.z;
                      if (fDotRight * wallOutSign > 0.015) {
                        const trackYaw = Math.atan2(-finalProj.tangent.x, -finalProj.tangent.z);
                        let diff = trackYaw - car.yaw;
                        while (diff > Math.PI) diff -= Math.PI * 2;
                        while (diff < -Math.PI) diff += Math.PI * 2;
                        car.yaw += diff * 0.55;
                        carFx[i] = -Math.sin(car.yaw);
                        carFz[i] = -Math.cos(car.yaw);
                      }
                      if (car.aiPitState === 'none') {
                        car.targetLaneOffset = hitRight ? -3.4 : 3.4;
                      }
                      car.speed = Math.max(car.speed, 10.0);
                    }
                  }
                }
                carCachedT[i] = finalProj.t;
                carCachedLat[i] = updatedLat;
                carCachedGroundY[i] = finalGroundY;
                if (car.isPlayer) {
                  playerLatestT = finalProj.t;
                  playerLatestLat = updatedLat;
                }
              }

              const carSpeedRatio = THREE.MathUtils.clamp(Math.abs(car.speed) / 90, 0, 1);
              const absCarLat = Math.abs(carCachedLat[i]);
              const onCurbStrip =
                car.isPlayer &&
                absCarLat > activeTrack.halfWidth - 0.12 &&
                absCarLat < activeTrack.halfWidth + 1.35;
              const simPlantVibScale =
                settingsRef.current.drivingMode === 'simulator' ? 0.00045 : 0.0022;
              const curbDampedRumble =
                onCurbStrip && carSpeedRatio > 0.12
                  ? Math.sin(raceElapsedMs * 0.085) * 0.0011 * Math.min(1, carSpeedRatio * 1.4)
                  : 0;
              const suspMicroVib =
                car.isPlayer && carSpeedRatio > 0.22
                  ? Math.sin(raceElapsedMs * 0.042) * simPlantVibScale * Math.pow(carSpeedRatio, 1.4) +
                    curbDampedRumble
                  : 0;

              car.pos.y = finalGroundY;
              const dxRig = car.pos.x - player.pos.x;
              const dzRig = car.pos.z - player.pos.z;
              const isNearPlayer = car.isPlayer || dxRig * dxRig + dzRig * dzRig <= 12100;
              if (isNearPlayer) {
                const horizLen = Math.hypot(finalSample.tangent.x, finalSample.tangent.z) || 1;
                const fx = carFx[i];
                const fz = carFz[i];
                const flatTangX = finalSample.tangent.x / horizLen;
                const flatTangZ = finalSample.tangent.z / horizLen;
                const bankA = finalSample.bankAngle;
                let pitchSlope =
                  (fx * flatTangX + fz * flatTangZ) * (finalSample.tangent.y / horizLen);
                if (car.inPitTunnel && activeTrack.getPitTunnelFloorOffsetY) {
                  const tSync = carCachedT[i];
                  const pSync = tSync > 0.5 ? tSync - 1 : tSync;
                  const dpTunnel = 0.001;
                  const dyTunnel =
                    activeTrack.getPitTunnelFloorOffsetY(pSync + dpTunnel) -
                    activeTrack.getPitTunnelFloorOffsetY(pSync - dpTunnel);
                  const dsTunnel = Math.max(0.5, 2 * dpTunnel * activeTrack.totalLength);
                  pitchSlope += (dyTunnel / dsTunnel) * (fx * flatTangX + fz * flatTangZ);
                }
                let rollSlope = 0;
                if (bankA !== 0) {
                  const flatRightX = -flatTangZ;
                  const flatRightZ = flatTangX;
                  const bankSlope = -Math.sin(bankA);
                  pitchSlope += (fx * flatRightX + fz * flatRightZ) * bankSlope;
                  const rx = -fz;
                  const rz = fx;
                  rollSlope =
                    (rx * flatTangX + rz * flatTangZ) * (finalSample.tangent.y / horizLen) +
                    (rx * flatRightX + rz * flatRightZ) * bankSlope;
                }
                const targetSlope = Math.asin(THREE.MathUtils.clamp(pitchSlope, -0.42, 0.42));
                const targetBankRoll =
                  bankA !== 0 ? Math.asin(THREE.MathUtils.clamp(rollSlope, -0.45, 0.45)) : 0;
                car.slopePitch = THREE.MathUtils.damp(car.slopePitch, targetSlope, 16, dt);
                car.slopeRoll = THREE.MathUtils.damp(car.slopeRoll, targetBankRoll, 16, dt);
              }

              car.rig.root.position.copy(car.pos);
              if (!car.isPlayer && car.aiFinishStage === 'fading') {
                const fadeProgress = THREE.MathUtils.clamp(
                  (car.aiFinishTimer - 2.0) / 1.0,
                  0,
                  1
                );
                const ease = fadeProgress * fadeProgress;
                const scaleVal = Math.max(0.01, 1 - ease * 0.99);
                car.rig.root.position.y -= ease * 0.38;
                car.rig.root.scale.setScalar(scaleVal);
              }
              car.rig.root.rotation.order = 'YXZ';
              car.rig.root.rotation.set(car.slopePitch, car.yaw, car.slopeRoll);
              if (isNearPlayer) {
                car.rig.setSteerAngle(car.steerAngle);
                car.rig.setSuspensionAttitude(car.pitch + suspMicroVib, car.roll);
                car.rig.spinWheels(car.speed * physDt);
                car.rig.setDrsOpen(car.drsActive, dt);
              }
            }

            // Synchronized DRS Detection Point evaluation & Zone-Exit cleanup across all active cars
            for (let i = 0; i < racers.length; i++) {
              const car = racers[i];
              if (!car.isPlayer && car.aiFinishStage === 'retired') continue;
              const prevIdx = carFrameStartSampleIdx[i];
              const currIdx = car.sampleIndex;
              const stepDelta = (currIdx - prevIdx + totalSamples) % totalSamples;
              if (stepDelta > 0 && stepDelta <= 28) {
                for (let step = 1; step <= stepDelta; step++) {
                  const probeIdx = (prevIdx + step) % totalSamples;
                  const detZone = drsDetectionAtSample[probeIdx];
                  if (detZone > 0) {
                    car.drsDetectedZone = detZone;
                    car.drsDetectedEligible =
                      sessionTypeRef.current !== 'race' ||
                      hasCarWithinOneSecAhead(
                        i,
                        carCachedT[i],
                        Math.max(42, car.speed) * TRACK_DISPLACEMENT_SCALE
                      );
                  }
                }
              }
              const curDrsZone = activeTrack.samples[currIdx].drsZone;
              if (car.prevDrsZone > 0 && curDrsZone !== car.prevDrsZone) {
                car.drsActive = false;
                car.drsDetectedZone = 0;
                car.drsDetectedEligible = false;
              }
              car.prevDrsZone = curDrsZone;
            }
          }
        } else {
          raceAudio.updateEngine(4000, 0, false);
        }

        // 4. Camera Choreography (3 Distinct Views: T-Cam, Cockpit, Chase + Rearview Look-Back + Photo Mode Free Cam)
        const isPhotoActive = photoModeActiveRef.current && currScreen === 'racing';
        if (isPhotoActive !== wasPhotoModeActive) {
          wasPhotoModeActive = isPhotoActive;
          activePhotoPointers.clear();
          photoPinchPrevDist = null;
          if (isPhotoActive) {
            resetPhotoCameraToPlayer();
            lastPhotoResetToken = photoResetTokenRef.current;
            player.rig.setCockpitView(false);
            player.rig.setTcamRearCulled(false);
            if (camera.far !== baseCameraFar) {
              camera.far = baseCameraFar;
              camera.updateProjectionMatrix();
            }
            if (lastAppliedRaceShadows && !activeRenderer.shadowMap.autoUpdate) {
              activeRenderer.shadowMap.autoUpdate = true;
              sunLight.shadow.needsUpdate = true;
            }
          } else {
            const restoreCamMode = tcamPreviewActiveRef.current
              ? 'tcam'
              : settingsRef.current.cameraMode;
            const restoreCockpit = restoreCamMode === 'cockpit' && !rearViewActiveRef.current;
            player.rig.setCockpitView(restoreCockpit);
            player.rig.setTcamRearCulled(restoreCamMode === 'tcam' && !rearViewActiveRef.current);
            cameraInitialized = false;
            lastAppliedCameraFov = -1;
          }
        }
        if (isPhotoActive && lastPhotoResetToken !== photoResetTokenRef.current) {
          lastPhotoResetToken = photoResetTokenRef.current;
          resetPhotoCameraToPlayer();
        }
        if (photoCapturePropRef.current && photoCapturePropRef.current.current !== capturePhotoToPng) {
          photoCapturePropRef.current.current = capturePhotoToPng;
        }

        if (isPhotoActive) {
          const heightOffset = photoHeightOffsetPropRef.current?.current ?? 0;
          const pitchTiltDeg = photoPitchTiltPropRef.current?.current ?? 0;
          const cosP = Math.cos(photoCam.pitch);
          const sinP = Math.sin(photoCam.pitch);
          const targetY = photoCam.target.y + heightOffset;
          const camX = photoCam.target.x + Math.sin(photoCam.yaw) * cosP * photoCam.distance;
          const camZ = photoCam.target.z + Math.cos(photoCam.yaw) * cosP * photoCam.distance;
          const minCamY = player.pos.y - 0.15;
          const camY = Math.max(minCamY, targetY + sinP * photoCam.distance);

          camera.up.set(0, 1, 0);
          camera.position.set(camX, camY, camZ);
          photoCam.lookDir
            .set(photoCam.target.x - camX, targetY - camY, photoCam.target.z - camZ)
            .normalize();
          if (Math.abs(pitchTiltDeg) > 0.05) {
            const tiltRad = THREE.MathUtils.degToRad(pitchTiltDeg);
            const horiz = Math.hypot(photoCam.lookDir.x, photoCam.lookDir.z);
            const baseElev = Math.atan2(photoCam.lookDir.y, Math.max(1e-4, horiz));
            const nextElev = THREE.MathUtils.clamp(baseElev + tiltRad, -1.35, 1.35);
            const nextHoriz = Math.cos(nextElev);
            const yawDir = Math.atan2(photoCam.lookDir.x, photoCam.lookDir.z);
            photoCam.lookDir.set(
              Math.sin(yawDir) * nextHoriz,
              Math.sin(nextElev),
              Math.cos(yawDir) * nextHoriz
            );
          }
          photoCam.lookPt.copy(camera.position).addScaledVector(photoCam.lookDir, 10);
          camera.lookAt(photoCam.lookPt);

          const photoFov = 54;
          if (Math.abs(photoFov - lastAppliedCameraFov) > 0.05) {
            camera.fov = photoFov;
            camera.updateProjectionMatrix();
            lastAppliedCameraFov = photoFov;
          }
        } else {
        const camMode: CameraMode = tcamPreviewActiveRef.current
          ? 'tcam'
          : settingsRef.current.cameraMode;
        const isRearView = rearViewActiveRef.current;
        if (camMode !== prevCameraModeRef.current) {
          prevCameraModeRef.current = camMode;
          player.rig.setCockpitView(camMode === 'cockpit');
          player.rig.setTcamRearCulled(camMode === 'tcam' && !isRearView);
          cameraInitialized = false;
        }
        if (isRearView !== prevRearViewRef.current) {
          if (isRearView && !rearViewFirstDebugLogged && typeof performance !== 'undefined') {
            rearViewDebugFrameStartMs = performance.now();
          }
          prevRearViewRef.current = isRearView;
          player.rig.setCockpitView(camMode === 'cockpit' && !isRearView);
          player.rig.setTcamRearCulled(camMode === 'tcam' && !isRearView);
          cameraInitialized = false;
          rearViewFrameCount = 0;
          rearViewProjectionDirty = true;
          const nextFar = isRearView
            ? Math.max(420, Math.round(baseCameraFar * 0.58))
            : baseCameraFar;
          if (camera.far !== nextFar) {
            camera.far = nextFar;
          }
          if (lastAppliedRaceShadows) {
            if (isRearView) {
              // Reuse the live shadow map on the press frame to prevent any first-frame GPU stall
              activeRenderer.shadowMap.autoUpdate = false;
            } else {
              activeRenderer.shadowMap.autoUpdate = true;
              sunLight.shadow.needsUpdate = true;
            }
          }
        }
        if (isRearView && lastAppliedRaceShadows) {
          rearViewFrameCount++;
          if (rearViewFrameCount % 3 === 0) {
            sunLight.shadow.needsUpdate = true;
          }
        }

        _forward.set(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
        _right.crossVectors(_forward, _up).normalize();
        const cosSlope = Math.cos(player.slopePitch);
        const sinSlope = Math.sin(player.slopePitch);
        _camForward.copy(_forward).multiplyScalar(cosSlope).addScaledVector(_up, sinSlope);
        _camUp.copy(_up).multiplyScalar(cosSlope).addScaledVector(_forward, -sinSlope);

        const cameraMotion = settingsRef.current.cameraMotionEnabled;
        let targetFov = 67;
        const speedRatio = Math.min(1, Math.abs(player.speed) / 92);
        const fovCurve = cameraMotion ? Math.pow(speedRatio, 1.15) : 0;
        const isPlayerSimCam = settingsRef.current.drivingMode === 'simulator';
        // Subtle high-speed road micro-vibration (never disorienting; firmer planted feel in Simulator)
        const vibAmp =
          cameraMotion && speedRatio > 0.2
            ? Math.pow(speedRatio, 1.5) * (isPlayerSimCam ? 0.0016 : 0.0032)
            : 0;
        const roadVibY =
          vibAmp > 0
            ? (Math.sin(raceElapsedMs * 0.055) + Math.sin(raceElapsedMs * 0.091) * 0.5) * vibAmp
            : 0;
        const rawCamLongG = cameraMotion && phase === 'racing' ? player.longG : 0;
        const camSpeedAbs = Math.abs(player.speed);
        const camAccelRamp = THREE.MathUtils.smoothstep(camSpeedAbs, 1.5, 16.0);
        const targetCamAccelG = rawCamLongG > 0 ? rawCamLongG * camAccelRamp : 0;
        camAccelSmoothG =
          !cameraMotion || phase !== 'racing' || camSpeedAbs < 0.25
            ? 0
            : THREE.MathUtils.damp(camAccelSmoothG, targetCamAccelG, 6.0, dt);
        const camLongG = rawCamLongG >= 0 ? camAccelSmoothG : rawCamLongG;
        const camVertLongG =
          camLongG >= 0
            ? camLongG * (isPlayerSimCam ? 0.06 : 0.09)
            : camLongG * (isPlayerSimCam ? 0.46 : 0.72);
        const camLatG = cameraMotion && phase === 'racing' && camSpeedAbs >= 0.25 ? player.latG : 0;
        const camSteer = cameraMotion ? player.steerAngle : 0;

        if (isRearView) {
          // Rearview Mirror / Rear-Facing Roll-Hoop View looking over engine cover & rear wing
          _camPosTarget
            .copy(player.pos)
            .addScaledVector(_camUp, 1.16 + roadVibY * 0.6)
            .addScaledVector(_camForward, -0.35);
          _camLookTarget
            .copy(player.pos)
            .addScaledVector(_camUp, 0.56 + roadVibY * 0.35)
            .addScaledVector(_camForward, -16.0);
          targetFov = 74 + fovCurve * 6.0;
        } else if (camMode === 'tcam') {
          // Reference-matched T-CAM POV + calibrated internal base (+2 cm, -14 cm, +1.0 deg) + user relative adjustments
          const tcamOff = resolveTcamOffset(settingsRef.current.tcamOffset);
          const tcamHeight = tcamOff.height;
          const tcamDepth = tcamOff.depth;
          const tcamPitchRad = (tcamOff.pitch * Math.PI) / 180;
          const tcamPitchLift = Math.tan(tcamPitchRad) * 14.24;
          _camPosTarget
            .copy(player.pos)
            .addScaledVector(_camUp, 1.01 + tcamHeight - camVertLongG * 0.005 + roadVibY)
            .addScaledVector(_camForward, -0.24 + tcamDepth - camLongG * 0.011);
          _camLookTarget
            .copy(player.pos)
            .addScaledVector(
              _camUp,
              0.27 + tcamHeight + tcamPitchLift - camVertLongG * 0.007 + roadVibY * 0.55
            )
            .addScaledVector(_camForward, 14 + tcamDepth)
            .addScaledVector(_right, -camSteer * 0.16 - camLatG * 0.006);
          targetFov = 73 + fovCurve * 7.5;

          // Larger, lower cockpit-anchored driver helmet dome at bottom center (never occludes steering wheel OLED display or horizon)
          const camLocalY = 1.01 + tcamHeight;
          const camLocalZ = 0.24 - tcamDepth;
          const camDownRad = Math.atan2(0.74 - tcamPitchLift, 14.24);
          const activeFovDeg = cameraInitialized ? camera.fov : targetFov;
          const halfVFovRad = (activeFovDeg * 0.5 * Math.PI) / 180;
          const bottomEdgeDownRad = camDownRad + halfVFovRad;
          const wheelScreenDz = camLocalZ + 0.41;
          const zHelmet = THREE.MathUtils.clamp(0.025 - tcamDepth * 0.22, -0.05, 0.08);
          const helmetDz = camLocalZ - zHelmet;

          if (wheelScreenDz <= 0.14 || helmetDz < 0.14) {
            player.rig.setTcamHelmetView(false);
          } else {
            const wheelGuardDownRad = Math.atan2(camLocalY - 0.474, wheelScreenDz);
            const targetTopDownRad = Math.max(
              wheelGuardDownRad + 0.005,
              bottomEdgeDownRad - 0.068
            );
            if (targetTopDownRad >= bottomEdgeDownRad - 0.003) {
              player.rig.setTcamHelmetView(false);
            } else {
              const helmetScale = THREE.MathUtils.clamp(
                0.96 + (helmetDz - 0.21) * 0.55,
                0.96,
                1.22
              );
              const tanTop = Math.tan(targetTopDownRad);
              // Enforce strict screen-height ceiling across the full upper-front 3D helmet silhouette
              const maxY0 = camLocalY - (helmetDz - 0.004 * helmetScale) * tanTop - 0.160 * helmetScale;
              const maxY1 = camLocalY - (helmetDz + 0.062 * helmetScale) * tanTop - 0.152 * helmetScale;
              const maxY2 = camLocalY - (helmetDz + 0.114 * helmetScale) * tanTop - 0.130 * helmetScale;
              const maxY3 = camLocalY - (helmetDz + 0.152 * helmetScale) * tanTop - 0.090 * helmetScale;
              const maxY4 = camLocalY - (helmetDz + 0.169 * helmetScale) * tanTop - 0.045 * helmetScale;
              const helmetCenterY = THREE.MathUtils.clamp(
                Math.min(maxY0, maxY1, maxY2, maxY3, maxY4),
                0.24,
                0.82
              );
              player.rig.setTcamHelmetView(
                true,
                helmetCenterY,
                zHelmet,
                helmetScale,
                player.steerAngle * 0.22,
                0.0
              );
            }
          }
        } else if (camMode === 'cockpit') {
          // Low visor-level POV inside Halo looking past central pillar & turning steering wheel
          _camPosTarget
            .copy(player.pos)
            .addScaledVector(_camUp, 0.66 - camVertLongG * 0.004 + roadVibY * 0.85)
            .addScaledVector(_camForward, 0.02 - camLongG * 0.009)
            .addScaledVector(_right, -camLatG * 0.011);
          _camLookTarget
            .copy(player.pos)
            .addScaledVector(_camUp, 0.50 - camVertLongG * 0.006 + roadVibY * 0.5)
            .addScaledVector(_camForward, 16)
            .addScaledVector(_right, -camSteer * 2.1 - camLatG * 0.06);
          targetFov = 68 + fovCurve * 8.0;
        } else {
          // Third-person Chase Camera behind the rear wing
          // In Simulation Mode, align chase heading toward velocity path so chassis yaw rotation & rear whip are clearly visible
          if (isPlayerSimCam) {
            const simForwardSpd = Math.max(8, Math.abs(player.speed));
            const simSlipRad = THREE.MathUtils.clamp(
              Math.atan2(player.latSpeed, simForwardSpd) * 0.86,
              -0.78,
              0.78
            );
            const targetChaseYaw = player.yaw - simSlipRad;
            if (!cameraInitialized) {
              simChaseYaw = targetChaseYaw;
            } else {
              let yawDiff = targetChaseYaw - simChaseYaw;
              while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
              while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
              simChaseYaw += yawDiff * (1 - Math.exp(-15.5 * dt));
            }
            _forward.set(-Math.sin(simChaseYaw), 0, -Math.cos(simChaseYaw));
            _right.crossVectors(_forward, _up).normalize();
            _camForward.copy(_forward).multiplyScalar(cosSlope).addScaledVector(_up, sinSlope);
            _camUp.copy(_up).multiplyScalar(cosSlope).addScaledVector(_forward, -sinSlope);
          }
          const simAeroSquat = isPlayerSimCam ? speedRatio * speedRatio * 0.048 : 0;
          _camPosTarget
            .copy(player.pos)
            .addScaledVector(
              _camUp,
              (isPlayerSimCam ? 2.11 - simAeroSquat : 2.18) - camVertLongG * 0.006 + roadVibY * 0.7
            )
            .addScaledVector(_camForward, -5.65 - camLongG * (isPlayerSimCam ? 0.042 : 0.06))
            .addScaledVector(
              _right,
              camSteer * (isPlayerSimCam ? 0.30 : 0.85) -
                camLatG * (isPlayerSimCam ? 0.020 : 0.075)
            );
          _camLookTarget
            .copy(player.pos)
            .addScaledVector(_camUp, (isPlayerSimCam ? 0.81 - simAeroSquat * 0.4 : 0.85) - camVertLongG * 0.007)
            .addScaledVector(_camForward, 12)
            .addScaledVector(_right, -camLatG * (isPlayerSimCam ? 0.015 : 0.045));
          targetFov = 59 + fovCurve * 9.5;
        }

        if (Math.abs(player.slopeRoll) > 0.0005) {
          const bankCamScale = camMode === 'chase' ? 0.38 : 0.68;
          _camUpBanked
            .copy(_camUp)
            .addScaledVector(_right, -Math.sin(player.slopeRoll) * bankCamScale)
            .normalize();
          camera.up.copy(_camUpBanked);
        } else {
          camera.up.set(0, 1, 0);
        }

        if (!cameraInitialized || !cameraMotion || isRearView || camMode === 'tcam' || camMode === 'cockpit') {
          camera.position.copy(_camPosTarget);
          camera.lookAt(_camLookTarget);
          cameraInitialized = true;
        } else {
          const dampFactor = isPlayerSimCam ? 25.0 : 14;
          camera.position.x = THREE.MathUtils.damp(camera.position.x, _camPosTarget.x, dampFactor, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _camPosTarget.y, dampFactor, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _camPosTarget.z, dampFactor, dt);
          camera.lookAt(_camLookTarget);
        }

        const nextFov =
          !cameraMotion || rearViewProjectionDirty || isRearView
            ? targetFov
            : THREE.MathUtils.damp(camera.fov, targetFov, 5.5, dt);
        if (rearViewProjectionDirty || Math.abs(nextFov - lastAppliedCameraFov) > 0.005) {
          camera.fov = nextFov;
          camera.updateProjectionMatrix();
          lastAppliedCameraFov = nextFov;
          rearViewProjectionDirty = false;
        } else if (camera.fov !== nextFov) {
          camera.fov = nextFov;
        }
        }

        // Keep sky dome centered on camera & directional shadow light aligned with TRACK_LIGHTING everywhere on elevation
        skyDome.position.set(camera.position.x, 0, camera.position.z);
        if (rainLines.visible) {
          const fallSpeed = 36 + rainIntensity * 14;
          const streakLen = 0.85 + rainIntensity * 0.65;
          const windX = 2.6;
          const camX = camera.position.x;
          const camY = camera.position.y;
          const camZ = camera.position.z;
          for (let r = 0; r < RAIN_COUNT; r++) {
            const idx3 = r * 3;
            let ly = rainLocalOffsets[idx3 + 1] - fallSpeed * dt;
            if (ly < -2) {
              ly += 22;
              rainLocalOffsets[idx3] = (Math.random() - 0.5) * 60;
              rainLocalOffsets[idx3 + 2] = (Math.random() - 0.5) * 60;
            }
            rainLocalOffsets[idx3 + 1] = ly;
            const px = camX + rainLocalOffsets[idx3];
            const py = camY + ly;
            const pz = camZ + rainLocalOffsets[idx3 + 2];
            const idx6 = r * 6;
            rainPositions[idx6] = px;
            rainPositions[idx6 + 1] = py;
            rainPositions[idx6 + 2] = pz;
            rainPositions[idx6 + 3] = px + windX * 0.03;
            rainPositions[idx6 + 4] = py - streakLen;
            rainPositions[idx6 + 5] = pz;
          }
          rainPosAttr.needsUpdate = true;
        }

        // Update subtle water spray wake behind cars in rain/wet conditions (skipped entirely when dry)
        const sprayWet =
          phase !== 'countdown' && settingsRef.current.graphics?.preset !== 'low'
            ? THREE.MathUtils.clamp((trackWetness - 0.12) * 1.1 + rainIntensity * 0.35, 0, 1)
            : 0;
        if (sprayWet <= 0.04) {
          if (sprayPoints.visible || sprayDirty) {
            sprayAges.fill(-99);
            sprayAlphas.fill(0);
            sprayAlphaAttr.needsUpdate = true;
            sprayPoints.visible = false;
            sprayDirty = false;
          }
        } else if (!pausedRef.current && currScreen !== 'results') {
          const camX = camera.position.x;
          const camZ = camera.position.z;
          const sprayPreset = settingsRef.current.graphics?.preset ?? 'medium';
          const maxActiveSprayCars =
            sprayPreset === 'low' ? 4 : sprayPreset === 'medium' ? 7 : MAX_SPRAY_CARS;
          const carCount = Math.min(MAX_SPRAY_CARS, racers.length);
          let activeSprayCars = 0;
          for (let i = 0; i < carCount; i++) {
            const car = racers[i];
            const spd = car.speed * TRACK_DISPLACEMENT_SCALE;
            const cdx = car.pos.x - camX;
            const cdz = car.pos.z - camZ;
            const activeForCar =
              (car.isPlayer || activeSprayCars < maxActiveSprayCars) &&
              (car.isPlayer ||
                (car.aiFinishStage !== 'retired' && car.aiFinishStage !== 'fading')) &&
              car.speed > 12 &&
              cdx * cdx + cdz * cdz < (isMobileViewport ? 10500 : 14500);
            const baseIdx = i * SPRAY_PER_CAR;

            if (!activeForCar) {
              if (sprayAges[baseIdx] > -50) {
                for (let p = 0; p < SPRAY_PER_CAR; p++) {
                  sprayAges[baseIdx + p] = -99;
                  sprayAlphas[baseIdx + p] = 0;
                }
              }
              continue;
            }

            activeSprayCars++;
            const speedFactor = car.speed >= 67 ? 1 : (car.speed - 12) / 55;
            const baseAlpha = (0.20 + 0.08 * speedFactor) * sprayWet;
            const fx = carFx[i];
            const fz = carFz[i];
            const rx = -fz;
            const rz = fx;
            const inheritVel = spd * 0.44;
            const liftBase = 0.8 + speedFactor * 0.85;
            const liftSpread = speedFactor * 0.45;

            for (let p = 0; p < SPRAY_PER_CAR; p++) {
              const idx = baseIdx + p;
              const idx3 = idx * 3;
              let age = sprayAges[idx];
              if (age < -50) {
                sprayAges[idx] = -((p / SPRAY_PER_CAR) * 0.26);
                sprayAlphas[idx] = 0;
                continue;
              }
              if (age < 0) {
                age += dt;
                sprayAges[idx] = age;
                if (age < 0) {
                  sprayAlphas[idx] = 0;
                  continue;
                }
              }

              age += dt;
              sprayAges[idx] = age;
              const maxAge = sprayMaxAges[idx];
              if (age >= maxAge || sprayAlphas[idx] === 0) {
                const emitterSlot = p % 3;
                const lat =
                  emitterSlot === 0
                    ? -0.76
                    : emitterSlot === 1
                      ? 0.76
                      : (Math.random() - 0.5) * 0.36;
                const backDist = 1.95 + Math.random() * 0.35;
                const latJitter = lat + (Math.random() - 0.5) * 0.16;
                sprayPositions[idx3] = car.pos.x - fx * backDist + rx * latJitter;
                sprayPositions[idx3 + 1] = car.pos.y + 0.14 + Math.random() * 0.16;
                sprayPositions[idx3 + 2] = car.pos.z - fz * backDist + rz * latJitter;

                const outSign = lat === 0 ? (Math.random() < 0.5 ? -1 : 1) : Math.sign(lat);
                const outPush = outSign * (0.38 + Math.random() * 0.58);
                sprayVelocities[idx3] = fx * inheritVel + rx * outPush;
                sprayVelocities[idx3 + 1] = liftBase + Math.random() * liftSpread;
                sprayVelocities[idx3 + 2] = fz * inheritVel + rz * outPush;
                sprayMaxAges[idx] = 0.24 + Math.random() * 0.12;
                age = 0.001;
                sprayAges[idx] = age;
              } else {
                sprayPositions[idx3] += sprayVelocities[idx3] * dt;
                sprayPositions[idx3 + 1] += sprayVelocities[idx3 + 1] * dt;
                sprayPositions[idx3 + 2] += sprayVelocities[idx3 + 2] * dt;
                sprayVelocities[idx3 + 1] -= 2.2 * dt;
              }

              const life = age >= maxAge ? 1 : age / maxAge;
              sprayAlphas[idx] = 4 * life * (1 - life) * baseAlpha;
              spraySizes[idx] = 1.15 + life * 1.25;
            }
          }
          sprayPoints.visible = activeSprayCars > 0;
          if (activeSprayCars > 0 || sprayDirty) {
            sprayPosAttr.needsUpdate = true;
            sprayAlphaAttr.needsUpdate = true;
            spraySizeAttr.needsUpdate = true;
            sprayDirty = activeSprayCars > 0;
          }
        }
        if (!isSoftwareGl) {
          const sunMovedSq =
            (player.pos.x - lastSunPosX) * (player.pos.x - lastSunPosX) +
            (player.pos.z - lastSunPosZ) * (player.pos.z - lastSunPosZ);
          if (!Number.isFinite(sunMovedSq) || sunMovedSq > 0.25) {
            lastSunPosX = player.pos.x;
            lastSunPosZ = player.pos.z;
            const [sunOx, sunOy, sunOz] = TRACK_LIGHTING.sunOffset;
            sunLight.position.set(player.pos.x + sunOx, player.pos.y + sunOy, player.pos.z + sunOz);
            sunLight.target.position.copy(player.pos);
          }
          // Distance-based dynamic castShadow culling for packed starts (zero material cloning)
          packedOptFrameCount++;
          if (lastAppliedRaceShadows && (packedOptFrameCount & 3) === 1) {
            const shPreset = settingsRef.current.graphics?.preset ?? 'medium';
            const maxAiCasters = shPreset === 'low' ? 0 : shPreset === 'medium' ? 5 : 10;
            const maxDistSq = shPreset === 'low' ? 0 : shPreset === 'medium' ? 676 : 2304;
            let aiCastersUsed = 0;
            for (let si = 0; si < racers.length; si++) {
              const rc = racers[si];
              if (rc.isPlayer) {
                rc.rig.setCastShadow(true);
                continue;
              }
              if (aiCastersUsed >= maxAiCasters || !rc.rig.root.visible) {
                rc.rig.setCastShadow(false);
                continue;
              }
              const sdx = rc.pos.x - player.pos.x;
              const sdz = rc.pos.z - player.pos.z;
              const inRange = sdx * sdx + sdz * sdz <= maxDistSq;
              rc.rig.setCastShadow(inRange);
              if (inRange) aiCastersUsed++;
            }
          }
        }
        if (nightFillLight) {
          nightFillLight.position.set(
            player.pos.x - Math.sin(player.yaw) * 12,
            player.pos.y + 11,
            player.pos.z - Math.cos(player.yaw) * 12
          );
        }

        // 5. Emit Throttled UI Telemetry (~11.8 Hz, standings/minimap ~5.9 Hz, zero-GC pools) & sync 3D steering wheel screen
        const needsFinishCapture = raceFinished && !resultsCaptured;
        const shouldEmitTelemetry =
          !isPaused || needsFinishCapture || (phase === 'finished' && !finishedNotified);
        if (shouldEmitTelemetry) {
          telemetryAccumulator += dt;
        }
        if (
          shouldEmitTelemetry &&
          (telemetryAccumulator >= 0.085 || needsFinishCapture || (phase === 'finished' && !finishedNotified))
        ) {
          telemetryAccumulator = 0;
          const refreshHeavyTables =
            telemetryEmitCount === 0 ||
            telemetryEmitCount % 2 === 0 ||
            needsFinishCapture ||
            phase === 'finished' ||
            phase === 'countdown' ||
            cachedStandingsEmission.length === 0;
          telemetryEmitCount += 1;

          const playerCurrentLapMs =
            phase === 'countdown' || !player.hasCrossedStartLine
              ? 0
              : Math.max(0, raceElapsedMs - player.lapStartMs);

          let standings: StandingsEntry[] = cachedStandingsEmission;
          if (refreshHeavyTables) {
            if (sessionTypeRef.current === 'qualifying' && aiQualiBenchmarks.length > 0) {
              const playerProgress = player.hasCrossedStartLine
                ? Math.max(0, Math.min(1, player.totalProgress))
                : 0;
              let playerSortMs: number;
              if (player.finished && (player.bestLapMs || player.lastLapMs)) {
                playerSortMs =
                  player.bestLapMs ?? player.lastLapMs ?? Math.round(estimatedRefLapMs * 1.04);
              } else if (playerProgress >= 0.06 && playerCurrentLapMs > 1500) {
                const rawProj = playerCurrentLapMs / playerProgress;
                const blend = THREE.MathUtils.clamp((playerProgress - 0.06) / 0.22, 0, 1);
                playerSortMs = Math.round(
                  THREE.MathUtils.lerp(estimatedRefLapMs * 0.995, rawProj, blend)
                );
              } else {
                playerSortMs = Math.round(estimatedRefLapMs * 1.01);
              }

              const totalQualiRows = aiQualiBenchmarks.length + 1;
              while (qualiRawSortPool.length < totalQualiRows) {
                qualiRawSortPool.push({
                  id: '',
                  code: '',
                  name: '',
                  flagCode: '',
                  teamId: '',
                  teamName: '',
                  teamColor: '',
                  teamFlagCode: '',
                  isPlayer: false,
                  posted: false,
                  sortMs: 0,
                  displayLapMs: null,
                });
              }
              qualiRawSortPool.length = totalQualiRows;
              for (let aiIdx = 0; aiIdx < aiQualiBenchmarks.length; aiIdx++) {
                const ai = aiQualiBenchmarks[aiIdx];
                const posted = phase === 'finished' || raceElapsedMs >= ai.postAtMs;
                const slot = qualiRawSortPool[aiIdx];
                slot.id = ai.id;
                slot.code = ai.code;
                slot.name = ai.name;
                slot.flagCode = ai.flagCode;
                slot.teamId = ai.teamId;
                slot.teamName = ai.teamName;
                slot.teamColor = ai.teamColor;
                slot.teamFlagCode = ai.teamFlagCode;
                slot.isPlayer = false;
                slot.posted = posted;
                slot.sortMs = posted ? ai.lapTimeMs : 9_000_000 - ai.paceFactor * 100_000;
                slot.displayLapMs = posted ? ai.lapTimeMs : null;
              }
              const pSlot = qualiRawSortPool[aiQualiBenchmarks.length];
              pSlot.id = player.id;
              pSlot.code = player.code;
              pSlot.name = player.name;
              pSlot.flagCode = player.flagCode;
              pSlot.teamId = player.teamId;
              pSlot.teamName = player.teamName;
              pSlot.teamColor = player.teamColor;
              pSlot.teamFlagCode = player.teamFlagCode;
              pSlot.isPlayer = true;
              pSlot.posted = player.finished;
              pSlot.sortMs = playerSortMs;
              pSlot.displayLapMs = player.finished
                ? player.bestLapMs ?? player.lastLapMs ?? playerSortMs
                : playerCurrentLapMs > 0
                  ? playerCurrentLapMs
                  : null;

              qualiRawSortPool.sort(compareQualiRawSortRows);
              const poleTimeMs = qualiRawSortPool[0]?.sortMs ?? playerSortMs;

              while (qualiStandingsPool.length < totalQualiRows) {
                qualiStandingsPool.push({
                  id: '',
                  code: '',
                  name: '',
                  flagCode: '',
                  teamId: '',
                  teamName: '',
                  teamColor: '',
                  teamFlagCode: '',
                  position: 1,
                  lap: 1,
                  progress: 0,
                  gapSeconds: 0,
                  isPlayer: false,
                  finished: false,
                  finishTimeMs: 0,
                  bestLapMs: null,
                });
              }
              qualiStandingsPool.length = totalQualiRows;
              for (let idx = 0; idx < totalQualiRows; idx++) {
                const row = qualiRawSortPool[idx];
                const dst = qualiStandingsPool[idx];
                dst.id = row.id;
                dst.code = row.code;
                dst.name = row.name;
                dst.flagCode = row.flagCode;
                dst.teamId = row.teamId;
                dst.teamName = row.teamName;
                dst.teamColor = row.teamColor;
                dst.teamFlagCode = row.teamFlagCode;
                dst.position = idx + 1;
                dst.lap = 1;
                dst.progress = row.posted ? 1 : 0;
                dst.gapSeconds = Math.max(0, (row.sortMs - poleTimeMs) / 1000);
                dst.isPlayer = row.isPlayer;
                dst.finished = row.posted;
                dst.finishTimeMs = row.displayLapMs ?? 0;
                dst.bestLapMs = row.displayLapMs;
              }
              if (phase === 'finished') {
                standings = qualiStandingsPool.map((s) => ({ ...s }));
              } else {
                emitFlipStandings = !emitFlipStandings;
                standings = syncEmitBuffer(
                  qualiStandingsPool,
                  emitFlipStandings ? qualiStandingsEmitA : qualiStandingsEmitB
                );
              }
            } else {
              for (let i = 0; i < racers.length; i++) {
                sortedRacers[i] = racers[i];
              }
              sortedRacers.sort(compareRacersForStandings);

              const leader = sortedRacers[0];
              for (let idx = 0; idx < sortedRacers.length; idx++) {
                const r = sortedRacers[idx];
                const distGapMeters = Math.max(
                  0,
                  (leader.totalProgress - r.totalProgress) * activeTrack.totalLength
                );
                const approxSpeed = Math.max(42, r.speed || 65) * TRACK_DISPLACEMENT_SCALE;
                const gapSeconds =
                  idx === 0
                    ? 0
                    : r.finished && leader.finished
                    ? (r.finishTimeMs - leader.finishTimeMs) / 1000
                    : distGapMeters / approxSpeed;

                const slot = raceStandingsPool[idx];
                slot.id = r.id;
                slot.code = r.code;
                slot.name = r.name;
                slot.flagCode = r.flagCode;
                slot.teamId = r.teamId;
                slot.teamName = r.teamName;
                slot.teamColor = r.teamColor;
                slot.teamFlagCode = r.teamFlagCode;
                slot.position = idx + 1;
                slot.lap = r.lap;
                slot.progress = r.totalProgress;
                slot.gapSeconds = gapSeconds;
                slot.isPlayer = r.isPlayer;
                slot.finished = r.finished;
                slot.finishTimeMs = r.finishTimeMs;
                slot.bestLapMs = r.bestLapMs;
              }
              if (phase === 'finished') {
                standings = raceStandingsPool.map((s) => ({ ...s }));
              } else {
                emitFlipStandings = !emitFlipStandings;
                standings = syncEmitBuffer(
                  raceStandingsPool,
                  emitFlipStandings ? raceStandingsEmitA : raceStandingsEmitB
                );
              }
            }
            cachedStandingsEmission = standings;
          }

          let playerEntry: StandingsEntry | undefined = standings[0];
          for (let si = 0; si < standings.length; si++) {
            if (standings[si].isPlayer) {
              playerEntry = standings[si];
              break;
            }
          }
          if (playerEntry) {
            const playerSample = activeTrack.samples[player.sampleIndex];
            const kph = pitState === 'servicing' ? 0 : Math.round(Math.abs(player.speed) * 3.6);
            const playerGearRatioScale =
              settingsRef.current.carSetup.gearing === 'short'
                ? 0.978
                : settingsRef.current.carSetup.gearing === 'long'
                  ? 1.022
                  : 1.0;
            let gear: number;
            let rawRpm: number;
            if (phase === 'countdown') {
              gear = 1;
              rawRpm = inputRef.current.throttle ? 10500 : 4000;
            } else if (pitState === 'servicing') {
              gear = 1;
              rawRpm = 6000;
            } else {
              const res = getGearAndRpm(
                kph / playerGearRatioScale,
                playerGear,
                inputRef.current.throttle,
                _gearRpmOut
              );
              gear = res.gear;
              rawRpm = res.rpm;
            }
            const rpm =
              phase === 'racing' && pitState === 'track'
                ? THREE.MathUtils.clamp(
                    rawRpm +
                      getTopGearRpmBreath(gear, inputRef.current.throttle, raceElapsedMs),
                    4800,
                    12700
                  )
                : rawRpm;

            latestPlayerDashGear = gear;
            latestPlayerDashKph = kph;
            player.rig.setDashboardTelemetry(gear, kph, rpm);

            // Optional decoupled LAN state publish + interpolated remote peer sync (zero overhead when inactive)
            const activeLan = lanBridgeRef.current;
            if (activeLan) {
              activeLan.sampleLocalState({
                x: player.pos.x,
                y: player.pos.y,
                z: player.pos.z,
                yaw: player.yaw,
                speed: player.speed,
                gear,
                compound: player.tireCompound,
              });

              const roster = activeLan.getRemoteRoster();
              _lanPresentSlots.clear();
              const sampleNowMs = performance.now();
              for (let ri = 0; ri < roster.length; ri++) {
                const peer = roster[ri];
                _lanPresentSlots.add(peer.slotIndex);
                let entry = remoteLanRigs.get(peer.slotIndex);
                if (!entry) {
                  const factoryTeam =
                    DEFAULT_TEAMS.find((tm) => tm.id === peer.liveryId) ??
                    DEFAULT_TEAMS[peer.slotIndex % DEFAULT_TEAMS.length];
                  const lanTeam: TeamConfig = {
                    ...factoryTeam,
                    liveryLayers: getDefaultLiveryLayers(factoryTeam.id),
                  };
                  const lanDriver = {
                    ...factoryTeam.drivers[0],
                    id: `lan-${peer.slotIndex}`,
                    name: peer.name,
                    code: peer.name.slice(0, 3).toUpperCase(),
                    flagCode: peer.flagCode,
                  };
                  const rRig = createF1CarRig(
                    lanTeam,
                    lanDriver,
                    shadowTex,
                    !isSoftwareGl,
                    false,
                    peer.compound,
                    settingsRef.current.haloEnabled,
                    true,
                    !isMobileViewport,
                    false
                  );
                  rRig.root.visible = false;
                  scene.add(rRig.root);
                  entry = {
                    slotIndex: peer.slotIndex,
                    rig: rRig,
                    compound: peer.compound,
                    lastX: 0,
                    lastZ: 0,
                  };
                  remoteLanRigs.set(peer.slotIndex, entry);
                }

                const remoteState = activeLan.sampleRemoteState(peer.slotIndex, sampleNowMs);
                if (remoteState) {
                  entry.rig.root.visible = !remoteState.stale;
                  entry.rig.root.position.set(remoteState.x, remoteState.y, remoteState.z);
                  entry.rig.root.rotation.set(0, remoteState.yaw, 0);
                  entry.rig.spinWheels(remoteState.speed * (1 / 60));
                  if (entry.compound !== remoteState.compound) {
                    entry.compound = remoteState.compound;
                    entry.rig.setTireCompound(remoteState.compound);
                  }
                  entry.lastX = remoteState.x;
                  entry.lastZ = remoteState.z;
                } else {
                  entry.rig.root.visible = false;
                }
              }
              remoteLanRigs.forEach((entry, slotIdx) => {
                if (!_lanPresentSlots.has(slotIdx)) {
                  entry.rig.root.visible = false;
                }
              });
            }

            let minimapDots = cachedMinimapDotsEmission;
            if (refreshHeavyTables || cachedMinimapDotsEmission.length === 0) {
              for (let i = 0; i < racers.length; i++) {
                const r = racers[i];
                activeTrack.worldToMinimapInto(r.pos.x, r.pos.z, _minimapOut);
                const dot = minimapDotsPool[i];
                dot.id = r.id;
                dot.x = _minimapOut.x;
                dot.y = _minimapOut.y;
                dot.isPlayer = r.isPlayer;
                dot.color = r.isPlayer ? '#ff2424' : '#4b5563';
              }
              emitFlipMinimap = !emitFlipMinimap;
              minimapDots = syncEmitBuffer(
                minimapDotsPool,
                emitFlipMinimap ? minimapDotsEmitA : minimapDotsEmitB
              );
              cachedMinimapDotsEmission = minimapDots;
            }

            if (
              player.sectors[0] !== cachedSectorsEmission[0] ||
              player.sectors[1] !== cachedSectorsEmission[1] ||
              player.sectors[2] !== cachedSectorsEmission[2]
            ) {
              cachedSectorsEmission = [player.sectors[0], player.sectors[1], player.sectors[2]];
            }
            if (
              player.bestSectors[0] !== cachedBestSectorsEmission[0] ||
              player.bestSectors[1] !== cachedBestSectorsEmission[1] ||
              player.bestSectors[2] !== cachedBestSectorsEmission[2]
            ) {
              cachedBestSectorsEmission = [
                player.bestSectors[0],
                player.bestSectors[1],
                player.bestSectors[2],
              ];
            }

            const currentLapMs = playerCurrentLapMs;

            const playerOnPit = activeTrack.isOnPitSurface(
              playerLatestT,
              playerLatestLat,
              player.inPitTunnel
            );
            const playerTrackDry = trackWetness <= 0.16 && rainIntensity <= 0.15;
            const isRaceSession = sessionTypeRef.current === 'race';
            const playerDrsLapUnlocked = !isRaceSession || player.lap >= 2;
            const playerDrsEligible =
              !isRaceSession ||
              player.drsActive ||
              (player.drsDetectedZone === playerSample.drsZone && player.drsDetectedEligible);
            const playerDrsAvailable =
              phase === 'racing' &&
              playerTrackDry &&
              playerSample.drsZone > 0 &&
              playerDrsLapUnlocked &&
              kph > 135 &&
              pitState === 'track' &&
              !player.inPitTunnel &&
              !(playerOnPit && isOnPitSide(playerLatestLat, 14.1)) &&
              playerDrsEligible;

            const activeWeatherCond: TrackCondition =
              trackWetness > 0.58 ? 'wet' : trackWetness > 0.16 ? 'damp' : 'dry';

            onTelemetryRef.current({
              phase,
              lightsCount,
              launchStatus,
              position: playerEntry.position,
              totalCars: standings.length,
              lap: player.lap,
              totalLaps: sessionTypeRef.current === 'race' ? totalLapsRef.current : 1,
              speedKph: kph,
              rpm,
              gear,
              drsAvailable: playerDrsAvailable,
              drsActive: player.drsActive,
              currentLapMs,
              bestLapMs: player.bestLapMs,
              lastLapMs: player.lastLapMs,
              sectors: cachedSectorsEmission,
              bestSectors: cachedBestSectorsEmission,
              standings,
              minimapDots,
              offTrack: Math.abs(playerLatestLat) > activeTrack.halfWidth + 1.25 && !playerOnPit,
              pitState,
              pitTimerMs: Math.max(0, Math.round(pitTimerSec * 1000)),
              activeCompound: player.tireCompound,
              tireWearPct: Math.round(player.tireWear * 100),
              pitSpeedLimitKph: PIT_SPEED_LIMIT_KPH,
              weatherCondition: activeWeatherCond,
              isRaining: rainIntensity > 0.15,
              formationSpeedLimitKph: FORMATION_SPEED_LIMIT_KPH,
              formationOverspeed: phase === 'formation' && formationOverspeed,
              formationApproachingBox: phase === 'formation' && formationApproachingBox,
              formationInBox: phase === 'formation' && formationInBox,
              formationTireTemp: phase === 'formation' ? formationTireTemp : undefined,
              aiWinner: raceAiWinner,
            });

            // Capture final standings & lap time once at exact finish-line crossing (zero duplicate events during coast)
            if (raceFinished && !resultsCaptured) {
              resultsCaptured = true;
              capturedFinishStandings = standings.map((s) => ({ ...s }));
              capturedRecordedLapMs =
                player.bestLapMs ?? player.lastLapMs ?? Math.round(estimatedRefLapMs * 1.04);
            }

            if (phase === 'finished' && !finishedNotified) {
              finishedNotified = true;
              const finalStandings = capturedFinishStandings ?? standings;
              const recordedLapMs =
                capturedRecordedLapMs ||
                player.bestLapMs ||
                player.lastLapMs ||
                Math.round(estimatedRefLapMs * 1.04);
              if (sessionTypeRef.current === 'qualifying') {
                onQualifyingFinishedRef.current?.(
                  recordedLapMs,
                  estimatedRefLapMs,
                  activeWeatherCond,
                  aiQualiBenchmarks
                );
              } else if (sessionTypeRef.current === 'timeTrial') {
                onTimeTrialFinishedRef.current?.(recordedLapMs, activeTrack.totalLength);
              } else {
                onRaceFinishedRef.current(finalStandings);
              }
            }
          }
        }

        // Lightweight adaptive mobile pixelRatio governor for consistent WebView frame pacing
        if (isMobileViewport && !isSoftwareGl && !isPaused && typeof performance !== 'undefined') {
          const activeGovernorResScale = settingsRef.current.graphics?.resolutionScale ?? 'normal';
          const activeGovernorFpsLimit = settingsRef.current.graphics?.fpsLimit ?? 60;
          const nowMs = performance.now();
          const rawFrameMs = nowMs - lastPerfNowMs;
          lastPerfNowMs = nowMs;
          if (rawFrameMs > 2 && rawFrameMs < 200) {
            perfFrameMsEma += (rawFrameMs - perfFrameMsEma) * 0.08;
            const dprSec = rawFrameMs * 0.001;
            const maxAllowedPr = resolveTargetPixelRatio(
              isSoftwareGl,
              isMobileViewport,
              activeGovernorResScale
            );
            const slowThresholdMs = activeGovernorFpsLimit === 30 ? 42 : 26;
            const fastThresholdMs = activeGovernorFpsLimit === 30 ? 35 : 18;
            if (perfFrameMsEma > slowThresholdMs && lastPixelRatio > 0.875) {
              perfSlowAccum += dprSec;
              perfFastAccum = 0;
              if (perfSlowAccum >= 1.4) {
                perfSlowAccum = 0;
                const nextPr = Math.max(0.875, Math.round((lastPixelRatio - 0.125) * 8) / 8);
                if (nextPr !== lastPixelRatio) {
                  lastPixelRatio = nextPr;
                  activeRenderer.setPixelRatio(nextPr);
                  sprayMat.uniforms.uHeightHalf.value = Math.max(120, lastSizeH * nextPr * 0.5);
                }
              }
            } else if (perfFrameMsEma < fastThresholdMs && lastPixelRatio < maxAllowedPr) {
              perfFastAccum += dprSec;
              perfSlowAccum = 0;
              if (perfFastAccum >= 4.0) {
                perfFastAccum = 0;
                const nextPr = Math.min(
                  maxAllowedPr,
                  Math.round((lastPixelRatio + 0.125) * 8) / 8
                );
                if (nextPr !== lastPixelRatio) {
                  lastPixelRatio = nextPr;
                  activeRenderer.setPixelRatio(nextPr);
                  sprayMat.uniforms.uHeightHalf.value = Math.max(120, lastSizeH * nextPr * 0.5);
                }
              }
            } else {
              perfSlowAccum = Math.max(0, perfSlowAccum - dprSec * 0.5);
              perfFastAccum = 0;
            }
          }
        }

        const rvMeasureThisFrame =
          !rearViewFirstDebugLogged && rearViewDebugFrameStartMs > 0 && rearViewActiveRef.current;
        const rvPreRenderMs =
          rvMeasureThisFrame && typeof performance !== 'undefined' ? performance.now() : 0;
        activeRenderer.render(scene, camera);
        if (currScreen === 'racing' && !firstGridFrameRendered) {
          firstGridFrameRendered = true;
          if (postStartVisualSyncPending) {
            postStartVisualSyncPending = false;
            if (!disposed) {
              requestAnimationFrame(() => {
                if (disposed) return;
                try {
                  applyPlayerStartingCompound(settingsRef.current.tireCompound);
                  const pCar = racers[playerRacerIndex] || racers[0];
                  if (pCar) {
                    const isSoloHotlap = sessionTypeRef.current !== 'race';
                    pCar.rig.setSteerAngle(0);
                    pCar.rig.setSuspensionAttitude(0, 0);
                    const startGear = isSoloHotlap ? 6 : 1;
                    const startKph = isSoloHotlap ? Math.round(pCar.speed * 3.6) : 0;
                    latestPlayerDashGear = startGear;
                    latestPlayerDashKph = startKph;
                    pCar.rig.setDashboardTelemetry(
                      startGear,
                      startKph,
                      isSoloHotlap ? 10500 : 4000
                    );
                  }
                } catch (err) {
                  console.warn('[RaceStart] Deferred grid visual sync warning:', err);
                }
              });
            }
          }
          if (deferRaceAudioUnlockUntilAfterGrid) {
            deferRaceAudioUnlockUntilAfterGrid = false;
            if (!disposed && !postGridAudioRafId) {
              postGridAudioRafId = requestAnimationFrame(() => {
                postGridAudioRafId = 0;
                if (disposed || screenRef.current !== 'racing') return;
                try {
                  raceAudio.setRaceActive(!pausedRef.current);
                  raceAudio.unlock();
                } catch {
                  // Ignore audio unlock errors
                }
              });
            }
          }
          if (deferBgAiUntilFirstGridFrame) {
            deferBgAiUntilFirstGridFrame = false;
            if (!fullGridHydrated && !disposed) {
              scheduleBackgroundAiCars();
            }
          }
          if (deferRearWarmupUntilAfterGrid) {
            deferRearWarmupUntilAfterGrid = false;
            if (!rearViewWarmupDone && !disposed && !rearWarmupDelayTimerId) {
              rearWarmupDelayTimerId = window.setTimeout(() => {
                rearWarmupDelayTimerId = 0;
                if (screenRef.current === 'racing' && !pausedRef.current) {
                  runDeferredRearViewWarmup();
                }
              }, 1100);
            }
          }
        }
        if (rvMeasureThisFrame && typeof performance !== 'undefined') {
          const rvPostRenderMs = performance.now();
          rearViewFirstDebugLogged = true;
          const timing = {
            setupMs: Number((rvPreRenderMs - rearViewDebugFrameStartMs).toFixed(2)),
            renderMs: Number((rvPostRenderMs - rvPreRenderMs).toFixed(2)),
            totalMs: Number((rvPostRenderMs - rearViewDebugFrameStartMs).toFixed(2)),
            preset: settingsRef.current.graphics?.preset ?? 'medium',
            far: camera.far,
            shadowAutoUpdate: activeRenderer.shadowMap.autoUpdate,
          };
          (window as unknown as { __fgpRearViewFirstFrame?: typeof timing }).__fgpRearViewFirstFrame = timing;
          console.debug('[RearView firstFrame]', timing);
        }

        // Single closest floating AI driver label (GPU translate3d, every frame, light exponential smoothing)
        const singleLabelEl = singleAiLabelElRef.current;
        if (singleLabelEl) {
          const labelsOn =
            settingsRef.current.aiLabelsEnabled &&
            !pausedRef.current &&
            screenRef.current === 'racing' &&
            !lanBridgeRef.current &&
            lastSizeW > 0 &&
            lastSizeH > 0;

          if (!labelsOn) {
            hideSingleAiLabel();
          } else {
            const maxDist = isMobileViewport ? 48 : 58;
            const maxDistSq = maxDist * maxDist;
            const fullDist = 26;
            const minCamDistSq = 4.0;
            const marginX = 48;
            const marginTop = 58;
            const marginBottom = 74;

            let bestCar: RacerEntity | null = null;
            let bestDistSq = maxDistSq + 1;
            let bestSx = 0;
            let bestSy = 0;

            const playerCar = racers[playerRacerIndex] || racers[0];
            if (playerCar && playerCar.isPlayer) {
              for (let i = 0; i < racers.length; i++) {
                const car = racers[i];
                if (car.isPlayer || car.aiFinishStage === 'retired') continue;

                const dx = car.pos.x - playerCar.pos.x;
                const dz = car.pos.z - playerCar.pos.z;
                const distSq = dx * dx + dz * dz;
                if (distSq > maxDistSq || distSq >= bestDistSq) continue;

                const cdx = car.pos.x - camera.position.x;
                const cdy = car.pos.y + 1.9 - camera.position.y;
                const cdz = car.pos.z - camera.position.z;
                if (cdx * cdx + cdy * cdy + cdz * cdz < minCamDistSq) continue;

                _labelProjVec.set(car.pos.x, car.pos.y + 1.95, car.pos.z);
                _labelProjVec.project(camera);
                if (_labelProjVec.z < -1 || _labelProjVec.z > 1) continue;

                const sx = (_labelProjVec.x * 0.5 + 0.5) * lastSizeW;
                const sy = (-_labelProjVec.y * 0.5 + 0.5) * lastSizeH;
                if (
                  sx < marginX ||
                  sx > lastSizeW - marginX ||
                  sy < marginTop ||
                  sy > lastSizeH - marginBottom
                ) {
                  continue;
                }

                bestCar = car;
                bestDistSq = distSq;
                bestSx = sx;
                bestSy = sy;
              }
            }

            if (!bestCar) {
              hideSingleAiLabel();
            } else {
              const switchedCar = bestCar.id !== activeAiLabelId;
              const wasHidden = !activeAiLabelVisible;
              if (switchedCar) {
                activeAiLabelId = bestCar.id;
                closestAiLabelHandleRef.current?.setDriver({
                  id: bestCar.id,
                  code: bestCar.code,
                  flagCode: bestCar.flagCode,
                });
              }

              if (switchedCar || wasHidden) {
                smoothAiLabelX = bestSx;
                smoothAiLabelY = bestSy;
              } else {
                const alpha = 1 - Math.exp(-26 * dt);
                smoothAiLabelX += (bestSx - smoothAiLabelX) * alpha;
                smoothAiLabelY += (bestSy - smoothAiLabelY) * alpha;
              }

              const dist = Math.sqrt(bestDistSq);
              const tFade =
                dist <= fullDist
                  ? 1
                  : Math.max(0, 1 - (dist - fullDist) / (maxDist - fullDist));
              const smoothOpacity = Math.round(tFade * tFade * (3 - 2 * tFade) * 100) / 100;
              const scale =
                Math.round(Math.max(0.84, Math.min(1.0, 1.06 - dist * 0.0032)) * 1000) / 1000;

              if (
                switchedCar ||
                wasHidden ||
                Math.abs(smoothAiLabelX - lastAiLabelWrittenX) >= 0.1 ||
                Math.abs(smoothAiLabelY - lastAiLabelWrittenY) >= 0.1 ||
                Math.abs(scale - lastAiLabelScale) >= 0.003
              ) {
                singleLabelEl.style.transform = `translate3d(${smoothAiLabelX.toFixed(1)}px, ${smoothAiLabelY.toFixed(1)}px, 0) translate(-50%, -100%) scale(${scale.toFixed(3)})`;
                lastAiLabelWrittenX = smoothAiLabelX;
                lastAiLabelWrittenY = smoothAiLabelY;
                lastAiLabelScale = scale;
              }
              if (smoothOpacity !== lastAiLabelOpacity) {
                singleLabelEl.style.opacity = String(smoothOpacity);
                lastAiLabelOpacity = smoothOpacity;
              }
              activeAiLabelVisible = smoothOpacity > 0;
            }
          }
        }

        // Crisp 2D DOM digit overlay locked over steering wheel OLED cards in T-CAM only
        const wheelOverlayEl = tcamWheelOverlayRef.current;
        if (wheelOverlayEl) {
          const activeCamForWheel = tcamPreviewActiveRef.current
            ? 'tcam'
            : settingsRef.current.cameraMode;
          const showWheelOverlay =
            activeCamForWheel === 'tcam' &&
            screenRef.current === 'racing' &&
            !pausedRef.current &&
            !rearViewActiveRef.current &&
            !photoModeActiveRef.current &&
            lastSizeW > 0 &&
            lastSizeH > 0;

          const pCarForWheel = racers[playerRacerIndex] || racers[0];
          if (!showWheelOverlay || !pCarForWheel || !pCarForWheel.isPlayer) {
            hideTcamWheelOverlay();
          } else {
            const swGroup = pCarForWheel.rig.steeringWheelGroup;
            // Lower card row of wheelScreenGeo (PlaneGeometry 0.138 x 0.078 translated to y=0.018, z=0.0205)
            _wheelCenterVec.set(0, 0.0115, 0.0205);
            _wheelLeftVec.set(-0.069, 0.0115, 0.0205);
            _wheelRightVec.set(0.069, 0.0115, 0.0205);
            swGroup.localToWorld(_wheelCenterVec).project(camera);
            swGroup.localToWorld(_wheelLeftVec).project(camera);
            swGroup.localToWorld(_wheelRightVec).project(camera);

            const cx = (_wheelCenterVec.x * 0.5 + 0.5) * lastSizeW;
            const cy = (-_wheelCenterVec.y * 0.5 + 0.5) * lastSizeH;
            const lx = (_wheelLeftVec.x * 0.5 + 0.5) * lastSizeW;
            const ly = (-_wheelLeftVec.y * 0.5 + 0.5) * lastSizeH;
            const rx = (_wheelRightVec.x * 0.5 + 0.5) * lastSizeW;
            const ry = (-_wheelRightVec.y * 0.5 + 0.5) * lastSizeH;
            const pxWidth = Math.hypot(rx - lx, ry - ly);

            if (
              _wheelCenterVec.z < -1 ||
              _wheelCenterVec.z > 1 ||
              pxWidth < 26 ||
              pxWidth > lastSizeW * 0.45
            ) {
              hideTcamWheelOverlay();
            } else {
              const scale = pxWidth / 138;
              const rotDeg = (Math.atan2(ry - ly, rx - lx) * 180) / Math.PI;
              const wasHidden = !lastWheelOverlayVisible;

              if (latestPlayerDashGear !== lastWheelOverlayGear) {
                lastWheelOverlayGear = latestPlayerDashGear;
                const gEl = tcamWheelGearRef.current;
                if (gEl) gEl.textContent = latestPlayerDashGear <= 0 ? 'N' : String(latestPlayerDashGear);
              }
              if (latestPlayerDashKph !== lastWheelOverlayKph) {
                lastWheelOverlayKph = latestPlayerDashKph;
                const sEl = tcamWheelSpeedRef.current;
                if (sEl) sEl.textContent = String(Math.max(0, latestPlayerDashKph));
              }

              if (
                wasHidden ||
                Math.abs(cx - lastWheelOverlayX) >= 0.25 ||
                Math.abs(cy - lastWheelOverlayY) >= 0.25 ||
                Math.abs(scale - lastWheelOverlayScale) >= 0.005 ||
                Math.abs(rotDeg - lastWheelOverlayRot) >= 0.15
              ) {
                wheelOverlayEl.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0) translate(-50%, -50%) rotate(${rotDeg.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
                lastWheelOverlayX = cx;
                lastWheelOverlayY = cy;
                lastWheelOverlayScale = scale;
                lastWheelOverlayRot = rotDeg;
              }
              if (wasHidden) {
                wheelOverlayEl.style.opacity = '1';
                lastWheelOverlayVisible = true;
              }
            }
          }
        }
          }
        }
      } catch (err) {
        console.error('Race render tick error:', err);
        if (!firstPresentationRendered && !disposed) {
          onSceneErrorRef.current(`Track presentation failed (${loadStage})`);
          return;
        }
      }

      if (isSoftwareGl) {
        afterDraw(activeRenderer, tick, (id) => {
          frameTimerId = id;
        });
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    activeCleanup = () => {
      disposed = true;
      sceneReadyRef.current = false;
      hideTcamWheelOverlay();
      clearPendingTimers();
      window.removeEventListener('resize', handleResize);
      container.removeEventListener('pointerdown', onPhotoPointerDown);
      window.removeEventListener('pointermove', onPhotoPointerMove);
      window.removeEventListener('pointerup', onPhotoPointerUp);
      window.removeEventListener('pointercancel', onPhotoPointerUp);
      container.removeEventListener('wheel', onPhotoWheel);
      container.removeEventListener('contextmenu', onPhotoContextMenu);
      if (photoCapturePropRef.current) {
        photoCapturePropRef.current.current = null;
      }
      resizeObserver?.disconnect();
      activeRenderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      activeRenderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      raceAudio.setRaceActive(false);
      setF1RainLightLit(false);
      raceFinished = false;
      playerFinishCoastTimer = 0;
      resultsCaptured = false;
      capturedFinishStandings = null;
      capturedRecordedLapMs = 0;
      racerRigsRef.current = [];
      const disposeRigsSet = new Set<CarRig>();
      for (let i = 0; i < racers.length; i++) {
        const r = racers[i];
        r.aiFinishStage = 'retired';
        r.aiFinishTimer = 0;
        r.aiErrorTimer = 0;
        r.aiPitTimerSec = 0;
        disposeRigsSet.add(r.rig);
      }
      for (let i = 0; i < builtGridRacers.length; i++) {
        const gr = builtGridRacers[i];
        if (gr) disposeRigsSet.add(gr.rig);
      }
      const rigsToDispose = Array.from(disposeRigsSet);
      racers.length = 0;
      sortedRacers.length = 0;
      const remoteRigsToDispose: CarRig[] = [];
      remoteLanRigs.forEach((entry) => {
        remoteRigsToDispose.push(entry.rig);
      });
      remoteLanRigs.clear();
      if (skipFormationRef) {
        skipFormationRef.current = null;
      }
      if (manualPitControlRefRef.current) {
        manualPitControlRefRef.current.current = null;
      }
      if (startFromPresentationRefRef.current) {
        startFromPresentationRefRef.current.current = null;
      }
      if (syncPreRaceCompoundRefRef.current) {
        syncPreRaceCompoundRefRef.current.current = null;
      }
      prevRearViewRef.current = false;
      activeRenderer.shadowMap.autoUpdate = lastAppliedRaceShadows;
      camera.far = baseCameraFar;
      if (activeRenderer.domElement.parentElement === container) {
        container.removeChild(activeRenderer.domElement);
      }

      // Defer heavy GPU/mesh disposal until after the browser paints the destination screen
      const disposeTrack = activeTrack;
      const disposeNightLight = nightFillLight;
      const disposeEnvTex = envTex;
      const disposeShadowTex = shadowTex;
      const disposeRenderer = activeRenderer;
      const runDeferredDispose = () => {
        for (let i = 0; i < rigsToDispose.length; i++) {
          const rig = rigsToDispose[i];
          if (rig.root.parent === scene) {
            scene.remove(rig.root);
          }
          rig.dispose();
        }
        for (let i = 0; i < remoteRigsToDispose.length; i++) {
          const rig = remoteRigsToDispose[i];
          if (rig.root.parent === scene) {
            scene.remove(rig.root);
          }
          rig.dispose();
        }
        scene.remove(formationBoxGroup);
        fBoxPadGeo.dispose();
        fBoxPadMat.dispose();
        fBoxLineMat.dispose();
        fBoxSideGeo.dispose();
        fBoxFrontGeo.dispose();
        fBoxChevronGeo.dispose();
        releaseCachedCircuitTrack(disposeTrack);
        disposeNightLight?.dispose();
        skyGeo.dispose();
        skyMat.dispose();
        rainGeo.dispose();
        rainMat.dispose();
        sprayGeo.dispose();
        sprayMat.dispose();
        sprayTex.dispose();
        disposeShadowTex?.dispose();
        disposeEnvTex?.dispose();
        disposeRenderer.dispose();
      };
      if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(() => {
          window.setTimeout(runDeferredDispose, 0);
        });
      } else {
        window.setTimeout(runDeferredDispose, 0);
      }
    };

    // Start render loop only after activeCleanup is fully registered so any first-frame failure cleans up cleanly
    tick();
    };

    void initScene().catch((err) => {
      if (!disposed) {
        console.error(`Failed to initialize Race scene at stage "${loadStage}":`, err);
        clearPendingTimers();
        onSceneErrorRef.current(`Scene initialization failed (${loadStage})`);
      }
    });

    return () => {
      disposed = true;
      sceneReadyRef.current = false;
      clearPendingTimers();
      activeCleanup?.();
      activeCleanup = null;
    };
  }, []);

  return (
    <div className="relative w-full h-full overflow-hidden">
      <div
        ref={mountRef}
        className={`w-full h-full ${photoModeActive ? 'touch-none cursor-grab active:cursor-grabbing' : ''}`}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden z-[5]"
      >
        <div
          ref={tcamWheelOverlayRef}
          className="absolute left-0 top-0 opacity-0 will-change-transform origin-center flex items-stretch gap-[4px] w-[138px] h-[52px] bg-[#05070b] px-[5px] py-[2px]"
        >
          <div className="flex items-center justify-center bg-[#0b0f17] border border-[#1e293b] w-[50px] shrink-0">
            <span
              ref={tcamWheelGearRef}
              className="font-['Chakra_Petch',system-ui,sans-serif] text-[34px] font-black leading-none text-white tabular-nums"
            >
              1
            </span>
          </div>
          <div className="flex flex-col items-center justify-center bg-[#0b0f17] border border-[#1e293b] flex-1 min-w-0">
            <span
              ref={tcamWheelSpeedRef}
              className="font-['Chakra_Petch',system-ui,sans-serif] text-[24px] font-extrabold leading-none text-[#f8fafc] tabular-nums"
            >
              0
            </span>
            <span className="font-['Chakra_Petch',system-ui,sans-serif] text-[7.5px] font-bold leading-none tracking-[0.06em] text-[#38bdf8] mt-[3px]">
              KM/H
            </span>
          </div>
        </div>
        <ClosestAiLabelBadge ref={singleAiLabelElRef} handleRef={closestAiLabelHandleRef} />
      </div>
    </div>
  );
});
