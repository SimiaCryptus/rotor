// Item editor panel (#editor): floating, resizable, dockable left / right / bottom.
// Layout is a UI preference stored per browser, never part of the notebook.
import { $, h } from '../util.js';
import { state } from '../state.js';
import { render } from './render.js';
import { KEY, DEF, DOCKS, parsePanelState } from './panel-state.js';

export { KEY, DEF, parsePanelState };

const MIN_W = 280,
  MIN_H = 200,
  MIN_BOTTOM = 160;
const EDGES = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'];
const CARDINAL_EDGES = ['n', 's', 'e', 'w'];
const clamp = (v, a, b) => Math.max(a, Math.min(Math.max(a, b), v));

let L = null,
  ed = null,
  btns = [],
  handleEls = new Map(),
  resizeRaf = 0;

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEF };
    return parsePanelState(JSON.parse(raw));
  } catch {
    try {
      localStorage.removeItem(KEY);
    } catch {}
    return { ...DEF };
  }
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(L));
  } catch {}
}

function getBounds() {
  const vw = typeof innerWidth === 'number' ? innerWidth : 1280;
  const vh = typeof innerHeight === 'number' ? innerHeight : 800;
  return {
    vw,
    vh,
    maxSide: Math.max(MIN_W, Math.round(vw * 0.7)),
    maxBottom: Math.max(MIN_BOTTOM, Math.round(vh * 0.75)),
    maxFloatW: Math.max(MIN_W, vw - 16),
    maxFloatH: Math.max(MIN_H, vh - 16),
  };
}

function updateHandleAccessibility(bounds, shown) {
  const d = L.dock;
  const activeEdge =
    d === 'right' ? 'w' : d === 'left' ? 'e' : d === 'bottom' ? 'n' : null;

  for (const [edge, el] of handleEls.entries()) {
    const isCardinal = CARDINAL_EDGES.includes(edge);
    const isInteractive = d === 'float' ? isCardinal : edge === activeEdge;
    if (isInteractive) {
      const vertical = edge === 'e' || edge === 'w';
      el.removeAttribute('aria-hidden');
      el.setAttribute('role', 'separator');
      el.setAttribute('aria-orientation', vertical ? 'vertical' : 'horizontal');
      el.setAttribute('aria-label', 'Resize inspector');
      el.setAttribute('tabindex', '0');
      if (d === 'float') {
        el.setAttribute('aria-valuemin', String(vertical ? MIN_W : MIN_H));
        el.setAttribute('aria-valuemax', String(vertical ? bounds.maxFloatW : bounds.maxFloatH));
        el.setAttribute('aria-valuenow', String(Math.round(vertical ? shown.w : shown.h)));
      } else if (d === 'bottom') {
        el.setAttribute('aria-valuemin', String(MIN_BOTTOM));
        el.setAttribute('aria-valuemax', String(bounds.maxBottom));
        el.setAttribute('aria-valuenow', String(Math.round(shown.bottom)));
      } else {
        el.setAttribute('aria-valuemin', String(MIN_W));
        el.setAttribute('aria-valuemax', String(bounds.maxSide));
        el.setAttribute('aria-valuenow', String(Math.round(shown.side)));
      }
    } else {
      el.setAttribute('aria-hidden', 'true');
      el.removeAttribute('role');
      el.removeAttribute('aria-orientation');
      el.removeAttribute('aria-label');
      el.removeAttribute('tabindex');
      el.removeAttribute('aria-valuemin');
      el.removeAttribute('aria-valuemax');
      el.removeAttribute('aria-valuenow');
    }
  }
}

