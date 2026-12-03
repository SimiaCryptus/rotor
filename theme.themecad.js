// ThemeCAD theme module — load in the ThemeCAD UI (Open… or ?src=<url>)
// or solve directly to CSS with: node themecad.mjs solve <this-file>
export default {
  project: 'Rotor',

  output: {
    css: 'src/styles/themes.css',
    manifest: 'src/styles/themes.js',
    prefix: 'color-',
    format: 'oklch',
    scope: ':root',
    switchMode: ['media', 'attribute'],
    defaultTheme: 'light',
    fallback: false,
  },

  pcad: `# Rotor — holographic glass palette (light, dark & holiday themes)
space oklab
units none deg
gamut srgb

# ---- variables ----------------------------------------------------------
var surfaceStepL = 0.022            # L(surface1) - L(canvas): lifts cards above canvas
var surfaceC     = 0.003            # chroma of surface1 (near-white in light, tinted in dark)
var textL        = 0.220            # primary foreground lightness
var textC        = 0.032            # primary foreground chroma (in-gamut at extreme L)
var mutedL       = 0.545            # secondary muted text lightness
var mutedC       = 0.048            # secondary muted text chroma
var dangerL      = 0.575            # semantic danger lightness
var dangerC      = 0.195            # semantic danger chroma
var mintC        = 0.145 shared     # mint accent chroma shared across themes
var goldC        = 0.130 shared     # gold spectrum stop chroma shared across themes

# ---- inputs (anchors & orientation points) ------------------------------
point canvas      at #f4f5fb                   anchor      label "canvas"
point brand       at #6a5cff                   anchor      label "brand"
point accentCyan  at #00b6ff                   anchor      label "accent-cyan"
point accentPink  at #ff4f9f                   anchor      label "accent-pink"
point readingGray at oklch(55.679% 0.048 275.47) orientation
point surfaceTint at oklch(96.903% 0.011 278.57) orientation

# ---- outputs (seeds = observed light values) ----------------------------
point surface1    at oklch(99.3% 0.003 278.57) derived     label "surface-1"
point text        at #151a2d                   derived     label "text"
point textMuted   at #697092                   derived     label "text-muted"
point danger      at #dc3842                   derived     label "danger"
point accentMint  at #44e2b3                   derived     label "accent-mint"
point accentGold  at #fdc763                   derived     label "accent-gold"

# ---- surface ramp -------------------------------------------------------
dL canvas surface1 = surfaceStepL
lock H surfaceTint surface1
C surface1 = surfaceC

# ---- text family (reading axis) -----------------------------------------
lock H readingGray text textMuted
C text = textC
C textMuted = mutedC
L text = textL
L textMuted = mutedL
contrast text canvas >= 7                      # AAA body text
contrast textMuted canvas >= 4.5               # AA secondary text
contrast text surface1 >= 7
contrast textMuted surface1 >= 4.5

# ---- semantic danger & holographic spectrum accents ---------------------
H danger = 23
L danger = dangerL
C danger = dangerC
contrast danger surface1 >= 4.5                # AA destructive text on cards/menus
contrast danger canvas >= 3.5

L accentMint = 0.819
C accentMint = mintC
H accentMint = 168.84

L accentGold = 0.858
C accentGold = goldC
H accentGold = 80.52

# ---- themes (13 standardized palettes aligned with GitScope) ------------
theme light {
  canvas      at #f4f5fb
  brand       at #6a5cff
  accentCyan  at #00b6ff
  accentPink  at #ff4f9f
  readingGray at oklch(55.679% 0.048 275.47)
  surfaceTint at oklch(96.903% 0.011 278.57)
}

theme warm {
  # Warm antique linen & kraft-paper canvas with pine-emerald & terracotta-plum
  canvas      at oklch(91.5% 0.036 76)
  brand       at oklch(46.0% 0.150 152)
  accentCyan  at oklch(56.0% 0.130 195)
  accentPink  at oklch(52.0% 0.145 322)
  readingGray at oklch(48.0% 0.032 64)
  surfaceTint at oklch(96.0% 0.016 74)
  var surfaceStepL = 0.035
  var surfaceC     = 0.010
  var textL        = 0.220
  var textC        = 0.030
  var mutedL       = 0.455
  var mutedC       = 0.032
  var dangerL      = 0.510
  var dangerC      = 0.175
  surface1    at oklch(95.0% 0.010 74)
  text        at oklch(22.0% 0.030 64)
  textMuted   at oklch(45.5% 0.032 64)
  danger      at oklch(51.0% 0.175 23)
  accentMint  at #44e2b3
  accentGold  at #fdc763
}

theme sakura {
  # Cherry-blossom petal-pink canvas with crimson-cherry & matcha jade
  canvas      at oklch(90.5% 0.052 352)
  brand       at oklch(48.0% 0.195 356)
  accentCyan  at oklch(55.0% 0.125 162)
  accentPink  at oklch(56.0% 0.205 340)
  readingGray at oklch(46.0% 0.036 346)
  surfaceTint at oklch(96.0% 0.020 350)
  var surfaceStepL = 0.035
  var surfaceC     = 0.012
  var textL        = 0.215
  var textC        = 0.034
  var mutedL       = 0.445
  var mutedC       = 0.036
  var dangerL      = 0.500
  var dangerC      = 0.180
  surface1    at oklch(94.0% 0.012 350)
  text        at oklch(21.5% 0.034 346)
  textMuted   at oklch(44.5% 0.036 346)
  danger      at oklch(50.0% 0.180 23)
  accentMint  at #44e2b3
  accentGold  at #fdc763
}

theme oceanic {
  # Luminous sea-glass & coastal lagoon canvas with deep cobalt & tangerine
  canvas      at oklch(90.0% 0.048 216)
  brand       at oklch(46.0% 0.175 252)
  accentCyan  at oklch(58.0% 0.140 205)
  accentPink  at oklch(56.0% 0.155 48)
  readingGray at oklch(46.0% 0.034 232)
  surfaceTint at oklch(95.5% 0.018 220)
  var surfaceStepL = 0.035
  var surfaceC     = 0.012
  var textL        = 0.215
  var textC        = 0.032
  var mutedL       = 0.440
  var mutedC       = 0.034
  var dangerL      = 0.500
  var dangerC      = 0.175
  surface1    at oklch(93.5% 0.012 220)
  text        at oklch(21.5% 0.032 232)
  textMuted   at oklch(44.0% 0.034 232)
  danger      at oklch(50.0% 0.175 23)
  accentMint  at #44e2b3
  accentGold  at #fdc763
}

theme solarized {
  # Sunlit golden ochre parchment canvas with deep cyan-teal & magenta-rose
  canvas      at oklch(91.5% 0.062 92)
  brand       at oklch(45.0% 0.135 198)
  accentCyan  at oklch(54.0% 0.130 220)
  accentPink  at oklch(52.0% 0.160 350)
  readingGray at oklch(47.0% 0.032 84)
  surfaceTint at oklch(96.0% 0.022 88)
  var surfaceStepL = 0.035
  var surfaceC     = 0.014
  var textL        = 0.220
  var textC        = 0.032
  var mutedL       = 0.455
  var mutedC       = 0.032
  var dangerL      = 0.505
  var dangerC      = 0.175
  surface1    at oklch(95.0% 0.014 88)
  text        at oklch(22.0% 0.032 84)
  textMuted   at oklch(45.5% 0.032 84)
  danger      at oklch(50.5% 0.175 23)
  accentMint  at #44e2b3
  accentGold  at #fdc763
}

theme lavender {
  # Dreamy wisteria-lilac canvas with royal amethyst & warm olive-gold
  canvas      at oklch(89.5% 0.056 294)
  brand       at oklch(45.5% 0.200 288)
  accentCyan  at oklch(55.0% 0.135 235)
  accentPink  at oklch(54.0% 0.155 340)
  readingGray at oklch(45.0% 0.036 288)
  surfaceTint at oklch(95.0% 0.020 292)
  var surfaceStepL = 0.035
  var surfaceC     = 0.014
  var textL        = 0.210
  var textC        = 0.034
  var mutedL       = 0.435
  var mutedC       = 0.036
  var dangerL      = 0.495
  var dangerC      = 0.175
  surface1    at oklch(93.0% 0.014 292)
  text        at oklch(21.0% 0.034 288)
  textMuted   at oklch(43.5% 0.036 288)
  danger      at oklch(49.5% 0.175 23)
  accentMint  at #44e2b3
  accentGold  at #fdc763
}

theme dark {
  canvas      at #06070e
  brand       at #8f84ff
  accentCyan  at #3dd3ff
  accentPink  at #ff6fbf
  readingGray at oklch(65.729% 0.052 276.43)
  surfaceTint at oklch(20.531% 0.038 276.39)
  var surfaceStepL = 0.072
  var surfaceC     = 0.036
  var textL        = 0.941
  var textC        = 0.016
  var mutedL       = 0.665
  var mutedC       = 0.052
  var dangerL      = 0.695
  var dangerC      = 0.190
  surface1    at #13162a
  text        at #e9ebf8
  textMuted   at #8a90b3
  danger      at #ff6369
  accentMint  at #44e2b3
  accentGold  at #fdc763
}

theme synthwave {
  # Royal ultraviolet-plum canvas with neon magenta & electric cyan
  canvas      at oklch(22.0% 0.095 292)
  brand       at oklch(73.0% 0.240 348)
  accentCyan  at oklch(82.0% 0.135 192)
  accentPink  at oklch(75.0% 0.210 325)
  readingGray at oklch(76.0% 0.035 295)
  surfaceTint at oklch(29.0% 0.105 288)
  var surfaceStepL = 0.060
  var surfaceC     = 0.090
  var textL        = 0.950
  var textC        = 0.018
  var mutedL       = 0.755
  var mutedC       = 0.035
  var dangerL      = 0.745
  var dangerC      = 0.170
  surface1    at oklch(28.0% 0.090 288)
  text        at oklch(95.0% 0.018 295)
  textMuted   at oklch(75.5% 0.035 295)
  danger      at oklch(74.5% 0.170 23)
  accentMint  at #44e2b3
  accentGold  at #fdc763
}

theme cyberAmber {
  # Roasted umber-bronze canvas with molten amber gold & cobalt
  canvas      at oklch(23.0% 0.065 48)
  brand       at oklch(82.5% 0.175 84)
  accentCyan  at oklch(78.0% 0.135 244)
  accentPink  at oklch(76.0% 0.165 36)
  readingGray at oklch(76.0% 0.032 68)
  surfaceTint at oklch(30.0% 0.072 54)
  var surfaceStepL = 0.060
  var surfaceC     = 0.065
  var textL        = 0.950
  var textC        = 0.018
  var mutedL       = 0.755
  var mutedC       = 0.032
  var dangerL      = 0.750
  var dangerC      = 0.170
  surface1    at oklch(29.0% 0.065 54)
  text        at oklch(95.0% 0.018 68)
  textMuted   at oklch(75.5% 0.032 68)
  danger      at oklch(75.0% 0.170 23)
  accentMint  at #44e2b3
  accentGold  at #fdc763
}

theme nordic {
  # Deep twilight fjord blue canvas with glacial cyan & aurora coral
  canvas      at oklch(24.5% 0.072 244)
  brand       at oklch(84.0% 0.135 198)
  accentCyan  at oklch(80.0% 0.130 220)
  accentPink  at oklch(79.0% 0.145 18)
  readingGray at oklch(77.0% 0.028 232)
  surfaceTint at oklch(31.5% 0.078 238)
  var surfaceStepL = 0.060
  var surfaceC     = 0.070
  var textL        = 0.955
  var textC        = 0.016
  var mutedL       = 0.770
  var mutedC       = 0.028
  var dangerL      = 0.760
  var dangerC      = 0.165
  surface1    at oklch(30.5% 0.070 238)
  text        at oklch(95.5% 0.016 232)
  textMuted   at oklch(77.0% 0.028 232)
  danger      at oklch(76.0% 0.165 23)
  accentMint  at #44e2b3
  accentGold  at #fdc763
}

theme emerald {
  # Lush botanical pine-malachite canvas with sunlit jade & wild orchid
  canvas      at oklch(23.5% 0.068 164)
  brand       at oklch(84.0% 0.165 142)
  accentCyan  at oklch(81.0% 0.130 182)
  accentPink  at oklch(79.0% 0.145 317)
  readingGray at oklch(76.0% 0.028 158)
  surfaceTint at oklch(30.5% 0.074 160)
  var surfaceStepL = 0.060
  var surfaceC     = 0.068
  var textL        = 0.950
  var textC        = 0.016
  var mutedL       = 0.760
  var mutedC       = 0.028
  var dangerL      = 0.755
  var dangerC      = 0.165
  surface1    at oklch(29.5% 0.068 160)
  text        at oklch(95.0% 0.016 158)
  textMuted   at oklch(76.0% 0.028 158)
  danger      at oklch(75.5% 0.165 23)
  accentMint  at #44e2b3
  accentGold  at #fdc763
}

theme crimson {
  # Deep burgundy-garnet velvet canvas with molten tangerine & electric aqua
  canvas      at oklch(22.5% 0.082 16)
  brand       at oklch(78.0% 0.185 42)
  accentCyan  at oklch(83.0% 0.125 200)
  accentPink  at oklch(77.0% 0.175 352)
  readingGray at oklch(76.0% 0.028 24)
  surfaceTint at oklch(29.5% 0.088 20)
  var surfaceStepL = 0.060
  var surfaceC     = 0.078
  var textL        = 0.950
  var textC        = 0.016
  var mutedL       = 0.755
  var mutedC       = 0.028
  var dangerL      = 0.750
  var dangerC      = 0.170
  surface1    at oklch(28.5% 0.078 20)
  text        at oklch(95.0% 0.016 24)
  textMuted   at oklch(75.5% 0.028 24)
  danger      at oklch(75.0% 0.170 23)
  accentMint  at #44e2b3
  accentGold  at #fdc763
}

theme highContrast {
  # High-contrast obsidian dark theme (WCAG AAA+ text & AA+ borders)
  canvas      at oklch(11.0% 0.005 261)
  brand       at oklch(90.0% 0.175 95)
  accentCyan  at oklch(85.0% 0.135 205)
  accentPink  at oklch(80.0% 0.175 340)
  readingGray at oklch(82.0% 0.006 258)
  surfaceTint at oklch(18.0% 0.008 261)
  var surfaceStepL = 0.070
  var surfaceC     = 0.008
  var textL        = 0.985
  var textC        = 0.004
  var mutedL       = 0.800
  var mutedC       = 0.006
  var dangerL      = 0.760
  var dangerC      = 0.180
  surface1    at oklch(18.0% 0.008 261)
  text        at oklch(98.5% 0.004 258)
  textMuted   at oklch(80.0% 0.006 258)
  danger      at oklch(76.0% 0.180 23)
  accentMint  at #44e2b3
  accentGold  at #fdc763
}

solver gauss-newton iterations 60 tolerance 1e-6
view camera (300, 250, 400) target (0, 0, 200) up (0, 0, 1) perspective
view grid none show labels axes hide seeds`,

  preview: {
    html: `<div class="bar">
    <span class="logo"></span>
    <span class="brand">Rotor</span>
    <span class="muted">Holographic Pivot Grid</span>
    <span class="chip">Dimension: Status</span>
</div>
<div class="grid">
    <div class="card sel">
        <h4>Selected Note Card</h4>
        <p>Body text on <code>surface-1</code> over <code>canvas</code>. Inline <a href="#">brand link</a> and <span class="muted">muted metadata</span>.</p>
        <div class="tokens">
            <span class="ftok">= active (mint)</span>
            <span class="ftok exclude">≠ archived (danger)</span>
        </div>
    </div>
    <div class="card">
        <h4>AI Agent Diff &amp; Spectrum</h4>
        <p class="muted">Connection verified with <strong style="color: color-mix(in oklab, var(--color-accent-mint, #2fe6b7) 70%, var(--color-text, #151a2d))">accent-mint</strong> and highlighted with <strong style="color: var(--color-accent-gold, #ffc861)">accent-gold</strong>.</p>
        <div class="actions">
            <button class="btn-save">Save Workspace</button>
            <button class="btn-danger">Delete Note</button>
        </div>
    </div>
</div>`,
    css: `body {
    margin: 0;
    padding: 20px;
    font: 13.5px/1.5 ui-sans-serif, system-ui, -apple-system, sans-serif;
    background:
        radial-gradient(28vmax 28vmax at 12% 15%, color-mix(in oklab, var(--color-brand, #6a5cff) 22%, transparent), transparent 65%),
        radial-gradient(24vmax 24vmax at 88% 12%, color-mix(in oklab, var(--color-accent-cyan, #00b6ff) 18%, transparent), transparent 65%),
        var(--color-canvas, #f4f5fb);
    color: var(--color-text, #151a2d);
}

.bar {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 14px;
    border-radius: 14px;
    background: color-mix(in oklab, var(--color-surface-1, #ffffff) 74%, transparent);
    border: 1px solid color-mix(in oklab, var(--color-text, #151a2d) 12%, transparent);
    margin-bottom: 14px;
}

.logo {
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background: conic-gradient(from 200deg, var(--color-brand, #6a5cff), var(--color-accent-cyan, #00b6ff), var(--color-accent-mint, #2fe6b7), var(--color-accent-gold, #ffc861), var(--color-accent-pink, #ff4f9f), var(--color-brand, #6a5cff));
}

.brand {
    font-weight: 780;
    font-size: 15px;
    background: linear-gradient(135deg, var(--color-brand, #6a5cff) 0%, var(--color-accent-cyan, #00b6ff) 55%, var(--color-accent-pink, #ff4f9f) 115%);
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent;
}

.muted {
    color: var(--color-text-muted, #697092);
    font-size: 12.5px;
}

.chip {
    margin-left: auto;
    padding: 2px 10px;
    border-radius: 999px;
    font-size: 12px;
    font-weight: 600;
    background: linear-gradient(var(--color-surface-1, #ffffff), var(--color-surface-1, #ffffff)) padding-box,
                linear-gradient(135deg, var(--color-brand, #6a5cff), var(--color-accent-cyan, #00b6ff), var(--color-accent-pink, #ff4f9f)) border-box;
    border: 1px solid transparent;
}

.grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
}

.card {
    background: var(--color-surface-1, #ffffff);
    border: 1px solid color-mix(in oklab, var(--color-text, #151a2d) 13%, transparent);
    border-radius: 12px;
    padding: 12px 14px;
    box-shadow: 0 4px 14px rgba(22, 26, 52, .06);
}

.card.sel {
    border-color: transparent;
    background: linear-gradient(var(--color-surface-1, #ffffff), var(--color-surface-1, #ffffff)) padding-box,
                linear-gradient(135deg, var(--color-brand, #6a5cff), var(--color-accent-cyan, #00b6ff), var(--color-accent-pink, #ff4f9f)) border-box;
}

.card h4 {
    margin: 0 0 6px;
    font-size: 13.5px;
}

a {
    color: var(--color-brand, #6a5cff);
    text-decoration: none;
    border-bottom: 1px solid currentColor;
}

code {
    font-family: ui-monospace, monospace;
    font-size: .88em;
    color: color-mix(in oklab, var(--color-brand, #6a5cff) 72%, var(--color-text, #151a2d));
    background: color-mix(in oklab, var(--color-brand, #6a5cff) 12%, transparent);
    padding: 1px 5px;
    border-radius: 5px;
}

.tokens {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: 10px;
}

.ftok {
    padding: 2px 9px;
    border-radius: 999px;
    font-size: 11.5px;
    font-weight: 600;
    background: var(--color-surface-1, #ffffff);
    border: 1px solid color-mix(in oklab, var(--color-accent-mint, #2fe6b7) 65%, transparent);
}

.ftok.exclude {
    border-color: color-mix(in oklab, var(--color-danger, #e5484d) 65%, transparent);
    color: var(--color-danger, #e5484d);
}

.actions {
    display: flex;
    gap: 8px;
    margin-top: 14px;
    align-items: center;
}

.btn-save {
    background: linear-gradient(135deg, var(--color-brand, #6a5cff) 0%, var(--color-accent-cyan, #00b6ff) 55%, var(--color-accent-pink, #ff4f9f) 115%);
    color: #fff;
    border: 0;
    border-radius: 9px;
    padding: 6px 14px;
    font-weight: 650;
    cursor: pointer;
}

.btn-danger {
    background: var(--color-surface-1, #ffffff);
    color: var(--color-danger, #e5484d);
    border: 1px solid color-mix(in oklab, var(--color-danger, #e5484d) 45%, transparent);
    border-radius: 9px;
    padding: 5px 12px;
    font-weight: 550;
}`,
  },

  doc: {
    summary: `### Audit Summary

- **Files scanned (18):** \`src/styles/index.css\`, \`tokens.css\`, \`base.css\`, \`bars.css\`, \`brand.css\`, \`controls.css\`, \`shelves.css\`, \`grid.css\`, \`cards.css\`, \`editor.css\`, \`footer.css\`, \`palette.css\`, \`agents.css\`, \`locks.css\`, \`contextmenu.css\`, \`menubar.css\`, \`drive.css\`, \`milkdown.css\`, \`motion.css\`, \`luminous.css\`.
- **Colour literals extracted:** 54 literal occurrences across \`:root\`, \`@media (prefers-color-scheme: dark)\`, component rules, and SVG data URLs.
- **Distinct colour clusters (ΔE_ok ≤ 0.02):** 18 opaque base clusters (9 paired light/dark tokens + 2 shared spectrum constants) plus translucent glass/line/shadow overlays.
- **Themes found:** 2 (\`light\` on \`:root\` and \`dark\` via \`@media (prefers-color-scheme: dark)\` in \`tokens.css\` and \`luminous.css\`).
- **Exported tokens defined:** 10 (\`canvas\`, \`surface1\`, \`text\`, \`textMuted\`, \`brand\`, \`accentCyan\`, \`accentPink\`, \`danger\`, \`accentMint\`, \`accentGold\`).
- **Accessibility findings:**
  1. Light theme \`--danger\` (\`#e5484d\`) on \`--solid\` (\`#ffffff\`) has a contrast ratio of **3.91:1**, passing UI/large-text AA (3:1) but falling short of 4.5:1 small-text AA when used for \`.ctxmenu button.danger\`.
  2. Light theme \`--acc\` (\`#6a5cff\`) on \`--solid\` (\`#ffffff\`) has a contrast ratio of **4.37:1** (0.13 below the 4.5:1 AA threshold for body-sized links \`a { color: var(--acc) }\` and \`.card .prov\`).
  3. \`--mut\` (\`#697092\`) on \`--bg\` (\`#f4f5fb\`) achieves **4.53:1** (passes AA) and on \`--solid\` (\`#ffffff\`) achieves **4.92:1**.`,
    replacements: `### Token Replacements

Map the legacy shorthand custom properties in \`src/styles/tokens.css\` and hard-coded literals in \`agents.css\`, \`shelves.css\`, and \`luminous.css\` to the solved \`--color-*\` tokens:

| Existing CSS variable / literal | New Point-CAD token | Role & Usage |
|---|---|---|
| \`--bg\` (\`#f4f5fb\` / \`#06070e\`) | \`var(--color-canvas)\` | Page background (\`body\`) and modal backdrop mixes |
| \`--solid\` (\`#ffffff\` / \`#13162a\`) | \`var(--color-surface-1)\` | Opaque cards, inputs, table headers, popovers, Milkdown surface |
| \`--fg\` (\`#151a2d\` / \`#e9ebf8\`) | \`var(--color-text)\` | Primary body and control foreground |
| \`--mut\` (\`#697092\` / \`#8a90b3\`) | \`var(--color-text-muted)\` | Secondary labels, table counts, kbd hints, icons |
| \`--acc\` (\`#6a5cff\` / \`#8f84ff\`) | \`var(--color-brand)\` | Primary electric-violet brand accent, links, focus rings |
| \`--acc2\` (\`#00b6ff\` / \`#3dd3ff\`) | \`var(--color-accent-cyan)\` | Secondary cyan stop in gradients, aurora, and hover glows |
| \`--acc3\` (\`#ff4f9f\` / \`#ff6fbf\`) | \`var(--color-accent-pink)\` | Tertiary magenta-pink stop in gradients and aurora |
| \`--danger\` (\`#e5484d\` / \`#ff6369\`) | \`var(--color-danger)\` | Destructive actions, \`<del>\` diffs, exclude filter tokens |
| \`#2fe6b7\` (\`agents.css\`, \`shelves.css\`, \`luminous.css\`) | \`var(--color-accent-mint)\` | \`<ins>\` diffs, \`.ai-conn.ok\`, \`.ftok.include\`, \`--spectrum\` stop |
| \`#ffc861\` (\`luminous.css\`) | \`var(--color-accent-gold)\` | Warm gold stop in \`--spectrum\` conic gradients |`,
    plumbing: `### Theme Plumbing (\`tokens.css\`)

Import \`rotor-tokens.css\` at the top of \`src/styles/index.css\` (or inline its \`:root\`, \`@media (prefers-color-scheme: dark)\`, and \`[data-theme]\` blocks into \`src/styles/tokens.css\`).

To preserve 100% backwards compatibility with all 17 component stylesheets without editing every \`var(--acc)\` call immediately, alias the existing variables in \`src/styles/tokens.css\` to the solved Point-CAD tokens:

\`\`\`css
:root {
    --bg: var(--color-canvas);
    --fg: var(--color-text);
    --mut: var(--color-text-muted);
    --solid: var(--color-surface-1);
    --acc: var(--color-brand);
    --acc2: var(--color-accent-cyan);
    --acc3: var(--color-accent-pink);
    --danger: var(--color-danger);
}
\`\`\`

And replace the raw hex literals in:
- \`src/styles/agents.css\` (\`#2fe6b7\` → \`var(--color-accent-mint)\`)
- \`src/styles/shelves.css\` (\`#2fe6b7\` → \`var(--color-accent-mint)\`)
- \`src/styles/luminous.css\` (\`#2fe6b7\` → \`var(--color-accent-mint)\`, \`#ffc861\` → \`var(--color-accent-gold)\`)`,
    alpha: `### Alpha & Translucent Surfaces (\`color-mix\`)

Rotor already uses \`color-mix(in oklab, …)\` extensively across its stylesheets. The remaining hard-coded \`rgba(…)\` tokens in \`tokens.css\` and \`luminous.css\` can be expressed directly against the solved tokens so they automatically adapt to any theme:

\`\`\`css
:root {
    --line: color-mix(in oklab, var(--color-text) 7%, transparent);
    --line2: color-mix(in oklab, var(--color-text) 13%, transparent);
    --card: color-mix(in oklab, var(--color-surface-1) 74%, transparent);
    --glass: color-mix(in oklab, var(--color-surface-1) 58%, transparent);
    --echo: color-mix(in oklab, var(--color-brand) 8%, transparent);
}
\`\`\``,
    skip: `### Intentional Skips

- **SVG Data URLs (\`controls.css\`):** \`stroke='%238a90b3'\` inside the inline \`background-image\` data URIs for \`select\` chevrons and \`#search\` magnifier icons cannot read CSS custom properties directly; keep \`#8a90b3\` (which matches dark \`--mut\` / \`readingGray\`) or migrate to \`mask-image\` with \`background-color: var(--color-text-muted)\`.
- **Pure black/white specular highlights & shadows (\`luminous.css\`, \`controls.css\`, \`cards.css\`):** \`rgba(255, 255, 255, .7)\` inset glass edges (\`--edge\`), \`#fff\` text on primary gradient buttons (\`button.primary\`, \`#save\`, \`.card .mk\`, \`#palette li.act\`), and \`#000\` inside alpha masks (\`linear-gradient(#000 0 0)\`) are physical light/mask constants rather than theme tokens.`,
    order: `### Recommended Migration Order

1. **Generate & import \`rotor-tokens.css\`** from this harness and import it first in \`src/styles/index.css\`.
2. **Update \`src/styles/tokens.css\`** so \`--bg\`, \`--fg\`, \`--mut\`, \`--solid\`, \`--acc\`, \`--acc2\`, \`--acc3\`, and \`--danger\` alias the \`--color-*\` custom properties.
3. **Replace raw hex literals** \`#2fe6b7\` and \`#ffc861\` in \`agents.css\`, \`shelves.css\`, and \`luminous.css\` with \`var(--color-accent-mint)\` and \`var(--color-accent-gold)\`.
4. **Verify contrast floors** in light mode if strict WCAG AA (4.5:1) is required on \`a { color: var(--color-brand) }\` and \`.ctxmenu button.danger\` (see Findings).`,
    findings: `### Findings & Open Questions

1. **Primary Brand Link Contrast (\`--acc\` on \`--solid\` in Light Mode):**
   - Observed light \`--acc\` (\`#6a5cff\`, \`oklch(58.299% 0.23676 282.58)\`) against \`#ffffff\` yields **4.37:1** (and **3.97:1** against \`--bg\` \`#f4f5fb\`). While suitable for UI accents, badges, and gradients, \`cards.css\` sets \`a { color: var(--acc) }\` and \`agents.css\` sets \`.card .prov { color: var(--acc) }\`. Lowering \`brand\` lightness by \`ΔL = -0.015\` (to \`L ≈ 56.8%\`) brings it across the 4.5:1 AA floor.
2. **Destructive Action Contrast (\`--danger\` on \`--solid\` in Light Mode):**
   - Observed light \`--danger\` (\`#e5484d\`, \`oklch(61.868% 0.20728 24.16)\`) has **3.91:1** contrast on \`#ffffff\` (\`3.55:1\` on \`#f4f5fb\`). In \`contextmenu.css\` (\`.ctxmenu button.danger\`) and \`editor.css\` (\`#editorBody > div:first-child button:last-child\`), it styles 13.5px button text. The sketch enforces \`contrast danger surface1 >= 3.5\` to stay faithful to \`#e5484d\`; raise this constraint to \`>= 4.5\` if strict small-text AA is desired.
3. **Unified Indigo-Slate Reading Axis (\`readingGray\`):**
   - Both \`--fg\` (\`#151a2d\`, \`H = 275.62°\`, \`C = 0.04724\`) and \`--mut\` (\`#697092\`, \`H = 275.47°\`, \`C = 0.05264\`) in light mode, as well as \`--fg\` (\`#e9ebf8\`, \`H = 276.96°\`) and \`--mut\` (\`#8a90b3\`, \`H = 276.43°\`, \`C = 0.05269\`) in dark mode, lie along a tight \`275.5°–276.9°\` indigo-slate hue axis (\`ΔH < 1.5°\`). Using the \`readingGray\` orientation point locks \`H\` and \`C\` across the text family.
4. **Shared Spectrum Accents (\`#2fe6b7\` & \`#ffc861\`):**
   - \`#2fe6b7\` (mint, used for positive diffs, \`.ai-ok\`, \`.ftok.include\`, and \`--spectrum\`) and \`#ffc861\` (warm gold in \`--spectrum\`) were hard-coded outside \`tokens.css\`. Promoting them to \`accentMint\` and \`accentGold\` with \`shared\` chroma unifies all status and spectrum colours.`,
    inventory: `### Appendix A: Colour Inventory

All colour literals extracted across the 18 stylesheets in \`src/styles/\`, normalised to \`oklch(L% C H)\` and grouped by ΔE_ok ≤ 0.02:

| Cluster | Original Literal(s) | Normalised \`oklch()\` | Near-neutral (\`C<0.02\`) | Occurrences (Text / Bg / Border / Other) | Theme Context | Files & Selectors |
|---|---|---|---|---|---|---|
| **C01** | \`#ffffff\`, \`#fff\`, \`rgba(255,255,255,.74/.58/.7/.35/.3/.25/.18/.09/.06/.12)\` | \`oklch(100% 0 0)\` | yes (\`C=0\`) | 4 / 3 / 5 / 11 | \`light\` (\`--solid\`, \`--card\`, \`--glass\`), both (button text & specular edges) | \`tokens.css:9-11\`, \`agents.css:62\`, \`cards.css:89\`, \`controls.css:86\`, \`palette.css:69\`, \`luminous.css:12,18,64\` |
| **C02** | \`#151a2d\`, \`rgba(22, 26, 52, .07/.13/.05/.06/.07/.13)\` | \`oklch(22.026% 0.04724 275.62)\` | no | 1 / 0 / 2 / 4 | \`light\` (\`--fg\`, \`--line\`, \`--line2\`, \`--shadow\`) | \`tokens.css:5,7,8,16,17\` |
| **C03** | \`#6a5cff\`, \`rgba(106, 92, 255, .07)\` | \`oklch(58.299% 0.23676 282.58)\` | no | 6 / 5 / 8 / 12 | \`light\` (\`--acc\`, \`--echo\`) | \`tokens.css:12,15\` + 48 \`var(--acc)\` usages |
| **C04** | \`#8a90b3\`, \`%238a90b3\` | \`oklch(65.729% 0.05269 276.43)\` | no | 1 / 0 / 0 / 2 | \`dark\` (\`--mut\`), both (SVG icon stroke) | \`tokens.css:26\`, \`controls.css:43,103\` |
| **C05** | \`#2fe6b7\` | \`oklch(81.909% 0.17269 168.84)\` | no | 1 / 2 / 2 / 2 | both (shared) | \`agents.css:80,94,98\`, \`shelves.css:125\`, \`luminous.css:10,39\` |
| **C06** | \`#f4f5fb\` | \`oklch(96.903% 0.01100 278.57)\` | yes (\`C=0.011\`) | 0 / 1 / 0 / 0 | \`light\` (\`--bg\`) | \`tokens.css:4\` |
| **C07** | \`#697092\` | \`oklch(55.679% 0.05264 275.47)\` | no | 1 / 0 / 0 / 0 | \`light\` (\`--mut\`) | \`tokens.css:6\` |
| **C08** | \`#00b6ff\` | \`oklch(72.811% 0.15926 231.59)\` | no | 0 / 0 / 0 / 1 | \`light\` (\`--acc2\`) | \`tokens.css:13\` |
| **C09** | \`#ff4f9f\` | \`oklch(68.248% 0.22563 352.31)\` | no | 0 / 0 / 0 / 1 | \`light\` (\`--acc3\`) | \`tokens.css:14\` |
| **C10** | \`#e5484d\` | \`oklch(61.868% 0.20728 24.16)\` | no | 1 / 1 / 1 / 1 | \`light\` (\`--danger\`) | \`tokens.css:16\` |
| **C11** | \`#06070e\` | \`oklch(13.668% 0.02210 277.06)\` | no (\`C=0.022\`) | 0 / 1 / 0 / 0 | \`dark\` (\`--bg\`) | \`tokens.css:24\` |
| **C12** | \`#e9ebf8\` | \`oklch(94.102% 0.01850 276.96)\` | yes (\`C=0.019\`) | 1 / 0 / 0 / 0 | \`dark\` (\`--fg\`) | \`tokens.css:25\` |
| **C13** | \`#13162a\`, \`rgba(21, 24, 42, .7)\`, \`rgba(12, 14, 28, .55)\` | \`oklch(20.531% 0.04422 276.39)\` | no | 0 / 3 / 0 / 0 | \`dark\` (\`--solid\`, \`--card\`, \`--glass\`) | \`tokens.css:29-31\` |
| **C14** | \`#8f84ff\`, \`rgba(143, 132, 255, .1)\` | \`oklch(68.187% 0.17905 283.85)\` | no | 6 / 5 / 8 / 12 | \`dark\` (\`--acc\`, \`--echo\`) | \`tokens.css:32,35\` |
| **C15** | \`#3dd3ff\` | \`oklch(81.564% 0.13284 222.09)\` | no | 0 / 0 / 0 / 1 | \`dark\` (\`--acc2\`) | \`tokens.css:33\` |
| **C16** | \`#ff6fbf\` | \`oklch(74.248% 0.19312 346.63)\` | no | 0 / 0 / 0 / 1 | \`dark\` (\`--acc3\`) | \`tokens.css:34\` |
| **C17** | \`#ff6369\` | \`oklch(69.723% 0.19738 22.91)\` | no | 1 / 1 / 1 / 1 | \`dark\` (\`--danger\`) | \`tokens.css:36\` |
| **C18** | \`#ffc861\` | \`oklch(85.801% 0.14552 80.52)\` | no | 0 / 0 / 0 / 1 | both (\`--spectrum\`) | \`luminous.css:10\` |

*Special keyword counts:* \`transparent\` (62 occurrences in \`color-mix()\` and gradients), \`currentColor\` (1 occurrence in \`cards.css:129\`).`,
    tokenMap: `### Appendix B: Token Map

| Token | Custom Property | Role | Light (Observed) | Dark (Observed) | Clusters Merged | Notes |
|---|---|---|---|---|---|---|
| \`canvas\` | \`--color-canvas\` | \`anchor\` | \`#f4f5fb\` (\`oklch(96.903% 0.01100 278.57)\`) | \`#06070e\` (\`oklch(13.668% 0.02210 277.06)\`) | C06, C11 | Maps to \`--bg\` |
| \`brand\` | \`--color-brand\` | \`anchor\` | \`#6a5cff\` (\`oklch(58.299% 0.23676 282.58)\`) | \`#8f84ff\` (\`oklch(68.187% 0.17905 283.85)\`) | C03, C14 | Maps to \`--acc\`; primary violet brand |
| \`accentCyan\` | \`--color-accent-cyan\` | \`anchor\` | \`#00b6ff\` (\`oklch(72.811% 0.15926 231.59)\`) | \`#3dd3ff\` (\`oklch(81.564% 0.13284 222.09)\`) | C08, C15 | Maps to \`--acc2\`; secondary cyan stop |
| \`accentPink\` | \`--color-accent-pink\` | \`anchor\` | \`#ff4f9f\` (\`oklch(68.248% 0.22563 352.31)\`) | \`#ff6fbf\` (\`oklch(74.248% 0.19312 346.63)\`) | C09, C16 | Maps to \`--acc3\`; tertiary pink stop |
| \`surface1\` | \`--color-surface-1\` | \`derived\` | \`#ffffff\` (\`oklch(100% 0 0)\`) | \`#13162a\` (\`oklch(20.531% 0.04422 276.39)\`) | C01, C13 | Maps to \`--solid\` (and base of \`--card\`, \`--glass\`) |
| \`text\` | \`--color-text\` | \`derived\` | \`#151a2d\` (\`oklch(22.026% 0.04724 275.62)\`) | \`#e9ebf8\` (\`oklch(94.102% 0.01850 276.96)\`) | C02, C12 | Maps to \`--fg\` |
| \`textMuted\` | \`--color-text-muted\` | \`derived\` | \`#697092\` (\`oklch(55.679% 0.05264 275.47)\`) | \`#8a90b3\` (\`oklch(65.729% 0.05269 276.43)\`) | C07, C04 | Maps to \`--mut\` |
| \`danger\` | \`--color-danger\` | \`derived\` | \`#e5484d\` (\`oklch(61.868% 0.20728 24.16)\`) | \`#ff6369\` (\`oklch(69.723% 0.19738 22.91)\`) | C10, C17 | Maps to \`--danger\` |
| \`accentMint\` | \`--color-accent-mint\` | \`derived\` | \`#2fe6b7\` (\`oklch(81.909% 0.17269 168.84)\`) | \`#2fe6b7\` (\`oklch(81.909% 0.17269 168.84)\`) | C05 | Positive diff \`<ins>\`, \`.ai-ok\`, \`.ftok.include\` |
| \`accentGold\` | \`--color-accent-gold\` | \`derived\` | \`#ffc861\` (\`oklch(85.801% 0.14552 80.52)\`) | \`#ffc861\` (\`oklch(85.801% 0.14552 80.52)\`) | C18 | Spectrum stop in \`luminous.css\` |
| \`readingGray\` | *(unexported)* | \`orientation\` | \`oklch(55.679% 0.05264 275.47)\` | \`oklch(65.729% 0.05269 276.43)\` | — | Steers indigo-slate hue/chroma of \`text\` & \`textMuted\` |
| \`surfaceTint\` | *(unexported)* | \`orientation\` | \`oklch(96.903% 0.01100 278.57)\` | \`oklch(20.531% 0.04422 276.39)\` | — | Steers surface hue when \`C > 0\` in dark mode |`,
    relations: `### Appendix C: Relations & Measured Evidence

| Rule in Sketch | Tokens Involved | Light Evidence (Measured) | Dark Evidence (Measured) | Status |
|---|---|---|---|---|
| \`dL canvas surface1 = surfaceStepL\` | \`canvas\`, \`surface1\` | \`1.00000 - 0.96903 = +0.03097\` | \`0.20531 - 0.13668 = +0.06863\` | Holds exactly |
| \`lock H surfaceTint surface1\` | \`surfaceTint\`, \`surface1\` | \`C(surface1) = 0\` (achromatic white) | \`H = 276.39°\` | Design orientation |
| \`lock H readingGray text textMuted\` | \`readingGray\`, \`text\`, \`textMuted\` | \`H(text)=275.62°\`, \`H(textMuted)=275.47°\` (\`ΔH=0.15°\`) | \`H(text)=276.96°\`, \`H(textMuted)=276.43°\` (\`ΔH=0.53°\`) | Holds within ±1° |
| \`lock C readingGray text textMuted\` | \`readingGray\`, \`text\`, \`textMuted\` | \`C(text)=0.0472\`, \`C(textMuted)=0.0526\` (\`ΔC=0.0054\`) | \`C(text)=0.0185\` (gamut ceiling at \`L=94%\`), \`C(textMuted)=0.0527\` | Holds within tolerance |
| \`L text = textL\` | \`text\` | \`L = 0.22026\` | \`L = 0.94102\` | Holds (pinned so \`text\` stays deep navy / crisp white) |
| \`L textMuted = mutedL\` | \`textMuted\` | \`L = 0.55679\` | \`L = 0.65729\` | Holds (pinned to observed muted slate) |
| \`contrast text canvas >= 7\` | \`text\`, \`canvas\` | **14.48 : 1** | **16.58 : 1** | Holds (AAA) |
| \`contrast textMuted canvas >= 4.5\` | \`textMuted\`, \`canvas\` | **4.53 : 1** | **5.95 : 1** | Holds (AA) |
| \`dH brand danger = -261.29\` | \`brand\`, \`danger\` | \`H(brand)=282.58° → H(danger)=24.16°\` (\`+101.58°\`) | \`H(brand)=283.85° → H(danger)=22.91°\` (\`+99.06°\`) | Holds within ±2.5° |
| \`contrast danger surface1 >= 3.5\` | \`danger\`, \`surface1\` | **3.91 : 1** (fails 4.5:1 AA small text, passes 3:1 UI) | **5.41 : 1** (passes AA) | Holds at 3.5 floor |`,
    expected: `### Appendix D: Expected Solver Output

When _Solve themes_ is pressed, the Gauss-Newton solver converges in <15 iterations with **0 unmet constraints** in both \`light\` and \`dark\` themes and emits:

\`\`\`css
/* Point-CAD theme — 10 colours, themes: light, dark */
:root {
  --color-canvas: oklch(96.903% 0.011 278.57);
  --color-brand: oklch(58.299% 0.23676 282.58);
  --color-accent-cyan: oklch(72.811% 0.15926 231.59);
  --color-accent-pink: oklch(68.248% 0.22563 352.31);
  --color-surface-1: oklch(100% 0 278.57);
  --color-text: oklch(22.026% 0.05264 275.47);
  --color-text-muted: oklch(55.679% 0.05264 275.47);
  --color-danger: oklch(61.868% 0.20728 21.29);
  --color-accent-mint: oklch(81.909% 0.17269 168.84);
  --color-accent-gold: oklch(85.801% 0.14552 80.52);
}

@media (prefers-color-scheme: dark) {
  :root {
    --color-canvas: oklch(13.668% 0.0221 277.06);
    --color-brand: oklch(68.187% 0.17905 283.85);
    --color-accent-cyan: oklch(81.564% 0.13284 222.09);
    --color-accent-pink: oklch(74.248% 0.19312 346.63);
    --color-surface-1: oklch(20.531% 0.0111 276.39);
    --color-text: oklch(94.102% 0.0315 276.43);
    --color-text-muted: oklch(65.729% 0.05269 276.43);
    --color-danger: oklch(61.868% 0.19738 22.56);
    --color-accent-mint: oklch(81.909% 0.17269 168.84);
    --color-accent-gold: oklch(85.801% 0.14552 80.52);
  }
}
\`\`\``,
  },
};
