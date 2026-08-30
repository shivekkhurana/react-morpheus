import type { SoundName } from "cuelume";
import type { Transition } from "framer-motion";
import type { CSSProperties, ReactNode, RefObject } from "react";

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
export type PanelRect = PanelSize & { left: number; top: number };
export type ContentOffset = { x: number; y: number };
export type PanelPosition = {
  left: number;
  top: number;
};
export type PanelVisualStyle = {
  backgroundColor: string;
  borderColor?: string;
  borderRadius: string;
  borderStyle?: CSSProperties["borderStyle"];
  borderWidth?: string;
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
  anchor: MorphAnchor;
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
  // The edge or point that stays visually anchored during the morph.
  anchor: MorphAnchor;
  expanded: boolean;
  onClose?: (() => void) | undefined;
  beforeClose?: (() => void) | undefined;
  afterClose?: (() => void) | undefined;
  // Optional Cuelume cues played when the controlled expanded state changes.
  openSound?: SoundName | undefined;
  closeSound?: SoundName | undefined;
  collapsedContent: ReactNode;
  expandedContent: ReactNode;
  // Customizes only the outer host's layout participation. The default
  // `rmorph:relative rmorph:inline-block rmorph:align-top` gives the absolute morph shell a
  // positioning context, lets the host size to the collapsed source, and avoids
  // baseline alignment drift. Override this for deliberate host behavior, such
  // as a full-width responsive surface, not for anchoring, measurement,
  // layering, or nesting fixes.
  className?: string;
  // Classes applied to the animated shell. Unlike `className`, these continue
  // to work when the expanded surface is portalled outside the host.
  shellClassName?: string;
  // `undefined` portals to document.body after mount. Pass a document-level
  // element to choose another root, or null to retain legacy inline rendering.
  portalContainer?: HTMLElement | null;
  // Minimum distance between the expanded shell and the viewport edges.
  viewportPadding?: number;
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
  className?: string | undefined;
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
