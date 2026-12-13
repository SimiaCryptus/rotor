// Consolidated note details editor panel.
import { $, h, now, uid } from '../util.js';
import { state, activeView } from '../state.js';
import { itemBucket } from '../model/dates.js';
import { renderMarkdown } from '../model/markdown.js';
import {
  ELEMENT_CATALOG,
  createElementFromKind,
  elementCatalogEntry,
  elementSummary,
  isImageType,
  renderElementHtml,
} from '../model/elements.js';
import { firstLine } from '../model/proposals.js';
import { commit } from '../store.js';
import { render } from './render.js';
import { headerLabel } from './grid.js';
import { deleteItem, setItemElement } from './actions.js';
import {
  isElementOriginAllowed,
  pickImageFile,
  wireElementConsentButtons,
} from './elements.js';
import { announce } from './status.js';
import { openAgents } from './agents-panel.js';
import { AGENTS } from '../ai/agents.js';
import { plaintextOf, unlock, lockItem, encryptItems, removeEncryption } from './locks.js';
import { createMilkdownEditor, stopCellEdit } from './milkdown.js';
import { attachNote } from './describe.js';

// The side panel's Crepe instance; destroyed before every rebuild (it used to leak one per render).
let sideEd = null;

function dropSide() {
  const p = sideEd;
  sideEd = null;
  p?.then((e) => e?.destroy()).catch(() => {});
}
// Focus the details panel's editor (Crepe or textarea) once it is mounted.
export function focusSideEditor() {
  const p = sideEd;
  if (p) p.then((e) => e?.focus()).catch(() => {});
  else $('#editorBody textarea')?.focus();
}

// Open the single consolidated details editor for a note.
export function openDetails(itemId, { focus = true } = {}) {
  const it = state.doc.items.find((x) => x.id === itemId);
  if (!it) return;
  stopCellEdit(true, { skipRestore: true });
  state.selectedId = itemId;
  state.detailsId = itemId;
  render();
  if (focus && !it.enc) focusSideEditor();
}

export function closeDetails({ refocusCard = true } = {}) {
  const id = state.detailsId;
  if (!id) return;
  state.detailsId = null;
  render();
  if (refocusCard) document.querySelector(`.card[data-id="${CSS.escape(id)}"]`)?.focus();
}

function updatePanelTitle(it) {
  const el = $('#editorTitle');
  if (!el) return;
  if (!it) el.textContent = 'Note Details';
  else if (it.enc) el.textContent = '🔒 Encrypted note';
  else if (it.element) el.textContent = elementSummary(it.element);
  else el.textContent = firstLine(it.content) || 'Note Details';
}

