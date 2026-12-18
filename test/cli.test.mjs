import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  runCli,
  parseNotebookText,
  serializeNotebook,
  buildAgentPrompt,
  CLI_VERSION,
} from '../src/js/cli/index.js';
import { starterDoc } from '../src/js/model/doc.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

async function invoke(argv, stdin = null) {
  let out = '';
  let err = '';
  const code = await runCli(argv, {
    stdout: (s) => (out += s),
    stderr: (s) => (err += s),
    stdin,
  });
  return { code, out, err };
}

describe('Rotor Node.js CLI (src/js/cli/index.js)', () => {
  let tmpDir;

  before(async () => {
    tmpDir = await mkdtemp(path.join(os.tmpdir(), 'rotor-cli-test-'));
  });

  after(async () => {
    await rm(tmpDir, { recursive: true, force: true });
  });

  it('prints help, version, and agent prompt with exit code 0', async () => {
    const h = await invoke(['--help']);
    assert.equal(h.code, 0);
    assert.match(h.out, /standalone Node\.js CLI/);

    const v = await invoke(['--version']);
    assert.equal(v.code, 0);
    assert.equal(v.out.trim(), CLI_VERSION);

    const p = await invoke(['prompt']);
    assert.equal(p.code, 0);
    assert.match(p.out, /Agent Onboarding Cheatsheet/);
    assert.equal(p.out.trim(), buildAgentPrompt());
  });

  it('initializes starter and empty notebooks and guards against accidental overwrite', async () => {
    const file = path.join(tmpDir, 'starter.rotor');
    const res = await invoke(['init', file, '--title', 'Lab Notes', '--json']);
    assert.equal(res.code, 0, res.err);
    const created = JSON.parse(res.out);
    assert.equal(created.ok, true);
    assert.equal(created.title, 'Lab Notes');
    assert.ok(created.records > 0);
    assert.equal(created.dimensions, 3);

    // Refuses to overwrite without --force
    const dup = await invoke(['init', file]);
    assert.equal(dup.code, 1);
    assert.match(dup.err, /already exists/);

    // Overwrites with --force --empty
    const emptyRes = await invoke(['init', file, '--empty', '--force', '--title', 'Blank', '--json']);
    assert.equal(emptyRes.code, 0, emptyRes.err);
    const blank = JSON.parse(emptyRes.out);
    assert.equal(blank.title, 'Blank');
    assert.equal(blank.records, 0);
  });

  it('manages dimensions: add, list, rename, add-value, remove-value, delete', async () => {
    const file = path.join(tmpDir, 'dims.rotor');
    await invoke(['init', file, '--title', 'Dim Test']);

    // Add categorical dimension with CSV + repeatable --value
    const addRes = await invoke([
      'dims',
      'add',
      file,
      'Priority',
      '--values',
      'High,Medium',
      '--value',
      'Low',
      '--note',
      'Triage level',
      '--json',
    ]);
    assert.equal(addRes.code, 0, addRes.err);
    const added = JSON.parse(addRes.out).dimension;
    assert.equal(added.name, 'Priority');
    assert.equal(added.kind, 'categorical');
    assert.deepEqual(
      added.values.map((v) => v.label),
      ['High', 'Medium', 'Low']
    );

    // Add date dimension
    const dateRes = await invoke([
      'dims',
      'add',
      file,
      'Updated Month',
      '--kind',
      'date',
      '--source',
      'modified',
      '--granularity',
      'month',
      '--json',
    ]);
    assert.equal(dateRes.code, 0, dateRes.err);
    assert.equal(JSON.parse(dateRes.out).dimension.granularity, 'month');

    // Add value to categorical dimension
    const valRes = await invoke(['dims', 'add-value', file, 'priority', 'Urgent', '--json']);
    assert.equal(valRes.code, 0, valRes.err);
    assert.equal(JSON.parse(valRes.out).value.label, 'Urgent');

    // List dimensions
    const listRes = await invoke(['dims', 'list', file, '--json']);
    assert.equal(listRes.code, 0, listRes.err);
    const dims = JSON.parse(listRes.out).dimensions;
    const prio = dims.find((d) => d.name === 'Priority');
    assert.ok(prio);
    assert.equal(prio.values.length, 4);

    // Rename dimension
    const renRes = await invoke(['dims', 'rename', file, 'Priority', 'Urgency', '--json']);
    assert.equal(renRes.code, 0, renRes.err);
    assert.equal(JSON.parse(renRes.out).dimension.name, 'Urgency');

    // Remove value
    const rmVal = await invoke(['dims', 'remove-value', file, 'Urgency', 'Low', '--json']);
    assert.equal(rmVal.code, 0, rmVal.err);
    assert.equal(JSON.parse(rmVal.out).removed.label, 'Low');

    // Delete dimension
    const delRes = await invoke(['dims', 'delete', file, 'Urgency', '--json']);
    assert.equal(delRes.code, 0, delRes.err);

    const check = await invoke(['validate', file, '--json']);
    assert.equal(check.code, 0, check.err);
    assert.equal(JSON.parse(check.out).ok, true);
  });

  it('adds, lists, searches, updates, and deletes records by dimension and text', async () => {
    const file = path.join(tmpDir, 'records.rotor');
    await invoke(['init', file, '--title', 'Records Test']);
    await invoke(['dims', 'add', file, 'Priority', '--values', 'P0,P1,P2']);

    // Add record with explicit -d flags (auto-creates new value "Systems" on Topic)
    const add1 = await invoke([
      'records',
      'add',
      file,
      'Design distributed lock manager',
      '-d',
      'Topic=Systems',
      '-d',
      'Status=Open',
      '-d',
      'Priority=P0',
      '--json',
    ]);
    assert.equal(add1.code, 0, add1.err);
    const r1 = JSON.parse(add1.out).record;
    assert.deepEqual(r1.coords.Topic, ['Systems']);
    assert.deepEqual(r1.coords.Status, ['Open']);
    assert.deepEqual(r1.coords.Priority, ['P0']);

    // Add record with --capture syntax
    const add2 = await invoke([
      'records',
      'add',
      file,
      'Review paper topic:AI status:Done priority:P1',
      '--capture',
      '--json',
    ]);
    assert.equal(add2.code, 0, add2.err);
    const r2 = JSON.parse(add2.out).record;
    assert.equal(r2.content, 'Review paper');
    assert.deepEqual(r2.coords.Topic, ['AI']);
    assert.deepEqual(r2.coords.Status, ['Done']);
    assert.deepEqual(r2.coords.Priority, ['P1']);

    // Reject unknown value under --strict-values
    const strictFail = await invoke([
      'records',
      'add',
      file,
      'Strict test',
      '-d',
      'Status=Nonexistent',
      '--strict-values',
    ]);
    assert.equal(strictFail.code, 1);
    assert.match(strictFail.err, /strict-values/);

    // Search by dimension + text
    const search1 = await invoke([
      'records',
      'search',
      file,
      'lock',
      '-d',
      'Topic=Systems',
      '-d',
      'Priority=P0',
      '--json',
    ]);
    assert.equal(search1.code, 0, search1.err);
    const found = JSON.parse(search1.out);
    assert.equal(found.total, 1);
    assert.equal(found.records[0].id, r1.id);

    // Search with --exclude and --unassigned
    const unassigned = await invoke(['records', 'list', file, '--unassigned', 'Status', '--json']);
    assert.equal(unassigned.code, 0, unassigned.err);
    assert.equal(JSON.parse(unassigned.out).total, 1);

    const excluded = await invoke([
      'records',
      'list',
      file,
      '-d',
      'Topic=AI',
      '-x',
      'Status=Done',
      '--json',
    ]);
    assert.equal(excluded.code, 0, excluded.err);
    const exIds = JSON.parse(excluded.out).records.map((r) => r.id);
    assert.ok(!exIds.includes(r2.id));

    // Get single record
    const getRes = await invoke(['records', 'get', file, r1.id, '--json']);
    assert.equal(getRes.code, 0, getRes.err);
    assert.equal(JSON.parse(getRes.out).content, 'Design distributed lock manager');

    // Update record content and dimensions
    const updRes = await invoke([
      'records',
      'update',
      file,
      r1.id,
      '--content',
      'Ship distributed lock manager',
      '--set-dim',
      'Status=Done',
      '--add-dim',
      'Topic=AI',
      '--remove-dim',
      'Priority',
      '--json',
    ]);
    assert.equal(updRes.code, 0, updRes.err);
    const updated = JSON.parse(updRes.out).record;
    assert.equal(updated.content, 'Ship distributed lock manager');
    assert.deepEqual(updated.coords.Status, ['Done']);
    assert.deepEqual(updated.coords.Topic, ['Systems', 'AI']);
    assert.equal(updated.coords.Priority, undefined);

    // Delete record
    const delRes = await invoke(['records', 'delete', file, r1.id, '--json']);
    assert.equal(delRes.code, 0, delRes.err);
    const missing = await invoke(['records', 'get', file, r1.id]);
    assert.equal(missing.code, 1);
  });

  it('projects pivot tables and manages views', async () => {
    const file = path.join(tmpDir, 'pivot.rotor');
    await invoke(['init', file, '--title', 'Pivot Test']);

    const piv = await invoke(['pivot', file, '--rows', 'Topic', '--cols', 'Status', '--counts', '--json']);
    assert.equal(piv.code, 0, piv.err);
    const data = JSON.parse(piv.out);
    assert.deepEqual(data.view.rows, ['Topic']);
    assert.deepEqual(data.view.cols, ['Status']);
    assert.equal(data.total, 6);
    assert.ok(data.rows.length >= 2);

    const viewAdd = await invoke([
      'views',
      'add',
      file,
      'Status x Topic',
      '--rows',
      'Status',
      '--cols',
      'Topic',
      '--activate',
      '--json',
    ]);
    assert.equal(viewAdd.code, 0, viewAdd.err);

    const viewList = await invoke(['views', 'list', file, '--json']);
    assert.equal(viewList.code, 0, viewList.err);
    const views = JSON.parse(viewList.out).views;
    assert.equal(views.length, 3);
    assert.equal(views.find((v) => v.name === 'Status x Topic')?.active, true);
  });

  it('preserves surrounding HTML template when editing a .rotor.html file in place', async () => {
    const htmlFile = path.join(tmpDir, 'notebook.rotor.html');
    const doc = starterDoc();
    const shell = `<!doctype html><html><head><title>Test</title></head><body><script type="application/json" id="rotor-data">${JSON.stringify(doc)}</script><script>console.log("app");</script></body></html>`;
    await writeFile(htmlFile, shell, 'utf8');

    const add = await invoke(['records', 'add', htmlFile, 'HTML note', '-d', 'Topic=AI', '--json']);
    assert.equal(add.code, 0, add.err);

    const rawAfter = await readFile(htmlFile, 'utf8');
    assert.ok(rawAfter.startsWith('<!doctype html>'));
    assert.ok(rawAfter.includes('console.log("app")'));
    const parsed = parseNotebookText(rawAfter);
    assert.equal(parsed.format, 'html');
    assert.equal(parsed.doc.items.length, doc.items.length + 1);
    assert.ok(serializeNotebook(parsed.doc, parsed).startsWith('<!doctype html>'));
  });

  it('supports stdin ("-") and non-destructive -o output', async () => {
    const doc = starterDoc();
    const raw = JSON.stringify(doc);

    const info = await invoke(['info', '-', '--json'], raw);
    assert.equal(info.code, 0, info.err);
    assert.equal(JSON.parse(info.out).counts.records, doc.items.length);

    const piped = await invoke(['records', 'add', '-', 'Piped record', '-d', 'Topic=AI', '-o', '-'], raw);
    assert.equal(piped.code, 0, piped.err);
    const updatedDoc = JSON.parse(piped.out);
    assert.equal(updatedDoc.items.length, doc.items.length + 1);
  });

  it('returns exit code 2 for CLI usage errors and 1 for invalid documents', async () => {
    const badCmd = await invoke(['nonexistent-cmd']);
    assert.equal(badCmd.code, 2);

    const badFlag = await invoke(['info', 'foo.rotor', '-z']);
    assert.equal(badFlag.code, 2);

    const badDoc = await invoke(['validate', '-'], '{"format":"other/1"}');
    assert.equal(badDoc.code, 1);
  });

  it('built dist/rotor.mjs executes end-to-end as a standalone CLI', async () => {
    const cliPath = path.join(root, 'dist', 'rotor.mjs');
    const res = spawnSync(process.execPath, [cliPath, '--version'], { encoding: 'utf8' });
    assert.equal(res.status, 0, res.stderr);
    assert.equal(res.stdout.trim(), CLI_VERSION);

    const file = path.join(tmpDir, 'e2e-cli.rotor');
    const initRes = spawnSync(process.execPath, [cliPath, 'init', file, '--title', 'Bundled CLI'], {
      encoding: 'utf8',
    });
    assert.equal(initRes.status, 0, initRes.stderr);

    const listRes = spawnSync(
      process.execPath,
      [cliPath, 'records', 'search', file, 'Improv', '-d', 'Status=Done', '--json'],
      { encoding: 'utf8' }
    );
    assert.equal(listRes.status, 0, listRes.stderr);
    const parsed = JSON.parse(listRes.stdout);
    assert.equal(parsed.total, 1);
    assert.match(parsed.records[0].content, /Improv/);
  });
});