export function applyPanel() {
  if (!ed || !L) return;
  const d = L.dock;
  const bounds = getBounds();
  ed.dataset.dock = d;
  document.body.dataset.edDock = d;
  Object.assign(ed.style, { left: '', top: '', width: '', height: '' });
  const shown = { w: L.w, h: L.h, side: L.side, bottom: L.bottom };
  if (d === 'float') {
    const W = clamp(L.w, MIN_W, bounds.maxFloatW);
    const H = clamp(L.h, MIN_H, bounds.maxFloatH);
    const x = clamp(L.x ?? bounds.vw - W - 24, 80 - W, bounds.vw - 80);
    const y = clamp(L.y ?? 72, 0, Math.max(0, bounds.vh - 40));
    shown.w = W;
    shown.h = H;
    Object.assign(ed.style, { left: x + 'px', top: y + 'px', width: W + 'px', height: H + 'px' });
  } else if (d === 'bottom') {
    const H = Math.round(clamp(L.bottom, MIN_BOTTOM, bounds.maxBottom));
    shown.bottom = H;
    ed.style.height = H + 'px';
  } else {
    const W = Math.round(clamp(L.side, MIN_W, bounds.maxSide));
    shown.side = W;
    ed.style.width = W + 'px';
  }
  updateHandleAccessibility(bounds, shown);
  for (const b of btns) b.setAttribute('aria-pressed', String(b.dataset.dock === d));
}

export function setPanelDock(d) {
  if (!L || !DOCKS.includes(d)) return;
  if (d !== 'float') L.lastDock = d;
  L.dock = d;
  save();
  applyPanel();
}

export function resetPanelLayout() {
  L = { ...DEF };
  try {
    localStorage.removeItem(KEY);
  } catch {}
  applyPanel();
}

function resetEdgeSize() {
  if (!L) return;
  if (L.dock === 'float') {
    L.w = DEF.w;
    L.h = DEF.h;
  } else if (L.dock === 'bottom') {
    L.bottom = DEF.bottom;
  } else {
    L.side = DEF.side;
  }
  save();
  applyPanel();
}

function drag(el, e, bodyClass, onMove, onEnd) {
  e.preventDefault();
  e.stopPropagation();
  el.setPointerCapture?.(e.pointerId);
  document.body.classList.add(bodyClass, 'fe-dragging');
  const end = () => {
    el.removeEventListener('pointermove', onMove);
    el.removeEventListener('pointerup', end);
    el.removeEventListener('pointercancel', end);
    document.body.classList.remove(bodyClass, 'fe-dragging');
    onEnd?.();
    save();
    applyPanel();
  };
  el.addEventListener('pointermove', onMove);
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
}

function startMove(e) {
  if (e.button !== 0 || e.target.closest('button')) return;
  const head = e.currentTarget;
  const sx = e.clientX,
    sy = e.clientY;
  let dragging = false;
  let ox = 0,
    oy = 0;
  let hint = null;
  let target = null;

  e.preventDefault();
  e.stopPropagation();
  head.setPointerCapture?.(e.pointerId);

  const move = (ev) => {
    if (!dragging) {
      if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 6) return;
      dragging = true;
      if (L.dock !== 'float') {
        const bounds = getBounds();
        const W = clamp(L.w, MIN_W, bounds.maxFloatW);
        L.dock = 'float';
        L.x = ev.clientX - W / 2;
        L.y = Math.max(0, ev.clientY - 14);
        applyPanel();
      }
      const r = ed.getBoundingClientRect();
      ox = ev.clientX - r.left;
      oy = ev.clientY - r.top;
      hint = h('div', { class: 'fe-dockhint', hidden: true });
      document.body.append(hint);
      ed.classList.add('ed-moving');
      document.body.classList.add('is-dragging', 'fe-dragging');
    }
    L.x = ev.clientX - ox;
    L.y = ev.clientY - oy;
    applyPanel();
    const E = 24;
    target =
      ev.clientX <= E
        ? 'left'
        : ev.clientX >= innerWidth - E
          ? 'right'
          : ev.clientY >= innerHeight - E
            ? 'bottom'
            : null;
    hint.hidden = !target;
    if (target) hint.dataset.dock = target;
  };
  const end = () => {
    head.removeEventListener('pointermove', move);
    head.removeEventListener('pointerup', end);
    head.removeEventListener('pointercancel', end);
    if (!dragging) return;
    document.body.classList.remove('is-dragging', 'fe-dragging');
    hint?.remove();
    ed.classList.remove('ed-moving');
    if (target) {
      L.lastDock = target;
      L.dock = target;
    }
    save();
    applyPanel();
  };
  head.addEventListener('pointermove', move);
  head.addEventListener('pointerup', end);
  head.addEventListener('pointercancel', end);
}

