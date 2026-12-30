import {
  Check,
  Gamepad2,
  Globe,
  Minus,
  Monitor,
  Music,
  Plus,
  RotateCcw,
  Settings,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  DEFAULT_SIM_PHYSICS,
  GRAPHICS_PRESET_DEFAULTS,
  TranslationDict,
  getDefaultGameSettings,
  markPitStopModeUserSet,
} from '../i18n/translations';
import { SimPhysicsPanel } from './menu/SimPhysicsPanel';
import {
  AiDifficulty,
  CameraMode,
  DrivingMode,
  GameSettings,
  GraphicsFpsLimit,
  GraphicsPreset,
  GraphicsResolutionScale,
  LanguageCode,
  SteeringMode,
} from '../types/game';

interface SettingsContentProps {
  settings: GameSettings;
  inRace?: boolean;
  t: TranslationDict;
  onRequestTiltPermission: () => void;
  onUpdateSettings: (partial: Partial<GameSettings>) => void;
}

type SettingsTabId = 'graphics' | 'controls' | 'gameplay' | 'audio' | 'general';

const LANGUAGES: Array<{ code: LanguageCode; label: string }> = [
  { code: 'en', label: 'English' },
  { code: 'es', label: 'Español' },
  { code: 'pt', label: 'Português' },
  { code: 'it', label: 'Italiano' },
  { code: 'de', label: 'Deutsch' },
  { code: 'fr', label: 'Français' },
];

