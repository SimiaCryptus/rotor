// Pure, DOM-free external element catalog, validation, and HTML renderer for Rotor cards.
// Mirrors Markdown2's media-type handler model and opaque-origin sandbox frame protocol
// (https://md2.cognotik.com/sandbox/<kind>.html).

export const DEFAULT_SANDBOX_BASE = 'https://md2.cognotik.com/sandbox/';
export const MAX_ELEMENT_SOURCE_BYTES = 4 * 1024 * 1024; // 4 MB
export const MAX_IMAGE_FILE_BYTES = 4 * 1024 * 1024;

const GCHART_ORIGIN = 'https://www.gstatic.com';
const MAP_ORIGIN = 'https://tiles.openfreemap.org';
const WEBR_ORIGIN = 'https://webr.r-wasm.org';

const IMAGE_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'image/avif',
  'image/svg+xml',
]);

const GRAPHVIZ_ENGINES = new Set([
  'dot',
  'neato',
  'fdp',
  'sfdp',
  'circo',
  'twopi',
  'osage',
  'patchwork',
]);

const BASEMAPS = new Set(['liberty', 'bright', 'positron']);
const TARTLET_SEED = /^[\w.-]{1,64}$/;

const CODE_TYPES = {
  'text/javascript': 'javascript',
  'text/css': 'css',
  'application/sql': 'sql',
  'application/xml': 'xml',
  'text/x-python': 'python',
  'application/x-sh': 'shell',
};

