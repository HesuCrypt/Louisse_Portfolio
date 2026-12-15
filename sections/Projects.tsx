import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Container } from '../ui/Container';
import { SectionHeader } from '../ui/SectionHeader';
import { H3 } from '../ui/Text';
import { featured } from '../data/featured';
import { projects as projectCatalog } from '../data/projects';
import { sectionMeta } from '../data/sections';
import { containerVariants, itemVariants } from '../motion/variants';
import { openAIChat } from '../ui/AIChatWidget';
import { sound } from '../utils/sound';
import { BuildItem } from '../components/builder/BuildItem';
import { SitePreviewFrame } from '../ui/SitePreviewFrame';
import { ProjectCaseDrawer, type ProjectCaseStudy } from '../ui/ProjectCaseDrawer';
import { ArrowUpRight, Bot, ChevronDown, Gamepad2, Play, Quote } from 'lucide-react';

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
    metric: '99.4% Checkout Uptime',
  },
  {
    lead: 'I really like how fast they work and how responsive the communication is.',
    body: 'Clear scheduling, an honest roadmap, and transparent weekly updates made remote collaboration effortless.',
    author: 'Jonathan',
    title: 'Owner',
    company: 'Meridian Auctions',
    location: 'Germany',
    link: 'https://meridianauctions.com',
    metric: '0ms Sync Drift / Hardened',
  },
] as const;

const clientQuotes: Record<string, (typeof endorsements)[number]> = {
  'La Fleur': endorsements[0],
  'Meridian Auctions': endorsements[1],
};

const projectVisualMeta: Record<
  string,
  {
    tags: string[];
    metricNumber: string;
    metricLabel: string;
    bars: number[];
  }
> = {
  'ISSY Cosmetics': {
    tags: ['Shopify Liquid', 'n8n AI', 'Claude API', 'Conversion'],
    metricNumber: '+170%',
    metricLabel: 'Online Sales Lift',
    bars: [28, 42, 55, 68, 84, 100],
  },
  'Fruit Jam': {
    tags: ['React', 'Real-Time', 'High-Concurrency', 'Web Audio'],
    metricNumber: '3,400',
    metricLabel: 'Peak Players / 72h',
    bars: [45, 78, 95, 100, 88, 92],
  },
  'La Fleur': {
    tags: ['E-Commerce', 'Brand UI', 'Mobile Checkout', 'SEO'],
    metricNumber: '99.4%',
    metricLabel: 'Checkout Uptime',
    bars: [60, 72, 80, 88, 95, 100],
  },
  'Meridian Auctions': {
    tags: ['Full-Stack', 'Live Bidding', 'Security Audit', 'Germany'],
    metricNumber: '0ms',
    metricLabel: 'Sync Drift / Hardened',
    bars: [70, 75, 85, 90, 96, 100],
  },
};

