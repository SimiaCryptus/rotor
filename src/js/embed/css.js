// Self-contained stylesheet for embedded Rotor views (`mount()`, `<rotor-view>`, and `renderToHtml()`).
// Uses Rotor's oklch ThemeCAD color tokens and supports host customization via `--rotor-*` variables.

export const themeCss = `
:host, .rv-root {
  --rv-bg: var(--rotor-bg, oklch(97.11% 0.00805 278.64));
  --rv-surface: var(--rotor-surface, oklch(99.364% 0.003 278.57));
  --rv-fg: var(--rotor-fg, oklch(22.151% 0.01607 275.47));
  --rv-muted: var(--rotor-muted, oklch(54.984% 0.05361 275.47));
  --rv-accent: var(--rotor-accent, oklch(58.493% 0.2322 280.29));
  --rv-accent-2: var(--rotor-accent-2, oklch(73.459% 0.15887 236.36));
  --rv-danger: var(--rotor-danger, oklch(58.797% 0.19908 23));
  --rv-line: var(--rotor-border, color-mix(in oklab, var(--rv-fg) 10%, transparent));
  --rv-line-strong: color-mix(in oklab, var(--rv-fg) 18%, transparent);
  --rv-card: color-mix(in oklab, var(--rv-surface) 92%, transparent);
  --rv-echo: color-mix(in oklab, var(--rv-accent) 9%, transparent);
  --rv-font: var(--rotor-font, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif);
  --rv-mono: var(--rotor-mono, ui-monospace, "SF Mono", "JetBrains Mono", Menlo, Consolas, monospace);
  --rv-radius: var(--rotor-radius, 10px);
  color-scheme: light;
}

@media (prefers-color-scheme: dark) {
  :host(:not([theme="light"]):not([data-theme="light"])),
  .rv-root:not([data-theme="light"]):not([data-theme="warm"]):not([data-theme="sakura"]):not([data-theme="oceanic"]):not([data-theme="solarized"]):not([data-theme="lavender"]) {
    --rv-bg: var(--rotor-bg, oklch(13.122% 0.01647 276.19));
    --rv-surface: var(--rotor-surface, oklch(20.581% 0.03833 276.39));
    --rv-fg: var(--rotor-fg, oklch(94.167% 0.02066 276.43));
    --rv-muted: var(--rotor-muted, oklch(66.295% 0.05558 276.43));
    --rv-accent: var(--rotor-accent, oklch(67.973% 0.17634 284.74));
    --rv-accent-2: var(--rotor-accent-2, oklch(80.822% 0.13535 222.42));
    --rv-danger: var(--rotor-danger, oklch(70.076% 0.18398 23));
    --rv-line: var(--rotor-border, color-mix(in oklab, var(--rv-fg) 10%, transparent));
    --rv-line-strong: color-mix(in oklab, var(--rv-fg) 18%, transparent);
    --rv-card: color-mix(in oklab, var(--rv-surface) 88%, transparent);
    --rv-echo: color-mix(in oklab, var(--rv-accent) 13%, transparent);
    color-scheme: dark;
  }
}

:host([theme="light"]), .rv-root[data-theme="light"] {
  --rv-bg: var(--rotor-bg, oklch(97.11% 0.00805 278.64));
  --rv-surface: var(--rotor-surface, oklch(99.364% 0.003 278.57));
  --rv-fg: var(--rotor-fg, oklch(22.151% 0.01607 275.47));
  --rv-muted: var(--rotor-muted, oklch(54.984% 0.05361 275.47));
  --rv-accent: var(--rotor-accent, oklch(58.493% 0.2322 280.29));
  color-scheme: light;
}

:host([theme="dark"]), .rv-root[data-theme="dark"] {
  --rv-bg: var(--rotor-bg, oklch(13.122% 0.01647 276.19));
  --rv-surface: var(--rotor-surface, oklch(20.581% 0.03833 276.39));
  --rv-fg: var(--rotor-fg, oklch(94.167% 0.02066 276.43));
  --rv-muted: var(--rotor-muted, oklch(66.295% 0.05558 276.43));
  --rv-accent: var(--rotor-accent, oklch(67.973% 0.17634 284.74));
  --rv-accent-2: var(--rotor-accent-2, oklch(80.822% 0.13535 222.42));
  --rv-danger: var(--rotor-danger, oklch(70.076% 0.18398 23));
  --rv-card: color-mix(in oklab, var(--rv-surface) 88%, transparent);
  --rv-echo: color-mix(in oklab, var(--rv-accent) 13%, transparent);
  color-scheme: dark;
}

:host([theme="warm"]), .rv-root[data-theme="warm"] {
  --rv-bg: oklch(91.5% 0.036 76);
  --rv-surface: oklch(95% 0.01 74);
  --rv-fg: oklch(22% 0.03 64);
  --rv-muted: oklch(45.5% 0.032 64);
  --rv-accent: oklch(46% 0.15 152);
  color-scheme: light;
}

:host([theme="oceanic"]), .rv-root[data-theme="oceanic"] {
  --rv-bg: oklch(90% 0.048 216);
  --rv-surface: oklch(93.5% 0.012 220);
  --rv-fg: oklch(21.5% 0.032 232);
  --rv-muted: oklch(44% 0.034 232);
  --rv-accent: oklch(46% 0.175 252);
  color-scheme: light;
}
`;

