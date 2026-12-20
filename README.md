# Rotor

[![CI](https://github.com/SimiaCryptus/Rotor/actions/workflows/ci.yml/badge.svg)](https://github.com/SimiaCryptus/Rotor/actions/workflows/ci.yml)
[![License: Apache-2.0](https://img.shields.io/badge/License-Apache--2.0-blue.svg)](./LICENSE)
[![Live App](https://img.shields.io/badge/App-rotor.cognotik.com-6a5cff)](https://rotor.cognotik.com/)

A local-first, multi-dimensional pivot-table notebook compiled to a self-contained HTML PWA (`dist/index.html`) with optional Google Drive integration. Notes live as coordinates in a `rotor/1` JSON cube; every view is a writable projection.

## Architecture

- **Zero-framework browser app** bundled with `esbuild` into a single HTML file with inline CSS/JS and a `<script type="application/json" id="rotor-data">` payload slot (`build.mjs`).
- **Pure core model** (`src/js/model/`): document schema, invariants, migrations (`doc.js`), date bucketing (`dates.js`), projection engine (`project.js`), quick-capture parser (`capture.js`), slice shapes (`slices.js`), and agent proposal validator (`proposals.js`).
- **Local storage, crypto & I/O** (`src/js/storage.js`, `src/js/io.js`, `src/js/cipher.js`, `src/js/logger.js`): automatic `localStorage` working copy + 30-day snapshots, File System Access API `.rotor` / `.rotor.html` / `.json` persistence, Web Crypto `AES-256-GCM` per-note encryption, and structured ring-buffer diagnostics logging.
- **UI & ThemeCAD** (`src/js/ui/`, `src/styles/`, `theme.themecad.js`): accessible menubar, native `<dialog>` About/Shortcuts modals, Milkdown floating/side editor, command palette, and ThemeCAD-generated color tokens.

## Quickstart

Requires **Node.js >= 22**.

```bash
npm install
npm run build        # Build dist/index.html, dist/rotor.mjs (CLI), dist/lib/, and PWA assets
npm run dev          # Watch mode (unminified)
npm run cli -- --help # Run the standalone Node.js CLI (dist/rotor.mjs)
npm test             # Run zero-dependency Node unit tests (node --test)
npm run check        # Run full fail-at-end quality gate (scripts/check.mjs)
```

Public Google Drive defaults for `rotor.cognotik.com` are committed in [`.env.defaults`](.env.defaults) and loaded automatically by `npm run build`. Override them with a local `.env` file or environment variables (see [docs/drive.md](docs/drive.md)):

```bash
npm run build        # Uses .env.defaults (overridable via .env or env vars)
npm run serve        # Serve dist/ on http://localhost:8080
```

## Documentation

| Document                                     | Topic                                                                             |
| :------------------------------------------- | :-------------------------------------------------------------------------------- |
| [COGNOTIK.md](COGNOTIK.md)                   | End-user overview & feature walkthrough                                           |
| [docs/model.md](docs/model.md)               | `rotor/1` data model, invariants, IDs, undo, and migrations                       |
| [docs/format.md](docs/format.md)             | `.rotor`, `.rotor.html`, and AES-256-GCM envelope format specification            |
| [docs/architecture.md](docs/architecture.md) | Source layout, module layering, state flow, and build pipeline                    |
| [docs/views.md](docs/views.md)               | Views, filters, projection semantics, and drag/edit gestures                      |
| [docs/crypto.md](docs/crypto.md)             | Password-based per-note encryption design and limits                              |
| [docs/storage.md](docs/storage.md)           | Browser storage, snapshots, file save modes, and conflict handling                |
| [docs/security.md](docs/security.md)         | Threat model, CSP, sanitization, and key handling                                 |
| [docs/shortcuts.md](docs/shortcuts.md)       | Keyboard shortcuts, mouse gestures, menus, and palette commands                   |
| [docs/cli.md](docs/cli.md)                   | Standalone Node.js CLI (`rotor.mjs`) & programmatic scripting reference           |
| [docs/agents.md](docs/agents.md)             | Optional Cognotik AI agents, scopes, and proposal review                          |
| [docs/drive.md](docs/drive.md)               | Google Drive build, OAuth/Picker setup, and autosave                              |
| [docs/elements.md](docs/elements.md)         | External element cards (images, Tartlet, Plotly, Vega-Lite, Mermaid, maps, etc.)  |
| [docs/embedding.md](docs/embedding.md)       | Embeddable library (`rotor.js`), `<rotor-view>` custom element, and `mount()` API |
| [docs/pwa.md](docs/pwa.md)                   | PWA manifest, OS file handlers, and service worker                                |

## License

Licensed under the [Apache License, Version 2.0](./LICENSE).
