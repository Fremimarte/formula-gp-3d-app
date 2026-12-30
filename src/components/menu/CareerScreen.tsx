import {
  ArrowLeft,
  Award,
  Briefcase,
  Check,
  ChevronDown,
  History,
  Lock,
  MessageSquareQuote,
  Play,
  RotateCcw,
  ShieldCheck,
  Star,
  Target,
  Timer,
  Trophy,
  UserPlus,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  CAREER_MANAGER_NAME,
  CAREER_MENTOR_NAME,
  CAREER_SPONSORS,
  CIRCUIT_DRIVING_PROFILE,
  getManagerSeatStatus,
  getMaxSponsorSlots,
  getRecommendedMentorTopic,
  getReputationTierInfo,
  getSponsorDefinition,
  PRO_HELMET_PRESETS,
} from '../../data/careerProgression';
import { CIRCUIT_COUNTRY_CODE, getCountryName } from '../../data/countries';
import {
  BARCELONA_TRIAL_CIRCUIT_ID,
  buildCareerTeams,
  buildDriverLeaderboard,
  buildTeamLeaderboard,
  getTrialTargetLapMs,
  getWorstTeamIndex,
  isCareerCustomDriverValid,
  OFFICIAL_CIRCUIT_ORDER,
  rankTeamsByTier,
} from '../../data/season';
import { TranslationDict } from '../../i18n/translations';
import {
  CareerCustomDriver,
  CareerMentorTopic,
  CareerSponsorId,
  CareerState,
  CircuitId,
  ContractOffer,
  DrivingMode,
  LanguageCode,
  LapCount,
  TeamConfig,
  WeatherMode,
} from '../../types/game';
import { HELMET_COLOR_PRESETS } from '../../data/profile';
import { getAvailableRdCount } from '../../data/rdUpgrades';
import { CountryFlag } from '../CountryFlag';
import { CountryFlagPicker } from '../CountryFlagPicker';
import { HelmetIcon } from '../HelmetIcon';
import { formatLapTime } from '../RaceHud';
import { CareerPortrait } from './CareerPortrait';
import { CircuitOutlineSvg } from './CircuitOutlineSvg';
import { CircuitPreviewWindow } from './CircuitPreviewWindow';
import { RdDevelopmentPanel } from './RdDevelopmentPanel';

const LAP_OPTIONS: LapCount[] = [1, 3, 5, 10, 15, 20, 25];
const MENTOR_TOPICS: CareerMentorTopic[] = ['braking', 'tires', 'corners', 'pace'];

interface CareerScreenProps {
  career: CareerState;
  teams: TeamConfig[];
  drivingMode: DrivingMode;
  language: LanguageCode;
  t: TranslationDict;
  onBack: () => void;
  isLaunching?: boolean;
  onRunBarcelonaTrial: () => void;
  onSignOffer: (offer: ContractOffer) => void;
  onToggleSponsor: (sponsorId: CareerSponsorId) => void;
  onUpdateCustomDriver: (partial: Partial<CareerCustomDriver>) => void;
  onUpdateCareerSettings: (partial: Partial<Pick<CareerState, 'laps' | 'weatherMode'>>) => void;
  onResetCareer: () => void;
  onRunNextRace: () => void;
  onInstallRdPackage: (packageId: string) => void;
  onDismissRdPackage: (packageId: string) => void;
  onPrefetchTrack?: (circuitId: CircuitId) => void;
  avatarDataUrl?: string | null;
}

