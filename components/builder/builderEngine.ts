import {
  CURSOR_ROLES,
  SECTION_ORDER,
  createCursors,
  type AccentKind,
  type BuildElement,
  type BuilderSection,
  type CursorModel,
  type CursorRole,
} from './builderTypes';
import type { BuilderAudioApi } from '../../lib/builderAudio';

/**
 * High-performance 5-cursor swarm autonomous build choreography.
 *
 * Capabilities:
 * - 5 concurrent collaborator cursors (Desktop: SVG arrows + role badges; Mobile: color-coded AI Sparks):
 *     * architect  (Emerald #10B981): frames & connectors
 *     * copywriter (Cyan    #06B6D4): typewriter copy
 *     * systems    (Violet  #A78BFA): stamps, pills & buttons
 *     * metrics    (Amber   #F59E0B): counters & secondary frames
 *     * polish     (Sky     #38BDF8): badges, micro-copy & accents
 * - Viewport-Wave orchestration: groups nearby visible elements in each section into
 *   viewport waves, scrolling ONCE smoothly per wave (zero up/down bounce).
 * - Zero-thrash rect caching: caches document coordinates prior to RAF drag/glide loops.
 * - Tab visibility pause: pauses automatically when `document.hidden === true`.
 * - Anti-Freeze Dual-Trigger Race Condition with 900ms Inactivity Watchdog.
 */

export interface CancelToken {
  cancelled: boolean;
}

export interface EngineHooks {
  getElements(): BuildElement[];
  isDone(id: string): boolean;
  markDone(id: string): void;
  cursor: CursorModel;
  cursors?: Record<CursorRole, CursorModel>;
  audio: BuilderAudioApi;
  onSection(section: BuilderSection): void;
  /** Multiplies every duration down. 1 = authored pace. */
  speed?: number;
}

type Point = { x: number; y: number };

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

const raf = (cb: () => void) =>
  typeof requestAnimationFrame === 'function'
    ? requestAnimationFrame(cb)
    : (setTimeout(cb, 16) as unknown as number);

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/** Viewport coords -> document coords. */
const toDoc = (vx: number, vy: number): Point => ({
  x: vx + (typeof window !== 'undefined' ? window.scrollX || 0 : 0),
  y: vy + (typeof window !== 'undefined' ? window.scrollY || 0 : 0),
});

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Pauses execution while the browser tab is hidden (`document.hidden`) so the
 * cursors never build elements in the background when the user isn't looking.
 */
function waitUntilTabVisible(token: CancelToken): Promise<void> {
  if (typeof document === 'undefined' || !document.hidden || token.cancelled) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    let poll: ReturnType<typeof setInterval> | null = null;
    const done = () => {
      document.removeEventListener('visibilitychange', onVis);
      if (poll) clearInterval(poll);
      resolve();
    };
    const onVis = () => {
      if (!document.hidden || token.cancelled) done();
    };
    document.addEventListener('visibilitychange', onVis);
    poll = setInterval(() => {
      if (!document.hidden || token.cancelled) done();
    }, 200);
  });
}

function compareElements(a: BuildElement, b: BuildElement): number {
  const sa = SECTION_ORDER.indexOf(a.sectionId);
  const sb = SECTION_ORDER.indexOf(b.sectionId);
  if (sa !== sb) return sa - sb;
  if (a.order !== b.order) return a.order - b.order;
  return a.id.localeCompare(b.id);
}

/** Micro-vibration haptic feedback for supported mobile devices */
function triggerHaptic(durationMs: number) {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(durationMs);
    } catch {
      // Haptics disabled or unavailable
    }
  }
}

/**
 * Robustly resolve an element's DOM node with a retry/poll window up to `maxWaitMs`.
 * Eliminates silent skips caused by hydration or re-rendering latencies.
 */
async function resolveElementRef(
  token: CancelToken,
  el: BuildElement,
  maxWaitMs = 300
): Promise<HTMLElement | null> {
  if (!el?.ref) return null;
  const start = now();
  while (!token.cancelled && now() - start < maxWaitMs) {
    const node = el.ref.current;
    if (node && node.isConnected) {
      return node;
    }
    await sleep(16);
  }
  const finalNode = el.ref.current;
  return finalNode && finalNode.isConnected ? finalNode : null;
}

