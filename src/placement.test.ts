import { describe, expect, test } from "bun:test";

import {
  getAnchoredTargetRect,
  getBoundedPanelSize,
  getPortalLayerPositions,
} from "./placement.js";
import { MorphAnchor, type PanelRect } from "./types.js";

const viewport: PanelRect = {
  left: 0,
  top: 0,
  width: 1200,
  height: 900,
};
const source: PanelRect = {
  left: 400,
  top: 300,
  width: 100,
  height: 50,
};
const targetSize = { width: 200, height: 120 };

describe("getAnchoredTargetRect", () => {
  const cases = [
    [MorphAnchor.LeftTop, 400, 300],
    [MorphAnchor.LeftMiddle, 400, 265],
    [MorphAnchor.LeftBottom, 400, 230],
    [MorphAnchor.TopMiddle, 350, 300],
    [MorphAnchor.MiddleMiddle, 350, 265],
    [MorphAnchor.RightTop, 300, 300],
    [MorphAnchor.RightMiddle, 300, 265],
    [MorphAnchor.RightBottom, 300, 230],
    [MorphAnchor.BottomMiddle, 350, 230],
  ] as const;

  test.each(cases)("preserves the %s anchor", (anchor, left, top) => {
    expect(
      getAnchoredTargetRect(anchor, source, targetSize, viewport, 16),
    ).toEqual({ left, top, ...targetSize });
  });

  test("clamps every viewport edge with the configured padding", () => {
    const smallViewport = { left: 0, top: 0, width: 320, height: 240 };
    const largeTarget = { width: 200, height: 160 };

    expect(
      getAnchoredTargetRect(
        MorphAnchor.RightBottom,
        { left: -50, top: -40, width: 20, height: 20 },
        largeTarget,
        smallViewport,
        12,
      ),
    ).toEqual({ left: 12, top: 12, ...largeTarget });

    expect(
      getAnchoredTargetRect(
        MorphAnchor.LeftTop,
        { left: 310, top: 230, width: 20, height: 20 },
        largeTarget,
        smallViewport,
        12,
      ),
    ).toEqual({ left: 108, top: 68, ...largeTarget });
  });

  test("honors visual viewport offsets", () => {
    expect(
      getAnchoredTargetRect(
        MorphAnchor.LeftTop,
        { left: 5, top: 10, width: 20, height: 20 },
        { width: 100, height: 80 },
        { left: 30, top: 40, width: 300, height: 200 },
        16,
      ),
    ).toEqual({ left: 46, top: 56, width: 100, height: 80 });
  });
});

describe("getBoundedPanelSize", () => {
  test("preserves a target that fits", () => {
    expect(getBoundedPanelSize(targetSize, viewport, 16)).toEqual(targetSize);
  });

  test("caps oversized content to the usable viewport", () => {
    expect(
      getBoundedPanelSize(
        { width: 900, height: 900 },
        { left: 0, top: 0, width: 390, height: 844 },
        16,
      ),
    ).toEqual({ width: 358, height: 812 });
  });

  test("never returns a non-positive size", () => {
    expect(
      getBoundedPanelSize(
        { width: 100, height: 100 },
        { left: 0, top: 0, width: 20, height: 20 },
        16,
      ),
    ).toEqual({ width: 1, height: 1 });
  });
});

describe("getPortalLayerPositions", () => {
  const target: PanelRect = {
    left: 350,
    top: 265,
    width: 200,
    height: 120,
  };

  test("counteracts shell movement while expanded", () => {
    expect(getPortalLayerPositions(true, source, target)).toEqual({
      sourcePosition: { left: 50, top: 35 },
      targetPosition: { left: 0, top: 0 },
    });
  });

  test("counteracts shell movement while collapsed", () => {
    expect(getPortalLayerPositions(false, source, target)).toEqual({
      sourcePosition: { left: 0, top: 0 },
      targetPosition: { left: -50, top: -35 },
    });
  });

  test("uses actual clamped portal geometry", () => {
    const clampedTarget: PanelRect = {
      left: 16,
      top: 24,
      width: 200,
      height: 120,
    };

    expect(getPortalLayerPositions(true, source, clampedTarget)).toEqual({
      sourcePosition: { left: 384, top: 276 },
      targetPosition: { left: 0, top: 0 },
    });
  });
});
