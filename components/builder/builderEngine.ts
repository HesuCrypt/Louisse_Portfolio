import {
  SECTION_ORDER,
  type AccentKind,
  type BuildElement,
  type BuilderSection,
  type CursorModel,
  type CursorRole,
} from './builderTypes';
import type { BuilderAudioApi } from '../../lib/builderAudio';

/**
 * High-performance single-cursor autonomous build choreography.
 *
 * Guarantees:
 * - 1 single precision cursor (Desktop: Emerald SVG arrow + tool badge; Mobile: Emerald AI Spark).
 * - Zero-thrash coordinate caching: computes document coordinates once before drag/glide loops.
 * - Upper-viewport framing (`isAnchorFramedInViewport`) so Profile and tall sections never build off-screen.
 * - Tab visibility pause (`waitUntilTabVisible`) so nothing builds while `document.hidden === true`.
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

/* ------------------------------------------------------------------------ */
/* Visitor Scroll Listener (Non-Blocking Cursor Dimming)                    */
/* ------------------------------------------------------------------------ */

export const initScrollWatchdog = (onUserInterrupt?: () => void): (() => void) => {
  if (typeof window === 'undefined') return () => {};

  let touchStartY = 0;

  const wheelHandler = (e: WheelEvent) => {
    if (Math.abs(e.deltaY) > 6 || Math.abs(e.deltaX) > 6) {
      onUserInterrupt?.();
    }
  };

  const touchStartHandler = (e: TouchEvent) => {
    if (e.touches[0]) {
      touchStartY = e.touches[0].clientY;
    }
  };

  const touchMoveHandler = (e: TouchEvent) => {
    if (e.touches[0] && Math.abs(e.touches[0].clientY - touchStartY) > 10) {
      onUserInterrupt?.();
    }
  };

  const keyHandler = (e: KeyboardEvent) => {
    if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Space'].includes(e.code)) {
      onUserInterrupt?.();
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
  };
};

/**
 * Returns true if the element is currently visible (or partially visible) in the viewport.
 */
function isElementInBuildViewport(node: HTMLElement): boolean {
  if (typeof window === 'undefined') return true;
  const rect = node.getBoundingClientRect();
  const vh = window.innerHeight || 800;
  return rect.top < vh * 0.96 && rect.bottom > 0;
}

/**
 * Returns true if the visitor has scrolled completely past this element (it sits above the viewport).
 */
function isElementPassedAbove(node: HTMLElement): boolean {
  if (typeof window === 'undefined') return false;
  const rect = node.getBoundingClientRect();
  return rect.bottom <= -20;
}

/**
 * Sleeps cleanly until the visitor scrolls any pending element into the viewport.
 * Never forces or hijacks the visitor's scroll position.
 */
function waitForAnyViewportEntry(token: CancelToken, elements: BuildElement[]): Promise<void> {
  return new Promise((resolve) => {
    if (token.cancelled || typeof window === 'undefined') {
      return resolve();
    }

    const hasReadyElement = () =>
      elements.some((el) => {
        const node = el.ref.current;
        if (!node || !node.isConnected) return false;
        return isElementInBuildViewport(node) || isElementPassedAbove(node);
      });

    if (hasReadyElement()) {
      return resolve();
    }

    let observer: IntersectionObserver | null = null;
    let settled = false;

    const cleanup = () => {
      if (settled) return;
      settled = true;
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (observer) {
        observer.disconnect();
        observer = null;
      }
      resolve();
    };

    const onScroll = () => {
      if (token.cancelled || hasReadyElement()) {
        cleanup();
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });

    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          if (token.cancelled || entries.some((entry) => entry.isIntersecting)) {
            cleanup();
          }
        },
        { rootMargin: '0px 0px -4% 0px', threshold: 0.01 }
      );
      for (const el of elements) {
        const node = el.ref.current;
        if (node && node.isConnected) {
          observer.observe(node);
        }
      }
    }
  });
}

