import {
  cryptoAvailable,
  defaultCss,
  defineElement,
  deriveKey,
  encryptWith,
  mount,
  renderToHtml,
  starterDoc,
  version,
} from './rotor.js';

defineElement();

const verEl = document.getElementById('version');
if (verEl) verEl.textContent = `v${version}`;

// Adopt defaultCss for the static renderToHtml() section
if (
  typeof CSSStyleSheet !== 'undefined' &&
  typeof CSSStyleSheet.prototype.replaceSync === 'function'
) {
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(defaultCss);
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
}

// Theme buttons for <rotor-view id="demo-element">
const demoEl = document.getElementById('demo-element');
for (const btn of document.querySelectorAll('.theme-btn')) {
  btn.addEventListener('click', () => {
    const theme = btn.dataset.theme || 'auto';
    demoEl?.setAttribute('theme', theme);
    for (const b of document.querySelectorAll('.theme-btn')) {
      b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
    }
  });
}

// Programmatic mount() demo with an AES-256-GCM encrypted note
const eventLog = document.getElementById('event-log');
const logEvent = (msg) => {
  if (eventLog) eventLog.textContent = msg;
};

async function initMountDemo() {
  const doc = starterDoc();
  doc.title = 'Programmatic Mount Demo';
  if (cryptoAvailable()) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const key = await deriveKey('rotor-demo', salt, 10000);
    const enc = await encryptWith(
      key,
      salt,
      10000,
      '**Decrypted!** Keys stay strictly in memory and are cleared by `forgetKeys()`.'
    );
    doc.items.push({
      id: 'i_secret',
      content: '',
      enc,
      coords: { d_topic: ['v_ai'], d_status: ['v_done'] },
      created: new Date().toISOString(),
      modified: new Date().toISOString(),
    });
  }

  const target = document.getElementById('mount-target');
  if (!target) return;
  const view = mount(target, doc, {
    onChange: (st) =>
      logEvent(
        `change · notes=${st.projection.total}, mode=${st.cellMode}, locked=${st.lockedCount}`
      ),
    onRotate: (ev) => logEvent(`rotate · rows=[${ev.rows.join(',')}] cols=[${ev.cols.join(',')}]`),
    onSelect: (ev) => logEvent(`select · item=${ev.item.id}`),
  });

  document.getElementById('btn-transpose')?.addEventListener('click', () => view.transpose());
  document.getElementById('btn-count')?.addEventListener('click', () => view.setCellMode('count'));
  document.getElementById('btn-stack')?.addEventListener('click', () => view.setCellMode('stack'));
  document
    .getElementById('btn-unlock')
    ?.addEventListener('click', () => void view.unlock('rotor-demo'));
  document.getElementById('btn-lock')?.addEventListener('click', () => view.forgetKeys());
}

void initMountDemo();

// Static renderToHtml() demo
const staticTarget = document.getElementById('static-target');
if (staticTarget) {
  staticTarget.innerHTML = renderToHtml(starterDoc(), { cellMode: 'list' });
}
