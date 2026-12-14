import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DEFAULT_HISTORY_PATH = resolve(__dirname, '..', 'data', 'history.json');

export class StorageCorruptedError extends Error {
  constructor(message, cause) {
    super(message);
    this.name = 'StorageCorruptedError';
    this.cause = cause;
  }
}

// Simple promise queue to serialize concurrent writes so parallel requests never lose data.
let writeQueue = Promise.resolve();

/**
 * Reads all calculation records from data/history.json.
 * Returns [] if the file does not exist yet.
 * Throws StorageCorruptedError if the file contains invalid JSON or non-array data.
 *
 * @param {string} [filePath]
 * @returns {Promise<Array<object>>}
 */
export async function readHistory(filePath = DEFAULT_HISTORY_PATH) {
  let content;
  try {
    content = await readFile(filePath, 'utf-8');
  } catch (err) {
    if (err && err.code === 'ENOENT') {
      return [];
    }
    throw err;
  }

  try {
    const parsed = JSON.parse(content);
    if (!Array.isArray(parsed)) {
      throw new Error('History file root value is not a JSON array');
    }
    return parsed;
  } catch (err) {
    throw new StorageCorruptedError('Failed to parse history.json', err);
  }
}

/**
 * Appends a calculation entry to data/history.json safely using a promise queue.
 *
 * @param {{ input: object, result: object }} payload
 * @param {string} [filePath]
 * @returns {Promise<{ id: string, input: object, result: object, createdAt: string }>}
 */
export function appendHistory({ input, result }, filePath = DEFAULT_HISTORY_PATH) {
  const task = writeQueue.then(async () => {
    const history = await readHistory(filePath);
    const entry = {
      id: randomUUID(),
      input,
      result,
      createdAt: new Date().toISOString(),
    };
    history.push(entry);

    await mkdir(dirname(filePath), { recursive: true });
    await writeFile(filePath, JSON.stringify(history, null, 2) + '\n', 'utf-8');
    return entry;
  });

  // Keep the queue alive even if one operation rejects.
  writeQueue = task.catch(() => {});
  return task;
}

/**
 * Clears all history records by writing an empty array to data/history.json.
 *
 * @param {string} [filePath]
 * @returns {Promise<void>}
 */
export function clearHistory(filePath = DEFAULT_HISTORY_PATH) {
  const task = writeQueue.then(async () => {
    await mkdir(dirname(filePath), { recursive: true });
    await writeFile(filePath, '[]\n', 'utf-8');
  });

  writeQueue = task.catch(() => {});
  return task;
}
