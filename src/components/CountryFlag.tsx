import { memo } from 'react';
import { FlagSpec, getCountryInfo } from '../data/countries';

export type FlagSize = 'xs' | 'sm' | 'md' | 'lg';

interface CountryFlagProps {
  code?: string;
  size?: FlagSize;
  title?: string;
  className?: string;
}

const SIZE_CLASSES: Record<FlagSize, string> = {
  xs: 'w-[14px] h-[10px]',
  sm: 'w-[18px] h-[12px]',
  md: 'w-[22px] h-[15px]',
  lg: 'w-[30px] h-[20px]',
};

function starPoints(cx: number, cy: number, rOuter: number, rInner = rOuter * 0.4): string {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const angle = (-Math.PI / 2) + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? rOuter : rInner;
    pts.push(`${(cx + r * Math.cos(angle)).toFixed(2)},${(cy + r * Math.sin(angle)).toFixed(2)}`);
  }
  return pts.join(' ');
}

function renderStar(cx: number, cy: number, r: number, fill: string) {
  return <polygon points={starPoints(cx, cy, r)} fill={fill} />;
}

/**
 * True transparent-background right-facing crescent SVG path (outer arc + inner arc).
 * Never draws an opaque black cutout circle!
 */
function crescentPathRight(cx: number, cy: number, r: number): string {
  const y0 = (cy - r).toFixed(2);
  const y1 = (cy + r).toFixed(2);
  const rOut = r.toFixed(2);
  const rxIn = (r * 0.72).toFixed(2);
  const ryIn = (r * 0.94).toFixed(2);
  return `M${cx.toFixed(2)},${y0} A${rOut},${rOut} 0 1,0 ${cx.toFixed(2)},${y1} A${rxIn},${ryIn} 0 1,1 ${cx.toFixed(2)},${y0} Z`;
}

/**
 * Upward-opening crescent SVG path (used on Mauritania).
 */
function crescentPathUp(cx: number, cy: number, r: number): string {
  const x0 = (cx - r).toFixed(2);
  const x1 = (cx + r).toFixed(2);
  const rOut = r.toFixed(2);
  const rxIn = (r * 0.94).toFixed(2);
  const ryIn = (r * 0.65).toFixed(2);
  return `M${x0},${cy.toFixed(2)} A${rOut},${rOut} 0 1,0 ${x1},${cy.toFixed(2)} A${rxIn},${ryIn} 0 1,1 ${x0},${cy.toFixed(2)} Z`;
}

