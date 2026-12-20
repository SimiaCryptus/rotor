// Live, isolated Rotor view (`mount()`) and declarative `<rotor-view>` custom element.
// Zero shared mutable state, Shadow DOM isolation, fail-closed remote `src` policy,
// and in-memory-only AES-256-GCM note decryption.
import { clone, now, uid } from '../util.js';
import { assertInvariants, coordsOf, dimOf, isDate, starterDoc, valLabel } from '../model/doc.js';
import { cellAddress, project } from '../model/project.js';
import { parseCapture } from '../model/capture.js';
import { renderMarkdown } from '../model/markdown.js';
import { LOCKED, cryptoAvailable, decryptWith, deriveKeyFor } from '../cipher.js';
import { defaultCss } from './css.js';
import { escapeHtml, parseRotorSource, resolveView } from './html.js';
import {
  createPermissionPolicy,
  logEmbed,
  mergePermissions,
  parsePermissionsMeta,
  readPagePermissions,
} from './permissions.js';

let cachedSheet = null;
function getStyleSheet() {
  if (cachedSheet) return cachedSheet;
  if (
    typeof CSSStyleSheet !== 'undefined' &&
    typeof CSSStyleSheet.prototype.replaceSync === 'function'
  ) {
    const s = new CSSStyleSheet();
    s.replaceSync(defaultCss);
    cachedSheet = s;
    return s;
  }
  return null;
}

/** Remove common indentation and surrounding blank lines (for sources inlined in HTML). */
export function dedent(text) {
  const lines = String(text ?? '')
    .replace(/\r\n?/g, '\n')
    .split('\n');
  while (lines.length > 0 && lines[0].trim() === '') lines.shift();
  while (lines.length > 0 && lines[lines.length - 1].trim() === '') lines.pop();
  const indents = lines
    .filter((l) => l.trim() !== '')
    .map((l) => /^[ \t]*/.exec(l)?.[0].length ?? 0);
  const cut = indents.length === 0 ? 0 : Math.min(...indents);
  return lines.map((l) => l.slice(cut)).join('\n');
}

function el(doc, tag, attrs = {}, ...kids) {
  const node = doc.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
    else if (k === 'html') node.innerHTML = v;
    else if (v !== false && v != null) node.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of kids.flat(Infinity)) {
    if (c != null && c !== false) node.append(c);
  }
  return node;
}

class RotorViewImpl {
  #target;
  #ownerDoc;
  #host;
  #renderRoot;
  #options;
  #policy;
  #doc = null;
  #activeViewId = null;
  #cellModeOverride = null;
  #search = '';
  #theme = 'auto';
  #controls = 'full';
  #editable = false;
  #showHeader = true;
  #selectedId = null;
  #plaintexts = new Map();
  #unlockPromptOpen = false;
  #unlockError = '';
  #diagnostics = [];
  #errorMessage = '';
  #dragData = null;
  #destroyed = false;

