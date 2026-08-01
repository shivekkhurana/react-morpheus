# React Morpheus

A React component for morphing one UI state into another.

```tsx
import { Morpheus, MorphAnchor } from "react-morpheus";

function Example() {
  const [expanded, setExpanded] = useState(false);

  return (
    <Morpheus
      direction="bottom"
      anchor={MorphAnchor.TopMiddle}
      expanded={expanded}
      onOpen={() => setExpanded(true)}
      onClose={() => setExpanded(false)}
      collapsedContent={<button>Open</button>}
      expandedContent={<div>Expanded content</div>}
    />
  );
}
```

## Scripts

- `bun run build` builds declarations and bundled ESM output.
- `bun run tag` creates an annotated git tag for the current package version.
- `bun run tag:push` pushes tags to `origin`.
- `bun run deploy:npm` builds and publishes to npm.
- `bun run release:npm` builds, creates the version tag, and publishes to npm.
