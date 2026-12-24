import { TranslationDict } from '../i18n/translations';
import { TireCompoundConfig, TireCompoundId } from '../types/game';

export function getTireCompoundLabel(id: TireCompoundId, t: TranslationDict): string {
  switch (id) {
    case 'soft':
      return t.tireSoft;
    case 'medium':
      return t.tireMedium;
    case 'hard':
      return t.tireHard;
    case 'intermediate':
      return t.tireIntermediate;
    case 'wet':
      return t.tireWet;
  }
}

interface TireBadgeIconProps {
  compound: TireCompoundConfig;
  size?: number;
}

export function TireBadgeIcon({ compound, size = 24 }: TireBadgeIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      aria-hidden="true"
      className="shrink-0"
    >
      <circle cx="16" cy="16" r="14" fill="#111318" />
      <circle
        cx="16"
        cy="16"
        r="11"
        fill="none"
        stroke={compound.color}
        strokeWidth="3"
        strokeDasharray={compound.id === 'intermediate' || compound.id === 'wet' ? '14 3.5' : undefined}
      />
      <text
        x="16"
        y="16.8"
        textAnchor="middle"
        dominantBaseline="central"
        fill="#f8fafc"
        fontSize="12"
        fontWeight="800"
        fontFamily="Chakra Petch, system-ui, sans-serif"
      >
        {compound.code}
      </text>
    </svg>
  );
}
