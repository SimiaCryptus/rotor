// Fail-closed permission policy for embedded Rotor views (remote `src` fetches).
// Modeled after Markdown2's origin policy and `<meta name="rotor-permissions">` directives.

const VALID_LOG_LEVELS = new Set(['warn', 'debug', 'silent']);

function normalizeOrigin(raw) {
  if (!raw || typeof raw !== 'string') return null;
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    return u.origin.toLowerCase();
  } catch {
    return null;
  }
}

/**
 * Parse a single origin rule:
 * - `'self'` (resolved against `env.selfOrigin`)
 * - `'*'` (any https origin; plus http if `allowHttp` is true)
 * - exact origin (`'https://example.com'`, `'http://localhost:8080'`)
 * - wildcard subdomain (`'https://*.example.com'`)
 */
export function parseOriginRule(raw, env = {}) {
  const s = String(raw || '').trim();
  if (!s) return { ok: false, warning: 'empty origin rule' };
  if (s === 'self') {
    const selfOrigin = normalizeOrigin(env.selfOrigin);
    if (!selfOrigin) return { ok: false, warning: '"self" requires a valid page origin' };
    return { ok: true, rule: { kind: 'exact', raw: s, origin: selfOrigin } };
  }
  if (s === '*') {
    return { ok: true, rule: { kind: 'any', raw: s } };
  }
  const wildcard = s.match(/^(https?):\/\/\*\.([a-z0-9.-]+)(?::(\d+))?$/i);
  if (wildcard) {
    const [, proto, host, port] = wildcard;
    return {
      ok: true,
      rule: {
        kind: 'wildcard',
        raw: s,
        protocol: proto.toLowerCase() + ':',
        suffix: '.' + host.toLowerCase(),
        port: port || '',
      },
    };
  }
  const origin = normalizeOrigin(s);
  if (!origin) return { ok: false, warning: `invalid origin rule: ${s}` };
  return { ok: true, rule: { kind: 'exact', raw: s, origin } };
}

function matchesRule(rule, url, allowHttp) {
  const proto = url.protocol.toLowerCase();
  if (proto !== 'https:' && proto !== 'http:') return false;
  if (rule.kind === 'any') {
    return proto === 'https:' || Boolean(allowHttp);
  }
  if (rule.kind === 'exact') {
    return url.origin.toLowerCase() === rule.origin;
  }
  if (rule.kind === 'wildcard') {
    if (proto !== rule.protocol) return false;
    if (rule.port && url.port !== rule.port) return false;
    if (!rule.port && url.port) return false;
    const host = url.hostname.toLowerCase();
    return host.endsWith(rule.suffix) && host.length > rule.suffix.length;
  }
  return false;
}

/**
 * Parse a `<meta name="rotor-permissions" content="...">` or `permissions` attribute string.
 * Supports semicolon-separated directives or JSON object syntax.
 * Example: `"allow-origins self https://example.com; allow-fetch https://cdn.example.com; log-level warn"`
 */
export function parsePermissionsMeta(content) {
  if (!content || typeof content !== 'string') return {};
  const trimmed = content.trim();
  if (!trimmed) return {};
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed === 'object') return parsed;
    } catch {
      return {};
    }
  }
  const out = {};
  for (const part of trimmed.split(';')) {
    const tokens = part.trim().split(/\s+/).filter(Boolean);
    if (!tokens.length) continue;
    const key = tokens[0].toLowerCase();
    const rest = tokens.slice(1);
    if (key === 'allow-origins' && rest.length) {
      out.allowOrigins = [...(out.allowOrigins || []), ...rest];
    } else if (key === 'allow-fetch' && rest.length) {
      out.allowFetch = [...(out.allowFetch || []), ...rest];
    } else if (key === 'allow-http') {
      out.allowHttp = rest[0] !== 'false';
    } else if (key === 'log-level' && rest[0] && VALID_LOG_LEVELS.has(rest[0])) {
      out.logLevel = rest[0];
    }
  }
  return out;
}

/** Read and merge all `<meta name="rotor-permissions">` tags in the current document. */
export function readPagePermissions(doc = typeof document !== 'undefined' ? document : null) {
  if (!doc || typeof doc.querySelectorAll !== 'function') return {};
  const metas = doc.querySelectorAll('meta[name="rotor-permissions"]');
  if (!metas.length) return {};
  const configs = [];
  for (const m of metas) {
    configs.push(parsePermissionsMeta(m.getAttribute('content') || ''));
  }
  return mergePermissions(...configs);
}

