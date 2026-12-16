import React, { Suspense, lazy } from 'react';
import { Hero } from '../sections/Hero';
import { StatsRibbon } from '../sections/StatsRibbon';

const BelowFoldSections = lazy(() =>
  import('./BelowFoldSections').then((m) => ({ default: m.BelowFoldSections }))
);

export const HomePage: React.FC = () => {
  return (
    <>
      <Hero />
      <StatsRibbon />
      <Suspense fallback={<div className="min-h-screen" aria-hidden="true" />}>
        <BelowFoldSections />
      </Suspense>
    </>
  );
};
