import { ArrowLeft, Settings } from 'lucide-react';
import { TranslationDict } from '../../i18n/translations';
import { GameSettings } from '../../types/game';
import { SettingsPanelContent } from '../SettingsModal';

interface SettingsScreenProps {
  settings: GameSettings;
  t: TranslationDict;
  onBack: () => void;
  onRequestTiltPermission: () => void;
  onUpdateSettings: (partial: Partial<GameSettings>) => void;
}

export function SettingsScreen({
  settings,
  t,
  onBack,
  onRequestTiltPermission,
  onUpdateSettings,
}: SettingsScreenProps) {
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
            <Settings className="w-4 h-4 text-white/80 shrink-0" />
            <h1 className="font-display text-sm sm:text-lg font-bold tracking-wider uppercase truncate">
              {t.settings}
            </h1>
          </div>
        </div>
      </header>

      {/* Wide Horizontal Settings Workspace (ZERO track selection, safe scroll without top clipping) */}
      <div className="flex-1 min-h-0 overflow-y-auto modal-scroll pt-3 pb-5 px-2.5 sm:pt-4 sm:pb-6 sm:px-5 flex flex-col items-center justify-start">
        <div className="w-full max-w-5xl my-auto shrink-0 p-3 sm:p-4 rounded-xl bg-[#152032] border border-white/12">
          <SettingsPanelContent
            settings={settings}
            t={t}
            onRequestTiltPermission={onRequestTiltPermission}
            onUpdateSettings={onUpdateSettings}
          />
        </div>
      </div>
    </div>
  );
}
