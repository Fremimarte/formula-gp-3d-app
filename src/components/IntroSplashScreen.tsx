import { useEffect, useRef, useState } from 'react';

interface IntroSplashScreenProps {
  loadingText: string;
  isSceneReady?: boolean;
  minDurationMs?: number;
  fallbackTimeoutMs?: number;
  onReveal?: () => void;
  onComplete: () => void;
}

export function IntroSplashScreen({
  loadingText,
  isSceneReady = true,
  minDurationMs = 10000,
  fallbackTimeoutMs = 16000,
  onReveal,
  onComplete,
}: IntroSplashScreenProps) {
  const [barFilled, setBarFilled] = useState(false);
  const [fadingOut, setFadingOut] = useState(false);
  const onRevealRef = useRef(onReveal);
  const onCompleteRef = useRef(onComplete);
  const minElapsedRef = useRef(false);
  const readyRef = useRef(isSceneReady);
  const finishingRef = useRef(false);
  const fadeDoneTimerRef = useRef<number | null>(null);

  onRevealRef.current = onReveal;
  onCompleteRef.current = onComplete;

  const triggerFinishRef = useRef<() => void>(() => {});
  triggerFinishRef.current = () => {
    if (finishingRef.current) return;
    finishingRef.current = true;
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const fadeDurationMs = prefersReducedMotion ? 100 : 400;

    onRevealRef.current?.();
    setFadingOut(true);
    fadeDoneTimerRef.current = window.setTimeout(() => {
      onCompleteRef.current();
    }, fadeDurationMs);
  };

  useEffect(() => {
    readyRef.current = isSceneReady;
    if (isSceneReady && minElapsedRef.current && !finishingRef.current) {
      triggerFinishRef.current();
    }
  }, [isSceneReady]);

  useEffect(() => {
    const rafId = requestAnimationFrame(() => {
      setBarFilled(true);
    });

    const minTimer = window.setTimeout(() => {
      minElapsedRef.current = true;
      if (readyRef.current) {
        triggerFinishRef.current();
      }
    }, minDurationMs);

    const safeFallbackMs = Math.max(minDurationMs + 1000, fallbackTimeoutMs);
    const fallbackTimer = window.setTimeout(() => {
      triggerFinishRef.current();
    }, safeFallbackMs);

    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(minTimer);
      window.clearTimeout(fallbackTimer);
      if (fadeDoneTimerRef.current !== null) {
        window.clearTimeout(fadeDoneTimerRef.current);
        fadeDoneTimerRef.current = null;
      }
    };
  }, [minDurationMs, fallbackTimeoutMs]);

  return (
    <div
      aria-label="Fremigames"
      className={`absolute inset-0 z-50 w-full h-full select-none flex flex-col items-center justify-center bg-[#16191d] bg-[radial-gradient(circle_at_50%_44%,#22262b_0%,#171a1e_52%,#101215_100%)] transition-opacity duration-400 ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Centered Studio Emblem & Wordmark */}
      <div className="flex flex-col items-center justify-center px-6 pb-8">
        <img
          src="/assets/aistudio/1797006619899_a7b5ee80.png"
          alt="Fremigames"
          draggable={false}
          className="w-[69px] h-[69px] sm:w-[96px] sm:h-[96px] object-contain [image-rendering:pixelated] drop-shadow-[0_7px_13px_rgba(0,0,0,0.75)]"
        />

        <div className="mt-2.5 sm:mt-3 text-center">
          <div className="font-display font-bold tracking-[0.14em] text-[12px] sm:text-[17px] text-[#edf1f5] leading-none uppercase drop-shadow-[0_1px_5px_rgba(0,0,0,0.5)]">
            FREMIGAMES
          </div>
        </div>
      </div>

      {/* Bottom Sleek Progress Indicator */}
      <div className="absolute bottom-6 sm:bottom-8 inset-x-0 flex flex-col items-center">
        <div className="w-32 sm:w-40 h-[3px] rounded-full bg-white/15 overflow-hidden">
          <div
            className={`h-full rounded-full bg-[#e2e8f0] transition-[width] duration-[9500ms] ease-out ${
              barFilled ? 'w-full' : 'w-0'
            }`}
          />
        </div>
        <div className="mt-2 font-display text-[9px] sm:text-[10px] font-semibold tracking-[0.22em] text-[#8b949e] uppercase">
          {loadingText}...
        </div>
      </div>
    </div>
  );
}
