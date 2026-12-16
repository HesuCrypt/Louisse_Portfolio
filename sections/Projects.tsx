import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { Container } from '../ui/Container';
import { SectionHeader } from '../ui/SectionHeader';
import { H3 } from '../ui/Text';
import { featured } from '../data/featured';
import { projects as projectCatalog } from '../data/projects';
import { sectionMeta } from '../data/sections';
import { containerVariants, itemVariants } from '../motion/variants';
import { sound } from '../utils/sound';
import { BuildItem } from '../components/builder/BuildItem';
import { ProjectCaseDrawer, type ProjectCaseStudy } from '../ui/ProjectCaseDrawer';
import { ArrowUpRight, ChevronRight, Gamepad2, Play, Quote } from 'lucide-react';

interface PlayableGame {
  id: string;
  title: string;
  subtitle: string;
  genre: string;
  mode: string;
  description: string;
  highlights: string[];
  tech: string[];
  url: string;
  displayUrl: string;
}

const playableGames: PlayableGame[] = [
  {
    id: 'executive-order-zero',
    title: 'Executive Order: Zero',
    subtitle: 'Presidential Zombie Survival',
    genre: '3D Tactical Survival',
    mode: '6-Act Campaign + D.C. Sandbox',
    description:
      'Lead the President and 5 Secret Service agents through a 6-act tactical zombie survival campaign or open-world Washington D.C. sandbox with Build 42-style medical mechanics and drivable vehicles.',
    highlights: ['5-Agent Squad Command', 'Drivable Vehicles', 'Medical Survival System'],
    tech: ['Three.js', 'TypeScript', 'WebGL', 'Squad AI'],
    url: 'https://presidentorder.vercel.app/',
    displayUrl: 'presidentorder.vercel.app',
  },
  {
    id: 'cubao-shift',
    title: 'Cubao Shift',
    subtitle: 'Metro Manila Taxi Dispatch Sim',
    genre: '2D Arcade Driving / PWA',
    mode: 'Socorro District · Live Dispatch',
    description:
      'Navigate late-afternoon Cubao, Quezon City streets—accepting passenger dispatches from Farmers Market to Cubao Busport with live route previews, goal tracking, and mobile touch controls.',
    highlights: ['Live Fare Dispatch', 'Route Preview Radar', 'Installable Mobile PWA'],
    tech: ['HTML5 Canvas', 'JavaScript', 'CSS3', 'PWA'],
    url: 'https://drivegrab.vercel.app/',
    displayUrl: 'drivegrab.vercel.app',
  },
];

const endorsements = [
  {
    lead: 'Delivered fast and with great quality, especially with our tight timeline before Mother’s Day.',
    body: 'The design matched our brand perfectly, and every request was handled seamlessly within budget.',
    author: 'Maricel',
    title: 'Owner',
    company: 'La Fleur',
    location: 'Philippines',
    link: 'https://lafleur.ph',
    metric: '99.4% checkout uptime',
  },
  {
    lead: 'I really like how fast they work and how responsive the communication is.',
    body: 'Clear scheduling, an honest roadmap, and transparent weekly updates made remote collaboration effortless.',
    author: 'Jonathan',
    title: 'Owner',
    company: 'Meridian Auctions',
    location: 'Germany',
    link: 'https://meridianauctions.com',
    metric: 'Zero sync drift',
  },
] as const;

const clientQuotes: Record<string, (typeof endorsements)[number]> = {
  'La Fleur': endorsements[0],
  'Meridian Auctions': endorsements[1],
};

const projectVisualMeta: Record<
  string,
  {
    subtitle: string;
    tags: string[];
    metricNumber: string;
    metricLabel: string;
    bars: number[];
    hoverBorder: string;
    topWash: string;
  }
