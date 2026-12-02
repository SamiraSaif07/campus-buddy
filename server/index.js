// Must stay the first import: the pool reads DATABASE_URL as soon as it is loaded.
import 'dotenv/config';
import path from 'node:path';
import express from 'express';
import pool from './db/pool.js';

const app = express();
// Render assigns the port through PORT; 3000 is only the local fallback.
const port = process.env.PORT || 3000;

// Resolved from this file so the server works no matter which folder it is started from.
app.use(express.static(path.join(import.meta.dirname, '..', 'public')));

const startServer = async () => {
  try {
    // Without this check pg silently falls back to a database on localhost.
    if (!process.env.DATABASE_URL) {
      throw new Error('DATABASE_URL is missing. Add it to your .env file.');
    }

    // The pool connects lazily, so a query is needed to prove the connection works.
    await pool.query('SELECT 1');
    console.log('Connected to the database.');

    app.listen(port, (error) => {
      // Express 5 reports listen failures, such as a busy port, through this callback.
      if (error) {
        console.error('Server could not start:', error.message);
        process.exit(1);
      }
      console.log(`Server running at http://localhost:${port}`);
    });
  } catch (error) {
    // No request exists yet to receive a JSON error, so log and stop instead of serving a broken app.
    console.error('Startup failed:', error.message || error.code);
    process.exit(1);
  }
};

startServer();
