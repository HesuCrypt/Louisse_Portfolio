import React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BuilderProvider } from '../../components/builder/DOMSequenceRegistry';
import { BuildItem } from '../../components/builder/BuildItem';
import { BuilderCursor } from '../../components/builder/BuilderCursor';

/**
 * jsdom has no layout, so give every wrapper a deterministic, in-viewport box
 * keyed off its build id. This is exactly the surface the engine reads.
 */
const boxes: Record<string, { left: number; top: number; width: number; height: number }> = {
  'a-nav': { left: 10, top: 10, width: 300, height: 40 },
  'a-title': { left: 10, top: 80, width: 400, height: 50 },
  'a-btn': { left: 10, top: 160, width: 120, height: 40 },
  'a-stat': { left: 10, top: 240, width: 200, height: 80 },
  'b-below': { left: 10, top: 5000, width: 200, height: 80 },
};

function boxFor(el: Element) {
  const id = el.getAttribute('data-build-id');
  const box = (id && boxes[id]) || { left: 0, top: 0, width: 0, height: 0 };
  const sy = window.scrollY || 0;
  const top = box.top - sy;
  return {
    left: box.left,
    top,
    width: box.width,
    height: box.height,
    right: box.left + box.width,
    bottom: top + box.height,
    x: box.left,
    y: top,
    toJSON: () => ({}),
  } as DOMRect;
}

const stateOf = (id: string) =>
  document.querySelector(`[data-build-id="${id}"]`)?.getAttribute('data-build-state');

let container: HTMLDivElement;
let root: Root;
const completionLog: string[] = [];

const Page: React.FC = () => (
  <BuilderProvider speed={80}>
    <BuilderCursor />
    <BuildItem id="a-stat" section="stats" order={1} type="counter">
      {({ progress }) => <b data-testid="stat">{Math.round(progress * 170)}</b>}
    </BuildItem>
    <BuildItem id="a-btn" section="hero" order={30} type="stamp">
      <button>Go</button>
    </BuildItem>
    <BuildItem id="a-title" section="hero" order={20} type="typewriter" content="Hello world" />
    <BuildItem id="a-nav" section="hero" order={1} type="frame">
      <nav>nav</nav>
    </BuildItem>
    <BuildItem id="b-below" section="contact" order={1} type="frame">
      <p>far below the fold</p>
    </BuildItem>
  </BuilderProvider>
);

beforeEach(() => {
  sessionStorage.clear();
  completionLog.length = 0;
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    return boxFor(this);
  });
  // Mock window.scrollTo in jsdom
  window.scrollTo = vi.fn((x: number | ScrollToOptions, y?: number) => {
    if (typeof x === 'object' && x !== null) {
      window.scrollX = x.left ?? window.scrollX;
      window.scrollY = x.top ?? window.scrollY;
    } else {
      window.scrollX = (x as number) ?? window.scrollX;
      window.scrollY = y ?? window.scrollY;
    }
  }) as unknown as typeof window.scrollTo;

  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  root.unmount();
  container.remove();
  vi.restoreAllMocks();
});

