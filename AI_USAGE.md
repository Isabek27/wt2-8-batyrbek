# AI Usage Declaration

## Tools Used
- **Antigravity (AI Coding Assistant)**

## How AI Was Used

### Assignment 1
- Helped scaffold the initial project structure (`package.json`, `.gitignore`, `.env.example`) for Variant 8 (Habit Tracker — Sleep Cycles Calculator).
- Assisted with writing the built-in Node.js `http` server route table, streaming body parser, async `fs/promises` storage queue, CSS, and `node:test` unit tests.

### Assignment 2
- Assisted with migrating the project to **Express 5** and organizing it into clean **MVC + Service + Repository** layers (`app.js`, `server.js`, `routes/`, `controllers/`, `services/`, `models/`).
- Helped implement custom middleware from scratch (`logger.js`, reusable `validate(schema)` factory, `load-habit.js`, `not-found.js`, and 4-parameter central `error-handler.js`).
- Assisted with writing responsive **EJS** views and partials (`header.ejs`, `footer.ejs`, list with search/filter/sort/pagination, details, form, calculator, error page) with strict `<%= %>` escaping.
- Helped write `node:test` + `supertest` integration tests for JSON endpoints, HTML CRUD + PRG flows, business rules, and XSS escaping, and updated `README.md`.

## What I Reviewed, Tested, and Modified Myself
- Verified that `lib/calculator.js` and `tests/calculator.test.js` from Assignment 1 remained untouched and continue to pass under `npm test`.
- Checked layer boundaries across every module: no `fs` in controllers/routes, no `req`/`res`/HTTP status codes in services, and no validation or `req`/`res` in the repository.
- Confirmed middleware registration order in `app.js` (parsers & static -> logger -> routes -> not-found -> error-handler) and route ordering (`/habits/new` before `/habits/:id`).
- Tested every HTML page and JSON endpoint, verified the `<script>alert(1)</script>` XSS escaping test, and reviewed all code to prepare for the defense walkthrough and live changes.
