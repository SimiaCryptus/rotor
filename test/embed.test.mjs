import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  starterDoc,
  deriveKey,
  encryptWith,
  newSalt,
  parseRotorSource,
  renderToHtml,
  parseOriginRule,
  parsePermissionsMeta,
  mergePermissions,
  createPermissionPolicy,
  dedent,
  mount,
  defineElement,
  defaultCss,
  themeCss,
} from '../src/js/embed/index.js';

// Minimal DOM shim for Node unit tests of mount() and <rotor-view>.
function createFakeDocument() {
  class FakeElement {
    constructor(tag, ownerDocument) {
      this.tagName = tag.toUpperCase();
      this.ownerDocument = ownerDocument;
      this.attributes = new Map();
      this.children = [];
      this.listeners = new Map();
      this.parentNode = null;
      this.className = '';
      this.textContent = '';
      this.innerHTML = '';
      this.value = '';
      this.shadowRoot = null;
      this.classList = {
        add: (c) => {
          const set = new Set(this.className.split(/\s+/).filter(Boolean));
          set.add(c);
          this.className = [...set].join(' ');
        },
        remove: (c) => {
          const set = new Set(this.className.split(/\s+/).filter(Boolean));
          set.delete(c);
          this.className = [...set].join(' ');
        },
      };
    }
    setAttribute(k, v) {
      const val = String(v);
      this.attributes.set(k, val);
      if (k === 'class') this.className = val;
      if (k === 'value') this.value = val;
    }
    getAttribute(k) {
      return this.attributes.has(k) ? this.attributes.get(k) : null;
    }
    hasAttribute(k) {
      return this.attributes.has(k);
    }
    addEventListener(type, fn) {
      if (!this.listeners.has(type)) this.listeners.set(type, []);
      this.listeners.get(type).push(fn);
    }
    dispatchEvent(ev) {
      for (const fn of this.listeners.get(ev.type) || []) fn(ev);
      return true;
    }
    appendChild(child) {
      if (typeof child === 'string') {
        this.textContent += child;
        return child;
      }
      child.parentNode = this;
      this.children.push(child);
      return child;
    }
    append(...nodes) {
      for (const n of nodes) this.appendChild(n);
    }
    replaceChildren(...nodes) {
      for (const c of this.children) c.parentNode = null;
      this.children = [];
      this.textContent = '';
      this.append(...nodes);
    }
    remove() {
      if (!this.parentNode) return;
      const idx = this.parentNode.children.indexOf(this);
      if (idx >= 0) this.parentNode.children.splice(idx, 1);
      this.parentNode = null;
    }
    attachShadow() {
      const root = new FakeElement('#shadow-root', this.ownerDocument);
      this.shadowRoot = root;
      return root;
    }
    querySelector(sel) {
      if (sel.includes('script[')) {
        return this.children.find((c) => c.tagName === 'SCRIPT') || null;
      }
      return null;
    }
    querySelectorAll() {
      return [];
    }
  }

  const fakeDoc = {
    baseURI: 'https://host.example.com/page.html',
    createElement(tag) {
      return new FakeElement(tag, fakeDoc);
    },
    querySelectorAll() {
      return [];
    },
  };
  return { fakeDoc, FakeElement };
}

