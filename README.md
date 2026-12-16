# Habit Tracker & Sleep Cycles Calculator (Assignment 2)

- **Student:** Isabek Batyrbek
- **Student ID:** 254085
- **Group:** SE-2524
- **Variant:** 8 — Habit Tracker (A1 Calculator: Sleep Cycles)
- **Course:** Web Technologies 2 (Back End), WT (B) 1208
- **Branch / Tag:** `a2` / `a2-final`

## Overview

An Express 5 web application structured with the **MVC + Service + Repository** architecture and server-side rendering via **EJS**. It provides full CRUD management for **Habits** (stored asynchronously in `data/habits.json`), search, category filtering, sorting, pagination, read-only JSON endpoints, custom middleware, and the **Sleep Cycles Calculator** carried over from Assignment 1 (`lib/calculator.js` unchanged).

## Requirements & Setup

- **Node.js:** v20+ / current LTS (tested on Node.js v26.14.0)
- **Runtime dependencies (`dependencies`):** `express` (5.x), `ejs` — no other runtime packages are installed.
- **Dev dependencies (`devDependencies`):** `supertest` (used only by `node:test` integration tests).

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

## Architecture

```text
app.js                  # Configures Express 5, EJS, middleware chain, and routers (exported for tests)
server.js               # Imports app.js and starts listening on PORT
routes/                 # Express routers only (no business logic or fs)
  pages.routes.js       # GET /, GET /about
  habits.routes.js      # /habits CRUD routes (/new registered before /:id)
  calculator.routes.js  # /calculator (GET & POST)
  api.routes.js         # Read-only JSON endpoints under /api
controllers/            # Shared between HTML pages and JSON endpoints (no fs/paths)
  habits.controller.js
  calculator.controller.js
services/               # Domain rules, filtering, sorting, pagination (no req/res/status codes)
  habits.service.js
models/                 # Async JSON persistence with fs/promises write queue (no req/res/validation)
  habits.repository.js
middlewares/            # Custom middleware written from scratch
  logger.js             # Logs method, URL, status, and duration in ms on res.on('finish')
  validate.js           # Reusable validate(schema) factory (string, number, integer, date, enum)
  load-habit.js         # Loads :id into req.habit and res.locals.habit, or forwards NotFoundError (404)
  not-found.js          # Forwards unknown routes as NotFoundError (404)
  error-handler.js      # Central 4-arg handler mapping domain errors to 400/404/409/500 (HTML & JSON)
views/                  # Responsive EJS templates using <%= %> escaping (partials via <%- include %>)
public/                 # Static CSS (/css/style.css) and client-side JS (/js/main.js)
lib/                    # Unchanged A1 calculator (calculator.js, validate.js) + domain errors (errors.js)
data/                   # Seeded JSON store (habits.json — 10 realistic records)
tests/                  # node:test unit tests (A1 + validator) and Supertest integration tests
```

Middleware order in `app.js`:
`express.urlencoded` + `express.json` + `express.static` → `logger` → `routes` → `notFound` → `errorHandler`.

## Pages (Server-Rendered EJS)

| Method | Path | Purpose | Success | Errors |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/` | Home: Habit Tracker summary stats and quick links | `200` | — |
| `GET` | `/habits` | List habits with search (`?q=`), category filter (`?category=`), sort (`?sort=&order=`), and pagination (`?page=&limit=`) | `200` | `400` for invalid query values |
| `GET` | `/habits/new` | Empty create habit form | `200` | — |
| `POST` | `/habits` | Create a new habit (Post/Redirect/Get) | `303` redirect to `/habits/:id?msg=created` | `400` (validation / streak rule) or `409` (duplicate title), re-rendering form with errors & kept values |
| `GET` | `/habits/:id` | Habit details page | `200` | `404` HTML page |
| `GET` | `/habits/:id/edit` | Pre-filled edit habit form | `200` | `404` HTML page |
| `POST` | `/habits/:id` | Update habit (Post/Redirect/Get) | `303` redirect to `/habits/:id?msg=updated` | `400`, `409`, `404` |
| `POST` | `/habits/:id/delete` | Delete habit after browser `confirm()` dialog | `303` redirect to `/habits?msg=deleted` | `404` HTML page |
| `GET` / `POST` | `/calculator` | Assignment 1 Sleep Cycles Calculator as an Express route & EJS view | `200` | `400` with field errors & kept values |
| `GET` | `/about` | Student name, Student ID, group, variant, and domain overview | `200` | — |

## Read-Only JSON Endpoints

| Method | Path | Query / Params | Success | Errors |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/habits` | Optional `?q=`, `?category=`, `?sort=`, `?order=`, `?page=`, `?limit=` | `200` JSON array | `400` JSON (`ValidationError`) |
| `GET` | `/api/habits/:id` | Route param `:id` | `200` JSON object | `404` JSON (`{ "error": "NotFound", "message": "..." }`) |
| `GET` | `/api/calculate` | `?wakeUpTime=07:00&fallAsleepMin=15` | `200` JSON (`{ input, result, calculatedAt }`) | `400` JSON (`ValidationError`) |

## Business Rules (Service Layer)

Implemented in `services/habits.service.js` using pure domain error classes (`lib/errors.js`) without touching `req`, `res`, or HTTP status codes:

1. **Unique Habit Title (`409 Conflict`):** Two habits cannot share the same title (case-insensitive, trimmed comparison). Creating or renaming a habit to an existing title throws `ConflictError`, which the central error handler turns into HTTP `409` and displays directly on the form while preserving the user's input.
2. **Streak Consistency (`400 Bad Request`):** `bestStreak` must be greater than or equal to `currentStreak` (`bestStreak >= currentStreak`). Violating this rule throws `ValidationError` on the `bestStreak` field and re-renders the form with HTTP `400`.

## Screenshots

1. **Habits List with Filters, Sort & Pagination (`GET /habits`)**:
   ![Habits List with Filters](docs/screenshots/a2-list-filters.png)
2. **Create Form with Validation / Business-Rule Errors (`400`/`409` on `POST /habits`)**:
   ![Form with Errors](docs/screenshots/a2-form-errors.png)
3. **Habit Details Page (`GET /habits/:id`)**:
   ![Habit Details](docs/screenshots/a2-details.png)
4. **404 Not Found Page (`GET /habits/non-existent`)**:
   ![404 Page](docs/screenshots/a2-404.png)
5. **XSS Escaping Verification (`<script>alert(1)</script>` rendered as plain text)**:
   ![XSS Escaping Test](docs/screenshots/a2-xss-test.png)
