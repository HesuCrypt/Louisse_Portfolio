import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { BuildItem } from '../components/builder/BuildItem';
import type { BuilderSection } from '../components/builder/builderTypes';

interface SectionHeaderProps {
  /** Zero-padded ordinal, e.g. "02". */
  index: string;
  /** Short uppercase label shown beside the ordinal. */
  label: string;
  title: string;
  /** Right-aligned supporting line on desktop. */
  meta?: string;
  description?: string;
  className?: string;
  /** When set, the cursor types the title instead of it simply appearing. */
  build?: { id: string; section: BuilderSection; order: number };
}

const ease = [0.16, 1, 0.3, 1] as const;

/**
 * The one header pattern used by every section. Centralising it is what fixes
 * the previous layout's worst habit: each section inventing its own eyebrow,
 * heading size and alignment.
 *
 * Entrances are declared per element rather than inherited from a parent
 * variant context, so the header animates correctly wherever it is mounted —
 * including the services page, which has no staggered wrapper of its own.
 */
export const SectionHeader: React.FC<SectionHeaderProps> = ({
  index,
  label,
  title,
  meta,
  description,
  className = '',
  build,
}) => {
  const reduceMotion = useReducedMotion();

  const rise = (delay: number) => ({
    initial: reduceMotion ? false : ({ opacity: 0, y: 14 } as const),
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, margin: '-8%' },
    transition: { duration: 0.6, delay, ease },
  });

  const headerTop = (
    <>
      {/* Rule draws itself in — the single strongest "engineering drawing" cue */}
      {build ? (
        <span aria-hidden="true" className="block h-px bg-line" />
      ) : (
        <motion.span
          aria-hidden="true"
          className="block h-px origin-left bg-line"
          initial={reduceMotion ? false : { scaleX: 0 }}
          whileInView={{ scaleX: 1 }}
          viewport={{ once: true, margin: '-8%' }}
          transition={{ duration: 0.9, ease }}
        />
      )}
    </>
  );

  const eyebrowRow = (
    <div className="flex flex-col gap-2 pt-6 md:flex-row md:items-end md:justify-between md:gap-10 md:pt-8">
      <p className="font-mono text-2xs tracking-label text-fg-dim uppercase">
        <span className="tnum text-fg-muted">{index}</span>
        <span className="px-2 text-line-strong">/</span>
        <span>{label}</span>
      </p>
      {meta ? (
        <p className="shrink-0 font-sans text-xs text-fg-dim md:text-right">
          {meta}
        </p>
      ) : null}
    </div>
  );

  return (
    <header className={className}>
      {build ? (
        <BuildItem
          id={`${build.id}-eyebrow`}
          section={build.section}
          order={Math.max(0, build.order - 0.5)}
          type="frame"
        >
          {headerTop}
          {eyebrowRow}
        </BuildItem>
      ) : (
        <>
          {headerTop}
          <motion.div {...rise(0.06)}>{eyebrowRow}</motion.div>
        </>
      )}

      <div className="mt-3">
        {build ? (
          <h2 className="font-sans text-[clamp(1.7rem,3.8vw,2.9rem)] leading-[1.06] font-medium tracking-[-0.035em] text-fg [text-wrap:balance]">
            <BuildItem
              as="span"
              id={build.id}
              section={build.section}
              order={build.order}
              type="typewriter"
              content={title}
              className="block"
            />
          </h2>
        ) : (
          <motion.h2
            {...rise(0.12)}
            className="font-sans text-[clamp(1.7rem,3.8vw,2.9rem)] leading-[1.06] font-medium tracking-[-0.035em] text-fg [text-wrap:balance]"
          >
            {title}
          </motion.h2>
        )}

        {description ? (
          build ? (
            <BuildItem
              as="p"
              id={`${build.id}-desc`}
              section={build.section}
              order={build.order + 0.5}
              type="frame"
              className="mt-4 max-w-[48ch] text-[0.9375rem] leading-[1.7] text-fg-muted"
            >
              {description}
            </BuildItem>
          ) : (
            <motion.p
              {...rise(0.24)}
              className="mt-4 max-w-[48ch] text-[0.9375rem] leading-[1.7] text-fg-muted"
            >
              {description}
            </motion.p>
          )
        ) : null}
      </div>
    </header>
  );
};
