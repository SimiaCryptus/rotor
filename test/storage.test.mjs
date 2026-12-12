import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';

import { state } from '../src/js/state.js';
import { starterDoc } from '../src/js/model/doc.js';
import {
  LSKEY,
  SNAPKEY,
  listSnapshots,
  pruneSnapshots,
  snapshot,
  flush,
} from '../src/js/storage.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    get length() {
      return map.size;
    },
    key(i) {
      return [...map.keys()][i] ?? null;
    },
    getItem(k) {
      return map.has(k) ? map.get(k) : null;
    },
    setItem(k, v) {
      map.set(String(k), String(v));
    },
    removeItem(k) {
      map.delete(String(k));
    },
    clear() {
      map.clear();
    },
  };
}

describe('Rotor browser storage & snapshots (storage.js)', () => {
  const origLS = globalThis.localStorage;
  const origDoc = globalThis.document;
  let statusEl;

  beforeEach(() => {
    globalThis.localStorage = createMemoryStorage();
    statusEl = { textContent: '' };
    globalThis.document = {
      querySelector: () => statusEl,
    };
    state.doc = starterDoc();
    state.drive = null;
  });

  afterEach(() => {
    globalThis.localStorage = origLS;
    globalThis.document = origDoc;
  });

  it('flush writes the notebook under rotor:<id> and updates rotor:last', () => {
    flush();
    const raw = globalThis.localStorage.getItem(LSKEY(state.doc.id));
    assert.ok(raw);
    const parsed = JSON.parse(raw);
    assert.equal(parsed.id, state.doc.id);
    assert.equal(globalThis.localStorage.getItem('rotor:last'), state.doc.id);
    assert.match(statusEl.textContent, /rev 1 · saved in browser/);
  });

  it('snapshot stores recoverable copies and listSnapshots returns newest first', () => {
    const doc = state.doc;
    globalThis.localStorage.setItem(SNAPKEY + doc.id + ':1000', JSON.stringify({ ...doc, rev: 1 }));
    globalThis.localStorage.setItem(SNAPKEY + doc.id + ':2000', JSON.stringify({ ...doc, rev: 2 }));
    globalThis.localStorage.setItem(SNAPKEY + 'doc_other:3000', JSON.stringify({ id: 'doc_other' }));

    const list = listSnapshots(doc.id);
    assert.equal(list.length, 2);
    assert.equal(list[0].t, 2000);
    assert.equal(list[1].t, 1000);

    snapshot(doc);
    assert.ok(listSnapshots(doc.id).length >= 1);
  });

  it('pruneSnapshots removes entries older than 30 days while keeping recent ones', () => {
    const doc = state.doc;
    const nowMs = Date.now();
    const oldMs = nowMs - 31 * 864e5;
    const recentMs = nowMs - 2 * 864e5;

    globalThis.localStorage.setItem(SNAPKEY + doc.id + ':' + oldMs, '{}');
    globalThis.localStorage.setItem(SNAPKEY + doc.id + ':' + recentMs, '{}');

    pruneSnapshots();
    const remaining = listSnapshots(doc.id);
    assert.equal(remaining.length, 1);
    assert.equal(remaining[0].t, recentMs);
  });
});
