# Brain Dump

A minimal, local-first space to get everything out of your head.

Write freely. Name the thought. Keep it. Revisit it.

---

## Overview

Brain Dump is a Progressive Web App for capturing unstructured thoughts. You write, you name it, you save it — and it stays on your device. Tasks are optional and attached to individual dumps, not a separate system. There is no backend, no account, no sync, and no analytics. Your data never leaves your browser.

## Features

- **Write & Save** — Free-form writing surface with auto-focus and keyboard shortcuts (⌘/Ctrl + Enter)
- **Name Your Dumps** — Auto-generated default titles (e.g. "September 24 — Brain Dump") or custom names
- **Browse Archive** — Chronological list of all saved dumps with timestamps and task counts
- **View & Revisit** — Clean, distraction-free reading view preserving whitespace and paragraphs
- **Edit Dumps** — Modify title, content, and tasks after saving
- **Delete Dumps** — With confirmation dialog
- **Optional Tasks** — Attach tasks to any dump with four preference levels: **Next**, **Soon**, **Later**, **Someday**
- **Task Completion** — Toggle tasks complete/incomplete; completed tasks show strikethrough
- **Inline Task Management** — Add, edit, reorder, and delete tasks directly in the viewer or editor
- **Dark/Light Theme** — Automatic via `prefers-color-scheme` with carefully designed color systems
- **PWA / Offline** — Installable, works offline via service worker caching
- **JSON Export** — Download a complete backup with timestamped filename
- **JSON Import** — Restore from backup with validation and migration
- **Clear All Data** — Two-step confirmation for complete local wipe
- **Legacy Migration** — Automatically upgrades older stored formats on load

## How It Works

```
Write          →  Type freely in the writing surface
Done           →  Press ⌘/Ctrl+Enter or click Done
Name the Dump  →  Enter a title (or accept the default)
Add Tasks      →  Optional: attach tasks with preferences
Save           →  Stored locally in IndexedDB
Revisit        →  Browse archive, open any dump, edit or add tasks later
```

Tasks are **always attached to the dump that created them**. There is no global task list, no cross-dump queries, and no separate task database. This keeps the mental model simple: a dump is a thought; tasks are optional actions extracted from that thought.

## Tech Stack

| Technology | Version | Purpose |
|------------|---------|---------|
| React | 19.2.8 | UI framework |
| TypeScript | ~6.0.2 | Type safety |
| Vite | 8.3.0 | Build tool & dev server |
| Tailwind CSS | 4.3.3 | Utility-first styling |
| idb | 8.0.3 | IndexedDB wrapper (Promise-based) |
| vite-plugin-pwa | 1.3.0 | Workbox-based PWA generation |
| oxlint | 1.81.0 | Fast linting (Oxc-based) |

**Fonts**: Inter (UI) + Newsreader (editorial headings) — loaded from Google Fonts and cached by the service worker.

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                      React UI Layer                         │
│  Components: BrainDumpInput, SaveDumpDialog, DumpViewer,    │
│  DumpEditor, DumpList, DumpCard, TaskItem, Settings, etc.  │
└──────────────────────────┬──────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────┐
│                    Application State (Hooks)                │
│  useDumps: load, save, update, delete, toggle, import/export│
└──────────────────────────┬──────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────┐
│                      IndexedDB (idb)                        │
│  Database: braindump-db (v1)                                │
│  Store: dumps (keyPath: id, index: createdAt)              │
└──────────────────────────┬──────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────┐
│                  Browser Device Storage                     │
│  Persistent, origin-scoped, survives browser restarts       │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│                      PWA / Service Worker                   │
│  - App shell caching (HTML, JS, CSS, assets)                │
│  - Google Fonts runtime caching (CacheFirst, 1yr TTL)       │
│  - autoUpdate registration (refresh on new version)         │
│  - Installable: standalone display, portrait orientation    │
└─────────────────────────────────────────────────────────────┘
```

**Key architectural decisions:**
- **No backend** — All persistence is client-side IndexedDB
- **No global state library** — React `useState` + `useCallback` in a single custom hook
- **Migration on read** — Legacy records (missing title, old `status` field, malformed tasks) are normalized lazily when loaded and written back
- **Optimistic UI** — State updates immediately; DB write follows

## Data Model

```ts
type TaskPreference = "next" | "soon" | "later" | "someday";

