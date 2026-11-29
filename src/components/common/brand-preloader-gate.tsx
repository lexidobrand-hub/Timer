'use client';

import * as React from 'react';
import { BrandAlphabetLoader } from './brand-alphabet-loader';

export interface BrandPreloaderGateProps {
  children?: React.ReactNode;
  brandName?: string;
  minDurationMs?: number;
}

/**
 * Global Storefront Preloader Gate.
 * Displays the minimalist pure white kinetic alphabet brand loader on cold page visits,
 * preventing blank white flashes, unstyled content, or layout popping.
 * Smoothly dissolves once client-side hydration and DOM readiness complete.
 */
export function BrandPreloaderGate({
  children,
  brandName = 'LEXIDO',
  minDurationMs = 1200,
}: BrandPreloaderGateProps) {
  const [isReady, setIsReady] = React.useState(false);
  const [isRendered, setIsRendered] = React.useState(true);

  React.useEffect(() => {
    // Check whether this session already viewed the intro in this tab to avoid fatigue on every internal link
    const hasSeenIntro = typeof window !== 'undefined' ? sessionStorage.getItem('lexido_preloader_seen') : null;
    
    // For initial landing, ensure user experiences at least one smooth brand reveal
    const delay = hasSeenIntro ? 500 : minDurationMs;

    const timer = setTimeout(() => {
      setIsReady(true);
      try {
        sessionStorage.setItem('lexido_preloader_seen', 'true');
      } catch {
        // Ignore sessionStorage restrictions
      }
    }, delay);

    return () => clearTimeout(timer);
  }, [minDurationMs]);

  // Completely unmount the preloader overlay after the CSS fade-out transition concludes
  const handleTransitionEnd = () => {
    if (isReady) {
      setIsRendered(false);
    }
  };

  return (
    <>
      {children}

      {isRendered && (
        <div
          onTransitionEnd={handleTransitionEnd}
          className={`fixed inset-0 w-screen h-screen bg-white z-[99999] transition-all duration-700 ease-out ${
            isReady ? 'opacity-0 pointer-events-none scale-101' : 'opacity-100'
          }`}
          aria-hidden={isReady}
        >
          <BrandAlphabetLoader
            brandName={brandName}
            fullScreen={true}
            loop={!isReady}
          />
        </div>
      )}
    </>
  );
}

export default BrandPreloaderGate;
