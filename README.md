# Brain Dump

A minimal, local-first space to get everything out of your head.

Write freely. Name the thought. Keep it. Revisit it.

---

## Overview

Brain Dump is a Progressive Web App for capturing unstructured thoughts and keeping a lightweight daily log. You write, you name it, you save it — and it stays on your device. Tasks are optional and attached to individual dumps, not a separate system. There is no backend, no account, no sync, and no analytics. Your data never leaves your browser.

## Features

- **Navigation** — Floating glass bottom bar with Home (Daily Log), History, and Settings; Quick Dump lives inside Home behind a compact Daily Log | Quick Dump toggle
- **Daily Log** — Small wins, small losses, a free-form daily summary, and close/reopen day status
- **Daily History** — Reverse-chronological list of logged days with counts, summary preview, and closed indicator
- **History Search** — Instant local search across wins, losses, summaries, takeaways, weekly reviews, and Quick Dumps, with All / Wins / Losses / Summaries / Weeks / Dumps filters
- **Lookback** — A quiet memory card in History that resurfaces a win or takeaway from 30 days ago, 7 days ago, or an earlier logged day
- **Month Heatmap** — A compact Monday-first monthly activity view with gentle intensity shading and tap-to-open days
- **Task → Daily Win** — Completed tasks in a Quick Dump can be logged as today's win with one tap, without deleting or hiding the task
- **Daily Takeaway** — One optional line worth remembering from the day, shown in Daily History and the weekly rollup
- **Weekly Review** — A weekend review ritual for the week: day-by-day rollup, tap-to-crown One Best Thing, optional reflection and next-week focus, and close/reopen week status
- **Weekly History** — Days | Weeks toggle inside History, including weekly stats, best-thing previews, wrapped/draft/in-progress/ready status tags, and kickoff-week handling
- **Weekly Nudge & Continuity** — A dismissible reminder on Sunday–Tuesday when a week is ready to wrap, plus last week's focus carried quietly into the daily log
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
- **PWA / Offline** — Installable, works fully offline with self-hosted fonts precached by the service worker
- **App Shortcuts & Share Target** — Manifest shortcuts for **New Win** and **Quick Dump**; sharing text to the installed app pre-fills a Quick Dump draft without saving it
- **Storage Meter** — Settings shows a calm local-storage usage bar, percent, and human-readable used/available space when the browser supports storage estimates, refreshed after import or clear
- **JSON Export** — Download a schema v3 backup containing dumps, daily logs, and weekly reviews
- **JSON Import** — Restore versioned backups with validation and migration; choose **Merge** (default) or **Replace** (with confirmation)
- **Scoped Legacy Import** — v1 plain-array backups restore dumps only; v2 envelopes restore dumps and daily logs; v3 restores all three stores
- **Backup Reminder** — After closing a week, a quiet nudge offers an export when the last backup is absent or more than 7 days old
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

### Weekly Review Rhythm

Daily logs still stay lightweight: a day only counts as logged in the weekly rollup when it is closed or has a win, loss, summary, or takeaway. The weekly review becomes available on **Sunday** (for the current week) and **Monday–Tuesday** (for the previous week), with a dismissible reminder on Today. Open it from the reminder or from **History → Weeks**.

Inside the review, logged days appear chronologically with their wins, losses, and summary snippet. Tap a win to crown it as **One Best Thing of the Week** (or type your own; manual edits clear the linked-win tag). Add optional reflection and next-week focus, then **Close week**. Reopening is always allowed. If no backup exists or the last backup is older than 7 days, closing a week shows a quiet snapshot suggestion that hides after a successful export or dismissal.

The very first week of 2027 is treated as **Kickoff Week** (`2026-W53`, Jan 1–3, 2027) only when there are no earlier Daily Logs before 2027; otherwise it displays as normal Week 53, 2026. Week ranges are ISO weeks (Monday–Sunday) derived from the logical date, so the 4 AM cutoff applies consistently.

### History Insight & Fast Capture

History includes a compact search bar that searches all local records as you type. Whitespace-separated terms are matched case-insensitively with AND semantics, results are newest-first, and tapping a result opens the relevant daily log, weekly review, or Quick Dump. While a query is active, filter pills narrow results to All, Wins, Losses, Summaries, Weeks, or Dumps.

When no search is active, the History → Days view shows a Lookback card when an earlier win or takeaway exists, followed by the month heatmap and the daily list. The heatmap starts on the current month and supports prev/next navigation up to the current month; future days are dimmed and inactive.