/* ------------------------------------------------------------------------ */
/* Gesture Tracking & Idle Watchdog State                                   */
/* ------------------------------------------------------------------------ */

let isUserReading = false;
let readingIdleTimer: ReturnType<typeof setTimeout> | null = null;
let resumeResolver: (() => void) | null = null;
let currentScrollAbort: (() => void) | null = null;

export const initScrollWatchdog = (onUserInterrupt?: () => void): (() => void) => {
  if (typeof window === 'undefined') return () => {};

  let touchStartY = 0;

  const handleUserGesture = () => {
    isUserReading = true;
    if (currentScrollAbort) {
      currentScrollAbort();
      currentScrollAbort = null;
    }
    onUserInterrupt?.();

    // Reset countdown on intentional scroll/touch event
    if (readingIdleTimer) clearTimeout(readingIdleTimer);

    // Agile watchdog: 900ms after user pauses touching/scrolling, resume auto-scroll immediately
    readingIdleTimer = setTimeout(() => {
      isUserReading = false;
      if (resumeResolver) {
        resumeResolver();
        resumeResolver = null;
      }
    }, 900);
  };

  const wheelHandler = (e: WheelEvent) => {
    // Filter out trackpad micro-jitter / vibrations
    if (Math.abs(e.deltaY) > 6 || Math.abs(e.deltaX) > 6) {
      handleUserGesture();
    }
  };

  const touchStartHandler = (e: TouchEvent) => {
    if (e.touches[0]) {
      touchStartY = e.touches[0].clientY;
    }
  };

  const touchMoveHandler = (e: TouchEvent) => {
    if (e.touches[0] && Math.abs(e.touches[0].clientY - touchStartY) > 10) {
      handleUserGesture();
    }
  };

  const keyHandler = (e: KeyboardEvent) => {
    if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Space'].includes(e.code)) {
      handleUserGesture();
    }
  };

  window.addEventListener('wheel', wheelHandler, { passive: true });
  window.addEventListener('touchstart', touchStartHandler, { passive: true });
  window.addEventListener('touchmove', touchMoveHandler, { passive: true });
  window.addEventListener('keydown', keyHandler);

  return () => {
    window.removeEventListener('wheel', wheelHandler);
    window.removeEventListener('touchstart', touchStartHandler);
    window.removeEventListener('touchmove', touchMoveHandler);
    window.removeEventListener('keydown', keyHandler);
    if (readingIdleTimer) clearTimeout(readingIdleTimer);
  };
};

/**
 * Checks if an element is currently intersecting the viewport nicely.
 */
function isElementInComfortableViewport(node: HTMLElement): boolean {
  if (typeof window === 'undefined') return true;
  const rect = node.getBoundingClientRect();
  const vh = window.innerHeight || 800;
  const isMobile = window.innerWidth < 768;
  const minTop = vh * 0.05;
  const maxBottom = isMobile ? vh * 0.85 : vh * 0.92;
  return rect.top >= minTop && rect.bottom <= maxBottom;
}

/**
 * Checks if a wave/section anchor is framed in the upper portion of the viewport
 * so the section's cards/content underneath are visible on screen before building starts.
 */
function isAnchorFramedInViewport(node: HTMLElement): boolean {
  if (typeof window === 'undefined') return true;
  const rect = node.getBoundingClientRect();
  const vh = window.innerHeight || 800;
  const minTop = Math.max(72, vh * 0.08);
  const maxTop = vh * 0.36;
  return rect.top >= minTop && rect.top <= maxTop;
}

/**
 * Helper: Detects if user manually scrolled the element into view.
 */
