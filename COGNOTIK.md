# Rotor

**A single-file, multi-dimensional notebook you can turn in your hands.**

Rotor is a local-first note-taking workspace built on one simple idea: your notes have more than one shape, so you should be able to look at them from more than one side.

Instead of forcing every thought into a single folder, page, or rigid table, Rotor stores your notes in a **multi-dimensional cube**. Write a note once, then _rotate_ your dimensions across rows, columns, and filters to view the exact same notes arranged by topic, project, status, person, or week—and keep editing directly inside whichever view you happen to be looking at.

---

## Why a Cube Instead of Folders?

Consider a single everyday note: _"Ask Dana about the Q3 budget before Friday."_ That one thought has at least five addresses—it involves a **Topic** (Finance), a **Person** (Dana), a **Project**, a **Week**, and a **Status** (Open).

Most note tools force you to pick one primary home and demote everything else to search tags. Tags help you _find_ a note, but they don't let you step back and see your whole collection laid out as **Projects × People**, and then a second later rotate it to **Weeks × Status** without maintaining a separate report that goes stale.

Rotor separates **content**, **coordinates**, and **views**:

> **The cube is the truth; every view is a projection, and every projection is writable.**

- **Notes** hold your Markdown prose and timestamps.
- **Dimensions** are named axes (_Topic_, _Status_, _Person_, _Priority_, _Week_). Dimensions can be categorical, ordinal, or automatic date buckets (`day`, `week`, `month`, `quarter`, `year`).
- **Coordinates** place each note along any number of dimensions. A note can carry multiple values on the same dimension (showing up with a subtle **echo `↺`** marker in secondary cells) or remain **unassigned (`—`)**.
- **Views & Rotation** choose which dimensions sit on **Rows**, **Columns**, and **Filter**. Dragging a dimension chip from one shelf to another—or pressing `Ctrl/Cmd+T` to transpose—instantly re-projects the grid without duplicating or moving your underlying data.

---

## Exploring the Workspace

- **Interactive Pivot Grid**: Create notes directly inside any cell (inheriting that cell's coordinates automatically), drag cards between cells to reassign only the visible dimensions, or `Alt`-drag to add coordinates as an echo.
- **Quick Capture Bar**: Press `N` anywhere to jot down a note with inline coordinate syntax like `Call Bob topic:finance status:"in progress"`.
- **Rich Markdown Editing**: Edit notes in the side panel or double-click a card to open a floating, dockable Markdown editor.
- **Command Palette & Keyboard-First Navigation**: Press `/` or `Ctrl/Cmd+K` for fuzzy-searchable commands to rotate shelves, filter values, switch saved views (`1`–`9`), manage dimensions, and export files.
- **Per-Note Encryption**: Lock sensitive notes individually, by cell, by row/column header, or across an entire view with password-based **AES-256-GCM** encryption. Locked notes remain positioned in the grid while hiding their text.
- **Optional AI Agents**: Connect a Cognotik account to run structured reviewable proposals (synthesize, classify, plan, critique, tidy, fill) where every change is previewed and applied as a single undoable commit. Encrypted notes are always excluded.
- **Standalone Node.js CLI (`rotor.mjs`)**: Create notebooks, add/list/manage dimensions and records, search by coordinates, project 2D pivot tables, and validate `rotor/1` invariants directly from the terminal or AI agent workflows (`curl -fsSL https://rotor.cognotik.com/rotor.mjs -o rotor.mjs`).
- **Custom Themes**: Switch across curated dark and light themes via **View ▸ Theme**.

---

## Who Uses Rotor?

- **Researchers & Writers**: Cross-reference quotes, hypotheses, and literature notes by _Theme × Source_ or _Chapter × Confidence_, rotating freely as an outline emerges.
- **Project Leads & Engineers**: Pivot tasks and meeting notes between _Project × Status_, _Person × Week_, and _Component × Priority_ using one source of truth.
- **Personal Knowledge & Journaling**: Capture fleeting thoughts with zero upfront filing friction, then organize them into dimensions later—while keeping private entries encrypted on disk.

---

## Privacy, Encryption & Offline-First Design

- **100% Local-First**: Rotor runs completely in your browser with no account required and no telemetry. Your working copy is saved automatically in browser storage with recoverable 30-day snapshots.
- **Single-File Portability**: Save your entire notebook—including the Rotor application itself—as one self-contained `.rotor.html` file you can double-click offline anywhere, or save lightweight `.rotor` JSON files.
- **Offline PWA & Optional Drive Sync**: Install Rotor as a Progressive Web App for offline desktop/mobile use and OS file-handler integration, or use the Google Drive build for cloud-backed notebooks.
- **Zero-Knowledge Note Encryption**: Encryption uses the browser's built-in Web Crypto API (`PBKDF2-HMAC-SHA256`, 250,000 iterations, `AES-256-GCM`). Passwords and decrypted text stay strictly in memory and are never written to files or sent to AI agents.

---

## Links

- **Launch Rotor**: [rotor.cognotik.com](https://rotor.cognotik.com/)
- **Interactive Demo Series**: [Narrated Walkthroughs & Episodes](https://tools.cognotik.com/tools/Rotor/demo/series/)
- **Cognotik Tools Portal**: [tools.cognotik.com](https://tools.cognotik.com/)
- **Source Code & Documentation**: [github.com/SimiaCryptus/Rotor](https://github.com/SimiaCryptus/Rotor)
