import { motion } from "framer-motion";
import { useEffect, useState } from "react";

import { useMorphMeasurements } from "./measurement.js";
import {
  defaultPanelSpring,
  getLayerInteractivityProps,
  getMorphMotionState,
} from "./motion.js";
import { MorphOverlay } from "./overlay.js";
import type {
  MorphContentLayersProps,
  MorphMeasurementNodesProps,
  MorphProps,
  MorphShellProps,
} from "./types.js";

const liveSurfaceContentClassName =
  "absolute [&>*:first-child]:!border-transparent [&>*:first-child]:!bg-transparent [&>*:first-child]:!shadow-none";

function MorphMeasurementNodes({
  collapsedRef,
  expandedRef,
  collapsedContent,
  expandedContent,
}: MorphMeasurementNodesProps) {
  return (
    <>
      <div
        ref={collapsedRef}
        aria-hidden="true"
        className="invisible absolute inset-x-0 top-0 pointer-events-none"
      >
        {collapsedContent}
      </div>
      <div
        ref={expandedRef}
        aria-hidden="true"
        className="invisible absolute inset-x-0 top-0 pointer-events-none"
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
  spring,
  onMorphComplete,
  onMorphStart,
  children,
}: MorphShellProps) {
  return (
    <motion.div
      className={`absolute shadow-xs ${expanded ? "z-50" : "z-0"}`}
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
      }}
      transition={spring}
    >
      {children}
    </motion.div>
  );
}

function MorphContentLayers({
  expanded,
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
  onOpen,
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
        onClick={expanded ? undefined : onOpen}
        style={{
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
  onOpen,
  onClose,
  collapsedContent,
  expandedContent,
  className = "relative inline-block align-top",
  overlayColor = "#05070a",
  overlayOpacity = 0.54,
  overlayBlur = 0,
  spring = defaultPanelSpring,
}: MorphProps) {
  const measurements = useMorphMeasurements();
  const [animationEnabled, setAnimationEnabled] = useState(false);
  const [shellOverflowVisible, setShellOverflowVisible] = useState(false);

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
      />
      <div className={className} aria-live="polite">
        <MorphMeasurementNodes
          collapsedRef={measurements.collapsedRef}
          expandedRef={measurements.expandedRef}
          collapsedContent={collapsedContent}
          expandedContent={expandedContent}
        />
        <div className="relative mx-auto block w-fit align-top">
          {shouldRenderStaticSource ? (
            <div className="inline-block align-top" onClick={onOpen}>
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
                spring={motionState.activeSpring}
                onMorphComplete={() => {
                  if (expanded) {
                    setShellOverflowVisible(true);
                  }
                }}
                onMorphStart={() => setShellOverflowVisible(false)}
              >
                <MorphContentLayers
                  expanded={expanded}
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
                  onOpen={onOpen}
                />
              </MorphShell>
            </>
          )}
        </div>
      </div>
    </>
  );
}
