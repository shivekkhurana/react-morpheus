import { useLayoutEffect, useRef, useState, type RefObject } from "react";

import type {
  MorphMeasuredSurface,
  MorphMeasurements,
  MorphSurfaceSnapshot,
  PanelSize,
  PanelVisualStyle,
} from "./types.js";

const defaultVisualStyle: PanelVisualStyle = {
  backgroundColor: "transparent",
  borderColor: "transparent",
  borderRadius: "0px",
  borderStyle: "solid",
  borderWidth: "0px",
};

/**
 * ResizeObserver can emit several notifications during the same browser frame
 * while responsive content settles. Scheduling the measurement in RAF coalesces
 * that burst into one layout read without waiting until viewport resizing ends.
 */
function createRAFSchedule(callback: () => void) {
  let frame: number | null = null;

  const schedule = () => {
    if (frame !== null) {
      return;
    }

    frame = requestAnimationFrame(() => {
      frame = null;
      callback();
    });
  };

  const cancel = () => {
    if (frame === null) {
      return;
    }

    cancelAnimationFrame(frame);
    frame = null;
  };

  return { cancel, schedule };
}

export function getMeasuredElement(element: HTMLDivElement): HTMLElement {
  // Measure layout dimensions, not transformed bounds. Nested Morpheus
  // instances can live inside a parent shell that is currently scaling, and
  // transform-aware rects would pollute the child's natural source/target size
  // during that parent morph.
  let measuredElement =
    element.firstElementChild instanceof HTMLElement
      ? element.firstElementChild
      : element;

  // A Morpheus rendered inside another measurement tree becomes a transparent
  // layout placeholder. Follow only this library-owned wrapper chain so the
  // parent measures the nested morph's real collapsed surface instead.
  while (
    measuredElement.dataset.morpheusMeasurementPlaceholder !== undefined
  ) {
    const layoutContainer = measuredElement.firstElementChild;
    const contentContainer = layoutContainer?.firstElementChild;
    const nestedSurface = contentContainer?.firstElementChild;

    if (
      !(contentContainer instanceof HTMLElement) ||
      contentContainer.dataset.morpheusMeasurementContent === undefined ||
      !(nestedSurface instanceof HTMLElement)
    ) {
      break;
    }

    measuredElement = nestedSurface;
  }

  return measuredElement;
}

export function getPanelVisualStyle(
  computedStyle: Pick<
    CSSStyleDeclaration,
    | "backgroundColor"
    | "borderColor"
    | "borderRadius"
    | "borderStyle"
    | "borderWidth"
  >,
): PanelVisualStyle {
  return {
    backgroundColor: computedStyle.backgroundColor,
    borderColor: computedStyle.borderColor,
    borderRadius: computedStyle.borderRadius,
    borderStyle: computedStyle.borderStyle,
    borderWidth: computedStyle.borderWidth,
  };
}

function getSurfaceVisualStyle(element: HTMLElement): PanelVisualStyle {
  // Accepted tradeoff: this infers shell visuals from the child DOM shape to
  // keep the public API small. If child markup changes, revisit this.
  return getPanelVisualStyle(getComputedStyle(element));
}

function measureSurface(element: HTMLDivElement): MorphSurfaceSnapshot | null {
  const measuredElement = getMeasuredElement(element);
  // TODO: Using scroll dimensions is an intentional responsiveness tradeoff:
  // it captures a target's preferred natural size before viewport clamping,
  // but may also absorb content meant for an internal scroll container.
  const width = Math.max(
    measuredElement.offsetWidth,
    measuredElement.scrollWidth,
  );
  const height = Math.max(
    measuredElement.offsetHeight,
    measuredElement.scrollHeight,
  );

  // Invisible measurement nodes can report 0x0 for a moment during mount.
  // Keeping the fallback avoids collapsing the live panel during that tick.
  if (width === 0 || height === 0) {
    return null;
  }

  return {
    size: { width, height },
    visualStyle: getSurfaceVisualStyle(measuredElement),
  };
}

function useMeasuredSize(
  ref: RefObject<HTMLDivElement | null>,
  fallbackSize: PanelSize,
): MorphMeasuredSurface {
  const [size, setSize] = useState(fallbackSize);
  const [visualStyle, setVisualStyle] = useState(defaultVisualStyle);
  const [measured, setMeasured] = useState(false);

  useLayoutEffect(() => {
    const element = ref.current;

    if (!element) {
      return;
    }

    const updateSize = () => {
      const snapshot = measureSurface(element);

      if (!snapshot) {
        return;
      }

      setMeasured(true);
      setSize((current) =>
        current.width === snapshot.size.width &&
        current.height === snapshot.size.height
          ? current
          : snapshot.size,
      );

      setVisualStyle((current) =>
        current.backgroundColor === snapshot.visualStyle.backgroundColor &&
        current.borderColor === snapshot.visualStyle.borderColor &&
        current.borderRadius === snapshot.visualStyle.borderRadius &&
        current.borderStyle === snapshot.visualStyle.borderStyle &&
        current.borderWidth === snapshot.visualStyle.borderWidth
          ? current
          : snapshot.visualStyle,
      );
    };

    updateSize();

    const scheduledUpdateSize = createRAFSchedule(updateSize);
    const observer = new ResizeObserver(scheduledUpdateSize.schedule);
    observer.observe(element);

    const measuredElement = getMeasuredElement(element);

    if (measuredElement !== element) {
      observer.observe(measuredElement);
    }

    return () => {
      scheduledUpdateSize.cancel();
      observer.disconnect();
    };
  }, [fallbackSize.height, fallbackSize.width, ref]);

  return { measured, size, visualStyle };
}

export function useMorphMeasurements(): MorphMeasurements {
  const collapsedRef = useRef<HTMLDivElement>(null);
  const expandedRef = useRef<HTMLDivElement>(null);
  const collapsed = useMeasuredSize(collapsedRef, { width: 1, height: 1 });
  const expanded = useMeasuredSize(expandedRef, { width: 1, height: 1 });

  return {
    collapsedRef,
    expandedRef,
    collapsed,
    expanded,
    ready: collapsed.measured && expanded.measured,
  };
}
