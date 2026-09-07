import { play } from "cuelume";
import { motion } from "framer-motion";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";

import { useMorphMeasurements } from "./measurement.js";
import {
  defaultPanelSpring,
  getLayerInteractivityProps,
  getMorphMotionState,
  getProportionalScale,
} from "./motion.js";
import { MorphOverlay } from "./overlay.js";
import {
  getAnchoredTargetRect,
  getBoundedPanelSize,
  getPortalLayerPositions,
  type ViewportBounds,
} from "./placement.js";
import {
  type MorphContentLayersProps,
  type MorphMeasurementNodesProps,
  type MorphProps,
  type MorphShellProps,
  type PanelRect,
  type PanelVisualStyle,
} from "./types.js";

const liveSurfaceContentClassName = "rmorph:absolute";
const MorphMeasurementContext = createContext(false);

type PortalGeometry = {
  source: PanelRect;
  target: PanelRect;
};

type PortalLifecyclePhase =
  | "collapsed"
  | "opening"
  | "expanded"
  | "closing"
  | "handoff";

function mergeClassNames(...classNames: Array<string | undefined>) {
  return classNames.filter(Boolean).join(" ");
}

function getViewportBounds(): ViewportBounds {
  const viewport = window.visualViewport;

  if (viewport) {
    return {
      left: viewport.offsetLeft,
      top: viewport.offsetTop,
      width: viewport.width,
      height: viewport.height,
    };
  }

  return {
    left: 0,
    top: 0,
    width: document.documentElement.clientWidth,
    height: document.documentElement.clientHeight,
  };
}

function MorphMeasurementNodes({
  collapsedRef,
  expandedRef,
  collapsedContent,
  expandedContent,
}: MorphMeasurementNodesProps) {
  const measurementStyle = {
    overflow: "clip",
  } as const;

  return (
    <MorphMeasurementContext.Provider value>
      {/*
        These hidden copies intentionally render both states so Morpheus can
        measure source/target dimensions and visual style while keeping a simple
        caller API. This means content may mount more than once; callers should
        keep render-time work pure and make effects safe to mount repeatedly.
      */}
      <div
        ref={collapsedRef}
        inert
        className="rmorph:invisible rmorph:absolute rmorph:inset-x-0 rmorph:top-0 rmorph:pointer-events-none"
        style={measurementStyle}
      >
        {collapsedContent}
      </div>
      <div
        ref={expandedRef}
        inert
        className="rmorph:invisible rmorph:absolute rmorph:inset-x-0 rmorph:top-0 rmorph:pointer-events-none"
        style={measurementStyle}
      >
        {expandedContent}
      </div>
    </MorphMeasurementContext.Provider>
  );
}

