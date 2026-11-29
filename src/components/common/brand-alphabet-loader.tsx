'use client';

import * as React from 'react';
import { cn } from '@/core/utils/cn';

interface BrandAlphabetLoaderProps {
  brandName?: string;
  className?: string;
  fullScreen?: boolean;
  onReady?: () => void;
  loop?: boolean;
}

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/**
 * Ultra-minimalist luxury brand alphabet preloader.
 * Full screen, pure white background, no boxes or badges — only the brand typography
 * scrolling through the alphabet range until locking into "LEXIDO", looping smoothly
 * until the page is fully ready.
 */
export function BrandAlphabetLoader({
  brandName = 'LEXIDO',
  className,
  fullScreen = true,
  onReady,
  loop = true,
}: BrandAlphabetLoaderProps) {
  const letters = React.useMemo(() => brandName.toUpperCase().split(''), [brandName]);

  const [displayChars, setDisplayChars] = React.useState<string[]>(() =>
    letters.map(() => 'A')
  );
  const [lockedIndices, setLockedIndices] = React.useState<boolean[]>(() =>
    letters.map(() => false)
  );
  const [cycleCount, setCycleCount] = React.useState(0);

  React.useEffect(() => {
    let isCancelled = false;
    let stepCount = 0;
    const totalSlots = letters.length;

    // Reset slot states for current cycle
    setDisplayChars(letters.map(() => 'A'));
    setLockedIndices(letters.map(() => false));

    const intervalMs = 36;

    const timer = setInterval(() => {
      if (isCancelled) return;
      stepCount++;

      setDisplayChars((prev) => {
        const next = [...prev];
        let allDone = true;

        letters.forEach((targetChar, slotIndex) => {
          // Staggered threshold: slot 0 finishes earliest, slot 5 finishes last
          const minStepsBeforeLock = (slotIndex + 1) * 5;

          if (stepCount < minStepsBeforeLock) {
            // Still rolling through the alphabet range
            const currentIdx = ALPHABET.indexOf(next[slotIndex]);
            const nextAlphabetChar = ALPHABET[(currentIdx + 1) % ALPHABET.length];
            next[slotIndex] = nextAlphabetChar;
            allDone = false;
          } else {
            // Lock into the target letter
            if (next[slotIndex] !== targetChar) {
              const currentIdx = ALPHABET.indexOf(next[slotIndex]);
              const targetIdx = ALPHABET.indexOf(targetChar);

              if (currentIdx !== targetIdx) {
                const nextChar = ALPHABET[(currentIdx + 1) % ALPHABET.length];
                next[slotIndex] = nextChar;
                allDone = false;
              } else {
                next[slotIndex] = targetChar;
              }
            }
          }
        });

        // Track locked flags
        setLockedIndices(() =>
          letters.map((target, idx) => next[idx] === target && stepCount >= (idx + 1) * 5)
        );

        if (allDone && stepCount > totalSlots * 5 + 4) {
          clearInterval(timer);

          if (loop) {
            // Hold completed brand name briefly (500ms), then smoothly loop into next cipher roll
            setTimeout(() => {
              if (!isCancelled) {
                setCycleCount((c) => c + 1);
              }
            }, 550);
          } else if (onReady) {
            onReady();
          }
        }

        return next;
      });
    }, intervalMs);

    return () => {
      isCancelled = true;
      clearInterval(timer);
    };
  }, [letters, cycleCount, loop, onReady]);

  return (
    <div
      className={cn(
        'flex items-center justify-center bg-white text-black select-none z-[99999] overflow-hidden',
        fullScreen
          ? 'fixed inset-0 w-screen h-screen'
          : 'w-full min-h-[85vh]',
        className
      )}
      role="status"
      aria-label={`Loading ${brandName}`}
    >
      {/* Pure Typographic Brand Name Only */}
      <div className="flex items-center justify-center tracking-[0.25em] sm:tracking-[0.3em] md:tracking-[0.35em] pl-[0.25em] sm:pl-[0.3em] md:pl-[0.35em]">
        {letters.map((_, index) => {
          const currentChar = displayChars[index] || 'A';
          const isLocked = lockedIndices[index];

          return (
            <span
              key={index}
              className={cn(
                'inline-block font-heading font-black text-4xl sm:text-7xl md:text-8xl lg:text-9xl transition-colors duration-150',
                isLocked ? 'text-black opacity-100' : 'text-neutral-300 opacity-60'
              )}
            >
              {currentChar}
            </span>
          );
        })}
      </div>
    </div>
  );
}

export default BrandAlphabetLoader;
