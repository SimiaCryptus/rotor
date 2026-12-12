import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import {
  MAX_HISTORY,
  createLogger,
  getLogLevel,
  setLogLevel,
  getLogHistory,
  clearLogHistory,
  onLogEntry,
  summarizeValue,
  redactString,
  formatError,
  buildDiagnosticsReport,
} from '../src/js/logger.js';

describe('Structured browser logger (logger.js)', () => {
  beforeEach(() => {
    clearLogHistory();
    setLogLevel('silent');
  });

  it('respects valid log levels and ignores invalid ones', () => {
    setLogLevel('debug');
    assert.equal(getLogLevel(), 'debug');
    setLogLevel('not-a-level');
    assert.equal(getLogLevel(), 'debug');
    setLogLevel('silent');
    assert.equal(getLogLevel(), 'silent');
  });

  it('records scoped entries in bounded ring buffer and notifies listeners', () => {
    const seen = [];
    const unsub = onLogEntry((entry) => seen.push(entry));
    const log = createLogger('test-scope');

    log.info('hello world', { count: 3 });
    assert.equal(seen.length, 1);
    assert.equal(seen[0].scope, 'test-scope');
    assert.equal(seen[0].level, 'info');
    assert.equal(seen[0].message, 'hello world');
    assert.deepEqual(seen[0].data, { count: 3 });

    unsub();

    for (let i = 0; i < MAX_HISTORY + 25; i++) {
      log.debug(`entry-${i}`);
    }
    const hist = getLogHistory();
    assert.equal(hist.length, MAX_HISTORY);
    assert.equal(hist[hist.length - 1].message, `entry-${MAX_HISTORY + 24}`);
  });

  it('summarizes binary buffers, long strings, deep objects, and redacts secrets', () => {
    assert.equal(summarizeValue(new Uint8Array(64)), 'Uint8Array(64 bytes)');
    assert.equal(summarizeValue(new ArrayBuffer(128)), 'ArrayBuffer(128 bytes)');

    const longStr = 'a'.repeat(200);
    const summarizedStr = summarizeValue(longStr);
    assert.match(summarizedStr, /… \(200 chars\)$/);

    const redactedObj = summarizeValue({
      apiKey: 'sk-1234567890abcdef',
      Authorization: 'Bearer secret-token-value',
      password: 'hunter2',
      safe: 'visible',
      nested: { deep: { tooDeep: true } },
    });
    assert.equal(redactedObj.apiKey, '[REDACTED]');
    assert.equal(redactedObj.Authorization, '[REDACTED]');
    assert.equal(redactedObj.password, '[REDACTED]');
    assert.equal(redactedObj.safe, 'visible');
    assert.equal(redactedObj.nested.deep, '[Object]');

    assert.equal(redactString('Using sk-abcdefghijklmno12345 for auth'), 'Using [REDACTED] for auth');
    assert.equal(redactString('Header Bearer abc.def.ghi'), 'Header [REDACTED]');
  });

  it('formats errors safely and builds sanitized diagnostics report JSON', () => {
    const err = new Error('Failed with sk-1234567890abcdef');
    const formatted = formatError(err);
    assert.equal(formatted.name, 'Error');
    assert.equal(formatted.message, 'Failed with [REDACTED]');

    const log = createLogger('diag');
    log.warn('Storage almost full', { token: 'should-hide', usedKb: 4200 });

    const report = JSON.parse(buildDiagnosticsReport({ version: '1.0.0', apiKey: 'secret' }));
    assert.equal(report.app, 'Rotor');
    assert.equal(report.context.version, '1.0.0');
    assert.equal(report.context.apiKey, '[REDACTED]');
    assert.equal(report.recentLogs.length, 1);
    assert.equal(report.recentLogs[0].data.token, '[REDACTED]');
    assert.equal(report.recentLogs[0].data.usedKb, 4200);
  });
});
