import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { starterDoc, assertInvariants } from '../src/js/model/doc.js';
import { project } from '../src/js/model/project.js';
import {
  ELEMENT_CATALOG,
  createElementFromKind,
  elementCatalogEntry,
  elementRemoteNeed,
  elementSummary,
  renderElementHtml,
  validateElement,
} from '../src/js/model/elements.js';

describe('External element catalog & validation (model/elements.js)', () => {
  it('creates valid starter templates for every catalog kind', () => {
    assert.ok(ELEMENT_CATALOG.length >= 10);
    for (const kind of ELEMENT_CATALOG) {
      const el = createElementFromKind(kind.id);
      assert.doesNotThrow(() => validateElement(el));
      assert.equal(elementCatalogEntry(el.type)?.id, kind.id);
      assert.ok(elementSummary(el).includes(kind.icon));
    }
  });

  it('rejects malformed element objects in validateElement and doc assertInvariants', () => {
    assert.throws(() => validateElement(null), /must be an object/);
    assert.throws(() => validateElement({ type: 'bad', source: '' }), /valid media type/);
    assert.throws(
      () => validateElement({ type: 'text/plain', source: '', encoding: 'bogus' }),
      /unsupported element encoding/
    );
    assert.throws(() => validateElement({ type: 'text/plain', source: 123 }), /must be a string/);

    const doc = starterDoc();
    doc.items.push({
      id: 'i_bad_el',
      content: '',
      element: { type: 'not-a-mime', source: '' },
      coords: { d_topic: ['v_ai'], d_status: ['v_open'] },
      created: '2026-12-13T00:00:00Z',
      modified: '2026-12-13T00:00:00Z',
    });
    assert.throws(() => assertInvariants(doc), /valid media type/);
  });

  it('projects dimension-tagged element cards and matches search on element title and type', () => {
    const doc = starterDoc();
    doc.items.push({
      id: 'i_plot',
      content: 'Revenue forecast',
      element: createElementFromKind('plotly', { title: 'Q4 Revenue Plot' }),
      coords: { d_topic: ['v_ai', 'v_hist'], d_status: ['v_open'] },
      created: '2026-12-13T00:00:00Z',
      modified: '2026-12-13T00:00:00Z',
    });
    assert.doesNotThrow(() => assertInvariants(doc));

    const view = doc.views[0];
    const byTitle = project(doc, view, 'q4 revenue');
    assert.equal(byTitle.total, 1);
    assert.equal(byTitle.cell(['v_ai'], ['v_open']).length, 1);
    assert.equal(byTitle.cell(['v_hist'], ['v_open'])[0].primary, false); // echo in second topic

    const byType = project(doc, view, 'plotly');
    assert.equal(byType.total, 1);
  });
});

describe('External element HTML rendering & fail-closed security', () => {
  it('renders base64 images via <img> and gates HTTPS uri images behind consent', () => {
    const b64Img = {
      type: 'image/svg+xml',
      title: 'Diagram <script>',
      source: btoa('<svg><script>alert(1)</script></svg>'),
      encoding: 'base64',
    };
    const html = renderElementHtml(b64Img);
    assert.ok(html.includes('<img class="el-image"'));
    assert.ok(html.includes('src="data:image/svg+xml;base64,'));
    assert.ok(html.includes('alt="Diagram &lt;script&gt;"'));
    assert.ok(!html.includes('<script>'));

    const uriImg = {
      type: 'image/png',
      title: 'Remote photo',
      source: 'https://images.example.com/pic.png',
      encoding: 'uri',
    };
    assert.equal(elementRemoteNeed(uriImg)?.origin, 'https://images.example.com');
    const blocked = renderElementHtml(uriImg);
    assert.ok(blocked.includes('el-load-btn'));
    assert.ok(!blocked.includes('<img '));

    const allowed = renderElementHtml(uriImg, {
      remoteAllowed: (o) => o === 'https://images.example.com',
    });
    assert.ok(allowed.includes('<img class="el-image"'));
    assert.ok(allowed.includes('https://images.example.com/pic.png'));

    const httpImg = { ...uriImg, source: 'http://insecure.example.com/a.png' };
    assert.ok(renderElementHtml(httpImg, { remoteAllowed: () => true }).includes('Only HTTPS'));
  });

  it('renders Tartlet, Plotly, Vega-Lite, Mermaid, Math, and DataCalculator in opaque sandbox frames', () => {
    const tartlet = createElementFromKind('tartlet', { params: { seed: 'demo-1' } });
    const tHtml = renderElementHtml(tartlet);
    assert.ok(tHtml.includes('data-m2-frame="tartlet"'));
    assert.ok(tHtml.includes('sandbox="allow-scripts"'));
    assert.ok(tHtml.includes('https://md2.cognotik.com/sandbox/tartlet.html'));
    assert.ok(tHtml.includes('data-m2-lang="demo-1"'));

    const plotly = createElementFromKind('plotly');
    const pHtml = renderElementHtml(plotly);
    assert.ok(pHtml.includes('data-m2-frame="plotly"'));
    assert.ok(pHtml.includes('m2-frame-fallback'));

    const badPlotly = { type: 'application/vnd.plotly.v1+json', source: '{"notData":true}' };
    assert.ok(renderElementHtml(badPlotly).includes('el-error'));

    for (const kind of ['vega', 'mermaid', 'graphviz', 'math', 'datacalc', 'x3d']) {
      const h = renderElementHtml(createElementFromKind(kind));
      assert.ok(h.includes('sandbox="allow-scripts"'), `${kind} should use sandboxed iframe`);
    }
  });

  it('renders CSV tables offline with HTML escaping and fails closed on GeoJSON maps & web embeds', () => {
    const csv = {
      type: 'text/csv',
      source: 'Name,Note\nAlice,<script>xss</script>\nBob,"a, b"',
    };
    const csvHtml = renderElementHtml(csv);
    assert.ok(csvHtml.includes('<table class="el-table">'));
    assert.ok(csvHtml.includes('&lt;script&gt;xss&lt;/script&gt;'));
    assert.ok(csvHtml.includes('<td>a, b</td>'));

    const map = createElementFromKind('map');
    assert.equal(elementRemoteNeed(map)?.origin, 'https://tiles.openfreemap.org');
    assert.ok(renderElementHtml(map).includes('el-load-btn'));
    assert.ok(
      renderElementHtml(map, { remoteAllowed: (o) => o === 'https://tiles.openfreemap.org' }).includes(
        'data-m2-frame="map"'
      )
    );

    const web = createElementFromKind('web');
    assert.equal(elementRemoteNeed(web)?.origin, 'https://www.openstreetmap.org');
    assert.ok(renderElementHtml(web).includes('el-load-btn'));
    assert.ok(
      renderElementHtml(web, { remoteAllowed: (o) => o === 'https://www.openstreetmap.org' }).includes(
        'class="el-web-frame"'
      )
    );
  });
});
