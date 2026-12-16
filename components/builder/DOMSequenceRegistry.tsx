'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { builderAudio } from '../../lib/builderAudio';
import {
  runBuild,
  initScrollWatchdog,
  type CancelToken,
} from './builderEngine';
import {
  BUILT_STORAGE_KEY,
  CURSOR_ROLES,
  SECTION_ORDER,
  createCursors,
  type BuildElement,
  type BuilderMode,
  type BuilderSection,
  type CursorModel,
  type CursorRole,
} from './builderTypes';

export type { BuildElement, BuilderMode, BuilderSection, BuildType } from './builderTypes';
export { initScrollWatchdog } from './builderEngine';

export interface BuilderContextValue {
  mode: BuilderMode;
  scope: 'hero' | 'all';
  activeSection: BuilderSection;
  isBuilding: boolean;
  /** True once the whole queue finished building (the cursor is docked). */
  isFinished: boolean;
  isMuted: boolean;
  /** True when sessionStorage says this visitor already built or skipped. */
  hasSkipped: boolean;
  /** Bumps on replay so BuildItems can reset their local state. */
  epoch: number;
  canReplay: boolean;
  /** Ordered array of registered elements sorted by sectionId and order. */
  registeredQueue: ReadonlyArray<BuildElement>;
  /** Index of the active element currently being built in registeredQueue. */
  currentStepIndex: number;
  /** Set of item IDs that have completed their creation animation. */
  completedIds: ReadonlySet<string>;
  registeredElements: ReadonlyMap<string, BuildElement>;
  cursor: CursorModel;
  cursors: Record<CursorRole, CursorModel>;
  register: (element: BuildElement) => void;
  registerItem: (element: BuildElement) => void;
  unregister: (id: string) => void;
  unregisterItem: (id: string) => void;
  markComplete: (id: string) => void;
  isCompleted: (id: string) => boolean;
  skip: () => void;
  skipAll: () => void;
  replay: () => void;
  replayBuild: () => void;
  toggleMute: () => void;
}

const inertCursors = createCursors();
const inertCursor = inertCursors.architect;

function sortQueue(items: Iterable<BuildElement>): BuildElement[] {
  return Array.from(items).sort((a, b) => {
    const sa = SECTION_ORDER.indexOf(a.sectionId);
    const sb = SECTION_ORDER.indexOf(b.sectionId);
    if (sa !== sb) return sa - sb;
    if (a.order !== b.order) return a.order - b.order;
    return a.id.localeCompare(b.id);
  });
}

/** Fallback so BuildItem renders fully visible anywhere outside a provider. */
const defaultValue: BuilderContextValue = {
  mode: 'instant',
  scope: 'all',
  activeSection: 'completed',
  isBuilding: false,
  isFinished: false,
  isMuted: false,
  hasSkipped: true,
  epoch: 0,
  canReplay: false,
  registeredQueue: [],
  currentStepIndex: 0,
  completedIds: new Set(),
  registeredElements: new Map(),
  cursor: inertCursor,
  cursors: inertCursors,
  register: () => undefined,
  registerItem: () => undefined,
  unregister: () => undefined,
  unregisterItem: () => undefined,
  markComplete: () => undefined,
  isCompleted: () => true,
  skip: () => undefined,
  skipAll: () => undefined,
  replay: () => undefined,
  replayBuild: () => undefined,
  toggleMute: () => undefined,
};

export const BuilderContext = createContext<BuilderContextValue>(defaultValue);

