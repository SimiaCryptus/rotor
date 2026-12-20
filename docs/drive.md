# Google Drive Integration & Setup Guide

Rotor (`dist/index.html`) can open, create, and autosave notebooks directly in Google Drive whenever it is served over HTTPS or localhost (including as an installed PWA). Under `file://` (for example, a downloaded `.rotor.html` copy), Drive features remain inert. The notebook format is unchanged (`rotor/1` JSON); Drive is only where the file lives.

---

## Architecture

The integration is self-contained under `src/js/drive/` and compiled into `dist/index.html` by `build.mjs`:

| Module                   | Responsibility                                                                                                                                                                                                          |
| :----------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/js/drive/config.js` | Reads build-time defines (`__GOOGLE_CLIENT_ID__`, `__GOOGLE_API_KEY__`, `__GOOGLE_APP_ID__`), declares `SCOPES` (`drive.file`), `MIME` (`application/vnd.rotor+json`), `EXT` (`.rotor`), and checks `driveAvailable()`. |
| `src/js/drive/auth.js`   | Dynamically loads Google Identity Services (`accounts.google.com/gsi/client`), runs the OAuth 2.0 popup token client (`initTokenClient`), keeps the access token in memory only, and revokes it on sign-out.            |
| `src/js/drive/api.js`    | Minimal Drive v3 REST client using `fetch` (no `gapi` Drive client): `getMeta`, `download`, `createFile` (`multipart/related`), and `updateFile` (`uploadType=media`), all with `supportsAllDrives=true`.               |
| `src/js/drive/picker.js` | Dynamically loads `apis.google.com/js/api.js` + `google.picker`, presents **My Drive** and **Shared Drives** views (both with folder navigation enabled), and returns the picked file ID.                               |
| `src/js/drive/index.js`  | Orchestrates Drive launch parameters (`?state=`), opening/creating, local working-copy reconciliation, debounced autosave, `headRevisionId` conflict checks, read-only copies, unlinking, and the `#driveBanner` UI.    |

UI entry points:

- **Banner (`#driveBanner` in `src/index.html`)**: prompts for a user gesture before opening Google's OAuth popup (required by browser popup blockers) and surfaces errors with **Retry** and dismiss (`×`) buttons.
- **File menu (`src/js/ui/menubar.js`)**: exposes _Open from Google Drive…_, _Save to Google Drive_, _New notebook in Google Drive_, and _Sign out of Google Drive_ when `driveAvailable()` is true.
- **Command palette (`src/js/ui/palette.js`)**: `/save` (routes through `saveAny()`), `/drive open`, `/drive save`, `/drive new`, `/drive signout`.
- **Keyboard & status (`src/js/ui/keyboard.js`, `src/js/ui/status.js`)**: `Ctrl/Cmd+S` calls `saveAny()`, and the footer status bar shows Drive sync state.
- **Service worker (`src/pwa/sw.js`)**: bypasses cache for Google API hosts and never serves `?state=` navigation URLs from cache.

---

## How the Integration Behaves

### Availability

Drive features are active automatically whenever the page is served from `https:` or a loopback origin (`localhost`, `127.0.0.1`, `[::1]`) — including when installed as a PWA.

Under `file://` (such as a downloaded `.rotor.html` file) or plain `http://` on a non-loopback host, `driveAvailable()` returns `false`, Drive menu entries are hidden, Google scripts are never loaded, and `/drive *` palette commands announce that Drive is unavailable.

### File Formats & Scope

- **Native notebooks**: saved as `<Title>.rotor` with MIME type `application/vnd.rotor+json`, containing the same `rotor/1` JSON as _Export JSON_.
- **Self-contained HTML notebooks (`.rotor.html`)**: can be opened from Drive and are written back as `text/html` using the pristine HTML template captured at boot (before Google scripts are injected into `<head>`).
- **OAuth scope**: `https://www.googleapis.com/auth/drive.file` (non-sensitive). Rotor can access **only** files you open via Drive's _Open with_, create with Rotor, or select in the Google Picker.

### Authentication & Token Lifecycle

