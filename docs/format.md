# Rotor File & Serialization Format Specification (`rotor/1`)

This document specifies the on-disk and wire formats read and written by Rotor: standalone `.rotor` JSON notebooks, self-contained `.rotor.html` HTML notebooks, and the per-note `AES-256-GCM` encryption envelope.

For domain semantics, invariants, and undo/navigation rules, see [model.md](model.md). For browser working-copy storage and conflict resolution, see [storage.md](storage.md). For cryptographic threat analysis, see [crypto.md](crypto.md) and [security.md](security.md).

---

## 1. Format Identity

| Container | Extension(s) | MIME Type | Encoding | Format Identifier |
| :--- | :--- | :--- | :--- | :--- |
| **Standalone notebook** | `.rotor`, `.rotor.json`, `.json` | `application/vnd.rotor+json` (or `application/json`) | UTF-8 JSON | `"format": "rotor/1"` |
| **Self-contained HTML notebook** | `.rotor.html`, `.html` | `text/html; charset=utf-8` | UTF-8 HTML5 + embedded JSON | `<script type="application/json" id="rotor-data">…</script>` |

- **JSON formatting**: `.rotor` and `.json` exports are pretty-printed UTF-8 JSON (2-space indent). Parsers accept any valid RFC 8259 JSON encoding of a `rotor/1` object.
- **Embedded HTML payload**: In `.rotor.html`, the first `<script type="application/json" id="rotor-data">…</script>` element before the application `<script>` holds the serialized `rotor/1` JSON. To prevent premature tag termination or JS line-separator hazards, serialization MUST escape:
  - `<` → `\u003c`
  - U+2028 (Line Separator) → `\u2028`
  - U+2029 (Paragraph Separator) → `\u2029`

---

## 2. Schema (`rotor/1`)

```ts
export interface RotorDocument {
  format: `rotor/${number}`;        // Currently "rotor/1"
  id: string;                       // Notebook identity (e.g. "doc_8f3a1c2e")
  title: string;                    // Display title & default filename stem
  rev: number;                      // Monotonically increasing revision integer (>= 1)
  savedAt: string | null;           // ISO-8601 UTC timestamp of last file save, or null
  savedRev?: number;                // Revision at last file save
  dimensions: RotorDimension[];     // Ordered dimension definitions
  items: RotorItem[];               // Notes in the cube
  views: RotorView[];               // Saved projections (at least 1 after migration)
  activeView: string;               // ID of currently active RotorView
}

export interface RotorDimension {
  id: string;                       // Unique ID (e.g. "d_topic")
  name: string;                     // Display name (unique case-insensitively in UI)
  kind: 'categorical' | 'ordinal' | 'date';
  note?: string;                    // Optional Markdown description
  values: RotorValue[];             // Display-ordered values; MUST be [] for kind === 'date'
  source?: 'created' | 'modified';  // Date dimensions only (default: "created")
  granularity?: 'day' | 'week' | 'month' | 'quarter' | 'year'; // Date dims only (default: "week")
}

export interface RotorValue {
  id: string;                       // Unique ID within dimension (e.g. "v_open")
  label: string;                    // Display label (unique case-insensitively per dimension)
  note?: string;                    // Optional Markdown description
}

export interface RotorItem {
  id: string;                       // Unique ID (e.g. "i_1a2b3c4d")
  content: string;                  // Markdown text, or placeholder when `enc` is present
  coords: Record<string, string[]>; // Map: non-date dimId -> valueId[]
  created: string;                  // ISO-8601 timestamp
  modified: string;                 // ISO-8601 timestamp
  enc?: RotorEncryptedEnvelope;     // Present iff note text is encrypted
  provenance?: RotorProvenance;     // Optional AI agent origin metadata
}

export interface RotorEncryptedEnvelope {
  v: 1;                             // Envelope format version
  alg: 'AES-GCM';                   // 256-bit AES-GCM (128-bit auth tag appended to ct)
  kdf: 'PBKDF2-SHA256';             // PBKDF2 with HMAC-SHA-256
  iter: number;                     // Iteration count (current default: 250000)
  salt: string;                     // Base64-encoded 16-byte random salt
  iv: string;                       // Base64-encoded 12-byte random nonce
  ct: string;                       // Base64-encoded ciphertext + GCM authentication tag
}

export interface RotorProvenance {
  agent: string;                    // Agent identifier (e.g. "synthesize")
  model: string;                    // Model identifier
  at: string;                       // ISO-8601 timestamp
  sources: string[];                // Historical item IDs (informational; may not exist)
  edited?: boolean;                 // Set to true once edited manually
}

export interface RotorView {
  id: string;                       // Unique ID (e.g. "w_main")
  name: string;                     // Display name
  rows: string[];                   // Ordered dimension IDs on Row shelf
  cols: string[];                   // Ordered dimension IDs on Column shelf
  pages: Record<string, (string | null)[]>;     // Whitelist filter (null = unassigned "—")
  excludes?: Record<string, (string | null)[]>; // Blacklist filter (null = unassigned "—")
  options: {
    showEmpty?: boolean;            // Show rows/cols with zero items
    showUnassigned?: boolean;       // Show the "—" unassigned bucket
    cellMode?: 'stack' | 'list' | 'count';
    sort?: 'created' | 'modified' | 'alpha';
  };
}
```

