import { ArrowLeft, ChevronDown, ChevronLeft, ChevronRight, Move, Palette, RotateCcw, Wrench } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { getCountryName } from '../../data/countries';
import { DEFAULT_TEAMS, isTeamAtDefaultLivery } from '../../data/teams';
import { TIRE_COMPOUNDS } from '../../data/tires';
import { TranslationDict } from '../../i18n/translations';
import { CarSetupConfig, LanguageCode, LiveryLayer, TeamConfig, TireCompoundId } from '../../types/game';
import { CountryFlag } from '../CountryFlag';
import { CountryFlagPicker } from '../CountryFlagPicker';
import type { CameraPlacementTarget, GarageCameraViewPreset } from '../GarageViewport';
import { HelmetIcon } from '../HelmetIcon';
import { isDefaultCarSetup, SetupControlsContent } from '../SetupModal';
import { getTireCompoundLabel, TireBadgeIcon } from '../TireBadgeIcon';
import { LiveryEditorTab } from './LiveryEditorTab';

const HELMET_COLOR_PRESETS = [
  '#DC1E28',
  '#FF6B00',
  '#FACC15',
  '#10B981',
  '#38BDF8',
  '#2563EB',
  '#8B5CF6',
  '#EC4899',
  '#F8FAFC',
  '#18181B',
];

const CAR_COLOR_PRESETS = [
  '#DC1E28',
  '#FF6B00',
  '#FACC15',
  '#10B981',
  '#047857',
  '#38BDF8',
  '#2563EB',
  '#16255C',
  '#F472B6',
  '#94A3B8',
  '#FFFFFF',
  '#18181B',
];

type CarColorZone = 'primaryColor' | 'secondaryColor' | 'accentColor';

interface GarageScreenProps {
  teams: TeamConfig[];
  selectedTeamIndex: number;
  selectedDriverIndex: 0 | 1;
  tireCompound: TireCompoundId;
  carSetup: CarSetupConfig;
  language: LanguageCode;
  t: TranslationDict;
  onBack: () => void;
  onSelectTeamDelta: (delta: number) => void;
  onSelectDriverIndex: (idx: 0 | 1) => void;
  onUpdateTeamName: (teamIndex: number, name: string) => void;
  onUpdateTeamFlag: (teamIndex: number, flagCode: string) => void;
  onUpdateTeamColor: (teamIndex: number, field: CarColorZone, color: string) => void;
  selectedLiveryLayerId: string | null;
  haloEnabled: boolean;
  panelCollapsed?: boolean;
  onTogglePanelCollapsed?: () => void;
  cameraPanMode: boolean;
  onToggleCameraPanMode: () => void;
  snapCenterEnabled: boolean;
  snapAngleEnabled: boolean;
  onToggleSnapCenter: () => void;
  onToggleSnapAngle: () => void;
  onResolvePlacement: () => CameraPlacementTarget;
  onSelectLiveryLayer: (layerId: string | null) => void;
  canUndoLivery: boolean;
  canRedoLivery: boolean;
  onUndoLivery: () => void;
  onRedoLivery: () => void;
  onPatchTeamLiveryLayer: (
    layerId: string,
    patch: Partial<LiveryLayer>,
    options?: { recordHistory?: boolean; coalesceKey?: string }
  ) => void;
  onCommitTeamLivery: (nextLayers: LiveryLayer[]) => void;
  onRestoreDefaultLivery: (teamIndex: number) => void;
  onResetTeamColors: (teamIndex: number) => void;
  onLiveryEditorActiveChange: (active: boolean) => void;
  onRequestCameraView: (view: GarageCameraViewPreset) => void;
  onUpdateDriver: (
    teamIndex: number,
    driverIndex: 0 | 1,
    field: 'name' | 'code' | 'number' | 'flagCode' | 'helmetColor',
    value: string | number
  ) => void;
  onResetAllTeams: () => void;
  onSelectTireCompound: (compound: TireCompoundId) => void;
  onChangeSetup: (nextSetup: CarSetupConfig) => void;
  onResetSetup: () => void;
}

