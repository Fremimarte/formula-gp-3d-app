import {
  Check,
  Cog,
  Disc,
  Flame,
  Layers,
  Shield,
  SlidersHorizontal,
  Wind,
  Wrench,
} from 'lucide-react';
import { RD_ENGINEER_NAME } from '../../data/rdUpgrades';
import { TranslationDict } from '../../i18n/translations';
import {
  RdComponentCategory,
  RdEngineerMessage,
  RdSeasonState,
} from '../../types/game';
import { CareerPortrait } from './CareerPortrait';

interface RdDevelopmentPanelProps {
  rdState: RdSeasonState;
  teamName: string;
  teamColor: string;
  seasonNumber?: number;
  currentRound: number;
  totalRounds: number;
  t: TranslationDict;
  onInstallPackage: (packageId: string) => void;
  onDismissPackage: (packageId: string) => void;
}

function CategoryIcon({ category, className }: { category: RdComponentCategory; className?: string }) {
  switch (category) {
    case 'front_wing':
    case 'diffuser':
    case 'bodywork':
      return <Wind className={className} />;
    case 'floor':
      return <Layers className={className} />;
    case 'cooling':
      return <Flame className={className} />;
    case 'suspension':
      return <SlidersHorizontal className={className} />;
    case 'brakes':
      return <Disc className={className} />;
    case 'gearbox':
      return <Cog className={className} />;
  }
}

function formatEngineerMessage(msg: RdEngineerMessage, t: TranslationDict): string {
  if (msg.type === 'season_start') {
    return t.rdSeasonStartMsg;
  }
  if (msg.type === 'skipped') {
    return t.rdSkippedMsg;
  }
  const cat = msg.category ?? 'front_wing';
  if (msg.type === 'approved') {
    return t.rdApprovedNotes[cat];
  }
  const notes = t.rdArrivalNotes[cat];
  return notes[(msg.variantIndex ?? 0) % notes.length];
}

