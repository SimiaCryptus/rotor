// Command palette (§10.7).
import { $, h } from '../util.js';
import { state, activeView } from '../state.js';
import { valueObjs } from '../model/doc.js';
import { undo, redo, restoreSnapshot } from '../store.js';
import { snapshot } from '../storage.js';
import { setView, navGo } from '../nav.js';
import { saveHTML, saveRotor } from '../io.js';
import { renderGrid } from './grid.js';
import { announce, status } from './status.js';
import {
  addDim,
  newView,
  moveDim,
  deleteDim,
  setKind,
  filterHide,
  clearAllFilters,
  createElementIn,
} from './actions.js';
import { ELEMENT_CATALOG } from '../model/elements.js';
import { openAgents, openAgentSettings, openAgentLog, signInToCognotik } from './agents-panel.js';
import { setModel } from '../ai/cognotik.js';
import {
  encryptScope,
  unlockPrompt,
  lockAll,
  removeEncryption,
  exportRecoveryScript,
} from './locks.js';
import {
  driveAvailable,
  openFromDrive,
  saveToDrive,
  createInDrive,
  signOutDrive,
  saveAny,
} from '../drive/index.js';
import { openDetails } from './editor.js';
import { resetPanelLayout } from './panel.js';
import { transpose, renameView, deleteActiveView, addDimPrompt, importPrompt } from './toolbar.js';
import { exportJSON } from '../io.js';
import { THEME_OPTIONS, findThemeOption, setTheme } from '../theme.js';
import { openCliDocs } from './cli-docs.js';
const driveCmd = (fn) =>
  driveAvailable()
    ? fn()
    : announce('Google Drive is only available when Rotor is served over HTTPS or localhost.');
const unq = (s) => (s || '').trim().replace(/^"|"$/g, '');

const findDim = (s) => {
  s = (s || '').trim().toLowerCase();
  return s && state.doc.dimensions.find((d) => d.name.toLowerCase().startsWith(s));
};

function placeDim(a, shelf) {
  const d = findDim(a);
  if (!d) return announce('No dimension “' + a + '”');
  moveDim(d.id, shelf, Infinity);
}

function filterCmd(a) {
  const [dn, ...rest] = (a || '').trim().split(/\s+/),
    d = findDim(dn);
  if (!d) return announce('No dimension “' + dn + '”');
  const lbl = rest.join(' ').toLowerCase(),
    val = lbl && valueObjs(state.doc, d.id).find((x) => x.label.toLowerCase().startsWith(lbl));
  setView((w) => {
    w.rows = w.rows.filter((x) => x !== d.id);
    w.cols = w.cols.filter((x) => x !== d.id);
    w.pages[d.id] = val ? [val.id] : w.pages[d.id] || [];
  });
}

