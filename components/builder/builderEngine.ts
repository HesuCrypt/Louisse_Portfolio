import {
  SECTION_ORDER,
  createCursorModel,
  type BuildElement,
  type BuilderSection,
  type CursorModel,
  type CursorRole,
} from './builderTypes';
import type { BuilderAudioApi } from '../../lib/builderAudio';

/**
 * Framework-free 3-cursor multiplayer autonomous build choreography.
 *
 * Guarantees:
 * - 3 concurrent collaborator cursors (Desktop: SVG arrows + role badges; Mobile: color-coded AI Sparks):
 *     * architect  (Emerald #10B981): frames & connectors
 *     * copywriter (Cyan    #06B6D4): typewriter text & counters
 *     * systems    (Violet  #A78BFA): stamps, pills & action buttons
 * - Section-synchronized waves: all 3 cursors collaborate inside the same section without fighting over scroll.
 * - Anti-Freeze Dual-Trigger Race Condition with 900ms Inactivity Watchdog.
 * - Robust resolveElementRef polling to eliminate silent skips.
 * - Clean completion: unmounts all 3 pointers permanently when assembly ends.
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
    const rect = element.getBoundingClientRect();
    // Align near upper-quarter so tall cards (up to ~550px) fit completely on screen
    const targetOffset = isMobile ? window.innerHeight * 0.2 : window.innerHeight * 0.22;
    const targetY = Math.max(0, window.scrollY + rect.top - targetOffset);

    // If already in comfortable view, don't scroll unnecessarily
    if (isElementInComfortableViewport(element)) {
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

    // If element enters viewport midway during smooth scroll, finish early to avoid waiting
    progressCheck = setInterval(() => {
      if (isElementInComfortableViewport(element)) {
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

    // Safety fallback: tight max duration to avoid lingering
    const maxDuration = clamp(delta * 0.22, 120, 380) / speed;
    setTimeout(cleanup, maxDuration + 60);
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

  // Deliberate breath between sections so visitors can register each completed block
  if (isNewSection) {
    const readingBufferMs = 450 / speed;
    const startDwell = now();
    while (!token.cancelled && now() - startDwell < readingBufferMs) {
      await waitUntilTabVisible(token);
      await sleep(25);
    }
  }

  if (token.cancelled) return;

  // If already in view, proceed directly with zero pause
  if (isElementInComfortableViewport(nextElement)) {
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
  return clamp(160 + distance * 0.32, 160, 560) / speed;
}

function glide(
  token: CancelToken,
  cursor: CursorModel,
  target: () => Point,
  ms: number
): Promise<void> {
  return new Promise((resolve) => {
    const from = { x: cursor.x, y: cursor.y };
    const startedAt = now();

    const step = () => {
      if (token.cancelled) return resolve();
      const p = clamp((now() - startedAt) / ms, 0, 1);
      const e = easeInOut(p);
      const to = target();
      cursor.x = from.x + (to.x - from.x) * e;
      cursor.y = from.y + (to.y - from.y) * e;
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

function centerOf(node: HTMLElement): () => Point {
  return () => {
    const r = node.getBoundingClientRect();
    return toDoc(r.left + r.width / 2, r.top + r.height / 2);
  };
}

function dist(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Glides to a target, adding a whoosh when the transit is long. */
async function travel(
  token: CancelToken,
  h: EngineHooks,
  target: () => Point,
  minMs = 0
): Promise<void> {
  const speed = h.speed ?? 1;
  const distance = dist({ x: h.cursor.x, y: h.cursor.y }, target());
  const ms = Math.max(moveDuration(distance, speed), minMs);
  if (typeof window !== 'undefined' && distance > window.innerHeight * 0.5) {
    h.audio.playWhoosh(ms);
  }
  await glide(token, h.cursor, target, ms);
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
  await sleep(55 / speed);
  triggerHaptic(25); // Stamp micro-vibration
  h.audio.playStampPop();
  reveal(el);
  h.cursor.down = false;
  await sleep(75 / speed);
}