export function RdDevelopmentPanel({
  rdState,
  teamName,
  teamColor,
  seasonNumber = 1,
  currentRound,
  totalRounds,
  t,
  onInstallPackage,
  onDismissPackage,
}: RdDevelopmentPanelProps) {
  const budgetPct = Math.max(
    0,
    Math.min(100, Math.round((rdState.budgetRemainingM / Math.max(1, rdState.budgetTotalM)) * 100))
  );
  const installedCount = rdState.packages.filter((p) => p.status === 'installed').length;
  const availableCount = rdState.packages.filter((p) => p.status === 'available').length;
  const latestMsg = rdState.messages[0] ?? null;
  const hasMoreDrops =
    rdState.nextDropRound !== null &&
    rdState.packages.length < rdState.maxPackages &&
    currentRound < totalRounds;

  return (
    <div className="flex flex-col gap-2.5 pb-1">
      {/* Head of R&D Card */}
      <div className="p-3 rounded-xl bg-[#0f1726] border border-teal-400/20 flex items-start gap-3">
        <CareerPortrait
          role="engineer"
          alt={`${RD_ENGINEER_NAME} — ${t.rdEngineerLabel}`}
          className="w-20 min-[440px]:w-24 sm:w-28"
        />
        <div className="min-w-0 flex-1 flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <Wrench className="w-4 h-4 text-teal-400 shrink-0" />
              <div className="min-w-0">
                <div className="font-display text-xs font-bold tracking-wider uppercase text-teal-300 truncate">
                  {t.rdEngineerLabel} · {RD_ENGINEER_NAME}
                </div>
                <div className="text-[10px] text-white/55 truncate">
                  {t.rdEngineerRole} · {teamName}
                </div>
              </div>
            </div>
            <span
              className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#152032] border border-white/10 font-display text-[10px] font-bold tabular-nums text-white shrink-0"
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: teamColor }}
              />
              SPEC {seasonNumber}.{rdState.specVersion}
            </span>
          </div>

          {latestMsg && (
            <div className="text-[11px] sm:text-xs text-white/90 leading-relaxed bg-[#152032] rounded-lg px-2.5 py-2 border border-white/8">
              <span className="font-display text-[10px] font-bold uppercase text-teal-300 mr-1.5">
                {t.rdRoundTag}
                {latestMsg.round}
                {latestMsg.packageCode ? ` · ${latestMsg.packageCode}` : ''}:
              </span>
              <span>{formatEngineerMessage(latestMsg, t)}</span>
            </div>
          )}

          {/* Budget & Program Progress */}
          <div className="grid grid-cols-3 gap-2 pt-1 border-t border-white/8 text-[11px] tabular-nums">
            <div className="min-w-0">
              <div className="text-[10px] text-white/55 truncate">{t.rdRemainingLabel}</div>
              <div className="font-display font-bold text-emerald-300">
                ${rdState.budgetRemainingM}M
              </div>
            </div>
            <div className="min-w-0">
              <div className="text-[10px] text-white/55 truncate">{t.rdBudgetLabel}</div>
              <div className="font-display font-bold text-white">${rdState.budgetTotalM}M</div>
            </div>
            <div className="min-w-0">
              <div className="text-[10px] text-white/55 truncate">{t.rdPackagesLabel}</div>
              <div className="font-display font-bold text-white">
                {installedCount} / {rdState.maxPackages}
              </div>
            </div>
          </div>

          <div className="h-1.5 w-full rounded bg-black/45 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-teal-500 to-emerald-400 transition-all duration-300"
              style={{ width: `${budgetPct}%` }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-white/55">
            <span className="inline-flex items-center gap-1">
              <Shield className="w-3 h-3 text-teal-400/80 shrink-0" />
              {t.rdNarrativeNote}
            </span>
            <span className="font-display font-bold text-white/75 shrink-0">
              {hasMoreDrops ? t.rdInDevelopmentLabel : t.rdProgramCompleteLabel}
            </span>
          </div>
        </div>
      </div>

      {/* Packages List */}
      {rdState.packages.length === 0 ? (
        <div className="p-3.5 rounded-xl bg-[#0f1726] border border-white/10 text-center text-xs text-white/60">
          {t.rdNoPackagesYet}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2">
          {availableCount > 0 && (
            <div className="flex items-center justify-between px-1 text-[10px] font-display font-bold uppercase tracking-wider text-teal-300">
              <span>{t.rdTitle}</span>
              <span className="tabular-nums">
                {availableCount} {t.rdAvailableBadge}
              </span>
            </div>
          )}
          {rdState.packages.map((pkg) => {
            const isAvailable = pkg.status === 'available';
            const isInstalled = pkg.status === 'installed';
            const canAfford = rdState.budgetRemainingM >= pkg.costM;
            const note = t.rdArrivalNotes[pkg.category][pkg.variantIndex % 2];

            return (
              <div
                key={pkg.id}
                className={`p-2.5 sm:p-3 rounded-xl border flex flex-col gap-2 transition-colors ${
                  isAvailable
                    ? 'bg-[#142336] border-teal-400/45'
                    : isInstalled
                      ? 'bg-[#101e2b] border-emerald-500/35'
                      : 'bg-[#0d1421] border-white/8 opacity-70'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border ${
                        isInstalled
                          ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                          : isAvailable
                            ? 'bg-teal-500/15 border-teal-400/40 text-teal-300'
                            : 'bg-white/5 border-white/10 text-white/45'
                      }`}
                    >
                      <CategoryIcon category={pkg.category} className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-display text-xs font-bold text-white truncate">
                          {t.rdCategoryNames[pkg.category]}
                        </span>
                        <span className="font-display text-[10px] font-bold px-1.5 py-0.5 rounded bg-black/35 text-white/75 tabular-nums">
                          {pkg.code}
                        </span>
                        <span className="text-[10px] text-white/45 tabular-nums">
                          {t.rdRoundTag}
                          {pkg.installedRound ?? pkg.roundOffered}
                        </span>
                      </div>
                      <div className="text-[11px] text-white/70 leading-snug mt-0.5">
                        {isInstalled ? t.rdApprovedNotes[pkg.category] : note}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <span className="font-display text-xs font-bold tabular-nums text-white">
                      ${pkg.costM}M
                    </span>
                    {isInstalled && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-display font-bold text-emerald-400">
                        <Check className="w-3 h-3" />
                        {t.rdInstalledBadge}
                      </span>
                    )}
                    {pkg.status === 'skipped' && (
                      <span className="text-[10px] font-display font-bold text-white/45">
                        {t.rdSkippedBadge}
                      </span>
                    )}
                    {isAvailable && (
                      <span className="text-[10px] font-display font-bold text-teal-300">
                        {t.rdAvailableBadge}
                      </span>
                    )}
                  </div>
                </div>

                {isAvailable && (
                  <div className="flex items-center justify-end gap-2 pt-1.5 border-t border-white/8">
                    <button
                      type="button"
                      onClick={() => onDismissPackage(pkg.id)}
                      className="px-2.5 py-1 rounded-md bg-white/8 hover:bg-white/15 border border-white/10 text-[11px] font-semibold text-white/80 transition-colors"
                    >
                      {t.rdPassBtn}
                    </button>
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => onInstallPackage(pkg.id)}
                      className={`px-3 py-1 rounded-md font-display text-[11px] font-bold tracking-wide transition-colors ${
                        canAfford
                          ? 'bg-gradient-to-r from-teal-500 to-emerald-500 hover:brightness-110 text-slate-950 shadow'
                          : 'bg-white/10 text-white/35 cursor-not-allowed'
                      }`}
                    >
                      {canAfford ? t.rdInstallBtn : t.rdInsufficientBudget}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
