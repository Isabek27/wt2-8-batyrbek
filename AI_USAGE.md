# AI Usage Declaration

## Tools Used
- **Antigravity (AI Coding Assistant)**

## How AI Was Used
- **Assignment 1:** Scaffolded the plain Node.js HTTP server, route table, streaming `readBody`, validation, async `fs/promises` storage queue, and `node:test` unit tests.
- **Assignment 2:** Assisted with Express 5 MVC structure, EJS templates, validation middleware, centralized error handler, and Supertest integration tests.
- **Assignment 3:** Assisted with designing the PostgreSQL schema (`db/schema.sql`, `db/seed.sql`), `pg` connection pool (`db/pool.js`), parameterized repositories, two-table check-in transaction (`BEGIN`/`COMMIT`/`ROLLBACK`), `GROUP BY` summary report, Nager.Date external API client with two-tier caching (`services/holidays.client.js`), Postman collection (`postman/`), and `README.md` Mermaid ER diagram.

## What I Reviewed, Tested, and Modified Myself
- Verified the ER model relationships (`users` 1:N `habits`, `habits` 1:N `check_ins`, `habits` M:N `tags`), `ON DELETE` policies, `CHECK` constraints, and indexes.
- Verified that all SQL queries use parameterized placeholders (`$1, $2, ...`) and a strict `ORDER BY` whitelist, and that `.env` is excluded from Git.
- Ran `npm test` to verify unit tests (calculator, validator, external API client caching/error mapping, and PostgreSQL error code mapping).
- Configured `.env` locally, ran `npm run db:setup`, and tested every endpoint and negative case in Postman.
