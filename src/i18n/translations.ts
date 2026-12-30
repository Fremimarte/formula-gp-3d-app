import {
  CareerMentorReactionCode,
  CareerMentorTopic,
  CareerReputationTierId,
  CareerSponsorGoalType,
  CareerSponsorUnlockId,
  CircuitId,
  GameSettings,
  GraphicsConfig,
  GraphicsFpsLimit,
  GraphicsPreset,
  GraphicsResolutionScale,
  LanguageCode,
  LapCount,
  RdComponentCategory,
  SimPhysicsConfig,
  TcamOffsetConfig,
} from '../types/game';

export interface CircuitTranslationInfo {
  name: string;
  country: string;
  subtitle: string;
  grandPrix: string;
  direction: string;
  pitLaneSide: string;
  stats: string;
}

export interface TranslationDict {
  appTitle: string;
  garageTitle: string;
  startRace: string;
  lapsLabel: string;
  lapsShort: string;
  editTeams: string;
  settings: string;
  teamManagerTitle: string;
  teamNameLabel: string;
  driver1Label: string;
  driver2Label: string;
  codeLabel: string;
  numberLabel: string;
  resetDefaults: string;
  autoSaved: string;
  close: string;
  driverSelectLabel: string;
  circuitName: string;
  circuitSubtitle: string;
  loadingLabel: string;
  grandPrix: string;
  circuitSelectorLabel: string;
  circuitModalTitle: string;
  circuits: Record<CircuitId, CircuitTranslationInfo>;
  launchTip: string;
  trackReadyLabel: string;
  currentLap: string;
  bestLap: string;
  drsOff: string;
  drsReady: string;
  drsOpen: string;
  youLabel: string;
  leaderLabel: string;
  winnerBannerLabel: string;
  paused: string;
  resume: string;
  restartRace: string;
  backToGarage: string;
  steeringMode: string;
  steeringArrows: string;
  steeringWheel: string;
  steeringTilt: string;
  tiltSensitivity: string;
  enableTiltSensor: string;
  tiltActive: string;
  cameraMode: string;
  cameraTcam: string;
  cameraCockpit: string;
  cameraChase: string;
  cameraMotionLabel: string;
  tcamAdjustBtn: string;
  tcamAdjustTitle: string;
  tcamHeightLabel: string;
  tcamDepthLabel: string;
  tcamPitchLabel: string;
  tcamResetDefault: string;
  tcamDoneBtn: string;
  photoModeBtn: string;
  photoModeLanDisabled: string;
  photoModeRotate: string;
  photoModePan: string;
  photoModeHeight: string;
  photoModeTilt: string;
  photoModeHideUi: string;
  photoModeShowUi: string;
  photoModeCapture: string;
  photoModeSaved: string;
  photoModeReset: string;
  photoModeBack: string;
  continueRace: string;
  languageLabel: string;
  soundLabel: string;
  musicVolumeLabel: string;
  mutedLabel: string;
  racingLineLabel: string;
  aiLabelsLabel: string;
  graphicsTitle: string;
  graphicsPresetLow: string;
  graphicsPresetMedium: string;
  graphicsPresetHigh: string;
  graphicsResLabel: string;
  graphicsResLow: string;
  graphicsResNormal: string;
  graphicsResHigh: string;
  graphicsShadowsLabel: string;
  graphicsFpsLabel: string;
  haloLabel: string;
  haloActiveHint: string;
  haloClassicHint: string;
  on: string;
  off: string;
  perfectLaunch: string;
  goodLaunch: string;
  jumpStart: string;
  raceFinished: string;
  finalStandings: string;
  posHeader: string;
  driverHeader: string;
  teamHeader: string;
  gapHeader: string;
  bestLapHeader: string;
  raceAgain: string;
  rotateHint: string;
  offTrackWarning: string;
  kphLabel: string;
  rpmLabel: string;
  tireCompoundLabel: string;
  tireSoft: string;
  tireMedium: string;
  tireHard: string;
  tireIntermediate: string;
  tireWet: string;
  tireGripLabel: string;
  tireDurabilityLabel: string;
  pitLimiter: string;
  pitBoxPrompt: string;
  pitServicing: string;
  pitSelectTire: string;
  pitExitGo: string;
  formationBadge: string;
  formationSkip: string;
  formationSpeedLimit: string;
  formationOverspeed: string;
  formationGridPrompt: string;
  formationInBox: string;
  formationWarmup: string;
  drsModeLabel: string;
  drsAuto: string;
  drsManual: string;
  pitStopModeLabel: string;
  pitModeManual: string;
  pitModeAuto: string;
  pitConfirmTire: string;
  pitTapGreenHint: string;
  pitFastBonus: string;
  pitRecordBonus: string;
  pitDoneLabel: string;
  settingsTabGraphics: string;
  settingsTabControls: string;
  settingsTabGameplay: string;
  settingsTabAudio: string;
  settingsTabGeneral: string;
  settingsResetDefaults: string;
  settingsResetConfirm: string;
  settingsResetDone: string;
  settingsVersionLabel: string;
  pitModeAutoHint: string;
  pitModeManualHint: string;
  audioSfxHint: string;
  rearViewLabel: string;
  weatherModeLabel: string;
  weatherDry: string;
  weatherRain: string;
  weatherDynamic: string;
  trackDry: string;
  trackDamp: string;
  trackWet: string;
  startingTireLabel: string;
  initialTrackDry: string;
  initialTrackDamp: string;
  initialTrackWet: string;
  aiDifficultyLabel: string;
  aiDifficultyEasy: string;
  aiDifficultyMedium: string;
  aiDifficultyHard: string;
  drivingModeLabel: string;
  drivingModeArcade: string;
  drivingModeSimulator: string;
  drivingModeArcadeHint: string;
  drivingModeSimulatorHint: string;
  simTuneBtn: string;
  simPhysicsTitle: string;
  simPhysicsSubtitle: string;
  simResetDefaults: string;
  simParamMass: string;
  simParamMassHint: string;
  simParamCom: string;
  simParamComHint: string;
  simParamDownforce: string;
  simParamDownforceHint: string;
  simParamRearGrip: string;
  simParamRearGripHint: string;
  simParamRearTraction: string;
  simParamRearTractionHint: string;
  simParamBrakeTransfer: string;
  simParamBrakeTransferHint: string;
  simParamOversteer: string;
  simParamOversteerHint: string;
  simParamRecovery: string;
  simParamRecoveryHint: string;
  simParamBrakeBias: string;
  simParamBrakeBiasHint: string;
  simParamSuspension: string;
  simParamSuspensionHint: string;
  setupLabel: string;
  setupTitle: string;
  setupAeroLabel: string;
  setupAeroHint: string;
  setupGearingLabel: string;
  setupGearingHint: string;
  setupTiresLabel: string;
  setupTiresHint: string;
  setupLow: string;
  setupBalanced: string;
  setupHigh: string;
  setupShort: string;
  setupLong: string;
  setupReset: string;
  setupBrakeBalanceLabel: string;
  setupBrakeBalanceHint: string;
  setupBrakeRear: string;
  setupBrakeFront: string;
  setupFuelLabel: string;
  setupFuelHint: string;
  setupFuelLight: string;
  setupFuelStandard: string;
  setupFuelHeavy: string;
  menuCareer: string;
  menuChampionship: string;
  menuSimpleRace: string;
  menuLan: string;
  menuGarage: string;
  menuSettings: string;
  pilotLabel: string;
  youDriverName: string;
  pointsLabel: string;
  circuitsAvailableLabel: string;
  carLabel: string;
  compoundLabel: string;
  raceBtn: string;
  careerTitle: string;
  careerDesc: string;
  careerSelectSeat: string;
  careerStartBtn: string;
  careerContinueBtn: string;
  careerResetBtn: string;
  careerCompletedTitle: string;
  roundLabel: string;
  nextGpLabel: string;
  calendarLabel: string;
  standingsDriversLabel: string;
  standingsTeamsLabel: string;
  championshipTitle: string;
  championshipFormatLabel: string;
  champ25Label: string;
  champ50Label: string;
  champ100Label: string;
  champ25Desc: string;
  champ50Desc: string;
  champ100Desc: string;
  champSelectTracksLabel: string;
  champSelectedCount: string;
  champFillOfficial: string;
  champClearTracks: string;
  champStartBtn: string;
  champContinueBtn: string;
  champNewBtn: string;
  champCompletedTitle: string;
  simpleRaceTitle: string;
  simpleRaceDesc: string;
  garageTabTeam: string;
  garageTabSetup: string;
  editFullGridBtn: string;
  selectTrackBtn: string;
  nextRoundCta: string;
  winnerLabel: string;
  ptsShort: string;
  backBtn: string;
  garageTabGrid: string;
  qualifyingTitle: string;
  qualifyingBadge: string;
  qualifyingSubtitle: string;
  qualifyingYourPos: string;
  startQualifyingBtn: string;
  goToRaceBtn: string;
  timeTrialBadge: string;
  trialTitle: string;
  trialDesc: string;
  trialAssignedCar: string;
  trialTargetTimeLabel: string;
  trialStartBtn: string;
  trialRetryBtn: string;
  trialPassTitle: string;
  trialPassDesc: string;
  trialFailTitle: string;
  trialFailDesc: string;
  trialViewOffersBtn: string;
  initialOffersTitle: string;
  initialOffersDesc: string;
  midSeasonOffersTitle: string;
  endSeasonOffersTitle: string;
  offersDesc: string;
  signContractBtn: string;
  renewContractBtn: string;
  renewalBadge: string;
  newOfferBadge: string;
  driverRatingLabel: string;
  seasonLabel: string;
  objectivesTitle: string;
  objFinishPosPrefix: string;
  objBeatTeammate: string;
  objCompletedLabel: string;
  objMissedLabel: string;
  tierBackmarker: string;
  tierMidfield: string;
  tierUpperMidfield: string;
  tierTop: string;
  lastReviewLabel: string;
  nextSeasonBtn: string;
  createDriverTitle: string;
  driverFirstNameLabel: string;
  driverLastNameLabel: string;
  driverCodeLabel: string;
  driverNumberLabel: string;
  customDriverRequiredMsg: string;
  liveTimingTitle: string;
  flagLabel: string;
  teamFlagLabel: string;
  driverFlagLabel: string;
  selectCountryTitle: string;
  searchCountryPlaceholder: string;
  noCountriesFound: string;
  profileTitle: string;
  profileDefaultName: string;
  playerNameLabel: string;
  playerNamePlaceholder: string;
  playerFlagLabel: string;
  statsTitle: string;
  statRacesPlayed: string;
  statWins: string;
  statPodiums: string;
  statPoles: string;
  statTotalPoints: string;
  statFastestLaps: string;
  statChampionshipsWon: string;
  avatarUploadBtn: string;
  avatarRestoreHelmetBtn: string;
  avatarRecommendedSize: string;
  avatarLoadError: string;
  helmetColorLabel: string;
  podiumTitle: string;
  podiumYourResult: string;
  podiumContinueBtn: string;
  podiumWinnerLabel: string;
  statsTabTotal: string;
  clearStatsBtn: string;
  clearStatsConfirmTitle: string;
  clearStatsConfirmDesc: string;
  clearStatsCurrentModeBtn: string;
  clearStatsAllModesBtn: string;
  cancelBtn: string;
  carPaintLabel: string;
  primaryColorLabel: string;
  secondaryColorLabel: string;
  accentColorLabel: string;
  resetPaintBtn: string;
  careerHubTab: string;
  reputationLabel: string;
  reputationTiers: Record<CareerReputationTierId, string>;
  mentorLabel: string;
  mentorRole: string;
  mentorTrialTip: string;
  mentorTopicLabels: Record<CareerMentorTopic, string>;
  mentorTrackBriefs: Record<'street_precision' | 'high_speed_braking' | 'aero_sweepers' | 'traction_technical', string>;
  mentorWetAddendum: string;
  mentorTopicTips: Record<CareerMentorTopic, string>;
  mentorReactions: Record<CareerMentorReactionCode, string>;
  managerLabel: string;
  managerRole: string;
  managerSeatStatusLabel: string;
  managerSeatStatuses: Record<'secured' | 'solid' | 'at_risk', string>;
  managerNextReviewLabel: string;
  managerSeasonGoalLabel: string;
  managerGoalPointsText: string;
  managerGoalStandingText: string;
  managerGoalMateText: string;
  managerOfferReasons: Record<'team_renewal' | 'rookie_seat' | 'rating_upgrade' | 'sponsor_backing', string>;
  managerTrialNote: string;
  managerActiveNote: string;
  sponsorsLabel: string;
  sponsorsActiveCount: string;
  sponsorSignBtn: string;
  sponsorActiveBadge: string;
  sponsorLockedPrefix: string;
  sponsorCompletedTimes: string;
  sponsorGoals: Record<CareerSponsorGoalType, string>;
  sponsorRewardPrefix: string;
  sponsorUnlocks: Record<CareerSponsorUnlockId, string>;
  proHelmetUnlockedNote: string;
  rdTabLabel: string;
  rdTitle: string;
  rdEngineerLabel: string;
  rdEngineerRole: string;
  rdBudgetLabel: string;
  rdRemainingLabel: string;
  rdPackagesLabel: string;
  rdSpecLabel: string;
  rdInDevelopmentLabel: string;
  rdProgramCompleteLabel: string;
  rdInstallBtn: string;
  rdPassBtn: string;
  rdInstalledBadge: string;
  rdAvailableBadge: string;
  rdSkippedBadge: string;
  rdInsufficientBudget: string;
  rdNoPackagesYet: string;
  rdRoundTag: string;
  rdCategoryNames: Record<RdComponentCategory, string>;
  rdArrivalNotes: Record<RdComponentCategory, [string, string]>;
  rdApprovedNotes: Record<RdComponentCategory, string>;
  rdSeasonStartMsg: string;
  rdSkippedMsg: string;
  rdNarrativeNote: string;
  careerHistoryTitle: string;
  careerHistoryEmpty: string;
  careerHistorySeasonPrefix: string;
  careerHistoryWinsLabel: string;
  careerHistoryPodiumsLabel: string;
  careerHistoryUpgradesLabel: string;
}

