export type LanguageCode = 'en' | 'es' | 'pt' | 'it' | 'de' | 'fr';

export type CameraMode = 'tcam' | 'cockpit' | 'chase';

export interface TcamOffsetConfig {
  height: number;
  depth: number;
  pitch: number;
}

export type SteeringMode = 'arrows' | 'wheel' | 'tilt';

export type DrsMode = 'auto' | 'manual';

export type WeatherMode = 'dry' | 'rain' | 'dynamic';

export type AiDifficulty = 'easy' | 'medium' | 'hard';

export type DrivingMode = 'arcade' | 'simulator';

export type CircuitId = 'austria' | 'interlagos' | 'hungaroring' | 'spa' | 'monaco' | 'austin' | 'monza' | 'suzuka' | 'silverstone' | 'mexico' | 'shanghai' | 'melbourne' | 'bahrain' | 'barcelona' | 'baku' | 'canada' | 'zandvoort' | 'singapore' | 'sepang' | 'hockenheim' | 'paulRicard' | 'portimao' | 'istanbul' | 'abuDhabi';

export type TrackCondition = 'dry' | 'damp' | 'wet';

export type LapCount = 1 | 3 | 5 | 10 | 15 | 20 | 25;

export type TireCompoundId = 'soft' | 'medium' | 'hard' | 'intermediate' | 'wet';

export interface TireCompoundConfig {
  id: TireCompoundId;
  code: 'S' | 'M' | 'H' | 'I' | 'W';
  color: string;
  gripMultiplier: number;
  offTrackBonus: number;
  dragPenalty: number;
  wearPerKm: number;
  gripRating: number; // 1..5
  durabilityRating: number; // 1..5
}

export type GameScreen =
  | 'intro'
  | 'garage'
  | 'loading'
  | 'racing'
  | 'podium'
  | 'results'
  | 'qualiResults'
  | 'trialResults';

export type RaceSessionType = 'race' | 'qualifying' | 'timeTrial';

export interface QualifyingResultEntry {
  id: string;
  code: string;
  name: string;
  flagCode: string;
  teamId: string;
  teamName: string;
  teamColor: string;
  teamFlagCode: string;
  position: number;
  lapTimeMs: number;
  gapMs: number;
  isPlayer: boolean;
}

export interface DriverConfig {
  id: string;
  name: string;
  code: string;
  number: number;
  flagCode: string;
  helmetColor: string;
  paceFactor: number;
}

export interface TeamConfig {
  id: string;
  name: string;
  flagCode: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  rimColor: string;
  haloStripeColor: string;
  liveryLayers?: LiveryLayer[];
  drivers: [DriverConfig, DriverConfig];
}

export type LiveryZone = 'right' | 'left' | 'top' | 'front' | 'rear';

export type LiveryShapeType =
  | 'square'
  | 'circle'
  | 'triangle'
  | 'rectangle'
  | 'star'
  | 'pentagon'
  | 'hexagon'
  | 'diamond'
  | 'stripe';

export type LiveryFontId = 'chakra' | 'impact' | 'sans' | 'serif' | 'mono';

export interface LiveryLayer {
  id: string;
  type: 'shape' | 'text' | 'sponsor';
  zone: LiveryZone;
  x: number; // 0..1 inside zone
  y: number; // 0..1 inside zone
  scale: number; // 0.08..2.5 uniform scale
  scaleX: number; // 0.2..3.0 independent X scale
  scaleY: number; // 0.2..3.0 independent Y scale
  useIndependentScale: boolean;
  rotation: number; // 0..360 deg
  opacity: number; // 0..1
  color: string; // #RRGGBB
  gradientEnabled: boolean;
  color2: string; // #RRGGBB
  gradientAngle: number; // 0..360 deg
  mirror: boolean;
  visible: boolean;
  shape?: LiveryShapeType;
  text?: string;
  font?: LiveryFontId;
  sponsorId?: string;
}

export type AeroSetup = 'low' | 'balanced' | 'high';

export type GearingSetup = 'short' | 'balanced' | 'long';

export type TireSetup = 'low' | 'balanced' | 'high';

export type BrakeBalanceSetup = 'rear' | 'balanced' | 'front';

export type FuelLoadSetup = 'light' | 'standard' | 'heavy';

export interface CarSetupConfig {
  aero: AeroSetup;
  gearing: GearingSetup;
  tires: TireSetup;
  brakeBalance?: BrakeBalanceSetup;
  fuelLoad?: FuelLoadSetup;
}

export type MenuTabId = 'career' | 'championship' | 'simple' | 'lan' | 'garage' | 'settings' | 'profile';

export interface PlayerStats {
  racesPlayed: number;
  wins: number;
  podiums: number;
  poles: number;
  totalPoints: number;
  fastestLaps: number;
  championshipsWon: number;
}

export interface SimpleModeStats {
  racesPlayed: number;
  wins: number;
  podiums: number;
  totalPoints: number;
  fastestLaps: number;
}

export interface PlayerStatsByMode {
  career: PlayerStats;
  championship: PlayerStats;
  simple: SimpleModeStats;
}