type Task = {
  id: string;
  text: string;
  completed: boolean;
  preference: TaskPreference;
  createdAt: number;   // Unix ms
  updatedAt: number;   // Unix ms
};

type Dump = {
  id: string;
  title: string;
  content: string;
  tasks: Task[];
  createdAt: number;   // Unix ms
  updatedAt: number;   // Unix ms
};
```

**Relationship:**
```
Dump
 ├── title
 ├── content
 ├── createdAt / updatedAt
 └── tasks[] → [ Task, Task, ... ]
```

**Legacy compatibility** — The `LegacyDump` type (in `src/types/dump.ts`) documents the previous schema. On every load, `migrateRecord()` in `src/db/database.ts`:
- Generates a default title if missing
- Ensures `tasks` is a valid array with normalized preferences
- Converts old `status` field (if present) to the new model
- Persists migrated records back to IndexedDB automatically

## Data & Privacy

- **No backend server** — The application is static files served from a CDN (Vercel) or any static host
- **No authentication** — No accounts, no login, no user identification
- **No analytics** — No telemetry, no tracking, no third-party scripts beyond Google Fonts
- **No external API calls** — Dump content never leaves your browser
- **Google Fonts** — Inter and Newsreader are loaded from `fonts.googleapis.com` / `fonts.gstatic.com` and cached by the service worker for offline use. This is the only external network request.

Your dumps live **exclusively in your browser's IndexedDB** on this device. Clearing browser data for the origin will delete them. Export JSON regularly if the data matters to you.

## PWA / Offline Support

| Capability | Implementation |
|------------|----------------|
| **Installability** | Web App Manifest (`manifest.webmanifest`) with `display: standalone`, icons, theme colors |
| **Service Worker** | Workbox (via `vite-plugin-pWA`), `registerType: "autoUpdate"` |
| **App Shell Caching** | All static assets (`**/*.{js,css,html,ico,png,svg,woff2}`) precached |
| **Font Caching** | Runtime `CacheFirst` strategy for Google Fonts, 1-year TTL, max 10 entries |
| **Offline Functionality** | Full read/write works offline; IndexedDB is local |
| **Update Flow** | New SW installs in background; user prompted to refresh on next visit |

**Important distinction:** The service worker makes the **application code available offline**. IndexedDB stores your **actual dumps locally**. Both are required for true offline-first behavior.

## Getting Started

```bash
# Clone the repository
git clone <repository-url>
cd braindump

# Install dependencies
npm install

# Start development server
npm run dev
```

Open the printed local URL (typically `http://localhost:5173`).

## Available Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start Vite dev server with HMR |
| `npm run build` | Type-check (`tsc -b`) then production build to `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run oxlint on the codebase |

## Production Build

```bash
npm run build
```

Outputs optimized, minified assets to `dist/`:
- `index.html` (SPA entry point)
- `assets/` — hashed JS/CSS bundles
- `sw.js` / `registerSW.js` — service worker
- `manifest.webmanifest` — PWA manifest
- Static icons and assets

The build is a standard Vite SPA output. Deploy `dist/` to any static host.

## Vercel Deployment

The repository includes `vercel.json` configured for SPA routing and correct service worker headers:

```json
{
  "rewrites": [{ "source": "/(.*)", "destination": "/" }],
  "headers": [
    { "source": "/sw.js", "headers": [{ "key": "Cache-Control", "value": "public, max-age=0, must-revalidate" }, { "key": "Service-Worker-Allowed", "value": "/" }] },
    { "source": "/registerSW.js", "headers": [{ "key": "Cache-Control", "value": "public, max-age=0, must-revalidate" }] },
    { "source": "/manifest.webmanifest", "headers": [{ "key": "Cache-Control", "value": "public, max-age=0, must-revalidate" }] }
  ]
}
```

**Deploy steps:**
1. Push to a Git repository (GitHub, GitLab, Bitbucket)
2. Import the project in Vercel
3. Framework preset: **Vite**
4. Build command: `npm run build` (auto-detected)
5. Output directory: `dist` (auto-detected)
6. Deploy — Vercel handles HTTPS, headers, and SW scope automatically

## Project Structure

```
braindump/
├── public/                     # Static assets (copied to dist/)
│   ├── brain.svg               # App icon (any size)
│   ├── pwa-192x192.svg
│   ├── pwa-192x192.png
│   ├── pwa-512x512.png
│   ├── apple-touch-icon.png
│   └── favicon.svg
├── src/
│   ├── components/             # React components
│   │   ├── BrainDumpInput.tsx      # Writing surface
│   │   ├── SaveDumpDialog.tsx      # Title + optional tasks modal
│   │   ├── DumpViewer.tsx          # Read-only dump view + inline tasks
│   │   ├── DumpEditor.tsx          # Full edit view for title/content/tasks
│   │   ├── DumpList.tsx            # Archive list renderer
│   │   ├── DumpCard.tsx            # Single dump card in list
│   │   ├── TaskItem.tsx            # Task row (checkbox, text, badge, delete)
│   │   ├── Settings.tsx            # Export/Import/Clear all
│   │   └── DeleteConfirmDialog.tsx # Confirmation modal
│   ├── db/
│   │   └── database.ts           # IndexedDB wrapper + migration logic
│   ├── hooks/
│   │   └── useDumps.ts           # All data operations + state
│   ├── types/
│   │   └── dump.ts               # TypeScript types (Dump, Task, LegacyDump)
│   ├── utils/
│   │   └── date.ts               # Timestamp formatting helpers
│   ├── pages/
│   │   └── Home.tsx              # Main view router + state orchestration
│   ├── App.tsx                   # Root component (renders Home)
│   ├── main.tsx                  # Entry point
│   └── index.css                 # Tailwind v4 + design system (CSS variables)
├── test/
│   └── test-migration.ts         # Migration logic unit tests
├── index.html                    # HTML template + font preconnects
├── vite.config.ts                # Vite + React + Tailwind + PWA config
├── vercel.json                   # Vercel SPA routing + SW headers
├── tsconfig.json / .json         # TypeScript project references
├── .oxlintrc.json                # Lint rules
├── .gitignore
└── package.json
```

## Backup & Restore

### Export
- **Settings → Export all data as JSON**
- Downloads `braindump-backup-YYYY-MM-DD.json`
- Contains full array of `Dump` objects (including tasks, timestamps, preferences)
- Human-readable (pretty-printed with 2-space indentation)

### Import
- **Settings → Import JSON backup** → select `.json` file
- Validates: must be a JSON array
- Runs each record through `migrateRecord()` (same as normal load)
- Replaces all local data with imported data
- Shows toast confirmation on success

### Notes
- Backups are **local files** — you control where they live
- No cloud sync, no automatic backup
- Import is destructive (replaces all local dumps); export first if unsure

## Database Migrations

- **Database name:** `braindump-db`
- **Current version:** `1`
- **Object store:** `dumps` (keyPath: `id`, index: `createdAt`)
- **Migration strategy:** Lazy, on-read normalization via `migrateRecord()`
  - Missing `title` → generated from `createdAt` ("Month Day — Brain Dump")
  - Missing/invalid `tasks` → empty array
  - Invalid `preference` values → normalized to `"next"`
  - Old `status` field (legacy) → ignored
  - Migrated records are written back in a single transaction if any changes detected

This ensures forward compatibility without a formal versioned migration system (since DB version is still 1).

## Design Philosophy

> **Write first. Organize later. Tasks are optional.**

Brain Dump is built around one idea: the friction between having a thought and capturing it should be near zero. The writing surface is the primary interface. Naming happens *after* writing. Tasks are an *afterthought* — extracted from the dump if useful, ignored if not.

There are no folders, tags, categories, search, or cross-dump linking. The archive is a simple reverse-chronological list. This is intentional. The goal is not to build a knowledge base; it's to clear your head.

## Future Improvements

Reasonable directions that align with the current architecture:

- **Full-text search** — Client-side (e.g., MiniSearch) over dump content and tasks
- **Richer task views** — Filter by preference, due dates, or completion state within a dump
- **Additional export formats** — Markdown, plain text, CSV for tasks
- **Self-hosted fonts** — Bundle Inter/Newsreader to eliminate Google Fonts dependency
- **Keyboard shortcuts** — Global shortcuts for new dump, archive, search
- **Dump duplication** — "Save as new" workflow for templating

These are not planned work — just natural extensions if the project evolves.

## License

No license has been specified yet.