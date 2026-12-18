# Contributing to Rotor

## Prerequisites

- **Node.js >= 22.0.0**
- **npm >= 10**

## Local Workflow

```bash
npm install
npm run dev          # Watch mode build
npm run build        # Build self-contained dist/rotor.html
npm run check        # Run full fail-at-end quality gate
```

## Quality Gates

Every pull request must pass `npm run check`:

- **Testing**: `npm test` (`node --test test/*.test.mjs`)
- **Build**: `npm run build` (self-contained single-file HTML bundle via `build.mjs` + esbuild)
- **ThemeCAD**: `npm run theme:solve` (`--strict --json`)

## Architecture Guidelines

- Keep the pivot-table engine and notebook serialization pure, deterministic, and local-first.
- Ensure `dist/rotor.html` remains completely self-contained with zero runtime external network dependencies.
- Use structured logging instead of ad-hoc `console.log` calls in production code.