export const Projects: React.FC = () => {
  const { index: sectionIndex, label } = sectionMeta('projects');
  const [viewMode, setViewMode] = useState<'all' | 'platforms' | 'games' | 'endorsements'>('all');
  const [expandedCompany, setExpandedCompany] = useState<string | null>(null);
  const [activeCaseStudy, setActiveCaseStudy] = useState<ProjectCaseStudy | null>(null);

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

  const toggleExpand = (company: string) => {
    sound.playClick();
    setExpandedCompany((prev) => (prev === company ? null : company));
  };

  return (
    <section id="projects" className="relative scroll-mt-[var(--topbar-h)] py-16 md:py-24">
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
              meta={`${featured.length} Platforms · ${playableGames.length} Games · ${endorsements.length} Verified Reviews`}
              description="Production systems engineered for measurable revenue, peak concurrency, and verified client satisfaction."
            />

            {/* View Mode Segmented Filter */}
            <BuildItem id="proj-filter-bar" section="projects" order={5} type="stamp" className="shrink-0">
              <div className="flex shrink-0 flex-wrap items-center gap-1.5 rounded-2xl border border-line-mid bg-panel/80 p-1 font-mono text-2xs uppercase sm:rounded-full">
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    setViewMode('all');
                  }}
                  className={`cursor-pointer rounded-full px-3 py-1.5 transition-all ${viewMode === 'all'
                      ? 'bg-paper font-semibold text-ink shadow-sm'
                      : 'text-fg-dim hover:text-fg'
                    }`}
                >
                  01 · All Proof
                </button>

                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    setViewMode('platforms');
                  }}
                  className={`cursor-pointer rounded-full px-3 py-1.5 transition-all ${viewMode === 'platforms'
                      ? 'bg-paper font-semibold text-ink shadow-sm'
                      : 'text-fg-dim hover:text-fg'
                    }`}
                >
                  02 · Platforms ({featured.length})
                </button>

                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    setViewMode('games');
                  }}
                  className={`cursor-pointer rounded-full px-3 py-1.5 transition-all ${viewMode === 'games'
                      ? 'bg-paper font-semibold text-ink shadow-sm'
                      : 'text-fg-dim hover:text-fg'
                    }`}
                >
                  03 · Games ({playableGames.length})
                </button>

                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    setViewMode('endorsements');
                  }}
                  className={`cursor-pointer rounded-full px-3 py-1.5 transition-all ${viewMode === 'endorsements'
                      ? 'bg-paper font-semibold text-ink shadow-sm'
                      : 'text-fg-dim hover:text-fg'
                    }`}
                >
                  04 · Endorsements ({endorsements.length})
                </button>
              </div>
            </BuildItem>
          </div>

          {/* 1. Commercial Platforms Grid */}
          {(viewMode === 'all' || viewMode === 'platforms') && (
            <div className="mt-10">
              {viewMode === 'all' && (
                <BuildItem id="proj-part-1" section="projects" order={7} type="typewriter" content="Part 01 / Production Platforms" className="mb-4 flex items-center justify-between border-b border-line pb-2.5 font-mono text-2xs tracking-wider2 text-fg-faint uppercase">
                  <span>Part 01 / Production Platforms</span>
                  <span>Click to inspect stack &amp; telemetry</span>
                </BuildItem>
              )}

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                {featured.map((item, index) => {
                  const isExpanded = expandedCompany === item.company;
                  const meta = projectVisualMeta[item.company] || {
                    tags: ['Web Platform', 'Production'],
                    metricNumber: item.stat,
                    metricLabel: 'Verified Outcome',
                    bars: [50, 65, 80, 90, 95, 100],
                  };
                  const quote = clientQuotes[item.company];

                  return (
                    <BuildItem
                      key={item.company}
                      id={`proj-card-${index}`}
                      section="projects"
                      order={10 + index * 10}
                      type="frame"
                      className="h-full"
                    >
                      <motion.article
                        variants={itemVariants}
                        className={`group flex h-full flex-col justify-between rounded-2xl border p-4 transition-all duration-300 sm:p-6 md:p-8 ${isExpanded
                            ? 'border-white/30 bg-[#12141a]'
                            : 'border-white/10 bg-[#0c0d11] hover:-translate-y-1 hover:border-white/20'
                          }`}
                      >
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
                          className="cursor-pointer select-none"
                        >
                          {/* Top Row: Index + Role + Status */}
                          <div className="flex items-center justify-between gap-4">
                            <div className="flex items-center gap-2.5">
                              <span className="tnum font-mono text-2xs text-fg-faint">
                                {String(index + 1).padStart(2, '0')}
                              </span>
                              <span className="h-1 w-1 rounded-full bg-line-strong" />
                              <span className="font-mono text-2xs tracking-wider2 text-fg-dim uppercase">
                                {item.role}
                              </span>
                            </div>

                            <span className="inline-flex items-center gap-1.5 font-mono text-xs tracking-wider2 text-emerald-400 uppercase">
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                              {item.status}
                            </span>
                          </div>

                          {/* Middle Row: Company Title + Big Outcome Metric & Telemetry Bars */}
                          <div className="mt-5 flex items-end justify-between gap-4 border-y border-line py-5">
                            <div>
                              <H3 className="text-xl md:text-2xl">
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
                              <p className="mt-1 font-mono text-xs text-fg-dim">
                                {meta.metricLabel}:{' '}
                                <span className="tnum font-semibold text-fg">{meta.metricNumber}</span>
                              </p>
                            </div>

                            {/* Signal Bars (Emerald peak indicator) */}
                            <div className="flex h-9 items-end gap-1.5" aria-hidden="true">
                              {meta.bars.map((heightPct, barIdx) => (
                                <div
                                  key={barIdx}
                                  style={{ height: `${heightPct}%` }}
                                  className={`w-1.5 transition-colors duration-200 group-hover:bg-paper ${barIdx === meta.bars.length - 1
                                      ? 'bg-emerald-400'
                                      : 'bg-line-strong'
                                    }`}
                                />
                              ))}
                            </div>
                          </div>

                          {/* Live Site Visual Preview */}
                          <SitePreviewFrame
                            title={item.company}
                            url={item.link}
                            subtitle={meta.metricLabel}
                            badge={item.status}
                            mobilePreview={item.company === 'Fruit Jam'}
                            ctaLabel="Visit"
                          />

                          {/* Compact Footer Row */}
                          <BuildItem
                            id={`proj-tags-${index}`}
                            section="projects"
                            order={12 + index * 10}
                            type="stamp"
                            className="mt-4 flex flex-wrap items-center justify-between gap-3"
                          >
                            <div className="flex flex-wrap gap-1.5">
                              {meta.tags.slice(0, 3).map((tag) => (
                                <span
                                  key={tag}
                                  className="border border-line px-2 py-0.5 font-mono text-xs text-fg-dim"
                                >
                                  {tag}
                                </span>
                              ))}
                              {quote && (
                                <span className="inline-flex items-center gap-1 border border-emerald-500/40 bg-emerald-950/20 px-2 py-0.5 font-mono text-xs text-emerald-400">
                                  <Quote size={10} />
                                  <span>Endorsed</span>
                                </span>
                              )}
                            </div>

                            <span className="inline-flex shrink-0 items-center gap-1 font-mono text-xs tracking-wider2 text-emerald-400 uppercase group-hover:text-emerald-300">
                              <span>Case Study</span>
                              <ArrowUpRight size={12} />
                            </span>
                          </BuildItem>
                        </div>

                        {/* Click-to-Reveal Details Drawer */}
                        <AnimatePresence initial={false}>
                          {isExpanded && (
                            <motion.div
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: 'auto', opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              transition={{ duration: 0.2 }}
                              className="overflow-hidden"
                            >
                              <div className="mt-5 border-t border-line pt-4">
                                <p className="text-[0.875rem] leading-relaxed text-fg-muted">
                                  {item.description}
                                </p>

                                {/* Embedded Client Endorsement Callout */}
                                {quote && (
                                  <div className="mt-4 rounded-lg border border-line-mid bg-panel p-4">
                                    <div className="flex items-center justify-between gap-2 border-b border-line pb-2 font-mono text-2xs text-emerald-400 uppercase">
                                      <span className="flex items-center gap-1.5">
                                        <Quote size={12} />
                                        <span>Verified Client Endorsement</span>
                                      </span>
                                      <span>{quote.author}, {quote.title}</span>
                                    </div>
                                    <p className="mt-2 text-[0.85rem] font-medium italic text-fg">
                                      &ldquo;{quote.lead}&rdquo;
                                    </p>
                                    <p className="mt-1 text-2xs leading-relaxed text-fg-dim">
                                      {quote.body}
                                    </p>
                                  </div>
                                )}

                                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      sound.playClick();
                                      openAIChat(
                                        `Can you tell me how Louisse engineered the ${item.company} project and achieved "${item.stat}"?`
                                      );
                                    }}
                                    className="inline-flex cursor-pointer items-center gap-1.5 font-mono text-2xs tracking-wider2 text-fg-dim uppercase transition-colors hover:text-fg"
                                  >
                                    <Bot size={13} />
                                    <span>Ask AI Case Study</span>
                                  </button>

                                  <a
                                    href={item.link}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={() => sound.playClick()}
                                    className="inline-flex items-center gap-1.5 bg-paper px-3.5 py-1.5 font-mono text-2xs font-semibold tracking-wider2 text-ink uppercase transition-colors hover:bg-fg/90"
                                  >
                                    <span>Visit Platform</span>
                                    <ArrowUpRight size={12} />
                                  </a>
                                </div>
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </motion.article>
                    </BuildItem>
                  );
                })}
              </div>
            </div>
          )}

          {/* 2. Playable Browser Games Subsection */}
          {(viewMode === 'all' || viewMode === 'games') && (
            <div className={`${viewMode === 'all' ? 'mt-14' : 'mt-10'}`}>
              {viewMode === 'all' && (
                <BuildItem id="proj-part-2" section="projects" order={58} type="typewriter" content="Part 02 / Playable Browser Games" className="mb-4 flex items-center justify-between border-b border-line pb-2.5 font-mono text-2xs tracking-wider2 text-fg-faint uppercase">
                  <span>Part 02 / Playable Browser Games</span>
                  <span>Interactive 3D &amp; Canvas 2D Builds</span>
                </BuildItem>
              )}

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                {playableGames.map((game, index) => (
                  <BuildItem
                    key={game.id}
                    id={`proj-game-${index}`}
                    section="projects"
                    order={60 + index * 10}
                    type="frame"
                    accent="cyan"
                    className="h-full"
                  >
                    <motion.article
                      variants={itemVariants}
                      className="group flex h-full flex-col justify-between rounded-2xl border border-white/10 bg-[#0c0d11] p-4 transition-all duration-300 hover:-translate-y-1 hover:border-emerald-400/40 sm:p-6 md:p-8"
                    >
                      <div>
                        {/* Top Row: Index + Genre + Live Playable Status */}
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5">
                            <span className="tnum font-mono text-2xs text-fg-faint">
                              {String(index + 1).padStart(2, '0')}
                            </span>
                            <span className="h-1 w-1 rounded-full bg-line-strong" />
                            <span className="inline-flex items-center gap-1.5 font-mono text-2xs tracking-wider2 text-fg-dim uppercase">
                              <Gamepad2 size={12} className="text-emerald-400" />
                              <span>{game.genre}</span>
                            </span>
                          </div>

                          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-950/20 px-2.5 py-0.5 font-mono text-2xs tracking-wider2 text-emerald-400 uppercase">
                            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                            Playable Live
                          </span>
                        </div>

                        {/* Title + Mode Bar */}
                        <div className="mt-5 border-y border-line py-5">
                          <H3 className="text-xl md:text-2xl">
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
                          <p className="mt-1 font-mono text-xs text-emerald-400/90">
                            {game.subtitle} &middot; <span className="text-fg-dim">{game.mode}</span>
                          </p>
                          <p className="mt-3 text-[0.875rem] leading-relaxed text-fg-muted">
                            {game.description}
                          </p>
                        </div>

                        {/* Live Playable / Screenshot Preview */}
                        <SitePreviewFrame
                          title={game.title}
                          url={game.url}
                          subtitle={game.mode}
                          badge="Playable Live"
                          allowEmbed
                          ctaLabel="Full Screen"
                        />

                        {/* Highlights */}
                        <div className="mt-4 flex flex-wrap gap-1.5">
                          {game.highlights.map((highlight) => (
                            <span
                              key={highlight}
                              className="rounded border border-white/10 bg-white/[0.03] px-2 py-0.5 font-mono text-2xs text-fg-dim"
                            >
                              {highlight}
                            </span>
                          ))}
                        </div>
                      </div>

                      {/* Footer: Tech + Play CTA */}
                      <div className="mt-6 flex flex-col gap-4 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex flex-wrap gap-1.5">
                          {game.tech.map((t) => (
                            <span
                              key={t}
                              className="border border-line px-2 py-0.5 font-mono text-2xs text-fg-faint"
                            >
                              {t}
                            </span>
                          ))}
                        </div>

                        <div className="flex w-full items-center justify-between gap-3 sm:w-auto sm:justify-end">
                          <button
                            type="button"
                            onClick={() => openGameCaseStudy(game)}
                            className="inline-flex min-h-[38px] cursor-pointer items-center gap-1 font-mono text-2xs tracking-wider2 text-fg-dim uppercase transition-colors hover:text-fg"
                          >
                            <span>Case Study</span>
                            <ArrowUpRight size={11} />
                          </button>

                          <BuildItem
                            as="span"
                            id={`proj-game-cta-${index}`}
                            section="projects"
                            order={62 + index * 10}
                            type="stamp"
                            className="inline-flex"
                          >
                            <a
                              href={game.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() => sound.playClick()}
                              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-emerald-400 px-4 py-2 font-mono text-2xs font-semibold tracking-wider2 text-ink uppercase transition-colors hover:bg-emerald-300"
                            >
                              <Play size={11} className="fill-current" />
                              <span>Play Game</span>
                              <ArrowUpRight size={12} />
                            </a>
                          </BuildItem>
                        </div>
                      </div>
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
                <BuildItem id="proj-part-3" section="projects" order={98} type="typewriter" content="Part 03 / Client Endorsements" className="mb-4 flex items-center justify-between border-b border-line pb-2.5 font-mono text-2xs tracking-wider2 text-fg-faint uppercase">
                  <span>Part 03 / Client Endorsements</span>
                  <span>Direct client testimonials &amp; verified reviews</span>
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
                      className="flex h-full flex-col justify-between rounded-2xl border border-white/10 bg-[#0c0d11] p-7 transition-all duration-300 hover:-translate-y-1 hover:border-white/20 md:p-8"
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="tnum font-mono text-2xs text-fg-faint">
                              {String(index + 1).padStart(2, '0')}
                            </span>
                            <span className="h-1 w-1 rounded-full bg-line-strong" />
                            <span className="font-mono text-2xs text-emerald-400 uppercase tracking-wider2">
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
                            className="inline-flex items-center gap-1 font-mono text-2xs text-fg-dim uppercase transition-colors hover:text-fg"
                          >
                            <span>Visit</span>
                            <ArrowUpRight size={11} />
                          </a>

                          <span className="inline-flex items-center gap-1.5 rounded-full border border-line-mid bg-ink px-2.5 py-0.5 font-mono text-xs tracking-wider2 text-emerald-400 uppercase">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                            Verified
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