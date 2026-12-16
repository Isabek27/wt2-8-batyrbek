import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_FILE = path.join(__dirname, '..', 'data', 'habits.json');

let dataFile = DEFAULT_FILE;
let writeQueue = Promise.resolve();

export function setDataFilePath(customPath) {
  dataFile = customPath || DEFAULT_FILE;
}

export function getDataFilePath() {
  return dataFile;
}

async function readAll() {
  try {
    const text = await readFile(dataFile, 'utf8');
    return JSON.parse(text);
  } catch (err) {
    if (err.code === 'ENOENT') return [];
    throw err;
  }
}

async function saveAll(habits) {
  await mkdir(path.dirname(dataFile), { recursive: true });
  await writeFile(dataFile, `${JSON.stringify(habits, null, 2)}\n`, 'utf8');
}

function enqueue(fn) {
  const task = writeQueue.then(fn, fn);
  writeQueue = task.catch(() => {});
  return task;
}

export async function findAll() {
  return readAll();
}

export async function findById(id) {
  const habits = await readAll();
  return habits.find((h) => h.id === id) || null;
}

export async function create(habit) {
  return enqueue(async () => {
    const habits = await readAll();
    habits.push(habit);
    await saveAll(habits);
    return habit;
  });
}

export async function update(id, updatedHabit) {
  return enqueue(async () => {
    const habits = await readAll();
    const index = habits.findIndex((h) => h.id === id);
    if (index === -1) return null;
    habits[index] = updatedHabit;
    await saveAll(habits);
    return updatedHabit;
  });
}

export async function remove(id) {
  return enqueue(async () => {
    const habits = await readAll();
    const index = habits.findIndex((h) => h.id === id);
    if (index === -1) return false;
    habits.splice(index, 1);
    await saveAll(habits);
    return true;
  });
}
