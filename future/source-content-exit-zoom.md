# Outgoing Source Content Zooms Independently Of The Shell

## What was observed

### Responsive source and target

The responsive demo is the clearest reproduction. At the tested desktop
viewport, its source measured about `500 x 60` and its target measured about
`500 x 227`. The shell changes height but keeps the same width.

Despite that equal width, the outgoing source content still animates toward
`scaleX(2)`. Its base layer remains 500 px wide, so the transform makes it
behave visually like a layer approaching 1000 px wide while the 500 px shell
clips it. The label, badge, icons, gaps, and padding all swell horizontally even
though the shell has no horizontal growth to communicate.

During the browser run, the outgoing layer reached a computed transform of
about `scale(1.99)` by the end of its short fade while the shell was still in
its opening phase. The incoming target started with `scaleX(1)` because the
measured widths were already equal. This makes the mismatch explicit: the new
content has no horizontal scaling to do, but the old content performs a large
horizontal zoom on its way out.

### Nested level 2

The nested showcase has two transitions:

1. The bottom tab strip becomes the level-1 vertical menu.
2. The level-1 vertical menu becomes the level-2 submenu.

The first transition reads as smooth because the outgoing tab strip is small and
sparse, while the much larger menu is revealed inside the growing shell. In the
second transition, the complete level-1 menu fades out while visibly zooming.
The zoom makes its text, icons, spacing, and rows swell for a moment, so the
crossfade feels less like one surface becoming another and more like the old
surface is moving toward the viewer.

Unlike the responsive case, the two level-2 shells are not currently the same
width in `example.html`. In the browser run, the level-1 source measured
`304 x 248` and the level-2 target measured `384 x 278`. The shell therefore
grows by about `1.26x` horizontally and `1.12x` vertically. The odd-looking
growth is still real: the outgoing content is animated toward `2x` on both
axes, which is much larger than the shell's actual size change.

At roughly 65 ms into the level-2 opening, the outgoing menu was still at about
`0.66` opacity and had already reached about `1.09x` scale. That is enough for
the eye to catch the menu getting larger before it disappears.

## Cause

`src/motion.ts` defines a fixed `sourceGrowthRatio` of `2`. Every opening morph
therefore sends the collapsed/source content layer from `scale(1)` toward
`scale(2)`, independently of the measured source and target dimensions.

`src/component.tsx` applies that value as `scaleX` and `scaleY` to the outgoing
source layer while fading its opacity to zero. The incoming target layer already
has the geometry-aware behavior: it starts at the measured
`collapsedToExpandedScale` and animates to `scale(1)`.

The fixed source zoom exists in every example. It is easiest to notice when the
source is dense and already close to the target dimensions: the responsive
equal-width transition and nested level 2. It is harder to notice when the
source is a small, sparse control such as the nested tab strip.

## Intended behavior

Keep the outgoing-source growth effect, but couple it to the exact geometry of
the target instead of using an independent fixed zoom.

For multiplier-based transforms, the final outgoing source scale should be:

```text
scaleX = target width / source width
scaleY = target height / source height
```

If an implementation stores additive growth instead, subtract 1 from those
ratios. Equal widths therefore mean `scaleX = 1` as a transform multiplier, or
zero horizontal growth as a delta.

Examples from the browser observations:

- Responsive: `500 x 60` to `500 x 227` gives approximately
  `scaleX(1)` and `scaleY(3.78)`.
- Nested level 2: `304 x 248` to `384 x 278` gives approximately
  `scaleX(1.26)` and `scaleY(1.12)`.

This preserves the visual idea that the old content grows out as the new
content grows in, but prevents growth on an axis where the target does not grow.

There is a useful reciprocal relationship with the existing incoming-target
scale:

```text
outgoing source:  1                       -> target / source
incoming target:  source / target         -> 1
```

When both layers use the same source and target size pair, anchor, transform
origin, and spring progress, their visual footprints interpolate through the
same dimensions. Opacity can still crossfade on its shorter independent timing.

## Recommended implementation

Concretely:

- Remove the fixed `sourceGrowthRatio = 2` behavior from `getMorphMotionState`.
- Replace it with a per-axis `sourceToTargetScale`, calculated as
  `safeScale(target, source)` for each dimension, or the equivalent explicit
  `target / source` calculation with zero-size protection.
- Consider renaming `sourceGrowthScale` to `sourceToTargetScale`; the value can
  be less than 1 when a target is smaller, so "growth" is not always accurate.
- Preserve `sourcePosition` so anchor alignment still works.
- Preserve `collapsedToExpandedScale` for the incoming target layer. That is
  the reciprocal, geometry-aware half of the same effect.
- Make sure both scale calculations use the dimensions the shell actually
  animates between. In portal mode, account for viewport-bounded target
  geometry rather than blindly using a natural target size that may be clamped.
- Keep the short source opacity fade so the outgoing content does not remain
  legible through the most extreme part of a large height transition.

This should be the default because it behaves consistently when source and
target sizes are equal, close, very different, responsive, or viewport-clamped.

## Possible API control

If callers need stylized behavior, expose an optional scale strategy or
`sourceExitScale` override. The default should remain geometry-linked. A fixed
or clamped scale necessarily breaks exact alignment with the target and should
be an explicit visual effect rather than the core morph behavior.

## Verification to add with the fix

- Add a unit test for `getMorphMotionState` asserting that an opening source
  layer receives the per-axis target/source ratios rather than a fixed value.
- Add a browser regression based on the responsive demo: an approximately
  `500 x 60` source and `500 x 227` target. Sample the outgoing layer during
  opening and verify its final scale target is approximately `{ x: 1, y: 3.78 }`.
- Add the nested `304 x 248` source and `384 x 278` target as a second browser
  regression. Verify its final outgoing scale target is approximately
  `{ x: 1.26, y: 1.12 }`.
- Cover viewport changes on both sides of the responsive breakpoints. Equal
  source/target widths must never produce independent horizontal source growth.
- Add a smaller-target case and verify ratios below 1 shrink the outgoing source
  in line with the shell.
- Check opening and closing under top, middle, and bottom anchors to ensure the
  positional anchoring remains unchanged.