In a Quick Dump viewer, completed tasks expose a subtle **+ Win** action. Logging a task appends its trimmed text to today's Small Wins, skips case-insensitive duplicates, refuses to lose concurrent additions, and never deletes or hides the task. Tasks already present in today's wins show **In today's wins**.

Installed-app shortcuts open Home → Daily Log (New Win) with the Small Wins input focused, or Home → Quick Dump with the writing area focused. Sharing text to the app pre-fills the Quick Dump draft without saving; query parameters are consumed once on startup and removed from the URL.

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

**Fonts**: Inter (UI) + Newsreader (editorial headings) — self-hosted via local `@fontsource` files, with only the needed weights and Latin subsets imported and precached by the service worker. No external font requests are made.

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                      React UI Layer                         │
│  Components: BottomNav, DailyLogView, DailyHistoryView,      │
│  WeeklyReviewView, WeeklyHistoryView, MonthHeatmap,          │
│  BrainDumpInput, SaveDumpDialog, DumpViewer, DumpEditor,     │
│  DumpList, TaskItem, Settings, etc.                          │
└──────────────────────────┬──────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────┐
│                    Application State (Hooks)                │
│  useDumps: dumps, tasks, archive operations                 │
│  useDailyLogs: daily log, debounce/flush, date navigation   │
│  useWeeklyReviews: weekly review draft, debounce/flush,     │
│                    week navigation, close/reopen            │
└──────────────────────────┬──────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────┐
│                      IndexedDB (idb)                        │
│  Database: braindump-db (v3)                                │
│  Stores: dumps (keyPath: id; createdAt idx)                 │
│          dailyLogs (keyPath: date; month/week/updated idx)  │
│          weeklyReviews (keyPath: weekKey; endDate/updated)  │
└──────────────────────────┬──────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────┐
│                  Browser Device Storage                     │
│  Persistent, origin-scoped, survives browser restarts       │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│                      PWA / Service Worker                   │
│  - App shell + local woff2 font precaching                  │
│  - autoUpdate registration (refresh on new version)         │
│  - Installable: standalone display, portrait orientation    │
│  - Shortcuts: New Win, Quick Dump; GET share_target         │
└─────────────────────────────────────────────────────────────┘
```

**Key architectural decisions:**
- **No backend** — All persistence is client-side IndexedDB
- **No global state library** — React `useState` + `useCallback` inside three focused hooks (`useDumps`, `useDailyLogs`, `useWeeklyReviews`)
- **Migration on read** — Legacy dump records and imported daily/weekly records are normalized lazily when loaded or restored
- **Optimistic UI** — State updates immediately; daily-log and weekly-review writes are serialized and debounced saves are flushed before navigation/export
- **No ghost weekly records** — Opening a blank week does not create a stored row until it has content or is closed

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
  takeaway: string;    // optional one-line daily takeaway (default "")
  status: "open" | "closed";
  createdAt: string;   // ISO string
  updatedAt: string;   // ISO string
  closedAt: string | null;
};

type WeeklyReview = {
  weekKey: string;          // YYYY-Www (ISO week, primary key)
  startDate: string;        // Monday YYYY-MM-DD (recomputed from weekKey)
  endDate: string;          // Sunday YYYY-MM-DD (recomputed from weekKey)
  bestThing: string;
  sourceWinId: string | null;    // linked daily win, kept only as a pair
  sourceWinDate: string | null;  // YYYY-MM-DD of linked win
  reflection: string;
  nextWeekFocus: string;
  status: "open" | "closed";
  createdAt: string;        // ISO string
  updatedAt: string;        // ISO string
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

WeeklyReview (one per ISO week)
 ├── bestThing (optionally linked to one DailyLog win)
 ├── reflection / nextWeekFocus
 └── status, closedAt
```

**Legacy compatibility** — The `LegacyDump` type (in `src/types/dump.ts`) documents the previous schema. On every load, `migrateRecord()` in `src/db/database.ts`:
- Generates a default title if missing
- Ensures `tasks` is a valid array with normalized preferences
- Converts old `status` field (if present) to the new model
- Persists migrated records back to IndexedDB automatically

## Data & Privacy

- **No backend server** — The application is static files served from a CDN (Vercel) or any static host
- **No authentication** — No accounts, no login, no user identification
- **No analytics** — No telemetry, no tracking, no third-party scripts
- **No external API calls** — Dump content never leaves your browser
- **No third-party runtime requests** — Inter and Newsreader are bundled locally, and the app makes no Google Fonts or other external requests at runtime

Your dumps live **exclusively in your browser's IndexedDB** on this device. Clearing browser data for the origin will delete them. Export JSON regularly if the data matters to you.

