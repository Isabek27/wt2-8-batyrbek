import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_DATA_FILE = path.join(__dirname, '..', 'data', 'habits.json');

let dataFilePath = DEFAULT_DATA_FILE;
let writeQueue = Promise.resolve();

export function setDataFilePath(customPath) {
  dataFilePath = customPath || DEFAULT_DATA_FILE;
}

export function getDataFilePath() {
  return dataFilePath;
}

async function readHabitsFile() {
  try {
    const raw = await readFile(dataFilePath, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    if (err.code === 'ENOENT') {
      return [];
    }
    throw err;
  }
}

async function writeHabitsFile(habits) {
  await mkdir(path.dirname(dataFilePath), { recursive: true });
  await writeFile(dataFilePath, `${JSON.stringify(habits, null, 2)}\n`, 'utf8');
}

function enqueueWrite(operation) {
  const next = writeQueue.then(operation, operation);
  writeQueue = next.catch(() => {});
  return next;
}

export async function findAll() {
  return readHabitsFile();
}

export async function findById(id) {
  const habits = await readHabitsFile();
  return habits.find((habit) => habit.id === id) ?? null;
}

export async function create(habit) {
  return enqueueWrite(async () => {
    const habits = await readHabitsFile();
    habits.push(habit);
    await writeHabitsFile(habits);
    return habit;
  });
}

export async function update(id, updatedHabit) {
  return enqueueWrite(async () => {
    const habits = await readHabitsFile();
    const index = habits.findIndex((habit) => habit.id === id);
    if (index === -1) {
      return null;
    }
    habits[index] = updatedHabit;
    await writeHabitsFile(habits);
    return updatedHabit;
  });
}

export async function remove(id) {
  return enqueueWrite(async () => {
    const habits = await readHabitsFile();
    const index = habits.findIndex((habit) => habit.id === id);
    if (index === -1) {
      return false;
    }
    habits.splice(index, 1);
    await writeHabitsFile(habits);
    return true;
  });
}