async function frameGesture(token: CancelToken, h: EngineHooks, el: BuildElement, node: HTMLElement) {
  const speed = h.speed ?? 1;
  const { cursor } = h;
  const roleAccent =
    cursor.role === 'copywriter' ? 'cyan' : cursor.role === 'systems' ? 'violet' : 'emerald';
  const accent = el.accent ?? roleAccent;
  const corners = () => {
    const r = node.getBoundingClientRect();
    return { tl: toDoc(r.left, r.top), br: toDoc(r.right, r.bottom), w: r.width, h: r.height };
  };

  cursor.tool = 'frame';
  await travel(token, h, () => corners().tl);
  if (token.cancelled) return;

  const start = corners();
  cursor.down = true;
  cursor.frame = { x: start.tl.x, y: start.tl.y, w: 0, h: 0, phase: 'drag', accent };
  await sleep(25 / speed);

  const diagonal = Math.hypot(start.w, start.h);
  const dragMs = clamp(280 + diagonal * 0.28, 340, 680) / speed;
  await run(token, dragMs, (p) => {
    const c = corners();
    const e = easeInOut(p);
    cursor.x = c.tl.x + (c.br.x - c.tl.x) * e;
    cursor.y = c.tl.y + (c.br.y - c.tl.y) * e;
    cursor.frame = {
      x: c.tl.x,
      y: c.tl.y,
      w: (c.br.x - c.tl.x) * e,
      h: (c.br.y - c.tl.y) * e,
      phase: 'drag',
      accent,
    };
  });
  if (token.cancelled) return;

  // Release at the exact corner: flash, snap, and the content appears.
  const end = corners();
  cursor.down = false;
  cursor.frame = {
    x: end.tl.x,
    y: end.tl.y,
    w: end.br.x - end.tl.x,
    h: end.br.y - end.tl.y,
    phase: 'flash',
    accent,
  };
  triggerHaptic(15); // Frame snap micro-vibration
  h.audio.playFrameSnap();
  reveal(el);
  await sleep(100 / speed);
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
  await sleep(25 / speed);
  cursor.down = false;
  cursor.caret = true;
  reveal(el);

  const total = clamp(text.length * 24, 280, 1100) / speed;
  let typed = 0;
  await run(token, total, (p) => {
    const chars = Math.round(p * text.length);
    el.onProgress?.(p);
    for (let i = typed; i < chars; i += 1) {
      if (text[i] !== ' ') {
        h.audio.playKeyClick();
        triggerHaptic(5); // Ultra-light typing tick
      }
    }
    typed = chars;
    const pt = caretPoint();
    cursor.x = pt.x;
    cursor.y = pt.y;
  });

  cursor.caret = false;
  await sleep(55 / speed);
}

async function counterGesture(token: CancelToken, h: EngineHooks, el: BuildElement, node: HTMLElement) {
  const speed = h.speed ?? 1;
  const { cursor } = h;

  cursor.tool = 'counter';
  await travel(token, h, centerOf(node));
  if (token.cancelled) return;

  cursor.down = true;
  await sleep(30 / speed);
  cursor.down = false;
  triggerHaptic(20);
  h.audio.playStampPop();
  reveal(el); // label appears on the click, number still at 0

  const ticks = Math.max(1, el.ticks ?? 24);
  let lastTick = 0;
  await run(token, 850 / speed, (p) => {
    const eased = easeOut(p);
    el.onProgress?.(eased);
    const tick = Math.floor(eased * ticks);
    if (tick !== lastTick) {
      lastTick = tick;
      h.audio.playCounterBlip();
      triggerHaptic(5);
    }
  });
  await sleep(60 / speed);
}

