import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, Bot, CheckCircle2, Layers, X } from 'lucide-react';
import { SitePreviewFrame } from './SitePreviewFrame';
import { openAIChat } from './AIChatWidget';
import { scrollToSection } from '../utils/routing';
import { sound } from '../utils/sound';

export interface ProjectCaseStudy {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  status: string;
  metricNumber: string;
  metricLabel: string;
  description: string;
  architecture?: string;
  highlights: string[];
  tags: string[];
  url: string;
  ctaLabel?: string;
  mobilePreview?: boolean;
  allowEmbed?: boolean;
  quote?: {
    lead: string;
    body: string;
    author: string;
    title: string;
  };
}

interface ProjectCaseDrawerProps {
  project: ProjectCaseStudy | null;
  onClose: () => void;
}

export const ProjectCaseDrawer: React.FC<ProjectCaseDrawerProps> = ({ project, onClose }) => {
  useEffect(() => {
    if (!project) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        sound.playClick();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [project, onClose]);

  return (
    <AnimatePresence>
      {project && (
        <div
          id="project-case-drawer"
          role="dialog"
          aria-modal="true"
          aria-labelledby="project-drawer-title"
          className="fixed inset-0 z-[120] flex justify-end"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={() => {
              sound.playClick();
              onClose();
            }}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
          />

          {/* Slide-Over Panel */}
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 34, mass: 0.85 }}
            className="relative z-10 flex h-full w-full max-w-xl flex-col border-l border-white/15 bg-[#0b0c10]/95 shadow-2xl backdrop-blur-xl"
          >
            {/* Sticky Header */}
            <div className="flex items-center justify-between gap-4 border-b border-white/10 px-5 py-4 sm:px-7">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-950/30 px-2.5 py-0.5 font-mono text-[10px] tracking-wider text-emerald-400 uppercase">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  <span>{project.status}</span>
                </span>
                <span className="font-mono text-[10px] tracking-wider2 text-fg-dim uppercase">
                  {project.category}
                </span>
              </div>

              <button
                id="project-drawer-close"
                type="button"
                onClick={() => {
                  sound.playClick();
                  onClose();
                }}
                aria-label="Close case study"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-white/5 text-fg-muted transition-all hover:border-white/30 hover:text-white active:scale-95"
              >
                <X size={15} />
              </button>
            </div>

            {/* Scrollable Body */}
            <div
              data-lenis-prevent
              className="flex-1 overflow-y-auto overscroll-contain px-5 py-6 sm:px-7"
            >
              <h2
                id="project-drawer-title"
                className="font-sans text-2xl font-bold tracking-tight text-white sm:text-3xl"
              >
                {project.title}
              </h2>
              <p className="mt-1 font-mono text-xs text-emerald-400">{project.subtitle}</p>

              {/* Outcome Metric Bar */}
              <div className="mt-5 flex items-center justify-between rounded-xl border border-white/10 bg-[#111319] px-4 py-3">
                <span className="font-mono text-2xs tracking-wider2 text-fg-dim uppercase">
                  {project.metricLabel}
                </span>
                <span className="tnum font-mono text-lg font-bold text-white">
                  {project.metricNumber}
                </span>
              </div>

              {/* Live Visual Preview */}
              <SitePreviewFrame
                title={project.title}
                url={project.url}
                subtitle={project.metricLabel}
                badge={project.status}
                mobilePreview={project.mobilePreview}
                allowEmbed={project.allowEmbed}
                ctaLabel={project.ctaLabel || 'Open'}
              />

              {/* Summary */}
              <div className="mt-6">
                <h3 className="font-mono text-2xs tracking-wider2 text-fg-dim uppercase">
                  Overview
                </h3>
                <p
                  id="project-drawer-summary"
                  className="mt-2 text-sm leading-relaxed text-fg-muted"
                >
                  {project.description}
                </p>
              </div>

              {/* Architecture */}
              {project.architecture && (
                <div className="mt-5 rounded-xl border border-white/10 bg-white/[0.02] p-4">
                  <div className="flex items-center gap-2 font-mono text-2xs tracking-wider2 text-emerald-400 uppercase">
                    <Layers size={12} />
                    <span>Architecture</span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-fg-muted">
                    {project.architecture}
                  </p>
                </div>
              )}

              {/* Highlights */}
              {project.highlights.length > 0 && (
                <div className="mt-6">
                  <h3 className="font-mono text-2xs tracking-wider2 text-fg-dim uppercase">
                    Key Deliverables &amp; Outcomes
                  </h3>
                  <ul className="mt-3 space-y-2.5">
                    {project.highlights.map((item) => (
                      <li
                        key={item}
                        className="flex items-start gap-2.5 text-sm leading-relaxed text-fg-muted"
                      >
                        <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-emerald-400" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Client Quote */}
              {project.quote && (
                <div className="mt-6 rounded-xl border border-emerald-500/25 bg-emerald-950/15 p-4">
                  <p className="text-sm font-medium italic text-white">
                    &ldquo;{project.quote.lead}&rdquo;
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-fg-muted">
                    {project.quote.body}
                  </p>
                  <p className="mt-2 font-mono text-2xs text-emerald-400 uppercase">
                    &mdash; {project.quote.author}, {project.quote.title}
                  </p>
                </div>
              )}

              {/* Tech Stack */}
              <div className="mt-6">
                <h3 className="font-mono text-2xs tracking-wider2 text-fg-dim uppercase">
                  Stack
                </h3>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {project.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full border border-white/10 bg-white/5 px-3 py-1 font-mono text-xs text-fg-muted"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Sticky Footer CTAs */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-[#08090c] px-5 py-4 sm:px-7">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    onClose();
                    openAIChat(
                      `Give me a technical breakdown of ${project.title} (${project.metricNumber}) and how Louisse built it.`
                    );
                  }}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 py-2 font-mono text-2xs text-fg-muted uppercase transition-colors hover:border-white/30 hover:text-white active:scale-95"
                >
                  <Bot size={13} />
                  <span>Ask AI</span>
                </button>

                <button
                  id="project-drawer-inquire"
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    onClose();
                    scrollToSection('contact');
                  }}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-4 py-2 font-sans text-xs font-semibold text-emerald-300 transition-colors hover:bg-emerald-500/25 active:scale-95"
                >
                  <span>Book a Project Scope</span>
                  <ArrowUpRight size={13} />
                </button>
              </div>

              <a
                href={project.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => sound.playClick()}
                className="inline-flex items-center gap-1.5 rounded-full bg-paper px-5 py-2 font-sans text-xs font-semibold text-ink shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.6)] transition-all hover:bg-fg/90 active:scale-95"
              >
                <span>{project.ctaLabel || 'Visit Live'}</span>
                <ArrowUpRight size={13} />
              </a>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
};