export const TRANSLATIONS: Record<LanguageCode, TranslationDict> = {
  en: {
    appTitle: 'FORMULA GP',
    garageTitle: 'TEAM GARAGE',
    startRace: 'START',
    lapsLabel: 'LAPS',
    lapsShort: 'L',
    editTeams: 'TEAMS & DRIVERS',
    settings: 'SETTINGS',
    teamManagerTitle: 'EDIT TEAMS & DRIVERS',
    teamNameLabel: 'Team Name',
    driver1Label: 'Driver 1',
    driver2Label: 'Driver 2',
    codeLabel: 'Tag',
    numberLabel: 'No.',
    resetDefaults: 'Reset Defaults',
    autoSaved: 'Changes saved automatically',
    close: 'Done',
    driverSelectLabel: 'Driving as',
    circuitName: 'INTERLAGOS',
    circuitSubtitle: 'São Paulo, Brazil · 4.309 km · 15 Turns',
    loadingLabel: 'LOADING',
    grandPrix: 'SÃO PAULO GRAND PRIX',
    circuitSelectorLabel: 'Circuit',
    circuitModalTitle: 'SELECT CIRCUIT',
    circuits: {
      austria: {
        name: 'SPIELBERG',
        country: 'Austria',
        subtitle: 'Spielberg, Austria · 4.318 km · 10 Turns',
        grandPrix: 'AUSTRIAN GRAND PRIX',
        direction: 'Clockwise',
        pitLaneSide: 'Right Pit Lane',
        stats: '4.318 km · 10 Turns · 3 DRS',
      },
      interlagos: {
        name: 'INTERLAGOS',
        country: 'Brazil',
        subtitle: 'São Paulo, Brazil · 4.309 km · 15 Turns',
        grandPrix: 'SÃO PAULO GRAND PRIX',
        direction: 'Counter-Clockwise',
        pitLaneSide: 'Left Pit Lane',
        stats: '4.309 km · 15 Turns · 2 DRS',
      },
      hungaroring: {
        name: 'BUDAPEST',
        country: 'Hungary',
        subtitle: 'Mogyoród, Hungary · 4.381 km · 14 Turns',
        grandPrix: 'HUNGARIAN GRAND PRIX',
        direction: 'Clockwise',
        pitLaneSide: 'Right Pit Lane',
        stats: '4.381 km · 14 Turns · 2 DRS',
      },
      spa: {
        name: 'SPA-FRANCORCHAMPS',
        country: 'Belgium',
        subtitle: 'Stavelot, Belgium · 7.004 km · 19 Turns',
        grandPrix: 'BELGIAN GRAND PRIX',
        direction: 'Clockwise',
        pitLaneSide: 'Right Pit Lane',
        stats: '7.004 km · 19 Turns · 2 DRS',
      },
      monaco: {
        name: 'MÓNACO',
        country: 'Monaco',
        subtitle: 'Monte Carlo · 3.337 km · 18 Turns',
        grandPrix: 'MONACO GRAND PRIX',
        direction: 'Clockwise',
        pitLaneSide: 'Right Pit Lane',
        stats: '3.337 km · 18 Turns · 1 DRS',
      },
      austin: {
        name: 'AUSTIN (COTA)',
        country: 'USA',
        subtitle: 'Austin, Texas · 5.513 km · 20 Turns',
        grandPrix: 'UNITED STATES GRAND PRIX',
        direction: 'Counter-Clockwise',
        pitLaneSide: 'Left Pit Lane',
        stats: '5.513 km · 20 Turns · 2 DRS',
      },
      monza: {
        name: 'MONZA',
        country: 'Italy',
        subtitle: 'Monza, Italy · 5.793 km · 11 Turns',
        grandPrix: 'ITALIAN GRAND PRIX',
        direction: 'Clockwise',
        pitLaneSide: 'Right Pit Lane',
        stats: '5.793 km · 11 Turns · 2 DRS',
      },
      suzuka: {
        name: 'SUZUKA',
        country: 'Japan',
        subtitle: 'Suzuka, Japan · 5.807 km · 18 Turns',
        grandPrix: 'JAPANESE GRAND PRIX',
        direction: 'Figure-8 · Clockwise',
        pitLaneSide: 'Right Pit Lane',
        stats: '5.807 km · 18 Turns · 2 DRS',
      },
      silverstone: {
        name: 'SILVERSTONE',
        country: 'Great Britain',
        subtitle: 'Towcester, UK · 5.891 km · 18 Turns',
        grandPrix: 'BRITISH GRAND PRIX',
        direction: 'Clockwise',
        pitLaneSide: 'Right Pit Lane',
        stats: '5.891 km · 18 Turns · 2 DRS',
      },
      mexico: {
        name: 'MEXICO CITY',
        country: 'Mexico',
        subtitle: 'Mexico City · 4.304 km · 17 Turns',
        grandPrix: 'MEXICO CITY GRAND PRIX',
        direction: 'Clockwise',
        pitLaneSide: 'Right Pit Lane',
        stats: '4.304 km · 17 Turns · 2 DRS',
      },
      shanghai: {
        name: 'SHANGHAI',
        country: 'China',
        subtitle: 'Shanghai, China · 5.451 km · 16 Turns',
        grandPrix: 'CHINESE GRAND PRIX',
        direction: 'Clockwise',
        pitLaneSide: 'Right Pit Lane',
        stats: '5.451 km · 16 Turns · 2 DRS',
      },
      melbourne: {
        name: 'MELBOURNE',
        country: 'Australia',
        subtitle: 'Albert Park · 5.278 km · 14 Turns',
        grandPrix: 'AUSTRALIAN GRAND PRIX',
        direction: 'Clockwise',
        pitLaneSide: 'Right Pit Lane',
        stats: '5.278 km · 14 Turns · 2 DRS',
      },
      bahrain: {
        name: 'SAKHIR',
        country: 'Bahrain',
        subtitle: 'Sakhir · 5.412 km · 15 Turns',
        grandPrix: 'BAHRAIN GRAND PRIX',
        direction: 'Clockwise',
        pitLaneSide: 'Right Pit Lane',
        stats: '5.412 km · 15 Turns · 3 DRS',
      },
      barcelona: {
        name: 'BARCELONA',
        country: 'Spain',
        subtitle: 'Montmeló · 4.657 km · 14 Turns',
        grandPrix: 'SPANISH GRAND PRIX',
        direction: 'Clockwise',
        pitLaneSide: 'Right Pit Lane',
        stats: '4.657 km · 14 Turns · 2 DRS',
      },
      baku: {
        name: 'BAKU',
        country: 'Azerbaijan',
        subtitle: 'Baku City · 6.003 km · 20 Turns',
        grandPrix: 'AZERBAIJAN GRAND PRIX',
        direction: 'Counter-Clockwise',
        pitLaneSide: 'Left Pit Lane',
        stats: '6.003 km · 20 Turns · 2 DRS',
      },
      canada: {
        name: 'MONTREAL',
        country: 'Canada',
        subtitle: 'Montreal · 4.361 km · 14 Turns',
        grandPrix: 'CANADIAN GRAND PRIX',
        direction: 'Clockwise',
        pitLaneSide: 'Left Pit Lane',
        stats: '4.361 km · 14 Turns · 2 DRS',
      },
      zandvoort: {
        name: 'ZANDVOORT',
        country: 'Netherlands',
        subtitle: 'Zandvoort · 4.259 km · 14 Turns',
        grandPrix: 'DUTCH GRAND PRIX',
        direction: 'Clockwise',
        pitLaneSide: 'Right Pit Lane',
        stats: '4.259 km · 14 Turns · 2 DRS',
      },
      singapore: {
        name: 'MARINA BAY',
        country: 'Singapore',
        subtitle: 'Marina Bay · 4.940 km · 19 Turns',
        grandPrix: 'SINGAPORE GRAND PRIX',
        direction: 'Counter-Clockwise',
        pitLaneSide: 'Left Pit Lane',
        stats: '4.940 km · 19 Turns · 3 DRS',
      },
      sepang: {
        name: 'SEPANG',
        country: 'Malaysia',
        subtitle: 'Sepang · 5.543 km · 15 Turns',
        grandPrix: 'MALAYSIAN GRAND PRIX',
        direction: 'Clockwise',
        pitLaneSide: 'Right Pit Lane',
        stats: '5.543 km · 15 Turns · 2 DRS',
      },
      hockenheim: {
        name: 'HOCKENHEIM',
        country: 'Germany',
        subtitle: 'Hockenheim · 4.574 km · 17 Turns',
        grandPrix: 'GERMAN GRAND PRIX',
        direction: 'Clockwise',
        pitLaneSide: 'Right Pit Lane',
        stats: '4.574 km · 17 Turns · 2 DRS',
      },
      paulRicard: {
        name: 'LE CASTELLET',
        country: 'France',
        subtitle: 'Le Castellet · 5.842 km · 15 Turns',
        grandPrix: 'FRENCH GRAND PRIX',
        direction: 'Clockwise',
        pitLaneSide: 'Right Pit Lane',
        stats: '5.842 km · 15 Turns · 2 DRS',
      },
      portimao: {
        name: 'PORTIMÃO',
        country: 'Portugal',
        subtitle: 'Algarve · 4.653 km · 15 Turns',
        grandPrix: 'PORTUGUESE GRAND PRIX',
        direction: 'Clockwise',
        pitLaneSide: 'Right Pit Lane',
        stats: '4.653 km · 15 Turns · 2 DRS',
      },
      istanbul: {
        name: 'ISTANBUL PARK',
        country: 'Turkey',
        subtitle: 'Istanbul · 5.338 km · 14 Turns',
        grandPrix: 'TURKISH GRAND PRIX',
        direction: 'Counter-Clockwise',
        pitLaneSide: 'Left Pit Lane',
        stats: '5.338 km · 14 Turns · 2 DRS',
      },
      abuDhabi: {
        name: 'ABU DHABI',
        country: 'UAE',
        subtitle: 'Yas Marina · 5.281 km · 16 Turns',
        grandPrix: 'ABU DHABI GRAND PRIX',
        direction: 'Counter-Clockwise',
        pitLaneSide: 'Right Pit Lane',
        stats: '5.281 km · 16 Turns · 2 DRS',
      },
    },
    launchTip: 'WAIT FOR ALL LIGHTS TO GO OUT, THEN HIT THE ACCELERATOR FOR A QUICK LAUNCH!',
    trackReadyLabel: 'TRACK READY',
    currentLap: 'CURRENT',
    bestLap: 'BEST',
    drsOff: 'DRS OFF',
    drsReady: 'DRS READY',
    drsOpen: 'DRS OPEN',
    youLabel: 'YOU',
    leaderLabel: 'LEADER',
    winnerBannerLabel: 'WINNER',
    paused: 'RACE PAUSED',
    resume: 'Resume',
    restartRace: 'Restart Race',
    backToGarage: 'Back to Garage',
    steeringMode: 'Steering Type',
    steeringArrows: 'Arrows',
    steeringWheel: 'Wheel',
    steeringTilt: 'Tilt',
    tiltSensitivity: 'Tilt Sensitivity',
    enableTiltSensor: 'Calibrate / Allow Gyro',
    tiltActive: 'Gyro Active',
    cameraMode: 'Camera View',
    cameraTcam: 'T-Cam',
    cameraCockpit: 'Cockpit',
    cameraChase: 'Chase',
    cameraMotionLabel: 'Camera Motion',
    tcamAdjustBtn: 'Adjust T-Cam',
    tcamAdjustTitle: 'T-CAM POSITION',
    tcamHeightLabel: 'Height',
    tcamDepthLabel: 'Depth / Distance',
    tcamPitchLabel: 'Pitch Angle',
    tcamResetDefault: 'Restore Default',
    tcamDoneBtn: 'Done',
    photoModeBtn: 'Photo Mode',
    photoModeLanDisabled: 'Unavailable during LAN race',
    photoModeRotate: 'Rotate',
    photoModePan: 'Pan',
    photoModeHeight: 'Height',
    photoModeTilt: 'Tilt',
    photoModeHideUi: 'Hide UI',
    photoModeShowUi: 'Show UI',
    photoModeCapture: 'Capture',
    photoModeSaved: 'Saved',
    photoModeReset: 'Reset',
    photoModeBack: 'Back',
    continueRace: 'START RACE',
    languageLabel: 'Language',
    soundLabel: 'Engine Sound',
    musicVolumeLabel: 'Music Volume',
    mutedLabel: 'Muted',
    racingLineLabel: 'Racing Line',
    aiLabelsLabel: 'AI Driver Tags',
    graphicsTitle: 'Graphics',
    graphicsPresetLow: 'Low',
    graphicsPresetMedium: 'Medium',
    graphicsPresetHigh: 'High',
    graphicsResLabel: 'Resolution',
    graphicsResLow: 'Low',
    graphicsResNormal: 'Normal',
    graphicsResHigh: 'High',
    graphicsShadowsLabel: 'Shadows',
    graphicsFpsLabel: 'FPS Limit',
    haloLabel: 'Cockpit Halo',
    haloActiveHint: 'Halo Protection Active',
    haloClassicHint: 'Classic Open-Cockpit F1',
    on: 'ON',
    off: 'OFF',
    perfectLaunch: 'PERFECT LAUNCH!',
    goodLaunch: 'GOOD START!',
    jumpStart: 'WHEELSPIN START',
    raceFinished: 'CHECKERED FLAG',
    finalStandings: 'FINAL CLASSIFICATION',
    posHeader: 'POS',
    driverHeader: 'DRIVER',
    teamHeader: 'TEAM',
    gapHeader: 'TIME / GAP',
    bestLapHeader: 'BEST LAP',
    raceAgain: 'Race Again',
    rotateHint: 'Best played in landscape orientation',
    offTrackWarning: 'OFF TRACK',
    kphLabel: 'KPH',
    rpmLabel: 'RPM',
    tireCompoundLabel: 'Tire Compound',
    tireSoft: 'Soft',
    tireMedium: 'Medium',
    tireHard: 'Hard',
    tireIntermediate: 'Inter',
    tireWet: 'Wet',
    tireGripLabel: 'Grip',
    tireDurabilityLabel: 'Wear Life',
    pitLimiter: 'PIT LIMITER',
    pitBoxPrompt: 'STOP AT YOUR PIT BOX',
    pitServicing: 'PIT STOP',
    pitSelectTire: 'SELECT TIRES',
    pitExitGo: 'PIT COMPLETE · GO!',
    formationBadge: 'FORMATION LAP',
    formationSkip: 'SKIP',
    formationSpeedLimit: 'LIMIT',
    formationOverspeed: 'SLOW DOWN',
    formationGridPrompt: 'STOP IN GRID BOX',
    formationInBox: 'IN BOX · READY',
    formationWarmup: 'TIRE TEMP',
    drsModeLabel: 'DRS Activation',
    drsAuto: 'Automatic',
    drsManual: 'Manual',
    pitStopModeLabel: 'Pit Stop Mode',
    pitModeManual: 'Manual',
    pitModeAuto: 'Automatic',
    pitConfirmTire: 'CONFIRM',
    pitTapGreenHint: 'TAP GREEN TIRE',
    pitFastBonus: 'FAST STOP!',
    pitRecordBonus: 'LIGHTNING STOP!',
    pitDoneLabel: 'DONE',
    settingsTabGraphics: 'Graphics',
    settingsTabControls: 'Controls',
    settingsTabGameplay: 'Pit / Play',
    settingsTabAudio: 'Audio',
    settingsTabGeneral: 'General',
    settingsResetDefaults: 'Reset Defaults',
    settingsResetConfirm: 'Confirm Reset?',
    settingsResetDone: 'Defaults restored',
    settingsVersionLabel: 'Version',
    pitModeAutoHint: 'Automatic 2.4s pit stop',
    pitModeManualHint: 'Interactive 4-tire pit minigame',
    audioSfxHint: 'Covers engine, UI clicks, and pneumatic wheel gun',
    rearViewLabel: 'Rear View',
    weatherModeLabel: 'Weather',
    weatherDry: 'Dry',
    weatherRain: 'Rain',
    weatherDynamic: 'Dynamic',
    trackDry: 'DRY',
    trackDamp: 'DAMP',
    trackWet: 'WET',
    startingTireLabel: 'Starting Tire',
    initialTrackDry: 'Dry Track',
    initialTrackDamp: 'Damp Track',
    initialTrackWet: 'Rain · Wet Track',
    aiDifficultyLabel: 'AI Difficulty',
    aiDifficultyEasy: 'Easy',
    aiDifficultyMedium: 'Medium',
    aiDifficultyHard: 'Hard',
    drivingModeLabel: 'Driving Style',
    drivingModeArcade: 'ARCADE',
    drivingModeSimulator: 'SIMULATOR',
    drivingModeArcadeHint: 'Accessible grip & assisted stability',
    drivingModeSimulatorHint: 'Realistic weight transfer, braking & traction',
    simTuneBtn: 'Adjust parameters',
    simPhysicsTitle: 'Simulator Physics',
    simPhysicsSubtitle: 'Live tuning for Simulator mode with exact numeric values',
    simResetDefaults: 'Restore defaults',
    simParamMass: 'Car Mass',
    simParamMassHint: 'Inertia, braking heft & chassis weight on track',
    simParamCom: 'Center of Mass (Front)',
    simParamComHint: 'Forward weight bias for turn-in bite vs rear stability',
    simParamDownforce: 'Aerodynamics / Downforce',
    simParamDownforceHint: 'Speed-squared vertical grip pressing tires into asphalt',
    simParamRearGrip: 'Rear Lateral Grip',
    simParamRearGripHint: 'Rear axle lateral hold in medium & fast sweepers',
    simParamRearTraction: 'Rear Throttle Traction',
    simParamRearTractionHint: 'Rear tire bite when accelerating with heavy steering',
    simParamBrakeTransfer: 'Braking Weight Transfer',
    simParamBrakeTransferHint: 'Rear unloading & oversteer when braking mid-corner',
    simParamOversteer: 'Oversteer',
    simParamOversteerHint: 'Rotational strength once rear traction breaks',
    simParamRecovery: 'Throttle + Countersteer Catch',
    simParamRecoveryHint: 'Stabilization authority combining gas & opposite lock',
    simParamBrakeBias: 'Brake Bias (Front / Rear)',
    simParamBrakeBiasHint: 'Front braking share vs rear lock/unload tendency',
    simParamSuspension: 'Suspension Stiffness',
    simParamSuspensionHint: 'Anti-dive, anti-roll firmness & chassis response',
    setupLabel: 'Setup',
    setupTitle: 'CAR SETUP',
    setupAeroLabel: 'Aerodynamics',
    setupAeroHint: 'Top speed ↔ Cornering & wet grip',
    setupGearingLabel: 'Gearing / Top Speed',
    setupGearingHint: 'Corner-exit punch ↔ Max speed',
    setupTiresLabel: 'Tires',
    setupTiresHint: 'Wear life ↔ Turn-in agility',
    setupLow: 'Low',
    setupBalanced: 'Balanced',
    setupHigh: 'High',
    setupShort: 'Short',
    setupLong: 'Long',
    setupReset: 'Reset',
    setupBrakeBalanceLabel: 'Brake Balance',
    setupBrakeBalanceHint: 'Rear rotation ↔ Front stability',
    setupBrakeRear: 'Rear',
    setupBrakeFront: 'Front',
    setupFuelLabel: 'Fuel Load',
    setupFuelHint: 'Light pace ↔ Endurance',
    setupFuelLight: 'Light',
    setupFuelStandard: 'Standard',
    setupFuelHeavy: 'Full',
    menuCareer: 'CAREER',
    menuChampionship: 'CHAMPIONSHIP',
    menuSimpleRace: 'QUICK RACE',
    menuLan: 'LAN MULTIPLAYER',
    menuGarage: 'GARAGE',
    menuSettings: 'SETTINGS',
    pilotLabel: 'DRIVER',
    youDriverName: 'YOU',
    pointsLabel: 'POINTS',
    circuitsAvailableLabel: '24 CIRCUITS AVAILABLE',
    carLabel: 'CAR',
    compoundLabel: 'COMPOUND',
    raceBtn: 'RACE',
    careerTitle: 'DRIVER CAREER',
    careerDesc: 'Compete across all 24 official circuits for the world title.',
    careerSelectSeat: 'Choose Team & Driver',
    careerStartBtn: 'START CAREER',
    careerContinueBtn: 'RACE ROUND',
    careerResetBtn: 'Restart Career',
    careerCompletedTitle: 'CAREER SEASON COMPLETE',
    roundLabel: 'ROUND',
    nextGpLabel: 'NEXT GRAND PRIX',
    calendarLabel: 'Calendar',
    standingsDriversLabel: 'Drivers',
    standingsTeamsLabel: 'Constructors',
    championshipTitle: 'CHAMPIONSHIP',
    championshipFormatLabel: 'Season Length',
    champ25Label: '25% (6 Races)',
    champ50Label: '50% (12 Races)',
    champ100Label: '100% (24 Races)',
    champ25Desc: 'Freely choose 6 circuits from the 24 tracks',
    champ50Desc: 'Freely choose 12 circuits from the 24 tracks',
    champ100Desc: 'Full 24-race season in official calendar order',
    champSelectTracksLabel: 'Select Tracks',
    champSelectedCount: 'Selected',
    champFillOfficial: 'Official Order',
    champClearTracks: 'Clear',
    champStartBtn: 'START CHAMPIONSHIP',
    champContinueBtn: 'RACE ROUND',
    champNewBtn: 'New Championship',
    champCompletedTitle: 'CHAMPIONSHIP COMPLETE',
    simpleRaceTitle: 'QUICK RACE',
    simpleRaceDesc: 'Pick any of the 24 circuits, laps, weather, and starting tire.',
    garageTabTeam: 'Team & Driver',
    garageTabSetup: 'Setup & Tires',
    editFullGridBtn: 'Edit Full 10-Team Grid',
    selectTrackBtn: 'Choose Circuit',
    nextRoundCta: 'Next Round',
    winnerLabel: 'Winner',
    ptsShort: 'PTS',
    backBtn: 'BACK',
    garageTabGrid: '10-Team Grid',
    qualifyingTitle: 'QUALIFYING',
    qualifyingBadge: 'QUALIFYING · 1 FLYING LAP',
    qualifyingSubtitle: 'One hotlap sets the 20-car starting grid',
    qualifyingYourPos: 'GRID SLOT',
    startQualifyingBtn: 'QUALIFYING',
    goToRaceBtn: 'GO TO RACE',
    timeTrialBadge: 'BARCELONA TEST · TARGET',
    trialTitle: 'ROOKIE EVALUATION TEST',
    trialDesc: 'Beat the target lap at Barcelona driving the weakest car to earn your first F1 seat.',
    trialAssignedCar: 'Test Car',
    trialTargetTimeLabel: 'Target Time',
    trialStartBtn: 'RUN BARCELONA TEST',
    trialRetryBtn: 'RETRY TEST',
    trialPassTitle: 'TEST PASSED!',
    trialPassDesc: 'Strong lap! Two backmarker teams have sent you an official rookie contract.',
    trialFailTitle: 'TARGET MISSED',
    trialFailDesc: 'You did not beat the target lap yet. Adjust your setup or push harder and try again.',
    trialViewOffersBtn: 'VIEW OFFERS',
    initialOffersTitle: 'ROOKIE CONTRACT OFFERS',
    initialOffersDesc: 'Choose which team to sign with for your debut 24-race season.',
    midSeasonOffersTitle: 'MID-SEASON CONTRACT OFFERS',
    endSeasonOffersTitle: 'END-OF-SEASON OFFERS',
    offersDesc: 'Teams have evaluated your Driver Rating. Renew or step up for the next challenge.',
    signContractBtn: 'SIGN CONTRACT',
    renewContractBtn: 'RENEW SEAT',
    renewalBadge: 'RENEWAL',
    newOfferBadge: 'OFFER',
    driverRatingLabel: 'RATING',
    seasonLabel: 'SEASON',
    objectivesTitle: 'RACE OBJECTIVES',
    objFinishPosPrefix: 'Finish P',
    objBeatTeammate: 'Beat Teammate',
    objCompletedLabel: 'DONE',
    objMissedLabel: 'MISSED',
    tierBackmarker: 'Backmarker',
    tierMidfield: 'Midfield',
    tierUpperMidfield: 'Upper Midfield',
    tierTop: 'Top Contender',
    lastReviewLabel: 'Last Race',
    nextSeasonBtn: 'NEXT SEASON',
    createDriverTitle: 'Create Your Driver',
    driverFirstNameLabel: 'First Name',
    driverLastNameLabel: 'Last Name',
    driverCodeLabel: 'Code (3 letters)',
    driverNumberLabel: 'Number (1-99)',
    customDriverRequiredMsg: 'Enter first name, last name, 3-letter code and number (1-99).',
    liveTimingTitle: 'LIVE TIMING',
    flagLabel: 'Flag',
    teamFlagLabel: 'Team Flag',
    driverFlagLabel: 'Driver Flag',
    selectCountryTitle: 'Select Country / Flag',
    searchCountryPlaceholder: 'Search country or code...',
    noCountriesFound: 'No countries found',
    profileTitle: 'PLAYER PROFILE',
    profileDefaultName: 'Player',
    playerNameLabel: 'Name / Nickname',
    playerNamePlaceholder: 'Enter your name or nickname...',
    playerFlagLabel: 'Country Flag',
    statsTitle: 'LIFETIME STATS',
    statRacesPlayed: 'Races Played',
    statWins: 'Wins',
    statPodiums: 'Podiums',
    statPoles: 'Pole Positions',
    statTotalPoints: 'Total Points',
    statFastestLaps: 'Fastest Laps',
    statChampionshipsWon: 'Championships Won',
    avatarUploadBtn: 'Gallery Photo',
    avatarRestoreHelmetBtn: 'Restore Helmet',
    avatarRecommendedSize: 'Recommended: 512x512 px · Square 1:1 · JPG or PNG',
    avatarLoadError: 'Could not load image. Please use JPG or PNG.',
    helmetColorLabel: 'Helmet Color',
    podiumTitle: 'PODIUM CEREMONY',
    podiumYourResult: 'YOUR FINISH',
    podiumContinueBtn: 'VIEW RESULTS',
    podiumWinnerLabel: 'WINNER',
    statsTabTotal: 'TOTAL',
    clearStatsBtn: 'Clear Stats',
    clearStatsConfirmTitle: 'Clear Statistics?',
    clearStatsConfirmDesc:
      'Choose whether to reset only the selected mode or all stats. Your name, flag, and profile photo stay intact.',
    clearStatsCurrentModeBtn: 'Reset Current Mode',
    clearStatsAllModesBtn: 'Reset All Modes',
    cancelBtn: 'Cancel',
    carPaintLabel: 'Car Paint',
    primaryColorLabel: 'Bodywork',
    secondaryColorLabel: 'Wings & Stripes',
    accentColorLabel: 'Details',
    resetPaintBtn: 'Reset',
    careerHubTab: 'Career Hub',
    reputationLabel: 'REPUTATION',
    reputationTiers: {
      rookie: 'Rookie',
      challenger: 'Challenger',
      contender: 'Contender',
      factory_ace: 'Factory Ace',
      legend: 'GP Legend',
    },
    mentorLabel: 'DRIVING MENTOR',
    mentorRole: 'Track Coach',
    mentorTrialTip:
      'Brake straight before Turn 1, kiss the Turn 3 apex smoothly, and roll onto throttle early on the final chicane exit.',
    mentorTopicLabels: {
      braking: 'Braking',
      tires: 'Tires',
      corners: 'Corners',
      pace: 'Pace',
    },
    mentorTrackBriefs: {
      street_precision:
        'Tight walls demand early, smooth brake release. Prioritize clean exits onto the main straights over risky late lunges.',
      high_speed_braking:
        'Heavy braking zones define this track. Brake hard in a straight line and trail-brake gently into slow chicanes.',
      aero_sweepers:
        'Long fast corners load the front tires. Carry smooth steering angles through sweeps to keep grip alive late in the stint.',
      traction_technical:
        'Technical exits decide lap time here. Be patient on throttle out of hairpins so the rear stays planted.',
    },
    mentorWetAddendum:
      'Wet conditions: brake 15% earlier, avoid painted kerbs, and feed throttle gradually.',
    mentorTopicTips: {
      braking:
        'Brake at full pressure while the wheels are straight, then ease off smoothly as you turn toward the apex.',
      tires:
        'Avoid locking the fronts or spinning the rears in slow corners; clean inputs save up to 20% tire life.',
      corners:
        'Look beyond the first apex in linked bends—sacrifice entry slightly to nail the straightaway exit.',
      pace:
        'Settle into a clean rhythm in laps 1–2, then use DRS slipstreams in overtaking zones rather than forcing off-line moves.',
    },
    mentorReactions: {
      podium_masterclass:
        'Outstanding drive—clinical braking and composed pace all race. That podium puts the whole paddock on notice.',
      points_breakthrough:
        'Sharp points finish! You read the corners well and converted clean exits into real championship momentum.',
      charge_through_pack:
        'Great racecraft cutting through traffic. Keep that patience on corner entry and even bigger results will follow.',
      tire_whisperer:
        'Text-book tire care. Your smooth steering and controlled exits left plenty of grip in reserve.',
      clean_precision:
        'Very tidy lap discipline—staying inside track limits gave you consistent rhythm against your teammate.',
      offtrack_warning:
        'Strong effort, but too many off-track excursions hurt your rhythm. Brake a touch earlier before slow apexes.',
      high_tire_wear:
        'You pushed hard and burned through the rubber. Ease steering angle in long sweeps and modulate exits.',
      missed_targets:
        'Tough race—reset focus for the next track. Nail your braking markers early and protect corner exit speed.',
      solid_progress:
        'Solid stint. Keep refining your braking release and clean exits to climb higher up the order.',
    },
    managerLabel: 'DRIVER MANAGER',
    managerRole: 'Contracts & Reputation',
    managerSeatStatusLabel: 'Seat Status',
    managerSeatStatuses: {
      secured: 'Secured',
      solid: 'On Track',
      at_risk: 'Under Watch',
    },
    managerNextReviewLabel: 'Next Contract Window',
    managerSeasonGoalLabel: 'Season Target',
    managerGoalPointsText: 'Points',
    managerGoalStandingText: 'Standings Top',
    managerGoalMateText: 'Beat Mate',
    managerOfferReasons: {
      team_renewal: 'Current seat renewal backed by team confidence',
      rookie_seat: 'Debut contract earned from Barcelona test',
      rating_upgrade: 'Unlocked via Driver Rating & Reputation growth',
      sponsor_backing: 'Priority seat negotiated via Sponsor Prestige',
    },
    managerTrialNote:
      'Beat the Barcelona target lap and I will put two rookie race contracts plus your first personal sponsor on the table.',
    managerActiveNote:
      'Consistent finishes, clean driving, and sponsor bonuses raise your Reputation and open doors to faster teams.',
    sponsorsLabel: 'CAREER SPONSORS',
    sponsorsActiveCount: 'Active',
    sponsorSignBtn: 'Select',
    sponsorActiveBadge: 'ACTIVE',
    sponsorLockedPrefix: 'Requires',
    sponsorCompletedTimes: 'Completed',
    sponsorGoals: {
      clean_finish: 'Finish 2 races cleanly (max 3 off-tracks)',
      tire_care: 'Finish with ≤68% tire wear & clean race',
      gain_positions: 'Gain +3 positions from grid (or win from front row)',
      score_points: 'Finish in Top 10 Points twice',
      podium_finish: 'Score a Podium finish (P1–P3)',
      win_or_fastest_lap: 'Win the race (P1) or set Fastest Lap',
    },
    sponsorRewardPrefix: 'Bonus',
    sponsorUnlocks: {
      pro_helmets: 'Unlocks Pro Helmet Colors',
      second_sponsor_slot: 'Unlocks 2nd Sponsor Slot',
      manager_fast_track: 'Unlocks Priority Team Contracts',
      prestige_crest: 'Unlocks Gold Crest (+20% REP)',
    },
    proHelmetUnlockedNote: 'Pro Helmet Colors Unlocked',
    rdTabLabel: 'R&D',
    rdTitle: 'DEVELOPMENT & R&D',
    rdEngineerLabel: 'HEAD OF R&D',
    rdEngineerRole: 'Chief Aero & Development Engineer',
    rdBudgetLabel: 'R&D Budget',
    rdRemainingLabel: 'Available',
    rdPackagesLabel: 'Packages',
    rdSpecLabel: 'Chassis Spec',
    rdInDevelopmentLabel: 'Next factory package in wind tunnel',
    rdProgramCompleteLabel: 'Season development cycle complete',
    rdInstallBtn: 'Install',
    rdPassBtn: 'Defer',
    rdInstalledBadge: 'INSTALLED',
    rdAvailableBadge: 'READY',
    rdSkippedBadge: 'DEFERRED',
    rdInsufficientBudget: 'Over budget',
    rdNoPackagesYet: 'The factory is finalizing the first development cycle.',
    rdRoundTag: 'R',
    rdCategoryNames: {
      front_wing: 'Front Wing',
      floor: 'Floor Assembly',
      diffuser: 'Rear Diffuser',
      cooling: 'Cooling Ducts',
      suspension: 'Suspension Kit',
      brakes: 'Brake System',
      gearbox: 'Gearbox Casing',
      bodywork: 'Aero Bodywork',
    },
    rdArrivalNotes: {
      front_wing: [
        'Revised endplates and flap cascade arrived from CFD to smooth airflow entering the front wheels and tidy up dirty-air balance.',
        'New front-wing mainplane geometry prepared to refine nose airflow consistency through mid-speed direction changes.',
      ],
      floor: [
        'Updated floor fences and edge profile cleared wind-tunnel correlation to stabilize underbody flow over kerbs and bumps.',
        'Reinforced floor edge wing delivered to reduce porpoising risk and keep the aerodynamic platform predictable.',
      ],
      diffuser: [
        'Reprofiled diffuser strakes ready for fitment to expand exit airflow smoothly and calm turbulent wake behind the car.',
        'Updated diffuser ramp angles approved by aero office to tidy up rear wake stability when following closely.',
      ],
      cooling: [
        'Compact radiator louvers manufactured to expand thermal headroom during high-ambient stints and dense traffic.',
        'Revised sidepod inlet ducting prepared to balance engine bay temperatures without packaging compromises.',
      ],
      suspension: [
        'Refined wishbone shroud fairing and anti-dive mountings ready to sharpen chassis feedback during heavy transitions.',
        'Updated pushrod linkage assembly finished quality control to improve ride-platform consistency over rough tarmac.',
      ],
      brakes: [
        'Carbon brake-duct vane package ready to improve disc temperature stability over repeated heavy-braking zones.',
        'Reworked caliper cooling scoop prepared to keep pad wear predictable across demanding street and stop-start layouts.',
      ],
      gearbox: [
        'Updated carbon gearbox casing and shift-actuator bracket cleared dyno sign-off for tighter rear packaging reliability.',
        'Refined differential housing thermal shield ready to improve mechanical durability over long race distances.',
      ],
      bodywork: [
        'Slimmer engine cover spine and coke-bottle undercut finished paintwork to improve airflow feeding the beam wing.',
        'Revised shark-fin and cooling chimney panel approved to tidy up rear airflow detachment in yaw.',
      ],
    },
    rdApprovedNotes: {
      front_wing: 'Package fitted and signed off in the garage. Mechanics confirmed clean wing mounting and aero rake alignment.',
      floor: 'New floor bolted on and ride-height checked on the setup pad. Platform correlation looks solid for the weekend.',
      diffuser: 'Rear diffuser assembly installed and laser-scanned. Wake-conditioning ducts are sealed and ready for scrutineering.',
      cooling: 'Revised cooling bodywork installed. Thermal checks passed cleanly on the fire-up bench before leaving the bay.',
      suspension: 'Updated suspension hardware torqued and aligned. The car is ready for installation laps and balance checks.',
      brakes: 'New brake cooling ducts fitted to both front corners. Sensor harnesses verified for stable thermal readings.',
      gearbox: 'Gearbox casing upgrade installed and hydraulic pressure tested. Shift calibration passed without issue.',
      bodywork: 'New bodywork panels trimmed and latched cleanly. Airflow seams taped and verified ready for track action.',
    },
    rdSeasonStartMsg: 'Welcome to the factory program. Our budget sets how many development packages we can approve this season—each drop arrives as soon as CFD and the wind tunnel sign it off.',
    rdSkippedMsg: 'Understood—we have shelved this package to preserve budget for upcoming factory drops.',
    rdNarrativeNote: 'Team management & narrative updates only (no physics or lap-time changes).',
    careerHistoryTitle: 'Season History',
    careerHistoryEmpty: 'Complete your first season to log your career archive.',
    careerHistorySeasonPrefix: 'S',
    careerHistoryWinsLabel: 'W',
    careerHistoryPodiumsLabel: 'POD',
    careerHistoryUpgradesLabel: 'R&D',
  },
  es: {
    appTitle: 'FORMULA GP',
    garageTitle: 'GARAJE DE ESCUDERÍAS',
    startRace: 'CORRER',
    lapsLabel: 'VUELTAS',
    lapsShort: 'V',
    editTeams: 'EQUIPOS Y PILOTOS',
    settings: 'AJUSTES',
    teamManagerTitle: 'EDITAR EQUIPOS Y PILOTOS',
    teamNameLabel: 'Nombre del Equipo',
    driver1Label: 'Piloto 1',
    driver2Label: 'Piloto 2',
    codeLabel: 'Sigla',
    numberLabel: 'N.º',
    resetDefaults: 'Restablecer Valores',
    autoSaved: 'Cambios guardados automáticamente',
    close: 'Listo',
    driverSelectLabel: 'Piloto',
    circuitName: 'INTERLAGOS',
    circuitSubtitle: 'São Paulo, Brasil · 4.309 km · 15 Curvas',
    loadingLabel: 'CARGANDO',
    grandPrix: 'GRAN PREMIO DE SÃO PAULO',
    circuitSelectorLabel: 'Circuito',
    circuitModalTitle: 'SELECCIONAR CIRCUITO',
    circuits: {
      austria: {
        name: 'SPIELBERG',
        country: 'Austria',
        subtitle: 'Spielberg, Austria · 4.318 km · 10 Curvas',
        grandPrix: 'GRAN PREMIO DE AUSTRIA',
        direction: 'Sentido horario',
        pitLaneSide: 'Boxes a la derecha',
        stats: '4.318 km · 10 Curvas · 3 DRS',
      },
      interlagos: {
        name: 'INTERLAGOS',
        country: 'Brasil',
        subtitle: 'São Paulo, Brasil · 4.309 km · 15 Curvas',
        grandPrix: 'GRAN PREMIO DE SÃO PAULO',
        direction: 'Sentido antihorario',
        pitLaneSide: 'Boxes a la izquierda',
        stats: '4.309 km · 15 Curvas · 2 DRS',
      },
      hungaroring: {
        name: 'BUDAPEST',
        country: 'Hungría',
        subtitle: 'Mogyoród, Hungría · 4.381 km · 14 Curvas',
        grandPrix: 'GRAN PREMIO DE HUNGRÍA',
        direction: 'Sentido horario',
        pitLaneSide: 'Boxes a la derecha',
        stats: '4.381 km · 14 Curvas · 2 DRS',
      },
      spa: {
        name: 'SPA-FRANCORCHAMPS',
        country: 'Bélgica',
        subtitle: 'Stavelot, Bélgica · 7.004 km · 19 Curvas',
        grandPrix: 'GRAN PREMIO DE BÉLGICA',
        direction: 'Sentido horario',
        pitLaneSide: 'Boxes a la derecha',
        stats: '7.004 km · 19 Curvas · 2 DRS',
      },
      monaco: {
        name: 'MÓNACO',
        country: 'Mónaco',
        subtitle: 'Montecarlo · 3.337 km · 18 Curvas',
        grandPrix: 'GRAN PREMIO DE MÓNACO',
        direction: 'Sentido horario',
        pitLaneSide: 'Boxes a la derecha',
        stats: '3.337 km · 18 Curvas · 1 DRS',
      },
      austin: {
        name: 'AUSTIN (COTA)',
        country: 'EE. UU.',
        subtitle: 'Austin, Texas · 5.513 km · 20 Curvas',
        grandPrix: 'GRAN PREMIO DE ESTADOS UNIDOS',
        direction: 'Sentido antihorario',
        pitLaneSide: 'Boxes a la izquierda',
        stats: '5.513 km · 20 Curvas · 2 DRS',
      },
      monza: {
        name: 'MONZA',
        country: 'Italia',
        subtitle: 'Monza, Italia · 5.793 km · 11 Curvas',
        grandPrix: 'GRAN PREMIO DE ITALIA',
        direction: 'Sentido horario',
        pitLaneSide: 'Boxes a la derecha',
        stats: '5.793 km · 11 Curvas · 2 DRS',
      },
      suzuka: {
        name: 'SUZUKA',
        country: 'Japón',
        subtitle: 'Suzuka, Japón · 5.807 km · 18 Curvas',
        grandPrix: 'GRAN PREMIO DE JAPÓN',
        direction: 'Figura en 8 · Horario',
        pitLaneSide: 'Boxes a la derecha',
        stats: '5.807 km · 18 Curvas · 2 DRS',
      },
      silverstone: {
        name: 'SILVERSTONE',
        country: 'Gran Bretaña',
        subtitle: 'Towcester, Reino Unido · 5.891 km · 18 Curvas',
        grandPrix: 'GRAN PREMIO DE GRAN BRETAÑA',
        direction: 'Sentido horario',
        pitLaneSide: 'Boxes a la derecha',
        stats: '5.891 km · 18 Curvas · 2 DRS',
      },
      mexico: {
        name: 'CIUDAD DE MÉXICO',
        country: 'México',
        subtitle: 'Ciudad de México · 4.304 km · 17 Curvas',
        grandPrix: 'GRAN PREMIO DE MÉXICO',
        direction: 'Sentido horario',
        pitLaneSide: 'Boxes a la derecha',
        stats: '4.304 km · 17 Curvas · 2 DRS',
      },
      shanghai: {
        name: 'SHANGHÁI',
        country: 'China',
        subtitle: 'Shanghái, China · 5.451 km · 16 Curvas',
        grandPrix: 'GRAN PREMIO DE CHINA',
        direction: 'Sentido horario',
        pitLaneSide: 'Boxes a la derecha',
        stats: '5.451 km · 16 Curvas · 2 DRS',
      },
      melbourne: {
        name: 'MELBOURNE',
        country: 'Australia',
        subtitle: 'Albert Park · 5.278 km · 14 Curvas',
        grandPrix: 'GRAN PREMIO DE AUSTRALIA',
        direction: 'Sentido horario',
        pitLaneSide: 'Boxes a la derecha',
        stats: '5.278 km · 14 Curvas · 2 DRS',
      },
      bahrain: {
        name: 'SAKHIR',
        country: 'Baréin',
        subtitle: 'Sakhir · 5.412 km · 15 Curvas',
        grandPrix: 'GRAN PREMIO DE BARÉIN',
        direction: 'Sentido horario',
        pitLaneSide: 'Boxes a la derecha',
        stats: '5.412 km · 15 Curvas · 3 DRS',
      },
      barcelona: {
        name: 'BARCELONA',
        country: 'España',
        subtitle: 'Montmeló · 4.657 km · 14 Curvas',
        grandPrix: 'GRAN PREMIO DE ESPAÑA',
        direction: 'Sentido horario',
        pitLaneSide: 'Boxes a la derecha',
        stats: '4.657 km · 14 Curvas · 2 DRS',
      },
      baku: {
        name: 'BAKÚ',
        country: 'Azerbaiyán',
        subtitle: 'Bakú · 6.003 km · 20 Curvas',
        grandPrix: 'GRAN PREMIO DE AZERBAIYÁN',
        direction: 'Sentido antihorario',
        pitLaneSide: 'Boxes a la izquierda',
        stats: '6.003 km · 20 Curvas · 2 DRS',
      },
      canada: {
        name: 'MONTREAL',
        country: 'Canadá',
        subtitle: 'Montreal · 4.361 km · 14 Curvas',
        grandPrix: 'GRAN PREMIO DE CANADÁ',
        direction: 'Sentido horario',
        pitLaneSide: 'Boxes a la izquierda',
        stats: '4.361 km · 14 Curvas · 2 DRS',
      },
      zandvoort: {
        name: 'ZANDVOORT',
        country: 'Países Bajos',
        subtitle: 'Zandvoort · 4.259 km · 14 Curvas',
        grandPrix: 'GRAN PREMIO DE LOS PAÍSES BAJOS',
        direction: 'Sentido horario',
        pitLaneSide: 'Boxes a la derecha',
        stats: '4.259 km · 14 Curvas · 2 DRS',
      },
      singapore: {
        name: 'MARINA BAY',
        country: 'Singapur',
        subtitle: 'Marina Bay · 4.940 km · 19 Curvas',
        grandPrix: 'GRAN PREMIO DE SINGAPUR',
        direction: 'Sentido antihorario',
        pitLaneSide: 'Boxes a la izquierda',
        stats: '4.940 km · 19 Curvas · 3 DRS',
      },
      sepang: {
        name: 'SEPANG',
        country: 'Malasia',
        subtitle: 'Sepang · 5.543 km · 15 Curvas',
        grandPrix: 'GRAN PREMIO DE MALASIA',
        direction: 'Sentido horario',
        pitLaneSide: 'Boxes a la derecha',
        stats: '5.543 km · 15 Curvas · 2 DRS',
      },
      hockenheim: {
        name: 'HOCKENHEIM',
        country: 'Alemania',
        subtitle: 'Hockenheim · 4.574 km · 17 Curvas',
        grandPrix: 'GRAN PREMIO DE ALEMANIA',
        direction: 'Sentido horario',
        pitLaneSide: 'Boxes a la derecha',
        stats: '4.574 km · 17 Curvas · 2 DRS',
      },
      paulRicard: {
        name: 'LE CASTELLET',
        country: 'Francia',
        subtitle: 'Le Castellet · 5.842 km · 15 Curvas',
        grandPrix: 'GRAN PREMIO DE FRANCIA',
        direction: 'Sentido horario',
        pitLaneSide: 'Boxes a la derecha',
        stats: '5.842 km · 15 Curvas · 2 DRS',
      },
      portimao: {
        name: 'PORTIMÃO',
        country: 'Portugal',
        subtitle: 'Algarve · 4.653 km · 15 Curvas',
        grandPrix: 'GRAN PREMIO DE PORTUGAL',
        direction: 'Sentido horario',
        pitLaneSide: 'Boxes a la derecha',
        stats: '4.653 km · 15 Curvas · 2 DRS',
      },
      istanbul: {
        name: 'ESTAMBUL',
        country: 'Turquía',
        subtitle: 'Istanbul Park · 5.338 km · 14 Curvas',
        grandPrix: 'GRAN PREMIO DE TURQUÍA',
        direction: 'Sentido antihorario',
        pitLaneSide: 'Boxes a la izquierda',
        stats: '5.338 km · 14 Curvas · 2 DRS',
      },
      abuDhabi: {
        name: 'ABU DABI',
        country: 'Emiratos Árabes Unidos',
        subtitle: 'Yas Marina · 5.281 km · 16 Curvas',
        grandPrix: 'GRAN PREMIO DE ABU DABI',
        direction: 'Sentido antihorario',
        pitLaneSide: 'Boxes a la derecha',
        stats: '5.281 km · 16 Curvas · 2 DRS',
      },
    },
    launchTip: '¡ESPERA A QUE SE APAGUEN LAS 5 LUCES Y ACELERA PARA UNA SALIDA RÁPIDA!',
    trackReadyLabel: 'PISTA LISTA',
    currentLap: 'ACTUAL',
    bestLap: 'MEJOR',
    drsOff: 'DRS OFF',
    drsReady: 'DRS LISTO',
    drsOpen: 'DRS ACTIVO',
    youLabel: 'TÚ',
    leaderLabel: 'LÍDER',
    winnerBannerLabel: 'GANADOR',
    paused: 'CARRERA EN PAUSA',
    resume: 'Continuar',
    restartRace: 'Reiniciar Carrera',
    backToGarage: 'Volver al Garaje',
    steeringMode: 'Tipo de Dirección',
    steeringArrows: 'Flechas',
    steeringWheel: 'Volante',
    steeringTilt: 'Inclinación',
    tiltSensitivity: 'Sensibilidad Giroscopio',
    enableTiltSensor: 'Calibrar / Activar Giro',
    tiltActive: 'Sensor Activo',
    cameraMode: 'Cámara',
    cameraTcam: 'T-Cam',
    cameraCockpit: 'Cabina',
    cameraChase: 'Trasera',
    cameraMotionLabel: 'Movimiento de Cámara',
    tcamAdjustBtn: 'Ajustar cámara T-CAM',
    tcamAdjustTitle: 'POSICIÓN CÁMARA T-CAM',
    tcamHeightLabel: 'Altura',
    tcamDepthLabel: 'Distancia / Profundidad',
    tcamPitchLabel: 'Inclinación (Pitch)',
    tcamResetDefault: 'Restaurar por defecto',
    tcamDoneBtn: 'Listo',
    photoModeBtn: 'Modo Foto',
    photoModeLanDisabled: 'No disponible en carrera LAN',
    photoModeRotate: 'Rotar',
    photoModePan: 'Paneo',
    photoModeHeight: 'Altura',
    photoModeTilt: 'Inclinación',
    photoModeHideUi: 'Ocultar',
    photoModeShowUi: 'Mostrar',
    photoModeCapture: 'Capturar',
    photoModeSaved: 'Guardada',
    photoModeReset: 'Reset',
    photoModeBack: 'Volver',
    continueRace: 'INICIAR CARRERA',
    languageLabel: 'Idioma',
    soundLabel: 'Sonido Motor',
    musicVolumeLabel: 'Volumen de Música',
    mutedLabel: 'Silenciada',
    racingLineLabel: 'Línea de Carrera',
    aiLabelsLabel: 'Etiquetas de pilotos IA',
    graphicsTitle: 'Gráficos',
    graphicsPresetLow: 'Bajo',
    graphicsPresetMedium: 'Medio',
    graphicsPresetHigh: 'Alto',
    graphicsResLabel: 'Resolución',
    graphicsResLow: 'Baja',
    graphicsResNormal: 'Normal',
    graphicsResHigh: 'Alta',
    graphicsShadowsLabel: 'Sombras',
    graphicsFpsLabel: 'Límite FPS',
    haloLabel: 'Halo de Cabina',
    haloActiveHint: 'Halo Activo',
    haloClassicHint: 'F1 Clásico (Cabina Abierta)',
    on: 'SÍ',
    off: 'NO',
    perfectLaunch: '¡SALIDA PERFECTA!',
    goodLaunch: '¡BUENA SALIDA!',
    jumpStart: 'PATINADA EN SALIDA',
    raceFinished: 'BANDERA A CUADROS',
    finalStandings: 'CLASIFICACIÓN FINAL',
    posHeader: 'POS',
    driverHeader: 'PILOTO',
    teamHeader: 'ESCUDERÍA',
    gapHeader: 'TIEMPO / DIF',
    bestLapHeader: 'MEJOR VUELTA',
    raceAgain: 'Correr de Nuevo',
    rotateHint: 'Optimizado para pantalla horizontal',
    offTrackWarning: 'FUERA DE PISTA',
    kphLabel: 'KM/H',
    rpmLabel: 'RPM',
    tireCompoundLabel: 'Neumáticos',
    tireSoft: 'Blando',
    tireMedium: 'Medio',
    tireHard: 'Duro',
    tireIntermediate: 'Intermedio',
    tireWet: 'Lluvia',
    tireGripLabel: 'Agarre',
    tireDurabilityLabel: 'Duración',
    pitLimiter: 'LIMITADOR PIT',
    pitBoxPrompt: 'DETENTE EN TU BOX',
    pitServicing: 'PARADA EN BOX',
    pitSelectTire: 'ELIGE NEUMÁTICOS',
    pitExitGo: '¡CAMBIO LISTO · SAL!',
    formationBadge: 'VUELTA DE FORMACIÓN',
    formationSkip: 'SALTAR',
    formationSpeedLimit: 'LÍMITE',
    formationOverspeed: 'REDUCE VELOCIDAD',
    formationGridPrompt: 'DETENTE EN CAJÓN',
    formationInBox: 'EN CAJÓN · LISTO',
    formationWarmup: 'TEMP. NEUMÁTICOS',
    drsModeLabel: 'Activación DRS',
    drsAuto: 'Automático',
    drsManual: 'Manual',
    pitStopModeLabel: 'Parada en Boxes',
    pitModeManual: 'Manual',
    pitModeAuto: 'Automático',
    pitConfirmTire: 'CONFIRMAR',
    pitTapGreenHint: 'TOCA LA GOMA VERDE',
    pitFastBonus: '¡PARADA RÁPIDA!',
    pitRecordBonus: '¡PARADA RÉCORD!',
    pitDoneLabel: 'LISTO',
    settingsTabGraphics: 'Gráficos',
    settingsTabControls: 'Controles',
    settingsTabGameplay: 'Boxes / Juego',
    settingsTabAudio: 'Audio',
    settingsTabGeneral: 'General',
    settingsResetDefaults: 'Restablecer valores',
    settingsResetConfirm: '¿Confirmar?',
    settingsResetDone: 'Valores restablecidos',
    settingsVersionLabel: 'Versión',
    pitModeAutoHint: 'Parada automática de 2.4s',
    pitModeManualHint: 'Minijuego táctil con 4 gomas',
    audioSfxHint: 'Controla motor, clics y pistola neumática',
    rearViewLabel: 'Retrovisor',
    weatherModeLabel: 'Clima',
    weatherDry: 'Seco',
    weatherRain: 'Lluvia',
    weatherDynamic: 'Dinámico',
    trackDry: 'SECO',
    trackDamp: 'HÚMEDO',
    trackWet: 'MOJADO',
    startingTireLabel: 'Neumático inicial',
    initialTrackDry: 'Pista Seca',
    initialTrackDamp: 'Pista Húmeda',
    initialTrackWet: 'Lluvia · Pista Mojada',
    aiDifficultyLabel: 'Dificultad de la IA',
    aiDifficultyEasy: 'Fácil',
    aiDifficultyMedium: 'Medio',
    aiDifficultyHard: 'Difícil',
    drivingModeLabel: 'Estilo de Conducción',
    drivingModeArcade: 'ARCADE',
    drivingModeSimulator: 'SIMULADOR',
    drivingModeArcadeHint: 'Agarre accesible y estabilidad asistida',
    drivingModeSimulatorHint: 'Transferencia de peso, frenada y tracción exigente',
    simTuneBtn: 'Ajustar parámetros',
    simPhysicsTitle: 'Parámetros del Simulador',
    simPhysicsSubtitle: 'Ajuste en vivo exclusivo del modo Simulador con valores exactos',
    simResetDefaults: 'Restaurar valores',
    simParamMass: 'Peso / Masa',
    simParamMassHint: 'Inercia rotacional, aplomo y peso del monoplaza en pista',
    simParamCom: 'Centro de Masa (Delantero)',
    simParamComHint: 'Reparto hacia adelante: más mordida frontal vs estabilidad trasera',
    simParamDownforce: 'Aerodinámica / Downforce',
    simParamDownforceHint: 'Carga vertical proporcional a la velocidad sobre el asfalto',
    simParamRearGrip: 'Agarre Lateral Trasero',
    simParamRearGripHint: 'Sujeción trasera en curvones rápidos y de media velocidad',
    simParamRearTraction: 'Tracción Trasera al Acelerar',
    simParamRearTractionHint: 'Agarre posterior al dar gas con mucho ángulo de giro',
    simParamBrakeTransfer: 'Transferencia en Frenada',
    simParamBrakeTransferHint: 'Descarga trasera y sobreviraje al frenar dentro de la curva',
    simParamOversteer: 'Sobreviraje',
    simParamOversteerHint: 'Fuerza de rotación al romperse el agarre trasero',
    simParamRecovery: 'Recuperación Gas + Contravolante',
    simParamRecoveryHint: 'Respuesta para reenganchar y estabilizar acelerando',
    simParamBrakeBias: 'Reparto de Freno (Del / Tras)',
    simParamBrakeBiasHint: 'Porcentaje delantero frente a tendencia a soltar atrás',
    simParamSuspension: 'Firmeza de Suspensión',
    simParamSuspensionHint: 'Rigidez ante cabeceo en frenada y balanceo lateral',
    setupLabel: 'Reglaje',
    setupTitle: 'REGLAJE DEL MONOPLAZA',
    setupAeroLabel: 'Carga aerodinámica',
    setupAeroHint: 'Velocidad punta ↔ Agarre en curva y lluvia',
    setupGearingLabel: 'Marchas / Punta',
    setupGearingHint: 'Aceleración ↔ Velocidad máxima',
    setupTiresLabel: 'Neumáticos',
    setupTiresHint: 'Duración ↔ Agilidad de respuesta',
    setupLow: 'Baja',
    setupBalanced: 'Equilibrada',
    setupHigh: 'Alta',
    setupShort: 'Corta',
    setupLong: 'Larga',
    setupReset: 'Restablecer',
    setupBrakeBalanceLabel: 'Balance de frenos',
    setupBrakeBalanceHint: 'Rotación trasera ↔ Estabilidad delantera',
    setupBrakeRear: 'Trasero',
    setupBrakeFront: 'Delantero',
    setupFuelLabel: 'Combustible',
    setupFuelHint: 'Ritmo ligero ↔ Máxima autonomía',
    setupFuelLight: 'Ligero',
    setupFuelStandard: 'Estándar',
    setupFuelHeavy: 'Lleno',
    menuCareer: 'TRAYECTORIA',
    menuChampionship: 'CAMPEONATO',
    menuSimpleRace: 'CARRERA SIMPLE',
    menuLan: 'MULTIJUGADOR LAN',
    menuGarage: 'GARAJE',
    menuSettings: 'AJUSTES',
    pilotLabel: 'PILOTO',
    youDriverName: 'TÚ',
    pointsLabel: 'PUNTOS',
    circuitsAvailableLabel: '24 CIRCUITOS DISPONIBLES',
    carLabel: 'MONOPLAZA',
    compoundLabel: 'COMPUESTO',
    raceBtn: 'CORRER',
    careerTitle: 'MODO TRAYECTORIA',
    careerDesc: 'Compite en los 24 circuitos oficiales por el campeonato mundial.',
    careerSelectSeat: 'Elige Escudería y Piloto',
    careerStartBtn: 'INICIAR TRAYECTORIA',
    careerContinueBtn: 'CORRER RONDA',
    careerResetBtn: 'Reiniciar Trayectoria',
    careerCompletedTitle: 'TEMPORADA COMPLETADA',
    roundLabel: 'RONDA',
    nextGpLabel: 'PRÓXIMO GRAN PREMIO',
    calendarLabel: 'Calendario',
    standingsDriversLabel: 'Pilotos',
    standingsTeamsLabel: 'Escuderías',
    championshipTitle: 'CAMPEONATO',
    championshipFormatLabel: 'Duración del Campeonato',
    champ25Label: '25% (6 carreras)',
    champ50Label: '50% (12 carreras)',
    champ100Label: '100% (24 carreras)',
    champ25Desc: 'Elige libremente 6 pistas de las 24 disponibles',
    champ50Desc: 'Elige libremente 12 pistas de las 24 disponibles',
    champ100Desc: 'Temporada completa con las 24 pistas en orden oficial',
    champSelectTracksLabel: 'Seleccionar Circuitos',
    champSelectedCount: 'Elegidos',
    champFillOfficial: 'Orden Oficial',
    champClearTracks: 'Limpiar',
    champStartBtn: 'INICIAR CAMPEONATO',
    champContinueBtn: 'CORRER RONDA',
    champNewBtn: 'Nuevo Campeonato',
    champCompletedTitle: 'CAMPEONATO COMPLETADO',
    simpleRaceTitle: 'CARRERA SIMPLE',
    simpleRaceDesc: 'Elige cualquiera de los 24 circuitos, vueltas, clima y neumático.',
    garageTabTeam: 'Escudería y Piloto',
    garageTabSetup: 'Reglaje y Gomas',
    editFullGridBtn: 'Editar Parrilla Completa (10 Equipos)',
    selectTrackBtn: 'Elegir Circuito',
    nextRoundCta: 'Siguiente Ronda',
    winnerLabel: 'Ganador',
    ptsShort: 'PTS',
    backBtn: 'VOLVER',
    garageTabGrid: 'Parrilla (10)',
    qualifyingTitle: 'CLASIFICACIÓN',
    qualifyingBadge: 'CLASIFICACIÓN · 1 VUELTA LANZADA',
    qualifyingSubtitle: 'Una vuelta rápida define la parrilla de salida de los 20 autos',
    qualifyingYourPos: 'POSICIÓN DE SALIDA',
    startQualifyingBtn: 'CLASIFICACIÓN',
    goToRaceBtn: 'IR A LA CARRERA',
    timeTrialBadge: 'PRUEBA BARCELONA · OBJETIVO',
    trialTitle: 'PRUEBA DE ACCESO F1',
    trialDesc: 'Supera el tiempo objetivo en Barcelona con el peor equipo para recibir tus primeras ofertas.',
    trialAssignedCar: 'Auto de Prueba',
    trialTargetTimeLabel: 'Tiempo Objetivo',
    trialStartBtn: 'CORRER PRUEBA',
    trialRetryBtn: 'REINTENTAR',
    trialPassTitle: '¡PRUEBA SUPERADA!',
    trialPassDesc: '¡Gran vuelta! Los 2 equipos del fondo de la parrilla quieren ficharte.',
    trialFailTitle: 'TIEMPO NO SUPERADO',
    trialFailDesc: 'No lograste batir el tiempo objetivo. Ajusta el reglaje o vuelve a intentarlo.',
    trialViewOffersBtn: 'VER OFERTAS',
    initialOffersTitle: 'PRIMERAS OFERTAS DE CONTRATO',
    initialOffersDesc: 'Elige tu escudería para debutar en la temporada de 24 Grandes Premios.',
    midSeasonOffersTitle: 'OFERTAS DE MITAD DE TEMPORADA',
    endSeasonOffersTitle: 'OFERTAS DE FIN DE TEMPORADA',
    offersDesc: 'Tu Valoración de Piloto ha atraído escuderías. Renueva o ficha por un equipo mejor.',
    signContractBtn: 'FIRMAR',
    renewContractBtn: 'RENOVAR',
    renewalBadge: 'RENOVACIÓN',
    newOfferBadge: 'OFERTA',
    driverRatingLabel: 'VALORACIÓN',
    seasonLabel: 'TEMP.',
    objectivesTitle: 'OBJETIVOS DE CARRERA',
    objFinishPosPrefix: 'Terminar P',
    objBeatTeammate: 'Superar al Compañero',
    objCompletedLabel: 'CUMPLIDO',
    objMissedLabel: 'FALLADO',
    tierBackmarker: 'Fondo de Parrilla',
    tierMidfield: 'Zona Media',
    tierUpperMidfield: 'Zona Alta',
    tierTop: 'Equipo Top',
    lastReviewLabel: 'Última Carrera',
    nextSeasonBtn: 'SIGUIENTE TEMPORADA',
    createDriverTitle: 'Crea tu Piloto',
    driverFirstNameLabel: 'Nombre',
    driverLastNameLabel: 'Apellido',
    driverCodeLabel: 'Siglas (3 letras)',
    driverNumberLabel: 'Número (1-99)',
    customDriverRequiredMsg: 'Ingresa nombre, apellido, 3 siglas y número (1-99).',
    liveTimingTitle: 'TIEMPOS EN VIVO',
    flagLabel: 'Bandera',
    teamFlagLabel: 'Bandera Equipo',
    driverFlagLabel: 'Bandera Piloto',
    selectCountryTitle: 'Seleccionar País / Bandera',
    searchCountryPlaceholder: 'Buscar país o código...',
    noCountriesFound: 'No se encontraron países',
    profileTitle: 'PERFIL DEL JUGADOR',
    profileDefaultName: 'Jugador',
    playerNameLabel: 'Nombre / Apodo',
    playerNamePlaceholder: 'Ingresa tu nombre o apodo...',
    playerFlagLabel: 'Bandera',
    statsTitle: 'ESTADÍSTICAS ACUMULADAS',
    statRacesPlayed: 'Carreras Disputadas',
    statWins: 'Victorias',
    statPodiums: 'Podios',
    statPoles: 'Pole Positions',
    statTotalPoints: 'Puntos Totales',
    statFastestLaps: 'Vueltas Rápidas',
    statChampionshipsWon: 'Campeonatos Ganados',
    avatarUploadBtn: 'Foto de Galería',
    avatarRestoreHelmetBtn: 'Restaurar Casco',
    avatarRecommendedSize: 'Recomendado: 512x512 px · Cuadrado 1:1 · JPG o PNG',
    avatarLoadError: 'No se pudo cargar la imagen. Usa JPG o PNG.',
    helmetColorLabel: 'Color del Casco',
    podiumTitle: 'CEREMONIA DE PODIO',
    podiumYourResult: 'TU POSICIÓN',
    podiumContinueBtn: 'VER RESULTADOS',
    podiumWinnerLabel: 'GANADOR',
    statsTabTotal: 'TOTAL',
    clearStatsBtn: 'Limpiar Estadísticas',
    clearStatsConfirmTitle: '¿Borrar Estadísticas?',
    clearStatsConfirmDesc:
      'Elige si deseas reiniciar solo el modo actual o todas las estadísticas. Tu nombre, bandera y foto se conservarán intactos.',
    clearStatsCurrentModeBtn: 'Reiniciar Modo Actual',
    clearStatsAllModesBtn: 'Reiniciar Todas',
    cancelBtn: 'Cancelar',
    carPaintLabel: 'Pintura del Coche',
    primaryColorLabel: 'Carrocería',
    secondaryColorLabel: 'Alerones y Franjas',
    accentColorLabel: 'Detalles',
    resetPaintBtn: 'Restaurar',
    careerHubTab: 'Progreso',
    reputationLabel: 'REPUTACIÓN',
    reputationTiers: {
      rookie: 'Novato',
      challenger: 'Aspirante',
      contender: 'Contendiente',
      factory_ace: 'Piloto Oficial',
      legend: 'Leyenda GP',
    },
    mentorLabel: 'MENTOR DE PILOTAJE',
    mentorRole: 'Coach de Pista',
    mentorTrialTip:
      'Frena recto antes de la curva 1, busca el vértice suave en la curva 3 y dosifica el gas en la chicane final para no deslizar.',
    mentorTopicLabels: {
      braking: 'Frenadas',
      tires: 'Neumáticos',
      corners: 'Curvas',
      pace: 'Ritmo',
    },
    mentorTrackBriefs: {
      street_precision:
        'Muros cercanos: prioriza frenadas progresivas sin bloquear y salidas limpias hacia las rectas antes que apuradas arriesgadas.',
      high_speed_braking:
        'Rectas largas con frenadas fuertes: frena firme en línea recta y suelta presión suavemente al entrar al vértice.',
      aero_sweepers:
        'Curvas rápidas de apoyo largo: gira con suavidad para no castigar el neumático delantero y conservar ritmo al final.',
      traction_technical:
        'Trazado técnico de tracción: ten paciencia con el acelerador en horquillas lentas para evitar que la trasera deslice.',
    },
    mentorWetAddendum:
      'Pista húmeda/lluvia: anticipa la frenada un 15%, evita pianos mojados y abre gas de forma progresiva.',
    mentorTopicTips: {
      braking:
        'Aplica la máxima frenada con el volante recto y ve soltando el freno de manera progresiva al iniciar el giro al vértice.',
      tires:
        'Evita patinar en marchas bajas y girar en exceso; una conducción fluida alarga hasta un 20% la vida útil de la goma.',
      corners:
        'En curvas enlazadas, sacrifica un poco la entrada de la primera para salir mucho más rápido hacia la recta siguiente.',
      pace:
        'Asienta tu ritmo en las dos primeras vueltas sin forzar salidas de pista y aprovecha el DRS en las rectas clave.',
    },
    mentorReactions: {
      podium_masterclass:
        'Carrera brillante: frenadas precisas y un ritmo muy sólido hasta el podio. Todo el paddock está mirando tu progresión.',
      points_breakthrough:
        '¡Gran entrada en los puntos! Leíste muy bien las curvas y transformaste salidas limpias en ritmo ganador.',
      charge_through_pack:
        'Gran remontada adelantando en pista. Mantén esa calma en las frenadas y llegarás aún más arriba.',
      tire_whisperer:
        'Gestión impecable de neumáticos. Tu suavidad al volante y tracción limpia dejaron agarre de sobra hasta el final.',
      clean_precision:
        'Pilotaje muy limpio y constante dentro de los límites de pista; así se consolida ventaja frente al compañero.',
      offtrack_warning:
        'Buen empuje, pero demasiadas salidas de pista rompieron tu ritmo. Anticipa un poco la frenada en curvas lentas.',
      high_tire_wear:
        'Exigiste demasiado a las gomas. Suaviza el ángulo de giro en apoyos largos y dosifica el acelerador a la salida.',
      missed_targets:
        'Carrera difícil; toca pasar página. Asegura tus referencias de frenada desde la vuelta 1 y cuida la tracción.',
      solid_progress:
        'Actuación sólida. Sigue afinando la entrada en curva y la salida limpia para escalar más posiciones.',
    },
    managerLabel: 'REPRESENTANTE / MÁNAGER',
    managerRole: 'Contratos y Reputación',
    managerSeatStatusLabel: 'Estado del Asiento',
    managerSeatStatuses: {
      secured: 'Asegurado',
      solid: 'En Objetivo',
      at_risk: 'Bajo Observación',
    },
    managerNextReviewLabel: 'Próxima Ventana de Contratos',
    managerSeasonGoalLabel: 'Objetivo de Temporada',
    managerGoalPointsText: 'Puntos',
    managerGoalStandingText: 'Top Mundial',
    managerGoalMateText: 'Batir Compañero',
    managerOfferReasons: {
      team_renewal: 'Renovación respaldada por tu rendimiento en el equipo',
      rookie_seat: 'Contrato de debut tras superar la prueba de Barcelona',
      rating_upgrade: 'Oferta ganada por subida de Rating y Reputación',
      sponsor_backing: 'Asiento prioritario negociado gracias a tus Sponsors',
    },
    managerTrialNote:
      'Bate el tiempo objetivo en Barcelona y pondré sobre la mesa dos contratos oficiales de debut y tu primer patrocinador.',
    managerActiveNote:
      'Sumar metas, pilotar limpio y cumplir con los patrocinadores sube tu Reputación y abre asientos en escuderías superiores.',
    sponsorsLabel: 'PATROCINADORES',
    sponsorsActiveCount: 'Activos',
    sponsorSignBtn: 'Elegir',
    sponsorActiveBadge: 'ACTIVO',
    sponsorLockedPrefix: 'Requiere',
    sponsorCompletedTimes: 'Cumplido',
    sponsorGoals: {
      clean_finish: 'Terminar 2 carreras limpias (máx. 3 salidas de pista)',
      tire_care: 'Terminar cuidando gomas (≤68% desgaste) y sin excesos',
      gain_positions: 'Remontar +3 posiciones (o ganar saliendo delante)',
      score_points: 'Sumar puntos (Top 10) en 2 carreras',
      podium_finish: 'Lograr un Podio (P1–P3)',
      win_or_fastest_lap: 'Ganar la carrera (P1) o marcar Vuelta Rápida',
    },
    sponsorRewardPrefix: 'Bono',
    sponsorUnlocks: {
      pro_helmets: 'Desbloquea Cascos Pro',
      second_sponsor_slot: 'Desbloquea 2.º Espacio Sponsor',
      manager_fast_track: 'Desbloquea Contratos Prioritarios',
      prestige_crest: 'Desbloquea Emblema Oro (+20% REP)',
    },
    proHelmetUnlockedNote: 'Cascos Pro desbloqueados',
    rdTabLabel: 'I+D',
    rdTitle: 'DESARROLLO E I+D',
    rdEngineerLabel: 'JEFA DE I+D',
    rdEngineerRole: 'Ingeniera Jefe de Aerodinámica y Desarrollo',
    rdBudgetLabel: 'Presupuesto I+D',
    rdRemainingLabel: 'Disponible',
    rdPackagesLabel: 'Paquetes',
    rdSpecLabel: 'Especificación',
    rdInDevelopmentLabel: 'Próximo paquete en túnel de viento',
    rdProgramCompleteLabel: 'Ciclo de desarrollo de temporada completado',
    rdInstallBtn: 'Instalar',
    rdPassBtn: 'Posponer',
    rdInstalledBadge: 'INSTALADO',
    rdAvailableBadge: 'DISPONIBLE',
    rdSkippedBadge: 'POSPUESTO',
    rdInsufficientBudget: 'Sin presupuesto',
    rdNoPackagesYet: 'La fábrica está terminando el primer paquete de desarrollo.',
    rdRoundTag: 'R',
    rdCategoryNames: {
      front_wing: 'Alerón delantero',
      floor: 'Fondo plano',
      diffuser: 'Difusor',
      cooling: 'Refrigeración',
      suspension: 'Suspensión',
      brakes: 'Frenos',
      gearbox: 'Caja de cambios',
      bodywork: 'Carrocería',
    },
    rdArrivalNotes: {
      front_wing: [
        'Llegan nuevos endplates y flaps desde CFD para ordenar el flujo hacia el tren delantero y dar más estabilidad en aire sucio.',
        'Nueva geometría del plano principal preparada para afinar el comportamiento del flujo frontal en cambios rápidos de dirección.',
      ],
      floor: [
        'Actualización de deflectores y borde del fondo plano validada en túnel de viento para estabilizar el sellado sobre pianos y baches.',
        'Refuerzo en el perfil lateral del fondo listo para mantener la plataforma aerodinámica más estable durante la tanda.',
      ],
      diffuser: [
        'Canalizaciones del difusor rediseñadas para ordenar la salida de flujo y calmar la estela turbulenta trasera.',
        'Nuevos ángulos de rampa aprobados por aerodinámica para mejorar la consistencia del flujo cuando ruedan cerca de otro monoplaza.',
      ],
      cooling: [
        'Nuevas branquias y conductos de radiador fabricados para ganar margen térmico en carreras calurosas y tráfico denso.',
        'Rediseño de las tomas laterales listo para equilibrar la temperatura del motor y asegurar fiabilidad en tandas largas.',
      ],
      suspension: [
        'Carenados de trapecios y anclajes revisados para mejorar la precisión del chasis en transiciones bruscas.',
        'Actualización de varillas pushrod aprobada en control de calidad para dar mayor consistencia sobre asfalto irregular.',
      ],
      brakes: [
        'Nuevo conjunto de aletas de refrigeración en carbono para estabilizar la temperatura de disco en frenadas repetidas.',
        'Toma de aire de pinzas rediseñada para mantener un desgaste térmico predecible en trazados exigentes.',
      ],
      gearbox: [
        'Carcasa de fibra de carbono y soporte del actuador revisados para mejorar la fiabilidad del embalaje trasero.',
        'Nuevo escudo térmico del diferencial listo para reforzar la durabilidad mecánica en carreras largas.',
      ],
      bodywork: [
        'Cubierta motor más estilizada en la zona coca-cola para alimentar de forma más limpia el flujo hacia el alerón inferior.',
        'Aleta de tiburón y salida superior de aire aprobadas para ordenar la separación aerodinámica en curvas rápidas.',
      ],
    },
    rdApprovedNotes: {
      front_wing: 'Paquete montado y verificado en el box. Los mecánicos confirmaron anclajes y alineación del alerón delantero.',
      floor: 'Nuevo fondo plano instalado y comprobado en la plataforma de alturas. Todo en orden para el fin de semana.',
      diffuser: 'Difusor trasero colocado y revisado por escáner. Los canales de flujo quedan sellados y listos para verificación.',
      cooling: 'Carrocería de refrigeración instalada. Las pruebas térmicas en banco antes de salir a pista han dado valores óptimos.',
      suspension: 'Elementos de suspensión actualizados y alineados. El coche está listo para las comprobaciones iniciales en pista.',
      brakes: 'Conductos de freno montados en ambos lados. Sensores de temperatura comprobados sin anomalías.',
      gearbox: 'Actualización de caja de cambios instalada y test de presión hidráulica superado sin incidencias.',
      bodywork: 'Paneles de carrocería ajustados y sellados. Listo para salir a rodar con la nueva especificación.',
    },
    rdSeasonStartMsg: 'Bienvenido al programa de fábrica. El presupuesto define cuántos paquetes de desarrollo podemos aprobar este año; cada evolución llega cuando CFD y túnel de viento la validan.',
    rdSkippedMsg: 'Entendido, guardamos este paquete para conservar presupuesto de cara a próximas entregas de fábrica.',
    rdNarrativeNote: 'Solo gestión e inmersión narrativa (sin cambios en física ni tiempos en pista).',
    careerHistoryTitle: 'Historial de temporadas',
    careerHistoryEmpty: 'Completa tu primera temporada para registrar tu archivo histórico.',
    careerHistorySeasonPrefix: 'T',
    careerHistoryWinsLabel: 'V',
    careerHistoryPodiumsLabel: 'POD',
    careerHistoryUpgradesLabel: 'I+D',
  },
  pt: {
    appTitle: 'FORMULA GP',
    garageTitle: 'GARAGEM DAS EQUIPES',
    startRace: 'CORRER',
    lapsLabel: 'VOLTAS',
    lapsShort: 'V',
    editTeams: 'EQUIPES E PILOTOS',
    settings: 'AJUSTES',
    teamManagerTitle: 'EDITAR EQUIPES E PILOTOS',
    teamNameLabel: 'Nome da Equipe',
    driver1Label: 'Piloto 1',
    driver2Label: 'Piloto 2',
    codeLabel: 'Sigla',
    numberLabel: 'N.º',
    resetDefaults: 'Restaurar Padrões',
    autoSaved: 'Alterações salvas automaticamente',
    close: 'Concluir',
    driverSelectLabel: 'Pilotando como',
    circuitName: 'INTERLAGOS',
    circuitSubtitle: 'São Paulo, Brasil · 4.309 km · 15 Curvas',
    loadingLabel: 'CARREGANDO',
    grandPrix: 'GRANDE PRÊMIO DE SÃO PAULO',
    circuitSelectorLabel: 'Circuito',
    circuitModalTitle: 'SELECIONAR CIRCUITO',
    circuits: {
      austria: {
        name: 'SPIELBERG',
        country: 'Áustria',
        subtitle: 'Spielberg, Áustria · 4.318 km · 10 Curvas',
        grandPrix: 'GRANDE PRÊMIO DA ÁUSTRIA',
        direction: 'Sentido horário',
        pitLaneSide: 'Boxes à direita',
        stats: '4.318 km · 10 Curvas · 3 DRS',
      },
      interlagos: {
        name: 'INTERLAGOS',
        country: 'Brasil',
        subtitle: 'São Paulo, Brasil · 4.309 km · 15 Curvas',
        grandPrix: 'GRANDE PRÊMIO DE SÃO PAULO',
        direction: 'Sentido anti-horário',
        pitLaneSide: 'Boxes à esquerda',
        stats: '4.309 km · 15 Curvas · 2 DRS',
      },
      hungaroring: {
        name: 'BUDAPEST',
        country: 'Hungria',
        subtitle: 'Mogyoród, Hungria · 4.381 km · 14 Curvas',
        grandPrix: 'GRANDE PRÊMIO DA HUNGRIA',
        direction: 'Sentido horário',
        pitLaneSide: 'Boxes à direita',
        stats: '4.381 km · 14 Curvas · 2 DRS',
      },
      spa: {
        name: 'SPA-FRANCORCHAMPS',
        country: 'Bélgica',
        subtitle: 'Stavelot, Bélgica · 7.004 km · 19 Curvas',
        grandPrix: 'GRANDE PRÊMIO DA BÉLGICA',
        direction: 'Sentido horário',
        pitLaneSide: 'Boxes à direita',
        stats: '7.004 km · 19 Curvas · 2 DRS',
      },
      monaco: {
        name: 'MÓNACO',
        country: 'Mônaco',
        subtitle: 'Monte Carlo · 3.337 km · 18 Curvas',
        grandPrix: 'GRANDE PRÊMIO DE MÔNACO',
        direction: 'Sentido horário',
        pitLaneSide: 'Boxes à direita',
        stats: '3.337 km · 18 Curvas · 1 DRS',
      },
      austin: {
        name: 'AUSTIN (COTA)',
        country: 'EUA',
        subtitle: 'Austin, Texas · 5.513 km · 20 Curvas',
        grandPrix: 'GRANDE PRÊMIO DOS ESTADOS UNIDOS',
        direction: 'Sentido anti-horário',
        pitLaneSide: 'Boxes à esquerda',
        stats: '5.513 km · 20 Curvas · 2 DRS',
      },
      monza: {
        name: 'MONZA',
        country: 'Itália',
        subtitle: 'Monza, Itália · 5.793 km · 11 Curvas',
        grandPrix: 'GRANDE PRÊMIO DA ITÁLIA',
        direction: 'Sentido horário',
        pitLaneSide: 'Boxes à direita',
        stats: '5.793 km · 11 Curvas · 2 DRS',
      },
      suzuka: {
        name: 'SUZUKA',
        country: 'Japão',
        subtitle: 'Suzuka, Japão · 5.807 km · 18 Curvas',
        grandPrix: 'GRANDE PRÊMIO DO JAPÃO',
        direction: 'Traçado em 8 · Horário',
        pitLaneSide: 'Boxes à direita',
        stats: '5.807 km · 18 Curvas · 2 DRS',
      },
      silverstone: {
        name: 'SILVERSTONE',
        country: 'Grã-Bretanha',
        subtitle: 'Towcester, Reino Unido · 5.891 km · 18 Curvas',
        grandPrix: 'GRANDE PRÊMIO DA GRÃ-BRETANHA',
        direction: 'Sentido horário',
        pitLaneSide: 'Boxes à direita',
        stats: '5.891 km · 18 Curvas · 2 DRS',
      },
      mexico: {
        name: 'CIDADE DO MÉXICO',
        country: 'México',
        subtitle: 'Cidade do México · 4.304 km · 17 Curvas',
        grandPrix: 'GRANDE PRÊMIO DO MÉXICO',
        direction: 'Sentido horário',
        pitLaneSide: 'Boxes à direita',
        stats: '4.304 km · 17 Curvas · 2 DRS',
      },
      shanghai: {
        name: 'XANGAI',
        country: 'China',
        subtitle: 'Xangai, China · 5.451 km · 16 Curvas',
        grandPrix: 'GRANDE PRÊMIO DA CHINA',
        direction: 'Sentido horário',
        pitLaneSide: 'Boxes à direita',
        stats: '5.451 km · 16 Curvas · 2 DRS',
      },
      melbourne: {
        name: 'MELBOURNE',
        country: 'Austrália',
        subtitle: 'Albert Park · 5.278 km · 14 Curvas',
        grandPrix: 'GRANDE PRÊMIO DA AUSTRÁLIA',
        direction: 'Sentido horário',
        pitLaneSide: 'Boxes à direita',
        stats: '5.278 km · 14 Curvas · 2 DRS',
      },
      bahrain: {
        name: 'SAKHIR',
        country: 'Bahrein',
        subtitle: 'Sakhir · 5.412 km · 15 Curvas',
        grandPrix: 'GRANDE PRÊMIO DO BAHREIN',
        direction: 'Sentido horário',
        pitLaneSide: 'Boxes à direita',
        stats: '5.412 km · 15 Curvas · 3 DRS',
      },
      barcelona: {
        name: 'BARCELONA',
        country: 'Espanha',
        subtitle: 'Montmeló · 4.657 km · 14 Curvas',
        grandPrix: 'GRANDE PRÊMIO DA ESPANHA',
        direction: 'Sentido horário',
        pitLaneSide: 'Boxes à direita',
        stats: '4.657 km · 14 Curvas · 2 DRS',
      },
      baku: {
        name: 'BACU',
        country: 'Azerbaijão',
        subtitle: 'Baku · 6.003 km · 20 Curvas',
        grandPrix: 'GRANDE PRÊMIO DO AZERBAIJÃO',
        direction: 'Sentido anti-horário',
        pitLaneSide: 'Boxes à esquerda',
        stats: '6.003 km · 20 Curvas · 2 DRS',
      },
      canada: {
        name: 'MONTREAL',
        country: 'Canadá',
        subtitle: 'Montreal · 4.361 km · 14 Curvas',
        grandPrix: 'GRANDE PRÊMIO DO CANADÁ',
        direction: 'Sentido horário',
        pitLaneSide: 'Boxes à esquerda',
        stats: '4.361 km · 14 Curvas · 2 DRS',
      },
      zandvoort: {
        name: 'ZANDVOORT',
        country: 'Países Baixos',
        subtitle: 'Zandvoort · 4.259 km · 14 Curvas',
        grandPrix: 'GRANDE PRÊMIO DOS PAÍSES BAIXOS',
        direction: 'Sentido horário',
        pitLaneSide: 'Boxes à direita',
        stats: '4.259 km · 14 Curvas · 2 DRS',
      },
      singapore: {
        name: 'MARINA BAY',
        country: 'Singapura',
        subtitle: 'Marina Bay · 4.940 km · 19 Curvas',
        grandPrix: 'GRANDE PRÊMIO DE SINGAPURA',
        direction: 'Sentido anti-horário',
        pitLaneSide: 'Boxes à esquerda',
        stats: '4.940 km · 19 Curvas · 3 DRS',
      },
      sepang: {
        name: 'SEPANG',
        country: 'Malásia',
        subtitle: 'Sepang · 5.543 km · 15 Curvas',
        grandPrix: 'GRANDE PRÊMIO DA MALÁSIA',
        direction: 'Sentido horário',
        pitLaneSide: 'Boxes à direita',
        stats: '5.543 km · 15 Curvas · 2 DRS',
      },
      hockenheim: {
        name: 'HOCKENHEIM',
        country: 'Alemanha',
        subtitle: 'Hockenheim · 4.574 km · 17 Curvas',
        grandPrix: 'GRANDE PRÊMIO DA ALEMANHA',
        direction: 'Sentido horário',
        pitLaneSide: 'Boxes à direita',
        stats: '4.574 km · 17 Curvas · 2 DRS',
      },
      paulRicard: {
        name: 'LE CASTELLET',
        country: 'França',
        subtitle: 'Le Castellet · 5.842 km · 15 Curvas',
        grandPrix: 'GRANDE PRÊMIO DA FRANÇA',
        direction: 'Sentido horário',
        pitLaneSide: 'Boxes à direita',
        stats: '5.842 km · 15 Curvas · 2 DRS',
      },
      portimao: {
        name: 'PORTIMÃO',
        country: 'Portugal',
        subtitle: 'Algarve · 4.653 km · 15 Curvas',
        grandPrix: 'GRANDE PRÊMIO DE PORTUGAL',
        direction: 'Sentido horário',
        pitLaneSide: 'Boxes à direita',
        stats: '4.653 km · 15 Curvas · 2 DRS',
      },
      istanbul: {
        name: 'ISTANBUL PARK',
        country: 'Turquia',
        subtitle: 'Istambul · 5.338 km · 14 Curvas',
        grandPrix: 'GRANDE PRÊMIO DA TURQUIA',
        direction: 'Sentido anti-horário',
        pitLaneSide: 'Boxes à esquerda',
        stats: '5.338 km · 14 Curvas · 2 DRS',
      },
      abuDhabi: {
        name: 'ABU DHABI',
        country: 'Emirados Árabes Unidos',
        subtitle: 'Yas Marina · 5.281 km · 16 Curvas',
        grandPrix: 'GRANDE PRÊMIO DE ABU DHABI',
        direction: 'Sentido anti-horário',
        pitLaneSide: 'Boxes à direita',
        stats: '5.281 km · 16 Curvas · 2 DRS',
      },
    },
    launchTip: 'ESPERE TODAS AS LUZES APAGAREM E ACELERE PARA UMA LARGADA RÁPIDA!',
    trackReadyLabel: 'PISTA PRONTA',
    currentLap: 'ATUAL',
    bestLap: 'MELHOR',
    drsOff: 'DRS OFF',
    drsReady: 'DRS PRONTO',
    drsOpen: 'DRS ATIVO',
    youLabel: 'VOCÊ',
    leaderLabel: 'LÍDER',
    winnerBannerLabel: 'VENCEDOR',
    paused: 'CORRIDA PAUSADA',
    resume: 'Continuar',
    restartRace: 'Reiniciar Corrida',
    backToGarage: 'Voltar à Garagem',
    steeringMode: 'Tipo de Direção',
    steeringArrows: 'Setas',
    steeringWheel: 'Volante',
    steeringTilt: 'Inclinação',
    tiltSensitivity: 'Sensibilidade do Sensor',
    enableTiltSensor: 'Calibrar / Ativar Sensor',
    tiltActive: 'Sensor Ativo',
    cameraMode: 'Câmera',
    cameraTcam: 'T-Cam',
    cameraCockpit: 'Cockpit',
    cameraChase: 'Traseira',
    cameraMotionLabel: 'Movimento de Câmera',
    tcamAdjustBtn: 'Ajustar Câmera T-Cam',
    tcamAdjustTitle: 'POSIÇÃO CÂMERA T-CAM',
    tcamHeightLabel: 'Altura',
    tcamDepthLabel: 'Distância / Profundidade',
    tcamPitchLabel: 'Inclinação (Pitch)',
    tcamResetDefault: 'Restaurar Padrão',
    tcamDoneBtn: 'Concluído',
    photoModeBtn: 'Modo Foto',
    photoModeLanDisabled: 'Indisponível em corrida LAN',
    photoModeRotate: 'Girar',
    photoModePan: 'Mover',
    photoModeHeight: 'Altura',
    photoModeTilt: 'Inclinação',
    photoModeHideUi: 'Ocultar',
    photoModeShowUi: 'Mostrar',
    photoModeCapture: 'Capturar',
    photoModeSaved: 'Salva',
    photoModeReset: 'Reset',
    photoModeBack: 'Voltar',
    continueRace: 'INICIAR CORRIDA',
    languageLabel: 'Idioma',
    soundLabel: 'Som do Motor',
    musicVolumeLabel: 'Volume da Música',
    mutedLabel: 'Mudo',
    racingLineLabel: 'Traçado Ideal',
    aiLabelsLabel: 'Etiquetas de pilotos IA',
    graphicsTitle: 'Gráficos',
    graphicsPresetLow: 'Baixo',
    graphicsPresetMedium: 'Médio',
    graphicsPresetHigh: 'Alto',
    graphicsResLabel: 'Resolução',
    graphicsResLow: 'Baixa',
    graphicsResNormal: 'Normal',
    graphicsResHigh: 'Alta',
    graphicsShadowsLabel: 'Sombras',
    graphicsFpsLabel: 'Limite FPS',
    haloLabel: 'Halo do Cockpit',
    haloActiveHint: 'Halo Ativo',
    haloClassicHint: 'F1 Clássico (Cockpit Aberto)',
    on: 'SIM',
    off: 'NÃO',
    perfectLaunch: 'LARGADA PERFEITA!',
    goodLaunch: 'BOA LARGADA!',
    jumpStart: 'PATINADA NA LARGADA',
    raceFinished: 'BANDEIRA QUADRICULADA',
    finalStandings: 'CLASSIFICAÇÃO FINAL',
    posHeader: 'POS',
    driverHeader: 'PILOTO',
    teamHeader: 'EQUIPE',
    gapHeader: 'TEMPO / DIF',
    bestLapHeader: 'MELHOR VOLTA',
    raceAgain: 'Correr Novamente',
    rotateHint: 'Melhor em modo paisagem',
    offTrackWarning: 'FORA DA PISTA',
    kphLabel: 'KM/H',
    rpmLabel: 'RPM',
    tireCompoundLabel: 'Pneus',
    tireSoft: 'Macio',
    tireMedium: 'Médio',
    tireHard: 'Duro',
    tireIntermediate: 'Intermediário',
    tireWet: 'Chuva',
    tireGripLabel: 'Aderência',
    tireDurabilityLabel: 'Duração',
    pitLimiter: 'LIMITADOR PIT',
    pitBoxPrompt: 'PARE NO SEU BOX',
    pitServicing: 'PIT STOP',
    pitSelectTire: 'ESCOLHA OS PNEUS',
    pitExitGo: 'BOX PRONTO · VAI!',
    formationBadge: 'VOLTA DE FORMAÇÃO',
    formationSkip: 'PULAR',
    formationSpeedLimit: 'LIMITE',
    formationOverspeed: 'REDUZA A VELOCIDADE',
    formationGridPrompt: 'PARE NO COLCHETE',
    formationInBox: 'NO COLCHETE · PRONTO',
    formationWarmup: 'TEMP. PNEUS',
    drsModeLabel: 'Ativação DRS',
    drsAuto: 'Automático',
    drsManual: 'Manual',
    pitStopModeLabel: 'Modo Pit Stop',
    pitModeManual: 'Manual',
    pitModeAuto: 'Automático',
    pitConfirmTire: 'CONFIRMAR',
    pitTapGreenHint: 'TOQUE NO PNEU VERDE',
    pitFastBonus: 'PARADA RÁPIDA!',
    pitRecordBonus: 'PARADA RECORDE!',
    pitDoneLabel: 'PRONTO',
    settingsTabGraphics: 'Gráficos',
    settingsTabControls: 'Controles',
    settingsTabGameplay: 'Box / Jogo',
    settingsTabAudio: 'Áudio',
    settingsTabGeneral: 'Geral',
    settingsResetDefaults: 'Restaurar padrão',
    settingsResetConfirm: 'Confirmar?',
    settingsResetDone: 'Padrões restaurados',
    settingsVersionLabel: 'Versão',
    pitModeAutoHint: 'Parada automática de 2.4s',
    pitModeManualHint: 'Minijogo tátil com 4 pneus',
    audioSfxHint: 'Controla motor, cliques e pistola pneumática',
    rearViewLabel: 'Retrovisor',
    weatherModeLabel: 'Clima',
    weatherDry: 'Seco',
    weatherRain: 'Chuva',
    weatherDynamic: 'Dinâmico',
    trackDry: 'SECO',
    trackDamp: 'ÚMIDO',
    trackWet: 'MOLHADO',
    startingTireLabel: 'Pneu inicial',
    initialTrackDry: 'Pista Seca',
    initialTrackDamp: 'Pista Úmida',
    initialTrackWet: 'Chuva · Pista Molhada',
    aiDifficultyLabel: 'Dificuldade da IA',
    aiDifficultyEasy: 'Fácil',
    aiDifficultyMedium: 'Médio',
    aiDifficultyHard: 'Difícil',
    drivingModeLabel: 'Estilo de Pilotagem',
    drivingModeArcade: 'ARCADE',
    drivingModeSimulator: 'SIMULADOR',
    drivingModeArcadeHint: 'Aderência acessível e estabilidade assistida',
    drivingModeSimulatorHint: 'Transferência de peso, frenagem e tração realista',
    simTuneBtn: 'Ajustar parâmetros',
    simPhysicsTitle: 'Parâmetros do Simulador',
    simPhysicsSubtitle: 'Ajuste ao vivo exclusivo do modo Simulador com valores exatos',
    simResetDefaults: 'Restaurar padrão',
    simParamMass: 'Peso / Massa',
    simParamMassHint: 'Inércia, peso nas freadas e firmeza do chassi na pista',
    simParamCom: 'Centro de Massa (Dianteiro)',
    simParamComHint: 'Equilíbrio dianteiro entre entrada de curva e estabilidade traseira',
    simParamDownforce: 'Aerodinâmica / Downforce',
    simParamDownforceHint: 'Carga vertical proporcional à velocidade no asfalto',
    simParamRearGrip: 'Aderência Lateral Traseira',
    simParamRearGripHint: 'Segurança do eixo traseiro em curvas médias e rápidas',
    simParamRearTraction: 'Tração Traseira na Aceleração',
    simParamRearTractionHint: 'Aderência traseira ao acelerar com muito esterço',
    simParamBrakeTransfer: 'Transferência na Freada',
    simParamBrakeTransferHint: 'Descarga traseira e saída de traseira ao frear na curva',
    simParamOversteer: 'Saída de Traseira',
    simParamOversteerHint: 'Intensidade de rotação quando a traseira perde aderência',
    simParamRecovery: 'Recuperação Gás + Contraesterço',
    simParamRecoveryHint: 'Resposta para estabilizar combinando acelerador e contraesterço',
    simParamBrakeBias: 'Balanço de Freio (Diant / Tras)',
    simParamBrakeBiasHint: 'Distribuição dianteira vs alívio do eixo traseiro',
    simParamSuspension: 'Firmeza da Suspensão',
    simParamSuspensionHint: 'Rigidez contra mergulho na freada e rolagem lateral',
    setupLabel: 'Acerto',
    setupTitle: 'ACERTO DO CARRO',
    setupAeroLabel: 'Carga aerodinâmica',
    setupAeroHint: 'Velocidade final ↔ Aderência em curva e chuva',
    setupGearingLabel: 'Marchas / Final',
    setupGearingHint: 'Retomada ↔ Velocidade máxima',
    setupTiresLabel: 'Pneus',
    setupTiresHint: 'Durabilidade ↔ Agilidade de resposta',
    setupLow: 'Baixa',
    setupBalanced: 'Equilibrado',
    setupHigh: 'Alta',
    setupShort: 'Curta',
    setupLong: 'Longa',
    setupReset: 'Restaurar',
    setupBrakeBalanceLabel: 'Balanço de freio',
    setupBrakeBalanceHint: 'Rotação traseira ↔ Estabilidade dianteira',
    setupBrakeRear: 'Traseiro',
    setupBrakeFront: 'Dianteiro',
    setupFuelLabel: 'Combustível',
    setupFuelHint: 'Ritmo leve ↔ Autonomia',
    setupFuelLight: 'Leve',
    setupFuelStandard: 'Padrão',
    setupFuelHeavy: 'Cheio',
    menuCareer: 'CARREIRA',
    menuChampionship: 'CAMPEONATO',
    menuSimpleRace: 'CORRIDA RÁPIDA',
    menuLan: 'MULTIJOGADOR LAN',
    menuGarage: 'GARAGEM',
    menuSettings: 'AJUSTES',
    pilotLabel: 'PILOTO',
    youDriverName: 'VOCÊ',
    pointsLabel: 'PONTOS',
    circuitsAvailableLabel: '24 CIRCUITOS DISPONÍVEIS',
    carLabel: 'CARRO',
    compoundLabel: 'COMPOSTO',
    raceBtn: 'CORRER',
    careerTitle: 'MODO CARREIRA',
    careerDesc: 'Dispute todas as 24 pistas oficiais pelo título mundial.',
    careerSelectSeat: 'Escolha Equipe e Piloto',
    careerStartBtn: 'INICIAR CARREIRA',
    careerContinueBtn: 'CORRER ETAPA',
    careerResetBtn: 'Reiniciar Carreira',
    careerCompletedTitle: 'TEMPORADA CONCLUÍDA',
    roundLabel: 'ETAPA',
    nextGpLabel: 'PRÓXIMO GRANDE PRÊMIO',
    calendarLabel: 'Calendário',
    standingsDriversLabel: 'Pilotos',
    standingsTeamsLabel: 'Equipes',
    championshipTitle: 'CAMPEONATO',
    championshipFormatLabel: 'Formato do Campeonato',
    champ25Label: '25% (6 corridas)',
    champ50Label: '50% (12 corridas)',
    champ100Label: '100% (24 corridas)',
    champ25Desc: 'Escolha livremente 6 pistas entre as 24 disponíveis',
    champ50Desc: 'Escolha livremente 12 pistas entre as 24 disponíveis',
    champ100Desc: 'Temporada completa com todas as 24 pistas oficiais',
    champSelectTracksLabel: 'Selecionar Pistas',
    champSelectedCount: 'Selecionadas',
    champFillOfficial: 'Ordem Oficial',
    champClearTracks: 'Limpar',
    champStartBtn: 'INICIAR CAMPEONATO',
    champContinueBtn: 'CORRER ETAPA',
    champNewBtn: 'Novo Campeonato',
    champCompletedTitle: 'CAMPEONATO CONCLUÍDO',
    simpleRaceTitle: 'CORRIDA RÁPIDA',
    simpleRaceDesc: 'Escolha qualquer um dos 24 circuitos, voltas, clima e pneu.',
    garageTabTeam: 'Equipe e Piloto',
    garageTabSetup: 'Acerto e Pneus',
    editFullGridBtn: 'Editar Grid Completo (10 Equipes)',
    selectTrackBtn: 'Escolher Circuito',
    nextRoundCta: 'Próxima Etapa',
    winnerLabel: 'Vencedor',
    ptsShort: 'PTS',
    backBtn: 'VOLTAR',
    garageTabGrid: 'Grid (10)',
    qualifyingTitle: 'CLASSIFICAÇÃO',
    qualifyingBadge: 'CLASSIFICAÇÃO · 1 VOLTA RÁPIDA',
    qualifyingSubtitle: 'Uma volta rápida define o grid de largada dos 20 carros',
    qualifyingYourPos: 'POSIÇÃO NO GRID',
    startQualifyingBtn: 'CLASSIFICAÇÃO',
    goToRaceBtn: 'IR PARA A CORRIDA',
    timeTrialBadge: 'TESTE BARCELONA · META',
    trialTitle: 'TESTE DE AVALIAÇÃO F1',
    trialDesc: 'Bata o tempo meta em Barcelona com a pior equipe para receber suas primeiras propostas.',
    trialAssignedCar: 'Carro do Teste',
    trialTargetTimeLabel: 'Tempo Meta',
    trialStartBtn: 'FAZER TESTE',
    trialRetryBtn: 'TENTAR NOVAMENTE',
    trialPassTitle: 'TESTE APROVADO!',
    trialPassDesc: 'Ótima volta! As 2 equipes do fim do grid enviaram propostas de contrato.',
    trialFailTitle: 'META NÃO BATIDA',
    trialFailDesc: 'Você ainda não superou o tempo meta. Ajuste o carro ou tente novamente.',
    trialViewOffersBtn: 'VER PROPOSTAS',
    initialOffersTitle: 'PRIMEIRAS PROPOSTAS DE CONTRATO',
    initialOffersDesc: 'Escolha em qual equipe estrear na temporada de 24 etapas.',
    midSeasonOffersTitle: 'PROPOSTAS DE MEIO DE TEMPORADA',
    endSeasonOffersTitle: 'PROPOSTAS DE FIM DE TEMPORADA',
    offersDesc: 'Sua Avaliação atraiu novas equipes. Renove ou avance para uma equipe mais forte.',
    signContractBtn: 'ASSINAR',
    renewContractBtn: 'RENOVAR',
    renewalBadge: 'RENOVAÇÃO',
    newOfferBadge: 'PROPOSTA',
    driverRatingLabel: 'AVALIAÇÃO',
    seasonLabel: 'TEMP.',
    objectivesTitle: 'OBJETIVOS DA CORRIDA',
    objFinishPosPrefix: 'Chegar em P',
    objBeatTeammate: 'Superar Companheiro',
    objCompletedLabel: 'CUMPRIDO',
    objMissedLabel: 'PERDIDO',
    tierBackmarker: 'Fim do Grid',
    tierMidfield: 'Pelotão Médio',
    tierUpperMidfield: 'Topo do Médio',
    tierTop: 'Equipe de Ponta',
    lastReviewLabel: 'Última Corrida',
    nextSeasonBtn: 'PRÓXIMA TEMPORADA',
    createDriverTitle: 'Crie seu Piloto',
    driverFirstNameLabel: 'Nome',
    driverLastNameLabel: 'Sobrenome',
    driverCodeLabel: 'Sigla (3 letras)',
    driverNumberLabel: 'Número (1-99)',
    customDriverRequiredMsg: 'Preencha nome, sobrenome, sigla de 3 letras e número (1-99).',
    liveTimingTitle: 'TEMPOS AO VIVO',
    flagLabel: 'Bandeira',
    teamFlagLabel: 'Bandeira da Equipe',
    driverFlagLabel: 'Bandeira do Piloto',
    selectCountryTitle: 'Selecionar País / Bandeira',
    searchCountryPlaceholder: 'Buscar país ou código...',
    noCountriesFound: 'Nenhum país encontrado',
    profileTitle: 'PERFIL DO JOGADOR',
    profileDefaultName: 'Jogador',
    playerNameLabel: 'Nome / Apelido',
    playerNamePlaceholder: 'Digite seu nome ou apelido...',
    playerFlagLabel: 'Bandeira',
    statsTitle: 'ESTATÍSTICAS ACUMULADAS',
    statRacesPlayed: 'Corridas Disputadas',
    statWins: 'Vitórias',
    statPodiums: 'Pódios',
    statPoles: 'Pole Positions',
    statTotalPoints: 'Pontos Totais',
    statFastestLaps: 'Voltas Mais Rápidas',
    statChampionshipsWon: 'Campeonatos Vencidos',
    avatarUploadBtn: 'Foto da Galeria',
    avatarRestoreHelmetBtn: 'Restaurar Capacete',
    avatarRecommendedSize: 'Recomendado: 512x512 px · Quadrado 1:1 · JPG ou PNG',
    avatarLoadError: 'Não foi possível carregar a imagem. Use JPG ou PNG.',
    helmetColorLabel: 'Cor do Capacete',
    podiumTitle: 'CERIMÔNIA DE PÓDIO',
    podiumYourResult: 'SUA POSIÇÃO',
    podiumContinueBtn: 'VER RESULTADOS',
    podiumWinnerLabel: 'VENCEDOR',
    statsTabTotal: 'TOTAL',
    clearStatsBtn: 'Limpar Estatísticas',
    clearStatsConfirmTitle: 'Limpar Estatísticas?',
    clearStatsConfirmDesc:
      'Escolha se deseja zerar apenas o modo atual ou todas as estatísticas. Seu nome, bandeira e foto permanecerão intactos.',
    clearStatsCurrentModeBtn: 'Zerar Modo Atual',
    clearStatsAllModesBtn: 'Zerar Todas',
    cancelBtn: 'Cancelar',
    carPaintLabel: 'Pintura do Carro',
    primaryColorLabel: 'Carroceria',
    secondaryColorLabel: 'Asas e Faixas',
    accentColorLabel: 'Detalhes',
    resetPaintBtn: 'Restaurar',
    careerHubTab: 'Progresso',
    reputationLabel: 'REPUTAÇÃO',
    reputationTiers: {
      rookie: 'Estreante',
      challenger: 'Desafiante',
      contender: 'Candidato',
      factory_ace: 'Piloto Oficial',
      legend: 'Lenda GP',
    },
    mentorLabel: 'MENTOR DE PILOTAGEM',
    mentorRole: 'Coach de Pista',
    mentorTrialTip:
      'Freie reto antes da curva 1, contorne o ápice da curva 3 com suavidade e acelere progressivo na chicane final.',
    mentorTopicLabels: {
      braking: 'Frenagens',
      tires: 'Pneus',
      corners: 'Curvas',
      pace: 'Ritmo',
    },
    mentorTrackBriefs: {
      street_precision:
        'Muros próximos exigem frenagens suaves sem travar e saídas limpas para as retas principais.',
      high_speed_braking:
        'Frenagens fortes após retas longas: freie firme em linha reta e alargue suavemente ao entrar no ápice.',
      aero_sweepers:
        'Curvas rápidas de alta carga: esterce com fluidez para poupar os pneus dianteiros até o fim.',
      traction_technical:
        'Trecho técnico de tração: tenha paciência no acelerador ao sair de grampos lentos para evitar destracionar.',
    },
    mentorWetAddendum:
      'Pista molhada: antecipe a frenagem em 15%, evite zebras lisas e dosifique o acelerador.',
    mentorTopicTips: {
      braking:
        'Aplique pressão máxima com o volante reto e solte o freio gradualmente ao apontar para o ápice.',
      tires:
        'Evite patinar em marchas baixas; entradas suaves preservam até 20% mais vida útil dos pneus.',
      corners:
        'Em curvas ligadas, sacrifique levemente a primeira entrada para garantir máxima saída na reta.',
      pace:
        'Estabilize o ritmo nas 2 primeiras voltas e use o vácuo/DRS nas retas para ultrapassar limpo.',
    },
    mentorReactions: {
      podium_masterclass:
        'Corrida brilhante! Frenagens certeiras e ritmo firme até o pódio. O paddock inteiro está de olho em você.',
      points_breakthrough:
        'Ótima pontuação! Boa leitura de curva e saídas limpas viraram pontos reais no campeonato.',
      charge_through_pack:
        'Grande corrida de recuperação no pelotão. Mantenha essa paciência nas frenagens.',
      tire_whisperer:
        'Gestão exemplar de pneus. Direção suave e tração controlada mantiveram aderência até a bandeirada.',
      clean_precision:
        'Pilotagem limpa dentro dos limites da pista—ritmo sólido para superar seu companheiro.',
      offtrack_warning:
        'Bom ritmo, mas muitas saídas de pista custaram tempo. Antecipe um pouco a frenagem antes do ápice.',
      high_tire_wear:
        'Desgaste alto nos pneus. Alivie o esterço nas curvas longas e dose o pé na saída.',
      missed_targets:
        'Etapa difícil; reajuste as referências de frenagem na volta 1 e proteja a saída de curva.',
      solid_progress:
        'Bom trabalho. Continue refinando a soltura do freio e as saídas limpas para ganhar posições.',
    },
    managerLabel: 'EMPRESÁRIO / MANAGER',
    managerRole: 'Contratos e Reputação',
    managerSeatStatusLabel: 'Situação da Vaga',
    managerSeatStatuses: {
      secured: 'Garantida',
      solid: 'No Alvo',
      at_risk: 'Sob Análise',
    },
    managerNextReviewLabel: 'Próxima Janela de Contrato',
    managerSeasonGoalLabel: 'Meta da Temporada',
    managerGoalPointsText: 'Pontos',
    managerGoalStandingText: 'Top Tabela',
    managerGoalMateText: 'Superar Colega',
    managerOfferReasons: {
      team_renewal: 'Renovação garantida pela confiança da equipe',
      rookie_seat: 'Contrato de estreia após o teste de Barcelona',
      rating_upgrade: 'Oferta conquistada por Rating e Reputação',
      sponsor_backing: 'Vaga prioritária negociada com apoio de Patrocinadores',
    },
    managerTrialNote:
      'Bata o tempo de referência em Barcelona e trarei duas propostas de estreia mais seu primeiro patrocinador.',
    managerActiveNote:
      'Bons resultados, pilotagem limpa e metas de patrocinadores elevam sua Reputação e abrem portas em equipes de ponta.',
    sponsorsLabel: 'PATROCINADORES',
    sponsorsActiveCount: 'Ativos',
    sponsorSignBtn: 'Ativar',
    sponsorActiveBadge: 'ATIVO',
    sponsorLockedPrefix: 'Requer',
    sponsorCompletedTimes: 'Concluído',
    sponsorGoals: {
      clean_finish: 'Completar 2 corridas limpas (máx. 3 saídas de pista)',
      tire_care: 'Terminar cuidando dos pneus (≤68% desgaste)',
      gain_positions: 'Ganhar +3 posições do grid (ou vencer da 1ª fila)',
      score_points: 'Pontuar no Top 10 em 2 corridas',
      podium_finish: 'Conquistar um Pódio (P1–P3)',
      win_or_fastest_lap: 'Vencer a corrida (P1) ou fazer Volta Rápida',
    },
    sponsorRewardPrefix: 'Bônus',
    sponsorUnlocks: {
      pro_helmets: 'Libera Capacetes Pro',
      second_sponsor_slot: 'Libera 2º Espaço de Sponsor',
      manager_fast_track: 'Libera Contratos Prioritários',
      prestige_crest: 'Libera Brasão Ouro (+20% REP)',
    },
    proHelmetUnlockedNote: 'Capacetes Pro desbloqueados',
    rdTabLabel: 'P&D',
    rdTitle: 'DESENVOLVIMENTO E P&D',
    rdEngineerLabel: 'CHEFE DE P&D',
    rdEngineerRole: 'Engenheira-Chefe de Aerodinâmica e Desenvolvimento',
    rdBudgetLabel: 'Orçamento P&D',
    rdRemainingLabel: 'Disponível',
    rdPackagesLabel: 'Pacotes',
    rdSpecLabel: 'Especificação',
    rdInDevelopmentLabel: 'Próximo pacote no túnel de vento',
    rdProgramCompleteLabel: 'Ciclo de desenvolvimento da temporada concluído',
    rdInstallBtn: 'Instalar',
    rdPassBtn: 'Adiar',
    rdInstalledBadge: 'INSTALADO',
    rdAvailableBadge: 'DISPONÍVEL',
    rdSkippedBadge: 'ADIADO',
    rdInsufficientBudget: 'Sem orçamento',
    rdNoPackagesYet: 'A fábrica está finalizando o primeiro pacote de desenvolvimento.',
    rdRoundTag: 'R',
    rdCategoryNames: {
      front_wing: 'Asa dianteira',
      floor: 'Assoalho',
      diffuser: 'Difusor',
      cooling: 'Refrigeração',
      suspension: 'Suspensão',
      brakes: 'Freios',
      gearbox: 'Câmbio',
      bodywork: 'Carenagem',
    },
    rdArrivalNotes: {
      front_wing: [
        'Novos endplates e flaps chegaram do CFD para limpar o fluxo frontal e dar mais estabilidade em ar sujo.',
        'Geometria revisada do plano principal pronta para refinar o equilíbrio de fluxo em trocas rápidas de direção.',
      ],
      floor: [
        'Atualização nas aletas do assoalho aprovada no túnel de vento para estabilizar o fluxo sobre zebras e ondulações.',
        'Novo perfil lateral do assoalho pronto para manter a plataforma aerodinâmica previsível.',
      ],
      diffuser: [
        'Aletas do difusor reprojetadas para organizar a saída de ar e suavizar a esteira traseira.',
        'Novos ângulos de rampa liberados pela aerodinâmica para melhorar a consistência ao seguir de perto.',
      ],
      cooling: [
        'Novas aberturas de radiador fabricadas para ampliar a margem térmica em corridas quentes e no tráfego.',
        'Dutos laterais revisados para equilibrar a temperatura do motor e garantir confiabilidade.',
      ],
      suspension: [
        'Carenagens dos braços revisadas para melhorar o retorno do chassi em mudanças bruscas.',
        'Conjunto pushrod atualizado após controle de qualidade para maior consistência em asfalto irregular.',
      ],
      brakes: [
        'Novas aletas de carbono nos dutos de freio para estabilizar a temperatura dos discos.',
        'Entrada de ar das pinças redesenhada para um desgaste térmico mais previsível.',
      ],
      gearbox: [
        'Carcaça de carbono e suporte do atuador atualizados para reforçar a confiabilidade traseira.',
        'Novo escudo térmico do diferencial pronto para melhorar a durabilidade em provas longas.',
      ],
      bodywork: [
        'Cobertura do motor mais estreita para direcionar o fluxo de forma mais limpa à asa traseira.',
        'Barbatana e saída superior aprovadas para otimizar o descolamento de ar em alta velocidade.',
      ],
    },
    rdApprovedNotes: {
      front_wing: 'Pacote montado e verificado na garagem. Fixações e alinhamento conferidos.',
      floor: 'Novo assoalho instalado e conferido na plataforma de altura. Tudo pronto para a pista.',
      diffuser: 'Difusor traseiro montado e inspecionado. Canais de fluxo selados.',
      cooling: 'Carenagem de refrigeração instalada. Testes térmicos concluídos com sucesso.',
      suspension: 'Hardware de suspensão instalado e alinhado para as verificações iniciais.',
      brakes: 'Dutos de freio instalados em ambos os lados. Sensores verificados.',
      gearbox: 'Atualização de câmbio instalada e pressão hidráulica aprovada.',
      bodywork: 'Painéis ajustados e vedados. Pronto para a pista.',
    },
    rdSeasonStartMsg: 'Bem-vindo ao programa da fábrica. O orçamento define quantos pacotes podemos aprovar nesta temporada; cada atualização chega quando o túnel de vento valida.',
    rdSkippedMsg: 'Entendido, guardamos este pacote para preservar o orçamento.',
    rdNarrativeNote: 'Apenas gestão e imersão narrativa (sem impacto na física ou tempos).',
    careerHistoryTitle: 'Histórico de temporadas',
    careerHistoryEmpty: 'Conclua sua primeira temporada para registrar o histórico.',
    careerHistorySeasonPrefix: 'T',
    careerHistoryWinsLabel: 'V',
    careerHistoryPodiumsLabel: 'POD',
    careerHistoryUpgradesLabel: 'P&D',
  },
  it: {
    appTitle: 'FORMULA GP',
    garageTitle: 'GARAGE SCUDERIE',
    startRace: 'CORRI',
    lapsLabel: 'GIRI',
    lapsShort: 'G',
    editTeams: 'SCUDERIE E PILOTI',
    settings: 'IMPOSTAZIONI',
    teamManagerTitle: 'MODIFICA SCUDERIE E PILOTI',
    teamNameLabel: 'Nome Scuderia',
    driver1Label: 'Pilota 1',
    driver2Label: 'Pilota 2',
    codeLabel: 'Sigla',
    numberLabel: 'N.',
    resetDefaults: 'Ripristina Predefiniti',
    autoSaved: 'Modifiche salvate automaticamente',
    close: 'Fatto',
    driverSelectLabel: 'Alla guida',
    circuitName: 'INTERLAGOS',
    circuitSubtitle: 'San Paolo, Brasile · 4.309 km · 15 Curve',
    loadingLabel: 'CARICAMENTO',
    grandPrix: 'GRAN PREMIO DI SAN PAOLO',
    circuitSelectorLabel: 'Circuito',
    circuitModalTitle: 'SELEZIONA CIRCUITO',
    circuits: {
      austria: {
        name: 'SPIELBERG',
        country: 'Austria',
        subtitle: 'Spielberg, Austria · 4.318 km · 10 Curve',
        grandPrix: "GRAN PREMIO D'AUSTRIA",
        direction: 'Senso orario',
        pitLaneSide: 'Box a destra',
        stats: '4.318 km · 10 Curve · 3 DRS',
      },
      interlagos: {
        name: 'INTERLAGOS',
        country: 'Brasile',
        subtitle: 'San Paolo, Brasile · 4.309 km · 15 Curve',
        grandPrix: 'GRAN PREMIO DI SAN PAOLO',
        direction: 'Senso antiorario',
        pitLaneSide: 'Box a sinistra',
        stats: '4.309 km · 15 Curve · 2 DRS',
      },
      hungaroring: {
        name: 'BUDAPEST',
        country: 'Ungheria',
        subtitle: 'Mogyoród, Ungheria · 4.381 km · 14 Curve',
        grandPrix: "GRAN PREMIO D'UNGHERIA",
        direction: 'Senso orario',
        pitLaneSide: 'Box a destra',
        stats: '4.381 km · 14 Curve · 2 DRS',
      },
      spa: {
        name: 'SPA-FRANCORCHAMPS',
        country: 'Belgio',
        subtitle: 'Stavelot, Belgio · 7.004 km · 19 Curve',
        grandPrix: 'GRAN PREMIO DEL BELGIO',
        direction: 'Senso orario',
        pitLaneSide: 'Box a destra',
        stats: '7.004 km · 19 Curve · 2 DRS',
      },
      monaco: {
        name: 'MÓNACO',
        country: 'Monaco',
        subtitle: 'Monte Carlo · 3.337 km · 18 Curve',
        grandPrix: 'GRAN PREMIO DI MONACO',
        direction: 'Senso orario',
        pitLaneSide: 'Box a destra',
        stats: '3.337 km · 18 Curve · 1 DRS',
      },
      austin: {
        name: 'AUSTIN (COTA)',
        country: 'USA',
        subtitle: 'Austin, Texas · 5.513 km · 20 Curve',
        grandPrix: 'GRAN PREMIO DEGLI STATI UNITI',
        direction: 'Senso antiorario',
        pitLaneSide: 'Box a sinistra',
        stats: '5.513 km · 20 Curve · 2 DRS',
      },
      monza: {
        name: 'MONZA',
        country: 'Italia',
        subtitle: 'Monza, Italia · 5.793 km · 11 Curve',
        grandPrix: "GRAN PREMIO D'ITALIA",
        direction: 'Senso orario',
        pitLaneSide: 'Box a destra',
        stats: '5.793 km · 11 Curve · 2 DRS',
      },
      suzuka: {
        name: 'SUZUKA',
        country: 'Giappone',
        subtitle: 'Suzuka, Giappone · 5.807 km · 18 Curve',
        grandPrix: 'GRAN PREMIO DEL GIAPPONE',
        direction: 'Circuito a 8 · Orario',
        pitLaneSide: 'Box a destra',
        stats: '5.807 km · 18 Curve · 2 DRS',
      },
      silverstone: {
        name: 'SILVERSTONE',
        country: 'Gran Bretagna',
        subtitle: 'Towcester, Regno Unito · 5.891 km · 18 Curve',
        grandPrix: 'GRAN PREMIO DI GRAN BRETAGNA',
        direction: 'Senso orario',
        pitLaneSide: 'Box a destra',
        stats: '5.891 km · 18 Curve · 2 DRS',
      },
      mexico: {
        name: 'CITTÀ DEL MESSICO',
        country: 'Messico',
        subtitle: 'Città del Messico · 4.304 km · 17 Curve',
        grandPrix: 'GRAN PREMIO DEL MESSICO',
        direction: 'Senso orario',
        pitLaneSide: 'Box a destra',
        stats: '4.304 km · 17 Curve · 2 DRS',
      },
      shanghai: {
        name: 'SHANGHAI',
        country: 'Cina',
        subtitle: 'Shanghai, Cina · 5.451 km · 16 Curve',
        grandPrix: 'GRAN PREMIO DI CINA',
        direction: 'Senso orario',
        pitLaneSide: 'Box a destra',
        stats: '5.451 km · 16 Curve · 2 DRS',
      },
      melbourne: {
        name: 'MELBOURNE',
        country: 'Australia',
        subtitle: 'Albert Park · 5.278 km · 14 Curve',
        grandPrix: 'GRAN PREMIO D\'AUSTRALIA',
        direction: 'Senso orario',
        pitLaneSide: 'Box a destra',
        stats: '5.278 km · 14 Curve · 2 DRS',
      },
      bahrain: {
        name: 'SAKHIR',
        country: 'Bahrein',
        subtitle: 'Sakhir · 5.412 km · 15 Curve',
        grandPrix: 'GRAN PREMIO DEL BAHREIN',
        direction: 'Senso orario',
        pitLaneSide: 'Box a destra',
        stats: '5.412 km · 15 Curve · 3 DRS',
      },
      barcelona: {
        name: 'BARCELLONA',
        country: 'Spagna',
        subtitle: 'Montmeló · 4.657 km · 14 Curve',
        grandPrix: 'GRAN PREMIO DI SPAGNA',
        direction: 'Senso orario',
        pitLaneSide: 'Box a destra',
        stats: '4.657 km · 14 Curve · 2 DRS',
      },
      baku: {
        name: 'BAKU',
        country: 'Azerbaigian',
        subtitle: 'Baku · 6.003 km · 20 Curve',
        grandPrix: "GRAN PREMIO DELL'AZERBAIGIAN",
        direction: 'Senso antiorario',
        pitLaneSide: 'Box a sinistra',
        stats: '6.003 km · 20 Curve · 2 DRS',
      },
      canada: {
        name: 'MONTREAL',
        country: 'Canada',
        subtitle: 'Montréal · 4.361 km · 14 Curve',
        grandPrix: 'GRAN PREMIO DEL CANADA',
        direction: 'Senso orario',
        pitLaneSide: 'Box a sinistra',
        stats: '4.361 km · 14 Curve · 2 DRS',
      },
      zandvoort: {
        name: 'ZANDVOORT',
        country: 'Paesi Bassi',
        subtitle: 'Zandvoort · 4.259 km · 14 Curve',
        grandPrix: 'GRAN PREMIO D\'OLANDA',
        direction: 'Senso orario',
        pitLaneSide: 'Box a destra',
        stats: '4.259 km · 14 Curve · 2 DRS',
      },
      singapore: {
        name: 'MARINA BAY',
        country: 'Singapore',
        subtitle: 'Marina Bay · 4.940 km · 19 Curve',
        grandPrix: 'GRAN PREMIO DI SINGAPORE',
        direction: 'Senso antiorario',
        pitLaneSide: 'Box a sinistra',
        stats: '4.940 km · 19 Curve · 3 DRS',
      },
      sepang: {
        name: 'SEPANG',
        country: 'Malesia',
        subtitle: 'Sepang · 5.543 km · 15 Curve',
        grandPrix: 'GRAN PREMIO DELLA MALESIA',
        direction: 'Senso orario',
        pitLaneSide: 'Box a destra',
        stats: '5.543 km · 15 Curve · 2 DRS',
      },
      hockenheim: {
        name: 'HOCKENHEIM',
        country: 'Germania',
        subtitle: 'Hockenheim · 4.574 km · 17 Curve',
        grandPrix: 'GRAN PREMIO DI GERMANIA',
        direction: 'Senso orario',
        pitLaneSide: 'Box a destra',
        stats: '4.574 km · 17 Curve · 2 DRS',
      },
      paulRicard: {
        name: 'LE CASTELLET',
        country: 'Francia',
        subtitle: 'Le Castellet · 5.842 km · 15 Curve',
        grandPrix: 'GRAN PREMIO DI FRANCIA',
        direction: 'Senso orario',
        pitLaneSide: 'Box a destra',
        stats: '5.842 km · 15 Curve · 2 DRS',
      },
      portimao: {
        name: 'PORTIMÃO',
        country: 'Portogallo',
        subtitle: 'Algarve · 4.653 km · 15 Curve',
        grandPrix: 'GRAN PREMIO DEL PORTOGALLO',
        direction: 'Senso orario',
        pitLaneSide: 'Box a destra',
        stats: '4.653 km · 15 Curve · 2 DRS',
      },
      istanbul: {
        name: 'ISTANBUL PARK',
        country: 'Turchia',
        subtitle: 'Istanbul · 5.338 km · 14 Curve',
        grandPrix: 'GRAN PREMIO DI TURCHIA',
        direction: 'Senso antiorario',
        pitLaneSide: 'Box a sinistra',
        stats: '5.338 km · 14 Curve · 2 DRS',
      },
      abuDhabi: {
        name: 'ABU DHABI',
        country: 'Emirati Arabi Uniti',
        subtitle: 'Yas Marina · 5.281 km · 16 Curve',
        grandPrix: 'GRAN PREMIO DI ABU DHABI',
        direction: 'Senso antiorario',
        pitLaneSide: 'Box a destra',
        stats: '5.281 km · 16 Curve · 2 DRS',
      },
    },
    launchTip: 'ATTENDI LO SPEGNIMENTO DEI SEMAFORI E ACCELERA PER UNA PARTENZA RAZZO!',
    trackReadyLabel: 'PISTA PRONTA',
    currentLap: 'ATTUALE',
    bestLap: 'MIGLIORE',
    drsOff: 'DRS OFF',
    drsReady: 'DRS PRONTO',
    drsOpen: 'DRS APERTO',
    youLabel: 'TU',
    leaderLabel: 'LEADER',
    winnerBannerLabel: 'VINCITORE',
    paused: 'GARA IN PAUSA',
    resume: 'Riprendi',
    restartRace: 'Ricomincia Gara',
    backToGarage: 'Torna al Garage',
    steeringMode: 'Tipo di Sterzo',
    steeringArrows: 'Frecce',
    steeringWheel: 'Volante',
    steeringTilt: 'Inclinazione',
    tiltSensitivity: 'Sensibilità Giroscopio',
    enableTiltSensor: 'Calibra / Attiva Sensore',
    tiltActive: 'Sensore Attivo',
    cameraMode: 'Visuale',
    cameraTcam: 'T-Cam',
    cameraCockpit: 'Abitacolo',
    cameraChase: 'Posteriore',
    cameraMotionLabel: 'Movimento Visuale',
    tcamAdjustBtn: 'Regola T-Cam',
    tcamAdjustTitle: 'POSIZIONE T-CAM',
    tcamHeightLabel: 'Altezza',
    tcamDepthLabel: 'Distanza / Profondità',
    tcamPitchLabel: 'Inclinazione (Pitch)',
    tcamResetDefault: 'Ripristina Predefinita',
    tcamDoneBtn: 'Fatto',
    photoModeBtn: 'Modalità Foto',
    photoModeLanDisabled: 'Non disponibile in gara LAN',
    photoModeRotate: 'Ruota',
    photoModePan: 'Sposta',
    photoModeHeight: 'Altezza',
    photoModeTilt: 'Inclinazione',
    photoModeHideUi: 'Nascondi',
    photoModeShowUi: 'Mostra',
    photoModeCapture: 'Scatta',
    photoModeSaved: 'Salvata',
    photoModeReset: 'Reset',
    photoModeBack: 'Indietro',
    continueRace: 'INIZIA GARA',
    languageLabel: 'Lingua',
    soundLabel: 'Audio Motore',
    musicVolumeLabel: 'Volume Musica',
    mutedLabel: 'Disattivato',
    racingLineLabel: 'Traiettoria Ideale',
    aiLabelsLabel: 'Etichette piloti IA',
    graphicsTitle: 'Grafica',
    graphicsPresetLow: 'Basso',
    graphicsPresetMedium: 'Medio',
    graphicsPresetHigh: 'Alto',
    graphicsResLabel: 'Risoluzione',
    graphicsResLow: 'Bassa',
    graphicsResNormal: 'Normale',
    graphicsResHigh: 'Alta',
    graphicsShadowsLabel: 'Ombre',
    graphicsFpsLabel: 'Limite FPS',
    haloLabel: 'Halo Abitacolo',
    haloActiveHint: 'Halo Attivo',
    haloClassicHint: 'F1 Classica (Abitacolo Aperto)',
    on: 'SÌ',
    off: 'NO',
    perfectLaunch: 'PARTENZA PERFETTA!',
    goodLaunch: 'OTTIMO SCATTO!',
    jumpStart: 'PATTINAMENTO',
    raceFinished: 'BANDIERA A SCACCHI',
    finalStandings: 'CLASSIFICA FINALE',
    posHeader: 'POS',
    driverHeader: 'PILOTA',
    teamHeader: 'SCUDERIA',
    gapHeader: 'TEMPO / DIST',
    bestLapHeader: 'GIRO VELOCE',
    raceAgain: 'Corri Ancora',
    rotateHint: 'Ottimizzato per schermo orizzontale',
    offTrackWarning: 'FUORI PISTA',
    kphLabel: 'KM/H',
    rpmLabel: 'RPM',
    tireCompoundLabel: 'Pneumatici',
    tireSoft: 'Morbida',
    tireMedium: 'Media',
    tireHard: 'Dura',
    tireIntermediate: 'Intermedia',
    tireWet: 'Bagnata',
    tireGripLabel: 'Grip',
    tireDurabilityLabel: 'Durata',
    pitLimiter: 'LIMITATORE PIT',
    pitBoxPrompt: 'FERMATI AL TUO BOX',
    pitServicing: 'PIT STOP',
    pitSelectTire: 'SCEGLI GOMME',
    pitExitGo: 'PIT OK · VAI!',
    formationBadge: 'GIRO DI FORMAZIONE',
    formationSkip: 'SALTA',
    formationSpeedLimit: 'LIMITE',
    formationOverspeed: 'RALLENTA',
    formationGridPrompt: 'FERMATI IN PIAZZOLA',
    formationInBox: 'IN PIAZZOLA · PRONTO',
    formationWarmup: 'TEMP. GOMME',
    drsModeLabel: 'Attivazione DRS',
    drsAuto: 'Automatico',
    drsManual: 'Manuale',
    pitStopModeLabel: 'Modalità Pit Stop',
    pitModeManual: 'Manuale',
    pitModeAuto: 'Automatico',
    pitConfirmTire: 'CONFERMA',
    pitTapGreenHint: 'TOCCA LA GOMMA VERDE',
    pitFastBonus: 'PIT RAPIDO!',
    pitRecordBonus: 'PIT RECORD!',
    pitDoneLabel: 'FATTO',
    settingsTabGraphics: 'Grafica',
    settingsTabControls: 'Controlli',
    settingsTabGameplay: 'Box / Gioco',
    settingsTabAudio: 'Audio',
    settingsTabGeneral: 'Generale',
    settingsResetDefaults: 'Ripristina valori',
    settingsResetConfirm: 'Confermare?',
    settingsResetDone: 'Valori ripristinati',
    settingsVersionLabel: 'Versione',
    pitModeAutoHint: 'Sosta automatica da 2.4s',
    pitModeManualHint: 'Minigioco touch con 4 gomme',
    audioSfxHint: 'Gestisce motore, clic e pistola pneumatica',
    rearViewLabel: 'Retrovisore',
    weatherModeLabel: 'Meteo',
    weatherDry: 'Asciutto',
    weatherRain: 'Pioggia',
    weatherDynamic: 'Dinamico',
    trackDry: 'ASCIUTTO',
    trackDamp: 'UMIDO',
    trackWet: 'BAGNATO',
    startingTireLabel: 'Gomma iniziale',
    initialTrackDry: 'Pista Asciutta',
    initialTrackDamp: 'Pista Umida',
    initialTrackWet: 'Pioggia · Pista Bagnata',
    aiDifficultyLabel: 'Difficoltà IA',
    aiDifficultyEasy: 'Facile',
    aiDifficultyMedium: 'Medio',
    aiDifficultyHard: 'Difficile',
    drivingModeLabel: 'Stile di Guida',
    drivingModeArcade: 'ARCADE',
    drivingModeSimulator: 'SIMULATORE',
    drivingModeArcadeHint: 'Grip accessibile e stabilità assistita',
    drivingModeSimulatorHint: 'Trasferimento di carico, frenata e trazione reali',
    simTuneBtn: 'Regola parametri',
    simPhysicsTitle: 'Parametri Simulatore',
    simPhysicsSubtitle: 'Regolazione diretta per la modalità Simulatore con valori esatti',
    simResetDefaults: 'Ripristina predefiniti',
    simParamMass: 'Peso / Massa',
    simParamMassHint: 'Inerzia, peso in frenata e stabilità della monoposto',
    simParamCom: 'Centro di Massa (Anteriore)',
    simParamComHint: 'Bilanciamento anteriore tra inserimento e tenuta posteriore',
    simParamDownforce: 'Aerodinamica / Downforce',
    simParamDownforceHint: 'Carico verticale proporzionale alla velocità sull’asfalto',
    simParamRearGrip: 'Grip Laterale Posteriore',
    simParamRearGripHint: 'Tenuta del retrotreno nei curvoni medi e veloci',
    simParamRearTraction: 'Trazione Posteriore in Accelerazione',
    simParamRearTractionHint: 'Mordente posteriore accelerando con molto angolo di sterzo',
    simParamBrakeTransfer: 'Trasferimento di Carico in Frenata',
    simParamBrakeTransferHint: 'Alleggerimento posteriore e sovrasterzo frenando in curva',
    simParamOversteer: 'Sovrasterzo',
    simParamOversteerHint: 'Forza di rotazione alla perdita di aderenza posteriore',
    simParamRecovery: 'Recupero Gas + Controsterzo',
    simParamRecoveryHint: 'Reattività nel riprendere la vettura con gas e controsterzo',
    simParamBrakeBias: 'Ripartizione Frenata (Ant / Post)',
    simParamBrakeBiasHint: 'Quota frenante anteriore vs tendenza al sovrasterzo',
    simParamSuspension: 'Rigidità Sospensioni',
    simParamSuspensionHint: 'Controllo beccheggio, rollio e risposta del telaio',
    setupLabel: 'Assetto',
    setupTitle: 'ASSETTO VETTURA',
    setupAeroLabel: 'Carico aerodinamico',
    setupAeroHint: 'Velocità di punta ↔ Grip in curva e pioggia',
    setupGearingLabel: 'Rapporti / Punta',
    setupGearingHint: 'Accelerazione ↔ Velocità massima',
    setupTiresLabel: 'Pneumatici',
    setupTiresHint: 'Durata ↔ Agilità di risposta',
    setupLow: 'Basso',
    setupBalanced: 'Bilanciato',
    setupHigh: 'Alto',
    setupShort: 'Corto',
    setupLong: 'Lungo',
    setupReset: 'Ripristina',
    setupBrakeBalanceLabel: 'Bilanciamento freni',
    setupBrakeBalanceHint: 'Rotazione posteriore ↔ Stabilità anteriore',
    setupBrakeRear: 'Posteriore',
    setupBrakeFront: 'Anteriore',
    setupFuelLabel: 'Carburante',
    setupFuelHint: 'Passo veloce ↔ Autonomia',
    setupFuelLight: 'Leggero',
    setupFuelStandard: 'Standard',
    setupFuelHeavy: 'Pieno',
    menuCareer: 'CARRIERA',
    menuChampionship: 'CAMPIONATO',
    menuSimpleRace: 'GARA SINGOLA',
    menuLan: 'MULTIGIOCATORE LAN',
    menuGarage: 'GARAGE',
    menuSettings: 'IMPOSTAZIONI',
    pilotLabel: 'PILOTA',
    youDriverName: 'TU',
    pointsLabel: 'PUNTI',
    circuitsAvailableLabel: '24 CIRCUITI DISPONIBILI',
    carLabel: 'MONOPOSTO',
    compoundLabel: 'MESCOLA',
    raceBtn: 'CORRI',
    careerTitle: 'MODALITÀ CARRIERA',
    careerDesc: 'Gareggia su tutti i 24 circuiti ufficiali per il titolo mondiale.',
    careerSelectSeat: 'Scegli Scuderia e Pilota',
    careerStartBtn: 'INIZIA CARRIERA',
    careerContinueBtn: 'CORRI ROUND',
    careerResetBtn: 'Riavvia Carriera',
    careerCompletedTitle: 'STAGIONE COMPLETATA',
    roundLabel: 'ROUND',
    nextGpLabel: 'PROSSIMO GRAN PREMIO',
    calendarLabel: 'Calendario',
    standingsDriversLabel: 'Piloti',
    standingsTeamsLabel: 'Costruttori',
    championshipTitle: 'CAMPIONATO',
    championshipFormatLabel: 'Durata Stagione',
    champ25Label: '25% (6 gare)',
    champ50Label: '50% (12 gare)',
    champ100Label: '100% (24 gare)',
    champ25Desc: 'Scegli liberamente 6 piste tra le 24 disponibili',
    champ50Desc: 'Scegli liberamente 12 piste tra le 24 disponibili',
    champ100Desc: 'Stagione completa con tutte le 24 piste ufficiali',
    champSelectTracksLabel: 'Seleziona Circuiti',
    champSelectedCount: 'Selezionati',
    champFillOfficial: 'Ordine Ufficiale',
    champClearTracks: 'Svuota',
    champStartBtn: 'INIZIA CAMPIONATO',
    champContinueBtn: 'CORRI ROUND',
    champNewBtn: 'Nuovo Campionato',
    champCompletedTitle: 'CAMPIONATO COMPLETATO',
    simpleRaceTitle: 'GARA SINGOLA',
    simpleRaceDesc: 'Scegli uno qualsiasi dei 24 circuiti, giri, meteo e gomma.',
    garageTabTeam: 'Scuderia e Pilota',
    garageTabSetup: 'Assetto e Gomme',
    editFullGridBtn: 'Modifica Griglia Completa (10 Team)',
    selectTrackBtn: 'Scegli Circuito',
    nextRoundCta: 'Prossimo Round',
    winnerLabel: 'Vincitore',
    ptsShort: 'PTI',
    backBtn: 'INDIETRO',
    garageTabGrid: 'Griglia (10)',
    qualifyingTitle: 'QUALIFICHE',
    qualifyingBadge: 'QUALIFICHE · 1 GIRO LANCIATO',
    qualifyingSubtitle: 'Un giro veloce stabilisce la griglia di partenza delle 20 vetture',
    qualifyingYourPos: 'POSIZIONE IN GRIGLIA',
    startQualifyingBtn: 'QUALIFICHE',
    goToRaceBtn: 'VAI ALLA GARA',
    timeTrialBadge: 'TEST BARCELLONA · OBIETTIVO',
    trialTitle: 'TEST DI AMMISSIONE F1',
    trialDesc: 'Batti il tempo obiettivo a Barcellona con la vettura più lenta per ottenere un sedile.',
    trialAssignedCar: 'Vettura Test',
    trialTargetTimeLabel: 'Tempo Obiettivo',
    trialStartBtn: 'AVVIA TEST',
    trialRetryBtn: 'RIPROVA TEST',
    trialPassTitle: 'TEST SUPERATO!',
    trialPassDesc: 'Gran giro! I due team di fondo griglia ti hanno inviato un contratto da rookie.',
    trialFailTitle: 'TEMPO NON RAGGIUNTO',
    trialFailDesc: 'Non hai ancora battuto il tempo obiettivo. Regola l’assetto e riprova.',
    trialViewOffersBtn: 'VEDI OFFERTE',
    initialOffersTitle: 'PRIME OFFERTE CONTRATTUALI',
    initialOffersDesc: 'Scegli il tuo team per iniziare la stagione completa da 24 gare.',
    midSeasonOffersTitle: 'OFFERTE DI METÀ STAGIONE',
    endSeasonOffersTitle: 'OFFERTE DI FINE STAGIONE',
    offersDesc: 'La tua Valutazione Pilota ha attirato nuovi team. Rinnova o cambia scuderia.',
    signContractBtn: 'FIRMA',
    renewContractBtn: 'RINNOVA',
    renewalBadge: 'RINNOVO',
    newOfferBadge: 'OFFERTA',
    driverRatingLabel: 'VALUTAZIONE',
    seasonLabel: 'STAG.',
    objectivesTitle: 'OBIETTIVI DI GARA',
    objFinishPosPrefix: 'Arriva P',
    objBeatTeammate: 'Batti il Compagno',
    objCompletedLabel: 'CENTRATO',
    objMissedLabel: 'MANCATO',
    tierBackmarker: 'Fondo Griglia',
    tierMidfield: 'Centrogruppo',
    tierUpperMidfield: 'Alta Classifica',
    tierTop: 'Top Team',
    lastReviewLabel: 'Ultima Gara',
    nextSeasonBtn: 'PROSSIMA STAGIONE',
    createDriverTitle: 'Crea il tuo Pilota',
    driverFirstNameLabel: 'Nome',
    driverLastNameLabel: 'Cognome',
    driverCodeLabel: 'Sigla (3 lettere)',
    driverNumberLabel: 'Numero (1-99)',
    customDriverRequiredMsg: 'Inserisci nome, cognome, sigla di 3 lettere e numero (1-99).',
    liveTimingTitle: 'TEMPI IN DIRETTA',
    flagLabel: 'Bandiera',
    teamFlagLabel: 'Bandiera Team',
    driverFlagLabel: 'Bandiera Pilota',
    selectCountryTitle: 'Seleziona Paese / Bandiera',
    searchCountryPlaceholder: 'Cerca paese o codice...',
    noCountriesFound: 'Nessun paese trovato',
    profileTitle: 'PROFILO GIOCATORE',
    profileDefaultName: 'Giocatore',
    playerNameLabel: 'Nome / Soprannome',
    playerNamePlaceholder: 'Inserisci nome o soprannome...',
    playerFlagLabel: 'Bandiera',
    statsTitle: 'STATISTICHE TOTALI',
    statRacesPlayed: 'Gare Disputate',
    statWins: 'Vittorie',
    statPodiums: 'Podi',
    statPoles: 'Pole Position',
    statTotalPoints: 'Punti Totali',
    statFastestLaps: 'Giri Veloci',
    statChampionshipsWon: 'Campionati Vinti',
    avatarUploadBtn: 'Foto dalla Galleria',
    avatarRestoreHelmetBtn: 'Ripristina Casco',
    avatarRecommendedSize: 'Consigliato: 512x512 px · Quadrato 1:1 · JPG o PNG',
    avatarLoadError: 'Impossibile caricare l\'immagine. Usa JPG o PNG.',
    helmetColorLabel: 'Colore Casco',
    podiumTitle: 'CERIMONIA DEL PODIO',
    podiumYourResult: 'TUA POSIZIONE',
    podiumContinueBtn: 'VEDI RISULTATI',
    podiumWinnerLabel: 'VINCITORE',
    statsTabTotal: 'TOTALE',
    clearStatsBtn: 'Azzera Statistiche',
    clearStatsConfirmTitle: 'Azzerare le Statistiche?',
    clearStatsConfirmDesc:
      'Scegli se azzerare solo la modalità attuale o tutte le statistiche. Nome, bandiera e foto resteranno intatti.',
    clearStatsCurrentModeBtn: 'Azzera Modalità Attuale',
    clearStatsAllModesBtn: 'Azzera Tutte',
    cancelBtn: 'Annulla',
    carPaintLabel: 'Livrea Auto',
    primaryColorLabel: 'Carrozzeria',
    secondaryColorLabel: 'Ali e Strisce',
    accentColorLabel: 'Dettagli',
    resetPaintBtn: 'Ripristina',
    careerHubTab: 'Progresso',
    reputationLabel: 'REPUTAZIONE',
    reputationTiers: {
      rookie: 'Debuttante',
      challenger: 'Sfidante',
      contender: 'Contendente',
      factory_ace: 'Pilota Ufficiale',
      legend: 'Leggenda GP',
    },
    mentorLabel: 'MENTORE DI GUIDA',
    mentorRole: 'Coach di Pista',
    mentorTrialTip:
      'Frena dritto prima di Curva 1, sfiora il cordolo di Curva 3 con fluidità e dosa il gas all’ultima chicane.',
    mentorTopicLabels: {
      braking: 'Frenata',
      tires: 'Gomme',
      corners: 'Curve',
      pace: 'Passo',
    },
    mentorTrackBriefs: {
      street_precision:
        'Muretti vicini: frenate progressive senza bloccaggi e uscite pulite sui rettilinei contano più di staccate estreme.',
      high_speed_braking:
        'Staccate violente dai rettilinei: frena deciso a ruote dritte e rilascia gradualmente verso il punto di corda.',
      aero_sweepers:
        'Curvoni veloci: sterza con dolcezza per non surriscaldare l’anteriore e mantenere passo a fine stint.',
      traction_technical:
        'Tracciato tecnico di trazione: sii paziente sul gas in uscita dai tornanti per tenere stabile il retrotreno.',
    },
    mentorWetAddendum:
      'Pista bagnata: anticipa la frenata del 15%, evita i cordoli scivolosi e apri il gas gradualmente.',
    mentorTopicTips: {
      braking:
        'Applica la massima forza frenante a volante dritto e rilascia progressivamente mentre inserisci verso la corda.',
      tires:
        'Evita pattinamenti in marce basse; una guida pulita risparmia fino al 20% di usura gomme.',
      corners:
        'Nelle curve in sequenza, sacrifica leggermente il primo ingresso per lanciarti forte sul rettilineo.',
      pace:
        'Trova un ritmo regolare nei primi 2 giri e sfrutta la scia DRS nei punti giusti per sorpassare.',
    },
    mentorReactions: {
      podium_masterclass:
        'Gara impeccabile: staccate chirurgiche e passo costante fino al podio. Tutto il paddock ti osserva.',
      points_breakthrough:
        'Ottimo ingresso a punti! Ottima lettura delle curve e uscite pulite trasformate in risultato.',
      charge_through_pack:
        'Grande rimonta nel gruppo. Mantieni questa lucidità in staccata per puntare ancora più in alto.',
      tire_whisperer:
        'Gestione gomme da manuale. Guida fluida e trazione pulita hanno preservato il grip fino al traguardo.',
      clean_precision:
        'Gara molto pulita nei limiti del tracciato: passo costante per stare davanti al compagno di squadra.',
      offtrack_warning:
        'Buon passo ma troppi lunghi fuori pista. Anticipa leggermente il punto di frenata nei tornanti.',
      high_tire_wear:
        'Gomme molto sollecitate. Riduci l’angolo di sterzo nei curvoni veloci e dosa il gas in uscita.',
      missed_targets:
        'Gara complicata; resetta la concentrazione. Cura i riferimenti di frenata e proteggi la trazione.',
      solid_progress:
        'Stint solido. Continua a rifinire rilascio del freno e trazione in uscita per scalare posizioni.',
    },
    managerLabel: 'PROCURATORE / MANAGER',
    managerRole: 'Contratti e Reputazione',
    managerSeatStatusLabel: 'Stato Sedile',
    managerSeatStatuses: {
      secured: 'Blindato',
      solid: 'In Linea',
      at_risk: 'Sotto Esame',
    },
    managerNextReviewLabel: 'Prossima Finestra Contratti',
    managerSeasonGoalLabel: 'Obiettivo Stagionale',
    managerGoalPointsText: 'Punti',
    managerGoalStandingText: 'Top Classifica',
    managerGoalMateText: 'Batti Compagno',
    managerOfferReasons: {
      team_renewal: 'Rinnovo sostenuto dalla fiducia del team',
      rookie_seat: 'Contratto d’esordio ottenuto dal test di Barcellona',
      rating_upgrade: 'Offerta sbloccata grazie a Rating e Reputazione',
      sponsor_backing: 'Sedile prioritario negoziato tramite gli Sponsor',
    },
    managerTrialNote:
      'Batti il tempo target a Barcellona e ti porterò due offerte ufficiali per il debutto più il primo sponsor personale.',
    managerActiveNote:
      'Piazzamenti, guida pulita e bonus sponsor aumentano la tua Reputazione aprendo le porte dei top team.',
    sponsorsLabel: 'SPONSOR CARRIERA',
    sponsorsActiveCount: 'Attivi',
    sponsorSignBtn: 'Attiva',
    sponsorActiveBadge: 'ATTIVO',
    sponsorLockedPrefix: 'Richiede',
    sponsorCompletedTimes: 'Completato',
    sponsorGoals: {
      clean_finish: 'Completa 2 gare pulite (max 3 uscite di pista)',
      tire_care: 'Arriva con ≤68% usura gomme e gara pulita',
      gain_positions: 'Recupera +3 posizioni in gara (o vinci dalla 1ª fila)',
      score_points: 'Vai a punti (Top 10) in 2 gare',
      podium_finish: 'Conquista un Podio (P1–P3)',
      win_or_fastest_lap: 'Vinci il GP (P1) o segna il Giro Veloce',
    },
    sponsorRewardPrefix: 'Premio',
    sponsorUnlocks: {
      pro_helmets: 'Sblocca Caschi Pro',
      second_sponsor_slot: 'Sblocca 2º Slot Sponsor',
      manager_fast_track: 'Sblocca Contratti Prioritari',
      prestige_crest: 'Sblocca Stemma Oro (+20% REP)',
    },
    proHelmetUnlockedNote: 'Caschi Pro sbloccati',
    rdTabLabel: 'R&S',
    rdTitle: 'SVILUPPO E R&S',
    rdEngineerLabel: 'CAPO R&S',
    rdEngineerRole: 'Ingegnere Capo Aerodinamica e Sviluppo',
    rdBudgetLabel: 'Budget R&S',
    rdRemainingLabel: 'Disponibile',
    rdPackagesLabel: 'Pacchetti',
    rdSpecLabel: 'Specifica',
    rdInDevelopmentLabel: 'Prossimo pacchetto in galleria del vento',
    rdProgramCompleteLabel: 'Ciclo di sviluppo stagionale completato',
    rdInstallBtn: 'Installa',
    rdPassBtn: 'Rimanda',
    rdInstalledBadge: 'INSTALLATO',
    rdAvailableBadge: 'PRONTO',
    rdSkippedBadge: 'RIMANDATO',
    rdInsufficientBudget: 'Fuori budget',
    rdNoPackagesYet: 'La fabbrica sta finalizzando il primo pacchetto di sviluppo.',
    rdRoundTag: 'R',
    rdCategoryNames: {
      front_wing: 'Ala anteriore',
      floor: 'Fondo piatto',
      diffuser: 'Diffusore',
      cooling: 'Raffreddamento',
      suspension: 'Sospensioni',
      brakes: 'Freni',
      gearbox: 'Cambio',
      bodywork: 'Carrozzeria',
    },
    rdArrivalNotes: {
      front_wing: [
        'Nuovi endplate e flap dal CFD per stabilizzare il flusso anteriore e la guidabilità in aria sporca.',
        'Geometria rivista del profilo principale per affinare il flusso nei cambi di direzione.',
      ],
      floor: [
        'Nuovi deviatori del fondo validati in galleria per stabilizzare il flusso su cordoli e sconnessioni.',
        'Profilo laterale del fondo aggiornato per mantenere la piattaforma aerodinamica più prevedibile.',
      ],
      diffuser: [
        'Paratie del diffusore ridisegnate per espandere il flusso in uscita e calmare la scia posteriore.',
        'Nuovi angoli di rampa approvati per rendere più pulito il comportamento in scia.',
      ],
      cooling: [
        'Nuove feritoie radiatore pronte per ampliare il margine termico in gara e nel traffico.',
        'Condotti laterali rivisti per bilanciare le temperature motore e la sicurezza.',
      ],
      suspension: [
        'Carenature dei bracci aggiornate per migliorare la reattività del telaio nei trasferimenti.',
        'Gruppo pushrod rivisto per offrire maggiore costanza su asfalto irregolare.',
      ],
      brakes: [
        'Nuove prese freno in carbonio per stabilizzare la temperatura dei dischi nelle staccate.',
        'Convogliatori pinza aggiornati per un consumo termico più regolare.',
      ],
      gearbox: [
        'Scatola cambio in carbonio e staffa attuatore aggiornate per maggiore affidabilità.',
        'Nuovo schermo termico differenziale per una migliore durata sulle lunghe distanze.',
      ],
      bodywork: [
        'Cofano motore più rastremato per alimentare meglio il flusso verso la beam wing.',
        'Pinna e sfoghi superiori approvati per pulire il distacco aerodinamico.',
      ],
    },
    rdApprovedNotes: {
      front_wing: 'Pacchetto montato ai box. Allineamento e fissaggi verificati.',
      floor: 'Nuovo fondo installato e controllato sulla piastra altezze.',
      diffuser: 'Diffusore posteriore montato e scansionato.',
      cooling: 'Pannelli di raffreddamento installati. Controlli termici superati.',
      suspension: 'Nuova sospensione installata e allineata.',
      brakes: 'Prese freno montate e sensori verificati.',
      gearbox: 'Aggiornamento cambio installato e pressione testata.',
      bodywork: 'Pannelli carrozzeria fissati e sigillati.',
    },
    rdSeasonStartMsg: 'Benvenuto nel programma di fabbrica. Il budget stabilisce quanti pacchetti possiamo approvare quest’anno.',
    rdSkippedMsg: 'Ricevuto, accantoniamo questo pacchetto per preservare il budget.',
    rdNarrativeNote: 'Solo gestione e narrazione (nessun effetto su fisica o tempi).',
    careerHistoryTitle: 'Storico stagioni',
    careerHistoryEmpty: 'Completa la prima stagione per salvare lo storico.',
    careerHistorySeasonPrefix: 'S',
    careerHistoryWinsLabel: 'V',
    careerHistoryPodiumsLabel: 'POD',
    careerHistoryUpgradesLabel: 'R&S',
  },
  de: {
    appTitle: 'FORMULA GP',
    garageTitle: 'TEAM-GARAGE',
    startRace: 'RENNEN',
    lapsLabel: 'RUNDEN',
    lapsShort: 'R',
    editTeams: 'TEAMS & FAHRER',
    settings: 'EINSTELLUNGEN',
    teamManagerTitle: 'TEAMS & FAHRER BEARBEITEN',
    teamNameLabel: 'Teamname',
    driver1Label: 'Fahrer 1',
    driver2Label: 'Fahrer 2',
    codeLabel: 'Kürzel',
    numberLabel: 'Nr.',
    resetDefaults: 'Zurücksetzen',
    autoSaved: 'Änderungen automatisch gespeichert',
    close: 'Fertig',
    driverSelectLabel: 'Fahrer',
    circuitName: 'INTERLAGOS',
    circuitSubtitle: 'São Paulo, Brasilien · 4.309 km · 15 Kurven',
    loadingLabel: 'LÄDT',
    grandPrix: 'GROSSER PREIS VON SÃO PAULO',
    circuitSelectorLabel: 'Strecke',
    circuitModalTitle: 'STRECKE WÄHLEN',
    circuits: {
      austria: {
        name: 'SPIELBERG',
        country: 'Österreich',
        subtitle: 'Spielberg, Österreich · 4.318 km · 10 Kurven',
        grandPrix: 'GROSSER PREIS VON ÖSTERREICH',
        direction: 'Im Uhrzeigersinn',
        pitLaneSide: 'Boxengasse rechts',
        stats: '4.318 km · 10 Kurven · 3 DRS',
      },
      interlagos: {
        name: 'INTERLAGOS',
        country: 'Brasilien',
        subtitle: 'São Paulo, Brasilien · 4.309 km · 15 Kurven',
        grandPrix: 'GROSSER PREIS VON SÃO PAULO',
        direction: 'Gegen Uhrzeigersinn',
        pitLaneSide: 'Boxengasse links',
        stats: '4.309 km · 15 Kurven · 2 DRS',
      },
      hungaroring: {
        name: 'BUDAPEST',
        country: 'Ungarn',
        subtitle: 'Mogyoród, Ungarn · 4.381 km · 14 Kurven',
        grandPrix: 'GROSSER PREIS VON UNGARN',
        direction: 'Im Uhrzeigersinn',
        pitLaneSide: 'Boxengasse rechts',
        stats: '4.381 km · 14 Kurven · 2 DRS',
      },
      spa: {
        name: 'SPA-FRANCORCHAMPS',
        country: 'Belgien',
        subtitle: 'Stavelot, Belgien · 7.004 km · 19 Kurven',
        grandPrix: 'GROSSER PREIS VON BELGIEN',
        direction: 'Im Uhrzeigersinn',
        pitLaneSide: 'Boxengasse rechts',
        stats: '7.004 km · 19 Kurven · 2 DRS',
      },
      monaco: {
        name: 'MONACO',
        country: 'Monaco',
        subtitle: 'Monte Carlo · 3.337 km · 18 Kurven',
        grandPrix: 'GROSSER PREIS VON MONACO',
        direction: 'Im Uhrzeigersinn',
        pitLaneSide: 'Boxengasse rechts',
        stats: '3.337 km · 18 Kurven · 1 DRS',
      },
      austin: {
        name: 'AUSTIN (COTA)',
        country: 'USA',
        subtitle: 'Austin, Texas · 5.513 km · 20 Kurven',
        grandPrix: 'GROSSER PREIS DER USA',
        direction: 'Gegen Uhrzeigersinn',
        pitLaneSide: 'Boxengasse links',
        stats: '5.513 km · 20 Kurven · 2 DRS',
      },
      monza: {
        name: 'MONZA',
        country: 'Italien',
        subtitle: 'Monza, Italien · 5.793 km · 11 Kurven',
        grandPrix: 'GROSSER PREIS VON ITALIEN',
        direction: 'Im Uhrzeigersinn',
        pitLaneSide: 'Boxengasse rechts',
        stats: '5.793 km · 11 Kurven · 2 DRS',
      },
      suzuka: {
        name: 'SUZUKA',
        country: 'Japan',
        subtitle: 'Suzuka, Japan · 5.807 km · 18 Kurven',
        grandPrix: 'GROSSER PREIS VON JAPAN',
        direction: 'Achterkurs · Uhrzeiger',
        pitLaneSide: 'Boxengasse rechts',
        stats: '5.807 km · 18 Kurven · 2 DRS',
      },
      silverstone: {
        name: 'SILVERSTONE',
        country: 'Großbritannien',
        subtitle: 'Towcester, UK · 5.891 km · 18 Kurven',
        grandPrix: 'GROSSER PREIS VON GROSSBRITANNIEN',
        direction: 'Im Uhrzeigersinn',
        pitLaneSide: 'Boxengasse rechts',
        stats: '5.891 km · 18 Kurven · 2 DRS',
      },
      mexico: {
        name: 'MEXIKO-STADT',
        country: 'Mexiko',
        subtitle: 'Mexiko-Stadt · 4.304 km · 17 Kurven',
        grandPrix: 'GROSSER PREIS VON MEXIKO',
        direction: 'Im Uhrzeigersinn',
        pitLaneSide: 'Boxengasse rechts',
        stats: '4.304 km · 17 Kurven · 2 DRS',
      },
      shanghai: {
        name: 'SHANGHAI',
        country: 'China',
        subtitle: 'Shanghai, China · 5.451 km · 16 Kurven',
        grandPrix: 'GROSSER PREIS VON CHINA',
        direction: 'Im Uhrzeigersinn',
        pitLaneSide: 'Boxengasse rechts',
        stats: '5.451 km · 16 Kurven · 2 DRS',
      },
      melbourne: {
        name: 'MELBOURNE',
        country: 'Australien',
        subtitle: 'Albert Park · 5.278 km · 14 Kurven',
        grandPrix: 'GROSSER PREIS VON AUSTRALIEN',
        direction: 'Im Uhrzeigersinn',
        pitLaneSide: 'Boxengasse rechts',
        stats: '5.278 km · 14 Kurven · 2 DRS',
      },
      bahrain: {
        name: 'SAKHIR',
        country: 'Bahrain',
        subtitle: 'Sakhir · 5.412 km · 15 Kurven',
        grandPrix: 'GROSSER PREIS VON BAHRAIN',
        direction: 'Im Uhrzeigersinn',
        pitLaneSide: 'Boxengasse rechts',
        stats: '5.412 km · 15 Kurven · 3 DRS',
      },
      barcelona: {
        name: 'BARCELONA',
        country: 'Spanien',
        subtitle: 'Montmeló · 4.657 km · 14 Kurven',
        grandPrix: 'GROSSER PREIS VON SPANIEN',
        direction: 'Im Uhrzeigersinn',
        pitLaneSide: 'Boxengasse rechts',
        stats: '4.657 km · 14 Kurven · 2 DRS',
      },
      baku: {
        name: 'BAKU',
        country: 'Aserbaidschan',
        subtitle: 'Baku · 6.003 km · 20 Kurven',
        grandPrix: 'GROSSER PREIS VON ASERBAIDSCHAN',
        direction: 'Gegen Uhrzeigersinn',
        pitLaneSide: 'Boxengasse links',
        stats: '6.003 km · 20 Kurven · 2 DRS',
      },
      canada: {
        name: 'MONTREAL',
        country: 'Kanada',
        subtitle: 'Montreal · 4.361 km · 14 Kurven',
        grandPrix: 'GROSSER PREIS VON KANADA',
        direction: 'Im Uhrzeigersinn',
        pitLaneSide: 'Boxengasse links',
        stats: '4.361 km · 14 Kurven · 2 DRS',
      },
      zandvoort: {
        name: 'ZANDVOORT',
        country: 'Niederlande',
        subtitle: 'Zandvoort · 4.259 km · 14 Kurven',
        grandPrix: 'GROSSER PREIS DER NIEDERLANDE',
        direction: 'Im Uhrzeigersinn',
        pitLaneSide: 'Boxengasse rechts',
        stats: '4.259 km · 14 Kurven · 2 DRS',
      },
      singapore: {
        name: 'MARINA BAY',
        country: 'Singapur',
        subtitle: 'Marina Bay · 4.940 km · 19 Kurven',
        grandPrix: 'GROSSER PREIS VON SINGAPUR',
        direction: 'Gegen Uhrzeigersinn',
        pitLaneSide: 'Boxengasse links',
        stats: '4.940 km · 19 Kurven · 3 DRS',
      },
      sepang: {
        name: 'SEPANG',
        country: 'Malaysia',
        subtitle: 'Sepang · 5.543 km · 15 Kurven',
        grandPrix: 'GROSSER PREIS VON MALAYSIA',
        direction: 'Im Uhrzeigersinn',
        pitLaneSide: 'Boxengasse rechts',
        stats: '5.543 km · 15 Kurven · 2 DRS',
      },
      hockenheim: {
        name: 'HOCKENHEIM',
        country: 'Deutschland',
        subtitle: 'Hockenheim · 4.574 km · 17 Kurven',
        grandPrix: 'GROSSER PREIS VON DEUTSCHLAND',
        direction: 'Im Uhrzeigersinn',
        pitLaneSide: 'Boxengasse rechts',
        stats: '4.574 km · 17 Kurven · 2 DRS',
      },
      paulRicard: {
        name: 'LE CASTELLET',
        country: 'Frankreich',
        subtitle: 'Le Castellet · 5.842 km · 15 Kurven',
        grandPrix: 'GROSSER PREIS VON FRANKREICH',
        direction: 'Im Uhrzeigersinn',
        pitLaneSide: 'Boxengasse rechts',
        stats: '5.842 km · 15 Kurven · 2 DRS',
      },
      portimao: {
        name: 'PORTIMÃO',
        country: 'Portugal',
        subtitle: 'Algarve · 4.653 km · 15 Kurven',
        grandPrix: 'GROSSER PREIS VON PORTUGAL',
        direction: 'Im Uhrzeigersinn',
        pitLaneSide: 'Boxengasse rechts',
        stats: '4.653 km · 15 Kurven · 2 DRS',
      },
      istanbul: {
        name: 'ISTANBUL PARK',
        country: 'Türkei',
        subtitle: 'Istanbul · 5.338 km · 14 Kurven',
        grandPrix: 'GROSSER PREIS DER TÜRKEI',
        direction: 'Gegen Uhrzeigersinn',
        pitLaneSide: 'Boxengasse links',
        stats: '5.338 km · 14 Kurven · 2 DRS',
      },
      abuDhabi: {
        name: 'ABU DHABI',
        country: 'VAE',
        subtitle: 'Yas Marina · 5.281 km · 16 Kurven',
        grandPrix: 'GROSSER PREIS VON ABU DHABI',
        direction: 'Gegen Uhrzeigersinn',
        pitLaneSide: 'Boxengasse rechts',
        stats: '5.281 km · 16 Kurven · 2 DRS',
      },
    },
    launchTip: 'WARTE BIS ALLE AMPELN ERLÖSCHEN, DANN VOLLGAS FÜR EINEN BLITZSTART!',
    trackReadyLabel: 'STRECKE BEREIT',
    currentLap: 'AKTUELL',
    bestLap: 'BESTE',
    drsOff: 'DRS AUS',
    drsReady: 'DRS BEREIT',
    drsOpen: 'DRS AUF',
    youLabel: 'DU',
    leaderLabel: 'FÜHREND',
    winnerBannerLabel: 'SIEGER',
    paused: 'RENNEN PAUSIERT',
    resume: 'Weiter',
    restartRace: 'Neustart',
    backToGarage: 'Zur Garage',
    steeringMode: 'Lenkung',
    steeringArrows: 'Pfeile',
    steeringWheel: 'Lenkrad',
    steeringTilt: 'Neigung',
    tiltSensitivity: 'Gyro-Empfindlichkeit',
    enableTiltSensor: 'Gyro kalibrieren',
    tiltActive: 'Gyro Aktiv',
    cameraMode: 'Kamera',
    cameraTcam: 'T-Cam',
    cameraCockpit: 'Cockpit',
    cameraChase: 'Heck',
    cameraMotionLabel: 'Kamerabewegung',
    tcamAdjustBtn: 'T-Cam anpassen',
    tcamAdjustTitle: 'T-CAM POSITION',
    tcamHeightLabel: 'Höhe',
    tcamDepthLabel: 'Abstand / Tiefe',
    tcamPitchLabel: 'Neigung (Pitch)',
    tcamResetDefault: 'Standard wiederherstellen',
    tcamDoneBtn: 'Fertig',
    photoModeBtn: 'Fotomodus',
    photoModeLanDisabled: 'Im LAN-Rennen nicht verfügbar',
    photoModeRotate: 'Drehen',
    photoModePan: 'Schwenken',
    photoModeHeight: 'Höhe',
    photoModeTilt: 'Neigung',
    photoModeHideUi: 'Ausblenden',
    photoModeShowUi: 'Anzeigen',
    photoModeCapture: 'Aufnehmen',
    photoModeSaved: 'Gespeichert',
    photoModeReset: 'Reset',
    photoModeBack: 'Zurück',
    continueRace: 'RENNEN STARTEN',
    languageLabel: 'Sprache',
    soundLabel: 'Motorsound',
    musicVolumeLabel: 'Musiklautstärke',
    mutedLabel: 'Stumm',
    racingLineLabel: 'Ideallinie',
    aiLabelsLabel: 'KI-Fahreretiketten',
    graphicsTitle: 'Grafik',
    graphicsPresetLow: 'Niedrig',
    graphicsPresetMedium: 'Mittel',
    graphicsPresetHigh: 'Hoch',
    graphicsResLabel: 'Auflösung',
    graphicsResLow: 'Niedrig',
    graphicsResNormal: 'Normal',
    graphicsResHigh: 'Hoch',
    graphicsShadowsLabel: 'Schatten',
    graphicsFpsLabel: 'FPS-Limit',
    haloLabel: 'Cockpit-Halo',
    haloActiveHint: 'Halo Aktiv',
    haloClassicHint: 'Klassische F1 (Offenes Cockpit)',
    on: 'EIN',
    off: 'AUS',
    perfectLaunch: 'PERFEKTER START!',
    goodLaunch: 'GUTER START!',
    jumpStart: 'DURCHDREHENDE RÄDER',
    raceFinished: 'ZIELFLAGGE',
    finalStandings: 'ENDERGEBNIS',
    posHeader: 'POS',
    driverHeader: 'FAHRER',
    teamHeader: 'TEAM',
    gapHeader: 'ZEIT / ABST.',
    bestLapHeader: 'BESTE RUNDE',
    raceAgain: 'Nochmal fahren',
    rotateHint: 'Optimiert für Querformat',
    offTrackWarning: 'NEBEN STRECKE',
    kphLabel: 'KM/H',
    rpmLabel: 'U/MIN',
    tireCompoundLabel: 'Reifenmischung',
    tireSoft: 'Weich',
    tireMedium: 'Mittel',
    tireHard: 'Hart',
    tireIntermediate: 'Inter',
    tireWet: 'Regen',
    tireGripLabel: 'Grip',
    tireDurabilityLabel: 'Haltbarkeit',
    pitLimiter: 'PIT LIMITER',
    pitBoxPrompt: 'IN DER BOX ANHALTEN',
    pitServicing: 'BOXENSTOPP',
    pitSelectTire: 'REIFEN WÄHLEN',
    pitExitGo: 'STOPP FERTIG · LOS!',
    formationBadge: 'EINFÜHRUNGSRUNDE',
    formationSkip: 'ÜBERSPRINGEN',
    formationSpeedLimit: 'LIMIT',
    formationOverspeed: 'LANGSAMER',
    formationGridPrompt: 'IN STARTBOX HALTEN',
    formationInBox: 'IN STARTBOX · BEREIT',
    formationWarmup: 'REIFENTEMP.',
    drsModeLabel: 'DRS-Aktivierung',
    drsAuto: 'Automatisch',
    drsManual: 'Manuell',
    pitStopModeLabel: 'Boxenstopp-Modus',
    pitModeManual: 'Manuell',
    pitModeAuto: 'Automatisch',
    pitConfirmTire: 'BESTÄTIGEN',
    pitTapGreenHint: 'GRÜNEN REIFEN TIPPEN',
    pitFastBonus: 'SCHNELLER STOPP!',
    pitRecordBonus: 'REKORDSTOPP!',
    pitDoneLabel: 'FERTIG',
    settingsTabGraphics: 'Grafik',
    settingsTabControls: 'Steuerung',
    settingsTabGameplay: 'Box / Spiel',
    settingsTabAudio: 'Audio',
    settingsTabGeneral: 'Allgemein',
    settingsResetDefaults: 'Standardwerte',
    settingsResetConfirm: 'Bestätigen?',
    settingsResetDone: 'Standard wiederhergestellt',
    settingsVersionLabel: 'Version',
    pitModeAutoHint: 'Automatischer 2,4s-Stopp',
    pitModeManualHint: 'Interaktives 4-Reifen-Minispiel',
    audioSfxHint: 'Steuert Motor, Klicks und Schlagschrauber',
    rearViewLabel: 'Rückspiegel',
    weatherModeLabel: 'Wetter',
    weatherDry: 'Trocken',
    weatherRain: 'Regen',
    weatherDynamic: 'Dynamisch',
    trackDry: 'TROCKEN',
    trackDamp: 'FEUCHT',
    trackWet: 'NASS',
    startingTireLabel: 'Startreifen',
    initialTrackDry: 'Trockene Strecke',
    initialTrackDamp: 'Feuchte Strecke',
    initialTrackWet: 'Regen · Nasse Strecke',
    aiDifficultyLabel: 'KI-Schwierigkeit',
    aiDifficultyEasy: 'Leicht',
    aiDifficultyMedium: 'Mittel',
    aiDifficultyHard: 'Schwer',
    drivingModeLabel: 'Fahrstil',
    drivingModeArcade: 'ARCADE',
    drivingModeSimulator: 'SIMULATOR',
    drivingModeArcadeHint: 'Zugänglicher Grip & unterstützte Stabilität',
    drivingModeSimulatorHint: 'Reale Gewichtsverlagerung, Bremse & Traktion',
    simTuneBtn: 'Parameter anpassen',
    simPhysicsTitle: 'Simulator-Physik',
    simPhysicsSubtitle: 'Direkte Feinabstimmung für den Simulator-Modus mit exakten Werten',
    simResetDefaults: 'Standardwerte laden',
    simParamMass: 'Fahrzeugmasse',
    simParamMassHint: 'Trägheit, Bremsgewicht und Bodenhaftung des Chassis',
    simParamCom: 'Schwerpunkt (Vorne)',
    simParamComHint: 'Frontlastigkeit für Einlenkbiss vs. Heckstabilität',
    simParamDownforce: 'Aerodynamik / Abtrieb',
    simParamDownforceHint: 'Geschwindigkeitsabhängiger Anpressdruck auf den Asphalt',
    simParamRearGrip: 'Seitlicher Heckgrip',
    simParamRearGripHint: 'Seitenhalt der Hinterachse in schnellen Kurven',
    simParamRearTraction: 'Hecktraktion beim Beschleunigen',
    simParamRearTractionHint: 'Grip beim Gasgeben mit starkem Lenkeinschlag',
    simParamBrakeTransfer: 'Gewichtsverlagerung beim Bremsen',
    simParamBrakeTransferHint: 'Heckentlastung & Übersteuern beim Bremsen in der Kurve',
    simParamOversteer: 'Übersteuern',
    simParamOversteerHint: 'Rotationsstärke nach Abriss der Hinterachshaftung',
    simParamRecovery: 'Gas + Gegenlenken Erholung',
    simParamRecoveryHint: 'Stabilisierung beim Abfangen mit Gas und Gegenlenken',
    simParamBrakeBias: 'Bremsbalance (Vorne / Hinten)',
    simParamBrakeBiasHint: 'Vorderrad-Bremsanteil vs. Heckentlastung',
    simParamSuspension: 'Fahrwerkssteifigkeit',
    simParamSuspensionHint: 'Nick- und Wanksteifigkeit des Pushrod-Fahrwerks',
    setupLabel: 'Setup',
    setupTitle: 'FAHRZEUG-SETUP',
    setupAeroLabel: 'Aerodynamik',
    setupAeroHint: 'Topspeed ↔ Kurven- & Regengrip',
    setupGearingLabel: 'Getriebe / Vmax',
    setupGearingHint: 'Beschleunigung ↔ Höchsttempo',
    setupTiresLabel: 'Reifen',
    setupTiresHint: 'Haltbarkeit ↔ Einlenkagilität',
    setupLow: 'Niedrig',
    setupBalanced: 'Ausgew.',
    setupHigh: 'Hoch',
    setupShort: 'Kurz',
    setupLong: 'Lang',
    setupReset: 'Zurücksetzen',
    setupBrakeBalanceLabel: 'Bremsbalance',
    setupBrakeBalanceHint: 'Heck-Rotation ↔ Frontstabilität',
    setupBrakeRear: 'Hinten',
    setupBrakeFront: 'Vorne',
    setupFuelLabel: 'Treibstoff',
    setupFuelHint: 'Leichtes Tempo ↔ Reichweite',
    setupFuelLight: 'Leicht',
    setupFuelStandard: 'Standard',
    setupFuelHeavy: 'Voll',
    menuCareer: 'KARRIERE',
    menuChampionship: 'MEISTERSCHAFT',
    menuSimpleRace: 'EINZELRENNEN',
    menuLan: 'LAN-MEHRSPIELER',
    menuGarage: 'GARAGE',
    menuSettings: 'EINSTELLUNGEN',
    pilotLabel: 'FAHRER',
    youDriverName: 'DU',
    pointsLabel: 'PUNKTE',
    circuitsAvailableLabel: '24 STRECKEN VERFÜGBAR',
    carLabel: 'BOLIDE',
    compoundLabel: 'MISCHUNG',
    raceBtn: 'STARTEN',
    careerTitle: 'FAHRER-KARRIERE',
    careerDesc: 'Tritt auf allen 24 offiziellen Strecken um den Weltmeistertitel an.',
    careerSelectSeat: 'Team & Fahrer wählen',
    careerStartBtn: 'KARRIERE STARTEN',
    careerContinueBtn: 'RENNEN STARTEN',
    careerResetBtn: 'Karriere neustarten',
    careerCompletedTitle: 'SAISON ABGESCHLOSSEN',
    roundLabel: 'RUNDE',
    nextGpLabel: 'NÄCHSTER GRAND PRIX',
    calendarLabel: 'Kalender',
    standingsDriversLabel: 'Fahrer',
    standingsTeamsLabel: 'Teams',
    championshipTitle: 'MEISTERSCHAFT',
    championshipFormatLabel: 'Saisonlänge',
    champ25Label: '25% (6 Rennen)',
    champ50Label: '50% (12 Rennen)',
    champ100Label: '100% (24 Rennen)',
    champ25Desc: 'Wähle frei 6 aus den 24 verfügbaren Strecken',
    champ50Desc: 'Wähle frei 12 aus den 24 verfügbaren Strecken',
    champ100Desc: 'Volle 24-Rennen-Saison in offizieller Reihenfolge',
    champSelectTracksLabel: 'Strecken wählen',
    champSelectedCount: 'Gewählt',
    champFillOfficial: 'Offiziell',
    champClearTracks: 'Leeren',
    champStartBtn: 'MEISTERSCHAFT STARTEN',
    champContinueBtn: 'RENNEN STARTEN',
    champNewBtn: 'Neue Meisterschaft',
    champCompletedTitle: 'MEISTERSCHAFT BEENDET',
    simpleRaceTitle: 'EINZELRENNEN',
    simpleRaceDesc: 'Wähle eine der 24 Strecken, Runden, Wetter und Startreifen.',
    garageTabTeam: 'Team & Fahrer',
    garageTabSetup: 'Setup & Reifen',
    editFullGridBtn: 'Komplettes Grid bearbeiten (10 Teams)',
    selectTrackBtn: 'Strecke wählen',
    nextRoundCta: 'Nächste Runde',
    winnerLabel: 'Sieger',
    ptsShort: 'PKT',
    backBtn: 'ZURÜCK',
    garageTabGrid: 'Grid (10)',
    qualifyingTitle: 'QUALIFYING',
    qualifyingBadge: 'QUALIFYING · 1 SCHNELLE RUNDE',
    qualifyingSubtitle: 'Eine schnelle Runde bestimmt die Startaufstellung der 20 Autos',
    qualifyingYourPos: 'STARTPLATZ',
    startQualifyingBtn: 'QUALIFYING',
    goToRaceBtn: 'ZUM RENNEN',
    timeTrialBadge: 'BARCELONA-TEST · ZIEL',
    trialTitle: 'ROOKIE-EINSTIEGSTEST',
    trialDesc: 'Schlage die Zielzeit in Barcelona im schwächsten Wagen für dein erstes Cockpit.',
    trialAssignedCar: 'Testwagen',
    trialTargetTimeLabel: 'Zielzeit',
    trialStartBtn: 'TEST STARTEN',
    trialRetryBtn: 'WIEDERHOLEN',
    trialPassTitle: 'TEST BESTANDEN!',
    trialPassDesc: 'Starke Runde! Zwei Teams aus dem Hinterfeld haben dir einen Vertrag geschickt.',
    trialFailTitle: 'ZIELZEIT VERPASST',
    trialFailDesc: 'Zielzeit noch nicht geschlagen. Passe das Setup an und versuche es erneut.',
    trialViewOffersBtn: 'ANGEBOTE ANSEHEN',
    initialOffersTitle: 'ERSTE VERTRAGSANGEBOTE',
    initialOffersDesc: 'Wähle dein Team für deine Debütsaison über 24 Rennen.',
    midSeasonOffersTitle: 'SAISONMITTE-ANGEBOTE',
    endSeasonOffersTitle: 'SAISONENDE-ANGEBOTE',
    offersDesc: 'Deine Fahrerwertung hat Teams überzeugt. Verlängere oder wechsle.',
    signContractBtn: 'UNTERSCHREIBEN',
    renewContractBtn: 'VERLÄNGERN',
    renewalBadge: 'VERLÄNG.',
    newOfferBadge: 'ANGEBOT',
    driverRatingLabel: 'WERTUNG',
    seasonLabel: 'SAISON',
    objectivesTitle: 'RENNZIELE',
    objFinishPosPrefix: 'Ziel P',
    objBeatTeammate: 'Teamkollege schlagen',
    objCompletedLabel: 'ERFÜLLT',
    objMissedLabel: 'VERPASST',
    tierBackmarker: 'Hinterfeld',
    tierMidfield: 'Mittelfeld',
    tierUpperMidfield: 'Oberes Mittelfeld',
    tierTop: 'Top-Team',
    lastReviewLabel: 'Letztes Rennen',
    nextSeasonBtn: 'NÄCHSTE SAISON',
    createDriverTitle: 'Fahrer erstellen',
    driverFirstNameLabel: 'Vorname',
    driverLastNameLabel: 'Nachname',
    driverCodeLabel: 'Kürzel (3 Buchst.)',
    driverNumberLabel: 'Nummer (1-99)',
    customDriverRequiredMsg: 'Gib Vorname, Nachname, 3-Buchstaben-Kürzel und Nummer (1-99) ein.',
    liveTimingTitle: 'LIVE-ZEITEN',
    flagLabel: 'Flagge',
    teamFlagLabel: 'Teamflagge',
    driverFlagLabel: 'Fahrerflagge',
    selectCountryTitle: 'Land / Flagge wählen',
    searchCountryPlaceholder: 'Land oder Code suchen...',
    noCountriesFound: 'Keine Länder gefunden',
    profileTitle: 'SPIELERPROFIL',
    profileDefaultName: 'Spieler',
    playerNameLabel: 'Name / Spitzname',
    playerNamePlaceholder: 'Namen oder Spitznamen eingeben...',
    playerFlagLabel: 'Flagge',
    statsTitle: 'GESAMTSTATISTIK',
    statRacesPlayed: 'Gefahrene Rennen',
    statWins: 'Siege',
    statPodiums: 'Podestplätze',
    statPoles: 'Pole-Positions',
    statTotalPoints: 'Gesamtpunkte',
    statFastestLaps: 'Schnellste Runden',
    statChampionshipsWon: 'Gewonnene Titel',
    avatarUploadBtn: 'Foto aus Galerie',
    avatarRestoreHelmetBtn: 'Helm Zurücksetzen',
    avatarRecommendedSize: 'Empfohlen: 512x512 px · Quadrat 1:1 · JPG oder PNG',
    avatarLoadError: 'Bild konnte nicht geladen werden. Bitte JPG oder PNG nutzen.',
    helmetColorLabel: 'Helmfarbe',
    podiumTitle: 'SIEGEREHRUNG',
    podiumYourResult: 'DEINE PLATZIERUNG',
    podiumContinueBtn: 'ERGEBNISSE ANSEHEN',
    podiumWinnerLabel: 'SIEGER',
    statsTabTotal: 'GESAMT',
    clearStatsBtn: 'Statistiken Löschen',
    clearStatsConfirmTitle: 'Statistiken Löschen?',
    clearStatsConfirmDesc:
      'Wähle, ob nur der aktuelle Modus oder alle Statistiken zurückgesetzt werden sollen. Name, Flagge und Foto bleiben erhalten.',
    clearStatsCurrentModeBtn: 'Aktuellen Modus Löschen',
    clearStatsAllModesBtn: 'Alle Zurücksetzen',
    cancelBtn: 'Abbrechen',
    carPaintLabel: 'Lackierung',
    primaryColorLabel: 'Karosserie',
    secondaryColorLabel: 'Flügel & Streifen',
    accentColorLabel: 'Details',
    resetPaintBtn: 'Zurücksetzen',
    careerHubTab: 'Fortschritt',
    reputationLabel: 'REPUTATION',
    reputationTiers: {
      rookie: 'Rookie',
      challenger: 'Herausforderer',
      contender: 'Spitzenfahrer',
      factory_ace: 'Werkspilot',
      legend: 'GP-Legende',
    },
    mentorLabel: 'FAHRER-MENTOR',
    mentorRole: 'Streckencoach',
    mentorTrialTip:
      'Vor Kurve 1 gerade anbremsen, Kurve 3 weich am Scheitel treffen und am Ausgang der letzten Schikane sauber ans Gas gehen.',
    mentorTopicLabels: {
      braking: 'Bremsen',
      tires: 'Reifen',
      corners: 'Kurven',
      pace: 'Tempo',
    },
    mentorTrackBriefs: {
      street_precision:
        'Enge Mauern verlangen sauberes Lösen der Bremse und ruhige Ausfahrten statt riskanter Spätbremsmanöver.',
      high_speed_braking:
        'Harte Bremszonen nach langen Geraden: geradeaus voll verzögern und zum Scheitelpunkt weich lösen.',
      aero_sweepers:
        'Schnelle Langkurven belasten die Vorderreifen. Weiche Lenkwinkel sichern Grip bis Rennende.',
      traction_technical:
        'Technisches Traktionslayout: am Ausgang enger Kehren geduldig beschleunigen, damit das Heck stabil bleibt.',
    },
    mentorWetAddendum:
      'Nasse Strecke: 15 % früher bremsen, nasse Randsteine meiden und Gas sanft dosieren.',
    mentorTopicTips: {
      braking:
        'Mit geradem Lenkrad maximal bremsen und beim Einlenken zum Scheitelpunkt den Bremsdruck weich abbauen.',
      tires:
        'Durchdrehende Räder in niedrigen Gängen vermeiden—sauberes Fahren spart bis zu 20 % Reifenverschleiß.',
      corners:
        'In Kurvenkombinationen den ersten Eingang leicht opfern, um maximalen Schwung auf die Gerade mitzunehmen.',
      pace:
        'In Runde 1–2 einen sauberen Rhythmus finden und Überholmanöver gezielt über DRS vorbereiten.',
    },
    mentorReactions: {
      podium_masterclass:
        'Starkes Rennen—präzises Bremsen und souveräne Pace bis aufs Podium. Das ganze Fahrerlager schaut hin.',
      points_breakthrough:
        'Starke Punktefahrt! Gute Kurvenübersicht und saubere Ausfahrten direkt in Zählbares verwandelt.',
      charge_through_pack:
        'Tolle Aufholjagd durchs Feld. Behalte diese Ruhe beim Anbremsen bei.',
      tire_whisperer:
        'Vorbildliches Reifenmanagement. Sauberes Lenken und kontrollierte Traktion hielten den Grip bis ins Ziel.',
      clean_precision:
        'Sehr saubere Linie innerhalb der Streckenlimits—konstante Pace vor dem Teamkollegen.',
      offtrack_warning:
        'Gutes Tempo, aber zu viele Ausritte neben die Strecke kosteten Rhythmus. Vor langsamen Kurven früher bremsen.',
      high_tire_wear:
        'Die Reifen mussten stark arbeiten. Lenke in langen Kurven weicher ein und dosiere am Ausgang.',
      missed_targets:
        'Schwieriges Rennen—Fokus neu setzen. Bremspunkte früh absichern und Kurvenausgang schützen.',
      solid_progress:
        'Solider Stint. Arbeite weiter an weichem Bremslösen und sauberer Traktion für noch bessere Plätze.',
    },
    managerLabel: 'FAHRER-MANAGER',
    managerRole: 'Verträge & Reputation',
    managerSeatStatusLabel: 'Cockpit-Status',
    managerSeatStatuses: {
      secured: 'Gesichert',
      solid: 'Im Plan',
      at_risk: 'Unter Druck',
    },
    managerNextReviewLabel: 'Nächstes Vertragsfenster',
    managerSeasonGoalLabel: 'Saisonziel',
    managerGoalPointsText: 'Punkte',
    managerGoalStandingText: 'WM-Top',
    managerGoalMateText: 'Teamduell',
    managerOfferReasons: {
      team_renewal: 'Verlängerung durch starkes Teamvertrauen',
      rookie_seat: 'Debütvertrag nach bestandenem Barcelona-Test',
      rating_upgrade: 'Freigeschaltet durch Fahrer-Rating & Reputation',
      sponsor_backing: 'Vorzugscockpit dank starker Sponsoren',
    },
    managerTrialNote:
      'Schlage die Zielzeit in Barcelona, dann lege ich dir zwei Debütverträge und deinen ersten Sponsor vor.',
    managerActiveNote:
      'Konstante Ergebnisse, sauberes Fahren und Sponsorenziele steigern deine Reputation für Top-Teams.',
    sponsorsLabel: 'KARRIERE-SPONSOREN',
    sponsorsActiveCount: 'Aktiv',
    sponsorSignBtn: 'Wählen',
    sponsorActiveBadge: 'AKTIV',
    sponsorLockedPrefix: 'Erfordert',
    sponsorCompletedTimes: 'Erfüllt',
    sponsorGoals: {
      clean_finish: '2 Rennen sauber beenden (max. 3 Abkürzungen)',
      tire_care: 'Ziel mit ≤68 % Reifenverschleiß erreichen',
      gain_positions: '+3 Plätze im Rennen gutmachen (oder Sieg aus Reihe 1)',
      score_points: 'Zweimal in die Top-10-Punkte fahren',
      podium_finish: 'Einen Podiumsplatz (P1–P3) holen',
      win_or_fastest_lap: 'Rennen gewinnen (P1) oder schnellste Runde fahren',
    },
    sponsorRewardPrefix: 'Bonus',
    sponsorUnlocks: {
      pro_helmets: 'Schaltet Pro-Helmfarben frei',
      second_sponsor_slot: 'Schaltet 2. Sponsor-Platz frei',
      manager_fast_track: 'Schaltet Top-Verträge schneller frei',
      prestige_crest: 'Schaltet Gold-Wappen frei (+20 % REP)',
    },
    proHelmetUnlockedNote: 'Pro-Helmfarben freigeschaltet',
    rdTabLabel: 'F&E',
    rdTitle: 'ENTWICKLUNG & F&E',
    rdEngineerLabel: 'LEITUNG F&E',
    rdEngineerRole: 'Chefingenieurin Aerodynamik & Entwicklung',
    rdBudgetLabel: 'F&E-Budget',
    rdRemainingLabel: 'Verfügbar',
    rdPackagesLabel: 'Pakete',
    rdSpecLabel: 'Spezifikation',
    rdInDevelopmentLabel: 'Nächstes Paket im Windkanal',
    rdProgramCompleteLabel: 'Entwicklungsprogramm abgeschlossen',
    rdInstallBtn: 'Einbauen',
    rdPassBtn: 'Verschieben',
    rdInstalledBadge: 'MONTIERT',
    rdAvailableBadge: 'BEREIT',
    rdSkippedBadge: 'AUSGESETZT',
    rdInsufficientBudget: 'Über Budget',
    rdNoPackagesYet: 'Das Werk stellt das erste Entwicklungspaket fertig.',
    rdRoundTag: 'R',
    rdCategoryNames: {
      front_wing: 'Frontflügel',
      floor: 'Unterboden',
      diffuser: 'Diffusor',
      cooling: 'Kühlung',
      suspension: 'Aufhängung',
      brakes: 'Bremsen',
      gearbox: 'Getriebe',
      bodywork: 'Karosserie',
    },
    rdArrivalNotes: {
      front_wing: [
        'Neue Endplatten und Flaps aus dem CFD beruhigen den Luftstrom in verwirbelter Luft.',
        'Überarbeitetes Hauptblatt verbessert die Luftführung bei schnellen Richtungswechseln.',
      ],
      floor: [
        'Neue Unterboden-Leitbleche aus dem Windkanal stabilisieren die Strömung über Randsteinen.',
        'Angepasste Bodenkante sorgt für eine konstantere aerodynamische Plattform.',
      ],
      diffuser: [
        'Überarbeitete Diffusor-Streben beruhigen die Luftabfuhr am Heck.',
        'Neue Rampenwinkel verbessern die Stabilität im Windschatten.',
      ],
      cooling: [
        'Kompaktere Kühllamellen bieten mehr thermische Reserve bei Hitze und im Verkehr.',
        'Überarbeitete Seitenkasten-Einlässe halten die Motortemperaturen im Gleichgewicht.',
      ],
      suspension: [
        'Schlankere Querlenker-Verkleidungen verbessern das Chassis-Feedback bei Lastwechseln.',
        'Aktualisierte Pushrod-Mechanik für konstantere Bodenlage auf unebenem Asphalt.',
      ],
      brakes: [
        'Neue Carbon-Bremsbelüftungen stabilisieren die Scheibentemperaturen.',
        'Überarbeitete Sattel-Kühlhutzen sorgen für gleichmäßigeren Verschleiß.',
      ],
      gearbox: [
        'Aktualisiertes Carbon-Getriebegehäuse erhöht die Haltbarkeit im Heckpaket.',
        'Neuer Hitzeschild am Differenzial für lange Renndistanzen.',
      ],
      bodywork: [
        'Schlankere Motorabdeckung leitet den Luftstrom sauberer zum Beam-Wing.',
        'Überarbeitete Haifischfinne für saubereres Strömungsverhalten.',
      ],
    },
    rdApprovedNotes: {
      front_wing: 'Paket in der Box montiert und ausgerichtet.',
      floor: 'Neuer Unterboden verschraubt und Bodenfreiheit geprüft.',
      diffuser: 'Heckdiffusor installiert und lasergescannt.',
      cooling: 'Neue Kühlverkleidung montiert, Thermotest bestanden.',
      suspension: 'Aufhängungs-Update montiert und vermessen.',
      brakes: 'Bremsbelüftungen angebracht, Sensoren geprüft.',
      gearbox: 'Getriebe-Update installiert, Drucktest erfolgreich.',
      bodywork: 'Karosseriepaneele sauber angepasst und versiegelt.',
    },
    rdSeasonStartMsg: 'Willkommen im Werksprogramm. Das Budget bestimmt, wie viele Pakete wir diese Saison freigeben können.',
    rdSkippedMsg: 'Verstanden, dieses Paket wird zurückgestellt, um Budget zu sparen.',
    rdNarrativeNote: 'Nur Team-Management & Immersion (keine Änderung an Physik oder Rundenzeiten).',
    careerHistoryTitle: 'Saisonhistorie',
    careerHistoryEmpty: 'Schließe deine erste Saison ab, um die Historie zu füllen.',
    careerHistorySeasonPrefix: 'S',
    careerHistoryWinsLabel: 'S',
    careerHistoryPodiumsLabel: 'POD',
    careerHistoryUpgradesLabel: 'F&E',
  },
  fr: {
    appTitle: 'FORMULA GP',
    garageTitle: 'GARAGE ÉCURIES',
    startRace: 'COURIR',
    lapsLabel: 'TOURS',
    lapsShort: 'T',
    editTeams: 'ÉCURIES & PILOTES',
    settings: 'PARAMÈTRES',
    teamManagerTitle: 'ÉDITER ÉCURIES & PILOTES',
    teamNameLabel: "Nom de l'écurie",
    driver1Label: 'Pilote 1',
    driver2Label: 'Pilote 2',
    codeLabel: 'Sigle',
    numberLabel: 'N°',
    resetDefaults: 'Réinitialiser',
    autoSaved: 'Modifications enregistrées',
    close: 'Terminer',
    driverSelectLabel: 'Pilote',
    circuitName: 'INTERLAGOS',
    circuitSubtitle: 'São Paulo, Brésil · 4.309 km · 15 Virages',
    loadingLabel: 'CHARGEMENT',
    grandPrix: 'GRAND PRIX DE SÃO PAULO',
    circuitSelectorLabel: 'Circuit',
    circuitModalTitle: 'CHOISIR UN CIRCUIT',
    circuits: {
      austria: {
        name: 'SPIELBERG',
        country: 'Autriche',
        subtitle: 'Spielberg, Autriche · 4.318 km · 10 Virages',
        grandPrix: "GRAND PRIX D'AUTRICHE",
        direction: 'Sens horaire',
        pitLaneSide: 'Stands à droite',
        stats: '4.318 km · 10 Virages · 3 DRS',
      },
      interlagos: {
        name: 'INTERLAGOS',
        country: 'Brésil',
        subtitle: 'São Paulo, Brésil · 4.309 km · 15 Virages',
        grandPrix: 'GRAND PRIX DE SÃO PAULO',
        direction: 'Anti-horaire',
        pitLaneSide: 'Stands à gauche',
        stats: '4.309 km · 15 Virages · 2 DRS',
      },
      hungaroring: {
        name: 'BUDAPEST',
        country: 'Hongrie',
        subtitle: 'Mogyoród, Hongrie · 4.381 km · 14 Virages',
        grandPrix: 'GRAND PRIX DE HONGRIE',
        direction: 'Sens horaire',
        pitLaneSide: 'Stands à droite',
        stats: '4.381 km · 14 Virages · 2 DRS',
      },
      spa: {
        name: 'SPA-FRANCORCHAMPS',
        country: 'Belgique',
        subtitle: 'Stavelot, Belgique · 7.004 km · 19 Virages',
        grandPrix: 'GRAND PRIX DE BELGIQUE',
        direction: 'Sens horaire',
        pitLaneSide: 'Stands à droite',
        stats: '7.004 km · 19 Virages · 2 DRS',
      },
      monaco: {
        name: 'MONACO',
        country: 'Monaco',
        subtitle: 'Monte-Carlo · 3.337 km · 18 Virages',
        grandPrix: 'GRAND PRIX DE MONACO',
        direction: 'Sens horaire',
        pitLaneSide: 'Stands à droite',
        stats: '3.337 km · 18 Virages · 1 DRS',
      },
      austin: {
        name: 'AUSTIN (COTA)',
        country: 'États-Unis',
        subtitle: 'Austin, Texas · 5.513 km · 20 Virages',
        grandPrix: 'GRAND PRIX DES ÉTATS-UNIS',
        direction: 'Anti-horaire',
        pitLaneSide: 'Stands à gauche',
        stats: '5.513 km · 20 Virages · 2 DRS',
      },
      monza: {
        name: 'MONZA',
        country: 'Italie',
        subtitle: 'Monza, Italie · 5.793 km · 11 Virages',
        grandPrix: "GRAND PRIX D'ITALIE",
        direction: 'Sens horaire',
        pitLaneSide: 'Stands à droite',
        stats: '5.793 km · 11 Virages · 2 DRS',
      },
      suzuka: {
        name: 'SUZUKA',
        country: 'Japon',
        subtitle: 'Suzuka, Japon · 5.807 km · 18 Virages',
        grandPrix: 'GRAND PRIX DU JAPON',
        direction: 'En 8 · Horaire',
        pitLaneSide: 'Stands à droite',
        stats: '5.807 km · 18 Virages · 2 DRS',
      },
      silverstone: {
        name: 'SILVERSTONE',
        country: 'Grande-Bretagne',
        subtitle: 'Towcester, R.-U. · 5.891 km · 18 Virages',
        grandPrix: 'GRAND PRIX DE GRANDE-BRETAGNE',
        direction: 'Sens horaire',
        pitLaneSide: 'Stands à droite',
        stats: '5.891 km · 18 Virages · 2 DRS',
      },
      mexico: {
        name: 'MEXICO',
        country: 'Mexique',
        subtitle: 'Mexico · 4.304 km · 17 Virages',
        grandPrix: 'GRAND PRIX DU MEXIQUE',
        direction: 'Sens horaire',
        pitLaneSide: 'Stands à droite',
        stats: '4.304 km · 17 Virages · 2 DRS',
      },
      shanghai: {
        name: 'SHANGHAI',
        country: 'Chine',
        subtitle: 'Shanghai, Chine · 5.451 km · 16 Virages',
        grandPrix: 'GRAND PRIX DE CHINE',
        direction: 'Sens horaire',
        pitLaneSide: 'Stands à droite',
        stats: '5.451 km · 16 Virages · 2 DRS',
      },
      melbourne: {
        name: 'MELBOURNE',
        country: 'Australie',
        subtitle: 'Albert Park · 5.278 km · 14 Virages',
        grandPrix: "GRAND PRIX D'AUSTRALIE",
        direction: 'Sens horaire',
        pitLaneSide: 'Stands à droite',
        stats: '5.278 km · 14 Virages · 2 DRS',
      },
      bahrain: {
        name: 'SAKHIR',
        country: 'Bahreïn',
        subtitle: 'Sakhir · 5.412 km · 15 Virages',
        grandPrix: 'GRAND PRIX DE BAHREÏN',
        direction: 'Sens horaire',
        pitLaneSide: 'Stands à droite',
        stats: '5.412 km · 15 Virages · 3 DRS',
      },
      barcelona: {
        name: 'BARCELONE',
        country: 'Espagne',
        subtitle: 'Montmeló · 4.657 km · 14 Virages',
        grandPrix: "GRAND PRIX D'ESPAGNE",
        direction: 'Sens horaire',
        pitLaneSide: 'Stands à droite',
        stats: '4.657 km · 14 Virages · 2 DRS',
      },
      baku: {
        name: 'BAKOU',
        country: 'Azerbaïdjan',
        subtitle: 'Bakou · 6.003 km · 20 Virages',
        grandPrix: "GRAND PRIX D'AZERBAÏDJAN",
        direction: 'Anti-horaire',
        pitLaneSide: 'Stands à gauche',
        stats: '6.003 km · 20 Virages · 2 DRS',
      },
      canada: {
        name: 'MONTREAL',
        country: 'Canada',
        subtitle: 'Montréal · 4.361 km · 14 Virages',
        grandPrix: 'GRAND PRIX DU CANADA',
        direction: 'Sens horaire',
        pitLaneSide: 'Stands à gauche',
        stats: '4.361 km · 14 Virages · 2 DRS',
      },
      zandvoort: {
        name: 'ZANDVOORT',
        country: 'Pays-Bas',
        subtitle: 'Zandvoort · 4.259 km · 14 Virages',
        grandPrix: 'GRAND PRIX DES PAYS-BAS',
        direction: 'Sens horaire',
        pitLaneSide: 'Stands à droite',
        stats: '4.259 km · 14 Virages · 2 DRS',
      },
      singapore: {
        name: 'MARINA BAY',
        country: 'Singapour',
        subtitle: 'Marina Bay · 4.940 km · 19 Virages',
        grandPrix: 'GRAND PRIX DE SINGAPOUR',
        direction: 'Anti-horaire',
        pitLaneSide: 'Stands à gauche',
        stats: '4.940 km · 19 Virages · 3 DRS',
      },
      sepang: {
        name: 'SEPANG',
        country: 'Malaisie',
        subtitle: 'Sepang · 5.543 km · 15 Virages',
        grandPrix: 'GRAND PRIX DE MALAISIE',
        direction: 'Sens horaire',
        pitLaneSide: 'Stands à droite',
        stats: '5.543 km · 15 Virages · 2 DRS',
      },
      hockenheim: {
        name: 'HOCKENHEIM',
        country: 'Allemagne',
        subtitle: 'Hockenheim · 4.574 km · 17 Virages',
        grandPrix: "GRAND PRIX D'ALLEMAGNE",
        direction: 'Sens horaire',
        pitLaneSide: 'Stands à droite',
        stats: '4.574 km · 17 Virages · 2 DRS',
      },
      paulRicard: {
        name: 'LE CASTELLET',
        country: 'France',
        subtitle: 'Le Castellet · 5.842 km · 15 Virages',
        grandPrix: 'GRAND PRIX DE FRANCE',
        direction: 'Sens horaire',
        pitLaneSide: 'Stands à droite',
        stats: '5.842 km · 15 Virages · 2 DRS',
      },
      portimao: {
        name: 'PORTIMÃO',
        country: 'Portugal',
        subtitle: 'Algarve · 4.653 km · 15 Virages',
        grandPrix: 'GRAND PRIX DU PORTUGAL',
        direction: 'Sens horaire',
        pitLaneSide: 'Stands à droite',
        stats: '4.653 km · 15 Virages · 2 DRS',
      },
      istanbul: {
        name: 'ISTANBUL PARK',
        country: 'Turquie',
        subtitle: 'Istanbul · 5.338 km · 14 Virages',
        grandPrix: 'GRAND PRIX DE TURQUIE',
        direction: 'Anti-horaire',
        pitLaneSide: 'Stands à gauche',
        stats: '5.338 km · 14 Virages · 2 DRS',
      },
      abuDhabi: {
        name: 'ABOU DABI',
        country: 'Émirats arabes unis',
        subtitle: 'Yas Marina · 5.281 km · 16 Virages',
        grandPrix: "GRAND PRIX D'ABOU DABI",
        direction: 'Anti-horaire',
        pitLaneSide: 'Stands à droite',
        stats: '5.281 km · 16 Virages · 2 DRS',
      },
    },
    launchTip: "ATTENDS L'EXTINCTION DES FEUX ET ACCÉLÈRE POUR UN DÉPART CANON !",
    trackReadyLabel: 'PISTE PRÊTE',
    currentLap: 'ACTUEL',
    bestLap: 'MEILLEUR',
    drsOff: 'DRS OFF',
    drsReady: 'DRS PRÊT',
    drsOpen: 'DRS ACTIF',
    youLabel: 'VOUS',
    leaderLabel: 'LEADER',
    winnerBannerLabel: 'VAINQUEUR',
    paused: 'COURSE EN PAUSE',
    resume: 'Reprendre',
    restartRace: 'Recommencer',
    backToGarage: 'Retour Garage',
    steeringMode: 'Direction',
    steeringArrows: 'Flèches',
    steeringWheel: 'Volant',
    steeringTilt: 'Inclinaison',
    tiltSensitivity: 'Sensibilité Gyro',
    enableTiltSensor: 'Calibrer le Gyro',
    tiltActive: 'Gyro Actif',
    cameraMode: 'Caméra',
    cameraTcam: 'T-Cam',
    cameraCockpit: 'Cockpit',
    cameraChase: 'Arrière',
    cameraMotionLabel: 'Mouvement Caméra',
    tcamAdjustBtn: 'Régler T-Cam',
    tcamAdjustTitle: 'POSITION T-CAM',
    tcamHeightLabel: 'Hauteur',
    tcamDepthLabel: 'Distance / Profondeur',
    tcamPitchLabel: 'Inclinaison (Pitch)',
    tcamResetDefault: 'Réinitialiser par défaut',
    tcamDoneBtn: 'Terminé',
    photoModeBtn: 'Mode Photo',
    photoModeLanDisabled: 'Indisponible en course LAN',
    photoModeRotate: 'Tourner',
    photoModePan: 'Déplacer',
    photoModeHeight: 'Hauteur',
    photoModeTilt: 'Inclinaison',
    photoModeHideUi: 'Masquer',
    photoModeShowUi: 'Afficher',
    photoModeCapture: 'Capturer',
    photoModeSaved: 'Enregistrée',
    photoModeReset: 'Reset',
    photoModeBack: 'Retour',
    continueRace: 'DÉMARRER COURSE',
    languageLabel: 'Langue',
    soundLabel: 'Son Moteur',
    musicVolumeLabel: 'Volume Musique',
    mutedLabel: 'Muet',
    racingLineLabel: 'Trajectoire',
    aiLabelsLabel: 'Étiquettes pilotes IA',
    graphicsTitle: 'Graphismes',
    graphicsPresetLow: 'Bas',
    graphicsPresetMedium: 'Moyen',
    graphicsPresetHigh: 'Élevé',
    graphicsResLabel: 'Résolution',
    graphicsResLow: 'Basse',
    graphicsResNormal: 'Normale',
    graphicsResHigh: 'Élevée',
    graphicsShadowsLabel: 'Ombres',
    graphicsFpsLabel: 'Limite FPS',
    haloLabel: 'Halo de Cockpit',
    haloActiveHint: 'Halo Actif',
    haloClassicHint: 'F1 Classique (Cockpit Ouvert)',
    on: 'OUI',
    off: 'NON',
    perfectLaunch: 'DÉPART PARFAIT !',
    goodLaunch: 'BON DÉPART !',
    jumpStart: 'PATINAGE AU DÉPART',
    raceFinished: 'DRAPEAU À DAMIER',
    finalStandings: 'CLASSEMENT FINAL',
    posHeader: 'POS',
    driverHeader: 'PILOTE',
    teamHeader: 'ÉCURIE',
    gapHeader: 'TEMPS / ÉCART',
    bestLapHeader: 'MEILLEUR TOUR',
    raceAgain: 'Rejouer',
    rotateHint: 'Optimisé pour le mode paysage',
    offTrackWarning: 'HORS PISTE',
    kphLabel: 'KM/H',
    rpmLabel: 'TR/M',
    tireCompoundLabel: 'Pneus',
    tireSoft: 'Tendre',
    tireMedium: 'Médium',
    tireHard: 'Dur',
    tireIntermediate: 'Inter',
    tireWet: 'Pluie',
    tireGripLabel: 'Adhérence',
    tireDurabilityLabel: 'Endurance',
    pitLimiter: 'LIMITEUR STAND',
    pitBoxPrompt: 'ARRÊT AU STAND',
    pitServicing: 'ARRÊT STAND',
    pitSelectTire: 'CHOISIR PNEUS',
    pitExitGo: 'STAND OK · GO !',
    formationBadge: 'TOUR DE FORMATION',
    formationSkip: 'PASSER',
    formationSpeedLimit: 'LIMITE',
    formationOverspeed: 'RALENTIR',
    formationGridPrompt: 'ARRÊT SUR EMPLACEMENT',
    formationInBox: 'EN PLACE · PRÊT',
    formationWarmup: 'TEMP. PNEUS',
    drsModeLabel: 'Activation DRS',
    drsAuto: 'Automatique',
    drsManual: 'Manuel',
    pitStopModeLabel: 'Mode Arrêt Stand',
    pitModeManual: 'Manuel',
    pitModeAuto: 'Automatique',
    pitConfirmTire: 'CONFIRMER',
    pitTapGreenHint: 'TOUCHEZ LE PNEU VERT',
    pitFastBonus: 'ARRÊT RAPIDE !',
    pitRecordBonus: 'ARRÊT RECORD !',
    pitDoneLabel: 'PRÊT',
    settingsTabGraphics: 'Graphismes',
    settingsTabControls: 'Contrôles',
    settingsTabGameplay: 'Stand / Jeu',
    settingsTabAudio: 'Audio',
    settingsTabGeneral: 'Général',
    settingsResetDefaults: 'Réinitialiser',
    settingsResetConfirm: 'Confirmer ?',
    settingsResetDone: 'Valeurs réinitialisées',
    settingsVersionLabel: 'Version',
    pitModeAutoHint: 'Arrêt automatique de 2,4s',
    pitModeManualHint: 'Mini-jeu tactile à 4 pneus',
    audioSfxHint: 'Gère moteur, clics et pistolet pneumatique',
    rearViewLabel: 'Rétroviseur',
    weatherModeLabel: 'Météo',
    weatherDry: 'Sec',
    weatherRain: 'Pluie',
    weatherDynamic: 'Dynamique',
    trackDry: 'SEC',
    trackDamp: 'HUMIDE',
    trackWet: 'MOUILLÉ',
    startingTireLabel: 'Pneu de départ',
    initialTrackDry: 'Piste Sèche',
    initialTrackDamp: 'Piste Humide',
    initialTrackWet: 'Pluie · Piste Mouillée',
    aiDifficultyLabel: "Difficulté de l'IA",
    aiDifficultyEasy: 'Facile',
    aiDifficultyMedium: 'Moyen',
    aiDifficultyHard: 'Difficile',
    drivingModeLabel: 'Style de Conduite',
    drivingModeArcade: 'ARCADE',
    drivingModeSimulator: 'SIMULATEUR',
    drivingModeArcadeHint: 'Adhérence accessible et stabilité assistée',
    drivingModeSimulatorHint: 'Transfert de masse, freinage et traction réalistes',
    simTuneBtn: 'Régler les paramètres',
    simPhysicsTitle: 'Physique du Simulateur',
    simPhysicsSubtitle: 'Réglages directs pour le mode Simulateur avec valeurs exactes',
    simResetDefaults: 'Réinitialiser',
    simParamMass: 'Masse de la Monoplace',
    simParamMassHint: 'Inertie, poids au freinage et appui du châssis',
    simParamCom: 'Centre de Masse (Avant)',
    simParamComHint: 'Répartition avant entre précision d’entrée et stabilité arrière',
    simParamDownforce: 'Aérodynamique / Appui',
    simParamDownforceHint: 'Appui vertical proportionnel au carré de la vitesse',
    simParamRearGrip: 'Adhérence Latérale Arrière',
    simParamRearGripHint: 'Tenue latérale du train arrière en courbes rapides',
    simParamRearTraction: 'Motricité Arrière à l’Accélération',
    simParamRearTractionHint: 'Grip arrière à l’accélération avec fort angle de braquage',
    simParamBrakeTransfer: 'Transfert de Masse au Freinage',
    simParamBrakeTransferHint: 'Délestage arrière et survirage en freinant en appui',
    simParamOversteer: 'Survirage',
    simParamOversteerHint: 'Intensité de rotation dès la perte d’adhérence arrière',
    simParamRecovery: 'Reprise Gaz + Contre-braquage',
    simParamRecoveryHint: 'Aide au rattrapage en dosant gaz et contre-braquage',
    simParamBrakeBias: 'Répartition Freins (Av / Ar)',
    simParamBrakeBiasHint: 'Part de freinage avant face au délestage arrière',
    simParamSuspension: 'Fermeté des Suspensions',
    simParamSuspensionHint: 'Tenue anti-plongée, anti-roulis et réactivité du châssis',
    setupLabel: 'Réglage',
    setupTitle: 'RÉGLAGE MONOPLACE',
    setupAeroLabel: 'Appui aéro',
    setupAeroHint: 'Vitesse de pointe ↔ Adhérence & pluie',
    setupGearingLabel: 'Boîte / Vitesse max',
    setupGearingHint: 'Relance ↔ Vitesse maximale',
    setupTiresLabel: 'Pneumatiques',
    setupTiresHint: 'Endurance ↔ Agilité en courbe',
    setupLow: 'Faible',
    setupBalanced: 'Équilibré',
    setupHigh: 'Élevé',
    setupShort: 'Courte',
    setupLong: 'Longue',
    setupReset: 'Réinitialiser',
    setupBrakeBalanceLabel: 'Répart. freinage',
    setupBrakeBalanceHint: 'Rotation arrière ↔ Stabilité avant',
    setupBrakeRear: 'Arrière',
    setupBrakeFront: 'Avant',
    setupFuelLabel: 'Carburant',
    setupFuelHint: 'Rythme léger ↔ Autonomie',
    setupFuelLight: 'Léger',
    setupFuelStandard: 'Standard',
    setupFuelHeavy: 'Plein',
    menuCareer: 'CARRIÈRE',
    menuChampionship: 'CHAMPIONNAT',
    menuSimpleRace: 'COURSE LIBRE',
    menuLan: 'MULTIJOUEUR LAN',
    menuGarage: 'GARAGE',
    menuSettings: 'PARAMÈTRES',
    pilotLabel: 'PILOTE',
    youDriverName: 'VOUS',
    pointsLabel: 'POINTS',
    circuitsAvailableLabel: '24 CIRCUITS DISPONIBLES',
    carLabel: 'MONOPLACE',
    compoundLabel: 'GOMME',
    raceBtn: 'COURIR',
    careerTitle: 'MODE CARRIÈRE',
    careerDesc: 'Affrontez les 24 circuits officiels pour remporter le titre mondial.',
    careerSelectSeat: 'Choisir Écurie & Pilote',
    careerStartBtn: 'LANCER CARRIÈRE',
    careerContinueBtn: 'COURIR MANCHE',
    careerResetBtn: 'Relancer Carrière',
    careerCompletedTitle: 'SAISON TERMINÉE',
    roundLabel: 'MANCHE',
    nextGpLabel: 'PROCHAIN GRAND PRIX',
    calendarLabel: 'Calendrier',
    standingsDriversLabel: 'Pilotes',
    standingsTeamsLabel: 'Écuries',
    championshipTitle: 'CHAMPIONNAT',
    championshipFormatLabel: 'Durée de Saison',
    champ25Label: '25% (6 courses)',
    champ50Label: '50% (12 courses)',
    champ100Label: '100% (24 courses)',
    champ25Desc: 'Choisissez librement 6 pistes parmi les 24 circuits',
    champ50Desc: 'Choisissez librement 12 pistes parmi les 24 circuits',
    champ100Desc: 'Saison complète de 24 courses dans l’ordre officiel',
    champSelectTracksLabel: 'Choisir les Circuits',
    champSelectedCount: 'Sélectionnés',
    champFillOfficial: 'Ordre Officiel',
    champClearTracks: 'Effacer',
    champStartBtn: 'LANCER CHAMPIONNAT',
    champContinueBtn: 'COURIR MANCHE',
    champNewBtn: 'Nouveau Championnat',
    champCompletedTitle: 'CHAMPIONNAT TERMINÉ',
    simpleRaceTitle: 'COURSE LIBRE',
    simpleRaceDesc: 'Choisissez un des 24 circuits, les tours, la météo et les pneus.',
    garageTabTeam: 'Écurie & Pilote',
    garageTabSetup: 'Réglage & Pneus',
    editFullGridBtn: 'Éditer la Grille (10 Écuries)',
    selectTrackBtn: 'Choisir Circuit',
    nextRoundCta: 'Manche Suivante',
    winnerLabel: 'Vainqueur',
    ptsShort: 'PTS',
    backBtn: 'RETOUR',
    garageTabGrid: 'Grille (10)',
    qualifyingTitle: 'QUALIFICATIONS',
    qualifyingBadge: 'QUALIFS · 1 TOUR LANCÉ',
    qualifyingSubtitle: 'Un tour rapide fixe la grille de départ des 20 voitures',
    qualifyingYourPos: 'PLACE SUR GRILLE',
    startQualifyingBtn: 'QUALIFS',
    goToRaceBtn: 'ALLER EN COURSE',
    timeTrialBadge: 'TEST BARCELONE · CIBLE',
    trialTitle: "TEST D'ENTRÉE F1",
    trialDesc: 'Battez le chrono cible à Barcelone au volant de la plus faible auto pour décrocher un baquet.',
    trialAssignedCar: 'Auto de Test',
    trialTargetTimeLabel: 'Temps Cible',
    trialStartBtn: 'LANCER TEST',
    trialRetryBtn: 'RÉESSAYER',
    trialPassTitle: 'TEST RÉUSSI !',
    trialPassDesc: 'Superbe tour ! Deux écuries de fond de grille vous proposent un contrat.',
    trialFailTitle: 'CHRONO MANQUÉ',
    trialFailDesc: 'Temps cible non battu. Ajustez vos réglages et réessayez.',
    trialViewOffersBtn: 'VOIR OFFRES',
    initialOffersTitle: 'PREMIÈRES OFFRES DE CONTRAT',
    initialOffersDesc: 'Choisissez votre écurie pour débuter la saison de 24 courses.',
    midSeasonOffersTitle: 'OFFRES DE MI-SAISON',
    endSeasonOffersTitle: 'OFFRES DE FIN DE SAISON',
    offersDesc: 'Votre Note de Pilote attire les équipes. Prolongez ou changez d’écurie.',
    signContractBtn: 'SIGNER',
    renewContractBtn: 'PROLONGER',
    renewalBadge: 'PROLONG.',
    newOfferBadge: 'OFFRE',
    driverRatingLabel: 'NOTE',
    seasonLabel: 'SAISON',
    objectivesTitle: 'OBJECTIFS DE COURSE',
    objFinishPosPrefix: 'Finir P',
    objBeatTeammate: 'Battre Coéquipier',
    objCompletedLabel: 'RÉUSSI',
    objMissedLabel: 'MANQUÉ',
    tierBackmarker: 'Fond de Grille',
    tierMidfield: 'Milieu de Peloton',
    tierUpperMidfield: 'Haut du Peloton',
    tierTop: 'Écurie de Pointe',
    lastReviewLabel: 'Dernière Course',
    nextSeasonBtn: 'SAISON SUIVANTE',
    createDriverTitle: 'Créer votre Pilote',
    driverFirstNameLabel: 'Prénom',
    driverLastNameLabel: 'Nom',
    driverCodeLabel: 'Sigle (3 lettres)',
    driverNumberLabel: 'Numéro (1-99)',
    customDriverRequiredMsg: 'Saisissez prénom, nom, sigle (3 lettres) et numéro (1-99).',
    liveTimingTitle: 'CHRONOS EN DIRECT',
    flagLabel: 'Drapeau',
    teamFlagLabel: 'Drapeau Écurie',
    driverFlagLabel: 'Drapeau Pilote',
    selectCountryTitle: 'Choisir Pays / Drapeau',
    searchCountryPlaceholder: 'Rechercher pays ou code...',
    noCountriesFound: 'Aucun pays trouvé',
    profileTitle: 'PROFIL DU JOUEUR',
    profileDefaultName: 'Joueur',
    playerNameLabel: 'Nom / Surnom',
    playerNamePlaceholder: 'Entrez votre nom ou surnom...',
    playerFlagLabel: 'Drapeau',
    statsTitle: 'STATISTIQUES CUMULÉES',
    statRacesPlayed: 'Courses Disputées',
    statWins: 'Victoires',
    statPodiums: 'Podiums',
    statPoles: 'Pole Positions',
    statTotalPoints: 'Points Totaux',
    statFastestLaps: 'Meilleurs Tours',
    statChampionshipsWon: 'Championnats Gagnés',
    avatarUploadBtn: 'Photo Galerie',
    avatarRestoreHelmetBtn: 'Restaurer Casque',
    avatarRecommendedSize: 'Recommandé : 512x512 px · Carré 1:1 · JPG ou PNG',
    avatarLoadError: 'Impossible de charger l\'image. Utilisez JPG ou PNG.',
    helmetColorLabel: 'Couleur du Casque',
    podiumTitle: 'CÉRÉMONIE DU PODIUM',
    podiumYourResult: 'VOTRE CLASSEMENT',
    podiumContinueBtn: 'VOIR LES RÉSULTATS',
    podiumWinnerLabel: 'VAINQUEUR',
    statsTabTotal: 'TOTAL',
    clearStatsBtn: 'Effacer Statistiques',
    clearStatsConfirmTitle: 'Effacer les Statistiques ?',
    clearStatsConfirmDesc:
      'Choisissez de réinitialiser uniquement le mode actuel ou toutes les statistiques. Votre nom, drapeau et photo restent intacts.',
    clearStatsCurrentModeBtn: 'Réinitialiser Ce Mode',
    clearStatsAllModesBtn: 'Tout Effacer',
    cancelBtn: 'Annuler',
    carPaintLabel: 'Peinture Voiture',
    primaryColorLabel: 'Carrosserie',
    secondaryColorLabel: 'Ailerons & Bandes',
    accentColorLabel: 'Détails',
    resetPaintBtn: 'Réinitialiser',
    careerHubTab: 'Carrière',
    reputationLabel: 'RÉPUTATION',
    reputationTiers: {
      rookie: 'Débutant',
      challenger: 'Challenger',
      contender: 'Prétendant',
      factory_ace: 'Pilote Usine',
      legend: 'Légende GP',
    },
    mentorLabel: 'MENTOR DE PILOTAGE',
    mentorRole: 'Coach Piste',
    mentorTrialTip:
      'Freinez droit avant le virage 1, soignez la corde du virage 3 et dosez l’accélérateur en sortie de dernière chicane.',
    mentorTopicLabels: {
      braking: 'Freinage',
      tires: 'Pneus',
      corners: 'Virages',
      pace: 'Rythme',
    },
    mentorTrackBriefs: {
      street_precision:
        'Murs proches : privilégiez des freinages progressifs sans bloquer et des sorties propres sur les lignes droites.',
      high_speed_braking:
        'Gros freinages en bout de ligne droite : freinez fort en ligne droite puis relâchez doucement vers la corde.',
      aero_sweepers:
        'Courbes rapides exigeantes : gardez un braquage fluide pour préserver les pneus avant en fin de relais.',
      traction_technical:
        'Tracé technique de motricité : soyez patient sur l’accélérateur en sortie d’épingle pour éviter le patinage.',
    },
    mentorWetAddendum:
      'Piste humide : freinez 15 % plus tôt, évitez les vibreurs glissants et accélérez progressivement.',
    mentorTopicTips: {
      braking:
        'Freinez à pleine pression roues droites, puis relâchez progressivement en engageant le virage vers la corde.',
      tires:
        'Évitez le patinage en rapports courts ; un pilotage propre économise jusqu’à 20 % d’usure pneumatique.',
      corners:
        'Dans les enchaînements, sacrifiez légèrement la première entrée pour optimiser la relance vers la ligne droite.',
      pace:
        'Posez votre rythme sur les 2 premiers tours et utilisez le DRS dans les zones clés plutôt que de forcer hors trajectoire.',
    },
    mentorReactions: {
      podium_masterclass:
        'Course magistrale : freinages précis et rythme solide jusqu’au podium. Tout le paddock vous observe.',
      points_breakthrough:
        'Belle entrée dans les points ! Bonne lecture des virages et relances propres converties en résultat.',
      charge_through_pack:
        'Superbe remontée dans le peloton. Gardez ce sang-froid au freinage pour viser encore plus haut.',
      tire_whisperer:
        'Gestion exemplaire des pneus. Votre douceur au volant et votre motricité ont préservé l’adhérence.',
      clean_precision:
        'Pilotage très propre dans les limites de la piste : rythme régulier devant votre équipier.',
      offtrack_warning:
        'Bon rythme mais trop de sorties hors-piste ont cassé votre cadence. Anticipez légèrement les freinages lents.',
      high_tire_wear:
        'Pneus fortement sollicités. Adoucissez le braquage en appui rapide et dosez l’accélérateur en sortie.',
      missed_targets:
        'Course compliquée ; recentrez-vous sur vos repères de freinage et protégez la motricité en sortie.',
      solid_progress:
        'Relais solide. Continuez d’affiner le dégressif au freinage et les sorties propres pour progresser.',
    },
    managerLabel: 'AGENT / MANAGER',
    managerRole: 'Contrats & Réputation',
    managerSeatStatusLabel: 'Statut du Baquet',
    managerSeatStatuses: {
      secured: 'Sécurisé',
      solid: 'Dans les Temps',
      at_risk: 'Sous Surveillance',
    },
    managerNextReviewLabel: 'Prochaine Fenêtre Contrats',
    managerSeasonGoalLabel: 'Objectif de Saison',
    managerGoalPointsText: 'Points',
    managerGoalStandingText: 'Top Classement',
    managerGoalMateText: 'Battre Équipier',
    managerOfferReasons: {
      team_renewal: 'Prolongation appuyée par la confiance de l’équipe',
      rookie_seat: 'Contrat débutant obtenu après le test de Barcelone',
      rating_upgrade: 'Offre débloquée via votre Note et Réputation',
      sponsor_backing: 'Baquet prioritaire négocié grâce aux Sponsors',
    },
    managerTrialNote:
      'Battez le chrono cible à Barcelone et je vous présenterai deux contrats officiels plus votre premier sponsor.',
    managerActiveNote:
      'Des courses propres, vos objectifs et vos sponsors augmentent votre Réputation pour rejoindre de meilleures écuries.',
    sponsorsLabel: 'SPONSORS CARRIÈRE',
    sponsorsActiveCount: 'Actifs',
    sponsorSignBtn: 'Choisir',
    sponsorActiveBadge: 'ACTIF',
    sponsorLockedPrefix: 'Requiert',
    sponsorCompletedTimes: 'Complété',
    sponsorGoals: {
      clean_finish: 'Terminer 2 courses propres (max 3 hors-piste)',
      tire_care: 'Finir avec ≤68 % d’usure pneus et course propre',
      gain_positions: 'Gagner +3 places sur la grille (ou gagner depuis la 1re ligne)',
      score_points: 'Marquer des points (Top 10) deux fois',
      podium_finish: 'Décrocher un Podium (P1–P3)',
      win_or_fastest_lap: 'Gagner la course (P1) ou signer le Meilleur Tour',
    },
    sponsorRewardPrefix: 'Bonus',
    sponsorUnlocks: {
      pro_helmets: 'Débloque Casques Pro',
      second_sponsor_slot: 'Débloque 2e Emplacement Sponsor',
      manager_fast_track: 'Débloque Contrats Prioritaires',
      prestige_crest: 'Débloque Blason Or (+20 % REP)',
    },
    proHelmetUnlockedNote: 'Casques Pro débloqués',
    rdTabLabel: 'R&D',
    rdTitle: 'DÉVELOPPEMENT & R&D',
    rdEngineerLabel: 'CHEF R&D',
    rdEngineerRole: 'Ingénieure en Chef Aéro & Développement',
    rdBudgetLabel: 'Budget R&D',
    rdRemainingLabel: 'Disponible',
    rdPackagesLabel: 'Paquets',
    rdSpecLabel: 'Spécification',
    rdInDevelopmentLabel: 'Prochain paquet en soufflerie',
    rdProgramCompleteLabel: 'Programme de développement terminé',
    rdInstallBtn: 'Installer',
    rdPassBtn: 'Reporter',
    rdInstalledBadge: 'INSTALLÉ',
    rdAvailableBadge: 'PRÊT',
    rdSkippedBadge: 'REPORTÉ',
    rdInsufficientBudget: 'Hors budget',
    rdNoPackagesYet: 'L’usine finalise le premier paquet de développement.',
    rdRoundTag: 'R',
    rdCategoryNames: {
      front_wing: 'Aileron avant',
      floor: 'Fond plat',
      diffuser: 'Diffuseur',
      cooling: 'Refroidissement',
      suspension: 'Suspension',
      brakes: 'Freins',
      gearbox: 'Boîte de vitesses',
      bodywork: 'Carrosserie',
    },
    rdArrivalNotes: {
      front_wing: [
        'Nouveaux endplates et volets issus de la CFD pour calmer l’air sale à l’avant.',
        'Profil principal revisité pour affiner l’écoulement dans les enchaînements.',
      ],
      floor: [
        'Nouvelles dérives de fond plat validées en soufflerie pour stabiliser le flux sur les vibreurs.',
        'Bord de fond plat renforcé pour une assiette aérodynamique plus régulière.',
      ],
      diffuser: [
        'Cloisonnements du diffuseur revus pour lisser le flux sortant et apaiser le sillage.',
        'Angles de rampe mis à jour pour plus de constance en peloton.',
      ],
      cooling: [
        'Nouvelles ouïes de radiateur pour élargir la marge thermique par forte chaleur.',
        'Écopes latérales révisées pour stabiliser la température moteur.',
      ],
      suspension: [
        'Carénages de triangles affinés pour améliorer le ressenti châssis.',
        'Tringlerie pushrod mise à jour pour une meilleure constance sur revêtement bosselé.',
      ],
      brakes: [
        'Nouvelles écopes de frein en carbone pour stabiliser la température des disques.',
        'Conduits d’étrier revus pour une usure thermique prévisible.',
      ],
      gearbox: [
        'Carter de boîte carbone mis à jour pour renforcer la fiabilité arrière.',
        'Nouveau bouclier thermique de différentiel pour les longues courses.',
      ],
      bodywork: [
        'Capot moteur affiné pour alimenter proprement le beam wing.',
        'Aileron de requin révisé pour limiter les décrochements de flux.',
      ],
    },
    rdApprovedNotes: {
      front_wing: 'Paquet monté et aligné au garage.',
      floor: 'Nouveau fond plat installé et vérifié.',
      diffuser: 'Diffuseur arrière fixé et contrôlé.',
      cooling: 'Carrosserie de refroidissement installée, test thermique validé.',
      suspension: 'Suspension mise à jour et réglée.',
      brakes: 'Écopes de frein installées, capteurs vérifiés.',
      gearbox: 'Boîte mise à jour, pression hydraulique validée.',
      bodywork: 'Panneaux ajustés et prêts pour la piste.',
    },
    rdSeasonStartMsg: 'Bienvenue dans le programme usine. Le budget définit le nombre de paquets validables cette saison.',
    rdSkippedMsg: 'Compris, ce paquet est mis de côté pour préserver le budget.',
    rdNarrativeNote: 'Gestion d’équipe & immersion uniquement (aucun impact sur la physique).',
    careerHistoryTitle: 'Historique des saisons',
    careerHistoryEmpty: 'Terminez votre première saison pour alimenter l’historique.',
    careerHistorySeasonPrefix: 'S',
    careerHistoryWinsLabel: 'V',
    careerHistoryPodiumsLabel: 'POD',
    careerHistoryUpgradesLabel: 'R&D',
  },
};

