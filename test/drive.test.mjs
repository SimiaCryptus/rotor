import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';

// Set build-time and minimal DOM globals before importing Drive modules.
globalThis.__GOOGLE_CLIENT_ID__ = 'test-client-id.apps.googleusercontent.com';
globalThis.__GOOGLE_API_KEY__ = 'test-api-key';
globalThis.__GOOGLE_APP_ID__ = '123456789012';
globalThis.addEventListener ||= () => {};
globalThis.HTMLElement ||= class {};
globalThis.document ||= {
  documentElement: { outerHTML: '<html></html>' },
  querySelector: () => null,
};

const { driveAvailable, MIME, EXT, SCOPES } = await import('../src/js/drive/config.js');
const { connect, hasToken, accessToken, clearToken, signOut } = await import(
  '../src/js/drive/auth.js'
);
const { AuthError, getMeta, download, createFile, updateFile } = await import(
  '../src/js/drive/api.js'
);
const { parseDoc, parseState } = await import('../src/js/drive/index.js');
const { starterDoc } = await import('../src/js/model/doc.js');

describe('Google Drive config (drive/config.js)', () => {
  const origLocation = globalThis.location;

  afterEach(() => {
    globalThis.location = origLocation;
  });

  it('exposes expected MIME, extension, and drive.file scope', () => {
    assert.equal(MIME, 'application/vnd.rotor+json');
    assert.equal(EXT, '.rotor');
    assert.equal(SCOPES, 'https://www.googleapis.com/auth/drive.file');
  });

  it('driveAvailable allows https, localhost, 127.0.0.1, and [::1], and rejects file:// and plain http', () => {
    globalThis.location = { protocol: 'https:', hostname: 'rotor.cognotik.com' };
    assert.equal(driveAvailable(), true);

    globalThis.location = { protocol: 'http:', hostname: 'localhost' };
    assert.equal(driveAvailable(), true);

    globalThis.location = { protocol: 'http:', hostname: '127.0.0.1' };
    assert.equal(driveAvailable(), true);

    globalThis.location = { protocol: 'http:', hostname: '[::1]' };
    assert.equal(driveAvailable(), true);

    globalThis.location = { protocol: 'file:', hostname: '' };
    assert.equal(driveAvailable(), false);

    globalThis.location = { protocol: 'http:', hostname: 'example.com' };
    assert.equal(driveAvailable(), false);
  });
});

describe('Google Drive auth (drive/auth.js)', () => {
  const origWindow = globalThis.window;
  const origDocument = globalThis.document;

  beforeEach(() => {
    clearToken();
    globalThis.document = {
      createElement: () => ({
        set src(v) {
          this._src = v;
        },
        get src() {
          return this._src;
        },
      }),
      head: {
        append(el) {
          // Simulate immediate script load
          queueMicrotask(() => el.onload?.());
        },
      },
    };
  });

  afterEach(() => {
    clearToken();
    globalThis.window = origWindow;
    globalThis.document = origDocument;
  });

  it('connect caches token, supports login_hint, and signOut revokes it', async () => {
    let capturedCfg = null;
    let revokedToken = null;
    globalThis.window = {
      google: {
        accounts: {
          oauth2: {
            initTokenClient(cfg) {
              capturedCfg = cfg;
              return {
                requestAccessToken() {
                  cfg.callback({ access_token: 'tok-123', expires_in: 3600 });
                },
              };
            },
            hasGrantedAllScopes: () => true,
            revoke(tok, cb) {
              revokedToken = tok;
              cb?.();
            },
          },
        },
      },
    };

    const t1 = await connect('user@example.com');
    assert.equal(t1, 'tok-123');
    assert.equal(capturedCfg.login_hint, 'user@example.com');
    assert.equal(hasToken(), true);
    assert.equal(accessToken(), 'tok-123');

    // Second connect returns cached token without re-invoking GIS
    capturedCfg = null;
    const t2 = await connect();
    assert.equal(t2, 'tok-123');
    assert.equal(capturedCfg, null);

    signOut();
    assert.equal(revokedToken, 'tok-123');
    assert.equal(hasToken(), false);
    assert.equal(accessToken(), null);
  });

  it('recovers cleanly if requestAccessToken throws synchronously', async () => {
    let attempts = 0;
    globalThis.window = {
      google: {
        accounts: {
          oauth2: {
            initTokenClient(cfg) {
              return {
                requestAccessToken() {
                  attempts++;
                  if (attempts === 1) throw new Error('boom');
                  cfg.callback({ access_token: 'tok-after-retry', expires_in: 3600 });
                },
              };
            },
            hasGrantedAllScopes: () => true,
            revoke() {},
          },
        },
      },
    };

    await assert.rejects(() => connect(), /boom/);
    const t = await connect();
    assert.equal(t, 'tok-after-retry');
  });

  it('maps GIS error_callback popup_closed to a clear message', async () => {
    globalThis.window = {
      google: {
        accounts: {
          oauth2: {
            initTokenClient(cfg) {
              return {
                requestAccessToken() {
                  cfg.error_callback({ type: 'popup_closed' });
                },
              };
            },
            hasGrantedAllScopes: () => true,
            revoke() {},
          },
        },
      },
    };

    await assert.rejects(() => connect(), /sign-in window was closed/);
  });
});

