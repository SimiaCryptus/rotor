// Milkdown (Crepe) WYSIWYG integration + inline lightweight cell editor.
import { state } from '../state.js';
import { commit } from '../store.js';
import { now, h } from '../util.js';

// One pinned version, so the script and its theme CSS always match.
const V = '7.5.0';
const JS_URLS = [
  `https://esm.sh/@milkdown/crepe@${V}?bundle`,
  `https://cdn.jsdelivr.net/npm/@milkdown/crepe@${V}/+esm`,
];
// Crepe needs BOTH sheets: "common" (toolbar, slash menu, block handle, link tooltip…) and a theme.
// Crepe's CSS @imports ProseMirror's sheets by bare package name, which a browser can't resolve from a
// CDN (→ 404s). So we fetch the text, inline the imports ourselves and inject a <style>.
const CSS_SHEETS = [
  [
    'common',
    [
      `https://cdn.jsdelivr.net/npm/@milkdown/crepe@${V}/lib/theme/common/style.css`,
      `https://unpkg.com/@milkdown/crepe@${V}/lib/theme/common/style.css`,
    ],
  ],
  [
    'frame',
    [
      `https://cdn.jsdelivr.net/npm/@milkdown/crepe@${V}/lib/theme/frame/style.css`,
      `https://unpkg.com/@milkdown/crepe@${V}/lib/theme/frame/style.css`,
    ],
  ],
];
// Bare-specifier imports inside Crepe's CSS, mapped to the packages that actually ship them.
const PM_CSS = {
  'prosemirror.css': 'https://cdn.jsdelivr.net/npm/prosemirror-view@1/style/prosemirror.css',
  'tables.css': 'https://cdn.jsdelivr.net/npm/prosemirror-tables@1/style/tables.css',
  'gapcursor.css': 'https://cdn.jsdelivr.net/npm/prosemirror-gapcursor@1/style/gapcursor.css',
};
const IMPORT_RE = /@import\s+(?:url\(\s*)?["']?([^"')\s;]+)["']?\s*\)?[^;]*;/g;

let CrepeClass = null;
let loadPromise = null;
let cssPromise = null;

