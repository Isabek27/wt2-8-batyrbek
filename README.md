# Habit Tracker — Sleep Cycles Calculator (Assignment 1)

- **Student:** Batyrbek Isabek
- **Student ID:** 254085
- **Group:** SE-2524
- **Variant:** 8 — Habit Tracker (A1 Calculator: Sleep Cycles)
- **Course:** Web Technologies 2 (Back End), WT (B) 1208

## Overview

A plain Node.js web service (no Express or runtime dependencies) that calculates recommended bedtimes for **6, 5, and 4 sleep cycles** (90 minutes per cycle) given a wake-up time (`HH:MM`) and time to fall asleep (in minutes, default `15`). Every successful calculation is persisted asynchronously in `data/history.json`.

## Requirements & Setup

- **Node.js:** v20+ / current LTS (tested on Node.js v26.14.0)
- **Dependencies:** None (`dependencies` in `package.json` is empty)

### Install & Run

```bash
npm install
npm test
npm start
```

For development with automatic reload on file changes:

```bash
npm run dev
```

Open `http://localhost:3000` in your browser.

### Environment Variables

See `.env.example`:

| Variable | Default | Description |
| :--- | :--- | :--- |
| `PORT` | `3000` | Port the HTTP server listens on (`process.env.PORT`). |

## Endpoints

| Method | Path | Input | Success Response | Error Responses |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/` | — | `200 text/html` — Sleep cycles calculator form | — |
| `GET` | `/style.css` | — | `200 text/css` — Stylesheet | — |
| `POST` | `/calculate` | Form body (`application/x-www-form-urlencoded`): `wakeUpTime`, `fallAsleepMin` | `200 text/html` — Result page with category badge & last 10 calculations | `400 text/html` (validation errors + kept values); `413` if body > 10 KB |
| `GET` | `/api/calculate` | Query string: `?wakeUpTime=07:00&fallAsleepMin=15` | `200 application/json` — `{ input, result, calculatedAt }` | `400 application/json` (`ValidationError` with field details) |
| `GET` | `/api/history` | Optional `?limit=1..100` (default `20`) | `200 application/json` — Array of saved calculations, newest first | `400 application/json` for invalid `limit` |
| `DELETE` | `/api/history` | — | `204` — Empty body (clears history) | — |
| `GET` | `/api/history.csv` | — | `200 text/csv` (`Content-Disposition: attachment; filename="history.csv"`) | `500` if storage file is corrupted |
| `GET` | `/about` | — | `200 text/html` — Student name, ID, variant, and domain info | — |
| Any | Wrong method on known path | — | — | `405` with `Allow` header (HTML or JSON for `/api/*`) |
| Any | Unknown path | — | — | `404` (HTML or JSON for `/api/*`) |

## Decisions

1. **ES Modules (`"type": "module"`)** were chosen consistently across all files to align with modern Node.js LTS conventions and avoid mixing CommonJS and ESM.
2. **Pure calculator module (`lib/calculator.js`)** performs zero I/O or side effects so it can be unit-tested directly with `node:test` and reused in Assignment 2 with Express.
3. **Route table (`Map` of `"METHOD /path" -> handler`)** replaces a long `if/else` chain and handles `404 Not Found` and `405 Method Not Allowed` (with the `Allow` header) in one central place.
4. **Promise write queue in `lib/storage.js`** serializes concurrent `fs/promises` writes to `data/history.json` so parallel requests never overwrite or lose each other's records without blocking the event loop.

## Screenshots

> Add your screenshots to `docs/screenshots/` before final submission:

1. **Calculator Form (`GET /`)**: `![Calculator Form](docs/screenshots/form.png)`
2. **Result Page (`POST /calculate`)**: `![Result Page](docs/screenshots/result.png)`
3. **Validation Error Page (`400` on `POST /calculate`)**: `![Validation Error](docs/screenshots/error-400.png)`
4. **Postman (`GET /api/calculate`)**: `![Postman API](docs/screenshots/postman-api.png)`
