import {
  MorphAnchor,
  type PanelPosition,
  type PanelRect,
  type PanelSize,
} from "./types.js";

export type ViewportBounds = PanelRect;

const clamp = (value: number, minimum: number, maximum: number) =>
  Math.min(Math.max(value, minimum), Math.max(minimum, maximum));

export function getBoundedPanelSize(
  naturalSize: PanelSize,
  viewport: ViewportBounds,
  padding: number,
): PanelSize {
  const safePadding = Math.max(0, padding);

  return {
    width: Math.min(
      naturalSize.width,
      Math.max(1, viewport.width - safePadding * 2),
    ),
    height: Math.min(
      naturalSize.height,
      Math.max(1, viewport.height - safePadding * 2),
    ),
  };
}

export function getAnchoredTargetRect(
  anchor: MorphAnchor,
  source: PanelRect,
  targetSize: PanelSize,
  viewport: ViewportBounds,
  padding: number,
): PanelRect {
  const sourceCenterX = source.left + source.width / 2;
  const sourceCenterY = source.top + source.height / 2;
  let left = source.left;
  let top = source.top;

  switch (anchor) {
    case MorphAnchor.LeftTop:
      break;
    case MorphAnchor.LeftMiddle:
      top = sourceCenterY - targetSize.height / 2;
      break;
    case MorphAnchor.LeftBottom:
      top = source.top + source.height - targetSize.height;
      break;
    case MorphAnchor.TopMiddle:
      left = sourceCenterX - targetSize.width / 2;
      break;
    case MorphAnchor.MiddleMiddle:
      left = sourceCenterX - targetSize.width / 2;
      top = sourceCenterY - targetSize.height / 2;
      break;
    case MorphAnchor.RightTop:
      left = source.left + source.width - targetSize.width;
      break;
    case MorphAnchor.RightMiddle:
      left = source.left + source.width - targetSize.width;
      top = sourceCenterY - targetSize.height / 2;
      break;
    case MorphAnchor.RightBottom:
      left = source.left + source.width - targetSize.width;
      top = source.top + source.height - targetSize.height;
      break;
    case MorphAnchor.BottomMiddle:
      left = sourceCenterX - targetSize.width / 2;
      top = source.top + source.height - targetSize.height;
      break;
  }

  const safePadding = Math.max(0, padding);
  const minimumLeft = viewport.left + safePadding;
  const minimumTop = viewport.top + safePadding;
  const maximumLeft =
    viewport.left + viewport.width - safePadding - targetSize.width;
  const maximumTop =
    viewport.top + viewport.height - safePadding - targetSize.height;

  return {
    left: clamp(left, minimumLeft, maximumLeft),
    top: clamp(top, minimumTop, maximumTop),
    ...targetSize,
  };
}

export function getPortalLayerPositions(
  expanded: boolean,
  source: PanelRect,
  target: PanelRect,
): {
  sourcePosition: PanelPosition;
  targetPosition: PanelPosition;
} {
  const sourceFromTarget = {
    left: source.left - target.left,
    top: source.top - target.top,
  };
  const targetFromSource = {
    left: target.left - source.left,
    top: target.top - source.top,
  };
  const origin = { left: 0, top: 0 };

  return expanded
    ? {
        sourcePosition: sourceFromTarget,
        targetPosition: origin,
      }
    : {
        sourcePosition: origin,
        targetPosition: targetFromSource,
      };
}