const COMMANDS = [
  ...ELEMENT_CATALOG.map((kind) => [
    `insert ${kind.id}`,
    `Insert ${kind.label} card (${kind.hint})`,
    () =>
      void createElementIn(null, kind.id, {
        onCreated: (id) => openDetails(id, { focus: false }),
      }),
  ]),
  ['cli', 'Open Node.js CLI & Agent Onboarding docs (rotor.mjs)', () => openCliDocs(null, 'human')],
  [
    'cli agent',
    'Open Agent Onboarding cheatsheet for rotor.mjs CLI',
    () => openCliDocs(null, 'agent'),
  ],
  ['rotate', 'Transpose rows and columns', () => transpose()],
  [
    'reset layout',
    'Reset inspector panel dock and size to default',
    () => {
      resetPanelLayout();
      announce('Inspector layout reset.');
    },
  ],
  ['rows', 'rows <dim> — put a dimension on rows', (a) => placeDim(a, 'Rows')],
  ['cols', 'cols <dim> — put a dimension on columns', (a) => placeDim(a, 'Columns')],
  ['filter', 'filter <dim> [value] — slice the view', (a) => filterCmd(a)],
  [
    'hide',
    'hide <dim> <value> — blacklist a value (notes with it are hidden; — for unassigned)',
    (a) => {
      const [dn, ...rest] = (a || '').trim().split(/\s+/),
        d = findDim(dn);
      if (!d) return announce('No dimension “' + dn + '”');
      const lbl = rest.join(' ').toLowerCase();
      const val =
        lbl === '—' || lbl === '-'
          ? { id: null }
          : lbl && valueObjs(state.doc, d.id).find((x) => x.label.toLowerCase().startsWith(lbl));
      if (!val) return announce('No value “' + lbl + '” on ' + d.name);
      filterHide(d.id, val.id);
    },
  ],
  ['unfilter', 'Remove every filter (show only / hide) from this view', () => clearAllFilters()],
  ['unused', 'unused <dim> — take a dimension off the view', (a) => placeDim(a, 'Unused')],
  ['view new', 'view new [name]', (a) => newView(a || 'New view', false)],
  [
    'view duplicate',
    'view duplicate [name]',
    (a) => newView(a || activeView().name + ' copy', true),
  ],
  ['view rename', 'view rename <name>', (a) => (a ? setView((v) => (v.name = a)) : renameView())],
  ['view delete', 'Delete the current view', () => deleteActiveView()],
  ['dim add', 'dim add <name>', (a) => (a ? addDim(a) : addDimPrompt())],
  [
    'dim delete',
    'dim delete <dim> — remove a dimension (notes kept)',
    (a) => {
      const d = findDim(a);
      d ? deleteDim(d.id) : announce('No dimension “' + a + '”');
    },
  ],
  [
    'dim kind',
    'dim kind <dim> <categorical|ordinal|date> [day|week|month|quarter|year]',
    (a) => {
      const [dn, k, g] = (a || '').trim().split(/\s+/),
        d = findDim(dn);
      d
        ? setKind(d.id, (k || '').toLowerCase(), (g || '').toLowerCase() || undefined)
        : announce('No dimension “' + dn + '”');
    },
  ],
  [
    'dim gran',
    'dim gran <dim> <day|week|month|quarter|year> — date bucket size',
    (a) => {
      const [dn, g] = (a || '').trim().split(/\s+/),
        d = findDim(dn);
      if (!d) return announce('No dimension “' + dn + '”');
      if (d.kind !== 'date') return announce(d.name + ' is not a date dimension');
      setKind(d.id, 'date', (g || '').toLowerCase());
    },
  ],
  [
    'mode',
    'mode <stack|list|count> — cell display',
    (a) => {
      const m = (a || '').trim().toLowerCase();
      if (['stack', 'list', 'count'].includes(m)) setView((w) => (w.options.cellMode = m));
      else announce('Mode must be stack, list or count');
    },
  ],
  [
    'sort',
    'sort <created|modified|alpha> — order within cells',
    (a) => {
      const s = (a || '').trim().toLowerCase();
      if (['created', 'modified', 'alpha'].includes(s)) setView((w) => (w.options.sort = s));
      else announce('Sort must be created, modified or alpha');
    },
  ],
  [
    'theme',
    'theme <' + THEME_OPTIONS.map((t) => t.id).join('|') + '> — switch colour theme',
    (a) => {
      const t = (a || '').trim() || 'auto';
      const match = findThemeOption(t);
      if (!match) return announce('Theme must be ' + THEME_OPTIONS.map((x) => x.id).join(', '));
      setTheme(match.id);
      announce('Theme: ' + match.label);
    },
  ],
  ['back', 'Previous view state (Alt+←)', () => navGo(-1)],
  ['forward', 'Next view state (Alt+→)', () => navGo(1)],
  ['undo', 'Undo', () => undo()],
  ['redo', 'Redo', () => redo()],
  ['save', 'Save notebook', () => saveAny()],
  ['save rotor', 'Save as .rotor notebook', () => saveRotor()],
  ['save html', 'Save as self-contained HTML', () => saveHTML()],
  ['drive open', 'Open a notebook from Google Drive', () => driveCmd(openFromDrive)],
  [
    'drive save',
    'Save to Google Drive (creates a file if needed)',
    () => driveCmd(() => saveToDrive({ manual: true })),
  ],
  [
    'drive new',
    'Create a new empty notebook in Google Drive',
    () => driveCmd(() => createInDrive(null, { fresh: true })),
  ],
  ['drive signout', 'Forget the Google Drive access token', () => driveCmd(signOutDrive)],
  ['export json', 'Download rotor.json', () => exportJSON()],
  ['import', 'Open a .rotor / .json / .html notebook file', () => importPrompt()],
  [
    'empty',
    'Toggle showing empty rows/columns',
    () => setView((w) => (w.options.showEmpty = !w.options.showEmpty)),
  ],
  [
    'unassigned',
    'Toggle the — bucket',
    () => setView((w) => (w.options.showUnassigned = !w.options.showUnassigned)),
  ],
  ['snapshots', 'Restore a recoverable snapshot of this notebook', () => restoreSnapshot()],
  [
    'snapshot',
    'Take a snapshot of the current notebook now',
    () => {
      snapshot(state.doc);
      announce('Snapshot taken.');
    },
  ],
  [
    'expand',
    'Render all rows, ignoring the 2,000-cell cap (this session)',
    () => {
      state.capLifted = true;
      renderGrid();
    },
  ],
  [
    'persist',
    'Ask the browser to keep storage from eviction',
    async () => {
      try {
        const ok = await navigator.storage?.persist?.();
        announce(
          ok
            ? 'Storage is persistent.'
            : 'Browser declined persistent storage — save to file regularly.'
        );
        status(ok ? 'storage persistent ✓' : '⚠ storage may be evicted — save to file');
      } catch {
        announce('Persistent storage not supported here.');
      }
    },
  ],
  [
    'encrypt',
    'encrypt [note|cell|view] — lock note text with a password (asked every time)',
    (a) => encryptScope((a || '').trim().toLowerCase()),
  ],
  ['unlock', 'Unlock encrypted notes (password kept in memory only)', () => unlockPrompt()],
  ['lock', 'Forget all passwords and re-lock decrypted notes', () => lockAll()],
  [
    'decrypt',
    'Remove encryption from the selected, unlocked note',
    () =>
      state.selectedId ? removeEncryption(state.selectedId) : announce('Select a note first.'),
  ],
  [
    'recover',
    'Export a standalone Node.js brute-force script (.mjs) for encrypted note(s)',
    () => {
      const sel = state.doc.items.find((i) => i.id === state.selectedId);
      exportRecoveryScript(sel?.enc ? [sel] : state.doc.items.filter((i) => i.enc));
    },
  ],
  [
    'edit',
    'Open the selected note in the consolidated details editor',
    () => {
      if (!state.selectedId) return announce('Select a note first.');
      openDetails(state.selectedId);
    },
  ],
  [
    'ai synthesize',
    'Synthesizer — merge notes in the focused cell or view',
    () => openAgents('synthesizer'),
  ],
  [
    'ai classify',
    'ai classify <dim> — assign values on a dimension',
    (a) => {
      const d = findDim(a);
      openAgents('classifier', d ? 'unassigned' : '', d ? { dim: d.id } : {});
    },
  ],
  [
    'ai plan',
    'ai plan "goal" — build a plan you can rotate onto',
    (a) => openAgents('planner', '', { goal: (a || '').replace(/^"|"$/g, '') }),
  ],
  ['ai critique', 'Critic — find contradictions in the view', () => openAgents('critic')],
  ['ai expand', 'Expander — elaborate the selected note', () => openAgents('expander', 'note')],
  ['ai reduce', 'Reducer — tighten a note or condense a cell', () => openAgents('reducer')],
  ['ai map', 'Mapper — propose a new dimension by meaning', () => openAgents('mapper')],
  [
    'ai design',
    'ai design "goal" — Architect: design dimensions, values and views',
    (a) => openAgents('architect', '', { goal: unq(a) }),
  ],
  [
    'ai extend',
    'ai extend <dim> [value] — Extender: add a value and fill its slice like its siblings',
    (a) => {
      const [dn, ...rest] = (a || '').trim().split(/\s+/),
        d = findDim(dn);
      openAgents('extender', 'slice', {
        mode: 'extend',
        ...(d ? { dim: d.id } : {}),
        value: unq(rest.join(' ')),
      });
    },
  ],
  [
    'ai fill',
    'ai fill [dim] — Extender: fill gaps so every value looks like its siblings',
    (a) => {
      const d = findDim(a);
      openAgents('extender', 'slice', { mode: 'fill', ...(d ? { dim: d.id } : {}) });
    },
  ],
  [
    'ai populate',
    'ai populate "brief" | sample <n> [topic] — Populator: fill the schema with notes',
    (a) => {
      const t = (a || '').trim(),
        m = t.match(/^sample(?:\s+(\d+))?\s*(.*)$/i);
      if (m)
        openAgents('populator', '', {
          mode: 'sample',
          count: m[1] ? +m[1] : undefined,
          goal: unq(m[2]),
        });
      else openAgents('populator', '', { mode: 'brief', goal: unq(t) });
    },
  ],
  [
    'ai ingest',
    'Populator — break pasted text into placed notes',
    () => openAgents('populator', '', { mode: 'ingest' }),
  ],
  [
    'ai import',
    'Importer — build a whole new notebook from pasted text',
    () => openAgents('importer', 'schema'),
  ],
  [
    'ai tidy',
    'ai tidy <dim> — Tidier: normalize messy values',
    (a) => {
      const d = findDim(a);
      openAgents('tidier', 'dimension', d ? { dim: d.id } : {});
    },
  ],
  [
    'ai views',
    'ai views "question" — Viewsmith: design saved views for a question',
    (a) => openAgents('viewsmith', '', { goal: unq(a) }),
  ],
  [
    'ai describe',
    'Describer — write descriptions for dimensions and values',
    () => openAgents('describer'),
  ],
  [
    'ai ask',
    'ai ask "question" — Analyst: answer from your notes, with citations',
    (a) => openAgents('analyst', '', { goal: unq(a) }),
  ],
  ['ai settings', 'Cognotik account, model and API key', () => openAgentSettings()],
  ['ai signin', 'Sign in to Cognotik so agents can run', () => signInToCognotik()],
  [
    'ai model',
    'ai model <id> — set the Cognotik model for agents',
    (a) => {
      const id = (a || '').trim();
      if (!id) return openAgentSettings();
      setModel(id);
      announce('Agent model: ' + id);
    },
  ],
  ['ai log', 'Agent run log (metadata only)', () => openAgentLog()],
];