export function CareerScreen({
  career,
  teams,
  drivingMode,
  language,
  t,
  onBack,
  isLaunching = false,
  onRunBarcelonaTrial,
  onSignOffer,
  onToggleSponsor,
  onUpdateCustomDriver,
  onUpdateCareerSettings,
  onResetCareer,
  onRunNextRace,
  onInstallRdPackage,
  onDismissRdPackage,
  onPrefetchTrack,
  avatarDataUrl,
}: CareerScreenProps) {
  const activeTrialTargetLapMs = getTrialTargetLapMs(drivingMode);
  const [rightTab, setRightTab] = useState<'hub' | 'rd' | 'calendar' | 'drivers' | 'teams'>('hub');
  const [showDriverError, setShowDriverError] = useState(false);
  const [showFlagPicker, setShowFlagPicker] = useState(false);
  const availableRdCount = getAvailableRdCount(career.rdState);

  const careerTeams = useMemo(() => buildCareerTeams(teams, career), [teams, career]);
  const rankedTeams = useMemo(() => rankTeamsByTier(careerTeams), [careerTeams]);
  const worstTeamIdx = useMemo(() => getWorstTeamIndex(careerTeams), [careerTeams]);
  const activeTeamIdx = career.phase === 'trial' ? worstTeamIdx : career.teamIndex;
  const careerTeam = careerTeams[activeTeamIdx] || careerTeams[0];
  const careerDriver = careerTeam.drivers[career.driverIndex] || careerTeam.drivers[0];
  const activeTierRank =
    rankedTeams.find((r) => r.teamIndex === activeTeamIdx)?.tierRank ?? 0;
  const customDriverValid = isCareerCustomDriverValid(career.customDriver);

  const totalRounds = OFFICIAL_CIRCUIT_ORDER.length;
  const isOfferPhase =
    career.phase === 'initial_offers' ||
    career.phase === 'midseason_offers' ||
    career.phase === 'endseason_offers';
  const isCompleted = career.phase === 'completed';
  const nextCircuitId =
    OFFICIAL_CIRCUIT_ORDER[Math.min(career.currentRound, totalRounds - 1)] || 'melbourne';
  const nextCircuitInfo = t.circuits[nextCircuitId];
  const [previewCircuitId, setPreviewCircuitId] = useState<CircuitId>(nextCircuitId);

  useEffect(() => {
    setPreviewCircuitId(nextCircuitId);
  }, [nextCircuitId]);

  const previewCircuitInfo = t.circuits[previewCircuitId] || nextCircuitInfo;
  const barcelonaInfo = t.circuits[BARCELONA_TRIAL_CIRCUIT_ID];

  useEffect(() => {
    if (career.phase === 'trial') {
      onPrefetchTrack?.(BARCELONA_TRIAL_CIRCUIT_ID);
    } else if (!isCompleted && !isOfferPhase && nextCircuitId) {
      onPrefetchTrack?.(nextCircuitId);
    }
  }, [career.phase, isCompleted, isOfferPhase, nextCircuitId, onPrefetchTrack]);

  const recommendedTopic = useMemo(
    () => getRecommendedMentorTopic(nextCircuitId, career.weatherMode, career.lastRaceReview),
    [nextCircuitId, career.weatherMode, career.lastRaceReview]
  );
  const [mentorTopic, setMentorTopic] = useState<CareerMentorTopic>(recommendedTopic);

  useEffect(() => {
    setMentorTopic(recommendedTopic);
  }, [recommendedTopic]);

  const handleStartTrialClick = () => {
    if (!customDriverValid) {
      setShowDriverError(true);
      return;
    }
    setShowDriverError(false);
    onRunBarcelonaTrial();
  };

  const driverLeaderboard = useMemo(
    () => buildDriverLeaderboard(careerTeams, career.driverPoints, careerDriver.id),
    [careerTeams, career.driverPoints, careerDriver.id]
  );

  const teamLeaderboard = useMemo(
    () => buildTeamLeaderboard(careerTeams, career.teamPoints, careerTeam.id),
    [careerTeams, career.teamPoints, careerTeam.id]
  );

  const playerStandingIndex = driverLeaderboard.findIndex((r) => r.isPlayer);
  const playerStandingsPos = playerStandingIndex >= 0 ? playerStandingIndex + 1 : 20;
  const playerCurrentPoints = career.driverPoints[careerDriver.id] || 0;

  const repTier = useMemo(() => getReputationTierInfo(career.reputation), [career.reputation]);
  const repProgressPct =
    repTier.nextRep === null
      ? 100
      : Math.max(
          0,
          Math.min(
            100,
            Math.round(
              ((career.reputation - repTier.minRep) /
                Math.max(1, repTier.nextRep - repTier.minRep)) *
                100
            )
          )
        );

  const seatStatus = useMemo(
    () =>
      getManagerSeatStatus(
        career.driverRating,
        activeTierRank,
        career.results.length,
        career.seasonGoal,
        playerCurrentPoints
      ),
    [
      career.driverRating,
      activeTierRank,
      career.results.length,
      career.seasonGoal,
      playerCurrentPoints,
    ]
  );

  const maxSponsorSlots = getMaxSponsorSlots(career.unlockedPerks);
  const hasProHelmets = career.unlockedPerks.includes('pro_helmets');
  const hasPrestigeCrest = career.unlockedPerks.includes('prestige_crest');
  const hasFastTrack = career.unlockedPerks.includes('manager_fast_track');

  const nextContractRound = career.currentRound < 12 ? 12 : 24;
  const circuitProfile = CIRCUIT_DRIVING_PROFILE[nextCircuitId] || 'traction_technical';
  const mentorBriefText = t.mentorTrackBriefs[circuitProfile];

  const getTierLabel = (tier: ContractOffer['tierLabel']) => {
    if (tier === 'top') return t.tierTop;
    if (tier === 'upper_midfield') return t.tierUpperMidfield;
    if (tier === 'midfield') return t.tierMidfield;
    return t.tierBackmarker;
  };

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
            <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
            <h1 className="font-display text-sm sm:text-lg font-bold tracking-wider uppercase truncate">
              {t.careerTitle}
            </h1>
            {career.started && (
              <div className="hidden sm:flex items-center gap-2 text-[11px] font-display font-bold text-white/80 tabular-nums shrink-0">
                <span className="text-amber-300">
                  {t.driverRatingLabel} {career.driverRating}
                </span>
                <span className="text-white/30">·</span>
                <span className="text-sky-300">
                  {t.reputationTiers[repTier.id]} · {career.reputation} REP
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {(career.started || career.trialBestLapMs !== null) && (
            <button
              type="button"
              onClick={onResetCareer}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/8 hover:bg-white/15 border border-white/12 text-xs font-semibold text-white/85 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.careerResetBtn}</span>
            </button>
          )}

          {career.phase === 'active' && (
            <button
              type="button"
              disabled={isLaunching}
              onClick={onRunNextRace}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-gradient-to-r from-[#ff4500] to-[#ff6a00] hover:brightness-110 disabled:opacity-60 disabled:cursor-wait font-display text-xs sm:text-sm font-bold italic tracking-wider text-white shadow-lg transition-all"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>
                {t.startQualifyingBtn} · {Math.min(career.currentRound + 1, totalRounds)}
              </span>
            </button>
          )}
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 min-h-0 p-2.5 sm:p-4">
        {/* PHASE 1: BARCELONA ROOKIE EVALUATION TRIAL (Clean 2-Column Layout) */}
        {career.phase === 'trial' && (
          <div className="max-w-6xl mx-auto h-full grid grid-cols-1 min-[520px]:grid-cols-12 gap-2.5 sm:gap-4 overflow-y-auto min-[520px]:overflow-hidden">
            {/* Left Column: Trial Briefing, Barcelona Target & Mentor/Manager */}
            <div className="min-[520px]:col-span-6 p-3.5 sm:p-4 rounded-xl bg-[#152032] border border-white/12 flex flex-col justify-between gap-2.5 min-h-0 min-[520px]:overflow-y-auto modal-scroll">
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2 text-amber-400">
                  <Timer className="w-4 h-4 shrink-0" />
                  <span className="font-display text-xs sm:text-sm font-bold tracking-wider uppercase">
                    {t.trialTitle}
                  </span>
                </div>
                <p className="text-xs text-white/75 leading-relaxed">{t.trialDesc}</p>
              </div>

              <div className="p-2.5 sm:p-3 rounded-xl bg-[#0b1220] border border-white/10 flex items-center gap-3">
                <CircuitOutlineSvg
                  circuitId={BARCELONA_TRIAL_CIRCUIT_ID}
                  className="w-16 h-16 sm:w-20 sm:h-20 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-[10px] font-display font-bold uppercase tracking-wider text-amber-400">
                    <CountryFlag code={CIRCUIT_COUNTRY_CODE[BARCELONA_TRIAL_CIRCUIT_ID]} size="xs" />
                    <span className="truncate">
                      {barcelonaInfo.country} · {barcelonaInfo.name}
                    </span>
                  </div>
                  <div className="font-display text-lg sm:text-2xl font-black tabular-nums text-white mt-0.5 leading-tight">
                    {t.trialTargetTimeLabel}: {formatLapTime(activeTrialTargetLapMs)}
                  </div>
                  <div className="text-[11px] text-white/60 mt-0.5">{barcelonaInfo.stats}</div>
                </div>
              </div>

              {/* Mentor & Manager Intro Briefing */}
              <div className="flex flex-col gap-2.5 pt-2 border-t border-white/10">
                <div className="flex items-start gap-2.5">
                  <CareerPortrait
                    role="mentor"
                    alt={`${CAREER_MENTOR_NAME} — ${t.mentorLabel}`}
                    className="w-16 sm:w-20"
                  />
                  <div className="min-w-0 flex-1 flex flex-col gap-1">
                    <div className="flex items-center gap-1.5 text-[10px] font-display font-bold uppercase tracking-wider text-sky-300">
                      <MessageSquareQuote className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">
                        {t.mentorLabel} · {CAREER_MENTOR_NAME}
                      </span>
                    </div>
                    <p className="text-[11px] text-white/85 leading-relaxed">{t.mentorTrialTip}</p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 pt-2 border-t border-white/8">
                  <CareerPortrait
                    role="manager"
                    alt={`${CAREER_MANAGER_NAME} — ${t.managerLabel}`}
                    className="w-16 sm:w-20"
                  />
                  <div className="min-w-0 flex-1 flex flex-col gap-1">
                    <div className="flex items-center gap-1.5 text-[10px] font-display font-bold uppercase tracking-wider text-amber-300">
                      <Briefcase className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">
                        {t.managerLabel} · {CAREER_MANAGER_NAME}
                      </span>
                    </div>
                    <p className="text-[11px] text-white/80 leading-relaxed">{t.managerTrialNote}</p>
                  </div>
                </div>
              </div>

              {career.trialBestLapMs !== null && !career.trialPassed && (
                <div className="p-2.5 rounded-lg bg-red-950/55 border border-red-400/40 flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-red-200">{t.trialFailTitle}</span>
                  <span className="font-display font-bold tabular-nums text-white">
                    {formatLapTime(career.trialBestLapMs)}
                  </span>
                </div>
              )}
            </div>

            {/* Right Column: Simple "Crea tu Piloto" Form */}
            <div className="min-[520px]:col-span-6 p-3.5 sm:p-4 rounded-xl bg-[#152032] border border-white/12 flex flex-col justify-between gap-2.5 min-h-0 min-[520px]:overflow-y-auto modal-scroll">
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-amber-300 min-w-0">
                    <UserPlus className="w-4 h-4 shrink-0" />
                    <span className="text-xs sm:text-sm font-display font-bold uppercase tracking-wider truncate">
                      {t.createDriverTitle}
                    </span>
                  </div>
                  <span
                    title={t.trialAssignedCar}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#0f1726] border border-white/12 text-[11px] font-display font-bold text-white shrink-0"
                  >
                    <span
                      className="w-2 h-3 rounded-xs shrink-0"
                      style={{ backgroundColor: careerTeam.primaryColor }}
                    />
                    <span
                      className="w-1 h-3 rounded-xs shrink-0"
                      style={{ backgroundColor: careerTeam.secondaryColor }}
                    />
                    <CountryFlag code={careerTeam.flagCode} size="xs" />
                    <span className="truncate max-w-[115px] sm:max-w-[150px]">{careerTeam.name}</span>
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <label className="flex flex-col gap-1">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-white/60">
                      {t.driverFirstNameLabel}
                    </span>
                    <input
                      type="text"
                      maxLength={16}
                      value={career.customDriver.firstName}
                      placeholder="Alex"
                      onChange={(e) => {
                        setShowDriverError(false);
                        onUpdateCustomDriver({ firstName: e.target.value });
                      }}
                      className={`px-2.5 py-1.5 rounded-lg bg-[#0f1726] border text-xs sm:text-sm text-white placeholder:text-white/30 focus:outline-none ${
                        showDriverError && !career.customDriver.firstName.trim()
                          ? 'border-red-500'
                          : 'border-white/15 focus:border-amber-400'
                      }`}
                    />
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-white/60">
                      {t.driverLastNameLabel}
                    </span>
                    <input
                      type="text"
                      maxLength={16}
                      value={career.customDriver.lastName}
                      placeholder="Rivera"
                      onChange={(e) => {
                        setShowDriverError(false);
                        onUpdateCustomDriver({ lastName: e.target.value });
                      }}
                      className={`px-2.5 py-1.5 rounded-lg bg-[#0f1726] border text-xs sm:text-sm text-white placeholder:text-white/30 focus:outline-none ${
                        showDriverError && !career.customDriver.lastName.trim()
                          ? 'border-red-500'
                          : 'border-white/15 focus:border-amber-400'
                      }`}
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <label className="flex flex-col gap-1">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-white/60">
                      {t.driverCodeLabel}
                    </span>
                    <input
                      type="text"
                      maxLength={3}
                      value={career.customDriver.code}
                      placeholder="RIV"
                      onChange={(e) => {
                        setShowDriverError(false);
                        const cleaned = e.target.value
                          .replace(/[^a-zA-Z]/g, '')
                          .toUpperCase()
                          .slice(0, 3);
                        onUpdateCustomDriver({ code: cleaned });
                      }}
                      className={`px-2.5 py-1.5 rounded-lg bg-[#0f1726] border font-display font-bold uppercase tracking-widest text-xs sm:text-sm text-white placeholder:text-white/30 focus:outline-none ${
                        showDriverError && career.customDriver.code.trim().length !== 3
                          ? 'border-red-500'
                          : 'border-white/15 focus:border-amber-400'
                      }`}
                    />
                  </label>

                  <div className="flex flex-col gap-1">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-white/60">
                      {t.driverNumberLabel}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateCustomDriver({
                            number: Math.max(1, career.customDriver.number - 1),
                          })
                        }
                        className="w-8 h-8 rounded-lg bg-[#0f1726] hover:bg-white/10 border border-white/15 font-display font-bold text-sm text-white shrink-0"
                      >
                        -
                      </button>
                      <input
                        type="number"
                        min={1}
                        max={99}
                        value={career.customDriver.number}
                        onChange={(e) => {
                          const parsed = Number(e.target.value);
                          if (!Number.isFinite(parsed)) return;
                          onUpdateCustomDriver({
                            number: Math.max(1, Math.min(99, Math.round(parsed))),
                          });
                        }}
                        className="w-full px-1 py-1.5 rounded-lg bg-[#0f1726] border border-white/15 text-center font-display font-bold tabular-nums text-xs sm:text-sm text-white focus:border-amber-400 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateCustomDriver({
                            number: Math.min(99, career.customDriver.number + 1),
                          })
                        }
                        className="w-8 h-8 rounded-lg bg-[#0f1726] hover:bg-white/10 border border-white/15 font-display font-bold text-sm text-white shrink-0"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>

                {/* National Flag Selector */}
                <div className="flex flex-col gap-1">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-white/60">
                    {t.flagLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowFlagPicker(true)}
                    className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-[#0f1726] hover:bg-white/10 border border-white/15 text-xs sm:text-sm text-white transition-colors min-w-0"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <CountryFlag code={career.customDriver.flagCode} size="sm" />
                      <span className="truncate font-semibold">
                        {getCountryName(career.customDriver.flagCode, language)}
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1 font-display text-[11px] font-bold text-white/60 shrink-0">
                      <span>{career.customDriver.flagCode}</span>
                      <ChevronDown className="w-3.5 h-3.5" />
                    </span>
                  </button>
                </div>

                {/* Helmet Color */}
                <div className="flex flex-col gap-1.5">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-white/60">
                    {t.helmetColorLabel}
                  </span>
                  <div className="flex items-center gap-2 flex-wrap">
                    {HELMET_COLOR_PRESETS.map((hex) => {
                      const activeColor = (
                        career.customDriver.helmetColor || '#FF6B00'
                      ).toUpperCase();
                      const selected = activeColor === hex;
                      return (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => onUpdateCustomDriver({ helmetColor: hex })}
                          aria-label={hex}
                          className={`w-6 h-6 rounded-full border transition-transform ${
                            selected
                              ? 'border-white ring-2 ring-white/50 scale-110'
                              : 'border-white/25 hover:scale-105'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      );
                    })}
                    <label
                      title={t.helmetColorLabel}
                      className="w-6 h-6 rounded-full border border-white/30 flex items-center justify-center cursor-pointer"
                      style={{
                        backgroundColor: career.customDriver.helmetColor || '#FF6B00',
                      }}
                    >
                      <HelmetIcon className="w-3.5 h-3.5 text-white drop-shadow" />
                      <input
                        type="color"
                        value={career.customDriver.helmetColor || '#FF6B00'}
                        onChange={(e) =>
                          onUpdateCustomDriver({
                            helmetColor: e.target.value.toUpperCase(),
                          })
                        }
                        aria-label={t.helmetColorLabel}
                        className="sr-only"
                      />
                    </label>
                  </div>
                </div>
              </div>

              {/* Validation Error + Start Trial CTA */}
              <div className="flex flex-col gap-2 shrink-0 pt-1">
                {showDriverError && !customDriverValid && (
                  <div className="px-2.5 py-1.5 rounded-lg bg-red-950/60 border border-red-400/45 text-[11px] font-semibold text-red-200">
                    {t.customDriverRequiredMsg}
                  </div>
                )}

                <button
                  type="button"
                  disabled={isLaunching}
                  onClick={handleStartTrialClick}
                  className="w-full py-2.5 rounded-lg bg-gradient-to-r from-[#ff4500] to-[#ff6a00] hover:brightness-110 disabled:opacity-60 disabled:cursor-wait font-display text-sm sm:text-base font-bold italic tracking-wider text-white shadow-lg flex items-center justify-center gap-2 transition-all"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>{career.trialBestLapMs ? t.trialRetryBtn : t.trialStartBtn}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* PHASE 2 / 4 / 5: CONTRACT OFFERS (MANAGED BY DRIVER REPRESENTATIVE) */}
        {isOfferPhase && (
          <div className="max-w-6xl mx-auto h-full flex flex-col gap-2.5 sm:gap-3 min-h-0">
            <div className="p-3 rounded-xl bg-[#152032] border border-white/12 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <CareerPortrait
                  role="manager"
                  alt={`${CAREER_MANAGER_NAME} — ${t.managerLabel}`}
                  className="w-16 sm:w-20"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[10px] font-display font-bold uppercase tracking-wider text-amber-300">
                    <Briefcase className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">
                      {t.managerLabel} · {CAREER_MANAGER_NAME}
                    </span>
                  </div>
                  <div className="font-display text-sm sm:text-base font-bold tracking-wider uppercase text-white">
                    {career.phase === 'initial_offers'
                      ? t.initialOffersTitle
                      : career.phase === 'midseason_offers'
                        ? t.midSeasonOffersTitle
                        : t.endSeasonOffersTitle}
                  </div>
                  <div className="text-[11px] sm:text-xs text-white/75 leading-snug">
                    {career.phase === 'initial_offers' ? t.initialOffersDesc : t.offersDesc}
                  </div>
                </div>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3 text-xs font-display font-bold tabular-nums shrink-0">
                {career.trialBestLapMs && career.phase === 'initial_offers' && (
                  <span className="text-emerald-300">
                    {formatLapTime(career.trialBestLapMs)}
                  </span>
                )}
                <span className="text-sky-300">
                  {t.reputationTiers[repTier.id]} · {career.reputation} REP
                </span>
                <span className="inline-flex items-center gap-1 text-amber-300">
                  <Star className="w-3.5 h-3.5 fill-amber-300 text-amber-300" />
                  {t.driverRatingLabel} {career.driverRating}/99
                </span>
              </div>
            </div>

            <div
              className={`flex-1 min-h-0 overflow-y-auto modal-scroll grid gap-2.5 sm:gap-3 content-start ${
                career.pendingOffers.length <= 2
                  ? 'grid-cols-1 min-[520px]:grid-cols-2'
                  : 'grid-cols-1 min-[520px]:grid-cols-2 lg:grid-cols-4'
              }`}
            >
              {career.pendingOffers.map((offer) => (
                <div
                  key={`${offer.teamId}-${offer.isRenewal ? 'ren' : 'new'}`}
                  className="p-3 sm:p-4 rounded-xl bg-[#152032] border border-white/15 flex flex-col justify-between gap-3 shadow-lg"
                >
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2 text-[10px] font-display font-bold uppercase tracking-wider">
                      <span
                        className={offer.isRenewal ? 'text-sky-300' : 'text-emerald-300'}
                      >
                        {offer.isRenewal ? t.renewalBadge : t.newOfferBadge}
                      </span>
                      <span className="text-white/60">{getTierLabel(offer.tierLabel)}</span>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <span
                        className="w-3 h-8 rounded-sm shrink-0"
                        style={{ backgroundColor: offer.primaryColor }}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 font-display text-sm sm:text-base font-bold text-white">
                          <CountryFlag code={offer.flagCode} size="sm" />
                          <span className="truncate">{offer.teamName}</span>
                        </div>
                        <div className="text-[11px] text-white/70">
                          {t.objFinishPosPrefix}
                          {offer.targetFinishPos}+
                        </div>
                      </div>
                    </div>

                    {offer.managerReasonCode && (
                      <p className="text-[11px] text-white/65 leading-snug pt-1 border-t border-white/8">
                        {t.managerOfferReasons[offer.managerReasonCode]}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onSignOffer(offer)}
                    className={`w-full py-2 px-3 rounded-lg font-display text-xs sm:text-sm font-bold tracking-wider uppercase transition-all ${
                      offer.isRenewal
                        ? 'bg-[#1f2e47] hover:bg-[#293d5e] border border-white/20 text-white'
                        : 'bg-gradient-to-r from-[#ff4500] to-[#ff6a00] hover:brightness-110 text-white shadow'
                    }`}
                  >
                    {offer.isRenewal ? t.renewContractBtn : t.signContractBtn}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* PHASE 3: ACTIVE 24-RACE CAREER HUB */}
        {(career.phase === 'active' || isCompleted) && (
          <div className="max-w-7xl mx-auto h-full grid grid-cols-1 min-[520px]:grid-cols-12 gap-2.5 sm:gap-4">
            {/* Left Column: Driver Identity + Reputation + Next GP + Objectives + Race Settings */}
            <div className="min-[520px]:col-span-5 flex flex-col gap-2 min-h-0 overflow-y-auto modal-scroll pr-0.5">
              {/* Driver Career Identity + Rating + Reputation */}
              <div className="p-2.5 sm:p-3 rounded-xl bg-[#152032] border border-white/12 flex flex-col gap-2 shrink-0">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="w-9 h-9 rounded-lg border border-white/15 flex items-center justify-center shrink-0 overflow-hidden"
                      style={{
                        backgroundColor: avatarDataUrl
                          ? '#0c1320'
                          : career.customDriver.helmetColor || '#FF6B00',
                      }}
                    >
                      {avatarDataUrl ? (
                        <img
                          src={avatarDataUrl}
                          alt={careerDriver.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <HelmetIcon className="w-5 h-5 text-white drop-shadow" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 font-display text-xs sm:text-sm font-bold text-white">
                        <CountryFlag code={careerDriver.flagCode} size="xs" />
                        <span className="truncate">
                          {careerDriver.name} · #{careerDriver.number}
                        </span>
                        {hasPrestigeCrest && (
                          <Award className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] text-white/65 mt-0.5">
                        <span
                          className="w-1.5 h-3 rounded-xs shrink-0"
                          style={{ backgroundColor: careerTeam.primaryColor }}
                        />
                        <CountryFlag code={careerTeam.flagCode} size="xs" />
                        <span className="truncate">{careerTeam.name}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          P{playerStandingsPos} ({playerCurrentPoints} {t.ptsShort})
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[9px] font-display font-bold uppercase tracking-wider text-white/55">
                      {t.seasonLabel} {career.seasonNumber} · {t.roundLabel}
                    </div>
                    <div className="font-display text-xs sm:text-sm font-bold tabular-nums text-white">
                      {Math.min(career.currentRound + 1, totalRounds)} / {totalRounds}
                    </div>
                  </div>
                </div>

                {/* Driver Rating & Reputation Progress */}
                <div className="grid grid-cols-2 gap-2 pt-1.5 border-t border-white/10 text-[11px]">
                  <div className="flex items-center justify-between">
                    <span className="text-white/60 font-semibold">{t.driverRatingLabel}</span>
                    <span className="font-display font-black text-amber-300 tabular-nums">
                      {career.driverRating}/99
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-white/60 font-semibold truncate">
                      {t.reputationTiers[repTier.id]}
                    </span>
                    <span className="font-display font-bold text-sky-300 tabular-nums shrink-0">
                      {career.reputation} REP
                    </span>
                  </div>
                </div>
                <div className="h-1.5 w-full rounded bg-black/40 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-sky-500 to-amber-400 transition-all"
                    style={{ width: `${repProgressPct}%` }}
                  />
                </div>


                {/* Unlocked Pro Helmet Colors Selector (Reward from Sponsor) */}
                {hasProHelmets && (
                  <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-white/10">
                    <span className="text-[10px] font-semibold text-amber-300/90 truncate">
                      {t.proHelmetUnlockedNote}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {[...PRO_HELMET_PRESETS, ...HELMET_COLOR_PRESETS.slice(0, 3)].map((hex) => {
                        const activeColor = (
                          career.customDriver.helmetColor || '#FF6B00'
                        ).toUpperCase();
                        const selected = activeColor === hex;
                        return (
                          <button
                            key={hex}
                            type="button"
                            onClick={() => onUpdateCustomDriver({ helmetColor: hex })}
                            aria-label={hex}
                            className={`w-4 h-4 rounded-full border transition-transform ${
                              selected
                                ? 'border-white ring-2 ring-white/50 scale-110'
                                : 'border-white/25 hover:scale-105'
                            }`}
                            style={{ backgroundColor: hex }}
                          />
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {!isCompleted ? (
                <>
                  <div className="p-2.5 sm:p-3 rounded-xl bg-[#152032] border border-white/12 flex items-center gap-3 shrink-0">
                    <CircuitOutlineSvg
                      circuitId={nextCircuitId}
                      className="w-12 h-12 sm:w-14 sm:h-14 shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-[10px] font-display font-bold uppercase tracking-wider text-red-400">
                        {t.nextGpLabel} · {String(career.currentRound + 1).padStart(2, '0')}
                      </div>
                      <div className="flex items-center gap-1.5 font-display text-xs sm:text-sm font-bold text-white">
                        <CountryFlag code={CIRCUIT_COUNTRY_CODE[nextCircuitId]} size="xs" />
                        <span className="truncate">
                          {nextCircuitInfo.country} · {nextCircuitInfo.name}
                        </span>
                      </div>
                      <div className="text-[11px] text-white/65 truncate">
                        {nextCircuitInfo.stats}
                      </div>
                    </div>
                  </div>
                  <div className="p-2 rounded-xl bg-[#152032] border border-white/12 shrink-0 flex flex-col gap-1.5">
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
                    {t.careerCompletedTitle}
                  </div>
                </div>
              )}

              {/* Current Race Objectives & Quick Sponsor Target */}
              {!isCompleted && career.activeObjectives.length > 0 && (
                <div className="p-2.5 sm:p-3 rounded-xl bg-[#152032] border border-white/12 flex flex-col gap-1.5 shrink-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-display font-bold uppercase tracking-wider text-amber-300">
                      <Target className="w-3.5 h-3.5" />
                      {t.objectivesTitle}
                    </span>
                    {career.lastRaceReview && (
                      <span className="text-[10px] font-display font-bold text-white/65 tabular-nums">
                        {t.lastReviewLabel}: P{career.lastRaceReview.playerPos} (
                        {career.lastRaceReview.ratingAfter >= career.lastRaceReview.ratingBefore
                          ? `+${career.lastRaceReview.ratingAfter - career.lastRaceReview.ratingBefore}`
                          : career.lastRaceReview.ratingAfter - career.lastRaceReview.ratingBefore}
                        )
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {career.activeObjectives.map((obj) => (
                      <div
                        key={obj.id}
                        className="px-2 py-1.5 rounded-lg bg-[#0f1726] border border-white/10 text-[11px] font-semibold text-white/90 truncate"
                      >
                        {obj.type === 'finish_pos'
                          ? `${t.objFinishPosPrefix}${obj.targetPos}+`
                          : t.objBeatTeammate}
                      </div>
                    ))}
                  </div>
                  {career.activeSponsorIds.length > 0 && (
                    <div className="pt-1 border-t border-white/8 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-white/75">
                      {career.activeSponsorIds.map((spId) => {
                        const def = getSponsorDefinition(spId);
                        const prog = career.sponsorProgress[spId]?.progress ?? 0;
                        return (
                          <div key={spId} className="flex items-center gap-1.5 min-w-0">
                            <span
                              className="w-1.5 h-3 rounded-xs shrink-0"
                              style={{ backgroundColor: def.accentColor }}
                            />
                            <span className="font-display font-bold text-white truncate">
                              {def.name}
                            </span>
                            <span className="text-white/55 tabular-nums">
                              ({prog}/{def.targetCount})
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Compact Race Laps & Weather */}
              {!isCompleted && (
                <div className="p-2.5 sm:p-3 rounded-xl bg-[#152032] border border-white/12 flex flex-col gap-2 shrink-0">
                  <div className="flex flex-col gap-1">
                    <span className="text-[10px] font-semibold text-white/60 uppercase tracking-wider">
                      {t.lapsLabel}
                    </span>
                    <div className="grid grid-cols-7 gap-1">
                      {LAP_OPTIONS.map((laps) => {
                        const active = career.laps === laps;
                        return (
                          <button
                            key={laps}
                            type="button"
                            onClick={() => onUpdateCareerSettings({ laps })}
                            className={`min-h-[32px] py-1 rounded-md text-xs font-display font-bold tabular-nums border transition-colors ${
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
                        const active = career.weatherMode === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => onUpdateCareerSettings({ weatherMode: opt.id })}
                            className={`min-h-[32px] py-1 px-2 rounded-md text-xs font-semibold border transition-colors truncate ${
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
              )}
            </div>

            {/* Right Column: Career Progression Hub (Mentor · Manager · Sponsors) + Calendar + Standings */}
            <div className="min-[520px]:col-span-7 p-2.5 sm:p-3.5 rounded-xl bg-[#152032] border border-white/12 flex flex-col gap-2 min-h-0">
              <div className="grid grid-cols-5 gap-1 bg-[#0f1726] p-1 rounded-lg border border-white/10 shrink-0">
                {([
                  { id: 'hub', label: t.careerHubTab },
                  { id: 'rd', label: t.rdTabLabel },
                  { id: 'calendar', label: t.calendarLabel },
                  { id: 'drivers', label: t.standingsDriversLabel },
                  { id: 'teams', label: t.standingsTeamsLabel },
                ] as const).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setRightTab(tab.id)}
                    className={`py-1 px-1 rounded-md text-[10px] sm:text-xs font-display font-bold tracking-wide transition-colors truncate ${
                      rightTab === tab.id
                        ? 'bg-white text-slate-900'
                        : 'text-white/70 hover:text-white'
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
                {rightTab === 'rd' && (
                  <RdDevelopmentPanel
                    rdState={career.rdState}
                    teamName={careerTeam.name}
                    teamColor={careerTeam.primaryColor}
                    seasonNumber={career.seasonNumber}
                    currentRound={career.currentRound}
                    totalRounds={totalRounds}
                    t={t}
                    onInstallPackage={onInstallRdPackage}
                    onDismissPackage={onDismissRdPackage}
                  />
                )}

                {rightTab === 'hub' && (
                  <div className="flex flex-col gap-2.5 pb-1">
                    {/* 1. DRIVING MENTOR CARD */}
                    <div className="p-3 rounded-xl bg-[#0f1726] border border-white/12 flex items-start gap-3">
                      <CareerPortrait
                        role="mentor"
                        alt={`${CAREER_MENTOR_NAME} — ${t.mentorLabel}`}
                        className="w-20 min-[440px]:w-24 sm:w-28"
                      />
                      <div className="min-w-0 flex-1 flex flex-col gap-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <MessageSquareQuote className="w-4 h-4 text-sky-400 shrink-0" />
                            <div className="min-w-0">
                              <div className="font-display text-xs font-bold tracking-wider uppercase text-sky-300 truncate">
                                {t.mentorLabel} · {CAREER_MENTOR_NAME}
                              </div>
                              <div className="text-[10px] text-white/55">{t.mentorRole}</div>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 bg-[#152032] p-0.5 rounded-lg border border-white/10">
                            {MENTOR_TOPICS.map((topic) => (
                              <button
                                key={topic}
                                type="button"
                                onClick={() => setMentorTopic(topic)}
                                className={`px-2 py-0.5 rounded text-[10px] font-semibold transition-colors ${
                                  mentorTopic === topic
                                    ? 'bg-sky-500 text-slate-950 font-bold'
                                    : 'text-white/65 hover:text-white'
                                }`}
                              >
                                {t.mentorTopicLabels[topic]}
                              </button>
                            ))}
                          </div>
                        </div>

                        {career.lastRaceReview?.mentorReaction && (
                          <div className="text-[11px] sm:text-xs text-white/90 leading-relaxed bg-[#152032] rounded-lg px-2.5 py-2 border border-white/8">
                            <span className="font-display text-[10px] font-bold uppercase text-amber-300 mr-1.5">
                              {t.lastReviewLabel} (P{career.lastRaceReview.playerPos}):
                            </span>
                            <span>{t.mentorReactions[career.lastRaceReview.mentorReaction]}</span>
                          </div>
                        )}

                        <div className="flex flex-col gap-1 text-[11px] text-white/80 leading-relaxed">
                          <div>
                            <span className="font-semibold text-sky-300">
                              {nextCircuitInfo.name}:{' '}
                            </span>
                            <span>{mentorBriefText}</span>
                            {career.weatherMode !== 'dry' && (
                              <span className="text-cyan-200/90"> {t.mentorWetAddendum}</span>
                            )}
                          </div>
                          <div className="text-white/65">
                            <span className="font-semibold text-white/85">
                              {t.mentorTopicLabels[mentorTopic]}:{' '}
                            </span>
                            <span>{t.mentorTopicTips[mentorTopic]}</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* 2. DRIVER MANAGER / REPRESENTATIVE CARD */}
                    <div className="p-3 rounded-xl bg-[#0f1726] border border-white/12 flex items-start gap-3">
                      <CareerPortrait
                        role="manager"
                        alt={`${CAREER_MANAGER_NAME} — ${t.managerLabel}`}
                        className="w-20 min-[440px]:w-24 sm:w-28"
                      />
                      <div className="min-w-0 flex-1 flex flex-col gap-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <Briefcase className="w-4 h-4 text-amber-400 shrink-0" />
                            <div className="min-w-0">
                              <div className="font-display text-xs font-bold tracking-wider uppercase text-amber-300 truncate">
                                {t.managerLabel} · {CAREER_MANAGER_NAME}
                              </div>
                              <div className="text-[10px] text-white/55">{t.managerRole}</div>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 text-[11px] font-display font-bold tabular-nums">
                            <span className="text-white/55">{t.managerSeatStatusLabel}:</span>
                            <span
                              className={
                                seatStatus === 'secured'
                                  ? 'text-emerald-400'
                                  : seatStatus === 'at_risk'
                                    ? 'text-red-400'
                                    : 'text-sky-300'
                              }
                            >
                              {t.managerSeatStatuses[seatStatus]}
                            </span>
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2 pt-1 border-t border-white/8 text-[11px] tabular-nums">
                          <div>
                            <div className="text-[10px] text-white/55">
                              {t.managerGoalPointsText}
                            </div>
                            <div className="font-display font-bold text-white">
                              {playerCurrentPoints} / {career.seasonGoal.targetPoints}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-white/55">
                              {t.managerGoalStandingText}
                            </div>
                            <div className="font-display font-bold text-white">
                              P{playerStandingsPos} / P{career.seasonGoal.targetStandingsPos}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-white/55">
                              {t.managerGoalMateText}
                            </div>
                            <div className="font-display font-bold text-white">
                              {career.seasonGoal.beatTeammateRounds} /{' '}
                              {career.seasonGoal.targetBeatTeammateRounds}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/8 text-[11px] text-white/70">
                          <span>{t.managerActiveNote}</span>
                          <span className="font-display font-bold text-amber-300 tabular-nums shrink-0">
                            {t.managerNextReviewLabel}: R{nextContractRound}
                            {hasFastTrack ? ' (+Tier)' : ''}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* 3. CAREER SPONSORS & UNLOCKS CARD */}
                    <div className="p-3 rounded-xl bg-[#0f1726] border border-white/12 flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                          <span className="font-display text-xs font-bold tracking-wider uppercase text-emerald-300">
                            {t.sponsorsLabel}
                          </span>
                        </div>
                        <span className="font-display text-[11px] font-bold text-white/75 tabular-nums">
                          {t.sponsorsActiveCount}: {career.activeSponsorIds.length} /{' '}
                          {maxSponsorSlots}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {CAREER_SPONSORS.map((sp) => {
                          const unlocked = career.reputation >= sp.minReputation;
                          const isActive = career.activeSponsorIds.includes(sp.id);
                          const entry = career.sponsorProgress[sp.id] || {
                            progress: 0,
                            completions: 0,
                          };
                          const perkAlreadyUnlocked =
                            sp.unlockPerk && career.unlockedPerks.includes(sp.unlockPerk);
                          return (
                            <div
                              key={sp.id}
                              className={`p-2.5 rounded-lg border flex flex-col justify-between gap-2 ${
                                isActive
                                  ? 'bg-[#17253b] border-emerald-400/50'
                                  : unlocked
                                    ? 'bg-[#121c2c] border-white/10'
                                    : 'bg-[#0c1320] border-white/6 opacity-70'
                              }`}
                            >
                              <div className="flex flex-col gap-1">
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    <span
                                      className="w-2 h-3.5 rounded-xs shrink-0"
                                      style={{ backgroundColor: sp.accentColor }}
                                    />
                                    <span className="font-display text-[11px] font-bold text-white truncate">
                                      {sp.name}
                                    </span>
                                  </div>
                                  {unlocked ? (
                                    <button
                                      type="button"
                                      onClick={() => onToggleSponsor(sp.id)}
                                      className={`px-2 py-0.5 rounded text-[10px] font-display font-bold transition-colors shrink-0 ${
                                        isActive
                                          ? 'bg-emerald-500 text-slate-950'
                                          : 'bg-white/10 hover:bg-white/20 text-white'
                                      }`}
                                    >
                                      {isActive ? t.sponsorActiveBadge : t.sponsorSignBtn}
                                    </button>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-white/55 tabular-nums shrink-0">
                                      <Lock className="w-3 h-3" />
                                      {t.sponsorLockedPrefix} {sp.minReputation} REP
                                    </span>
                                  )}
                                </div>

                                <div className="text-[11px] text-white/80 leading-snug">
                                  {t.sponsorGoals[sp.goalType]}
                                </div>

                                <div className="flex items-center justify-between gap-2 text-[10px] text-white/60 tabular-nums">
                                  <span>
                                    {t.sponsorRewardPrefix}: +{sp.rewardRep} REP · +{sp.rewardRating}{' '}
                                    {t.driverRatingLabel}
                                  </span>
                                  <span>
                                    {entry.progress}/{sp.targetCount}
                                    {entry.completions > 0
                                      ? ` · ×${entry.completions}`
                                      : ''}
                                  </span>
                                </div>

                                {sp.unlockPerk && (
                                  <div
                                    className={`text-[10px] font-semibold ${
                                      perkAlreadyUnlocked ? 'text-emerald-300' : 'text-amber-300/90'
                                    }`}
                                  >
                                    {perkAlreadyUnlocked ? '✓ ' : ''}
                                    {t.sponsorUnlocks[sp.unlockPerk]}
                                  </div>
                                )}
                              </div>

                              <div className="h-1 w-full rounded bg-black/40 overflow-hidden">
                                <div
                                  className="h-full transition-all"
                                  style={{
                                    width: `${Math.min(
                                      100,
                                      Math.round((entry.progress / sp.targetCount) * 100)
                                    )}%`,
                                    backgroundColor: sp.accentColor,
                                  }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* 4. SEASON HISTORY LOG */}
                    <div className="p-3 rounded-xl bg-[#0f1726] border border-white/12 flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <History className="w-4 h-4 text-amber-300 shrink-0" />
                          <span className="font-display text-xs font-bold tracking-wider uppercase text-amber-200">
                            {t.careerHistoryTitle}
                          </span>
                        </div>
                        <span className="font-display text-[11px] font-bold text-white/60 tabular-nums">
                          {t.careerHistorySeasonPrefix}
                          {career.seasonNumber}
                        </span>
                      </div>

                      {career.seasonHistory.length === 0 ? (
                        <div className="text-[11px] text-white/55">{t.careerHistoryEmpty}</div>
                      ) : (
                        <div className="flex flex-col gap-1.5">
                          {career.seasonHistory
                            .slice()
                            .sort((a, b) => b.seasonNumber - a.seasonNumber)
                            .map((entry) => (
                              <div
                                key={`${entry.seasonNumber}-${entry.teamId}`}
                                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#121c2c] border border-white/8 text-[11px] tabular-nums"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className="font-display font-bold text-amber-300 shrink-0">
                                    {t.careerHistorySeasonPrefix}
                                    {entry.seasonNumber}
                                  </span>
                                  <span
                                    className="w-2 h-3.5 rounded-xs shrink-0"
                                    style={{ backgroundColor: entry.teamColor }}
                                  />
                                  <CountryFlag code={entry.flagCode} size="xs" />
                                  <span className="font-semibold text-white truncate">
                                    {entry.teamName}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2.5 shrink-0 font-display font-bold">
                                  <span className="text-white">P{entry.finalPos}</span>
                                  <span className="text-sky-300">
                                    {entry.points} {t.ptsShort}
                                  </span>
                                  <span className="hidden sm:inline text-white/65">
                                    {entry.wins}
                                    {t.careerHistoryWinsLabel} · {entry.podiums}
                                    {t.careerHistoryPodiumsLabel}
                                  </span>
                                  <span className="text-teal-300">
                                    {entry.upgradesInstalled} {t.careerHistoryUpgradesLabel}
                                  </span>
                                </div>
                              </div>
                            ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {rightTab === 'calendar' && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                    {OFFICIAL_CIRCUIT_ORDER.map((cid, idx) => {
                      const res = career.results[idx];
                      const isNext = career.started && idx === career.currentRound && !isCompleted;
                      const info = t.circuits[cid];
                      const isPreviewed = previewCircuitId === cid;
                      return (
                        <button
                          key={cid}
                          type="button"
                          onClick={() => setPreviewCircuitId(cid)}
                          className={`flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-lg border text-left text-xs transition-colors cursor-pointer ${
                            isPreviewed
                              ? 'bg-red-600/25 border-red-400 text-white'
                              : isNext
                                ? 'bg-red-600/20 border-red-500/60 text-white hover:bg-red-600/30'
                                : res
                                  ? 'bg-[#1a263b] border-white/12 text-white/90 hover:bg-white/10'
                                  : 'bg-[#101827] border-white/8 text-white/70 hover:bg-white/10'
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

                {rightTab === 'drivers' && (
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

                {rightTab === 'teams' && (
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

      {showFlagPicker && (
        <CountryFlagPicker
          selectedCode={career.customDriver.flagCode}
          title={t.driverFlagLabel}
          searchPlaceholder={t.searchCountryPlaceholder}
          emptyLabel={t.noCountriesFound}
          language={language}
          onSelect={(code) => onUpdateCustomDriver({ flagCode: code })}
          onClose={() => setShowFlagPicker(false)}
        />
      )}
    </div>
  );
}
