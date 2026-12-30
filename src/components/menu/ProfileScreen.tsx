import {
  ArrowLeft,
  Award,
  CalendarRange,
  Camera,
  Check,
  ChevronDown,
  Crown,
  Flag,
  Gauge,
  Layers,
  RotateCcw,
  Star,
  Timer,
  Trash2,
  Trophy,
} from 'lucide-react';
import { ChangeEvent, useRef, useState } from 'react';
import { getCountryName } from '../../data/countries';
import {
  computeTotalProfileStats,
  DEFAULT_HELMET_COLOR,
  getPlayerFullName,
  HELMET_COLOR_PRESETS,
  PlayerProfileUpdatePartial,
  processProfileAvatarFile,
} from '../../data/profile';
import { TranslationDict } from '../../i18n/translations';
import { LanguageCode, PlayerProfile, ProfileStatsScope } from '../../types/game';
import { CountryFlag } from '../CountryFlag';
import { CountryFlagPicker } from '../CountryFlagPicker';
import { HelmetIcon } from '../HelmetIcon';

interface ProfileScreenProps {
  profile: PlayerProfile;
  language: LanguageCode;
  t: TranslationDict;
  onBack: () => void;
  onUpdateProfile: (partial: PlayerProfileUpdatePartial) => void;
  onClearStats: (scope: ProfileStatsScope) => void;
}