- Uses Google Identity Services' **Token Model** (`google.accounts.oauth2.initTokenClient`) in a popup.
- The access token is stored **in memory only** — never in `localStorage`, cookies, or saved documents.
- Tokens are treated as expired 60 seconds before `expires_in`. On a `401` response or expiry, the token is cleared, the status bar switches to `⚠ sign-in needed — click Save to Drive`, and the next manual save reconnects.
- Signing out (_File ▸ Sign out of Google Drive_ or `/drive signout`) cancels any pending autosave timer, calls `google.accounts.oauth2.revoke()` (`POST https://oauth2.googleapis.com/revoke`), and clears the in-memory token.

### Opening Notebooks

Three entry points converge on the same `openFile()` / `createInDrive()` flow:

1. **Drive "Open with ▸ Rotor"**: Drive opens `<Open URL>?state={"action":"open","ids":["..."],"userId":"..."}`.
2. **Drive "New ▸ More ▸ Rotor"**: Drive opens `<Open URL>?state={"action":"create","folderId":"...","userId":"..."}`.
3. **In-app Picker**: _Open from Google Drive…_ or `/drive open` opens the Google Picker (requires `GOOGLE_API_KEY` and `GOOGLE_APP_ID`).

When opening a file:

- Metadata (`id,name,mimeType,headRevisionId,capabilities(canEdit)`) and content are fetched in parallel.
- An empty file created externally initializes as a fresh `emptyDoc()` and marks itself dirty so the initial structure is saved back to Drive.
- If `localStorage` holds a working copy of the same `doc.id` with a higher `rev` than Drive, Rotor prompts you to either continue the local changes (which will autosave to Drive) or load the Drive version (saving the browser copy as a recoverable 30-day snapshot).
- Linking updates the browser URL to `?state={"action":"open","ids":["<fileId>"]}` via `history.replaceState` so reloading the tab reopens the same Drive file.

### Autosave & Conflicts

- Every document or view mutation invokes `onPersist`, incrementing an internal sequence counter (`seq`). A notebook is _dirty_ whenever `state.drive.savedSeq !== seq`.
- **Autosave** triggers **2.5 seconds** after the last edit, and immediately when the tab becomes hidden (`visibilitychange`) if signed in.
- Closing the tab with unsaved edits on an editable Drive file triggers the browser's `beforeunload` confirmation.
- Saves are **serialized**; concurrent save requests wait for the in-flight upload to complete.
- Before uploading, `doSave()` fetches the current metadata:
  - If `capabilities.canEdit` became `false`, Rotor marks the file `readonly` instead of failing repeatedly.
  - If `headRevisionId` changed since the last open/save, Rotor asks whether to **overwrite** Drive with your version or **load** the Drive version (preserving your version as a `/snapshots` entry).
- Status bar states: `saved to Drive`, `saving to Drive…`, `unsaved changes`, `⚠ sign-in needed — click Save to Drive`, `read-only in Drive (Save to Drive makes a copy)`, or `⚠ save failed — <reason>`.

### Creating, Read-Only Copies & Unlinking

- _Save to Google Drive_ (`Ctrl/Cmd+S` or `/save`) on an unlinked notebook creates a new `.rotor` file in My Drive.
- _New notebook in Google Drive_ (`/drive new`) creates a fresh empty notebook in My Drive.
- Saving a **read-only** Drive file prompts to save a copy to your Drive; the copy receives a new `doc.id` so its browser working copy does not collide with the original.
- Replacing the open notebook (_Open file…_, _New empty notebook…_, drag-and-drop) automatically **unlinks** Drive, cancels pending autosaves, and removes `?state=` from the URL so reloading the tab does not prompt to reopen the old file.

### Encryption Caveat

Encrypted notes are uploaded to Drive as ciphertext; passwords and plaintext never leave memory. Keep in mind that Google Drive retains **revision history**, so earlier unencrypted revisions of a file remain accessible in Drive until pruned. See [crypto.md](crypto.md).

### Network Surface (CSP)

`build.mjs` embeds a Content Security Policy (`CSP`) in `dist/index.html` allowing only the origins required for the optional Milkdown editor, optional Cognotik agents, GIS, Picker, Drive v3, and OAuth token revocation:

- `script-src`: `https://accounts.google.com/gsi/client`, `https://apis.google.com`, `https://www.gstatic.com`
- `style-src`: `https://accounts.google.com/gsi/style`
- `img-src`: `https://*.googleusercontent.com`, `https://*.gstatic.com`
- `connect-src`: `https://www.googleapis.com`, `https://content.googleapis.com`, `https://oauth2.googleapis.com`, `https://accounts.google.com/gsi/`
- `frame-src`: `https://accounts.google.com/gsi/`, `https://docs.google.com`, `https://drive.google.com`, `https://content.googleapis.com`

