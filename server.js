import 'dotenv/config';
import app from './app.js';
import { closePool } from './db/pool.js';

const PORT = Number(process.env.PORT) || 3000;

const server = app.listen(PORT, () => {
  console.log(`Habit Tracker (Variant 8) listening on http://localhost:${PORT}`);
});

async function shutdown(signal) {
  console.log(`Received ${signal}. Closing HTTP server and PostgreSQL pool...`);
  server.close(async () => {
    try {
      await closePool();
      console.log('PostgreSQL pool closed cleanly.');
      process.exit(0);
    } catch (err) {
      console.error('Error closing PostgreSQL pool:', err.message);
      process.exit(1);
    }
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
