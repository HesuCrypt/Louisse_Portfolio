import React, { Suspense, lazy, useEffect } from 'react';
import { Hero } from '../sections/Hero';
import { StatsRibbon } from '../sections/StatsRibbon';

const loadBelowFold = () =>
  import('./BelowFoldSections').then((m) => ({ default: m.BelowFoldSections }));

const BelowFoldSections = lazy(loadBelowFold);

export const HomePage: React.FC = () => {
  // Preload below-the-fold chunk right after first paint so builder refs are ready early
  useEffect(() => {
    void loadBelowFold();
  }, []);

  return (
    <div data-home-page="true">
      <Hero />
      <StatsRibbon />
      <Suspense fallback={<div className="min-h-screen" aria-hidden="true" />}>
        <BelowFoldSections />
      </Suspense>
    </div>
  );
};
