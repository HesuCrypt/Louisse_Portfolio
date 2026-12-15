'use client';

import React, { useEffect, useRef, useState } from 'react';
import { FastForward, X } from 'lucide-react';
import { useBuilder } from './DOMSequenceRegistry';
import {
  CURSOR_ROLES,
  type AccentKind,
  type CursorRole,
  type ToolKind,
} from './builderTypes';

const ROLE_META: Record<
  CursorRole,
  {
    name: string;
    fill: string;
    stroke: string;
    badgeBorder: string;
    badgeBg: string;
    badgeText: string;
    sparkBg: string;
    sparkGlow: string;
    sparkPing: string;
    caretBg: string;
    caretGlow: string;
    ringBorder: string;
  }
> = {
  architect: {
    name: 'Louisse // Architect',
    fill: '#10B981',
    stroke: '#022c22',
    badgeBorder: 'border-emerald-400/50',
    badgeBg: 'bg-[#05100c]/95',
    badgeText: 'text-emerald-300',
    sparkBg: 'bg-emerald-400',
    sparkGlow: '0 0 15px #10B981',
    sparkPing: 'bg-emerald-300',
    caretBg: 'bg-emerald-300',
    caretGlow: '0 0 10px #10B981',
    ringBorder: 'border-emerald-400',
  },
  copywriter: {
    name: 'AI // Copy',
    fill: '#06B6D4',
    stroke: '#083344',
    badgeBorder: 'border-cyan-400/50',
    badgeBg: 'bg-[#041014]/95',
    badgeText: 'text-cyan-300',
    sparkBg: 'bg-cyan-400',
    sparkGlow: '0 0 15px #06B6D4',
    sparkPing: 'bg-cyan-300',
    caretBg: 'bg-cyan-300',
    caretGlow: '0 0 10px #06B6D4',
    ringBorder: 'border-cyan-400',
  },
  systems: {
    name: 'AI // Systems',
    fill: '#A78BFA',
    stroke: '#2e1065',
    badgeBorder: 'border-violet-400/50',
    badgeBg: 'bg-[#0c0717]/95',
    badgeText: 'text-violet-300',
    sparkBg: 'bg-violet-400',
    sparkGlow: '0 0 15px #A78BFA',
    sparkPing: 'bg-violet-300',
    caretBg: 'bg-violet-300',
    caretGlow: '0 0 10px #A78BFA',
    ringBorder: 'border-violet-400',
  },
  metrics: {
    name: 'AI // Metrics',
    fill: '#F59E0B',
    stroke: '#451a03',
    badgeBorder: 'border-amber-400/50',
    badgeBg: 'bg-[#140d04]/95',
    badgeText: 'text-amber-300',
    sparkBg: 'bg-amber-400',
    sparkGlow: '0 0 15px #F59E0B',
    sparkPing: 'bg-amber-300',
    caretBg: 'bg-amber-300',
    caretGlow: '0 0 10px #F59E0B',
    ringBorder: 'border-amber-400',
  },
  polish: {
    name: 'AI // UI',
    fill: '#38BDF8',
    stroke: '#0c4a6e',
    badgeBorder: 'border-sky-400/50',
    badgeBg: 'bg-[#051018]/95',
    badgeText: 'text-sky-300',
    sparkBg: 'bg-sky-400',
    sparkGlow: '0 0 15px #38BDF8',
    sparkPing: 'bg-sky-300',
    caretBg: 'bg-sky-300',
    caretGlow: '0 0 10px #38BDF8',
    ringBorder: 'border-sky-400',
  },
};

const TOOL_GLYPH: Record<ToolKind, string> = {
  idle: '',
  frame: '⬚',
  type: 'I',
  stamp: '✦',
  counter: '⟳',
  path: '⤹',
};

const ACCENT: Record<AccentKind, { line: string; fill: string; glow: string }> = {
  emerald: { line: '#10B981', fill: 'rgba(16, 185, 129, 0.12)', glow: 'rgba(16, 185, 129, 0.55)' },
  cyan: { line: '#06B6D4', fill: 'rgba(6, 182, 212, 0.14)', glow: 'rgba(6, 182, 212, 0.6)' },
  violet: { line: '#A78BFA', fill: 'rgba(167, 139, 250, 0.14)', glow: 'rgba(167, 139, 250, 0.6)' },
  amber: { line: '#F59E0B', fill: 'rgba(245, 158, 11, 0.14)', glow: 'rgba(245, 158, 11, 0.6)' },
  sky: { line: '#38BDF8', fill: 'rgba(56, 189, 248, 0.14)', glow: 'rgba(56, 189, 248, 0.6)' },
};

interface RoleDomRefs {
  group: HTMLDivElement | null;
  arrow: HTMLDivElement | null;
  spark: HTMLDivElement | null;
  pingRing: HTMLSpanElement | null;
  caret: HTMLSpanElement | null;
  badge: HTMLDivElement | null;
  frame: HTMLDivElement | null;
  frameSize: HTMLSpanElement | null;
  opacity: number;
  lastTool: ToolKind | null;
  wasDown: boolean;
}