async function fetchCss(url, seen = new Set()) {
  if (seen.has(url)) return '';
  seen.add(url);
  const res = await fetch(url, { mode: 'cors', credentials: 'omit' });
  if (!res.ok) throw new Error(res.status + ' ' + url);
  const imports = [];
  const body = (await res.text())
    .replace(IMPORT_RE, (m, spec) => {
      imports.push(spec);
      return '';
    })
    .replace(
      /url\(\s*(['"]?)(?![a-z]+:|#|\/\/)([^'")]+)\1\s*\)/gi,
      (m, q, p) => `url("${new URL(p, url).href}")`
    );
  const parts = [];
  for (const spec of imports) {
    const known = PM_CSS[spec.split(/[?#]/)[0].split('/').pop()];
    const target =
      known ||
      (/^\.{1,2}\//.test(spec) ? new URL(spec, url).href : /^https?:/.test(spec) ? spec : null);
    if (!target) continue;
    try {
      parts.push(await fetchCss(target, seen));
    } catch {}
  }
  return parts.join('\n') + '\n' + body;
}

function loadMilkdownCss() {
  if (typeof document === 'undefined' || typeof fetch !== 'function') return Promise.resolve();
  return (cssPromise ||= (async () => {
    for (const [name, urls] of CSS_SHEETS) {
      if (document.querySelector(`style[data-milkdown-theme="${name}"]`)) continue;
      for (const url of urls) {
        try {
          const css = await fetchCss(url);
          const s = document.createElement('style');
          s.dataset.milkdownTheme = name;
          s.textContent = css;
          document.head.append(s);
          break;
        } catch {}
      }
    }
  })());
}

async function dynamicImport(url) {
  try {
    return await import(/* @vite-ignore */ url);
  } catch {
    try {
      const fn = new Function('u', 'return import(u)');
      return await fn(url);
    } catch {
      return null;
    }
  }
}

export function loadMilkdown() {
  if (CrepeClass) return Promise.resolve(CrepeClass);
  if (loadPromise) return loadPromise;
  loadPromise = (async () => {
    loadMilkdownCss().catch(() => {});
    if (typeof window !== 'undefined' && window.Crepe) return (CrepeClass = window.Crepe);
    for (const url of JS_URLS) {
      const mod = await dynamicImport(url);
      const C = mod?.Crepe || mod?.default?.Crepe || mod?.default;
      if (typeof C === 'function') {
        CrepeClass = C;
        if (typeof window !== 'undefined') window.Crepe = C;
        return C;
      }
    }
    return null;
  })().catch(() => null);
  return loadPromise;
}

if (typeof window !== 'undefined') loadMilkdown().catch(() => {});

// Generic editor: Crepe if available, plain textarea otherwise.
// When inCell=true, uses a lightweight Crepe configuration suitable for inline grid cells.
export async function createMilkdownEditor(
  container,
  {
    defaultValue = '',
    onChange = () => {},
    onFinish = null,
    autoFocus = true,
    inCell = false,
    fill = false,
    placeholder = inCell ? 'Write a note…' : 'Write something…  (type / for blocks)',
  } = {}
) {
  container.classList.add('rotor-md');
  if (inCell) container.classList.add('rotor-md-inline');
  let crepe = null,
    ta = null,
    dead = false,
    md = defaultValue || '';
  let mo = null,
    check = null;
  const C = await loadMilkdown();
  const emit = (c, m) => {
    if (dead || crepe !== c || m === md) return;
    md = m;
    onChange(m);
  };
  // Fallback when Crepe has no on(): watch the DOM, compare against the markdown right after create().
  function watch(c) {
    let base;
    try {
      base = c.getMarkdown();
    } catch {
      return;
    }
    let t = 0;
    mo?.disconnect();
    check = () => {
      clearTimeout(t);
      if (dead || crepe !== c) return;
      let m;
      try {
        m = c.getMarkdown();
      } catch {
        return;
      }
      if (m === base) return;
      base = m;
      emit(c, m);
    };
    mo = new MutationObserver(() => {
      clearTimeout(t);
      t = setTimeout(check, 150);
    });
    mo.observe(container, { subtree: true, childList: true, characterData: true });
  }

  async function mount(value) {
    if (C && !dead) {
      let c = null;
      try {
        const F = C.Feature || {};
        const features = {};
        if (F.Latex) features[F.Latex] = false; // needs KaTeX CSS; not worth it here
        if (F.ImageBlock) features[F.ImageBlock] = false; // notes never load remote images (§14)
        if (inCell) {
          // Keep inline cells lightweight: no heavy block gutter, table widget, or CodeMirror.
          if (F.BlockEdit) features[F.BlockEdit] = false;
          if (F.Table) features[F.Table] = false;
          if (F.CodeMirror) features[F.CodeMirror] = false;
        }
        const featureConfigs = {};
        if (F.Placeholder) featureConfigs[F.Placeholder] = { text: placeholder, mode: 'block' };
        c = new C({ root: container, defaultValue: value, features, featureConfigs });
        crepe = c;
        // Crepe#on() only exists in newer releases (7.5.0 has none); listeners go before create().
        let hooked = false;
        if (typeof c.on === 'function') {
          try {
            c.on((listener) => listener.markdownUpdated((ctx, m) => emit(c, m)));
            hooked = true;
          } catch {}
        }
        await c.create();
        if (dead) {
          try {
            await c.destroy();
          } catch {}
          crepe = null;
          return;
        }
        if (!hooked) watch(c);
        return;
      } catch (e) {
        console.warn('Milkdown Crepe failed, falling back to textarea:', e);
        if (crepe === c) crepe = null;
        container.replaceChildren();
      }
    }
    ta = document.createElement('textarea');
    ta.className = inCell ? 'cell-fallback-editor' : 'side-fallback-editor';
    ta.value = value;
    ta.placeholder = placeholder;
    ta.setAttribute('aria-label', 'Note content (Markdown)');
    container.replaceChildren(ta);
    const resize = () => {
      if (fill) return;
      ta.style.height = 'auto';
      ta.style.height = Math.max(inCell ? 30 : 70, ta.scrollHeight) + 'px';
    };
    ta.addEventListener('input', () => {
      md = ta.value;
      onChange(md);
      resize();
    });
    resize();
  }

  await mount(md);

  const focus = () => {
    const pm = container.querySelector('.ProseMirror');
    if (pm) pm.focus();
    else ta?.focus();
  };
  if (autoFocus && !dead) focus();

  const keyHandler = (e) => {
    if (!onFinish || e.defaultPrevented) return;
    if (e.key === 'Escape' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) {
      e.preventDefault();
      e.stopPropagation();
      onFinish();
    }
  };
  container.addEventListener('keydown', keyHandler);

  return {
    focus,
    // Deliver any edit still waiting in the DOM-watch debounce.
    sync: () => check?.(),
    getMarkdown: () => {
      if (crepe) {
        try {
          return crepe.getMarkdown();
        } catch {
          return md;
        }
      }
      return md;
    },
    // Replace the content. Recreates Crepe; no onChange fires.
    setMarkdown: async (v) => {
      md = v;
      if (ta) {
        ta.value = v;
        return;
      }
      if (crepe) {
        const old = crepe;
        crepe = null;
        mo?.disconnect();
        mo = null;
        check = null;
        try {
          await old.destroy();
        } catch {}
        container.replaceChildren();
        await mount(v);
      }
    },
    destroy: async () => {
      dead = true;
      container.removeEventListener('keydown', keyHandler);
      mo?.disconnect();
      mo = null;
      check = null;
      const c = crepe;
      crepe = null;
      if (c)
        try {
          await c.destroy();
        } catch {}
      ta?.remove();
      ta = null;
    },
  };
}

// ===================== inline lightweight WYSIWYG cell editor =====================
let active = null;

export const isCellEditing = () => !!active;
export const getActiveCellEditId = () => active?.itemId || null;
export const getActiveCellEl = () => active?.cardEl || null;
export const getActiveCellStartedAt = () => active?.startedAt || 0;

function setInlineState(s) {
  if (active?.stateEl) active.stateEl.textContent = s;
}

function syncEchoCards(itemId, excludeEl) {
  const it = state.doc.items.find((x) => x.id === itemId);
  if (!it || !active?.onRestoreCard) return;
  document.querySelectorAll(`#grid .card[data-id="${CSS.escape(itemId)}"]`).forEach((c) => {
    if (c !== excludeEl) active.onRestoreCard(c, it);
  });
}

function saveSession(a) {
  if (!a) return;
  clearTimeout(a.saveT);
  const it = state.doc.items.find((x) => x.id === a.itemId);
  if (!it) {
    if (active === a) setInlineState('deleted');
    return;
  }
  if (it.enc || it.content === a.draft) {
    if (active === a) setInlineState('saved');
    return;
  }
  const { itemId, draft } = a;
  commit(
    (D) => {
      const x = D.items.find((y) => y.id === itemId);
      if (!x || x.enc) return;
      x.content = draft;
      x.modified = now();
      if (x.provenance && !x.provenance.edited) x.provenance.edited = true;
    },
    { coalesceKey: 'edit:' + itemId, skipGrid: true }
  );
  if (active === a) {
    setInlineState('saved');
    syncEchoCards(itemId, a.cardEl);
  }
}

export const flushCellEdit = () => {
  if (!active) return;
  active.editor?.sync?.();
  saveSession(active);
};

function scheduleSave() {
  if (!active) return;
  clearTimeout(active.saveT);
  active.saveT = setTimeout(() => saveSession(active), 350);
}

function onDraft(md) {
  const a = active;
  if (!a) return;
  a.draft = md;
  setInlineState('editing…');
  scheduleSave();
}

function isEditorPopup(target) {
  return !!target?.closest?.(
    '.milkdown-toolbar, .milkdown-slash-menu, .milkdown-link-edit, .milkdown-link-preview, .crepe-tooltip'
  );
}

function onDocPointerDown(e) {
  const a = active;
  if (!a) return;
  if (a.cardEl.contains(e.target) || isEditorPopup(e.target)) return;
  // If clicking another card, defer closing to that card's click/dragstart handler
  // so collapsing this card doesn't shift the target card out from under the pointer.
  if (e.target?.closest?.('#grid .card')) return;
  stopCellEdit(true);
}

export async function startCellEdit(
  itemId,
  cardEl,
  { onOpenDetails = null, onRestoreCard = null } = {}
) {
  const it = state.doc.items.find((x) => x.id === itemId);
  if (!it || it.enc || !cardEl) return;
  if (active?.itemId === itemId && active?.cardEl === cardEl) {
    active.editor?.focus();
    return;
  }
  if (active) {
    await stopCellEdit(true);
  }

  state.selectedId = itemId;
  state.editingCellId = itemId;
  // Update selection highlight in-place so #grid isn't rebuilt.
  document.querySelectorAll('#grid .card.sel').forEach((c) => c.classList.remove('sel'));
  document
    .querySelectorAll(`#grid .card[data-id="${CSS.escape(itemId)}"]`)
    .forEach((c) => c.classList.add('sel'));

  const body = h('div', { class: 'inline-ed-body' });
  const stateEl = h('span', { class: 'inline-ed-state' }, 'saved');
  const detailsBtn = h(
    'button',
    {
      type: 'button',
      class: 'inline-ed-btn',
      title: 'Open details editor (double-click)',
      'aria-label': 'Open details editor',
      onclick: (e) => {
        e.stopPropagation();
        const fn = onOpenDetails;
        stopCellEdit(true).then(() => fn?.(itemId));
      },
    },
    '⤢ Details'
  );
  const doneBtn = h(
    'button',
    {
      type: 'button',
      class: 'inline-ed-btn inline-ed-done',
      title: 'Done editing (Esc · Ctrl/Cmd+Enter)',
      'aria-label': 'Done editing',
      onclick: (e) => {
        e.stopPropagation();
        stopCellEdit(true, { refocusCard: true });
      },
    },
    '✓'
  );
  const foot = h(
    'div',
    {
      class: 'inline-ed-foot',
      ondblclick: (e) => {
        e.stopPropagation();
        const fn = onOpenDetails;
        stopCellEdit(true).then(() => fn?.(itemId));
      },
    },
    stateEl,
    h('span', { class: 'inline-ed-actions' }, detailsBtn, doneBtn)
  );
  const wrap = h('div', { class: 'inline-ed-wrap' }, body, foot);

  cardEl.classList.add('inline-editing', 'editing');
  cardEl.setAttribute('draggable', 'false');
  cardEl.replaceChildren(wrap);

  const tok = {};
  const session = {
    itemId,
    cardEl,
    stateEl,
    original: it.content || '',
    draft: it.content || '',
    startedAt: performance.now(),
    saveT: 0,
    editor: null,
    tok,
    onOpenDetails,
    onRestoreCard,
  };
  active = session;

  document.addEventListener('pointerdown', onDocPointerDown);
  addEventListener('pagehide', flushCellEdit);

  const editor = await createMilkdownEditor(body, {
    defaultValue: session.draft,
    inCell: true,
    fill: false,
    autoFocus: true,
    onChange: (md) => onDraft(md),
    onFinish: () => stopCellEdit(true, { refocusCard: true }),
  });

  if (active !== session || session.tok !== tok) {
    editor.destroy().catch(() => {});
    return;
  }
  session.editor = editor;
}

export async function stopCellEdit(save = true, { refocusCard = false, skipRestore = false } = {}) {
  const a = active;
  if (!a) return;
  if (save) {
    a.editor?.sync?.();
  } else {
    a.draft = a.original;
  }
  clearTimeout(a.saveT);
  document.removeEventListener('pointerdown', onDocPointerDown);
  removeEventListener('pagehide', flushCellEdit);

  // Clear active before saving so commit({ skipGrid: true }) cannot recurse.
  active = null;
  state.editingCellId = null;

  if (save) saveSession(a);

  const ed = a.editor;
  a.editor = null;
  if (ed) ed.destroy().catch(() => {});

  if (!skipRestore && a.cardEl?.isConnected) {
    a.cardEl.classList.remove('inline-editing', 'editing');
    a.cardEl.setAttribute('draggable', 'true');
    const it = state.doc.items.find((x) => x.id === a.itemId);
    if (it && a.onRestoreCard) {
      a.onRestoreCard(a.cardEl, it);
      // Also refresh any echoes
      document.querySelectorAll(`#grid .card[data-id="${CSS.escape(a.itemId)}"]`).forEach((c) => {
        if (c !== a.cardEl) a.onRestoreCard(c, it);
      });
    }
    if (refocusCard) a.cardEl.focus();
  }
}

// Called before a full grid re-render or document replacement.
export function abortCellEdit({ save = true } = {}) {
  if (!active) return;
  stopCellEdit(save, { skipRestore: true });
}