export function detectBrowserLanguage(): LanguageCode {
  if (typeof navigator === 'undefined') return 'en';
  const langs = navigator.languages?.length ? navigator.languages : [navigator.language];
  for (const raw of langs) {
    if (!raw) continue;
    const code = raw.toLowerCase().slice(0, 2);
    if (code === 'es' || code === 'pt' || code === 'it' || code === 'de' || code === 'fr' || code === 'en') {
      return code;
    }
  }
  return 'en';
}

const SETTINGS_STORAGE_KEY = 'apex_formula_gp_settings_v1';

export const DEFAULT_TCAM_OFFSET: TcamOffsetConfig = {
  height: 0,
  depth: 0,
  pitch: 0,
};

// Internal calibrated T-CAM base (+2 cm height, -14 cm depth, +1.0 deg pitch); UI sliders adjust relatively around 0,0,0
export const TCAM_INTERNAL_OFFSET_BASE: TcamOffsetConfig = {
  height: 0.02,
  depth: -0.14,
  pitch: 1.0,
};

export function resolveTcamOffset(ui?: TcamOffsetConfig): TcamOffsetConfig {
  const u = ui ?? DEFAULT_TCAM_OFFSET;
  return {
    height: TCAM_INTERNAL_OFFSET_BASE.height + (u.height ?? 0),
    depth: TCAM_INTERNAL_OFFSET_BASE.depth + (u.depth ?? 0),
    pitch: TCAM_INTERNAL_OFFSET_BASE.pitch + (u.pitch ?? 0),
  };
}

