import { useEffect, useRef, useState } from 'react';

interface IntroSplashScreenProps {
  loadingText: string;
  onComplete: () => void;
}

export function IntroSplashScreen({ loadingText, onComplete }: IntroSplashScreenProps) {
  const [barFilled, setBarFilled] = useState(false);
  const [fadingOut, setFadingOut] = useState(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const rafId = requestAnimationFrame(() => {
      setBarFilled(true);
    });

    const fadeMs = 5000;
    const doneMs = prefersReducedMotion ? 5100 : 5400;

    const fadeTimer = window.setTimeout(() => {
      setFadingOut(true);
    }, fadeMs);

    const completeTimer = window.setTimeout(() => {
      onCompleteRef.current();
    }, doneMs);

    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(fadeTimer);
      window.clearTimeout(completeTimer);
    };
  }, []);

  return (
    <div
      aria-label="Fremigames"
      className={`relative w-full h-full select-none flex flex-col items-center justify-center bg-[#16191d] bg-[radial-gradient(circle_at_50%_44%,#22262b_0%,#171a1e_52%,#101215_100%)] transition-opacity duration-400 ${
        fadingOut ? 'opacity-0' : 'opacity-100'
      }`}
    >
      {/* Centered Studio Emblem & Wordmark */}
      <div className="flex flex-col items-center justify-center px-6 pb-8">
        <img
          src="/assets/aistudio/1797006619899_a7b5ee80.png"
          alt="Fremigames"
          draggable={false}
          className="w-[138px] h-[138px] sm:w-[192px] sm:h-[192px] object-contain [image-rendering:pixelated] drop-shadow-[0_14px_26px_rgba(0,0,0,0.75)]"
        />

        <div className="mt-5 sm:mt-6 text-center">
          <div className="font-display font-bold tracking-[0.14em] text-[24px] sm:text-[34px] text-[#edf1f5] leading-none uppercase drop-shadow-[0_2px_10px_rgba(0,0,0,0.5)]">
            FREMIGAMES
          </div>
        </div>
      </div>

      {/* Bottom Sleek Progress Indicator */}
      <div className="absolute bottom-6 sm:bottom-8 inset-x-0 flex flex-col items-center">
        <div className="w-32 sm:w-40 h-[3px] rounded-full bg-white/15 overflow-hidden">
          <div
            className={`h-full rounded-full bg-[#e2e8f0] transition-[width] duration-[4900ms] ease-out ${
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
