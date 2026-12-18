// Accessible native <dialog> for Node.js CLI & Agent Onboarding documentation.
// Designed to onboard both human terminal users and AI coding agents directly from the Rotor UI.
import { h } from '../util.js';

const APP_VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.0.0';
const CURL_CMD =
  'curl -fsSL https://rotor.cognotik.com/rotor.mjs -o rotor.mjs && chmod +x rotor.mjs';

const AGENT_PROMPT = `# Rotor CLI — Agent Onboarding Cheatsheet

Rotor notebooks are \`rotor/1\` JSON cubes (\`.rotor\`, \`.json\`, or self-contained \`.rotor.html\`).
Every record (\`item\`) has \`id\`, \`content\`, \`coords: { [dimId]: valueId[] }\`, \`created\`, \`modified\`.
Dimensions are either \`categorical\` (explicit \`values\`) or \`date\` (computed from \`created\`/\`modified\`).

## Install (Node.js >= 22, zero dependencies)
\`\`\`bash
${CURL_CMD}
\`\`\`

## Core Commands (all support \`--json\` for machine-readable output)
- \`node rotor.mjs init notes.rotor --title "Research" --empty\` — create a notebook
- \`node rotor.mjs info notes.rotor --json\` — inspect counts & metadata
- \`node rotor.mjs validate notes.rotor --json\` — verify \`rotor/1\` invariants (exit 0=ok, 1=invalid)
- \`node rotor.mjs dims list notes.rotor --json\` — list dimensions and values
- \`node rotor.mjs dims add notes.rotor "Priority" --values "High,Medium,Low"\` — add a dimension
- \`node rotor.mjs dims add-value notes.rotor Topic "Systems"\` — add a value to a dimension
- \`node rotor.mjs records add notes.rotor "Draft RFC" -d Topic=AI -d Status=Open --json\` — add a record
- \`node rotor.mjs records add notes.rotor "Call Bob topic:AI status:Open" --capture --json\` — quick-capture syntax
- \`node rotor.mjs records list notes.rotor -d Topic=AI --json\` — list records filtered by dimensions
- \`node rotor.mjs records search notes.rotor "RFC" -d Status=Open -x Priority=Low --json\` — search records
- \`node rotor.mjs records update notes.rotor <id> --set-dim Status=Done --json\` — update record/coords
- \`node rotor.mjs records delete notes.rotor <id>\` — delete a record
- \`node rotor.mjs pivot notes.rotor --rows Topic --cols Status --counts --json\` — 2D pivot projection
- \`node rotor.mjs views list notes.rotor --json\` / \`views add notes.rotor "By Priority" --rows Priority --cols Status\`

## Scripting Contract
- Pass \`-\` as \`<file>\` to read from \`stdin\`; pass \`-o <path>\` (or \`-o -\`) to write without mutating in place.
- Dimension and value arguments accept either IDs (\`d_topic\`, \`v_ai\`) or case-insensitive names/prefixes (\`topic\`, \`AI\`).
- \`stdout\` holds only command output; \`stderr\` holds errors. Exit codes: \`0\` ok, \`1\` domain/validation error, \`2\` usage/IO error.`;

const HUMAN_SNIPPETS = [
  {
    title: '1. Create a notebook & add dimensions',
    code: `node rotor.mjs init research.rotor --empty --title "Q3 Research"
node rotor.mjs dims add research.rotor "Topic" --values "AI,Systems,Security"
node rotor.mjs dims add research.rotor "Status" --values "Open,In progress,Done"
node rotor.mjs dims list research.rotor`,
  },
  {
    title: '2. Add records (flags or quick-capture syntax)',
    code: `node rotor.mjs records add research.rotor "Benchmark Raft compaction" -d Topic=Systems -d Status=Open
node rotor.mjs records add research.rotor "Audit TLS ciphers topic:Security status:Open" --capture`,
  },
  {
    title: '3. Search by dimensions, text & exclusions',
    code: `node rotor.mjs records search research.rotor "Raft" -d Topic=Systems -x Status=Done
node rotor.mjs records list research.rotor --unassigned Status`,
  },
  {
    title: '4. Project a 2D pivot table in the terminal',
    code: `node rotor.mjs pivot research.rotor --rows Topic --cols Status --counts`,
  },
];

const COMMAND_ROWS = [
  ['init <file>', 'Create a starter or --empty notebook (--title, --force)'],
  ['info <file|->', 'Show notebook metadata, revision, and item/dimension/view counts'],
  ['validate <file|->', 'Check rotor/1 schema and invariants (exit 0 clean, 1 invalid)'],
  ['dims list <file|->', 'List dimensions, kinds, values, and record counts'],
  ['dims add <file> <name>', 'Add categorical (--values a,b) or date (--kind date) dimension'],
  ['dims rename / delete', 'Rename or remove a dimension (records are preserved)'],
  ['dims add-value / remove-value', 'Add or remove values on a categorical dimension'],
  ['records add <file> [text]', 'Add a record (-d dim=val, --capture, --strict-values, --element)'],
  ['records list <file|->', 'List records with -d, -x, --unassigned, -q, --sort, --limit'],
  ['records search <file|-> [q]', 'Search records by text query and dimension filters'],
  ['records get / update / delete', 'Inspect, edit content/coordinates, or delete a record by ID'],
  ['pivot <file|->', 'Project a 2D pivot table (--view, --rows, --cols, --counts)'],
  ['views list / add', 'List saved views or save a new view layout'],
  ['prompt', 'Print the compact LLM/agent onboarding cheatsheet'],
];

