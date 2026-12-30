import { ArrowRight, Trophy } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { TranslationDict } from '../i18n/translations';
import { DriverConfig, StandingsEntry, TeamConfig } from '../types/game';
import { CountryFlag } from './CountryFlag';
import { formatLapTime } from './RaceHud';

interface PodiumScreenProps {
  standings: StandingsEntry[];
  teams: TeamConfig[];
  circuitName: string;
  circuitCountryCode: string;
  t: TranslationDict;
  onContinue: () => void;
}

interface PodiumVisualEntry {
  rank: 1 | 2 | 3;
  entry: StandingsEntry;
  primaryColor: string;
  secondaryColor: string;
  helmetColor: string;
  driverNumber: number | null;
}

function LowPolyDriverFigure({
  x,
  feetY,
  scale = 1,
  primaryColor,
  secondaryColor,
  helmetColor,
  pose,
  isPlayer,
}: {
  x: number;
  feetY: number;
  scale?: number;
  primaryColor: string;
  secondaryColor: string;
  helmetColor: string;
  pose: 'winner' | 'leftCelebrate' | 'rightCelebrate';
  isPlayer: boolean;
}) {
  return (
    <g transform={`translate(${x}, ${feetY}) scale(${scale})`}>
      {/* Subtle golden ring under feet when player is on the podium */}
      {isPlayer && (
        <ellipse
          cx="0"
          cy="1"
          rx="27"
          ry="5.5"
          fill="rgba(250, 204, 21, 0.22)"
          stroke="rgba(250, 204, 21, 0.78)"
          strokeWidth="1.25"
        />
      )}

      {/* Ground contact shadow */}
      <ellipse cx="0" cy="0.5" rx="18" ry="3.8" fill="rgba(0,0,0,0.48)" />

      {/* Boots */}
      <polygon points="-12,0 -3,0 -4,-6.5 -10.5,-6.5" fill="#0f172a" />
      <polygon points="3,0 12,0 10.5,-6.5 4,-6.5" fill="#0f172a" />

      {/* Legs with crisp faceted shade */}
      <polygon points="-10.5,-6.5 -2,-6.5 -1,-26 -11.5,-26" fill={primaryColor} />
      <polygon points="-6,-6.5 -2,-6.5 -1,-26 -5,-26" fill="rgba(0,0,0,0.22)" />
      <polygon points="2,-6.5 10.5,-6.5 11.5,-26 1,-26" fill={primaryColor} />
      <polygon points="6,-6.5 10.5,-6.5 11.5,-26 7,-26" fill="rgba(0,0,0,0.24)" />

      {/* Torso (faceted low-poly racing suit) */}
      <polygon points="-14.5,-25 14.5,-25 17.5,-55 -17.5,-55" fill={primaryColor} />
      {/* Right-side shadow plane */}
      <polygon points="3.5,-25 14.5,-25 17.5,-55 5.5,-55" fill="rgba(0,0,0,0.22)" />
      {/* Center chest panel / team accent */}
      <polygon points="-11,-50 11,-50 7.5,-34 -7.5,-34" fill={secondaryColor} opacity="0.94" />
      <polygon points="-13.5,-28.5 13.5,-28.5 12.5,-24.5 -12.5,-24.5" fill="#0f172a" opacity="0.86" />
      {/* Neck collar */}
      <polygon points="-7,-55 7,-55 5,-59 -5,-59" fill="#1e293b" />

      {/* Arms by pose */}
      {pose === 'winner' && (
        <>
          <polygon points="-17.5,-54 -12,-46.5 -22,-69 -27.5,-65.5" fill={primaryColor} />
          <polygon points="17.5,-54 12,-46.5 22,-69 27.5,-65.5" fill={primaryColor} />
          <polygon points="-26,-67.5 -21,-69.5 -16,-77 -21.5,-75.5" fill="#0f172a" />
          <polygon points="26,-67.5 21,-69.5 16,-77 21.5,-75.5" fill="#0f172a" />

          {/* Large faceted glowing gold winner trophy */}
          <g transform="translate(0, -86)">
            <ellipse cx="0" cy="-2" rx="22" ry="18" fill="rgba(251,191,36,0.26)" />
            {/* Base & stem */}
            <polygon points="-9,16 9,16 7,10.5 -7,10.5" fill="#92400e" />
            <polygon points="-4.5,10.5 4.5,10.5 2.5,3.5 -2.5,3.5" fill="#f59e0b" />
            {/* Handles */}
            <polygon
              points="-11,-13 -18,-9.5 -16,-1 -8,-2"
              fill="none"
              stroke="#fde047"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <polygon
              points="11,-13 18,-9.5 16,-1 8,-2"
              fill="none"
              stroke="#fde047"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            {/* Cup */}
            <polygon points="-13.5,-15 13.5,-15 8,3.5 -8,3.5" fill="#facc15" />
            <polygon points="0,-15 13.5,-15 8,3.5 0,3.5" fill="#eab308" />
            <polygon points="-13.5,-15 -3.5,-15 -4.5,3.5 -8,3.5" fill="#fef08a" opacity="0.72" />
            <polygon points="-14.5,-17.5 14.5,-17.5 12.5,-14 -12.5,-14" fill="#fef9c3" />
          </g>
        </>
      )}

      {pose === 'leftCelebrate' && (
        <>
          <polygon points="-17.5,-54 -11.5,-46.5 -23,-71 -29,-67.5" fill={primaryColor} />
          <polygon points="-28,-69 -22,-72 -23,-77.5 -29,-75.5" fill="#0f172a" />
          <polygon points="17.5,-54 12,-45.5 17,-28 23,-30" fill={primaryColor} />
          <polygon points="17,-28 23,-30 22,-24.5 16.5,-24" fill="#0f172a" />
        </>
      )}

      {pose === 'rightCelebrate' && (
        <>
          <polygon points="17.5,-54 11.5,-46.5 23,-71 29,-67.5" fill={primaryColor} />
          <polygon points="28,-69 22,-72 23,-77.5 29,-75.5" fill="#0f172a" />
          <polygon points="-17.5,-54 -12,-45.5 -17,-28 -23,-30" fill={primaryColor} />
          <polygon points="-17,-28 -23,-30 -22,-24.5 -16.5,-24" fill="#0f172a" />
        </>
      )}

      {/* Low-poly F1 Helmet */}
      <g transform="translate(0, -70)">
        <polygon points="-11.5,7 -12.5,-4 -7.5,-12.5 7.5,-12.5 12.5,-4 11.5,7 6,10.5 -6,10.5" fill={helmetColor} />
        <polygon points="0,-12.5 7.5,-12.5 12.5,-4 11.5,7 6,10.5 0,10.5" fill="rgba(0,0,0,0.18)" />
        <polygon points="-7.5,-12.5 0,-12.5 -2,-7.5 -9.5,-5.5" fill="rgba(255,255,255,0.26)" />
        <polygon points="-11,-3 -6,-5.2 6,-5.2 11,-3 9.8,2.8 5.5,4 -5.5,4 -9.8,2.8" fill="#060a12" />
        <polygon points="-6.5,-4 1.5,-4.4 -1,-1.5 -7.5,-1.2" fill="rgba(125,211,252,0.34)" />
      </g>
    </g>
  );
}

