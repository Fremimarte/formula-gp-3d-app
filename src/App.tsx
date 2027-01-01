import {
  Aperture,
  ArrowLeft,
  Award,
  CalendarRange,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  CloudRain,
  Download,
  Droplets,
  Eye,
  EyeOff,
  Flag,
  Globe,
  MessageSquareQuote,
  Move,
  Play,
  RotateCcw,
  RotateCw,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  Sun,
  Timer,
  Trophy,
  User,
  Volume2,
  VolumeX,
  Wifi,
  Wrench,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CountryFlag } from './components/CountryFlag';
import { FormulaGpLogo } from './components/FormulaGpLogo';
import {
  CameraPlacementTarget,
  GarageCameraViewPreset,
  GarageCameraViewRequest,
  GarageViewport,
} from './components/GarageViewport';
import { HelmetIcon } from './components/HelmetIcon';
import { IntroSplashScreen } from './components/IntroSplashScreen';
import { CareerPortrait } from './components/menu/CareerPortrait';
import { CareerScreen } from './components/menu/CareerScreen';
import { ChampionshipScreen } from './components/menu/ChampionshipScreen';
import { GarageScreen } from './components/menu/GarageScreen';
import { LanMultiplayerScreen } from './components/menu/LanMultiplayerScreen';
import { ProfileScreen } from './components/menu/ProfileScreen';
import { SettingsScreen } from './components/menu/SettingsScreen';
import { SimpleRaceScreen } from './components/menu/SimpleRaceScreen';
import { PodiumScreen } from './components/PodiumScreen';
import { formatLapTime, RaceHud, StartLightsSyncTarget } from './components/RaceHud';
import { ControlInputState, ManualPitControl, RaceViewport } from './components/RaceViewport';
import { SceneErrorBoundary } from './components/SceneErrorBoundary';
import { SettingsModal } from './components/SettingsModal';
import { SetupModal } from './components/SetupModal';
import { getTireCompoundLabel, TireBadgeIcon } from './components/TireBadgeIcon';
import { TouchControls } from './components/TouchControls';
import {
  CAREER_MENTOR_NAME,
  createSeasonGoalForTier,
  getMaxSponsorSlots,
  getSponsorDefinition,
} from './data/careerProgression';
import { CIRCUIT_COUNTRY_CODE, normalizeCountryCode } from './data/countries';
import {
  applyProfileUpdate,
  clearProfileStats,
  getPlayerFullName,
  loadPlayerProfile,
  PlayerProfileUpdatePartial,
  recordPolePosition,
  recordRaceStats,
  savePlayerProfile,
  toCareerCustomDriver,
} from './data/profile';
import {
  createInitialRdState,
  dismissRdPackage,
  installRdPackage,
} from './data/rdUpgrades';
import {
  advanceChampionshipAfterRace,
  AiQualiBenchmark,
  BARCELONA_TRIAL_CIRCUIT_ID,
  buildCareerHistoryEntry,
  buildCareerTeams,
  buildDriverLeaderboard,
  CAREER_PLAYER_DRIVER_ID,
  createInitialCareerState,
  createInitialChampionshipState,
  evaluateCareerRaceAndAdvance,
  generateCareerObjectives,
  generateInitialContractOffers,
  generateQualifyingGrid,
  generateSimpleRaceStartingGrid,
  getChampionshipTargetCount,
  getTrialTargetLapMs,
  getWorstTeamIndex,
  isCareerCustomDriverValid,
  loadCareerState,
  loadChampionshipState,
  mergeQualifyingWithBenchmarks,
  OFFICIAL_CIRCUIT_ORDER,
  rankTeamsByTier,
  saveCareerState,
  saveChampionshipState,
} from './data/season';
import {
  DEFAULT_TEAMS,
  getDefaultLiveryLayers,
  isLockedNoseTipLayer,
  loadSavedTeams,
  loadSelectedDriverIndex,
  loadSelectedTeamIndex,
  resetTeamsInStorage,
  sanitizeHelmetColor,
  sanitizeLiveryLayers,
  saveSelectedDriverIndex,
  saveSelectedTeamIndex,
  saveTeamsToStorage,
} from './data/teams';
import { getTireCompound, TIRE_COMPOUNDS } from './data/tires';
import { raceAudio } from './game/audio';
import { menuMusic } from './game/menuMusic';
import { uiSound } from './game/uiSound';
import { MinimapPoint } from './game/track';
import { LanRoomSnapshot } from './multiplayer/protocol';
import { useLanSession } from './multiplayer/useLanSession';
import {
  loadSavedLaps,
  loadSavedSettings,
  saveLapsToStorage,
  saveSettingsToStorage,
  TRANSLATIONS,
} from './i18n/translations';
import {
  ActiveRaceMode,
  CameraMode,
  CareerCustomDriver,
  CareerRaceMetrics,
  CareerSponsorId,
  CareerState,
  CarSetupConfig,
  ChampionshipFormat,
  ChampionshipState,
  CircuitId,
  ContractOffer,
  GameScreen,
  GameSettings,
  LanguageCode,
  LapCount,
  LiveryLayer,
  MenuTabId,
  PitTireCorner,
  PlayerProfile,
  ProfileStatsScope,
  QualifyingResultEntry,
  RaceSessionType,
  RaceTelemetry,
  StandingsEntry,
  TeamConfig,
  TireCompoundId,
  TrackCondition,
  WeatherMode,
} from './types/game';

const CAMERA_ORDER: CameraMode[] = ['tcam', 'cockpit', 'chase'];
const LANGUAGE_ORDER: LanguageCode[] = ['es', 'en', 'pt', 'it', 'de', 'fr'];

const INITIAL_TELEMETRY: RaceTelemetry = {
  phase: 'countdown',
  lightsCount: 0,
  launchStatus: 'none',
  aiWinner: null,
  position: 14,
  totalCars: 20,
  lap: 1,
  totalLaps: 3,
  speedKph: 0,
  rpm: 4000,
  gear: 1,
  drsAvailable: false,
  drsActive: false,
  currentLapMs: 0,
  bestLapMs: null,
  lastLapMs: null,
  sectors: [null, null, null],
  bestSectors: [null, null, null],
  standings: [],
  minimapDots: [],
  offTrack: false,
  pitState: 'track',
  pitTimerMs: 0,
  activeCompound: 'soft',
  tireWearPct: 0,
  pitSpeedLimitKph: 80,
  weatherCondition: 'dry',
  isRaining: false,
};

