'use client';

import React, { useEffect } from 'react';
import Lenis from 'lenis';

let lenisInstance: Lenis | null = null;

export function scrollWithLenis(
  targetY: number,
  options?: { immediate?: boolean; duration?: number }
): boolean {
  if (!lenisInstance) return false;
  lenisInstance.scrollTo(targetY, {
    duration: options?.duration ?? 1.0,
    immediate: options?.immediate ?? false,
  });
  return true;
}

export function stopLenis(): void {
  lenisInstance?.stop();
}

export function startLenis(): void {
  lenisInstance?.start();
}

/**
 * Global RAF-driven Lenis smooth scroll controller.
 * Respects `prefers-reduced-motion: reduce` and yields cleanly in non-RAF/SSR environments.
 */
export const SmoothScroll: React.FC = () => {
  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      typeof window.requestAnimationFrame !== 'function' ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return undefined;
    }

    const lenis = new Lenis({
      duration: 1.05,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      touchMultiplier: 1.4,
    });

    lenisInstance = lenis;
    let rafId = 0;

    const raf = (time: number) => {
      lenis.raf(time);
      rafId = window.requestAnimationFrame(raf);
    };

    rafId = window.requestAnimationFrame(raf);

    return () => {
      window.cancelAnimationFrame(rafId);
      lenis.destroy();
      if (lenisInstance === lenis) {
        lenisInstance = null;
      }
    };
  }, []);

  return null;
};