export const DEFAULT_SIM_PHYSICS: SimPhysicsConfig = {
  massKg: 800,
  comFrontBias: 0.525,
  downforceScale: 1.0,
  rearGripScale: 1.0,
  rearTractionScale: 1.0,
  brakeTransferScale: 1.0,
  oversteerWhipScale: 1.0,
  recoveryCatchScale: 1.0,
  brakeFrontBias: 0.55,
  suspensionStiffness: 1.0,
};

// Internal calibrated Simulation base; UI sliders adjust relatively around DEFAULT_SIM_PHYSICS
export const SIM_INTERNAL_PHYSICS_BASE: SimPhysicsConfig = {
  massKg: 880,
  comFrontBias: 0.525,
  downforceScale: 1.38,
  rearGripScale: 1.35,
  rearTractionScale: 1.0,
  brakeTransferScale: 0.735,
  oversteerWhipScale: 1.0925,
  recoveryCatchScale: 1.2,
  brakeFrontBias: 0.58,
  suspensionStiffness: 1.15,
};

export function resolveSimPhysics(ui?: SimPhysicsConfig): SimPhysicsConfig {
  const u = ui ?? DEFAULT_SIM_PHYSICS;
  const base = SIM_INTERNAL_PHYSICS_BASE;
  return {
    massKg: base.massKg * (u.massKg / DEFAULT_SIM_PHYSICS.massKg),
    comFrontBias: Math.max(
      0.46,
      Math.min(0.58, base.comFrontBias + (u.comFrontBias - DEFAULT_SIM_PHYSICS.comFrontBias))
    ),
    downforceScale: base.downforceScale * (u.downforceScale / DEFAULT_SIM_PHYSICS.downforceScale),
    rearGripScale: base.rearGripScale * (u.rearGripScale / DEFAULT_SIM_PHYSICS.rearGripScale),
    rearTractionScale:
      base.rearTractionScale * (u.rearTractionScale / DEFAULT_SIM_PHYSICS.rearTractionScale),
    brakeTransferScale:
      base.brakeTransferScale * (u.brakeTransferScale / DEFAULT_SIM_PHYSICS.brakeTransferScale),
    oversteerWhipScale:
      base.oversteerWhipScale * (u.oversteerWhipScale / DEFAULT_SIM_PHYSICS.oversteerWhipScale),
    recoveryCatchScale:
      base.recoveryCatchScale * (u.recoveryCatchScale / DEFAULT_SIM_PHYSICS.recoveryCatchScale),
    brakeFrontBias: Math.max(
      0.48,
      Math.min(0.66, base.brakeFrontBias + (u.brakeFrontBias - DEFAULT_SIM_PHYSICS.brakeFrontBias))
    ),
    suspensionStiffness:
      base.suspensionStiffness *
      (u.suspensionStiffness / DEFAULT_SIM_PHYSICS.suspensionStiffness),
  };
}

