export const MAX_BODY_BYTES = 10 * 1024; // 10 KB limit

export class PayloadTooLargeError extends Error {
  constructor(maxBytes = MAX_BODY_BYTES) {
    super(`Request body exceeds the ${maxBytes} byte limit.`);
    this.name = 'PayloadTooLargeError';
    this.statusCode = 413;
  }
}

/**
 * Escapes special HTML characters to safely render user input in HTML templates.
 * @param {unknown} value
 * @returns {string}
 */
export function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/**
 * Sends an HTML response with Content-Type: text/html; charset=utf-8.
 * @param {import('node:http').ServerResponse} res
 * @param {number} statusCode
 * @param {string} html
 * @param {Record<string, string>} [extraHeaders]
 */
export function sendHtml(res, statusCode, html, extraHeaders = {}) {
  const body = Buffer.from(html, 'utf-8');
  res.writeHead(statusCode, {
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Length': body.length,
    ...extraHeaders,
  });
  res.end(body);
}

/**
 * Sends a JSON response with Content-Type: application/json; charset=utf-8.
 * @param {import('node:http').ServerResponse} res
 * @param {number} statusCode
 * @param {unknown} data
 * @param {Record<string, string>} [extraHeaders]
 */
export function sendJson(res, statusCode, data, extraHeaders = {}) {
  const body = Buffer.from(JSON.stringify(data, null, 2), 'utf-8');
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': body.length,
    ...extraHeaders,
  });
  res.end(body);
}

/**
 * Reads a streamed request body up to maxBytes (default 10 KB).
 * Stops reading and rejects with PayloadTooLargeError if the limit is exceeded.
 *
 * @param {import('node:http').IncomingMessage} req
 * @param {number} [maxBytes]
 * @returns {Promise<string>}
 */
export function readBody(req, maxBytes = MAX_BODY_BYTES) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let totalBytes = 0;
    let settled = false;

    req.on('data', (chunk) => {
      if (settled) return;

      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      totalBytes += buf.length;

      if (totalBytes > maxBytes) {
        settled = true;
        req.pause();
        reject(new PayloadTooLargeError(maxBytes));
        return;
      }

      chunks.push(buf);
    });

    req.on('end', () => {
      if (settled) return;
      settled = true;
      resolve(Buffer.concat(chunks).toString('utf-8'));
    });

    req.on('error', (err) => {
      if (settled) return;
      settled = true;
      reject(err);
    });
  });
}

/**
 * Converts URLSearchParams (from a URL object or raw query/form string) into a plain object.
 * @param {URL | URLSearchParams | string} source
 * @returns {Record<string, string>}
 */
export function parseQuery(source) {
  let params;
  if (source instanceof URL) {
    params = source.searchParams;
  } else if (source instanceof URLSearchParams) {
    params = source;
  } else {
    params = new URLSearchParams(String(source ?? ''));
  }

  const result = {};
  for (const [key, value] of params.entries()) {
    result[key] = value;
  }
  return result;
}