export type ActiveRaceMode = 'simple' | 'career' | 'championship';

export type ProfileStatsScope = ActiveRaceMode | 'all';

export interface PlayerProfile {
  name: string;
  firstName: string;
  lastName: string;
  code: string;
  number: number;
  flagCode: string;
  helmetColor: string;
  avatarDataUrl: string | null;
  stats: PlayerStats;
  statsByMode: PlayerStatsByMode;
}

export type ChampionshipFormat = '25' | '50' | '100';

export interface SeasonRoundResult {
  round: number;
  circuitId: CircuitId;
  playerPos: number;
  winnerName: string;
  winnerTeam: string;
  pointsEarned: number;
}

export type CareerPhase =
  | 'trial'
  | 'initial_offers'
  | 'active'
  | 'midseason_offers'
  | 'endseason_offers'
  | 'completed';

export type CareerObjectiveType = 'finish_pos' | 'beat_teammate';

export interface CareerObjective {
  id: string;
  type: CareerObjectiveType;
  targetPos?: number;
  completed?: boolean;
}

export type CareerReputationTierId =
  | 'rookie'
  | 'challenger'
  | 'contender'
  | 'factory_ace'
  | 'legend';

export type CareerMentorTopic = 'braking' | 'tires' | 'corners' | 'pace';

export type CareerMentorReactionCode =
  | 'podium_masterclass'
  | 'points_breakthrough'
  | 'charge_through_pack'
  | 'tire_whisperer'
  | 'clean_precision'
  | 'offtrack_warning'
  | 'high_tire_wear'
  | 'missed_targets'
  | 'solid_progress';

export type CareerSponsorId =
  | 'apex_telemetry'
  | 'aeroshield_tires'
  | 'veloce_chrono'
  | 'kinetix_energy'
  | 'solstice_bank'
  | 'titan_motorsport';

export type CareerSponsorGoalType =
  | 'clean_finish'
  | 'tire_care'
  | 'gain_positions'
  | 'score_points'
  | 'podium_finish'
  | 'win_or_fastest_lap';

export type CareerSponsorUnlockId =
  | 'pro_helmets'
  | 'second_sponsor_slot'
  | 'manager_fast_track'
  | 'prestige_crest';

export interface CareerSponsorProgressEntry {
  progress: number;
  completions: number;
}

export interface CareerSeasonGoal {
  targetStandingsPos: number;
  targetPoints: number;
  targetBeatTeammateRounds: number;
  beatTeammateRounds: number;
}

export interface CareerRaceMetrics {
  startPos: number;
  offTrackCount: number;
  finishTireWearPct: number;
  hadFastestLap: boolean;
  launchStatus: 'none' | 'perfect' | 'good' | 'early';
}

export interface ContractOffer {
  teamIndex: number;
  teamId: string;
  teamName: string;
  flagCode: string;
  primaryColor: string;
  secondaryColor: string;
  tierLabel: 'backmarker' | 'midfield' | 'upper_midfield' | 'top';
  targetFinishPos: number;
  isRenewal: boolean;
  minRatingRequired: number;
  managerReasonCode?: 'team_renewal' | 'rookie_seat' | 'rating_upgrade' | 'sponsor_backing';
}

export interface CareerRaceReview {
  round: number;
  playerPos: number;
  ratingBefore: number;
  ratingAfter: number;
  objectives: CareerObjective[];
  reputationDelta?: number;
  reputationAfter?: number;
  positionsGained?: number;
  offTrackCount?: number;
  finishTireWearPct?: number;
  mentorReaction?: CareerMentorReactionCode;
  completedSponsorIds?: CareerSponsorId[];
  unlockedPerks?: CareerSponsorUnlockId[];
}

export interface CareerCustomDriver {
  firstName: string;
  lastName: string;
  code: string;
  number: number;
  flagCode: string;
  helmetColor?: string;
}

export type RdComponentCategory =
  | 'front_wing'
  | 'floor'
  | 'diffuser'
  | 'cooling'
  | 'suspension'
  | 'brakes'
  | 'gearbox'
  | 'bodywork';

export type RdUpgradeStatus = 'available' | 'installed' | 'skipped';

export interface RdUpgradePackage {
  id: string;
  roundOffered: number;
  category: RdComponentCategory;
  code: string;
  costM: number;
  status: RdUpgradeStatus;
  installedRound?: number;
  variantIndex: number;
  seasonNumber: number;
}

export type RdEngineerMessageType = 'season_start' | 'arrival' | 'approved' | 'skipped';

export interface RdEngineerMessage {
  id: string;
  round: number;
  type: RdEngineerMessageType;
  category?: RdComponentCategory;
  packageCode?: string;
  variantIndex?: number;
  costM?: number;
}

export interface RdSeasonState {
  budgetTotalM: number;
  budgetRemainingM: number;
  maxPackages: number;
  nextDropRound: number | null;
  packages: RdUpgradePackage[];
  messages: RdEngineerMessage[];
  specVersion: number;
}

export interface CareerHistoryEntry {
  seasonNumber: number;
  teamId: string;
  teamName: string;
  teamColor: string;
  flagCode: string;
  finalPos: number;
  points: number;
  wins: number;
  podiums: number;
  upgradesInstalled: number;
}

