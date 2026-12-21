# Contributing to Daybreak

Thanks for wanting to contribute to **Daybreak**! The codebase is intentionally small, typed, and modular so adding a new connector or notifier takes minimal boilerplate.

## Development Setup

```bash
git clone https://github.com/ihsanelfikrie/Daybreak.git
cd Daybreak
npm install
npm test
npm run dev
```

## Project Structure

- `src/core/` — Configuration (`config.ts`), timezone & rollover math (`dates.ts`), bucketing (`bucketing.ts`), scheduler (`scheduler.ts`)
- `src/connectors/` — Link-based data sources (`notion.ts`, `google-sheet.ts`, `ical.ts`, `json-link.ts`)
- `src/notifiers/` — Delivery channels (`whatsapp.ts`, `telegram.ts`, `desktop.ts`)
- `src/web/` — Local HTTP + SSE server (`server.ts`) and lightweight vanilla frontend (`public/`)

## Adding a New Connector

1. Define the config interface in `src/core/types.ts` and add it to the `ConnectorConfig` union.
2. Create `src/connectors/<name>.ts` exporting:
   - `inspect<Name>(...)` — parses a pasted URL and returns schema/preview rows for the UI.
   - `fetch<Name>Items(...)` — returns `NormalizedItem[]`.
3. Wire it in `src/connectors/index.ts` and `/api/connectors/inspect` in `src/web/server.ts`.
4. Add unit tests under `src/tests/`.

## Guidelines

- Keep runtime dependencies minimal and cross-platform (Windows, macOS, Linux — no platform-only native binaries).
- Never commit real tokens, personal URLs, or `~/.daybreak/` state.
- Run `npm test` before opening a Pull Request.