---

## 3. Semantics & Validation Rules

All loaded documents pass through `migrate(doc)` and `assertInvariants(doc)`:

1. **Format check**: `doc.format` MUST be a string starting with `"rotor/"`. Any other input is rejected with an error (`"Not a Rotor document"`).
2. **Coordinate referential integrity**:
   - Every key in `item.coords` MUST match an existing `dimension.id` in `doc.dimensions`.
   - `item.coords` MUST NOT contain entries for `kind === "date"` dimensions (date buckets are derived dynamically from `item[dim.source || "created"]`).
   - Every `valueId` in `item.coords[dimId]` MUST exist in `dimension.values`.
3. **Value uniqueness**: Within each dimension, `value.label` MUST be unique when compared case-insensitively (`label.toLowerCase()`).
4. **Defaults applied on load**:
   - Missing `views`, `items`, or `dimensions` default to `[]`.
   - If `views` is empty, a default view (`name: "Default"`, `rows: []`, `cols: []`, `pages: {}`, `options: { showEmpty: true, showUnassigned: true }`) is synthesized.
   - Missing `activeView` defaults to `views[0].id`.
5. **Encrypted items**:
   - When `item.enc` is present, `item.content` holds a non-sensitive placeholder (`🔒 *Encrypted note*`) and the plaintext is never stored on disk.
   - `item.coords`, `created`, `modified`, dimension names/values, and view layouts remain unencrypted so grid projection continues to function.
6. **Non-serialized state**: Passwords, decrypted plaintexts, agent API keys/logs (`rotorai:*`), UI layout (`rotorui:*`), and Google OAuth tokens MUST NEVER be written into `.rotor`, `.json`, or `.rotor.html` files.

---

## 4. Versioning & Compatibility

- **Format string**: `rotor/<major>` (currently `rotor/1`).
- **Forward compatibility**:
  - Unknown fields at any level of the JSON object are preserved during load and round-tripped untouched.
  - If `<major> > 1`, Rotor warns the user that the file comes from a newer version and loads it best-effort.
- **Crypto envelope versioning**: `item.enc.v` is `1`. Decryption reads `item.enc.iter` from the envelope so future versions can increase the PBKDF2 iteration count without invalidating older encrypted notes.

---

## 5. Security & Limits

- **No code execution on parse**: `.rotor` and `.json` files are parsed exclusively with `JSON.parse()`. `.rotor.html` import extracts only the raw text of the `<script type="application/json" id="rotor-data">` tag without executing scripts or mounting untrusted HTML into the live DOM.
- **XSS / script breakout prevention**: HTML serialization escapes `<`, U+2028, and U+2029 inside the embedded JSON block. Markdown rendering sanitizes HTML output (see [security.md](security.md)).
- **Grid cell cap**: Views exceeding 2,000 projected cells cap initial row rendering to avoid UI freezes (overridable per session via `/expand`).
- **Snapshot retention**: Browser recovery snapshots (`rotor:snap:<docId>:<ms>`) are automatically pruned after 30 days.
- **No external network fetches during parse**: Loading a `.rotor` or `.rotor.html` file performs zero network requests.