function buildElementInspector(it) {
  const el = it.element;
  const entry = elementCatalogEntry(el.type);
  const previewBox = h('div', {
    class: 'el-preview-box',
    html: renderElementHtml(el, { compact: false, remoteAllowed: isElementOriginAllowed }),
  });
  wireElementConsentButtons(previewBox, () => {
    delete $('#editorBody').dataset.id;
    render();
  });

  const typeSel = h(
    'select',
    {
      'aria-label': 'Element type',
      onchange: async (e) => {
        const nextKind = e.target.value;
        if (!nextKind) return;
        if (nextKind === 'image') {
          try {
            const picked = await pickImageFile();
            if (picked) setItemElement(it.id, picked);
          } catch (err) {
            announce(err.message || 'Could not load image.');
          }
          delete $('#editorBody').dataset.id;
          renderEditor();
          return;
        }
        const nextEl = createElementFromKind(nextKind, { title: el.title });
        setItemElement(it.id, nextEl);
        delete $('#editorBody').dataset.id;
        renderEditor();
      },
    },
    ...ELEMENT_CATALOG.map((k) =>
      h(
        'option',
        { value: k.id, selected: entry?.id === k.id },
        `${k.icon} ${k.label}`
      )
    )
  );

  const titleInput = h('input', {
    type: 'text',
    value: el.title || '',
    placeholder: entry?.defaultTitle || 'Element title',
    'aria-label': 'Element title',
    oninput: (e) => {
      const cur = state.doc.items.find((y) => y.id === it.id)?.element;
      if (!cur) return;
      setItemElement(it.id, { ...cur, title: e.target.value }, { coalesceKey: 'el-title:' + it.id });
    },
  });

  const removeBtn = h(
    'button',
    {
      type: 'button',
      onclick: () => {
        setItemElement(it.id, null);
        delete $('#editorBody').dataset.id;
        renderEditor();
      },
    },
    'Remove element'
  );

  const rows = [
    h('div', { class: 'el-inspector-row' }, h('label', {}, 'Element'), typeSel, removeBtn),
    h('div', { class: 'el-inspector-row' }, h('label', {}, 'Title'), titleInput),
  ];

  if (isImageType(el.type)) {
    const uploadBtn = h(
      'button',
      {
        type: 'button',
        onclick: async () => {
          try {
            const picked = await pickImageFile();
            if (!picked) return;
            setItemElement(it.id, { ...picked, title: el.title || picked.title });
            delete $('#editorBody').dataset.id;
            renderEditor();
          } catch (err) {
            announce(err.message || 'Could not load image.');
          }
        },
      },
      'Upload image…'
    );
    const urlInput = h('input', {
      type: 'url',
      value: el.encoding === 'uri' ? el.source : '',
      placeholder: 'or paste https:// image URL…',
      'aria-label': 'HTTPS image URL',
      onchange: (e) => {
        const u = e.target.value.trim();
        if (!u) return;
        const cur = state.doc.items.find((y) => y.id === it.id)?.element;
        if (!cur) return;
        setItemElement(it.id, { ...cur, encoding: 'uri', source: u });
        delete $('#editorBody').dataset.id;
        renderEditor();
      },
    });
    rows.push(h('div', { class: 'el-inspector-row' }, uploadBtn, urlInput));
  } else {
    const srcTa = h('textarea', {
      class: 'el-source-ta',
      'aria-label': 'Element source',
      placeholder: 'Enter element source…',
    });
    srcTa.value = el.source || '';
    srcTa.addEventListener('input', () => {
      const cur = state.doc.items.find((y) => y.id === it.id)?.element;
      if (!cur) return;
      const updated = { ...cur, source: srcTa.value };
      setItemElement(it.id, updated, { coalesceKey: 'el-src:' + it.id });
    });
    rows.push(srcTa);
  }

  rows.push(previewBox);
  return h('div', { class: 'el-inspector' }, ...rows);
}