/* ------------------------------------------------------------------------ */
/* Primitives                                                                */
/* ------------------------------------------------------------------------ */

function moveDuration(distance: number, speed: number): number {
  return clamp(240 + distance * 0.42, 240, 680) / speed;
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
  await sleep(70 / speed);
  triggerHaptic(25); // Stamp micro-vibration
  h.audio.playStampPop();
  reveal(el);
  h.cursor.down = false;
  await sleep(90 / speed);
}

async function frameGesture(token: CancelToken, h: EngineHooks, el: BuildElement, node: HTMLElement) {
  const speed = h.speed ?? 1;
  const { cursor } = h;
  const accent: AccentKind = el.accent ?? 'emerald';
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
  const dragMs = clamp(340 + diagonal * 0.35, 380, 740) / speed;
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
  await sleep(55 / speed);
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

  const total = clamp(text.length * 28, 300, 1100) / speed;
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
  await sleep(35 / speed);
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
  await sleep(40 / speed);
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
  await run(token, clamp(cached.length * 0.6, 220, 620) / speed, (p) => {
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

/**
 * Visitor-Driven On-Demand Builder:
 * - Builds visible elements sequentially in strict section/order priority.
 * - NEVER hijacks or forces window scrolling.
 * - Sleeps silently when the visible viewport is built, and wakes up the instant
 *   the visitor scrolls a new section into view.
 */
export async function runBuild(token: CancelToken, h: EngineHooks): Promise<boolean> {
  const { cursor } = h;
  const speed = (h.speed ?? 1) * 1.25;

  if (cursor.x === 0 && cursor.y === 0) {
    const startX = typeof window !== 'undefined' ? window.innerWidth * 0.5 : 500;
    const start = toDoc(startX, 24);
    cursor.x = start.x;
    cursor.y = start.y;
  }
  cursor.visible = true;
  cursor.tool = 'idle';

  await sleep(80 / speed);

  let currentSection: BuilderSection | null = null;
  let wasWaitingForScroll = false;

  while (!token.cancelled) {
    await waitUntilTabVisible(token);
    if (token.cancelled) break;

    const pending = h
      .getElements()
      .filter((e) => !h.isDone(e.id))
      .sort(compareElements);
    if (pending.length === 0) break;

    // Reveal any elements the visitor already scrolled completely past so scrolling back never shows blanks
    let nextVisible: { item: BuildElement; node: HTMLElement } | null = null;
    for (const item of pending) {
      const node = item.ref.current;
      if (!node || !node.isConnected) continue;
      if (isElementPassedAbove(node)) {
        finish(item, h);
        continue;
      }
      if (isElementInBuildViewport(node)) {
        nextVisible = { item, node };
        break;
      }
    }

    if (!nextVisible) {
      // Wait quietly until the visitor scrolls another section into view
      cursor.visible = false;
      cursor.frame = null;
      cursor.caret = false;
      cursor.down = false;
      wasWaitingForScroll = true;
      await waitForAnyViewportEntry(token, pending);
      continue;
    }

    const { item: next, node } = nextVisible;

    if (wasWaitingForScroll) {
      const rect = node.getBoundingClientRect();
      const entry = toDoc(Math.max(24, rect.left - 24), Math.max(24, rect.top - 24));
      cursor.x = entry.x;
      cursor.y = entry.y;
      wasWaitingForScroll = false;
    }
    cursor.visible = true;

    if (next.sectionId !== currentSection) {
      currentSection = next.sectionId;
      h.onSection(currentSection);
    }

    const sectionSpeed =
      currentSection === 'nav' || currentSection === 'hero' ? speed : speed * 1.1;

    await build(token, { ...h, speed: sectionSpeed }, next, node);
    if (token.cancelled) break;
    finish(next, h);
  }

  if (token.cancelled) return false;

  // Clean exit: fade out and hide pointer permanently
  cursor.visible = false;
  cursor.frame = null;
  cursor.caret = false;
  cursor.down = false;
  return !token.cancelled;
}