---

## 6. Complete Annotated Examples

### 6.1 Minimal Valid `.rotor` Document

```json
{
  "format": "rotor/1",
  "id": "doc_minimal1",
  "title": "Minimal notebook",
  "rev": 1,
  "savedAt": null,
  "dimensions": [],
  "items": [],
  "views": [
    {
      "id": "w_default",
      "name": "Default",
      "rows": [],
      "cols": [],
      "pages": {},
      "options": {
        "showEmpty": true,
        "showUnassigned": true
      }
    }
  ],
  "activeView": "w_default"
}
```

### 6.2 Full-Featured `.rotor` Document (Multi-Valued, Date Dimension, Encrypted Note, Provenance)

```json
{
  "format": "rotor/1",
  "id": "doc_8f3a1c2e",
  "title": "Q3 Architecture Notebook",
  "rev": 42,
  "savedAt": "2026-06-15T14:30:00.000Z",
  "savedRev": 42,
  "dimensions": [
    {
      "id": "d_topic",
      "name": "Topic",
      "kind": "categorical",
      "note": "Primary technical areas",
      "values": [
        { "id": "v_storage", "label": "Storage" },
        { "id": "v_crypto", "label": "Crypto", "note": "Web Crypto & key management" }
      ]
    },
    {
      "id": "d_status",
      "name": "Status",
      "kind": "ordinal",
      "values": [
        { "id": "v_open", "label": "Open" },
        { "id": "v_done", "label": "Done" }
      ]
    },
    {
      "id": "d_week",
      "name": "Week",
      "kind": "date",
      "source": "created",
      "granularity": "week",
      "values": []
    }
  ],
  "items": [
    {
      "id": "i_a1b2c3d4",
      "content": "Verify **AES-256-GCM** round-trip with 250k PBKDF2 iterations.",
      "coords": {
        "d_topic": ["v_storage", "v_crypto"],
        "d_status": ["v_open"]
      },
      "created": "2026-06-10T09:15:00.000Z",
      "modified": "2026-06-12T16:40:00.000Z"
    },
    {
      "id": "i_e5f60718",
      "content": "🔒 *Encrypted note*",
      "coords": {
        "d_topic": ["v_crypto"],
        "d_status": ["v_done"]
      },
      "created": "2026-06-11T11:00:00.000Z",
      "modified": "2026-06-11T11:05:00.000Z",
      "enc": {
        "v": 1,
        "alg": "AES-GCM",
        "kdf": "PBKDF2-SHA256",
        "iter": 250000,
        "salt": "k8x9P2mN4qR7sT0vW3yZ6A==",
        "iv": "b3D5f7H9j1L3n5P7",
        "ct": "4mN8pQ2rS6tU0vW4xY8zA1bC5dE9fG3hI7jK1lM5nO9pQ=="
      }
    },
    {
      "id": "i_9a8b7c6d",
      "content": "Synthesis: storage and crypto invariants share a zero-network parse guarantee.",
      "coords": {
        "d_topic": ["v_storage"],
        "d_status": ["v_done"]
      },
      "created": "2026-06-15T14:20:00.000Z",
      "modified": "2026-06-15T14:20:00.000Z",
      "provenance": {
        "agent": "synthesize",
        "model": "gpt-4o",
        "at": "2026-06-15T14:20:00.000Z",
        "sources": ["i_a1b2c3d4"]
      }
    }
  ],
  "views": [
    {
      "id": "w_main",
      "name": "Topic × Status",
      "rows": ["d_topic"],
      "cols": ["d_status"],
      "pages": {},
      "excludes": {},
      "options": {
        "showEmpty": true,
        "showUnassigned": true,
        "cellMode": "stack",
        "sort": "created"
      }
    }
  ],
  "activeView": "w_main"
}
```
