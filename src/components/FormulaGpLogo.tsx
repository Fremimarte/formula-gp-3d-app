import React, { useId } from 'react';

interface FormulaGpLogoProps {
  className?: string;
  preserveAspectRatio?: string;
}

const FORMULA_PATHS = [
  // F (stem + top bar + detached racing mid bar)
  'M20 14 H82 V28 H38 V84 H20 Z M43 43 H72 V56 H43 Z',
  // O
  'M111 14 H149 C161 14 168 21.5 168 33 V65 C168 76.5 161 84 149 84 H111 C99 84 92 76.5 92 65 V33 C92 21.5 99 14 111 14 Z M117 28 C112.5 28 110 30.5 110 35 V63 C110 67.5 112.5 70 117 70 H143 C147.5 70 150 67.5 150 63 V35 C150 30.5 147.5 28 143 28 Z',
  // R
  'M180 14 H232 C246 14 252 21 252 33.5 C252 44.5 246 51.5 234 53.5 L254 84 H233 L215 55 H198 V84 H180 Z M198 28 V42 H227 C232 42 234 39.5 234 35 C234 30.5 232 28 227 28 Z',
  // M
  'M266 14 H287 L311 61 L335 14 H356 V84 H338 V39 L316.5 84 H305.5 L284 39 V84 H266 Z',
  // U
  'M368 14 H386 V61 C386 67.5 389.5 70 396 70 H414 C420.5 70 424 67.5 424 61 V14 H442 V64 C442 77 433 84 419 84 H391 C377 84 368 77 368 64 Z',
  // L
  'M454 14 H472 V70 H512 V84 H454 Z',
  // A
  'M548 14 H572 L600 84 H580 L573.5 67 H546.5 L540 84 H520 Z M560 30 L551.5 53 H568.5 Z',
];

const GP_PATHS = [
  // G
  'M514 114 H495 C495 109.5 492 108 486.5 108 H466 C459.5 108 457 111.5 457 117.5 V133.5 C457 139.5 459.5 143 466 143 H488 C493.5 143 496 140 496 135 H476 V123 H514 V139 C514 150.5 505.5 156 492 156 H462 C448 156 440 148.5 440 135 V116 C440 102.5 448 95 462 95 H492 C505.5 95 514 101.5 514 114 Z',
  // P
  'M526 95 H576 C590 95 598 102 598 114.5 C598 127 590 134 576 134 H543 V156 H526 Z M543 108 V121 H572 C577.5 121 580 119 580 114.5 C580 110 577.5 108 572 108 Z',
];

const SPEED_LINES = [
  'M22 96.5 L424 96.5 L420.5 107.5 Z',
  'M182 113 L419 113 L416 123.5 Z',
  'M276 129 L414 129 L411 139.5 Z',
];

const SKEW_TRANSFORM = 'matrix(1, 0, -0.2867, 1, 26, 0)';
export const FORMULA_GP_LOGO_VIEWBOX = { x: 12, y: 6, width: 600, height: 160 } as const;

/**
 * Draw the exact Formula GP vector wordmark onto a 2D canvas context
 * with zero extra image assets, zero textures, and zero CORS taint.
 */
export function drawFormulaGpLogoToCanvas(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number
): void {
  const vb = FORMULA_GP_LOGO_VIEWBOX;
  const scale = width / vb.width;

  const formulaGrad = ctx.createLinearGradient(0, 14, 0, 84);
  formulaGrad.addColorStop(0, '#FFFFFF');
  formulaGrad.addColorStop(0.5, '#F3F5F8');
  formulaGrad.addColorStop(0.78, '#D7DCE4');
  formulaGrad.addColorStop(1, '#B8C0CC');

  const redGrad = ctx.createLinearGradient(0, 95, 0, 156);
  redGrad.addColorStop(0, '#FF4848');
  redGrad.addColorStop(0.45, '#E41D24');
  redGrad.addColorStop(1, '#A90F15');

  const lineGrad = ctx.createLinearGradient(22, 0, 424, 0);
  lineGrad.addColorStop(0, 'rgba(255,59,59,0.92)');
  lineGrad.addColorStop(0.45, '#E41D24');
  lineGrad.addColorStop(1, '#B51118');

  const formulaP2d = FORMULA_PATHS.map((d) => new Path2D(d));
  const gpP2d = GP_PATHS.map((d) => new Path2D(d));
  const lineP2d = SPEED_LINES.map((d) => new Path2D(d));

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.translate(-vb.x, -vb.y);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Soft grounded shadow layer
  ctx.save();
  ctx.translate(0, 3.5);
  ctx.globalAlpha = 0.52;
  ctx.fillStyle = '#060910';
  ctx.save();
  ctx.transform(1, 0, -0.2867, 1, 26, 0);
  for (const p of formulaP2d) ctx.fill(p, 'evenodd');
  for (const p of gpP2d) ctx.fill(p, 'evenodd');
  ctx.restore();
  for (const p of lineP2d) ctx.fill(p);
  ctx.restore();

  // Tapered red speed streaks
  ctx.strokeStyle = '#0b1019';
  ctx.lineWidth = 2.5;
  ctx.fillStyle = lineGrad;
  for (const p of lineP2d) {
    ctx.stroke(p);
    ctx.fill(p);
  }

  // FORMULA wordmark (metallic white with subtle dark edge)
  ctx.save();
  ctx.transform(1, 0, -0.2867, 1, 26, 0);
  ctx.strokeStyle = '#0b111c';
  ctx.lineWidth = 4.2;
  ctx.fillStyle = formulaGrad;
  for (const p of formulaP2d) {
    ctx.stroke(p);
    ctx.fill(p, 'evenodd');
  }
  ctx.restore();

  // GP badge (glossy racing red with dark contour)
  ctx.save();
  ctx.transform(1, 0, -0.2867, 1, 26, 0);
  ctx.strokeStyle = '#090e17';
  ctx.lineWidth = 5;
  ctx.fillStyle = redGrad;
  for (const p of gpP2d) {
    ctx.stroke(p);
    ctx.fill(p, 'evenodd');
  }
  ctx.restore();

  ctx.restore();
}

