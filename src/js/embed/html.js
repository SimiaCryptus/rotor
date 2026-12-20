// Pure, DOM-free Rotor source parser and static HTML renderer.
// Safe for innerHTML, SSR, and headless Node usage: raw HTML is never passed through.
import { clone } from '../util.js';
import { dimOf, valLabel, coordsOf, migrate, starterDoc } from '../model/doc.js';
import { project } from '../model/project.js';
import { renderMarkdown } from '../model/markdown.js';
import { elementCatalogEntry, elementSummary, renderElementHtml } from '../model/elements.js';
import { LOCKED } from '../cipher.js';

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

/**
 * Parse a Rotor notebook from:
 * - an existing `rotor/1` document object (cloned & validated)
 * - a JSON string (`.rotor` / `.json`)
 * - a self-contained `.rotor.html` string containing `<script type="application/json" id="rotor-data">...</script>`
 * - null / undefined / empty string -> throws unless `{ fallbackStarter: true }` is passed.
 */
export function parseRotorSource(input, { fallbackStarter = false } = {}) {
  if (input == null || (typeof input === 'string' && !input.trim())) {
    if (fallbackStarter) return starterDoc();
    throw new Error('Empty Rotor document source');
  }
  if (typeof input === 'object') {
    return migrate(clone(input));
  }
  if (typeof input !== 'string') {
    throw new Error('Rotor source must be a JSON string, .rotor.html string, or document object');
  }
  const trimmed = input.trim();
  if (trimmed.startsWith('<')) {
    const m = trimmed.match(/<script[^>]*\bid=["']rotor-data["'][^>]*>([\s\S]*?)<\/script>/i);
    if (!m || !m[1].trim()) {
      throw new Error('HTML source has no embedded rotor-data notebook');
    }
    return migrate(JSON.parse(m[1]));
  }
  return migrate(JSON.parse(trimmed));
}

/** Resolve a view from `doc` by ID, case-insensitive name, or fallback to `doc.activeView`. */
export function resolveView(doc, viewRef) {
  if (viewRef) {
    const byId = doc.views.find((v) => v.id === viewRef);
    if (byId) return byId;
    const lower = String(viewRef).toLowerCase();
    const byName = doc.views.find((v) => (v.name || '').toLowerCase() === lower);
    if (byName) return byName;
  }
  return doc.views.find((v) => v.id === doc.activeView) || doc.views[0];
}

function renderCardHtml(doc, view, item, primary, cellMode, plaintexts) {
  const isEnc = Boolean(item.enc);
  const decrypted = isEnc && plaintexts ? plaintexts.get(item.id) : undefined;
  const locked = isEnc && decrypted === undefined;
  const text = isEnc ? (decrypted ?? LOCKED) : item.content || '';
  const classes = ['rv-card'];
  if (!primary) classes.push('rv-echo');
  if (locked) classes.push('rv-locked');

  let body;
  if (cellMode === 'list') {
    if (item.element && !locked) {
      const firstCap = text
        .split('\n')
        .find((l) => l.trim())
        ?.replace(/^#+\s*/, '');
      const line = firstCap
        ? `${elementSummary(item.element)} — ${firstCap}`
        : elementSummary(item.element);
      body = `<span class="rv-card-line">${escapeHtml(line)}</span>`;
    } else {
      const firstLine =
        text
          .split('\n')
          .find((l) => l.trim())
          ?.replace(/^#+\s*/, '') || '(empty)';
      body = `<span class="rv-card-line">${escapeHtml(firstLine)}</span>`;
    }
  } else if (item.element && !locked) {
    const entry = elementCatalogEntry(item.element.type);
    const title = item.element.title || entry?.label || item.element.type;
    const elHtml = renderElementHtml(item.element, { compact: true });
    const capHtml = text.trim() ? `<div class="rv-card-md">${renderMarkdown(text)}</div>` : '';
    body = `<div class="rv-el-head"><span>${escapeHtml(entry?.icon || '📎')}</span> <strong>${escapeHtml(title)}</strong></div><div class="rv-el-body">${elHtml}</div>${capHtml}`;
  } else {
    body = `<div class="rv-card-md">${renderMarkdown(text || '*(empty)*')}</div>`;
  }

  const badges = [];
  if (isEnc && !locked) {
    badges.push(
      '<span class="rv-badge rv-badge-unlocked" title="Encrypted · decrypted for this session" aria-label="Decrypted">🔓</span>'
    );
  }
  if (!primary) {
    const where =
      [...view.rows, ...view.cols]
        .filter((d) => coordsOf(doc, item, d).length > 1)
        .map(
          (d) =>
            `${dimOf(doc, d)?.name || d}: ${coordsOf(doc, item, d)
              .map((x) => valLabel(doc, d, x))
              .join(', ')}`
        )
        .join('; ') || 'several places';
    const title = `Echo — also in ${where}`;
    badges.push(
      `<span class="rv-badge rv-badge-echo" title="${escapeHtml(title)}" aria-label="${escapeHtml(title)}">↺</span>`
    );
  }
  if (item.provenance && !item.provenance.edited) {
    const title = `drafted by ${item.provenance.agent || 'agent'}`;
    badges.push(
      `<span class="rv-badge rv-badge-prov" title="${escapeHtml(title)}" aria-label="${escapeHtml(title)}">✦</span>`
    );
  }

  return `<article class="${classes.join(' ')}" data-id="${escapeHtml(item.id)}"${locked ? ' data-locked="true"' : ''}>${body}${badges.length ? `<div class="rv-badges">${badges.join('')}</div>` : ''}</article>`;
}

/**
 * Render a `rotor/1` document (or JSON / `.rotor.html` string) into safe, escaped HTML.
 * Synchronous and DOM-free — suitable for SSR or `container.innerHTML = renderToHtml(doc)`.
 */
export function renderToHtml(docOrSource, options = {}) {
  const doc = parseRotorSource(docOrSource, { fallbackStarter: Boolean(options.fallbackStarter) });
  const baseView = resolveView(doc, options.view);
  const view = {
    ...baseView,
    rows: options.rows ?? baseView.rows ?? [],
    cols: options.cols ?? baseView.cols ?? [],
    pages: options.pages ?? baseView.pages ?? {},
    excludes: options.excludes ?? baseView.excludes ?? {},
    options: {
      ...(baseView.options || {}),
      ...(options.cellMode ? { cellMode: options.cellMode } : {}),
    },
  };
  const cellMode = view.options.cellMode || 'stack';
  const search = options.search || '';
  const plaintexts = options.plaintexts instanceof Map ? options.plaintexts : null;
  const proj = project(doc, view, search);

  let maxCount = 0;
  if (cellMode === 'count') {
    for (const r of proj.rowKeys) {
      for (const c of proj.colKeys) {
        const n = proj.cell(r, c).length;
        if (n > maxCount) maxCount = n;
      }
    }
  }

  const colDims = view.cols.map((d) => dimOf(doc, d)?.name || d);
  const rowDims = view.rows.map((d) => dimOf(doc, d)?.name || d);
  const cornerLabel =
    rowDims.length || colDims.length
      ? `${rowDims.join(' / ') || 'All'}${colDims.length ? ' × ' + colDims.join(' / ') : ''}`
      : 'Notes';

  const thead = [
    '<thead><tr>',
    `<th class="rv-corner" scope="col">${escapeHtml(cornerLabel)}</th>`,
    ...proj.colKeys.map((c) => {
      const label =
        c.length === 0 ? 'Notes' : c.map((vid, i) => valLabel(doc, view.cols[i], vid)).join(' / ');
      const count = proj.colCount(c);
      return `<th class="rv-col-head" scope="col"><span class="rv-head-label">${escapeHtml(label)}</span><span class="rv-count">${count}</span></th>`;
    }),
    '</tr></thead>',
  ].join('');

  const tbodyRows = proj.rowKeys.map((r) => {
    const rowLabel =
      r.length === 0 ? 'All' : r.map((vid, i) => valLabel(doc, view.rows[i], vid)).join(' / ');
    const rCount = proj.rowCount(r);
    const cellsHtml = proj.colKeys
      .map((c) => {
        const placements = proj.cell(r, c);
        if (cellMode === 'count') {
          const n = placements.length;
          const intensity = maxCount > 0 ? Math.round((n / maxCount) * 100) : 0;
          return `<td class="rv-cell rv-cell-count" data-count="${n}" style="--rv-heat:${intensity}%"><span class="rv-heat-num">${n || ''}</span></td>`;
        }
        const cards = placements
          .map(({ item, primary }) =>
            renderCardHtml(doc, view, item, primary, cellMode, plaintexts)
          )
          .join('');
        return `<td class="rv-cell rv-cell-${escapeHtml(cellMode)}">${cards}</td>`;
      })
      .join('');
    return `<tr><th class="rv-row-head" scope="row"><span class="rv-head-label">${escapeHtml(rowLabel)}</span><span class="rv-count">${rCount}</span></th>${cellsHtml}</tr>`;
  });

  const emptyState =
    proj.rowKeys.length === 0 || proj.colKeys.length === 0
      ? '<p class="rv-empty">No matching items in this projection.</p>'
      : '';

  const themeAttr = options.theme ? ` data-theme="${escapeHtml(options.theme)}"` : '';
  const headerHtml =
    options.showHeader === false
      ? ''
      : `<header class="rv-header"><div class="rv-title-group"><span class="rv-title">${escapeHtml(doc.title || 'Rotor notebook')}</span><span class="rv-view-name">${escapeHtml(view.name || '')}</span></div><span class="rv-meta">${proj.total} ${proj.total === 1 ? 'note' : 'notes'}</span></header>`;

  return `<div class="rv-root" data-mode="${escapeHtml(cellMode)}"${themeAttr}>${headerHtml}<div class="rv-table-wrap">${emptyState || `<table class="rv-table">${thead}<tbody>${tbodyRows.join('')}</tbody></table>`}</div></div>`;
}
