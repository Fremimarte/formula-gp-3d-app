import { Check } from 'lucide-react';
import { memo, useEffect, useRef, useState } from 'react';
import { getTireCompound } from '../data/tires';
import { uiSound } from '../game/uiSound';
import { TranslationDict } from '../i18n/translations';
import { PitTireCorner, TireCompoundId } from '../types/game';

interface ManualPitStopOverlayProps {
  compound: TireCompoundId;
  changedTires: PitTireCorner[];
  activeTire: PitTireCorner | null;
  doneMs: number | null;
  t: TranslationDict;
  onTireClick: (corner: PitTireCorner) => void;
}

const NO_TOUCH_STYLE: React.CSSProperties = {
  touchAction: 'none',
  userSelect: 'none',
  WebkitUserSelect: 'none',
};

const TIRE_SLOTS: Array<{
  corner: PitTireCorner;
  x: number;
  y: number;
  w: number;
  h: number;
  leftPct: string;
  topPct: string;
  label: string;
}> = [
  { corner: 'fl', x: 23, y: 55, w: 25, h: 44, leftPct: '19.72%', topPct: '25.67%', label: 'FL' },
  { corner: 'fr', x: 132, y: 55, w: 25, h: 44, leftPct: '80.28%', topPct: '25.67%', label: 'FR' },
  { corner: 'rl', x: 20, y: 214, w: 28, h: 46, leftPct: '18.89%', topPct: '79.00%', label: 'RL' },
  { corner: 'rr', x: 132, y: 214, w: 28, h: 46, leftPct: '81.11%', topPct: '79.00%', label: 'RR' },
];

