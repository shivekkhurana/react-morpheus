import type { Transition } from "framer-motion";

import {
  MorphAnchor,
  type ContentOffset,
  type MorphLayerInteractivityProps,
  type MorphMotionInput,
  type MorphMotionState,
  type MorphSpringPreset,
  type PanelPosition,
  type PanelSize,
} from "./types.js";

// Scale transforms must originate from the same point as the absolute anchor.
// If these ever disagree, the target layer will grow from one point while the
// shell is pinned to another, which makes the morph feel like it is sliding.
const anchorTransformOrigins: Record<MorphAnchor, string> = {
  [MorphAnchor.LeftTop]: "left top",
  [MorphAnchor.LeftMiddle]: "left center",
  [MorphAnchor.LeftBottom]: "left bottom",
  [MorphAnchor.TopMiddle]: "center top",
  [MorphAnchor.MiddleMiddle]: "center center",
  [MorphAnchor.RightTop]: "right top",
  [MorphAnchor.RightMiddle]: "right center",
  [MorphAnchor.RightBottom]: "right bottom",
  [MorphAnchor.BottomMiddle]: "center bottom",
};

export const morphSpringPresets = {
  balanced: {
    type: "spring",
    stiffness: 360,
    damping: 34,
    mass: 0.9,
  },
  snappy: {
    type: "spring",
    stiffness: 520,
    damping: 42,
    mass: 0.7,
  },
  smooth: {
    type: "spring",
    stiffness: 300,
    damping: 32,
    mass: 1,
  },
  wobbly: {
    type: "spring",
    stiffness: 260,
    damping: 18,
    mass: 0.9,
  },
  heavy: {
    type: "spring",
    stiffness: 220,
    damping: 34,
    mass: 1.6,
  },
} satisfies Record<MorphSpringPreset, Transition>;

export const defaultPanelSpring = morphSpringPresets.balanced;

const contentFade: Transition = {
  duration: 0.22,
  ease: "easeOut",
};
const sourceContentFade: Transition = {
  duration: 0.12,
  ease: "easeOut",
};
const sourceReturnDelay = 0.1;
const instantTransition: Transition = { duration: 0 };

const createSourceContentMotion = (spring: Transition): Transition => ({
  opacity: sourceContentFade,
  scaleX: spring,
  scaleY: spring,
  left: spring,
  top: spring,
});

const createTargetContentMotion = (spring: Transition): Transition => ({
  opacity: contentFade,
  scaleX: spring,
  scaleY: spring,
  left: spring,
  top: spring,
});

// Framer Motion scale values are ratios. When a measured target dimension is
// temporarily zero during mount, fall back to 1 so we do not create NaN/Infinity
// transforms and flash a broken frame.
const safeScale = (from: number, to: number) => (to === 0 ? 1 : from / to);

// Return the per-axis CSS scale multiplier that maps one box onto another.
// Keeping the axes independent prevents growth where the target is unchanged.
export function getAxisScale(
  fromSize: PanelSize,
  toSize: PanelSize,
): ContentOffset {
  return {
    x: safeScale(toSize.width, fromSize.width),
    y: safeScale(toSize.height, fromSize.height),
  };
}

function getAnchoredPanelPosition(
  anchor: MorphAnchor,
  collapsedSize: PanelSize,
  targetSize: PanelSize,
): PanelPosition {
  const alignLeft = 0;
  const alignCenterX = (collapsedSize.width - targetSize.width) / 2;
  const alignRight = collapsedSize.width - targetSize.width;
  const alignTop = 0;
  const alignCenterY = (collapsedSize.height - targetSize.height) / 2;
  const alignBottom = collapsedSize.height - targetSize.height;

  switch (anchor) {
    case MorphAnchor.LeftTop:
      return { left: alignLeft, top: alignTop };
    case MorphAnchor.LeftMiddle:
      return { left: alignLeft, top: alignCenterY };
    case MorphAnchor.LeftBottom:
      return { left: alignLeft, top: alignBottom };
    case MorphAnchor.TopMiddle:
      return { left: alignCenterX, top: alignTop };
    case MorphAnchor.MiddleMiddle:
      return { left: alignCenterX, top: alignCenterY };
    case MorphAnchor.RightTop:
      return { left: alignRight, top: alignTop };
    case MorphAnchor.RightMiddle:
      return { left: alignRight, top: alignCenterY };
    case MorphAnchor.RightBottom:
      return { left: alignRight, top: alignBottom };
    case MorphAnchor.BottomMiddle:
      return { left: alignCenterX, top: alignBottom };
  }
}

function invertPosition(position: PanelPosition): PanelPosition {
  return {
    left: -(position.left ?? 0),
    top: -(position.top ?? 0),
  };
}

export function getLayerInteractivityProps(
  interactive: boolean,
): MorphLayerInteractivityProps {
  return interactive ? {} : { inert: true };
}

export function getMorphMotionState({
  expanded,
  anchor,
  spring,
  animationEnabled,
  collapsed,
  expandedSurface,
}: MorphMotionInput): MorphMotionState {
  const collapsedLayerSize = collapsed.size;
  const expandedLayerSize = expandedSurface.size;
  const animatedSize = expanded ? expandedLayerSize : collapsedLayerSize;
  const visualStyle = expanded
    ? expandedSurface.visualStyle
    : collapsed.visualStyle;
  const sourcePanelPosition = { left: 0, top: 0 };
  const targetPanelPosition = getAnchoredPanelPosition(
    anchor,
    collapsedLayerSize,
    expandedLayerSize,
  );
  const activeSpring = animationEnabled ? spring : instantTransition;

  return {
    activeSpring,
    anchorPosition: expanded ? targetPanelPosition : sourcePanelPosition,
    animatedSize,
    collapsedLayerSize,
    collapsedToExpandedScale: getAxisScale(
      expandedLayerSize,
      collapsedLayerSize,
    ),
    expandedLayerSize,
    sourceGrowthScale: getAxisScale(collapsedLayerSize, expandedLayerSize),
    sourceOpacityTransition: {
      ...sourceContentFade,
      // On close, the source layer is still being non-uniformly scaled from
      // the target geometry. Keep it transparent until the spring has brought
      // it close enough to its natural proportions to avoid a stretched flash.
      delay: expanded ? 0 : sourceReturnDelay,
    },
    sourcePosition: expanded
      ? invertPosition(targetPanelPosition)
      : sourcePanelPosition,
    sourceTransition: createSourceContentMotion(activeSpring),
    targetOpacityTransition: { ...contentFade, delay: expanded ? 0.03 : 0 },
    targetPosition: expanded ? sourcePanelPosition : targetPanelPosition,
    targetTransition: createTargetContentMotion(activeSpring),
    transformOrigin: anchorTransformOrigins[anchor],
    visualStyle,
  };
}
