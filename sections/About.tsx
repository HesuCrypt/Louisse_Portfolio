import React, { useRef, useState } from 'react';
import { motion, useMotionValueEvent, useScroll } from 'framer-motion';
import { Container } from '../ui/Container';
import { SectionHeader } from '../ui/SectionHeader';
import { CyberOrb } from '../ui/CyberOrb';
import { profile } from '../data/profile';
import { sectionMeta } from '../data/sections';
import { containerVariants } from '../motion/variants';
import { pushRoute } from '../utils/routing';
import { sound } from '../utils/sound';
import { ArrowUpRight, Cpu, Globe, ShieldCheck, Sparkles, Zap } from 'lucide-react';
import { BuildItem } from '../components/builder/BuildItem';

const pipelineNodes = [
  {
    id: 'trigger',
    step: '01',
    title: 'Storefront / Webhook',
    sub: 'Shopify · Next.js · Forms',
    detail: 'Captures live orders, customer inquiries, and real-time user events in milliseconds.',
  },
  {
    id: 'router',
    step: '02',
    title: 'n8n Orchestrator',
    sub: 'Multi-step Workflow',
    detail: 'Routes payloads, validates schemas, and syncs across databases without manual intervention.',
  },
  {
    id: 'agent',
    step: '03',
    title: 'AI Agent Core',
    sub: 'Claude · Gemini · Antigravity',
    detail: 'Classifies intent, drafts contextual responses, and extracts structured business intelligence.',
  },
  {
    id: 'output',
    step: '04',
    title: 'Automated Action',
    sub: 'CRM · Slack · Analytics',
    detail: 'Updates inventory, dispatches instant replies, and logs real-time revenue telemetry.',
  },
];