function startResize(e, el) {
  if (e.button !== 0) return;
  const edge = el.dataset.edge,
    r = ed.getBoundingClientRect(),
    sx = e.clientX,
    sy = e.clientY;
  el.classList.add('is-active');
  drag(
    el,
    e,
    'is-resizing',
    (ev) => {
      const dx = ev.clientX - sx,
        dy = ev.clientY - sy;
      if (L.dock === 'float') {
        let width = r.width,
          height = r.height;
        if (edge.includes('e')) width = r.width + dx;
        if (edge.includes('w')) width = r.width - dx;
        if (edge.includes('s')) height = r.height + dy;
        if (edge.includes('n')) height = r.height - dy;
        width = clamp(width, MIN_W, innerWidth);
        height = clamp(height, MIN_H, innerHeight);
        L.x = edge.includes('w') ? r.right - width : r.left;
        L.y = Math.max(0, edge.includes('n') ? r.bottom - height : r.top);
        L.w = width;
        L.h = height;
      } else if (L.dock === 'left') L.side = r.width + dx;
      else if (L.dock === 'right') L.side = r.width - dx;
      else L.bottom = r.height - dy;
      applyPanel();
    },
    () => {
      el.classList.remove('is-active');
      const bounds = getBounds();
      if (L.dock === 'bottom') L.bottom = Math.round(clamp(L.bottom, MIN_BOTTOM, bounds.maxBottom));
      else if (L.dock !== 'float') L.side = Math.round(clamp(L.side, MIN_W, bounds.maxSide));
    }
  );
}

function onHandleKeydown(e, edge) {
  if (!L) return;
  if (e.key === 'Enter') {
    e.preventDefault();
    e.stopPropagation();
    resetEdgeSize();
    return;
  }
  const step = e.shiftKey ? 64 : 16;
  const bounds = getBounds();
  let handled = false;
  if (L.dock === 'right' && edge === 'w') {
    if (e.key === 'ArrowLeft') {
      L.side = Math.round(clamp(L.side, MIN_W, bounds.maxSide) + step);
      handled = true;
    } else if (e.key === 'ArrowRight') {
      L.side = Math.round(clamp(L.side, MIN_W, bounds.maxSide) - step);
      handled = true;
    }
    if (handled) L.side = Math.round(clamp(L.side, MIN_W, bounds.maxSide));
  } else if (L.dock === 'left' && edge === 'e') {
    if (e.key === 'ArrowRight') {
      L.side = Math.round(clamp(L.side, MIN_W, bounds.maxSide) + step);
      handled = true;
    } else if (e.key === 'ArrowLeft') {
      L.side = Math.round(clamp(L.side, MIN_W, bounds.maxSide) - step);
      handled = true;
    }
    if (handled) L.side = Math.round(clamp(L.side, MIN_W, bounds.maxSide));
  } else if (L.dock === 'bottom' && edge === 'n') {
    if (e.key === 'ArrowUp') {
      L.bottom = Math.round(clamp(L.bottom, MIN_BOTTOM, bounds.maxBottom) + step);
      handled = true;
    } else if (e.key === 'ArrowDown') {
      L.bottom = Math.round(clamp(L.bottom, MIN_BOTTOM, bounds.maxBottom) - step);
      handled = true;
    }
    if (handled) L.bottom = Math.round(clamp(L.bottom, MIN_BOTTOM, bounds.maxBottom));
  } else if (L.dock === 'float') {
    const curW = clamp(L.w, MIN_W, bounds.maxFloatW);
    const curH = clamp(L.h, MIN_H, bounds.maxFloatH);
    const curX = L.x ?? bounds.vw - curW - 24;
    const curY = L.y ?? 72;
    if (edge === 'e' && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
      L.w = clamp(curW + (e.key === 'ArrowRight' ? step : -step), MIN_W, bounds.maxFloatW);
      handled = true;
    } else if (edge === 'w' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      const nextW = clamp(curW + (e.key === 'ArrowLeft' ? step : -step), MIN_W, bounds.maxFloatW);
      L.x = curX - (nextW - curW);
      L.w = nextW;
      handled = true;
    } else if (edge === 's' && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      L.h = clamp(curH + (e.key === 'ArrowDown' ? step : -step), MIN_H, bounds.maxFloatH);
      handled = true;
    } else if (edge === 'n' && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      const nextH = clamp(curH + (e.key === 'ArrowUp' ? step : -step), MIN_H, bounds.maxFloatH);
      L.y = Math.max(0, curY - (nextH - curH));
      L.h = nextH;
      handled = true;
    }
  }
  if (!handled) return;
  e.preventDefault();
  e.stopPropagation();
  save();
  applyPanel();
}

