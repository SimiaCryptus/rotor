// Pure panel layout schema & defensive deserialization (no DOM dependencies).

export const KEY = 'rotorui:panel';
export const DEF = Object.freeze({
  dock: 'right',
  lastDock: 'right',
  x: null,
  y: null,
  w: 420,
  h: 540,
  side: 360,
  bottom: 320,
});
export const DOCKS = Object.freeze(['right', 'left', 'bottom', 'float']);
export const LAST_DOCKS = Object.freeze(['right', 'left', 'bottom']);

const finiteNum = (v, fallback) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
const finiteNullable = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

export function parsePanelState(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ...DEF };
  const dock = DOCKS.includes(raw.dock) ? raw.dock : DEF.dock;
  const lastDock = LAST_DOCKS.includes(raw.lastDock) ? raw.lastDock : DEF.lastDock;
  return {
    dock,
    lastDock,
    x: finiteNullable(raw.x),
    y: finiteNullable(raw.y),
    w: finiteNum(raw.w, DEF.w),
    h: finiteNum(raw.h, DEF.h),
    side: finiteNum(raw.side, DEF.side),
    bottom: finiteNum(raw.bottom, DEF.bottom),
  };
}