const SPARK_RAYS = [
  { dx: -16, h: 66, w: 1.5, c: '#fbbf24' },
  { dx: -11, h: 92, w: 1.8, c: '#fde68a' },
  { dx: -6, h: 112, w: 2.0, c: '#fef9c3' },
  { dx: -1, h: 126, w: 2.2, c: '#ffffff' },
  { dx: 3, h: 116, w: 1.9, c: '#fde047' },
  { dx: 8, h: 96, w: 1.7, c: '#fbbf24' },
  { dx: 13, h: 74, w: 1.5, c: '#f59e0b' },
  { dx: 18, h: 52, w: 1.3, c: '#fb923c' },
];

const SPARK_DOTS = [
  { x: -19, y: -48, r: 1.3 },
  { x: -14, y: -74, r: 1.6 },
  { x: -8, y: -98, r: 1.4 },
  { x: -3, y: -118, r: 1.7 },
  { x: 4, y: -108, r: 1.5 },
  { x: 10, y: -88, r: 1.6 },
  { x: 15, y: -62, r: 1.4 },
  { x: 20, y: -42, r: 1.2 },
  { x: -24, y: -64, r: 1.1 },
  { x: 23, y: -56, r: 1.1 },
];

function SparkFountain({
  x,
  baseY,
  scale = 1,
  delayMs = 0,
}: {
  x: number;
  baseY: number;
  scale?: number;
  delayMs?: number;
}) {
  return (
    <g transform={`translate(${x}, ${baseY}) scale(${scale})`}>
      {/* Pyrotechnic launcher box */}
      <polygon points="-7,0 7,0 6,11 -6,11" fill="#1e293b" />
      <polygon points="-6,0 6,0 5,2.5 -5,2.5" fill="#475569" />
      <ellipse cx="0" cy="-2" rx="14" ry="26" fill="url(#sparkCoreGlow)" />

      {/* Animated spark streams */}
      <g className="podium-spark-fountain" style={{ animationDelay: `${delayMs}ms` }}>
        {SPARK_RAYS.map((ray, i) => (
          <line
            key={i}
            x1={ray.dx * 0.16}
            y1="0"
            x2={ray.dx}
            y2={-ray.h}
            stroke={ray.c}
            strokeWidth={ray.w}
            strokeLinecap="round"
            opacity="0.88"
            strokeDasharray={i % 2 === 0 ? '14 5 7 6' : '18 6 5 5'}
          />
        ))}
        {SPARK_DOTS.map((d, i) => (
          <circle
            key={i}
            cx={d.x}
            cy={d.y}
            r={d.r}
            fill={i % 2 === 0 ? '#fef9c3' : '#fbbf24'}
            opacity="0.92"
          />
        ))}
      </g>
    </g>
  );
}

function CrowdCluster({
  startX,
  y,
  count,
  stepX,
  slopeY = 0,
}: {
  startX: number;
  y: number;
  count: number;
  stepX: number;
  slopeY?: number;
}) {
  const palette = ['#ef4444', '#f8fafc', '#38bdf8', '#facc15', '#fb923c', '#94a3b8'];
  return (
    <g>
      {Array.from({ length: count }, (_, i) => {
        const cx = startX + i * stepX;
        const rowOffset = (i % 3) * 5.2;
        const cy = y + i * slopeY + rowOffset;
        const color = palette[(i * 7 + (i % 3)) % palette.length];
        return (
          <g key={i} opacity={0.55 + (i % 3) * 0.12}>
            <circle cx={cx} cy={cy - 4} r="2.2" fill={color} />
            <rect x={cx - 2.4} y={cy - 1.5} width="4.8" height="6" rx="1" fill="#1e293b" />
          </g>
        );
      })}
    </g>
  );
}