let palSel = 0,
  palPrev = null;

const fuzzy = (q, s) => {
  let i = 0;
  for (const ch of s) if (ch === q[i]) i++;
  return i === q.length;
};

function palMatches() {
  const raw = $('#palIn').value.replace(/^\//, '').trimStart();
  const q = raw.toLowerCase();
  const exact = [...COMMANDS]
    .sort((a, b) => b[0].length - a[0].length)
    .find((c) => q === c[0] || q.startsWith(c[0] + ' '));
  if (exact) return [{ cmd: exact, arg: raw.slice(exact[0].length).trim() }];
  return COMMANDS.filter((c) => fuzzy(q.replace(/\s+/g, ''), c[0].replace(/\s+/g, ''))).map(
    (cmd) => ({ cmd, arg: '' })
  );
}

function palRender() {
  const m = palMatches();
  palSel = Math.min(palSel, Math.max(0, m.length - 1));
  $('#palList').replaceChildren(
    ...m.map((x, i) =>
      h(
        'li',
        {
          class: i === palSel ? 'act' : '',
          role: 'option',
          onmousedown: (e) => {
            e.preventDefault();
            palSel = i;
            palRun();
          },
        },
        '/' + x.cmd[0],
        h('span', { class: 'muted' }, x.cmd[1])
      )
    )
  );
}

export function palOpen(prefix = '') {
  palPrev = document.activeElement;
  $('#palette').classList.add('open');
  $('#palIn').value = prefix;
  palSel = 0;
  palRender();
  $('#palIn').focus();
}

function palClose() {
  $('#palette').classList.remove('open');
  palPrev?.focus?.();
}

function palRun() {
  const m = palMatches()[palSel];
  palClose();
  if (m) m.cmd[2](m.arg);
}

export function initPalette() {
  $('#palIn').addEventListener('input', () => {
    palSel = 0;
    palRender();
  });
  $('#palIn').addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Escape') {
      e.preventDefault();
      palClose();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      palRun();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const n = palMatches().length;
      if (n) palSel = (palSel + (e.key === 'ArrowDown' ? 1 : n - 1)) % n;
      palRender();
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const m = palMatches()[palSel];
      if (m) {
        $('#palIn').value = m.cmd[0] + ' ';
        palRender();
      }
    }
  });
  $('#palette').addEventListener('mousedown', (e) => {
    if (e.target.id === 'palette') palClose();
  });
}