function onWindowResize() {
  if (resizeRaf) return;
  resizeRaf = requestAnimationFrame(() => {
    resizeRaf = 0;
    applyPanel();
  });
}

// Must run before the first render: renderEditor() draws into #editorBody.
export function initPanel() {
  ed = $('#editor');
  if (!ed || ed.querySelector('#editorBody')) return;
  L = load();
  btns = [
    ['float', '❐', 'Float'],
    ['left', '◧', 'Dock left'],
    ['bottom', '⬓', 'Dock bottom'],
    ['right', '◨', 'Dock right'],
  ].map(([d, icon, label]) =>
    h(
      'button',
      {
        type: 'button',
        class: 'ed-dockbtn',
        'data-dock': d,
        title: label,
        'aria-label': label,
        onclick: () => setPanelDock(d),
      },
      icon
    )
  );
  const resetBtn = h(
    'button',
    {
      type: 'button',
      class: 'ed-resetbtn',
      title: 'Reset layout',
      'aria-label': 'Reset layout',
      onclick: resetPanelLayout,
    },
    '↺'
  );
  const closeBtn = h(
    'button',
    {
      type: 'button',
      class: 'ed-closebtn',
      title: 'Close details editor (Esc)',
      'aria-label': 'Close details editor',
      onclick: () => {
        const id = state.detailsId;
        state.detailsId = null;
        render();
        if (id) document.querySelector(`.card[data-id="${CSS.escape(id)}"]`)?.focus();
      },
    },
    '✕'
  );
  const head = h(
    'div',
    {
      class: 'ed-head',
      title: 'Drag to move · drop on a screen edge to dock · double-click to dock/float',
    },
    h('span', { class: 'fe-grip', 'aria-hidden': 'true' }, '⠿'),
    h('span', { class: 'ed-title', id: 'editorTitle' }, 'Note Details'),
    h('div', { class: 'ed-tools' }, ...btns, resetBtn, closeBtn)
  );
  head.addEventListener('pointerdown', startMove);
  head.addEventListener('dblclick', (e) => {
    if (e.target.closest('button')) return;
    setPanelDock(L.dock === 'float' ? L.lastDock || 'right' : 'float');
  });
  handleEls = new Map();
  const handles = EDGES.map((edge) => {
    const el = h('div', { class: 'ed-rz', 'data-edge': edge, 'aria-hidden': 'true' });
    el.addEventListener('pointerdown', (e) => startResize(e, el));
    el.addEventListener('dblclick', (e) => {
      e.preventDefault();
      e.stopPropagation();
      resetEdgeSize();
    });
    el.addEventListener('keydown', (e) => onHandleKeydown(e, edge));
    handleEls.set(edge, el);
    return el;
  });
  ed.replaceChildren(head, h('div', { id: 'editorBody' }), ...handles);
  // Esc anywhere inside the panel dismisses it (unless e.g. Crepe's menu consumed it).
  ed.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.defaultPrevented) return;
    e.preventDefault();
    e.stopPropagation();
    const id = state.detailsId;
    state.detailsId = null;
    render();
    if (id) document.querySelector(`.card[data-id="${CSS.escape(id)}"]`)?.focus();
  });
  applyPanel();
  addEventListener('resize', onWindowResize);
}