export const About: React.FC = () => {
  const { index: sectionIndex, label } = sectionMeta('about');
  const [activeNode, setActiveNode] = useState<number>(0);
  const [simulating, setSimulating] = useState(false);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const { scrollYProgress } = useScroll({
    target: stageRef,
    offset: ['start 72%', 'end 68%'],
  });

  useMotionValueEvent(scrollYProgress, 'change', (latest) => {
    if (simulating) return;
    const idx = Math.min(
      pipelineNodes.length - 1,
      Math.max(0, Math.floor(latest * pipelineNodes.length))
    );
    setActiveNode((prev) => (prev === idx ? prev : idx));
  });

  const runPipelineSimulation = () => {
    if (simulating) return;
    sound.playPop();
    setSimulating(true);
    setActiveNode(0);

    [1, 2, 3].forEach((stepIdx, i) => {
      setTimeout(() => {
        sound.playClick();
        setActiveNode(stepIdx);
        if (stepIdx === 3) {
          setTimeout(() => setSimulating(false), 600);
        }
      }, (i + 1) * 420);
    });
  };

  return (
    <section id="about" className="scroll-mt-[var(--topbar-h)] py-20 md:py-32">
      <Container>
        <motion.div
          variants={containerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: '-10%' }}
        >
          <SectionHeader
            index={sectionIndex}
            label={label}
            title={profile.about.title}
            meta="Manila · Remote Worldwide"
            description={profile.about.description}
            build={{ id: 'about-title', section: 'about', order: 1 }}
          />

          {/* Apple-Style Sticky 3D Scrollytelling + Editorial Bento */}
          <div ref={stageRef} className="mt-10 grid grid-cols-1 gap-4">
              {/* Bento 1: Scroll-Scrubbed Sticky 3D Core + 4-Stage Pipeline */}
              <BuildItem
                id="about-card-pipeline"
                section="about"
                order={5}
                type="frame"
                className="flex flex-col justify-between rounded-2xl border border-white/10 bg-panel p-6 sm:p-8"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
                  <div className="flex items-center gap-2.5">
                    <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
                    <span className="font-sans text-xs font-medium text-fg">
                      AI Automation Architecture &middot; Scroll to scrub
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={runPipelineSimulation}
                    disabled={simulating}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.04] px-3.5 py-1.5 font-sans text-xs font-medium text-fg transition-colors hover:border-white/30 hover:bg-white/[0.1] disabled:opacity-50"
                  >
                    <Zap size={12} className={simulating ? 'text-emerald-400' : ''} />
                    <span>{simulating ? 'Simulating flow…' : 'Simulate pipeline'}</span>
                  </button>
                </div>

                {/* Sticky 2-Column Scrollytelling Stage */}
                <div className="mt-6 grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
                  {/* Left: Sticky 3D Core scrubbed 1:1 by scroll */}
                  <div className="rounded-xl border border-line bg-ink/80 p-5 lg:sticky lg:top-24 lg:col-span-5">
                    <CyberOrb
                      scrollProgress={scrollYProgress}
                      statusLabel={`Stage 0${activeNode + 1} // Scrub`}
                      showCaption={false}
                      canvasClassName="w-[220px] sm:w-[260px]"
                    />
                    <div className="mt-4 border-t border-line pt-3">
                      <div className="flex items-center justify-between font-mono text-[11px] text-fg-dim">
                        <span>SCROLL PROGRESS</span>
                        <span className="text-emerald-400">0{activeNode + 1} / 04</span>
                      </div>
                      <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-panel-2">
                        <motion.div
                          className="h-full origin-left bg-emerald-400"
                          style={{ scaleX: scrollYProgress }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Right: 4 Progressive Architecture Stages */}
                  <div className="space-y-3.5 lg:col-span-7">
                    {pipelineNodes.map((node, index) => {
                      const isSelected = activeNode === index;
                      return (
                        <BuildItem
                          key={node.id}
                          id={`about-pipe-node-${index}`}
                          section="about"
                          order={6 + index}
                          type="stamp"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              sound.playClick();
                              setActiveNode(index);
                            }}
                            className={`group relative w-full cursor-pointer rounded-xl border p-4 text-left transition-all duration-300 sm:p-5 ${
                              isSelected
                                ? 'border-emerald-400/50 bg-ink shadow-lg'
                                : 'border-line bg-ink/40 opacity-75 hover:border-line-strong hover:opacity-100'
                            }`}
                          >
                            <div className="flex items-center justify-between font-mono text-xs uppercase">
                              <span className={isSelected ? 'font-bold text-emerald-400' : 'text-fg-faint'}>
                                {node.step} &middot; {node.sub}
                              </span>
                              <span
                                className={`h-2 w-2 rounded-full transition-colors ${
                                  isSelected ? 'bg-emerald-400 shadow-[0_0_10px_#34d399]' : 'bg-line-strong'
                                }`}
                              />
                            </div>
                            <p className="mt-2 font-sans text-base font-semibold text-fg">{node.title}</p>
                            <p className="mt-1 font-sans text-xs leading-relaxed text-fg-muted">
                              {node.detail}
                            </p>
                          </button>
                        </BuildItem>
                      );
                    })}

                    {/* Live Node Readout Bar */}
                    <div className="flex flex-col justify-between gap-3 rounded-xl border border-line bg-ink px-4 py-3 sm:flex-row sm:items-center">
                      <div className="flex items-center gap-2">
                        <Sparkles size={14} className="shrink-0 text-emerald-400" />
                        <p className="font-sans text-xs text-fg-muted">
                          Active node: <strong className="text-fg">{pipelineNodes[activeNode].title}</strong>
                        </p>
                      </div>
                      <span className="shrink-0 font-mono text-xs font-medium text-emerald-400">
                        &lt; 120ms latency
                      </span>
                    </div>
                  </div>
                </div>
              </BuildItem>

              {/* Bottom 2 Bento Cards */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {/* Bento 2: Performance & Conversion */}
                <BuildItem
                  id="about-card-ecommerce"
                  section="about"
                  order={10}
                  type="frame"
                  className="flex flex-col justify-between rounded-2xl border border-white/10 bg-panel p-6 sm:p-7"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-2xs tracking-label text-fg-dim uppercase">
                        01 // Web &amp; E-Commerce
                      </span>
                      <Globe size={15} className="text-fg-dim" />
                    </div>
                    <h3 className="mt-3 font-sans text-base font-medium text-fg">
                      Sub-second storefronts built to convert.
                    </h3>
                    <div className="mt-4 space-y-2.5">
                      <div>
                        <div className="flex justify-between font-mono text-2xs">
                          <span className="text-fg-dim">Core Web Vitals</span>
                          <span className="text-emerald-400">99 / 100</span>
                        </div>
                        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-ink">
                          <div className="h-full w-[99%] bg-paper" />
                        </div>
                      </div>
                      <div>
                        <div className="flex justify-between font-mono text-2xs">
                          <span className="text-fg-dim">ISSY Sales Lift</span>
                          <span className="text-fg">+170% Verified</span>
                        </div>
                        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-ink">
                          <div className="h-full w-[92%] bg-emerald-400" />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 flex flex-wrap gap-1.5 border-t border-line pt-3.5">
                    {['Next.js', 'React 19', 'Shopify Liquid', 'Tailwind'].map((t) => (
                      <span
                        key={t}
                        className="rounded border border-line bg-ink px-2.5 py-1 font-mono text-xs text-fg-muted"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                </BuildItem>

                {/* Bento 3: Fixed-Scope Execution */}
                <BuildItem
                  id="about-card-execution"
                  section="about"
                  order={11}
                  type="frame"
                  className="flex flex-col justify-between rounded-2xl border border-white/10 bg-panel p-6 sm:p-7"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-2xs tracking-label text-fg-dim uppercase">
                        02 // Execution Model
                      </span>
                      <ShieldCheck size={15} className="text-fg-dim" />
                    </div>
                    <h3 className="mt-3 font-sans text-base font-medium text-fg">
                      Fixed scope. Zero hidden fees.
                    </h3>
                    <ul className="mt-4 space-y-2 font-mono text-2xs text-fg-muted">
                      <li className="flex items-center justify-between border-b border-line pb-1.5">
                        <span className="text-fg-dim">Turnaround</span>
                        <span className="text-fg">2 – 18 Days</span>
                      </li>
                      <li className="flex items-center justify-between border-b border-line pb-1.5">
                        <span className="text-fg-dim">Payment Split</span>
                        <span className="text-fg">50% Upfront / 50% Launch</span>
                      </li>
                      <li className="flex items-center justify-between">
                        <span className="text-fg-dim">Post-Launch Warranty</span>
                        <span className="text-emerald-400">30 Days Included</span>
                      </li>
                    </ul>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-line pt-3.5">
                    <span className="flex items-center gap-1.5 font-mono text-[10px] text-fg-dim uppercase">
                      <Cpu size={12} />
                      <span>Direct Engineer</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => pushRoute('/services')}
                      className="inline-flex cursor-pointer items-center gap-1 font-mono text-2xs text-fg uppercase underline decoration-line-strong underline-offset-4 hover:text-paper"
                    >
                      <span>View Packages</span>
                      <ArrowUpRight size={12} />
                    </button>
                  </div>
                </BuildItem>
              </div>
          </div>
        </motion.div>
      </Container>
    </section>
  );
};
