# AI Usage Declaration

## Tools Used
- **Antigravity (AI Coding Assistant)**

## How AI Was Used
- Helped scaffold the initial project structure (`package.json`, `.gitignore`, `.env.example`) according to Assignment 1 requirements for Variant 8 (Habit Tracker — Sleep Cycles Calculator).
- Assisted with writing boilerplate for the built-in Node.js `http` server route table, streaming body parser (`readBody`), async `fs/promises` storage queue (`lib/storage.js`), responsive CSS, and `node:test` unit test cases.
- Assisted with drafting `README.md` documentation and preparing study notes for the defense walkthrough and theory questions.

## What I Reviewed, Tested, and Modified Myself
- Verified the sleep cycle formulas (90-minute cycles for 6, 5, and 4 cycles) and boundary cases by hand (`07:00`, `00:00`, `23:59`, `fallAsleepMin` boundaries `0`, `20`, `21`, `45`, `46`, `120`).
- Checked that no external runtime dependencies were added (`dependencies` is empty) and that no synchronous file operations (`readFileSync`/`writeFileSync`) exist inside request handlers.
- Ran `npm test` and tested every HTML and JSON endpoint in the browser and Postman, including validation errors (`400`), wrong methods (`405`), unknown routes (`404`), and CSV export.
- Reviewed every module line by line to understand the full request lifecycle for the assignment defense.
