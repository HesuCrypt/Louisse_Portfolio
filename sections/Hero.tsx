import React from 'react';
import { Container } from '../ui/Container';
import { LocalTime } from '../ui/LocalTime';
import { CyberOrb } from '../ui/CyberOrb';
import { profile } from '../data/profile';
import { scrollToSection } from '../utils/routing';
import { sound } from '../utils/sound';
import { ArrowUpRight, ArrowRight, Cpu, Download, Globe, Sparkles } from 'lucide-react';
import { BuildItem } from '../components/builder/BuildItem';

const heroPillars = [
  { label: 'Websites & Storefronts', target: 'projects', icon: Globe },
  { label: 'AI Workflows & Agents', target: 'capabilities', icon: Cpu },
  { label: 'Interactive Products', target: 'projects', icon: Sparkles },
] as const;

const HEADING_1 = 'Websites that convert.';
const HEADING_2 = 'AI systems that scale.';

/**
 * Every node below is real DOM that keeps its layout box from first paint.
 * <BuildItem> only controls WHEN it becomes visible: the autonomous cursor
 * measures each wrapper with getBoundingClientRect() and performs that item's
 * gesture (frame / type / stamp) before revealing it. Orders are the sequence.
 */
export const Hero: React.FC = () => {
  return (
    <section id="top" className="relative overflow-hidden scroll-mt-[var(--topbar-h)]">
      {/* Subtle engineered measurement grid */}
      <div
        aria-hidden="true"
        className="bg-grid grid-drift mask-fade-b pointer-events-none absolute inset-0 opacity-40"
      />

      <Container className="relative">
        {/* Status bar: dot + tag stamped left, live clock stamped right */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line/80 py-3.5 font-mono text-2xs tracking-wider2 text-fg-dim uppercase">
          <BuildItem
            id="hero-status-tag"
            section="hero"
            order={30}
            type="stamp"
            origin="left center"
            className="flex flex-wrap items-center gap-3"
          >
            <span className="flex items-center gap-2 text-fg-muted">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              <span>Available for projects</span>
            </span>

            <span className="hidden h-1 w-1 rounded-full bg-line-strong sm:inline" />

            <span className="hidden text-fg-dim sm:inline">Web &amp; AI Implementation Specialist</span>
          </BuildItem>

          <BuildItem
            id="hero-status-clock"
            section="hero"
            order={31}
            type="stamp"
            origin="right center"
            className="text-fg-dim"
          >
            Philippines &middot; <LocalTime showZone={false} /> PHT
          </BuildItem>
        </div>

        {/* Hero Main Content Row */}
        <div className="grid grid-cols-1 items-center gap-12 py-14 md:py-20 lg:grid-cols-12 lg:gap-10 lg:py-24 xl:py-28">
          {/* Left Column: Headline, Subtext, CTAs */}
          <div className="lg:col-span-7 xl:col-span-7">
            <h1 className="font-sans text-[clamp(2.5rem,5.2vw,4.4rem)] leading-[1.06] font-bold tracking-[-0.035em] text-fg">
              <BuildItem
                as="span"
                id="hero-heading-1"
                section="hero"
                order={40}
                type="typewriter"
                content={HEADING_1}
                className="block"
              />
              <BuildItem
                as="span"
                id="hero-heading-2"
                section="hero"
                order={41}
                type="typewriter"
                content={HEADING_2}
                textAccent={{ from: HEADING_2.length - 1, className: 'text-emerald-400' }}
                className="block"
              />
            </h1>

            <BuildItem
              as="p"
              id="hero-subtext"
              section="hero"
              order={42}
              type="frame"
              className="mt-6 max-w-[46ch] text-[1rem] leading-[1.7] text-fg-muted md:text-[1.08rem]"
            >
              I help founders and businesses build fast websites, storefronts, and AI workflows that bring in customers, save hours of manual work, and grow without headaches.
            </BuildItem>

            {/* Primary Action Row: each control is stamped in turn */}
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <BuildItem
                as="span"
                id="hero-cta-work"
                section="hero"
                order={50}
                type="stamp"
                className="inline-flex"
              >
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    scrollToSection('projects');
                  }}
                  className="group inline-flex cursor-pointer items-center gap-2.5 rounded-full bg-paper px-6 py-3 font-sans text-xs font-semibold tracking-[-0.01em] text-ink shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.65),0_6px_20px_-6px_rgba(16,185,129,0.28)] transition-all duration-200 hover:bg-fg/90 active:scale-[0.97]"
                >
                  <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
                  <span>View My Work</span>
                  <ArrowUpRight
                    size={14}
                    className="transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  />
                </button>
              </BuildItem>

              <BuildItem
                as="span"
                id="hero-cta-talk"
                section="hero"
                order={51}
                type="stamp"
                className="inline-flex"
              >
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    scrollToSection('contact');
                  }}
                  className="group inline-flex cursor-pointer items-center gap-2 px-3 py-2.5 font-sans text-xs font-medium text-fg transition-colors hover:text-fg-muted"
                >
                  <span>Let&apos;s Talk</span>
                  <ArrowRight
                    size={14}
                    className="transition-transform duration-200 group-hover:translate-x-1"
                  />
                </button>
              </BuildItem>

              <BuildItem
                as="span"
                id="hero-cta-resume"
                section="hero"
                order={52}
                type="stamp"
                className="inline-flex"
              >
                <a
                  href="/resume.pdf"
                  download="Louisse_Dominique_Bertillo_Resume.pdf"
                  onClick={() => sound.playClick()}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-4 py-2.5 font-sans text-xs font-medium text-fg-muted shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.16)] backdrop-blur-md transition-all duration-200 hover:border-white/30 hover:bg-white/[0.1] hover:text-fg active:scale-[0.97]"
                >
                  <Download size={12} />
                  <span>Resume</span>
                </a>
              </BuildItem>
            </div>

            {/* Interactive Pillar Pills (replaces redundant stack row) */}
            <div className="mt-8 flex flex-wrap items-center gap-2">
              {heroPillars.map((pillar, index) => {
                const Icon = pillar.icon;
                return (
                  <BuildItem
                    as="span"
                    key={pillar.label}
                    id={`hero-pillar-${index}`}
                    section="hero"
                    order={60 + index}
                    type="stamp"
                    className="inline-flex"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        sound.playClick();
                        scrollToSection(pillar.target);
                      }}
                      className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3.5 py-1.5 font-sans text-xs text-fg-muted transition-all duration-200 hover:border-emerald-400/40 hover:bg-emerald-950/20 hover:text-fg active:scale-[0.97]"
                    >
                      <Icon size={12} className="text-emerald-400" />
                      <span>{pillar.label}</span>
                    </button>
                  </BuildItem>
                );
              })}
            </div>
          </div>

          {/* Right Column: 3D Neural Core canvas */}
          <div className="flex flex-col items-center justify-center lg:col-span-5 xl:col-span-5">
            <BuildItem
              id="hero-neural-core"
              section="hero"
              order={70}
              type="frame"
              accent="cyan"
              className="w-full"
            >
              <CyberOrb className="w-full" />
            </BuildItem>
          </div>
        </div>
      </Container>
    </section>
  );
};
