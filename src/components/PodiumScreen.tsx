import { ArrowRight, Trophy } from 'lucide-react';
import { useEffect, useMemo, useRef } from 'react';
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
  primaryColor,
  secondaryColor,
  helmetColor,
  pose,
  isPlayer,
}: {
  x: number;
  feetY: number;
  primaryColor: string;
  secondaryColor: string;
  helmetColor: string;
  pose: 'winner' | 'leftCelebrate' | 'rightCelebrate';
  isPlayer: boolean;
}) {
  return (
    <g transform={`translate(${x}, ${feetY})`}>
      {/* Subtle spotlight ring if player */}
      {isPlayer && (
        <ellipse
          cx="0"
          cy="1"
          rx="26"
          ry="5.5"
          fill="rgba(250, 204, 21, 0.24)"
          stroke="rgba(250, 204, 21, 0.72)"
          strokeWidth="1.2"
        />
      )}

      {/* Drop shadow on step */}
      <ellipse cx="0" cy="0" rx="18" ry="3.8" fill="rgba(0,0,0,0.42)" />

      {/* Racing Boots */}
      <polygon points="-11,0 -3,0 -4,-6 -10,-6" fill="#0f172a" />
      <polygon points="3,0 11,0 10,-6 4,-6" fill="#0f172a" />

      {/* Legs (faceted left/right shading) */}
      <polygon points="-10,-6 -2,-6 -1,-26 -11,-26" fill={primaryColor} />
      <polygon points="-6,-6 -2,-6 -1,-26 -5,-26" fill="rgba(0,0,0,0.18)" />
      <polygon points="2,-6 10,-6 11,-26 1,-26" fill={primaryColor} />
      <polygon points="6,-6 10,-6 11,-26 7,-26" fill="rgba(0,0,0,0.22)" />

      {/* Belt & Torso (low-poly racing suit) */}
      <polygon points="-14,-25 14,-25 17,-54 -17,-54" fill={primaryColor} />
      {/* Side shading facet */}
      <polygon points="4,-25 14,-25 17,-54 6,-54" fill="rgba(0,0,0,0.2)" />
      {/* Secondary team chevron / stripe */}
      <polygon points="-11,-49 11,-49 7,-34 -7,-34" fill={secondaryColor} opacity="0.92" />
      <polygon points="-13,-28 13,-28 12,-24 -12,-24" fill="#0f172a" opacity="0.82" />
      {/* Collar */}
      <polygon points="-7,-54 7,-54 5,-58 -5,-58" fill="#1e293b" />

      {/* Arms by pose */}
      {pose === 'winner' && (
        <>
          {/* Both arms raised holding trophy */}
          <polygon points="-17,-53 -12,-46 -21,-67 -26,-64" fill={primaryColor} />
          <polygon points="17,-53 12,-46 21,-67 26,-64" fill={primaryColor} />
          <polygon points="-25,-66 -20,-68 -16,-75 -21,-74" fill="#0f172a" />
          <polygon points="25,-66 20,-68 16,-75 21,-74" fill="#0f172a" />

          {/* Faceted Low-Poly Gold Trophy */}
          <g transform="translate(0, -82)">
            {/* Base */}
            <polygon points="-8,14 8,14 6,9 -6,9" fill="#92400e" />
            <polygon points="-4,9 4,9 2,3 -2,3" fill="#f59e0b" />
            {/* Handles */}
            <polygon points="-10,-12 -16,-9 -14,-1 -7,-2" fill="none" stroke="#facc15" strokeWidth="2.2" />
            <polygon points="10,-12 16,-9 14,-1 7,-2" fill="none" stroke="#facc15" strokeWidth="2.2" />
            {/* Faceted Cup */}
            <polygon points="-12,-14 12,-14 7,3 -7,3" fill="#facc15" />
            <polygon points="0,-14 12,-14 7,3 0,3" fill="#eab308" />
            <polygon points="-12,-14 -3,-14 -4,3 -7,3" fill="#fef08a" opacity="0.65" />
            <polygon points="-13,-16 13,-16 11,-13 -11,-13" fill="#fef08a" />
          </g>
        </>
      )}

      {pose === 'leftCelebrate' && (
        <>
          {/* Left arm raised, right arm angled cleanly */}
          <polygon points="-17,-53 -11,-46 -22,-69 -28,-66" fill={primaryColor} />
          <polygon points="-27,-67 -21,-70 -22,-75 -28,-73" fill="#0f172a" />
          <polygon points="17,-53 12,-45 16,-29 22,-31" fill={primaryColor} />
          <polygon points="16,-29 22,-31 21,-26 16,-25" fill="#0f172a" />
        </>
      )}

      {pose === 'rightCelebrate' && (
        <>
          {/* Right arm raised, left arm angled cleanly */}
          <polygon points="17,-53 11,-46 22,-69 28,-66" fill={primaryColor} />
          <polygon points="27,-67 21,-70 22,-75 28,-73" fill="#0f172a" />
          <polygon points="-17,-53 -12,-45 -16,-29 -22,-31" fill={primaryColor} />
          <polygon points="-16,-29 -22,-31 -21,-26 -16,-25" fill="#0f172a" />
        </>
      )}

      {/* Redesigned Low-Poly F1 Helmet (matches garage/race silhouette) */}
      <g transform="translate(0, -69)">
        <polygon points="-11,7 -12,-4 -7,-12 7,-12 12,-4 11,7 6,10 -6,10" fill={helmetColor} />
        <polygon points="0,-12 7,-12 12,-4 11,7 6,10 0,10" fill="rgba(0,0,0,0.16)" />
        <polygon points="-7,-12 0,-12 -2,-7 -9,-5" fill="rgba(255,255,255,0.22)" />
        {/* Wrap-around dark visor */}
        <polygon points="-10.5,-3 -6,-5.2 6,-5.2 10.5,-3 9.5,2.6 5.5,3.8 -5.5,3.8 -9.5,2.6" fill="#070b14" />
        <polygon points="-6.5,-3.8 1,-4.2 -1,-1.5 -7.5,-1.2" fill="rgba(56,189,248,0.34)" />
      </g>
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
        helmetColor: matched?.driver?.helmetColor || team?.primaryColor || entry.teamColor || '#ffffff',
        driverNumber: matched?.driver?.number ?? null,
      };
    });
  }, [standings, driverMetaById, teams]);

  const p1 = topThree[0] || null;
  const p2 = topThree[1] || null;
  const p3 = topThree[2] || null;
  const playerRow = standings.find((r) => r.isPlayer) || null;

  // Lightweight low-poly triangle confetti on Canvas (capped at 32 pieces, zero DOM churn)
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

    const shards: Shard[] = Array.from({ length: 32 }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 26,
      vy: 28 + Math.random() * 44,
      size: 5 + Math.random() * 6,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 3.2,
      color: palette[i % palette.length],
      alpha: 0.45 + Math.random() * 0.38,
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
        ctx.lineTo(s.size * 0.85, s.size * 0.7);
        ctx.lineTo(-s.size * 0.85, s.size * 0.45);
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

  // Display order on stepped podium: 2nd (left), 1st (center), 3rd (right)
  const orderedCards = [p2, p1, p3].filter((item): item is PodiumVisualEntry => item !== null);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/90 backdrop-blur-sm p-2 sm:p-4 select-none">
      {/* Lightweight Low-Poly Triangle Confetti */}
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute inset-0 w-full h-full"
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-3xl max-h-full flex flex-col bg-[#101420]/95 border border-white/15 rounded-2xl overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-3 py-2 sm:px-5 sm:py-3 bg-gradient-to-r from-[#161c2c] via-[#1b2236] to-[#161c2c] border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-amber-500/20 border border-amber-400/45 flex items-center justify-center shrink-0">
              <Trophy className="w-4 h-4 sm:w-5 sm:h-5 text-amber-300" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-sm sm:text-lg font-black italic tracking-wider text-white truncate">
                {t.podiumTitle}
              </h2>
              <div className="flex items-center gap-1.5 text-[10px] sm:text-xs text-white/70 truncate">
                <CountryFlag code={circuitCountryCode} size="xs" />
                <span className="truncate font-semibold">{circuitName}</span>
              </div>
            </div>
          </div>

          {playerRow && (
            <div
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-display text-[11px] sm:text-xs font-bold tabular-nums shrink-0 ${
                playerRow.position === 1
                  ? 'bg-amber-400/20 border-amber-300/60 text-amber-200'
                  : playerRow.position <= 3
                    ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                    : 'bg-white/8 border-white/15 text-white/90'
              }`}
            >
              <span className="text-[9px] sm:text-[10px] uppercase tracking-wider opacity-75">
                {t.podiumYourResult}
              </span>
              <span className="text-xs sm:text-sm font-black italic">P{playerRow.position}</span>
            </div>
          )}
        </div>

        {/* Low-Poly Stepped Podium Stage + Top 3 Driver Cards */}
        <div className="flex-1 min-h-0 flex flex-col justify-between p-2.5 sm:p-4 gap-2 sm:gap-3 overflow-y-auto modal-scroll">
          {/* Low-Poly 3D-Faceted Podium SVG */}
          <div className="relative w-full rounded-xl overflow-hidden bg-gradient-to-b from-[#0b101d] via-[#131c31] to-[#1a2236] border border-white/10 shrink-0">
            <svg
              viewBox="0 0 660 232"
              className="w-full h-[145px] min-[520px]:h-[170px] sm:h-[215px] block"
              preserveAspectRatio="xMidYMid meet"
              role="img"
              aria-label={t.podiumTitle}
            >
              <defs>
                <linearGradient id="podiumSkyGlow" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#1e293b" stopOpacity="0.15" />
                  <stop offset="100%" stopColor="#0f172a" stopOpacity="0.9" />
                </linearGradient>
                <linearGradient id="rayCenter" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#facc15" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="#facc15" stopOpacity="0" />
                </linearGradient>
              </defs>

              {/* Faceted Arena Backdrop & Spotlights */}
              <polygon points="0,0 660,0 660,232 0,232" fill="url(#podiumSkyGlow)" />
              <polygon points="330,0 165,205 275,205" fill="url(#rayCenter)" />
              <polygon points="330,0 385,205 495,205" fill="url(#rayCenter)" />
              <polygon points="145,0 65,205 225,205" fill="rgba(56,189,248,0.06)" />
              <polygon points="515,0 435,205 595,205" fill="rgba(239,68,68,0.06)" />

              {/* Low-Poly Horizon Floor & Checkered Track Strip */}
              <polygon points="0,192 660,192 660,232 0,232" fill="#171e2e" />
              <polygon points="0,192 660,192 640,200 20,200" fill="#253047" />
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((idx) => (
                <polygon
                  key={idx}
                  points={`${70 + idx * 44},200 ${92 + idx * 44},200 ${88 + idx * 44},208 ${66 + idx * 44},208`}
                  fill={idx % 2 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.55)'}
                />
              ))}

              {/* 2ND PLACE STEP (LEFT) */}
              <g>
                {/* Top surface */}
                <polygon points="90,148 214,148 206,136 98,136" fill="#475569" />
                {/* Front main face */}
                <polygon points="90,148 214,148 214,202 90,202" fill="#1e293b" />
                {/* Faceted right bevel shade */}
                <polygon points="184,148 214,148 214,202 184,202" fill="rgba(0,0,0,0.22)" />
                {/* Silver top trim */}
                <polygon points="90,148 214,148 214,153 90,153" fill="#cbd5e1" />
                {/* Team accent stripe */}
                <polygon
                  points="98,153 106,153 106,202 98,202"
                  fill={p2?.primaryColor || '#38bdf8'}
                />
                <text
                  x="152"
                  y="188"
                  textAnchor="middle"
                  fill="#e2e8f0"
                  fontSize="30"
                  fontWeight="900"
                  fontStyle="italic"
                  fontFamily="system-ui, sans-serif"
                >
                  2
                </text>
              </g>

              {/* 3RD PLACE STEP (RIGHT) */}
              <g>
                {/* Top surface */}
                <polygon points="446,162 570,162 562,150 454,150" fill="#475569" />
                {/* Front main face */}
                <polygon points="446,162 570,162 570,202 446,202" fill="#1e293b" />
                {/* Faceted right bevel shade */}
                <polygon points="540,162 570,162 570,202 540,202" fill="rgba(0,0,0,0.24)" />
                {/* Bronze top trim */}
                <polygon points="446,162 570,162 570,167 446,167" fill="#d97706" />
                {/* Team accent stripe */}
                <polygon
                  points="554,167 562,167 562,202 554,202"
                  fill={p3?.primaryColor || '#22c55e'}
                />
                <text
                  x="508"
                  y="194"
                  textAnchor="middle"
                  fill="#fcd34d"
                  fontSize="26"
                  fontWeight="900"
                  fontStyle="italic"
                  fontFamily="system-ui, sans-serif"
                >
                  3
                </text>
              </g>

              {/* 1ST PLACE STEP (CENTER TALLEST) */}
              <g>
                {/* Top surface */}
                <polygon points="244,118 416,118 406,104 254,104" fill="#64748b" />
                {/* Front main face */}
                <polygon points="244,118 416,118 416,204 244,204" fill="#253147" />
                {/* Faceted shading */}
                <polygon points="372,118 416,118 416,204 372,204" fill="rgba(0,0,0,0.22)" />
                {/* Gold crown trim */}
                <polygon points="244,118 416,118 416,125 244,125" fill="#facc15" />
                {/* Dual team color side bands */}
                <polygon
                  points="252,125 262,125 262,204 252,204"
                  fill={p1?.primaryColor || '#ef4444'}
                />
                <polygon
                  points="398,125 408,125 408,204 398,204"
                  fill={p1?.primaryColor || '#ef4444'}
                />
                <text
                  x="330"
                  y="179"
                  textAnchor="middle"
                  fill="#fef08a"
                  fontSize="44"
                  fontWeight="900"
                  fontStyle="italic"
                  fontFamily="system-ui, sans-serif"
                >
                  1
                </text>
              </g>

              {/* DRIVER FIGURES ON PODIUM STEPS */}
              {p2 && (
                <LowPolyDriverFigure
                  x={152}
                  feetY={142}
                  primaryColor={p2.primaryColor}
                  secondaryColor={p2.secondaryColor}
                  helmetColor={p2.helmetColor}
                  pose="leftCelebrate"
                  isPlayer={p2.entry.isPlayer}
                />
              )}
              {p3 && (
                <LowPolyDriverFigure
                  x={508}
                  feetY={156}
                  primaryColor={p3.primaryColor}
                  secondaryColor={p3.secondaryColor}
                  helmetColor={p3.helmetColor}
                  pose="rightCelebrate"
                  isPlayer={p3.entry.isPlayer}
                />
              )}
              {p1 && (
                <LowPolyDriverFigure
                  x={330}
                  feetY={111}
                  primaryColor={p1.primaryColor}
                  secondaryColor={p1.secondaryColor}
                  helmetColor={p1.helmetColor}
                  pose="winner"
                  isPlayer={p1.entry.isPlayer}
                />
              )}
            </svg>
          </div>

          {/* Aligned P2 | P1 | P3 Driver & Team Summary Cards */}
          <div className="grid grid-cols-3 gap-1.5 sm:gap-2.5 shrink-0">
            {orderedCards.map(({ rank, entry, primaryColor, driverNumber }) => {
              const medalStyles =
                rank === 1
                  ? 'border-amber-400/55 bg-gradient-to-b from-amber-500/18 to-[#161c2a]'
                  : rank === 2
                    ? 'border-slate-300/40 bg-gradient-to-b from-slate-400/12 to-[#151a27]'
                    : 'border-amber-600/45 bg-gradient-to-b from-amber-700/14 to-[#151a27]';
              const rankBadge =
                rank === 1
                  ? 'bg-amber-400 text-slate-950'
                  : rank === 2
                    ? 'bg-slate-200 text-slate-950'
                    : 'bg-amber-600 text-white';

              return (
                <div
                  key={entry.id}
                  className={`rounded-xl border p-2 sm:p-2.5 flex flex-col gap-1 min-w-0 ${medalStyles} ${
                    entry.isPlayer ? 'ring-1 ring-amber-300/60' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className={`px-1.5 py-0.5 rounded font-display text-[10px] sm:text-xs font-black italic ${rankBadge}`}
                    >
                      P{rank}
                    </span>
                    <div className="flex items-center gap-1 min-w-0">
                      {entry.isPlayer && (
                        <span className="px-1.5 py-0.5 rounded bg-white text-slate-950 font-display text-[8.5px] sm:text-[9.5px] font-black uppercase tracking-wider">
                          {t.youLabel}
                        </span>
                      )}
                      {rank === 1 && !entry.isPlayer && (
                        <span className="hidden sm:inline px-1.5 py-0.5 rounded bg-amber-400/20 border border-amber-300/40 text-amber-200 font-display text-[9px] font-bold uppercase tracking-wider">
                          {t.podiumWinnerLabel}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 min-w-0">
                    <CountryFlag code={entry.flagCode} size="xs" />
                    <span className="font-display text-[11px] sm:text-xs font-bold text-white truncate">
                      {entry.name}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-1 text-[9.5px] sm:text-[11px] text-white/75 min-w-0">
                    <span className="flex items-center gap-1 min-w-0">
                      <span
                        className="w-1.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: primaryColor }}
                      />
                      <span className="truncate">{entry.teamName}</span>
                    </span>
                    {driverNumber !== null && (
                      <span className="font-display font-bold text-white/55 shrink-0">
                        #{driverNumber}
                      </span>
                    )}
                  </div>

                  <div className="pt-0.5 border-t border-white/10 font-display text-[10px] sm:text-xs font-bold tabular-nums text-emerald-300">
                    {rank === 1
                      ? formatLapTime(entry.finishTimeMs)
                      : `+${entry.gapSeconds.toFixed(2)}s`}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer CTA */}
        <div className="flex items-center justify-end px-3 py-2 sm:px-5 sm:py-3 bg-[#151a27] border-t border-white/10 shrink-0">
          <button
            type="button"
            onClick={onContinue}
            className="flex items-center gap-2 px-4 sm:px-6 py-2 sm:py-2.5 rounded-xl bg-gradient-to-r from-[#ff4500] to-[#ff6a00] hover:brightness-110 active:scale-[0.99] font-display text-xs sm:text-sm font-black italic tracking-wider text-white shadow-lg transition-all cursor-pointer"
          >
            <span>{t.podiumContinueBtn}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