> = {
  'ISSY Cosmetics': {
    subtitle: 'E-Commerce Architecture & AI Automation',
    tags: ['Shopify Liquid', 'n8n AI', 'Claude API'],
    metricNumber: '+170%',
    metricLabel: 'Online Sales Lift',
    bars: [28, 42, 55, 68, 84, 100],
    hoverBorder: 'hover:border-emerald-400/35',
    topWash: 'from-emerald-400/[0.06]',
  },
  'Fruit Jam': {
    subtitle: 'High-Concurrency Real-Time Web Game',
    tags: ['React', 'Real-Time', 'Web Audio'],
    metricNumber: '3,400',
    metricLabel: 'Peak Players / 72h',
    bars: [45, 78, 95, 100, 88, 92],
    hoverBorder: 'hover:border-amber-400/35',
    topWash: 'from-amber-400/[0.06]',
  },
  'La Fleur': {
    subtitle: 'Custom E-Commerce Storefront & Brand UI',
    tags: ['E-Commerce', 'Brand UI', 'Mobile Checkout'],
    metricNumber: '99.4%',
    metricLabel: 'Checkout Uptime',
    bars: [60, 72, 80, 88, 95, 100],
    hoverBorder: 'hover:border-sky-400/35',
    topWash: 'from-sky-400/[0.06]',
  },
  'Meridian Auctions': {
    subtitle: 'Real-Time Luxury Watch Auction Marketplace',
    tags: ['Full-Stack', 'Live Bidding', 'Security Audit'],
    metricNumber: '0ms',
    metricLabel: 'Sync Drift',
    bars: [70, 75, 85, 90, 96, 100],
    hoverBorder: 'hover:border-violet-400/35',
    topWash: 'from-violet-400/[0.06]',
  },
};

