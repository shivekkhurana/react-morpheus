import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  mock,
  test,
} from "bun:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { createElement, forwardRef, useLayoutEffect, useState } from "react";
import type { HTMLAttributes, ReactNode } from "react";

const playSound = mock();

mock.module("cuelume", () => ({
  play: playSound,
}));

mock.module("framer-motion", () => ({
  AnimatePresence: ({ children }: { children: ReactNode }) => children,
  motion: new Proxy(
    {},
    {
      get: (_target, tag: string) =>
        forwardRef<
          HTMLElement,
          HTMLAttributes<HTMLElement> & Record<string, unknown>
        >(function MockMotionElement(
          {
            animate: _animate,
            exit: _exit,
            initial: _initial,
            onAnimationComplete,
            transition: _transition,
            ...props
          },
          ref,
        ) {
          return createElement(tag, {
            ...props,
            onAnimationEnd: onAnimationComplete,
            ref,
          });
        }),
    },
  ),
}));

GlobalRegistrator.register();

const { act, cleanup, fireEvent, render } = await import(
  "@testing-library/react"
);
const { renderToString } = await import("react-dom/server");
const { Morpheus } = await import("./component.js");
const { getMeasuredElement } = await import("./measurement.js");
const { MorphAnchor } = await import("./types.js");

let nextFrameId = 0;
let frameCallbacks = new Map<number, FrameRequestCallback>();
let sourceLeft = 100;

function flushAnimationFrame() {
  const callbacks = [...frameCallbacks.values()];
  frameCallbacks.clear();

  act(() => {
    for (const callback of callbacks) {
      callback(performance.now());
    }
  });
}

function getPortalShell() {
  return document.querySelector<HTMLElement>("[data-morpheus-portal-shell]");
}

function getInlineSource() {
  return document.querySelector<HTMLElement>("[data-morpheus-inline-source]");
}

function getSurfacePaint() {
  return document.querySelector<HTMLElement>("[data-morpheus-surface-paint]");
}

function renderMorph({
  expanded = false,
  beforeClose,
  afterClose,
  openSound,
  closeSound,
}: {
  expanded?: boolean;
  beforeClose?: () => void;
  afterClose?: () => void;
  openSound?: "bloom";
  closeSound?: "droplet";
} = {}) {
  const view = (isExpanded: boolean) => (
    <Morpheus
      anchor={MorphAnchor.TopMiddle}
      expanded={isExpanded}
      beforeClose={beforeClose}
      afterClose={afterClose}
      openSound={openSound}
      closeSound={closeSound}
      collapsedContent={<button type="button">Open</button>}
      expandedContent={<section>Target</section>}
    />
  );
  const result = render(view(expanded));

  return {
    ...result,
    setExpanded(isExpanded: boolean) {
      result.rerender(view(isExpanded));
    },
  };
}

function finishOpening() {
  flushAnimationFrame();
  const shell = getPortalShell();

  expect(shell?.dataset.morpheusPhase).toBe("opening");
  fireEvent.animationEnd(shell!);
  expect(getPortalShell()?.dataset.morpheusPhase).toBe("expanded");
}

beforeAll(() => {
  Object.defineProperties(HTMLElement.prototype, {
    offsetWidth: {
      configurable: true,
      get() {
        return this.tagName === "SECTION" ? 400 : 120;
      },
    },
    offsetHeight: {
      configurable: true,
      get() {
        return this.tagName === "SECTION" ? 300 : 48;
      },
    },
    scrollWidth: {
      configurable: true,
      get() {
        return this.tagName === "SECTION" ? 400 : 120;
      },
    },
    scrollHeight: {
      configurable: true,
      get() {
        return this.tagName === "SECTION" ? 300 : 48;
      },
    },
  });
  Object.defineProperties(document.documentElement, {
    clientWidth: { configurable: true, value: 1024 },
    clientHeight: { configurable: true, value: 768 },
  });
  HTMLElement.prototype.getBoundingClientRect =
    function getBoundingClientRect() {
      const width = this.tagName === "SECTION" ? 400 : 120;
      const height = this.tagName === "SECTION" ? 300 : 48;

      return {
        bottom: 200 + height,
        height,
        left: sourceLeft,
        right: sourceLeft + width,
        top: 200,
        width,
        x: sourceLeft,
        y: 200,
        toJSON: () => ({}),
      };
    };
  globalThis.ResizeObserver = class ResizeObserver {
    disconnect() {}
    observe() {}
    unobserve() {}
  };
});