/** Layer multiple permission configs (later configs override scalar fields and append origin lists). */
export function mergePermissions(...configs) {
  const out = {
    allowOrigins: [],
    allowFetch: [],
    allowHttp: false,
    logLevel: undefined,
  };
  for (const cfg of configs) {
    if (!cfg || typeof cfg !== 'object') continue;
    if (cfg.allowOrigins) out.allowOrigins.push(...cfg.allowOrigins);
    if (cfg.allowFetch) out.allowFetch.push(...cfg.allowFetch);
    if (typeof cfg.allowHttp === 'boolean') out.allowHttp = cfg.allowHttp;
    if (cfg.logLevel && VALID_LOG_LEVELS.has(cfg.logLevel)) out.logLevel = cfg.logLevel;
  }
  out.allowOrigins = [...new Set(out.allowOrigins)];
  out.allowFetch = [...new Set(out.allowFetch)];
  if (!out.logLevel) out.logLevel = 'warn';
  return out;
}

/** Create a mutable permission policy for one embedded Rotor view instance. */
export function createPermissionPolicy(config = {}, env = {}) {
  const merged = mergePermissions(config);
  const selfOrigin =
    env.selfOrigin ??
    (typeof location !== 'undefined' && location.origin && location.origin !== 'null'
      ? location.origin
      : null);
  const resolvedEnv = { selfOrigin };
  const originRules = [];
  const fetchRules = [];
  const warnings = [];

  for (const r of merged.allowOrigins) {
    const res = parseOriginRule(r, resolvedEnv);
    if (res.ok) originRules.push(res.rule);
    else if (res.warning) warnings.push(res.warning);
  }
  for (const r of merged.allowFetch) {
    const res = parseOriginRule(r, resolvedEnv);
    if (res.ok) fetchRules.push(res.rule);
    else if (res.warning) warnings.push(res.warning);
  }

  return {
    logLevel: merged.logLevel || 'warn',
    allowHttp: Boolean(merged.allowHttp),
    warnings,
    listOrigins() {
      return [...originRules, ...fetchRules].map((r) => r.origin || r.raw);
    },
    allowOrigin(raw) {
      const res = parseOriginRule(raw, resolvedEnv);
      if (res.ok) originRules.push(res.rule);
      return res;
    },
    revokeOrigin(raw) {
      const norm = normalizeOrigin(raw) || String(raw || '').trim();
      for (let i = originRules.length - 1; i >= 0; i--) {
        if (originRules[i].origin === norm || originRules[i].raw === raw) originRules.splice(i, 1);
      }
      for (let i = fetchRules.length - 1; i >= 0; i--) {
        if (fetchRules[i].origin === norm || fetchRules[i].raw === raw) fetchRules.splice(i, 1);
      }
    },
    checkFetch(rawUrl, baseUrl) {
      let url;
      try {
        url = baseUrl ? new URL(rawUrl, baseUrl) : new URL(rawUrl);
      } catch {
        return {
          allowed: false,
          reason: 'invalid-url',
          message: `Invalid src URL "${rawUrl}". Provide an absolute URL or set base-url / baseUrl.`,
        };
      }
      if (url.protocol !== 'https:' && url.protocol !== 'http:') {
        return {
          allowed: false,
          reason: 'unsupported-protocol',
          origin: url.origin,
          message: `Blocked fetch of "${url.href}": only https: (or explicitly allowed http:) URLs are permitted.`,
        };
      }
      const allRules = [...originRules, ...fetchRules];
      const matched = allRules.some((rule) => matchesRule(rule, url, merged.allowHttp));
      if (!matched) {
        return {
          allowed: false,
          reason: 'origin-not-allowed',
          origin: url.origin,
          url: url.href,
          message: `Blocked fetch of "${url.href}": origin "${url.origin}" is not allowed. Add allow-fetch="${url.origin}" (or permissions.allowFetch: ['${url.origin}']) to permit it.`,
        };
      }
      return { allowed: true, origin: url.origin, url: url.href };
    },
  };
}

export function logEmbed(policy, level, message) {
  const mode = policy?.logLevel || 'warn';
  if (mode === 'silent') return;
  if (level === 'debug' && mode !== 'debug') return;
  const fn = level === 'debug' ? console.debug : console.warn;
  if (typeof fn === 'function') fn(`[Rotor] ${message}`);
}