export const Projects: React.FC = () => {
  const { index: sectionIndex, label } = sectionMeta('projects');
  const [viewMode, setViewMode] = useState<'all' | 'platforms' | 'games' | 'endorsements'>('all');
  const [activeCaseStudy, setActiveCaseStudy] = useState<ProjectCaseStudy | null>(null);
  const flagshipRef = useRef<HTMLDivElement | null>(null);
  const reduceMotion = useReducedMotion();

  const { scrollYProgress: flagshipProgress } = useScroll({
    target: flagshipRef,
    offset: ['start 92%', 'center 58%'],
  });
  const flagshipScale = useTransform(flagshipProgress, [0, 1], [0.95, 1]);
  const flagshipY = useTransform(flagshipProgress, [0, 1], [28, 0]);
  const washOpacity = useTransform(flagshipProgress, [0, 1], [0.25, 1]);

  // Sync hash links for deep links like #testimonials
  useEffect(() => {
    const handleHash = () => {
      if (window.location.hash === '#testimonials') {
        setViewMode('endorsements');
      }
    };
    handleHash();
    window.addEventListener('hashchange', handleHash);
    return () => window.removeEventListener('hashchange', handleHash);
  }, []);

  const openPlatformCaseStudy = (item: (typeof featured)[number]) => {
    sound.playClick();
    const meta = projectVisualMeta[item.company] || {
      tags: ['Web Platform', 'Production'],
      metricNumber: item.stat,
      metricLabel: 'Verified Outcome',
      bars: [50, 65, 80, 90, 95, 100],
    };
    const catalogMatch = projectCatalog.find(
      (p) => p.title.toLowerCase() === item.company.toLowerCase()
    );
    const quote = clientQuotes[item.company];
    setActiveCaseStudy({
      id: item.company.toLowerCase().replace(/\s+/g, '-'),
      title: item.company,
      subtitle: item.role,
      category: 'Commercial Platform',
      status: item.status,
      metricNumber: meta.metricNumber,
      metricLabel: meta.metricLabel,
      description: item.description,
      architecture: catalogMatch?.architecture,
      highlights: catalogMatch?.highlights ?? [
        `${meta.metricLabel}: ${meta.metricNumber}`,
        `Delivered as ${item.role}`,
      ],
      tags: meta.tags,
      url: item.link,
      ctaLabel: 'Visit Platform',
      mobilePreview: item.company === 'Fruit Jam',
      quote: quote
        ? {
            lead: quote.lead,
            body: quote.body,
            author: quote.author,
            title: `${quote.title}, ${quote.company}`,
          }
        : undefined,
    });
  };

  const openGameCaseStudy = (game: PlayableGame) => {
    sound.playClick();
    const catalogMatch = projectCatalog.find(
      (p) => p.title.toLowerCase() === game.title.toLowerCase()
    );
    setActiveCaseStudy({
      id: game.id,
      title: game.title,
      subtitle: `${game.subtitle} · ${game.mode}`,
      category: game.genre,
      status: 'Playable Live',
      metricNumber: '60fps',
      metricLabel: 'Interactive Browser Build',
      description: game.description,
      architecture: catalogMatch?.architecture,
      highlights: catalogMatch?.highlights ?? game.highlights,
      tags: game.tech,
      url: game.url,
      ctaLabel: 'Play Game',
      allowEmbed: true,
    });
  };

  return (
    <section id="projects" className="relative scroll-mt-[var(--topbar-h)] py-14 md:py-20">
      {/* Historical deep link anchors */}
      <span id="featured" className="pointer-events-none absolute -top-24" aria-hidden="true" />
      <span id="testimonials" className="pointer-events-none absolute -top-24" aria-hidden="true" />

      <Container>
        <motion.div
          variants={containerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: '-10%' }}
        >
          {/* Header & View Mode Switcher */}
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <SectionHeader
              index={sectionIndex}
              label={label}
              title="Commercial platforms & client results"
              build={{ id: 'proj-title', section: 'projects', order: 1 }}
              meta={`${featured.length} platforms · ${playableGames.length} games · ${endorsements.length} client reviews`}
              description="Production systems engineered for measurable revenue, peak concurrency, and reliable delivery."
            />

            {/* View Mode Segmented Filter */}
            <BuildItem id="proj-filter-bar" section="projects" order={5} type="stamp" className="shrink-0">
              <div className="flex shrink-0 flex-wrap items-center gap-1 rounded-2xl border border-white/10 bg-white/[0.03] p-1 font-sans text-xs sm:rounded-full">
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    setViewMode('all');
                  }}
                  className={`cursor-pointer rounded-full px-3.5 py-1.5 transition-all ${viewMode === 'all'
                      ? 'bg-paper font-medium text-ink shadow-sm'
                      : 'text-fg-dim hover:text-fg'
                    }`}
                >
                  All ({featured.length + playableGames.length + endorsements.length})
                </button>

                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    setViewMode('platforms');
                  }}
                  className={`cursor-pointer rounded-full px-3.5 py-1.5 transition-all ${viewMode === 'platforms'
                      ? 'bg-paper font-medium text-ink shadow-sm'
                      : 'text-fg-dim hover:text-fg'
                    }`}
                >
                  Platforms ({featured.length})
                </button>

                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    setViewMode('games');
                  }}
                  className={`cursor-pointer rounded-full px-3.5 py-1.5 transition-all ${viewMode === 'games'
                      ? 'bg-paper font-medium text-ink shadow-sm'
                      : 'text-fg-dim hover:text-fg'
                    }`}
                >
                  Games ({playableGames.length})
                </button>

                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    setViewMode('endorsements');
                  }}
                  className={`cursor-pointer rounded-full px-3.5 py-1.5 transition-all ${viewMode === 'endorsements'
                      ? 'bg-paper font-medium text-ink shadow-sm'
                      : 'text-fg-dim hover:text-fg'
                    }`}
                >
                  Reviews ({endorsements.length})
                </button>
              </div>
            </BuildItem>
          </div>

          {/* 1. Commercial Platforms Editorial Ledger */}
          {(viewMode === 'all' || viewMode === 'platforms') && (
            <div className="mt-8">
              {viewMode === 'all' && (
                <BuildItem id="proj-part-1" section="projects" order={7} type="typewriter" content="Production platforms" className="mb-3 flex items-center justify-between pb-2 font-sans text-xs font-medium text-fg-dim">
                  <span>Production platforms</span>
                  <span className="text-fg-faint">Click any row for full case study</span>
                </BuildItem>
              )}

              {/* Flagship Spotlight (ISSY Cosmetics) — Scroll-Scrubbed Reveal */}
              {featured[0] && (() => {
                const flagship = featured[0];
                const meta = projectVisualMeta[flagship.company];
                return (
                  <BuildItem
                    id="proj-card-0"
                    section="projects"
                    order={10}
                    type="frame"
                    className="mb-6"
                  >
                    <motion.div
                      ref={flagshipRef}
                      style={reduceMotion ? undefined : { scale: flagshipScale, y: flagshipY }}
                    >
                      <motion.article
                        variants={itemVariants}
                        className="group relative overflow-hidden rounded-2xl border border-emerald-400/25 bg-panel p-6 transition-colors duration-300 hover:border-emerald-400/45 sm:p-8"
                      >
                        <motion.div
                          aria-hidden="true"
                          style={reduceMotion ? undefined : { opacity: washOpacity }}
                          className="pointer-events-none absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-emerald-400/[0.08] to-transparent"
                        />
                      <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
                        <div
                          role="button"
                          tabIndex={0}
                          aria-label={`Open ${flagship.company} case study`}
                          onClick={() => openPlatformCaseStudy(flagship)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              openPlatformCaseStudy(flagship);
                            }
                          }}
                          className="cursor-pointer"
                        >
                          <div className="flex flex-wrap items-center gap-3">
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-950/30 px-2.5 py-0.5 font-sans text-xs font-medium text-emerald-300">
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                              Flagship Case Study
                            </span>
                            <span className="font-mono text-xs text-fg-dim">
                              {meta.tags.slice(0, 3).join(' · ')}
                            </span>
                          </div>

                          <H3 className="mt-4 text-2xl font-semibold tracking-tight text-fg sm:text-3xl">
                            <BuildItem
                              as="span"
                              id="proj-title-0"
                              section="projects"
                              order={11}
                              type="typewriter"
                              content={flagship.company}
                              className="block"
                            />
                          </H3>

                          <p className="mt-2.5 max-w-[56ch] font-sans text-sm leading-relaxed text-fg-muted">
                            {flagship.description}
                          </p>
                        </div>

                        <BuildItem
                          id="proj-tags-0"
                          section="projects"
                          order={12}
                          type="stamp"
                          className="flex shrink-0 flex-col items-start gap-4 lg:items-end"
                        >
                          <div className="lg:text-right">
                            <span className="tnum block font-mono text-2xl font-bold text-emerald-400 sm:text-3xl">
                              {meta.metricNumber}
                            </span>
                            <span className="font-sans text-xs text-fg-dim">
                              {meta.metricLabel}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-3">
                            <button
                              type="button"
                              onClick={() => openPlatformCaseStudy(flagship)}
                              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-paper px-4 py-2 font-sans text-xs font-semibold text-ink transition-transform hover:scale-[1.02]"
                            >
                              <span>Read Executive Case Study</span>
                              <ChevronRight size={13} />
                            </button>

                            <a
                              href={flagship.link}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() => sound.playClick()}
                              className="liquid-glass inline-flex items-center gap-1.5 rounded-full border border-white/15 px-4 py-2 font-sans text-xs font-medium text-fg transition-colors hover:border-white/30"
                            >
                              <span>Visit Live</span>
                              <ArrowUpRight size={12} />
                            </a>
                          </div>
                        </BuildItem>
                      </div>
                      </motion.article>
                    </motion.div>
                  </BuildItem>
                );
              })()}

              <div className="divide-y divide-line border-y border-line">
                {featured.slice(1).map((item, sliceIdx) => {
                  const index = sliceIdx + 1;
                  const meta = projectVisualMeta[item.company] || {
                    subtitle: item.role,
                    tags: ['Web Platform', 'Production'],
                    metricNumber: item.stat,
                    metricLabel: 'Outcome',
                    bars: [50, 65, 80, 90, 95, 100],
                    hoverBorder: 'hover:border-white/20',
                    topWash: 'from-white/[0.04]',
                  };
                  const quote = clientQuotes[item.company];

                  return (
                    <BuildItem
                      key={item.company}
                      id={`proj-card-${index}`}
                      section="projects"
                      order={10 + index * 10}
                      type="frame"
                    >
                      <motion.article
                        variants={itemVariants}
                        className="scroll-reveal-row group grid grid-cols-1 items-center gap-3 py-5 transition-colors hover:bg-white/[0.02] md:grid-cols-12 md:gap-4 md:px-3"
                      >
                        {/* Left: Title & 1-line Subtitle */}
                        <div
                          role="button"
                          tabIndex={0}
                          aria-label={`Open ${item.company} case study`}
                          onClick={() => openPlatformCaseStudy(item)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              openPlatformCaseStudy(item);
                            }
                          }}
                          className="cursor-pointer md:col-span-5"
                        >
                          <H3 className="text-lg font-semibold tracking-tight text-fg transition-colors group-hover:text-white md:text-xl">
                            <BuildItem
                              as="span"
                              id={`proj-title-${index}`}
                              section="projects"
                              order={11 + index * 10}
                              type="typewriter"
                              content={item.company}
                              className="block"
                            />
                          </H3>
                          <p className="mt-1 font-sans text-xs text-fg-dim">
                            {meta.subtitle}
                          </p>
                        </div>

                        {/* Middle: Stack List */}
                        <div className="md:col-span-4">
                          <span className="font-mono text-xs text-fg-dim">
                            {meta.tags.slice(0, 3).join(' · ')}
                          </span>
                        </div>

                        {/* Right: Outcome Metric + Case Study + Live Link */}
                        <BuildItem
                          id={`proj-tags-${index}`}
                          section="projects"
                          order={12 + index * 10}
                          type="stamp"
                          className="flex items-center justify-between gap-4 md:col-span-3 md:justify-end"
                        >
                          <span
                            className="tnum font-mono text-xs font-medium text-emerald-400"
                            title={meta.metricLabel}
                          >
                            {meta.metricNumber}
                          </span>

                          <div className="flex items-center gap-4">
                            <button
                              type="button"
                              onClick={() => openPlatformCaseStudy(item)}
                              className="inline-flex cursor-pointer items-center gap-1 font-sans text-xs font-semibold text-fg transition-colors hover:text-emerald-400"
                            >
                              <span>Case Study</span>
                              <ChevronRight size={13} />
                            </button>

                            <a
                              href={item.link}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() => sound.playClick()}
                              className="inline-flex items-center gap-1 font-sans text-xs text-fg-dim transition-colors hover:text-fg"
                            >
                              <span>Live</span>
                              <ArrowUpRight size={12} />
                            </a>
                          </div>
                        </BuildItem>
                      </motion.article>
                    </BuildItem>
                  );
                })}
              </div>
            </div>
          )}

          {/* 2. Playable Browser Games Editorial Ledger */}
          {(viewMode === 'all' || viewMode === 'games') && (
            <div className={`${viewMode === 'all' ? 'mt-12' : 'mt-8'}`}>
              {viewMode === 'all' && (
                <BuildItem id="proj-part-2" section="projects" order={58} type="typewriter" content="Playable browser games" className="mb-3 flex items-center justify-between pb-2 font-sans text-xs font-medium text-fg-dim">
                  <span>Playable browser games</span>
                  <span className="text-fg-faint">Interactive 3D &amp; Canvas 2D builds</span>
                </BuildItem>
              )}

              <div className="divide-y divide-line border-y border-line">
                {playableGames.map((game, index) => (
                  <BuildItem
                    key={game.id}
                    id={`proj-game-${index}`}
                    section="projects"
                    order={60 + index * 10}
                    type="frame"
                    accent="cyan"
                  >
                    <motion.article
                      variants={itemVariants}
                      className="scroll-reveal-row group grid grid-cols-1 items-center gap-3 py-5 transition-colors hover:bg-white/[0.02] md:grid-cols-12 md:gap-4 md:px-3"
                    >
                      {/* Left: Title & Subtitle */}
                      <div
                        role="button"
                        tabIndex={0}
                        aria-label={`Open ${game.title} case study`}
                        onClick={() => openGameCaseStudy(game)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            openGameCaseStudy(game);
                          }
                        }}
                        className="cursor-pointer md:col-span-5"
                      >
                        <H3 className="text-lg font-semibold tracking-tight text-fg transition-colors group-hover:text-white md:text-xl">
                          <BuildItem
                            as="span"
                            id={`proj-game-title-${index}`}
                            section="projects"
                            order={61 + index * 10}
                            type="typewriter"
                            content={game.title}
                            className="block"
                          />
                        </H3>
                        <p className="mt-1 font-sans text-xs text-fg-dim">
                          {game.subtitle} &middot; {game.genre}
                        </p>
                      </div>

                      {/* Middle: Tech */}
                      <div className="md:col-span-4">
                        <span className="font-mono text-xs text-fg-dim">
                          {game.tech.slice(0, 3).join(' · ')}
                        </span>
                      </div>

                      {/* Right: Case Study + Play */}
                      <BuildItem
                        id={`proj-game-cta-${index}`}
                        section="projects"
                        order={62 + index * 10}
                        type="stamp"
                        className="flex items-center justify-between gap-4 md:col-span-3 md:justify-end"
                      >
                        <span className="font-mono text-xs font-medium text-emerald-400">
                          60fps
                        </span>

                        <div className="flex items-center gap-4">
                          <button
                            type="button"
                            onClick={() => openGameCaseStudy(game)}
                            className="inline-flex cursor-pointer items-center gap-1 font-sans text-xs font-semibold text-fg transition-colors hover:text-emerald-400"
                          >
                            <span>Case Study</span>
                            <ChevronRight size={13} />
                          </button>

                          <a
                            href={game.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => sound.playClick()}
                            className="inline-flex items-center gap-1 font-sans text-xs text-fg-dim transition-colors hover:text-fg"
                          >
                            <span>Play</span>
                            <ArrowUpRight size={12} />
                          </a>
                        </div>
                      </BuildItem>
                      </motion.article>
                  </BuildItem>
                ))}
              </div>
            </div>
          )}

          {/* 3. Client Endorsements Subsection */}
          {(viewMode === 'all' || viewMode === 'endorsements') && (
            <div className={`${viewMode === 'all' ? 'mt-14' : 'mt-10'}`}>
              {viewMode === 'all' && (
                <BuildItem id="proj-part-3" section="projects" order={98} type="typewriter" content="Client reviews" className="mb-5 flex items-center justify-between border-b border-line pb-3 font-sans text-xs font-medium text-fg-dim">
                  <span>Client reviews</span>
                  <span className="text-fg-faint">Direct feedback from shipped engagements</span>
                </BuildItem>
              )}

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                {endorsements.map((item, index) => (
                  <BuildItem
                    key={`${item.author}-${item.company}`}
                    id={`proj-quote-${index}`}
                    section="projects"
                    order={100 + index}
                    type="frame"
                    className="h-full"
                  >
                    <motion.figure
                      variants={itemVariants}
                      className="flex h-full flex-col justify-between rounded-2xl border border-white/10 bg-panel p-7 transition-all duration-300 hover:-translate-y-1 hover:border-white/20 md:p-8"
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="tnum font-mono text-2xs text-fg-faint">
                              {String(index + 1).padStart(2, '0')}
                            </span>
                            <span className="h-1 w-1 rounded-full bg-line-strong" />
                            <span className="font-sans text-xs font-medium text-emerald-400">
                              {item.metric}
                            </span>
                          </div>
                          <Quote size={16} className="text-fg-faint" />
                        </div>

                        <blockquote className="mt-5">
                          <p className="font-sans text-lg leading-[1.38] font-medium tracking-[-0.02em] text-fg md:text-xl">
                            &ldquo;{item.lead}&rdquo;
                          </p>
                          <p className="mt-3 text-[0.875rem] leading-relaxed text-fg-muted">
                            {item.body}
                          </p>
                        </blockquote>
                      </div>

                      <figcaption className="mt-7 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-4">
                        <div>
                          <span className="block font-sans text-sm font-semibold text-fg">
                            {item.author}
                          </span>
                          <span className="mt-0.5 block font-mono text-2xs text-fg-dim">
                            {item.title}, {item.company} &middot; {item.location}
                          </span>
                        </div>

                        <div className="flex items-center gap-3">
                          <a
                            href={item.link}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => sound.playClick()}
                            className="inline-flex items-center gap-1 font-sans text-xs font-medium text-fg-dim transition-colors hover:text-fg"
                          >
                            <span>Visit</span>
                            <ArrowUpRight size={12} />
                          </a>

                          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 font-sans text-xs font-medium text-emerald-400">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                            Client review
                          </span>
                        </div>
                      </figcaption>
                    </motion.figure>
                  </BuildItem>
                ))}
              </div>
            </div>
          )}
        </motion.div>
      </Container>

      <ProjectCaseDrawer
        project={activeCaseStudy}
        onClose={() => setActiveCaseStudy(null)}
      />
    </section>
  );
};