describe('cursor builder engine', () => {
  it('keeps every element in layout but hidden before the cursor reaches it', async () => {
    root.render(<Page />);
    await vi.waitFor(() => expect(stateOf('a-nav')).toBeDefined());

    // All five wrappers exist in the DOM immediately (no display:none, no unmount).
    for (const id of ['a-nav', 'a-title', 'a-btn', 'a-stat', 'b-below']) {
      const node = document.querySelector(`[data-build-id="${id}"]`) as HTMLElement;
      expect(node).not.toBeNull();
      expect(node.style.display).not.toBe('none');
    }
    // And the last-ordered visible item has not been built yet.
    expect(stateOf('a-stat')).toBe('hidden');
  });

  it('builds visible elements on load without hijacking scroll, then builds below-the-fold elements on demand when scrolled into view', async () => {
    const seen: string[] = [];
    const observer = new MutationObserver(() => {
      for (const id of ['a-nav', 'a-title', 'a-btn', 'a-stat', 'b-below']) {
        if (stateOf(id) === 'done' && !seen.includes(id)) seen.push(id);
      }
    });
    observer.observe(container, { attributes: true, subtree: true, attributeFilter: ['data-build-state'] });

    root.render(<Page />);

    // Verify single architect cursor layer mounts during active build
    await vi.waitFor(() => {
      expect(document.querySelector('[data-cursor-role="architect"]')).not.toBeNull();
      expect(document.querySelector('[data-cursor-role="copywriter"]')).toBeNull();
    });

    // Visible in-viewport items complete automatically without scrolling
    await vi.waitFor(() => expect(stateOf('a-stat')).toBe('done'), { timeout: 6000 });
    expect(seen).toEqual(['a-nav', 'a-title', 'a-btn', 'a-stat']);
    expect(stateOf('b-below')).toBe('hidden');
    expect(window.scrollTo).not.toHaveBeenCalled();

    // Simulate visitor scrolling down to bring b-below into the viewport
    window.scrollY = 4800;
    window.dispatchEvent(new Event('scroll'));

    await vi.waitFor(() => expect(stateOf('b-below')).toBe('done'), { timeout: 6000 });
    observer.disconnect();

    expect(seen).toEqual(['a-nav', 'a-title', 'a-btn', 'a-stat', 'b-below']);
    expect(container.textContent).toContain('Hello world');
    expect(container.querySelector('[data-testid="stat"]')?.textContent).toBe('170');
    expect(container.textContent).toContain('far below the fold');

    // Portfolio marked as built in session
    await vi.waitFor(() => expect(sessionStorage.getItem('portfolio_built')).toBe('true'));
  });

  it('ESC reveals everything instantly and persists the skip', async () => {
    root.render(<Page />);
    await vi.waitFor(() => expect(stateOf('a-nav')).toBeDefined());

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));

    await vi.waitFor(() => {
      for (const id of ['a-nav', 'a-title', 'a-btn', 'a-stat', 'b-below']) {
        expect(stateOf(id)).toBe('done');
      }
    });
    expect(sessionStorage.getItem('portfolio_built')).toBe('true');
    expect(container.textContent).toContain('far below the fold');
  });

  it('renders everything immediately for a returning visitor', async () => {
    sessionStorage.setItem('portfolio_built', 'true');
    root.render(<Page />);
    await vi.waitFor(() => expect(stateOf('a-nav')).toBe('done'));
    for (const id of ['a-title', 'a-btn', 'a-stat', 'b-below']) {
      expect(stateOf(id)).toBe('done');
    }
    expect(container.textContent).toContain('Hello world');
  });

  it('scope="hero" animates hero elements while leaving below-the-fold elements immediately visible', async () => {
    const HeroScopedPage: React.FC = () => (
      <BuilderProvider speed={80} scope="hero">
        <BuilderCursor />
        <BuildItem id="a-btn" section="hero" order={30} type="stamp">
          <button>Go</button>
        </BuildItem>
        <BuildItem id="a-title" section="hero" order={20} type="typewriter" content="Hello world" />
        <BuildItem id="a-nav" section="hero" order={1} type="frame">
          <nav>nav</nav>
        </BuildItem>
        <BuildItem id="a-stat" section="stats" order={1} type="counter">
          {({ progress }) => <b data-testid="stat">{Math.round(progress * 170)}</b>}
        </BuildItem>
        <BuildItem id="b-below" section="contact" order={1} type="frame">
          <p>far below the fold</p>
        </BuildItem>
      </BuilderProvider>
    );

    root.render(<HeroScopedPage />);
    await vi.waitFor(() => expect(stateOf('a-nav')).toBeDefined());

    // Below-the-fold sections render immediately without waiting for the cursor
    expect(stateOf('a-stat')).toBe('done');
    expect(stateOf('b-below')).toBe('done');

    // Hero elements still animate through the cursor queue cleanly
    await vi.waitFor(() => expect(stateOf('a-btn')).toBe('done'), { timeout: 6000 });
    expect(stateOf('a-nav')).toBe('done');
    expect(stateOf('a-title')).toBe('done');
  });
});
