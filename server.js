import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { calculateSleepCycles } from './lib/calculator.js';
import {
  DEFAULT_FALL_ASLEEP_MIN,
  validateHistoryLimit,
  validateSleepInput,
} from './lib/validate.js';
import {
  StorageCorruptedError,
  appendHistory,
  clearHistory,
  readHistory,
} from './lib/storage.js';
import {
  MAX_BODY_BYTES,
  PayloadTooLargeError,
  escapeHtml,
  parseQuery,
  readBody,
  sendHtml,
  sendJson,
} from './lib/http-utils.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const INDEX_HTML_PATH = resolve(__dirname, 'public', 'index.html');
const STYLE_CSS_PATH = resolve(__dirname, 'public', 'style.css');

const STUDENT_NAME = 'Batyrbek Isabek';
const STUDENT_ID = '254085';
const STUDENT_GROUP = 'SE-2524';
const VARIANT_NUMBER = 8;
const DOMAIN_NAME = 'Habit Tracker — Sleep Cycles Calculator';

const PORT = Number(process.env.PORT) || 3000;

function renderLayout(title, bodyHtml) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)}</title>
  <link rel="stylesheet" href="/style.css">
</head>
<body>
  <header class="site-header">
    <div class="container header-inner">
      <a class="brand" href="/">Habit Tracker · Sleep Cycles</a>
      <nav class="nav" aria-label="Primary navigation">
        <a href="/">Calculator</a>
        <a href="/about">About</a>
        <a href="/api/history">History JSON</a>
        <a href="/api/history.csv">Export CSV</a>
      </nav>
    </div>
  </header>

  <main class="container">
    ${bodyHtml}
  </main>

  <footer class="site-footer">
    <div class="container">
      <p>${escapeHtml(STUDENT_NAME)} · Student ID: ${escapeHtml(STUDENT_ID)} · Group ${escapeHtml(STUDENT_GROUP)} · Variant ${VARIANT_NUMBER}: Habit Tracker</p>
    </div>
  </footer>
