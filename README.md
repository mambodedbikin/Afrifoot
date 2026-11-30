# Afrifoot Web App

A responsive player-discovery prototype for the Afrifoot platform.

## Run

From the project folder, install the Python dependencies and create your local environment file:

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
python -m pip install -r requirements.txt
```

Edit `.env` and set your Supabase URL and publishable key. Run `supabase/schema.sql` in the Supabase SQL editor if you want saved player records and submissions. Then start the app:

```powershell
python server.py
```

Then visit `http://127.0.0.1:8081`.

## Supabase setup

1. Run `supabase/schema.sql` in the Supabase SQL editor.
2. Set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` in `.env`.
3. Optionally add player rows through Supabase. Player rows can reference TheSportsDB player IDs using `thesportsdb_player_id`.

## TheSportsDB player data

Player searches use TheSportsDB's v1 `searchplayers.php` endpoint through the server-side `/api/players/search` route. Set `THESPORTSDB_API_KEY` in `.env`; the free key `123` is used by default. Successful searches are cached for the lifetime of the server. The free endpoint returns one search result per query, and TheSportsDB documents an overall free-tier limit of 30 requests per minute.

The directory contains no bundled demo players. It displays only saved Supabase records and live TheSportsDB search results whose nationality/country matches an African country.

When available, Wikipedia summaries and thumbnails fill missing TheSportsDB descriptions and photos. Profiles link to their Wikipedia article. TheSportsDB player searches do not provide appearance, goal, or assist totals; those remain unavailable unless present in Supabase.

Player search results are not automatically saved. Add player records through Supabase if you want them to persist between sessions. Statistics submissions also continue to use Supabase.

## Architecture

The implementation follows the Assignment 3 component layout:

- `web_ui/` — browser interface
- `player_catalog/` — search and catalog behavior
- `player_profile/` — selected player profile retrieval
- `player_records/` — statistics, matches, and achievements
- `statistics_review/` — submission validation and approval workflow
- `database/` — Supabase access and persistence

## Assignment 4 prototype scope

The running core use case is **View Player Profile**: search African players by name, display matching results, select a result, and view its profile plus available statistics, recent matches, and achievements. A no-match result displays a clear empty state, and upstream errors are displayed without crashing the app.

The following requirements remain prototype stubs or need data/workflow support:

- FR-3: automatic league-statistics import is not available from the current integration.
- FR-5: player statistic submissions are stored, but appearances and full match details are not part of the current submission schema.
- FR-6: reviewer authentication, durable review decisions, and publishing approved statistics are not implemented.
- TheSportsDB search does not supply performance totals, recent matches, or achievements; those appear only when stored in Supabase.

## Features

- Search for African players by name
- Filter saved African player records by position and sort results
- View complete player profiles, statistics, matches, and achievements
- Submit match statistics for reviewer approval
- Responsive desktop and mobile layout
- Light and dark theme toggle

The Assignment 1–3 source documents and the Assignment 4 progress report are stored in `docs/`.
