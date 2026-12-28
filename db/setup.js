import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pool, { closePool } from './pool.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function runSetup() {
  if (!process.env.DATABASE_URL) {
    console.error('Missing DATABASE_URL in .env. Copy .env.example to .env and set DATABASE_URL.');
    process.exitCode = 1;
    return;
  }

  const schemaSql = await readFile(path.join(__dirname, 'schema.sql'), 'utf8');
  const seedSql = await readFile(path.join(__dirname, 'seed.sql'), 'utf8');

  const client = await pool.connect();
  try {
    console.log('Running db/schema.sql...');
    await client.query(schemaSql);
    console.log('Running db/seed.sql...');
    await client.query(seedSql);
    console.log('Database setup complete (schema + seed applied).');
  } finally {
    client.release();
    await closePool();
  }
}

runSetup().catch((err) => {
  console.error('Database setup failed:', err.message);
  process.exit(1);
});