export const defaultCss = `${themeCss}
:host {
  display: block;
}

.rv-root {
  font-family: var(--rv-font);
  font-size: 14px;
  line-height: 1.45;
  color: var(--rv-fg);
  background: var(--rv-bg);
  border: 1px solid var(--rv-line);
  border-radius: var(--rv-radius);
  overflow: hidden;
  box-sizing: border-box;
}

.rv-root *, .rv-root *::before, .rv-root *::after {
  box-sizing: border-box;
}

.rv-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 12px;
  padding: 10px 14px;
  background: var(--rv-surface);
  border-bottom: 1px solid var(--rv-line);
}

.rv-title-group {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
}

.rv-title {
  font-weight: 650;
  font-size: 15px;
  color: var(--rv-fg);
}

.rv-view-name {
  font-size: 12px;
  color: var(--rv-muted);
}

.rv-meta {
  font-size: 12px;
  color: var(--rv-muted);
  white-space: nowrap;
}

.rv-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
  padding: 8px 14px;
  background: color-mix(in oklab, var(--rv-surface) 70%, var(--rv-bg));
  border-bottom: 1px solid var(--rv-line);
  font-size: 12px;
}

.rv-control-group {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.rv-label {
  color: var(--rv-muted);
  font-weight: 500;
}

.rv-btn, .rv-select, .rv-input {
  font: inherit;
  font-size: 12px;
  color: var(--rv-fg);
  background: var(--rv-surface);
  border: 1px solid var(--rv-line-strong);
  border-radius: 6px;
  padding: 4px 8px;
  line-height: 1.3;
}

.rv-btn {
  cursor: pointer;
  transition: background-color 120ms ease, border-color 120ms ease;
}

.rv-btn:hover {
  border-color: var(--rv-accent);
  background: color-mix(in oklab, var(--rv-accent) 8%, var(--rv-surface));
}

.rv-btn[aria-pressed="true"] {
  background: color-mix(in oklab, var(--rv-accent) 16%, var(--rv-surface));
  border-color: var(--rv-accent);
  color: var(--rv-accent);
  font-weight: 600;
}

.rv-input {
  min-width: 130px;
}

.rv-input:focus, .rv-select:focus, .rv-btn:focus-visible {
  outline: 2px solid var(--rv-accent);
  outline-offset: 1px;
}

.rv-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 14px;
  font-size: 12px;
  background: color-mix(in oklab, var(--rv-accent) 10%, var(--rv-surface));
  border-bottom: 1px solid var(--rv-line);
}

.rv-banner-error {
  background: color-mix(in oklab, var(--rv-danger) 12%, var(--rv-surface));
  color: var(--rv-danger);
}

.rv-table-wrap {
  overflow-x: auto;
  width: 100%;
}

.rv-table {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
  min-width: 420px;
}

.rv-table th, .rv-table td {
  border-right: 1px solid var(--rv-line);
  border-bottom: 1px solid var(--rv-line);
  vertical-align: top;
  padding: 8px 10px;
  text-align: left;
}

.rv-table th:last-child, .rv-table td:last-child {
  border-right: none;
}

.rv-table tbody tr:last-child th,
.rv-table tbody tr:last-child td {
  border-bottom: none;
}

.rv-corner, .rv-col-head, .rv-row-head {
  background: color-mix(in oklab, var(--rv-surface) 80%, var(--rv-bg));
  font-weight: 600;
  font-size: 12px;
  color: var(--rv-fg);
}

.rv-corner, .rv-row-head {
  width: 136px;
}

.rv-head-label {
  margin-right: 6px;
}

.rv-count {
  display: inline-block;
  font-size: 11px;
  font-weight: 500;
  color: var(--rv-muted);
  background: color-mix(in oklab, var(--rv-fg) 7%, transparent);
  border-radius: 999px;
  padding: 0 6px;
}

.rv-cell {
  min-height: 48px;
}

.rv-cell-drop {
  background: color-mix(in oklab, var(--rv-accent) 12%, transparent);
  outline: 2px dashed var(--rv-accent);
  outline-offset: -2px;
}

.rv-cell-count {
  text-align: center;
  vertical-align: middle;
  background: color-mix(in oklab, var(--rv-accent) calc(var(--rv-heat, 0%) * 0.28), transparent);
}

.rv-heat-num {
  font-weight: 650;
  font-variant-numeric: tabular-nums;
  font-size: 15px;
}

.rv-card {
  position: relative;
  background: var(--rv-card);
  border: 1px solid var(--rv-line);
  border-radius: 7px;
  padding: 7px 9px;
  margin-bottom: 6px;
  transition: border-color 120ms ease, box-shadow 120ms ease;
}

.rv-card:last-child {
  margin-bottom: 0;
}

.rv-card:hover {
  border-color: var(--rv-line-strong);
}

.rv-card[data-selected="true"] {
  border-color: var(--rv-accent);
  box-shadow: 0 0 0 2px color-mix(in oklab, var(--rv-accent) 22%, transparent);
}

.rv-card[draggable="true"] {
  cursor: grab;
}

.rv-card.rv-echo {
  background: var(--rv-echo);
  border-style: dashed;
}

.rv-card.rv-locked {
  opacity: 0.85;
  font-style: italic;
}

.rv-card-md > :first-child {
  margin-top: 0;
}

.rv-card-md > :last-child {
  margin-bottom: 0;
}

.rv-card-md p, .rv-card-md ul, .rv-card-md pre, .rv-card-md h4 {
  margin: 0 0 4px 0;
}

.rv-card-md code {
  font-family: var(--rv-mono);
  font-size: 0.9em;
  background: color-mix(in oklab, var(--rv-fg) 8%, transparent);
  padding: 1px 4px;
  border-radius: 4px;
}

.rv-card-md pre {
  font-family: var(--rv-mono);
  font-size: 12px;
  overflow-x: auto;
  padding: 6px 8px;
  background: color-mix(in oklab, var(--rv-fg) 6%, transparent);
  border-radius: 5px;
}

.rv-card-md a {
  color: var(--rv-accent);
}

.rv-card-line {
  display: block;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.rv-badges {
  display: flex;
  gap: 4px;
  margin-top: 4px;
  font-size: 11px;
  color: var(--rv-muted);
}

.rv-capture {
  display: flex;
  gap: 6px;
  padding: 8px 14px;
  background: var(--rv-surface);
  border-top: 1px solid var(--rv-line);
}

.rv-capture .rv-input {
  flex: 1 1 auto;
}

.rv-empty {
  padding: 20px 14px;
  margin: 0;
  color: var(--rv-muted);
  text-align: center;
  font-style: italic;
}

.rv-sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
`;
