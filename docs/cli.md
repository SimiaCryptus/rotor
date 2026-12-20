# Rotor — Node.js CLI & Scripting Reference

**Rotor** ships a **single-file, zero-dependency Node.js (`>= 22`) ES module** (`rotor.mjs`) that works both as a **command-line tool** for humans and AI agents (creating notebooks, managing dimensions and records, searching by coordinates, projecting pivot tables, validating invariants) and as an **importable JavaScript library**.

---

## 1. Download & Install

Download the self-contained script directly from the hosted site (no `npm install` required; works offline afterward):

```bash
curl -fsSL https://rotor.cognotik.com/rotor.mjs -o rotor.mjs
chmod +x rotor.mjs
```

Or run directly from a repository checkout after `npm run build`:

```bash
node dist/rotor.mjs --help
```

---

## 2. Supported Formats

Every command reads and writes all three Rotor notebook formats transparently:

- **`.rotor` / `.json`** — Plain `rotor/1` JSON notebook.
- **`.rotor.html` / `.html`** — Self-contained Rotor HTML file with an embedded `<script type="application/json" id="rotor-data">` payload. Updating a `.rotor.html` file in place preserves the surrounding HTML application shell.
- **`-` (`stdin` / `stdout`)** — Pass `-` as `<file>` to read from `stdin`, and `-o -` to emit the modified JSON to `stdout`.

---

## 3. Commands Overview

```text
node rotor.mjs <command> [subcommand] <file|-> [options]
```

### Notebook & Projection Commands

| Command                        | Description                                                                                     | Exit Code                              |
| :----------------------------- | :---------------------------------------------------------------------------------------------- | :------------------------------------- |
| `init <file>`                  | Create a new notebook (starter template by default, or `--empty`, `--title <name>`, `--force`)  | `0` ok · `1` exists · `2` usage        |
| `info <file\|->` (`summary`)   | Show notebook metadata, revision, and counts of records, dimensions, views, and encrypted items | `0` ok · `1` invalid · `2` usage/IO    |
| `validate <file\|->` (`check`) | Validate `rotor/1` schema and `assertInvariants(doc)`                                           | `0` clean · `1` invalid · `2` usage/IO |
| `pivot <file\|->` (`project`)  | Project a 2D pivot table using a saved `--view` or ad-hoc `--rows`/`--cols` and filters         | `0` ok · `1` domain · `2` usage/IO     |
| `prompt`                       | Print a compact LLM/agent onboarding cheatsheet to `stdout`                                     | `0` ok                                 |

### Dimension Commands (`dims` / `dim`)

| Command                                | Description                                                                                                                                                                            |
| :------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `dims list <file\|->`                  | List all dimensions, their kind (`categorical` or `date`), values, and per-value record counts                                                                                         |
| `dims add <file> <name>`               | Add a dimension (`--kind categorical\|date`, `--values a,b`, repeatable `--value <v>`, `--source created\|modified`, `--granularity day\|week\|month\|quarter\|year`, `--note <desc>`) |
| `dims rename <file> <dim> <new>`       | Rename a dimension (matches by ID or case-insensitive name/prefix)                                                                                                                     |
| `dims delete <file> <dim>`             | Remove a dimension (records are preserved; coordinates on that dimension and view references are cleaned up)                                                                           |
| `dims add-value <file> <dim> <label>`  | Add a new value to a categorical dimension                                                                                                                                             |
| `dims remove-value <file> <dim> <val>` | Remove a value from a categorical dimension (and strip it from records and views)                                                                                                      |

### Record Commands (`records` / `record` / `items` / `notes`)

| Command                             | Description                                                                                                                                                                      |
| :---------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `records list <file\|->`            | List records, optionally filtered by `-d/--dim <dim=val>`, `-x/--exclude <dim=val>`, `--unassigned <dim>`, `-q/--query <text>`, `--sort created\|modified\|alpha`, `--limit <n>` |
| `records search <file\|-> [query]`  | Search records by full-text query (matches content, element title, and element type) and/or dimension filters                                                                    |
| `records get <file\|-> <id>`        | Inspect full details of a single record (content, labeled coordinates, timestamps, element metadata)                                                                             |
| `records add <file> [content]`      | Add a record with `-d/--dim <dim=val>` (repeatable), `--capture` (inline `dim:value` parsing), `--content <text>`, `--stdin`, `--strict-values`, or `--element <json>`           |
| `records update <file> <id>`        | Update content (`--content`, `--stdin`) and coordinates (`--set-dim <dim=val>`, `--add-dim <dim=val>`, `--remove-dim <dim[=val]>`)                                               |
| `records delete <file> <id>` (`rm`) | Delete a record by ID                                                                                                                                                            |

### View Commands (`views` / `view`)

