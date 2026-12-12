import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  starterDoc,
  emptyDoc,
  dimOf,
  isDate,
  valLabel,
  coordsOf,
  dimValues,
  assertInvariants,
  migrate,
} from '../src/js/model/doc.js';
import { dateBucket, itemBucket } from '../src/js/model/dates.js';
import { parseCapture } from '../src/js/model/capture.js';
import { product, project, cellAddress } from '../src/js/model/project.js';

describe('Rotor core data model (doc.js)', () => {
  it('starterDoc satisfies invariants and has rotor/1 format', () => {
    const doc = starterDoc();
    assert.equal(doc.format, 'rotor/1');
    assert.ok(doc.id.startsWith('doc_'));
    assert.ok(doc.items.length > 0);
    assert.doesNotThrow(() => assertInvariants(doc));
  });

  it('emptyDoc has zero items and empty dimension value lists', () => {
    const doc = emptyDoc();
    assert.equal(doc.title, 'Untitled notebook');
    assert.equal(doc.items.length, 0);
    assert.equal(doc.views.length, 1);
    for (const d of doc.dimensions) {
      assert.deepEqual(d.values, []);
    }
    assert.doesNotThrow(() => assertInvariants(doc));
  });

  it('dimOf, isDate, valLabel, and coordsOf resolve metadata accurately', () => {
    const doc = starterDoc();
    assert.equal(dimOf(doc, 'd_topic')?.name, 'Topic');
    assert.equal(isDate(doc, 'd_week'), true);
    assert.equal(isDate(doc, 'd_topic'), false);
    assert.equal(valLabel(doc, 'd_topic', null), '—');
    assert.equal(valLabel(doc, 'd_topic', 'v_ai'), 'AI');
    assert.equal(valLabel(doc, 'd_week', '2026-W20'), '2026-W20');
    const item = doc.items[0];
    assert.deepEqual(coordsOf(doc, item, 'd_topic'), ['v_ai']);
    const weekCoords = coordsOf(doc, item, 'd_week');
    assert.equal(weekCoords.length, 1);
    assert.match(weekCoords[0], /^\d{4}-W\d{2}$/);
  });

  it('assertInvariants rejects missing dimensions, date coords, missing values, and duplicate labels', () => {
    const missingDim = starterDoc();
    missingDim.items[0].coords.d_ghost = ['v_ai'];
    assert.throws(() => assertInvariants(missingDim), /missing dimension/);

    const dateCoord = starterDoc();
    dateCoord.items[0].coords.d_week = ['2026-W01'];
    assert.throws(() => assertInvariants(dateCoord), /date dimension/);

    const missingVal = starterDoc();
    missingVal.items[0].coords.d_topic = ['v_nonexistent'];
    assert.throws(() => assertInvariants(missingVal), /missing value/);

    const dupLabel = starterDoc();
    dupLabel.dimensions[0].values.push({ id: 'v_dup', label: 'ai' });
    assert.throws(() => assertInvariants(dupLabel), /duplicate label/);
  });

  it('migrate validates format and synthesizes defaults for minimal rotor/1 docs', () => {
    assert.throws(() => migrate(null), /Not a Rotor document/);
    assert.throws(() => migrate({ format: 'other/1' }), /Not a Rotor document/);

    const minimal = migrate({ format: 'rotor/1', id: 'doc_min', title: 'Min', rev: 1 });
    assert.equal(minimal.views.length, 1);
    assert.equal(minimal.activeView, minimal.views[0].id);
    assert.deepEqual(minimal.items, []);
    assert.deepEqual(minimal.dimensions, []);
  });
});

describe('Date bucketing (dates.js)', () => {
  it('computes day, week, month, quarter, and year buckets', () => {
    const ts = '2026-06-15T12:00:00.000Z';
    assert.equal(dateBucket(ts, 'day'), '2026-06-15');
    assert.equal(dateBucket(ts, 'month'), '2026-06');
    assert.equal(dateBucket(ts, 'quarter'), '2026-Q2');
    assert.equal(dateBucket(ts, 'year'), '2026');
    assert.match(dateBucket(ts, 'week'), /^2026-W\d{2}$/);
    assert.equal(dateBucket('not-a-date', 'day'), null);
  });

  it('itemBucket uses dimension source and granularity defaults', () => {
    const dim = { kind: 'date', source: 'modified', granularity: 'month' };
    const item = { created: '2025-01-02T00:00:00.000Z', modified: '2026-03-10T12:00:00.000Z' };
    assert.equal(itemBucket(dim, item), '2026-03');
  });
});

describe('Quick capture parser (capture.js)', () => {
  it('extracts coordinates, reuses existing values, and creates new values', () => {
    const doc = starterDoc();
    const res = parseCapture(doc, 'Call Dana topic:AI status:"In progress" topic:Finance');
    assert.equal(res.content, 'Call Dana');
    assert.equal(res.newValues.length, 1);
    assert.equal(res.newValues[0][0], 'd_topic');
    assert.equal(res.newValues[0][1].label, 'Finance');
    assert.equal(res.coords.d_topic.length, 2);
    assert.deepEqual(res.coords.d_status, ['v_wip']);
    assert.doesNotThrow(() => assertInvariants(doc));
  });

  it('leaves unknown prefixes and date dimension prefixes untouched in content', () => {
    const doc = starterDoc();
    const res = parseCapture(doc, 'Check https://example.com week:2026-W01');
    assert.equal(res.content, 'Check https://example.com week:2026-W01');
    assert.deepEqual(res.coords, {});
  });
});

describe('Projection engine (project.js)', () => {
  it('computes Cartesian products and projects starterDoc cells with echoes', () => {
    assert.deepEqual(product([['a', 'b'], [1, 2]]), [
      ['a', 1],
      ['a', 2],
      ['b', 1],
      ['b', 2],
    ]);

    const doc = starterDoc();
    const view = doc.views[0];
    const proj = project(doc, view, '');
    assert.equal(proj.total, doc.items.length);

    // Multi-valued item ("I'm in two topics") appears in both AI×Open and Hist×Open
    const aiOpen = proj.cell(['v_ai'], ['v_open']);
    const histOpen = proj.cell(['v_hist'], ['v_open']);
    assert.equal(aiOpen.length, 2);
    assert.equal(histOpen.length, 1);
    const echo = aiOpen.find((e) => !e.primary);
    assert.ok(echo, 'Expected secondary echo appearance in AI×Open');
  });

  it('applies search, whitelist pages, blacklist excludes, and cellAddress', () => {
    const doc = starterDoc();
    const view = {
      ...doc.views[0],
      pages: { d_status: ['v_done'] },
      excludes: {},
      options: { showEmpty: false, showUnassigned: false, sort: 'alpha' },
    };
    const proj = project(doc, view, 'improv');
    assert.equal(proj.total, 1);
    assert.deepEqual(proj.rowKeys, [['v_hist']]);
    assert.deepEqual(proj.colKeys, [['v_done']]);

    const addr = cellAddress(view, ['v_hist'], ['v_done']);
    assert.deepEqual(addr, { d_topic: 'v_hist', d_status: 'v_done' });
    assert.deepEqual(dimValues(doc, 'd_status', doc.items, false), ['v_open', 'v_wip', 'v_done']);
  });
});