describe('Rotor source parsing & static HTML rendering (embed/html.js)', () => {
  it('parseRotorSource accepts doc objects, JSON strings, .rotor.html, and starter fallback', () => {
    const doc = starterDoc();
    const fromObj = parseRotorSource(doc);
    assert.equal(fromObj.title, doc.title);
    assert.notEqual(fromObj, doc);

    const fromJson = parseRotorSource(JSON.stringify(doc));
    assert.equal(fromJson.items.length, doc.items.length);

    const html = `<!doctype html><html><body><script type="application/json" id="rotor-data">${JSON.stringify(doc)}</script></body></html>`;
    const fromHtml = parseRotorSource(html);
    assert.equal(fromHtml.id, doc.id);

    const fromStarter = parseRotorSource('', { fallbackStarter: true });
    assert.equal(fromStarter.format, 'rotor/1');

    assert.throws(() => parseRotorSource(''), /Empty Rotor document/);
    assert.throws(() => parseRotorSource('<html><body>no data</body></html>'), /no embedded rotor-data/);
  });

  it('renderToHtml renders stack, list, count modes and escapes raw HTML safely', () => {
    const doc = starterDoc();
    doc.items.push({
      id: 'i_xss',
      content: '<img src=x onerror=alert(1)> **safe**',
      coords: { d_topic: ['v_ai'], d_status: ['v_open'] },
      created: '2026-12-01T00:00:00Z',
      modified: '2026-12-01T00:00:00Z',
    });

    const stackHtml = renderToHtml(doc);
    assert.ok(stackHtml.includes('&lt;img src=x onerror=alert(1)&gt;'));
    assert.ok(!stackHtml.includes('<img src=x'));
    assert.ok(stackHtml.includes('<strong>safe</strong>'));
    assert.ok(stackHtml.includes('rv-echo'));

    const listHtml = renderToHtml(doc, { cellMode: 'list' });
    assert.ok(listHtml.includes('rv-card-line'));

    const countHtml = renderToHtml(doc, { cellMode: 'count' });
    assert.ok(countHtml.includes('rv-cell-count'));
    assert.ok(countHtml.includes('--rv-heat:'));
  });

  it('renderToHtml renders encrypted items as locked placeholders', () => {
    const doc = starterDoc();
    doc.items.push({
      id: 'i_enc',
      content: '',
      enc: { v: 1, alg: 'AES-GCM', kdf: 'PBKDF2-SHA256', iter: 1000, salt: 'AA==', iv: 'AA==', ct: 'AA==' },
      coords: { d_topic: ['v_ai'], d_status: ['v_done'] },
      created: '2026-12-01T00:00:00Z',
      modified: '2026-12-01T00:00:00Z',
    });
    const html = renderToHtml(doc);
    assert.ok(html.includes('data-locked="true"'));
    assert.ok(html.includes('Encrypted note'));
  });
});

describe('Rotor embed permission policy (embed/permissions.js)', () => {
  it('fails closed by default and allows matching exact, self, and wildcard origins', () => {
    const policy = createPermissionPolicy(
      { allowFetch: ['self', 'https://*.cognotik.com'], logLevel: 'silent' },
      { selfOrigin: 'https://host.example.com' }
    );

    assert.equal(policy.checkFetch('https://evil.example.org/a.rotor').allowed, false);
    assert.equal(policy.checkFetch('https://host.example.com/a.rotor').allowed, true);
    assert.equal(policy.checkFetch('/local.rotor', 'https://host.example.com/app/').allowed, true);
    assert.equal(policy.checkFetch('https://rotor.cognotik.com/n.rotor').allowed, true);
    assert.equal(policy.checkFetch('http://rotor.cognotik.com/n.rotor').allowed, false);

    policy.allowOrigin('https://partner.example.net');
    assert.equal(policy.checkFetch('https://partner.example.net/x.rotor').allowed, true);
    policy.revokeOrigin('https://partner.example.net');
    assert.equal(policy.checkFetch('https://partner.example.net/x.rotor').allowed, false);
  });

  it('parses meta directives and merges layered configs', () => {
    const parsed = parsePermissionsMeta(
      'allow-origins self https://a.example; allow-fetch https://b.example; log-level debug'
    );
    assert.deepEqual(parsed.allowOrigins, ['self', 'https://a.example']);
    assert.deepEqual(parsed.allowFetch, ['https://b.example']);
    assert.equal(parsed.logLevel, 'debug');

    const merged = mergePermissions(parsed, { allowFetch: ['https://c.example'], logLevel: 'silent' });
    assert.deepEqual(merged.allowFetch, ['https://b.example', 'https://c.example']);
    assert.equal(merged.logLevel, 'silent');
    assert.equal(parseOriginRule('not-a-url').ok, false);
  });
});