export function SettingsPanelContent({
  settings,
  inRace = false,
  t,
  onRequestTiltPermission,
  onUpdateSettings,
}: SettingsContentProps) {
  const [activeTab, setActiveTab] = useState<SettingsTabId>('graphics');
  const [showSimPhysics, setShowSimPhysics] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetDone, setResetDone] = useState(false);
  const resetTimerRef = useRef<number | null>(null);
  const lastNonZeroVolumeRef = useRef(1.0);

  const musicVolPct = Math.round((settings.musicVolume ?? 1.0) * 100);
  if (settings.musicVolume > 0.01) {
    lastNonZeroVolumeRef.current = settings.musicVolume;
  }

  useEffect(() => {
    return () => {
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
        resetTimerRef.current = null;
      }
    };
  }, []);

  const setMusicPercent = (pct: number) => {
    const clamped = Math.max(0, Math.min(100, Math.round(pct)));
    onUpdateSettings({ musicVolume: clamped / 100 });
  };

  const handleResetDefaults = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      setResetDone(false);
      if (resetTimerRef.current !== null) window.clearTimeout(resetTimerRef.current);
      resetTimerRef.current = window.setTimeout(() => {
        resetTimerRef.current = null;
        setConfirmReset(false);
      }, 3500);
      return;
    }
    if (resetTimerRef.current !== null) window.clearTimeout(resetTimerRef.current);
    const defaults = getDefaultGameSettings(settings.language);
    markPitStopModeUserSet();
    onUpdateSettings(defaults);
    setConfirmReset(false);
    setResetDone(true);
    resetTimerRef.current = window.setTimeout(() => {
      resetTimerRef.current = null;
      setResetDone(false);
    }, 2400);
  };

  const steeringOptions: Array<{ id: SteeringMode; label: string }> = [
    { id: 'arrows', label: t.steeringArrows },
    { id: 'wheel', label: t.steeringWheel },
    { id: 'tilt', label: t.steeringTilt },
  ];

  const cameraOptions: Array<{ id: CameraMode; label: string }> = [
    { id: 'tcam', label: t.cameraTcam },
    { id: 'cockpit', label: t.cameraCockpit },
    { id: 'chase', label: t.cameraChase },
  ];

  const tabs: Array<{ id: SettingsTabId; label: string; icon: typeof Monitor }> = [
    { id: 'graphics', label: t.settingsTabGraphics, icon: Monitor },
    { id: 'controls', label: t.settingsTabControls, icon: Gamepad2 },
    { id: 'gameplay', label: t.settingsTabGameplay, icon: Wrench },
    { id: 'audio', label: t.settingsTabAudio, icon: Volume2 },
    { id: 'general', label: t.settingsTabGeneral, icon: Settings },
  ];

  const pitMode = settings.pitStopMode ?? 'auto';

  return (
    <div className="flex flex-col gap-3">
      {/* Tab navigation bar */}
      <div
        role="tablist"
        aria-label={t.settings}
        className="flex gap-1.5 overflow-x-auto pb-1 sm:grid sm:grid-cols-5 sm:overflow-visible sm:pb-0"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setActiveTab(tab.id);
                setConfirmReset(false);
              }}
              className={`min-h-[42px] shrink-0 sm:shrink flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border text-[11px] sm:text-xs font-display font-bold uppercase tracking-wide transition-colors whitespace-nowrap ${
                active
                  ? 'bg-red-600 border-red-400 text-white shadow-md'
                  : 'bg-[#101827] border-white/10 text-white/70 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Panel: GRAPHICS */}
      {activeTab === 'graphics' && (
        <div className="grid grid-cols-1 min-[560px]:grid-cols-2 gap-2.5 sm:gap-3 items-start">
          {/* Graphics Quality Preset & Individual Controls */}
          <div className="p-3 rounded-lg bg-[#101827] border border-white/10 flex flex-col gap-2.5">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-white/75 uppercase tracking-wider">
              <Monitor className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <span>{t.graphicsTitle}</span>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {(['low', 'medium', 'high'] as GraphicsPreset[]).map((preset) => {
                const active = settings.graphics.preset === preset;
                const label =
                  preset === 'low'
                    ? t.graphicsPresetLow
                    : preset === 'medium'
                      ? t.graphicsPresetMedium
                      : t.graphicsPresetHigh;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() =>
                      onUpdateSettings({
                        graphics: { ...GRAPHICS_PRESET_DEFAULTS[preset] },
                      })
                    }
                    className={`min-h-[40px] py-1.5 px-2 rounded-lg border text-xs font-display font-bold uppercase tracking-wide transition-colors ${
                      active
                        ? 'bg-red-600 border-red-400 text-white shadow'
                        : 'bg-[#1a2232] border-white/10 text-white/75 hover:bg-white/10'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            {/* Resolution Scale */}
            <div className="flex flex-col gap-1.5 p-2 rounded-lg bg-[#151f30] border border-white/10">
              <span className="text-[10.5px] font-semibold text-white/65 uppercase px-0.5">
                {t.graphicsResLabel}
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(['low', 'normal', 'high'] as GraphicsResolutionScale[]).map((scale) => {
                  const active = settings.graphics.resolutionScale === scale;
                  return (
                    <button
                      key={scale}
                      type="button"
                      onClick={() =>
                        onUpdateSettings({
                          graphics: { ...settings.graphics, resolutionScale: scale },
                        })
                      }
                      className={`min-h-[36px] py-1 rounded border text-[10.5px] font-display font-bold transition-colors ${
                        active
                          ? 'bg-sky-600 border-sky-400 text-white'
                          : 'bg-[#0e1522] border-white/10 text-white/65 hover:bg-white/10'
                      }`}
                    >
                      {scale === 'low'
                        ? t.graphicsResLow
                        : scale === 'normal'
                          ? t.graphicsResNormal
                          : t.graphicsResHigh}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {/* Shadows Toggle */}
              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({
                    graphics: {
                      ...settings.graphics,
                      shadowsEnabled: !settings.graphics.shadowsEnabled,
                    },
                  })
                }
                className="min-h-[42px] flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#151f30] border border-white/10 hover:bg-white/10 transition-colors"
              >
                <span className="text-[11px] font-semibold text-white truncate">
                  {t.graphicsShadowsLabel}
                </span>
                <span
                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                    settings.graphics.shadowsEnabled
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-white/10 text-white/50'
                  }`}
                >
                  {settings.graphics.shadowsEnabled ? t.on : t.off}
                </span>
              </button>

              {/* FPS Limit */}
              <div className="flex flex-col gap-1 p-1.5 rounded-lg bg-[#151f30] border border-white/10">
                <span className="text-[10px] font-semibold text-white/60 uppercase truncate px-0.5">
                  {t.graphicsFpsLabel}
                </span>
                <div className="grid grid-cols-2 gap-1">
                  {([30, 60] as GraphicsFpsLimit[]).map((fps) => {
                    const active = settings.graphics.fpsLimit === fps;
                    return (
                      <button
                        key={fps}
                        type="button"
                        onClick={() =>
                          onUpdateSettings({
                            graphics: { ...settings.graphics, fpsLimit: fps },
                          })
                        }
                        className={`min-h-[30px] py-1 rounded border text-[10px] font-display font-bold tabular-nums transition-colors ${
                          active
                            ? 'bg-sky-600 border-sky-400 text-white'
                            : 'bg-[#0e1522] border-white/10 text-white/65 hover:bg-white/10'
                        }`}
                      >
                        {fps} FPS
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Camera & Visual HUD Overlays */}
          <div className="flex flex-col gap-2.5">
            <div className="p-3 rounded-lg bg-[#101827] border border-white/10 flex flex-col gap-2">
              <span className="text-[11px] font-semibold text-white/65 uppercase tracking-wider">
                {t.cameraMode}
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {cameraOptions.map((opt) => {
                  const active = settings.cameraMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onUpdateSettings({ cameraMode: opt.id })}
                      className={`min-h-[40px] py-1.5 px-2 rounded-lg text-[11px] sm:text-xs font-semibold border transition-colors truncate ${
                        active
                          ? 'bg-red-600 border-red-400 text-white'
                          : 'bg-[#1a2232] border-white/10 text-white/75 hover:bg-white/10'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({ cameraMotionEnabled: !settings.cameraMotionEnabled })
                }
                className="min-h-[40px] flex items-center justify-between px-3 py-1.5 rounded-lg bg-[#1a2232] border border-white/10 hover:bg-white/10 transition-colors"
              >
                <span className="text-[11px] sm:text-xs font-semibold text-white truncate">
                  {t.cameraMotionLabel}
                </span>
                <span
                  className={`text-[11px] font-bold px-2 py-0.5 rounded shrink-0 ${
                    settings.cameraMotionEnabled
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-white/10 text-white/50'
                  }`}
                >
                  {settings.cameraMotionEnabled ? t.on : t.off}
                </span>
              </button>
            </div>

            <div className="p-3 rounded-lg bg-[#101827] border border-white/10 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => onUpdateSettings({ racingLineEnabled: !settings.racingLineEnabled })}
                className="min-h-[40px] flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-[#1a2232] border border-white/10 hover:bg-white/10 transition-colors"
              >
                <span className="text-[11px] sm:text-xs font-semibold text-white truncate">
                  {t.racingLineLabel}
                </span>
                <span
                  className={`text-[10.5px] font-bold px-2 py-0.5 rounded shrink-0 ${
                    settings.racingLineEnabled
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-white/10 text-white/50'
                  }`}
                >
                  {settings.racingLineEnabled ? t.on : t.off}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onUpdateSettings({ aiLabelsEnabled: !settings.aiLabelsEnabled })}
                className="min-h-[40px] flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-[#1a2232] border border-white/10 hover:bg-white/10 transition-colors"
              >
                <span className="text-[11px] sm:text-xs font-semibold text-white truncate">
                  {t.aiLabelsLabel}
                </span>
                <span
                  className={`text-[10.5px] font-bold px-2 py-0.5 rounded shrink-0 ${
                    settings.aiLabelsEnabled
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-white/10 text-white/50'
                  }`}
                >
                  {settings.aiLabelsEnabled ? t.on : t.off}
                </span>
              </button>

              {!inRace && (
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ haloEnabled: !settings.haloEnabled })}
                  className="min-h-[44px] flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-[#1a2232] border border-white/10 hover:bg-white/10 transition-colors text-left"
                >
                  <div className="flex flex-col min-w-0">
                    <span className="text-[11px] sm:text-xs font-semibold text-white truncate">
                      {t.haloLabel}
                    </span>
                    <span className="text-[10px] text-white/50 truncate">
                      {settings.haloEnabled ? t.haloActiveHint : t.haloClassicHint}
                    </span>
                  </div>
                  <span
                    className={`text-[10.5px] font-bold px-2 py-0.5 rounded shrink-0 ${
                      settings.haloEnabled
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-white/10 text-white/55'
                    }`}
                  >
                    {settings.haloEnabled ? t.on : t.off}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tab Panel: CONTROLS */}
      {activeTab === 'controls' && (
        <div className="grid grid-cols-1 min-[560px]:grid-cols-2 gap-2.5 sm:gap-3 items-start">
          {/* Steering Type + Calibration / Sensitivity */}
          <div className="p-3 rounded-lg bg-[#101827] border border-white/10 flex flex-col gap-2">
            <span className="text-[11px] font-semibold text-white/65 uppercase tracking-wider">
              {t.steeringMode}
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {steeringOptions.map((opt) => {
                const active = settings.steeringMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      onUpdateSettings({ steeringMode: opt.id });
                      if (opt.id === 'tilt') onRequestTiltPermission();
                    }}
                    className={`min-h-[42px] py-1.5 px-2 rounded-lg text-[11px] sm:text-xs font-semibold border transition-colors truncate ${
                      active
                        ? 'bg-red-600 border-red-400 text-white'
                        : 'bg-[#1a2232] border-white/10 text-white/75 hover:bg-white/10'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {settings.steeringMode === 'tilt' && (
              <div className="mt-1 px-3 py-2 rounded-lg bg-black/30 border border-white/10">
                <div className="flex items-center justify-between text-[11px] text-white/75 mb-1.5">
                  <span>{t.tiltSensitivity}</span>
                  <span className="font-mono tabular-nums font-bold">
                    {settings.tiltSensitivity.toFixed(1)}x
                  </span>
                </div>
                <input
                  type="range"
                  min={0.6}
                  max={2.6}
                  step={0.1}
                  value={settings.tiltSensitivity}
                  onChange={(e) => onUpdateSettings({ tiltSensitivity: Number(e.target.value) })}
                  className="w-full accent-red-500 cursor-pointer"
                />
              </div>
            )}
          </div>

          <div className="flex flex-col gap-2.5">
            {/* DRS Activation Mode (Auto / Manual) */}
            <div className="p-3 rounded-lg bg-[#101827] border border-white/10 flex flex-col gap-2">
              <span className="text-[11px] font-semibold text-white/65 uppercase tracking-wider">
                {t.drsModeLabel}
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {(['auto', 'manual'] as const).map((mode) => {
                  const active = settings.drsMode === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => onUpdateSettings({ drsMode: mode })}
                      className={`min-h-[42px] py-1.5 px-3 rounded-lg text-[11px] sm:text-xs font-semibold border transition-colors ${
                        active
                          ? 'bg-red-600 border-red-400 text-white'
                          : 'bg-[#1a2232] border-white/10 text-white/75 hover:bg-white/10'
                      }`}
                    >
                      {mode === 'auto' ? t.drsAuto : t.drsManual}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Driving Mode (Arcade / Simulator) - main AJUSTES screen */}
            {!inRace && (
              <div className="p-3 rounded-lg bg-[#101827] border border-white/10 flex flex-col gap-2">
                <span className="text-[11px] font-semibold text-white/65 uppercase tracking-wider truncate">
                  {t.drivingModeLabel}
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {([
                    { id: 'arcade', label: t.drivingModeArcade },
                    { id: 'simulator', label: t.drivingModeSimulator },
                  ] as Array<{ id: DrivingMode; label: string }>).map((opt) => {
                    const active = settings.drivingMode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onUpdateSettings({ drivingMode: opt.id })}
                        className={`min-h-[42px] py-1.5 px-2 rounded-lg text-[11px] sm:text-xs font-bold tracking-wide border transition-colors truncate ${
                          active
                            ? 'bg-red-600 border-red-400 text-white'
                            : 'bg-[#1a2232] border-white/10 text-white/75 hover:bg-white/10'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                <span className="text-[10.5px] text-white/55 leading-snug">
                  {settings.drivingMode === 'simulator'
                    ? t.drivingModeSimulatorHint
                    : t.drivingModeArcadeHint}
                </span>
                {settings.drivingMode === 'simulator' && (
                  <button
                    type="button"
                    onClick={() => setShowSimPhysics(true)}
                    className="mt-0.5 min-h-[40px] w-full flex items-center justify-center gap-2 px-3 py-1.5 rounded-lg bg-[#1a2232] hover:bg-[#232e44] border border-red-400/40 text-xs font-bold tracking-wide text-white transition-colors"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5 text-red-400 shrink-0" />
                    <span>{t.simTuneBtn}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab Panel: PIT STOPS / GAMEPLAY */}
      {activeTab === 'gameplay' && (
        <div className="grid grid-cols-1 min-[560px]:grid-cols-2 gap-2.5 sm:gap-3 items-start">
          {/* Pit Stop Mode (Auto default / Manual) */}
          <div className="p-3 rounded-lg bg-[#101827] border border-white/10 flex flex-col gap-2">
            <span className="text-[11px] font-semibold text-white/65 uppercase tracking-wider">
              {t.pitStopModeLabel}
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {(['auto', 'manual'] as const).map((mode) => {
                const active = pitMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => {
                      markPitStopModeUserSet();
                      onUpdateSettings({ pitStopMode: mode });
                    }}
                    className={`min-h-[42px] py-1.5 px-3 rounded-lg text-[11px] sm:text-xs font-semibold border transition-colors ${
                      active
                        ? 'bg-red-600 border-red-400 text-white'
                        : 'bg-[#1a2232] border-white/10 text-white/75 hover:bg-white/10'
                    }`}
                  >
                    {mode === 'auto' ? t.pitModeAuto : t.pitModeManual}
                  </button>
                );
              })}
            </div>
            <span className="text-[10.5px] text-white/55 leading-snug">
              {pitMode === 'auto' ? t.pitModeAutoHint : t.pitModeManualHint}
            </span>
          </div>

          {/* AI Difficulty */}
          {!inRace && (
            <div className="p-3 rounded-lg bg-[#101827] border border-white/10 flex flex-col gap-2">
              <span className="text-[11px] font-semibold text-white/65 uppercase tracking-wider">
                {t.aiDifficultyLabel}
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {([
                  { id: 'easy', label: t.aiDifficultyEasy },
                  { id: 'medium', label: t.aiDifficultyMedium },
                  { id: 'hard', label: t.aiDifficultyHard },
                ] as Array<{ id: AiDifficulty; label: string }>).map((opt) => {
                  const active = settings.aiDifficulty === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onUpdateSettings({ aiDifficulty: opt.id })}
                      className={`min-h-[42px] py-1.5 px-2 rounded-lg text-[11px] sm:text-xs font-semibold border transition-colors truncate ${
                        active
                          ? 'bg-red-600 border-red-400 text-white'
                          : 'bg-[#1a2232] border-white/10 text-white/75 hover:bg-white/10'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab Panel: AUDIO */}
      {activeTab === 'audio' && (
        <div className="flex flex-col gap-2.5 sm:gap-3">
          {/* Master Sound / Mute Toggle */}
          <div className="p-3 rounded-lg bg-[#101827] border border-white/10 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => onUpdateSettings({ soundEnabled: !settings.soundEnabled })}
              className="min-h-[46px] flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#1a2232] border border-white/10 hover:bg-white/10 transition-colors"
            >
              <span className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-white truncate">
                {settings.soundEnabled ? (
                  <Volume2 className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : (
                  <VolumeX className="w-4 h-4 text-white/50 shrink-0" />
                )}
                <span className="truncate">{t.soundLabel}</span>
              </span>
              <span
                className={`text-[11px] font-bold px-2.5 py-1 rounded shrink-0 ${
                  settings.soundEnabled
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-white/10 text-white/50'
                }`}
              >
                {settings.soundEnabled ? t.on : t.off}
              </span>
            </button>
            <span className="text-[10.5px] text-white/55 leading-snug px-0.5">
              {t.audioSfxHint}
            </span>
          </div>

          {/* Menu Music Volume Control */}
          {!inRace && (
            <div className="p-3 rounded-lg bg-[#101827] border border-white/10 flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-[11px] font-semibold text-white/75 uppercase tracking-wider truncate">
                  <Music className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                  <span className="truncate">{t.musicVolumeLabel}</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (!settings.soundEnabled) {
                      onUpdateSettings({
                        soundEnabled: true,
                        musicVolume:
                          musicVolPct > 0
                            ? settings.musicVolume
                            : lastNonZeroVolumeRef.current || 1.0,
                      });
                    } else {
                      setMusicPercent(
                        musicVolPct > 0 ? 0 : Math.round(lastNonZeroVolumeRef.current * 100) || 100
                      );
                    }
                  }}
                  title={musicVolPct === 0 || !settings.soundEnabled ? t.on : t.mutedLabel}
                  aria-label={t.musicVolumeLabel}
                  className={`px-2.5 py-1 rounded text-[10.5px] font-bold uppercase tracking-wider border transition-colors ${
                    musicVolPct === 0 || !settings.soundEnabled
                      ? 'bg-white/10 border-white/15 text-white/55 hover:bg-white/15'
                      : 'bg-orange-500/20 border-orange-400/35 text-orange-200 hover:bg-orange-500/30'
                  }`}
                >
                  {musicVolPct === 0 || !settings.soundEnabled ? t.mutedLabel : `${musicVolPct}%`}
                </button>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setMusicPercent(musicVolPct - 10)}
                  aria-label={`${t.musicVolumeLabel} -`}
                  className="w-9 h-9 rounded-lg bg-[#1a2232] hover:bg-white/15 border border-white/10 flex items-center justify-center text-white/85 shrink-0 transition-colors"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={musicVolPct}
                  onChange={(e) => setMusicPercent(Number(e.target.value))}
                  aria-label={t.musicVolumeLabel}
                  className="w-full accent-orange-500 cursor-pointer"
                />
                <button
                  type="button"
                  onClick={() => setMusicPercent(musicVolPct + 10)}
                  aria-label={`${t.musicVolumeLabel} +`}
                  className="w-9 h-9 rounded-lg bg-[#1a2232] hover:bg-white/15 border border-white/10 flex items-center justify-center text-white/85 shrink-0 transition-colors"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab Panel: GENERAL */}
      {activeTab === 'general' && (
        <div className="flex flex-col gap-2.5 sm:gap-3">
          {/* Language Selector */}
          <div className="p-3 rounded-lg bg-[#101827] border border-white/10 flex flex-col gap-2">
            <span className="flex items-center gap-1.5 text-[11px] font-semibold text-white/65 uppercase tracking-wider">
              <Globe className="w-3.5 h-3.5" />
              {t.languageLabel}
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {LANGUAGES.map((lang) => {
                const active = settings.language === lang.code;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => onUpdateSettings({ language: lang.code })}
                    className={`min-h-[40px] flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-[11px] sm:text-xs font-semibold border transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-white text-slate-900 border-white'
                        : 'bg-[#1a2232] border-white/10 text-white/80 hover:bg-white/10'
                    }`}
                  >
                    {active && <Check className="w-3.5 h-3.5 text-red-600 shrink-0" />}
                    <span>{lang.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 min-[520px]:grid-cols-2 gap-2.5">
            {/* Reset Defaults */}
            <div className="p-3 rounded-lg bg-[#101827] border border-white/10 flex flex-col justify-between gap-2">
              <button
                type="button"
                onClick={handleResetDefaults}
                className={`min-h-[42px] w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border text-xs font-display font-bold uppercase tracking-wide transition-colors ${
                  confirmReset
                    ? 'bg-red-600 border-red-400 text-white'
                    : resetDone
                      ? 'bg-emerald-600/25 border-emerald-400/50 text-emerald-200'
                      : 'bg-[#1a2232] border-white/15 text-white/85 hover:bg-white/10'
                }`}
              >
                {resetDone ? (
                  <Check className="w-4 h-4 shrink-0" />
                ) : (
                  <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>
                  {resetDone
                    ? t.settingsResetDone
                    : confirmReset
                      ? t.settingsResetConfirm
                      : t.settingsResetDefaults}
                </span>
              </button>
            </div>

            {/* Version & Credits */}
            <div className="p-3 rounded-lg bg-[#101827] border border-white/10 flex items-center justify-between gap-2">
              <span className="font-display font-black tracking-wider text-sm text-white uppercase">
                Formula GP
              </span>
              <span className="text-[11px] font-mono tabular-nums text-white/55">
                {t.settingsVersionLabel} 1.0
              </span>
            </div>
          </div>
        </div>
      )}

      {showSimPhysics && (
        <SimPhysicsPanel
          simPhysics={settings.simPhysics ?? DEFAULT_SIM_PHYSICS}
          t={t}
          onUpdateSimPhysics={(nextSim) => onUpdateSettings({ simPhysics: nextSim })}
          onBack={() => setShowSimPhysics(false)}
        />
      )}
    </div>
  );
}

interface SettingsModalProps extends SettingsContentProps {
  onClose: () => void;
}

export function SettingsModal({
  settings,
  inRace = false,
  t,
  onRequestTiltPermission,
  onUpdateSettings,
  onClose,
}: SettingsModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2 sm:p-4">
      <div className="w-full max-w-3xl max-h-full flex flex-col bg-[#12141c] border border-white/15 rounded-xl overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-3.5 py-2 sm:px-4 sm:py-2.5 bg-[#181b25] border-b border-white/10 shrink-0">
          <h2 className="font-display text-sm sm:text-lg font-bold tracking-wider text-white">
            {t.settings}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1 px-2.5 sm:px-3 py-1 sm:py-1.5 text-[11px] sm:text-xs font-bold text-white bg-red-600 hover:bg-red-500 rounded-lg transition-colors whitespace-nowrap"
          >
            <X className="w-3.5 h-3.5" />
            <span>{t.close}</span>
          </button>
        </div>

        <div className="modal-scroll flex-1 min-h-0 overflow-y-auto p-3 sm:p-4">
          <SettingsPanelContent
            settings={settings}
            inRace={inRace}
            t={t}
            onRequestTiltPermission={onRequestTiltPermission}
            onUpdateSettings={onUpdateSettings}
          />
        </div>
      </div>
    </div>
  );
}
