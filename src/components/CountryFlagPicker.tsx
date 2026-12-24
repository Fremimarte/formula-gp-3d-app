import { Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  getCountryInfo,
  getCountryName,
  normalizeCountryCode,
  WORLD_COUNTRIES,
} from '../data/countries';
import { LanguageCode } from '../types/game';
import { CountryFlag } from './CountryFlag';

interface CountryFlagPickerProps {
  selectedCode: string;
  title: string;
  searchPlaceholder: string;
  emptyLabel: string;
  language: LanguageCode;
  onSelect: (code: string) => void;
  onClose: () => void;
}

function normalizeSearch(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function CountryFlagPicker({
  selectedCode,
  title,
  searchPlaceholder,
  emptyLabel,
  language,
  onSelect,
  onClose,
}: CountryFlagPickerProps) {
  const [query, setQuery] = useState('');
  const normalizedSelected = normalizeCountryCode(selectedCode);
  const currentInfo = getCountryInfo(normalizedSelected);

  const sortedCountries = useMemo(() => {
    return [...WORLD_COUNTRIES].sort((a, b) => {
      const nameA = getCountryName(a.code, language);
      const nameB = getCountryName(b.code, language);
      return nameA.localeCompare(nameB);
    });
  }, [language]);

  const filteredCountries = useMemo(() => {
    const q = normalizeSearch(query);
    if (!q) return sortedCountries;
    return sortedCountries.filter((c) => {
      return (
        c.code.toLowerCase().includes(q) ||
        normalizeSearch(getCountryName(c.code, language)).includes(q) ||
        normalizeSearch(c.es).includes(q) ||
        normalizeSearch(c.en).includes(q)
      );
    });
  }, [query, sortedCountries, language]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-full flex flex-col bg-[#121826] border border-white/15 rounded-xl overflow-hidden shadow-2xl text-white"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-3 py-2 sm:px-4 sm:py-2.5 bg-[#182234] border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <CountryFlag code={normalizedSelected} size="md" />
            <div className="min-w-0">
              <h3 className="font-display text-xs sm:text-sm font-bold tracking-wider uppercase text-white truncate">
                {title}
              </h3>
              <div className="text-[10px] sm:text-[11px] text-white/65 truncate">
                {getCountryName(currentInfo.code, language)} ({currentInfo.code})
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search Input */}
        <div className="px-3 py-2 bg-[#141c2b] border-b border-white/10 shrink-0">
          <div className="relative flex items-center">
            <Search className="w-3.5 h-3.5 text-white/50 absolute left-2.5 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={searchPlaceholder}
              autoFocus
              className="w-full pl-8 pr-8 py-1.5 rounded-lg bg-[#0d1421] border border-white/15 text-xs sm:text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-red-500"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-2 p-0.5 text-white/55 hover:text-white"
                aria-label="Clear"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Compact Multi-Column Countries Grid */}
        <div className="flex-1 min-h-0 overflow-y-auto modal-scroll p-2.5 sm:p-3">
          {filteredCountries.length === 0 ? (
            <div className="py-10 text-center text-xs sm:text-sm text-white/55">
              {emptyLabel}
            </div>
          ) : (
            <div className="grid grid-cols-2 min-[480px]:grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-1.5">
              {filteredCountries.map((country) => {
                const selected = country.code === normalizedSelected;
                const displayName = getCountryName(country.code, language);
                return (
                  <button
                    key={country.code}
                    type="button"
                    onClick={() => {
                      onSelect(country.code);
                      onClose();
                    }}
                    className={`flex items-center gap-2 px-2 py-1.5 rounded-lg border text-left transition-colors min-w-0 ${
                      selected
                        ? 'bg-red-600/25 border-red-400 text-white font-bold shadow'
                        : 'bg-[#0f1726] border-white/10 text-white/85 hover:bg-white/10 hover:border-white/25'
                    }`}
                  >
                    <CountryFlag code={country.code} size="sm" />
                    <span className="text-[11px] truncate flex-1">{displayName}</span>
                    <span className="font-display text-[9px] font-bold text-white/45 shrink-0">
                      {country.code}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