describe('Rotor live mount() view & multi-instance isolation (embed/view.js)', () => {
  it('isolates multiple mounted instances and supports rotation, search, and editing', () => {
    const { fakeDoc } = createFakeDocument();
    const targetA = fakeDoc.createElement('div');
    const targetB = fakeDoc.createElement('div');

    const docA = starterDoc();
    docA.title = 'Notebook A';
    const docB = starterDoc();
    docB.title = 'Notebook B';

    let rotateCount = 0;
    const viewA = mount(targetA, docA, {
      editable: true,
      logLevel: 'silent',
      onRotate: () => rotateCount++,
    });
    const viewB = mount(targetB, docB, { logLevel: 'silent' });

    assert.equal(viewA.getDoc().title, 'Notebook A');
    assert.equal(viewB.getDoc().title, 'Notebook B');

    viewA.transpose();
    assert.equal(rotateCount, 1);
    assert.deepEqual(viewA.getState().activeView.rows, ['d_status']);
    assert.deepEqual(viewB.getState().activeView.rows, ['d_topic']);

    const added = viewA.addItem('New embedded note', { d_topic: ['v_ai'], d_status: ['v_done'] });
    assert.ok(added.id.startsWith('i_'));
    assert.equal(viewA.getDoc().items.length, docA.items.length + 1);
    assert.equal(viewB.getDoc().items.length, docB.items.length);

    assert.equal(
      viewA.moveItem(added.id, { d_status: 'v_done' }, { d_status: 'v_open' }),
      true
    );
    const moved = viewA.getDoc().items.find((i) => i.id === added.id);
    assert.deepEqual(moved.coords.d_status, ['v_open']);

    viewA.setSearch('New embedded');
    assert.equal(viewA.getState().projection.total, 1);

    assert.equal(viewA.deleteItem(added.id), true);
    viewA.destroy();
    viewB.destroy();
    assert.equal(targetA.children.length, 0);
  });

  it('unlocks AES-256-GCM encrypted notes in memory and clears them on forgetKeys()', async () => {
    const { fakeDoc } = createFakeDocument();
    const target = fakeDoc.createElement('div');
    const doc = starterDoc();
    const salt = newSalt();
    const key = await deriveKey('secret-pass', salt, 1000);
    const enc = await encryptWith(key, salt, 1000, 'Top secret content');
    doc.items.push({
      id: 'i_secret',
      content: '',
      enc,
      coords: { d_topic: ['v_ai'], d_status: ['v_open'] },
      created: '2026-12-01T00:00:00Z',
      modified: '2026-12-01T00:00:00Z',
    });

    const view = mount(target, doc, { logLevel: 'silent' });
    assert.equal(view.getState().lockedCount, 1);
    assert.equal(await view.unlock('wrong-pass'), 0);
    assert.equal(view.getState().lockedCount, 1);
    assert.equal(await view.unlock('secret-pass'), 1);
    assert.equal(view.getState().lockedCount, 0);

    view.forgetKeys();
    assert.equal(view.getState().lockedCount, 1);
    view.destroy();
  });

  it('enforces fail-closed remote src fetching', async () => {
    const { fakeDoc } = createFakeDocument();
    const target = fakeDoc.createElement('div');
    let fetched = false;
    const fakeFetch = async () => {
      fetched = true;
      return { ok: true, text: async () => JSON.stringify(starterDoc()) };
    };

    const view = mount(target, null, { fetch: fakeFetch, logLevel: 'silent' });
    assert.equal(await view.loadUrl('https://untrusted.example/doc.rotor'), false);
    assert.equal(fetched, false);
    assert.ok(view.getState().error.includes('not allowed'));

    view.allowOrigin('https://trusted.example');
    assert.equal(await view.loadUrl('https://trusted.example/doc.rotor'), true);
    assert.equal(fetched, true);
    assert.equal(view.getState().error, null);
    assert.equal(view.getDoc().format, 'rotor/1');
    view.destroy();
  });
});

describe('Rotor <rotor-view> custom element & exports', () => {
  it('defineElement registers idempotently and mounts inline JSON script', () => {
    const { fakeDoc, FakeElement } = createFakeDocument();
    const registry = new Map();
    const prevCE = globalThis.customElements;
    const prevHE = globalThis.HTMLElement;
    const prevDoc = globalThis.document;

    class BaseHTMLElement extends FakeElement {
      constructor() {
        super('rotor-view', fakeDoc);
      }
    }

    globalThis.document = fakeDoc;
    globalThis.HTMLElement = BaseHTMLElement;
    globalThis.customElements = {
      get: (n) => registry.get(n),
      define: (n, cls) => registry.set(n, cls),
    };

    try {
      defineElement('rotor-view');
      defineElement('rotor-view'); // idempotent
      assert.equal(registry.size, 1);

      const Ctor = registry.get('rotor-view');
      const el = new Ctor();
      const script = fakeDoc.createElement('script');
      script.setAttribute('type', 'application/json');
      script.textContent = JSON.stringify(starterDoc());
      el.appendChild(script);
      el.setAttribute('theme', 'dark');

      el.connectedCallback();
      assert.ok(el.view);
      assert.equal(el.doc.format, 'rotor/1');
      assert.equal(el.view.getState().theme, 'dark');

      el.attributeChangedCallback('cell-mode', null, 'count');
      assert.equal(el.view.getState().cellMode, 'count');

      el.disconnectedCallback();
      assert.equal(el.view, null);
    } finally {
      globalThis.customElements = prevCE;
      globalThis.HTMLElement = prevHE;
      globalThis.document = prevDoc;
    }
  });

  it('dedent strips common leading indentation and CSS exports are non-empty', () => {
    assert.equal(dedent('\n    a\n      b\n    c\n'), 'a\n  b\nc');
    assert.ok(defaultCss.includes('.rv-table'));
    assert.ok(themeCss.includes('--rotor-accent'));
  });
});