export function renderEditor() {
  const doc = state.doc;
  // #editor is the dockable frame (ui/panel.js); content goes into #editorBody.
  const ed = $('#editor'),
    pane = $('#editorBody') || ed,
    it = doc.items.find((x) => x.id === state.detailsId);
  ed.classList.toggle('open', !!it);
  updatePanelTitle(it);
  if (!it) {
    dropSide();
    delete pane.dataset.id;
    return pane.replaceChildren();
  }
  if (!it.enc && pane.dataset.id === it.id && pane.contains(document.activeElement)) {
    if (document.activeElement.classList.contains('el-source-ta') && it.element) {
      const box = pane.querySelector('.el-preview-box');
      if (box) {
        box.innerHTML = renderElementHtml(it.element, {
          compact: false,
          remoteAllowed: isElementOriginAllowed,
        });
        wireElementConsentButtons(box, () => {
          delete pane.dataset.id;
          render();
        });
      }
      return;
    }
    if (document.activeElement.tagName === 'TEXTAREA') {
      const prev = pane.querySelector('.preview');
      if (prev) prev.innerHTML = renderMarkdown(it.content);
    }
    return; // keep focus and caret
  }
  dropSide();
  pane.dataset.id = it.id;
  let body;
  if (it.enc) {
    const text = plaintextOf(it);
    body =
      text == null
        ? [
            h('div', { class: 'preview locked' }, "🔒 This note's text is encrypted."),
            h(
              'div',
              { class: 'ai-strip' },
              h('button', { class: 'primary', onclick: () => unlock(it.id) }, 'Unlock…')
            ),
          ]
        : [
            h('div', { class: 'preview', html: renderMarkdown(text) }),
            h(
              'div',
              { class: 'ai-strip' },
              h('span', { class: 'muted' }, '🔓 Decrypted for this session (read-only)'),
              h('button', { onclick: () => lockItem(it.id) }, 'Lock'),
              h('button', { onclick: () => removeEncryption(it.id) }, 'Remove encryption to edit')
            ),
          ];
  } else {
    const sideMode = pane.dataset.mode || 'wysiwyg';
    const toggleBtn = h(
      'button',
      {
        type: 'button',
        class: 'editor-mode-toggle',
        onclick: () => {
          pane.dataset.mode = sideMode === 'wysiwyg' ? 'source' : 'wysiwyg';
          delete pane.dataset.id;
          renderEditor();
        },
      },
      sideMode === 'wysiwyg' ? 'Source code' : '✦ WYSIWYG'
    );

    const attachSel = !it.element
      ? h(
          'select',
          {
            class: 'editor-mode-toggle',
            'aria-label': 'Attach external element',
            onchange: async (e) => {
              const kind = e.target.value;
              e.target.value = '';
              if (!kind) return;
              if (kind === 'image') {
                try {
                  const picked = await pickImageFile();
                  if (picked) setItemElement(it.id, picked);
                } catch (err) {
                  announce(err.message || 'Could not load image.');
                }
              } else {
                setItemElement(it.id, createElementFromKind(kind));
              }
              delete pane.dataset.id;
              renderEditor();
            },
          },
          h('option', { value: '' }, '+ Attach element…'),
          ...ELEMENT_CATALOG.map((k) => h('option', { value: k.id }, `${k.icon} ${k.label}`))
        )
      : null;

    const modeBar = h(
      'div',
      { class: 'editor-mode-bar' },
      h(
        'span',
        { class: 'cell-editor-badge' },
        it.element
          ? 'Caption / Notes'
          : sideMode === 'wysiwyg'
            ? '✦ WYSIWYG'
            : 'Markdown source'
      ),
      h('span', { class: 'editor-mode-tools' }, attachSel, toggleBtn)
    );

    let editorContent;
    if (sideMode === 'wysiwyg') {
      const mount = h('div', { class: 'milkdown-side-container' });
      sideEd = createMilkdownEditor(mount, {
        defaultValue: it.content,
        inCell: false,
        autoFocus: false,
        onChange: (newContent) => {
          if (state.doc.items.find((y) => y.id === it.id)?.enc) return;
          commit(
            (D) => {
              const x = D.items.find((y) => y.id === it.id);
              if (!x) return;
              x.content = newContent;
              x.modified = now();
              if (x.provenance && !x.provenance.edited) x.provenance.edited = true;
            },
            { coalesceKey: 'edit:' + it.id }
          );
        },
      });
      editorContent = [modeBar, mount];
    } else {
      const ta = h('textarea', { 'aria-label': 'Note content (Markdown)' });
      ta.value = it.content;
      ta.addEventListener('input', () => {
        if (state.doc.items.find((y) => y.id === it.id)?.enc) return;
        commit(
          (D) => {
            const x = D.items.find((y) => y.id === it.id);
            if (!x) return;
            x.content = ta.value;
            x.modified = now();
            if (x.provenance && !x.provenance.edited) x.provenance.edited = true;
          },
          { coalesceKey: 'edit:' + it.id }
        );
      });
      editorContent = [
        modeBar,
        h('p', {}, ta),
        h('div', { class: 'preview', html: renderMarkdown(it.content) }),
      ];
    }

    body = [
      it.element ? buildElementInspector(it) : null,
      ...editorContent,
      h(
        'div',
        { class: 'ai-strip' },
        h('span', { class: 'muted' }, '✦ Agents:'),
        h('button', { onclick: () => openAgents('expander', 'note') }, 'Expand'),
        h('button', { onclick: () => openAgents('reducer', 'note') }, 'Reduce'),
        h('button', { onclick: () => openAgents('classifier', 'note') }, 'Classify…')
      ),
    ];
  }
  const dims = doc.dimensions.map((d) =>
    d.kind === 'date'
      ? h(
          'div',
          { class: 'dimrow' },
          attachNote(h('b', {}, d.name + ': '), () => d.note),
          itemBucket(d, it) || '—',
          h('span', { class: 'muted' }, ` (from ${d.source || 'created'})`)
        )
      : h(
          'div',
          { class: 'dimrow' },
          attachNote(h('b', {}, d.name + ': '), () => d.note),
          dimSelect(d, it)
        )
  );
  // placements in the current view (§10.5)
  const placements = [];
  const p = state.lastProj;
  if (p) {
    const v = activeView();
    for (const r of p.rowKeys)
      for (const c of p.colKeys) {
        const hit = p.cell(r, c).find((x) => x.item.id === it.id);
        if (hit)
          placements.push(
            h(
              'li',
              {},
              [
                v.rows.length ? headerLabel(v.rows, r) : null,
                v.cols.length ? headerLabel(v.cols, c) : null,
              ]
                .filter(Boolean)
                .join(' × ') || '(all)',
              hit.primary ? '' : h('span', { class: 'muted' }, ' (echo)')
            )
          );
      }
  }
  pane.replaceChildren(
    h(
      'div',
      {},
      h(
        'button',
        {
          onclick: () => closeDetails(),
        },
        '✕ close'
      ),
      ' ',
      it.enc ? null : h('button', { onclick: () => encryptItems([it.id]) }, '🔒 Encrypt'),
      ' ',
      h('button', { onclick: () => deleteItem(it.id) }, 'Delete note')
    ),
    ...body,
    h('h4', {}, 'Coordinates'),
    ...dims,
    h('h4', {}, 'Placements in this view'),
    placements.length
      ? h('ul', {}, placements)
      : h(
          'p',
          { class: 'muted' },
          'Not visible in this view (filtered, searched or unassigned hidden).'
        ),
    it.provenance
      ? h(
          'p',
          { class: 'muted' },
          `✦ Drafted by ${AGENTS[it.provenance.agent]?.name || it.provenance.agent} (${it.provenance.model || '?'})` +
            (it.provenance.edited ? ' · edited since' : '')
        )
      : null,
    h(
      'p',
      { class: 'muted' },
      `Created ${new Date(it.created).toLocaleString()} · modified ${new Date(it.modified).toLocaleString()}`
    )
  );
}
// One dropdown per non-date dimension: "—", each value, "+ New value…".
function dimSelect(d, it) {
  const cur = it.coords[d.id] || [];
  const opt = (value, label, selected) => h('option', { value, selected: !!selected }, label);
  const opts = [opt('', '—', !cur.length)];
  if (cur.length > 1)
    opts.push(
      opt(
        '__multi',
        '(multiple: ' +
          cur.map((v) => d.values.find((x) => x.id === v)?.label ?? '?').join(', ') +
          ')',
        true
      )
    );
  for (const v of d.values) opts.push(opt(v.id, v.label, cur.length === 1 && cur[0] === v.id));
  opts.push(opt('__new', '+ New value…'));
  const setCoord = (D, vid) => {
    const x = D.items.find((y) => y.id === it.id);
    if (!x) return;
    if (vid) x.coords[d.id] = [vid];
    else delete x.coords[d.id];
    x.modified = now();
  };
  return h(
    'select',
    {
      'aria-label': d.name,
      onchange: (e) => {
        const v = e.target.value;
        if (v === '__multi') return;
        if (v === '__new') {
          const label = prompt('New value for ' + d.name)?.trim();
          if (!label) return render();
          const ex = d.values.find((x) => x.label.toLowerCase() === label.toLowerCase());
          const id = ex ? ex.id : uid('v');
          return commit((D) => {
            const dd = D.dimensions.find((x) => x.id === d.id);
            if (!ex) dd.values.push({ id, label });
            setCoord(D, id);
          });
        }
        commit((D) => setCoord(D, v || null));
      },
    },
    opts
  );
}
