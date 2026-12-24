import { TireCompoundConfig, TireCompoundId } from '../types/game';

export const TIRE_COMPOUNDS: TireCompoundConfig[] = [
  {
    id: 'soft',
    code: 'S',
    color: '#EF4444',
    gripMultiplier: 1.032,
    offTrackBonus: 0,
    dragPenalty: 0,
    wearPerKm: 0.036,
    gripRating: 5,
    durabilityRating: 2,
  },
  {
    id: 'medium',
    code: 'M',
    color: '#FACC15',
    gripMultiplier: 1.015,
    offTrackBonus: 0.015,
    dragPenalty: 0,
    wearPerKm: 0.019,
    gripRating: 4,
    durabilityRating: 3,
  },
  {
    id: 'hard',
    code: 'H',
    color: '#F8FAFC',
    gripMultiplier: 0.998,
    offTrackBonus: 0.015,
    dragPenalty: 0,
    wearPerKm: 0.0095,
    gripRating: 3,
    durabilityRating: 5,
  },
  {
    id: 'intermediate',
    code: 'I',
    color: '#22C55E',
    gripMultiplier: 0.92,
    offTrackBonus: 0.11,
    dragPenalty: 0.16,
    wearPerKm: 0.023,
    gripRating: 2,
    durabilityRating: 4,
  },
  {
    id: 'wet',
    code: 'W',
    color: '#38BDF8',
    gripMultiplier: 0.875,
    offTrackBonus: 0.16,
    dragPenalty: 0.42,
    wearPerKm: 0.027,
    gripRating: 1,
    durabilityRating: 4,
  },
];

export function getTireCompound(id: TireCompoundId): TireCompoundConfig {
  return TIRE_COMPOUNDS.find((c) => c.id === id) || TIRE_COMPOUNDS[1];
}
