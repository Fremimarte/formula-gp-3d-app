import { ArrowLeft, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { DEFAULT_SIM_PHYSICS, TranslationDict } from '../../i18n/translations';
import { SimPhysicsConfig } from '../../types/game';

interface SimPhysicsPanelProps {
  simPhysics: SimPhysicsConfig;
  t: TranslationDict;
  onUpdateSimPhysics: (next: SimPhysicsConfig) => void;
  onBack: () => void;
}

interface ParamDef {
  key: keyof SimPhysicsConfig;
  label: string;
  hint: string;
  min: number;
  max: number;
  step: number;
  formatValue: (val: number) => string;
}

export function SimPhysicsPanel({
  simPhysics,
  t,
  onUpdateSimPhysics,
  onBack,
}: SimPhysicsPanelProps) {
  const params: ParamDef[] = [
    {
      key: 'massKg',
      label: t.simParamMass,
      hint: t.simParamMassHint,
      min: 720,
      max: 960,
      step: 5,
      formatValue: (v) => `${Math.round(v)} kg`,
    },
    {
      key: 'comFrontBias',
      label: t.simParamCom,
      hint: t.simParamComHint,
      min: 0.48,
      max: 0.56,
      step: 0.005,
      formatValue: (v) => `${(v * 100).toFixed(1)}%`,
    },
    {
      key: 'downforceScale',
      label: t.simParamDownforce,
      hint: t.simParamDownforceHint,
      min: 0.6,
      max: 1.45,
      step: 0.05,
      formatValue: (v) => `${v.toFixed(2)}x`,
    },
    {
      key: 'rearGripScale',
      label: t.simParamRearGrip,
      hint: t.simParamRearGripHint,
      min: 0.7,
      max: 1.35,
      step: 0.05,
      formatValue: (v) => `${v.toFixed(2)}x`,
    },
    {
      key: 'rearTractionScale',
      label: t.simParamRearTraction,
      hint: t.simParamRearTractionHint,
      min: 0.65,
      max: 1.35,
      step: 0.05,
      formatValue: (v) => `${v.toFixed(2)}x`,
    },
    {
      key: 'brakeTransferScale',
      label: t.simParamBrakeTransfer,
      hint: t.simParamBrakeTransferHint,
      min: 0.4,
      max: 1.8,
      step: 0.05,
      formatValue: (v) => `${v.toFixed(2)}x`,
    },
    {
      key: 'oversteerWhipScale',
      label: t.simParamOversteer,
      hint: t.simParamOversteerHint,
      min: 0.4,
      max: 1.7,
      step: 0.05,
      formatValue: (v) => `${v.toFixed(2)}x`,
    },
    {
      key: 'recoveryCatchScale',
      label: t.simParamRecovery,
      hint: t.simParamRecoveryHint,
      min: 0.5,
      max: 1.6,
      step: 0.05,
      formatValue: (v) => `${v.toFixed(2)}x`,
    },
    {
      key: 'brakeFrontBias',
      label: t.simParamBrakeBias,
      hint: t.simParamBrakeBiasHint,
      min: 0.5,
      max: 0.62,
      step: 0.01,
      formatValue: (v) => `${Math.round(v * 100)}% / ${Math.round((1 - v) * 100)}%`,
    },
    {
      key: 'suspensionStiffness',
      label: t.simParamSuspension,
      hint: t.simParamSuspensionHint,
      min: 0.6,
      max: 1.5,
      step: 0.05,
      formatValue: (v) => `${v.toFixed(2)}x`,
    },
  ];

  const hasCustomValues = (Object.keys(DEFAULT_SIM_PHYSICS) as Array<keyof SimPhysicsConfig>).some(
    (k) => Math.abs(simPhysics[k] - DEFAULT_SIM_PHYSICS[k]) > 0.0005
  );

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-[#0e1522] text-white">
      {/* Compact Top Bar matching AJUSTES */}
      <header className="flex items-center justify-between gap-2 px-3 py-1.5 sm:px-5 sm:py-2 bg-[#141e2f] border-b border-white/12 shrink-0">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#1e2c44] hover:bg-[#273957] border border-white/15 font-display text-[11px] sm:text-xs font-bold tracking-wider text-white transition-colors shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{t.backBtn}</span>
          </button>
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <SlidersHorizontal className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-red-400 shrink-0" />
            <h1 className="font-display text-xs sm:text-base font-bold tracking-wider uppercase truncate">
              {t.simPhysicsTitle}
            </h1>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onUpdateSimPhysics({ ...DEFAULT_SIM_PHYSICS })}
          disabled={!hasCustomValues}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] sm:text-xs font-semibold transition-colors shrink-0 ${
            hasCustomValues
              ? 'bg-[#1e2c44] hover:bg-[#273957] border-white/15 text-white'
              : 'bg-[#182234] border-white/10 text-white/40 cursor-not-allowed'
          }`}
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>{t.simResetDefaults}</span>
        </button>
      </header>

      {/* Single-Screen Compact Parameter Grid (all 10 controls visible at once without scrolling) */}
      <div className="flex-1 min-h-0 overflow-y-auto modal-scroll p-1.5 sm:p-3 flex flex-col items-center">
        <div className="w-full max-w-5xl my-auto shrink-0 p-2 sm:p-3 rounded-xl bg-[#152032] border border-white/12">
          <div className="grid grid-cols-2 gap-1.5 sm:gap-2.5">
            {params.map((p) => {
              const value = simPhysics[p.key];
              const defValue = DEFAULT_SIM_PHYSICS[p.key];
              const isModified = Math.abs(value - defValue) > 0.0005;
              return (
                <div
                  key={p.key}
                  className="py-1.5 px-2 sm:py-2 sm:px-3 rounded-lg bg-[#101827] border border-white/10 flex flex-col gap-1"
                >
                  <div className="flex items-center justify-between gap-1.5 min-w-0">
                    <span className="text-[11px] sm:text-xs font-semibold text-white truncate">
                      {p.label}
                    </span>
                    <span
                      className={`font-mono tabular-nums text-[11px] sm:text-xs font-bold px-1.5 py-0.5 rounded shrink-0 ${
                        isModified
                          ? 'bg-red-500/20 border border-red-400/35 text-red-200'
                          : 'bg-white/10 text-white/95'
                      }`}
                    >
                      {p.formatValue(value)}
                    </span>
                  </div>

                  <input
                    type="range"
                    min={p.min}
                    max={p.max}
                    step={p.step}
                    value={value}
                    onChange={(e) => {
                      const nextVal = Number(e.target.value);
                      onUpdateSimPhysics({
                        ...simPhysics,
                        [p.key]: nextVal,
                      });
                    }}
                    aria-label={p.label}
                    className="w-full h-4 accent-red-500 cursor-pointer"
                  />

                  <span className="hidden [@media(min-height:600px)]:block text-[10px] text-white/55 leading-tight truncate">
                    {p.hint}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