function renderCenterSymbol(
  symbol: string | undefined,
  c1 = '#FFFFFF',
  c2?: string,
  cx = 12,
  cy = 8
) {
  if (!symbol) return null;
  switch (symbol) {
    case 'star':
      return renderStar(cx, cy, 2.6, c1);
    case 'largeStar':
      return renderStar(cx, cy, 4.4, c1);
    case 'pentagram':
      return (
        <polygon
          points={starPoints(cx, cy, 4.3, 1.65)}
          fill="none"
          stroke={c1}
          strokeWidth="0.95"
          strokeLinejoin="miter"
        />
      );
    case 'twoStars':
      return (
        <>
          {renderStar(cx - 3.6, cy, 1.65, c1)}
          {renderStar(cx + 3.6, cy, 1.65, c1)}
        </>
      );
    case 'quincunx':
      return (
        <>
          {renderStar(cx, cy, 0.9, c1)}
          {renderStar(cx - 2.9, cy - 1.1, 0.85, c1)}
          {renderStar(cx + 2.9, cy - 1.1, 0.85, c1)}
          {renderStar(cx - 2.9, cy + 1.1, 0.85, c1)}
          {renderStar(cx + 2.9, cy + 1.1, 0.85, c1)}
        </>
      );
    case 'stars':
      return (
        <g fill={c1}>
          <circle cx={cx - 2.8} cy={cy + 0.6} r="0.65" />
          <circle cx={cx - 1.4} cy={cy - 0.35} r="0.65" />
          <circle cx={cx} cy={cy - 0.85} r="0.65" />
          <circle cx={cx + 1.4} cy={cy - 0.35} r="0.65" />
          <circle cx={cx + 2.8} cy={cy + 0.6} r="0.65" />
        </g>
      );
    case 'disc':
      return (
        <>
          <circle cx={cx} cy={cy} r="2.7" fill={c1} />
          {c2 && <circle cx={cx} cy={cy} r="1.15" fill={c2} />}
        </>
      );
    case 'ringDisc':
      return (
        <>
          <circle cx={cx} cy={cy} r="3.1" fill={c1} />
          {c2 && renderStar(cx, cy, 1.85, c2)}
        </>
      );
    case 'circle':
      return <circle cx={cx} cy={cy} r="2.1" fill={c1} />;
    case 'chakra':
      return (
        <g>
          <circle cx={cx} cy={cy} r="2.0" fill="none" stroke={c1} strokeWidth="0.6" />
          <circle cx={cx} cy={cy} r="0.55" fill={c1} />
        </g>
      );
    case 'sun':
      return (
        <g fill={c1}>
          <circle cx={cx} cy={cy} r="1.85" />
          <circle cx={cx} cy={cy} r="2.5" fill="none" stroke={c1} strokeWidth="0.65" strokeDasharray="0.9 0.9" />
        </g>
      );
    case 'crescent':
      return (
        <g fill={c1}>
          <path d={crescentPathRight(cx + 0.35, cy, 2.55)} />
          {renderStar(cx + 1.35, cy, 1.05, c1)}
        </g>
      );
    case 'uprightCrescent':
      return (
        <g fill={c1}>
          <path d={crescentPathUp(cx, cy + 0.4, 2.75)} />
          {renderStar(cx, cy - 1.5, 1.05, c1)}
        </g>
      );
    case 'maple':
      return (
        <path
          d={`M${cx} ${cy - 3.3} L${cx + 0.9} ${cy - 1.5} L${cx + 2.5} ${cy - 1.8} L${cx + 1.8} ${cy - 0.2} L${cx + 2.9} ${cy + 0.6} L${cx + 1.1} ${cy + 1.3} L${cx + 1.4} ${cy + 2.3} L${cx + 0.3} ${cy + 2.1} L${cx + 0.3} ${cy + 3.4} L${cx - 0.3} ${cy + 3.4} L${cx - 0.3} ${cy + 2.1} L${cx - 1.4} ${cy + 2.3} L${cx - 1.1} ${cy + 1.3} L${cx - 2.9} ${cy + 0.6} L${cx - 1.8} ${cy - 0.2} L${cx - 2.5} ${cy - 1.8} L${cx - 0.9} ${cy - 1.5} Z`}
          fill={c1}
        />
      );
    case 'cedar':
      return (
        <polygon
          points={`${cx},${cy - 2.8} ${cx + 2.5},${cy + 1.6} ${cx + 0.5},${cy + 1.6} ${cx + 0.5},${cy + 2.7} ${cx - 0.5},${cy + 2.7} ${cx - 0.5},${cy + 1.6} ${cx - 2.5},${cy + 1.6}`}
          fill={c1}
        />
      );
    case 'shield':
      return (
        <path
          d={`M${cx - 1.7} ${cy - 2} H${cx + 1.7} V${cy + 0.3} C${cx + 1.7} ${cy + 1.6} ${cx} ${cy + 2.4} ${cx} ${cy + 2.4} C${cx} ${cy + 2.4} ${cx - 1.7} ${cy + 1.6} ${cx - 1.7} ${cy + 0.3} Z`}
          fill={c1}
        />
      );
    case 'trident':
      return (
        <path
          d={`M${cx},${cy - 2.8} V${cy + 2.8} M${cx - 2.1},${cy - 1.8} V${cy + 0.3} H${cx + 2.1} V${cy - 1.8}`}
          fill="none"
          stroke={c1}
          strokeWidth="0.95"
          strokeLinecap="round"
        />
      );
    case 'temple':
      return (
        <path
          d={`M${cx - 3.1},${cy + 2} H${cx + 3.1} V${cy + 0.6} H${cx + 2.1} V${cy - 0.8} H${cx + 1.3} L${cx},${cy - 2.3} L${cx - 1.3},${cy - 0.8} H${cx - 2.1} V${cy + 0.6} H${cx - 3.1} Z`}
          fill={c1}
        />
      );
    case 'panel':
      return <rect x={cx - 2.2} y={cy - 1.6} width="4.4" height="3.2" rx="0.3" fill={c1} />;
    case 'cross':
      return (
        <path
          d={`M${cx},${cy - 2.1} V${cy + 2.1} M${cx - 2.1},${cy} H${cx + 2.1}`}
          stroke={c1}
          strokeWidth="1.25"
        />
      );
    case 'crown':
      return (
        <polygon
          points={`${cx - 2.2},${cy + 1.2} ${cx - 2.2},${cy - 0.8} ${cx - 1.1},${cy + 0.1} ${cx},${cy - 1.4} ${cx + 1.1},${cy + 0.1} ${cx + 2.2},${cy - 0.8} ${cx + 2.2},${cy + 1.2}`}
          fill={c1}
        />
      );
    case 'eagle':
      return (
        <g fill={c1}>
          <path d={`M${cx - 2.6},${cy - 0.7} L${cx},${cy + 0.3} L${cx + 2.6},${cy - 0.7} L${cx + 1.8},${cy + 1.4} L${cx},${cy + 2.1} L${cx - 1.8},${cy + 1.4} Z`} />
          <circle cx={cx} cy={cy - 1.2} r="0.85" />
        </g>
      );
    case 'emblem':
    default:
      return (
        <g fill={c1}>
          <circle cx={cx} cy={cy} r="1.7" />
          <rect x={cx - 2.05} y={cy - 0.4} width="4.1" height="0.8" rx="0.35" />
        </g>
      );
  }
}

function renderUnionJack(x = 0, y = 0, w = 24, h = 16) {
  return (
    <g transform={`translate(${x}, ${y}) scale(${w / 24}, ${h / 16})`}>
      <rect width="24" height="16" fill="#012169" />
      <path d="M0,0 L24,16 M24,0 L0,16" stroke="#FFFFFF" strokeWidth="3.2" />
      <path d="M0,0 L24,16 M24,0 L0,16" stroke="#C8102E" strokeWidth="1.5" />
      <path d="M12,0 V16 M0,8 H24" stroke="#FFFFFF" strokeWidth="4.8" />
      <path d="M12,0 V16 M0,8 H24" stroke="#C8102E" strokeWidth="2.8" />
    </g>
  );
}

