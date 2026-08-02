import { AnimatePresence, motion } from "framer-motion";

import type { MorphOverlayProps } from "./types.js";

function getOverlayBackgroundColor(color: string, opacity: number) {
  if (/^#[0-9a-f]{6}$/i.test(color)) {
    const red = Number.parseInt(color.slice(1, 3), 16);
    const green = Number.parseInt(color.slice(3, 5), 16);
    const blue = Number.parseInt(color.slice(5, 7), 16);

    return `rgb(${red} ${green} ${blue} / ${opacity})`;
  }

  return color;
}

export function MorphOverlay({
  expanded,
  onClose,
  color,
  opacity,
  blur,
  zIndex,
}: MorphOverlayProps) {
  const MotionOverlay = onClose ? motion.button : motion.div;

  return (
    <AnimatePresence>
      {expanded ? (
        <MotionOverlay
          {...(onClose
            ? { type: "button", "aria-label": "Close morph" }
            : { "aria-hidden": true })}
          className="rmorph:fixed rmorph:inset-0 rmorph:cursor-default"
          initial={{
            opacity: 0,
          }}
          animate={{
            opacity: 1,
          }}
          exit={{
            opacity: 0,
          }}
          transition={{ duration: 0.18, ease: "easeOut" }}
          style={{
            backdropFilter: `blur(${blur}px)`,
            backgroundColor: getOverlayBackgroundColor(color, opacity),
            WebkitBackdropFilter: `blur(${blur}px)`,
            zIndex: zIndex - 1,
          }}
          onClick={onClose}
        />
      ) : null}
    </AnimatePresence>
  );
}