function waitForElementVisible(token: CancelToken, element: HTMLElement): Promise<void> {
  return new Promise((resolve) => {
    if (token.cancelled || isElementInComfortableViewport(element)) {
      return resolve();
    }

    let observer: IntersectionObserver | null = null;
    let pollInterval: ReturnType<typeof setInterval> | null = null;

    const cleanup = () => {
      if (observer) {
        observer.disconnect();
        observer = null;
      }
      if (pollInterval) {
        clearInterval(pollInterval);
        pollInterval = null;
      }
      resolve();
    };

    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          if (token.cancelled || entries[0]?.isIntersecting) {
            cleanup();
          }
        },
        { threshold: 0.15 }
      );
      observer.observe(element);
    }

    pollInterval = setInterval(() => {
      if (token.cancelled || isElementInComfortableViewport(element)) {
        cleanup();
      }
    }, 80);
  });
}

/**
 * Smooth Camera Glide with Deceleration Settle & Gesture Cancellation.
 */
function smoothScrollToTarget(
  token: CancelToken,
  element: HTMLElement,
  speed = 1
): Promise<void> {
  return new Promise((resolve) => {
    if (token.cancelled || typeof window === 'undefined') return resolve();

    const isMobile = window.innerWidth < 768;
    const vh = window.innerHeight || 800;
    const rect = element.getBoundingClientRect();
    // Frame sections cleanly just below the fixed header with room for cards below
    const targetOffset = Math.max(96, isMobile ? vh * 0.16 : vh * 0.16);
    const targetY = Math.max(0, window.scrollY + rect.top - targetOffset);

    // If already framed in the upper portion of the viewport, don't scroll unnecessarily
    if (isAnchorFramedInViewport(element)) {
      resolve();
      return;
    }

    const delta = Math.abs(targetY - window.scrollY);
    if (delta < 20) return resolve();

    let done = false;
    let settleTimer: ReturnType<typeof setTimeout> | null = null;
    let progressCheck: ReturnType<typeof setInterval> | null = null;

    const cleanup = () => {
      if (done) return;
      done = true;
      if (settleTimer) clearTimeout(settleTimer);
      if (progressCheck) clearInterval(progressCheck);
      window.removeEventListener('wheel', abortListener);
      window.removeEventListener('touchmove', abortListener);
      window.removeEventListener('scroll', onScrollEnd);
      if (currentScrollAbort === cleanup) currentScrollAbort = null;
      resolve();
    };

    const abortListener = () => {
      isUserReading = true;
      cleanup();
    };

    const onScrollEnd = () => {
      if (settleTimer) clearTimeout(settleTimer);
      settleTimer = setTimeout(cleanup, 50);
    };

    // Resolve early only once the smooth scroll actually reaches targetY
    progressCheck = setInterval(() => {
      if (Math.abs(window.scrollY - targetY) <= 16) {
        cleanup();
      }
    }, 40);

    currentScrollAbort = cleanup;
    window.addEventListener('wheel', abortListener, { passive: true });
    window.addEventListener('touchmove', abortListener, { passive: true });
    window.addEventListener('scroll', onScrollEnd, { passive: true });

    try {
      window.scrollTo({
        top: targetY,
        behavior: 'smooth',
      });
    } catch {
      window.scrollTo(0, targetY);
    }

    // Safety fallback: enough time for smooth scroll to finish bringing the section into full view
    const maxDuration = clamp(delta * 0.35, 180, 520) / speed;
    setTimeout(cleanup, maxDuration + 80);
  });
}

/**
 * Seamless Section Transition with Guaranteed Auto-Resume:
 * 1. Agile micro-pause (200ms) to allow layout settle without freezing the tour.
 * 2. If already in view, bypasses immediately without delay.
 * 3. If user is touching/reading, races an agile 900ms watchdog with IntersectionObserver.
 * 4. Smoothly glides camera to next element.
 */
