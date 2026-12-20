// Structured, level-gated browser logger (§6.1 Cognotik Tools Standards).
// Supports ?log=<level> / ?debug, localStorage persistence, bounded ring buffer,
// secret/API-key redaction, and diagnostics report export.

export const LOG_LEVELS = ['debug', 'info', 'warn', 'error', 'silent'];

const LEVEL_RANK = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
  silent: 100,
};

export const MAX_HISTORY = 300;
export const STORAGE_KEY = 'rotor-log-level';

const SECRET_KEY_RE =
  /api[_-]?key|token|secret|password|passphrase|auth|authorization|cookie|bearer|credential|private[_-]?key/i;

const SECRET_STRING_PATTERNS = [
  /\bBearer\s+[A-Za-z0-9._~+/-]+=*/gi,
  /\bsk-[A-Za-z0-9_-]{12,}/g,
  /\bAIza[0-9A-Za-z_-]{20,}/g,
  /\bgh[pousr]_[A-Za-z0-9]{20,}/g,
  /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g,
];

const history = [];
const listeners = new Set();

export function detectInitialLevel() {
  try {
    if (typeof globalThis.location !== 'undefined' && globalThis.location.search) {
      const params = new URLSearchParams(globalThis.location.search);
      const qLevel = params.get('log') || (params.has('debug') ? 'debug' : null);
      if (qLevel && qLevel in LEVEL_RANK) return qLevel;
    }
  } catch {
    // Ignore URL parsing errors in non-standard environments
  }
  try {
    if (typeof globalThis.localStorage !== 'undefined') {
      const saved = globalThis.localStorage.getItem(STORAGE_KEY);
      if (saved && saved in LEVEL_RANK) return saved;
    }
  } catch {
    // Ignore storage access errors
  }
  return 'info';
}

let currentLevel = detectInitialLevel();

export function getLogLevel() {
  return currentLevel;
}

export function setLogLevel(level) {
  if (!(level in LEVEL_RANK)) return;
  currentLevel = level;
  try {
    if (typeof globalThis.localStorage !== 'undefined') {
      globalThis.localStorage.setItem(STORAGE_KEY, level);
    }
  } catch {
    // Ignore storage errors
  }
}

export function onLogEntry(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getLogHistory() {
  return history;
}

export function clearLogHistory() {
  history.length = 0;
}

export function redactString(str) {
  let out = str;
  for (const re of SECRET_STRING_PATTERNS) {
    out = out.replace(re, '[REDACTED]');
  }
  return out;
}

export function summarizeValue(val, depth = 0) {
  if (val === null || val === undefined) return val;
  if (typeof val === 'boolean' || typeof val === 'number') return val;
  if (typeof val === 'string') {
    const clean = redactString(val);
    return clean.length > 160 ? `${clean.slice(0, 120)}… (${clean.length} chars)` : clean;
  }
  if (val instanceof Uint8Array) {
    return `Uint8Array(${val.byteLength} bytes)`;
  }
  if (val instanceof ArrayBuffer) {
    return `ArrayBuffer(${val.byteLength} bytes)`;
  }
  if (val instanceof Error) {
    return formatError(val);
  }
  if (typeof val === 'object') {
    if (depth >= 2) {
      return Array.isArray(val) ? `Array(${val.length})` : '[Object]';
    }
    if (Array.isArray(val)) {
      if (val.length > 8) {
        return [
          ...val.slice(0, 6).map((v) => summarizeValue(v, depth + 1)),
          `…+${val.length - 6} more`,
        ];
      }
      return val.map((v) => summarizeValue(v, depth + 1));
    }
    const out = {};
    for (const [k, v] of Object.entries(val)) {
      if (SECRET_KEY_RE.test(k)) {
        out[k] = '[REDACTED]';
      } else {
        out[k] = summarizeValue(v, depth + 1);
      }
    }
    return out;
  }
  return String(val);
}

export function formatError(err) {
  if (err instanceof Error) {
    return {
      name: err.name || 'Error',
      message: redactString(err.message || String(err)),
      stack: err.stack ? redactString(err.stack) : undefined,
    };
  }
  return {
    name: 'Error',
    message: redactString(typeof err === 'string' ? err : String(err)),
  };
}

function emit(level, scope, message, data) {
  const entry = {
    ts: new Date().toISOString(),
    level,
    scope,
    message: redactString(String(message)),
    ...(data !== undefined ? { data: summarizeValue(data) } : {}),
  };

  history.push(entry);
  if (history.length > MAX_HISTORY) {
    history.splice(0, history.length - MAX_HISTORY);
  }

  for (const listener of listeners) {
    try {
      listener(entry);
    } catch {
      // Never let a listener break execution
    }
  }

  if (LEVEL_RANK[level] < LEVEL_RANK[currentLevel]) return;

  const prefix = `[Rotor:${scope}]`;
  const fn =
    level === 'error'
      ? console.error
      : level === 'warn'
        ? console.warn
        : level === 'info'
          ? console.info
          : console.debug;

  if (entry.data !== undefined) {
    fn(prefix, entry.message, entry.data);
  } else {
    fn(prefix, entry.message);
  }
}

export function createLogger(scope) {
  return {
    debug: (message, data) => emit('debug', scope, message, data),
    info: (message, data) => emit('info', scope, message, data),
    warn: (message, data) => emit('warn', scope, message, data),
    error: (message, data) => emit('error', scope, message, data),
  };
}

export function buildDiagnosticsReport(context = {}) {
  const report = {
    app: 'Rotor',
    generatedAt: new Date().toISOString(),
    url: typeof globalThis.location !== 'undefined' ? globalThis.location.href : undefined,
    userAgent:
      typeof globalThis.navigator !== 'undefined' ? globalThis.navigator.userAgent : undefined,
    online: typeof globalThis.navigator !== 'undefined' ? globalThis.navigator.onLine : undefined,
    logLevel: currentLevel,
    supportsFileSystemAccess:
      typeof globalThis.window !== 'undefined' && 'showSaveFilePicker' in globalThis.window,
    supportsWebCrypto:
      typeof globalThis.crypto !== 'undefined' && Boolean(globalThis.crypto.subtle),
    context: summarizeValue(context),
    recentLogs: history.slice(-100),
  };
  return JSON.stringify(report, null, 2);
}

export function installGlobalErrorHandlers(scope = 'global') {
  if (typeof globalThis.addEventListener !== 'function') return () => {};
  const log = createLogger(scope);
  const onError = (event) => {
    log.error('Uncaught error', {
      message: event.message,
      filename: event.filename,
      lineno: event.lineno,
      colno: event.colno,
      error: event.error ? formatError(event.error) : undefined,
    });
  };
  const onRejection = (event) => {
    log.error('Unhandled promise rejection', formatError(event.reason));
  };
  globalThis.addEventListener('error', onError);
  globalThis.addEventListener('unhandledrejection', onRejection);
  return () => {
    globalThis.removeEventListener('error', onError);
    globalThis.removeEventListener('unhandledrejection', onRejection);
  };
}