export interface CareerState {
  started: boolean;
  phase: CareerPhase;
  seasonNumber: number;
  driverRating: number;
  reputation: number;
  teamIndex: number;
  driverIndex: 0 | 1;
  customDriver: CareerCustomDriver;
  currentRound: number; // 0..23, 24 = completed
  laps: LapCount;
  weatherMode: WeatherMode;
  driverPoints: Record<string, number>;
  teamPoints: Record<string, number>;
  results: SeasonRoundResult[];
  trialTargetLapMs: number;
  trialBestLapMs: number | null;
  trialPassed: boolean;
  activeObjectives: CareerObjective[];
  lastRaceReview: CareerRaceReview | null;
  pendingOffers: ContractOffer[];
  activeSponsorIds: CareerSponsorId[];
  sponsorProgress: Record<CareerSponsorId, CareerSponsorProgressEntry>;
  unlockedPerks: CareerSponsorUnlockId[];
  seasonGoal: CareerSeasonGoal;
  rdState: RdSeasonState;
  seasonHistory: CareerHistoryEntry[];
}

export interface ChampionshipState {
  started: boolean;
  format: ChampionshipFormat;
  selectedCircuits: CircuitId[];
  currentRound: number;
  laps: LapCount;
  weatherMode: WeatherMode;
  driverPoints: Record<string, number>;
  teamPoints: Record<string, number>;
  results: SeasonRoundResult[];
  rdState: RdSeasonState;
}

export interface SimPhysicsConfig {
  massKg: number;
  comFrontBias: number;
  downforceScale: number;
  rearGripScale: number;
  rearTractionScale: number;
  brakeTransferScale: number;
  oversteerWhipScale: number;
  recoveryCatchScale: number;
  brakeFrontBias: number;
  suspensionStiffness: number;
}

export type GraphicsPreset = 'low' | 'medium' | 'high';

export type GraphicsResolutionScale = 'low' | 'normal' | 'high';

export type GraphicsFpsLimit = 30 | 60;

export interface GraphicsConfig {
  preset: GraphicsPreset;
  resolutionScale: GraphicsResolutionScale;
  shadowsEnabled: boolean;
  fpsLimit: GraphicsFpsLimit;
}

export type PitStopMode = 'manual' | 'auto';

export type PitTireCorner = 'fl' | 'fr' | 'rl' | 'rr';

export interface GameSettings {
  language: LanguageCode;
  circuitId: CircuitId;
  steeringMode: SteeringMode;
  cameraMode: CameraMode;
  tcamOffset: TcamOffsetConfig;
  cameraMotionEnabled: boolean;
  tiltSensitivity: number;
  soundEnabled: boolean;
  musicVolume: number;
  racingLineEnabled: boolean;
  haloEnabled: boolean;
  aiLabelsEnabled: boolean;
  graphics: GraphicsConfig;
  tireCompound: TireCompoundId;
  drsMode: DrsMode;
  pitStopMode: PitStopMode;
  weatherMode: WeatherMode;
  aiDifficulty: AiDifficulty;
  drivingMode: DrivingMode;
  simPhysics: SimPhysicsConfig;
  carSetup: CarSetupConfig;
}

export interface StandingsEntry {
  id: string;
  code: string;
  name: string;
  flagCode: string;
  teamId: string;
  teamName: string;
  teamColor: string;
  teamFlagCode: string;
  position: number;
  lap: number;
  progress: number; // 0..totalLaps
  gapSeconds: number;
  isPlayer: boolean;
  finished: boolean;
  finishTimeMs: number;
  bestLapMs: number | null;
}

export interface MinimapDot {
  id: string;
  x: number;
  y: number;
  isPlayer: boolean;
  color: string;
}

export type PitLaneState = 'track' | 'limiter' | 'servicing' | 'released';

export interface RaceTelemetry {
  phase: 'formation' | 'countdown' | 'racing' | 'finished';
  lightsCount: number; // 0..5 red lights on, -1 = lights out!
  launchStatus: 'none' | 'perfect' | 'good' | 'early';
  position: number;
  totalCars: number;
  lap: number;
  totalLaps: number;
  speedKph: number;
  rpm: number;
  gear: number;
  drsAvailable: boolean;
  drsActive: boolean;
  currentLapMs: number;
  bestLapMs: number | null;
  lastLapMs: number | null;
  sectors: [number | null, number | null, number | null];
  bestSectors: [number | null, number | null, number | null];
  standings: StandingsEntry[];
  minimapDots: MinimapDot[];
  offTrack: boolean;
  pitState: PitLaneState;
  pitTimerMs: number;
  activeCompound: TireCompoundId;
  tireWearPct: number;
  pitSpeedLimitKph: number;
  weatherCondition: TrackCondition;
  isRaining: boolean;
  formationSpeedLimitKph?: number;
  formationOverspeed?: boolean;
  formationApproachingBox?: boolean;
  formationInBox?: boolean;
  formationTireTemp?: number;
  aiWinner?: { lastName: string; flagCode: string } | null;
}
