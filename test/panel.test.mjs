import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { DEF, parsePanelState } from '../src/js/ui/panel-state.js';

describe('Inspector panel state deserialization (ui/panel.js)', () => {
  it('returns defaults for null, primitive, or array inputs', () => {
    assert.deepEqual(parsePanelState(null), { ...DEF });
    assert.deepEqual(parsePanelState(undefined), { ...DEF });
    assert.deepEqual(parsePanelState('right'), { ...DEF });
    assert.deepEqual(parsePanelState(42), { ...DEF });
    assert.deepEqual(parsePanelState([]), { ...DEF });
  });

  it('validates dock and lastDock enums defensively', () => {
    const res = parsePanelState({
      dock: 'top',
      lastDock: 'float',
    });
    assert.equal(res.dock, DEF.dock);
    assert.equal(res.lastDock, DEF.lastDock);

    const valid = parsePanelState({
      dock: 'float',
      lastDock: 'bottom',
    });
    assert.equal(valid.dock, 'float');
    assert.equal(valid.lastDock, 'bottom');
  });

  it('rejects non-finite numbers and preserves valid numeric coordinates and sizes', () => {
    const dirty = parsePanelState({
      dock: 'left',
      lastDock: 'left',
      x: Number.NaN,
      y: Number.POSITIVE_INFINITY,
      w: '500',
      h: Number.NEGATIVE_INFINITY,
      side: null,
      bottom: {},
    });
    assert.deepEqual(dirty, {
      dock: 'left',
      lastDock: 'left',
      x: null,
      y: null,
      w: DEF.w,
      h: DEF.h,
      side: DEF.side,
      bottom: DEF.bottom,
    });

    const clean = parsePanelState({
      dock: 'float',
      lastDock: 'right',
      x: 120,
      y: 80,
      w: 480,
      h: 600,
      side: 400,
      bottom: 280,
    });
    assert.deepEqual(clean, {
      dock: 'float',
      lastDock: 'right',
      x: 120,
      y: 80,
      w: 480,
      h: 600,
      side: 400,
      bottom: 280,
    });
  });
});
