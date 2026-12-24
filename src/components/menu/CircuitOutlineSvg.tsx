import { useMemo } from 'react';
import { CIRCUIT_ACCENT } from '../../data/season';
import { getCircuitPreviewPath } from '../../game/track';
import { CircuitId } from '../../types/game';

export function CircuitOutlineSvg({
  circuitId,
  className = 'w-16 h-16',
}: {
  circuitId: CircuitId;
  className?: string;
}) {
  const pts = useMemo(() => getCircuitPreviewPath(circuitId), [circuitId]);
  const pathD = useMemo(() => {
    if (pts.length === 0) return '';
    return (
      pts
        .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${(8 + p.x * 84).toFixed(1)} ${(8 + p.y * 84).toFixed(1)}`)
        .join(' ') + ' Z'
    );
  }, [pts]);
  const startPt = pts[0];
  const accent = CIRCUIT_ACCENT[circuitId] || '#ef4444';

  return (
    <svg viewBox="0 0 100 100" className={className}>
      <path
        d={pathD}
        fill="none"
        stroke="rgba(255,255,255,0.14)"
        strokeWidth="7.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d={pathD}
        fill="none"
        stroke={accent}
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {startPt && (
        <circle
          cx={8 + startPt.x * 84}
          cy={8 + startPt.y * 84}
          r="4"
          fill="#facc15"
          stroke="#090b10"
          strokeWidth="1.5"
        />
      )}
    </svg>
  );
}
