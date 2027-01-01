# Brain Dump

A minimal, local-first space to get everything out of your head.

Write freely. Name the thought. Keep it. Revisit it.

---

## Overview

Brain Dump is a Progressive Web App for capturing unstructured thoughts and keeping a lightweight daily log. You write, you name it, you save it — and it stays on your device. Tasks are optional and attached to individual dumps, not a separate system. There is no backend, no account, no sync, and no analytics. Your data never leaves your browser.

## Features

- **Daily Log** — Today / History / Quick Dump tabs, with small wins, small losses, a free-form daily summary, and close/reopen day status
- **Daily History** — Reverse-chronological list of logged days with counts, summary preview, and closed indicator
- **Day Cutoff** — Configurable logical day start (0–6 AM, default 4 AM) for late-night logging
- **Write & Save** — Free-form writing surface with auto-focus and keyboard shortcuts (⌘/Ctrl + Enter)
- **Name Your Dumps** — Auto-generated default titles (e.g. "September 24 — Brain Dump") or custom names
- **Browse Archive** — Chronological list of all saved dumps with timestamps and task counts
- **View & Revisit** — Clean, distraction-free reading view preserving whitespace and paragraphs
- **Edit Dumps** — Modify title, content, and tasks after saving
- **Delete Dumps** — With confirmation dialog
- **Optional Tasks** — Attach tasks to any dump with four preference levels: **Next**, **Soon**, **Later**, **Someday**
- **Task Completion** — Toggle tasks complete/incomplete; completed tasks show strikethrough
- **Inline Task Management** — Add, edit, reorder, and delete tasks directly in the viewer or editor
- **Theme** — System / Light / Dark selector, defaulting to System (`prefers-color-scheme`)
- **PWA / Offline** — Installable, works offline via service worker caching
- **JSON Export** — Download a schema v2 backup containing both dumps and daily logs
- **JSON Import** — Restore versioned backups with validation and migration; choose **Merge** (default) or **Replace** (with confirmation)
- **Legacy Backup Import** — Plain-array v1 dump backups remain importable and do not disturb existing daily logs
- **Persistent Storage** — Request durable browser storage from Settings and see current status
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
│  Components: DailyLogView, DailyHistoryView, BrainDumpInput,│
│  SaveDumpDialog, DumpViewer, DumpEditor, DumpList, TaskItem,│
│  Settings, etc.                                             │
└──────────────────────────┬──────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────┐
│                    Application State (Hooks)                │
│  useDumps: dumps, tasks, archive operations                 │
│  useDailyLogs: daily log, debounce/flush, date navigation   │
└──────────────────────────┬──────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────┐
│                      IndexedDB (idb)                        │
│  Database: braindump-db (v2)                                │
│  Stores: dumps (keyPath: id)                                │
│          dailyLogs (keyPath: date; month/week/updated idx)  │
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
- **No global state library** — React `useState` + `useCallback` inside two focused hooks (`useDumps`, `useDailyLogs`)
- **Migration on read** — Legacy dump records and imported daily logs are normalized lazily when loaded or restored
- **Optimistic UI** — State updates immediately; daily-log writes are serialized and debounced summary saves are flushed before navigation/export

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

type DailyLogEntry = {
  id: string;
  text: string;
  createdAt: string;   // ISO string
  updatedAt: string;   // ISO string
};

type DailyLog = {
  date: string;        // YYYY-MM-DD logical day
  monthKey: string;    // YYYY-MM
  weekKey: string;     // YYYY-Www (ISO week)
  wins: DailyLogEntry[];
  losses: DailyLogEntry[];
  summary: string;
  status: "open" | "closed";
  createdAt: string;   // ISO string
  updatedAt: string;   // ISO string
  closedAt: string | null;
};
```

**Relationships:**
```
Dump
 ├── title
 ├── content
 ├── createdAt / updatedAt
 └── tasks[] → [ Task, Task, ... ]

DailyLog (one per logical day)
 ├── wins[]   → [ DailyLogEntry, ... ]
 ├── losses[] → [ DailyLogEntry, ... ]
 └── summary, status, closedAt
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
| `npm test` | Run the migration tests with Node's built-in test runner |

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
│   │   ├── DailyLogView.tsx        # Daily wins/losses/summary editor
│   │   ├── DailyHistoryView.tsx    # Reverse-chronological daily history
│   │   ├── Settings.tsx            # Theme, cutoff, backups, storage, clear all
│   │   └── DeleteConfirmDialog.tsx # Confirmation modal
│   ├── db/
│   │   └── database.ts           # IndexedDB v2, daily logs, backups, migrations
│   ├── hooks/
│   │   ├── useDumps.ts           # Dump data operations + state
│   │   ├── useDailyLogs.ts       # Daily log state, autosave, date navigation
│   │   └── useTheme.ts           # System/light/dark theme preference
│   ├── types/
│   │   ├── dump.ts               # TypeScript types (Dump, Task, LegacyDump)
│   │   └── dailyLog.ts           # Daily log and entry types
│   ├── utils/
│   │   └── date.ts               # Local date keys, cutoff day, ISO week, timestamps
│   ├── pages/
│   │   └── Home.tsx              # Tab router + state orchestration
│   ├── App.tsx                   # Root component (renders Home)
│   ├── main.tsx                  # Entry point
│   └── index.css                 # Tailwind v4 + design system (CSS variables)
├── test/
│   ├── test-migration.ts         # Dump migration logic tests
│   └── test-daily.ts             # Date helpers + daily-log normalization tests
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
- Flushes pending daily-log edits, then downloads `braindump-backup-YYYY-MM-DD.json`
- Schema v2 envelope: `{ app: "braindump", schemaVersion: 2, exportedAt, dumps, dailyLogs }`
- Human-readable (pretty-printed with 2-space indentation)

### Import
- **Settings → Import JSON backup** → choose **Merge** or **Replace** mode, then select a `.json` file
- Validates and migrates all records before opening the IndexedDB write transaction, so invalid backups leave local data untouched
- Legacy plain-array dump backups are still accepted; they restore dumps only and leave existing daily logs intact
- **Merge** (default): upserts imported dumps and daily logs; existing unrelated records are kept
- **Replace** (v2 backups): clears both stores first, then writes the imported set; requires confirmation showing current record counts
- Immediately reloads dumps, daily logs, and history after import

### Notes
- Backups are **local files** — you control where they live
- No cloud sync, no automatic backup
- Replace mode is destructive; export first if unsure
- Settings also exposes `navigator.storage.persist()` status and a button to request persistent storage when supported

## Database Migrations

- **Database name:** `braindump-db`
- **Current version:** `2`
- **Object stores:**
  - `dumps` (keyPath: `id`, index: `createdAt`)
  - `dailyLogs` (keyPath: `date`, indexes: `monthKey`, `weekKey`, `updatedAt`)
- **Schema upgrade:** Version 2 upgrade creates the `dailyLogs` store without touching existing `dumps`
- **Migration strategy:** Normalize on read via `migrateRecord()` and `normalizeDailyLog()`
  - Missing dump `title` → generated from `createdAt` ("Month Day — Brain Dump")
  - Missing/invalid dump `tasks` → empty array; preferences normalized to `"next"`
  - Old dump `status` field (legacy) → ignored
  - Daily-log `monthKey` and `weekKey` are always recomputed from `date`
  - String daily-log entries become normalized objects; empty entries are dropped
  - Migrated dumps are written back in a single transaction if any changes are detected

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