# React Morpheus

A controlled React component for morphing one UI state into another.

`Morpheus` does not manage its own open state. Keep the `expanded` boolean in
your app state, render your trigger wherever it belongs, and pass the same
source content to `collapsedContent` so Morpheus can measure and morph from it.

```tsx
import { Morpheus, MorphAnchor } from "react-morpheus";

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
        onClose={() => setExpanded(false)}
        collapsedContent={source}
        expandedContent={<div>Expanded content</div>}
      />
    </>
  );
}
```

## Scripts

- `bun run build` builds declarations and bundled ESM output.
- `bun run tag` creates an annotated git tag for the current package version.
- `bun run tag:push` pushes tags to `origin`.
- `bun run deploy:npm` builds and publishes to npm.
- `bun run release:npm` builds, creates the version tag, and publishes to npm.