describe('Google Drive REST client (drive/api.js)', () => {
  const origFetch = globalThis.fetch;
  const origWindow = globalThis.window;
  const origDocument = globalThis.document;

  async function seedToken(tok = 'valid-token') {
    clearToken();
    globalThis.document = {
      createElement: () => ({}),
      head: { append: (el) => queueMicrotask(() => el.onload?.()) },
    };
    globalThis.window = {
      google: {
        accounts: {
          oauth2: {
            initTokenClient(cfg) {
              return {
                requestAccessToken() {
                  cfg.callback({ access_token: tok, expires_in: 3600 });
                },
              };
            },
            hasGrantedAllScopes: () => true,
            revoke() {},
          },
        },
      },
    };
    await connect();
  }

  afterEach(() => {
    clearToken();
    globalThis.fetch = origFetch;
    globalThis.window = origWindow;
    globalThis.document = origDocument;
  });

  it('throws AuthError when no token is present', async () => {
    clearToken();
    await assert.rejects(() => getMeta('file-1'), (e) => e instanceof AuthError && e.auth === true);
  });

  it('clears token and throws AuthError on 401 response', async () => {
    await seedToken();
    globalThis.fetch = async () => ({
      ok: false,
      status: 401,
      json: async () => ({}),
    });

    await assert.rejects(
      () => getMeta('file-1'),
      (e) => e instanceof AuthError && /expired/i.test(e.message)
    );
    assert.equal(hasToken(), false);
  });

  it('createFile sends valid multipart/related payload and updateFile sends PATCH media', async () => {
    await seedToken('tok-upload');
    const calls = [];
    globalThis.fetch = async (url, opts) => {
      calls.push({ url, opts });
      return {
        ok: true,
        status: 200,
        json: async () => ({ id: 'f1', name: 'Demo.rotor', headRevisionId: 'r1' }),
        text: async () => '{"format":"rotor/1"}',
      };
    };

    const created = await createFile({
      name: 'Demo.rotor',
      parents: ['folder-9'],
      mimeType: MIME,
      text: '{"format":"rotor/1"}',
    });
    assert.equal(created.id, 'f1');
    assert.match(calls[0].url, /uploadType=multipart/);
    assert.equal(calls[0].opts.method, 'POST');
    assert.equal(calls[0].opts.headers.authorization, 'Bearer tok-upload');
    assert.match(calls[0].opts.headers['content-type'], /^multipart\/related; boundary=rotor-/);
    assert.match(calls[0].opts.body, /"parents":\["folder-9"\]/);

    const updated = await updateFile('f1', '{"format":"rotor/1"}', MIME);
    assert.equal(updated.headRevisionId, 'r1');
    assert.match(calls[1].url, /\/files\/f1\?uploadType=media/);
    assert.equal(calls[1].opts.method, 'PATCH');

    const body = await download('f1');
    assert.equal(body, '{"format":"rotor/1"}');
    assert.match(calls[2].url, /alt=media&supportsAllDrives=true/);
  });
});

describe('Google Drive document & state parsing (drive/index.js)', () => {
  it('parseDoc handles empty files, .rotor JSON, embedded .rotor.html, and rejects invalid input', () => {
    const empty = parseDoc('   ');
    assert.equal(empty.fresh, true);
    assert.equal(empty.html, false);
    assert.equal(empty.doc.format, 'rotor/1');

    const sample = starterDoc();
    const fromJson = parseDoc(JSON.stringify(sample));
    assert.equal(fromJson.html, false);
    assert.equal(fromJson.doc.id, sample.id);

    const html = `<!doctype html><html><body><script type="application/json" id="rotor-data">${JSON.stringify(sample)}</script></body></html>`;
    const fromHtml = parseDoc(html);
    assert.equal(fromHtml.html, true);
    assert.equal(fromHtml.doc.id, sample.id);

    assert.throws(() => parseDoc('not json at all'), /Not a Rotor notebook/);
    assert.throws(() => parseDoc('<html><body>no data</body></html>'), /Not a Rotor notebook/);
  });

  it('parseState validates Drive launch state parameters', () => {
    assert.deepEqual(
      parseState('?state=' + encodeURIComponent(JSON.stringify({ action: 'open', ids: ['abc'] }))),
      { action: 'open', ids: ['abc'] }
    );
    assert.deepEqual(
      parseState(
        '?state=' + encodeURIComponent(JSON.stringify({ action: 'create', folderId: 'fld' }))
      ),
      { action: 'create', folderId: 'fld' }
    );
    assert.equal(parseState(''), null);
    assert.equal(parseState('?state=not-json'), null);
    assert.equal(parseState('?state=123'), null);
    assert.equal(parseState('?state=' + encodeURIComponent('{}')), null);
  });
});