export const ManualPitStopOverlay = memo(function ManualPitStopOverlay({
  compound,
  changedTires,
  activeTire,
  doneMs,
  t,
  onTireClick,
}: ManualPitStopOverlayProps) {
  const compoundCfg = getTireCompound(compound);
  const [poppedCorner, setPoppedCorner] = useState<PitTireCorner | null>(null);
  const popTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (popTimerRef.current !== null) {
        window.clearTimeout(popTimerRef.current);
        popTimerRef.current = null;
      }
    };
  }, []);

  const triggerTire = (corner: PitTireCorner) => {
    if (doneMs !== null || activeTire !== corner || changedTires.includes(corner)) return;
    const isFinalTire = changedTires.length >= 3;
    uiSound.playWheelGun(isFinalTire);
    if (popTimerRef.current !== null) {
      window.clearTimeout(popTimerRef.current);
      popTimerRef.current = null;
    }
    if (!isFinalTire) {
      setPoppedCorner(corner);
      popTimerRef.current = window.setTimeout(() => {
        popTimerRef.current = null;
        setPoppedCorner(null);
      }, 240);
    }
    onTireClick(corner);
  };

  return (
    <div
      style={NO_TOUCH_STYLE}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      className="pointer-events-auto touch-none select-none flex flex-col items-center gap-1.5 sm:gap-2"
    >
      {/* Elongated technical blueprint F1 silhouette (pointing UP) with 4 interactive tires */}
      <div className="relative h-[238px] w-[143px] sm:h-[278px] sm:w-[167px] md:h-[318px] md:w-[191px] lg:h-[348px] lg:w-[209px] max-h-[63vh] aspect-[3/5]">
        <svg
          viewBox="0 0 180 300"
          fill="none"
          aria-hidden="true"
          className="pointer-events-none w-full h-full"
        >
          <defs>
            <filter id="pit-active-emerald-glow" x="-40%" y="-40%" width="180%" height="180%">
              <feDropShadow dx="0" dy="0" stdDeviation="3.4" floodColor="#22d366" floodOpacity="0.72" />
            </filter>
          </defs>

          {/* Front wing swept curved multi-element assembly */}
          <g stroke="rgba(241,245,249,0.84)" strokeLinejoin="round" strokeLinecap="round">
            <path
              d="M27 32 C42 20, 68 14, 90 12 C112 14, 138 20, 153 32 L152 50 C138 41, 114 36, 90 36 C66 36, 42 41, 28 50 Z"
              fill="rgba(15, 20, 28, 0.22)"
              strokeWidth="1.3"
            />
            {/* Front wing flap lines */}
            <path d="M29 37 C47 26, 68 22, 82 21" stroke="rgba(226,232,240,0.52)" strokeWidth="0.9" />
            <path d="M29 42 C48 31, 68 28, 82 27" stroke="rgba(226,232,240,0.44)" strokeWidth="0.85" />
            <path d="M151 37 C133 26, 112 22, 98 21" stroke="rgba(226,232,240,0.52)" strokeWidth="0.9" />
            <path d="M151 42 C132 31, 112 28, 98 27" stroke="rgba(226,232,240,0.44)" strokeWidth="0.85" />
            {/* Front wing endplates */}
            <path d="M27 29 L28 51" strokeWidth="1.5" />
            <path d="M153 29 L152 51" strokeWidth="1.5" />
          </g>

          {/* Front double-wishbone suspension & pushrods */}
          <g stroke="rgba(235,240,248,0.68)" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round">
            <line x1="48" y1="64" x2="77" y2="57" />
            <line x1="48" y1="74" x2="76" y2="79" />
            <line x1="48" y1="86" x2="75" y2="96" />
            <line x1="48" y1="76" x2="76" y2="88" strokeOpacity="0.5" strokeWidth="1" />
            <line x1="132" y1="64" x2="103" y2="57" />
            <line x1="132" y1="74" x2="104" y2="79" />
            <line x1="132" y1="86" x2="105" y2="96" />
            <line x1="132" y1="76" x2="104" y2="88" strokeOpacity="0.5" strokeWidth="1" />
          </g>

          {/* Bargeboards & front floor aero fins */}
          <g stroke="rgba(241,245,249,0.62)" strokeWidth="1.05" strokeLinecap="round" strokeLinejoin="round">
            <path d="M62 118 L57 128 L61 134" />
            <path d="M55 123 L51 133" />
            <path d="M118 118 L123 128 L119 134" />
            <path d="M125 123 L129 133" />
          </g>

          {/* Main elongated F1 floor, sidepods & nose cone */}
          <path
            d="M90 16
               C96 17, 98 24, 99 36
               L103 82
               L107 104
               C116 112, 128 126, 131 142
               C133 160, 129 184, 122 206
               L116 226
               L107 248
               L102 260
               H78
               L73 248
               L64 226
               L58 206
               C51 184, 47 160, 49 142
               C52 126, 64 112, 73 104
               L77 82
               L81 36
               C82 24, 84 17, 90 16 Z"
            fill="rgba(15, 20, 28, 0.24)"
            stroke="rgba(241,245,249,0.86)"
            strokeWidth="1.35"
            strokeLinejoin="round"
          />

          {/* Sidepod outer teardrop contours */}
          <g stroke="rgba(226,232,240,0.58)" strokeWidth="1" strokeLinecap="round">
            <path d="M71 124 C60 132, 55 148, 56 170 C57 188, 63 206, 70 220" />
            <path d="M109 124 C120 132, 125 148, 124 170 C123 188, 117 206, 110 220" />
            <path d="M75 138 C69 152, 68 172, 72 198 L79 234" strokeOpacity="0.45" />
            <path d="M105 138 C111 152, 112 172, 108 198 L101 234" strokeOpacity="0.45" />
            {/* Sidepod undercut / floor edge lines */}
            <path d="M51 146 C49 165, 53 185, 60 206" strokeOpacity="0.4" />
            <path d="M129 146 C131 165, 127 185, 120 206" strokeOpacity="0.4" />
          </g>

          {/* Technical cooling louvres / gills on sidepods */}
          <g stroke="rgba(226,232,240,0.48)" strokeWidth="0.9" strokeLinecap="round">
            {[164, 169, 174, 179, 184, 189, 194, 199].map((ly) => (
              <g key={ly}>
                <line x1="65" y1={ly} x2="72" y2={ly + 1} />
                <line x1="108" y1={ly + 1} x2="115" y2={ly} />
              </g>
            ))}
          </g>

          {/* Nose cone vanity panel & bulkhead lines */}
          <g stroke="rgba(226,232,240,0.52)" strokeWidth="0.9" strokeLinecap="round">
            <rect x="86.5" y="64" width="7" height="12" rx="3" fill="rgba(15,20,28,0.2)" />
            <line x1="81" y1="45" x2="99" y2="45" strokeOpacity="0.45" />
            <line x1="78" y1="90" x2="102" y2="90" strokeOpacity="0.45" />
            <line x1="74" y1="106" x2="106" y2="106" strokeOpacity="0.45" />
          </g>

          {/* Mirrors */}
          <g stroke="rgba(241,245,249,0.72)" strokeWidth="1" strokeLinejoin="round">
            <path d="M72 120 L63 119 L63 123 L71 124" />
            <path d="M108 120 L117 119 L117 123 L109 124" />
          </g>

          {/* Cockpit opening, halo arc, driver helmet & roll hoop */}
          <g stroke="rgba(241,245,249,0.82)" strokeLinejoin="round" strokeLinecap="round">
            <path
              d="M79 128 C79 116, 101 116, 101 128 L100 156 C98 164, 82 164, 80 156 Z"
              fill="rgba(10, 14, 20, 0.36)"
              strokeWidth="1.25"
            />
            {/* Halo arch */}
            <path d="M80 132 C81 119, 99 119, 100 132" strokeWidth="1.8" />
            <line x1="90" y1="108" x2="90" y2="122" strokeWidth="1.6" />
            {/* Driver helmet */}
            <circle cx="90" cy="142" r="7.5" fill="rgba(15,20,28,0.45)" strokeWidth="1.25" />
            <path d="M85 139 Q90 135.5 95 139" strokeWidth="0.9" strokeOpacity="0.7" />
            {/* Roll hoop / airbox */}
            <rect x="84.5" y="156" width="11" height="8" rx="2.5" fill="rgba(15,20,28,0.35)" strokeWidth="1.05" />
            {/* Dorsal spine / shark fin */}
            <line x1="90" y1="164" x2="90" y2="256" stroke="rgba(226,232,240,0.58)" strokeWidth="1.35" />
            <line x1="87" y1="176" x2="87" y2="236" stroke="rgba(226,232,240,0.34)" strokeWidth="0.85" />
            <line x1="93" y1="176" x2="93" y2="236" stroke="rgba(226,232,240,0.34)" strokeWidth="0.85" />
          </g>

          {/* Rear double-wishbone suspension & driveshafts */}
          <g stroke="rgba(235,240,248,0.68)" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round">
            <line x1="48" y1="226" x2="73" y2="220" />
            <line x1="48" y1="237" x2="76" y2="237" />
            <line x1="48" y1="248" x2="78" y2="255" />
            <line x1="132" y1="226" x2="107" y2="220" />
            <line x1="132" y1="237" x2="104" y2="237" />
            <line x1="132" y1="248" x2="102" y2="255" />
          </g>

          {/* Multi-element rear wing & diffuser */}
          <g stroke="rgba(241,245,249,0.84)" strokeLinejoin="round" strokeLinecap="round">
            <rect
              x="54"
              y="260"
              width="72"
              height="22"
              rx="2.5"
              fill="rgba(15, 20, 28, 0.25)"
              strokeWidth="1.3"
            />
            <line x1="56" y1="268" x2="124" y2="268" stroke="rgba(226,232,240,0.52)" strokeWidth="0.95" />
            <line x1="56" y1="274" x2="124" y2="274" stroke="rgba(226,232,240,0.45)" strokeWidth="0.9" />
            <line x1="54" y1="258" x2="54" y2="286" strokeWidth="1.5" />
            <line x1="126" y1="258" x2="126" y2="286" strokeWidth="1.5" />
            {/* Rear rain light / crash structure */}
            <rect x="86" y="282" width="8" height="4" rx="1" strokeWidth="1" fill="rgba(15,20,28,0.4)" />
          </g>

          {/* 4 visual tire bases */}
          {TIRE_SLOTS.map((slot) => {
            const changed = changedTires.includes(slot.corner);
            const active = activeTire === slot.corner && doneMs === null;
            return (
              <g
                key={slot.corner}
                filter={active ? 'url(#pit-active-emerald-glow)' : undefined}
              >
                <rect
                  x={slot.x}
                  y={slot.y}
                  width={slot.w}
                  height={slot.h}
                  rx={6}
                  fill={
                    active
                      ? 'rgba(34, 211, 102, 0.94)'
                      : changed
                      ? 'rgba(15, 20, 28, 0.72)'
                      : 'rgba(15, 20, 28, 0.38)'
                  }
                  stroke={
                    active
                      ? 'rgba(167, 243, 208, 0.96)'
                      : changed
                      ? compoundCfg.color
                      : 'rgba(241, 245, 249, 0.82)'
                  }
                  strokeWidth={active ? 1.5 : changed ? 2.4 : 1.35}
                />
                {/* Subtle inner sidewall outline on inactive tires */}
                {!active && !changed && (
                  <rect
                    x={slot.x + 2.8}
                    y={slot.y + 3}
                    width={slot.w - 5.6}
                    height={slot.h - 6}
                    rx={4}
                    fill="none"
                    stroke="rgba(226, 232, 240, 0.36)"
                    strokeWidth="0.9"
                  />
                )}
              </g>
            );
          })}
        </svg>

        {/* Interactive hitboxes aligned over all 4 tires */}
        {TIRE_SLOTS.map((slot) => {
          const changed = changedTires.includes(slot.corner);
          const active = activeTire === slot.corner && doneMs === null;
          const popped = poppedCorner === slot.corner;
          return (
            <button
              key={slot.corner}
              type="button"
              tabIndex={-1}
              disabled={!active}
              style={{
                ...NO_TOUCH_STYLE,
                left: slot.leftPct,
                top: slot.topPct,
              }}
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                triggerTire(slot.corner);
              }}
              onClick={(e) => {
                if (e.detail === 0) triggerTire(slot.corner);
              }}
              onContextMenu={(e) => e.preventDefault()}
              aria-label={slot.label}
              className={`touch-none select-none absolute -translate-x-1/2 -translate-y-1/2 w-[54px] h-[64px] sm:w-[62px] sm:h-[74px] flex items-center justify-center rounded-xl bg-transparent border-0 p-0 ${
                active ? 'cursor-pointer active:scale-95 transition-transform' : 'cursor-default'
              }`}
            >
              {changed && (
                <span
                  aria-hidden="true"
                  style={{
                    borderColor: compoundCfg.color,
                    backgroundColor: 'rgba(12, 16, 24, 0.90)',
                  }}
                  className={`pointer-events-none w-7 h-7 sm:w-8 sm:h-8 rounded-full border-2 flex items-center justify-center shadow-md transition-transform duration-200 ${
                    popped ? 'scale-125' : 'scale-100'
                  }`}
                >
                  <Check className="w-4 h-4 text-white stroke-[3.2]" />
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-2 px-3.5 sm:px-4 py-1 rounded-full bg-black/68 border border-white/25">
        <span className="text-[10.5px] sm:text-xs font-display font-bold tracking-wider uppercase text-white/95 whitespace-nowrap">
          {doneMs !== null ? t.pitDoneLabel : t.pitTapGreenHint}
        </span>
        <span className="font-display tabular-nums text-[10.5px] sm:text-xs font-black text-emerald-300 whitespace-nowrap">
          {changedTires.length}/4
        </span>
      </div>
    </div>
  );
});