export const GRAPHICS_PRESET_DEFAULTS: Record<GraphicsPreset, GraphicsConfig> = {
  low: {
    preset: 'low',
    resolutionScale: 'low',
    shadowsEnabled: false,
    fpsLimit: 30,
  },
  medium: {
    preset: 'medium',
    resolutionScale: 'normal',
    shadowsEnabled: true,
    fpsLimit: 60,
  },
  high: {
    preset: 'high',
    resolutionScale: 'high',
    shadowsEnabled: true,
    fpsLimit: 60,
  },
};

export const DEFAULT_GRAPHICS_CONFIG: GraphicsConfig = GRAPHICS_PRESET_DEFAULTS.medium;

const SIM_PHYSICS_BASE_VERSION = 3;
const TCAM_OFFSET_BASE_VERSION = 1;
const PIT_STOP_MODE_DEFAULT_VERSION = 1;
const PIT_MODE_EXPLICIT_KEY = 'formula_reborn_pit_mode_explicit_v1';

export function markPitStopModeUserSet(): void {
  try {
    localStorage.setItem(PIT_MODE_EXPLICIT_KEY, '1');
  } catch {
    // Ignore storage quota errors
  }
}

export function getDefaultGameSettings(lang?: LanguageCode): GameSettings {
  return {
    language: lang ?? detectBrowserLanguage(),
    circuitId: 'melbourne',
    steeringMode: 'arrows',
    cameraMode: 'tcam',
    tcamOffset: { ...DEFAULT_TCAM_OFFSET },
    cameraMotionEnabled: true,
    tiltSensitivity: 1.4,
    soundEnabled: true,
    musicVolume: 1.0,
    racingLineEnabled: true,
    haloEnabled: true,
    aiLabelsEnabled: true,
    graphics: { ...DEFAULT_GRAPHICS_CONFIG },
    tireCompound: 'soft',
    drsMode: 'auto',
    pitStopMode: 'auto',
    weatherMode: 'dry',
    aiDifficulty: 'medium',
    drivingMode: 'arcade',
    simPhysics: { ...DEFAULT_SIM_PHYSICS },
    carSetup: {
      aero: 'balanced',
      gearing: 'balanced',
      tires: 'balanced',
      brakeBalance: 'balanced',
      fuelLoad: 'standard',
    },
  };
}

