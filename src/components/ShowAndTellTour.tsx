import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "react-router-dom";

export const TOUR_STORAGE_KEY = "recipe-vault-tour-v1";

interface TourStorageState {
  status: "in_progress" | "completed" | "skipped";
  stepIndex: number;
}

interface TourStepDef {
  id: string;
  selector: string;
  text: string;
  requiresCreatePermission?: boolean;
  /** Listen on container descendants (e.g. any chip inside category chips row) */
  delegateClick?: boolean;
}

const ALL_TOUR_STEPS: TourStepDef[] = [
  {
    id: "search-bar",
    selector: ".vault-command-input",
    text: "Tap here to search recipes, temps, or allergens.",
  },
  {
    id: "mic-button",
    selector: ".btn-voice-input",
    text: "Tap the mic to ask hands-free while cooking.",
  },
  {
    id: "suggestion-chip",
    selector: ".glass-prompt-chip",
    text: "Tap a question to get an instant answer.",
  },
  {
    id: "briefing-btn",
    selector: ".btn-briefing",
    text: "Tap Briefing to see this station's prep.",
  },
  {
    id: "category-chips",
    selector: ".category-chips-row",
    text: "Tap a category to filter recipes.",
    delegateClick: true,
  },
  {
    id: "new-recipe",
    selector: ".btn-new-recipe",
    text: "Tap here to add a recipe.",
    requiresCreatePermission: true,
  },
];

const SPOTLIGHT_PADDING = 6;
const SPOTLIGHT_RADIUS = 12;
const VIEWPORT_MARGIN = 16;
const BOTTOM_NAV_CLEARANCE = 92;

interface TargetRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