| Command                   | Description                                                                          |
| :------------------------ | :----------------------------------------------------------------------------------- |
| `views list <file\|->`    | List saved views, active status, row/column axes, and filter dimensions              |
| `views add <file> <name>` | Save a new view (`--rows d1,d2`, `--cols d1,d2`, `-d/--dim <dim=val>`, `--activate`) |

---

## 4. Common Flags & Matching Rules

| Flag                           | Description                                                                                                                          |
| :----------------------------- | :----------------------------------------------------------------------------------------------------------------------------------- |
| `--json`                       | Emit structured machine-readable JSON on `stdout`                                                                                    |
| `-o, --out <path\|->`          | Write modified notebook to `<path>` (or `-` for `stdout`) instead of modifying `<file>` in place                                     |
| `-d, --dim <dim=val>`          | Repeatable coordinate assignment (on `add`) or whitelist filter (on `list`/`search`/`pivot`). Also accepts `<dim>:<val>`.            |
| `-x, --exclude <dim=val>`      | Repeatable blacklist filter (hide records having this dimension value)                                                               |
| `--unassigned <dim>`           | Match records with no value assigned on `<dim>` (`—` bucket)                                                                         |
| `-q, --query <text>`           | Case-insensitive substring search across note content, element title, and element type                                               |
| `--strict-values`              | Fail with exit code `1` if a referenced categorical value does not already exist (default auto-creates new values on `add`/`update`) |
| `-h, --help` / `-v, --version` | Print help text or version and exit                                                                                                  |

**Flexible resolution:** Dimension and value references accept either exact IDs (`d_topic`, `v_ai`) or case-insensitive names/prefixes (`topic`, `AI`). Use `—`, `-`, or `unassigned` to filter for unassigned cells.

---

## 5. Stdin / Stdout & Exit Code Contract

- **`stdout`**: Strictly reserved for command results (tables, JSON payloads, pivot output, or `prompt` cheatsheet) so shell scripts and AI agents can parse output cleanly.
- **`stderr`**: Used exclusively for errors and usage messages.
- **Exit Codes**:
  - `0` — Success
  - `1` — Validation failure or domain error (duplicate name, missing record/dimension, invariant violation, `--strict-values` mismatch)
  - `2` — CLI usage, argument, or file I/O error

---

## 6. Examples

```bash
# 1. Create a blank notebook and define dimensions
node rotor.mjs init research.rotor --empty --title "Q3 Research"
node rotor.mjs dims add research.rotor "Topic" --values "AI,Systems,Security"
node rotor.mjs dims add research.rotor "Status" --values "Open,In progress,Done"
node rotor.mjs dims add research.rotor "Priority" --values "P0,P1,P2"

# 2. Add records with explicit dimension flags or quick-capture syntax
node rotor.mjs records add research.rotor "Benchmark Raft log compaction" \
  -d Topic=Systems -d Status=Open -d Priority=P0 --json
node rotor.mjs records add research.rotor "Audit TLS cipher suites topic:Security status:Open priority:P1" \
  --capture --json

# 3. Search records by text + dimensions + exclusions
node rotor.mjs records search research.rotor "Raft" -d Topic=Systems -x Status=Done --json

# 4. List all dimensions and value counts
node rotor.mjs dims list research.rotor

# 5. Project a 2D pivot table in the terminal (or as JSON)
node rotor.mjs pivot research.rotor --rows Topic --cols Status --counts
node rotor.mjs pivot research.rotor --rows Topic --cols Priority --json

# 6. Update a record and validate invariants
node rotor.mjs records update research.rotor i_12345678 --set-dim Status=Done
node rotor.mjs validate research.rotor --json

# 7. Non-destructive piping via stdin/stdout
cat research.rotor | node rotor.mjs records add - "Ephemeral note" -d Topic=AI -o - > updated.rotor

# 8. Print the compact LLM/agent onboarding cheatsheet
node rotor.mjs prompt
```

---

## 7. Importing `rotor.mjs` as a Node.js Library

Because `rotor.mjs` guards its CLI entry point with a direct-invocation check, you can import it directly in any Node.js ES module script without triggering CLI execution:

```js
import {
  loadNotebook,
  saveNotebook,
  addDimension,
  addRecord,
  queryRecords,
  projectNotebook,
} from './rotor.mjs';

const { doc, format, htmlTemplate } = await loadNotebook('research.rotor');
addDimension(doc, { name: 'Owner', values: ['Alice', 'Bob'] });
addRecord(doc, { content: 'Write RFC', dims: ['Topic=Systems', 'Owner=Alice'] });

const openItems = queryRecords(doc, { dims: ['Status=Open'], query: 'RFC' });
console.log(openItems.length);

await saveNotebook('research.rotor', doc, { format, htmlTemplate });
```
