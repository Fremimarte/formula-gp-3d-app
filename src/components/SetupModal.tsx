import { RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import { TranslationDict } from '../i18n/translations';
import {
  AeroSetup,
  BrakeBalanceSetup,
  CarSetupConfig,
  FuelLoadSetup,
  GearingSetup,
  TireSetup,
} from '../types/game';

interface SetupControlsContentProps {
  carSetup: CarSetupConfig;
  t: TranslationDict;
  onChangeSetup: (nextSetup: CarSetupConfig) => void;
}

export function isDefaultCarSetup(carSetup: CarSetupConfig): boolean {
  return (
    carSetup.aero === 'balanced' &&
    carSetup.gearing === 'balanced' &&
    carSetup.tires === 'balanced' &&
    (carSetup.brakeBalance ?? 'balanced') === 'balanced' &&
    (carSetup.fuelLoad ?? 'standard') === 'standard'
  );
}

export function SetupControlsContent({
  carSetup,
  t,
  onChangeSetup,
}: SetupControlsContentProps) {
  const aeroOptions: Array<{ id: AeroSetup; label: string }> = [
    { id: 'low', label: t.setupLow },
    { id: 'balanced', label: t.setupBalanced },
    { id: 'high', label: t.setupHigh },
  ];

  const brakeBalanceOptions: Array<{ id: BrakeBalanceSetup; label: string }> = [
    { id: 'rear', label: t.setupBrakeRear },
    { id: 'balanced', label: t.setupBalanced },
    { id: 'front', label: t.setupBrakeFront },
  ];

  const gearingOptions: Array<{ id: GearingSetup; label: string }> = [
    { id: 'short', label: t.setupShort },
    { id: 'balanced', label: t.setupBalanced },
    { id: 'long', label: t.setupLong },
  ];

  const tireOptions: Array<{ id: TireSetup; label: string }> = [
    { id: 'low', label: t.setupLow },
    { id: 'balanced', label: t.setupBalanced },
    { id: 'high', label: t.setupHigh },
  ];

  const fuelOptions: Array<{ id: FuelLoadSetup; label: string }> = [
    { id: 'light', label: t.setupFuelLight },
    { id: 'standard', label: t.setupFuelStandard },
    { id: 'heavy', label: t.setupFuelHeavy },
  ];

  const brakeBalance = carSetup.brakeBalance ?? 'balanced';
  const fuelLoad = carSetup.fuelLoad ?? 'standard';

  const rows: Array<{
    key: string;
    label: string;
    hint: string;
    activeId: string;
    options: Array<{ id: string; label: string }>;
    onSelect: (id: string) => void;
  }> = [
    {
      key: 'aero',
      label: t.setupAeroLabel,
      hint: t.setupAeroHint,
      activeId: carSetup.aero,
      options: aeroOptions,
      onSelect: (id) => onChangeSetup({ ...carSetup, aero: id as AeroSetup }),
    },
    {
      key: 'brake',
      label: t.setupBrakeBalanceLabel,
      hint: t.setupBrakeBalanceHint,
      activeId: brakeBalance,
      options: brakeBalanceOptions,
      onSelect: (id) => onChangeSetup({ ...carSetup, brakeBalance: id as BrakeBalanceSetup }),
    },
    {
      key: 'gearing',
      label: t.setupGearingLabel,
      hint: t.setupGearingHint,
      activeId: carSetup.gearing,
      options: gearingOptions,
      onSelect: (id) => onChangeSetup({ ...carSetup, gearing: id as GearingSetup }),
    },
    {
      key: 'tires',
      label: t.setupTiresLabel,
      hint: t.setupTiresHint,
      activeId: carSetup.tires,
      options: tireOptions,
      onSelect: (id) => onChangeSetup({ ...carSetup, tires: id as TireSetup }),
    },
    {
      key: 'fuel',
      label: t.setupFuelLabel,
      hint: t.setupFuelHint,
      activeId: fuelLoad,
      options: fuelOptions,
      onSelect: (id) => onChangeSetup({ ...carSetup, fuelLoad: id as FuelLoadSetup }),
    },
  ];

  return (
    <div className="flex flex-col gap-1.5">
      {rows.map((row) => (
        <div
          key={row.key}
          className="px-2.5 py-1.5 rounded-lg bg-[#182030] border border-white/10 flex items-center justify-between gap-2.5"
        >
          <div className="w-[38%] min-w-0">
            <div className="text-[11px] font-display font-bold uppercase tracking-wide text-white truncate">
              {row.label}
            </div>
            <div className="text-[9px] sm:text-[10px] text-white/55 truncate leading-tight">
              {row.hint}
            </div>
          </div>
          <div className="flex-1 grid grid-cols-3 gap-1">
            {row.options.map((opt) => {
              const active = row.activeId === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => row.onSelect(opt.id)}
                  className={`min-h-[32px] py-1 px-1.5 rounded-md text-[10px] sm:text-[11px] font-semibold border transition-colors truncate ${
                    active
                      ? 'bg-red-600 border-red-400 text-white shadow-sm'
                      : 'bg-[#121722] border-white/10 text-white/75 hover:bg-white/10'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

interface SetupModalProps {
  carSetup: CarSetupConfig;
  t: TranslationDict;
  onChangeSetup: (nextSetup: CarSetupConfig) => void;
  onResetSetup: () => void;
  onClose: () => void;
}

export function SetupModal({
  carSetup,
  t,
  onChangeSetup,
  onResetSetup,
  onClose,
}: SetupModalProps) {
  const isDefault = isDefaultCarSetup(carSetup);

  return (
    <div
      onClick={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) onClose();
      }}
      onPointerDown={(e) => e.stopPropagation()}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2 sm:p-4 cursor-default"
    >
      <div className="w-full max-w-2xl max-h-full flex flex-col bg-[#12141c] border border-white/15 rounded-xl overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between gap-2 px-3.5 py-2 sm:px-4 sm:py-2.5 bg-[#181b25] border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <SlidersHorizontal className="w-4 h-4 text-orange-400 shrink-0" />
            <h2 className="font-display text-sm sm:text-lg font-bold tracking-wider text-white truncate">
              {t.setupTitle}
            </h2>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              disabled={isDefault}
              onClick={onResetSetup}
              className={`flex items-center gap-1 px-2.5 sm:px-3 py-1 sm:py-1.5 text-[11px] sm:text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                isDefault
                  ? 'text-white/35 bg-white/5 border-white/5 cursor-default'
                  : 'text-white/90 bg-white/10 hover:bg-white/15 border-white/15'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t.setupReset}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex items-center gap-1 px-2.5 sm:px-3 py-1 sm:py-1.5 text-[11px] sm:text-xs font-bold text-white bg-red-600 hover:bg-red-500 rounded-lg transition-colors whitespace-nowrap"
            >
              <X className="w-3.5 h-3.5" />
              <span>{t.close}</span>
            </button>
          </div>
        </div>

        <div className="modal-scroll flex-1 min-h-0 overflow-y-auto p-2.5 sm:p-3.5">
          <SetupControlsContent carSetup={carSetup} t={t} onChangeSetup={onChangeSetup} />
        </div>
      </div>
    </div>
  );
}
