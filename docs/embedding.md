# Rotor — Embedding & External Elements Guide

Rotor ships an embeddable, zero-dependency browser library alongside the standalone PWA (`dist/index.html`):

1. **ES Module (`dist/lib/rotor.js`)** — Deployed to `https://rotor.cognotik.com/lib/rotor.js`, exporting `<rotor-view>` (`defineElement`), `mount()`, synchronous `renderToHtml()`, default styles (`defaultCss`, `themeCss`), permission helpers, and Rotor's pure core model & Web Crypto helpers.
2. **Classic UMD/IIFE Bundle (`dist/lib/rotor.umd.js`)** — Single-file drop-in exposing `window.rotor` for pages without ES modules or bundlers.

> **Live Embedding Demo:** See [`src/embed/embed.html`](../src/embed/embed.html) (built to `dist/lib/embed.html` and hosted at [rotor.cognotik.com/lib/embed.html](https://rotor.cognotik.com/lib/embed.html)).

---

## 1. Integration Modes

### 1.1 Custom Element (`<rotor-view>`)

Drop a rotatable Rotor notebook directly into any HTML page using an inline `<script type="application/json">` payload:

```html
<script type="module">
  import { defineElement } from 'https://rotor.cognotik.com/lib/rotor.js';
  defineElement(); // idempotent: safe to call multiple times
</script>

<rotor-view theme="auto" cell-mode="stack">
  <script type="application/json">
    {
      "format": "rotor/1",
      "id": "doc_embedded",
      "title": "Project Notes",
      "rev": 1,
      "dimensions": [
        {
          "id": "d_topic",
          "name": "Topic",
          "kind": "categorical",
          "values": [{ "id": "v_ai", "label": "AI" }]
        },
        {
          "id": "d_status",
          "name": "Status",
          "kind": "categorical",
          "values": [
            { "id": "v_open", "label": "Open" },
            { "id": "v_done", "label": "Done" }
          ]
        }
      ],
      "items": [
        {
          "id": "i_1",
          "content": "**Embedded cube** with live rotation.",
          "coords": { "d_topic": ["v_ai"], "d_status": ["v_open"] },
          "created": "2026-12-01T00:00:00Z",
          "modified": "2026-12-01T00:00:00Z"
        }
      ],
      "views": [
        {
          "id": "w_main",
          "name": "Topic × Status",
          "rows": ["d_topic"],
          "cols": ["d_status"],
          "pages": {},
          "options": { "showEmpty": true, "showUnassigned": false }
        }
      ],
      "activeView": "w_main"
    }
  </script>
</rotor-view>
```

To load a remote `.rotor` or `.rotor.html` file via `src`, explicitly allow its origin:

```html
<rotor-view
  src="https://example.com/notebooks/roadmap.rotor"
  allow-fetch="https://example.com"
></rotor-view>
```

### 1.2 Programmatic Live View (`mount()`)

Use `mount(container, docOrSource, options)` for full programmatic control over rotation, search, cell display modes, encrypted note unlocking, and in-memory editing:

```js
import { mount } from 'https://rotor.cognotik.com/lib/rotor.js';

const view = mount(document.querySelector('#notebook'), doc, {
  theme: 'auto',
  editable: true,
  onChange: (state) => {
    console.info('Notes:', state.projection.total, 'Locked:', state.lockedCount);
  },
  onRotate: ({ rows, cols }) => {
    console.info('Rotated:', rows, '×', cols);
  },
  onSelect: ({ item, address }) => {
    console.info('Selected:', item.id, address);
  },
});

// Interactive API
view.transpose();
view.setCellMode('count');
view.setSearch('roadmap');
await view.unlock('passphrase');
view.forgetKeys();

// Later: replace document or clean up
view.update(nextDoc);
view.destroy();
```

### 1.3 Synchronous Static Rendering (`renderToHtml()`)

For SSR, static site generators, or lightweight read-only rendering without Shadow DOM:

```js
import { renderToHtml, defaultCss, starterDoc } from 'https://rotor.cognotik.com/lib/rotor.js';

const sheet = new CSSStyleSheet();
sheet.replaceSync(defaultCss);
document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];

// Safe for innerHTML: raw HTML is never passed through
document.querySelector('#out').innerHTML = renderToHtml(starterDoc(), {
  cellMode: 'list',
});
```

### 1.4 Classic UMD `<script>` (No Bundler / No ESM)

```html
<script src="https://rotor.cognotik.com/lib/rotor.umd.js"></script>
<script>
  window.rotor.defineElement();
  document.getElementById('out').innerHTML = window.rotor.renderToHtml(window.rotor.starterDoc());
</script>
```

---

## 2. Options, Attributes & `<meta>` Configuration

Remote `src` permissions layer from page-level `<meta name="rotor-permissions">` defaults, to `<rotor-view>` attributes, to explicit JS options:

| JS Option (`MountOptions`)           | `<rotor-view>` Attribute | `<meta name="rotor-permissions">` Directive | Default            | Effect                                                                                            |
| :----------------------------------- | :----------------------- | :------------------------------------------ | :----------------- | :------------------------------------------------------------------------------------------------ |
| `theme`                              | `theme`                  | _(n/a)_                                     | `'auto'`           | Color theme: `'auto'`, `'light'`, `'dark'`, `'warm'`, or `'oceanic'`                              |
| `view`                               | `view`                   | _(n/a)_                                     | `doc.activeView`   | Initial view ID or case-insensitive view name                                                     |
| `cellMode`                           | `cell-mode`              | _(n/a)_                                     | view's `cellMode`  | Cell display mode: `'stack'`, `'list'`, or `'count'`                                              |
| `search`                             | `search`                 | _(n/a)_                                     | `''`               | Initial text filter                                                                               |
| `controls`                           | `controls`               | _(n/a)_                                     | `'full'`           | Control bar density: `'full'`, `'minimal'`, or `'none'`                                           |
| `editable`                           | `editable`               | _(n/a)_                                     | `false`            | Enables in-memory drag-to-reclassify and quick capture                                            |
| `showHeader`                         | `show-header`            | _(n/a)_                                     | `true`             | Show/hide the notebook title header (`show-header="false"`)                                       |
| `fallbackStarter`                    | `starter`                | _(n/a)_                                     | `false`            | Load the built-in starter notebook when no source is provided                                     |
| `src`                                | `src`                    | _(n/a)_                                     | `undefined`        | Remote `.rotor` / `.rotor.html` URL (requires permission)                                         |
| `baseUrl`                            | `base-url`               | _(n/a)_                                     | `document.baseURI` | Base URL for resolving relative `src` paths                                                       |
| `permissions.allowOrigins`           | `allow-origins`          | `allow-origins <rules>`                     | `[]`               | Space-separated allowed origins (`self`, `https://*.example.com`, `http://localhost:PORT`)        |
| `permissions.allowFetch`             | `allow-fetch`            | `allow-fetch <rules>`                       | `[]`               | Origins permitted for `src` fetches                                                               |
| `permissions.logLevel`               | `log-level`              | `log-level <level>`                         | `'warn'`           | Diagnostic verbosity: `'warn'`, `'debug'`, or `'silent'`                                          |
| `shadow`                             | _(JS only)_              | _(n/a)_                                     | `true`             | Render inside an open Shadow Root with adopted `defaultCss`                                       |
| `onChange` / `onRotate` / `onSelect` | _(DOM events)_           | _(n/a)_                                     | `undefined`        | `<rotor-view>` also dispatches bubbling `rotor-change`, `rotor-rotate`, and `rotor-select` events |

Example page-level `<meta>` tag:

```html
<meta name="rotor-permissions" content="allow-fetch self https://example.com; log-level warn" />
```

---

## 3. Lifecycle, Theming & Multi-Instance Isolation

- **Multi-instance safety:** Every `mount()` call and `<rotor-view>` element maintains its own document clone, view state, permission policy, and in-memory decryption map. Embedded views never touch `localStorage`, `document.title`, or global keyboard shortcuts.
- **Shadow DOM & theming:** Views render in an open Shadow Root using constructable stylesheets (`CSSStyleSheet`). Host pages can customize appearance with CSS custom properties: `--rotor-bg`, `--rotor-surface`, `--rotor-fg`, `--rotor-muted`, `--rotor-accent`, `--rotor-accent-2`, `--rotor-danger`, `--rotor-border`, `--rotor-font`, `--rotor-mono`, and `--rotor-radius`.
- **Cleanup:** Call `view.destroy()` when unmounting a programmatic view (handled automatically by `<rotor-view>`'s `disconnectedCallback()`).

---

## 4. Security, Encryption & CSP Compatibility

- **Fail closed by default:** Remote `src` URLs are never fetched unless their origin is explicitly permitted. Encrypted (`AES-256-GCM`) notes render as locked placeholders until the user or host calls `unlock(password)`; decrypted plaintexts stay strictly in memory and are cleared by `forgetKeys()` or `destroy()`.
- **No raw HTML passthrough:** Card Markdown rendering escapes HTML first and only emits safe tags.
- **Strict CSP compatible:** `rotor.js` requires no `unsafe-eval` and no `unsafe-inline` scripts or styles (constructable stylesheets are used in Shadow DOM). See [`src/embed/embed.html`](../src/embed/embed.html) for a working strict CSP header.

---

## 5. Bundle Layout & Asset Loading

Running `npm run build` emits `dist/lib/` (deployed to `https://rotor.cognotik.com/lib/`):

| Artifact                                       | Format                      | Notes                                                                                 |
| :--------------------------------------------- | :-------------------------- | :------------------------------------------------------------------------------------ |
| `dist/lib/rotor.js`                            | ES Module                   | Self-contained browser library (`defineElement`, `mount`, `renderToHtml`, core model) |
| `dist/lib/rotor.umd.js`                        | UMD / IIFE (`window.rotor`) | Single-file drop-in for classic `<script>` tags                                       |
| `dist/lib/embed.html`, `embed.js`, `embed.css` | Demo page                   | Interactive embedding showcase with strict CSP                                        |

Cross-origin ES module imports from `https://rotor.cognotik.com/lib/*` are served with `Access-Control-Allow-Origin: *` via CloudFront.