export const ELEMENT_CATALOG = [
  {
    id: 'image',
    label: 'Image',
    icon: '🖼️',
    category: 'Media',
    type: 'image/png',
    encoding: 'base64',
    defaultTitle: 'Image',
    template: '',
    isImage: true,
    hint: 'PNG, JPEG, GIF, WebP, AVIF, or SVG (upload file or HTTPS URL)',
  },
  {
    id: 'tartlet',
    label: 'Tartlet Music',
    icon: '🎵',
    category: 'Interactive',
    type: 'text/vnd.tartlet',
    encoding: 'utf-8',
    defaultTitle: 'Tartlet sketch',
    sandbox: 'tartlet',
    template: '$: s("bd*4, [~ cp]*2, hh*8").gain(0.75)',
    hint: 'Live playable Tartlet pattern',
  },
  {
    id: 'plotly',
    label: 'Plotly Plot',
    icon: '📈',
    category: 'Charts',
    type: 'application/vnd.plotly.v1+json',
    encoding: 'utf-8',
    defaultTitle: 'Plotly chart',
    sandbox: 'plotly',
    template: JSON.stringify(
      {
        data: [{ x: ['Q1', 'Q2', 'Q3', 'Q4'], y: [12, 19, 15, 27], type: 'bar' }],
        layout: { margin: { t: 24, r: 16, b: 36, l: 36 }, height: 220 },
      },
      null,
      2
    ),
    hint: 'Interactive Plotly JSON figure',
  },
  {
    id: 'vega',
    label: 'Vega-Lite Chart',
    icon: '📊',
    category: 'Charts',
    type: 'application/vnd.vegalite.v5+json',
    encoding: 'utf-8',
    defaultTitle: 'Vega-Lite chart',
    sandbox: 'vega',
    template: JSON.stringify(
      {
        $schema: 'https://vega.github.io/schema/vega-lite/v5.json',
        data: {
          values: [
            { group: 'A', value: 28 },
            { group: 'B', value: 55 },
            { group: 'C', value: 43 },
          ],
        },
        mark: 'bar',
        encoding: {
          x: { field: 'group', type: 'nominal' },
          y: { field: 'value', type: 'quantitative' },
        },
      },
      null,
      2
    ),
    hint: 'Declarative Vega-Lite v5 visualization',
  },
  {
    id: 'mermaid',
    label: 'Mermaid Diagram',
    icon: '🔀',
    category: 'Diagrams',
    type: 'text/vnd.mermaid',
    encoding: 'utf-8',
    defaultTitle: 'Mermaid diagram',
    sandbox: 'mermaid',
    template:
      'flowchart LR\n  Cube[Rotor Cube] --> Proj[Projection]\n  Proj --> View[Writable View]',
    hint: 'Flowchart, sequence, state, or ER diagram',
  },
  {
    id: 'graphviz',
    label: 'Graphviz Graph',
    icon: '🕸️',
    category: 'Diagrams',
    type: 'text/vnd.graphviz',
    encoding: 'utf-8',
    defaultTitle: 'Graphviz graph',
    sandbox: 'graphviz',
    template: 'digraph G {\n  rankdir=LR;\n  Note -> Dimension -> View;\n}',
    hint: 'DOT directed/undirected graph',
  },
  {
    id: 'math',
    label: 'Math (TeX)',
    icon: '∑',
    category: 'Math & Data',
    type: 'application/x-tex',
    encoding: 'utf-8',
    defaultTitle: 'Equation',
    sandbox: 'math',
    template:
      'E = mc^2 \\quad\\text{and}\\quad \\int_0^\\infty e^{-x^2}\\,dx = \\frac{\\sqrt{\\pi}}{2}',
    hint: 'LaTeX math rendered with MathJax',
  },
  {
    id: 'datacalc',
    label: 'DataCalculator',
    icon: '🧮',
    category: 'Interactive',
    type: 'text/vnd.datacalc',
    encoding: 'utf-8',
    defaultTitle: 'Calculator',
    sandbox: 'datacalc',
    template:
      'input seats: integer = 10 { min: 1 }\ninput price: money(USD) = 29 { min: 0 }\nmrr = seats * price\nview form(seats, price) -> mrr',
    hint: 'Interactive reactive formula sheet',
  },
  {
    id: 'map',
    label: 'GeoJSON Map',
    icon: '🗺️',
    category: 'Spatial',
    type: 'application/geo+json',
    encoding: 'utf-8',
    defaultTitle: 'GeoJSON map',
    sandbox: 'map',
    remoteOrigin: MAP_ORIGIN,
    remoteLabel: 'OpenFreeMap (tiles.openfreemap.org)',
    template: JSON.stringify(
      {
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            properties: { name: 'Greenwich Observatory' },
            geometry: { type: 'Point', coordinates: [-0.0005, 51.4769] },
          },
        ],
      },
      null,
      2
    ),
    hint: 'Interactive map from GeoJSON features',
  },
  {
    id: 'x3d',
    label: 'X3D 3D Scene',
    icon: '🧊',
    category: 'Spatial',
    type: 'model/x3d+xml',
    encoding: 'utf-8',
    defaultTitle: '3D scene',
    sandbox: 'x3d',
    template:
      '<X3D><Scene><Shape><Appearance><Material diffuseColor="0.4 0.35 0.95"/></Appearance><Box/></Shape></Scene></X3D>',
    hint: 'Interactive 3D X3D XML scene',
  },
  {
    id: 'csv',
    label: 'CSV Table',
    icon: '📋',
    category: 'Math & Data',
    type: 'text/csv',
    encoding: 'utf-8',
    defaultTitle: 'Data table',
    template: 'Metric,Q1,Q2\nUsers,120,185\nRetention,88%,92%',
    hint: 'Escaped data table (offline, zero network)',
  },
  {
    id: 'web',
    label: 'Web Embed',
    icon: '🌐',
    category: 'Media',
    type: 'text/uri-list',
    encoding: 'utf-8',
    defaultTitle: 'Embedded page',
    template:
      'https://www.openstreetmap.org/export/embed.html?bbox=-0.0106%2C51.4747%2C0.0057%2C51.4813&layer=mapnik',
    hint: 'HTTPS page in a sandboxed iframe (click-to-load)',
  },
];

export function escapeHtml(s) {
  return String(s ?? '').replace(
    /[&<>"']/g,
    (c) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[c]
  );
}

function toBase64Utf8(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin);
}

export function typeEssence(raw) {
  return String(raw || '')
    .split(';')[0]
    .trim()
    .toLowerCase();
}