function readTourState(): TourStorageState | null {
  try {
    const raw = localStorage.getItem(TOUR_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<TourStorageState>;
    if (
      (parsed.status === "in_progress" ||
        parsed.status === "completed" ||
        parsed.status === "skipped") &&
      typeof parsed.stepIndex === "number" &&
      Number.isFinite(parsed.stepIndex) &&
      parsed.stepIndex >= 0
    ) {
      return {
        status: parsed.status,
        stepIndex: Math.floor(parsed.stepIndex),
      };
    }
    return null;
  } catch {
    return null;
  }
}

function writeTourState(state: TourStorageState) {
  try {
    localStorage.setItem(TOUR_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota/privacy mode errors
  }
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function isElementVisible(el: HTMLElement): boolean {
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

function measurePaddedRect(el: HTMLElement): TargetRect {
  const r = el.getBoundingClientRect();
  const top = Math.max(0, r.top - SPOTLIGHT_PADDING);
  const left = Math.max(0, r.left - SPOTLIGHT_PADDING);
  const right = Math.min(window.innerWidth, r.right + SPOTLIGHT_PADDING);
  const bottom = Math.min(window.innerHeight, r.bottom + SPOTLIGHT_PADDING);
  return {
    top,
    left,
    width: Math.max(0, right - left),
    height: Math.max(0, bottom - top),
  };
}

export interface ShowAndTellTourProps {
  /** True only when user is signed in AND authorized to view Home */
  enabled: boolean;
  /** Read-only check from existing AuthContext (isAdmin || can("editRecipes")) */
  canCreateRecipes: boolean;
  /** Increment to trigger a replay from the user menu */
  replayToken: number;
}

export const ShowAndTellTour: React.FC<ShowAndTellTourProps> = ({
  enabled,
  canCreateRecipes,
  replayToken,
}) => {
  const location = useLocation();
  const isHome = location.pathname === "/";

  const steps = useMemo(
    () =>
      ALL_TOUR_STEPS.filter(
        (step) => !step.requiresCreatePermission || canCreateRecipes
      ),
    [canCreateRecipes]
  );

  const [active, setActive] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState<TargetRect | null>(null);
  const [tooltipSize, setTooltipSize] = useState<{ height: number }>({ height: 132 });
  const [viewport, setViewport] = useState<{ w: number; h: number }>({
    w: typeof window !== "undefined" ? window.innerWidth : 390,
    h: typeof window !== "undefined" ? window.innerHeight : 844,
  });

  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const lastReplayTokenRef = useRef(replayToken);
  const activeElementRef = useRef<HTMLElement | null>(null);

  const finishTour = useCallback((status: "completed" | "skipped") => {
    writeTourState({ status, stepIndex: 0 });
    setActive(false);
    setTargetRect(null);
    activeElementRef.current = null;
  }, []);

  const advanceStep = useCallback(
    (fromIndex: number) => {
      const next = fromIndex + 1;
      if (next >= steps.length) {
        finishTour("completed");
      } else {
        writeTourState({ status: "in_progress", stepIndex: next });
        setStepIndex(next);
        setTargetRect(null);
      }
    },
    [steps.length, finishTour]
  );

  // Initialize once on first launch or resume if closed mid-tour
  useEffect(() => {
    if (!enabled) {
      setActive(false);
      return;
    }

    if (replayToken !== lastReplayTokenRef.current) {
      lastReplayTokenRef.current = replayToken;
      writeTourState({ status: "in_progress", stepIndex: 0 });
      setStepIndex(0);
      setTargetRect(null);
      setActive(true);
      return;
    }

    const stored = readTourState();
    if (!stored) {
      writeTourState({ status: "in_progress", stepIndex: 0 });
      setStepIndex(0);
      setActive(true);
      return;
    }

    if (stored.status === "in_progress") {
      const safeIndex = Math.min(stored.stepIndex, Math.max(0, steps.length - 1));
      setStepIndex(safeIndex);
      setActive(true);
    } else {
      setActive(false);
    }
  }, [enabled, replayToken, steps.length]);

  // Clamp step index if permissions settle and step list shrinks
  useEffect(() => {
    if (active && stepIndex >= steps.length) {
      finishTour("completed");
    }
  }, [active, stepIndex, steps.length, finishTour]);

  const currentStep = active && isHome ? steps[stepIndex] ?? null : null;

  // Locate target element, scroll into view, auto-skip if missing, and listen for real action
  useEffect(() => {
    if (!currentStep) {
      setTargetRect(null);
      activeElementRef.current = null;
      return;
    }

    let cancelled = false;
    let pollTimer: number | null = null;
    let scrollSettleTimer: number | null = null;
    let removeClickListener: (() => void) | null = null;
    let attempts = 0;
    const maxAttempts = 12; // ~1.8s wait for async Firestore lists to render

    const updateRect = () => {
      if (cancelled || !activeElementRef.current) return;
      if (!document.body.contains(activeElementRef.current)) return;
      setViewport({ w: window.innerWidth, h: window.innerHeight });
      setTargetRect(measurePaddedRect(activeElementRef.current));
    };

    const bindElement = (el: HTMLElement) => {
      activeElementRef.current = el;

      const behavior: ScrollBehavior = prefersReducedMotion() ? "auto" : "smooth";
      el.scrollIntoView({ behavior, block: "center", inline: "nearest" });

      // Measure immediately and again after smooth scroll settles
      updateRect();
      scrollSettleTimer = window.setTimeout(updateRect, prefersReducedMotion() ? 20 : 380);

      // Advance ONLY on real user click/tap; never block normal control behaviour
      const handleRealAction = (event: Event) => {
        if (currentStep.delegateClick) {
          const target = event.target as HTMLElement | null;
          if (!target || !target.closest("button, a")) return;
        }
        // Persist and advance synchronously so navigating controls (Briefing, New recipe) never lose progress
        advanceStep(stepIndex);
      };

      el.addEventListener("click", handleRealAction, true);
      removeClickListener = () => el.removeEventListener("click", handleRealAction, true);
    };

    const tryFindTarget = () => {
      if (cancelled) return;
      const candidate = document.querySelector(currentStep.selector) as HTMLElement | null;
      if (candidate && isElementVisible(candidate)) {
        bindElement(candidate);
        return;
      }

      attempts += 1;
      if (attempts >= maxAttempts) {
        // Silently skip missing control without showing an error
        advanceStep(stepIndex);
        return;
      }

      pollTimer = window.setTimeout(tryFindTarget, 150);
    };

    tryFindTarget();

    window.addEventListener("scroll", updateRect, true);
    window.addEventListener("resize", updateRect);

    return () => {
      cancelled = true;
      if (pollTimer !== null) window.clearTimeout(pollTimer);
      if (scrollSettleTimer !== null) window.clearTimeout(scrollSettleTimer);
      if (removeClickListener) removeClickListener();
      window.removeEventListener("scroll", updateRect, true);
      window.removeEventListener("resize", updateRect);
    };
  }, [currentStep, stepIndex, advanceStep]);

  // Measure tooltip height for smart above/below clamping
  useEffect(() => {
    if (!tooltipRef.current || !targetRect) return;
    const h = tooltipRef.current.getBoundingClientRect().height;
    if (h > 0 && Math.abs(h - tooltipSize.height) > 2) {
      setTooltipSize({ height: h });
    }
  }, [targetRect, currentStep, tooltipSize.height]);

  // Escape key skips tour
  useEffect(() => {
    if (!currentStep) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        finishTour("skipped");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [currentStep, finishTour]);

  if (!currentStep || !targetRect) return null;

  const progressLabel = `${stepIndex + 1} of ${steps.length}`;
  const isLastStep = stepIndex === steps.length - 1;

  // Smart tooltip placement: below if room, else above, clamped to viewport & above bottom nav
  const gap = 12;
  const maxTooltipWidth = Math.min(340, viewport.w - VIEWPORT_MARGIN * 2);
  const spaceBelow = viewport.h - BOTTOM_NAV_CLEARANCE - (targetRect.top + targetRect.height + gap);
  const spaceAbove = targetRect.top - VIEWPORT_MARGIN - gap;

  let tooltipTop: number;
  if (spaceBelow >= tooltipSize.height || spaceBelow >= spaceAbove) {
    tooltipTop = Math.min(
      viewport.h - BOTTOM_NAV_CLEARANCE - tooltipSize.height,
      targetRect.top + targetRect.height + gap
    );
  } else {
    tooltipTop = Math.max(VIEWPORT_MARGIN, targetRect.top - gap - tooltipSize.height);
  }
  tooltipTop = Math.max(VIEWPORT_MARGIN, tooltipTop);

  const centeredLeft = targetRect.left + targetRect.width / 2 - maxTooltipWidth / 2;
  const tooltipLeft = Math.max(
    VIEWPORT_MARGIN,
    Math.min(viewport.w - VIEWPORT_MARGIN - maxTooltipWidth, centeredLeft)
  );

  // 4 click-blocking dim regions around the cutout so the real spotlighted control stays directly interactive
  const maskId = "rv-tour-spotlight-mask";

  return (
    <div className="tour-root" aria-live="polite">
      {/* Visual SVG dimmed backdrop with rounded cutout */}
      <svg
        className="tour-backdrop-svg"
        width={viewport.w}
        height={viewport.h}
        viewBox={`0 0 ${viewport.w} ${viewport.h}`}
        aria-hidden="true"
      >
        <defs>
          <mask id={maskId}>
            <rect x="0" y="0" width={viewport.w} height={viewport.h} fill="white" />
            <rect
              x={targetRect.left}
              y={targetRect.top}
              width={targetRect.width}
              height={targetRect.height}
              rx={SPOTLIGHT_RADIUS}
              ry={SPOTLIGHT_RADIUS}
              fill="black"
            />
          </mask>
        </defs>
        <rect
          x="0"
          y="0"
          width={viewport.w}
          height={viewport.h}
          className="tour-backdrop-fill"
          mask={`url(#${maskId})`}
        />
      </svg>

      {/* Click-blocking shields outside the spotlight hole */}
      <div
        className="tour-blocker"
        style={{ top: 0, left: 0, right: 0, height: targetRect.top }}
        aria-hidden="true"
      />
      <div
        className="tour-blocker"
        style={{
          top: targetRect.top + targetRect.height,
          left: 0,
          right: 0,
          bottom: 0,
        }}
        aria-hidden="true"
      />
      <div
        className="tour-blocker"
        style={{
          top: targetRect.top,
          left: 0,
          width: targetRect.left,
          height: targetRect.height,
        }}
        aria-hidden="true"
      />
      <div
        className="tour-blocker"
        style={{
          top: targetRect.top,
          left: targetRect.left + targetRect.width,
          right: 0,
          height: targetRect.height,
        }}
        aria-hidden="true"
      />

      {/* Crisp accent ring around cutout (pointer-events: none) */}
      <div
        className="tour-spotlight-ring"
        style={{
          top: targetRect.top,
          left: targetRect.left,
          width: targetRect.width,
          height: targetRect.height,
          borderRadius: SPOTLIGHT_RADIUS,
        }}
        aria-hidden="true"
      />

      {/* Accessible white tooltip card */}
      <div
        ref={tooltipRef}
        role="dialog"
        aria-modal="false"
        aria-labelledby="rv-tour-progress"
        aria-describedby="rv-tour-text"
        className="tour-tooltip"
        style={{
          top: tooltipTop,
          left: tooltipLeft,
          width: maxTooltipWidth,
        }}
      >
        <div className="tour-tooltip-top">
          <span
            id="rv-tour-progress"
            className="tour-progress"
            aria-label={`Step ${progressLabel}`}
          >
            {progressLabel}
          </span>
          <p id="rv-tour-text" className="tour-text">
            {currentStep.text}
          </p>
        </div>

        <div className="tour-actions">
          <button
            type="button"
            onClick={() => finishTour("skipped")}
            className="tour-btn tour-btn-skip"
          >
            Skip
          </button>
          <button
            type="button"
            onClick={() => advanceStep(stepIndex)}
            className="tour-btn tour-btn-next"
          >
            {isLastStep ? "Done" : "Next"}
          </button>
        </div>
      </div>
    </div>
  );
};