/**
 * Typographic Formula GP wordmark matching the game icon:
 * slanted metallic-white FORMULA, three tapered crimson speed lines,
 * and bold dark-outlined red GP. Rendered as a crisp transparent SVG
 * with zero background box and zero blur-filter cost on mobile GPUs.
 */
export const FormulaGpLogo: React.FC<FormulaGpLogoProps> = ({
  className = '',
  preserveAspectRatio = 'xMinYMid meet',
}) => {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const formulaGradId = `fgp-formula-grad-${uid}`;
  const redGradId = `fgp-red-grad-${uid}`;
  const lineGradId = `fgp-line-grad-${uid}`;

  return (
    <svg
      viewBox="12 6 600 160"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="FORMULA GP"
      className={className}
      preserveAspectRatio={preserveAspectRatio}
    >
      <defs>
        <linearGradient id={formulaGradId} x1="0" y1="14" x2="0" y2="84" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="50%" stopColor="#F3F5F8" />
          <stop offset="78%" stopColor="#D7DCE4" />
          <stop offset="100%" stopColor="#B8C0CC" />
        </linearGradient>
        <linearGradient id={redGradId} x1="0" y1="95" x2="0" y2="156" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF4848" />
          <stop offset="45%" stopColor="#E41D24" />
          <stop offset="100%" stopColor="#A90F15" />
        </linearGradient>
        <linearGradient id={lineGradId} x1="22" y1="0" x2="424" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF3B3B" stopOpacity="0.92" />
          <stop offset="45%" stopColor="#E41D24" />
          <stop offset="100%" stopColor="#B51118" />
        </linearGradient>
      </defs>

      {/* Soft grounded shadow layer */}
      <g transform="translate(0, 3.5)" opacity="0.52">
        <g transform={SKEW_TRANSFORM} fill="#060910">
          {FORMULA_PATHS.map((d, i) => (
            <path key={`fs-${i}`} d={d} fillRule="evenodd" />
          ))}
          {GP_PATHS.map((d, i) => (
            <path key={`gs-${i}`} d={d} fillRule="evenodd" />
          ))}
        </g>
        {SPEED_LINES.map((d, i) => (
          <path key={`ls-${i}`} d={d} fill="#060910" />
        ))}
      </g>

      {/* Tapered red speed streaks */}
      <g>
        {SPEED_LINES.map((d, i) => (
          <path
            key={`l-${i}`}
            d={d}
            fill={`url(#${lineGradId})`}
            stroke="#0b1019"
            strokeWidth="2.5"
            strokeLinejoin="round"
            paintOrder="stroke fill"
          />
        ))}
      </g>

      {/* FORMULA wordmark (metallic white with crisp subtle dark edge) */}
      <g transform={SKEW_TRANSFORM}>
        {FORMULA_PATHS.map((d, i) => (
          <path
            key={`f-${i}`}
            d={d}
            fill={`url(#${formulaGradId})`}
            fillRule="evenodd"
            stroke="#0b111c"
            strokeWidth="4.2"
            strokeLinejoin="round"
            paintOrder="stroke fill"
          />
        ))}
      </g>

      {/* GP badge (glossy racing red with dark contour) */}
      <g transform={SKEW_TRANSFORM}>
        {GP_PATHS.map((d, i) => (
          <path
            key={`g-${i}`}
            d={d}
            fill={`url(#${redGradId})`}
            fillRule="evenodd"
            stroke="#090e17"
            strokeWidth="5"
            strokeLinejoin="round"
            paintOrder="stroke fill"
          />
        ))}
      </g>
    </svg>
  );
};