export default function App() {
  const [teams, setTeams] = useState<TeamConfig[]>(() => loadSavedTeams());
  const [selectedTeamIndex, setSelectedTeamIndex] = useState<number>(() =>
    loadSelectedTeamIndex()
  );
  const [selectedDriverIndex, setSelectedDriverIndex] = useState<0 | 1>(() =>
    loadSelectedDriverIndex()
  );
  const selectedDriverIdxRef = useRef<0 | 1>(selectedDriverIndex);
  selectedDriverIdxRef.current = selectedDriverIndex;
  const handleSelectDriverIndex = useCallback((idx: 0 | 1) => {
    const safeIdx: 0 | 1 = idx === 1 ? 1 : 0;
    selectedDriverIdxRef.current = safeIdx;
    setSelectedDriverIndex(safeIdx);
    saveSelectedDriverIndex(safeIdx);
  }, []);
  const handleToggleDriverIndex = useCallback(() => {
    setSelectedDriverIndex((prev) => {
      const next: 0 | 1 = prev === 0 ? 1 : 0;
      selectedDriverIdxRef.current = next;
      saveSelectedDriverIndex(next);
      return next;
    });
  }, []);
  const [lanRaceTeamIdx, setLanRaceTeamIdx] = useState<number | null>(null);
  const lanRaceTeamIdxRef = useRef<number | null>(null);
  lanRaceTeamIdxRef.current = lanRaceTeamIdx;
  const [totalLaps, setTotalLaps] = useState<LapCount>(() => loadSavedLaps());
  const handleChangeTotalLaps = useCallback((laps: LapCount) => {
    setTotalLaps(laps);
    saveLapsToStorage(laps);
  }, []);
  const [settings, setSettings] = useState<GameSettings>(() => loadSavedSettings());

  const [career, setCareer] = useState<CareerState>(() => loadCareerState(loadSavedTeams()));
  const [championship, setChampionship] = useState<ChampionshipState>(() =>
    loadChampionshipState()
  );
  const [playerProfile, setPlayerProfile] = useState<PlayerProfile>(() => loadPlayerProfile());
  const unifiedCareerDriver = useMemo(
    () => toCareerCustomDriver(playerProfile),
    [playerProfile]
  );
  const effectiveCareer = useMemo(
    () => ({ ...career, customDriver: unifiedCareerDriver }),
    [career, unifiedCareerDriver]
  );
  const careerRef = useRef(effectiveCareer);
  careerRef.current = effectiveCareer;
  const championshipRef = useRef(championship);
  championshipRef.current = championship;

  const handleUpdateProfile = useCallback((partial: PlayerProfileUpdatePartial) => {
    setPlayerProfile((prev) => {
      const next = applyProfileUpdate(prev, partial);
      savePlayerProfile(next);
      return next;
    });
  }, []);

  const handleClearProfileStats = useCallback((scope: ProfileStatsScope) => {
    setPlayerProfile((prev) => {
      const next = clearProfileStats(prev, scope);
      savePlayerProfile(next);
      return next;
    });
  }, []);

  const [activeMenuTab, setActiveMenuTab] = useState<MenuTabId | null>(null);
  const [liveryEditorActive, setLiveryEditorActive] = useState(false);
  const [garagePanelCollapsed, setGaragePanelCollapsed] = useState(false);
  const [isLanRaceActive, setIsLanRaceActive] = useState(false);
  const isLanRaceActiveRef = useRef(false);
  isLanRaceActiveRef.current = isLanRaceActive;
  const startLanRaceRef = useRef<((room: LanRoomSnapshot) => void) | null>(null);
  const lan = useLanSession({
    playerName: getPlayerFullName(playerProfile) || 'PILOTO',
    flagCode: playerProfile.flagCode,
    defaultCompound: settings.tireCompound,
    onRaceStartFromHost: (roomSnapshot) => {
      startLanRaceRef.current?.(roomSnapshot);
    },
  });
  const [selectedLiveryLayerId, setSelectedLiveryLayerId] = useState<string | null>(null);
  const [liveryHistory, setLiveryHistory] = useState<{
    past: LiveryLayer[][];
    future: LiveryLayer[][];
  }>({ past: [], future: [] });
  const liveryCoalesceRef = useRef<{ key: string; ts: number }>({ key: '', ts: 0 });
  const liveryHistoryRef = useRef(liveryHistory);
  liveryHistoryRef.current = liveryHistory;
  const activeTeamIdxRef = useRef(selectedTeamIndex);
  activeTeamIdxRef.current = selectedTeamIndex;
  const activeTeamLayersRef = useRef<LiveryLayer[]>([]);
  const prevLiveryTeamIdRef = useRef<string | null>(null);
  const [cameraViewRequest, setCameraViewRequest] =
    useState<GarageCameraViewRequest | null>(null);
  const cameraNonceRef = useRef(0);
  const [cameraPanMode, setCameraPanMode] = useState(false);
  const handleRequestCameraView = useCallback((view: GarageCameraViewPreset) => {
    cameraNonceRef.current += 1;
    setCameraViewRequest({ view, nonce: cameraNonceRef.current });
    if (view === 'reset') {
      setCameraPanMode(false);
    }
  }, []);
  const [snapCenterEnabled, setSnapCenterEnabled] = useState(true);
  const [snapAngleEnabled, setSnapAngleEnabled] = useState(true);
  const placementResolverRef = useRef<(() => CameraPlacementTarget) | null>(null);
  const handleRegisterPlacementResolver = useCallback(
    (fn: (() => CameraPlacementTarget) | null) => {
      placementResolverRef.current = fn;
    },
    []
  );
  const handleResolvePlacement = useCallback((): CameraPlacementTarget => {
    return placementResolverRef.current?.() ?? { zone: 'right', x: 0.48, y: 0.7 };
  }, []);
  const returningFromRaceRef = useRef(false);
  const launchingSessionRef = useRef(false);
  const [isLaunchingSession, setIsLaunchingSession] = useState(false);
  const [readyToMountRaceKey, setReadyToMountRaceKey] = useState(-1);
  const handleCloseMenuTab = useCallback(() => {
    setLiveryEditorActive(false);
    setGaragePanelCollapsed(false);
    setCameraPanMode(false);
    setActiveMenuTab((prev) => (prev === null ? prev : null));
  }, []);
  useEffect(() => {
    if (activeMenuTab !== 'garage') {
      setLiveryEditorActive(false);
      setGaragePanelCollapsed(false);
      setCameraPanMode(false);
    }
  }, [activeMenuTab]);
  const [activeRaceMode, setActiveRaceMode] = useState<ActiveRaceMode>('simple');
  const activeRaceModeRef = useRef<ActiveRaceMode>('simple');
  const activeRaceCircuitRef = useRef<CircuitId>(settings.circuitId);
  const skipFormationRef = useRef<(() => void) | null>(null);
  const startLightsSyncRef = useRef<StartLightsSyncTarget | null>(null);
  const startFromPresentationRef = useRef<(() => boolean) | null>(null);
  const syncPreRaceCompoundRef = useRef<((compound: TireCompoundId) => void) | null>(null);
  const deferredStartRafRef = useRef(0);
  const pendingPreRaceTireRafRef = useRef(0);
  const tirePointerGuardRef = useRef(0);
  const setupPointerGuardRef = useRef(0);
  const startPointerGuardRef = useRef(0);
  const handleSkipFormation = useCallback(() => {
    skipFormationRef.current?.();
  }, []);

  const [sessionType, setSessionType] = useState<RaceSessionType>('race');
  const [startingGridOrder, setStartingGridOrder] = useState<string[] | undefined>(undefined);
  const [qualiGridResults, setQualiGridResults] = useState<QualifyingResultEntry[]>([]);
  const [trialResultMs, setTrialResultMs] = useState<number | null>(null);
  const [pendingRaceConfig, setPendingRaceConfig] = useState<{
    mode: ActiveRaceMode;
    circuitId: CircuitId;
    laps: LapCount;
    weatherMode: WeatherMode;
    teamIdx?: number;
    driverIdx?: 0 | 1;
  } | null>(null);

  const [screen, setScreen] = useState<GameScreen>('intro');
  const [raceSeed, setRaceSeed] = useState(1);
  const [viewportKey, setViewportKey] = useState(1);
  const [raceSceneReady, setRaceSceneReady] = useState(false);
  const raceSceneReadyRef = useRef(false);
  const [lobbySceneReady, setLobbySceneReady] = useState(false);
  const [lobbyInitError, setLobbyInitError] = useState(false);
  const [introOverlayVisible, setIntroOverlayVisible] = useState(true);
  const handleLobbySceneReady = useCallback(() => {
    setLobbyInitError(false);
    setLobbySceneReady(true);
  }, []);
  const handleLobbyInitError = useCallback(() => {
    setLobbyInitError(true);
  }, []);
  const handleRetryLobbyScene = useCallback(() => {
    setLobbyInitError(false);
    setLobbySceneReady(false);
    setViewportKey((k) => k + 1);
  }, []);
  const [paused, setPaused] = useState(false);
  const [showTcamEditor, setShowTcamEditor] = useState(false);
  const [showPhotoMode, setShowPhotoMode] = useState(false);
  const [photoHudHidden, setPhotoHudHidden] = useState(false);
  const [photoControlMode, setPhotoControlMode] = useState<'orbit' | 'pan'>('orbit');
  const [photoHeightOffset, setPhotoHeightOffset] = useState(0);
  const [photoPitchTilt, setPhotoPitchTilt] = useState(0);
  const [photoResetToken, setPhotoResetToken] = useState(0);
  const [photoSavedFlash, setPhotoSavedFlash] = useState(false);
  const photoControlModeRef = useRef<'orbit' | 'pan'>('orbit');
  const photoHeightOffsetRef = useRef(0);
  const photoPitchTiltRef = useRef(0);
  const photoCaptureRef = useRef<(() => boolean) | null>(null);
  photoControlModeRef.current = photoControlMode;
  photoHeightOffsetRef.current = photoHeightOffset;
  photoPitchTiltRef.current = photoPitchTilt;

  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const showSettingsModalRef = useRef(false);
  showSettingsModalRef.current = showSettingsModal;
  const [showSetupModal, setShowSetupModal] = useState(false);
  const showSetupModalRef = useRef(false);
  showSetupModalRef.current = showSetupModal;
  const soundEnabledRef = useRef(settings.soundEnabled);
  soundEnabledRef.current = settings.soundEnabled;

  const [minimapPath, setMinimapPath] = useState<MinimapPoint[]>([]);
  const [telemetry, setTelemetry] = useState<RaceTelemetry>(INITIAL_TELEMETRY);
  const careerRaceMetricsRef = useRef<{
    startPos: number;
    offTrackCount: number;
    wasOffTrack: boolean;
    finishTireWearPct: number;
    launchStatus: CareerRaceMetrics['launchStatus'];
  }>({
    startPos: 10,
    offTrackCount: 0,
    wasOffTrack: false,
    finishTireWearPct: 0,
    launchStatus: 'none',
  });
  const handleTelemetryUpdate = useCallback((next: RaceTelemetry) => {
    setTelemetry(next);
    if (next.phase === 'racing' && next.pitState === 'track') {
      const m = careerRaceMetricsRef.current;
      if (next.offTrack && !m.wasOffTrack) {
        m.offTrackCount += 1;
      }
      m.wasOffTrack = next.offTrack;
      m.finishTireWearPct = next.tireWearPct;
      if (next.launchStatus !== 'none' && m.launchStatus === 'none') {
        m.launchStatus = next.launchStatus;
      }
    }
  }, []);
  const [preRaceWeather, setPreRaceWeather] = useState<{
    condition: TrackCondition;
    isRaining: boolean;
  }>({ condition: 'dry', isRaining: false });
  const [finalStandings, setFinalStandings] = useState<StandingsEntry[]>([]);
  const [pendingPitCompound, setPendingPitCompound] = useState<TireCompoundId>(
    () => settings.tireCompound
  );
  const pendingPitCompoundRef = useRef<TireCompoundId>(settings.tireCompound);
  const manualPitControlRef = useRef<ManualPitControl | null>(null);
  const [manualPitPhase, setManualPitPhase] = useState<'select' | 'changing' | 'done'>('select');
  const [manualPitChanged, setManualPitChanged] = useState<PitTireCorner[]>([]);
  const [manualPitActiveTire, setManualPitActiveTire] = useState<PitTireCorner | null>(null);
  const [manualPitDoneMs, setManualPitDoneMs] = useState<number | null>(null);
  const manualPitChangedRef = useRef<PitTireCorner[]>([]);
  const manualPitActiveTireRef = useRef<PitTireCorner | null>(null);
  const manualPitDoneMsRef = useRef<number | null>(null);
  const manualPitPhaseRef = useRef<'select' | 'changing' | 'done'>('select');
  const lastManualPitMsRef = useRef<number | null>(null);
  const [pitStopToastMs, setPitStopToastMs] = useState<number | null>(null);
  const pitStopToastTimerRef = useRef<number | null>(null);
  const raceStartingCompoundRef = useRef<TireCompoundId>(settings.tireCompound);
  const rearViewActiveRef = useRef(false);
  const rearViewPointerRef = useRef<number | null>(null);
  const rearViewBtnRef = useRef<HTMLButtonElement | null>(null);

  const tiltRawTargetRef = useRef(0);
  const tiltSmoothedRef = useRef(0);
  const tiltCooldownUntilRef = useRef(0);
  const [steerResetToken, setSteerResetToken] = useState(0);

  const [viewportMetrics, setViewportMetrics] = useState(() => {
    if (typeof window === 'undefined') {
      return { width: 1280, height: 720, isPortrait: false };
    }
    const w = window.visualViewport?.width ?? window.innerWidth;
    const h = window.visualViewport?.height ?? window.innerHeight;
    return {
      width: Math.round(w),
      height: Math.round(h),
      isPortrait: h > w,
    };
  });
  const isPortrait = viewportMetrics.isPortrait;
  const effectiveHeight = isPortrait ? viewportMetrics.width : viewportMetrics.height;
  const isCompactSidebar = effectiveHeight < 520;

  const inputRef = useRef<ControlInputState>({
    throttle: false,
    brake: false,
    steerTarget: 0,
    drsRequested: false,
  });

  // Single centralized steering channel registry (-1 left .. +1 right)
  const steerChannelsRef = useRef({
    arrows: 0,
    wheel: 0,
    tilt: 0,
    keyboard: 0,
  });

  const screenRef = useRef(screen);
  const pausedRef = useRef(paused);
  const steeringModeRef = useRef(settings.steeringMode);
  const drivingModeRef = useRef(settings.drivingMode);
  const isPortraitRef = useRef(isPortrait);
  screenRef.current = screen;
  pausedRef.current = paused;
  steeringModeRef.current = settings.steeringMode;
  drivingModeRef.current = settings.drivingMode;
  isPortraitRef.current = isPortrait;

  const syncCentralSteerTarget = useCallback(() => {
    if (screenRef.current !== 'racing' || pausedRef.current || !raceSceneReadyRef.current) {
      inputRef.current.steerTarget = 0;
      return;
    }
    const mode = steeringModeRef.current;
    const ch = steerChannelsRef.current;
    let activeValue = 0;
    if (mode === 'arrows') {
      activeValue = ch.arrows !== 0 ? ch.arrows : ch.keyboard;
    } else if (mode === 'wheel') {
      activeValue = ch.wheel !== 0 ? ch.wheel : ch.keyboard;
    } else {
      activeValue = ch.keyboard !== 0 ? ch.keyboard : ch.tilt;
    }
    inputRef.current.steerTarget = Number.isFinite(activeValue)
      ? Math.max(-1, Math.min(1, activeValue))
      : 0;
  }, []);

  const resetAllSteering = useCallback(
    (tiltCooldownMs = 0) => {
      steerChannelsRef.current.arrows = 0;
      steerChannelsRef.current.wheel = 0;
      steerChannelsRef.current.tilt = 0;
      steerChannelsRef.current.keyboard = 0;
      tiltRawTargetRef.current = 0;
      tiltSmoothedRef.current = 0;
      if (tiltCooldownMs > 0) {
        tiltCooldownUntilRef.current = performance.now() + tiltCooldownMs;
      }
      inputRef.current.steerTarget = 0;
      setSteerResetToken((n) => n + 1);
    },
    []
  );

  const handleTouchSteerChange = useCallback(
    (source: 'arrows' | 'wheel', value: number) => {
      const sanitized = Number.isFinite(value) ? Math.max(-1, Math.min(1, value)) : 0;
      steerChannelsRef.current[source] = sanitized;
      syncCentralSteerTarget();
    },
    [syncCentralSteerTarget]
  );

  const t = TRANSLATIONS[settings.language];
  const activeCircuit = t.circuits[settings.circuitId] || t.circuits.melbourne;
  const activeTeam = teams[selectedTeamIndex] || teams[0];
  const activeDriver = activeTeam.drivers[selectedDriverIndex];
  const activeDriverRef = useRef(activeDriver);
  activeDriverRef.current = activeDriver;
  const activeTire = getTireCompound(settings.tireCompound);
  const hasCustomSetup =
    settings.carSetup.aero !== 'balanced' ||
    settings.carSetup.gearing !== 'balanced' ||
    settings.carSetup.tires !== 'balanced' ||
    (settings.carSetup.brakeBalance ?? 'balanced') !== 'balanced' ||
    (settings.carSetup.fuelLoad ?? 'standard') !== 'standard';

  const careerTeams = useMemo(
    () => buildCareerTeams(teams, effectiveCareer),
    [teams, effectiveCareer]
  );
  const activeCareerTeamIdx = useMemo(
    () => (career.phase === 'trial' ? getWorstTeamIndex(teams) : career.teamIndex),
    [career.phase, career.teamIndex, teams]
  );
  const factoryLanTeams = useMemo(
    () =>
      DEFAULT_TEAMS.map((tm) => ({
        ...tm,
        liveryLayers: getDefaultLiveryLayers(tm.id),
      })),
    []
  );
  const effectiveRaceTeams = isLanRaceActive
    ? factoryLanTeams
    : activeRaceMode === 'career'
      ? careerTeams
      : teams;
  const effectiveRaceTeamIdx = isLanRaceActive
    ? lanRaceTeamIdx ?? selectedTeamIndex
    : activeRaceMode === 'career'
      ? activeCareerTeamIdx
      : selectedTeamIndex;
  const effectiveRaceDriverIdx: 0 | 1 =
    !isLanRaceActive && activeRaceMode === 'career' ? career.driverIndex : selectedDriverIndex;

  const careerDriverPts = career.started
    ? career.driverPoints[
        (careerTeams[career.teamIndex] || careerTeams[0]).drivers[career.driverIndex].id
      ] || 0
    : 0;
  const champDriverPts = championship.started
    ? championship.driverPoints[activeDriver.id] || 0
    : 0;
  const displayPoints = career.started ? careerDriverPts : champDriverPts;

  const tryLockLandscape = useCallback(async () => {
    try {
      const orient = window.screen?.orientation as ScreenOrientation & {
        lock?: (orientation: string) => Promise<void>;
      };
      if (orient && typeof orient.lock === 'function') {
        await orient.lock('landscape');
      }
    } catch {
      // Orientation lock blocked or unsupported; CSS horizontal fallback keeps layout locked
    }
  }, []);

  // Portrait orientation check + fullscreen landscape re-lock + clean steering reset on any resize or rotation
  useEffect(() => {
    let rafId = 0;
    let timerId = 0;
    const syncViewportOrientation = () => {
      const rawW = window.visualViewport?.width ?? window.innerWidth;
      const rawH = window.visualViewport?.height ?? window.innerHeight;
      const nextW = Math.max(1, Math.round(rawW));
      const nextH = Math.max(1, Math.round(rawH));
      const nextPortrait = nextH > nextW;
      setViewportMetrics((prev) =>
        prev.width === nextW && prev.height === nextH && prev.isPortrait === nextPortrait
          ? prev
          : { width: nextW, height: nextH, isPortrait: nextPortrait }
      );
    };
    const onFullscreenChange = () => {
      const fsEl =
        document.fullscreenElement ||
        (document as Document & { webkitFullscreenElement?: Element | null }).webkitFullscreenElement;
      if (fsEl) {
        void tryLockLandscape();
      }
      onViewportOrOrientationChange();
    };
    const onViewportOrOrientationChange = () => {
      syncViewportOrientation();
      resetAllSteering(260);
      cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
      rafId = requestAnimationFrame(syncViewportOrientation);
      timerId = window.setTimeout(syncViewportOrientation, 90);
    };
    syncViewportOrientation();
    window.addEventListener('resize', onViewportOrOrientationChange);
    window.addEventListener('orientationchange', onViewportOrOrientationChange);
    window.visualViewport?.addEventListener('resize', onViewportOrOrientationChange);
    window.screen?.orientation?.addEventListener?.('change', onViewportOrOrientationChange);
    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('webkitfullscreenchange', onFullscreenChange);
    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
      window.removeEventListener('resize', onViewportOrOrientationChange);
      window.removeEventListener('orientationchange', onViewportOrOrientationChange);
      window.visualViewport?.removeEventListener('resize', onViewportOrOrientationChange);
      window.screen?.orientation?.removeEventListener?.('change', onViewportOrOrientationChange);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', onFullscreenChange);
    };
  }, [resetAllSteering, tryLockLandscape]);

  const tryEnterImmersiveMobile = useCallback(async () => {
    const isTouchMobile =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(pointer: coarse)').matches ||
        /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent));
    if (!isTouchMobile) return;

    try {
      const docEl = document.documentElement as HTMLElement & {
        webkitRequestFullscreen?: () => Promise<void>;
      };
      const fsEl =
        document.fullscreenElement ||
        (document as Document & { webkitFullscreenElement?: Element | null }).webkitFullscreenElement;
      if (!fsEl) {
        if (typeof docEl.requestFullscreen === 'function') {
          await docEl.requestFullscreen({ navigationUI: 'hide' });
        } else if (typeof docEl.webkitRequestFullscreen === 'function') {
          await docEl.webkitRequestFullscreen();
        }
      }
    } catch {
      // Fullscreen blocked or unsupported
    }

    await tryLockLandscape();
  }, [tryLockLandscape]);

  // Re-attempt landscape lock whenever entering a race while fullscreen is active
  useEffect(() => {
    if (screen !== 'racing') return;
    const fsEl =
      document.fullscreenElement ||
      (document as Document & { webkitFullscreenElement?: Element | null }).webkitFullscreenElement;
    if (fsEl) {
      void tryLockLandscape();
    }
  }, [screen, tryLockLandscape]);

  const updateSettings = useCallback((partial: Partial<GameSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...partial };
      saveSettingsToStorage(next);
      return next;
    });
    if (partial.tireCompound) {
      raceStartingCompoundRef.current = partial.tireCompound;
      pendingPitCompoundRef.current = partial.tireCompound;
      setPendingPitCompound(partial.tireCompound);
    }
  }, []);

  useEffect(() => {
    if (!paused || screen !== 'racing') {
      setShowTcamEditor(false);
      setShowPhotoMode(false);
      setPhotoHudHidden(false);
      setPhotoSavedFlash(false);
    }
  }, [paused, screen]);

  const handleOpenPhotoMode = useCallback(() => {
    if (isLanRaceActiveRef.current) return;
    setPhotoHudHidden(false);
    setPhotoControlMode('orbit');
    setPhotoHeightOffset(0);
    setPhotoPitchTilt(0);
    setPhotoSavedFlash(false);
    setPhotoResetToken((n) => n + 1);
    setShowPhotoMode(true);
  }, []);

  const handlePhotoCapture = useCallback(() => {
    const ok = photoCaptureRef.current?.() ?? false;
    if (ok) {
      setPhotoSavedFlash(true);
      window.setTimeout(() => setPhotoSavedFlash(false), 1800);
    }
  }, []);

  const updateTcamOffset = useCallback(
    (axis: 'height' | 'depth' | 'pitch', value: number) => {
      setSettings((prev) => {
        const cur = prev.tcamOffset ?? { height: 0, depth: 0, pitch: 0 };
        const clamped =
          axis === 'height'
            ? Math.max(-0.3, Math.min(0.35, Math.round(value * 100) / 100))
            : axis === 'depth'
              ? Math.max(-0.45, Math.min(0.45, Math.round(value * 100) / 100))
              : Math.max(-8, Math.min(8, Math.round(value * 10) / 10));
        const next: GameSettings = {
          ...prev,
          tcamOffset: { ...cur, [axis]: clamped },
        };
        saveSettingsToStorage(next);
        return next;
      });
    },
    []
  );

  const resetTcamOffset = useCallback(() => {
    updateSettings({ tcamOffset: { height: 0, depth: 0, pitch: 0 } });
  }, [updateSettings]);

  const resetManualPitState = useCallback(() => {
    manualPitPhaseRef.current = 'select';
    manualPitChangedRef.current = [];
    manualPitActiveTireRef.current = null;
    manualPitDoneMsRef.current = null;
    setManualPitPhase('select');
    setManualPitChanged([]);
    setManualPitActiveTire(null);
    setManualPitDoneMs(null);
    manualPitControlRef.current?.reset();
  }, []);

  const clearPitStopToast = useCallback(() => {
    if (pitStopToastTimerRef.current !== null) {
      window.clearTimeout(pitStopToastTimerRef.current);
      pitStopToastTimerRef.current = null;
    }
    setPitStopToastMs(null);
  }, []);

  const showPitStopToast = useCallback((durationMs: number) => {
    if (pitStopToastTimerRef.current !== null) {
      window.clearTimeout(pitStopToastTimerRef.current);
      pitStopToastTimerRef.current = null;
    }
    setPitStopToastMs(Math.max(0, Math.round(durationMs)));
    pitStopToastTimerRef.current = window.setTimeout(() => {
      pitStopToastTimerRef.current = null;
      setPitStopToastMs(null);
    }, 5000);
  }, []);

  useEffect(() => {
    if (screen !== 'racing') {
      clearPitStopToast();
    }
  }, [screen, clearPitStopToast]);

  useEffect(() => clearPitStopToast, [clearPitStopToast]);

  const handleConfirmManualPit = useCallback(() => {
    clearPitStopToast();
    const corners: PitTireCorner[] = ['fl', 'fr', 'rl', 'rr'];
    const first = corners[Math.floor(Math.random() * corners.length)];
    manualPitPhaseRef.current = 'changing';
    manualPitChangedRef.current = [];
    manualPitDoneMsRef.current = null;
    manualPitActiveTireRef.current = first;
    setManualPitChanged([]);
    setManualPitDoneMs(null);
    setManualPitActiveTire(first);
    setManualPitPhase('changing');
  }, [clearPitStopToast]);

  useEffect(() => {
    if (
      screen !== 'racing' ||
      telemetry.pitState !== 'servicing' ||
      (settings.pitStopMode ?? 'auto') !== 'manual'
    ) {
      resetManualPitState();
    } else if (manualPitPhaseRef.current === 'select') {
      handleConfirmManualPit();
    }
  }, [
    screen,
    telemetry.pitState,
    settings.pitStopMode,
    resetManualPitState,
    handleConfirmManualPit,
  ]);

  const handleManualPitTireClick = useCallback((corner: PitTireCorner) => {
    if (
      manualPitActiveTireRef.current !== corner ||
      manualPitChangedRef.current.includes(corner) ||
      manualPitDoneMsRef.current !== null
    ) {
      return;
    }
    const nextChanged = [...manualPitChangedRef.current, corner];
    manualPitChangedRef.current = nextChanged;
    manualPitControlRef.current?.addGunTimeSec(0.32);

    const remaining: PitTireCorner[] = (['fl', 'fr', 'rl', 'rr'] as PitTireCorner[]).filter(
      (c) => !nextChanged.includes(c)
    );

    if (remaining.length === 0) {
      const finalMs = manualPitControlRef.current?.completeStop() ?? telemetry.pitTimerMs;
      lastManualPitMsRef.current = finalMs;
      manualPitPhaseRef.current = 'done';
      manualPitChangedRef.current = [];
      manualPitDoneMsRef.current = null;
      manualPitActiveTireRef.current = null;
      setManualPitChanged([]);
      setManualPitDoneMs(null);
      setManualPitActiveTire(null);
      setManualPitPhase('done');
      showPitStopToast(finalMs);
      setTelemetry((prev) =>
        prev.pitState === 'servicing'
          ? {
              ...prev,
              pitState: 'released',
              pitTimerMs: finalMs,
              tireWearPct: 0,
              activeCompound: pendingPitCompoundRef.current,
            }
          : prev
      );
    } else {
      const nextRandom = remaining[Math.floor(Math.random() * remaining.length)];
      manualPitActiveTireRef.current = nextRandom;
      setManualPitChanged(nextChanged);
      setManualPitActiveTire(nextRandom);
    }
  }, [telemetry.pitTimerMs, showPitStopToast]);

  const handleSelectPitCompound = useCallback((compound: TireCompoundId) => {
    pendingPitCompoundRef.current = compound;
    setPendingPitCompound(compound);
  }, []);

  const handlePitStopComplete = useCallback((compound: TireCompoundId) => {
    pendingPitCompoundRef.current = compound;
    setPendingPitCompound(compound);
  }, []);

  const cycleCamera = useCallback(() => {
    setSettings((prev) => {
      const idx = CAMERA_ORDER.indexOf(prev.cameraMode);
      const nextMode = CAMERA_ORDER[(idx + 1) % CAMERA_ORDER.length];
      const next = { ...prev, cameraMode: nextMode };
      saveSettingsToStorage(next);
      return next;
    });
  }, []);

  const handleToggleDrs = useCallback(() => {
    inputRef.current.drsRequested = !inputRef.current.drsRequested;
  }, []);

  const handlePause = useCallback(() => {
    setPaused(true);
  }, []);

  const setRearView = useCallback((active: boolean) => {
    if (rearViewActiveRef.current === active) return;
    rearViewActiveRef.current = active;
    const btn = rearViewBtnRef.current;
    if (btn) {
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      btn.dataset.active = active ? 'true' : 'false';
    }
  }, []);

  const handleRearViewPointerDown = useCallback(
    (pointerId: number) => {
      rearViewPointerRef.current = pointerId;
      setRearView(true);
    },
    [setRearView]
  );

  const handleRearViewPointerUp = useCallback(
    (pointerId: number) => {
      if (rearViewPointerRef.current !== pointerId) return;
      rearViewPointerRef.current = null;
      setRearView(false);
    },
    [setRearView]
  );

  const handleSelectTeam = (delta: number) => {
    setSelectedTeamIndex((prev) => {
      const next = (prev + delta + teams.length) % teams.length;
      saveSelectedTeamIndex(next);
      return next;
    });
  };

  const handleStepGarageCar = (delta: -1 | 1) => {
    const totalCars = Math.max(2, teams.length * 2);
    const currentSlot = selectedTeamIndex * 2 + selectedDriverIndex;
    const nextSlot = (currentSlot + delta + totalCars) % totalCars;
    const nextTeamIdx = Math.floor(nextSlot / 2);
    const nextDriverIdx = (nextSlot % 2) as 0 | 1;
    if (nextTeamIdx !== selectedTeamIndex) {
      setSelectedTeamIndex(nextTeamIdx);
      saveSelectedTeamIndex(nextTeamIdx);
    }
    handleSelectDriverIndex(nextDriverIdx);
  };

  const handleUpdateTeamName = (teamIdx: number, name: string) => {
    setTeams((prev) => {
      const next = prev.map((tm, idx) => (idx === teamIdx ? { ...tm, name } : tm));
      saveTeamsToStorage(next);
      return next;
    });
  };

  const handleUpdateTeamFlag = (teamIdx: number, flagCode: string) => {
    setTeams((prev) => {
      const next = prev.map((tm, idx) =>
        idx === teamIdx ? { ...tm, flagCode: normalizeCountryCode(flagCode, tm.flagCode) } : tm
      );
      saveTeamsToStorage(next);
      return next;
    });
  };

  const handleUpdateTeamColor = (
    teamIdx: number,
    field: 'primaryColor' | 'secondaryColor' | 'accentColor',
    color: string
  ) => {
    setTeams((prev) => {
      const next = prev.map((tm, idx) =>
        idx === teamIdx
          ? { ...tm, [field]: sanitizeHelmetColor(color, tm[field]) }
          : tm
      );
      saveTeamsToStorage(next);
      return next;
    });
  };

  // Keep activeTeamLayersRef & selectedLiveryLayerId in sync with active team
  const currentActiveTeam = teams[selectedTeamIndex] ?? teams[0];
  const currentActiveLayers = currentActiveTeam?.liveryLayers ?? [];
  activeTeamLayersRef.current = currentActiveLayers;

  const getTopEditableLayerId = (layers: LiveryLayer[]): string | null => {
    for (let i = layers.length - 1; i >= 0; i--) {
      if (!isLockedNoseTipLayer(layers[i])) return layers[i].id;
    }
    return null;
  };

  const handleSelectLiveryLayer = useCallback((id: string | null) => {
    if (id && isLockedNoseTipLayer({ id })) return;
    setSelectedLiveryLayerId(id);
  }, []);

  useEffect(() => {
    const teamId = currentActiveTeam?.id ?? null;
    if (prevLiveryTeamIdRef.current !== teamId) {
      prevLiveryTeamIdRef.current = teamId;
      setLiveryHistory({ past: [], future: [] });
      liveryCoalesceRef.current = { key: '', ts: 0 };
      const layers = currentActiveTeam?.liveryLayers ?? [];
      setSelectedLiveryLayerId(getTopEditableLayerId(layers));
      return;
    }
    const layers = currentActiveTeam?.liveryLayers ?? [];
    const nextTopEditableId = getTopEditableLayerId(layers);
    if (
      selectedLiveryLayerId &&
      (isLockedNoseTipLayer({ id: selectedLiveryLayerId }) ||
        !layers.some((l) => l.id === selectedLiveryLayerId))
    ) {
      setSelectedLiveryLayerId(nextTopEditableId);
    } else if (!selectedLiveryLayerId && nextTopEditableId) {
      setSelectedLiveryLayerId(nextTopEditableId);
    }
  }, [currentActiveTeam?.id, currentActiveTeam?.liveryLayers, selectedLiveryLayerId]);

  const MAX_LIVERY_HISTORY = 35;

  const applyTeamLayersImmediate = useCallback((teamIdx: number, safeLayers: LiveryLayer[]) => {
    activeTeamLayersRef.current = safeLayers;
    setTeams((prev) => {
      const next = prev.map((tm, idx) =>
        idx === teamIdx ? { ...tm, liveryLayers: safeLayers } : tm
      );
      saveTeamsToStorage(next);
      return next;
    });
  }, []);

  const handleCommitTeamLivery = useCallback(
    (layers: LiveryLayer[]) => {
      const teamIdx = activeTeamIdxRef.current;
      const prevLayers = activeTeamLayersRef.current;
      const safeLayers = sanitizeLiveryLayers(layers);
      liveryCoalesceRef.current = { key: '', ts: 0 };
      setLiveryHistory((h) => ({
        past: [...h.past.slice(-(MAX_LIVERY_HISTORY - 1)), prevLayers],
        future: [],
      }));
      applyTeamLayersImmediate(teamIdx, safeLayers);
    },
    [applyTeamLayersImmediate]
  );

  const handlePatchTeamLiveryLayer = useCallback(
    (
      layerId: string,
      patch: Partial<LiveryLayer>,
      options?: { recordHistory?: boolean; coalesceKey?: string }
    ) => {
      const teamIdx = activeTeamIdxRef.current;
      const prevLayers = activeTeamLayersRef.current;
      if (isLockedNoseTipLayer({ id: layerId })) return;
      if (!prevLayers.some((l) => l.id === layerId)) return;

      const now = Date.now();
      let shouldRecord: boolean;
      if (options?.recordHistory === true) {
        shouldRecord = true;
      } else if (options?.recordHistory === false) {
        shouldRecord = false;
      } else {
        shouldRecord = !(
          Boolean(options?.coalesceKey) &&
          liveryCoalesceRef.current.key === options?.coalesceKey &&
          now - liveryCoalesceRef.current.ts < 550
        );
      }

      if (shouldRecord) {
        setLiveryHistory((h) => ({
          past: [...h.past.slice(-(MAX_LIVERY_HISTORY - 1)), prevLayers],
          future: [],
        }));
      }
      if (options?.recordHistory !== false) {
        liveryCoalesceRef.current = { key: options?.coalesceKey ?? '', ts: now };
      }

      const safeLayers = sanitizeLiveryLayers(
        prevLayers.map((l) => (l.id === layerId ? { ...l, ...patch } : l))
      );
      applyTeamLayersImmediate(teamIdx, safeLayers);
    },
    [applyTeamLayersImmediate]
  );

  const handleUndoLivery = useCallback(() => {
    const h = liveryHistoryRef.current;
    if (h.past.length === 0) return;
    const teamIdx = activeTeamIdxRef.current;
    const current = activeTeamLayersRef.current;
    const previous = h.past[h.past.length - 1];
    liveryCoalesceRef.current = { key: '', ts: 0 };
    setLiveryHistory({
      past: h.past.slice(0, -1),
      future: [current, ...h.future.slice(0, MAX_LIVERY_HISTORY - 1)],
    });
    applyTeamLayersImmediate(teamIdx, sanitizeLiveryLayers(previous));
  }, [applyTeamLayersImmediate]);

  const handleRedoLivery = useCallback(() => {
    const h = liveryHistoryRef.current;
    if (h.future.length === 0) return;
    const teamIdx = activeTeamIdxRef.current;
    const current = activeTeamLayersRef.current;
    const restored = h.future[0];
    liveryCoalesceRef.current = { key: '', ts: 0 };
    setLiveryHistory({
      past: [...h.past.slice(-(MAX_LIVERY_HISTORY - 1)), current],
      future: h.future.slice(1),
    });
    applyTeamLayersImmediate(teamIdx, sanitizeLiveryLayers(restored));
  }, [applyTeamLayersImmediate]);

  const handleRestoreDefaultLivery = useCallback((teamIdx: number) => {
    const def = DEFAULT_TEAMS[teamIdx];
    if (!def) return;
    const defaultLayers = getDefaultLiveryLayers(def.id);
    if (teamIdx === activeTeamIdxRef.current) {
      const prevLayers = activeTeamLayersRef.current;
      activeTeamLayersRef.current = defaultLayers;
      liveryCoalesceRef.current = { key: '', ts: 0 };
      setLiveryHistory((h) => ({
        past: [...h.past.slice(-(MAX_LIVERY_HISTORY - 1)), prevLayers],
        future: [],
      }));
      setSelectedLiveryLayerId(getTopEditableLayerId(defaultLayers));
    }
    setTeams((prev) => {
      const next = prev.map((tm, idx) =>
        idx === teamIdx
          ? {
              ...tm,
              name: def.name,
              primaryColor: def.primaryColor,
              secondaryColor: def.secondaryColor,
              accentColor: def.accentColor,
              liveryLayers: defaultLayers,
            }
          : tm
      );
      saveTeamsToStorage(next);
      return next;
    });
  }, []);

  const handleResetTeamColors = (teamIdx: number) => {
    handleRestoreDefaultLivery(teamIdx);
  };

  const handleUpdateDriver = (
    teamIdx: number,
    driverIdx: 0 | 1,
    field: 'name' | 'code' | 'number' | 'flagCode' | 'helmetColor',
    value: string | number
  ) => {
    setTeams((prev) => {
      const next = prev.map((tm, idx) => {
        if (idx !== teamIdx) return tm;
        const nextDrivers: [TeamConfig['drivers'][0], TeamConfig['drivers'][1]] = [
          { ...tm.drivers[0] },
          { ...tm.drivers[1] },
        ];
        if (field === 'number') {
          const parsed = typeof value === 'number' ? value : Number(value);
          const safeNum = Number.isFinite(parsed)
            ? Math.max(1, Math.min(99, Math.round(parsed)))
            : nextDrivers[driverIdx].number;
          nextDrivers[driverIdx] = {
            ...nextDrivers[driverIdx],
            number: safeNum,
          };
        } else if (field === 'flagCode') {
          nextDrivers[driverIdx] = {
            ...nextDrivers[driverIdx],
            flagCode: normalizeCountryCode(String(value), nextDrivers[driverIdx].flagCode),
          };
        } else if (field === 'helmetColor') {
          nextDrivers[driverIdx] = {
            ...nextDrivers[driverIdx],
            helmetColor: sanitizeHelmetColor(value, nextDrivers[driverIdx].helmetColor),
          };
        } else {
          nextDrivers[driverIdx] = {
            ...nextDrivers[driverIdx],
            [field]: String(value),
          };
        }
        return { ...tm, drivers: nextDrivers };
      });
      saveTeamsToStorage(next);
      return next;
    });
  };

  const handleResetTeams = () => {
    const reset = resetTeamsInStorage();
    const activeLayers = reset[activeTeamIdxRef.current]?.liveryLayers ?? [];
    activeTeamLayersRef.current = activeLayers;
    liveryCoalesceRef.current = { key: '', ts: 0 };
    setLiveryHistory({ past: [], future: [] });
    setSelectedLiveryLayerId(getTopEditableLayerId(activeLayers));
    setTeams(reset);
  };

  // Request iOS sensor permission silently when selecting Tilt mode
  const requestTiltPermission = useCallback(async () => {
    try {
      const DevOrient = DeviceOrientationEvent as unknown as {
        requestPermission?: () => Promise<'granted' | 'denied'>;
      };
      if (typeof DevOrient?.requestPermission === 'function') {
        await DevOrient.requestPermission();
      }
    } catch {
      // Ignore permission rejection or unsupported platforms
    }
  }, []);

  // Always release pedal, rearview & steering controls on screen change, pause, or steering mode change
  useEffect(() => {
    if (screen !== 'racing' || paused) {
      inputRef.current.throttle = false;
      inputRef.current.brake = false;
      rearViewPointerRef.current = null;
      setRearView(false);
    }
    resetAllSteering(settings.steeringMode === 'tilt' ? 180 : 0);
  }, [screen, paused, settings.steeringMode, resetAllSteering, setRearView]);

  // Safety listener if a held rearview pointer is released outside the button or window loses focus
  useEffect(() => {
    if (screen !== 'racing' || paused) return;
    const onWinUp = (e: PointerEvent) => {
      if (rearViewPointerRef.current === e.pointerId) {
        handleRearViewPointerUp(e.pointerId);
      }
    };
    const onClearRearView = () => {
      rearViewPointerRef.current = null;
      setRearView(false);
    };
    window.addEventListener('pointerup', onWinUp, true);
    window.addEventListener('pointercancel', onWinUp, true);
    window.addEventListener('blur', onClearRearView);
    document.addEventListener('visibilitychange', onClearRearView);
    return () => {
      window.removeEventListener('pointerup', onWinUp, true);
      window.removeEventListener('pointercancel', onWinUp, true);
      window.removeEventListener('blur', onClearRearView);
      document.removeEventListener('visibilitychange', onClearRearView);
    };
  }, [screen, paused, handleRearViewPointerUp, setRearView]);

  // DeviceOrientation listener + per-frame lerp smoothing for Tilt Steering
  useEffect(() => {
    if (settings.steeringMode !== 'tilt' || screen !== 'racing' || paused) {
      steerChannelsRef.current.tilt = 0;
      syncCentralSteerTarget();
      return;
    }

    resetAllSteering(140);

    const maxUsefulDeg = 18;
    let lastOrientationKey = '';

    const getNormalizedScreenAngle = (): 0 | 90 | 180 | 270 => {
      const screenAngle = window.screen?.orientation?.angle;
      const legacyOrientation = (window as unknown as { orientation?: number }).orientation;
      const rawAngle =
        typeof screenAngle === 'number' && Number.isFinite(screenAngle)
          ? screenAngle
          : typeof legacyOrientation === 'number' && Number.isFinite(legacyOrientation)
            ? legacyOrientation
            : 0;
      const snapped = ((Math.round(rawAngle / 90) * 90) % 360 + 360) % 360;
      if (snapped === 90 || snapped === 180 || snapped === 270) return snapped;
      return 0;
    };

    const onOrientation = (e: DeviceOrientationEvent) => {
      if (
        e.beta === null ||
        e.gamma === null ||
        !Number.isFinite(e.beta) ||
        !Number.isFinite(e.gamma) ||
        Math.abs(e.beta) > 180 ||
        Math.abs(e.gamma) > 90 ||
        (e.alpha === null && e.beta === 0 && e.gamma === 0)
      ) {
        return;
      }

      if (performance.now() < tiltCooldownUntilRef.current) {
        return;
      }

      const angle = getNormalizedScreenAngle();
      const portraitActive = isPortraitRef.current;
      const orientationKey = `${angle}:${portraitActive ? 1 : 0}`;
      if (lastOrientationKey && lastOrientationKey !== orientationKey) {
        lastOrientationKey = orientationKey;
        resetAllSteering(240);
        return;
      }
      lastOrientationKey = orientationKey;

      const betaRad = (e.beta * Math.PI) / 180;
      const gammaRad = (e.gamma * Math.PI) / 180;

      let uDotLeft = 0;
      if (angle === 90) {
        uDotLeft = Math.sin(betaRad);
      } else if (angle === 270) {
        uDotLeft = -Math.sin(betaRad);
      } else if (portraitActive) {
        uDotLeft = angle === 180 ? -Math.sin(betaRad) : Math.sin(betaRad);
      } else {
        const uxSign = angle === 180 ? -1 : 1;
        uDotLeft = uxSign * Math.sin(gammaRad) * Math.cos(betaRad);
      }

      if (!Number.isFinite(uDotLeft)) return;
      const rawTiltDeg =
        Math.asin(Math.max(-1, Math.min(1, uDotLeft))) * (180 / Math.PI);
      if (!Number.isFinite(rawTiltDeg) || Math.abs(rawTiltDeg) > 75) {
        return;
      }

      const isSimTilt = drivingModeRef.current === 'simulator';
      const deadzone = isSimTilt ? 2.4 : 1.2;
      const clampedDelta = Math.max(-45, Math.min(45, rawTiltDeg));
      if (Math.abs(clampedDelta) <= deadzone) {
        tiltRawTargetRef.current = 0;
        return;
      }

      const excess = Math.min(maxUsefulDeg, Math.abs(clampedDelta) - deadzone);
      const linearNorm = Math.min(1, (excess / maxUsefulDeg) * (settings.tiltSensitivity / 1.4));
      const shapedNorm = isSimTilt ? Math.pow(linearNorm, 1.12) : linearNorm;
      tiltRawTargetRef.current = Math.sign(clampedDelta) * shapedNorm;
    };

    let rafId = 0;
    let lastNow = performance.now();
    const smoothTiltFrame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;
      const isSimTilt = drivingModeRef.current === 'simulator';
      const diff = Math.abs(tiltRawTargetRef.current - tiltSmoothedRef.current);
      const smoothRate = isSimTilt
        ? tiltRawTargetRef.current === 0
          ? 18.0
          : 12.5 + 14.0 * Math.min(1, Math.max(0, (diff - 0.04) / 0.20))
        : 32;
      const lerpAlpha = 1 - Math.exp(-smoothRate * dt);
      tiltSmoothedRef.current += (tiltRawTargetRef.current - tiltSmoothedRef.current) * lerpAlpha;
      if (tiltRawTargetRef.current === 0 && Math.abs(tiltSmoothedRef.current) < 0.004) {
        tiltSmoothedRef.current = 0;
      }
      const cleanTilt = Number.isFinite(tiltSmoothedRef.current)
        ? Math.max(-1, Math.min(1, tiltSmoothedRef.current))
        : 0;
      steerChannelsRef.current.tilt = cleanTilt;
      syncCentralSteerTarget();
      rafId = requestAnimationFrame(smoothTiltFrame);
    };

    const onVisibilityOrBlur = () => {
      resetAllSteering(180);
    };

    window.addEventListener('deviceorientation', onOrientation);
    window.addEventListener('blur', onVisibilityOrBlur);
    document.addEventListener('visibilitychange', onVisibilityOrBlur);
    rafId = requestAnimationFrame(smoothTiltFrame);
    return () => {
      window.removeEventListener('deviceorientation', onOrientation);
      window.removeEventListener('blur', onVisibilityOrBlur);
      document.removeEventListener('visibilitychange', onVisibilityOrBlur);
      cancelAnimationFrame(rafId);
      steerChannelsRef.current.tilt = 0;
      tiltRawTargetRef.current = 0;
      tiltSmoothedRef.current = 0;
      syncCentralSteerTarget();
    };
  }, [
    settings.steeringMode,
    settings.tiltSensitivity,
    screen,
    paused,
    isPortrait,
    resetAllSteering,
    syncCentralSteerTarget,
  ]);

  // Sync race audio strictly to active mounted race state
  useEffect(() => {
    const canPlayAudio = screen === 'racing' && raceSceneReady && !paused;
    raceAudio.setRaceActive(canPlayAudio);
  }, [screen, raceSceneReady, paused]);

  // Sync atmospheric menu music strictly to menu/garage screens, sound setting & music volume
  useEffect(() => {
    const inMenus = screen === 'garage';
    menuMusic.setVolume(settings.musicVolume);
    menuMusic.setEnabled(settings.soundEnabled);
    menuMusic.setActive(inMenus);
    if (!inMenus || !settings.soundEnabled || settings.musicVolume <= 0.005) return;

    const unlockMenuAudio = () => {
      menuMusic.unlock();
    };
    window.addEventListener('pointerdown', unlockMenuAudio, { passive: true });
    window.addEventListener('keydown', unlockMenuAudio, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlockMenuAudio);
      window.removeEventListener('keydown', unlockMenuAudio);
    };
  }, [screen, settings.soundEnabled, settings.musicVolume]);

  // Sync tactile UI click SFX and trigger cleanly on UI button taps (ignoring live driving touch controls)
  useEffect(() => {
    uiSound.setEnabled(settings.soundEnabled);
  }, [settings.soundEnabled]);

  useEffect(() => {
    const onGlobalUiPointerDown = (e: PointerEvent) => {
      if (!soundEnabledRef.current) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const target = e.target as Element | null;
      if (!target) return;

      const interactive = target.closest(
        'button:not(:disabled), [role="button"]:not([aria-disabled="true"]), [data-ui-click]'
      );
      if (!interactive) return;

      const inActiveDriving =
        screenRef.current === 'racing' &&
        !pausedRef.current &&
        !showSettingsModalRef.current &&
        !showSetupModalRef.current;
      if (inActiveDriving && !interactive.hasAttribute('data-ui-click')) {
        return;
      }

      try {
        uiSound.playClick();
      } catch {
        // Never block interaction on click SFX failures
      }
    };

    window.addEventListener('pointerdown', onGlobalUiPointerDown, {
      passive: true,
      capture: true,
    });
    return () => {
      window.removeEventListener('pointerdown', onGlobalUiPointerDown, { capture: true });
    };
  }, []);

  // Keyboard support
  useEffect(() => {
    if (screen !== 'racing' || !raceSceneReady || paused) {
      steerChannelsRef.current.keyboard = 0;
      syncCentralSteerTarget();
      return;
    }
    const keys = { left: false, right: false, up: false, down: false };

    const syncKeyboard = () => {
      inputRef.current.throttle = keys.up;
      inputRef.current.brake = keys.down;
      steerChannelsRef.current.keyboard = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      syncCentralSteerTarget();
    };

    const clearKeyboard = () => {
      keys.left = false;
      keys.right = false;
      keys.up = false;
      keys.down = false;
      if (rearViewPointerRef.current === null) {
        setRearView(false);
      }
      syncKeyboard();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const code = e.code;
      if (code === 'ArrowUp' || code === 'KeyW') {
        raceAudio.unlock();
        keys.up = true;
        syncKeyboard();
      } else if (code === 'ArrowDown' || code === 'KeyS') {
        raceAudio.unlock();
        keys.down = true;
        syncKeyboard();
      } else if (code === 'ArrowLeft' || code === 'KeyA') {
        keys.left = true;
        syncKeyboard();
      } else if (code === 'ArrowRight' || code === 'KeyD') {
        keys.right = true;
        syncKeyboard();
      } else if (code === 'KeyC') {
        cycleCamera();
      } else if (code === 'KeyB') {
        setRearView(true);
      } else if (code === 'Space') {
        e.preventDefault();
        if (settings.drsMode === 'manual') {
          handleToggleDrs();
        }
      } else if (code === 'Escape' || code === 'KeyP') {
        setPaused((p) => !p);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const code = e.code;
      if (code === 'ArrowUp' || code === 'KeyW') {
        keys.up = false;
        syncKeyboard();
      } else if (code === 'ArrowDown' || code === 'KeyS') {
        keys.down = false;
        syncKeyboard();
      } else if (code === 'ArrowLeft' || code === 'KeyA') {
        keys.left = false;
        syncKeyboard();
      } else if (code === 'ArrowRight' || code === 'KeyD') {
        keys.right = false;
        syncKeyboard();
      } else if (code === 'KeyB') {
        setRearView(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearKeyboard);
    document.addEventListener('visibilitychange', clearKeyboard);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearKeyboard);
      document.removeEventListener('visibilitychange', clearKeyboard);
      clearKeyboard();
    };
  }, [
    screen,
    raceSceneReady,
    paused,
    settings.drsMode,
    cycleCamera,
    setRearView,
    handleToggleDrs,
    syncCentralSteerTarget,
  ]);

  const handleRaceLoadProgress = useCallback((_pct: number) => {}, []);

  const handleRaceSceneReady = useCallback(() => {
    if (screenRef.current === 'garage' || screenRef.current === 'intro') return;
    if (raceSceneReadyRef.current) return;
    raceSceneReadyRef.current = true;
    setRaceSceneReady(true);
  }, []);

  const handleRaceSceneError = useCallback((message: string) => {
    raceAudio.setRaceActive(false);
    console.warn('[RaceLoad] Scene warning:', message);
  }, []);

  const handlePreRaceWeather = useCallback(
    (condition: TrackCondition, isRaining: boolean) => {
      setPreRaceWeather({ condition, isRaining });
      setTelemetry((prev) =>
        prev.weatherCondition === condition && prev.isRaining === isRaining
          ? prev
          : { ...prev, weatherCondition: condition, isRaining }
      );
    },
    []
  );

  const handleSelectStartingTire = useCallback((compoundId: TireCompoundId) => {
    raceStartingCompoundRef.current = compoundId;
    pendingPitCompoundRef.current = compoundId;
    setPendingPitCompound((prev) => (prev === compoundId ? prev : compoundId));
    setSettings((prev) =>
      prev.tireCompound === compoundId ? prev : { ...prev, tireCompound: compoundId }
    );
    if (pendingPreRaceTireRafRef.current) {
      cancelAnimationFrame(pendingPreRaceTireRafRef.current);
      pendingPreRaceTireRafRef.current = 0;
    }
    pendingPreRaceTireRafRef.current = requestAnimationFrame(() => {
      pendingPreRaceTireRafRef.current = 0;
      setSettings((current) => {
        try {
          saveSettingsToStorage(current);
        } catch {
          // Ignore storage restrictions
        }
        return current;
      });
      syncPreRaceCompoundRef.current?.(compoundId);
    });
  }, []);

  const handleContinueFromIntro = useCallback(() => {
    if (screenRef.current !== 'loading' || !raceSceneReadyRef.current || showSetupModalRef.current) {
      return;
    }
    if (pendingPreRaceTireRafRef.current) {
      cancelAnimationFrame(pendingPreRaceTireRafRef.current);
      pendingPreRaceTireRafRef.current = 0;
    }
    const startCompound = raceStartingCompoundRef.current;
    pendingPitCompoundRef.current = startCompound;
    setPendingPitCompound((prev) => (prev === startCompound ? prev : startCompound));
    const isSoloHotlap = sessionType !== 'race';
    const useFormation =
      !isSoloHotlap &&
      (activeRaceMode === 'career' || activeRaceMode === 'championship');
    const nextPhase = isSoloHotlap ? 'racing' : useFormation ? 'formation' : 'countdown';
    let handled = false;
    try {
      handled = startFromPresentationRef.current?.() ?? false;
      if (!handled) {
        startLightsSyncRef.current?.update(
          nextPhase === 'countdown',
          0,
          nextPhase === 'countdown' ? performance.now() : 0
        );
      }
    } catch (err) {
      console.warn('[RaceStart] Immediate presentation -> grid start warning:', err);
    }
    setTelemetry((prev) => ({
      ...prev,
      phase: nextPhase,
      lightsCount: isSoloHotlap ? -1 : 0,
      launchStatus: 'none',
      speedKph: isSoloHotlap ? prev.speedKph : 0,
      gear: isSoloHotlap ? 6 : 1,
      activeCompound: startCompound,
      tireWearPct: 0,
    }));
    // Hide presentation and activate grid in the same tick; defer tire/storage/audio/fullscreen to next rAF
    screenRef.current = 'racing';
    setScreen('racing');
    if (deferredStartRafRef.current) {
      cancelAnimationFrame(deferredStartRafRef.current);
      deferredStartRafRef.current = 0;
    }
    deferredStartRafRef.current = requestAnimationFrame(() => {
      deferredStartRafRef.current = 0;
      if (screenRef.current !== 'racing') return;
      try {
        syncPreRaceCompoundRef.current?.(startCompound);
      } catch {
        // Ignore compound sync failures
      }
      if (!handled) {
        try {
          raceAudio.setRaceActive(!pausedRef.current);
          raceAudio.unlock();
        } catch {
          // Ignore audio unlock failures
        }
      }
      setSettings((current) => {
        try {
          saveSettingsToStorage(current);
        } catch {
          // Ignore storage restrictions
        }
        return current;
      });
      void tryEnterImmersiveMobile();
    });
  }, [activeRaceMode, sessionType, tryEnterImmersiveMobile]);

  useEffect(() => {
    return () => {
      if (deferredStartRafRef.current) {
        cancelAnimationFrame(deferredStartRafRef.current);
        deferredStartRafRef.current = 0;
      }
      if (pendingPreRaceTireRafRef.current) {
        cancelAnimationFrame(pendingPreRaceTireRafRef.current);
        pendingPreRaceTireRafRef.current = 0;
      }
    };
  }, []);

  const launchSession = (
    nextSessionType: RaceSessionType,
    mode: ActiveRaceMode,
    circuitId: CircuitId,
    laps: LapCount,
    weatherMode: WeatherMode,
    overrideTeamIdx?: number,
    overrideDriverIdx?: 0 | 1,
    gridOrder?: string[]
  ) => {
    if (launchingSessionRef.current || screenRef.current === 'loading') return;
    launchingSessionRef.current = true;
    setIsLaunchingSession(true);
    raceAudio.setRaceActive(false);
    menuMusic.stop();
    void tryEnterImmersiveMobile();
    setShowSetupModal(false);
    setShowSettingsModal(false);

    if (mode !== 'career' && !isLanRaceActiveRef.current) {
      if (typeof overrideTeamIdx === 'number') {
        setSelectedTeamIndex(overrideTeamIdx);
        saveSelectedTeamIndex(overrideTeamIdx);
      }
      if (typeof overrideDriverIdx === 'number') {
        handleSelectDriverIndex(overrideDriverIdx);
      }
    }

    activeRaceModeRef.current = mode;
    setActiveRaceMode(mode);
    activeRaceCircuitRef.current = circuitId;
    setSessionType(nextSessionType);
    setStartingGridOrder(gridOrder);

    updateSettings({ circuitId, weatherMode });
    handleChangeTotalLaps(laps);

    raceSceneReadyRef.current = false;
    setRaceSceneReady(false);
    setPaused(false);
    setFinalStandings([]);
    raceStartingCompoundRef.current = settings.tireCompound;
    pendingPitCompoundRef.current = settings.tireCompound;
    setPendingPitCompound(settings.tireCompound);
    const initWet = nextSessionType !== 'timeTrial' && weatherMode === 'rain';
    setPreRaceWeather({
      condition: initWet ? 'wet' : 'dry',
      isRaining: initWet,
    });
    const effectiveTeamIdxForGrid =
      mode !== 'career' && typeof overrideTeamIdx === 'number'
        ? overrideTeamIdx
        : mode === 'career'
          ? activeCareerTeamIdx
          : selectedTeamIndex;
    const effectiveDriverIdxForGrid =
      mode !== 'career' && typeof overrideDriverIdx === 'number'
        ? overrideDriverIdx
        : mode === 'career'
          ? career.driverIndex
          : selectedDriverIndex;
    const activeTeamsForGrid = mode === 'career' ? careerTeams : teams;
    const resolvedPlayerId =
      (activeTeamsForGrid[effectiveTeamIdxForGrid] || activeTeamsForGrid[0])?.drivers[
        effectiveDriverIdxForGrid
      ]?.id;
    const initialPos =
      gridOrder && resolvedPlayerId
        ? Math.max(1, gridOrder.indexOf(resolvedPlayerId) + 1)
        : INITIAL_TELEMETRY.position;

    careerRaceMetricsRef.current = {
      startPos: initialPos,
      offTrackCount: 0,
      wasOffTrack: false,
      finishTireWearPct: 0,
      launchStatus: 'none',
    };

    setTelemetry({
      ...INITIAL_TELEMETRY,
      position: initialPos,
      totalLaps: nextSessionType === 'race' ? laps : 1,
      activeCompound: settings.tireCompound,
      weatherCondition: initWet ? 'wet' : 'dry',
      isRaining: initWet,
    });
    setViewportKey((k) => k + 1);
    setScreen('loading');
  };

  // Career handlers (Unified PlayerProfile -> Barcelona Trial -> Initial 2 Offers -> Objectives/Rating -> Mid/End-Season Offers)
  const handleUpdateCustomDriver = useCallback(
    (partial: Partial<CareerCustomDriver>) => {
      handleUpdateProfile(partial);
    },
    [handleUpdateProfile]
  );

  const handleRunBarcelonaTrial = () => {
    if (!isCareerCustomDriverValid(unifiedCareerDriver)) return;
    const worstIdx = getWorstTeamIndex(teams);
    setPendingRaceConfig(null);
    setTrialResultMs(null);
    launchSession(
      'timeTrial',
      'career',
      BARCELONA_TRIAL_CIRCUIT_ID,
      1,
      'dry',
      worstIdx,
      0
    );
  };

  const handleSignCareerOffer = (offer: ContractOffer) => {
    setCareer((prev) => {
      const ranked = rankTeamsByTier(teams);
      const offerTierRank =
        ranked.find((r) => r.teamIndex === offer.teamIndex)?.tierRank ?? 0;
      const newGoal = createSeasonGoalForTier(offerTierRank);
      let next: CareerState;
      if (prev.phase === 'initial_offers') {
        next = {
          ...prev,
          started: true,
          phase: 'active',
          seasonNumber: 1,
          driverRating: 62,
          reputation: Math.max(prev.reputation, 80),
          teamIndex: offer.teamIndex,
          currentRound: 0,
          driverPoints: {},
          teamPoints: {},
          results: [],
          pendingOffers: [],
          lastRaceReview: null,
          activeObjectives: generateCareerObjectives(teams, offer.teamIndex, 0),
          seasonGoal: newGoal,
          rdState: createInitialRdState(offerTierRank, OFFICIAL_CIRCUIT_ORDER.length, 1),
          seasonHistory: [],
        };
      } else if (prev.phase === 'midseason_offers') {
        next = {
          ...prev,
          started: true,
          phase: 'active',
          teamIndex: offer.teamIndex,
          pendingOffers: [],
          activeObjectives: generateCareerObjectives(teams, offer.teamIndex, prev.currentRound),
          seasonGoal:
            offer.teamIndex === prev.teamIndex
              ? prev.seasonGoal
              : {
                  ...newGoal,
                  beatTeammateRounds: prev.seasonGoal.beatTeammateRounds,
                },
        };
      } else {
        // endseason_offers -> Archive finished season & start next season with fresh team R&D budget
        const historyEntry = buildCareerHistoryEntry(prev, teams);
        const alreadyLogged = prev.seasonHistory.some(
          (h) => h.seasonNumber === historyEntry.seasonNumber
        );
        const nextSeasonNumber = prev.seasonNumber + 1;
        next = {
          ...prev,
          started: true,
          phase: 'active',
          seasonNumber: nextSeasonNumber,
          teamIndex: offer.teamIndex,
          currentRound: 0,
          driverPoints: {},
          teamPoints: {},
          results: [],
          pendingOffers: [],
          lastRaceReview: null,
          activeObjectives: generateCareerObjectives(teams, offer.teamIndex, 0),
          seasonGoal: newGoal,
          rdState: createInitialRdState(
            offerTierRank,
            OFFICIAL_CIRCUIT_ORDER.length,
            nextSeasonNumber
          ),
          seasonHistory: alreadyLogged
            ? prev.seasonHistory
            : [...prev.seasonHistory, historyEntry],
        };
      }
      saveCareerState(next);
      return next;
    });
  };

  const handleToggleCareerSponsor = (sponsorId: CareerSponsorId) => {
    setCareer((prev) => {
      const spDef = getSponsorDefinition(sponsorId);
      if (prev.reputation < spDef.minReputation) return prev;
      const maxSlots = getMaxSponsorSlots(prev.unlockedPerks);
      const isAlreadyActive = prev.activeSponsorIds.includes(sponsorId);
      let nextIds: CareerSponsorId[];
      if (isAlreadyActive) {
        if (prev.activeSponsorIds.length <= 1) return prev;
        nextIds = prev.activeSponsorIds.filter((id) => id !== sponsorId);
      } else if (prev.activeSponsorIds.length < maxSlots) {
        nextIds = [...prev.activeSponsorIds, sponsorId];
      } else {
        nextIds = [...prev.activeSponsorIds.slice(1), sponsorId];
      }
      const next: CareerState = {
        ...prev,
        activeSponsorIds: nextIds,
      };
      saveCareerState(next);
      return next;
    });
  };

  const handleInstallCareerRd = (packageId: string) => {
    setCareer((prev) => {
      const nextRd = installRdPackage(prev.rdState, packageId, prev.currentRound + 1);
      if (nextRd === prev.rdState) return prev;
      const next: CareerState = { ...prev, rdState: nextRd };
      saveCareerState(next);
      return next;
    });
  };

  const handleDismissCareerRd = (packageId: string) => {
    setCareer((prev) => {
      const nextRd = dismissRdPackage(prev.rdState, packageId, prev.currentRound + 1);
      if (nextRd === prev.rdState) return prev;
      const next: CareerState = { ...prev, rdState: nextRd };
      saveCareerState(next);
      return next;
    });
  };

  const handleRunCareerRound = () => {
    if (career.phase === 'trial') {
      handleRunBarcelonaTrial();
      return;
    }
    if (career.phase !== 'active') {
      setScreen('garage');
      setActiveMenuTab('career');
      return;
    }
    const roundIdx = Math.min(career.currentRound, OFFICIAL_CIRCUIT_ORDER.length - 1);
    const circuitId = OFFICIAL_CIRCUIT_ORDER[roundIdx];
    setPendingRaceConfig({
      mode: 'career',
      circuitId,
      laps: career.laps,
      weatherMode: career.weatherMode,
      teamIdx: career.teamIndex,
      driverIdx: career.driverIndex,
    });
    launchSession(
      'qualifying',
      'career',
      circuitId,
      career.laps,
      career.weatherMode,
      career.teamIndex,
      career.driverIndex
    );
  };

  const handleResetCareer = () => {
    const fresh: CareerState = {
      ...createInitialCareerState(teams, 0),
      customDriver: toCareerCustomDriver(playerProfile),
    };
    setCareer(fresh);
    saveCareerState(fresh);
  };

  // Championship handlers
  const handleChangeChampFormat = (format: ChampionshipFormat) => {
    const target = getChampionshipTargetCount(format);
    setChampionship((prev) => {
      const next: ChampionshipState = {
        ...prev,
        format,
        selectedCircuits:
          format === '100'
            ? [...OFFICIAL_CIRCUIT_ORDER]
            : prev.selectedCircuits.slice(0, target),
      };
      saveChampionshipState(next);
      return next;
    });
  };

  const handleToggleChampTrack = (circuitId: CircuitId) => {
    setChampionship((prev) => {
      if (prev.format === '100') return prev;
      const target = getChampionshipTargetCount(prev.format);
      const exists = prev.selectedCircuits.includes(circuitId);
      let nextTracks: CircuitId[];
      if (exists) {
        nextTracks = prev.selectedCircuits.filter((c) => c !== circuitId);
      } else {
        if (prev.selectedCircuits.length >= target) return prev;
        nextTracks = [...prev.selectedCircuits, circuitId];
      }
      const next = { ...prev, selectedCircuits: nextTracks };
      saveChampionshipState(next);
      return next;
    });
  };

  const handleFillOfficialChampTracks = () => {
    setChampionship((prev) => {
      const target = getChampionshipTargetCount(prev.format);
      const selected = OFFICIAL_CIRCUIT_ORDER.slice(0, target);
      const next = {
        ...prev,
        selectedCircuits: selected,
      };
      saveChampionshipState(next);
      return next;
    });
  };

  const handleClearChampTracks = () => {
    setChampionship((prev) => {
      const next = { ...prev, selectedCircuits: [] };
      saveChampionshipState(next);
      return next;
    });
  };

  const handleStartChampionship = () => {
    setChampionship((prev) => {
      const calendar =
        prev.format === '100' ? [...OFFICIAL_CIRCUIT_ORDER] : prev.selectedCircuits;
      const ranked = rankTeamsByTier(teams);
      const tierRank =
        ranked.find((r) => r.teamIndex === selectedTeamIndex)?.tierRank ?? 5;
      const next: ChampionshipState = {
        ...prev,
        started: true,
        selectedCircuits: calendar,
        currentRound: 0,
        driverPoints: {},
        teamPoints: {},
        results: [],
        rdState: createInitialRdState(tierRank, calendar.length, 1),
      };
      saveChampionshipState(next);
      return next;
    });
  };

  const handleRunChampionshipRound = () => {
    const calendar =
      championship.format === '100' ? OFFICIAL_CIRCUIT_ORDER : championship.selectedCircuits;
    const roundIdx = Math.min(championship.currentRound, Math.max(0, calendar.length - 1));
    const circuitId = calendar[roundIdx] || 'melbourne';
    setPendingRaceConfig({
      mode: 'championship',
      circuitId,
      laps: championship.laps,
      weatherMode: championship.weatherMode,
    });
    launchSession('qualifying', 'championship', circuitId, championship.laps, championship.weatherMode);
  };

  const handleResetChampionship = () => {
    const ranked = rankTeamsByTier(teams);
    const tierRank =
      ranked.find((r) => r.teamIndex === selectedTeamIndex)?.tierRank ?? 5;
    const fresh = createInitialChampionshipState(
      championship.format,
      championship.laps,
      championship.weatherMode,
      tierRank
    );
    setChampionship(fresh);
    saveChampionshipState(fresh);
  };

  const handleInstallChampRd = (packageId: string) => {
    setChampionship((prev) => {
      const nextRd = installRdPackage(prev.rdState, packageId, prev.currentRound + 1);
      if (nextRd === prev.rdState) return prev;
      const next: ChampionshipState = { ...prev, rdState: nextRd };
      saveChampionshipState(next);
      return next;
    });
  };

  const handleDismissChampRd = (packageId: string) => {
    setChampionship((prev) => {
      const nextRd = dismissRdPackage(prev.rdState, packageId, prev.currentRound + 1);
      if (nextRd === prev.rdState) return prev;
      const next: ChampionshipState = { ...prev, rdState: nextRd };
      saveChampionshipState(next);
      return next;
    });
  };

  const handleQualifyingFinished = useCallback(
    (
      playerLapMs: number,
      estimatedRefLapMs: number,
      weatherCondition: TrackCondition,
      aiBenchmarks?: AiQualiBenchmark[]
    ) => {
      raceAudio.setRaceActive(false);
      const qTeams = effectiveRaceTeams;
      const qTeamIdx = effectiveRaceTeamIdx;
      const qDriverIdx = effectiveRaceDriverIdx;
      const { grid, startingGridOrder: order } =
        aiBenchmarks && aiBenchmarks.length > 0
          ? mergeQualifyingWithBenchmarks(qTeams, qTeamIdx, qDriverIdx, playerLapMs, aiBenchmarks)
          : generateQualifyingGrid(
              qTeams,
              qTeamIdx,
              qDriverIdx,
              playerLapMs,
              estimatedRefLapMs,
              settings.aiDifficulty,
              weatherCondition,
              undefined,
              settings.drivingMode
            );
      setQualiGridResults(grid);
      setStartingGridOrder(order);
      const qualiMode = activeRaceModeRef.current;
      if ((qualiMode === 'career' || qualiMode === 'championship') && grid[0]?.isPlayer) {
        setPlayerProfile((prev) => {
          const next = recordPolePosition(prev, qualiMode);
          savePlayerProfile(next);
          return next;
        });
      }
      setScreen('qualiResults');
    },
    [
      effectiveRaceTeams,
      effectiveRaceTeamIdx,
      effectiveRaceDriverIdx,
      settings.aiDifficulty,
      settings.drivingMode,
    ]
  );

  const handleStartRaceFromQualifying = () => {
    const cfg = pendingRaceConfig;
    const mode = cfg?.mode ?? activeRaceMode;
    const circuitId = cfg?.circuitId ?? settings.circuitId;
    const laps = cfg?.laps ?? totalLaps;
    const wMode = cfg?.weatherMode ?? settings.weatherMode;
    launchSession(
      'race',
      mode,
      circuitId,
      laps,
      wMode,
      cfg?.teamIdx,
      cfg?.driverIdx,
      startingGridOrder
    );
  };

  const handleTimeTrialFinished = useCallback(
    (playerLapMs: number) => {
      raceAudio.setRaceActive(false);
      setTrialResultMs(playerLapMs);
      setCareer((prev) => {
        const targetLapMs = getTrialTargetLapMs(drivingModeRef.current);
        const passed = playerLapMs <= targetLapMs;
        const bestSoFar =
          prev.trialBestLapMs === null
            ? playerLapMs
            : Math.min(prev.trialBestLapMs, playerLapMs);
        const next: CareerState = passed
          ? {
              ...prev,
              trialTargetLapMs: targetLapMs,
              trialBestLapMs: bestSoFar,
              trialPassed: true,
              phase: 'initial_offers',
              pendingOffers: generateInitialContractOffers(teams),
            }
          : {
              ...prev,
              trialTargetLapMs: targetLapMs,
              trialBestLapMs: bestSoFar,
              trialPassed: false,
              phase: 'trial',
            };
        saveCareerState(next);
        return next;
      });
      setScreen('trialResults');
    },
    [teams]
  );

  const handleRaceFinished = useCallback(
    (standings: StandingsEntry[]) => {
      raceAudio.setRaceActive(false);
      setFinalStandings(standings);
      const finishedCircuit = activeRaceCircuitRef.current;
      let wonChampionship = false;

      if (activeRaceModeRef.current === 'career') {
        const prevCareer = careerRef.current;
        const careerRoster = buildCareerTeams(teams, prevCareer);
        const validLaps = standings
          .map((s) => s.bestLapMs)
          .filter((ms): ms is number => typeof ms === 'number' && Number.isFinite(ms) && ms > 0);
        const fastestRaceLap = validLaps.length > 0 ? Math.min(...validLaps) : null;
        const playerStanding = standings.find((s) => s.isPlayer);
        const hadFastestLap =
          fastestRaceLap !== null &&
          typeof playerStanding?.bestLapMs === 'number' &&
          playerStanding.bestLapMs <= fastestRaceLap;
        const captured = careerRaceMetricsRef.current;
        const updated = evaluateCareerRaceAndAdvance(
          prevCareer,
          careerRoster,
          finishedCircuit,
          standings,
          {
            startPos: captured.startPos,
            offTrackCount: captured.offTrackCount,
            finishTireWearPct: captured.finishTireWearPct,
            hadFastestLap,
            launchStatus: captured.launchStatus,
          }
        );
        setCareer(updated);
        saveCareerState(updated);
        if (
          prevCareer.started &&
          prevCareer.currentRound < OFFICIAL_CIRCUIT_ORDER.length &&
          updated.currentRound >= OFFICIAL_CIRCUIT_ORDER.length
        ) {
          const driverStandings = buildDriverLeaderboard(
            careerRoster,
            updated.driverPoints,
            CAREER_PLAYER_DRIVER_ID
          );
          if (driverStandings[0]?.isPlayer) {
            wonChampionship = true;
          }
        }
      } else if (activeRaceModeRef.current === 'championship') {
        const prevChamp = championshipRef.current;
        const total =
          prevChamp.format === '100'
            ? OFFICIAL_CIRCUIT_ORDER.length
            : prevChamp.selectedCircuits.length;
        if (prevChamp.started && prevChamp.currentRound < total) {
          const updated = advanceChampionshipAfterRace(
            prevChamp,
            teams,
            selectedTeamIndex,
            finishedCircuit,
            standings
          );
          setChampionship(updated);
          saveChampionshipState(updated);
          if (updated.currentRound >= total) {
            const champPlayerId =
              standings.find((row) => row.isPlayer)?.id || activeDriverRef.current.id;
            const driverStandings = buildDriverLeaderboard(
              teams,
              updated.driverPoints,
              champPlayerId
            );
            if (driverStandings[0]?.isPlayer) {
              wonChampionship = true;
            }
          }
        }
      }

      if (!isLanRaceActiveRef.current) {
        const finishedMode = activeRaceModeRef.current;
        setPlayerProfile((prev) => {
          const next = recordRaceStats(prev, finishedMode, standings, wonChampionship);
          savePlayerProfile(next);
          return next;
        });
      }
      setScreen('podium');
    },
    [teams, selectedTeamIndex]
  );

  const handleRestartRace = () => {
    clearPitStopToast();
    const startCompound = raceStartingCompoundRef.current;
    pendingPitCompoundRef.current = startCompound;
    setPendingPitCompound(startCompound);
    let nextGridOrder = startingGridOrder;
    let nextPos = telemetry.position;
    if (activeRaceModeRef.current === 'simple' && sessionType === 'race') {
      nextGridOrder = generateSimpleRaceStartingGrid(
        teams,
        selectedTeamIndex,
        selectedDriverIndex
      );
      setStartingGridOrder(nextGridOrder);
      const pid = (teams[selectedTeamIndex] || teams[0])?.drivers[selectedDriverIndex]?.id;
      if (pid) {
        nextPos = Math.max(1, nextGridOrder.indexOf(pid) + 1);
      }
    }
    careerRaceMetricsRef.current = {
      startPos: nextPos,
      offTrackCount: 0,
      wasOffTrack: false,
      finishTireWearPct: 0,
      launchStatus: 'none',
    };
    setTelemetry((prev) => ({
      ...prev,
      position: nextPos,
      activeCompound: startCompound,
      tireWearPct: 0,
      pitState: 'track',
      aiWinner: null,
    }));
    setPaused(false);
    setFinalStandings([]);
    rearViewPointerRef.current = null;
    setRearView(false);
    inputRef.current = { throttle: false, brake: false, steerTarget: 0, drsRequested: false };
    resetAllSteering(180);
    if (!raceSceneReadyRef.current) {
      setViewportKey((k) => k + 1);
      setScreen('loading');
      return;
    }
    setRaceSeed((s) => s + 1);
    setScreen('racing');
  };

  useEffect(() => {
    if (screen === 'garage') {
      returningFromRaceRef.current = false;
      launchingSessionRef.current = false;
      setIsLaunchingSession(false);
      setReadyToMountRaceKey(-1);
      return;
    }
    if (screen === 'intro') {
      launchingSessionRef.current = false;
      setIsLaunchingSession(false);
      setReadyToMountRaceKey(-1);
      return;
    }
    if (screen === 'racing') {
      launchingSessionRef.current = false;
      setIsLaunchingSession(false);
      setReadyToMountRaceKey(viewportKey);
      return;
    }
    if (screen === 'loading' && readyToMountRaceKey !== viewportKey) {
      setReadyToMountRaceKey(viewportKey);
    }
  }, [screen, viewportKey, readyToMountRaceKey]);

  const handleBackToGarage = () => {
    if (returningFromRaceRef.current || screenRef.current === 'garage') return;
    returningFromRaceRef.current = true;
    setPaused(false);
    isLanRaceActiveRef.current = false;
    setIsLanRaceActive(false);
    lanRaceTeamIdxRef.current = null;
    setLanRaceTeamIdx(null);
    raceAudio.setRaceActive(false);
    raceSceneReadyRef.current = false;
    setRaceSceneReady(false);
    rearViewPointerRef.current = null;
    setRearView(false);
    inputRef.current = { throttle: false, brake: false, steerTarget: 0, drsRequested: false };
    resetAllSteering();
    setScreen('garage');
  };

  startLanRaceRef.current = (roomSnapshot: LanRoomSnapshot) => {
    const localPlayer = roomSnapshot.players.find((p) => p.playerId === lan.playerId);
    const assignedLiveryId = localPlayer?.liveryId ?? 'rossa';
    const teamIdx = Math.max(
      0,
      DEFAULT_TEAMS.findIndex((tm) => tm.id === assignedLiveryId)
    );
    if (localPlayer?.compound) {
      updateSettings({ tireCompound: localPlayer.compound });
    }
    setLanRaceTeamIdx(teamIdx);
    lanRaceTeamIdxRef.current = teamIdx;
    isLanRaceActiveRef.current = true;
    setIsLanRaceActive(true);
    setPendingRaceConfig(null);
    launchSession(
      'race',
      'simple',
      roomSnapshot.config.circuitId,
      roomSnapshot.config.totalLaps,
      roomSnapshot.config.weatherMode,
      teamIdx,
      selectedDriverIdxRef.current
    );
  };

  const menuItems: Array<{
    id: MenuTabId;
    label: string;
    icon: typeof Trophy;
    iconColor: string;
  }> = [
    { id: 'career', label: t.menuCareer, icon: Trophy, iconColor: 'text-amber-400' },
    { id: 'championship', label: t.menuChampionship, icon: CalendarRange, iconColor: 'text-slate-200' },
    { id: 'simple', label: t.menuSimpleRace, icon: Flag, iconColor: 'text-slate-200' },
    { id: 'lan', label: t.menuLan, icon: Wifi, iconColor: 'text-sky-400' },
    { id: 'garage', label: t.menuGarage, icon: Wrench, iconColor: 'text-slate-200' },
    { id: 'settings', label: t.menuSettings, icon: Settings, iconColor: 'text-slate-200' },
  ];

  const hasNextSeasonRound =
    (activeRaceMode === 'career' &&
      career.started &&
      career.phase === 'active' &&
      career.currentRound < OFFICIAL_CIRCUIT_ORDER.length) ||
    (activeRaceMode === 'championship' &&
      championship.started &&
      championship.currentRound <
        (championship.format === '100'
          ? OFFICIAL_CIRCUIT_ORDER.length
          : championship.selectedCircuits.length));

  const hasCareerOffersPending =
    activeRaceMode === 'career' &&
    (career.phase === 'midseason_offers' || career.phase === 'endseason_offers');

  const handleNextSeasonRoundFromResults = () => {
    if (activeRaceMode === 'career') {
      handleRunCareerRound();
    } else if (activeRaceMode === 'championship') {
      handleRunChampionshipRound();
    }
  };

  // Pause 3D garage rendering while inside full-screen UI screens (Career, Championship, Simple Race, LAN, Settings, Profile)
  const garageViewportPaused =
    activeMenuTab === 'career' ||
    activeMenuTab === 'championship' ||
    activeMenuTab === 'simple' ||
    activeMenuTab === 'lan' ||
    activeMenuTab === 'settings' ||
    activeMenuTab === 'profile';

  return (
    <div className="relative w-screen h-dvh overflow-hidden bg-[#090b10] text-white">
      <div
        onPointerDown={() => {
          if (screenRef.current === 'garage' && settings.soundEnabled) {
            menuMusic.unlock();
          }
          if (screenRef.current !== 'racing') {
            void tryEnterImmersiveMobile();
          }
        }}
        className="relative overflow-hidden bg-[#090b10] text-white"
        style={
          isPortrait
            ? {
                position: 'fixed',
                top: 0,
                left: 0,
                width: `${viewportMetrics.height}px`,
                height: `${viewportMetrics.width}px`,
                transform: 'rotate(90deg) translateY(-100%)',
                transformOrigin: 'top left',
              }
            : {
                width: '100%',
                height: '100%',
              }
        }
      >
        {/* ==================== FREMIGAMES INTRO PRESENTATION ==================== */}
        {introOverlayVisible && (
          <IntroSplashScreen
            loadingText={t.loadingLabel}
            isSceneReady={lobbySceneReady}
            hasInitError={lobbyInitError}
            fallbackTimeoutMs={18000}
            retryLabel={settings.language === 'en' ? 'RETRY' : 'REINTENTAR'}
            continueLabel={settings.language === 'en' ? 'ENTER' : 'ENTRAR'}
            timeoutHint={
              settings.language === 'en'
                ? 'The 3D view is taking longer than expected.'
                : 'La vista 3D está tardando más de lo normal.'
            }
            onRetry={handleRetryLobbyScene}
            onReveal={() => {
              if (screenRef.current === 'intro') {
                setScreen('garage');
              }
            }}
            onComplete={() => {
              setIntroOverlayVisible(false);
              if (screenRef.current === 'intro') {
                setScreen('garage');
              }
            }}
          />
        )}

        {/* ==================== GARAGE / MAIN MENU / DEDICATED SCREENS ==================== */}
        {(screen === 'intro' || screen === 'garage') && (
          <div className="relative w-full h-full">
            <SceneErrorBoundary
              fallbackTitle={t.garageTitle}
              backLabel={t.restartRace}
              onReset={() => setViewportKey((k) => k + 1)}
            >
              <GarageViewport
                key={`garage-${viewportKey}`}
                team={activeTeam}
                driver={activeDriver}
                tireCompound={settings.tireCompound}
                haloEnabled={settings.haloEnabled}
                graphics={settings.graphics}
                isCssRotated={isPortrait}
                paused={garageViewportPaused}
                idleAfterWarmup={screen === 'intro'}
                onReady={handleLobbySceneReady}
                onInitError={handleLobbyInitError}
                liveryEditorActive={activeMenuTab === 'garage' && liveryEditorActive}
                garagePanelCollapsed={garagePanelCollapsed}
                cameraPanMode={cameraPanMode}
                cameraViewRequest={cameraViewRequest}
                selectedLayerId={selectedLiveryLayerId}
                snapCenterEnabled={snapCenterEnabled}
                snapAngleEnabled={snapAngleEnabled}
                onSelectLayer={handleSelectLiveryLayer}
                onPatchLayer={handlePatchTeamLiveryLayer}
                onRegisterPlacementResolver={handleRegisterPlacementResolver}
              />
            </SceneErrorBoundary>

            {/* MAIN MENU OVERLAY (only shown when screen === 'garage' && activeMenuTab === null) */}
            {screen === 'garage' && activeMenuTab === null && (
              <>
                {/* Left Sidebar — scrollable & compact on low-height landscape viewports (including CSS-rotated portrait) so nothing is hidden below AJUSTES */}
                <aside
                  className={`fixed inset-y-0 left-0 z-20 w-[215px] sm:w-[258px] max-h-full overflow-y-auto overscroll-contain modal-scroll bg-[#131d2d]/92 border-r border-white/15 flex flex-col justify-between shadow-2xl ${
                    isCompactSidebar ? 'p-2.5' : 'p-3 sm:p-4'
                  }`}
                >
                  <div className={`flex flex-col shrink-0 ${isCompactSidebar ? 'gap-1.5' : 'gap-3'}`}>
                    {/* Clean Icon-Matched Typographic Logo ONLY (no "TEMPORADA 2026") */}
                    <div className="py-0.5 select-none w-full shrink-0">
                      <FormulaGpLogo
                        className={
                          isCompactSidebar
                            ? 'h-[38px] sm:h-[42px] w-auto max-w-full block'
                            : 'w-full h-auto max-w-full block'
                        }
                      />
                    </div>

                    {/* Personal Player Profile Card */}
                    <button
                      type="button"
                      onClick={() => setActiveMenuTab('profile')}
                      className={`flex items-center rounded-lg bg-[#1d283b]/90 hover:bg-[#243249] border border-white/15 text-left transition-colors shrink-0 ${
                        isCompactSidebar ? 'gap-2 px-2 py-1.5' : 'gap-2.5 px-2.5 py-2'
                      }`}
                    >
                      <div
                        className={`rounded-full bg-gradient-to-br from-[#dc2626] to-[#991b1b] flex items-center justify-center shrink-0 border border-white/25 shadow overflow-hidden ${
                          isCompactSidebar ? 'w-7 h-7' : 'w-8 h-8'
                        }`}
                      >
                        {playerProfile.avatarDataUrl ? (
                          <img
                            src={playerProfile.avatarDataUrl}
                            alt=""
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <HelmetIcon
                            className={`text-white ${isCompactSidebar ? 'w-3.5 h-3.5' : 'w-4 h-4'}`}
                          />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 font-display text-[11px] sm:text-xs font-bold tracking-wider text-white">
                          <CountryFlag code={playerProfile.flagCode} size="xs" />
                          <span className="truncate">
                            {getPlayerFullName(playerProfile) || t.profileDefaultName}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 text-[10px] text-white/75 truncate mt-0.5 tabular-nums">
                          <Trophy className="w-3 h-3 text-amber-400 shrink-0" />
                          <span className="font-semibold truncate">
                            {playerProfile.stats.wins} {t.statWins}
                          </span>
                          <span className="text-white/30 shrink-0">·</span>
                          <span className="font-semibold text-sky-300 shrink-0">
                            {playerProfile.stats.totalPoints} {t.ptsShort}
                          </span>
                        </div>
                      </div>
                    </button>

                    {/* Exact 5 Navigation Mode Buttons */}
                    <nav className={`flex flex-col shrink-0 ${isCompactSidebar ? 'gap-1' : 'gap-1.5 sm:gap-2'}`}>
                      {menuItems.map((item) => {
                        const Icon = item.icon;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => setActiveMenuTab(item.id)}
                            className={`flex items-center rounded-lg border bg-[#1c2739]/90 border-white/12 text-white/95 hover:bg-[#27364f] hover:border-white/30 text-left transition-colors ${
                              isCompactSidebar
                                ? 'gap-2 px-2.5 py-1.5'
                                : 'gap-2.5 sm:gap-3 px-3 py-2 sm:py-2.5'
                            }`}
                          >
                            <Icon
                              className={`w-4 h-4 sm:w-[18px] sm:h-[18px] shrink-0 ${item.iconColor}`}
                            />
                            <span
                              className={`font-display font-bold tracking-wider truncate ${
                                isCompactSidebar ? 'text-[11px] sm:text-xs' : 'text-xs sm:text-sm'
                              }`}
                            >
                              {item.label}
                            </span>
                          </button>
                        );
                      })}
                    </nav>
                  </div>

                  {/* Clean Footer: Season Points + 24 Circuits Available */}
                  <div
                    className={`border-t border-white/10 grid grid-cols-2 gap-2 text-[10px] leading-tight shrink-0 ${
                      isCompactSidebar ? 'pt-1.5 mt-1.5' : 'pt-2'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Trophy
                        className={`text-amber-400 shrink-0 ${
                          isCompactSidebar ? 'w-3.5 h-3.5' : 'w-4 h-4'
                        }`}
                      />
                      <div className="min-w-0">
                        <div className="text-white/60 font-semibold uppercase truncate">
                          {t.pointsLabel}:
                        </div>
                        <div className="font-display text-xs font-bold tabular-nums text-white">
                          {displayPoints}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Globe
                        className={`text-sky-300 shrink-0 ${
                          isCompactSidebar ? 'w-3.5 h-3.5' : 'w-4 h-4'
                        }`}
                      />
                      <div className="text-white/85 font-semibold uppercase leading-tight">
                        {t.circuitsAvailableLabel}
                      </div>
                    </div>
                  </div>
                </aside>

                {/* Top-Right Functional Utility Icons */}
                <div className="fixed top-3 right-3 sm:top-4 sm:right-5 z-20 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => updateSettings({ soundEnabled: !settings.soundEnabled })}
                    title={t.soundLabel}
                    aria-label={t.soundLabel}
                    className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-[#1c2739]/90 hover:bg-[#283852] border border-white/20 flex items-center justify-center text-white shadow-lg transition-colors"
                  >
                    {settings.soundEnabled ? (
                      <Volume2 className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <VolumeX className="w-4 h-4 text-white/60" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const curIdx = LANGUAGE_ORDER.indexOf(settings.language);
                      const nextLang = LANGUAGE_ORDER[(curIdx + 1) % LANGUAGE_ORDER.length];
                      updateSettings({ language: nextLang });
                    }}
                    title={t.languageLabel}
                    aria-label={t.languageLabel}
                    className="h-9 sm:h-10 px-2.5 rounded-lg bg-[#1c2739]/90 hover:bg-[#283852] border border-white/20 flex items-center gap-1.5 text-white shadow-lg transition-colors"
                  >
                    <Globe className="w-4 h-4 text-sky-300" />
                    <span className="font-display text-[11px] font-bold uppercase">
                      {settings.language}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveMenuTab('profile')}
                    title={t.profileTitle}
                    aria-label={t.profileTitle}
                    className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-[#1c2739]/90 hover:bg-[#283852] border border-white/20 flex items-center justify-center text-white shadow-lg transition-colors"
                  >
                    <User className="w-4 h-4 text-white" />
                  </button>
                </div>

                {/* Centered Car & Driver Switcher Bar (Left Arrow · Team / Compound / Driver · Right Arrow) */}
                <div className="fixed bottom-3 sm:bottom-4 left-[215px] sm:left-[258px] right-0 z-20 flex items-center justify-center gap-2 sm:gap-2.5 px-3 sm:px-5 pointer-events-none">
                  <button
                    type="button"
                    onClick={() => handleStepGarageCar(-1)}
                    aria-label="Previous car"
                    className="pointer-events-auto w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-[#151f30]/92 hover:bg-[#1e2c44] active:scale-95 border border-white/15 flex items-center justify-center text-white shadow-lg transition-all shrink-0"
                  >
                    <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5" />
                  </button>

                  <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg bg-[#151f30]/92 border border-white/15 shadow-lg min-w-0 max-w-full">
                    <button
                      type="button"
                      onClick={() => setActiveMenuTab('garage')}
                      className="flex items-center gap-2 sm:gap-2.5 text-left min-w-0 rounded px-1 py-0.5 hover:bg-white/5 transition-colors"
                    >
                      <span className="text-[11px] font-display font-bold tracking-wider text-white/90 uppercase truncate max-w-[115px] sm:max-w-[175px]">
                        {activeTeam.name}
                      </span>
                      <span className="text-white/25 hidden sm:inline">·</span>
                      <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-display font-bold tracking-wider text-white whitespace-nowrap">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: activeTire.color }}
                        />
                        <span>
                          {t.compoundLabel}:{' '}
                          {getTireCompoundLabel(settings.tireCompound, t).toUpperCase()}
                        </span>
                      </span>
                    </button>

                    <span className="text-white/25 shrink-0">·</span>

                    <button
                      type="button"
                      onClick={handleToggleDriverIndex}
                      title={selectedDriverIndex === 0 ? t.driver2Label : t.driver1Label}
                      aria-label={selectedDriverIndex === 0 ? t.driver2Label : t.driver1Label}
                      className="inline-flex items-center gap-1.5 font-display text-xs sm:text-sm font-black tracking-tight text-white tabular-nums whitespace-nowrap shrink-0 px-1.5 py-0.5 rounded bg-white/8 hover:bg-white/16 border border-white/10 transition-colors"
                    >
                      <CountryFlag code={activeDriver.flagCode} size="xs" />
                      <span className="tracking-wider">{activeDriver.code}</span>
                      <span>#{activeDriver.number}</span>
                      <span className="text-[10px] font-bold text-sky-300/90 ml-0.5">
                        P{selectedDriverIndex + 1}
                      </span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleStepGarageCar(1)}
                    aria-label="Next car"
                    className="pointer-events-auto w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-[#151f30]/92 hover:bg-[#1e2c44] active:scale-95 border border-white/15 flex items-center justify-center text-white shadow-lg transition-all shrink-0"
                  >
                    <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5" />
                  </button>
                </div>
              </>
            )}

            {/* DEDICATED INDEPENDENT SCREENS WITH CLEAR VOLVER BUTTON */}
            {activeMenuTab === 'career' && (
              <CareerScreen
                career={effectiveCareer}
                avatarDataUrl={playerProfile.avatarDataUrl}
                teams={teams}
                drivingMode={settings.drivingMode}
                language={settings.language}
                t={t}
                onBack={handleCloseMenuTab}
                isLaunching={isLaunchingSession}
                onRunBarcelonaTrial={handleRunBarcelonaTrial}
                onSignOffer={handleSignCareerOffer}
                onToggleSponsor={handleToggleCareerSponsor}
                onUpdateCustomDriver={handleUpdateCustomDriver}
                onUpdateCareerSettings={(partial) => {
                  setCareer((prev) => {
                    const next = { ...prev, ...partial };
                    saveCareerState(next);
                    return next;
                  });
                }}
                onResetCareer={handleResetCareer}
                onRunNextRace={handleRunCareerRound}
                onInstallRdPackage={handleInstallCareerRd}
                onDismissRdPackage={handleDismissCareerRd}
              />
            )}

            {activeMenuTab === 'championship' && (
              <ChampionshipScreen
                championship={championship}
                teams={teams}
                selectedTeamIndex={selectedTeamIndex}
                selectedDriverIndex={selectedDriverIndex}
                language={settings.language}
                t={t}
                onBack={handleCloseMenuTab}
                isLaunching={isLaunchingSession}
                onChangeFormat={handleChangeChampFormat}
                onToggleTrack={handleToggleChampTrack}
                onFillOfficialTracks={handleFillOfficialChampTracks}
                onClearTracks={handleClearChampTracks}
                onUpdateChampSettings={(partial) => {
                  setChampionship((prev) => {
                    const next = { ...prev, ...partial };
                    saveChampionshipState(next);
                    return next;
                  });
                }}
                onStartChampionship={handleStartChampionship}
                onResetChampionship={handleResetChampionship}
                onRunNextRace={handleRunChampionshipRound}
                onInstallRdPackage={handleInstallChampRd}
                onDismissRdPackage={handleDismissChampRd}
              />
            )}

            {activeMenuTab === 'simple' && (
              <SimpleRaceScreen
                settings={settings}
                totalLaps={totalLaps}
                t={t}
                onBack={handleCloseMenuTab}
                isLaunching={isLaunchingSession}
                onUpdateSettings={updateSettings}
                onChangeTotalLaps={handleChangeTotalLaps}
                onStartSimpleRace={() => {
                  setIsLanRaceActive(false);
                  setPendingRaceConfig(null);
                  const simpleGrid = generateSimpleRaceStartingGrid(
                    teams,
                    selectedTeamIndex,
                    selectedDriverIndex
                  );
                  launchSession(
                    'race',
                    'simple',
                    settings.circuitId,
                    totalLaps,
                    settings.weatherMode,
                    undefined,
                    undefined,
                    simpleGrid
                  );
                }}
              />
            )}

            {activeMenuTab === 'lan' && (
              <LanMultiplayerScreen
                lan={lan}
                settings={settings}
                totalLaps={totalLaps}
                t={t}
                onBack={handleCloseMenuTab}
              />
            )}

            {activeMenuTab === 'garage' && (
              <GarageScreen
                teams={teams}
                selectedTeamIndex={selectedTeamIndex}
                selectedDriverIndex={selectedDriverIndex}
                tireCompound={settings.tireCompound}
                carSetup={settings.carSetup}
                language={settings.language}
                t={t}
                onBack={handleCloseMenuTab}
                onSelectTeamDelta={handleSelectTeam}
                onSelectDriverIndex={handleSelectDriverIndex}
                onUpdateTeamName={handleUpdateTeamName}
                onUpdateTeamFlag={handleUpdateTeamFlag}
                onUpdateTeamColor={handleUpdateTeamColor}
                selectedLiveryLayerId={selectedLiveryLayerId}
                onSelectLiveryLayer={handleSelectLiveryLayer}
                canUndoLivery={liveryHistory.past.length > 0}
                canRedoLivery={liveryHistory.future.length > 0}
                onUndoLivery={handleUndoLivery}
                onRedoLivery={handleRedoLivery}
                onPatchTeamLiveryLayer={handlePatchTeamLiveryLayer}
                onCommitTeamLivery={handleCommitTeamLivery}
                onRestoreDefaultLivery={handleRestoreDefaultLivery}
                onResetTeamColors={handleResetTeamColors}
                onLiveryEditorActiveChange={setLiveryEditorActive}
                onRequestCameraView={handleRequestCameraView}
                haloEnabled={settings.haloEnabled}
                panelCollapsed={garagePanelCollapsed}
                onTogglePanelCollapsed={() => setGaragePanelCollapsed((v) => !v)}
                cameraPanMode={cameraPanMode}
                onToggleCameraPanMode={() => setCameraPanMode((v) => !v)}
                snapCenterEnabled={snapCenterEnabled}
                snapAngleEnabled={snapAngleEnabled}
                onToggleSnapCenter={() => setSnapCenterEnabled((v) => !v)}
                onToggleSnapAngle={() => setSnapAngleEnabled((v) => !v)}
                onResolvePlacement={handleResolvePlacement}
                onUpdateDriver={handleUpdateDriver}
                onResetAllTeams={handleResetTeams}
                onSelectTireCompound={(cmp) => updateSettings({ tireCompound: cmp })}
                onChangeSetup={(carSetup: CarSetupConfig) => updateSettings({ carSetup })}
                onResetSetup={() =>
                  updateSettings({
                    carSetup: {
                      aero: 'balanced',
                      gearing: 'balanced',
                      tires: 'balanced',
                      brakeBalance: 'balanced',
                      fuelLoad: 'standard',
                    },
                  })
                }
              />
            )}

            {activeMenuTab === 'settings' && (
              <SettingsScreen
                settings={settings}
                t={t}
                onBack={handleCloseMenuTab}
                onRequestTiltPermission={requestTiltPermission}
                onUpdateSettings={updateSettings}
              />
            )}

            {activeMenuTab === 'profile' && (
              <ProfileScreen
                profile={playerProfile}
                language={settings.language}
                t={t}
                onBack={handleCloseMenuTab}
                onUpdateProfile={handleUpdateProfile}
                onClearStats={handleClearProfileStats}
              />
            )}
          </div>
        )}

        {/* ==================== 3D RACE / LOADING VIEWPORT ==================== */}
        {screen !== 'garage' && screen !== 'intro' && (
          <div className="relative w-full h-full bg-[#090b10]">
            <SceneErrorBoundary
              key={`boundary-${settings.circuitId}-${sessionType}-${viewportKey}`}
              fallbackTitle={activeCircuit.name}
              backLabel={t.backToGarage}
              onReset={handleBackToGarage}
            >
              {readyToMountRaceKey === viewportKey && (
                <RaceViewport
                  key={`race-${settings.circuitId}-${sessionType}-${viewportKey}`}
                  screen={screen}
                  sessionType={sessionType}
                  enableFormationLap={
                    (activeRaceMode === 'career' || activeRaceMode === 'championship') &&
                    sessionType === 'race'
                  }
                  skipFormationRef={skipFormationRef}
                  startingGridOrder={startingGridOrder}
                  raceSeed={raceSeed}
                  teams={effectiveRaceTeams}
                  selectedTeamIndex={effectiveRaceTeamIdx}
                  selectedDriverIndex={effectiveRaceDriverIdx}
                  totalLaps={totalLaps}
                  settings={settings}
                  paused={paused}
                  tcamPreviewActive={screen === 'racing' && paused && showTcamEditor}
                  photoModeActive={screen === 'racing' && paused && showPhotoMode && !isLanRaceActive}
                  photoControlModeRef={photoControlModeRef}
                  photoHeightOffsetRef={photoHeightOffsetRef}
                  photoPitchTiltRef={photoPitchTiltRef}
                  photoResetToken={photoResetToken}
                  photoCaptureRef={photoCaptureRef}
                  steerResetToken={steerResetToken}
                  inputRef={inputRef}
                  pendingPitCompoundRef={pendingPitCompoundRef}
                  manualPitControlRef={manualPitControlRef}
                  rearViewActiveRef={rearViewActiveRef}
                  startLightsSyncRef={startLightsSyncRef}
                  startFromPresentationRef={startFromPresentationRef}
                  syncPreRaceCompoundRef={syncPreRaceCompoundRef}
                  onPitStopComplete={handlePitStopComplete}
                  onPreRaceWeather={handlePreRaceWeather}
                  onMinimapReady={setMinimapPath}
                  onLoadProgress={handleRaceLoadProgress}
                  onSceneReady={handleRaceSceneReady}
                  onSceneError={handleRaceSceneError}
                  onTelemetry={handleTelemetryUpdate}
                  onRaceFinished={handleRaceFinished}
                  onQualifyingFinished={handleQualifyingFinished}
                  onTimeTrialFinished={handleTimeTrialFinished}
                  lanBridge={isLanRaceActive ? lan.raceBridge : null}
                />
              )}
            </SceneErrorBoundary>

            {/* TRANSITION SPINNER OVERLAY (pure CSS/GPU rotating ring until full circuit is ready) */}
            {(screen === 'loading' || screen === 'racing') && !raceSceneReady && (
              <div
                data-loading-spinner="true"
                className="fixed inset-0 z-30 flex flex-col justify-between p-3 sm:p-6 overflow-hidden bg-[#090b10] select-none pointer-events-auto"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                }}
                onPointerDown={(e) => e.stopPropagation()}
                onTouchStart={(e) => e.stopPropagation()}
                onWheel={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="py-0.5 select-none shrink-0 w-[165px] sm:w-[228px]">
                    <FormulaGpLogo className="w-full h-auto max-w-full block" />
                  </div>
                </div>

                <div className="flex-1 flex items-center justify-center">
                  <div
                    aria-hidden="true"
                    className="w-11 h-11 sm:w-12 sm:h-12 rounded-full border-[3.5px] border-white/15 border-t-[#ff4500] animate-spin will-change-transform"
                  />
                </div>

                <div className="h-6 sm:h-8 shrink-0" aria-hidden="true" />
              </div>
            )}

            {/* CIRCUIT PRESENTATION SCREEN (shown only after full circuit load settles) */}
            {screen === 'loading' && raceSceneReady && (
              <div
                data-presentation-ready="true"
                className="fixed inset-0 z-30 flex flex-col justify-between p-3 sm:p-6 overflow-hidden bg-gradient-to-t from-black/88 via-[#090b10]/25 to-black/45"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="py-0.5 select-none shrink-0 w-[165px] sm:w-[228px]">
                    <FormulaGpLogo className="w-full h-auto max-w-full block" />
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onPointerDown={(e) => {
                        if (e.pointerType === 'mouse' && e.button !== 0) return;
                        e.stopPropagation();
                        setupPointerGuardRef.current = performance.now();
                        setShowSetupModal(true);
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (performance.now() - setupPointerGuardRef.current < 450) return;
                        setShowSetupModal(true);
                      }}
                      className="flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-lg bg-black/80 hover:bg-black/95 border border-white/20 text-[11px] sm:text-xs font-display font-bold tracking-wider uppercase text-white shadow-xl transition-none touch-manipulation cursor-pointer"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                      <span>{t.setupLabel}</span>
                      {hasCustomSetup && (
                        <span className="w-1.5 h-1.5 rounded-full bg-orange-400 shrink-0" />
                      )}
                    </button>

                    <button
                      type="button"
                      onPointerDown={(e) => {
                        if (e.pointerType === 'mouse' && e.button !== 0) return;
                        e.stopPropagation();
                        startPointerGuardRef.current = performance.now();
                        handleContinueFromIntro();
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (performance.now() - startPointerGuardRef.current < 500) return;
                        handleContinueFromIntro();
                      }}
                      className="flex items-center gap-1.5 px-4 sm:px-5 py-2 bg-gradient-to-r from-[#ff4500] to-[#ff6a00] hover:brightness-110 text-white font-display text-xs sm:text-sm font-bold italic tracking-wider skew-btn shadow-xl transition-none touch-manipulation cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5 fill-current unskew" />
                      <span className="inline-block unskew">{t.continueRace}</span>
                    </button>
                  </div>
                </div>

                {/* Bottom Quick Tire Selector & Circuit + Weather Briefing */}
                <div className="flex flex-row items-end justify-between gap-3 sm:gap-4">
                  <div className="w-[268px] sm:w-[336px] shrink-0 flex flex-col gap-1.5 sm:gap-2">
                    <div
                      onClick={(e) => e.stopPropagation()}
                      onPointerDown={(e) => e.stopPropagation()}
                      className="bg-black/80 border border-white/15 rounded-lg p-1.5 sm:p-2 shadow-xl cursor-default touch-manipulation"
                    >
                      <div className="flex items-center justify-between gap-2 px-0.5 mb-1">
                        <span className="text-[10px] sm:text-[11px] font-display font-bold uppercase tracking-wider text-white/65">
                          {t.startingTireLabel}
                        </span>
                        <span
                          className="text-[10px] sm:text-[11px] font-display font-bold uppercase tracking-wider"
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
                              aria-pressed={selected}
                              onPointerDown={(e) => {
                                if (e.pointerType === 'mouse' && e.button !== 0) return;
                                e.stopPropagation();
                                tirePointerGuardRef.current = performance.now();
                                handleSelectStartingTire(cmp.id);
                              }}
                              onClick={(e) => {
                                e.stopPropagation();
                                if (performance.now() - tirePointerGuardRef.current < 450) return;
                                handleSelectStartingTire(cmp.id);
                              }}
                              className={`flex flex-col items-center justify-center gap-0.5 py-1 px-0.5 sm:px-1 rounded border transition-none touch-manipulation min-w-0 cursor-pointer ${
                                selected
                                  ? 'bg-white/20 border-white text-white shadow-sm'
                                  : 'bg-[#141722]/90 border-white/10 text-white/70 hover:bg-white/10 hover:text-white'
                              }`}
                            >
                              <TireBadgeIcon compound={cmp} size={18} />
                              <span className="text-[9px] sm:text-[10px] font-semibold leading-tight truncate max-w-full">
                                {getTireCompoundLabel(cmp.id, t)}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="font-display text-xs sm:text-base font-bold tracking-wider text-white">
                      {activeCircuit.grandPrix} ·{' '}
                      {sessionType === 'qualifying'
                        ? t.qualifyingBadge
                        : sessionType === 'timeTrial'
                          ? `${t.timeTrialBadge} ${formatLapTime(getTrialTargetLapMs(settings.drivingMode))}`
                          : `${totalLaps} ${t.lapsLabel}`}
                    </div>
                  </div>

                  <div className="text-right min-w-0 max-w-md flex flex-col items-end gap-1">
                    <div
                      className={`inline-flex items-center gap-1.5 self-end px-2.5 py-1 rounded border font-display text-[10px] sm:text-xs font-bold uppercase tracking-wider shadow ${
                        preRaceWeather.isRaining || preRaceWeather.condition === 'wet'
                          ? 'bg-sky-950/85 border-sky-400/55 text-sky-100'
                          : preRaceWeather.condition === 'damp'
                            ? 'bg-cyan-950/80 border-cyan-400/45 text-cyan-100'
                            : 'bg-black/80 border-emerald-400/40 text-emerald-200'
                      }`}
                    >
                      {preRaceWeather.isRaining || preRaceWeather.condition === 'wet' ? (
                        <CloudRain className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                      ) : preRaceWeather.condition === 'damp' ? (
                        <Droplets className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                      ) : (
                        <Sun className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                      )}
                      <span>
                        {preRaceWeather.isRaining || preRaceWeather.condition === 'wet'
                          ? t.initialTrackWet
                          : preRaceWeather.condition === 'damp'
                            ? t.initialTrackDamp
                            : t.initialTrackDry}
                      </span>
                    </div>

                    <div className="flex items-center justify-end gap-2 font-display text-base sm:text-2xl font-bold tracking-wide text-white leading-tight">
                      <CountryFlag code={CIRCUIT_COUNTRY_CODE[settings.circuitId]} size="md" />
                      <span>{activeCircuit.name}</span>
                    </div>
                    <div className="text-[11px] sm:text-xs text-white/75">{activeCircuit.subtitle}</div>
                    <div className="text-[10px] sm:text-xs font-semibold text-white/90 tracking-wide">
                      {sessionType === 'qualifying'
                        ? t.qualifyingSubtitle
                        : sessionType === 'timeTrial'
                          ? t.trialDesc
                          : t.launchTip}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* LIVE RACE HUD + TOUCH CONTROLS */}
            {screen === 'racing' && raceSceneReady && !paused && (
              <>
                <RaceHud
                  telemetry={telemetry}
                  sessionType={sessionType}
                  targetLapMs={sessionType === 'timeTrial' ? getTrialTargetLapMs(settings.drivingMode) : null}
                  minimapPath={minimapPath}
                  cameraMode={settings.cameraMode}
                  rearViewBtnRef={rearViewBtnRef}
                  drsMode={settings.drsMode}
                  pendingPitCompound={pendingPitCompound}
                  pitStopMode={settings.pitStopMode ?? 'auto'}
                  manualPitPhase={manualPitPhase}
                  manualPitChanged={manualPitChanged}
                  manualPitActiveTire={manualPitActiveTire}
                  manualPitDoneMs={manualPitDoneMs}
                  pitStopToastMs={pitStopToastMs}
                  startLightsSyncRef={startLightsSyncRef}
                  t={t}
                  onSelectPitCompound={handleSelectPitCompound}
                  onConfirmManualPit={handleConfirmManualPit}
                  onManualPitTireClick={handleManualPitTireClick}
                  onCycleCamera={cycleCamera}
                  onRearViewPointerDown={handleRearViewPointerDown}
                  onRearViewPointerUp={handleRearViewPointerUp}
                  onToggleDrs={handleToggleDrs}
                  onPause={handlePause}
                  onSkipFormation={handleSkipFormation}
                />
                <TouchControls
                  steeringMode={settings.steeringMode}
                  inputRef={inputRef}
                  isCssRotated={isPortrait}
                  steerResetToken={steerResetToken}
                  onSteerChange={handleTouchSteerChange}
                />
              </>
            )}

            {/* PAUSE MENU OVERLAY */}
            {screen === 'racing' && paused && !showTcamEditor && !showPhotoMode && (
              <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-2.5 sm:p-4">
                <div className="w-full max-w-sm sm:max-w-md max-h-full overflow-y-auto modal-scroll bg-[#12141c] border border-white/15 rounded-xl p-3.5 sm:p-5 flex flex-col gap-2 sm:gap-2.5 shadow-2xl">
                  <h2 className="font-display text-lg sm:text-xl font-bold tracking-wider text-center text-white">
                    {t.paused}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setPaused(false)}
                    className="flex items-center justify-center gap-2 py-2 sm:py-2.5 px-4 rounded-lg bg-red-600 hover:bg-red-500 font-display font-bold text-xs sm:text-sm tracking-wider text-white transition-colors"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>{t.resume}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowTcamEditor(true)}
                    className="flex items-center justify-center gap-2 py-2 sm:py-2.5 px-4 rounded-lg bg-[#1d202c] hover:bg-white/15 border border-white/10 font-semibold text-xs sm:text-sm text-white transition-colors"
                  >
                    <Camera className="w-4 h-4 text-cyan-400" />
                    <span>{t.tcamAdjustBtn}</span>
                  </button>
                  <div className="flex flex-col gap-1">
                    <button
                      type="button"
                      disabled={isLanRaceActive}
                      onClick={handleOpenPhotoMode}
                      className={`flex items-center justify-center gap-2 py-2 sm:py-2.5 px-4 rounded-lg border font-semibold text-xs sm:text-sm transition-colors ${
                        isLanRaceActive
                          ? 'bg-[#171923] border-white/5 text-white/35 cursor-not-allowed'
                          : 'bg-[#1d202c] hover:bg-white/15 border-white/10 text-white'
                      }`}
                    >
                      <Aperture className={`w-4 h-4 ${isLanRaceActive ? 'text-white/30' : 'text-red-400'}`} />
                      <span>{t.photoModeBtn}</span>
                    </button>
                    {isLanRaceActive && (
                      <p className="text-[10px] text-center text-white/45 leading-tight">
                        {t.photoModeLanDisabled}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowSettingsModal(true)}
                    className="flex items-center justify-center gap-2 py-2 sm:py-2.5 px-4 rounded-lg bg-[#1d202c] hover:bg-white/15 border border-white/10 font-semibold text-xs sm:text-sm text-white transition-colors"
                  >
                    <Settings className="w-4 h-4" />
                    <span>{t.settings}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleRestartRace}
                    className="flex items-center justify-center gap-2 py-2 sm:py-2.5 px-4 rounded-lg bg-[#1d202c] hover:bg-white/15 border border-white/10 font-semibold text-xs sm:text-sm text-white transition-colors"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>{t.restartRace}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleBackToGarage}
                    className="py-1.5 sm:py-2 px-4 rounded-lg text-xs font-semibold text-white/70 hover:text-white transition-colors"
                  >
                    {t.backToGarage}
                  </button>
                </div>
              </div>
            )}

            {/* LIGHTWEIGHT PHOTO MODE OVERLAY (inside Pause Menu, single-player only) */}
            {screen === 'racing' && paused && showPhotoMode && !isLanRaceActive && (
              <div className="fixed inset-0 z-40 pointer-events-none flex flex-col justify-between p-3 sm:p-5">
                {/* Top row: minimal toggle on left + always-visible compact FORMULA GP signature on right */}
                <div className="flex items-start justify-between gap-2">
                  <div className="pointer-events-auto flex items-center gap-1.5">
                    {photoHudHidden ? (
                      <button
                        type="button"
                        onClick={() => setPhotoHudHidden(false)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-black/55 hover:bg-black/75 border border-white/20 text-[11px] font-semibold text-white transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>{t.photoModeShowUi}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setPhotoHudHidden(false);
                          setShowPhotoMode(false);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black/60 hover:bg-black/80 border border-white/20 text-[11px] sm:text-xs font-display font-bold tracking-wider text-white transition-colors"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>{t.photoModeBack}</span>
                      </button>
                    )}
                  </div>

                  {/* Exact Main Menu Formula GP signature (always visible, matches PNG watermark) */}
                  <div className="w-[128px] sm:w-[176px] select-none shrink-0">
                    <FormulaGpLogo
                      className="w-full h-auto max-w-full block"
                      preserveAspectRatio="xMaxYMid meet"
                    />
                  </div>
                </div>

                {/* Bottom compact controls bar (hidden when user toggles Hide UI) */}
                {!photoHudHidden && (
                  <div className="pointer-events-auto mx-auto w-full max-w-2xl bg-[#0b0e15]/78 border border-white/20 rounded-xl px-2.5 py-2 sm:px-3.5 sm:py-2.5 shadow-2xl flex flex-col gap-2">
                    <div className="grid grid-cols-2 gap-3 text-[10px] sm:text-[11px] text-white/85">
                      <label className="flex items-center gap-2">
                        <span className="font-display font-bold tracking-wider uppercase shrink-0 w-14 sm:w-16 text-white/75">
                          {t.photoModeHeight}
                        </span>
                        <input
                          type="range"
                          min={-1.0}
                          max={6.0}
                          step={0.1}
                          value={photoHeightOffset}
                          onChange={(e) => setPhotoHeightOffset(parseFloat(e.target.value))}
                          className="w-full accent-red-500 h-1.5 cursor-pointer"
                        />
                      </label>
                      <label className="flex items-center gap-2">
                        <span className="font-display font-bold tracking-wider uppercase shrink-0 w-14 sm:w-16 text-white/75">
                          {t.photoModeTilt}
                        </span>
                        <input
                          type="range"
                          min={-25}
                          max={25}
                          step={1}
                          value={photoPitchTilt}
                          onChange={(e) => setPhotoPitchTilt(parseFloat(e.target.value))}
                          className="w-full accent-red-500 h-1.5 cursor-pointer"
                        />
                      </label>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <div className="inline-flex rounded-lg overflow-hidden border border-white/15 bg-black/45">
                        <button
                          type="button"
                          onClick={() => setPhotoControlMode('orbit')}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                            photoControlMode === 'orbit'
                              ? 'bg-white/20 text-white'
                              : 'text-white/65 hover:text-white'
                          }`}
                        >
                          <RotateCw className="w-3.5 h-3.5" />
                          <span>{t.photoModeRotate}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPhotoControlMode('pan')}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                            photoControlMode === 'pan'
                              ? 'bg-white/20 text-white'
                              : 'text-white/65 hover:text-white'
                          }`}
                        >
                          <Move className="w-3.5 h-3.5" />
                          <span>{t.photoModePan}</span>
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setPhotoHeightOffset(0);
                            setPhotoPitchTilt(0);
                            setPhotoResetToken((n) => n + 1);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-[11px] font-semibold text-white transition-colors"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>{t.photoModeReset}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPhotoHudHidden(true)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-[11px] font-semibold text-white transition-colors"
                        >
                          <EyeOff className="w-3.5 h-3.5" />
                          <span>{t.photoModeHideUi}</span>
                        </button>
                        <button
                          type="button"
                          onClick={handlePhotoCapture}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-display font-bold text-[11px] sm:text-xs tracking-wider text-white transition-colors ${
                            photoSavedFlash
                              ? 'bg-emerald-600'
                              : 'bg-red-600 hover:bg-red-500'
                          }`}
                        >
                          {photoSavedFlash ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>{t.photoModeSaved}</span>
                            </>
                          ) : (
                            <>
                              <Download className="w-3.5 h-3.5" />
                              <span>{t.photoModeCapture}</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* LIVE T-CAM POSITION EDITOR OVERLAY (inside Pause Menu) */}
            {screen === 'racing' && paused && showTcamEditor && (() => {
              const tcamOff = settings.tcamOffset ?? { height: 0, depth: 0, pitch: 0 };
              const isDefaultTcam =
                tcamOff.height === 0 && tcamOff.depth === 0 && tcamOff.pitch === 0;
              const heightCm = Math.round(tcamOff.height * 100);
              const depthCm = Math.round(tcamOff.depth * 100);
              return (
                <div className="fixed inset-0 z-40 flex items-end justify-center bg-transparent p-2 sm:p-4 pointer-events-auto">
                  <div className="w-full max-w-md max-h-[82vh] overflow-y-auto modal-scroll bg-[#0b0d13]/20 border border-white/25 rounded-xl p-3 sm:p-4 flex flex-col gap-2.5 shadow-xl [text-shadow:0_1px_3px_rgba(0,0,0,0.95)]">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Camera className="w-4 h-4 text-cyan-300 shrink-0 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]" />
                        <h3 className="font-display text-xs sm:text-sm font-bold tracking-wider text-white">
                          {t.tcamAdjustTitle}
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowTcamEditor(false)}
                        className="p-1 rounded-md bg-black/35 text-white/85 hover:text-white hover:bg-black/55 border border-white/15 transition-colors"
                        aria-label={t.tcamDoneBtn}
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Height */}
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center justify-between text-[11px] sm:text-xs">
                        <span className="font-semibold text-white">{t.tcamHeightLabel}</span>
                        <span className="font-mono font-bold text-cyan-300 tabular-nums">
                          {heightCm > 0 ? `+${heightCm}` : heightCm} cm
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => updateTcamOffset('height', tcamOff.height - 0.02)}
                          className="w-8 h-7 rounded-md bg-black/45 hover:bg-black/65 border border-white/25 text-white font-bold text-sm leading-none shrink-0"
                        >
                          −
                        </button>
                        <input
                          type="range"
                          min={-0.3}
                          max={0.35}
                          step={0.01}
                          value={tcamOff.height}
                          onChange={(e) => updateTcamOffset('height', Number(e.target.value))}
                          className="flex-1 accent-cyan-400 h-2 cursor-pointer"
                        />
                        <button
                          type="button"
                          onClick={() => updateTcamOffset('height', tcamOff.height + 0.02)}
                          className="w-8 h-7 rounded-md bg-black/45 hover:bg-black/65 border border-white/25 text-white font-bold text-sm leading-none shrink-0"
                        >
                          +
                        </button>
                      </div>
                    </div>

                    {/* Depth / Distance */}
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center justify-between text-[11px] sm:text-xs">
                        <span className="font-semibold text-white">{t.tcamDepthLabel}</span>
                        <span className="font-mono font-bold text-cyan-300 tabular-nums">
                          {depthCm > 0 ? `+${depthCm}` : depthCm} cm
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => updateTcamOffset('depth', tcamOff.depth - 0.02)}
                          className="w-8 h-7 rounded-md bg-black/45 hover:bg-black/65 border border-white/25 text-white font-bold text-sm leading-none shrink-0"
                        >
                          −
                        </button>
                        <input
                          type="range"
                          min={-0.45}
                          max={0.45}
                          step={0.01}
                          value={tcamOff.depth}
                          onChange={(e) => updateTcamOffset('depth', Number(e.target.value))}
                          className="flex-1 accent-cyan-400 h-2 cursor-pointer"
                        />
                        <button
                          type="button"
                          onClick={() => updateTcamOffset('depth', tcamOff.depth + 0.02)}
                          className="w-8 h-7 rounded-md bg-black/45 hover:bg-black/65 border border-white/25 text-white font-bold text-sm leading-none shrink-0"
                        >
                          +
                        </button>
                      </div>
                    </div>

                    {/* Pitch */}
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center justify-between text-[11px] sm:text-xs">
                        <span className="font-semibold text-white">{t.tcamPitchLabel}</span>
                        <span className="font-mono font-bold text-cyan-300 tabular-nums">
                          {tcamOff.pitch > 0 ? `+${tcamOff.pitch.toFixed(1)}` : tcamOff.pitch.toFixed(1)}°
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => updateTcamOffset('pitch', tcamOff.pitch - 0.5)}
                          className="w-8 h-7 rounded-md bg-black/45 hover:bg-black/65 border border-white/25 text-white font-bold text-sm leading-none shrink-0"
                        >
                          −
                        </button>
                        <input
                          type="range"
                          min={-8}
                          max={8}
                          step={0.5}
                          value={tcamOff.pitch}
                          onChange={(e) => updateTcamOffset('pitch', Number(e.target.value))}
                          className="flex-1 accent-cyan-400 h-2 cursor-pointer"
                        />
                        <button
                          type="button"
                          onClick={() => updateTcamOffset('pitch', tcamOff.pitch + 0.5)}
                          className="w-8 h-7 rounded-md bg-black/45 hover:bg-black/65 border border-white/25 text-white font-bold text-sm leading-none shrink-0"
                        >
                          +
                        </button>
                      </div>
                    </div>

                    {/* Restore Default & Done Actions */}
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={resetTcamOffset}
                        disabled={isDefaultTcam}
                        className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border font-semibold text-xs transition-colors ${
                          isDefaultTcam
                            ? 'bg-black/30 border-white/15 text-white/55 cursor-not-allowed'
                            : 'bg-black/50 hover:bg-black/70 border-white/30 text-white'
                        }`}
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{t.tcamResetDefault}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowTcamEditor(false)}
                        className="px-4 py-2 rounded-lg bg-red-600/90 hover:bg-red-500 font-display font-bold text-xs tracking-wider text-white transition-colors shadow"
                      >
                        {t.tcamDoneBtn}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* QUALIFYING GRID RESULTS SCREEN */}
            {screen === 'qualiResults' && (
              <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/84 p-2 sm:p-4">
                <div className="w-full max-w-4xl max-h-full flex flex-col bg-[#12141c] border border-white/15 rounded-xl overflow-hidden shadow-2xl">
                  <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 sm:px-4 sm:py-3 bg-[#181b25] border-b border-white/10 shrink-0">
                    <div className="flex items-center gap-2 min-w-0">
                      <Timer className="w-4 h-4 sm:w-5 sm:h-5 text-cyan-400 shrink-0" />
                      <div className="min-w-0">
                        <h2 className="flex items-center gap-2 font-display text-sm sm:text-lg font-bold tracking-wider text-white truncate">
                          <span>{t.qualifyingTitle}</span>
                          <span>·</span>
                          <CountryFlag code={CIRCUIT_COUNTRY_CODE[settings.circuitId]} size="sm" />
                          <span className="truncate">{activeCircuit.name}</span>
                        </h2>
                        <p className="text-[10px] sm:text-[11px] text-white/65 truncate">
                          {t.qualifyingYourPos}: P
                          {qualiGridResults.find((r) => r.isPlayer)?.position ?? '-'} ·{' '}
                          {formatLapTime(
                            qualiGridResults.find((r) => r.isPlayer)?.lapTimeMs ?? null
                          )}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={handleStartRaceFromQualifying}
                        className="flex items-center gap-1.5 px-3.5 sm:px-5 py-1.5 sm:py-2 rounded-lg bg-gradient-to-r from-[#ff4500] to-[#ff6a00] hover:brightness-110 text-xs sm:text-sm font-display font-bold italic tracking-wider text-white shadow-lg transition-all"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>{t.goToRaceBtn}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleBackToGarage}
                        className="px-2.5 sm:px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] sm:text-xs font-semibold text-white transition-colors"
                      >
                        {t.backToGarage}
                      </button>
                    </div>
                  </div>

                  <div className="modal-scroll flex-1 min-h-0 overflow-y-auto p-2.5 sm:p-3 grid grid-cols-1 min-[520px]:grid-cols-2 gap-2">
                    {[qualiGridResults.slice(0, 10), qualiGridResults.slice(10, 20)].map(
                      (colRows, colIdx) => (
                        <div key={colIdx} className="flex flex-col gap-1.5">
                          {colRows.map((row) => (
                            <div
                              key={row.id}
                              className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border font-display text-[11px] sm:text-xs tabular-nums ${
                                row.isPlayer
                                  ? 'bg-cyan-500/20 border-cyan-400/60 text-white font-bold'
                                  : 'bg-[#171c28] border-white/8 text-white/85'
                              }`}
                            >
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="w-6 text-white/60 font-bold shrink-0">
                                  P{row.position}
                                </span>
                                <span
                                  className="w-1.5 h-4 rounded-sm shrink-0"
                                  style={{ backgroundColor: row.teamColor }}
                                />
                                <CountryFlag code={row.flagCode} size="xs" />
                                <span className="truncate">{row.name}</span>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="text-emerald-400">
                                  {formatLapTime(row.lapTimeMs)}
                                </span>
                                <span className="text-[10px] text-white/55 w-12 text-right">
                                  {row.position === 1
                                    ? 'POLE'
                                    : `+${(row.gapMs / 1000).toFixed(2)}s`}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* BARCELONA ROOKIE TIME TRIAL RESULTS SCREEN */}
            {screen === 'trialResults' && (
              <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/84 p-3 sm:p-5">
                <div className="w-full max-w-lg bg-[#12141c] border border-white/15 rounded-xl p-4 sm:p-6 flex flex-col gap-4 shadow-2xl">
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        career.trialPassed
                          ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-300'
                          : 'bg-red-500/20 border border-red-400/50 text-red-300'
                      }`}
                    >
                      {career.trialPassed ? (
                        <Award className="w-5 h-5" />
                      ) : (
                        <Timer className="w-5 h-5" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <h2 className="font-display text-base sm:text-xl font-bold tracking-wider text-white">
                        {career.trialPassed ? t.trialPassTitle : t.trialFailTitle}
                      </h2>
                      <p className="text-xs text-white/70">
                        {career.trialPassed ? t.trialPassDesc : t.trialFailDesc}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="p-3 rounded-lg bg-[#181d2b] border border-white/10">
                      <div className="text-[10px] font-display font-bold uppercase text-white/55">
                        {t.bestLap}
                      </div>
                      <div
                        className={`font-display text-lg sm:text-xl font-black tabular-nums ${
                          career.trialPassed ? 'text-emerald-400' : 'text-red-400'
                        }`}
                      >
                        {formatLapTime(trialResultMs)}
                      </div>
                    </div>
                    <div className="p-3 rounded-lg bg-[#181d2b] border border-white/10">
                      <div className="text-[10px] font-display font-bold uppercase text-white/55">
                        {t.trialTargetTimeLabel}
                      </div>
                      <div className="font-display text-lg sm:text-xl font-black tabular-nums text-amber-300">
                        {formatLapTime(getTrialTargetLapMs(settings.drivingMode))}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        handleBackToGarage();
                        setActiveMenuTab('career');
                      }}
                      className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition-colors"
                    >
                      {t.backBtn}
                    </button>
                    {career.trialPassed ? (
                      <button
                        type="button"
                        onClick={() => {
                          handleBackToGarage();
                          setActiveMenuTab('career');
                        }}
                        className="px-5 py-2 rounded-lg bg-gradient-to-r from-[#ff4500] to-[#ff6a00] hover:brightness-110 font-display text-xs sm:text-sm font-bold italic tracking-wider text-white shadow-lg"
                      >
                        {t.trialViewOffersBtn}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleRestartRace}
                        className="px-5 py-2 rounded-lg bg-red-600 hover:bg-red-500 font-display text-xs sm:text-sm font-bold tracking-wider text-white shadow-lg"
                      >
                        {t.trialRetryBtn}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* LOW-POLY PODIUM CELEBRATION SCREEN */}
            {screen === 'podium' && (
              <PodiumScreen
                standings={finalStandings}
                teams={effectiveRaceTeams}
                circuitName={activeCircuit.name}
                circuitCountryCode={CIRCUIT_COUNTRY_CODE[settings.circuitId]}
                t={t}
                onContinue={() => setScreen('results')}
              />
            )}

            {/* CHECKERED FLAG RESULTS SCREEN */}
            {screen === 'results' && (
              <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/82 p-2 sm:p-4">
                <div className="w-full max-w-3xl max-h-full flex flex-col bg-[#12141c] border border-white/15 rounded-xl overflow-hidden shadow-2xl">
                  <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 sm:px-4 sm:py-3 bg-[#181b25] border-b border-white/10 shrink-0">
                    <div className="flex items-center gap-2 min-w-0">
                      <Flag className="w-4 h-4 sm:w-5 sm:h-5 text-red-500 shrink-0" />
                      <div className="min-w-0">
                        <h2 className="flex items-center gap-2 font-display text-sm sm:text-lg font-bold tracking-wider text-white truncate">
                          <span>{t.raceFinished}</span>
                          <span>·</span>
                          <CountryFlag code={CIRCUIT_COUNTRY_CODE[settings.circuitId]} size="sm" />
                          <span className="truncate">{activeCircuit.name}</span>
                        </h2>
                        <p className="text-[10px] sm:text-[11px] text-white/60 truncate">
                          {t.finalStandings}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                      {hasCareerOffersPending && (
                        <button
                          type="button"
                          onClick={() => {
                            handleBackToGarage();
                            setActiveMenuTab('career');
                          }}
                          className="px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] sm:text-xs font-display font-bold tracking-wider transition-colors whitespace-nowrap"
                        >
                          {t.trialViewOffersBtn}
                        </button>
                      )}
                      {hasNextSeasonRound && (
                        <button
                          type="button"
                          onClick={handleNextSeasonRoundFromResults}
                          className="px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-[11px] sm:text-xs font-display font-bold tracking-wider text-white transition-colors whitespace-nowrap"
                        >
                          {t.nextRoundCta}
                        </button>
                      )}
                      {activeRaceMode === 'simple' && (
                        <button
                          type="button"
                          onClick={handleRestartRace}
                          className="px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-[11px] sm:text-xs font-display font-bold tracking-wider text-white transition-colors whitespace-nowrap"
                        >
                          {t.raceAgain}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleBackToGarage}
                        className="px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] sm:text-xs font-semibold text-white transition-colors whitespace-nowrap"
                      >
                        {t.backToGarage}
                      </button>
                    </div>
                  </div>

                  {/* Career Objective, Reputation, Sponsors & Mentor Post-Race Summary */}
                  {activeRaceMode === 'career' && career.lastRaceReview && (
                    <div className="px-3 py-2 bg-[#161c2a] border-b border-white/10 flex flex-col gap-1.5 text-[11px] shrink-0">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          {career.lastRaceReview.objectives.map((obj) => (
                            <span
                              key={obj.id}
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border font-semibold ${
                                obj.completed
                                  ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                                  : 'bg-red-500/15 border-red-400/40 text-red-300'
                              }`}
                            >
                              {obj.completed ? (
                                <Check className="w-3 h-3 shrink-0" />
                              ) : (
                                <X className="w-3 h-3 shrink-0" />
                              )}
                              <span>
                                {obj.type === 'finish_pos'
                                  ? `${t.objFinishPosPrefix}${obj.targetPos}+`
                                  : t.objBeatTeammate}
                              </span>
                            </span>
                          ))}

                          {career.lastRaceReview.completedSponsorIds?.map((spId) => (
                            <span
                              key={spId}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded border bg-sky-500/15 border-sky-400/40 text-sky-200 font-semibold"
                            >
                              <ShieldCheck className="w-3 h-3 shrink-0" />
                              <span>{getSponsorDefinition(spId).name} ✓</span>
                            </span>
                          ))}
                        </div>

                        <div className="flex items-center gap-3 font-display font-bold tabular-nums">
                          {typeof career.lastRaceReview.reputationDelta === 'number' && (
                            <span className="text-sky-300">
                              +{career.lastRaceReview.reputationDelta} REP
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1 text-amber-300">
                            <Star className="w-3.5 h-3.5 fill-amber-300 text-amber-300" />
                            {t.driverRatingLabel}: {career.lastRaceReview.ratingBefore} →{' '}
                            {career.lastRaceReview.ratingAfter}
                          </span>
                        </div>
                      </div>

                      {career.lastRaceReview.mentorReaction && (
                        <div className="flex items-center gap-2.5 text-white/85 leading-snug pt-0.5">
                          <CareerPortrait
                            role="mentor"
                            alt={`${CAREER_MENTOR_NAME} — ${t.mentorLabel}`}
                            className="w-12 sm:w-14"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1 text-[10px] font-display font-bold uppercase text-sky-300">
                              <MessageSquareQuote className="w-3 h-3 shrink-0" />
                              <span>{CAREER_MENTOR_NAME}</span>
                            </div>
                            <p className="text-[11px] text-white/85 leading-snug">
                              {t.mentorReactions[career.lastRaceReview.mentorReaction]}
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="modal-scroll flex-1 min-h-0 overflow-y-auto overflow-x-auto p-2 sm:p-3">
                    <table className="w-full text-left border-collapse font-display text-[11px] sm:text-xs tabular-nums">
                      <thead>
                        <tr className="text-[9px] sm:text-[10px] text-white/50 border-b border-white/10">
                          <th className="py-1 sm:py-1.5 px-1.5 sm:px-2">{t.posHeader}</th>
                          <th className="py-1 sm:py-1.5 px-1.5 sm:px-2">{t.driverHeader}</th>
                          <th className="py-1 sm:py-1.5 px-1.5 sm:px-2">{t.teamHeader}</th>
                          <th className="py-1 sm:py-1.5 px-1.5 sm:px-2 text-right">
                            {t.bestLapHeader}
                          </th>
                          <th className="py-1 sm:py-1.5 px-1.5 sm:px-2 text-right">{t.gapHeader}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {finalStandings.map((row) => (
                          <tr
                            key={row.id}
                            className={`border-b border-white/5 ${
                              row.isPlayer
                                ? 'bg-red-600/25 font-bold text-white'
                                : 'text-white/85'
                            }`}
                          >
                            <td className="py-1 sm:py-1.5 px-1.5 sm:px-2">{row.position}</td>
                            <td className="py-1 sm:py-1.5 px-1.5 sm:px-2 max-w-[130px] sm:max-w-none">
                              <div className="flex items-center gap-1.5 truncate">
                                <CountryFlag code={row.flagCode} size="xs" />
                                <span className="inline-block w-7 sm:w-8 text-white/60 shrink-0">
                                  {row.code}
                                </span>
                                <span className="truncate">{row.name}</span>
                              </div>
                            </td>
                            <td className="py-1 sm:py-1.5 px-1.5 sm:px-2">
                              <span className="inline-flex items-center gap-1.5">
                                <span
                                  className="w-1.5 h-3 rounded-sm shrink-0"
                                  style={{ backgroundColor: row.teamColor }}
                                />
                                <span className="truncate max-w-[85px] sm:max-w-[140px]">
                                  {row.teamName}
                                </span>
                              </span>
                            </td>
                            <td className="py-1 sm:py-1.5 px-1.5 sm:px-2 text-right text-emerald-400 whitespace-nowrap">
                              {formatLapTime(row.bestLapMs)}
                            </td>
                            <td className="py-1 sm:py-1.5 px-1.5 sm:px-2 text-right whitespace-nowrap">
                              {row.position === 1
                                ? formatLapTime(row.finishTimeMs)
                                : `+${row.gapSeconds.toFixed(2)}s`}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* IN-RACE SETUP & PAUSE SETTINGS MODALS */}
        {showSetupModal && (
          <SetupModal
            carSetup={settings.carSetup}
            t={t}
            onChangeSetup={(carSetup: CarSetupConfig) => updateSettings({ carSetup })}
            onResetSetup={() =>
              updateSettings({
                carSetup: {
                  aero: 'balanced',
                  gearing: 'balanced',
                  tires: 'balanced',
                  brakeBalance: 'balanced',
                  fuelLoad: 'standard',
                },
              })
            }
            onClose={() => setShowSetupModal(false)}
          />
        )}

        {showSettingsModal && (
          <SettingsModal
            settings={settings}
            inRace={screen === 'racing'}
            t={t}
            onRequestTiltPermission={requestTiltPermission}
            onUpdateSettings={updateSettings}
            onClose={() => setShowSettingsModal(false)}
          />
        )}
      </div>
    </div>
  );
}
