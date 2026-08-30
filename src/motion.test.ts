import { describe, expect, test } from "bun:test";

import { getMorphMotionState, getProportionalScale } from "./motion.js";
import { MorphAnchor, type MorphMeasuredSurface } from "./types.js";

const spring = {
  type: "spring",
  stiffness: 300,
  damping: 32,
  mass: 1,
} as const;

function measuredSurface(
  width: number,
  height: number,
): MorphMeasuredSurface {
  return {
    measured: true,
    size: { width, height },
    visualStyle: {
      backgroundColor: "rgb(18, 24, 33)",
      borderRadius: "12px",
    },
  };
}

describe("getProportionalScale", () => {
  test("keeps both axes equal when only the target height changes", () => {
    expect(
      getProportionalScale(
        { width: 500, height: 60 },
        { width: 500, height: 227 },
      ),
    ).toEqual({
      x: 1,
      y: 1,
    });
  });

  test("uses the smaller ratio to fit without distorting content", () => {
    expect(
      getProportionalScale(
        { width: 304, height: 248 },
        { width: 384, height: 278 },
      ),
    ).toEqual({
      x: 278 / 248,
      y: 278 / 248,
    });
  });

  test("supports shrinking targets and protects zero-sized inputs", () => {
    expect(
      getProportionalScale(
        { width: 400, height: 300 },
        { width: 200, height: 150 },
      ),
    ).toEqual({ x: 0.5, y: 0.5 });
    expect(
      getProportionalScale(
        { width: 0, height: 0 },
        { width: 200, height: 150 },
      ),
    ).toEqual({ x: 1, y: 1 });
  });
});

describe("getMorphMotionState", () => {
  test("preserves source and target content proportions", () => {
    const state = getMorphMotionState({
      expanded: true,
      anchor: MorphAnchor.TopMiddle,
      spring,
      animationEnabled: true,
      collapsed: measuredSurface(304, 248),
      expandedSurface: measuredSurface(384, 278),
    });

    expect(state.sourceGrowthScale).toEqual({
      x: 278 / 248,
      y: 278 / 248,
    });
    expect(state.collapsedToExpandedScale).toEqual({
      x: 304 / 384,
      y: 304 / 384,
    });
    expect(state.sourceGrowthScale.x).toBe(state.sourceGrowthScale.y);
    expect(state.collapsedToExpandedScale.x).toBe(
      state.collapsedToExpandedScale.y,
    );
  });

  test("fades the returning source in without a distortion workaround", () => {
    const state = getMorphMotionState({
      expanded: false,
      anchor: MorphAnchor.BottomMiddle,
      spring,
      animationEnabled: true,
      collapsed: measuredSurface(381, 372),
      expandedSurface: measuredSurface(381, 369),
    });

    expect(state.sourceOpacityTransition.delay).toBeUndefined();
    expect(state.sourceOpacityTransition.duration).toBe(0.12);
  });

  test("fades the source out immediately while opening", () => {
    const state = getMorphMotionState({
      expanded: true,
      anchor: MorphAnchor.BottomMiddle,
      spring,
      animationEnabled: true,
      collapsed: measuredSurface(128, 40),
      expandedSurface: measuredSurface(360, 240),
    });

    expect(state.sourceOpacityTransition.delay).toBeUndefined();
    expect(state.sourceOpacityTransition.duration).toBe(0.12);
  });
});
