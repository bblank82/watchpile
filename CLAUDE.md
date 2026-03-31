@AGENTS.md

# Watchpile

Personal movie/TV show watchlist manager built with Next.js 15, Prisma (SQLite), Tailwind CSS, and the TMDB API.

## Tech Stack

- **Next.js 15** (App Router, TypeScript, Turbopack)
- **Prisma 6** with SQLite (`prisma/dev.db`) — client generated to `node_modules/@prisma/client`
- **Tailwind CSS** (dark theme throughout)
- **TMDB API** for all movie/TV metadata, posters, cast/crew, streaming providers (JustWatch data)
- **Letterboxd** integration via RSS feed sync + CSV import/export
- **papaparse** for CSV parsing (used both server-side and client-side)

## Project Structure

```
src/
├── app/
│   ├── page.tsx              # Home — watchlist grid with filters/sort
│   ├── search/page.tsx       # Search TMDB + Bulk Add (tabbed, SSE streaming)
│   ├── watched/page.tsx      # Watched items grid
│   ├── import/page.tsx       # Letterboxd RSS sync + CSV import with manual resolution
│   └── api/
│       ├── search/           # GET — proxy to TMDB search/multi
│       ├── details/[type]/[tmdbId]/  # GET — full cached metadata
│       ├── watchlist/        # GET (filtered list), POST (add item)
│       ├── watchlist/[id]/   # PATCH (watched/rating), DELETE
│       ├── providers/[type]/[tmdbId]/ # GET — streaming availability
│       ├── bulk/             # POST — bulk add via pasted list (SSE streaming)
│       ├── genres/           # GET — genre list (auto-seeds from TMDB)
│       ├── backfill/         # POST — backfill seasons (?action=seasons) or voteAverage (?action=voteAverage)
│       ├── import/letterboxd/ # POST — batched match-and-import + manual-add actions
│       ├── export/letterboxd/ # GET — CSV download
│       └── sync/letterboxd/  # POST — RSS feed sync
├── lib/
│   ├── db.ts                 # Prisma client singleton
│   ├── tmdb.ts               # TMDB API client with SQLite cache (server-only)
│   ├── tmdb-client.ts        # Client-safe TMDB image URL helper
│   ├── letterboxd.ts         # RSS/CSV parsing and generation (server-side)
│   ├── use-persisted-state.ts # Custom hook for localStorage-backed state
│   └── types.ts              # Shared TypeScript interfaces
└── components/
    ├── Nav.tsx, SearchBar.tsx, MediaCard.tsx, MediaGrid.tsx
    ├── MediaDetail.tsx       # Modal with full metadata + actions
    ├── FilterBar.tsx         # Type/genre/person/keyword filters + sort
    └── ProviderBadge.tsx     # Streaming service logo badge
```

## Database

Schema in `prisma/schema.prisma`. Key tables:
- **WatchlistItem** — core watchlist with tmdbId, mediaType, title, runtime, voteAverage, watched status, userRating
- **WatchlistSeason** — per-season watch tracking for TV shows (seasonNumber, watched, watchedAt); cascades on WatchlistItem delete
- **TmdbCache** — cached TMDB API responses with TTL (7 days details, 1 day providers)
- **Genre**, **WatchlistGenre**, **WatchlistKeyword**, **WatchlistPerson** — denormalized join tables for fast filtering

Run `npx prisma migrate dev` after schema changes. Run `npx prisma studio` to browse data.

After schema changes, always run `npx prisma generate` before restarting the dev server.

## Environment

`.env` file contains:
- `DATABASE_URL="file:./dev.db"`
- `TMDB_API_KEY` — already configured with user's key

## Commands

- `npm run dev` — start dev server on port 3000
- `npm run build` — production build
- `npx prisma studio` — GUI database browser
- `npx prisma migrate dev --name <name>` — create migration after schema change

## Key Implementation Details

- TMDB API calls use `append_to_response=credits,keywords,watch/providers` to minimize requests
- TV show runtime is calculated by fetching each season and summing episode runtimes
- Streaming providers come from TMDB's JustWatch integration, defaulting to US region
- `next.config.ts` has `image.tmdb.org` in remotePatterns for Next.js Image optimization
- Genre table auto-seeds from TMDB on first `/api/genres` request

### TMDB Search — Important