export function ProfileScreen({
  profile,
  language,
  t,
  onBack,
  onUpdateProfile,
  onClearStats,
}: ProfileScreenProps) {
  const [showFlagPicker, setShowFlagPicker] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [statsTab, setStatsTab] = useState<ProfileStatsScope>('career');
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const displayName = getPlayerFullName(profile) || t.profileDefaultName;
  const activeHelmetColor = (profile.helmetColor || DEFAULT_HELMET_COLOR).toUpperCase();
  const countryName = getCountryName(profile.flagCode, language);

  const handleAvatarSelected = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setAvatarError(null);
    try {
      const dataUrl = await processProfileAvatarFile(file);
      onUpdateProfile({ avatarDataUrl: dataUrl });
    } catch {
      setAvatarError(t.avatarLoadError);
    }
  };

  const statsTabs: Array<{
    id: ProfileStatsScope;
    label: string;
    icon: typeof Trophy;
    activeClass: string;
  }> = [
    {
      id: 'career',
      label: t.menuCareer,
      icon: Trophy,
      activeClass: 'bg-amber-500/20 border-amber-400/60 text-amber-200',
    },
    {
      id: 'championship',
      label: t.menuChampionship,
      icon: CalendarRange,
      activeClass: 'bg-sky-500/20 border-sky-400/60 text-sky-200',
    },
    {
      id: 'simple',
      label: t.menuSimpleRace,
      icon: Flag,
      activeClass: 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200',
    },
    {
      id: 'all',
      label: t.statsTabTotal,
      icon: Layers,
      activeClass: 'bg-red-500/20 border-red-400/60 text-red-200',
    },
  ];

  const activeTabLabel = statsTabs.find((tab) => tab.id === statsTab)?.label ?? t.menuCareer;
  const statsByMode = profile.statsByMode;
  const totalStats = statsByMode ? computeTotalProfileStats(statsByMode) : profile.stats;
  const fullModeStats =
    statsTab === 'career'
      ? statsByMode.career
      : statsTab === 'championship'
        ? statsByMode.championship
        : totalStats;
  const activeModeValues = statsTab === 'simple' ? statsByMode.simple : fullModeStats;

  const baseStatItems = [
    {
      id: 'races',
      label: t.statRacesPlayed,
      value: activeModeValues.racesPlayed,
      icon: Flag,
      iconColor: 'text-slate-200',
      accentBorder: 'border-white/12',
      accentBg: 'bg-[#152032]',
    },
    {
      id: 'wins',
      label: t.statWins,
      value: activeModeValues.wins,
      icon: Trophy,
      iconColor: 'text-amber-400',
      accentBorder: 'border-amber-400/30',
      accentBg: 'bg-amber-950/20',
    },
    {
      id: 'podiums',
      label: t.statPodiums,
      value: activeModeValues.podiums,
      icon: Award,
      iconColor: 'text-orange-400',
      accentBorder: 'border-orange-400/25',
      accentBg: 'bg-orange-950/15',
    },
  ];

  const poleItem =
    statsTab !== 'simple'
      ? [
          {
            id: 'poles',
            label: t.statPoles,
            value: fullModeStats.poles,
            icon: Timer,
            iconColor: 'text-cyan-400',
            accentBorder: 'border-cyan-400/25',
            accentBg: 'bg-cyan-950/15',
          },
        ]
      : [];

  const commonTailItems = [
    {
      id: 'points',
      label: t.statTotalPoints,
      value: activeModeValues.totalPoints,
      icon: Star,
      iconColor: 'text-emerald-400',
      accentBorder: 'border-emerald-400/25',
      accentBg: 'bg-emerald-950/15',
    },
    {
      id: 'fastestLaps',
      label: t.statFastestLaps,
      value: activeModeValues.fastestLaps,
      icon: Gauge,
      iconColor: 'text-violet-400',
      accentBorder: 'border-violet-400/25',
      accentBg: 'bg-violet-950/15',
    },
  ];

  const championshipItem =
    statsTab !== 'simple'
      ? [
          {
            id: 'championships',
            label: t.statChampionshipsWon,
            value: fullModeStats.championshipsWon,
            icon: Crown,
            iconColor: 'text-red-400',
            accentBorder: 'border-red-500/35',
            accentBg: 'bg-red-950/20',
          },
        ]
      : [];

  const statItems = [...baseStatItems, ...poleItem, ...commonTailItems, ...championshipItem];

  return (
    <div className="fixed inset-0 z-30 flex flex-col bg-[#0e1522] text-white">
      {/* Compact Header with Clear VOLVER Button */}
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
            <HelmetIcon className="w-5 h-5 text-red-400 shrink-0" />
            <h1 className="font-display text-sm sm:text-lg font-bold tracking-wider uppercase truncate">
              {t.profileTitle}
            </h1>
          </div>
        </div>

        <div className="hidden sm:flex items-center gap-1.5 text-[11px] font-semibold text-emerald-400/90 shrink-0">
          <Check className="w-3.5 h-3.5" />
          <span>{t.autoSaved}</span>
        </div>
      </header>

      {/* Scrollable Landscape-Friendly Workspace */}
      <div className="flex-1 min-h-0 overflow-y-auto modal-scroll pt-3 pb-5 px-2.5 sm:pt-4 sm:pb-6 sm:px-5 flex flex-col items-center justify-start">
        <div className="w-full max-w-5xl my-auto shrink-0 flex flex-col gap-3 sm:gap-4">
          {/* Unified Pilot Identity Card: 512x512 Photo, Name, Last Name, 3-Letter Code, Number, Flag & Helmet Color */}
          <div className="p-3.5 sm:p-5 rounded-xl bg-[#152032] border border-white/12 shadow-xl flex flex-col gap-3.5">
            <div className="flex flex-col lg:flex-row lg:items-center gap-3.5 sm:gap-4">
              {/* Avatar Preview & Gallery Actions */}
              <div className="flex items-center gap-3 min-w-0 lg:w-[270px] shrink-0">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  title={t.avatarUploadBtn}
                  className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-full border-2 border-white/25 hover:border-white/55 flex items-center justify-center shrink-0 shadow-lg overflow-hidden transition-colors group"
                  style={{
                    backgroundColor: profile.avatarDataUrl ? '#0c1320' : activeHelmetColor,
                  }}
                >
                  {profile.avatarDataUrl ? (
                    <img
                      src={profile.avatarDataUrl}
                      alt={displayName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <HelmetIcon className="w-8 h-8 sm:w-9 sm:h-9 text-white drop-shadow" />
                  )}
                  <span className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                    <Camera className="w-5 h-5 text-white" />
                  </span>
                </button>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/*"
                  onChange={handleAvatarSelected}
                  className="hidden"
                />

                <div className="flex flex-col gap-1.5 min-w-0">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <CountryFlag code={profile.flagCode} size="sm" />
                    <span className="font-display text-sm font-bold tracking-wider text-white truncate">
                      {displayName}
                    </span>
                    {profile.code && (
                      <span className="px-1.5 py-0.5 rounded bg-white/10 font-display text-[10px] font-bold tracking-widest text-white/85 shrink-0">
                        {profile.code}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#1d2c44] hover:bg-[#273b5a] border border-white/15 font-display text-[11px] font-bold tracking-wider uppercase text-white transition-colors"
                    >
                      <Camera className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                      <span>{t.avatarUploadBtn}</span>
                    </button>

                    {profile.avatarDataUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          setAvatarError(null);
                          onUpdateProfile({ avatarDataUrl: null });
                        }}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#121a28] hover:bg-white/10 border border-white/15 font-display text-[11px] font-bold tracking-wider uppercase text-white/85 transition-colors"
                      >
                        <RotateCcw className="w-3.5 h-3.5 text-red-400 shrink-0" />
                        <span>{t.avatarRestoreHelmetBtn}</span>
                      </button>
                    )}
                  </div>

                  <p className="text-[10px] sm:text-[11px] text-white/55 leading-tight">
                    {t.avatarRecommendedSize}
                  </p>
                  {avatarError && (
                    <p className="text-[10px] sm:text-[11px] text-red-400 font-semibold leading-tight">
                      {avatarError}
                    </p>
                  )}
                </div>
              </div>

              {/* Unified Identity Inputs */}
              <div className="flex-1 min-w-0 grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
                {/* First Name */}
                <label className="flex flex-col gap-1 min-w-0">
                  <span className="text-[10px] sm:text-[11px] font-display font-bold uppercase tracking-wider text-white/65 truncate">
                    {t.driverFirstNameLabel}
                  </span>
                  <input
                    type="text"
                    maxLength={16}
                    value={profile.firstName}
                    onChange={(e) => onUpdateProfile({ firstName: e.target.value })}
                    placeholder="Alex"
                    className="w-full px-3 py-2 rounded-lg bg-[#0c1320] border border-white/15 focus:border-red-500 focus:outline-none font-display text-sm font-bold tracking-wide text-white placeholder:text-white/35 transition-colors"
                  />
                </label>

                {/* Last Name */}
                <label className="flex flex-col gap-1 min-w-0">
                  <span className="text-[10px] sm:text-[11px] font-display font-bold uppercase tracking-wider text-white/65 truncate">
                    {t.driverLastNameLabel}
                  </span>
                  <input
                    type="text"
                    maxLength={16}
                    value={profile.lastName}
                    onChange={(e) => onUpdateProfile({ lastName: e.target.value })}
                    placeholder="Rivera"
                    className="w-full px-3 py-2 rounded-lg bg-[#0c1320] border border-white/15 focus:border-red-500 focus:outline-none font-display text-sm font-bold tracking-wide text-white placeholder:text-white/35 transition-colors"
                  />
                </label>

                {/* 3-Letter Code */}
                <label className="flex flex-col gap-1 min-w-0">
                  <span className="text-[10px] sm:text-[11px] font-display font-bold uppercase tracking-wider text-white/65 truncate">
                    {t.driverCodeLabel}
                  </span>
                  <input
                    type="text"
                    maxLength={3}
                    value={profile.code}
                    onChange={(e) => {
                      const cleaned = e.target.value
                        .replace(/[^a-zA-Z]/g, '')
                        .toUpperCase()
                        .slice(0, 3);
                      onUpdateProfile({ code: cleaned });
                    }}
                    placeholder="RIV"
                    className="w-full px-3 py-2 rounded-lg bg-[#0c1320] border border-white/15 focus:border-red-500 focus:outline-none font-display text-sm font-bold uppercase tracking-widest text-white placeholder:text-white/35 transition-colors"
                  />
                </label>

                {/* Racing Number (1-99) */}
                <div className="flex flex-col gap-1 min-w-0">
                  <span className="text-[10px] sm:text-[11px] font-display font-bold uppercase tracking-wider text-white/65 truncate">
                    {t.driverNumberLabel}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateProfile({ number: Math.max(1, profile.number - 1) })
                      }
                      className="w-8 h-[38px] rounded-lg bg-[#0c1320] hover:bg-white/10 border border-white/15 font-display font-bold text-sm text-white shrink-0 transition-colors"
                    >
                      -
                    </button>
                    <input
                      type="number"
                      min={1}
                      max={99}
                      value={profile.number}
                      onChange={(e) => {
                        const parsed = Number(e.target.value);
                        if (!Number.isFinite(parsed)) return;
                        onUpdateProfile({
                          number: Math.max(1, Math.min(99, Math.round(parsed))),
                        });
                      }}
                      className="w-full min-w-0 px-1 py-2 rounded-lg bg-[#0c1320] border border-white/15 text-center font-display text-sm font-bold tabular-nums text-white focus:border-red-500 focus:outline-none transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateProfile({ number: Math.min(99, profile.number + 1) })
                      }
                      className="w-8 h-[38px] rounded-lg bg-[#0c1320] hover:bg-white/10 border border-white/15 font-display font-bold text-sm text-white shrink-0 transition-colors"
                    >
                      +
                    </button>
                  </div>
                </div>

                {/* Country Flag Selector */}
                <div className="flex flex-col gap-1 min-w-0 col-span-2">
                  <span className="text-[10px] sm:text-[11px] font-display font-bold uppercase tracking-wider text-white/65 truncate">
                    {t.playerFlagLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowFlagPicker(true)}
                    className="w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg bg-[#0c1320] hover:bg-[#101a2c] border border-white/15 hover:border-white/30 text-left transition-colors"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <CountryFlag code={profile.flagCode} size="sm" />
                      <span className="text-sm font-semibold text-white truncate">
                        {countryName}
                      </span>
                      <span className="font-display text-[10px] font-bold text-white/45 shrink-0">
                        {profile.flagCode}
                      </span>
                    </span>
                    <ChevronDown className="w-4 h-4 text-white/60 shrink-0" />
                  </button>
                </div>

                {/* Helmet Color Swatches + Custom Color */}
                <div className="flex flex-col gap-1 min-w-0 col-span-2">
                  <span className="text-[10px] sm:text-[11px] font-display font-bold uppercase tracking-wider text-white/65 truncate">
                    {t.helmetColorLabel}
                  </span>
                  <div className="flex items-center gap-1.5 flex-wrap px-2.5 py-1.5 rounded-lg bg-[#0c1320] border border-white/15 min-h-[38px]">
                    {HELMET_COLOR_PRESETS.map((hex) => {
                      const selected = activeHelmetColor === hex;
                      return (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => onUpdateProfile({ helmetColor: hex })}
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
                      className="w-6 h-6 rounded-full border border-white/30 flex items-center justify-center cursor-pointer ml-auto"
                      style={{ backgroundColor: activeHelmetColor }}
                    >
                      <HelmetIcon className="w-3.5 h-3.5 text-white drop-shadow" />
                      <input
                        type="color"
                        value={activeHelmetColor}
                        onChange={(e) =>
                          onUpdateProfile({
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
            </div>
          </div>

          {/* Mode-Separated Stats with Clear Action */}
          <div className="p-3.5 sm:p-5 rounded-xl bg-[#152032] border border-white/12 shadow-xl flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
                <h2 className="font-display text-xs sm:text-sm font-bold tracking-wider uppercase text-white/90">
                  {t.statsTitle}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setConfirmClearOpen(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-red-500/12 hover:bg-red-500/22 border border-red-400/30 font-display text-[10.5px] sm:text-[11px] font-bold tracking-wider uppercase text-red-200 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5 text-red-400 shrink-0" />
                <span>{t.clearStatsBtn}</span>
              </button>
            </div>

            {/* Independent Mode Tabs: Career / Championship / Simple Race / Total */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 sm:gap-2">
              {statsTabs.map((tab) => {
                const TabIcon = tab.icon;
                const active = statsTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStatsTab(tab.id)}
                    className={`flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg border font-display text-[10.5px] sm:text-xs font-bold tracking-wider uppercase transition-colors ${
                      active
                        ? tab.activeClass
                        : 'bg-[#0c1320] hover:bg-[#121c30] border-white/10 text-white/65 hover:text-white'
                    }`}
                  >
                    <TabIcon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Mode-Specific Stat Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3">
              {statItems.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.id}
                    className={`flex flex-col justify-between gap-2 p-3 sm:p-3.5 rounded-lg border ${item.accentBorder} ${item.accentBg}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] sm:text-[11px] font-display font-bold uppercase tracking-wider text-white/70 leading-tight">
                        {item.label}
                      </span>
                      <Icon className={`w-4 h-4 shrink-0 ${item.iconColor}`} />
                    </div>
                    <div className="font-display text-2xl sm:text-3xl font-black tracking-tight tabular-nums text-white leading-none">
                      {item.value}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Confirmation Dialog before Clearing Stats */}
      {confirmClearOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-3 sm:p-4">
          <div className="w-full max-w-md bg-[#121a2a] border border-white/15 rounded-xl p-4 sm:p-5 flex flex-col gap-3.5 shadow-2xl">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-red-500/20 border border-red-400/45 flex items-center justify-center shrink-0">
                <Trash2 className="w-4 h-4 text-red-300" />
              </div>
              <h3 className="font-display text-sm sm:text-base font-bold tracking-wider uppercase text-white">
                {t.clearStatsConfirmTitle}
              </h3>
            </div>

            <p className="text-xs sm:text-sm text-white/75 leading-relaxed">
              {t.clearStatsConfirmDesc}
            </p>

            <div className="flex flex-col gap-2 pt-1">
              {statsTab !== 'all' && (
                <button
                  type="button"
                  onClick={() => {
                    onClearStats(statsTab);
                    setConfirmClearOpen(false);
                  }}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-amber-600/90 hover:bg-amber-500 font-display text-xs font-bold tracking-wider uppercase text-white transition-colors"
                >
                  {t.clearStatsCurrentModeBtn} · {activeTabLabel}
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  onClearStats('all');
                  setConfirmClearOpen(false);
                }}
                className="w-full px-3.5 py-2.5 rounded-lg bg-red-600 hover:bg-red-500 font-display text-xs font-bold tracking-wider uppercase text-white transition-colors"
              >
                {t.clearStatsAllModesBtn}
              </button>

              <button
                type="button"
                onClick={() => setConfirmClearOpen(false)}
                className="w-full px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/18 font-display text-xs font-semibold tracking-wider uppercase text-white/85 transition-colors"
              >
                {t.cancelBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      {showFlagPicker && (
        <CountryFlagPicker
          selectedCode={profile.flagCode}
          title={t.selectCountryTitle}
          searchPlaceholder={t.searchCountryPlaceholder}
          emptyLabel={t.noCountriesFound}
          language={language}
          onSelect={(code) => onUpdateProfile({ flagCode: code })}
          onClose={() => setShowFlagPicker(false)}
        />
      )}
    </div>
  );
}