function CheckeredStrip({
  x,
  y,
  cols,
  rows,
  cellW,
  cellH,
  skewDeg = 0,
}: {
  x: number;
  y: number;
  cols: number;
  rows: number;
  cellW: number;
  cellH: number;
  skewDeg?: number;
}) {
  return (
    <g transform={`translate(${x}, ${y}) skewY(${skewDeg})`}>
      {Array.from({ length: rows }, (_, r) =>
        Array.from({ length: cols }, (_, c) => (
          <rect
            key={`${r}-${c}`}
            x={c * cellW}
            y={r * cellH}
            width={cellW}
            height={cellH}
            fill={(r + c) % 2 === 0 ? 'rgba(255,255,255,0.88)' : 'rgba(15,23,42,0.86)'}
          />
        ))
      )}
    </g>
  );
}

export function PodiumScreen({
  standings,
  teams,
  circuitName,
  circuitCountryCode,
  t,
  onContinue,
}: PodiumScreenProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const continueGuardRef = useRef(false);

  const handleContinueInstant = useCallback(() => {
    if (continueGuardRef.current) return;
    continueGuardRef.current = true;
    onContinue();
  }, [onContinue]);

  const driverMetaById = useMemo(() => {
    const map = new Map<string, { team: TeamConfig; driver: DriverConfig }>();
    for (const team of teams) {
      for (const drv of team.drivers) {
        map.set(drv.id, { team, driver: drv });
      }
    }
    return map;
  }, [teams]);

  const topThree: PodiumVisualEntry[] = useMemo(() => {
    return standings.slice(0, 3).map((entry, idx) => {
      const matched = driverMetaById.get(entry.id);
      const team = matched?.team || teams.find((tm) => tm.id === entry.teamId);
      return {
        rank: (idx + 1) as 1 | 2 | 3,
        entry,
        primaryColor: team?.primaryColor || entry.teamColor || '#e11d48',
        secondaryColor: team?.secondaryColor || '#f8fafc',
        helmetColor:
          matched?.driver?.helmetColor || team?.primaryColor || entry.teamColor || '#ffffff',
        driverNumber: matched?.driver?.number ?? null,
      };
    });
  }, [standings, driverMetaById, teams]);

  const p1 = topThree[0] || null;
  const p2 = topThree[1] || null;
  const p3 = topThree[2] || null;
  const playerRow = standings.find((r) => r.isPlayer) || null;

  // Lightweight low-poly triangle confetti on Canvas (zero DOM churn, respects reduced-motion)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const palette = [
      '#facc15',
      '#f8fafc',
      '#fb923c',
      p1?.primaryColor || '#ef4444',
      p2?.primaryColor || '#38bdf8',
      p3?.primaryColor || '#22c55e',
    ];

    interface Shard {
      x: number;
      y: number;
      vx: number;
      vy: number;
      size: number;
      rot: number;
      vrot: number;
      color: string;
      alpha: number;
    }

    let width = (canvas.width = canvas.clientWidth || window.innerWidth);
    let height = (canvas.height = canvas.clientHeight || window.innerHeight);

    const shards: Shard[] = Array.from({ length: 34 }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 24,
      vy: 26 + Math.random() * 40,
      size: 4.5 + Math.random() * 5.5,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 3.1,
      color: palette[i % palette.length],
      alpha: 0.5 + Math.random() * 0.36,
    }));

    const onResize = () => {
      if (!canvas) return;
      width = canvas.width = canvas.clientWidth || window.innerWidth;
      height = canvas.height = canvas.clientHeight || window.innerHeight;
    };
    window.addEventListener('resize', onResize);

    let rafId = 0;
    let last = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;

      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < shards.length; i++) {
        const s = shards[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.rot += s.vrot * dt;
        if (s.y > height + 16) {
          s.y = -12;
          s.x = Math.random() * width;
        }
        if (s.x < -16) s.x = width + 12;
        if (s.x > width + 16) s.x = -12;

        ctx.save();
        ctx.globalAlpha = s.alpha;
        ctx.translate(s.x, s.y);
        ctx.rotate(s.rot);
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.moveTo(0, -s.size);
        ctx.lineTo(s.size * 0.85, s.size * 0.65);
        ctx.lineTo(-s.size * 0.85, s.size * 0.42);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
    };
  }, [p1?.primaryColor, p2?.primaryColor, p3?.primaryColor]);

  // Display order on dock: P2 (left), P1 (center featured), P3 (right)
  const orderedCards = [p2, p1, p3].filter((item): item is PodiumVisualEntry => item !== null);

  return (
    <div className="fixed inset-0 z-40 h-[100dvh] flex items-center justify-center bg-[#070d1a]/93 p-1.5 sm:p-3 overflow-hidden select-none">
      {/* Lightweight Low-Poly Confetti around the ceremony frame */}
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute inset-0 w-full h-full"
        aria-hidden="true"
      />

      {/* Compact No-Scroll Ceremony Card */}
      <div className="relative z-10 w-full max-w-[1040px] h-full max-h-[540px] flex flex-col bg-[#111827]/96 border border-white/18 rounded-2xl overflow-hidden shadow-[0_24px_64px_rgba(0,0,0,0.72)]">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-3 py-1.5 sm:px-5 sm:py-2.5 bg-gradient-to-r from-[#131a29] via-[#1c263b] to-[#131a29] border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-amber-500/18 border border-amber-400/55 flex items-center justify-center shrink-0 shadow-[0_0_16px_rgba(245,158,11,0.22)]">
              <Trophy className="w-4 h-4 sm:w-5 sm:h-5 text-amber-300" />
            </div>
            <div className="min-w-0 leading-tight">
              <h2 className="font-display text-sm sm:text-[21px] font-black italic tracking-wider text-white truncate">
                {t.podiumTitle}
              </h2>
              <div className="flex items-center gap-1.5 text-[10px] sm:text-xs text-white/80 truncate mt-0.5">
                <CountryFlag code={circuitCountryCode} size="xs" />
                <span className="truncate font-bold tracking-[0.14em] uppercase">
                  {circuitName}
                </span>
              </div>
            </div>
          </div>

          {playerRow && (
            <div
              className={`flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-lg border font-display text-[10.5px] sm:text-xs font-bold tabular-nums shrink-0 ${
                playerRow.position === 1
                  ? 'bg-amber-400/20 border-amber-300/65 text-amber-200'
                  : playerRow.position <= 3
                    ? 'bg-emerald-500/18 border-emerald-400/55 text-emerald-200'
                    : 'bg-white/6 border-white/18 text-white/92'
              }`}
            >
              <span className="text-[9px] sm:text-[10.5px] uppercase tracking-wider opacity-75">
                {t.podiumYourResult}
              </span>
              <span className="text-xs sm:text-sm font-black italic">P{playerRow.position}</span>
            </div>
          )}
        </div>

        {/* Sunset Arena Podium Stage (Fluid height — guarantees zero scroll) */}
        <div className="flex-1 min-h-0 px-2 pt-2 pb-1 sm:px-4 sm:pt-3 sm:pb-2 flex flex-col overflow-hidden">
          <div className="relative flex-1 min-h-0 w-full rounded-xl overflow-hidden border border-white/14 bg-[#182442] shadow-inner">
            <svg
              viewBox="0 -10 960 315"
              className="w-full h-full block"
              preserveAspectRatio="xMidYMid slice"
              role="img"
              aria-label={t.podiumTitle}
            >
              <defs>
                <linearGradient id="podiumSunsetSky" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#121e3a" />
                  <stop offset="30%" stopColor="#27345b" />
                  <stop offset="56%" stopColor="#654b6e" />
                  <stop offset="76%" stopColor="#c7765a" />
                  <stop offset="100%" stopColor="#eab07a" />
                </linearGradient>
                <radialGradient id="sunsetHorizonGlow" cx="50%" cy="62%" r="45%">
                  <stop offset="0%" stopColor="#fde68a" stopOpacity="0.48" />
                  <stop offset="55%" stopColor="#f97316" stopOpacity="0.18" />
                  <stop offset="100%" stopColor="#f97316" stopOpacity="0" />
                </radialGradient>
                <linearGradient id="beamCenterGold" x1="0.5" y1="0" x2="0.5" y2="1">
                  <stop offset="0%" stopColor="#fef08a" stopOpacity="0.58" />
                  <stop offset="48%" stopColor="#fbbf24" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
                </linearGradient>
                <linearGradient id="beamSideCool" x1="0.5" y1="0" x2="0.5" y2="1">
                  <stop offset="0%" stopColor="#e0f2fe" stopOpacity="0.44" />
                  <stop offset="55%" stopColor="#bae6fd" stopOpacity="0.14" />
                  <stop offset="100%" stopColor="#93c5fd" stopOpacity="0" />
                </linearGradient>
                <linearGradient id="beamSideWarm" x1="0.5" y1="0" x2="0.5" y2="1">
                  <stop offset="0%" stopColor="#fef3c7" stopOpacity="0.46" />
                  <stop offset="55%" stopColor="#fdba74" stopOpacity="0.14" />
                  <stop offset="100%" stopColor="#fb923c" stopOpacity="0" />
                </linearGradient>
                <radialGradient id="sparkCoreGlow" cx="50%" cy="80%" r="55%">
                  <stop offset="0%" stopColor="#fef9c3" stopOpacity="0.72" />
                  <stop offset="45%" stopColor="#fbbf24" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
                </radialGradient>
                <radialGradient id="p1FloorGlow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#f97316" stopOpacity="0.55" />
                  <stop offset="100%" stopColor="#f97316" stopOpacity="0" />
                </radialGradient>
                <linearGradient id="stageDeckGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#334155" />
                  <stop offset="40%" stopColor="#1e293b" />
                  <stop offset="100%" stopColor="#0f172a" />
                </linearGradient>
              </defs>

              {/* Wide Sky Backdrop (extended horizontally for ultra-wide landscape phones) */}
              <rect x="-180" y="-40" width="1320" height="380" fill="url(#podiumSunsetSky)" />
              <ellipse cx="480" cy="186" rx="460" ry="120" fill="url(#sunsetHorizonGlow)" />

              {/* Layered Alpine Mountain Silhouettes */}
              <polygon
                points="-180,205 15,152 175,180 340,126 490,172 645,120 825,168 985,134 1140,192 1140,260 -180,260"
                fill="#353f63"
                opacity="0.78"
              />
              <polygon
                points="-180,220 95,174 265,196 420,164 560,188 730,154 900,184 1140,168 1140,265 -180,265"
                fill="#293251"
                opacity="0.9"
              />

              {/* Background Circuit Asphalt Straight receding to sunset */}
              <polygon points="-180,228 1140,228 1140,340 -180,340" fill="#172133" />
              <polygon points="365,204 595,204 715,290 245,290" fill="#2c3547" />
              <polygon points="365,204 595,204 585,208 375,208" fill="#64748b" opacity="0.45" />
              {/* Center track lane accent */}
              <line x1="480" y1="205" x2="480" y2="265" stroke="rgba(255,255,255,0.22)" strokeWidth="2" strokeDasharray="8 8" />

              {/* Left & Right Grandstands + Spectators */}
              <g>
                {/* Left grandstand canopy & tiers */}
                <polygon points="-60,118 192,138 192,188 -60,198" fill="#1a2235" opacity="0.92" />
                <polygon points="-70,112 200,134 196,141 -68,120" fill="#475569" />
                <CrowdCluster startX={18} y={160} count={18} stepX={9.2} slopeY={0.45} />
                {/* Right grandstand canopy & tiers */}
                <polygon points="768,138 1020,118 1020,198 768,188" fill="#1a2235" opacity="0.92" />
                <polygon points="760,134 1030,112 1028,120 764,141" fill="#475569" />
                <CrowdCluster startX={778} y={168} count={18} stepX={9.2} slopeY={-0.45} />
              </g>

              {/* Left & Right Red/White/Blue Trackside Barriers */}
              <g opacity="0.92">
                {Array.from({ length: 12 }, (_, i) => (
                  <polygon
                    key={`lb-${i}`}
                    points={`${-60 + i * 28},${222 - i * 2} ${-32 + i * 28},${220 - i * 2} ${-32 + i * 28},${234 - i * 2} ${-60 + i * 28},${236 - i * 2}`}
                    fill={i % 3 === 0 ? '#dc2626' : i % 3 === 1 ? '#e2e8f0' : '#1d4ed8'}
                  />
                ))}
                {Array.from({ length: 12 }, (_, i) => (
                  <polygon
                    key={`rb-${i}`}
                    points={`${690 + i * 28},${198 + i * 2} ${718 + i * 28},${200 + i * 2} ${718 + i * 28},${214 + i * 2} ${690 + i * 28},${212 + i * 2}`}
                    fill={i % 3 === 0 ? '#dc2626' : i % 3 === 1 ? '#e2e8f0' : '#1d4ed8'}
                  />
                ))}
              </g>

              {/* Catch Fence Posts & Horizontal Wire */}
              <g stroke="#64748b" strokeWidth="1" opacity="0.45">
                <line x1="-80" y1="184" x2="1040" y2="184" />
                <line x1="-80" y1="194" x2="1040" y2="194" />
                {Array.from({ length: 34 }, (_, i) => (
                  <line key={`fp-${i}`} x1={-60 + i * 32} y1="176" x2={-60 + i * 32} y2="210" />
                ))}
              </g>

              {/* Mini Trackside Broadcast Screen behind P2 */}
              <g>
                <rect x="214" y="132" width="76" height="44" rx="2" fill="#0f172a" stroke="#475569" strokeWidth="2" />
                <rect x="218" y="136" width="68" height="36" fill="#2c3a5e" />
                <polygon points="218,162 286,154 286,172 218,172" fill="#c7765a" opacity="0.5" />
                <polygon points="218,165 286,160 286,172 218,172" fill="#334155" />
                <rect x="228" y="160" width="18" height="5" rx="1" fill="#ef4444" />
                <rect x="252" y="158" width="14" height="4" rx="1" fill="#f8fafc" />
              </g>

              {/* Large Side LED Screens: Checkered Pattern + "FORMULA GP" */}
              <g>
                {/* Left Screen */}
                <g transform="translate(52, 96)">
                  <polygon points="0,0 134,14 134,62 0,54" fill="#0b1220" stroke="#475569" strokeWidth="2.5" />
                  <polygon points="3,3 131,16.5 131,59 3,51.5" fill="#18233a" />
                  <CheckeredStrip x={5} y={5} cols={4} rows={5} cellW={7} cellH={8.8} skewDeg={4.5} />
                  <CheckeredStrip x={102} y={13} cols={4} rows={5} cellW={6.8} cellH={8.3} skewDeg={4.5} />
                  <text
                    x="0"
                    y="4"
                    textAnchor="middle"
                    fill="#f8fafc"
                    fontSize="12"
                    fontWeight="900"
                    fontStyle="italic"
                    letterSpacing="0.8"
                    fontFamily="system-ui, sans-serif"
                    transform="translate(67, 34) skewY(5)"
                  >
                    FORMULA GP
                  </text>
                </g>

                {/* Right Screen */}
                <g transform="translate(774, 96)">
                  <polygon points="0,14 134,0 134,54 0,62" fill="#0b1220" stroke="#475569" strokeWidth="2.5" />
                  <polygon points="3,16.5 131,3 131,51.5 3,59" fill="#18233a" />
                  <CheckeredStrip x={5} y={15} cols={4} rows={5} cellW={6.8} cellH={8.3} skewDeg={-4.5} />
                  <CheckeredStrip x={101} y={5} cols={4} rows={5} cellW={7} cellH={8.8} skewDeg={-4.5} />
                  <text
                    x="0"
                    y="4"
                    textAnchor="middle"
                    fill="#f8fafc"
                    fontSize="12"
                    fontWeight="900"
                    fontStyle="italic"
                    letterSpacing="0.8"
                    fontFamily="system-ui, sans-serif"
                    transform="translate(67, 34) skewY(-5)"
                  >
                    FORMULA GP
                  </text>
                </g>
              </g>

              {/* Volumetric Warm & Cool Overhead Spotlight Cones */}
              <polygon points="292,38 190,226 356,226" fill="url(#beamSideCool)" />
              <polygon points="480,28 362,196 598,196" fill="url(#beamCenterGold)" />
              <polygon points="376,36 420,185 526,185" fill="url(#beamCenterGold)" opacity="0.45" />
              <polygon points="584,36 434,185 540,185" fill="url(#beamCenterGold)" opacity="0.45" />
              <polygon points="668,38 604,226 770,226" fill="url(#beamSideWarm)" />

              {/* Metallic Overhead Stage Truss & Vertical Towers */}
              <g stroke="#64748b" strokeWidth="2" fill="none" opacity="0.82">
                {/* Horizontal chords */}
                <line x1="120" y1="12" x2="840" y2="12" strokeWidth="2.8" />
                <line x1="120" y1="28" x2="840" y2="28" strokeWidth="2.8" />
                {/* Cross bracing along top beam */}
                {Array.from({ length: 24 }, (_, i) => {
                  const x0 = 120 + i * 30;
                  return (
                    <g key={`tr-${i}`}>
                      <line x1={x0} y1="12" x2={x0} y2="28" strokeWidth="1.2" />
                      <line
                        x1={x0}
                        y1={i % 2 === 0 ? 12 : 28}
                        x2={x0 + 30}
                        y2={i % 2 === 0 ? 28 : 12}
                        strokeWidth="1.2"
                      />
                    </g>
                  );
                })}
                {/* Left & Right Vertical Truss Pillars */}
                <line x1="130" y1="12" x2="130" y2="246" strokeWidth="2.6" />
                <line x1="146" y1="12" x2="146" y2="246" strokeWidth="2.2" />
                <line x1="814" y1="12" x2="814" y2="246" strokeWidth="2.2" />
                <line x1="830" y1="12" x2="830" y2="246" strokeWidth="2.6" />
                {Array.from({ length: 10 }, (_, i) => {
                  const y0 = 28 + i * 21;
                  return (
                    <g key={`tp-${i}`} strokeWidth="1">
                      <line x1="130" y1={y0} x2="146" y2={y0 + 21} />
                      <line x1="814" y1={y0} x2="830" y2={y0 + 21} />
                    </g>
                  );
                })}
              </g>

              {/* 4 Black Spotlight Cans + Glowing Warm Lenses */}
              {[
                { x: 292, rot: 14, color: '#e0f2fe' },
                { x: 376, rot: 20, color: '#fef08a' },
                { x: 584, rot: -20, color: '#fef08a' },
                { x: 668, rot: -14, color: '#fde68a' },
              ].map((lamp, idx) => (
                <g key={idx} transform={`translate(${lamp.x}, 32) rotate(${lamp.rot})`}>
                  <rect x="-8" y="-3" width="16" height="14" rx="2.5" fill="#0f172a" stroke="#475569" strokeWidth="1.2" />
                  <ellipse cx="0" cy="11" rx="7" ry="3.2" fill={lamp.color} />
                </g>
              ))}

              {/* Circular Dark Podium Arena Deck */}
              <g>
                <ellipse cx="480" cy="272" rx="348" ry="44" fill="#090e1a" />
                <ellipse
                  cx="480"
                  cy="266"
                  rx="340"
                  ry="40"
                  fill="url(#stageDeckGrad)"
                  stroke="#64748b"
                  strokeWidth="1.8"
                  strokeOpacity="0.65"
                />
                <ellipse cx="480" cy="264" rx="135" ry="22" fill="url(#p1FloorGlow)" />
              </g>

              {/* Pyrotechnic Spark Fountains flanking the podium */}
              <SparkFountain x={182} baseY={236} scale={1.08} delayMs={0} />
              <SparkFountain x={364} baseY={228} scale={0.9} delayMs={180} />
              <SparkFountain x={596} baseY={228} scale={0.9} delayMs={320} />
              <SparkFountain x={778} baseY={236} scale={1.08} delayMs={110} />

              {/* 2ND PLACE STEP (LEFT — CHAMFERED DARK METAL + SILVER TRIM + TEAM STRIPE) */}
              <g>
                <polygon points="200,194 356,194 342,182 214,182" fill="#475569" />
                <polygon points="200,194 356,194 342,182 214,182" fill="none" stroke="#e2e8f0" strokeWidth="1.6" strokeOpacity="0.85" />
                {/* Faceted chamfered front wall */}
                <polygon points="200,194 222,199 222,256 200,250" fill="#172133" />
                <polygon points="222,199 334,199 334,256 222,256" fill="#233047" />
                <polygon points="334,199 356,194 356,250 334,256" fill="#141c2c" />
                {/* Dynamic P2 team accent stripe on left front */}
                <polygon
                  points="226,199 235,199 235,256 226,256"
                  fill={p2?.primaryColor || '#e11d48'}
                />
                {/* Bottom & top silver rim glow */}
                <polyline points="200,250 222,256 334,256 356,250" fill="none" stroke="#cbd5e1" strokeWidth="2.2" strokeOpacity="0.85" />
                <polyline points="200,194 222,199 334,199 356,194" fill="none" stroke="#f8fafc" strokeWidth="2.2" strokeOpacity="0.9" />
                <text
                  x="278"
                  y="241"
                  textAnchor="middle"
                  fill="#e2e8f0"
                  fontSize="36"
                  fontWeight="900"
                  fontStyle="italic"
                  fontFamily="system-ui, sans-serif"
                >
                  2
                </text>
              </g>

              {/* 3RD PLACE STEP (RIGHT — CHAMFERED DARK METAL + BRONZE TRIM + TEAM STRIPE) */}
              <g>
                <polygon points="604,209 760,209 746,197 618,197" fill="#475569" />
                <polygon points="604,209 760,209 746,197 618,197" fill="none" stroke="#fbbf24" strokeWidth="1.5" strokeOpacity="0.72" />
                {/* Faceted chamfered front wall */}
                <polygon points="604,209 626,214 626,258 604,252" fill="#172133" />
                <polygon points="626,214 738,214 738,258 626,258" fill="#233047" />
                <polygon points="738,214 760,209 760,252 738,258" fill="#141c2c" />
                {/* Dynamic P3 team accent stripe on right front */}
                <polygon
                  points="725,214 734,214 734,258 725,258"
                  fill={p3?.primaryColor || '#2563eb'}
                />
                {/* Bottom & top bronze rim glow */}
                <polyline points="604,252 626,258 738,258 760,252" fill="none" stroke="#d97706" strokeWidth="2.2" strokeOpacity="0.88" />
                <polyline points="604,209 626,214 738,214 760,209" fill="none" stroke="#f59e0b" strokeWidth="2.2" strokeOpacity="0.9" />
                <text
                  x="682"
                  y="249"
                  textAnchor="middle"
                  fill="#fbbf24"
                  fontSize="31"
                  fontWeight="900"
                  fontStyle="italic"
                  fontFamily="system-ui, sans-serif"
                >
                  3
                </text>
              </g>

              {/* 1ST PLACE STEP (CENTER TALLEST — GLOWING ORANGE/GOLD BORDERS + TEAM BANDS) */}
              <g>
                <polygon points="382,148 578,148 560,134 400,134" fill="#64748b" />
                <polygon points="382,148 578,148 560,134 400,134" fill="none" stroke="#fde047" strokeWidth="1.8" strokeOpacity="0.9" />
                {/* Chamfered front facets */}
                <polygon points="382,148 408,155 408,266 382,257" fill="#182236" />
                <polygon points="408,155 552,155 552,266 408,266" fill="#25334a" />
                <polygon points="552,155 578,148 578,257 552,266" fill="#131c2e" />
                {/* Dual dynamic P1 team vertical bands */}
                <polygon
                  points="413,155 424,155 424,266 413,266"
                  fill={p1?.primaryColor || '#f97316'}
                />
                <polygon
                  points="536,155 547,155 547,266 536,266"
                  fill={p1?.primaryColor || '#f97316'}
                />
                {/* Luminous amber/gold top and bottom edges */}
                <polyline points="382,257 408,266 552,266 578,257" fill="none" stroke="#fb923c" strokeWidth="3.2" />
                <polyline points="382,257 408,266 552,266 578,257" fill="none" stroke="#fef08a" strokeWidth="1.2" />
                <polyline points="382,148 408,155 552,155 578,148" fill="none" stroke="#fbbf24" strokeWidth="3" />
                <polyline points="382,148 408,155 552,155 578,148" fill="none" stroke="#fef9c3" strokeWidth="1.2" />
                <text
                  x="480"
                  y="233"
                  textAnchor="middle"
                  fill="#fde047"
                  fontSize="58"
                  fontWeight="900"
                  fontStyle="italic"
                  fontFamily="system-ui, sans-serif"
                >
                  1
                </text>
              </g>

              {/* LOW-POLY CELEBRATING DRIVERS */}
              {p2 && (
                <LowPolyDriverFigure
                  x={278}
                  feetY={191}
                  scale={1.0}
                  primaryColor={p2.primaryColor}
                  secondaryColor={p2.secondaryColor}
                  helmetColor={p2.helmetColor}
                  pose="leftCelebrate"
                  isPlayer={p2.entry.isPlayer}
                />
              )}
              {p3 && (
                <LowPolyDriverFigure
                  x={682}
                  feetY={206}
                  scale={0.96}
                  primaryColor={p3.primaryColor}
                  secondaryColor={p3.secondaryColor}
                  helmetColor={p3.helmetColor}
                  pose="rightCelebrate"
                  isPlayer={p3.entry.isPlayer}
                />
              )}
              {p1 && (
                <LowPolyDriverFigure
                  x={480}
                  feetY={144}
                  scale={1.04}
                  primaryColor={p1.primaryColor}
                  secondaryColor={p1.secondaryColor}
                  helmetColor={p1.helmetColor}
                  pose="winner"
                  isPlayer={p1.entry.isPlayer}
                />
              )}

              {/* Crisp foreground confetti triangles inside stage */}
              <polygon points="88,214 96,218 90,224" fill="#ef4444" opacity="0.9" />
              <polygon points="222,94 230,90 228,99" fill="#38bdf8" opacity="0.88" />
              <polygon points="418,86 426,90 421,96" fill="#facc15" opacity="0.92" />
              <polygon points="552,102 560,98 558,107" fill="#fb923c" opacity="0.9" />
              <polygon points="732,126 740,122 738,131" fill="#facc15" opacity="0.88" />
              <polygon points="846,204 854,209 847,214" fill="#38bdf8" opacity="0.85" />
            </svg>
          </div>
        </div>

        {/* Compact Horizontal Bottom Dock: P2 | P1 (Winner) | P3 | VER RESULTADOS → */}
        <div className="px-2 pb-2 pt-2.5 sm:px-4 sm:pb-3 sm:pt-3 shrink-0 bg-[#0e1524]/95 border-t border-white/8">
          <div className="flex items-stretch gap-1.5 sm:gap-2.5">
            {/* Driver Cards */}
            <div className="flex-1 min-w-0 grid grid-cols-3 gap-1.5 sm:gap-2.5 items-stretch">
              {orderedCards.map(({ rank, entry, primaryColor, driverNumber }) => {
                const isWinner = rank === 1;
                const cardStyle = isWinner
                  ? 'border-amber-400/90 bg-gradient-to-b from-[#2f2516] via-[#1c2231] to-[#161e2e] shadow-[0_0_20px_rgba(251,191,36,0.28)]'
                  : rank === 2
                    ? 'border-slate-300/35 bg-[#172030]'
                    : 'border-amber-600/45 bg-[#181f2e]';

                const badgeStyle = isWinner
                  ? 'bg-amber-400/20 border-amber-300/70 text-amber-200'
                  : rank === 2
                    ? 'bg-slate-400/18 border-slate-300/35 text-slate-200'
                    : 'bg-amber-600/20 border-amber-500/45 text-amber-300';

                return (
                  <div
                    key={entry.id}
                    className={`relative rounded-xl border px-1.5 py-1.5 sm:px-2.5 sm:py-2 flex items-center gap-1.5 sm:gap-2.5 min-w-0 ${cardStyle} ${
                      entry.isPlayer && !isWinner ? 'ring-1 ring-amber-300/65' : ''
                    }`}
                  >
                    {/* Floating "GANADOR" tab centered above P1 */}
                    {isWinner && (
                      <span className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-md bg-gradient-to-r from-[#f59e0b] via-[#fbbf24] to-[#f59e0b] text-slate-950 font-display text-[8px] sm:text-[9.5px] font-black tracking-widest uppercase leading-none shadow-[0_2px_8px_rgba(251,191,36,0.45)] whitespace-nowrap">
                        {t.podiumWinnerLabel}
                      </span>
                    )}

                    {/* Left Rank Box */}
                    <div
                      className={`w-7 h-7 sm:w-9 sm:h-9 rounded-lg border flex items-center justify-center font-display text-[11px] sm:text-sm font-black italic shrink-0 ${badgeStyle}`}
                    >
                      P{rank}
                    </div>

                    {/* Driver Details (2 crisp rows matching mockup) */}
                    <div className="flex-1 min-w-0 flex flex-col justify-center gap-0.5">
                      {/* Row 1: Flag + Full Name + #Number */}
                      <div className="flex items-center justify-between gap-1 min-w-0">
                        <div className="flex items-center gap-1 sm:gap-1.5 min-w-0">
                          <CountryFlag code={entry.flagCode} size="xs" />
                          <span className="font-display text-[10.5px] sm:text-[13px] font-extrabold text-white truncate leading-tight">
                            {entry.name}
                          </span>
                          {entry.isPlayer && (
                            <span className="hidden min-[540px]:inline px-1 py-px rounded bg-white text-slate-950 font-display text-[7.5px] font-black uppercase leading-none shrink-0">
                              {t.youLabel}
                            </span>
                          )}
                        </div>
                        {driverNumber !== null && (
                          <span className="font-display text-[9px] sm:text-[11px] font-bold text-white/55 tabular-nums shrink-0 leading-tight">
                            #{driverNumber}
                          </span>
                        )}
                      </div>

                      {/* Row 2: Team color dot + Team Name + Finish Time / Gap */}
                      <div className="flex items-center justify-between gap-1 min-w-0">
                        <div className="flex items-center gap-1 min-w-0">
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: primaryColor }}
                          />
                          <span className="text-[9px] sm:text-[11px] font-semibold text-white/75 truncate leading-tight">
                            {entry.teamName}
                          </span>
                        </div>
                        <span className="font-display text-[9.5px] sm:text-xs font-extrabold tabular-nums text-emerald-400 shrink-0 leading-tight">
                          {isWinner
                            ? formatLapTime(entry.finishTimeMs)
                            : `+${entry.gapSeconds.toFixed(2)}s`}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Bottom-Right Instant CTA: VER RESULTADOS → */}
            <button
              type="button"
              onPointerDown={handleContinueInstant}
              onClick={handleContinueInstant}
              className="touch-manipulation shrink-0 flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-6 rounded-xl bg-gradient-to-r from-[#ff5500] to-[#ff7200] hover:brightness-110 active:scale-[0.98] font-display text-[11px] sm:text-sm font-black italic tracking-wider uppercase text-white shadow-[0_6px_22px_rgba(255,90,0,0.4)] cursor-pointer whitespace-nowrap"
            >
              <span>{t.podiumContinueBtn}</span>
              <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