function createEmptyDomRefs(): RoleDomRefs {
  return {
    group: null,
    arrow: null,
    spark: null,
    pingRing: null,
    caret: null,
    badge: null,
    frame: null,
    frameSize: null,
    opacity: 0,
    lastTool: null,
    wasDown: false,
  };
}

/**
 * 5-Cursor Swarm Builder Overlay:
 * - Single unified requestAnimationFrame loop painting all 5 pointers simultaneously
 *   with a single scrollX/scrollY/now() read per frame for 60fps efficiency.
 * - Desktop (>= 768px): 5 Figma-style SVG pointers with role pills.
 * - Mobile (< 768px): 5 color-coded glowing AI Energy Sparks with ping rings.
 */
export const BuilderCursor: React.FC = () => {
  const { mode, cursors, isBuilding, isFinished, skipAll } = useBuilder();

  const [isMobile, setIsMobile] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return window.innerWidth < 768;
    }
    return false;
  });

  const domRefs = useRef<Record<CursorRole, RoleDomRefs>>({
    architect: createEmptyDomRefs(),
    copywriter: createEmptyDomRefs(),
    systems: createEmptyDomRefs(),
    metrics: createEmptyDomRefs(),
    polish: createEmptyDomRefs(),
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const checkViewport = () => {
      setIsMobile(window.innerWidth < 768);
    };
    checkViewport();
    window.addEventListener('resize', checkViewport, { passive: true });
    return () => window.removeEventListener('resize', checkViewport);
  }, []);

  useEffect(() => {
    if (mode !== 'cursor' || isFinished) return undefined;

    let frameId = 0;

    const paintAll = () => {
      const sx = window.scrollX;
      const sy = window.scrollY;
      const t = performance.now();

      for (const role of CURSOR_ROLES) {
        const cursor = cursors[role];
        const refs = domRefs.current[role];
        const meta = ROLE_META[role];

        if (refs.group) {
          const hidden = !cursor.visible || isFinished;
          const targetOpacity = hidden ? 0 : t < cursor.userActiveUntil ? 0.35 : 1;
          refs.opacity += (targetOpacity - refs.opacity) * 0.24;
          refs.group.style.opacity = refs.opacity.toFixed(3);
          refs.group.style.transform = `translate3d(${(cursor.x - sx).toFixed(2)}px, ${(cursor.y - sy).toFixed(2)}px, 0)`;
        }

        if (refs.arrow) {
          refs.arrow.style.transform = cursor.down ? 'scale(0.85)' : 'scale(1)';
        }

        if (refs.spark) {
          refs.spark.style.transform = cursor.down ? 'scale(1.3)' : 'scale(1)';
        }

        if (refs.pingRing) {
          if (cursor.down && !refs.wasDown) {
            const ring = refs.pingRing;
            ring.style.transition = 'none';
            ring.style.transform = 'translate(-50%, -50%) scale(1)';
            ring.style.opacity = '0.85';
            requestAnimationFrame(() => {
              ring.style.transition = 'transform 180ms ease-out, opacity 180ms ease-out';
              ring.style.transform = 'translate(-50%, -50%) scale(2.4)';
              ring.style.opacity = '0';
            });
          }
        }
        refs.wasDown = cursor.down;

        if (refs.caret) {
          refs.caret.style.display = cursor.caret ? 'block' : 'none';
          refs.caret.style.height = `${Math.max(14, cursor.caretH)}px`;
        }

        if (refs.badge && refs.lastTool !== cursor.tool) {
          refs.lastTool = cursor.tool;
          const glyph = TOOL_GLYPH[cursor.tool];
          refs.badge.textContent = glyph ? `${meta.name} · ${glyph}` : meta.name;
        }

        if (refs.frame) {
          const box = cursor.frame;
          if (!box || isFinished) {
            refs.frame.style.display = 'none';
          } else {
            const colors = ACCENT[box.accent] ?? ACCENT.emerald;
            const flash = box.phase === 'flash';
            refs.frame.style.display = 'block';
            refs.frame.style.transform = `translate3d(${(box.x - sx).toFixed(2)}px, ${(box.y - sy).toFixed(2)}px, 0)`;
            refs.frame.style.width = `${Math.max(0, box.w).toFixed(2)}px`;
            refs.frame.style.height = `${Math.max(0, box.h).toFixed(2)}px`;
            refs.frame.style.border = `1.5px ${flash ? 'solid' : 'dashed'} ${colors.line}`;
            refs.frame.style.background = flash ? colors.fill : 'rgba(255,255,255,0.02)';
            refs.frame.style.boxShadow = flash
              ? `0 0 24px ${colors.glow}`
              : isMobile
                ? `0 0 10px ${colors.glow}`
                : 'none';

            if (refs.frameSize) {
              refs.frameSize.style.display = isMobile ? 'none' : 'block';
              refs.frameSize.textContent = `${Math.round(box.w)} × ${Math.round(box.h)}`;
            }
          }
        }
      }

      frameId = requestAnimationFrame(paintAll);
    };

    frameId = requestAnimationFrame(paintAll);
    return () => cancelAnimationFrame(frameId);
  }, [mode, cursors, isFinished, isMobile]);

  if (mode !== 'cursor' || isFinished) return null;

  return (
    <>
      <div className="pointer-events-none fixed inset-0 z-[9999] overflow-hidden" aria-hidden="true">
        {CURSOR_ROLES.map((role) => {
          const meta = ROLE_META[role];
          return (
            <React.Fragment key={role}>
              <div
                ref={(el) => {
                  domRefs.current[role].frame = el;
                }}
                className="absolute top-0 left-0 hidden"
                style={{ willChange: 'transform, width, height' }}
              >
                <span
                  ref={(el) => {
                    domRefs.current[role].frameSize = el;
                  }}
                  className={`absolute -top-6 left-0 rounded bg-black/90 px-1.5 py-0.5 font-mono text-[11px] whitespace-nowrap ${meta.badgeText}`}
                />
              </div>

              <div
                ref={(el) => {
                  domRefs.current[role].group = el;
                }}
                data-cursor-role={role}
                className="absolute top-0 left-0"
                style={{ opacity: 0, willChange: 'transform, opacity' }}
              >
                <span
                  ref={(el) => {
                    domRefs.current[role].caret = el;
                  }}
                  className={`absolute top-0 left-[-1px] hidden w-[2px] animate-pulse rounded-full ${meta.caretBg}`}
                  style={{ boxShadow: meta.caretGlow }}
                />

                {isMobile ? (
                  <div className="relative -left-[5px] -top-[5px] h-[10px] w-[10px]">
                    <span
                      ref={(el) => {
                        domRefs.current[role].pingRing = el;
                      }}
                      className={`pointer-events-none absolute left-1/2 top-1/2 h-[18px] w-[18px] rounded-full border ${meta.ringBorder} opacity-0`}
                    />
                    <div
                      ref={(el) => {
                        domRefs.current[role].spark = el;
                      }}
                      className={`relative h-full w-full rounded-full ${meta.sparkBg} transition-transform duration-75`}
                      style={{ boxShadow: meta.sparkGlow }}
                    >
                      <span className={`absolute inset-0 animate-ping rounded-full ${meta.sparkPing} opacity-70`} />
                      <span className="absolute inset-[2px] rounded-full bg-white opacity-90" />
                    </div>
                  </div>
                ) : (
                  <>
                    <div
                      ref={(el) => {
                        domRefs.current[role].arrow = el;
                      }}
                      className="origin-top-left transition-transform duration-75"
                      style={{ filter: 'drop-shadow(0 3px 6px rgba(0,0,0,0.7))' }}
                    >
                      <svg width="20" height="24" viewBox="0 0 22 26" fill="none">
                        <path
                          d="M1.5 1.2 L1.5 19.4 L6.2 15.1 L9.4 22.6 L12.6 21.2 L9.5 13.9 L15.8 13.7 Z"
                          fill={meta.fill}
                          stroke={meta.stroke}
                          strokeWidth="1.4"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </div>

                    <div
                      ref={(el) => {
                        domRefs.current[role].badge = el;
                      }}
                      className={`absolute top-4 left-3.5 rounded-md border ${meta.badgeBorder} ${meta.badgeBg} px-1.5 py-0.5 font-mono text-[10px] leading-none whitespace-nowrap ${meta.badgeText} shadow-xl`}
                    >
                      {meta.name}
                    </div>
                  </>
                )}
              </div>
            </React.Fragment>
          );
        })}
      </div>

      {/* Controls UI (pointer-events-auto) */}
      {isBuilding && (
        <div
          className="pointer-events-auto fixed right-3 z-[9999] flex items-center gap-2 sm:right-4"
          style={{ top: 'calc(var(--topbar-h, 64px) + var(--strip-h, 0px) + 10px)' }}
        >
          {isMobile ? (
            <button
              type="button"
              onClick={skipAll}
              className="flex cursor-pointer items-center gap-1.5 rounded-full border border-white/10 bg-zinc-900/80 px-3 py-1 font-mono text-xs tracking-wider text-zinc-200 uppercase shadow-lg backdrop-blur"
              aria-label="Skip animation"
            >
              <span>Skip</span>
              <X size={12} className="text-emerald-400" />
            </button>
          ) : (
            <button
              type="button"
              onClick={skipAll}
              className="flex cursor-pointer items-center gap-2 rounded-full border border-white/15 bg-black/80 px-3 py-1.5 font-mono text-[11px] tracking-wider text-white/80 uppercase backdrop-blur-md transition-colors hover:border-emerald-400 hover:text-emerald-300"
            >
              <FastForward size={12} className="text-emerald-400" />
              <span>[ Skip Build (ESC) ]</span>
            </button>
          )}
        </div>
      )}
    </>
  );
};