beforeEach(() => {
  nextFrameId = 0;
  frameCallbacks = new Map();
  sourceLeft = 100;
  playSound.mockClear();
  globalThis.requestAnimationFrame = (callback) => {
    const frameId = ++nextFrameId;
    frameCallbacks.set(frameId, callback);
    return frameId;
  };
  globalThis.cancelAnimationFrame = (frameId) => {
    frameCallbacks.delete(frameId);
  };
});

afterEach(() => {
  cleanup();
  frameCallbacks.clear();
});

describe("nested measurement surfaces", () => {
  test("unwraps Morpheus placeholders to the real collapsed surface", () => {
    render(
      <Morpheus
        anchor={MorphAnchor.TopMiddle}
        expanded={false}
        collapsedContent={<button type="button">Open parent</button>}
        expandedContent={
          <Morpheus
            anchor={MorphAnchor.TopMiddle}
            expanded={false}
            collapsedContent={<section data-real-surface>Nested source</section>}
            expandedContent={<section>Nested target</section>}
          />
        }
      />,
    );

    const realSurface = document.querySelector("[data-real-surface]");
    const placeholder = realSurface?.closest(
      "[data-morpheus-measurement-placeholder]",
    );
    const measurementRoot = placeholder?.parentElement;

    expect(realSurface).toBeInstanceOf(HTMLElement);
    expect(measurementRoot).toBeInstanceOf(HTMLDivElement);
    expect(getMeasuredElement(measurementRoot as HTMLDivElement)).toBe(
      realSurface as HTMLElement,
    );
  });
});

describe("Morpheus SSR", () => {
  test.each([false, true])(
    "renders without resolving document when expanded=%s",
    (expanded) => {
      const documentDescriptor = Object.getOwnPropertyDescriptor(
        globalThis,
        "document",
      );
      Reflect.deleteProperty(globalThis, "document");

      try {
        expect(() =>
          renderToString(
            <Morpheus
              anchor={MorphAnchor.TopMiddle}
              expanded={expanded}
              collapsedContent={<button type="button">Open</button>}
              expandedContent={<section>Target</section>}
            />,
          ),
        ).not.toThrow();
      } finally {
        if (documentDescriptor) {
          Object.defineProperty(globalThis, "document", documentDescriptor);
        }
      }
    },
  );
});