function copyWithFeedback(text, statusEl, label) {
  const done = (msg) => {
    statusEl.textContent = msg;
    setTimeout(() => {
      if (statusEl.textContent === msg) statusEl.textContent = '';
    }, 2800);
  };
  if (navigator.clipboard?.writeText) {
    navigator.clipboard
      .writeText(text)
      .then(() => done(`${label} copied.`))
      .catch(() => done('Clipboard unavailable — select and copy manually.'));
  } else {
    done('Clipboard unavailable — select and copy manually.');
  }
}

function codeBlock(code, statusEl, label) {
  return h(
    'div',
    { class: 'cli-code-wrap' },
    h('pre', { class: 'cli-code' }, h('code', {}, code)),
    h(
      'button',
      {
        type: 'button',
        class: 'cli-copy-mini',
        onclick: () => copyWithFeedback(code, statusEl, label),
      },
      'Copy'
    )
  );
}

export function openCliDocs(triggerEl, initialTab = 'human') {
  const id = 'cliDocsDialog';
  const existing = document.getElementById(id);
  if (existing) {
    existing.close();
    existing.remove();
  }
  const returnFocusTo = triggerEl || document.activeElement;
  const copyStatus = h('span', { class: 'muted about-copy-status', 'aria-live': 'polite' });

  const closeBtn = h(
    'button',
    {
      type: 'button',
      class: 'rotor-dialog-close',
      'aria-label': 'Close dialog',
      onclick: () => dlg.close(),
    },
    '✕'
  );

  // ---- Action bar (Download, Copy curl, Copy Agent Prompt, Raw MD) ----
  const actionBar = h(
    'div',
    { class: 'cli-action-bar' },
    h(
      'a',
      {
        class: 'cli-btn primary',
        href: './rotor.mjs',
        download: 'rotor.mjs',
        title: 'Download single-file zero-dependency Node.js CLI (rotor.mjs)',
      },
      'Download rotor.mjs'
    ),
    h(
      'button',
      {
        type: 'button',
        class: 'cli-btn',
        onclick: () => copyWithFeedback(CURL_CMD, copyStatus, 'Install command'),
      },
      'Copy curl install'
    ),
    h(
      'button',
      {
        type: 'button',
        class: 'cli-btn',
        onclick: () => copyWithFeedback(AGENT_PROMPT, copyStatus, 'Agent onboarding prompt'),
      },
      'Copy Agent Prompt'
    ),
    h(
      'a',
      {
        class: 'cli-btn',
        href: './docs/cli.md',
        target: '_blank',
        rel: 'noopener noreferrer',
        title: 'Open raw Markdown CLI specification',
      },
      'docs/cli.md ↗'
    )
  );

  // ---- Tabs: Human Quickstart | Agent Onboarding | Command Reference ----
  const tabs = [
    { id: 'human', label: 'Human Quickstart' },
    { id: 'agent', label: 'Agent Onboarding' },
    { id: 'ref', label: 'Command Reference' },
  ];

  const panels = {
    human: h(
      'div',
      { class: 'cli-panel', role: 'tabpanel', 'data-panel': 'human' },
      h(
        'p',
        { class: 'about-note' },
        'Run ',
        h('code', {}, 'rotor.mjs'),
        ' with Node.js >= 22 (zero dependencies) to create, query, and update ',
        h('code', {}, '.rotor'),
        ', ',
        h('code', {}, '.json'),
        ', and self-contained ',
        h('code', {}, '.rotor.html'),
        ' notebooks from your terminal. Open any generated file right back here via ',
        h('strong', {}, 'File ▸ Open file…'),
        '.'
      ),
      h(
        'div',
        { class: 'cli-snippet' },
        h('h4', {}, 'Install (offline-ready single file)'),
        codeBlock(CURL_CMD, copyStatus, 'Install command')
      ),
      ...HUMAN_SNIPPETS.map((s) =>
        h(
          'div',
          { class: 'cli-snippet' },
          h('h4', {}, s.title),
          codeBlock(s.code, copyStatus, s.title)
        )
      )
    ),

    agent: h(
      'div',
      { class: 'cli-panel', role: 'tabpanel', 'data-panel': 'agent' },
      h(
        'p',
        { class: 'about-note' },
        'Every command supports ',
        h('code', {}, '--json'),
        ' for deterministic machine-readable output, ',
        h('code', {}, '-'),
        ' for ',
        h('code', {}, 'stdin'),
        ', and ',
        h('code', {}, '-o <path|->'),
        ' for non-destructive writes. Run ',
        h('code', {}, 'node rotor.mjs prompt'),
        ' or copy the onboarding cheatsheet below directly into your AI agent.'
      ),
      h(
        'ul',
        { class: 'about-list cli-contract-list' },
        h(
          'li',
          {},
          h('strong', {}, 'Stream separation: '),
          h('code', {}, 'stdout'),
          ' carries only command payloads; ',
          h('code', {}, 'stderr'),
          ' carries errors.'
        ),
        h(
          'li',
          {},
          h('strong', {}, 'Exit codes: '),
          h('code', {}, '0'),
          ' success · ',
          h('code', {}, '1'),
          ' validation/domain error · ',
          h('code', {}, '2'),
          ' CLI usage/IO error.'
        ),
        h(
          'li',
          {},
          h('strong', {}, 'Flexible matching: '),
          'Dimensions and values match by ID (',
          h('code', {}, 'd_topic'),
          ') or case-insensitive name/prefix (',
          h('code', {}, 'topic'),
          ').'
        ),
        h(
          'li',
          {},
          h('strong', {}, 'Invariant safety: '),
          'Every mutation validates ',
          h('code', {}, 'rotor/1'),
          ' invariants before writing and preserves ',
          h('code', {}, '.rotor.html'),
          ' templates.'
        )
      ),
      h(
        'div',
        { class: 'cli-snippet' },
        h('h4', {}, 'Agent Onboarding Prompt (ready to paste)'),
        codeBlock(AGENT_PROMPT, copyStatus, 'Agent onboarding prompt')
      )
    ),

    ref: h(
      'div',
      { class: 'cli-panel', role: 'tabpanel', 'data-panel': 'ref' },
      h(
        'table',
        { class: 'shortcuts-table cli-ref-table' },
        h(
          'tbody',
          {},
          ...COMMAND_ROWS.map(([cmd, desc]) =>
            h('tr', {}, h('th', { scope: 'row' }, h('code', {}, cmd)), h('td', {}, desc))
          )
        )
      ),
      h(
        'div',
        { class: 'cli-snippet' },
        h('h4', {}, 'Programmatic Node.js ESM Import'),
        codeBlock(
          `import { loadNotebook, addRecord, queryRecords, saveNotebook } from './rotor.mjs';\nconst { doc, format, htmlTemplate } = await loadNotebook('research.rotor');\naddRecord(doc, { content: 'Write RFC', dims: ['Topic=Systems', 'Status=Open'] });\nawait saveNotebook('research.rotor', doc, { format, htmlTemplate });`,
          copyStatus,
          'ESM import example'
        )
      )
    ),
  };

  let activeTab = panels[initialTab] ? initialTab : 'human';
  const tabBtns = {};

  function selectTab(next) {
    activeTab = next;
    for (const t of tabs) {
      const isSelected = t.id === activeTab;
      tabBtns[t.id].setAttribute('aria-selected', String(isSelected));
      tabBtns[t.id].classList.toggle('active', isSelected);
      panels[t.id].hidden = !isSelected;
    }
  }

  const tablist = h(
    'div',
    { class: 'cli-tabs', role: 'tablist', 'aria-label': 'CLI documentation sections' },
    ...tabs.map((t) => {
      const btn = h(
        'button',
        {
          type: 'button',
          role: 'tab',
          class: 'cli-tab',
          'aria-selected': 'false',
          onclick: () => selectTab(t.id),
        },
        t.label
      );
      tabBtns[t.id] = btn;
      return btn;
    })
  );

  selectTab(activeTab);

  const dlg = h(
    'dialog',
    { id, class: 'rotor-dialog rotor-dialog-wide', 'aria-labelledby': `${id}-title` },
    h(
      'div',
      { class: 'rotor-dialog-head' },
      h(
        'div',
        { class: 'about-title-row', style: 'margin-bottom:0' },
        h('h2', { id: `${id}-title` }, 'Node.js CLI & Agent Onboarding'),
        h('span', { class: 'about-badge' }, `rotor.mjs v${APP_VERSION}`),
        h('span', { class: 'about-badge' }, 'Zero Deps · Node >= 22')
      ),
      closeBtn
    ),
    h(
      'div',
      { class: 'rotor-dialog-body' },
      actionBar,
      copyStatus,
      tablist,
      panels.human,
      panels.agent,
      panels.ref
    )
  );

  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) dlg.close();
  });
  dlg.addEventListener('close', () => {
    dlg.remove();
    if (returnFocusTo && typeof returnFocusTo.focus === 'function' && returnFocusTo.isConnected) {
      returnFocusTo.focus();
    }
  });
  document.body.append(dlg);
  dlg.showModal();
  closeBtn.focus();
  return dlg;
}