See [security.md](security.md) for the full CSP table.

---

## Setup Guide

You need three values from a Google Cloud project to enable the full integration:

| Environment Variable |       Required?       | Purpose                                                                               |
| :------------------- | :-------------------: | :------------------------------------------------------------------------------------ |
| `GOOGLE_CLIENT_ID`   | **Yes** (for sign-in) | OAuth 2.0 Web Client ID for Google Identity Services.                                 |
| `GOOGLE_API_KEY`     | Optional (for Picker) | Browser API key for _Open from Google Drive…_ (Google Picker).                        |
| `GOOGLE_APP_ID`      | Optional (for Picker) | Numeric Google Cloud **Project Number** (grants `drive.file` access to picked files). |

> **Note:** If `GOOGLE_API_KEY` or `GOOGLE_APP_ID` is omitted, the in-app Picker is disabled, but Drive's _Open with ▸ Rotor_ and _New ▸ More ▸ Rotor_ still work.

### 1. Create a Google Cloud Project

1. Open the [Google Cloud Console](https://console.cloud.google.com/) and create (or select) a project.
2. On the **Dashboard / Project Info** card, copy the **Project number** (all digits, e.g. `123456789012`). This is your **`GOOGLE_APP_ID`**.

### 2. Enable Required APIs

Go to **APIs & Services ▸ Library** and enable:

1. **Google Drive API** (required for reading, creating, and saving notebooks, plus Drive UI Integration).
2. **Google Picker API** (required for _Open from Google Drive…_ inside Rotor).

### 3. Configure the OAuth Consent Screen

Go to **Google Auth Platform ▸ Branding / Audience / Data Access** (or **APIs & Services ▸ OAuth consent screen**):

1. Choose **External** (or **Internal** for a Google Workspace organization).
2. Fill in the app name (`Rotor`), user support email, developer contact email, and optional links:
   - **Application home page**: `https://rotor.cognotik.com/`
   - **Privacy policy**: `https://rotor.cognotik.com/privacy.html`
   - **Terms of service**: `https://rotor.cognotik.com/terms.html`
   - **App logo**: upload `src/pwa/icon-128.png` (128×128 PNG rendered from `logo.svg`).
3. Under **Data Access / Scopes**, add:
   - `https://www.googleapis.com/auth/drive.file`
     _(This is a non-sensitive scope and does not require a restricted-scope security assessment.)_
4. While the app is in **Testing** mode, add your Google account(s) under **Test users**. When ready for public users, publish the app.

### 4. Create an OAuth 2.0 Client ID (`GOOGLE_CLIENT_ID`)

Go to **APIs & Services ▸ Credentials ▸ + Create Credentials ▸ OAuth client ID**:

1. Application type: **Web application**.
2. Name: e.g. `Rotor Web Client`.
3. Under **Authorized JavaScript origins**, add every origin where `dist/` will be served (no trailing slashes):
   - Production: `https://rotor.cognotik.com` (or your custom domain)
   - Local development: `http://localhost:8080`
4. **Authorized redirect URIs** can be left **empty** (GIS uses the popup Token Model, not redirect callbacks).
5. Click **Create** and copy the **Client ID** (`xxxx.apps.googleusercontent.com`) as **`GOOGLE_CLIENT_ID`**.

### 5. Create an API Key for Google Picker (`GOOGLE_API_KEY`)

Go to **APIs & Services ▸ Credentials ▸ + Create Credentials ▸ API key**:

1. Copy the generated key as **`GOOGLE_API_KEY`**.
2. Click **Edit API key** and restrict it:
   - **Application restrictions**: _Websites (HTTP referrers)_ — allow your production origin (e.g. `https://rotor.cognotik.com/*`) and local dev (`http://localhost:8080/*`).
   - **API restrictions**: _Restrict key_ — select **Google Picker API** (and **Google Drive API** if desired).

### 6. Configure Google Drive UI Integration (Optional — "Open with" & "New")

To appear in Google Drive's **Open with ▸ Rotor** and **New ▸ More ▸ Rotor** menus:

1. Go to **APIs & Services ▸ Enabled APIs & services ▸ Google Drive API ▸ Drive UI Integration** tab.
2. Fill in:
   - **Application Name**: `Rotor`
   - **Open URL**: `https://<your-domain>/`
   - **Default MIME Types**: `application/vnd.rotor+json`
   - **Secondary MIME Types**: `application/json`, `text/html`
   - **Default File Extensions**: `rotor`
   - **Secondary File Extensions**: `html`, `json`
   - **Creating files**: check _Allow users to create new documents using this application_ and set **New URL** to `https://<your-domain>/`.
   - **Application Icons**: upload the PNG icons rendered from `logo.svg` in `src/pwa/` (`icon-16.png`, `favicon-32.png`, `icon-64.png`, `icon-128.png`).
3. Save the configuration. To register the app in your own Google Drive, connect it once via Google Workspace Marketplace (or test install from the Drive UI Integration page).

### 7. Build & Test Locally

Public defaults for `rotor.cognotik.com` are committed in [`.env.defaults`](../.env.defaults) and loaded automatically by `build.mjs` (in priority order: `process.env` > `.env` > `.env.defaults`). To build against your own Google Cloud project, override them in a gitignored `.env` file or via environment variables:

```bash
npm install
npm run build
npm run serve
```

Or with custom credentials:

```bash
GOOGLE_CLIENT_ID="your-client-id.apps.googleusercontent.com" \
GOOGLE_API_KEY="your-picker-api-key" \
GOOGLE_APP_ID="123456789012" \
npm run build
```

Open `http://localhost:8080/` in your browser:

1. Verify **File ▸ Open from Google Drive…**, **Save to Google Drive**, **New notebook in Google Drive**, and **Sign out of Google Drive** appear in the menu bar.
2. Test **File ▸ New notebook in Google Drive** — sign in via the popup, edit a note, and confirm the footer transitions from `unsaved changes` → `saving to Drive…` → `saved to Drive`.
3. Test **File ▸ Open from Google Drive…** — confirm the Picker shows both My Drive and Shared Drives (with folders) and opens `.rotor` files.
4. Test `?state=` launch simulation by reloading the tab after opening a file: the Drive banner should appear with **Connect Google Drive** and a dismiss (`×`) button.

### 8. Production Deployment

`deploy.sh` automatically sources `.env.defaults` and `.env` (if present), builds `dist/index.html` and static assets, uploads `dist/` to S3, and invalidates CloudFront:

```bash
./deploy.sh
```

Hosting notes:

- Serve `dist/` as a static site over **HTTPS** (e.g. `https://rotor.cognotik.com/`).
- Serve `index.html`, `sw.js`, and `manifest.webmanifest` with `Cache-Control: no-cache` so updates propagate immediately (`deploy.sh` already does this).
- Ensure your CDN/server preserves the URL query string in the browser (CloudFront's `query_string = false` cache key setting is fine because it only affects the origin cache key, not the browser's `location.search`).

---

## Troubleshooting

| Symptom                                                 | Likely Cause & Fix                                                                                                                                           |
| :------------------------------------------------------ | :----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Drive menu items are missing                            | You opened the page over `file://` or non-localhost `http://`. Serve `dist/` over `https://` or `http://localhost`.                                          |
| `This build has no Google client ID`                    | `GOOGLE_CLIENT_ID` was unset during `npm run build`. Set it and rebuild.                                                                                     |
| `Error 400: origin_mismatch` in Google popup            | The exact origin (`scheme://host[:port]`, no trailing slash) is missing from **Authorized JavaScript origins** on your OAuth Client ID.                      |
| `This build has no Picker configuration`                | `GOOGLE_API_KEY` or `GOOGLE_APP_ID` was unset at build time. Rebuild with both set.                                                                          |
| Picker opens but fails with `403` / API error           | Enable **Google Picker API** in Cloud Console and verify the API key's HTTP referrer restrictions allow your origin.                                         |
| Picker lets you select a file, then Drive returns `404` | `GOOGLE_APP_ID` does not match the numeric **Project Number** of the project that owns `GOOGLE_CLIENT_ID`.                                                   |
| Sign-in popup blocked                                   | Browsers require a direct click to open popups; click the **Connect Google Drive** button in the banner rather than triggering auth from a background timer. |
| Relative assets 404 when launched from Drive            | The Drive UI Integration **Open URL** is missing a trailing slash (`/drive` instead of `/drive/`).                                                           |
