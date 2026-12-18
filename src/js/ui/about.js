// Accessible native <dialog> modals for About Rotor, Keyboard Shortcuts, and How It Works.
// Replaces legacy window.alert() Help dialogs and exposes live log-level & diagnostics export.
import { h } from '../util.js';
import { state } from '../state.js';
import { getTheme } from '../theme.js';
import { driveAvailable } from '../drive/index.js';
import {
  LOG_LEVELS,
  buildDiagnosticsReport,
  createLogger,
  getLogHistory,
  getLogLevel,
  setLogLevel,
} from '../logger.js';

const log = createLogger('about');
const MOD =
  typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl+';

const APP_VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.0.0';

const EMBLEM_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="36" height="36" aria-hidden="true">
  <defs>
    <linearGradient id="ro-bg" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#192040"/><stop offset="100%" stop-color="#070912"/></linearGradient>
    <linearGradient id="ro-top" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#8cf4ff"/><stop offset="100%" stop-color="#00b6ff"/></linearGradient>
    <linearGradient id="ro-left" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#9e92ff"/><stop offset="100%" stop-color="#604ef2"/></linearGradient>
    <linearGradient id="ro-right" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#ff80c2"/><stop offset="100%" stop-color="#e33088"/></linearGradient>
    <linearGradient id="ro-a1" x1="0%" y1="50%" x2="100%" y2="50%"><stop offset="0%" stop-color="#7a6eff"/><stop offset="100%" stop-color="#5ce8ff"/></linearGradient>
    <linearGradient id="ro-a2" x1="100%" y1="50%" x2="0%" y2="50%"><stop offset="0%" stop-color="#ff5ca8"/><stop offset="100%" stop-color="#968aff"/></linearGradient>
  </defs>
  <rect x="1" y="1" width="62" height="62" rx="14" fill="url(#ro-bg)" stroke="#35406b" stroke-width="2"/>
  <path d="M 11.9 16.3 A 25.5 25.5 0 0 1 49.1 13" fill="none" stroke="url(#ro-a1)" stroke-width="5" stroke-linecap="round"/>
  <path d="M 52.1 47.7 A 25.5 25.5 0 0 1 14.9 51" fill="none" stroke="url(#ro-a2)" stroke-width="5" stroke-linecap="round"/>
  <polygon points="32,29.8 17.9,21.7 32,13.6 46.1,21.7" fill="url(#ro-top)"/>
  <polygon points="30.1,33.1 16,25 16,41.2 30.1,49.3" fill="url(#ro-left)"/>
  <polygon points="33.9,33.1 48,25 48,41.2 33.9,49.3" fill="url(#ro-right)"/>
