# React Morpheus

A controlled React component for morphing one UI state into another.

`Morpheus` does not manage its own open state. Keep the `expanded` boolean in
your app state, render your trigger wherever it belongs, and pass the same
source content to `collapsedContent` so Morpheus can measure and morph from it.
Overlay clicks and Escape key presses call `onCloseIntent`; update your
controlled state there. Use `afterClose` for work that should run after the
closing animation completes.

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
    <>
      {source}
      <Morpheus
        direction="bottom"
        anchor={MorphAnchor.TopMiddle}
        expanded={expanded}
        onCloseIntent={() => setExpanded(false)}
        afterClose={() => console.log("closed")}
        collapsedContent={source}
        expandedContent={<div>Expanded content</div>}
        overlayZIndex={1000}
      />
    </>
  );
}
```

`overlayZIndex` controls the overlay layer. The expanded morph surface is always
placed one layer above it so apps can move the whole morphing stack above their
own chrome. Without this prop, Morpheus uses overlay `49` and surface `50`.

## Scripts

- `bun run build` builds declarations and bundled ESM output.
- `bun run check` runs TypeScript without emitting files.
- `bun run publish:npm` builds and publishes to npm.
- `bun run release:patch` bumps the patch version, builds, tags, and publishes.
- `bun run release:minor` bumps the minor version, builds, tags, and publishes.
- `bun run release:major` bumps the major version, builds, tags, and publishes.