export function isImageType(type) {
  return IMAGE_TYPES.has(typeEssence(type));
}

export function elementCatalogEntry(kindOrType) {
  const q = String(kindOrType || '')
    .trim()
    .toLowerCase();
  if (!q) return null;
  if (IMAGE_TYPES.has(q)) return ELEMENT_CATALOG.find((e) => e.id === 'image') || null;
  return (
    ELEMENT_CATALOG.find((e) => e.id === q || typeEssence(e.type) === q) ||
    (q in CODE_TYPES
      ? { id: 'code', label: `Code (${CODE_TYPES[q]})`, icon: '💻', type: q, sandbox: 'code' }
      : q === 'application/vnd.google.charts+json'
        ? {
            id: 'gchart',
            label: 'Google Chart',
            icon: '📊',
            type: q,
            sandbox: 'gchart',
            remoteOrigin: GCHART_ORIGIN,
            remoteLabel: 'Google Charts (www.gstatic.com)',
          }
        : q === 'text/vnd.rts' || q === 'text/vnd.observatory.r'
          ? {
              id: 'rts',
              label: 'R Component',
              icon: '📐',
              type: q,
              sandbox: 'rts',
              remoteOrigin: WEBR_ORIGIN,
              remoteLabel: 'WebR runtime (webr.r-wasm.org)',
            }
          : null)
  );
}

export function createElementFromKind(kindId, overrides = {}) {
  const entry = elementCatalogEntry(kindId);
  if (!entry) throw new Error(`Unknown external element kind: ${kindId}`);
  return {
    type: overrides.type || entry.type,
    title: overrides.title ?? entry.defaultTitle ?? entry.label,
    source: overrides.source ?? entry.template ?? '',
    encoding: overrides.encoding || entry.encoding || 'utf-8',
    ...(overrides.params ? { params: overrides.params } : {}),
  };
}

/** Validate an `item.element` object (throws on structural errors). */
export function validateElement(el) {
  if (!el || typeof el !== 'object' || Array.isArray(el)) {
    throw new Error('item.element must be an object');
  }
  const type = typeEssence(el.type);
  if (!type || !type.includes('/')) {
    throw new Error('item.element.type must be a valid media type');
  }
  const enc = el.encoding || 'utf-8';
  if (!['utf-8', 'base64', 'uri'].includes(enc)) {
    throw new Error(`unsupported element encoding: ${enc}`);
  }
  if (typeof el.source !== 'string') {
    throw new Error('item.element.source must be a string');
  }
  if (el.source.length > MAX_ELEMENT_SOURCE_BYTES) {
    throw new Error('item.element.source exceeds maximum size');
  }
}

