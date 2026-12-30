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

const MAX_WHEEL_DEG = 95;
const MAX_WHEEL_RAD = (MAX_WHEEL_DEG * Math.PI) / 180;
const MIN_ANGLE_RADIUS_PX = 18;
const INNER_DRAG_PX_PER_RAD = 52;
const MAX_FRAME_DELTA_RAD = 0.65;
const WHEEL_ROTATION_GAIN = 1.0;
const STEER_DEADZONE_NORM = 0.045;
const WHEEL_DRAG_SMOOTH_RATE = 26;
const WHEEL_RETURN_SMOOTH_RATE = 13;

export const TouchControls = memo(function TouchControls({
  steeringMode,
  inputRef,
  isCssRotated = false,
  steerResetToken,
  onSteerChange,
}: TouchControlsProps) {
  const [wheelGrabbed, setWheelGrabbed] = useState(false);
  const wheelSvgRef = useRef<SVGSVGElement | null>(null);
  const wheelCenterRef = useRef<{ x: number; y: number } | null>(null);
  const wheelPointerIdRef = useRef<number | null>(null);
  const wheelLastLocalRef = useRef<{ x: number; y: number; angle: number | null } | null>(null);
  const wheelTargetRadRef = useRef(0);
  const wheelCurrentRadRef = useRef(0);
  const wheelRafRef = useRef<number | null>(null);
  const wheelLastTickMsRef = useRef(0);
  const wheelIsDraggingRef = useRef(false);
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

  const applyWheelVisualAndSteer = (rad: number) => {
    const clampedRad = Math.max(-MAX_WHEEL_RAD, Math.min(MAX_WHEEL_RAD, rad));
    wheelCurrentRadRef.current = clampedRad;
    if (wheelSvgRef.current) {
      const deg = (clampedRad * 180) / Math.PI;
      wheelSvgRef.current.style.transform = `rotate(${deg.toFixed(2)}deg)`;
    }
    const norm = clampedRad / MAX_WHEEL_RAD;
    const absNorm = Math.abs(norm);
    const activeNorm =
      absNorm <= STEER_DEADZONE_NORM
        ? 0
        : (absNorm - STEER_DEADZONE_NORM) / (1 - STEER_DEADZONE_NORM);
    const progressive = Math.sign(norm) * Math.pow(activeNorm, 1.12);
    onSteerChange('wheel', progressive);
  };

  const stopWheelLoop = () => {
    if (wheelRafRef.current !== null) {
      cancelAnimationFrame(wheelRafRef.current);
      wheelRafRef.current = null;
    }
  };

  const startWheelLoop = () => {
    if (wheelRafRef.current !== null) return;
    wheelLastTickMsRef.current = performance.now();
    const step = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - wheelLastTickMsRef.current) / 1000));
      wheelLastTickMsRef.current = now;

      const target = wheelTargetRadRef.current;
      const current = wheelCurrentRadRef.current;
      const rate = wheelIsDraggingRef.current ? WHEEL_DRAG_SMOOTH_RATE : WHEEL_RETURN_SMOOTH_RATE;
      const alpha = 1 - Math.exp(-rate * dt);
      const next = current + (target - current) * alpha;
      const remaining = Math.abs(target - next);

      if (!wheelIsDraggingRef.current && target === 0 && remaining < 0.004) {
        wheelRafRef.current = null;
        applyWheelVisualAndSteer(0);
        return;
      }

      if (wheelIsDraggingRef.current && remaining < 0.0015) {
        applyWheelVisualAndSteer(target);
      } else {
        applyWheelVisualAndSteer(next);
      }

      wheelRafRef.current = requestAnimationFrame(step);
    };
    wheelRafRef.current = requestAnimationFrame(step);
  };

  const releaseWheelSmooth = () => {
    wheelPointerIdRef.current = null;
    wheelCenterRef.current = null;
    wheelLastLocalRef.current = null;
    wheelIsDraggingRef.current = false;
    wheelTargetRadRef.current = 0;
    setWheelGrabbed(false);
    startWheelLoop();
  };

  const resetWheelImmediate = () => {
    stopWheelLoop();
    wheelPointerIdRef.current = null;
    wheelCenterRef.current = null;
    wheelLastLocalRef.current = null;
    wheelIsDraggingRef.current = false;
    wheelTargetRadRef.current = 0;
    setWheelGrabbed(false);
    applyWheelVisualAndSteer(0);
  };

  // Safety cleanup: global window/document listeners & reset tokens ensure controls never stick
  useEffect(() => {
    const releaseSteering = () => {
      leftPointerIdRef.current = null;
      rightPointerIdRef.current = null;
      setLeftDown(false);
      setRightDown(false);
      onSteerChange('arrows', 0);
      resetWheelImmediate();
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
        releaseWheelSmooth();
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

  const getWheelLocalCoords = (clientX: number, clientY: number) => {
    const center = wheelCenterRef.current;
    if (!center) return null;
    if (isCssRotated) {
      return {
        x: clientY - center.y,
        y: -(clientX - center.x),
      };
    }
    return {
      x: clientX - center.x,
      y: clientY - center.y,
    };
  };

  const handleWheelPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (wheelPointerIdRef.current !== null && wheelPointerIdRef.current !== e.pointerId) return;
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
    const local = getWheelLocalCoords(e.clientX, e.clientY);
    if (local) {
      const dist = Math.hypot(local.x, local.y);
      wheelLastLocalRef.current = {
        x: local.x,
        y: local.y,
        angle: dist >= MIN_ANGLE_RADIUS_PX ? Math.atan2(local.y, local.x) : null,
      };
    } else {
      wheelLastLocalRef.current = null;
    }
    // Anchor target at current visual angle so grabbing mid-return never snaps
    wheelTargetRadRef.current = wheelCurrentRadRef.current;
    wheelIsDraggingRef.current = true;
    setWheelGrabbed(true);
    startWheelLoop();
  };

  const handleWheelPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (wheelPointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    const local = getWheelLocalCoords(e.clientX, e.clientY);
    const prev = wheelLastLocalRef.current;
    if (!local || !prev) return;

    const prevDist = Math.hypot(prev.x, prev.y);
    const currDist = Math.hypot(local.x, local.y);
    let deltaRad = 0;

    if (
      currDist >= MIN_ANGLE_RADIUS_PX &&
      prevDist >= MIN_ANGLE_RADIUS_PX &&
      prev.angle !== null
    ) {
      const currAngle = Math.atan2(local.y, local.x);
      let rawDelta = currAngle - prev.angle;
      while (rawDelta > Math.PI) rawDelta -= Math.PI * 2;
      while (rawDelta < -Math.PI) rawDelta += Math.PI * 2;
      const clampedDelta = Math.max(-MAX_FRAME_DELTA_RAD, Math.min(MAX_FRAME_DELTA_RAD, rawDelta));
      deltaRad = clampedDelta * WHEEL_ROTATION_GAIN;
      wheelLastLocalRef.current = { x: local.x, y: local.y, angle: currAngle };
    } else {
      // Smooth relative horizontal drag through center so crossing halves never flips direction
      const dx = local.x - prev.x;
      const clampedDelta = Math.max(
        -MAX_FRAME_DELTA_RAD,
        Math.min(MAX_FRAME_DELTA_RAD, dx / INNER_DRAG_PX_PER_RAD)
      );
      deltaRad = clampedDelta;
      wheelLastLocalRef.current = {
        x: local.x,
        y: local.y,
        angle: currDist >= MIN_ANGLE_RADIUS_PX ? Math.atan2(local.y, local.x) : null,
      };
    }

    wheelTargetRadRef.current = Math.max(
      -MAX_WHEEL_RAD,
      Math.min(MAX_WHEEL_RAD, wheelTargetRadRef.current + deltaRad)
    );
    startWheelLoop();
  };

  const handleWheelPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    releasePointerSafely(e.currentTarget, e.pointerId);
    if (wheelPointerIdRef.current === e.pointerId) {
      releaseWheelSmooth();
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
            aria-label="Steering Wheel"
            className="relative w-[124px] h-[112px] sm:w-[144px] sm:h-[130px] flex items-center justify-center touch-none select-none cursor-grab active:cursor-grabbing bg-transparent overflow-visible"
          >
            <svg
              ref={wheelSvgRef}
              viewBox="0 0 140 100"
              fill="none"
              aria-hidden="true"
              className="pointer-events-none w-[114px] h-[82px] sm:w-[132px] sm:h-[94px] overflow-visible"
              style={{ transform: 'rotate(0deg)', transformOrigin: 'center center', willChange: 'transform' }}
            >
              {/* Symmetric open-bottom semi-transparent dark F1 steering wheel body with reinforced upper-lateral flanges (mirrored around x=70) */}
              <path
                d="M70 21 H105 C117.5 21 124.5 28 126.5 40 L128.8 66 C129.5 73.5 126.5 78 121 78 C115.5 78 112.5 73.5 112.5 66 V46.75 C112.5 44.68 110.82 43 108.75 43 C106.68 43 105 44.68 105 46.75 V66.5 C105 70.2 102.2 72.5 98.5 72.5 H41.5 C37.8 72.5 35 70.2 35 66.5 V46.75 C35 44.68 33.32 43 31.25 43 C29.18 43 27.5 44.68 27.5 46.75 V66 C27.5 73.5 24.5 78 19 78 C13.5 78 10.5 73.5 11.2 66 L13.5 40 C15.5 28 22.5 21 35 21 Z"
                fill="rgba(15, 18, 24, 0.72)"
                stroke={wheelGrabbed ? 'rgba(255, 255, 255, 0.30)' : 'rgba(255, 255, 255, 0.16)'}
                strokeWidth="1.05"
                strokeLinejoin="round"
              />

              {/* Minimal top-dead-center red alignment marker */}
              <rect x="66" y="14.5" width="8" height="11" rx="2" fill="#ef4444" />

              {/* Central slate hub panel */}
              <rect
                x="43"
                y="30"
                width="54"
                height="41"
                rx="6"
                fill="#1e293b"
                stroke={wheelGrabbed ? '#94a3b8' : '#64748b'}
                strokeWidth="2.2"
              />

              {/* Simple bright cyan central screen */}
              <rect x="53" y="36.5" width="34" height="15.5" rx="2.2" fill="#38bdf8" />

              {/* Three simple colored indicator dots */}
              <circle cx="54" cy="61.5" r="3.9" fill="#ef4444" />
              <circle cx="70" cy="61.5" r="3.9" fill="#facc15" />
              <circle cx="86" cy="61.5" r="3.9" fill="#22c55e" />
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