function readBuilt(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.sessionStorage.getItem(BUILT_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

function writeBuilt(value: boolean) {
  if (typeof window === 'undefined') return;
  try {
    if (value) window.sessionStorage.setItem(BUILT_STORAGE_KEY, 'true');
    else window.sessionStorage.removeItem(BUILT_STORAGE_KEY);
  } catch {
    // private mode: the build simply replays next visit
  }
}

function detectMode(enabled: boolean): BuilderMode {
  if (typeof window === 'undefined' || !enabled) return 'instant';
  if (readBuilt()) return 'instant';
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return 'instant';
  // Both desktop and mobile run the autonomous build (mobile uses the AI Spark Tracer)
  return 'cursor';
}

export interface BuilderProviderProps {
  children: React.ReactNode;
  /** Only the home route is built; every other route renders instantly. */
  enabled?: boolean;
  /** Restricts autonomous build to Hero + Nav while leaving below-the-fold sections immediately visible. */
  scope?: 'hero' | 'all';
  /** Test hook: multiplies all choreography durations down. */
  speed?: number;
}

export const BuilderProvider: React.FC<BuilderProviderProps> = ({
  children,
  enabled = true,
  scope = 'all',
  speed = 1,
}) => {
  const [mode, setMode] = useState<BuilderMode>(() => detectMode(enabled));
  const [activeSection, setActiveSection] = useState<BuilderSection>('hero');
  const [isBuilding, setIsBuilding] = useState(false);
  const [isFinished, setIsFinished] = useState(false);
  const [isMuted, setIsMuted] = useState(() => builderAudio.isMuted());
  const [hasSkipped, setHasSkipped] = useState(() =>
    typeof window === 'undefined' ? true : readBuilt()
  );
  const [epoch, setEpoch] = useState(0);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [completedSnapshot, setCompletedSnapshot] = useState<ReadonlySet<string>>(() => new Set());
  const [queueSnapshot, setQueueSnapshot] = useState<ReadonlyArray<BuildElement>>([]);

  const registry = useRef(new Map<string, BuildElement>());
  const completed = useRef(new Set<string>());
  const cursors = useRef<Record<CursorRole, CursorModel>>(createCursors()).current;
  const cursor = cursors.architect;
  const token = useRef<CancelToken>({ cancelled: true });
  const modeRef = useRef(mode);
  const finishedRef = useRef(false);
  const activeSectionRef = useRef<BuilderSection>(activeSection);
  modeRef.current = mode;
  activeSectionRef.current = activeSection;

  /* --------------------------- registry ------------------------------ */

  const register = useCallback((element: BuildElement) => {
    registry.current.set(element.id, element);
    const currentIdx = SECTION_ORDER.indexOf(activeSectionRef.current);
    const elementIdx = SECTION_ORDER.indexOf(element.sectionId);
    const isPastSection = currentIdx >= 0 && elementIdx >= 0 && elementIdx < currentIdx;
    const isLateProjectsTab =
      element.sectionId === 'projects' && completed.current.has('proj-title');

    // A late arrival (tab switch / conditional UI) after its section started or build ended must not stay hidden.
    if (
      (finishedRef.current || isPastSection || isLateProjectsTab) &&
      !completed.current.has(element.id)
    ) {
      completed.current.add(element.id);
      element.onStart?.();
      element.onProgress?.(1);
      element.onComplete?.();
    }
  }, []);

  const unregister = useCallback((id: string) => {
    registry.current.delete(id);
  }, []);

  const markComplete = useCallback((id: string) => {
    completed.current.add(id);
    const el = registry.current.get(id);
    el?.onProgress?.(1);
    el?.onComplete?.();
  }, []);

  const isCompleted = useCallback((id: string) => completed.current.has(id), []);

  /* ------------------------ mute (Web Audio) -------------------------- */

  useEffect(() => builderAudio.subscribe(setIsMuted), []);
  const toggleMute = useCallback(() => {
    builderAudio.toggleMuted();
  }, []);

  /* ------------------------------ skip -------------------------------- */

  const skip = useCallback(() => {
    token.current.cancelled = true;
    registry.current.forEach((element) => {
      completed.current.add(element.id);
      element.onStart?.();
      element.onProgress?.(1);
      element.onComplete?.();
    });
    CURSOR_ROLES.forEach((role) => {
      const c = cursors[role];
      c.visible = false;
      c.frame = null;
      c.caret = false;
      c.down = false;
    });
    writeBuilt(true);
    finishedRef.current = false;
    setQueueSnapshot(sortQueue(registry.current.values()));
    setCompletedSnapshot(new Set(completed.current));
    setCurrentStepIndex(registry.current.size);
    setMode('instant');
    setHasSkipped(true);
    setIsBuilding(false);
    setIsFinished(false);
    setActiveSection('completed');
  }, [cursors]);

  /* ----------------------------- replay ------------------------------- */

  const replay = useCallback(() => {
    token.current.cancelled = true;
    writeBuilt(false);
    completed.current.clear();
    finishedRef.current = false;
    CURSOR_ROLES.forEach((role) => {
      const c = cursors[role];
      c.visible = false;
      c.frame = null;
      c.caret = false;
      c.down = false;
    });
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
    setQueueSnapshot([]);
    setCompletedSnapshot(new Set());
    setCurrentStepIndex(0);
    setHasSkipped(false);
    setIsFinished(false);
    setActiveSection('hero');
    setMode('cursor');
    setEpoch((value) => value + 1);
  }, [cursors]);

  /* --------------- route enable/disable (home route only) ------------- */

  const previousEnabled = useRef(enabled);
  useEffect(() => {
    if (previousEnabled.current === enabled) return;
    previousEnabled.current = enabled;

    if (!enabled) {
      token.current.cancelled = true;
      cursor.visible = false;
      cursor.frame = null;
      finishedRef.current = false;
      setMode('instant');
      setIsBuilding(false);
      setIsFinished(false);
      return;
    }

    const next = detectMode(true);
    completed.current.clear();
    setCompletedSnapshot(new Set());
    setCurrentStepIndex(0);
    setHasSkipped(readBuilt());
    setMode(next);
    setEpoch((value) => value + 1);
  }, [enabled, cursor]);

  /* ------------------------- the build loop --------------------------- */

  useEffect(() => {
    if (mode !== 'cursor') return undefined;

    const mine: CancelToken = { cancelled: false };
    token.current = mine;
    finishedRef.current = false;
    setIsBuilding(true);
    setIsFinished(false);

    void runBuild(mine, {
      getElements: () => Array.from(registry.current.values()),
      isDone: (id) => completed.current.has(id),
      markDone: (id) => {
        completed.current.add(id);
      },
      cursor,
      cursors,
      audio: builderAudio,
      speed,
      onSection: (section) => {
        if (!mine.cancelled) setActiveSection(section);
      },
    }).then((built) => {
      if (!built || mine.cancelled) return;
      finishedRef.current = true;
      writeBuilt(true);
      const sorted = sortQueue(registry.current.values());
      setQueueSnapshot(sorted);
      setCompletedSnapshot(new Set(completed.current));
      setCurrentStepIndex(sorted.length);
      setHasSkipped(true);
      setIsBuilding(false);
      setIsFinished(true);
      setActiveSection('completed');
    });

    return () => {
      mine.cancelled = true;
      CURSOR_ROLES.forEach((role) => {
        const c = cursors[role];
        c.visible = false;
        c.frame = null;
        c.caret = false;
        c.down = false;
      });
    };
  }, [mode, epoch, cursor, cursors, speed]);

  /* -------------------- Active Gesture & Watchdog Listeners ----------- */

  useEffect(() => {
    if (mode !== 'cursor') return undefined;
    const cleanup = initScrollWatchdog(() => {
      const until = performance.now() + 2000;
      CURSOR_ROLES.forEach((role) => {
        cursors[role].userActiveUntil = until;
      });
    });
    return cleanup;
  }, [mode, cursors]);

  /* -------------------- ESC to skip, mouse movement ------------------- */

  useEffect(() => {
    if (mode !== 'cursor' || !isBuilding) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') skip();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, isBuilding, skip]);

  useEffect(() => {
    if (mode !== 'cursor') return undefined;
    const onMove = () => {
      const until = performance.now() + 1400;
      CURSOR_ROLES.forEach((role) => {
        cursors[role].userActiveUntil = until;
      });
    };
    window.addEventListener('mousemove', onMove, { passive: true });
    return () => window.removeEventListener('mousemove', onMove);
  }, [mode, cursors]);

  const value = useMemo<BuilderContextValue>(
    () => ({
      mode,
      scope,
      activeSection,
      isBuilding,
      isFinished,
      isMuted,
      hasSkipped,
      epoch,
      canReplay: enabled,
      registeredQueue: queueSnapshot,
      currentStepIndex,
      completedIds: completedSnapshot,
      registeredElements: registry.current,
      cursor,
      cursors,
      register,
      registerItem: register,
      unregister,
      unregisterItem: unregister,
      markComplete,
      isCompleted,
      skip,
      skipAll: skip,
      replay,
      replayBuild: replay,
      toggleMute,
    }),
    [
      mode,
      scope,
      activeSection,
      isBuilding,
      isFinished,
      isMuted,
      hasSkipped,
      epoch,
      enabled,
      queueSnapshot,
      currentStepIndex,
      completedSnapshot,
      cursor,
      register,
      unregister,
      markComplete,
      isCompleted,
      skip,
      replay,
      toggleMute,
    ]
  );

  return <BuilderContext.Provider value={value}>{children}</BuilderContext.Provider>;
};

export const useBuilder = (): BuilderContextValue => useContext(BuilderContext);