function renderFlagSpec(spec: FlagSpec) {
  switch (spec.type) {
    case 'h3': {
      const [r1, r2, r3] = spec.ratios ?? [1, 1, 1];
      const total = r1 + r2 + r3;
      const h1 = (16 * r1) / total;
      const h2 = (16 * r2) / total;
      const h3 = 16 - h1 - h2;
      return (
        <>
          <rect x="0" y="0" width="24" height={h1} fill={spec.colors[0]} />
          <rect x="0" y={h1} width="24" height={h2} fill={spec.colors[1]} />
          <rect x="0" y={h1 + h2} width="24" height={h3} fill={spec.colors[2]} />
          {renderCenterSymbol(
            spec.center,
            spec.centerColor,
            spec.centerColor2,
            spec.centerX ?? 12,
            spec.centerY ?? h1 + h2 * 0.5
          )}
        </>
      );
    }
    case 'hBands': {
      const total = spec.bands.reduce((s, b) => s + b.r, 0);
      let y = 0;
      return (
        <>
          {spec.bands.map((band, idx) => {
            const h = (16 * band.r) / total;
            const rectY = y;
            y += h;
            return (
              <rect
                key={idx}
                x="0"
                y={rectY}
                width="24"
                height={h + 0.08}
                fill={band.color}
              />
            );
          })}
          {spec.topLeftCrescent && (
            <g fill={spec.topLeftCrescent.color}>
              <path d={crescentPathRight(4.4, 2.4, 1.55)} />
              <circle cx="6.2" cy="1.7" r="0.35" fill={spec.topLeftCrescent.starsColor ?? '#FFF'} />
              <circle cx="7.3" cy="2.4" r="0.35" fill={spec.topLeftCrescent.starsColor ?? '#FFF'} />
              <circle cx="6.2" cy="3.1" r="0.35" fill={spec.topLeftCrescent.starsColor ?? '#FFF'} />
            </g>
          )}
          {renderCenterSymbol(
            spec.center,
            spec.centerColor,
            spec.centerColor2,
            spec.centerX ?? 12,
            spec.centerY ?? 8
          )}
        </>
      );
    }
    case 'h2':
      return (
        <>
          <rect x="0" y="0" width="24" height="8" fill={spec.colors[0]} />
          <rect x="0" y="8" width="24" height="8" fill={spec.colors[1]} />
          {renderCenterSymbol(
            spec.center,
            spec.centerColor,
            undefined,
            spec.centerX ?? 12,
            spec.centerY ?? 8
          )}
        </>
      );
    case 'hStripes': {
      const stripeH = 16 / spec.count;
      const cantonRows = Math.ceil(spec.count * 0.54);
      const cantonH = spec.count === 13 ? stripeH * 7 : cantonRows * stripeH;
      const cantonW = spec.count <= 9 ? 10 : 11;
      return (
        <>
          {Array.from({ length: spec.count }).map((_, idx) => (
            <rect
              key={idx}
              x="0"
              y={idx * stripeH}
              width="24"
              height={stripeH + 0.1}
              fill={spec.colors[idx % 2]}
            />
          ))}
          {spec.canton && (
            <>
              <rect x="0" y="0" width={cantonW} height={cantonH} fill={spec.canton.color} />
              {spec.canton.symbol === 'union' ? (
                renderUnionJack(0, 0, cantonW, cantonH)
              ) : spec.canton.symbol === 'cross' ? (
                <path
                  d={`M${cantonW / 2},0 V${cantonH} M0,${cantonH / 2} H${cantonW}`}
                  stroke={spec.canton.symbolColor || '#FFF'}
                  strokeWidth="1.8"
                />
              ) : spec.canton.symbol === 'crescent' ? (
                <g fill={spec.canton.symbolColor || '#FFCC00'}>
                  <path d={crescentPathRight(5.1, cantonH / 2, 2.35)} />
                  {renderStar(7.35, cantonH / 2, 1.25, spec.canton.symbolColor || '#FFCC00')}
                </g>
              ) : spec.canton.symbol === 'stars' ? (
                <g fill={spec.canton.symbolColor || '#FFF'}>
                  <circle cx="2.2" cy="1.8" r="0.55" />
                  <circle cx="5.5" cy="1.8" r="0.55" />
                  <circle cx="8.8" cy="1.8" r="0.55" />
                  <circle cx="3.85" cy="4.2" r="0.55" />
                  <circle cx="7.15" cy="4.2" r="0.55" />
                  <circle cx="2.2" cy="6.6" r="0.55" />
                  <circle cx="5.5" cy="6.6" r="0.55" />
                  <circle cx="8.8" cy="6.6" r="0.55" />
                </g>
              ) : (
                renderCenterSymbol(
                  spec.canton.symbol,
                  spec.canton.symbolColor || '#FFF',
                  undefined,
                  cantonW / 2,
                  cantonH / 2
                )
              )}
            </>
          )}
        </>
      );
    }
    case 'v3': {
      const [r1, r2, r3] = spec.ratios ?? [1, 1, 1];
      const total = r1 + r2 + r3;
      const w1 = (24 * r1) / total;
      const w2 = (24 * r2) / total;
      const w3 = 24 - w1 - w2;
      return (
        <>
          <rect x="0" y="0" width={w1} height="16" fill={spec.colors[0]} />
          <rect x={w1} y="0" width={w2} height="16" fill={spec.colors[1]} />
          <rect x={w1 + w2} y="0" width={w3} height="16" fill={spec.colors[2]} />
          {renderCenterSymbol(spec.center, spec.centerColor, undefined, spec.centerX ?? w1 + w2 * 0.5, 8)}
        </>
      );
    }
    case 'v2': {
      const ratio = spec.ratio ?? 0.5;
      const w1 = 24 * ratio;
      return (
        <>
          <rect x="0" y="0" width={w1} height="16" fill={spec.colors[0]} />
          <rect x={w1} y="0" width={24 - w1} height="16" fill={spec.colors[1]} />
          {renderCenterSymbol(
            spec.center,
            spec.centerColor,
            undefined,
            spec.centerX ?? (ratio < 0.45 ? w1 : 12),
            spec.centerY ?? 8
          )}
        </>
      );
    }
    case 'nordic':
      return (
        <>
          <rect width="24" height="16" fill={spec.bg} />
          {spec.fimb && (
            <>
              <rect x="6.5" y="0" width="4.4" height="16" fill={spec.fimb} />
              <rect x="0" y="5.8" width="24" height="4.4" fill={spec.fimb} />
            </>
          )}
          <rect x="7.4" y="0" width="2.6" height="16" fill={spec.cross} />
          <rect x="0" y="6.7" width="24" height="2.6" fill={spec.cross} />
        </>
      );
    case 'cross':
      return (
        <>
          <rect width="24" height="16" fill={spec.bg} />
          {spec.fimb && (
            <>
              <rect x="9.6" y="0" width="4.8" height="16" fill={spec.fimb} />
              <rect x="0" y="5.6" width="24" height="4.8" fill={spec.fimb} />
            </>
          )}
          <rect x="10.4" y="0" width="3.2" height="16" fill={spec.cross} />
          <rect x="0" y="6.4" width="24" height="3.2" fill={spec.cross} />
          {spec.subCrosses && (
            <g stroke={spec.cross} strokeWidth="1.2">
              <path d="M5,1.8 V4.6 M3.6,3.2 H6.4" />
              <path d="M19,1.8 V4.6 M17.6,3.2 H20.4" />
              <path d="M5,11.4 V14.2 M3.6,12.8 H6.4" />
              <path d="M19,11.4 V14.2 M17.6,12.8 H20.4" />
            </g>
          )}
          {spec.centerDisc && <circle cx="12" cy="8" r="2.7" fill={spec.centerDisc} />}
        </>
      );
    case 'saltire':
      return (
        <>
          <rect width="24" height="16" fill={spec.bg} />
          <path d="M0,0 L24,16 M24,0 L0,16" stroke={spec.cross} strokeWidth="3.2" />
        </>
      );
    case 'diag': {
      const p1 = spec.dir === 'br' ? '0,0 24,0 24,16' : '0,0 24,0 0,16';
      const p2 = spec.dir === 'br' ? '0,0 24,16 0,16' : '24,0 24,16 0,16';
      const line = spec.dir === 'br' ? 'M0,0 L24,16' : 'M0,16 L24,0';
      return (
        <>
          <polygon points={p1} fill={spec.c1} />
          <polygon points={p2} fill={spec.c2} />
          {spec.fimb && <path d={line} stroke={spec.fimb} strokeWidth="5.2" />}
          {spec.band && <path d={line} stroke={spec.band} strokeWidth="3.4" />}
          {spec.emblem &&
            renderCenterSymbol(
              spec.emblem,
              spec.emblemColor || '#FFF',
              undefined,
              spec.emblemX ?? 7,
              spec.emblemY ?? 5
            )}
        </>
      );
    }
    case 'triangle': {
      const sh = 16 / spec.stripes.length;
      return (
        <>
          {spec.stripes.map((col, idx) => (
            <rect key={idx} x="0" y={idx * sh} width="24" height={sh + 0.1} fill={col} />
          ))}
          <polygon points="0,0 11,8 0,16" fill={spec.tri} />
          {spec.star && renderStar(4.1, 8, 2.15, spec.star)}
          {spec.star2 && (
            <>
              {renderStar(14.2, 8, 1.75, spec.star2)}
              {renderStar(19.5, 8, 1.75, spec.star2)}
            </>
          )}
        </>
      );
    }
    case 'canton':
      return (
        <>
          <rect width="24" height="16" fill={spec.bg} />
          {spec.topBg && <rect x="0" y="0" width="24" height="8" fill={spec.topBg} />}
          <rect x="0" y="0" width="11.5" height="8.2" fill={spec.canton} />
          {spec.symbol === 'union' ? (
            renderUnionJack(0, 0, 11.5, 8.2)
          ) : spec.symbol === 'cross' ? (
            <path d="M5.75,1.3 V6.9 M2.8,4.1 H8.7" stroke={spec.symbolColor || '#C10000'} strokeWidth="2.1" />
          ) : spec.symbol === 'cnStars' ? (
            <g>
              {renderStar(3.6, 3.8, 1.9, spec.symbolColor || '#FFFF00')}
              {renderStar(6.7, 1.7, 0.72, spec.symbolColor || '#FFFF00')}
              {renderStar(8.1, 3.1, 0.72, spec.symbolColor || '#FFFF00')}
              {renderStar(8.1, 5.0, 0.72, spec.symbolColor || '#FFFF00')}
              {renderStar(6.7, 6.4, 0.72, spec.symbolColor || '#FFFF00')}
            </g>
          ) : spec.symbol === 'stars' ? (
            <g fill={spec.symbolColor || '#FFFF00'}>
              <circle cx="3.2" cy="3.6" r="1.35" />
              <circle cx="6.2" cy="2.1" r="0.55" />
              <circle cx="7.4" cy="3.6" r="0.55" />
              <circle cx="7.2" cy="5.4" r="0.55" />
              <circle cx="5.9" cy="6.6" r="0.55" />
            </g>
          ) : (
            renderCenterSymbol(spec.symbol, spec.symbolColor || '#FFF', undefined, 5.75, 4.1)
          )}
          {spec.starSide && (
            <g>
              {renderStar(17.8, 3.8, 1.05, spec.starSide)}
              {renderStar(20.5, 6.8, 0.9, spec.starSide)}
              {renderStar(17.5, 11.5, 1.15, spec.starSide)}
              {renderStar(15.0, 7.2, 0.9, spec.starSide)}
              {renderStar(5.8, 12.1, 1.35, spec.starSide)}
            </g>
          )}
          {spec.sideShield && renderCenterSymbol('shield', spec.sideShield, undefined, 17.8, 8.2)}
        </>
      );
    case 'disc':
      return (
        <>
          <rect width="24" height="16" fill={spec.bg} />
          {spec.ring && <rect x="1.2" y="1" width="21.6" height="14" fill="none" stroke={spec.ring} strokeWidth="0.9" />}
          <circle cx={12 + (spec.offset ?? 0)} cy="8" r="4.3" fill={spec.disc} />
        </>
      );
    case 'starField':
      return (
        <>
          <rect width="24" height="16" fill={spec.bg} />
          {spec.hollow ? (
            <polygon
              points={starPoints(12, 8, 4.6, 1.85)}
              fill="none"
              stroke={spec.star}
              strokeWidth="1.05"
            />
          ) : (
            renderStar(12, 8, 4.8, spec.star)
          )}
        </>
      );
    case 'crescent':
      return (
        <>
          <rect width="24" height="16" fill={spec.bg} />
          {spec.innerRect && <rect x="3.5" y="2.6" width="17" height="10.8" fill={spec.innerRect} />}
          <path d={crescentPathRight(spec.sideStar ? 10.6 : 12.6, 8, 3.8)} fill={spec.fg} />
          {spec.sideStar && renderStar(15.3, 8, 1.75, spec.fg)}
        </>
      );
    case 'brazil':
      return (
        <>
          <rect width="24" height="16" fill="#009C3B" />
          <polygon points="12,1.8 21.5,8 12,14.2 2.5,8" fill="#FFDF00" />
          <circle cx="12" cy="8" r="3.4" fill="#002776" />
          <path d="M8.8,7.3 Q12,6.4 15.2,8.4" fill="none" stroke="#FFFFFF" strokeWidth="0.9" />
        </>
      );
    case 'uk':
      return renderUnionJack(0, 0, 24, 16);
    case 'southAfrica':
      return (
        <>
          <rect x="0" y="0" width="24" height="8" fill="#E03C31" />
          <rect x="0" y="8" width="24" height="8" fill="#001489" />
          <path d="M0,1.1 L10.4,8 L0,14.9 M10.4,8 H24" fill="none" stroke="#FFFFFF" strokeWidth="5.4" />
          <path d="M0,1.1 L10.4,8 L0,14.9 M10.4,8 H24" fill="none" stroke="#007749" strokeWidth="3.3" />
          <path d="M0,2.2 L7.6,8 L0,13.8" fill="none" stroke="#FFB81C" strokeWidth="1.25" />
          <polygon points="0,3.1 6.4,8 0,12.9" fill="#111111" />
        </>
      );
    case 'southKorea':
      return (
        <>
          <rect width="24" height="16" fill="#FFFFFF" />
          <g transform="rotate(-55 12 8)">
            <path d="M12,4.3 A3.7,3.7 0 0,1 12,11.7 A1.85,1.85 0 0,1 12,8 A1.85,1.85 0 0,0 12,4.3 Z" fill="#CD2E3A" />
            <path d="M12,11.7 A3.7,3.7 0 0,1 12,4.3 A1.85,1.85 0 0,1 12,8 A1.85,1.85 0 0,0 12,11.7 Z" fill="#0047A0" />
          </g>
          <g stroke="#111111" strokeWidth="0.72">
            <line x1="4.4" y1="4.2" x2="6.6" y2="2.0" />
            <line x1="5.2" y1="5.0" x2="7.4" y2="2.8" />
            <line x1="17.4" y1="2.0" x2="19.6" y2="4.2" />
            <line x1="16.6" y1="2.8" x2="18.8" y2="5.0" />
            <line x1="4.4" y1="11.8" x2="6.6" y2="14.0" />
            <line x1="5.2" y1="11.0" x2="7.4" y2="13.2" />
            <line x1="17.4" y1="14.0" x2="19.6" y2="11.8" />
            <line x1="16.6" y1="13.2" x2="18.8" y2="11.0" />
          </g>
        </>
      );
    case 'switzerland':
      return (
        <>
          <rect width="24" height="16" fill="#FF0000" />
          <rect x="10.2" y="3.2" width="3.6" height="9.6" fill="#FFFFFF" />
          <rect x="7.2" y="6.2" width="9.6" height="3.6" fill="#FFFFFF" />
        </>
      );
    case 'monaco':
      return (
        <>
          <rect x="0" y="0" width="24" height="8" fill="#CE1126" />
          <rect x="0" y="8" width="24" height="8" fill="#FFFFFF" />
        </>
      );
    case 'serrated': {
      const teeth = spec.teeth ?? 5;
      const step = 16 / teeth;
      const pts: string[] = ['0,0', '7.2,0'];
      for (let i = 0; i < teeth; i++) {
        pts.push(`10.5,${(i + 0.5) * step}`);
        pts.push(`7.2,${(i + 1) * step}`);
      }
      pts.push('0,16');
      return (
        <>
          <rect width="24" height="16" fill={spec.field} />
          <polygon points={pts.join(' ')} fill={spec.hoist} />
        </>
      );
    }
    case 'quarter':
      return (
        <>
          <rect x="0" y="0" width="12" height="8" fill={spec.c1} />
          <rect x="12" y="0" width="12" height="8" fill={spec.c2} />
          <rect x="0" y="8" width="12" height="8" fill={spec.c2} />
          <rect x="12" y="8" width="12" height="8" fill={spec.c1} />
          {spec.center && (
            <>
              <rect x="10.4" y="0" width="3.2" height="16" fill={spec.center} />
              <rect x="0" y="6.4" width="24" height="3.2" fill={spec.center} />
            </>
          )}
          {spec.shield && renderCenterSymbol('shield', spec.shield, undefined, 12, 8)}
        </>
      );
    case 'bicolorSplit':
      return (
        <>
          {spec.mid ? (
            <>
              <rect x="0" y="0" width="24" height="5.35" fill={spec.top} />
              <rect x="0" y="5.33" width="24" height="5.35" fill={spec.mid} />
              <rect x="0" y="10.66" width="24" height="5.34" fill={spec.bottom} />
            </>
          ) : (
            <>
              <rect x="0" y="0" width="24" height="8" fill={spec.top} />
              <rect x="0" y="8" width="24" height="8" fill={spec.bottom} />
            </>
          )}
          <rect x="0" y="0" width="7.2" height="16" fill={spec.hoist} />
          {spec.star &&
            renderStar(spec.ratioTop ? 15.5 : 3.6, 8, spec.ratioTop ? 2.4 : 2.1, spec.star)}
        </>
      );
    case 'panama':
      return (
        <>
          <rect x="0" y="0" width="12" height="8" fill="#FFFFFF" />
          <rect x="12" y="0" width="12" height="8" fill="#D21034" />
          <rect x="0" y="8" width="12" height="8" fill="#005293" />
          <rect x="12" y="8" width="12" height="8" fill="#FFFFFF" />
          {renderStar(6, 4, 2.2, '#005293')}
          {renderStar(18, 12, 2.2, '#D21034')}
        </>
      );
    case 'jamaica':
      return (
        <>
          <polygon points="0,0 24,0 12,8" fill="#009B3A" />
          <polygon points="0,16 24,16 12,8" fill="#009B3A" />
          <polygon points="0,0 12,8 0,16" fill="#111111" />
          <polygon points="24,0 12,8 24,16" fill="#111111" />
          <path d="M0,0 L24,16 M24,0 L0,16" stroke="#FED100" strokeWidth="2.8" />
        </>
      );
    case 'burundi':
      return (
        <>
          <polygon points="0,0 24,0 12,8" fill="#CE1126" />
          <polygon points="0,16 24,16 12,8" fill="#CE1126" />
          <polygon points="0,0 12,8 0,16" fill="#1EB53A" />
          <polygon points="24,0 12,8 24,16" fill="#1EB53A" />
          <path d="M0,0 L24,16 M24,0 L0,16" stroke="#FFFFFF" strokeWidth="2.5" />
          <circle cx="12" cy="8" r="3.6" fill="#FFFFFF" />
          <circle cx="12" cy="6.6" r="0.85" fill="#CE1126" />
          <circle cx="10.8" cy="8.9" r="0.85" fill="#CE1126" />
          <circle cx="13.2" cy="8.9" r="0.85" fill="#CE1126" />
        </>
      );
    case 'guyana':
      return (
        <>
          <rect width="24" height="16" fill="#009E49" />
          <polygon points="0,0 23.2,8 0,16" fill="#FFFFFF" />
          <polygon points="0,0.85 20.6,8 0,15.15" fill="#FCD116" />
          <polygon points="0,0 11.4,8 0,16" fill="#111111" />
          <polygon points="0,1.05 9.8,8 0,14.95" fill="#CE1126" />
        </>
      );
    case 'antigua':
      return (
        <>
          <rect width="24" height="16" fill="#CE1126" />
          <polygon points="0,0 24,0 12,16" fill="#111111" />
          <circle cx="12" cy="6.3" r="3.1" fill="#FCD116" />
          <polygon points="4.7,6.3 19.3,6.3 16.5,10 7.5,10" fill="#0072C6" />
          <polygon points="7.5,10 16.5,10 12,16" fill="#FFFFFF" />
        </>
      );
    case 'seychelles':
      return (
        <>
          <rect width="24" height="16" fill="#007A3D" />
          <polygon points="0,16 0,0 8.5,0" fill="#003F87" />
          <polygon points="0,16 8.5,0 17,0" fill="#FCD856" />
          <polygon points="0,16 17,0 24,0 24,5.5" fill="#D62828" />
          <polygon points="0,16 24,5.5 24,10.8" fill="#FFFFFF" />
        </>
      );
    case 'nepal':
      return (
        <>
          <polygon points="3.5,0.8 17,7.2 8.2,7.2 18.5,15.2 3.5,15.2" fill="#003893" />
          <polygon points="4.5,2.2 14.2,6.5 6.4,6.5 15.8,14.2 4.5,14.2" fill="#DC143C" />
          <circle cx="7.4" cy="5.0" r="1.1" fill="#FFFFFF" />
          {renderStar(7.8, 11.2, 1.55, '#FFFFFF')}
        </>
      );
    case 'saudi':
      return (
        <>
          <rect width="24" height="16" fill="#006C35" />
          <path d="M5.5,5.5 H18.5 M7,7.6 H17 M5.5,10.7 H18.2" stroke="#FFFFFF" strokeWidth="1.2" strokeLinecap="round" />
          <rect x="5" y="10.1" width="1.8" height="1.2" fill="#FFFFFF" />
        </>
      );
    case 'israel':
      return (
        <>
          <rect width="24" height="16" fill="#FFFFFF" />
          <rect x="0" y="1.8" width="24" height="2.2" fill="#0038B8" />
          <rect x="0" y="12.0" width="24" height="2.2" fill="#0038B8" />
          <polygon points="12,4.8 14.8,9.8 9.2,9.8" fill="none" stroke="#0038B8" strokeWidth="0.85" />
          <polygon points="12,11.2 14.8,6.2 9.2,6.2" fill="none" stroke="#0038B8" strokeWidth="0.85" />
        </>
      );
    case 'macedonia':
      return (
        <>
          <rect width="24" height="16" fill="#D20000" />
          <g fill="#FFE600">
            <polygon points="12,8 0,0 3.5,0" />
            <polygon points="12,8 20.5,0 24,0" />
            <polygon points="12,8 0,16 3.5,16" />
            <polygon points="12,8 20.5,16 24,16" />
            <polygon points="12,8 10.7,0 13.3,0" />
            <polygon points="12,8 10.7,16 13.3,16" />
            <polygon points="12,8 0,6.7 0,9.3" />
            <polygon points="12,8 24,6.7 24,9.3" />
            <circle cx="12" cy="8" r="2.7" stroke="#D20000" strokeWidth="0.65" />
          </g>
        </>
      );
    case 'stLucia':
      return (
        <>
          <rect width="24" height="16" fill="#66CCFF" />
          <polygon points="12,2.2 17.4,13.6 6.6,13.6" fill="#FFFFFF" />
          <polygon points="12,3.6 16.5,13.6 7.5,13.6" fill="#111111" />
          <polygon points="12,8.4 16.5,13.6 7.5,13.6" fill="#FCD116" />
        </>
      );
    case 'micronesia':
      return (
        <>
          <rect width="24" height="16" fill="#75B2DD" />
          {renderStar(12, 3.3, 1.4, '#FFFFFF')}
          {renderStar(12, 12.7, 1.4, '#FFFFFF')}
          {renderStar(7.3, 8, 1.4, '#FFFFFF')}
          {renderStar(16.7, 8, 1.4, '#FFFFFF')}
        </>
      );
    case 'albania':
      return (
        <>
          <rect width="24" height="16" fill="#E41E20" />
          <path
            d="M12,4.4 L10.3,3.3 L9.6,4.7 L11.1,5.7 L7.5,6.5 L8.6,8.2 L10.8,7.9 L10.2,11.6 L12,13 L13.8,11.6 L13.2,7.9 L15.4,8.2 L16.5,6.5 L12.9,5.7 L14.4,4.7 L13.7,3.3 Z"
            fill="#111111"
          />
        </>
      );
    case 'car':
      return (
        <>
          <rect x="0" y="0" width="24" height="4" fill="#003082" />
          <rect x="0" y="4" width="24" height="4" fill="#FFFFFF" />
          <rect x="0" y="8" width="24" height="4" fill="#289728" />
          <rect x="0" y="12" width="24" height="4" fill="#FFCE00" />
          <rect x="10" y="0" width="4" height="16" fill="#D21034" />
          {renderStar(4, 2, 1.4, '#FFCE00')}
        </>
      );
    case 'grenada':
      return (
        <>
          <rect width="24" height="16" fill="#CE1126" />
          <polygon points="2.2,2 21.8,2 12,8" fill="#FCD116" />
          <polygon points="2.2,14 21.8,14 12,8" fill="#FCD116" />
          <polygon points="2.2,2 12,8 2.2,14" fill="#007A5E" />
          <polygon points="21.8,2 12,8 21.8,14" fill="#007A5E" />
          <circle cx="12" cy="8" r="2.35" fill="#CE1126" />
          {renderStar(12, 8, 1.65, '#FCD116')}
        </>
      );
    case 'singapore':
      return (
        <>
          <rect x="0" y="0" width="24" height="8" fill="#EF3340" />
          <rect x="0" y="8" width="24" height="8" fill="#FFFFFF" />
          <path d={crescentPathRight(5.1, 4, 2.35)} fill="#FFFFFF" />
          <circle cx="7.4" cy="2.6" r="0.45" fill="#FFFFFF" />
          <circle cx="8.7" cy="3.6" r="0.45" fill="#FFFFFF" />
          <circle cx="6.2" cy="3.8" r="0.45" fill="#FFFFFF" />
          <circle cx="6.7" cy="5.3" r="0.45" fill="#FFFFFF" />
          <circle cx="8.2" cy="5.3" r="0.45" fill="#FFFFFF" />
        </>
      );
    case 'tunisia':
      return (
        <>
          <rect width="24" height="16" fill="#E70013" />
          <circle cx="12" cy="8" r="4.5" fill="#FFFFFF" />
          <path d={crescentPathRight(12.2, 8, 2.75)} fill="#E70013" />
          {renderStar(13.25, 8, 1.25, '#E70013')}
        </>
      );
    case 'turkmenistan':
      return (
        <>
          <rect width="24" height="16" fill="#00843D" />
          <rect x="0" y="0" width="4.4" height="16" fill="#9E1B32" />
          <circle cx="2.2" cy="3.2" r="0.9" fill="#F4C430" />
          <circle cx="2.2" cy="8" r="0.9" fill="#F4C430" />
          <circle cx="2.2" cy="12.8" r="0.9" fill="#F4C430" />
          <path d={crescentPathRight(14.8, 7.2, 2.9)} fill="#FFFFFF" />
          <circle cx="10.7" cy="5.4" r="0.55" fill="#FFFFFF" />
          <circle cx="12" cy="6.6" r="0.55" fill="#FFFFFF" />
          <circle cx="10.7" cy="7.9" r="0.55" fill="#FFFFFF" />
        </>
      );
    case 'bosnia':
      return (
        <>
          <rect width="24" height="16" fill="#002395" />
          <polygon points="7.5,0 19.5,0 19.5,16" fill="#FECB00" />
          {renderStar(5.6, 2.1, 1.05, '#FFFFFF')}
          {renderStar(8.1, 4.9, 1.05, '#FFFFFF')}
          {renderStar(10.6, 7.7, 1.05, '#FFFFFF')}
          {renderStar(13.1, 10.5, 1.05, '#FFFFFF')}
          {renderStar(15.6, 13.3, 1.05, '#FFFFFF')}
        </>
      );
    case 'kosovo':
      return (
        <>
          <rect width="24" height="16" fill="#244AA5" />
          <polygon points="12,5.6 15,8.4 13.2,12.2 10.2,11 9.5,7.8" fill="#D0A650" />
          <circle cx="7.4" cy="4.2" r="0.55" fill="#FFFFFF" />
          <circle cx="9.2" cy="3.5" r="0.55" fill="#FFFFFF" />
          <circle cx="11.1" cy="3.1" r="0.55" fill="#FFFFFF" />
          <circle cx="12.9" cy="3.1" r="0.55" fill="#FFFFFF" />
          <circle cx="14.8" cy="3.5" r="0.55" fill="#FFFFFF" />
          <circle cx="16.6" cy="4.2" r="0.55" fill="#FFFFFF" />
        </>
      );
    case 'belarus':
      return (
        <>
          <rect x="0" y="0" width="24" height="10.7" fill="#C8313E" />
          <rect x="0" y="10.7" width="24" height="5.3" fill="#4AA657" />
          <rect x="0" y="0" width="3.8" height="16" fill="#FFFFFF" />
          <path d="M1.9,1.2 L3.1,3.2 L1.9,5.2 L0.7,3.2 Z M1.9,6.2 L3.1,8.2 L1.9,10.2 L0.7,8.2 Z M1.9,11.2 L3.1,13.2 L1.9,15.2 L0.7,13.2 Z" fill="#C8313E" />
        </>
      );
    case 'cyprus':
      return (
        <>
          <rect width="24" height="16" fill="#FFFFFF" />
          <path d="M8.5,7.8 L12,5.2 L16.8,4.6 L14.8,8.5 L10.2,9.8 Z" fill="#D57800" />
          <path d="M8.2,11.2 Q12,13.3 15.8,11.2" fill="none" stroke="#4E7831" strokeWidth="1.05" strokeLinecap="round" />
        </>
      );
    case 'kiribati':
      return (
        <>
          <rect x="0" y="0" width="24" height="9" fill="#CE1126" />
          <circle cx="12" cy="8.2" r="3" fill="#FCD116" />
          <rect x="0" y="9" width="24" height="7" fill="#003F87" />
          <path d="M0,10.5 Q3,9.5 6,10.5 T12,10.5 T18,10.5 T24,10.5" fill="none" stroke="#FFFFFF" strokeWidth="1.15" />
          <path d="M0,13.3 Q3,12.3 6,13.3 T12,13.3 T18,13.3 T24,13.3" fill="none" stroke="#FFFFFF" strokeWidth="1.15" />
        </>
      );
  }
}

export const CountryFlag = memo(function CountryFlag({
  code,
  size = 'sm',
  title,
  className = '',
}: CountryFlagProps) {
  const country = getCountryInfo(code);
  return (
    <svg
      viewBox="0 0 24 16"
      role="img"
      aria-label={title || country.en}
      className={`inline-block shrink-0 rounded-[2px] ring-1 ring-white/25 bg-[#0f1623] overflow-hidden ${SIZE_CLASSES[size]} ${className}`}
    >
      {title && <title>{title}</title>}
      {renderFlagSpec(country.flag)}
    </svg>
  );
});
