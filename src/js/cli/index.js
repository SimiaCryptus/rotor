// Rotor standalone Node.js CLI & programmatic library.
// Zero external dependencies; reuses Rotor's pure core model (src/js/model/*).
import { readFile, writeFile, access, mkdir } from 'node:fs/promises';
import path from 'node:path';
import {
  starterDoc,
  emptyDoc,
  dimOf,
  isDate,
  valLabel,
  coordsOf,
  valueObjs,
  assertInvariants,
  migrate,
} from '../model/doc.js';
import { parseCapture } from '../model/capture.js';
import { project } from '../model/project.js';
import { validateElement } from '../model/elements.js';
import { uid, now } from '../util.js';

export const CLI_VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.0.0';

const ROTOR_DATA_RE =
  /(<script\s+type="application\/json"\s+id="rotor-data">)([\s\S]*?)(<\/script>)/i;
const VALID_DATE_SOURCES = new Set(['created', 'modified']);
const VALID_GRANULARITIES = new Set(['day', 'week', 'month', 'quarter', 'year']);
const VALID_SORTS = new Set(['created', 'modified', 'alpha']);

export class CliUsageError extends Error {
  constructor(message) {
    super(message);
    this.name = 'CliUsageError';
    this.exitCode = 2;
  }
}

export class CliDomainError extends Error {
  constructor(message) {
    super(message);
    this.name = 'CliDomainError';
    this.exitCode = 1;
  }
}

// ---- Notebook file parsing & serialization (.rotor, .json, .rotor.html) ----