async function connectorGesture(
  token: CancelToken,
  h: EngineHooks,
  el: BuildElement,
  node: HTMLElement
) {
  const speed = h.speed ?? 1;
  const { cursor } = h;

  const ends = () => {
    const r = node.getBoundingClientRect();
    const horizontal = r.width >= r.height;
    return horizontal
      ? { a: toDoc(r.left, r.top + r.height / 2), b: toDoc(r.right, r.top + r.height / 2), length: r.width }
      : { a: toDoc(r.left + r.width / 2, r.top), b: toDoc(r.left + r.width / 2, r.bottom), length: r.height };
  };

  cursor.tool = 'path';
  await travel(token, h, () => ends().a);
  if (token.cancelled) return;

  cursor.down = true;
  reveal(el);

  let lastBlip = 0;
  await run(token, clamp(ends().length * 0.6, 220, 650) / speed, (p) => {
    const { a, b } = ends();
    const e = easeInOut(p);
    cursor.x = a.x + (b.x - a.x) * e;
    cursor.y = a.y + (b.y - a.y) * e;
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

function roleMatches(role: CursorRole, el: BuildElement): boolean {
  switch (role) {
    case 'architect':
      return el.type === 'frame' || el.type === 'connector';
    case 'copywriter':
      return el.type === 'typewriter' || el.type === 'counter';
    case 'systems':
      return el.type === 'stamp';
  }
}

/**
 * Walks every registered element in section-synchronized waves using 3 concurrent
 * collaborator cursors (architect, copywriter, systems).
 */
export async function runBuild(token: CancelToken, h: EngineHooks): Promise<boolean> {
  const speed = h.speed ?? 1;
  const cursors: Record<CursorRole, CursorModel> = h.cursors ?? {
    architect: h.cursor,
    copywriter: createCursorModel('copywriter'),
    systems: createCursorModel('systems'),
  };

  const roles: CursorRole[] = ['architect', 'copywriter', 'systems'];
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1000;
  const startXs: Record<CursorRole, number> = {
    architect: vw * 0.35,
    copywriter: vw * 0.5,
    systems: vw * 0.65,
  };

  for (const role of roles) {
    const c = cursors[role];
    if (c.x === 0 && c.y === 0) {
      const start = toDoc(startXs[role], 24);
      c.x = start.x;
      c.y = start.y;
    }
    c.visible = true;
    c.tool = 'idle';
  }

  await sleep(100 / speed);

  let currentSection: BuilderSection | null = null;
  const claimedIds = new Set<string>();
  let activeScroll: Promise<void> | null = null;

  const ensureInView = async (node: HTMLElement, isNewSection: boolean, isFrame = false) => {
    await waitUntilTabVisible(token);
    if (token.cancelled) return;
    // Within a section, only scroll for new frames or if an element is below the fold — never bounce UP for child items
    const rect = node.getBoundingClientRect();
    const vh = window.innerHeight || 800;
    const isBelowFold = rect.bottom > vh * 0.94;
    if (!isNewSection && !isFrame && !isBelowFold) return;
    if (!isNewSection && isElementInComfortableViewport(node)) return;
    if (activeScroll) {
      await activeScroll;
      if (token.cancelled || isElementInComfortableViewport(node)) return;
    }
    const p = transitionToNextSection(token, node, isNewSection, speed);
    activeScroll = p;
    try {
      await p;
    } finally {
      if (activeScroll === p) activeScroll = null;
    }
  };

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

    // Resolve first anchor element in this section and coordinate scroll once for all 3 cursors
    const anchorNode = await resolveElementRef(token, pending[0], 300 / speed);
    if (token.cancelled) break;

    if (anchorNode && anchorNode.isConnected) {
      await ensureInView(anchorNode, isNewSection);
      if (token.cancelled) break;
    }

    const runWorker = async (role: CursorRole) => {
      const workerHooks: EngineHooks = {
        ...h,
        cursor: cursors[role],
      };

      while (!token.cancelled) {
        await waitUntilTabVisible(token);
        if (token.cancelled) break;

        const remainingInSection = h
          .getElements()
          .filter((e) => e.sectionId === sectionId && !h.isDone(e.id))
          .sort(compareElements);

        if (remainingInSection.length === 0) break;

        // Bucket-lock all 3 cursors to the exact same card/group (10-unit bucket: 0-9, 10-19, 20-29, etc.)
        // so cursors never scatter across Row 1 and Row 2 or bounce the scroll position back and forth.
        const currentBucket = Math.floor(remainingInSection[0].order / 10);
        const bucketItems = remainingInSection.filter(
          (e) => Math.floor(e.order / 10) === currentBucket
        );

        // Within a card bucket, wait if the parent frame (e.g. order 10, 20, 30) hasn't completed yet
        const hasPendingBucketFrame = bucketItems.some((e) => e.type === 'frame');

        const unclaimed = bucketItems.filter((e) => !claimedIds.has(e.id));
        if (unclaimed.length === 0) {
          await sleep(24 / speed);
          continue;
        }

        let target: BuildElement | undefined;
        if (hasPendingBucketFrame) {
          // Architect snaps the card/container frame first; Copywriter & Systems wait for it
          if (role === 'architect') {
            target = unclaimed.find((e) => e.type === 'frame');
          }
          if (!target) {
            await sleep(24 / speed);
            continue;
          }
        } else {
          // Strict role ownership within a card/bucket so cursors never pile onto the same tiny element
          target = unclaimed.find((e) => roleMatches(role, e));
          if (!target) {
            // Only help if no other cursor owns that type or this is the final cleanup item
            const otherRoleOwnsRemaining = unclaimed.some(
              (e) =>
                (roleMatches('architect', e) && role !== 'architect') ||
                (roleMatches('copywriter', e) && role !== 'copywriter') ||
                (roleMatches('systems', e) && role !== 'systems')
            );
            if (!otherRoleOwnsRemaining) {
              target = unclaimed[0];
            } else {
              cursors[role].tool = 'idle';
              await sleep(30 / speed);
              continue;
            }
          }
        }

        if (!target) {
          await sleep(16 / speed);
          continue;
        }

        claimedIds.add(target.id);
        try {
          const node = await resolveElementRef(token, target, 300 / speed);
          if (token.cancelled) break;

          if (!node || !node.isConnected) {
            finish(target, workerHooks);
            continue;
          }

          // Keep tall sections smoothly advancing downward without bouncing back up
          await ensureInView(node, false, target.type === 'frame');
          if (token.cancelled) break;

          await build(token, workerHooks, target, node);
          if (token.cancelled) break;
          finish(target, workerHooks);
        } finally {
          claimedIds.delete(target.id);
        }
      }

      cursors[role].tool = 'idle';
    };

    await Promise.all(roles.map((role) => runWorker(role)));
  }

  if (token.cancelled) return false;

  // Clean exit: fade out and hide all 3 pointers permanently
  for (const role of roles) {
    const c = cursors[role];
    c.visible = false;
    c.frame = null;
    c.caret = false;
    c.down = false;
  }
  return !token.cancelled;
}