async function transitionToNextSection(
  token: CancelToken,
  nextElement: HTMLElement,
  isNewSection: boolean,
  speed = 1
): Promise<void> {
  if (token.cancelled || typeof window === 'undefined') return;

  // Deliberate breath between sections
  if (isNewSection) {
    const readingBufferMs = 500 / speed;
    const startDwell = now();
    while (!token.cancelled && now() - startDwell < readingBufferMs) {
      await waitUntilTabVisible(token);
      await sleep(25);
    }
  }

  if (token.cancelled) return;

  // If already framed in the upper viewport, proceed directly with zero pause
  if (isAnchorFramedInViewport(nextElement)) {
    return;
  }

  // If user is actively touching or reading, race:
  // Option A: 900ms of no touches (Inactivity Watchdog resumes)
  // Option B: User manually scrolled the element into view
  if (isUserReading) {
    const watchdogPromise = new Promise<void>((resolve) => {
      resumeResolver = resolve;
    });
    const manualScrollPromise = waitForElementVisible(token, nextElement);

    await Promise.race([watchdogPromise, manualScrollPromise]);
    resumeResolver = null;
  }

  if (token.cancelled) return;

  // Auto-scroll resumes smoothly to the next element
  await smoothScrollToTarget(token, nextElement, speed);

  // Ultra-crisp settle pause to ensure bounding boxes stabilize
  await sleep(20 / speed);
}

/* ------------------------------------------------------------------------ */
/* Primitives                                                                */
/* ------------------------------------------------------------------------ */

function moveDuration(distance: number, speed: number): number {
  return clamp(180 + distance * 0.35, 180, 620) / speed;
}

function glide(
  token: CancelToken,
  cursor: CursorModel,
  to: Point,
  ms: number
): Promise<void> {
  return new Promise((resolve) => {
    const fromX = cursor.x;
    const fromY = cursor.y;
    const dx = to.x - fromX;
    const dy = to.y - fromY;
    if (Math.hypot(dx, dy) < 1) {
      cursor.x = to.x;
      cursor.y = to.y;
      return resolve();
    }
    const startedAt = now();

    const step = () => {
      if (token.cancelled) return resolve();
      const p = clamp((now() - startedAt) / ms, 0, 1);
      const e = easeInOut(p);
      cursor.x = fromX + dx * e;
      cursor.y = fromY + dy * e;
      if (p < 1) raf(step);
      else resolve();
    };
    raf(step);
  });
}

/** Runs `tick(progress)` every frame for `ms`, resolving when it reaches 1. */
function run(
  token: CancelToken,
  ms: number,
  tick: (progress: number) => void
): Promise<void> {
  return new Promise((resolve) => {
    const startedAt = now();
    const step = () => {
      if (token.cancelled) return resolve();
      const p = clamp((now() - startedAt) / ms, 0, 1);
      tick(p);
      if (p < 1) raf(step);
      else resolve();
    };
    raf(step);
  });
}

function centerOf(node: HTMLElement): Point {
  const r = node.getBoundingClientRect();
  return toDoc(r.left + r.width / 2, r.top + r.height / 2);
}