</svg>`;

const STANDARD_LINKS = [
  ['Cognotik Tools Portal', 'https://tools.cognotik.com', 'tools.cognotik.com'],
  ['Portal Companion Page', 'https://tools.cognotik.com/companion/rotor/', 'companion/rotor'],
  ['Source Code (GitHub)', 'https://github.com/SimiaCryptus/Rotor', 'SimiaCryptus/Rotor'],
  ['Report an Issue', 'https://github.com/SimiaCryptus/Rotor/issues', 'GitHub Issues'],
  ['Node.js CLI (rotor.mjs)', './rotor.mjs', 'Download rotor.mjs'],
  ['CLI & Agent Reference', './docs/cli.md', 'docs/cli.md'],
  ['Documentation', 'https://github.com/SimiaCryptus/Rotor/tree/main/docs', 'docs/ on GitHub'],
  ['Demo Series', 'https://tools.cognotik.com/tools/Rotor/demo/series/', 'Narrated walkthroughs'],
];

const SHORTCUT_GROUPS = [
  {
    title: 'Global',
    items: [
      [MOD + 'K or /', 'Open command palette'],
      ['N', 'Focus quick capture'],
      [MOD + 'T', 'Transpose rows and columns'],
      [MOD + 'Z / ' + MOD + 'Shift+Z', 'Undo / redo'],
      ['Alt+← / Alt+→', 'View history back / forward'],
      [MOD + 'S', 'Save notebook'],
      [MOD + 'J', 'Open AI agents'],
      ['1–9', 'Switch saved view'],
      ['?', 'Keyboard shortcuts'],
      ['Esc', 'Close dialog / deselect note'],
    ],
  },
  {
    title: 'Grid & Cards',
    items: [
      ['Arrow keys', 'Move between cells and notes'],
      ['Enter', 'Edit selected note inline or create in empty cell'],
      ['Double-click / Alt+Enter', 'Open consolidated note details editor'],
      [MOD + 'Shift+Arrows', 'Move note to neighbouring cell'],
      ['Backspace', 'Remove note from current cell'],
      ['Shift+Del', 'Delete note'],
    ],
  },
];

function extLink(href, text) {
  return h('a', { href, target: '_blank', rel: 'noopener noreferrer' }, text, ' ↗');
}

function showNativeDialog(id, title, bodyNodes, triggerEl) {
  const existing = document.getElementById(id);
  if (existing) {
    existing.close();
    existing.remove();
  }
  const returnFocusTo = triggerEl || document.activeElement;
  const closeBtn = h(
    'button',
    {
      type: 'button',
      class: 'rotor-dialog-close',
      'aria-label': 'Close dialog',
      onclick: () => dlg.close(),
    },
    '✕'
  );
  const dlg = h(
    'dialog',
    { id, class: 'rotor-dialog', 'aria-labelledby': `${id}-title` },
    h(
      'div',
      { class: 'rotor-dialog-head' },
      h('h2', { id: `${id}-title` }, title),
      closeBtn
    ),
    h('div', { class: 'rotor-dialog-body' }, ...bodyNodes)
  );
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) dlg.close();
  });
  dlg.addEventListener('close', () => {
    dlg.remove();
    if (returnFocusTo && typeof returnFocusTo.focus === 'function' && returnFocusTo.isConnected) {
      returnFocusTo.focus();
    }
  });
  document.body.append(dlg);
  dlg.showModal();
  closeBtn.focus();
  return dlg;
}

export function openAbout(triggerEl) {
  const levelSelect = h(
    'select',
    {
      id: 'aboutLogLevel',
      'aria-label': 'Console log level',
      onchange: (e) => {
        setLogLevel(e.target.value);
        log.info('Log level changed', { level: e.target.value });
      },
    },
    ...LOG_LEVELS.map((lvl) =>
      h('option', { value: lvl, selected: getLogLevel() === lvl }, lvl)
    )
  );

  const copyStatus = h('span', { class: 'muted about-copy-status', 'aria-live': 'polite' });
  const copyBtn = h(
    'button',
    {
      type: 'button',
      class: 'primary',
      onclick: () => {
        const doc = state.doc;
        const report = buildDiagnosticsReport({
          version: APP_VERSION,
          theme: getTheme(),
          driveMode: driveAvailable(),
          notebook: doc
            ? {
                format: doc.format,
                rev: doc.rev,
                items: doc.items.length,
                encryptedItems: doc.items.filter((i) => i.enc).length,
                dimensions: doc.dimensions.length,
                views: doc.views.length,
              }
            : null,
        });
        if (navigator.clipboard?.writeText) {
          navigator.clipboard
            .writeText(report)
            .then(() => {
              copyStatus.textContent = 'Copied to clipboard.';
              setTimeout(() => (copyStatus.textContent = ''), 3000);
            })
            .catch(() => {
              console.info('[Rotor:diagnostics]\n' + report);
              copyStatus.textContent = 'Clipboard unavailable — printed to console.';
            });
        } else {
          console.info('[Rotor:diagnostics]\n' + report);
          copyStatus.textContent = 'Clipboard unavailable — printed to console.';
        }
      },
    },
    `Copy Diagnostics (${getLogHistory().length} logs)`
  );

  const identity = h(
    'div',
    { class: 'about-identity' },
    h('div', { class: 'about-emblem', html: EMBLEM_SVG }),
    h(
      'div',
      {},
      h(
        'div',
        { class: 'about-title-row' },
        h('strong', {}, 'Rotor'),
        h('span', { class: 'about-badge' }, `v${APP_VERSION}`),
        h('span', { class: 'about-badge' }, 'Apache-2.0')
      ),
      h(
        'p',
        { class: 'about-summary' },
        'A single-file, local-first multi-dimensional notebook. Rotate dimensions across rows, columns, and filters and edit directly inside any projection.'
      )
    )
  );

  const privacy = h(
    'section',
    { class: 'about-section' },
    h('h3', {}, 'Privacy & Local-First'),
    h(
      'p',
      { class: 'about-note' },
      'Runs 100% locally in your browser with no account required. Notebooks save to browser storage and portable .rotor / .rotor.html files. Optional per-note AES-256-GCM encryption keeps passwords and plaintext strictly in memory; encrypted notes are never sent to optional AI agents.'
    )
  );

  const links = h(
    'section',
    { class: 'about-section' },
    h('h3', {}, 'Links & Resources'),
    h(
      'dl',
      { class: 'about-links' },
      ...STANDARD_LINKS.flatMap(([label, href, text]) => [
        h('dt', {}, label),
        h('dd', {}, extLink(href, text)),
      ])
    )
  );

  const diagnostics = h(
    'section',
    { class: 'about-section' },
    h('h3', {}, 'Runtime & Diagnostics'),
    h(
      'div',
      { class: 'about-diag-row' },
      h('label', { for: 'aboutLogLevel' }, 'Log level'),
      levelSelect,
      copyBtn
    ),
    copyStatus,
    h(
      'p',
      { class: 'about-note muted' },
      'Tip: append ',
      h('code', {}, '?log=debug'),
      ' or ',
      h('code', {}, '?debug'),
      ' to the URL to enable verbose console logging at startup.'
    ),
    h(
      'p',
      { class: 'about-note muted' },
      'Built with Web Crypto API, Milkdown, esbuild, and ThemeCAD.'
    )
  );

  showNativeDialog('aboutDialog', 'About Rotor', [identity, privacy, links, diagnostics], triggerEl);
}

export function openShortcuts(triggerEl) {
  const sections = SHORTCUT_GROUPS.map((group) =>
    h(
      'section',
      { class: 'about-section' },
      h('h3', {}, group.title),
      h(
        'table',
        { class: 'shortcuts-table' },
        h(
          'tbody',
          {},
          ...group.items.map(([keys, desc]) =>
            h('tr', {}, h('th', { scope: 'row' }, h('kbd', {}, keys)), h('td', {}, desc))
          )
        )
      )
    )
  );
  showNativeDialog('shortcutsDialog', 'Keyboard Shortcuts', sections, triggerEl);
}

export function openHowItWorks(triggerEl) {
  const body = [
    h(
      'section',
      { class: 'about-section' },
      h('h3', {}, 'The Cube Principle'),
      h(
        'p',
        { class: 'about-note' },
        'Each note has values on named dimensions (such as Topic, Status, or Week). There is only one copy of your notes; every grid view is a writable projection.'
      )
    ),
    h(
      'section',
      { class: 'about-section' },
      h('h3', {}, 'Rotating & Editing'),
      h(
        'ul',
        { class: 'about-list' },
        h(
          'li',
          {},
          'Drag dimension chips between Rows, Columns, and Filter shelves—or use the Dimensions menu—to view your notes from different angles.'
        ),
        h(
          'li',
          {},
          'Click any card to edit it inline with lightweight WYSIWYG, or double-click to open the consolidated details editor (coordinates, source mode, AI agents, and encryption).'
        ),
        h(
          'li',
          {},
          'Double-click empty space in a cell to create a note with that cell’s coordinates automatically.'
        ),
        h(
          'li',
          {},
          'Drag a card to another cell to update only the visible dimensions, or Alt-drag to add coordinates (creating an echo ↺).'
        ),
        h(
          'li',
          {},
          'Press N for quick capture (e.g. "Call Bob topic:finance status:open") or / for the command palette.'
        )
      )
    ),
  ];
  showNativeDialog('howItWorksDialog', 'How Rotor Works', body, triggerEl);
}
