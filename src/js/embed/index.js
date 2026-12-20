/**
 * rotor.js: Rotor as an embeddable library.
 *
 *   import { defineElement } from 'https://rotor.cognotik.com/lib/rotor.js';
 *   defineElement(); // registers <rotor-view>
 *
 *   import { mount, renderToHtml, defaultCss } from 'https://rotor.cognotik.com/lib/rotor.js';
 *   const view = mount(el, doc, { editable: true });
 */
export { mount, defineElement, dedent } from './view.js';
export { renderToHtml, parseRotorSource, resolveView, escapeHtml } from './html.js';
export { defaultCss, themeCss } from './css.js';
export {
  createPermissionPolicy,
  mergePermissions,
  parseOriginRule,
  parsePermissionsMeta,
  readPagePermissions,
} from './permissions.js';

// Pure headless core model & crypto exports
export {
  starterDoc,
  emptyDoc,
  dimOf,
  isDate,
  valLabel,
  coordsOf,
  dimValues,
  valueObjs,
  assertInvariants,
  migrate,
} from '../model/doc.js';
export { product, project, cellAddress } from '../model/project.js';
export { dateBucket, itemBucket } from '../model/dates.js';
export { parseCapture } from '../model/capture.js';
export { renderMarkdown } from '../model/markdown.js';
export {
  DEFAULT_SANDBOX_BASE,
  ELEMENT_CATALOG,
  createElementFromKind,
  elementCatalogEntry,
  elementRemoteNeed,
  elementSummary,
  isImageType,
  renderElementHtml,
  validateElement,
} from '../model/elements.js';
export {
  LOCKED,
  cryptoAvailable,
  newSalt,
  deriveKey,
  deriveKeyFor,
  encryptWith,
  decryptWith,
} from '../cipher.js';

export const version = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.0.0';