/** Return `{ origin, label }` if rendering this element requires contacting a remote origin. */
export function elementRemoteNeed(el) {
  if (!el || typeof el !== 'object') return null;
  const type = typeEssence(el.type);
  const enc = el.encoding || 'utf-8';

  if (isImageType(type) && enc === 'uri') {
    try {
      const u = new URL((el.source || '').trim());
      if (u.protocol === 'https:') return { origin: u.origin, label: `Image from ${u.host}` };
    } catch {
      return null;
    }
    return null;
  }

  if (type === 'text/uri-list') {
    const line = String(el.source || '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .find((l) => l && !l.startsWith('#'));
    if (!line) return null;
    try {
      const u = new URL(line);
      if (u.protocol === 'https:' && !u.username && !u.password) {
        return { origin: u.origin, label: `Embedded page (${u.host})` };
      }
    } catch {
      return null;
    }
    return null;
  }

  if (type === 'application/vnd.google.charts+json') {
    return { origin: GCHART_ORIGIN, label: 'Google Charts (www.gstatic.com)' };
  }
  if (type === 'application/geo+json') {
    return { origin: MAP_ORIGIN, label: 'OpenFreeMap (tiles.openfreemap.org)' };
  }
  if (type === 'text/vnd.rts' || type === 'text/vnd.observatory.r') {
    return { origin: WEBR_ORIGIN, label: 'WebR runtime (webr.r-wasm.org)' };
  }
  return null;
}

function parseCsvRows(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  const src = String(text || '').replace(/\r\n?/g, '\n');
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"' && src[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

function sandboxFrameHtml(base, kind, source, title, lang) {
  const normBase = base.endsWith('/') ? base : `${base}/`;
  const srcUrl = `${normBase}${kind}.html`;
  const payload = toBase64Utf8(source);
  const langAttr = lang === undefined ? '' : ` data-m2-lang="${escapeHtml(lang)}"`;
  return `<iframe class="m2-frame" data-m2-frame="${escapeHtml(kind)}" sandbox="allow-scripts" referrerpolicy="no-referrer" src="${escapeHtml(srcUrl)}" title="${escapeHtml(title)}" data-m2-payload="${payload}"${langAttr}></iframe>`;
}

function renderConsentPlaceholder(origin, label, summaryHtml = '') {
  return `<div class="el-consent"><p class="el-consent-note">${escapeHtml(label)} is blocked until approved.</p><button type="button" class="el-load-btn" data-el-origin="${escapeHtml(origin)}">Load from ${escapeHtml(new URL(origin).host)}…</button>${summaryHtml}</div>`;
}

/**
 * Render an `item.element` into safe, escaped HTML.
 *
 * Options:
 * - `sandboxBase`: base URL for Markdown2 sandbox frames (default `https://md2.cognotik.com/sandbox/`)
 * - `remoteAllowed`: `(origin: string) => boolean` (default `() => false`, fail-closed)
 * - `compact`: boolean (true inside grid cards, false in details editor)
 */
export function renderElementHtml(el, options = {}) {
  if (!el || typeof el !== 'object') return '';
  const type = typeEssence(el.type);
  const enc = el.encoding || 'utf-8';
  const source = String(el.source ?? '');
  const title = el.title || elementCatalogEntry(type)?.label || type;
  const params = el.params || {};
  const base = options.sandboxBase || DEFAULT_SANDBOX_BASE;
  const remoteAllowed =
    typeof options.remoteAllowed === 'function' ? options.remoteAllowed : () => false;

  // 1. Images (rendered strictly via <img> so SVG scripts never execute)
  if (isImageType(type)) {
    if (!source.trim()) {
      return '<div class="el-empty">No image attached yet. Open details to upload an image or enter an HTTPS URL.</div>';
    }
    if (enc === 'uri') {
      let u;
      try {
        u = new URL(source.trim());
      } catch {
        return '<div class="el-error">Invalid image URL.</div>';
      }
      if (u.protocol !== 'https:') {
        return '<div class="el-error">Only HTTPS image URLs are supported.</div>';
      }
      if (!remoteAllowed(u.origin)) {
        return renderConsentPlaceholder(u.origin, `Image (${u.host})`);
      }
      return `<div class="el-image-wrap"><img class="el-image" alt="${escapeHtml(title)}" src="${escapeHtml(u.href)}" loading="lazy" referrerpolicy="no-referrer"></div>`;
    }
    const cleanB64 = source.replace(/\s+/g, '');
    return `<div class="el-image-wrap"><img class="el-image" alt="${escapeHtml(title)}" src="data:${escapeHtml(type)};base64,${escapeHtml(cleanB64)}"></div>`;
  }

  // 2. CSV tables (offline, zero network)
  if (type === 'text/csv') {
    const rows = parseCsvRows(source);
    if (!rows.length) return '<div class="el-empty">Empty CSV table.</div>';
    const [head, ...body] = rows;
    const tr = (r, tag) => `<tr>${r.map((c) => `<${tag}>${escapeHtml(c)}</${tag}>`).join('')}</tr>`;
    return `<div class="el-table-wrap"><table class="el-table"><thead>${tr(head, 'th')}</thead><tbody>${body
      .slice(0, 50)
      .map((r) => tr(r, 'td'))
      .join('')}</tbody></table></div>`;
  }

  // 3. JSON / plain text
  if (type === 'application/json') {
    try {
      const pretty = JSON.stringify(JSON.parse(source), null, 2);
      return `<pre class="el-pre"><code>${escapeHtml(pretty)}</code></pre>`;
    } catch (e) {
      return `<div class="el-error">Invalid JSON: ${escapeHtml(e.message)}</div>`;
    }
  }
  if (type === 'text/plain' || type === 'application/yaml') {
    return `<pre class="el-pre"><code>${escapeHtml(source)}</code></pre>`;
  }

  // 4. Embedded web page (text/uri-list) — fail-closed click-to-load
  if (type === 'text/uri-list') {
    const line = source
      .split(/\r?\n/)
      .map((l) => l.trim())
      .find((l) => l && !l.startsWith('#'));
    if (!line) return '<div class="el-empty">Enter an HTTPS URL to embed.</div>';
    let u;
    try {
      u = new URL(line);
    } catch {
      return '<div class="el-error">Invalid URL in web embed.</div>';
    }
    if (u.protocol !== 'https:' || u.username || u.password) {
      return '<div class="el-error">Only credential-free HTTPS URLs can be embedded.</div>';
    }
    if (!remoteAllowed(u.origin)) {
      return renderConsentPlaceholder(
        u.origin,
        `Embedded page (${u.host})`,
        `<div class="el-url-preview">${escapeHtml(u.href)}</div>`
      );
    }
    return `<div class="el-web-wrap"><iframe class="el-web-frame" sandbox="allow-scripts allow-same-origin allow-popups allow-presentation" referrerpolicy="no-referrer" src="${escapeHtml(u.href)}" title="${escapeHtml(title)}"></iframe></div>`;
  }

  // 5. Sandboxed Markdown2 viewers (Tartlet, Plotly, Vega-Lite, Mermaid, Graphviz, Math, DataCalculator, Map, X3D, Code, GChart, RTS)
  if (type === 'text/vnd.tartlet') {
    const seed =
      typeof params.seed === 'string' && TARTLET_SEED.test(params.seed) ? params.seed : undefined;
    return `<div class="m2-frame-host m2-tartlet"><pre class="m2-frame-fallback"><code>${escapeHtml(source)}</code></pre>${sandboxFrameHtml(base, 'tartlet', source, title, seed)}</div>`;
  }

  if (type === 'application/vnd.plotly.v1+json') {
    try {
      const parsed = JSON.parse(source);
      if (
        !parsed ||
        typeof parsed !== 'object' ||
        Array.isArray(parsed) ||
        !Array.isArray(parsed.data)
      ) {
        throw new Error('a Plotly figure must be a JSON object with a "data" array');
      }
      const pretty = JSON.stringify(parsed, null, 2);
      const shown = pretty.length > 2000 ? `${pretty.slice(0, 2000)}\n…` : pretty;
      return `<div class="m2-frame-host m2-chart m2-plotly"><pre class="m2-frame-fallback"><code>${escapeHtml(shown)}</code></pre>${sandboxFrameHtml(base, 'plotly', JSON.stringify(parsed), title)}</div>`;
    } catch (e) {
      return `<div class="el-error">Invalid Plotly spec: ${escapeHtml(e.message)}</div>`;
    }
  }

  if (type === 'application/vnd.vegalite.v5+json') {
    try {
      const parsed = JSON.parse(source);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('a Vega-Lite spec must be a JSON object');
      }
      const pretty = JSON.stringify(parsed, null, 2);
      const shown = pretty.length > 2000 ? `${pretty.slice(0, 2000)}\n…` : pretty;
      return `<div class="m2-frame-host m2-chart m2-vega"><pre class="m2-frame-fallback"><code>${escapeHtml(shown)}</code></pre>${sandboxFrameHtml(base, 'vega', JSON.stringify(parsed), title)}</div>`;
    } catch (e) {
      return `<div class="el-error">Invalid Vega-Lite spec: ${escapeHtml(e.message)}</div>`;
    }
  }

  if (type === 'text/vnd.mermaid') {
    return `<div class="m2-frame-host m2-diagram"><pre class="m2-frame-fallback"><code>${escapeHtml(source)}</code></pre>${sandboxFrameHtml(base, 'mermaid', source, title)}</div>`;
  }

  if (type === 'text/vnd.graphviz') {
    const engine =
      typeof params.layout === 'string' && GRAPHVIZ_ENGINES.has(params.layout)
        ? params.layout
        : 'dot';
    return `<div class="m2-frame-host m2-diagram"><pre class="m2-frame-fallback"><code>${escapeHtml(source)}</code></pre>${sandboxFrameHtml(base, 'graphviz', source, title, engine)}</div>`;
  }

  if (type === 'application/x-tex' || type === 'application/mathml+xml') {
    const kind = type === 'application/mathml+xml' ? 'mathml' : 'tex';
    return `<div class="m2-frame-host m2-math"><pre class="m2-frame-fallback"><code>${escapeHtml(source)}</code></pre>${sandboxFrameHtml(base, 'math', source, title, kind)}</div>`;
  }

  if (type === 'text/vnd.datacalc' || type === 'application/vnd.datacalc+json') {
    const isJson = type === 'application/vnd.datacalc+json';
    if (isJson) {
      try {
        const parsed = JSON.parse(source);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          throw new Error('DataCalculator JSON must be an object');
        }
      } catch (e) {
        return `<div class="el-error">Invalid DataCalculator JSON: ${escapeHtml(e.message)}</div>`;
      }
    }
    return `<div class="m2-frame-host m2-calc"><pre class="m2-frame-fallback"><code>${escapeHtml(source)}</code></pre>${sandboxFrameHtml(base, 'datacalc', source, title, isJson ? 'json' : 'text')}</div>`;
  }

  if (type === 'application/geo+json') {
    let parsed;
    try {
      parsed = JSON.parse(source);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('GeoJSON must be an object');
      }
    } catch (e) {
      return `<div class="el-error">Invalid GeoJSON: ${escapeHtml(e.message)}</div>`;
    }
    if (!remoteAllowed(MAP_ORIGIN)) {
      const count = Array.isArray(parsed.features) ? parsed.features.length : 1;
      return renderConsentPlaceholder(
        MAP_ORIGIN,
        'OpenFreeMap tiles (tiles.openfreemap.org)',
        `<div class="el-url-preview">${count} GeoJSON feature${count === 1 ? '' : 's'}</div>`
      );
    }
    const basemap =
      typeof params.basemap === 'string' && BASEMAPS.has(params.basemap)
        ? params.basemap
        : 'liberty';
    return `<div class="m2-frame-host m2-geo"><pre class="m2-frame-fallback"><code>${escapeHtml(source.slice(0, 1200))}</code></pre>${sandboxFrameHtml(base, 'map', JSON.stringify(parsed), title, basemap)}</div>`;
  }

  if (type === 'model/x3d+xml' || type === 'model/x3d-vrml' || type === 'model/vrml') {
    const lang = type === 'model/x3d+xml' ? 'xml' : 'vrml';
    return `<div class="m2-frame-host m2-x3d"><pre class="m2-frame-fallback"><code>${escapeHtml(source)}</code></pre>${sandboxFrameHtml(base, 'x3d', source, title, lang)}</div>`;
  }

  if (type in CODE_TYPES) {
    const lang = CODE_TYPES[type];
    return `<div class="m2-frame-host m2-code"><pre class="m2-frame-fallback"><code>${escapeHtml(source)}</code></pre>${sandboxFrameHtml(base, 'code', source, `${lang} code`, lang)}</div>`;
  }

  return `<pre class="el-pre"><code>${escapeHtml(source)}</code></pre>`;
}

/** Short human-readable summary label for list mode / panel titles. */
export function elementSummary(el) {
  if (!el || typeof el !== 'object') return '';
  const entry = elementCatalogEntry(el.type);
  const icon = entry?.icon || '📎';
  const label = el.title || entry?.label || typeEssence(el.type);
  return `${icon} ${label}`;
}