function GridNumberInput({
  value,
  onCommit,
}: {
  value: number;
  onCommit: (next: number) => void;
}) {
  const [draft, setDraft] = useState(String(value));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) setDraft(String(value));
  }, [value, focused]);

  return (
    <input
      type="text"
      inputMode="numeric"
      pattern="[0-9]*"
      maxLength={2}
      value={draft}
      onFocus={(e) => {
        setFocused(true);
        e.currentTarget.select();
      }}
      onChange={(e) => {
        const digits = e.target.value.replace(/\D/g, '').slice(0, 2);
        setDraft(digits);
        if (digits.length > 0) {
          const parsed = Number(digits);
          if (parsed >= 1 && parsed <= 99) onCommit(parsed);
        }
      }}
      onBlur={() => {
        setFocused(false);
        const parsed = Number(draft);
        const clamped =
          Number.isFinite(parsed) && parsed >= 1 ? Math.min(99, Math.round(parsed)) : value;
        setDraft(String(clamped));
        if (clamped !== value) onCommit(clamped);
      }}
      className="w-full px-1.5 py-1 text-xs font-display font-bold text-center tabular-nums text-white bg-[#0f1623] border border-white/15 rounded focus:outline-none focus:border-red-500"
    />
  );
}

function parseHexColor(raw: string): string | null {
  const cleaned = raw.trim().toUpperCase();
  const match = cleaned.match(/^#?([0-9A-F]{6})$/);
  return match ? `#${match[1]}` : null;
}

function HexColorField({
  value,
  ariaLabel,
  onChange,
  compact = false,
}: {
  value: string;
  ariaLabel: string;
  onChange: (hex: string) => void;
  compact?: boolean;
}) {
  const normalizedValue = value.toUpperCase();
  const [draft, setDraft] = useState(normalizedValue);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) {
      setDraft(normalizedValue);
    } else if (parseHexColor(draft) !== normalizedValue) {
      setDraft(normalizedValue);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [normalizedValue]);

  const parsedDraft = parseHexColor(draft);
  const isInvalid = draft.length > 0 && parsedDraft === null;

  return (
    <div
      className={`inline-flex items-center gap-1 rounded bg-[#101724] border transition-colors shrink-0 ${
        compact ? 'px-1.5 py-0.5' : 'px-2 py-0.5'
      } ${
        isInvalid
          ? 'border-red-400/90'
          : focused
            ? 'border-white/60'
            : 'border-white/15 hover:border-white/30'
      }`}
    >
      <label
        title={ariaLabel}
        className="flex items-center shrink-0 cursor-pointer"
      >
        <input
          type="color"
          value={normalizedValue}
          onChange={(e) => {
            const next = e.target.value.toUpperCase();
            setDraft(next);
            onChange(next);
          }}
          aria-label={ariaLabel}
          className="w-3.5 h-3.5 rounded border-0 bg-transparent p-0 cursor-pointer"
        />
      </label>
      <input
        type="text"
        value={draft}
        maxLength={7}
        spellCheck={false}
        autoComplete="off"
        autoCapitalize="characters"
        placeholder="#RRGGBB"
        aria-label={`${ariaLabel} HEX`}
        aria-invalid={isInvalid}
        onFocus={(e) => {
          setFocused(true);
          e.currentTarget.select();
        }}
        onChange={(e) => {
          const nextRaw = e.target.value.trim().toUpperCase().slice(0, 7);
          setDraft(nextRaw);
          const parsed = parseHexColor(nextRaw);
          if (parsed) {
            onChange(parsed);
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.currentTarget.blur();
          } else if (e.key === 'Escape') {
            setDraft(normalizedValue);
            e.currentTarget.blur();
          }
        }}
        onBlur={() => {
          setFocused(false);
          const parsed = parseHexColor(draft);
          if (parsed) {
            setDraft(parsed);
            if (parsed !== normalizedValue) {
              onChange(parsed);
            }
          } else {
            setDraft(normalizedValue);
          }
        }}
        className={`w-[58px] bg-transparent text-[10px] font-display font-bold uppercase tabular-nums focus:outline-none ${
          isInvalid ? 'text-red-300' : 'text-white/90'
        }`}
      />
    </div>
  );
}