## PWA / Offline Support

| Capability | Implementation |
|------------|----------------|
| **Installability** | Web App Manifest (`manifest.webmanifest`) with `display: standalone`, icons, theme colors |
| **Service Worker** | Workbox (via `vite-plugin-pWA`), `registerType: "autoUpdate"` |
| **App Shell Caching** | All static assets (`**/*.{js,css,html,ico,png,svg,woff2}`) precached, including self-hosted font files |
| **Font Caching** | Local `@fontsource` Latin WOFF2 files are part of the precached app shell — no runtime font requests |
| **Offline Functionality** | Full read/write works offline; IndexedDB is local |
| **Update Flow** | New SW installs in background; user prompted to refresh on next visit |
| **Shortcuts** | **New Win** (`/?action=new-win`) opens Home → Daily Log and focuses Small Wins; **Quick Dump** (`/?action=quick-dump`) opens Home → Quick Dump and focuses the editor |
| **Share Target** | GET share target (`title`, `text`, `url`) to `/` pre-fills a Quick Dump draft without saving |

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
| `npm test` | Run date, normalization, backup-parser, Phase 3A helper, and migration tests with Node's built-in test runner |

## Production Build

```bash
npm run build
```

Outputs optimized, minified assets to `dist/`:
- `index.html` (SPA entry point)
- `assets/` — hashed JS/CSS bundles and self-hosted WOFF2 font files
- `sw.js` / `registerSW.js` — service worker (precaches app shell and fonts)
- `manifest.webmanifest` — PWA manifest with shortcuts and share target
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
│   │   ├── BottomNav.tsx           # Floating glass Home | History | Settings bar
│   │   ├── BrainDumpInput.tsx      # Writing surface
│   │   ├── SaveDumpDialog.tsx      # Title + optional tasks modal
│   │   ├── DumpViewer.tsx          # Read-only dump view + inline tasks
│   │   ├── DumpEditor.tsx          # Full edit view for title/content/tasks
│   │   ├── DumpList.tsx            # Archive list renderer
│   │   ├── DumpCard.tsx            # Single dump card in list
│   │   ├── TaskItem.tsx            # Task row (checkbox, text, badge, delete, + Win)
│   │   ├── DailyLogView.tsx        # Daily wins/losses/summary/takeaway editor, nudges, continuity
│   │   ├── DailyHistoryView.tsx    # Search, Lookback, Days | Weeks history wrapper
│   │   ├── MonthHeatmap.tsx        # Monthly activity grid with tap-to-open days
│   │   ├── WeeklyHistoryView.tsx   # Weekly history cards and status tags
│   │   ├── WeeklyReviewView.tsx    # Weekly rollup, crown, closing lines, wrap UI
│   │   ├── Settings.tsx            # Theme, cutoff, backups, storage meter, clear all
│   │   └── DeleteConfirmDialog.tsx # Confirmation modal
│   ├── db/
│   │   └── database.ts           # IndexedDB v3, daily/weekly stores, backups, migrations
│   ├── hooks/
│   │   ├── useDumps.ts           # Dump data operations + state
│   │   ├── useDailyLogs.ts       # Daily log state, autosave, date nav, task-to-win bridge
│   │   ├── useWeeklyReviews.ts   # Weekly review state, autosave, week navigation
│   │   ├── useKeyboardOpen.ts    # Mobile on-screen keyboard visibility detection
│   │   └── useTheme.ts           # System/light/dark theme preference
│   ├── types/
│   │   ├── dump.ts               # TypeScript types (Dump, Task, LegacyDump)
│   │   ├── dailyLog.ts           # Daily log and entry types
│   │   └── weeklyReview.ts       # Weekly review type
│   ├── utils/
│   │   ├── date.ts               # Local date keys, cutoff day, ISO week, ranges, backup staleness
│   │   ├── weekly.ts             # Qualifying logs/reviews, weekly stats, pre-2027 check
│   │   ├── history.ts            # Activity levels, month grid/nav/labels
│   │   ├── lookback.ts           # Deterministic lookback memory selection
│   │   ├── search.ts             # Client-side record search + filters
│   │   └── format.ts             # Human-readable byte formatting
│   ├── pages/
│   │   └── Home.tsx              # Tab router + weekly overlay + startup query actions
│   ├── App.tsx                   # Root component (renders Home)
│   ├── main.tsx                  # Entry point + self-hosted font imports
│   └── index.css                 # Tailwind v4 + design system (CSS variables)
├── test/
│   ├── test-migration.ts         # Dump migration logic tests
│   ├── test-daily.ts             # Date, daily/weekly normalization, backup parser tests
│   └── test-insight.ts           # Phase 3A history/lookback/search/format helper tests
├── index.html                    # HTML template (no external font links)
├── vite.config.ts                # Vite + React + Tailwind + PWA config
├── vercel.json                   # Vercel SPA routing + SW headers
├── tsconfig.json / .json         # TypeScript project references
├── .oxlintrc.json                # Lint rules
├── .gitignore
└── package.json
```

## Backup & Restore

### Export
- **Settings → Export all data as JSON** (or the post-wrap backup nudge)
- Flushes pending daily-log and weekly-review edits, then downloads `braindump-backup-YYYY-MM-DD.json`
- Schema v3 envelope: `{ app: "braindump", schemaVersion: 3, exportedAt, dumps, dailyLogs, weeklyReviews }`
- Records the successful export time in `localStorage` (`braindump-last-backup-at`) for the stale-backup nudge
- Human-readable (pretty-printed with 2-space indentation)

### Import
- **Settings → Import JSON backup** → choose **Merge** or **Replace** mode, then select a `.json` file
- Validates and normalizes all records before opening the IndexedDB write transaction, so invalid backups leave local data untouched
- Supported formats:
  - **v3 envelope**: dumps + daily logs + weekly reviews
  - **v2 envelope**: dumps + daily logs
  - **v1 plain array**: dumps only
- **Merge** (default): upserts imported records; existing unrelated records are kept, and untouched stores remain intact
- **Replace**: clears only the stores present in that backup format, then writes the imported set. Confirmation lists current counts for the affected stores only:
  - v1 replaces dumps and leaves daily logs and weekly reviews untouched
  - v2 replaces dumps and daily logs and leaves weekly reviews untouched
  - v3 replaces all three stores
- Immediately reloads dumps, daily logs, weekly reviews, and history after import

### Notes
- Backups are **local files** — you control where they live
- No cloud sync, no automatic backup
- Replace mode is destructive; export first if unsure
- Settings also exposes `navigator.storage.persist()` status and a button to request persistent storage when supported
- Settings displays a local storage usage meter from `navigator.storage.estimate()` when available, refreshed on open and after import or clear, with a graceful unavailable message otherwise

## Database Migrations

- **Database name:** `braindump-db`
- **Current version:** `3`
- **Object stores:**
  - `dumps` (keyPath: `id`, index: `createdAt`)
  - `dailyLogs` (keyPath: `date`, indexes: `monthKey`, `weekKey`, `updatedAt`)
  - `weeklyReviews` (keyPath: `weekKey`, indexes: `endDate`, `updatedAt`)
- **Schema upgrades:** Version 2 creates the `dailyLogs` store without touching existing `dumps`; version 3 creates the `weeklyReviews` store without touching existing dumps or daily logs
- **Migration strategy:** Normalize on read via `migrateRecord()`, `normalizeDailyLog()`, and `normalizeWeeklyReview()`
  - Missing dump `title` → generated from `createdAt` ("Month Day — Brain Dump")
  - Missing/invalid dump `tasks` → empty array; preferences normalized to `"next"`
  - Old dump `status` field (legacy) → ignored
  - Daily-log `monthKey` and `weekKey` are always recomputed from `date`
  - String daily-log entries become normalized objects; empty entries are dropped
  - Weekly-review `startDate`/`endDate` are always recomputed from the validated ISO `weekKey`
  - Missing weekly text fields default to `""`; unknown status becomes `"open"`; unpaired or invalid win links are cleared; malformed/invalid ISO weeks are rejected
  - Migrated dumps are written back in a single transaction if any changes are detected

## Design Philosophy

> **Write first. Organize later. Tasks are optional.**

Brain Dump is built around one idea: the friction between having a thought and capturing it should be near zero. The writing surface is the primary interface. Naming happens *after* writing. Tasks are an *afterthought* — extracted from the dump if useful, ignored if not.

There are no folders, tags, categories, or cross-dump linking. The archive remains a simple reverse-chronological list, with a quiet History search for finding what you already wrote. This is intentional. The goal is not to build a knowledge base; it's to clear your head.

## Future Improvements

Reasonable directions that align with the current architecture:

- **Richer task views** — Filter by preference, due dates, or completion state within a dump
- **Additional export formats** — Markdown, plain text, CSV for tasks
- **Keyboard shortcuts** — Global shortcuts for new dump, archive, search
- **Dump duplication** — "Save as new" workflow for templating

These are not planned work — just natural extensions if the project evolves.

## License

No license has been specified yet.