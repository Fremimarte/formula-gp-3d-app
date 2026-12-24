import { ChevronLeft, ChevronRight } from 'lucide-react';
import { memo, useEffect, useRef, useState } from 'react';
import { raceAudio } from '../game/audio';
import { SteeringMode } from '../types/game';
import { ControlInputState } from './RaceViewport';

interface TouchControlsProps {
  steeringMode: SteeringMode;
  inputRef: React.MutableRefObject<ControlInputState>;
  isCssRotated?: boolean;
  steerResetToken: number;
  onSteerChange: (source: 'arrows' | 'wheel', value: number) => void;
}

export const TouchControls = memo(function TouchControls({
  steeringMode,
  inputRef,
  isCssRotated = false,
  steerResetToken,
  onSteerChange,
}: TouchControlsProps) {
  const [wheelAngleDeg, setWheelAngleDeg] = useState(0);
  const wheelCenterRef = useRef<{ x: number; y: number } | null>(null);
  const wheelPointerIdRef = useRef<number | null>(null);
  const [throttleDown, setThrottleDown] = useState(false);
  const [brakeDown, setBrakeDown] = useState(false);
  const [leftDown, setLeftDown] = useState(false);
  const [rightDown, setRightDown] = useState(false);

  const throttlePointerIdRef = useRef<number | null>(null);
  const brakePointerIdRef = useRef<number | null>(null);
  const leftPointerIdRef = useRef<number | null>(null);
  const rightPointerIdRef = useRef<number | null>(null);

  // Keep centralized steering input synced with arrow buttons
  useEffect(() => {
    if (steeringMode === 'arrows') {
      onSteerChange('arrows', (rightDown ? 1 : 0) - (leftDown ? 1 : 0));
    }
  }, [leftDown, rightDown, steeringMode, onSteerChange]);

  const setThrottle = (active: boolean) => {
    if (active) raceAudio.unlock();
    setThrottleDown(active);
    inputRef.current.throttle = active;
  };

  const setBrake = (active: boolean) => {
    if (active) raceAudio.unlock();
    setBrakeDown(active);
    inputRef.current.brake = active;
  };

  // Safety cleanup: global window/document listeners & reset tokens ensure controls never stick
  useEffect(() => {
    const releaseSteering = () => {
      leftPointerIdRef.current = null;
      rightPointerIdRef.current = null;
      wheelPointerIdRef.current = null;
      wheelCenterRef.current = null;
      setLeftDown(false);
      setRightDown(false);
      setWheelAngleDeg(0);
      onSteerChange('arrows', 0);
      onSteerChange('wheel', 0);
    };

    const releaseAll = () => {
      throttlePointerIdRef.current = null;
      brakePointerIdRef.current = null;
      setThrottleDown(false);
      setBrakeDown(false);
      inputRef.current.throttle = false;
      inputRef.current.brake = false;
      releaseSteering();
    };

    const onWindowPointerEnd = (e: PointerEvent) => {
      if (throttlePointerIdRef.current === e.pointerId) {
        throttlePointerIdRef.current = null;
        setThrottleDown(false);
        inputRef.current.throttle = false;
      }
      if (brakePointerIdRef.current === e.pointerId) {
        brakePointerIdRef.current = null;
        setBrakeDown(false);
        inputRef.current.brake = false;
      }
      if (leftPointerIdRef.current === e.pointerId) {
        leftPointerIdRef.current = null;
        setLeftDown(false);
      }
      if (rightPointerIdRef.current === e.pointerId) {
        rightPointerIdRef.current = null;
        setRightDown(false);
      }
      if (wheelPointerIdRef.current === e.pointerId) {
        wheelPointerIdRef.current = null;
        wheelCenterRef.current = null;
        setWheelAngleDeg(0);
        onSteerChange('wheel', 0);
      }
    };

    const onWindowTouchEnd = (e: TouchEvent) => {
      if (e.touches.length === 0) {
        releaseAll();
      }
    };

    window.addEventListener('pointerup', onWindowPointerEnd, true);
    window.addEventListener('pointercancel', onWindowPointerEnd, true);
    window.addEventListener('touchend', onWindowTouchEnd, true);
    window.addEventListener('touchcancel', onWindowTouchEnd, true);
    window.addEventListener('blur', releaseAll);
    window.addEventListener('resize', releaseSteering);
    window.addEventListener('orientationchange', releaseSteering);
    document.addEventListener('visibilitychange', releaseAll);
    return () => {
      window.removeEventListener('pointerup', onWindowPointerEnd, true);
      window.removeEventListener('pointercancel', onWindowPointerEnd, true);
      window.removeEventListener('touchend', onWindowTouchEnd, true);
      window.removeEventListener('touchcancel', onWindowTouchEnd, true);
      window.removeEventListener('blur', releaseAll);
      window.removeEventListener('resize', releaseSteering);
      window.removeEventListener('orientationchange', releaseSteering);
      document.removeEventListener('visibilitychange', releaseAll);
      releaseAll();
    };
  }, [inputRef, steeringMode, isCssRotated, steerResetToken, onSteerChange]);

  const handleWheelPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    raceAudio.unlock();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore unsupported pointer capture
    }
    wheelPointerIdRef.current = e.pointerId;
    const rect = e.currentTarget.getBoundingClientRect();
    wheelCenterRef.current = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
    updateWheelFromPointer(e.clientX, e.clientY);
  };

  const updateWheelFromPointer = (clientX: number, clientY: number) => {
    if (!wheelCenterRef.current) return;
    const dx = isCssRotated
      ? clientY - wheelCenterRef.current.y
      : clientX - wheelCenterRef.current.x;
    const raw = Math.max(-1, Math.min(1, dx / 52));
    const progressive = Math.sign(raw) * Math.pow(Math.abs(raw), 1.15);
    onSteerChange('wheel', progressive);
    setWheelAngleDeg(progressive * 68);
  };

  const handleWheelPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (wheelPointerIdRef.current !== e.pointerId) return;
    updateWheelFromPointer(e.clientX, e.clientY);
  };

  const handleWheelPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    releasePointerSafely(e.currentTarget, e.pointerId);
    if (wheelPointerIdRef.current === null || wheelPointerIdRef.current === e.pointerId) {
      wheelPointerIdRef.current = null;
      wheelCenterRef.current = null;
      onSteerChange('wheel', 0);
      setWheelAngleDeg(0);
    }
  };

  const releasePointerSafely = (el: HTMLElement, pointerId: number) => {
    try {
      if (el.hasPointerCapture(pointerId)) {
        el.releasePointerCapture(pointerId);
      }
    } catch {
      // Ignore if pointer capture already released
    }
  };

  const releaseBrake = (e: React.PointerEvent<HTMLButtonElement>) => {
    releasePointerSafely(e.currentTarget, e.pointerId);
    if (brakePointerIdRef.current === null || brakePointerIdRef.current === e.pointerId) {
      brakePointerIdRef.current = null;
      setBrake(false);
    }
  };

  const releaseThrottle = (e: React.PointerEvent<HTMLButtonElement>) => {
    releasePointerSafely(e.currentTarget, e.pointerId);
    if (throttlePointerIdRef.current === null || throttlePointerIdRef.current === e.pointerId) {
      throttlePointerIdRef.current = null;
      setThrottle(false);
    }
  };

  const releaseLeft = (e: React.PointerEvent<HTMLButtonElement>) => {
    releasePointerSafely(e.currentTarget, e.pointerId);
    if (leftPointerIdRef.current === null || leftPointerIdRef.current === e.pointerId) {
      leftPointerIdRef.current = null;
      setLeftDown(false);
    }
  };

  const releaseRight = (e: React.PointerEvent<HTMLButtonElement>) => {
    releasePointerSafely(e.currentTarget, e.pointerId);
    if (rightPointerIdRef.current === null || rightPointerIdRef.current === e.pointerId) {
      rightPointerIdRef.current = null;
      setRightDown(false);
    }
  };

  const isTiltMode = steeringMode === 'tilt';

  const renderBrakePedal = (compact = false) => {
    // Wider, lower hollow motorsport brake pedal with beveled outer frame & horizontal cut-out slots
    const sizeClasses = compact
      ? 'w-[60px] h-[48px] sm:w-[70px] sm:h-[56px]'
      : 'w-[74px] h-[54px] sm:w-[86px] sm:h-[62px]';
    const pedalSvg = (
      <svg
        viewBox="0 0 92 64"
        fill="none"
        aria-hidden="true"
        className={`pointer-events-none w-full h-full transition-transform duration-75 ${
          brakeDown ? 'scale-95' : ''
        }`}
      >
        {/* Subtle pure-SVG press halo (zero CSS filter overhead over WebGL) */}
        {brakeDown && (
          <path
            d="M10 3 H82 L89 10 V54 L82 61 H10 L3 54 V10 Z"
            stroke="rgba(248,113,113,0.42)"
            strokeWidth="4.2"
            strokeLinejoin="round"
          />
        )}
        {/* Outer beveled skeleton frame */}
        <path
          d="M11 4 H81 L88 11 V53 L81 60 H11 L4 53 V11 Z"
          fill={brakeDown ? 'rgba(239,68,68,0.12)' : 'rgba(9,11,16,0.14)'}
          stroke={brakeDown ? 'rgba(252,165,165,0.96)' : 'rgba(248,113,113,0.68)'}
          strokeWidth={brakeDown ? '2.4' : '1.9'}
          strokeLinejoin="round"
        />
        {/* Inner machined perimeter ring */}
        <path
          d="M15 9.5 H77 L82.5 15 V49 L77 54.5 H15 L9.5 49 V15 Z"
          stroke={brakeDown ? 'rgba(254,202,202,0.78)' : 'rgba(255,255,255,0.30)'}
          strokeWidth="1.05"
          strokeLinejoin="round"
        />
        {/* Horizontal milled cut-out slots (hollow) */}
        <rect
          x="17"
          y="16.5"
          width="58"
          height="6"
          rx="3"
          fill={brakeDown ? 'rgba(248,113,113,0.18)' : 'none'}
          stroke={brakeDown ? 'rgba(254,226,226,0.95)' : 'rgba(248,113,113,0.55)'}
          strokeWidth="1.35"
        />
        <rect
          x="15"
          y="29"
          width="62"
          height="6"
          rx="3"
          fill={brakeDown ? 'rgba(248,113,113,0.18)' : 'none'}
          stroke={brakeDown ? 'rgba(254,226,226,0.95)' : 'rgba(255,255,255,0.44)'}
          strokeWidth="1.35"
        />
        <rect
          x="17"
          y="41.5"
          width="58"
          height="6"
          rx="3"
          fill={brakeDown ? 'rgba(248,113,113,0.18)' : 'none'}
          stroke={brakeDown ? 'rgba(254,226,226,0.95)' : 'rgba(248,113,113,0.55)'}
          strokeWidth="1.35"
        />
        {/* Corner fastener accents */}
        <circle cx="13.5" cy="13.5" r="1.3" stroke={brakeDown ? '#fecaca' : 'rgba(255,255,255,0.45)'} strokeWidth="0.9" />
        <circle cx="78.5" cy="13.5" r="1.3" stroke={brakeDown ? '#fecaca' : 'rgba(255,255,255,0.45)'} strokeWidth="0.9" />
        <circle cx="13.5" cy="50.5" r="1.3" stroke={brakeDown ? '#fecaca' : 'rgba(255,255,255,0.45)'} strokeWidth="0.9" />
        <circle cx="78.5" cy="50.5" r="1.3" stroke={brakeDown ? '#fecaca' : 'rgba(255,255,255,0.45)'} strokeWidth="0.9" />
      </svg>
    );

    if (isTiltMode) {
      return (
        <div
          style={{ touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none' }}
          className={`relative touch-none select-none ${sizeClasses}`}
        >
          <div aria-hidden="true" className="pointer-events-none w-full h-full">
            {pedalSvg}
          </div>
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // Ignore unsupported pointer capture
              }
              brakePointerIdRef.current = e.pointerId;
              setBrake(true);
            }}
            onPointerMove={(e) => {
              if (brakePointerIdRef.current === e.pointerId) {
                e.preventDefault();
                if (!inputRef.current.brake) {
                  setBrake(true);
                }
              }
            }}
            onPointerUp={releaseBrake}
            onPointerCancel={releaseBrake}
            onLostPointerCapture={releaseBrake}
            onContextMenu={(e) => e.preventDefault()}
            style={{ touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none' }}
            aria-label="Brake"
            className="pointer-events-auto touch-none select-none absolute -left-3 -bottom-2 -top-10 -right-11 sm:-left-6 sm:-bottom-4 sm:-top-12 sm:-right-14 bg-transparent border-0 p-0"
          />
        </div>
      );
    }

    return (
      <button
        type="button"
        onPointerDown={(e) => {
          e.preventDefault();
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // Ignore unsupported pointer capture
          }
          brakePointerIdRef.current = e.pointerId;
          setBrake(true);
        }}
        onPointerUp={releaseBrake}
        onPointerCancel={releaseBrake}
        onLostPointerCapture={releaseBrake}
        onContextMenu={(e) => e.preventDefault()}
        style={{ touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none' }}
        aria-label="Brake"
        className={`touch-none select-none flex items-center justify-center bg-transparent border-0 p-0 ${sizeClasses}`}
      >
        {pedalSvg}
      </button>
    );
  };

  const renderThrottlePedal = () => {
    // Taller, slimmer hollow motorsport throttle pedal with beveled frame & angled cut-out slots
    const sizeClasses = 'w-[50px] h-[88px] sm:w-[58px] sm:h-[104px]';
    const pedalSvg = (
      <svg
        viewBox="0 0 60 108"
        fill="none"
        aria-hidden="true"
        className={`pointer-events-none w-full h-full transition-transform duration-75 ${
          throttleDown ? 'scale-95' : ''
        }`}
      >
        {/* Subtle pure-SVG press halo (zero CSS filter overhead over WebGL) */}
        {throttleDown && (
          <path
            d="M11 3 H49 L57 11 V97 L49 105 H11 L3 97 V11 Z"
            stroke="rgba(52,211,153,0.44)"
            strokeWidth="4.2"
            strokeLinejoin="round"
          />
        )}
        {/* Outer beveled skeleton frame */}
        <path
          d="M12 4 H48 L56 12 V96 L48 104 H12 L4 96 V12 Z"
          fill={throttleDown ? 'rgba(16,185,129,0.13)' : 'rgba(9,11,16,0.14)'}
          stroke={throttleDown ? 'rgba(167,243,208,0.96)' : 'rgba(52,211,153,0.70)'}
          strokeWidth={throttleDown ? '2.4' : '1.9'}
          strokeLinejoin="round"
        />
        {/* Inner machined perimeter ring */}
        <path
          d="M14.5 9.5 H45.5 L50.5 14.5 V93.5 L45.5 98.5 H14.5 L9.5 93.5 V14.5 Z"
          stroke={throttleDown ? 'rgba(209,250,229,0.80)' : 'rgba(255,255,255,0.30)'}
          strokeWidth="1.05"
          strokeLinejoin="round"
        />
        {/* Angled milled cut-out slots (genuinely hollow) */}
        <rect
          x="14.5"
          y="19"
          width="31"
          height="6"
          rx="3"
          transform="rotate(-14 30 22)"
          fill={throttleDown ? 'rgba(52,211,153,0.18)' : 'none'}
          stroke={throttleDown ? 'rgba(209,250,229,0.95)' : 'rgba(52,211,153,0.58)'}
          strokeWidth="1.35"
        />
        <rect
          x="14.5"
          y="35"
          width="31"
          height="6"
          rx="3"
          transform="rotate(-14 30 38)"
          fill={throttleDown ? 'rgba(52,211,153,0.18)' : 'none'}
          stroke={throttleDown ? 'rgba(209,250,229,0.95)' : 'rgba(255,255,255,0.44)'}
          strokeWidth="1.35"
        />
        <rect
          x="14.5"
          y="51"
          width="31"
          height="6"
          rx="3"
          transform="rotate(-14 30 54)"
          fill={throttleDown ? 'rgba(52,211,153,0.18)' : 'none'}
          stroke={throttleDown ? 'rgba(209,250,229,0.95)' : 'rgba(52,211,153,0.58)'}
          strokeWidth="1.35"
        />
        <rect
          x="14.5"
          y="67"
          width="31"
          height="6"
          rx="3"
          transform="rotate(-14 30 70)"
          fill={throttleDown ? 'rgba(52,211,153,0.18)' : 'none'}
          stroke={throttleDown ? 'rgba(209,250,229,0.95)' : 'rgba(255,255,255,0.44)'}
          strokeWidth="1.35"
        />
        <rect
          x="14.5"
          y="83"
          width="31"
          height="6"
          rx="3"
          transform="rotate(-14 30 86)"
          fill={throttleDown ? 'rgba(52,211,153,0.18)' : 'none'}
          stroke={throttleDown ? 'rgba(209,250,229,0.95)' : 'rgba(52,211,153,0.58)'}
          strokeWidth="1.35"
        />
        {/* Corner fastener accents */}
        <circle cx="13.5" cy="13.5" r="1.25" stroke={throttleDown ? '#d1fae5' : 'rgba(255,255,255,0.45)'} strokeWidth="0.9" />
        <circle cx="46.5" cy="13.5" r="1.25" stroke={throttleDown ? '#d1fae5' : 'rgba(255,255,255,0.45)'} strokeWidth="0.9" />
        <circle cx="13.5" cy="94.5" r="1.25" stroke={throttleDown ? '#d1fae5' : 'rgba(255,255,255,0.45)'} strokeWidth="0.9" />
        <circle cx="46.5" cy="94.5" r="1.25" stroke={throttleDown ? '#d1fae5' : 'rgba(255,255,255,0.45)'} strokeWidth="0.9" />
      </svg>
    );

    if (isTiltMode) {
      return (
        <div
          style={{ touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none' }}
          className={`relative touch-none select-none ${sizeClasses}`}
        >
          <div aria-hidden="true" className="pointer-events-none w-full h-full">
            {pedalSvg}
          </div>
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // Ignore unsupported pointer capture
              }
              throttlePointerIdRef.current = e.pointerId;
              setThrottle(true);
            }}
            onPointerMove={(e) => {
              if (throttlePointerIdRef.current === e.pointerId) {
                e.preventDefault();
                if (!inputRef.current.throttle) {
                  setThrottle(true);
                }
              }
            }}
            onPointerUp={releaseThrottle}
            onPointerCancel={releaseThrottle}
            onLostPointerCapture={releaseThrottle}
            onContextMenu={(e) => e.preventDefault()}
            style={{ touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none' }}
            aria-label="Accelerate"
            className="pointer-events-auto touch-none select-none absolute -right-3 -bottom-2 -top-8 -left-11 sm:-right-6 sm:-bottom-4 sm:-top-10 sm:-left-14 bg-transparent border-0 p-0"
          />
        </div>
      );
    }

    return (
      <button
        type="button"
        onPointerDown={(e) => {
          e.preventDefault();
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // Ignore unsupported pointer capture
          }
          throttlePointerIdRef.current = e.pointerId;
          setThrottle(true);
        }}
        onPointerUp={releaseThrottle}
        onPointerCancel={releaseThrottle}
        onLostPointerCapture={releaseThrottle}
        onContextMenu={(e) => e.preventDefault()}
        style={{ touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none' }}
        aria-label="Accelerate"
        className={`touch-none select-none flex items-center justify-center bg-transparent border-0 p-0 ${sizeClasses}`}
      >
        {pedalSvg}
      </button>
    );
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-between px-3 pb-2 sm:px-6 sm:pb-4">
      {/* Left Thumb Zone */}
      <div className="pointer-events-auto flex items-end gap-2">
        {steeringMode === 'tilt' && renderBrakePedal(false)}

        {steeringMode === 'arrows' && (
          <div className="flex items-center gap-2 sm:gap-2.5">
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  // Ignore unsupported pointer capture
                }
                leftPointerIdRef.current = e.pointerId;
                raceAudio.unlock();
                setLeftDown(true);
              }}
              onPointerUp={releaseLeft}
              onPointerCancel={releaseLeft}
              onLostPointerCapture={releaseLeft}
              onContextMenu={(e) => e.preventDefault()}
              style={{ touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none' }}
              aria-label="Steer Left"
              className={`touch-none select-none w-14 h-14 sm:w-16 sm:h-16 rounded-2xl border-2 flex items-center justify-center transition-transform ${
                leftDown
                  ? 'bg-white text-slate-900 border-white scale-95'
                  : 'bg-black/55 text-white border-white/25'
              }`}
            >
              <ChevronLeft className="pointer-events-none w-8 h-8 sm:w-9 sm:h-9" />
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  // Ignore unsupported pointer capture
                }
                rightPointerIdRef.current = e.pointerId;
                raceAudio.unlock();
                setRightDown(true);
              }}
              onPointerUp={releaseRight}
              onPointerCancel={releaseRight}
              onLostPointerCapture={releaseRight}
              onContextMenu={(e) => e.preventDefault()}
              style={{ touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none' }}
              aria-label="Steer Right"
              className={`touch-none select-none w-14 h-14 sm:w-16 sm:h-16 rounded-2xl border-2 flex items-center justify-center transition-transform ${
                rightDown
                  ? 'bg-white text-slate-900 border-white scale-95'
                  : 'bg-black/55 text-white border-white/25'
              }`}
            >
              <ChevronRight className="pointer-events-none w-8 h-8 sm:w-9 sm:h-9" />
            </button>
          </div>
        )}

        {steeringMode === 'wheel' && (
          <div
            onPointerDown={handleWheelPointerDown}
            onPointerMove={handleWheelPointerMove}
            onPointerUp={handleWheelPointerUp}
            onPointerCancel={handleWheelPointerUp}
            onLostPointerCapture={handleWheelPointerUp}
            onContextMenu={(e) => e.preventDefault()}
            style={{ touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none' }}
            className="w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-black/55 border-2 border-white/25 flex items-center justify-center touch-none select-none cursor-grab active:cursor-grabbing"
          >
            <svg
              viewBox="0 0 120 120"
              className="w-20 h-20 sm:w-24 sm:h-24 transition-transform duration-75"
              style={{ transform: `rotate(${wheelAngleDeg}deg)` }}
            >
              {/* F1 Yoke Steering Wheel Vector */}
              <rect x="14" y="28" width="92" height="64" rx="18" fill="none" stroke="#e2e8f0" strokeWidth="8" />
              <rect x="34" y="38" width="52" height="44" rx="6" fill="#1e293b" stroke="#64748b" strokeWidth="2" />
              <rect x="44" y="45" width="32" height="16" rx="2" fill="#38bdf8" />
              <circle cx="44" cy="70" r="4" fill="#ef4444" />
              <circle cx="60" cy="70" r="4" fill="#facc15" />
              <circle cx="76" cy="70" r="4" fill="#22c55e" />
              {/* Center top stripe */}
              <rect x="56" y="22" width="8" height="10" rx="2" fill="#ef4444" />
            </svg>
          </div>
        )}
      </div>

      {/* Right Thumb Zone */}
      <div className="pointer-events-auto flex items-end gap-2 sm:gap-3">
        {steeringMode !== 'tilt' && renderBrakePedal(true)}
        {renderThrottlePedal()}
      </div>
    </div>
  );
});