- **Never** put the year in the TMDB query string (e.g. "Inception 2010" returns zero results)
- Use dedicated `/search/movie` and `/search/tv` endpoints with the `year` / `first_air_date_year` parameter
- `searchForImport()` in `tmdb.ts` implements a 4-strategy fallback: movie+year → TV+year → movie without year → TV without year
- `searchMulti()` is used for the interactive search bar (no year param needed there)

### CSV Import Architecture

The Letterboxd CSV import was redesigned to handle large files (1000+ items) without hanging:
- **CSV is parsed client-side** using papaparse in `import/page.tsx`
- **Client drives batching** — sends batches of 20 entries to `/api/import/letterboxd`
- **Each batch matches AND imports** in one pass (action: `match-and-import`) — no separate match/confirm phases
- Progress bar updates after each batch with imported count and unmatched count
- **Unmatched items** are shown after completion with inline TMDB search for manual resolution (action: `manual-add`)
- Items can be dismissed with X if not needed

### Bulk Add (Search page)

- Also uses SSE streaming for progress on both matching and adding phases
- Supports year in parentheses or bare: "The Bear (2022)" or "The Bear 2022"
- Creates WatchlistSeason rows for TV shows on import

### Per-Season TV Tracking

TV shows track watched status at the season level:
- Adding a TV show auto-creates `WatchlistSeason` rows (one per season, all `watched: false`)
- PATCH `/api/watchlist/[id]` accepts `{ seasons: { [seasonNumber]: boolean } }` to toggle individual seasons
- Parent `watched` is recalculated automatically: `true` only when ALL seasons are watched; `watchedAt` is set/cleared accordingly
- Toggling parent `watched` directly (e.g. "Mark Watched") sets all season rows to match
- TV shows stay in Watchlist with progress indicator until all seasons are watched
- `GET /api/watchlist` includes `seasons` relation on every item
- Backfill: `POST /api/backfill?action=seasons` creates missing season rows for existing TV shows
- Backfill: `POST /api/backfill?action=voteAverage` populates missing TMDB public ratings
- Backfill: `POST /api/backfill?action=all` runs both

### UI Features

- **View modes**: Grid / Compact / List — persisted per-page via `usePersistedState` (localStorage)
- **Compact mode**: 8–10 columns of poster-only cards with hover title overlay and thin season progress bar
- **Grid mode**: Posters with title, year, runtime, rating, genres, and season progress bar
- **List mode**: Table view with checkbox multi-select for bulk delete; includes Seasons column showing "2/4" progress
- **Sort options**: Added At, Watched At, Title, Runtime, TMDB Rating (`voteAverage`), My Rating (`userRating`)
- **FilterBar sort** persisted per-page (watchlist-sort / watched-sort keys)
- **Season checkboxes** in MediaDetail modal for TV shows; "Watch All / Unwatch All" toggle
- **Season progress bar** on MediaCard in both grid and compact modes
- **Search page**: Loads existing watchlist IDs on mount; Add button shows "Added!" / "Already in watchlist" / "Adding..." feedback

### watched.csv Detection

Letterboxd exports three CSV types: `diary.csv` (has "Watched Date"), `ratings.csv` (has "Rating"), `watched.csv` (neither). Import detects file type from headers — if no "Watched Date" or "Rating" column, all rows are treated as already watched.

## Current State

All core features are implemented and working:
- Search TMDB and add movies/TV shows to watchlist
- Bulk add via pasted list of titles (with SSE progress)
- Filter by type, genre, actor/director, keyword; sort by date/title/runtime/TMDB rating/my rating
- Mark watched/unwatched with star ratings; per-season tracking for TV shows
- Compact / Grid / List view modes with persisted preferences
- View streaming availability (where to watch)
- Full detail modal with poster, cast, crew, genres, keywords, providers, season checkboxes
- Letterboxd RSS sync (enter username, pulls last 50 diary entries)
- Letterboxd CSV import — batched match+import with manual resolution for unmatched items
- CSV export in Letterboxd-compatible format
- Bulk delete in list view

## Not Yet Implemented

- Letterboxd username persistence (currently must re-enter each time on Import page)
- Half-star ratings (currently whole stars only)
- Duration range filter in FilterBar (dropdown options or slider)
- Mobile-responsive collapsible filter bar
- Keyboard shortcut `/` to focus search
