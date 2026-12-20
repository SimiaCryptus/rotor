// Browser runtime for external element cards:
// - Markdown2 sandbox iframe postMessage host (`m2-ready`, `m2-render`, `m2-size`, `m2-error`)
// - Session-only origin grants for remote embeds (images by URL, web embeds, maps, charts)
// - Local image file upload / drag-and-drop -> base64 element helper
import { MAX_IMAGE_FILE_BYTES, isImageType } from '../model/elements.js';

const MAX_CARD_FRAME_HEIGHT = 420;
const MAX_EDITOR_FRAME_HEIGHT = 1200;

const allowedOrigins = new Set();
let frameHostInstalled = false;

export function isElementOriginAllowed(origin) {
  return allowedOrigins.has(origin);
}

export function allowElementOrigin(origin) {
  if (origin) allowedOrigins.add(origin);
}

export function clearElementOrigins() {
  allowedOrigins.clear();
}

function isDarkTheme() {
  if (typeof document === 'undefined') return false;
  const scheme = document.documentElement.getAttribute('data-color-scheme');
  if (scheme === 'dark') return true;
  if (scheme === 'light') return false;
  return typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches;
}

function decodeBase64Utf8(b64) {
  const bin = atob(b64 || '');
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

/**
 * Install the global `message` listener that speaks the Markdown2 sandbox protocol
 * to every `iframe.m2-frame` inside Rotor's grid cards and details editor.
 */
export function installElementFrameHost() {
  if (frameHostInstalled || typeof window === 'undefined') return;
  frameHostInstalled = true;

  window.addEventListener('message', (e) => {
    if (e.source === null || typeof e.data !== 'object' || e.data === null) return;
    let frame = null;
    for (const f of document.querySelectorAll('iframe.m2-frame')) {
      if (f.contentWindow === e.source) {
        frame = f;
        break;
      }
    }
    if (!frame) return;
    const data = e.data;
    const host = frame.closest('.m2-frame-host');
    if (data.type === 'm2-ready') {
      if (frame.dataset.m2Sent !== undefined) return;
      frame.dataset.m2Sent = '';
      frame.contentWindow?.postMessage(
        {
          type: 'm2-render',
          source: decodeBase64Utf8(frame.dataset.m2Payload || ''),
          lang: frame.dataset.m2Lang,
          dark: isDarkTheme(),
        },
        '*'
      );
    } else if (
      data.type === 'm2-size' &&
      typeof data.height === 'number' &&
      Number.isFinite(data.height)
    ) {
      const inCard = Boolean(frame.closest('#grid .card'));
      const cap = inCard ? MAX_CARD_FRAME_HEIGHT : MAX_EDITOR_FRAME_HEIGHT;
      frame.style.height = `${Math.max(48, Math.min(cap, Math.ceil(data.height)))}px`;
      host?.setAttribute('data-m2-ready', '');
    } else if (data.type === 'm2-error') {
      const msg =
        typeof data.message === 'string' ? data.message.slice(0, 300) : 'could not render';
      host?.setAttribute('data-m2-error', msg);
    }
  });
}

/** Wire click-to-load consent buttons inside a rendered element container. */
export function wireElementConsentButtons(container, onGrant) {
  if (!container) return;
  for (const btn of container.querySelectorAll('.el-load-btn[data-el-origin]')) {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const origin = btn.getAttribute('data-el-origin');
      if (!origin) return;
      allowElementOrigin(origin);
      onGrant?.(origin);
    });
  }
}

/** Read a File/Blob into a base64 `element` object for an image card. */
export async function readImageFileAsElement(file) {
  if (!file) throw new Error('No file selected');
  const type = (file.type || '').toLowerCase();
  if (!isImageType(type)) {
    throw new Error(
      `Unsupported image type "${type || 'unknown'}". Use PNG, JPEG, GIF, WebP, AVIF, or SVG.`
    );
  }
  if (file.size > MAX_IMAGE_FILE_BYTES) {
    throw new Error(`Image is too large (${(file.size / 1024 / 1024).toFixed(1)} MB; max 4 MB).`);
  }
  const buf = new Uint8Array(await file.arrayBuffer());
  let bin = '';
  for (let i = 0; i < buf.length; i += 0x8000) {
    bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  }
  const baseName = (file.name || 'Image').replace(/\.[^.]+$/, '');
  return {
    type,
    title: baseName,
    source: btoa(bin),
    encoding: 'base64',
  };
}

/** Open a native file picker for an image and resolve with an `element` object (or null if cancelled). */
export function pickImageFile() {
  return new Promise((resolve, reject) => {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = 'image/png,image/jpeg,image/gif,image/webp,image/avif,image/svg+xml';
    inp.onchange = async () => {
      const file = inp.files?.[0];
      if (!file) return resolve(null);
      try {
        resolve(await readImageFileAsElement(file));
      } catch (e) {
        reject(e);
      }
    };
    inp.click();
  });
}