export function GarageScreen({
  teams,
  selectedTeamIndex,
  selectedDriverIndex,
  tireCompound,
  carSetup,
  language,
  t,
  onBack,
  onSelectTeamDelta,
  onSelectDriverIndex,
  onUpdateTeamName,
  onUpdateTeamFlag,
  onUpdateTeamColor,
  selectedLiveryLayerId,
  haloEnabled,
  panelCollapsed = false,
  onTogglePanelCollapsed,
  cameraPanMode,
  onToggleCameraPanMode,
  snapCenterEnabled,
  snapAngleEnabled,
  onToggleSnapCenter,
  onToggleSnapAngle,
  onResolvePlacement,
  onSelectLiveryLayer,
  canUndoLivery,
  canRedoLivery,
  onUndoLivery,
  onRedoLivery,
  onPatchTeamLiveryLayer,
  onCommitTeamLivery,
  onRestoreDefaultLivery,
  onResetTeamColors,
  onLiveryEditorActiveChange,
  onRequestCameraView,
  onUpdateDriver,
  onResetAllTeams,
  onSelectTireCompound,
  onChangeSetup,
  onResetSetup,
}: GarageScreenProps) {
  const [tab, setTab] = useState<'team' | 'livery' | 'setup' | 'grid'>('team');
  const [paintZone, setPaintZone] = useState<CarColorZone>('primaryColor');
  const [flagPickerTarget, setFlagPickerTarget] = useState<
    | { type: 'team'; teamIndex: number }
    | { type: 'driver'; teamIndex: number; driverIndex: 0 | 1 }
    | null
  >(null);

  useEffect(() => {
    onLiveryEditorActiveChange(tab === 'livery');
    return () => {
      onLiveryEditorActiveChange(false);
    };
  }, [tab, onLiveryEditorActiveChange]);

  const activeTeam = teams[selectedTeamIndex] || teams[0];
  const activeDriver = activeTeam.drivers[selectedDriverIndex];
  const defaultTeam = DEFAULT_TEAMS[selectedTeamIndex] || DEFAULT_TEAMS[0];
  const isDefaultTeamPaint =
    activeTeam.primaryColor.toUpperCase() === defaultTeam.primaryColor.toUpperCase() &&
    activeTeam.secondaryColor.toUpperCase() === defaultTeam.secondaryColor.toUpperCase() &&
    activeTeam.accentColor.toUpperCase() === defaultTeam.accentColor.toUpperCase();
  const isAtDefaultLivery = isTeamAtDefaultLivery(activeTeam, defaultTeam);
  const activeZoneColor = activeTeam[paintZone];
  const [numDraft, setNumDraft] = useState(String(activeDriver.number));
  const [numFocused, setNumFocused] = useState(false);

  useEffect(() => {
    if (!numFocused) {
      setNumDraft(String(activeDriver.number));
    }
  }, [activeDriver.number, numFocused]);

  const isDefaultSetup = isDefaultCarSetup(carSetup);

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between">
      {/* Compact Top Bar of Dedicated Garage Screen */}
      <header className="pointer-events-auto flex items-center justify-between gap-3 px-3 py-2 sm:px-6 sm:py-2.5 bg-[#131d2d]/95 border-b border-white/15 shrink-0">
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
            <Wrench className="w-4 h-4 text-red-400 shrink-0" />
            <h1 className="font-display text-sm sm:text-lg font-bold tracking-wider uppercase truncate">
              {t.menuGarage}
            </h1>
          </div>
        </div>
      </header>

      {/* Left Docked Editor Panel (compact ~34% landscape width + collapsible) leaving 3D F1 car wide open */}
      <div className="flex-1 min-h-0 flex items-stretch justify-between">
        <div className="flex items-start min-h-0 h-full max-w-full">
          {!panelCollapsed && (
            <aside
              className={`pointer-events-auto h-full max-w-full bg-[#121b2b]/95 border-r border-white/15 flex flex-col overflow-hidden shadow-2xl transition-[width] duration-150 ${
                tab === 'grid'
                  ? 'w-[min(92vw,680px)]'
                  : 'w-[clamp(245px,34vw,345px)]'
              }`}
            >
              {/* 4 Clean Integrated Tabs inside Dedicated Garage */}
              <div className="grid grid-cols-4 gap-1 bg-[#0e1522] p-1 border-b border-white/10 shrink-0">
            <button
              type="button"
              onClick={() => setTab('team')}
              className={`py-1.5 px-1 rounded text-[11px] font-display font-bold tracking-wide truncate transition-colors ${
                tab === 'team' ? 'bg-white text-slate-900' : 'text-white/70 hover:text-white'
              }`}
            >
              {t.garageTabTeam}
            </button>
            <button
              type="button"
              onClick={() => setTab('livery')}
              className={`py-1.5 px-1 rounded text-[11px] font-display font-bold tracking-wide truncate transition-colors ${
                tab === 'livery' ? 'bg-white text-slate-900' : 'text-white/70 hover:text-white'
              }`}
            >
              Livery
            </button>
            <button
              type="button"
              onClick={() => setTab('setup')}
              className={`py-1.5 px-1 rounded text-[11px] font-display font-bold tracking-wide truncate transition-colors ${
                tab === 'setup' ? 'bg-white text-slate-900' : 'text-white/70 hover:text-white'
              }`}
            >
              {t.garageTabSetup}
            </button>
            <button
              type="button"
              onClick={() => setTab('grid')}
              className={`py-1.5 px-1 rounded text-[11px] font-display font-bold tracking-wide truncate transition-colors ${
                tab === 'grid' ? 'bg-white text-slate-900' : 'text-white/70 hover:text-white'
              }`}
            >
              {t.garageTabGrid}
            </button>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto modal-scroll p-2.5 sm:p-3 flex flex-col gap-2">
            {tab === 'livery' && (
              <LiveryEditorTab
                teamSecondaryColor={activeTeam.secondaryColor}
                isAtDefaultLivery={isAtDefaultLivery}
                layers={activeTeam.liveryLayers ?? []}
                selectedLayerId={selectedLiveryLayerId}
                snapCenterEnabled={snapCenterEnabled}
                snapAngleEnabled={snapAngleEnabled}
                onToggleSnapCenter={onToggleSnapCenter}
                onToggleSnapAngle={onToggleSnapAngle}
                onResolvePlacement={onResolvePlacement}
                onSelectLayer={onSelectLiveryLayer}
                canUndo={canUndoLivery}
                canRedo={canRedoLivery}
                onUndo={onUndoLivery}
                onRedo={onRedoLivery}
                onPatchLayer={onPatchTeamLiveryLayer}
                onCommitLayers={onCommitTeamLivery}
                onRestoreDefaultLivery={() => onRestoreDefaultLivery(selectedTeamIndex)}
                onRequestCameraView={onRequestCameraView}
              />
            )}

            {tab === 'team' && (
              <>
                <div className="p-2.5 rounded-lg bg-[#182234] border border-white/10 flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-[10px] font-semibold text-white/55 uppercase tracking-wider">
                    <span>{t.teamNameLabel}</span>
                    <span className="font-display tabular-nums">
                      {selectedTeamIndex + 1} / {teams.length}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onSelectTeamDelta(-1)}
                      className="p-1.5 rounded-lg bg-[#101724] hover:bg-white/10 border border-white/10 text-white"
                      aria-label="Previous team"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <div className="flex-1 flex items-center gap-1.5 bg-[#101724] border border-white/10 rounded-lg px-2 py-1 min-w-0">
                      <span
                        className="w-2.5 h-4 rounded-sm shrink-0"
                        style={{ backgroundColor: activeTeam.primaryColor }}
                      />
                      <input
                        type="text"
                        value={activeTeam.name}
                        maxLength={28}
                        onChange={(e) => onUpdateTeamName(selectedTeamIndex, e.target.value)}
                        className="w-full min-w-0 bg-transparent text-xs sm:text-sm font-display font-bold text-white focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setFlagPickerTarget({ type: 'team', teamIndex: selectedTeamIndex })
                        }
                        title={t.teamFlagLabel}
                        className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#182234] hover:bg-white/15 border border-white/15 text-[10px] font-display font-bold text-white shrink-0 transition-colors"
                      >
                        <CountryFlag code={activeTeam.flagCode} size="sm" />
                        <span>{activeTeam.flagCode}</span>
                        <ChevronDown className="w-3 h-3 text-white/60" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectTeamDelta(1)}
                      className="p-1.5 rounded-lg bg-[#101724] hover:bg-white/10 border border-white/10 text-white"
                      aria-label="Next team"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* 3-Zone Car Paint Customizer */}
                <div className="p-2.5 rounded-lg bg-[#182234] border border-white/10 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-white/75 uppercase tracking-wider">
                      <Palette className="w-3.5 h-3.5 text-red-400 shrink-0" />
                      <span>{t.carPaintLabel}</span>
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={isDefaultTeamPaint}
                        onClick={() => onResetTeamColors(selectedTeamIndex)}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-semibold transition-colors shrink-0 ${
                          isDefaultTeamPaint
                            ? 'bg-white/5 border-white/5 text-white/30 cursor-default'
                            : 'bg-[#101724] hover:bg-white/15 border-white/15 text-white'
                        }`}
                      >
                        <RotateCcw className="w-2.5 h-2.5" />
                        <span>{t.resetPaintBtn}</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { key: 'primaryColor', label: t.primaryColorLabel },
                        { key: 'secondaryColor', label: t.secondaryColorLabel },
                        { key: 'accentColor', label: t.accentColorLabel },
                      ] as const
                    ).map((zone) => {
                      const active = paintZone === zone.key;
                      return (
                        <button
                          key={zone.key}
                          type="button"
                          onClick={() => setPaintZone(zone.key)}
                          className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg border text-left transition-colors min-w-0 ${
                            active
                              ? 'bg-[#223049] border-white text-white shadow-sm'
                              : 'bg-[#101724] border-white/10 text-white/70 hover:bg-white/10'
                          }`}
                        >
                          <span
                            className="w-3.5 h-3.5 rounded border border-white/30 shrink-0"
                            style={{ backgroundColor: activeTeam[zone.key] }}
                          />
                          <span className="text-[10px] font-semibold leading-tight truncate">
                            {zone.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-between gap-1.5 pt-0.5">
                    <div className="flex items-center gap-1 flex-wrap">
                      {CAR_COLOR_PRESETS.map((hex) => {
                        const isSelected =
                          activeZoneColor.toUpperCase() === hex.toUpperCase();
                        return (
                          <button
                            key={hex}
                            type="button"
                            onClick={() =>
                              onUpdateTeamColor(selectedTeamIndex, paintZone, hex)
                            }
                            aria-label={hex}
                            className={`w-4 h-4 rounded-full border transition-transform ${
                              isSelected
                                ? 'border-white ring-2 ring-white/50 scale-110'
                                : 'border-white/25 hover:scale-105'
                            }`}
                            style={{ backgroundColor: hex }}
                          />
                        );
                      })}
                    </div>

                    <HexColorField
                      value={activeZoneColor}
                      ariaLabel={t.carPaintLabel}
                      compact
                      onChange={(hex) =>
                        onUpdateTeamColor(selectedTeamIndex, paintZone, hex)
                      }
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  {activeTeam.drivers.map((drv, idx) => {
                    const active = selectedDriverIndex === idx;
                    return (
                      <button
                        key={drv.id}
                        type="button"
                        onClick={() => onSelectDriverIndex(idx as 0 | 1)}
                        className={`min-h-[34px] flex items-center justify-between gap-1 px-2 py-1.5 rounded-lg border text-xs transition-colors ${
                          active
                            ? 'bg-red-600 border-red-400 text-white font-bold'
                            : 'bg-[#182234] border-white/10 text-white/75 hover:bg-white/10'
                        }`}
                      >
                        <span className="flex items-center gap-1.5 min-w-0">
                          <CountryFlag code={drv.flagCode} size="xs" />
                          <span className="truncate">{drv.name}</span>
                        </span>
                        <span className="font-display font-bold tabular-nums ml-1 shrink-0">
                          #{drv.number}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="p-2.5 rounded-lg bg-[#182234] border border-white/10 flex flex-col gap-2">
                  <div className="flex items-end gap-2">
                    <div className="flex-1 min-w-0">
                      <label className="block text-[10px] font-semibold text-white/55 uppercase mb-0.5">
                        {t.driverHeader}
                      </label>
                      <input
                        type="text"
                        value={activeDriver.name}
                        maxLength={24}
                        onChange={(e) =>
                          onUpdateDriver(
                            selectedTeamIndex,
                            selectedDriverIndex,
                            'name',
                            e.target.value
                          )
                        }
                        className="w-full px-2 py-1 text-xs font-medium text-white bg-[#101724] border border-white/12 rounded focus:outline-none focus:border-red-500"
                      />
                    </div>
                    <div className="w-14 shrink-0">
                      <label className="block text-[10px] font-semibold text-white/55 uppercase mb-0.5 text-center">
                        {t.codeLabel}
                      </label>
                      <input
                        type="text"
                        value={activeDriver.code}
                        maxLength={3}
                        onChange={(e) =>
                          onUpdateDriver(
                            selectedTeamIndex,
                            selectedDriverIndex,
                            'code',
                            e.target.value.toUpperCase()
                          )
                        }
                        className="w-full px-1.5 py-1 text-xs font-display font-bold text-center uppercase text-white bg-[#101724] border border-white/12 rounded focus:outline-none focus:border-red-500"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-white/75">
                      {t.numberLabel} (1–99)
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          const nextNum = activeDriver.number <= 1 ? 99 : activeDriver.number - 1;
                          onUpdateDriver(selectedTeamIndex, selectedDriverIndex, 'number', nextNum);
                          setNumDraft(String(nextNum));
                        }}
                        className="w-7 h-7 rounded bg-[#101724] hover:bg-white/15 border border-white/15 text-xs font-bold text-white"
                        aria-label="-"
                      >
                        -
                      </button>
                      <input
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        maxLength={2}
                        value={numDraft}
                        onFocus={(e) => {
                          setNumFocused(true);
                          e.currentTarget.select();
                        }}
                        onChange={(e) => {
                          const digits = e.target.value.replace(/\D/g, '').slice(0, 2);
                          setNumDraft(digits);
                          if (digits.length > 0) {
                            const parsed = Number(digits);
                            if (parsed >= 1 && parsed <= 99) {
                              onUpdateDriver(
                                selectedTeamIndex,
                                selectedDriverIndex,
                                'number',
                                parsed
                              );
                            }
                          }
                        }}
                        onBlur={() => {
                          setNumFocused(false);
                          const parsed = Number(numDraft);
                          const safeNum =
                            Number.isFinite(parsed) && parsed >= 1
                              ? Math.min(99, Math.round(parsed))
                              : activeDriver.number;
                          onUpdateDriver(selectedTeamIndex, selectedDriverIndex, 'number', safeNum);
                          setNumDraft(String(safeNum));
                        }}
                        className="w-12 py-1 text-xs font-display font-bold text-center tabular-nums text-white bg-[#101724] border border-white/20 rounded focus:outline-none focus:border-red-500"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const nextNum = activeDriver.number >= 99 ? 1 : activeDriver.number + 1;
                          onUpdateDriver(selectedTeamIndex, selectedDriverIndex, 'number', nextNum);
                          setNumDraft(String(nextNum));
                        }}
                        className="w-7 h-7 rounded bg-[#101724] hover:bg-white/15 border border-white/15 text-xs font-bold text-white"
                        aria-label="+"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-0.5 border-t border-white/8">
                    <span className="text-[11px] font-semibold text-white/75">
                      {t.driverFlagLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setFlagPickerTarget({
                          type: 'driver',
                          teamIndex: selectedTeamIndex,
                          driverIndex: selectedDriverIndex,
                        })
                      }
                      className="flex items-center gap-2 px-2.5 py-1 rounded bg-[#101724] hover:bg-white/15 border border-white/15 text-xs font-semibold text-white transition-colors max-w-[65%]"
                    >
                      <CountryFlag code={activeDriver.flagCode} size="sm" />
                      <span className="truncate">
                        {getCountryName(activeDriver.flagCode, language)}
                      </span>
                      <span className="font-display text-[10px] text-white/55 shrink-0">
                        {activeDriver.flagCode}
                      </span>
                      <ChevronDown className="w-3.5 h-3.5 text-white/60 shrink-0" />
                    </button>
                  </div>

                  {/* Helmet Color Selector */}
                  <div className="flex flex-col gap-1.5 pt-1 border-t border-white/8">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-white/75">
                        <span
                          className="w-4 h-4 rounded-full border border-white/30 flex items-center justify-center shrink-0"
                          style={{ backgroundColor: activeDriver.helmetColor }}
                        >
                          <HelmetIcon className="w-2.5 h-2.5 text-white drop-shadow" />
                        </span>
                        <span>{t.helmetColorLabel}</span>
                      </span>

                      <HexColorField
                        value={activeDriver.helmetColor}
                        ariaLabel={t.helmetColorLabel}
                        onChange={(hex) =>
                          onUpdateDriver(
                            selectedTeamIndex,
                            selectedDriverIndex,
                            'helmetColor',
                            hex
                          )
                        }
                      />
                    </div>

                    <div className="flex items-center justify-between gap-1">
                      {HELMET_COLOR_PRESETS.map((hex) => {
                        const isSelected =
                          activeDriver.helmetColor.toUpperCase() === hex.toUpperCase();
                        return (
                          <button
                            key={hex}
                            type="button"
                            onClick={() =>
                              onUpdateDriver(
                                selectedTeamIndex,
                                selectedDriverIndex,
                                'helmetColor',
                                hex
                              )
                            }
                            aria-label={hex}
                            className={`w-5 h-5 rounded-full border transition-transform ${
                              isSelected
                                ? 'border-white ring-2 ring-white/50 scale-110'
                                : 'border-white/25 hover:scale-105'
                            }`}
                            style={{ backgroundColor: hex }}
                          />
                        );
                      })}
                    </div>
                  </div>
                </div>
              </>
            )}

            {tab === 'setup' && (
              <>
                <div className="p-2 rounded-lg bg-[#182234] border border-white/10 flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2 text-[10px]">
                    <span className="font-display font-bold uppercase tracking-wider text-white truncate">
                      {t.tireCompoundLabel}
                    </span>
                    <button
                      type="button"
                      disabled={isDefaultSetup}
                      onClick={onResetSetup}
                      className={`flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-semibold transition-colors shrink-0 ${
                        isDefaultSetup
                          ? 'bg-white/5 border-white/5 text-white/35 cursor-default'
                          : 'bg-[#101724] hover:bg-white/15 border-white/20 text-white'
                      }`}
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>{t.setupReset}</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-5 gap-1">
                    {TIRE_COMPOUNDS.map((cmp) => {
                      const selected = tireCompound === cmp.id;
                      return (
                        <button
                          key={cmp.id}
                          type="button"
                          onClick={() => onSelectTireCompound(cmp.id)}
                          className={`flex flex-col items-center gap-0.5 py-1 px-0.5 rounded-md border transition-colors ${
                            selected
                              ? 'bg-white/15 border-white text-white shadow'
                              : 'bg-[#101724] border-white/10 text-white/70 hover:bg-white/10'
                          }`}
                        >
                          <TireBadgeIcon compound={cmp} size={16} />
                          <span className="text-[9px] font-semibold truncate max-w-full">
                            {getTireCompoundLabel(cmp.id, t)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <SetupControlsContent carSetup={carSetup} t={t} onChangeSetup={onChangeSetup} />
              </>
            )}

            {tab === 'grid' && (
              <>
                <div className="flex items-center justify-between gap-2 shrink-0">
                  <span className="text-[11px] text-emerald-400">{t.autoSaved}</span>
                  <button
                    type="button"
                    onClick={onResetAllTeams}
                    className="flex items-center gap-1 px-2.5 py-1 rounded bg-white/8 hover:bg-white/15 border border-white/12 text-[11px] font-semibold text-white/85"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>{t.resetDefaults}</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 min-[500px]:grid-cols-2 gap-2">
                  {teams.map((tm, tIdx) => (
                    <div
                      key={tm.id}
                      className="p-2 rounded-lg bg-[#182234] border border-white/10 flex flex-col gap-1.5"
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="w-2.5 h-4 rounded-sm overflow-hidden flex flex-col shrink-0 border border-white/15">
                          <span className="flex-1" style={{ backgroundColor: tm.primaryColor }} />
                          <span className="h-1" style={{ backgroundColor: tm.secondaryColor }} />
                          <span className="h-0.5" style={{ backgroundColor: tm.accentColor }} />
                        </span>
                        <button
                          type="button"
                          onClick={() => setFlagPickerTarget({ type: 'team', teamIndex: tIdx })}
                          title={t.teamFlagLabel}
                          className="p-1 rounded bg-[#0f1623] hover:bg-white/15 border border-white/15 shrink-0 transition-colors"
                        >
                          <CountryFlag code={tm.flagCode} size="sm" />
                        </button>
                        <input
                          type="text"
                          value={tm.name}
                          maxLength={28}
                          onChange={(e) => onUpdateTeamName(tIdx, e.target.value)}
                          className="flex-1 min-w-0 px-2 py-1 text-xs font-semibold text-white bg-[#0f1623] border border-white/12 rounded focus:outline-none focus:border-red-500"
                        />
                      </div>
                      {([0, 1] as const).map((dIdx) => {
                        const drv = tm.drivers[dIdx];
                        return (
                          <div key={drv.id} className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                setFlagPickerTarget({
                                  type: 'driver',
                                  teamIndex: tIdx,
                                  driverIndex: dIdx,
                                })
                              }
                              title={t.driverFlagLabel}
                              className="p-1 rounded bg-[#0f1623] hover:bg-white/15 border border-white/15 shrink-0 transition-colors"
                            >
                              <CountryFlag code={drv.flagCode} size="sm" />
                            </button>
                            <label
                              title={t.helmetColorLabel}
                              className="w-6 h-6 rounded border border-white/25 hover:border-white flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                              style={{ backgroundColor: drv.helmetColor }}
                            >
                              <HelmetIcon className="w-3.5 h-3.5 text-white drop-shadow" />
                              <input
                                type="color"
                                value={drv.helmetColor}
                                onChange={(e) =>
                                  onUpdateDriver(
                                    tIdx,
                                    dIdx,
                                    'helmetColor',
                                    e.target.value.toUpperCase()
                                  )
                                }
                                aria-label={t.helmetColorLabel}
                                className="sr-only"
                              />
                            </label>
                            <input
                              type="text"
                              value={drv.name}
                              maxLength={24}
                              onChange={(e) =>
                                onUpdateDriver(tIdx, dIdx, 'name', e.target.value)
                              }
                              className="flex-1 min-w-0 px-2 py-1 text-xs text-white bg-[#0f1623] border border-white/12 rounded focus:outline-none focus:border-red-500"
                            />
                            <input
                              type="text"
                              value={drv.code}
                              maxLength={3}
                              onChange={(e) =>
                                onUpdateDriver(tIdx, dIdx, 'code', e.target.value.toUpperCase())
                              }
                              className="w-10 px-1 py-1 text-xs font-display font-bold text-center uppercase text-white bg-[#0f1623] border border-white/12 rounded focus:outline-none focus:border-red-500"
                            />
                            <div className="w-9 shrink-0">
                              <GridNumberInput
                                value={drv.number}
                                onCommit={(n) => onUpdateDriver(tIdx, dIdx, 'number', n)}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
            </aside>
          )}

          {onTogglePanelCollapsed && (
            <button
              type="button"
              onClick={onTogglePanelCollapsed}
              aria-label={panelCollapsed ? 'Mostrar panel' : 'Ocultar panel'}
              title={panelCollapsed ? 'Mostrar panel' : 'Ocultar panel'}
              className={`pointer-events-auto mt-2 ml-1.5 inline-flex items-center justify-center rounded-r-lg rounded-l-sm bg-[#121b2b]/92 hover:bg-[#1e2c44] border border-white/18 text-white/85 hover:text-white shadow-lg transition-colors shrink-0 ${
                panelCollapsed ? 'px-2 py-2 gap-1' : 'w-6 h-10'
              }`}
            >
              {panelCollapsed ? (
                <>
                  <ChevronRight className="w-4 h-4" />
                  <span className="text-[10px] font-display font-bold tracking-wider uppercase pr-0.5">
                    Panel
                  </span>
                </>
              ) : (
                <ChevronLeft className="w-4 h-4" />
              )}
            </button>
          )}
        </div>

        {tab === 'livery' && (
          <div className="flex-1 flex items-end justify-end p-2 sm:p-3 pointer-events-none">
            <div className="pointer-events-auto flex items-center gap-1 flex-wrap justify-end px-1.5 py-1 rounded-lg bg-[#121b2b]/92 border border-white/15 shadow-xl">
              {(
                [
                  { view: 'front', label: 'Frente' },
                  { view: 'left', label: 'Izq' },
                  { view: 'right', label: 'Der' },
                  { view: 'rear', label: 'Trasera' },
                  { view: 'top', label: 'Arriba' },
                  ...(haloEnabled ? [{ view: 'halo' as const, label: 'Halo' }] : []),
                ] as const
              ).map((preset) => (
                <button
                  key={preset.view}
                  type="button"
                  onClick={() => onRequestCameraView(preset.view)}
                  className="px-1.5 sm:px-2 py-1 rounded bg-[#182234] hover:bg-red-600 border border-white/15 text-[10px] font-display font-bold tracking-wide text-white transition-colors"
                >
                  {preset.label}
                </button>
              ))}
              <button
                type="button"
                aria-pressed={cameraPanMode}
                title="Activa para mover el encuadre arrastrando (o usa 2 dedos)"
                onClick={onToggleCameraPanMode}
                className={`inline-flex items-center gap-1 px-1.5 sm:px-2 py-1 rounded border text-[10px] font-display font-bold tracking-wide transition-colors ${
                  cameraPanMode
                    ? 'bg-sky-600 border-sky-300 text-white'
                    : 'bg-[#182234] hover:bg-white/15 border-white/15 text-white/85'
                }`}
              >
                <Move className="w-3 h-3" />
                <span>Mover</span>
              </button>
              <button
                type="button"
                onClick={() => onRequestCameraView('reset')}
                className="px-1.5 sm:px-2 py-1 rounded bg-[#182234] hover:bg-red-600 border border-white/15 text-[10px] font-display font-bold tracking-wide text-white transition-colors"
              >
                Reset
              </button>
            </div>
          </div>
        )}
      </div>

      {flagPickerTarget && (
        <div className="pointer-events-auto">
          <CountryFlagPicker
            selectedCode={
              flagPickerTarget.type === 'team'
                ? (teams[flagPickerTarget.teamIndex]?.flagCode ?? 'GB')
                : (teams[flagPickerTarget.teamIndex]?.drivers[flagPickerTarget.driverIndex]
                    ?.flagCode ?? 'GB')
            }
            title={
              flagPickerTarget.type === 'team' ? t.teamFlagLabel : t.driverFlagLabel
            }
            searchPlaceholder={t.searchCountryPlaceholder}
            emptyLabel={t.noCountriesFound}
            language={language}
            onSelect={(code) => {
              if (flagPickerTarget.type === 'team') {
                onUpdateTeamFlag(flagPickerTarget.teamIndex, code);
              } else {
                onUpdateDriver(
                  flagPickerTarget.teamIndex,
                  flagPickerTarget.driverIndex,
                  'flagCode',
                  code
                );
              }
            }}
            onClose={() => setFlagPickerTarget(null)}
          />
        </div>
      )}
    </div>
  );
}
