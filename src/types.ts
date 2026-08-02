import type { Transition } from "framer-motion";
import type { ReactNode, RefObject } from "react";

export type MorphDirection = "top" | "right" | "bottom" | "left";

export enum MorphAnchor {
  LeftTop = "left-top",
  LeftMiddle = "left-middle",
  LeftBottom = "left-bottom",
  TopMiddle = "top-middle",
  MiddleMiddle = "middle-middle",
  RightTop = "right-top",
  RightMiddle = "right-middle",
  RightBottom = "right-bottom",
  BottomMiddle = "bottom-middle",
}

export type PanelSize = { width: number; height: number };
export type ContentOffset = { x: number; y: number };
export type PanelPosition = {
  left: number;
  top: number;
};
export type PanelVisualStyle = {
  backgroundColor: string;
  borderRadius: string;
};
export type MorphSpringPreset =
  "balanced" | "snappy" | "smooth" | "wobbly" | "heavy";

export type MorphMeasuredSurface = {
  measured: boolean;
  size: PanelSize;
  visualStyle: PanelVisualStyle;
};

export type MorphSurfaceSnapshot = {
  size: PanelSize;
  visualStyle: PanelVisualStyle;
};

export type MorphMeasurements = {
  collapsedRef: RefObject<HTMLDivElement | null>;
  expandedRef: RefObject<HTMLDivElement | null>;
  collapsed: MorphMeasuredSurface;
  expanded: MorphMeasuredSurface;
  ready: boolean;
};

export type MorphMotionInput = {
  expanded: boolean;
  direction: MorphDirection;
  anchor?: MorphAnchor | undefined;
  spring: Transition;
  animationEnabled: boolean;
  collapsed: MorphMeasuredSurface;
  expandedSurface: MorphMeasuredSurface;
};

export type MorphMotionState = {
  activeSpring: Transition;
  anchorPosition: PanelPosition;
  animatedSize: PanelSize;
  collapsedLayerSize: PanelSize;
  collapsedToExpandedScale: ContentOffset;
  expandedLayerSize: PanelSize;
  sourceGrowthScale: ContentOffset;
  sourceOpacityTransition: Transition;
  sourcePosition: PanelPosition;
  sourceTransition: Transition;
  targetOpacityTransition: Transition;
  targetPosition: PanelPosition;
  targetTransition: Transition;
  transformOrigin: string;
  visualStyle: PanelVisualStyle;
};

export type MorphProps = {
  // Direction describes where the panel opens from. It only picks the default
  // anchor; pass `anchor` when the visual hinge needs to be more specific.
  direction: MorphDirection;
  anchor?: MorphAnchor | undefined;
  expanded: boolean;
  onClose?: (() => void) | undefined;
  beforeClose?: (() => void) | undefined;
  afterClose?: (() => void) | undefined;
  collapsedContent: ReactNode;
  expandedContent: ReactNode;
  // Customizes only the outer host's layout participation. The default
  // `rmorph:relative rmorph:inline-block rmorph:align-top` gives the absolute morph shell a
  // positioning context, lets the host size to the collapsed source, and avoids
  // baseline alignment drift. Override this for deliberate host behavior, such
  // as a full-width responsive surface, not for anchoring, measurement,
  // layering, or nesting fixes.
  className?: string;
  overlayColor?: string;
  overlayOpacity?: number;
  overlayBlur?: number;
  overlayZIndex?: number;
  spring?: Transition;
};

export type MorphOverlayProps = {
  expanded: boolean;
  onClose?: (() => void) | undefined;
  color: string;
  opacity: number;
  blur: number;
  zIndex: number;
};

export type MorphMeasurementNodesProps = {
  collapsedRef: RefObject<HTMLDivElement | null>;
  expandedRef: RefObject<HTMLDivElement | null>;
  collapsedContent: ReactNode;
  expandedContent: ReactNode;
};

export type MorphShellProps = {
  expanded: boolean;
  position: PanelPosition;
  animatedSize: PanelSize;
  visualStyle: PanelVisualStyle;
  overflowVisible: boolean;
  zIndex: number;
  spring: Transition;
  onMorphComplete: () => void;
  onMorphStart: () => void;
  children: ReactNode;
};

export type MorphContentLayersProps = {
  expanded: boolean;
  settledState: "collapsed" | "expanded" | null;
  collapsedContent: ReactNode;
  expandedContent: ReactNode;
  collapsedLayerSize: PanelSize;
  expandedLayerSize: PanelSize;
  sourcePosition: PanelPosition;
  targetPosition: PanelPosition;
  sourceGrowthScale: ContentOffset;
  collapsedToExpandedScale: ContentOffset;
  transformOrigin: string;
  sourceTransition: Transition;
  sourceOpacityTransition: Transition;
  targetTransition: Transition;
  targetOpacityTransition: Transition;
};

export type MorphLayerInteractivityProps = {
  inert?: boolean;
};