</body>
</html>`;
}

async function renderFormPage(values = {}, errors = {}) {
  const template = await readFile(INDEX_HTML_PATH, 'utf-8');

  const wakeValue = values.wakeUpTime ?? '';
  const fallAsleepValue =
    values.fallAsleepMin !== undefined ? values.fallAsleepMin : String(DEFAULT_FALL_ASLEEP_MIN);

  const errorEntries = Object.entries(errors);
  const errorSummaryHtml =
    errorEntries.length > 0
      ? `<div class="alert-error" role="alert">
          <strong>Please fix the following errors:</strong>
          <ul>
            ${errorEntries.map(([, msg]) => `<li>${escapeHtml(msg)}</li>`).join('')}
          </ul>
        </div>`
      : '';

  const wakeErrorHtml = errors.wakeUpTime
    ? `<span class="field-error">${escapeHtml(errors.wakeUpTime)}</span>`
    : '';

  const fallAsleepErrorHtml = errors.fallAsleepMin
    ? `<span class="field-error">${escapeHtml(errors.fallAsleepMin)}</span>`
    : '';

  return template
    .replace('<!-- ERROR_SUMMARY -->', errorSummaryHtml)
    .replace('<!-- VALUE_WAKE_UP_TIME -->', escapeHtml(wakeValue))
    .replace('<!-- VALUE_FALL_ASLEEP_MIN -->', escapeHtml(fallAsleepValue))
    .replace('<!-- ERROR_WAKE_UP_TIME -->', wakeErrorHtml)
    .replace('<!-- ERROR_FALL_ASLEEP_MIN -->', fallAsleepErrorHtml);
}

function renderResultPage(entry, recentHistory) {
  const { input, result } = entry;
  const badgeClass = `badge-${result.category}`;

  const cycleCardsHtml = result.options
    .map((opt) => {
      const isRecommended = opt.cycles === result.recommendedCycles;
      return `<article class="cycle-card${isRecommended ? ' recommended' : ''}">
        <div class="cycle-meta">${opt.cycles} cycles · ${escapeHtml(opt.label)}</div>
        <div class="cycle-time">${escapeHtml(opt.bedtime)}</div>
        <div class="cycle-meta">${opt.sleepHours} hours of sleep</div>
      </article>`;
    })
    .join('');

  const historyRowsHtml = recentHistory
    .map((item) => {
      const opts = item.result?.options || [];
      const c6 = opts.find((o) => o.cycles === 6)?.bedtime ?? '—';
      const c5 = opts.find((o) => o.cycles === 5)?.bedtime ?? '—';
      const c4 = opts.find((o) => o.cycles === 4)?.bedtime ?? '—';
      const cat = item.result?.category ?? 'optimal';
      const catLabel = item.result?.categoryLabel ?? cat;
      const dateShort = String(item.createdAt || '').replace('T', ' ').slice(0, 19);

      return `<tr>
        <td>${escapeHtml(dateShort)}</td>
        <td>${escapeHtml(item.input?.wakeUpTime)}</td>
        <td>${escapeHtml(item.input?.fallAsleepMin)} min</td>
        <td><strong>${escapeHtml(c6)}</strong> / <strong>${escapeHtml(c5)}</strong> / <strong>${escapeHtml(c4)}</strong></td>
        <td><span class="badge badge-${escapeHtml(cat)}">${escapeHtml(catLabel)}</span></td>
      </tr>`;
    })
    .join('');

  const bodyHtml = `
    <section class="card">
      <h1>Recommended Bedtimes</h1>

      <div class="summary-bar">
        <div>
          <strong>Wake-up time:</strong> ${escapeHtml(input.wakeUpTime)} &nbsp;|&nbsp;
          <strong>Fall asleep time:</strong> ${escapeHtml(input.fallAsleepMin)} min
        </div>
        <span class="badge ${escapeHtml(badgeClass)}">
          ${escapeHtml(result.categoryLabel)} (${escapeHtml(result.category)})
        </span>
      </div>

      <div class="cycles-grid">
        ${cycleCardsHtml}
      </div>

      <div class="actions-row">
        <a class="btn-primary" href="/">Calculate again</a>
        <a class="btn-secondary" href="#recent-history">Last 10 calculations</a>
        <a class="btn-secondary" href="/api/history.csv">Download CSV</a>
      </div>
    </section>

    <section class="card" id="recent-history">
      <h2>Last 10 Calculations</h2>
      <div class="table-wrapper">
        <table>
          <thead>
            <tr>
              <th>Calculated At (UTC)</th>
              <th>Wake-up</th>
              <th>Fall Asleep</th>
              <th>Bedtimes (6 / 5 / 4 cycles)</th>
              <th>Category</th>
            </tr>
          </thead>
          <tbody>
            ${historyRowsHtml || '<tr><td colspan="5">No calculations saved yet.</td></tr>'}
          </tbody>
        </table>
      </div>
    </section>`;

  return renderLayout('Sleep Cycles Result — Habit Tracker', bodyHtml);
}

function escapeCsvCell(value) {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

// --- Route Handlers ---

async function handleHome(_req, res) {
  const html = await renderFormPage();
  sendHtml(res, 200, html);
}

async function handleStyleCss(_req, res) {
  const css = await readFile(STYLE_CSS_PATH, 'utf-8');
  const body = Buffer.from(css, 'utf-8');
  res.writeHead(200, {
    'Content-Type': 'text/css; charset=utf-8',
    'Content-Length': body.length,
  });
  res.end(body);
}

async function handleFormCalculate(req, res) {
  let rawBody;
  try {
    rawBody = await readBody(req, MAX_BODY_BYTES);
  } catch (err) {
    if (err instanceof PayloadTooLargeError) {
      const html = renderLayout(
        '413 Payload Too Large',
        `<section class="card">
          <h1>413 — Payload Too Large</h1>
          <p>The submitted request body exceeds the 10 KB limit.</p>
          <a class="btn-primary" href="/">Back to calculator</a>
        </section>`
      );
      sendHtml(res, 413, html);
      return;
    }
    throw err;
  }

  const parsed = parseQuery(rawBody);
  const validation = validateSleepInput(parsed);

  if (!validation.ok) {
    const html = await renderFormPage(validation.values, validation.errors);
    sendHtml(res, 400, html);
    return;
  }

  const result = calculateSleepCycles(validation.values);
  const savedEntry = await appendHistory({ input: validation.values, result });
  const allHistory = await readHistory();
  const lastTen = allHistory.slice(-10).reverse();

  sendHtml(res, 200, renderResultPage(savedEntry, lastTen));
}

async function handleApiCalculate(_req, res, urlObj) {
  const rawInput = parseQuery(urlObj);
  const validation = validateSleepInput(rawInput);

  if (!validation.ok) {
    sendJson(res, 400, {
      error: 'ValidationError',
      details: validation.errors,
    });
    return;
  }

  const result = calculateSleepCycles(validation.values);
  const savedEntry = await appendHistory({ input: validation.values, result });

  sendJson(res, 200, {
    input: savedEntry.input,
    result: savedEntry.result,
    calculatedAt: savedEntry.createdAt,
  });
}

async function handleApiHistoryGet(_req, res, urlObj) {
  const limitCheck = validateHistoryLimit(urlObj.searchParams.get('limit'));
  if (!limitCheck.ok) {
    sendJson(res, 400, {
      error: 'ValidationError',
      details: { limit: limitCheck.error },
    });
    return;
  }

  const history = await readHistory();
  const newestFirst = history.slice().reverse().slice(0, limitCheck.value);
  sendJson(res, 200, newestFirst);
}

async function handleApiHistoryDelete(_req, res) {
  await clearHistory();
  res.writeHead(204);
  res.end();
}

async function handleApiHistoryCsv(_req, res) {
  const history = await readHistory();
  const newestFirst = history.slice().reverse();

  const header = [
    'id',
    'createdAt',
    'wakeUpTime',
    'fallAsleepMin',
    'category',
    'categoryLabel',
    'bedtime6Cycles',
    'bedtime5Cycles',
    'bedtime4Cycles',
  ].join(',');

  const rows = newestFirst.map((item) => {
    const opts = item.result?.options || [];
    const c6 = opts.find((o) => o.cycles === 6)?.bedtime ?? '';
    const c5 = opts.find((o) => o.cycles === 5)?.bedtime ?? '';
    const c4 = opts.find((o) => o.cycles === 4)?.bedtime ?? '';

    return [
      item.id,
      item.createdAt,
      item.input?.wakeUpTime,
      item.input?.fallAsleepMin,
      item.result?.category,
      item.result?.categoryLabel,
      c6,
      c5,
      c4,
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  const csvContent = [header, ...rows].join('\r\n') + '\r\n';
  const body = Buffer.from(csvContent, 'utf-8');
  res.writeHead(200, {
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': 'attachment; filename="history.csv"',
    'Content-Length': body.length,
  });
  res.end(body);
}

async function handleAbout(_req, res) {
  const bodyHtml = `
    <section class="card">
      <h1>About This Project</h1>
      <ul>
        <li><strong>Student Name:</strong> ${escapeHtml(STUDENT_NAME)}</li>
        <li><strong>Student ID:</strong> ${escapeHtml(STUDENT_ID)}</li>
        <li><strong>Group:</strong> ${escapeHtml(STUDENT_GROUP)}</li>
        <li><strong>Variant Number:</strong> ${VARIANT_NUMBER}</li>
        <li><strong>Domain:</strong> ${escapeHtml(DOMAIN_NAME)}</li>
        <li><strong>Stack:</strong> Plain Node.js (built-in <code>http</code>, <code>fs/promises</code>, <code>crypto</code>, <code>node:test</code>)</li>
      </ul>
      <div class="actions-row">
        <a class="btn-primary" href="/">Go to Calculator</a>
      </div>
    </section>`;

  sendHtml(res, 200, renderLayout('About — Habit Tracker', bodyHtml));
}

// --- Route Table (Map of "METHOD /path" -> handler) ---
const routes = new Map([
  ['GET /', handleHome],
  ['GET /style.css', handleStyleCss],
  ['POST /calculate', handleFormCalculate],
  ['GET /api/calculate', handleApiCalculate],
  ['GET /api/history', handleApiHistoryGet],
  ['DELETE /api/history', handleApiHistoryDelete],
  ['GET /api/history.csv', handleApiHistoryCsv],
  ['GET /about', handleAbout],
]);

function getAllowedMethods(pathname) {
  const allowed = [];
  for (const key of routes.keys()) {
    const spaceIdx = key.indexOf(' ');
    const method = key.slice(0, spaceIdx);
    const routePath = key.slice(spaceIdx + 1);
    if (routePath === pathname) {
      allowed.push(method);
    }
  }
  return allowed;
}

export function createServer() {
  return http.createServer(async (req, res) => {
    const startTime = process.hrtime.bigint();
    const urlObj = new URL(req.url || '/', 'http://localhost');
    const pathname = urlObj.pathname;
    const method = (req.method || 'GET').toUpperCase();

    res.on('finish', () => {
      const durationMs = Number(process.hrtime.bigint() - startTime) / 1e6;
      console.log(
        `${new Date().toISOString()} ${method} ${pathname} ${res.statusCode} ${durationMs.toFixed(1)}ms`
      );
    });

    try {
      const handler = routes.get(`${method} ${pathname}`);
      if (handler) {
        await handler(req, res, urlObj);
        return;
      }

      const allowedMethods = getAllowedMethods(pathname);
      if (allowedMethods.length > 0) {
        const allowHeader = allowedMethods.join(', ');
        if (pathname.startsWith('/api/')) {
          sendJson(
            res,
            405,
            { error: 'MethodNotAllowed', message: `Use ${allowHeader} for ${pathname}.` },
            { Allow: allowHeader }
          );
        } else {
          sendHtml(
            res,
            405,
            renderLayout(
              '405 Method Not Allowed',
              `<section class="card">
                <h1>405 — Method Not Allowed</h1>
                <p>Method <strong>${escapeHtml(method)}</strong> is not allowed on <code>${escapeHtml(pathname)}</code>. Allowed: <code>${escapeHtml(allowHeader)}</code>.</p>
                <a class="btn-primary" href="/">Back to calculator</a>
              </section>`
            ),
            { Allow: allowHeader }
          );
        }
        return;
      }

      if (pathname.startsWith('/api/')) {
        sendJson(res, 404, { error: 'NotFound', message: `Route ${pathname} not found.` });
      } else {
        sendHtml(
          res,
          404,
          renderLayout(
            '404 Not Found',
            `<section class="card">
              <h1>404 — Page Not Found</h1>
              <p>The requested path <code>${escapeHtml(pathname)}</code> does not exist.</p>
              <a class="btn-primary" href="/">Back to calculator</a>
            </section>`
          )
        );
      }
    } catch (err) {
      if (err instanceof StorageCorruptedError) {
        console.error('Storage error (corrupted history.json):', err.message);
      } else {
        console.error('Unhandled request error:', err);
      }

      if (!res.headersSent) {
        if (pathname.startsWith('/api/')) {
          sendJson(res, 500, {
            error: 'InternalServerError',
            message: 'An internal server error occurred.',
          });
        } else {
          sendHtml(
            res,
            500,
            renderLayout(
              '500 Internal Server Error',
              `<section class="card">
                <h1>500 — Internal Server Error</h1>
                <p>Something went wrong while processing your request. Please try again later.</p>
                <a class="btn-primary" href="/">Back to calculator</a>
              </section>`
            )
          );
        }
      }
    }
  });
}

// Only start listening when server.js is executed directly
const isMainModule =
  process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMainModule) {
  const server = createServer();
  server.listen(PORT, () => {
    console.log(`Sleep Cycles server running on http://localhost:${PORT}`);
  });
}