function dist(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Glides to a cached target point, adding a whoosh when the transit is long. */
async function travel(
  token: CancelToken,
  h: EngineHooks,
  target: Point | (() => Point),
  minMs = 0
): Promise<void> {
  const speed = h.speed ?? 1;
  const dest = typeof target === 'function' ? target() : target;
  const distance = dist({ x: h.cursor.x, y: h.cursor.y }, dest);
  const ms = Math.max(moveDuration(distance, speed), minMs);
  if (typeof window !== 'undefined' && distance > window.innerHeight * 0.5) {
    h.audio.playWhoosh(ms);
  }
  await glide(token, h.cursor, dest, ms);
}

/* ------------------------------------------------------------------------ */
/* Gestures                                                                  */
/* ------------------------------------------------------------------------ */

function reveal(el: BuildElement) {
  el.onStart?.();
}

function finish(el: BuildElement, h: EngineHooks) {
  el.onProgress?.(1);
  el.onComplete?.();
  h.markDone(el.id);
}

async function stampGesture(token: CancelToken, h: EngineHooks, el: BuildElement, node: HTMLElement) {
  const speed = h.speed ?? 1;
  h.cursor.tool = 'stamp';
  await travel(token, h, centerOf(node));
  if (token.cancelled) return;

  h.cursor.down = true;
  await sleep(60 / speed);
  triggerHaptic(25); // Stamp micro-vibration
  h.audio.playStampPop();
  reveal(el);
  h.cursor.down = false;
  await sleep(85 / speed);
}

const ROLE_ACCENT: Record<CursorRole, AccentKind> = {
  architect: 'emerald',
  copywriter: 'cyan',
  systems: 'violet',
  metrics: 'amber',
  polish: 'sky',
};

async function frameGesture(token: CancelToken, h: EngineHooks, el: BuildElement, node: HTMLElement) {
  const speed = h.speed ?? 1;
  const { cursor } = h;
  const accent: AccentKind = el.accent ?? ROLE_ACCENT[cursor.role] ?? 'emerald';
  const snapshotCorners = () => {
    const r = node.getBoundingClientRect();
    return { tl: toDoc(r.left, r.top), br: toDoc(r.right, r.bottom), w: r.width, h: r.height };
  };

  cursor.tool = 'frame';
  await travel(token, h, snapshotCorners().tl);
  if (token.cancelled) return;

  // Cache rect once before RAF drag loop (zero DOM reflows during animation)
  const box = snapshotCorners();
  const dx = box.br.x - box.tl.x;
  const dy = box.br.y - box.tl.y;
  cursor.down = true;
  cursor.frame = { x: box.tl.x, y: box.tl.y, w: 0, h: 0, phase: 'drag', accent };
  await sleep(25 / speed);

  const diagonal = Math.hypot(box.w, box.h);
  const dragMs = clamp(300 + diagonal * 0.3, 360, 720) / speed;
  await run(token, dragMs, (p) => {
    const e = easeInOut(p);
    cursor.x = box.tl.x + dx * e;
    cursor.y = box.tl.y + dy * e;
    cursor.frame = {
      x: box.tl.x,
      y: box.tl.y,
      w: dx * e,
      h: dy * e,
      phase: 'drag',
      accent,
    };
  });
  if (token.cancelled) return;

  // Release at exact corner: flash, snap, and the content appears.
  cursor.down = false;
  cursor.frame = {
    x: box.tl.x,
    y: box.tl.y,
    w: dx,
    h: dy,
    phase: 'flash',
    accent,
  };
  triggerHaptic(15); // Frame snap micro-vibration
  h.audio.playFrameSnap();
  reveal(el);
  await sleep(110 / speed);
  cursor.frame = null;
}

async function typewriterGesture(
  token: CancelToken,
  h: EngineHooks,
  el: BuildElement,
  node: HTMLElement
) {
  const speed = h.speed ?? 1;
  const { cursor } = h;
  const text = el.content ?? el.textContent ?? node.textContent ?? '';

  const caretPoint = (): Point => {
    const c = el.getCaret?.();
    if (c) {
      cursor.caretH = c.h;
      return toDoc(c.x, c.y);
    }
    const r = node.getBoundingClientRect();
    return toDoc(r.left, r.top);
  };

  cursor.tool = 'type';
  await travel(token, h, caretPoint);
  if (token.cancelled) return;

  cursor.down = true;
  await sleep(22 / speed);
  cursor.down = false;
  cursor.caret = true;
  reveal(el);

  const total = clamp(text.length * 26, 300, 1150) / speed;
  let typed = 0;
  await run(token, total, (p) => {
    const chars = Math.round(p * text.length);
    if (chars === typed) return; // Skip redundant React renders and layout reads when character count hasn't changed
    el.onProgress?.(p);
    for (let i = typed; i < chars; i += 1) {
      if (text[i] !== ' ') {
        h.audio.playKeyClick();
        triggerHaptic(5);
      }
    }
    typed = chars;
    const pt = caretPoint();
    cursor.x = pt.x;
    cursor.y = pt.y;
  });

  cursor.caret = false;
  await sleep(65 / speed);
}

async function counterGesture(token: CancelToken, h: EngineHooks, el: BuildElement, node: HTMLElement) {
  const speed = h.speed ?? 1;
  const { cursor } = h;

  cursor.tool = 'counter';
  await travel(token, h, centerOf(node));
  if (token.cancelled) return;

  cursor.down = true;
  await sleep(28 / speed);
  cursor.down = false;
  triggerHaptic(20);
  h.audio.playStampPop();
  reveal(el); // label appears on the click, number still at 0

  const ticks = Math.max(1, el.ticks ?? 24);
  let lastTick = 0;
  await run(token, 900 / speed, (p) => {
    const eased = easeOut(p);
    const tick = Math.floor(eased * ticks);
    if (tick !== lastTick) {
      lastTick = tick;
      el.onProgress?.(eased); // Only notify React when integer step ticks
      h.audio.playCounterBlip();
      triggerHaptic(5);
    }
  });
  el.onProgress?.(1);
  await sleep(70 / speed);
}

async function connectorGesture(
  token: CancelToken,
  h: EngineHooks,
  el: BuildElement,
  node: HTMLElement
) {
  const speed = h.speed ?? 1;
  const { cursor } = h;

  const snapshotEnds = () => {
    const r = node.getBoundingClientRect();
    const horizontal = r.width >= r.height;
    return horizontal
      ? { a: toDoc(r.left, r.top + r.height / 2), b: toDoc(r.right, r.top + r.height / 2), length: r.width }
      : { a: toDoc(r.left + r.width / 2, r.top), b: toDoc(r.left + r.width / 2, r.bottom), length: r.height };
  };

  cursor.tool = 'path';
  await travel(token, h, snapshotEnds().a);
  if (token.cancelled) return;

  // Cache connector endpoints once before RAF loop
  const cached = snapshotEnds();
  const dx = cached.b.x - cached.a.x;
  const dy = cached.b.y - cached.a.y;

  cursor.down = true;
  reveal(el);

  let lastBlip = 0;
  await run(token, clamp(cached.length * 0.85, 340, 950) / speed, (p) => {
    const e = easeInOut(p);
    cursor.x = cached.a.x + dx * e;
    cursor.y = cached.a.y + dy * e;
    el.onProgress?.(e);
    if (now() - lastBlip > 70) {
      lastBlip = now();
      h.audio.playCounterBlip();
      triggerHaptic(5);
    }
  });

  cursor.down = false;
  triggerHaptic(15);
  h.audio.playFrameSnap();
  await sleep(25 / speed);
}

async function build(token: CancelToken, h: EngineHooks, el: BuildElement, node: HTMLElement) {
  switch (el.type) {
    case 'stamp':
      return stampGesture(token, h, el, node);
    case 'frame':
      return frameGesture(token, h, el, node);
    case 'typewriter':
      return typewriterGesture(token, h, el, node);
    case 'counter':
      return counterGesture(token, h, el, node);
    case 'connector':
      return connectorGesture(token, h, el, node);
  }
}

/* ------------------------------------------------------------------------ */
/* Orchestrator                                                              */
/* ------------------------------------------------------------------------ */

function rolePreferenceScore(role: CursorRole, el: BuildElement): number {
  switch (role) {
    case 'architect':
      return el.type === 'frame' || el.type === 'connector' ? 120 : 0;
    case 'copywriter':
      return el.type === 'typewriter' ? 120 : el.type === 'counter' ? 40 : 0;
    case 'systems':
      return el.type === 'stamp' ? 120 : 0;
    case 'metrics':
      return el.type === 'counter' ? 130 : el.type === 'frame' ? 90 : 0;
    case 'polish':
      return el.type === 'stamp' ? 100 : el.type === 'typewriter' ? 85 : 0;
  }
}

function isFrameWorker(role: CursorRole): boolean {
  return role === 'architect' || role === 'metrics';
}

/**
 * Walks every registered element using 5 concurrent collaborator cursors
 * organized in Viewport Waves (scroll ONCE smoothly per visible row/wave,
 * zero back-and-forth bouncing, zero per-frame layout thrash).
 */
export async function runBuild(token: CancelToken, h: EngineHooks): Promise<boolean> {
  const speed = h.speed ?? 1;
  const cursors: Record<CursorRole, CursorModel> = h.cursors ?? createCursors();
  if (!h.cursors) {
    cursors.architect = h.cursor;
  }

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1000;
  const startXs: Record<CursorRole, number> = {
    architect: vw * 0.22,
    copywriter: vw * 0.36,
    systems: vw * 0.5,
    metrics: vw * 0.64,
    polish: vw * 0.78,
  };

  for (const role of CURSOR_ROLES) {
    const c = cursors[role];
    if (c.x === 0 && c.y === 0) {
      const start = toDoc(startXs[role], 24);
      c.x = start.x;
      c.y = start.y;
    }
    c.visible = true;
    c.tool = 'idle';
  }

  await sleep(80 / speed);

  let currentSection: BuilderSection | null = null;
  const claimedIds = new Set<string>();
  const activePoints = new Map<CursorRole, Point>();

  while (!token.cancelled) {
    await waitUntilTabVisible(token);
    if (token.cancelled) break;

    const pending = h
      .getElements()
      .filter((e) => !h.isDone(e.id))
      .sort(compareElements);
    if (pending.length === 0) break;

    const sectionId = pending[0].sectionId;
    const isNewSection = currentSection !== null && sectionId !== currentSection;
    if (sectionId !== currentSection) {
      currentSection = sectionId;
      h.onSection(currentSection);
    }

    let isFirstWaveOfSection = isNewSection;

    // Partition active section into Viewport Waves
    while (!token.cancelled) {
      await waitUntilTabVisible(token);
      if (token.cancelled) break;

      const remainingInSection = h
        .getElements()
        .filter((e) => e.sectionId === sectionId && !h.isDone(e.id))
        .sort(compareElements);
      if (remainingInSection.length === 0) break;

      const anchor = remainingInSection[0];
      const anchorNode = await resolveElementRef(token, anchor, 300 / speed);
      if (token.cancelled) break;

      if (!anchorNode || !anchorNode.isConnected) {
        finish(anchor, { ...h, cursor: cursors.architect });
        continue;
      }

      // Scroll ONCE smoothly per wave if anchor isn't framed in the upper viewport
      if (isFirstWaveOfSection || !isAnchorFramedInViewport(anchorNode)) {
        await transitionToNextSection(token, anchorNode, isFirstWaveOfSection, speed);
        if (token.cancelled) break;
      }
      isFirstWaveOfSection = false;

      // Snapshot document centers & tops ONCE for this wave, clamping strictly to elements
      // currently visible on screen so lower elements wait for the next wave.
      const sy = typeof window !== 'undefined' ? window.scrollY || 0 : 0;
      const vh = typeof window !== 'undefined' ? window.innerHeight || 800 : 800;
      const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
      const waveSpan = isMobile ? vh * 0.48 : vh * 0.58;
      const anchorTop = anchorNode.getBoundingClientRect().top + sy;

      const waveItems: Array<{ el: BuildElement; node: HTMLElement; center: Point; top: number }> = [];
      for (const el of remainingInSection) {
        const node = el.ref.current;
        if (!node || !node.isConnected) {
          if (el.id === anchor.id) {
            waveItems.push({ el, node: anchorNode, center: centerOf(anchorNode), top: anchorTop });
          }
          continue;
        }
        const r = node.getBoundingClientRect();
        const docTop = r.top + sy;
        const isVisibleOnScreen = r.top >= 0 && r.top <= vh * 0.84;
        if (el.id === anchor.id || (isVisibleOnScreen && docTop <= anchorTop + waveSpan)) {
          waveItems.push({
            el,
            node,
            center: toDoc(r.left + r.width / 2, r.top + r.height / 2),
            top: docTop,
          });
        }
      }

      if (waveItems.length === 0) {
        waveItems.push({ el: anchor, node: anchorNode, center: centerOf(anchorNode), top: anchorTop });
      }

      const waveIds = new Set(waveItems.map((w) => w.el.id));
      const waveMap = new Map(waveItems.map((w) => [w.el.id, w]));

      const pickForRole = (role: CursorRole) => {
        const remainingWave = remainingInSection
          .filter((e) => waveIds.has(e.id) && !h.isDone(e.id) && !claimedIds.has(e.id));
        if (remainingWave.length === 0) return undefined;

        const hasContainerFrame = remainingInSection.some(
          (e) => waveIds.has(e.id) && !h.isDone(e.id) && (e.type === 'frame' || e.type === 'connector') && e.order <= 4
        );
        const waveFramesPending = remainingInSection.some(
          (e) => waveIds.has(e.id) && !h.isDone(e.id) && (e.type === 'frame' || e.type === 'connector')
        );

        let pool: BuildElement[] = remainingWave;
        if (hasContainerFrame) {
          const topFrames = remainingWave.filter((e) => (e.type === 'frame' || e.type === 'connector') && e.order <= 4);
          if (topFrames.length === 0 || (!isFrameWorker(role) && remainingWave.length <= 2)) {
            return undefined;
          }
          pool = topFrames;
        } else if (waveFramesPending) {
          const frames = remainingWave.filter((e) => e.type === 'frame' || e.type === 'connector');
          if (frames.length > 0 && isFrameWorker(role)) {
            pool = frames;
          } else if (!isFrameWorker(role)) {
            // Non-frame workers can build top-level non-frame header elements (order < 10),
            // otherwise wait briefly for card frames to snap so child text doesn't float in empty space
            const nonCardHead = remainingWave.filter((e) => e.order < 10 && e.type !== 'frame');
            if (nonCardHead.length === 0) return undefined;
            pool = nonCardHead;
          }
        }

        // Score candidates by role preference + spatial separation from sibling active cursors
        let best: BuildElement | undefined;
        let bestScore = -Infinity;

        for (const candidate of pool) {
          const meta = waveMap.get(candidate.id);
          let score = rolePreferenceScore(role, candidate);
          // Slight tie-breaker preferring earlier order
          score -= candidate.order * 0.05;

          if (meta && activePoints.size > 0) {
            let minSiblingDist = Infinity;
            for (const [otherRole, pt] of activePoints.entries()) {
              if (otherRole === role) continue;
              const d = dist(meta.center, pt);
              if (d < minSiblingDist) minSiblingDist = d;
            }
            if (minSiblingDist < 90) {
              score -= 60; // Avoid stacking cursor badges on adjacent pills
            } else {
              score += Math.min(40, minSiblingDist * 0.08);
            }
          }

          if (score > bestScore) {
            bestScore = score;
            best = candidate;
          }
        }

        return best;
      };

      const runWaveWorker = async (role: CursorRole) => {
        const workerHooks: EngineHooks = {
          ...h,
          cursor: cursors[role],
        };

        while (!token.cancelled) {
          await waitUntilTabVisible(token);
          if (token.cancelled) break;

          // Refresh remaining set from live registry
          const stillPendingInWave = Array.from(waveIds).some((id) => !h.isDone(id));
          if (!stillPendingInWave) break;

          const target = pickForRole(role);
          if (!target) {
            cursors[role].tool = 'idle';
            await sleep(22 / speed);
            continue;
          }

          const cachedMeta = waveMap.get(target.id);
          claimedIds.add(target.id);
          if (cachedMeta) {
            activePoints.set(role, cachedMeta.center);
          }

          try {
            const node = cachedMeta?.node.isConnected
              ? cachedMeta.node
              : await resolveElementRef(token, target, 200 / speed);
            if (token.cancelled) break;

            if (!node || !node.isConnected) {
              finish(target, workerHooks);
              continue;
            }

            await build(token, workerHooks, target, node);
            if (token.cancelled) break;
            finish(target, workerHooks);
          } finally {
            claimedIds.delete(target.id);
            activePoints.delete(role);
          }
        }

        cursors[role].tool = 'idle';
      };

      await Promise.all(CURSOR_ROLES.map((role) => runWaveWorker(role)));
    }
  }

  if (token.cancelled) return false;

  // Clean exit: fade out and hide all 5 pointers permanently
  for (const role of CURSOR_ROLES) {
    const c = cursors[role];
    c.visible = false;
    c.frame = null;
    c.caret = false;
    c.down = false;
  }
  return !token.cancelled;
}
