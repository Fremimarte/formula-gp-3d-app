import { RotateCw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import fremigamesLogoSrc from '../assets/fremigames-logo.png';

// Eagerly decode the inlined splash logo at module load so frame 1 is ready immediately
let cachedLogoDecoded = false;
let preloadedLogoImg: HTMLImageElement | null = null;
if (typeof Image !== 'undefined') {
  preloadedLogoImg = new Image();
  preloadedLogoImg.decoding = 'sync';
  preloadedLogoImg.src = fremigamesLogoSrc;
  if (preloadedLogoImg.complete && preloadedLogoImg.naturalWidth > 0) {
    cachedLogoDecoded = true;
  } else if (typeof preloadedLogoImg.decode === 'function') {
    preloadedLogoImg
      .decode()
      .then(() => {
        cachedLogoDecoded = true;
      })
      .catch(() => {
        cachedLogoDecoded = true;
      });
  }
}

interface IntroSplashScreenProps {
  loadingText: string;
  isSceneReady?: boolean;
  hasInitError?: boolean;
  fallbackTimeoutMs?: number;
  retryLabel?: string;
  continueLabel?: string;
  timeoutHint?: string;
  onRetry?: () => void;
  onReveal?: () => void;
  onComplete: () => void;
}

export function IntroSplashScreen({
  loadingText,
  isSceneReady = false,
  hasInitError = false,
  fallbackTimeoutMs = 18000,
  retryLabel = 'REINTENTAR',
  continueLabel = 'ENTRAR',
  timeoutHint = 'La vista 3D está tardando más de lo normal.',
  onRetry,
  onReveal,
  onComplete,
}: IntroSplashScreenProps) {
  const [fadingOut, setFadingOut] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const [attemptNonce, setAttemptNonce] = useState(0);
  const [logoReady, setLogoReady] = useState<boolean>(
    () => cachedLogoDecoded || Boolean(preloadedLogoImg?.complete && preloadedLogoImg.naturalWidth > 0)
  );
  const logoImgRef = useRef<HTMLImageElement | null>(null);
  const onRevealRef = useRef(onReveal);
  const onCompleteRef = useRef(onComplete);
  const finishingRef = useRef(false);
  const fadeDoneTimerRef = useRef<number | null>(null);

  onRevealRef.current = onReveal;
  onCompleteRef.current = onComplete;

  // Ensure logo, FREMIGAMES wordmark, and progress bar reveal on the exact same decoded frame
  useEffect(() => {
    if (logoReady) return;
    let active = true;
    const markReady = () => {
      cachedLogoDecoded = true;
      if (active) setLogoReady(true);
    };

    const el = logoImgRef.current ?? preloadedLogoImg;
    if (el && el.complete && el.naturalWidth > 0) {
      markReady();
      return;
    }

    if (el && typeof el.decode === 'function') {
      el.decode().then(markReady).catch(markReady);
    }

    // Safety cap so splash content is never held invisible by a stalled decode promise
    const capTimer = window.setTimeout(markReady, 120);
    return () => {
      active = false;
      window.clearTimeout(capTimer);
    };
  }, [logoReady]);

  const triggerFinishRef = useRef<() => void>(() => {});
  triggerFinishRef.current = () => {
    if (finishingRef.current) return;
    finishingRef.current = true;
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const fadeDurationMs = prefersReducedMotion ? 100 : 320;

    onRevealRef.current?.();
    setFadingOut(true);
    fadeDoneTimerRef.current = window.setTimeout(() => {
      onCompleteRef.current();
    }, fadeDurationMs);
  };

  // Transition immediately once the real 3D lobby scene signals its first rendered frame
  useEffect(() => {
    if (isSceneReady && !finishingRef.current) {
      setTimedOut(false);
      triggerFinishRef.current();
    }
  }, [isSceneReady]);

  // Safety fallback timeout (15-20s default 18s) if WebGL or assets stall
  useEffect(() => {
    if (isSceneReady || finishingRef.current) return;
    setTimedOut(false);
    const fallbackTimer = window.setTimeout(() => {
      if (!finishingRef.current) {
        setTimedOut(true);
      }
    }, fallbackTimeoutMs);

    return () => {
      window.clearTimeout(fallbackTimer);
    };
  }, [fallbackTimeoutMs, isSceneReady, attemptNonce]);

  useEffect(() => {
    return () => {
      if (fadeDoneTimerRef.current !== null) {
        window.clearTimeout(fadeDoneTimerRef.current);
        fadeDoneTimerRef.current = null;
      }
    };
  }, []);

  const showRecovery = (timedOut || hasInitError) && !isSceneReady && !fadingOut;

  const handleRetry = () => {
    setTimedOut(false);
    setAttemptNonce((n) => n + 1);
    onRetry?.();
  };

  const handleContinue = () => {
    triggerFinishRef.current();
  };

  return (
    <div
      aria-label="Fremigames"
      className={`absolute inset-0 z-50 w-full h-full select-none flex flex-col items-center justify-center bg-[#16191d] bg-[radial-gradient(circle_at_50%_44%,#22262b_0%,#171a1e_52%,#101215_100%)] transition-opacity duration-300 ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Unified Splash Content: emblem, wordmark, and loading bar appear in the exact same frame */}
      <div
        className={`relative w-full h-full flex flex-col items-center justify-center ${
          logoReady ? 'opacity-100' : 'opacity-0'
        }`}
      >
        {/* Centered Studio Emblem & Wordmark */}
        <div className="flex flex-col items-center justify-center px-6 pb-10">
          <img
            ref={logoImgRef}
            src={fremigamesLogoSrc}
            alt="Fremigames"
            width={96}
            height={96}
            loading="eager"
            decoding="sync"
            fetchPriority="high"
            draggable={false}
            onLoad={() => {
              cachedLogoDecoded = true;
              if (!logoReady) setLogoReady(true);
            }}
            onError={() => {
              cachedLogoDecoded = true;
              if (!logoReady) setLogoReady(true);
            }}
            className="w-[69px] h-[69px] sm:w-[96px] sm:h-[96px] object-contain [image-rendering:pixelated] drop-shadow-[0_7px_13px_rgba(0,0,0,0.75)]"
          />

          <div className="mt-2.5 sm:mt-3 text-center">
            <div className="font-display font-bold tracking-[0.14em] text-[12px] sm:text-[17px] text-[#edf1f5] leading-none uppercase drop-shadow-[0_1px_5px_rgba(0,0,0,0.5)]">
              FREMIGAMES
            </div>
          </div>
        </div>

        {/* Bottom Real-Load Indicator or Recovery Actions */}
        <div className="absolute bottom-6 sm:bottom-8 inset-x-0 flex flex-col items-center px-4">
          {showRecovery ? (
            <div className="flex flex-col items-center gap-2.5 max-w-xs text-center">
              <div className="font-display text-[10px] sm:text-xs font-semibold tracking-wide text-slate-300">
                {timeoutHint}
              </div>
              <div className="flex items-center gap-2">
                {onRetry && (
                  <button
                    type="button"
                    onPointerDown={handleRetry}
                    onClick={handleRetry}
                    className="touch-manipulation inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/12 hover:bg-white/20 border border-white/25 font-display text-[11px] font-bold tracking-wider text-white uppercase cursor-pointer"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                    <span>{retryLabel}</span>
                  </button>
                )}
                <button
                  type="button"
                  onPointerDown={handleContinue}
                  onClick={handleContinue}
                  className="touch-manipulation inline-flex items-center px-4 py-2 rounded-lg bg-gradient-to-r from-[#ff4500] to-[#ff6a00] hover:brightness-110 font-display text-[11px] font-black italic tracking-wider text-white uppercase shadow cursor-pointer"
                >
                  {continueLabel}
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="w-32 sm:w-40 h-[3px] rounded-full bg-white/15 overflow-hidden">
                <div className="h-full rounded-full bg-[#e2e8f0] splash-indeterminate-bar" />
              </div>
              <div className="mt-2 font-display text-[9px] sm:text-[10px] font-semibold tracking-[0.22em] text-[#8b949e] uppercase">
                {loadingText}...
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