describe("Morpheus portal lifecycle", () => {
  test("paints the animated border without insetting content", () => {
    const result = renderMorph();

    result.setExpanded(true);

    const shell = getPortalShell();
    const surfacePaint = getSurfacePaint();

    expect(shell?.firstElementChild).toBe(surfacePaint);
    expect(shell?.style.boxSizing).toBe("");
    expect(surfacePaint?.style.boxSizing).toBe("border-box");
  });

  test("plays configured sounds once when expanded changes", () => {
    const result = renderMorph({
      openSound: "bloom",
      closeSound: "droplet",
    });

    expect(playSound).not.toHaveBeenCalled();

    result.setExpanded(true);
    expect(playSound).toHaveBeenLastCalledWith("bloom");

    result.setExpanded(true);
    expect(playSound).toHaveBeenCalledTimes(1);

    result.setExpanded(false);
    expect(playSound).toHaveBeenLastCalledWith("droplet");
    expect(playSound).toHaveBeenCalledTimes(2);
  });

  test("plays the opening sound during the user-initiated commit", () => {
    const commitEvents: string[] = [];
    playSound.mockImplementation(() => commitEvents.push("sound"));

    function SoundTimingHarness() {
      const [expanded, setExpanded] = useState(false);

      useLayoutEffect(() => {
        if (expanded) {
          commitEvents.push("parent layout effect");
        }
      }, [expanded]);

      return (
        <Morpheus
          anchor={MorphAnchor.TopMiddle}
          expanded={expanded}
          openSound="bloom"
          collapsedContent={
            <button type="button" onClick={() => setExpanded(true)}>
              Open
            </button>
          }
          expandedContent={<section>Target</section>}
        />
      );
    }

    render(<SoundTimingHarness />);
    fireEvent.click(
      document.querySelector<HTMLButtonElement>(
        "[data-morpheus-inline-source] button",
      )!,
    );

    expect(commitEvents).toEqual(["sound", "parent layout effect"]);
  });

  test("does not play sounds when sound props are omitted", () => {
    const result = renderMorph();

    result.setExpanded(true);
    result.setExpanded(false);

    expect(playSound).not.toHaveBeenCalled();
  });

  test("keeps the portal above a visible inline source for a painted handoff", () => {
    const afterClose = mock();
    const result = renderMorph({ afterClose });

    result.setExpanded(true);
    finishOpening();
    result.setExpanded(false);

    const closingShell = getPortalShell();
    expect(closingShell?.dataset.morpheusPhase).toBe("closing");
    expect(getInlineSource()?.style.visibility).toBe("hidden");

    fireEvent.animationEnd(closingShell!);

    expect(getPortalShell()?.dataset.morpheusPhase).toBe("handoff");
    expect(getPortalShell()?.style.zIndex).toBe("1000");
    expect(getPortalShell()?.hasAttribute("inert")).toBe(true);
    expect(getPortalShell()?.getAttribute("aria-hidden")).toBeNull();
    expect(getPortalShell()?.style.pointerEvents).toBe("none");
    expect(getInlineSource()?.style.visibility).toBe("");
    expect(getInlineSource()?.hasAttribute("inert")).toBe(false);
    expect(getInlineSource()?.getAttribute("aria-hidden")).toBeNull();
    expect(afterClose).not.toHaveBeenCalled();

    flushAnimationFrame();
    expect(getPortalShell()?.dataset.morpheusPhase).toBe("handoff");
    expect(afterClose).not.toHaveBeenCalled();

    flushAnimationFrame();
    expect(getPortalShell()).toBeNull();
    expect(afterClose).toHaveBeenCalledTimes(1);
  });

  test("uses inert instead of aria-hidden while the inline source is hidden", () => {
    const result = renderMorph();

    result.setExpanded(true);

    expect(getInlineSource()?.hasAttribute("inert")).toBe(true);
    expect(getInlineSource()?.getAttribute("aria-hidden")).toBeNull();
  });

  test("rapid reopen during closing keeps the portal and interrupts completion", () => {
    const beforeClose = mock();
    const afterClose = mock();
    const result = renderMorph({ beforeClose, afterClose });

    result.setExpanded(true);
    finishOpening();
    result.setExpanded(false);
    expect(getPortalShell()?.dataset.morpheusPhase).toBe("closing");
    expect(beforeClose).toHaveBeenCalledTimes(1);

    result.setExpanded(true);
    expect(getPortalShell()?.dataset.morpheusPhase).toBe("opening");
    flushAnimationFrame();
    fireEvent.animationEnd(getPortalShell()!);

    expect(getPortalShell()?.dataset.morpheusPhase).toBe("expanded");
    expect(afterClose).not.toHaveBeenCalled();
  });

  test("rapid reopen during handoff cancels portal removal", () => {
    const afterClose = mock();
    const result = renderMorph({ afterClose });

    result.setExpanded(true);
    finishOpening();
    result.setExpanded(false);
    fireEvent.animationEnd(getPortalShell()!);
    expect(getPortalShell()?.dataset.morpheusPhase).toBe("handoff");

    result.setExpanded(true);
    flushAnimationFrame();
    flushAnimationFrame();

    expect(getPortalShell()?.dataset.morpheusPhase).toBe("opening");
    expect(afterClose).not.toHaveBeenCalled();
  });

  test("unmount cancels pending handoff frames", () => {
    const afterClose = mock();
    const result = renderMorph({ afterClose });

    result.setExpanded(true);
    finishOpening();
    result.setExpanded(false);
    fireEvent.animationEnd(getPortalShell()!);
    expect(frameCallbacks.size).toBe(1);

    result.unmount();

    expect(frameCallbacks.size).toBe(0);
    flushAnimationFrame();
    expect(afterClose).not.toHaveBeenCalled();
  });

  test("beforeClose and afterClose fire exactly once for a completed close", () => {
    const beforeClose = mock();
    const afterClose = mock();
    const result = renderMorph({ beforeClose, afterClose });

    result.setExpanded(true);
    finishOpening();
    result.setExpanded(false);
    result.setExpanded(false);
    fireEvent.animationEnd(getPortalShell()!);
    fireEvent.animationEnd(getPortalShell()!);
    flushAnimationFrame();
    flushAnimationFrame();

    expect(beforeClose).toHaveBeenCalledTimes(1);
    expect(afterClose).toHaveBeenCalledTimes(1);
  });

  test("geometry-only animation callbacks do not change the expanded phase", () => {
    const beforeClose = mock();
    const afterClose = mock();
    const result = renderMorph({ beforeClose, afterClose });

    result.setExpanded(true);
    finishOpening();
    sourceLeft = 180;
    act(() => window.dispatchEvent(new Event("resize")));
    flushAnimationFrame();

    const shell = getPortalShell();
    fireEvent.animationStart(shell!);
    fireEvent.animationEnd(shell!);

    expect(getPortalShell()?.dataset.morpheusPhase).toBe("expanded");
    expect(beforeClose).not.toHaveBeenCalled();
    expect(afterClose).not.toHaveBeenCalled();
  });
});
