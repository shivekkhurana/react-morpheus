# React Morpheus

A controlled React component for morphing one UI state into another.

`Morpheus` does not manage its own open state. Keep the `expanded` boolean in
your app state and pass your trigger to `collapsedContent` so Morpheus can
render, measure, and morph from it. Opening is the responsibility of the source
component's own click handler.
Overlay clicks call `onClose`; update your controlled state there. Use
`beforeClose` and `afterClose` for work that should run around the closing
animation.

```tsx
import { Morpheus, MorphAnchor } from "react-morpheus";
import "react-morpheus/style.css";

function Example() {
  const [expanded, setExpanded] = useState(false);
  const source = (
    <button type="button" onClick={() => setExpanded(true)}>
      Open
    </button>
  );

  return (
    <Morpheus
      direction="bottom"
      anchor={MorphAnchor.TopMiddle}
      expanded={expanded}
      onClose={() => setExpanded(false)}
      beforeClose={() => console.log("closing")}
      afterClose={() => console.log("closed")}
      collapsedContent={source}
      expandedContent={<div>Expanded content</div>}
      overlayZIndex={1200}
    />
  );
}
```

`overlayZIndex` controls the expanded morph surface. The overlay renders one
layer below it so apps can move the whole morphing stack above their own
chrome. Without this prop, Morpheus uses surface `1000` and overlay `999`.

Do not place Morpheus inside a container that clips overflow, such as
`overflow: hidden`, `overflow: clip`, or scroll containers. The expanded surface
is positioned from the local source element and can extend outside its original
container while animating.

## Scripts

- `bun run build` builds declarations and bundled ESM output.
- `bun run check` runs TypeScript without emitting files.
- `bun run publish:npm` builds and publishes to npm.
- `bun run release:patch` bumps the patch version, builds, tags, and publishes.
- `bun run release:minor` bumps the minor version, builds, tags, and publishes.
- `bun run release:major` bumps the major version, builds, tags, and publishes.
