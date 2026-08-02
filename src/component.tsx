import { motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";

import { useMorphMeasurements } from "./measurement.js";
import {
  defaultPanelSpring,
  getLayerInteractivityProps,
  getMorphMotionState,
} from "./motion.js";
import { MorphOverlay } from "./overlay.js";
import {
  type MorphContentLayersProps,
  type MorphMeasurementNodesProps,
  type MorphProps,
  type MorphShellProps,
} from "./types.js";

/*
 * Morpheus
 *
 * A reusable two-state panel that visually morphs a compact source UI into a
 * larger target UI. The caller owns the state with `expanded`, provides the two
 * pieces of content, and Morpheus measures both states automatically.
 * `direction` gives a sensible default hinge point, while `anchor` can override
 * the exact point that stays visually pinned during the morph.
 * `className` customizes only the outer host's layout participation, such as
 * opting a responsive demo into full width. It should not be required for core
 * morph behavior, anchoring, measurement, layering, or nesting.
 *
 * The important API rule is that `collapsedContent` and `expandedContent` are
 * rendered as separate layers. They are not the same DOM tree being resized.
 * This lets each state keep its own markup and layout while the component
 * handles the transition between them.
 *
 * Nested Morpheus instances are supported without caller staging wrappers. A
 * shell clips its own contents while it is morphing so the rounded surface stays
 * coherent, then releases overflow once expanded so child morphs can grow
 * beyond the parent surface.
 */

const liveSurfaceContentClassName = "rmorph:absolute";

function MorphMeasurementNodes({
  collapsedRef,
  expandedRef,
  collapsedContent,
  expandedContent,
}: MorphMeasurementNodesProps) {
  return (
    <>
      {/*
        These hidden copies intentionally render both states so Morpheus can
        measure source/target dimensions and visual style while keeping a simple
        caller API.
      */}
      <div
        ref={collapsedRef}
        aria-hidden="true"
        className="rmorph:invisible rmorph:absolute rmorph:inset-x-0 rmorph:top-0 rmorph:pointer-events-none"
      >
        {collapsedContent}
      </div>
      <div
        ref={expandedRef}
        aria-hidden="true"
        className="rmorph:invisible rmorph:absolute rmorph:inset-x-0 rmorph:top-0 rmorph:pointer-events-none"
      >
        {expandedContent}
      </div>
    </>
  );
}

function MorphShell({
  expanded,
  position,
  animatedSize,
  visualStyle,
  overflowVisible,
  zIndex,
  spring,
  onMorphComplete,
  onMorphStart,
  children,
}: MorphShellProps) {
  return (
    <motion.div
      className="rmorph:absolute rmorph:shadow-xs"
      initial={false}
      animate={{
        width: animatedSize.width,
        height: animatedSize.height,
        backgroundColor: visualStyle.backgroundColor,
        borderRadius: visualStyle.borderRadius,
        ...position,
      }}
      onAnimationComplete={onMorphComplete}
      onAnimationStart={onMorphStart}
      style={{
        overflow: overflowVisible ? "visible" : "hidden",
        zIndex: expanded ? zIndex : 0,
      }}
      transition={spring}
    >
      {children}
    </motion.div>
  );
}

function MorphContentLayers({
  expanded,
  settledState,
  collapsedContent,
  expandedContent,
  collapsedLayerSize,
  expandedLayerSize,
  sourcePosition,
  targetPosition,
  sourceGrowthScale,
  collapsedToExpandedScale,
  transformOrigin,
  sourceTransition,
  sourceOpacityTransition,
  targetTransition,
  targetOpacityTransition,
}: MorphContentLayersProps) {
  return (
    <>
      <motion.div
        {...getLayerInteractivityProps(!expanded)}
        className={liveSurfaceContentClassName}
        initial={false}
        animate={{
          opacity: expanded ? 0 : 1,
          scaleX: expanded ? sourceGrowthScale.x : 1,
          scaleY: expanded ? sourceGrowthScale.y : 1,
          ...sourcePosition,
        }}
        transition={{
          ...sourceTransition,
          opacity: sourceOpacityTransition,
        }}
        style={{
          display:
            expanded && settledState === "expanded" ? "none" : undefined,
          width: collapsedLayerSize.width,
          height: collapsedLayerSize.height,
          pointerEvents: expanded ? "none" : "auto",
          transformOrigin,
        }}
      >
        {collapsedContent}
      </motion.div>

      <motion.div
        {...getLayerInteractivityProps(expanded)}
        className={liveSurfaceContentClassName}
        initial={false}
        animate={{
          opacity: expanded ? 1 : 0,
          scaleX: expanded ? 1 : collapsedToExpandedScale.x,
          scaleY: expanded ? 1 : collapsedToExpandedScale.y,
          ...targetPosition,
        }}
        transition={{
          ...targetTransition,
          opacity: targetOpacityTransition,
        }}
        style={{
          display:
            !expanded && settledState === "collapsed" ? "none" : undefined,
          width: expandedLayerSize.width,
          height: expandedLayerSize.height,
          pointerEvents: expanded ? "auto" : "none",
          transformOrigin,
        }}
      >
        {expandedContent}
      </motion.div>
    </>
  );
}

export function Morpheus({
  direction,
  anchor,
  expanded,
  onClose,
  beforeClose,
  afterClose,
  collapsedContent,
  expandedContent,
  className = "rmorph:relative rmorph:inline-block rmorph:align-top",
  overlayColor = "#05070a",
  overlayOpacity = 0.54,
  overlayBlur = 0,
  overlayZIndex: zIndex = 1000,
  spring = defaultPanelSpring,
}: MorphProps) {
  const measurements = useMorphMeasurements();
  const [animationEnabled, setAnimationEnabled] = useState(false);
  const [shellOverflowVisible, setShellOverflowVisible] = useState(false);
  const [settledState, setSettledState] = useState<"collapsed" | "expanded">(
    expanded ? "expanded" : "collapsed",
  );
  const hasOpenedRef = useRef(expanded);
  const beforeCloseCalledRef = useRef(false);

  useEffect(() => {
    if (!measurements.ready) {
      return;
    }

    const frame = requestAnimationFrame(() => setAnimationEnabled(true));

    return () => cancelAnimationFrame(frame);
  }, [measurements.ready]);

  const motionState = getMorphMotionState({
    expanded,
    direction,
    anchor,
    spring,
    animationEnabled,
    collapsed: measurements.collapsed,
    expandedSurface: measurements.expanded,
  });
  const overflowVisible = expanded && shellOverflowVisible;
  const shouldRenderStaticSource = !measurements.ready && !expanded;

  return (
    <>
      <MorphOverlay
        expanded={expanded}
        onClose={onClose}
        color={overlayColor}
        opacity={overlayOpacity}
        blur={overlayBlur}
        zIndex={zIndex}
      />
      <div className={className} aria-live="polite">
        <MorphMeasurementNodes
          collapsedRef={measurements.collapsedRef}
          expandedRef={measurements.expandedRef}
          collapsedContent={collapsedContent}
          expandedContent={expandedContent}
        />
        <div className="rmorph:relative rmorph:mx-auto rmorph:block rmorph:w-fit rmorph:align-top">
          {shouldRenderStaticSource ? (
            <div className="rmorph:inline-block rmorph:align-top">
              {collapsedContent}
            </div>
          ) : (
            <>
              <div
                aria-hidden="true"
                style={{
                  visibility: "hidden",
                  width: motionState.collapsedLayerSize.width,
                  height: motionState.collapsedLayerSize.height,
                }}
              />
              <MorphShell
                expanded={expanded}
                position={motionState.anchorPosition}
                animatedSize={motionState.animatedSize}
                visualStyle={motionState.visualStyle}
                overflowVisible={overflowVisible}
                zIndex={zIndex}
                spring={motionState.activeSpring}
                onMorphComplete={() => {
                  if (expanded) {
                    hasOpenedRef.current = true;
                    beforeCloseCalledRef.current = false;
                    setSettledState("expanded");
                    setShellOverflowVisible(true);
                    return;
                  }

                  setSettledState("collapsed");

                  if (hasOpenedRef.current) {
                    hasOpenedRef.current = false;
                    afterClose?.();
                  }
                }}
                onMorphStart={() => {
                  if (
                    !expanded &&
                    hasOpenedRef.current &&
                    !beforeCloseCalledRef.current
                  ) {
                    beforeCloseCalledRef.current = true;
                    beforeClose?.();
                  }

                  setShellOverflowVisible(false);
                  setSettledState(expanded ? "collapsed" : "expanded");
                }}
              >
                <MorphContentLayers
                  expanded={expanded}
                  settledState={settledState}
                  collapsedContent={collapsedContent}
                  expandedContent={expandedContent}
                  collapsedLayerSize={motionState.collapsedLayerSize}
                  expandedLayerSize={motionState.expandedLayerSize}
                  sourcePosition={motionState.sourcePosition}
                  targetPosition={motionState.targetPosition}
                  sourceGrowthScale={motionState.sourceGrowthScale}
                  collapsedToExpandedScale={
                    motionState.collapsedToExpandedScale
                  }
                  transformOrigin={motionState.transformOrigin}
                  sourceTransition={motionState.sourceTransition}
                  sourceOpacityTransition={motionState.sourceOpacityTransition}
                  targetTransition={motionState.targetTransition}
                  targetOpacityTransition={motionState.targetOpacityTransition}
                />
              </MorphShell>
            </>
          )}
        </div>
      </div>
    </>
  );
}