function MorphSurfacePaint({
  visualStyle,
  spring,
}: Pick<MorphShellProps, "visualStyle" | "spring">) {
  return (
    <motion.div
      aria-hidden="true"
      data-morpheus-surface-paint=""
      className="rmorph:absolute rmorph:inset-0 rmorph:pointer-events-none"
      initial={false}
      animate={{
        backgroundColor: visualStyle.backgroundColor,
        borderColor: visualStyle.borderColor ?? "transparent",
        borderRadius: visualStyle.borderRadius,
        borderStyle: visualStyle.borderStyle ?? "solid",
        borderWidth: visualStyle.borderWidth ?? "0px",
      }}
      style={{ boxSizing: "border-box" }}
      transition={spring}
    />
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
  className,
}: MorphShellProps) {
  return (
    <motion.div
      className={mergeClassNames("rmorph:absolute rmorph:shadow-xs", className)}
      initial={false}
      animate={{
        width: animatedSize.width,
        height: animatedSize.height,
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
      <MorphSurfacePaint visualStyle={visualStyle} spring={spring} />
      {children}
    </motion.div>
  );
}

function PortalMorphShell({
  expanded,
  lifecyclePhase,
  geometry,
  collapsedVisualStyle,
  expandedVisualStyle,
  overflow,
  zIndex,
  spring,
  onMorphComplete,
  onMorphStart,
  children,
  className,
}: {
  expanded: boolean;
  lifecyclePhase: PortalLifecyclePhase;
  geometry: PortalGeometry;
  collapsedVisualStyle: PanelVisualStyle;
  expandedVisualStyle: PanelVisualStyle;
  overflow: "auto" | "hidden" | "visible";
  zIndex: number;
  spring: MorphShellProps["spring"];
  onMorphComplete: () => void;
  onMorphStart?: () => void;
  children: MorphShellProps["children"];
  className?: string | undefined;
}) {
  const rect = expanded ? geometry.target : geometry.source;
  const visualStyle = expanded ? expandedVisualStyle : collapsedVisualStyle;

  return (
    <motion.div
      data-morpheus-portal-shell=""
      data-morpheus-phase={lifecyclePhase}
      inert={lifecyclePhase === "handoff" || undefined}
      className={mergeClassNames("rmorph:fixed rmorph:shadow-xs", className)}
      initial={false}
      animate={{
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
        borderRadius: visualStyle.borderRadius,
      }}
      onAnimationComplete={onMorphComplete}
      {...(onMorphStart ? { onAnimationStart: onMorphStart } : {})}
      style={{
        overflow,
        overscrollBehavior: "contain",
        pointerEvents: lifecyclePhase === "handoff" ? "none" : undefined,
        zIndex,
      }}
      transition={spring}
    >
      <MorphSurfacePaint visualStyle={visualStyle} spring={spring} />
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
        data-morpheus-content-layer=""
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
          display: expanded && settledState === "expanded" ? "none" : undefined,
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
        data-morpheus-content-layer=""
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

function MeasurementTreePlaceholder({
  className,
  collapsedContent,
}: Pick<MorphProps, "className" | "collapsedContent">) {
  return (
    <div className={className} data-morpheus-measurement-placeholder="">
      <div className="rmorph:relative rmorph:mx-auto rmorph:block rmorph:w-fit rmorph:align-top">
        <div
          className="rmorph:inline-block rmorph:align-top"
          data-morpheus-measurement-content=""
        >
          {collapsedContent}
        </div>
      </div>
    </div>
  );
}

export function Morpheus(props: MorphProps) {
  const insideMeasurementTree = useContext(MorphMeasurementContext);

  if (insideMeasurementTree) {
    return (
      <MeasurementTreePlaceholder
        className={
          props.className ??
          "rmorph:relative rmorph:inline-block rmorph:align-top"
        }
        collapsedContent={props.collapsedContent}
      />
    );
  }

  return <MorpheusRoot {...props} />;
}

function MorpheusRoot({
  anchor,
  expanded,
  onClose,
  beforeClose,
  afterClose,
  openSound,
  closeSound,
  collapsedContent,
  expandedContent,
  className = "rmorph:relative rmorph:inline-block rmorph:align-top",
  shellClassName,
  portalContainer,
  viewportPadding = 16,
  overlayColor = "#05070a",
  overlayOpacity = 0.54,
  overlayBlur = 0,
  overlayZIndex: zIndex = 1000,
  spring = defaultPanelSpring,
}: MorphProps) {
  const measurements = useMorphMeasurements();
  const anchorRef = useRef<HTMLDivElement>(null);
  const [defaultPortalContainer, setDefaultPortalContainer] =
    useState<HTMLElement | null>(null);
  const [animationEnabled, setAnimationEnabled] = useState(false);
  const [shellOverflowVisible, setShellOverflowVisible] = useState(false);
  const [inlineSettledState, setInlineSettledState] = useState<
    "collapsed" | "expanded"
  >(expanded ? "expanded" : "collapsed");
  const [portalPhase, setPortalPhase] = useState<PortalLifecyclePhase>(
    expanded ? "expanded" : "collapsed",
  );
  const [portalVisualExpanded, setPortalVisualExpanded] = useState(expanded);
  const [portalGeometry, setPortalGeometry] = useState<PortalGeometry | null>(
    null,
  );
  const hasOpenedRef = useRef(expanded);
  const beforeCloseCalledRef = useRef(false);
  const beforeCloseRef = useRef(beforeClose);
  const afterCloseRef = useRef(afterClose);
  const previousExpandedRef = useRef(expanded);
  const previousSoundExpandedRef = useRef(expanded);
  const openSoundRef = useRef(openSound);
  const closeSoundRef = useRef(closeSound);
  const portalStartFrameRef = useRef<number | null>(null);
  const handoffFirstFrameRef = useRef<number | null>(null);
  const handoffSecondFrameRef = useRef<number | null>(null);
  const portalPhaseRef = useRef(portalPhase);
  const expandedRef = useRef(expanded);

  portalPhaseRef.current = portalPhase;
  expandedRef.current = expanded;
  beforeCloseRef.current = beforeClose;
  afterCloseRef.current = afterClose;
  openSoundRef.current = openSound;
  closeSoundRef.current = closeSound;

  // Keep the first cue in the user-initiated commit so Web Audio can unlock.
  useLayoutEffect(() => {
    if (previousSoundExpandedRef.current === expanded) {
      return;
    }

    previousSoundExpandedRef.current = expanded;
    const sound = expanded ? openSoundRef.current : closeSoundRef.current;

    if (sound) {
      play(sound);
    }
  }, [expanded]);

  const cancelPortalFrames = useCallback(() => {
    if (portalStartFrameRef.current !== null) {
      cancelAnimationFrame(portalStartFrameRef.current);
      portalStartFrameRef.current = null;
    }
    if (handoffFirstFrameRef.current !== null) {
      cancelAnimationFrame(handoffFirstFrameRef.current);
      handoffFirstFrameRef.current = null;
    }
    if (handoffSecondFrameRef.current !== null) {
      cancelAnimationFrame(handoffSecondFrameRef.current);
      handoffSecondFrameRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (portalContainer === undefined) {
      setDefaultPortalContainer(document.body);
    }
  }, [portalContainer]);

  useEffect(() => {
    if (!measurements.ready) {
      return;
    }

    const frame = requestAnimationFrame(() => setAnimationEnabled(true));

    return () => cancelAnimationFrame(frame);
  }, [measurements.ready]);

  const resolvedPortalContainer =
    portalContainer === undefined ? defaultPortalContainer : portalContainer;
  const portalEnabled = resolvedPortalContainer !== null;
  const panelAnchor = anchor;

  const updatePortalGeometry = useCallback(() => {
    const sourceElement = anchorRef.current;

    if (!sourceElement || !measurements.ready) {
      return;
    }

    const sourceBounds = sourceElement.getBoundingClientRect();
    const source: PanelRect = {
      left: sourceBounds.left,
      top: sourceBounds.top,
      width: sourceBounds.width,
      height: sourceBounds.height,
    };
    const viewport = getViewportBounds();
    const targetSize = getBoundedPanelSize(
      measurements.expanded.size,
      viewport,
      viewportPadding,
    );
    const target = getAnchoredTargetRect(
      panelAnchor,
      source,
      targetSize,
      viewport,
      viewportPadding,
    );

    setPortalGeometry((current) => {
      if (
        current?.source.left === source.left &&
        current.source.top === source.top &&
        current.source.width === source.width &&
        current.source.height === source.height &&
        current.target.left === target.left &&
        current.target.top === target.top &&
        current.target.width === target.width &&
        current.target.height === target.height
      ) {
        return current;
      }

      return { source, target };
    });
  }, [
    measurements.expanded.size,
    measurements.ready,
    panelAnchor,
    viewportPadding,
  ]);

  useLayoutEffect(() => {
    if (!portalEnabled || !measurements.ready) {
      return;
    }

    const expandedChanged = previousExpandedRef.current !== expanded;
    previousExpandedRef.current = expanded;
    updatePortalGeometry();

    if (!expandedChanged) {
      return;
    }

    cancelPortalFrames();

    if (expanded) {
      setPortalPhase("opening");
      setPortalVisualExpanded(false);

      portalStartFrameRef.current = requestAnimationFrame(() => {
        portalStartFrameRef.current = null;

        if (!expandedRef.current || portalPhaseRef.current !== "opening") {
          return;
        }

        setPortalVisualExpanded(true);
      });
      return;
    }

    if (
      portalPhaseRef.current !== "collapsed" &&
      portalPhaseRef.current !== "closing"
    ) {
      setPortalPhase("closing");
      setPortalVisualExpanded(false);

      if (hasOpenedRef.current && !beforeCloseCalledRef.current) {
        beforeCloseCalledRef.current = true;
        beforeCloseRef.current?.();
      }
    }
  }, [
    cancelPortalFrames,
    expanded,
    measurements.ready,
    portalEnabled,
    updatePortalGeometry,
  ]);

  useLayoutEffect(() => {
    if (portalPhase !== "handoff" || expanded) {
      return;
    }

    handoffFirstFrameRef.current = requestAnimationFrame(() => {
      handoffFirstFrameRef.current = null;

      if (expandedRef.current || portalPhaseRef.current !== "handoff") {
        return;
      }

      handoffSecondFrameRef.current = requestAnimationFrame(() => {
        handoffSecondFrameRef.current = null;

        if (expandedRef.current || portalPhaseRef.current !== "handoff") {
          return;
        }

        setPortalPhase("collapsed");
        setPortalGeometry(null);

        if (hasOpenedRef.current) {
          hasOpenedRef.current = false;
          afterCloseRef.current?.();
        }
      });
    });

    return cancelPortalFrames;
  }, [cancelPortalFrames, expanded, portalPhase]);

  useEffect(() => {
    if (!portalEnabled || portalPhase === "collapsed" || !measurements.ready) {
      return;
    }

    let frame: number | null = null;
    const scheduleUpdate = () => {
      if (frame !== null) {
        return;
      }

      frame = requestAnimationFrame(() => {
        frame = null;
        updatePortalGeometry();
      });
    };
    const observer = new ResizeObserver(scheduleUpdate);

    if (anchorRef.current) {
      observer.observe(anchorRef.current);
    }

    window.addEventListener("scroll", scheduleUpdate, true);
    window.addEventListener("resize", scheduleUpdate);
    window.visualViewport?.addEventListener("resize", scheduleUpdate);
    window.visualViewport?.addEventListener("scroll", scheduleUpdate);

    return () => {
      if (frame !== null) {
        cancelAnimationFrame(frame);
      }
      observer.disconnect();
      window.removeEventListener("scroll", scheduleUpdate, true);
      window.removeEventListener("resize", scheduleUpdate);
      window.visualViewport?.removeEventListener("resize", scheduleUpdate);
      window.visualViewport?.removeEventListener("scroll", scheduleUpdate);
    };
  }, [measurements.ready, portalEnabled, portalPhase, updatePortalGeometry]);

  useEffect(() => cancelPortalFrames, [cancelPortalFrames]);

  const motionState = getMorphMotionState({
    expanded: portalEnabled ? portalVisualExpanded : expanded,
    anchor,
    spring,
    animationEnabled,
    collapsed: measurements.collapsed,
    expandedSurface: measurements.expanded,
  });
  const shouldRenderStaticSource = !measurements.ready && !expanded;
  const portalPresent = portalPhase !== "collapsed";
  const portalIsRendered =
    portalEnabled &&
    portalPresent &&
    portalGeometry !== null &&
    resolvedPortalContainer !== null;
  // TODO: Initially expanded SSR/hydration may briefly show the collapsed
  // source before portal geometry is ready. Verify the flash in a real browser
  // before deciding whether to hide it eagerly or preserve the fallback.
  const inlineSourceHidden = portalIsRendered && portalPhase !== "handoff";
  const portalSettledState: "collapsed" | "expanded" =
    portalPhase === "expanded" || portalPhase === "closing"
      ? "expanded"
      : "collapsed";
  const portalTargetIsBounded =
    portalGeometry !== null &&
    (portalGeometry.target.width < measurements.expanded.size.width ||
      portalGeometry.target.height < measurements.expanded.size.height);

  const contentLayers = (
    surfaceExpanded: boolean,
    settledState: "collapsed" | "expanded",
    portalMode = false,
  ) => {
    const layerPositions =
      portalMode && portalGeometry
        ? getPortalLayerPositions(
            surfaceExpanded,
            portalGeometry.source,
            portalGeometry.target,
          )
        : {
            sourcePosition: motionState.sourcePosition,
            targetPosition: motionState.targetPosition,
          };
    // Portalled shells may be viewport-clamped, so couple both content layers
    // to the rectangles the shell actually animates between.
    const sourceGrowthScale =
      portalMode && portalGeometry
        ? getProportionalScale(
            motionState.collapsedLayerSize,
            portalGeometry.target,
          )
        : motionState.sourceGrowthScale;
    const collapsedToExpandedScale =
      portalMode && portalGeometry
        ? getProportionalScale(
            motionState.expandedLayerSize,
            portalGeometry.source,
          )
        : motionState.collapsedToExpandedScale;

    return (
      <MorphContentLayers
        expanded={surfaceExpanded}
        settledState={settledState}
        collapsedContent={collapsedContent}
        expandedContent={expandedContent}
        collapsedLayerSize={motionState.collapsedLayerSize}
        expandedLayerSize={motionState.expandedLayerSize}
        sourcePosition={layerPositions.sourcePosition}
        targetPosition={layerPositions.targetPosition}
        sourceGrowthScale={sourceGrowthScale}
        collapsedToExpandedScale={collapsedToExpandedScale}
        transformOrigin={motionState.transformOrigin}
        sourceTransition={motionState.sourceTransition}
        sourceOpacityTransition={motionState.sourceOpacityTransition}
        targetTransition={motionState.targetTransition}
        targetOpacityTransition={motionState.targetOpacityTransition}
      />
    );
  };

  const measurementNodes = (
    <MorphMeasurementNodes
      collapsedRef={measurements.collapsedRef}
      expandedRef={measurements.expandedRef}
      collapsedContent={collapsedContent}
      expandedContent={expandedContent}
    />
  );

  if (!portalEnabled && portalContainer === null) {
    const overflowVisible = expanded && shellOverflowVisible;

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
          {measurementNodes}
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
                  className={shellClassName}
                  onMorphComplete={() => {
                    if (expanded) {
                      hasOpenedRef.current = true;
                      beforeCloseCalledRef.current = false;
                      setInlineSettledState("expanded");
                      setShellOverflowVisible(true);
                      return;
                    }

                    setInlineSettledState("collapsed");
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
                    setInlineSettledState(expanded ? "collapsed" : "expanded");
                  }}
                >
                  {contentLayers(expanded, inlineSettledState)}
                </MorphShell>
              </>
            )}
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <div className={className} aria-live="polite">
        {measurementNodes}
        <div className="rmorph:relative rmorph:mx-auto rmorph:block rmorph:w-fit rmorph:align-top">
          <div
            ref={anchorRef}
            data-morpheus-inline-source=""
            {...getLayerInteractivityProps(!inlineSourceHidden)}
            className={mergeClassNames(
              "rmorph:inline-block rmorph:align-top rmorph:shadow-xs",
              shellClassName,
            )}
            style={{
              visibility: inlineSourceHidden ? "hidden" : undefined,
              pointerEvents: inlineSourceHidden ? "none" : undefined,
            }}
          >
            {collapsedContent}
          </div>
        </div>
      </div>

      {portalIsRendered && portalGeometry && resolvedPortalContainer
        ? createPortal(
            <>
              <MorphOverlay
                expanded={expanded}
                onClose={onClose}
                color={overlayColor}
                opacity={overlayOpacity}
                blur={overlayBlur}
                zIndex={zIndex}
              />
              <PortalMorphShell
                expanded={portalVisualExpanded}
                lifecyclePhase={portalPhase}
                geometry={portalGeometry}
                collapsedVisualStyle={measurements.collapsed.visualStyle}
                expandedVisualStyle={measurements.expanded.visualStyle}
                overflow={
                  portalPhase === "expanded"
                    ? portalTargetIsBounded
                      ? "auto"
                      : "visible"
                    : "hidden"
                }
                zIndex={zIndex}
                spring={motionState.activeSpring}
                className={shellClassName}
                // Framer also completes geometry-only animations, so phase
                // guards keep those updates lifecycle-neutral.
                onMorphComplete={() => {
                  if (
                    expandedRef.current &&
                    portalPhaseRef.current === "opening" &&
                    portalVisualExpanded
                  ) {
                    hasOpenedRef.current = true;
                    beforeCloseCalledRef.current = false;
                    setPortalPhase("expanded");
                    return;
                  }

                  if (
                    !expandedRef.current &&
                    portalPhaseRef.current === "closing" &&
                    !portalVisualExpanded
                  ) {
                    setPortalPhase("handoff");
                  }
                }}
              >
                {contentLayers(portalVisualExpanded, portalSettledState, true)}
              </PortalMorphShell>
            </>,
            resolvedPortalContainer,
          )
        : null}
    </>
  );
}
