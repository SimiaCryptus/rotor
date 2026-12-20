# External Element Cards in Rotor

Any card in a Rotor cube can hold a rich external element alongside its dimension coordinates and optional Markdown caption — an image, a playable Tartlet music sketch, a Plotly or Vega-Lite plot, a Mermaid or Graphviz diagram, TeX math, a DataCalculator sheet, a GeoJSON map, an X3D 3D scene, a CSV table, or a sandboxed web embed.

Because external elements live on ordinary `rotor/1` items (`item.element`), they inherit every Rotor capability automatically: multi-dimensional rotation, echoes (`↺`), drag-and-drop reclassification between cells, filtering, search, undo/redo, `.rotor` / `.rotor.html` persistence, and Google Drive sync.

---

## 1. Adding an External Element Card

- **Right-click any grid cell** → **Insert external element…** → pick a kind (Image, Tartlet Music, Plotly Plot, Vega-Lite Chart, Mermaid Diagram, Graphviz Graph, Math (TeX), DataCalculator, GeoJSON Map, X3D 3D Scene, CSV Table, or Web Embed). The card is created with that cell's coordinates.
- **Drag and drop an image file** (PNG, JPEG, GIF, WebP, AVIF, or SVG) directly onto any grid cell to create a dimension-tagged image card in place.
- **Edit menu** → **Insert external element…** inserts into the focused cell (or active single-value filter slice).
- **Command palette** (`/` or `Ctrl/Cmd+K`): type `/insert image`, `/insert tartlet`, `/insert plotly`, `/insert vega`, `/insert mermaid`, `/insert graphviz`, `/insert math`, `/insert datacalc`, `/insert map`, `/insert x3d`, `/insert csv`, or `/insert web`.
- **Attach to an existing note**: open a note's Details panel and choose **+ Attach element…**.

---

## 2. Document Schema (`item.element`)

External elements are stored as an optional `element` property on any `rotor/1` item (fully backward-compatible with `rotor/1`):

```json
{
  "id": "i_01h…",
  "content": "Optional Markdown caption or notes",
  "element": {
    "type": "application/vnd.plotly.v1+json",
    "title": "Quarterly Metrics",
    "source": "{\"data\":[{\"x\":[\"Q1\",\"Q2\"],\"y\":[12,19],\"type\":\"bar\"}]}",
    "encoding": "utf-8",
    "params": {}
  },
  "coords": { "d_topic": ["v_ai"], "d_status": ["v_open"] },
  "created": "2026-12-13T10:00:00.000Z",
  "modified": "2026-12-13T10:00:00.000Z"
}
```

| Field      | Type                           | Description                                                                                                     |
| :--------- | :----------------------------- | :-------------------------------------------------------------------------------------------------------------- |
| `type`     | `string`                       | Exact declared media type (no content sniffing), matching Markdown2's handler types                             |
| `title`    | `string?`                      | Display title shown in the card header and list mode                                                            |
| `source`   | `string`                       | Element source text, base64 bytes (for uploaded images), or HTTPS URL (for `encoding: "uri"`)                   |
| `encoding` | `'utf-8' \| 'base64' \| 'uri'` | Payload encoding (defaults to `'utf-8'`)                                                                        |
| `params`   | `object?`                      | Optional handler parameters (e.g. `{ seed }` for Tartlet, `{ layout }` for Graphviz, `{ basemap }` for GeoJSON) |

---

## 3. Rendering & Security Model (Guided by Markdown2)

- **Opaque-origin sandboxed viewers:** Interactive elements (`text/vnd.tartlet`, `application/vnd.plotly.v1+json`, `application/vnd.vegalite.v5+json`, `text/vnd.mermaid`, `text/vnd.graphviz`, `application/x-tex`, `text/vnd.datacalc`, `application/geo+json`, `model/x3d+xml`) render inside `sandbox="allow-scripts"` iframes hosted at `https://md2.cognotik.com/sandbox/<kind>.html` using the Markdown2 `postMessage` protocol (`m2-ready` / `m2-render` / `m2-size` / `m2-error`). Until a frame reports ready (or when offline), the escaped source stays visible.
- **Safe images:** Uploaded images (`base64`) and consented `https:` images (`uri`) render strictly through `<img>`, so scripts inside `image/svg+xml` can never execute.
- **Fail-closed remote access:** Remote web embeds (`text/uri-list`), external `uri` images, and map tile layers (`tiles.openfreemap.org`) never load automatically; they show an inline **Load from `<host>`…** consent button that grants access for the current session only.
- **Offline-first:** Uploaded base64 images, CSV tables, JSON, and fallback source blocks work completely offline.