function embedJsonForHtml(doc) {
  return JSON.stringify(doc)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function parseNotebookText(text) {
  const trimmed = String(text ?? '').trim();
  if (!trimmed) throw new CliDomainError('Input notebook is empty.');
  if (trimmed.startsWith('<')) {
    const match = trimmed.match(ROTOR_DATA_RE);
    if (!match || !match[2].trim()) {
      throw new CliDomainError(
        'HTML file has no embedded Rotor notebook (<script id="rotor-data">).'
      );
    }
    try {
      const doc = migrate(JSON.parse(match[2]));
      return { doc, format: 'html', htmlTemplate: trimmed };
    } catch (err) {
      throw new CliDomainError(`Invalid embedded Rotor JSON: ${err.message}`);
    }
  }
  try {
    const doc = migrate(JSON.parse(trimmed));
    return { doc, format: 'json', htmlTemplate: null };
  } catch (err) {
    throw new CliDomainError(`Invalid Rotor JSON: ${err.message}`);
  }
}

export function serializeNotebook(doc, { format = 'json', htmlTemplate = null } = {}) {
  assertInvariants(doc);
  if (format === 'html') {
    if (!htmlTemplate || !ROTOR_DATA_RE.test(htmlTemplate)) {
      throw new CliDomainError(
        'Cannot write HTML output without an existing .rotor.html template.'
      );
    }
    return htmlTemplate.replace(
      ROTOR_DATA_RE,
      (_m, open, _body, close) => open + embedJsonForHtml(doc) + close
    );
  }
  return JSON.stringify(doc, null, 2) + '\n';
}

export async function loadNotebook(filePath, stdinText = null) {
  if (!filePath) throw new CliUsageError('Missing notebook file path (or "-" for stdin).');
  let raw;
  if (filePath === '-') {
    if (stdinText == null) {
      raw = await readStdin();
    } else {
      raw = stdinText;
    }
  } else {
    try {
      raw = await readFile(filePath, 'utf8');
    } catch (err) {
      throw new CliUsageError(`Cannot read "${filePath}": ${err.message}`);
    }
  }
  return parseNotebookText(raw);
}

export async function saveNotebook(
  filePath,
  doc,
  { format = 'json', htmlTemplate = null, io = null } = {}
) {
  const targetFormat =
    filePath && filePath !== '-' && /\.html?$/i.test(filePath) && htmlTemplate
      ? 'html'
      : filePath === '-'
        ? 'json'
        : format;
  const output = serializeNotebook(doc, { format: targetFormat, htmlTemplate });
  if (filePath === '-') {
    if (io?.stdout) io.stdout(output);
    else process.stdout.write(output);
    return;
  }
  await mkdir(path.dirname(path.resolve(filePath)), { recursive: true });
  await writeFile(filePath, output, 'utf8');
}

async function readStdin() {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  return Buffer.concat(chunks).toString('utf8');
}

// ---- Dimension & value resolution helpers ----

export function resolveDim(doc, ref) {
  const q = String(ref ?? '').trim();
  if (!q) return null;
  const low = q.toLowerCase();
  return (
    doc.dimensions.find((d) => d.id === q) ||
    doc.dimensions.find((d) => d.name.toLowerCase() === low) ||
    doc.dimensions.find((d) => d.name.toLowerCase().startsWith(low)) ||
    null
  );
}

export function resolveValue(doc, dim, ref) {
  const q = String(ref ?? '').trim();
  if (!q) return null;
  if (q === '—' || q === '-' || q.toLowerCase() === 'unassigned') return { id: null, label: '—' };
  const low = q.toLowerCase();
  const objs = valueObjs(doc, dim.id);
  return (
    objs.find((v) => v.id === q) ||
    objs.find((v) => v.label.toLowerCase() === low) ||
    objs.find((v) => v.label.toLowerCase().startsWith(low)) ||
    null
  );
}

function parseDimValuePair(spec, flagName = '--dim') {
  const s = String(spec ?? '').trim();
  const eq = s.indexOf('=');
  const colon = s.indexOf(':');
  let sep = -1;
  if (eq > 0 && (colon < 0 || eq < colon)) sep = eq;
  else if (colon > 0) sep = colon;
  if (sep <= 0) {
    throw new CliUsageError(
      `Invalid ${flagName} "${spec}". Expected <dimension>=<value> (or <dimension>:<value>).`
    );
  }
  const dimRef = s.slice(0, sep).trim();
  const valRef = s.slice(sep + 1).trim();
  if (!dimRef || !valRef) {
    throw new CliUsageError(
      `Invalid ${flagName} "${spec}". Both dimension and value are required.`
    );
  }
  return { dimRef, valRef };
}

function touchDoc(doc) {
  doc.rev = (Number(doc.rev) || 0) + 1;
  doc.savedAt = now();
  assertInvariants(doc);
}

// ---- Domain operations (exported for both CLI and library consumers) ----

export function addDimension(
  doc,
  { name, kind = 'categorical', values = [], source = 'created', granularity = 'week', note = '' }
) {
  const cleanName = String(name ?? '').trim();
  if (!cleanName) throw new CliUsageError('Dimension name is required.');
  if (doc.dimensions.some((d) => d.name.toLowerCase() === cleanName.toLowerCase())) {
    throw new CliDomainError(`Dimension "${cleanName}" already exists.`);
  }
  if (kind !== 'categorical' && kind !== 'date') {
    throw new CliUsageError(`Invalid dimension kind "${kind}". Expected "categorical" or "date".`);
  }
  const dim = {
    id: uid('d'),
    name: cleanName,
    kind,
    values: [],
  };
  if (note) dim.note = String(note);
  if (kind === 'date') {
    if (!VALID_DATE_SOURCES.has(source)) {
      throw new CliUsageError(`Invalid date source "${source}". Expected "created" or "modified".`);
    }
    if (!VALID_GRANULARITIES.has(granularity)) {
      throw new CliUsageError(
        `Invalid granularity "${granularity}". Expected one of: ${[...VALID_GRANULARITIES].join(', ')}.`
      );
    }
    dim.source = source;
    dim.granularity = granularity;
  } else {
    const seen = new Set();
    for (const raw of values) {
      const label = String(raw ?? '').trim();
      if (!label) continue;
      const key = label.toLowerCase();
      if (seen.has(key)) throw new CliDomainError(`Duplicate dimension value "${label}".`);
      seen.add(key);
      dim.values.push({ id: uid('v'), label });
    }
  }
  doc.dimensions.push(dim);
  touchDoc(doc);
  return dim;
}

export function renameDimension(doc, dimRef, newName) {
  const dim = resolveDim(doc, dimRef);
  if (!dim) throw new CliDomainError(`Dimension not found: "${dimRef}".`);
  const clean = String(newName ?? '').trim();
  if (!clean) throw new CliUsageError('New dimension name is required.');
  if (doc.dimensions.some((d) => d.id !== dim.id && d.name.toLowerCase() === clean.toLowerCase())) {
    throw new CliDomainError(`Another dimension named "${clean}" already exists.`);
  }
  dim.name = clean;
  touchDoc(doc);
  return dim;
}

export function deleteDimension(doc, dimRef) {
  const dim = resolveDim(doc, dimRef);
  if (!dim) throw new CliDomainError(`Dimension not found: "${dimRef}".`);
  doc.dimensions = doc.dimensions.filter((d) => d.id !== dim.id);
  for (const item of doc.items) {
    if (item.coords && dim.id in item.coords) delete item.coords[dim.id];
  }
  for (const v of doc.views) {
    v.rows = (v.rows || []).filter((id) => id !== dim.id);
    v.cols = (v.cols || []).filter((id) => id !== dim.id);
    if (v.pages) delete v.pages[dim.id];
    if (v.excludes) delete v.excludes[dim.id];
  }
  touchDoc(doc);
  return dim;
}

export function addDimensionValue(doc, dimRef, label) {
  const dim = resolveDim(doc, dimRef);
  if (!dim) throw new CliDomainError(`Dimension not found: "${dimRef}".`);
  if (dim.kind === 'date') {
    throw new CliDomainError(`Cannot add values to date dimension "${dim.name}".`);
  }
  const clean = String(label ?? '').trim();
  if (!clean) throw new CliUsageError('Value label is required.');
  if (dim.values.some((v) => v.label.toLowerCase() === clean.toLowerCase())) {
    throw new CliDomainError(`Value "${clean}" already exists on dimension "${dim.name}".`);
  }
  const val = { id: uid('v'), label: clean };
  dim.values.push(val);
  touchDoc(doc);
  return { dim, value: val };
}

export function removeDimensionValue(doc, dimRef, valRef) {
  const dim = resolveDim(doc, dimRef);
  if (!dim) throw new CliDomainError(`Dimension not found: "${dimRef}".`);
  if (dim.kind === 'date') {
    throw new CliDomainError(`Cannot remove values from date dimension "${dim.name}".`);
  }
  const val = resolveValue(doc, dim, valRef);
  if (!val || val.id == null) {
    throw new CliDomainError(`Value "${valRef}" not found on dimension "${dim.name}".`);
  }
  dim.values = dim.values.filter((v) => v.id !== val.id);
  for (const item of doc.items) {
    if (item.coords?.[dim.id]) {
      item.coords[dim.id] = item.coords[dim.id].filter((id) => id !== val.id);
      if (!item.coords[dim.id].length) delete item.coords[dim.id];
    }
  }
  for (const view of doc.views) {
    if (view.pages?.[dim.id]) {
      view.pages[dim.id] = view.pages[dim.id].filter((id) => id !== val.id);
      if (!view.pages[dim.id].length) delete view.pages[dim.id];
    }
    if (view.excludes?.[dim.id]) {
      view.excludes[dim.id] = view.excludes[dim.id].filter((id) => id !== val.id);
      if (!view.excludes[dim.id].length) delete view.excludes[dim.id];
    }
  }
  touchDoc(doc);
  return { dim, value: val };
}

function ensureCoordValue(doc, dimRef, valRef, { strictValues = false } = {}) {
  const dim = resolveDim(doc, dimRef);
  if (!dim) throw new CliDomainError(`Dimension not found: "${dimRef}".`);
  if (dim.kind === 'date') {
    throw new CliDomainError(`Cannot assign coordinates on computed date dimension "${dim.name}".`);
  }
  let val = dim.values.find(
    (v) => v.id === valRef || v.label.toLowerCase() === valRef.toLowerCase()
  );
  if (!val) {
    if (strictValues) {
      throw new CliDomainError(
        `Value "${valRef}" does not exist on dimension "${dim.name}" (--strict-values).`
      );
    }
    val = { id: uid('v'), label: valRef };
    dim.values.push(val);
  }
  return { dim, val };
}

export function addRecord(
  doc,
  { content = '', dims = [], capture = false, strictValues = false, element = null }
) {
  let finalContent = String(content ?? '');
  const coords = {};
  if (capture && finalContent) {
    const parsed = parseCapture(doc, finalContent);
    finalContent = parsed.content;
    for (const [did, vids] of Object.entries(parsed.coords)) {
      coords[did] = [...vids];
    }
  }
  for (const spec of dims) {
    const { dimRef, valRef } = parseDimValuePair(spec, '--dim');
    const { dim, val } = ensureCoordValue(doc, dimRef, valRef, { strictValues });
    const list = (coords[dim.id] ||= []);
    if (!list.includes(val.id)) list.push(val.id);
  }
  if (!finalContent.trim() && !element) {
    throw new CliUsageError('Record content (or --element) is required.');
  }
  const ts = now();
  const item = {
    id: uid('i'),
    content: finalContent,
    coords,
    created: ts,
    modified: ts,
  };
  if (element != null) {
    validateElement(element);
    item.element = element;
  }
  doc.items.push(item);
  touchDoc(doc);
  return item;
}

export function updateRecord(
  doc,
  id,
  { content = undefined, setDims = [], addDims = [], removeDims = [], strictValues = false }
) {
  const item = doc.items.find((i) => i.id === id);
  if (!item) throw new CliDomainError(`Record not found: "${id}".`);
  if (item.enc && content !== undefined) {
    throw new CliDomainError(
      `Record "${id}" is encrypted; plaintext content cannot be overwritten directly.`
    );
  }
  if (content !== undefined) item.content = String(content);

  // Replace entire coordinate list for each --set-dim dimension (group multiple --set-dim for the same dim)
  const setByDim = new Map();
  for (const spec of setDims) {
    const { dimRef, valRef } = parseDimValuePair(spec, '--set-dim');
    const { dim, val } = ensureCoordValue(doc, dimRef, valRef, { strictValues });
    const list = setByDim.get(dim.id) || [];
    if (!list.includes(val.id)) list.push(val.id);
    setByDim.set(dim.id, list);
  }
  for (const [did, vids] of setByDim.entries()) {
    item.coords[did] = vids;
  }

  for (const spec of addDims) {
    const { dimRef, valRef } = parseDimValuePair(spec, '--add-dim');
    const { dim, val } = ensureCoordValue(doc, dimRef, valRef, { strictValues });
    const list = (item.coords[dim.id] ||= []);
    if (!list.includes(val.id)) list.push(val.id);
  }

  for (const spec of removeDims) {
    const s = String(spec ?? '').trim();
    if (s.includes('=') || s.includes(':')) {
      const { dimRef, valRef } = parseDimValuePair(s, '--remove-dim');
      const dim = resolveDim(doc, dimRef);
      if (!dim) throw new CliDomainError(`Dimension not found: "${dimRef}".`);
      const val = resolveValue(doc, dim, valRef);
      if (!val || val.id == null) {
        throw new CliDomainError(`Value "${valRef}" not found on dimension "${dim.name}".`);
      }
      if (item.coords[dim.id]) {
        item.coords[dim.id] = item.coords[dim.id].filter((vid) => vid !== val.id);
        if (!item.coords[dim.id].length) delete item.coords[dim.id];
      }
    } else {
      const dim = resolveDim(doc, s);
      if (!dim) throw new CliDomainError(`Dimension not found: "${s}".`);
      delete item.coords[dim.id];
    }
  }

  item.modified = now();
  touchDoc(doc);
  return item;
}

export function deleteRecord(doc, id) {
  const idx = doc.items.findIndex((i) => i.id === id);
  if (idx < 0) throw new CliDomainError(`Record not found: "${id}".`);
  const [removed] = doc.items.splice(idx, 1);
  touchDoc(doc);
  return removed;
}

export function queryRecords(
  doc,
  { dims = [], excludes = [], unassigned = [], query = '', sort = 'created', limit = null } = {}
) {
  if (!VALID_SORTS.has(sort)) {
    throw new CliUsageError(`Invalid --sort "${sort}". Expected created, modified, or alpha.`);
  }
  const inc = {};
  const exc = {};

  for (const spec of dims) {
    const { dimRef, valRef } = parseDimValuePair(spec, '--dim');
    const dim = resolveDim(doc, dimRef);
    if (!dim) throw new CliDomainError(`Dimension not found: "${dimRef}".`);
    const val = resolveValue(doc, dim, valRef);
    if (!val) {
      // Filtering by a value that does not exist in this dimension yields zero matches
      inc[dim.id] = ['__nonexistent__'];
    } else {
      (inc[dim.id] ||= []).push(val.id);
    }
  }
  for (const dimRef of unassigned) {
    const dim = resolveDim(doc, dimRef);
    if (!dim) throw new CliDomainError(`Dimension not found: "${dimRef}".`);
    (inc[dim.id] ||= []).push(null);
  }
  for (const spec of excludes) {
    const { dimRef, valRef } = parseDimValuePair(spec, '--exclude');
    const dim = resolveDim(doc, dimRef);
    if (!dim) throw new CliDomainError(`Dimension not found: "${dimRef}".`);
    const val = resolveValue(doc, dim, valRef);
    if (val) (exc[dim.id] ||= []).push(val.id);
  }

  const q = String(query ?? '')
    .trim()
    .toLowerCase();
  const setOf = (it, did) => {
    const s = coordsOf(doc, it, did);
    return s.length ? s : [null];
  };

  let matches = doc.items.filter((it) => {
    for (const [did, sel] of Object.entries(inc)) {
      if (sel.length && !setOf(it, did).some((v) => sel.includes(v))) return false;
    }
    for (const [did, sel] of Object.entries(exc)) {
      if (sel.length && setOf(it, did).some((v) => sel.includes(v))) return false;
    }
    if (!q) return true;
    if ((it.content || '').toLowerCase().includes(q)) return true;
    if ((it.element?.title || '').toLowerCase().includes(q)) return true;
    if ((it.element?.type || '').toLowerCase().includes(q)) return true;
    return false;
  });

  matches.sort(
    sort === 'alpha'
      ? (a, b) => (a.content || '').localeCompare(b.content || '')
      : sort === 'modified'
        ? (a, b) => String(b.modified || '').localeCompare(String(a.modified || ''))
        : (a, b) => String(a.created || '').localeCompare(String(b.created || ''))
  );

  if (limit != null) {
    if (!Number.isInteger(limit) || limit < 0) {
      throw new CliUsageError(`Invalid --limit "${limit}". Expected a non-negative integer.`);
    }
    matches = matches.slice(0, limit);
  }
  return matches;
}

export function formatRecordObject(doc, item) {
  const coords = {};
  for (const d of doc.dimensions) {
    const ids = coordsOf(doc, item, d.id);
    if (ids.length) {
      coords[d.name] = ids.map((vid) => valLabel(doc, d.id, vid));
    }
  }
  return {
    id: item.id,
    content: item.enc ? '[encrypted]' : item.content,
    encrypted: Boolean(item.enc),
    coords,
    rawCoords: item.coords,
    created: item.created,
    modified: item.modified,
    ...(item.element ? { element: item.element } : {}),
  };
}

export function projectNotebook(
  doc,
  {
    viewRef = null,
    rows = null,
    cols = null,
    dims = [],
    excludes = [],
    query = '',
    showEmpty = true,
    showUnassigned = true,
  } = {}
) {
  let baseView = null;
  if (viewRef) {
    const low = String(viewRef).toLowerCase();
    baseView =
      doc.views.find((v) => v.id === viewRef) ||
      doc.views.find((v) => v.name.toLowerCase() === low) ||
      doc.views.find((v) => v.name.toLowerCase().startsWith(low));
    if (!baseView) throw new CliDomainError(`View not found: "${viewRef}".`);
  } else {
    baseView = doc.views.find((v) => v.id === doc.activeView) ||
      doc.views[0] || {
        id: 'w_adhoc',
        name: 'Ad-hoc',
        rows: [],
        cols: [],
        pages: {},
        excludes: {},
        options: { showEmpty: true, showUnassigned: true },
      };
  }

  const resolveAxis = (refs) =>
    refs.map((r) => {
      const d = resolveDim(doc, r);
      if (!d) throw new CliDomainError(`Dimension not found: "${r}".`);
      return d.id;
    });

  const pages = { ...(baseView.pages || {}) };
  const exc = { ...(baseView.excludes || {}) };
  for (const spec of dims) {
    const { dimRef, valRef } = parseDimValuePair(spec, '--dim');
    const d = resolveDim(doc, dimRef);
    if (!d) throw new CliDomainError(`Dimension not found: "${dimRef}".`);
    const v = resolveValue(doc, d, valRef);
    (pages[d.id] ||= []).push(v ? v.id : '__nonexistent__');
  }
  for (const spec of excludes) {
    const { dimRef, valRef } = parseDimValuePair(spec, '--exclude');
    const d = resolveDim(doc, dimRef);
    if (!d) throw new CliDomainError(`Dimension not found: "${dimRef}".`);
    const v = resolveValue(doc, d, valRef);
    if (v) (exc[d.id] ||= []).push(v.id);
  }

  const view = {
    ...baseView,
    rows: rows != null ? resolveAxis(rows) : [...(baseView.rows || [])],
    cols: cols != null ? resolveAxis(cols) : [...(baseView.cols || [])],
    pages,
    excludes: exc,
    options: { ...(baseView.options || {}), showEmpty, showUnassigned },
  };

  const proj = project(doc, view, query);
  const labelTuple = (dimIds, tuple) =>
    tuple.length ? tuple.map((vid, idx) => valLabel(doc, dimIds[idx], vid)).join(' / ') : 'All';

  const colHeaders = proj.colKeys.map((c) => labelTuple(view.cols, c));
  const matrix = proj.rowKeys.map((r) => ({
    row: labelTuple(view.rows, r),
    count: proj.rowCount(r),
    cells: proj.colKeys.map((c) => {
      const entries = proj.cell(r, c);
      return {
        col: labelTuple(view.cols, c),
        count: entries.length,
        records: entries.map(({ item, primary }) => ({
          id: item.id,
          primary,
          content: item.enc ? '[encrypted]' : item.content,
        })),
      };
    }),
  }));

  return {
    view: {
      name: view.name,
      rows: view.rows.map((id) => dimOf(doc, id)?.name ?? id),
      cols: view.cols.map((id) => dimOf(doc, id)?.name ?? id),
    },
    total: proj.total,
    colHeaders,
    rows: matrix,
  };
}

// ---- Help & Agent Prompt ----

export function buildAgentPrompt() {
  return [
    '# Rotor CLI — Agent Onboarding Cheatsheet',
    '',
    'Rotor notebooks are `rotor/1` JSON cubes (`.rotor`, `.json`, or self-contained `.rotor.html`).',
    'Every record (`item`) has `id`, `content`, `coords: { [dimId]: valueId[] }`, `created`, `modified`.',
    'Dimensions are either `categorical` (explicit `values`) or `date` (computed from `created`/`modified`).',
    '',
    '## Install',
    '```bash',
    'curl -fsSL https://rotor.cognotik.com/rotor.mjs -o rotor.mjs && chmod +x rotor.mjs',
    '```',
    '',
    '## Core Commands (all support `--json` for machine-readable output)',
    '- `node rotor.mjs init notes.rotor --title "Research" --empty` — create a notebook',
    '- `node rotor.mjs info notes.rotor --json` — inspect counts & metadata',
    '- `node rotor.mjs validate notes.rotor --json` — verify `rotor/1` invariants (exit 0=ok, 1=invalid)',
    '- `node rotor.mjs dims list notes.rotor --json` — list dimensions and values',
    '- `node rotor.mjs dims add notes.rotor "Priority" --values "High,Medium,Low"` — add a dimension',
    '- `node rotor.mjs dims add-value notes.rotor Topic "Systems"` — add a value to a dimension',
    '- `node rotor.mjs records add notes.rotor "Draft RFC" -d Topic=AI -d Status=Open --json` — add a record',
    '- `node rotor.mjs records add notes.rotor "Call Bob topic:AI status:Open" --capture --json` — quick-capture syntax',
    '- `node rotor.mjs records list notes.rotor -d Topic=AI --json` — list records filtered by dimensions',
    '- `node rotor.mjs records search notes.rotor "RFC" -d Status=Open -x Priority=Low --json` — search records',
    '- `node rotor.mjs records update notes.rotor <id> --set-dim Status=Done --json` — update record/coords',
    '- `node rotor.mjs records delete notes.rotor <id>` — delete a record',
    '- `node rotor.mjs pivot notes.rotor --rows Topic --cols Status --counts --json` — 2D pivot projection',
    '- `node rotor.mjs views list notes.rotor --json` / `views add notes.rotor "By Priority" --rows Priority --cols Status`',
    '',
    '## Scripting Contract',
    '- Pass `-` as `<file>` to read from `stdin`; pass `-o <path>` (or `-o -`) to write without mutating in place.',
    '- Dimension and value arguments accept either IDs (`d_topic`, `v_ai`) or case-insensitive names/prefixes (`topic`, `AI`).',
    '- `stdout` holds only command output; `stderr` holds errors. Exit codes: `0` ok, `1` domain/validation error, `2` usage/IO error.',
  ].join('\n');
}

export const HELP_TEXT = `rotor v${CLI_VERSION} — standalone Node.js CLI for Rotor pivot-table notebooks

Usage:
  node rotor.mjs <command> [subcommand] <file|-> [options]

Notebook commands:
  init <file>                     Create a new notebook (--empty, --title <name>, --force)
  info <file|->                   Show notebook metadata and counts (alias: summary)
  validate <file|->               Validate rotor/1 schema & invariants (alias: check)
  pivot <file|->                  Project a 2D pivot table (--view, --rows, --cols, --counts)
  prompt                          Print compact LLM/agent onboarding cheatsheet

Dimension commands (dims | dim):
  dims list <file|->              List all dimensions, values, and item counts
  dims add <file> <name>          Add a dimension (--kind categorical|date, --values a,b, --value v,
                                  --source created|modified, --granularity day|week|month|quarter|year, --note)
  dims rename <file> <dim> <new>  Rename a dimension
  dims delete <file> <dim>        Delete a dimension (records are kept)
  dims add-value <file> <dim> <v> Add a value to a categorical dimension
  dims remove-value <file> <d> <v>Remove a value from a categorical dimension

Record commands (records | record | items | notes):
  records list <file|->           List records (-d/--dim d=v, -x/--exclude d=v, --unassigned d, -q, --sort, --limit)
  records search <file|-> [query] Search records by text and/or dimension filters
  records get <file|-> <id>       Show full details for a single record
  records add <file> [content]    Add a record (-d/--dim d=v, --capture, --content, --stdin, --strict-values, --element)
  records update <file> <id>      Update a record (--content, --set-dim d=v, --add-dim d=v, --remove-dim d[=v])
  records delete <file> <id>      Delete a record by ID (alias: rm)

View commands (views | view):
  views list <file|->             List saved views
  views add <file> <name>         Save a new view (--rows d1,d2, --cols d1,d2, -d/--dim d=v, --activate)

Global options:
  --json                          Emit machine-readable JSON on stdout
  -o, --out <path|->              Write modified notebook to <path> (or "-" for stdout) instead of in-place
  -h, --help                      Show this help message
  -v, --version                   Show CLI version

Exit codes:
  0  Success
  1  Validation failure or domain error (not found, duplicate, invariant violation)
  2  CLI usage, argument, or file I/O error
`;

// ---- Argument parsing ----

const REPEATABLE_FLAGS = new Set([
  'dim',
  'exclude',
  'unassigned',
  'value',
  'set-dim',
  'add-dim',
  'remove-dim',
]);
const BOOLEAN_FLAGS = new Set([
  'json',
  'help',
  'version',
  'empty',
  'force',
  'capture',
  'stdin',
  'strict-values',
  'counts',
  'no-empty',
  'no-unassigned',
  'activate',
]);
const SHORT_MAP = {
  h: 'help',
  v: 'version',
  d: 'dim',
  x: 'exclude',
  q: 'query',
  o: 'out',
};

function parseArgs(argv) {
  const positionals = [];
  const flags = {};
  let afterDoubleDash = false;

  const setFlag = (name, val) => {
    if (REPEATABLE_FLAGS.has(name)) {
      (flags[name] ||= []).push(val);
    } else {
      flags[name] = val;
    }
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (afterDoubleDash) {
      positionals.push(arg);
      continue;
    }
    if (arg === '--') {
      afterDoubleDash = true;
      continue;
    }
    if (arg.startsWith('--') && arg.length > 2) {
      const eq = arg.indexOf('=');
      const rawName = eq > 0 ? arg.slice(2, eq) : arg.slice(2);
      if (BOOLEAN_FLAGS.has(rawName)) {
        setFlag(rawName, eq > 0 ? arg.slice(eq + 1) !== 'false' : true);
      } else {
        const val = eq > 0 ? arg.slice(eq + 1) : argv[++i];
        if (val === undefined) throw new CliUsageError(`Flag --${rawName} requires a value.`);
        setFlag(rawName, val);
      }
      continue;
    }
    if (arg.startsWith('-') && arg.length > 1) {
      const short = arg.slice(1);
      const name = SHORT_MAP[short];
      if (!name) throw new CliUsageError(`Unknown flag "-${short}". Run with --help for usage.`);
      if (BOOLEAN_FLAGS.has(name)) {
        setFlag(name, true);
      } else {
        const val = argv[++i];
        if (val === undefined) throw new CliUsageError(`Flag -${short} requires a value.`);
        setFlag(name, val);
      }
      continue;
    }
    positionals.push(arg);
  }
  return { positionals, flags };
}

function splitCsv(val) {
  if (!val) return [];
  return String(val)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

// ---- Text formatters ----

function formatTable(headers, rows) {
  const widths = headers.map((h, i) =>
    Math.max(h.length, ...rows.map((r) => String(r[i] ?? '').length))
  );
  const sep = widths.map((w) => '-'.repeat(w)).join('  ');
  const fmtRow = (cols) =>
    cols
      .map((c, i) => String(c ?? '').padEnd(widths[i]))
      .join('  ')
      .trimEnd();
  return [fmtRow(headers), sep, ...rows.map(fmtRow)].join('\n') + '\n';
}

function summarizeText(str, max = 72) {
  const single = String(str ?? '')
    .replace(/\s+/g, ' ')
    .trim();
  return single.length > max ? single.slice(0, max - 1) + '…' : single;
}

function formatCoordsInline(coordsObj) {
  const entries = Object.entries(coordsObj);
  if (!entries.length) return '—';
  return entries.map(([k, vs]) => `${k}=${vs.join(',')}`).join(' · ');
}

// ---- Command dispatcher ----

export async function runCli(argv, io = {}) {
  const stdout = io.stdout || ((s) => process.stdout.write(s));
  const stderr = io.stderr || ((s) => process.stderr.write(s));
  const stdinText = io.stdin !== undefined ? io.stdin : null;

  const emitJson = (data) => stdout(JSON.stringify(data, null, 2) + '\n');

  try {
    const { positionals, flags } = parseArgs(argv);

    if (flags.version) {
      stdout(`${CLI_VERSION}\n`);
      return 0;
    }
    if (flags.help || positionals.length === 0) {
      stdout(HELP_TEXT);
      return 0;
    }

    const cmd = positionals[0].toLowerCase();

    // ---- prompt ----
    if (cmd === 'prompt') {
      stdout(buildAgentPrompt() + '\n');
      return 0;
    }

    // ---- init ----
    if (cmd === 'init') {
      const file = positionals[1];
      if (!file)
        throw new CliUsageError('Usage: rotor init <file> [--empty] [--title <name>] [--force]');
      if (file !== '-' && !flags.force) {
        try {
          await access(file);
          throw new CliDomainError(`File "${file}" already exists (pass --force to overwrite).`);
        } catch (err) {
          if (err instanceof CliDomainError) throw err;
        }
      }
      const doc = flags.empty ? emptyDoc() : starterDoc();
      if (flags.title) doc.title = String(flags.title);
      doc.savedAt = now();
      await saveNotebook(file, doc, { format: 'json', io: { stdout } });
      if (file !== '-') {
        if (flags.json) {
          emitJson({
            ok: true,
            file,
            id: doc.id,
            title: doc.title,
            dimensions: doc.dimensions.length,
            records: doc.items.length,
            views: doc.views.length,
          });
        } else {
          stdout(
            `Created ${file} (“${doc.title}”, ${doc.dimensions.length} dimensions, ${doc.items.length} records)\n`
          );
        }
      }
      return 0;
    }

    // ---- info / summary ----
    if (cmd === 'info' || cmd === 'summary') {
      const file = positionals[1];
      const { doc, format } = await loadNotebook(file, stdinText);
      const encrypted = doc.items.filter((i) => i.enc).length;
      const elements = doc.items.filter((i) => i.element != null).length;
      const summary = {
        format: doc.format,
        fileFormat: format,
        id: doc.id,
        title: doc.title,
        rev: doc.rev,
        savedAt: doc.savedAt ?? null,
        counts: {
          records: doc.items.length,
          encrypted,
          elements,
          dimensions: doc.dimensions.length,
          views: doc.views.length,
        },
        activeView: doc.activeView,
      };
      if (flags.json) {
        emitJson(summary);
      } else {
        stdout(
          [
            `Title:      ${summary.title}`,
            `ID:         ${summary.id}`,
            `Format:     ${summary.format} (${summary.fileFormat}) · rev ${summary.rev}`,
            `Records:    ${summary.counts.records} (${encrypted} encrypted, ${elements} elements)`,
            `Dimensions: ${summary.counts.dimensions}`,
            `Views:      ${summary.counts.views} (active: ${summary.activeView})`,
          ].join('\n') + '\n'
        );
      }
      return 0;
    }

    // ---- validate / check ----
    if (cmd === 'validate' || cmd === 'check') {
      const file = positionals[1];
      const { doc, format } = await loadNotebook(file, stdinText);
      assertInvariants(doc);
      const res = {
        ok: true,
        format: doc.format,
        fileFormat: format,
        title: doc.title,
        records: doc.items.length,
        dimensions: doc.dimensions.length,
        views: doc.views.length,
      };
      if (flags.json) emitJson(res);
      else
        stdout(
          `OK: ${doc.title} (${doc.items.length} records, ${doc.dimensions.length} dimensions, ${doc.views.length} views)\n`
        );
      return 0;
    }

    // ---- dims / dim ----
    if (cmd === 'dims' || cmd === 'dim' || cmd === 'dimensions') {
      const sub = (positionals[1] || 'list').toLowerCase();
      const file = positionals[2];
      const outPath = flags.out || file;

      if (sub === 'list' || sub === 'ls') {
        const { doc } = await loadNotebook(file, stdinText);
        const rows = doc.dimensions.map((d) => {
          const vals = valueObjs(doc, d.id).map((v) => ({
            id: v.id,
            label: v.label,
            count: doc.items.filter((it) => coordsOf(doc, it, d.id).includes(v.id)).length,
          }));
          return {
            id: d.id,
            name: d.name,
            kind: d.kind,
            ...(d.kind === 'date'
              ? { source: d.source || 'created', granularity: d.granularity || 'week' }
              : {}),
            ...(d.note ? { note: d.note } : {}),
            values: vals,
          };
        });
        if (flags.json) {
          emitJson({ dimensions: rows });
        } else if (!rows.length) {
          stdout('No dimensions.\n');
        } else {
          stdout(
            formatTable(
              ['ID', 'Name', 'Kind', 'Values'],
              rows.map((d) => [
                d.id,
                d.name,
                d.kind === 'date' ? `date (${d.granularity})` : d.kind,
                d.values.length ? d.values.map((v) => `${v.label} (${v.count})`).join(', ') : '—',
              ])
            )
          );
        }
        return 0;
      }

      if (sub === 'add') {
        const name = positionals[3];
        const { doc, format, htmlTemplate } = await loadNotebook(file, stdinText);
        const values = [...splitCsv(flags.values), ...(flags.value || [])];
        const dim = addDimension(doc, {
          name,
          kind: flags.kind || 'categorical',
          values,
          source: flags.source || 'created',
          granularity: flags.granularity || 'week',
          note: flags.note || '',
        });
        await saveNotebook(outPath, doc, { format, htmlTemplate, io: { stdout } });
        if (outPath !== '-') {
          if (flags.json) emitJson({ ok: true, dimension: dim });
          else stdout(`Added dimension ${dim.id} “${dim.name}” (${dim.kind})\n`);
        }
        return 0;
      }

      if (sub === 'rename') {
        const dimRef = positionals[3];
        const newName = positionals[4];
        const { doc, format, htmlTemplate } = await loadNotebook(file, stdinText);
        const dim = renameDimension(doc, dimRef, newName);
        await saveNotebook(outPath, doc, { format, htmlTemplate, io: { stdout } });
        if (outPath !== '-') {
          if (flags.json) emitJson({ ok: true, dimension: dim });
          else stdout(`Renamed dimension ${dim.id} to “${dim.name}”\n`);
        }
        return 0;
      }

      if (sub === 'delete' || sub === 'rm' || sub === 'remove') {
        const dimRef = positionals[3];
        const { doc, format, htmlTemplate } = await loadNotebook(file, stdinText);
        const dim = deleteDimension(doc, dimRef);
        await saveNotebook(outPath, doc, { format, htmlTemplate, io: { stdout } });
        if (outPath !== '-') {
          if (flags.json) emitJson({ ok: true, deleted: dim });
          else stdout(`Deleted dimension ${dim.id} “${dim.name}”\n`);
        }
        return 0;
      }

      if (sub === 'add-value') {
        const dimRef = positionals[3];
        const label = positionals[4];
        const { doc, format, htmlTemplate } = await loadNotebook(file, stdinText);
        const res = addDimensionValue(doc, dimRef, label);
        await saveNotebook(outPath, doc, { format, htmlTemplate, io: { stdout } });
        if (outPath !== '-') {
          if (flags.json) emitJson({ ok: true, dimension: res.dim.id, value: res.value });
          else stdout(`Added value ${res.value.id} “${res.value.label}” to ${res.dim.name}\n`);
        }
        return 0;
      }

      if (sub === 'remove-value') {
        const dimRef = positionals[3];
        const valRef = positionals[4];
        const { doc, format, htmlTemplate } = await loadNotebook(file, stdinText);
        const res = removeDimensionValue(doc, dimRef, valRef);
        await saveNotebook(outPath, doc, { format, htmlTemplate, io: { stdout } });
        if (outPath !== '-') {
          if (flags.json) emitJson({ ok: true, dimension: res.dim.id, removed: res.value });
          else stdout(`Removed value “${res.value.label}” from ${res.dim.name}\n`);
        }
        return 0;
      }

      throw new CliUsageError(
        `Unknown dims subcommand "${sub}". Expected: list, add, rename, delete, add-value, remove-value.`
      );
    }

    // ---- records / record / items / item / notes / note ----
    if (['records', 'record', 'items', 'item', 'notes', 'note'].includes(cmd)) {
      const sub = (positionals[1] || 'list').toLowerCase();
      const file = positionals[2];
      const outPath = flags.out || file;

      if (sub === 'list' || sub === 'ls' || sub === 'search' || sub === 'find') {
        const { doc } = await loadNotebook(file, stdinText);
        const positionalQuery =
          sub === 'search' || sub === 'find' ? positionals.slice(3).join(' ') : '';
        const query = flags.query ?? positionalQuery;
        const limit = flags.limit !== undefined ? Number(flags.limit) : null;
        const items = queryRecords(doc, {
          dims: flags.dim || [],
          excludes: flags.exclude || [],
          unassigned: flags.unassigned || [],
          query,
          sort: flags.sort || 'created',
          limit,
        });
        const formatted = items.map((it) => formatRecordObject(doc, it));
        if (flags.json) {
          emitJson({ total: formatted.length, records: formatted });
        } else if (!formatted.length) {
          stdout('No matching records.\n');
        } else {
          stdout(
            formatTable(
              ['ID', 'Coordinates', 'Content'],
              formatted.map((r) => [r.id, formatCoordsInline(r.coords), summarizeText(r.content)])
            )
          );
        }
        return 0;
      }

      if (sub === 'get' || sub === 'show') {
        const id = positionals[3];
        if (!id) throw new CliUsageError('Usage: rotor records get <file|-> <id>');
        const { doc } = await loadNotebook(file, stdinText);
        const item = doc.items.find((i) => i.id === id);
        if (!item) throw new CliDomainError(`Record not found: "${id}".`);
        const rec = formatRecordObject(doc, item);
        if (flags.json) {
          emitJson(rec);
        } else {
          stdout(
            [
              `ID:          ${rec.id}`,
              `Coordinates: ${formatCoordsInline(rec.coords)}`,
              `Created:     ${rec.created}`,
              `Modified:    ${rec.modified}`,
              rec.element
                ? `Element:     ${rec.element.type} (${rec.element.title || 'untitled'})`
                : null,
              '',
              rec.content,
            ]
              .filter((line) => line !== null)
              .join('\n') + '\n'
          );
        }
        return 0;
      }

      if (sub === 'add' || sub === 'create') {
        const { doc, format, htmlTemplate } = await loadNotebook(file, stdinText);
        let content = flags.content ?? positionals.slice(3).join(' ');
        if (flags.stdin) {
          content = stdinText != null ? stdinText : await readStdin();
        }
        let element = null;
        if (flags.element) {
          try {
            element = JSON.parse(flags.element);
          } catch (err) {
            throw new CliUsageError(`Invalid --element JSON: ${err.message}`);
          }
        }
        const item = addRecord(doc, {
          content,
          dims: flags.dim || [],
          capture: Boolean(flags.capture),
          strictValues: Boolean(flags['strict-values']),
          element,
        });
        await saveNotebook(outPath, doc, { format, htmlTemplate, io: { stdout } });
        if (outPath !== '-') {
          const rec = formatRecordObject(doc, item);
          if (flags.json) emitJson({ ok: true, record: rec });
          else stdout(`Added record ${rec.id} [${formatCoordsInline(rec.coords)}]\n`);
        }
        return 0;
      }

      if (sub === 'update' || sub === 'edit') {
        const id = positionals[3];
        if (!id) throw new CliUsageError('Usage: rotor records update <file> <id> [options]');
        const { doc, format, htmlTemplate } = await loadNotebook(file, stdinText);
        let content = flags.content;
        if (flags.stdin) {
          content = stdinText != null ? stdinText : await readStdin();
        }
        const item = updateRecord(doc, id, {
          content,
          setDims: flags['set-dim'] || [],
          addDims: flags['add-dim'] || [],
          removeDims: flags['remove-dim'] || [],
          strictValues: Boolean(flags['strict-values']),
        });
        await saveNotebook(outPath, doc, { format, htmlTemplate, io: { stdout } });
        if (outPath !== '-') {
          const rec = formatRecordObject(doc, item);
          if (flags.json) emitJson({ ok: true, record: rec });
          else stdout(`Updated record ${rec.id} [${formatCoordsInline(rec.coords)}]\n`);
        }
        return 0;
      }

      if (sub === 'delete' || sub === 'rm' || sub === 'remove') {
        const id = positionals[3];
        if (!id) throw new CliUsageError('Usage: rotor records delete <file> <id>');
        const { doc, format, htmlTemplate } = await loadNotebook(file, stdinText);
        const removed = deleteRecord(doc, id);
        await saveNotebook(outPath, doc, { format, htmlTemplate, io: { stdout } });
        if (outPath !== '-') {
          if (flags.json) emitJson({ ok: true, deleted: removed.id });
          else stdout(`Deleted record ${removed.id}\n`);
        }
        return 0;
      }

      throw new CliUsageError(
        `Unknown records subcommand "${sub}". Expected: list, search, get, add, update, delete.`
      );
    }

    // ---- pivot / project ----
    if (cmd === 'pivot' || cmd === 'project') {
      const file = positionals[1];
      const { doc } = await loadNotebook(file, stdinText);
      const result = projectNotebook(doc, {
        viewRef: flags.view || null,
        rows: flags.rows !== undefined ? splitCsv(flags.rows) : null,
        cols: flags.cols !== undefined ? splitCsv(flags.cols) : null,
        dims: flags.dim || [],
        excludes: flags.exclude || [],
        query: flags.query || '',
        showEmpty: !flags['no-empty'],
        showUnassigned: !flags['no-unassigned'],
      });
      if (flags.json) {
        emitJson(result);
      } else {
        const rowHeader = result.view.rows.length ? result.view.rows.join(' / ') : 'All';
        const headers = [rowHeader, ...result.colHeaders];
        const tableRows = result.rows.map((r) => [
          r.row,
          ...r.cells.map((c) =>
            flags.counts
              ? String(c.count)
              : c.records.length
                ? c.records.map((it) => summarizeText(it.content, 28)).join(' | ')
                : '·'
          ),
        ]);
        stdout(formatTable(headers, tableRows));
      }
      return 0;
    }

    // ---- views / view ----
    if (cmd === 'views' || cmd === 'view') {
      const sub = (positionals[1] || 'list').toLowerCase();
      const file = positionals[2];
      const outPath = flags.out || file;

      if (sub === 'list' || sub === 'ls') {
        const { doc } = await loadNotebook(file, stdinText);
        const views = doc.views.map((v) => ({
          id: v.id,
          name: v.name,
          active: v.id === doc.activeView,
          rows: (v.rows || []).map((id) => dimOf(doc, id)?.name ?? id),
          cols: (v.cols || []).map((id) => dimOf(doc, id)?.name ?? id),
          filters: Object.keys(v.pages || {}).map((id) => dimOf(doc, id)?.name ?? id),
        }));
        if (flags.json) {
          emitJson({ views });
        } else {
          stdout(
            formatTable(
              ['ID', 'Name', 'Active', 'Rows', 'Cols'],
              views.map((v) => [
                v.id,
                v.name,
                v.active ? '*' : '',
                v.rows.join(', ') || '—',
                v.cols.join(', ') || '—',
              ])
            )
          );
        }
        return 0;
      }

      if (sub === 'add') {
        const name = positionals[3];
        if (!name)
          throw new CliUsageError('Usage: rotor views add <file> <name> [--rows d1] [--cols d2]');
        const { doc, format, htmlTemplate } = await loadNotebook(file, stdinText);
        const resolveAxis = (refs) =>
          refs.map((r) => {
            const d = resolveDim(doc, r);
            if (!d) throw new CliDomainError(`Dimension not found: "${r}".`);
            return d.id;
          });
        const pages = {};
        for (const spec of flags.dim || []) {
          const { dimRef, valRef } = parseDimValuePair(spec, '--dim');
          const d = resolveDim(doc, dimRef);
          if (!d) throw new CliDomainError(`Dimension not found: "${dimRef}".`);
          const v = resolveValue(doc, d, valRef);
          if (!v) throw new CliDomainError(`Value "${valRef}" not found on dimension "${d.name}".`);
          (pages[d.id] ||= []).push(v.id);
        }
        const view = {
          id: uid('w'),
          name: String(name).trim(),
          rows: resolveAxis(splitCsv(flags.rows)),
          cols: resolveAxis(splitCsv(flags.cols)),
          pages,
          options: { showEmpty: true, showUnassigned: true },
        };
        doc.views.push(view);
        if (flags.activate) doc.activeView = view.id;
        touchDoc(doc);
        await saveNotebook(outPath, doc, { format, htmlTemplate, io: { stdout } });
        if (outPath !== '-') {
          if (flags.json) emitJson({ ok: true, view });
          else stdout(`Added view ${view.id} “${view.name}”\n`);
        }
        return 0;
      }

      throw new CliUsageError(`Unknown views subcommand "${sub}". Expected: list, add.`);
    }

    throw new CliUsageError(`Unknown command "${cmd}". Run "node rotor.mjs --help" for usage.`);
  } catch (err) {
    const code = err instanceof CliUsageError ? 2 : err instanceof CliDomainError ? 1 : 1;
    stderr(`Error: ${err.message}\n`);
    return code;
  }
}