  constructor(target, docOrSource, options = {}) {
    if (!target || typeof target.appendChild !== 'function') {
      throw new Error('mount() requires a valid DOM Element target');
    }
    this.#target = target;
    this.#ownerDoc = target.ownerDocument || document;
    this.#options = options;
    this.#theme = options.theme || 'auto';
    this.#controls = options.controls || 'full';
    this.#editable = Boolean(options.editable);
    this.#showHeader = options.showHeader !== false;
    this.#search = options.search || '';
    this.#cellModeOverride = options.cellMode || null;

    const pagePerms = readPagePermissions(this.#ownerDoc);
    const mergedPerms = mergePermissions(pagePerms, options.permissions, {
      ...(options.allowOrigins ? { allowOrigins: [...options.allowOrigins] } : {}),
      ...(options.allowFetch ? { allowFetch: [...options.allowFetch] } : {}),
      ...(options.logLevel ? { logLevel: options.logLevel } : {}),
    });
    this.#policy = createPermissionPolicy(mergedPerms);
    for (const w of this.#policy.warnings) {
      this.#pushDiagnostic('warning', w);
      logEmbed(this.#policy, 'warn', w);
    }

    this.#host = this.#ownerDoc.createElement('div');
    this.#host.className = 'rotor-embed-host';
    if (options.shadow !== false && typeof this.#host.attachShadow === 'function') {
      const shadow = this.#host.attachShadow({ mode: 'open' });
      const sheet = getStyleSheet();
      if (sheet && 'adoptedStyleSheets' in shadow) {
        shadow.adoptedStyleSheets = [sheet];
      } else {
        const style = this.#ownerDoc.createElement('style');
        style.textContent = defaultCss;
        shadow.appendChild(style);
      }
      this.#renderRoot = this.#ownerDoc.createElement('div');
      shadow.appendChild(this.#renderRoot);
    } else {
      this.#renderRoot = this.#host;
    }
    this.#target.replaceChildren(this.#host);

    if (docOrSource != null && (typeof docOrSource !== 'string' || docOrSource.trim() !== '')) {
      this.update(docOrSource);
    } else if (options.src) {
      void this.loadUrl(options.src);
    } else if (options.fallbackStarter) {
      this.update(starterDoc());
    } else {
      this.#render();
    }
  }

  #pushDiagnostic(severity, message) {
    this.#diagnostics.push({ severity, message });
  }

  #activeView() {
    if (!this.#doc) return null;
    return resolveView(this.#doc, this.#activeViewId);
  }

  #lockedItems() {
    if (!this.#doc) return [];
    return this.#doc.items.filter((it) => it.enc && !this.#plaintexts.has(it.id));
  }

  #encryptedItems() {
    if (!this.#doc) return [];
    return this.#doc.items.filter((it) => Boolean(it.enc));
  }

  #emitChange() {
    if (this.#destroyed) return;
    const st = this.getState();
    this.#options.onChange?.(st);
    if (this.#diagnostics.length) {
      this.#options.onDiagnostics?.([...this.#diagnostics]);
    }
  }

  #emitRotate() {
    if (this.#destroyed) return;
    const v = this.#activeView();
    if (!v) return;
    this.#options.onRotate?.({
      view: v.id,
      name: v.name,
      rows: [...(v.rows || [])],
      cols: [...(v.cols || [])],
    });
  }

  update(docOrSource) {
    if (this.#destroyed) return this;
    this.#errorMessage = '';
    this.#plaintexts.clear();
    this.#unlockPromptOpen = false;
    this.#unlockError = '';
    try {
      this.#doc = parseRotorSource(docOrSource, {
        fallbackStarter: Boolean(this.#options.fallbackStarter),
      });
      const initialView = resolveView(this.#doc, this.#options.view || this.#doc.activeView);
      this.#activeViewId = initialView?.id || null;
      this.#selectedId = null;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      this.#doc = null;
      this.#errorMessage = msg;
      this.#pushDiagnostic('error', msg);
      logEmbed(this.#policy, 'warn', `Failed to load document: ${msg}`);
    }
    this.#render();
    this.#emitChange();
    return this;
  }

  async loadUrl(rawUrl) {
    if (this.#destroyed) return false;
    this.#errorMessage = '';
    const baseUrl =
      this.#options.baseUrl ??
      (typeof this.#ownerDoc?.baseURI === 'string' && this.#ownerDoc.baseURI
        ? this.#ownerDoc.baseURI
        : undefined);
    const check = this.#policy.checkFetch(rawUrl, baseUrl);
    if (!check.allowed) {
      this.#errorMessage = check.message;
      this.#pushDiagnostic('error', check.message);
      logEmbed(this.#policy, 'warn', check.message);
      this.#render();
      this.#emitChange();
      return false;
    }
    try {
      const fetchFn = this.#options.fetch || globalThis.fetch;
      if (typeof fetchFn !== 'function')
        throw new Error('fetch() is not available in this environment');
      const res = await fetchFn(check.url, { credentials: 'omit' });
      if (!res.ok) throw new Error(`HTTP ${res.status} loading ${check.url}`);
      const text = await res.text();
      if (this.#destroyed) return false;
      this.update(text);
      return true;
    } catch (e) {
      if (this.#destroyed) return false;
      const msg = e instanceof Error ? e.message : String(e);
      this.#errorMessage = msg;
      this.#pushDiagnostic('error', msg);
      logEmbed(this.#policy, 'warn', `Failed to fetch ${check.url}: ${msg}`);
      this.#render();
      this.#emitChange();
      return false;
    }
  }

  getDoc() {
    return this.#doc ? clone(this.#doc) : null;
  }

  getState() {
    const v = this.#activeView();
    const proj = this.#doc && v ? project(this.#doc, v, this.#search) : null;
    return {
      doc: this.getDoc(),
      activeView: v ? clone(v) : null,
      projection: proj
        ? { rows: proj.rowKeys.length, cols: proj.colKeys.length, total: proj.total }
        : { rows: 0, cols: 0, total: 0 },
      selectedId: this.#selectedId,
      search: this.#search,
      cellMode: this.#cellModeOverride || v?.options?.cellMode || 'stack',
      theme: this.#theme,
      editable: this.#editable,
      lockedCount: this.#lockedItems().length,
      diagnostics: [...this.#diagnostics],
      error: this.#errorMessage || null,
    };
  }

  setView(idOrName) {
    if (!this.#doc || this.#destroyed) return false;
    const found = resolveView(this.#doc, idOrName);
    if (!found) return false;
    this.#activeViewId = found.id;
    this.#doc.activeView = found.id;
    this.#render();
    this.#emitRotate();
    this.#emitChange();
    return true;
  }

  rotate({ rows, cols, pages, excludes } = {}) {
    const v = this.#activeView();
    if (!v || this.#destroyed) return false;
    if (Array.isArray(rows)) v.rows = rows.filter((d) => dimOf(this.#doc, d));
    if (Array.isArray(cols)) v.cols = cols.filter((d) => dimOf(this.#doc, d));
    if (pages && typeof pages === 'object') v.pages = clone(pages);
    if (excludes && typeof excludes === 'object') v.excludes = clone(excludes);
    this.#render();
    this.#emitRotate();
    this.#emitChange();
    return true;
  }

  transpose() {
    const v = this.#activeView();
    if (!v || this.#destroyed) return false;
    const prevRows = [...(v.rows || [])];
    v.rows = [...(v.cols || [])];
    v.cols = prevRows;
    this.#render();
    this.#emitRotate();
    this.#emitChange();
    return true;
  }

  setCellMode(mode) {
    if (!['stack', 'list', 'count'].includes(mode) || this.#destroyed) return false;
    this.#cellModeOverride = mode;
    const v = this.#activeView();
    if (v) {
      v.options = { ...(v.options || {}), cellMode: mode };
    }
    this.#render();
    this.#emitChange();
    return true;
  }

  setSearch(term) {
    if (this.#destroyed) return;
    this.#search = String(term ?? '');
    this.#render();
    this.#emitChange();
  }

  setTheme(theme) {
    if (this.#destroyed) return;
    this.#theme = String(theme || 'auto');
    this.#render();
    this.#emitChange();
  }

  setEditable(on) {
    if (this.#destroyed) return;
    this.#editable = Boolean(on);
    this.#render();
    this.#emitChange();
  }

  async unlock(password) {
    if (!this.#doc || this.#destroyed || !password) return 0;
    if (!cryptoAvailable()) {
      this.#unlockError =
        'Web Crypto is unavailable in this context (requires HTTPS or localhost).';
      this.#render();
      return 0;
    }
    const locked = this.#lockedItems();
    let unlocked = 0;
    for (const it of locked) {
      try {
        const key = await deriveKeyFor(password, it.enc);
        const pt = await decryptWith(key, it.enc);
        this.#plaintexts.set(it.id, pt);
        unlocked++;
      } catch {
        // Password did not match this item; keep it locked.
      }
    }
    if (unlocked > 0) {
      this.#unlockPromptOpen = false;
      this.#unlockError = '';
    } else if (locked.length > 0) {
      this.#unlockError = 'Incorrect password for locked notes.';
    }
    this.#render();
    this.#emitChange();
    return unlocked;
  }

  forgetKeys() {
    if (this.#destroyed) return;
    this.#plaintexts.clear();
    this.#unlockPromptOpen = false;
    this.#unlockError = '';
    this.#render();
    this.#emitChange();
  }

  addItem(content, coords = {}) {
    if (!this.#doc || this.#destroyed) return null;
    const draft = clone(this.#doc);
    const cleanCoords = {};
    for (const [did, vals] of Object.entries(coords || {})) {
      if (dimOf(draft, did) && !isDate(draft, did)) {
        const arr = Array.isArray(vals) ? vals.filter(Boolean) : vals ? [vals] : [];
        if (arr.length) cleanCoords[did] = [...new Set(arr)];
      }
    }
    const ts = now();
    const item = {
      id: uid('i'),
      content: String(content || ''),
      coords: cleanCoords,
      created: ts,
      modified: ts,
    };
    draft.items.push(item);
    assertInvariants(draft);
    draft.rev = (draft.rev || 1) + 1;
    this.#doc = draft;
    this.#selectedId = item.id;
    this.#render();
    this.#emitChange();
    return clone(item);
  }

  moveItem(itemId, fromAddr, toAddr, { copy = false } = {}) {
    if (!this.#doc || this.#destroyed) return false;
    const draft = clone(this.#doc);
    const item = draft.items.find((it) => it.id === itemId);
    if (!item) return false;
    const dims = new Set([...Object.keys(fromAddr || {}), ...Object.keys(toAddr || {})]);
    let changed = false;
    for (const did of dims) {
      if (isDate(draft, did)) continue;
      const fromVal = fromAddr?.[did] ?? null;
      const toVal = toAddr?.[did] ?? null;
      if (fromVal === toVal) continue;
      const cur = new Set(item.coords[did] || []);
      if (!copy && fromVal != null) cur.delete(fromVal);
      if (toVal != null) cur.add(toVal);
      if (cur.size) item.coords[did] = [...cur];
      else delete item.coords[did];
      changed = true;
    }
    if (!changed) return false;
    item.modified = now();
    assertInvariants(draft);
    draft.rev = (draft.rev || 1) + 1;
    this.#doc = draft;
    this.#render();
    this.#emitChange();
    return true;
  }

  deleteItem(itemId) {
    if (!this.#doc || this.#destroyed) return false;
    const idx = this.#doc.items.findIndex((it) => it.id === itemId);
    if (idx < 0) return false;
    const draft = clone(this.#doc);
    draft.items.splice(idx, 1);
    assertInvariants(draft);
    draft.rev = (draft.rev || 1) + 1;
    this.#doc = draft;
    this.#plaintexts.delete(itemId);
    if (this.#selectedId === itemId) this.#selectedId = null;
    this.#render();
    this.#emitChange();
    return true;
  }

  allowOrigin(origin) {
    const res = this.#policy.allowOrigin(origin);
    if (!res.ok) throw new Error(res.warning || `Invalid origin rule: ${origin}`);
  }

  revokeOrigin(origin) {
    this.#policy.revokeOrigin(origin);
  }

  destroy() {
    if (this.#destroyed) return;
    this.#destroyed = true;
    this.#plaintexts.clear();
    this.#host.remove();
  }

  #handleQuickCapture(rawInput) {
    if (!this.#doc || !rawInput.trim()) return;
    const v = this.#activeView();
    const draft = clone(this.#doc);
    const { text, coords } = parseCapture(draft, rawInput);
    for (const [d, sel] of Object.entries(v?.pages || {})) {
      if (sel.length === 1 && sel[0] != null && !coords[d] && !isDate(draft, d)) {
        coords[d] = [sel[0]];
      }
    }
    const ts = now();
    const item = {
      id: uid('i'),
      content: text || rawInput.trim(),
      coords,
      created: ts,
      modified: ts,
    };
    draft.items.push(item);
    assertInvariants(draft);
    draft.rev = (draft.rev || 1) + 1;
    this.#doc = draft;
    this.#selectedId = item.id;
    this.#render();
    this.#emitChange();
  }

  #render() {
    if (this.#destroyed) return;
    const d = this.#ownerDoc;
    const root = el(d, 'div', {
      class: 'rv-root',
      'data-theme': this.#theme !== 'auto' ? this.#theme : null,
    });

    if (this.#errorMessage) {
      root.append(
        el(
          d,
          'div',
          { class: 'rv-banner rv-banner-error', role: 'alert' },
          el(d, 'span', {}, this.#errorMessage)
        )
      );
      this.#renderRoot.replaceChildren(root);
      return;
    }

    if (!this.#doc) {
      root.append(el(d, 'p', { class: 'rv-empty' }, 'No Rotor notebook loaded.'));
      this.#renderRoot.replaceChildren(root);
      return;
    }

    const v = this.#activeView();
    const cellMode = this.#cellModeOverride || v.options?.cellMode || 'stack';
    const proj = project(this.#doc, v, this.#search);
    root.setAttribute('data-mode', cellMode);

    if (this.#showHeader) {
      const titleGroup = el(
        d,
        'div',
        { class: 'rv-title-group' },
        el(d, 'span', { class: 'rv-title' }, this.#doc.title || 'Rotor notebook')
      );
      if (this.#doc.views.length > 1 && this.#controls !== 'none') {
        const viewSel = el(
          d,
          'select',
          {
            class: 'rv-select',
            'aria-label': 'Active view',
            onchange: (e) => this.setView(e.target.value),
          },
          ...this.#doc.views.map((vw) =>
            el(d, 'option', { value: vw.id, selected: vw.id === v.id }, vw.name || vw.id)
          )
        );
        titleGroup.append(viewSel);
      } else if (v.name) {
        titleGroup.append(el(d, 'span', { class: 'rv-view-name' }, `· ${v.name}`));
      }

      const rightGroup = el(
        d,
        'div',
        { class: 'rv-control-group' },
        el(d, 'span', { class: 'rv-meta' }, `${proj.total} ${proj.total === 1 ? 'note' : 'notes'}`)
      );

      const lockedCount = this.#lockedItems().length;
      const encCount = this.#encryptedItems().length;
      if (lockedCount > 0) {
        rightGroup.append(
          el(
            d,
            'button',
            {
              type: 'button',
              class: 'rv-btn',
              onclick: () => {
                this.#unlockPromptOpen = !this.#unlockPromptOpen;
                this.#unlockError = '';
                this.#render();
              },
            },
            `🔒 Unlock (${lockedCount})`
          )
        );
      } else if (encCount > 0) {
        rightGroup.append(
          el(
            d,
            'button',
            {
              type: 'button',
              class: 'rv-btn',
              onclick: () => this.forgetKeys(),
            },
            '🔓 Lock'
          )
        );
      }

      root.append(el(d, 'header', { class: 'rv-header' }, titleGroup, rightGroup));
    }

    if (this.#unlockPromptOpen) {
      const pwInput = el(d, 'input', {
        type: 'password',
        class: 'rv-input',
        placeholder: 'Notebook passphrase…',
        'aria-label': 'Decryption passphrase',
      });
      const form = el(
        d,
        'form',
        {
          class: 'rv-banner',
          onsubmit: (e) => {
            e.preventDefault();
            void this.unlock(pwInput.value);
          },
        },
        el(
          d,
          'div',
          { class: 'rv-control-group' },
          pwInput,
          el(d, 'button', { type: 'submit', class: 'rv-btn' }, 'Decrypt'),
          el(
            d,
            'button',
            {
              type: 'button',
              class: 'rv-btn',
              onclick: () => {
                this.#unlockPromptOpen = false;
                this.#unlockError = '';
                this.#render();
              },
            },
            'Cancel'
          )
        ),
        this.#unlockError
          ? el(d, 'span', { style: 'color: var(--rv-danger)' }, this.#unlockError)
          : null
      );
      root.append(form);
    }

    if (this.#controls !== 'none') {
      const dimOptions = (selectedId) => [
        el(d, 'option', { value: '', selected: !selectedId }, '(none)'),
        ...this.#doc.dimensions.map((dim) =>
          el(d, 'option', { value: dim.id, selected: dim.id === selectedId }, dim.name)
        ),
      ];
      const rowSel = el(
        d,
        'select',
        {
          class: 'rv-select',
          'aria-label': 'Rows dimension',
          onchange: (e) => this.rotate({ rows: e.target.value ? [e.target.value] : [] }),
        },
        ...dimOptions(v.rows?.[0] || '')
      );
      const colSel = el(
        d,
        'select',
        {
          class: 'rv-select',
          'aria-label': 'Columns dimension',
          onchange: (e) => this.rotate({ cols: e.target.value ? [e.target.value] : [] }),
        },
        ...dimOptions(v.cols?.[0] || '')
      );
      const transposeBtn = el(
        d,
        'button',
        {
          type: 'button',
          class: 'rv-btn',
          title: 'Transpose rows and columns',
          onclick: () => this.transpose(),
        },
        '⇄ Transpose'
      );

      const barChildren = [
        el(
          d,
          'label',
          { class: 'rv-control-group' },
          el(d, 'span', { class: 'rv-label' }, 'Rows'),
          rowSel
        ),
        el(
          d,
          'label',
          { class: 'rv-control-group' },
          el(d, 'span', { class: 'rv-label' }, 'Cols'),
          colSel
        ),
        transposeBtn,
      ];

      if (this.#controls === 'full') {
        barChildren.push(
          el(
            d,
            'div',
            { class: 'rv-control-group', role: 'group', 'aria-label': 'Cell display mode' },
            ...['stack', 'list', 'count'].map((m) =>
              el(
                d,
                'button',
                {
                  type: 'button',
                  class: 'rv-btn',
                  'aria-pressed': cellMode === m ? 'true' : 'false',
                  onclick: () => this.setCellMode(m),
                },
                m[0].toUpperCase() + m.slice(1)
              )
            )
          ),
          el(d, 'input', {
            type: 'search',
            class: 'rv-input',
            value: this.#search,
            placeholder: 'Filter notes…',
            'aria-label': 'Filter notes',
            oninput: (e) => {
              this.#search = e.target.value;
              this.#renderTableInto(tableWrap, v, cellMode);
              this.#emitChange();
            },
          })
        );
      }
      root.append(el(d, 'div', { class: 'rv-controls' }, ...barChildren));
    }

    const tableWrap = el(d, 'div', { class: 'rv-table-wrap' });
    this.#renderTableInto(tableWrap, v, cellMode);
    root.append(tableWrap);

    if (this.#editable) {
      const capInput = el(d, 'input', {
        type: 'text',
        class: 'rv-input',
        placeholder: 'Quick capture… e.g. Review notes topic:ai status:open',
        'aria-label': 'Quick capture note',
      });
      const capForm = el(
        d,
        'form',
        {
          class: 'rv-capture',
          onsubmit: (e) => {
            e.preventDefault();
            if (!capInput.value.trim()) return;
            this.#handleQuickCapture(capInput.value);
          },
        },
        capInput,
        el(d, 'button', { type: 'submit', class: 'rv-btn' }, 'Add')
      );
      root.append(capForm);
    }

    this.#renderRoot.replaceChildren(root);
  }

  #renderTableInto(tableWrap, v, cellMode) {
    const d = this.#ownerDoc;
    const proj = project(this.#doc, v, this.#search);

    if (proj.rowKeys.length === 0 || proj.colKeys.length === 0) {
      tableWrap.replaceChildren(
        el(d, 'p', { class: 'rv-empty' }, 'No matching items in this projection.')
      );
      return;
    }

    let maxCount = 0;
    if (cellMode === 'count') {
      for (const r of proj.rowKeys) {
        for (const c of proj.colKeys) {
          const n = proj.cell(r, c).length;
          if (n > maxCount) maxCount = n;
        }
      }
    }

    const rowDims = v.rows.map((id) => dimOf(this.#doc, id)?.name || id);
    const colDims = v.cols.map((id) => dimOf(this.#doc, id)?.name || id);
    const cornerLabel =
      rowDims.length || colDims.length
        ? `${rowDims.join(' / ') || 'All'}${colDims.length ? ' × ' + colDims.join(' / ') : ''}`
        : 'Notes';

    const headRow = el(
      d,
      'tr',
      {},
      el(d, 'th', { class: 'rv-corner', scope: 'col' }, cornerLabel),
      ...proj.colKeys.map((c) => {
        const label =
          c.length === 0
            ? 'Notes'
            : c.map((vid, i) => valLabel(this.#doc, v.cols[i], vid)).join(' / ');
        return el(
          d,
          'th',
          { class: 'rv-col-head', scope: 'col' },
          el(d, 'span', { class: 'rv-head-label' }, label),
          el(d, 'span', { class: 'rv-count' }, String(proj.colCount(c)))
        );
      })
    );

    const tbody = el(d, 'tbody');
    for (const r of proj.rowKeys) {
      const rowLabel =
        r.length === 0 ? 'All' : r.map((vid, i) => valLabel(this.#doc, v.rows[i], vid)).join(' / ');
      const tr = el(
        d,
        'tr',
        {},
        el(
          d,
          'th',
          { class: 'rv-row-head', scope: 'row' },
          el(d, 'span', { class: 'rv-head-label' }, rowLabel),
          el(d, 'span', { class: 'rv-count' }, String(proj.rowCount(r)))
        )
      );

      for (const c of proj.colKeys) {
        const placements = proj.cell(r, c);
        const addr = cellAddress(v, r, c);

        if (cellMode === 'count') {
          const n = placements.length;
          const intensity = maxCount > 0 ? Math.round((n / maxCount) * 100) : 0;
          tr.append(
            el(
              d,
              'td',
              {
                class: 'rv-cell rv-cell-count',
                'data-count': String(n),
                style: `--rv-heat:${intensity}%`,
              },
              el(d, 'span', { class: 'rv-heat-num' }, n ? String(n) : '')
            )
          );
          continue;
        }

        const td = el(d, 'td', { class: `rv-cell rv-cell-${cellMode}` });
        if (this.#editable) {
          td.addEventListener('dragover', (e) => {
            if (!this.#dragData) return;
            e.preventDefault();
            td.classList.add('rv-cell-drop');
          });
          td.addEventListener('dragleave', () => td.classList.remove('rv-cell-drop'));
          td.addEventListener('drop', (e) => {
            e.preventDefault();
            td.classList.remove('rv-cell-drop');
            if (!this.#dragData) return;
            const { itemId, fromAddr } = this.#dragData;
            this.#dragData = null;
            this.moveItem(itemId, fromAddr, addr, { copy: e.altKey });
          });
        }

        for (const { item, primary } of placements) {
          const isEnc = Boolean(item.enc);
          const decrypted = isEnc ? this.#plaintexts.get(item.id) : undefined;
          const locked = isEnc && decrypted === undefined;
          const text = isEnc ? (decrypted ?? LOCKED) : item.content || '';
          const classes = ['rv-card'];
          if (!primary) classes.push('rv-echo');
          if (locked) classes.push('rv-locked');

          const card = el(d, 'article', {
            class: classes.join(' '),
            'data-id': item.id,
            'data-selected': this.#selectedId === item.id ? 'true' : null,
            'data-locked': locked ? 'true' : null,
            draggable: this.#editable && !locked ? 'true' : null,
            tabindex: '0',
            onclick: () => {
              this.#selectedId = item.id;
              this.#render();
              this.#options.onSelect?.({ item: clone(item), address: clone(addr) });
              this.#emitChange();
            },
          });

          if (this.#editable && !locked) {
            card.addEventListener('dragstart', (e) => {
              this.#dragData = { itemId: item.id, fromAddr: addr };
              e.dataTransfer?.setData('text/plain', item.id);
            });
            card.addEventListener('dragend', () => {
              this.#dragData = null;
            });
          }

          if (cellMode === 'list') {
            const firstLine =
              text
                .split('\n')
                .find((l) => l.trim())
                ?.replace(/^#+\s*/, '') || '(empty)';
            card.append(el(d, 'span', { class: 'rv-card-line' }, firstLine));
          } else {
            card.append(
              el(d, 'div', { class: 'rv-card-md', html: renderMarkdown(text || '*(empty)*') })
            );
          }

          const badges = [];
          if (isEnc && !locked) {
            badges.push(
              el(
                d,
                'span',
                { class: 'rv-badge', title: 'Encrypted · decrypted for this session' },
                '🔓'
              )
            );
          }
          if (!primary) {
            const where =
              [...v.rows, ...v.cols]
                .filter((did) => coordsOf(this.#doc, item, did).length > 1)
                .map(
                  (did) =>
                    `${dimOf(this.#doc, did)?.name || did}: ${coordsOf(this.#doc, item, did)
                      .map((x) => valLabel(this.#doc, did, x))
                      .join(', ')}`
                )
                .join('; ') || 'several places';
            badges.push(
              el(d, 'span', { class: 'rv-badge', title: `Echo — also in ${where}` }, '↺')
            );
          }
          if (item.provenance && !item.provenance.edited) {
            badges.push(
              el(
                d,
                'span',
                { class: 'rv-badge', title: `drafted by ${item.provenance.agent || 'agent'}` },
                '✦'
              )
            );
          }
          if (badges.length) card.append(el(d, 'div', { class: 'rv-badges' }, ...badges));
          td.append(card);
        }

        tr.append(td);
      }
      tbody.append(tr);
    }

    const table = el(d, 'table', { class: 'rv-table' }, el(d, 'thead', {}, headRow), tbody);
    tableWrap.replaceChildren(table);
  }
}

/** Mount a live, isolated Rotor view into `target`. */
export function mount(target, docOrSource = null, options = {}) {
  return new RotorViewImpl(target, docOrSource, options);
}

/**
 * Define the `<rotor-view>` custom element (idempotent).
 *
 * Source priority:
 * 1. Programmatic `el.doc = ...` / `el.source = ...`
 * 2. Child `<script type="application/json">` or `<script type="application/vnd.rotor+json">`
 * 3. `src` attribute (subject to `allow-origins` / `allow-fetch` / `<meta name="rotor-permissions">`)
 * 4. `starter` boolean attribute (loads the built-in starter notebook)
 */
export function defineElement(name = 'rotor-view', defaults = {}) {
  if (typeof customElements === 'undefined' || customElements.get(name) !== undefined) return;
  const splitList = (attr) => (attr ?? '').split(/\s+/).filter((s) => s !== '');

  class RotorElement extends HTMLElement {
    static observedAttributes = ['theme', 'view', 'cell-mode', 'search', 'editable', 'src'];

    #view = null;
    #source = null;

    get view() {
      return this.#view;
    }

    get doc() {
      return this.#view?.getDoc() ?? null;
    }

    set doc(value) {
      this.#source = value;
      if (this.#view) this.#view.update(value);
    }

    get source() {
      const d = this.#view?.getDoc();
      return d ? JSON.stringify(d, null, 2) : typeof this.#source === 'string' ? this.#source : '';
    }

    set source(value) {
      this.#source = value;
      if (this.#view) this.#view.update(value);
    }

    attributeChangedCallback(attr, oldVal, newVal) {
      if (!this.#view || oldVal === newVal) return;
      if (attr === 'theme') this.#view.setTheme(newVal || 'auto');
      else if (attr === 'view' && newVal) this.#view.setView(newVal);
      else if (attr === 'cell-mode' && newVal) this.#view.setCellMode(newVal);
      else if (attr === 'search') this.#view.setSearch(newVal || '');
      else if (attr === 'editable') this.#view.setEditable(newVal !== null && newVal !== 'false');
      else if (attr === 'src' && newVal) void this.#view.loadUrl(newVal);
    }

    connectedCallback() {
      if (this.#view) return;
      const script = this.querySelector(
        'script[type="application/json"], script[type="application/vnd.rotor+json"]'
      );
      if (script && this.#source == null) {
        this.#source = dedent(script.textContent || '');
      }

      const origins = splitList(this.getAttribute('allow-origins'));
      const fetchOrigins = splitList(this.getAttribute('allow-fetch'));
      const permAttr = this.getAttribute('permissions');
      const logAttr = this.getAttribute('log-level');
      const baseUrlAttr = this.getAttribute('base-url');
      const baseUrl =
        baseUrlAttr && baseUrlAttr.trim()
          ? baseUrlAttr.trim()
          : (defaults.baseUrl ??
            (typeof document !== 'undefined' && document.baseURI ? document.baseURI : undefined));

      const attrPerms = mergePermissions(
        defaults.permissions,
        permAttr ? parsePermissionsMeta(permAttr) : null,
        {
          ...(origins.length ? { allowOrigins: origins } : {}),
          ...(fetchOrigins.length ? { allowFetch: fetchOrigins } : {}),
          ...(this.hasAttribute('allow-http')
            ? { allowHttp: this.getAttribute('allow-http') !== 'false' }
            : {}),
          ...(logAttr ? { logLevel: logAttr } : {}),
        }
      );

      const container = document.createElement('div');
      this.replaceChildren(container);

      const dispatch = (type, detail) => {
        if (typeof CustomEvent === 'undefined') return;
        this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
      };

      const editableAttr = this.getAttribute('editable');
      const editable =
        editableAttr !== null ? editableAttr !== 'false' : Boolean(defaults.editable);
      const showHeaderAttr = this.getAttribute('show-header');
      const showHeader =
        showHeaderAttr !== null ? showHeaderAttr !== 'false' : defaults.showHeader !== false;

      this.#view = mount(container, this.#source, {
        ...defaults,
        theme: this.getAttribute('theme') || defaults.theme || 'auto',
        view: this.getAttribute('view') || defaults.view,
        cellMode: this.getAttribute('cell-mode') || defaults.cellMode,
        search: this.getAttribute('search') ?? defaults.search ?? '',
        controls: this.getAttribute('controls') || defaults.controls || 'full',
        src: this.#source == null ? this.getAttribute('src') || defaults.src : undefined,
        fallbackStarter: this.hasAttribute('starter') || Boolean(defaults.fallbackStarter),
        editable,
        showHeader,
        baseUrl,
        permissions: attrPerms,
        onChange: (st) => {
          defaults.onChange?.(st);
          dispatch('rotor-change', st);
        },
        onSelect: (ev) => {
          defaults.onSelect?.(ev);
          dispatch('rotor-select', ev);
        },
        onRotate: (ev) => {
          defaults.onRotate?.(ev);
          dispatch('rotor-rotate', ev);
        },
      });
    }

    disconnectedCallback() {
      this.#view?.destroy();
      this.#view = null;
    }
  }

  customElements.define(name, RotorElement);
}