function clampSimNum(val: unknown, min: number, max: number, fallback: number, decimals: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  const clamped = Math.max(min, Math.min(max, val));
  const factor = Math.pow(10, decimals);
  return Math.round(clamped * factor) / factor;
}

export function loadSavedSettings(): GameSettings {
  const detectedLang = detectBrowserLanguage();
  const defaults = getDefaultGameSettings(detectedLang);
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<GameSettings> & {
      simPhysicsBaseVersion?: number;
      tcamBaseVersion?: number;
      pitStopModeDefaultVersion?: number;
    };
    const hasMigratedSimBase = parsed.simPhysicsBaseVersion === SIM_PHYSICS_BASE_VERSION;
    const hasMigratedTcamBase = parsed.tcamBaseVersion === TCAM_OFFSET_BASE_VERSION;
    const hasExplicitPitMode =
      parsed.pitStopModeDefaultVersion === PIT_STOP_MODE_DEFAULT_VERSION ||
      localStorage.getItem(PIT_MODE_EXPLICIT_KEY) === '1';
    const rawSetup = parsed.carSetup;
    return {
      language:
        parsed.language && ['en', 'es', 'pt', 'it', 'de', 'fr'].includes(parsed.language)
          ? parsed.language
          : detectedLang,
      circuitId:
        parsed.circuitId && ['austria', 'interlagos', 'hungaroring', 'spa', 'monaco', 'austin', 'monza', 'suzuka', 'silverstone', 'mexico', 'shanghai', 'melbourne', 'bahrain', 'barcelona', 'baku', 'canada', 'zandvoort', 'singapore', 'sepang', 'hockenheim', 'paulRicard', 'portimao', 'istanbul', 'abuDhabi'].includes(parsed.circuitId)
          ? parsed.circuitId
          : defaults.circuitId,
      steeringMode:
        parsed.steeringMode && ['arrows', 'wheel', 'tilt'].includes(parsed.steeringMode)
          ? parsed.steeringMode
          : defaults.steeringMode,
      cameraMode:
        parsed.cameraMode && ['tcam', 'cockpit', 'chase'].includes(parsed.cameraMode)
          ? parsed.cameraMode
          : defaults.cameraMode,
      tcamOffset: hasMigratedTcamBase
        ? {
            height:
              typeof parsed.tcamOffset?.height === 'number' &&
              Number.isFinite(parsed.tcamOffset.height)
                ? Math.max(-0.3, Math.min(0.35, Math.round(parsed.tcamOffset.height * 100) / 100))
                : defaults.tcamOffset.height,
            depth:
              typeof parsed.tcamOffset?.depth === 'number' &&
              Number.isFinite(parsed.tcamOffset.depth)
                ? Math.max(-0.45, Math.min(0.45, Math.round(parsed.tcamOffset.depth * 100) / 100))
                : defaults.tcamOffset.depth,
            pitch:
              typeof parsed.tcamOffset?.pitch === 'number' &&
              Number.isFinite(parsed.tcamOffset.pitch)
                ? Math.max(-8, Math.min(8, Math.round(parsed.tcamOffset.pitch * 10) / 10))
                : defaults.tcamOffset.pitch,
          }
        : { ...DEFAULT_TCAM_OFFSET },
      cameraMotionEnabled:
        typeof parsed.cameraMotionEnabled === 'boolean'
          ? parsed.cameraMotionEnabled
          : defaults.cameraMotionEnabled,
      tiltSensitivity:
        typeof parsed.tiltSensitivity === 'number' && parsed.tiltSensitivity >= 0.6 && parsed.tiltSensitivity <= 2.6
          ? parsed.tiltSensitivity
          : defaults.tiltSensitivity,
      soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : defaults.soundEnabled,
      musicVolume:
        typeof parsed.musicVolume === 'number' && parsed.musicVolume >= 0 && parsed.musicVolume <= 1
          ? Math.round(parsed.musicVolume * 100) / 100
          : defaults.musicVolume,
      racingLineEnabled:
        typeof parsed.racingLineEnabled === 'boolean' ? parsed.racingLineEnabled : defaults.racingLineEnabled,
      haloEnabled:
        typeof parsed.haloEnabled === 'boolean' ? parsed.haloEnabled : defaults.haloEnabled,
      aiLabelsEnabled:
        typeof parsed.aiLabelsEnabled === 'boolean'
          ? parsed.aiLabelsEnabled
          : defaults.aiLabelsEnabled,
      graphics: {
        preset:
          parsed.graphics?.preset &&
          ['low', 'medium', 'high'].includes(parsed.graphics.preset)
            ? (parsed.graphics.preset as GraphicsPreset)
            : defaults.graphics.preset,
        resolutionScale:
          parsed.graphics?.resolutionScale &&
          ['low', 'normal', 'high'].includes(parsed.graphics.resolutionScale)
            ? (parsed.graphics.resolutionScale as GraphicsResolutionScale)
            : defaults.graphics.resolutionScale,
        shadowsEnabled:
          typeof parsed.graphics?.shadowsEnabled === 'boolean'
            ? parsed.graphics.shadowsEnabled
            : defaults.graphics.shadowsEnabled,
        fpsLimit:
          parsed.graphics?.fpsLimit === 30 || parsed.graphics?.fpsLimit === 60
            ? (parsed.graphics.fpsLimit as GraphicsFpsLimit)
            : defaults.graphics.fpsLimit,
      },
      tireCompound:
        parsed.tireCompound && ['soft', 'medium', 'hard', 'intermediate', 'wet'].includes(parsed.tireCompound)
          ? parsed.tireCompound
          : defaults.tireCompound,
      drsMode:
        parsed.drsMode && ['auto', 'manual'].includes(parsed.drsMode)
          ? parsed.drsMode
          : defaults.drsMode,
      pitStopMode:
        hasExplicitPitMode &&
        parsed.pitStopMode &&
        ['manual', 'auto'].includes(parsed.pitStopMode)
          ? parsed.pitStopMode
          : defaults.pitStopMode,
      weatherMode:
        parsed.weatherMode && ['dry', 'rain', 'dynamic'].includes(parsed.weatherMode)
          ? parsed.weatherMode
          : defaults.weatherMode,
      aiDifficulty:
        parsed.aiDifficulty && ['easy', 'medium', 'hard'].includes(parsed.aiDifficulty)
          ? parsed.aiDifficulty
          : defaults.aiDifficulty,
      drivingMode:
        parsed.drivingMode && ['arcade', 'simulator'].includes(parsed.drivingMode)
          ? parsed.drivingMode
          : defaults.drivingMode,
      simPhysics: hasMigratedSimBase
        ? {
            massKg: clampSimNum(parsed.simPhysics?.massKg, 720, 960, DEFAULT_SIM_PHYSICS.massKg, 0),
            comFrontBias: clampSimNum(parsed.simPhysics?.comFrontBias, 0.48, 0.56, DEFAULT_SIM_PHYSICS.comFrontBias, 3),
            downforceScale: clampSimNum(parsed.simPhysics?.downforceScale, 0.6, 1.45, DEFAULT_SIM_PHYSICS.downforceScale, 2),
            rearGripScale: clampSimNum(parsed.simPhysics?.rearGripScale, 0.7, 1.35, DEFAULT_SIM_PHYSICS.rearGripScale, 2),
            rearTractionScale: clampSimNum(parsed.simPhysics?.rearTractionScale, 0.65, 1.35, DEFAULT_SIM_PHYSICS.rearTractionScale, 2),
            brakeTransferScale: clampSimNum(parsed.simPhysics?.brakeTransferScale, 0.4, 1.8, DEFAULT_SIM_PHYSICS.brakeTransferScale, 2),
            oversteerWhipScale: clampSimNum(parsed.simPhysics?.oversteerWhipScale, 0.4, 1.7, DEFAULT_SIM_PHYSICS.oversteerWhipScale, 2),
            recoveryCatchScale: clampSimNum(parsed.simPhysics?.recoveryCatchScale, 0.5, 1.6, DEFAULT_SIM_PHYSICS.recoveryCatchScale, 2),
            brakeFrontBias: clampSimNum(parsed.simPhysics?.brakeFrontBias, 0.5, 0.62, DEFAULT_SIM_PHYSICS.brakeFrontBias, 2),
            suspensionStiffness: clampSimNum(parsed.simPhysics?.suspensionStiffness, 0.6, 1.5, DEFAULT_SIM_PHYSICS.suspensionStiffness, 2),
          }
        : { ...DEFAULT_SIM_PHYSICS },
      carSetup: {
        aero:
          rawSetup?.aero && ['low', 'balanced', 'high'].includes(rawSetup.aero)
            ? rawSetup.aero
            : defaults.carSetup.aero,
        gearing:
          rawSetup?.gearing && ['short', 'balanced', 'long'].includes(rawSetup.gearing)
            ? rawSetup.gearing
            : defaults.carSetup.gearing,
        tires:
          rawSetup?.tires && ['low', 'balanced', 'high'].includes(rawSetup.tires)
            ? rawSetup.tires
            : defaults.carSetup.tires,
        brakeBalance:
          rawSetup?.brakeBalance && ['rear', 'balanced', 'front'].includes(rawSetup.brakeBalance)
            ? rawSetup.brakeBalance
            : defaults.carSetup.brakeBalance,
        fuelLoad:
          rawSetup?.fuelLoad && ['light', 'standard', 'heavy'].includes(rawSetup.fuelLoad)
            ? rawSetup.fuelLoad
            : defaults.carSetup.fuelLoad,
      },
    };
  } catch {
    return defaults;
  }
}

export function saveSettingsToStorage(settings: GameSettings): void {
  try {
    localStorage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({
        ...settings,
        simPhysicsBaseVersion: SIM_PHYSICS_BASE_VERSION,
        tcamBaseVersion: TCAM_OFFSET_BASE_VERSION,
        pitStopModeDefaultVersion: PIT_STOP_MODE_DEFAULT_VERSION,
      })
    );
  } catch {
    // Ignore storage quota errors
  }
}

const LAPS_STORAGE_KEY = 'formula_reborn_laps_v1';
const VALID_LAP_COUNTS: readonly LapCount[] = [1, 3, 5, 10, 15, 20, 25];

export function loadSavedLaps(): LapCount {
  try {
    const raw = localStorage.getItem(LAPS_STORAGE_KEY);
    if (!raw) return 3;
    const num = Number(raw) as LapCount;
    return VALID_LAP_COUNTS.includes(num) ? num : 3;
  } catch {
    return 3;
  }
}

export function saveLapsToStorage(laps: LapCount): void {
  try {
    localStorage.setItem(LAPS_STORAGE_KEY, String(laps));
  } catch {
    // Ignore storage quota errors
  }
}
