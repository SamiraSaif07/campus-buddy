// Must stay the first import: the pool reads DATABASE_URL as soon as it is loaded.
import 'dotenv/config';
import path from 'node:path';
import express from 'express';
import pool from './db/pool.js';
import accountRoutes from './routes/account.js';
import buddiesRoutes from './routes/buddies.js';
import deckRoutes from './routes/deck.js';
import matchRevealedRoutes from './routes/match-revealed.js';
import profileRoutes from './routes/profile.js';
import signUpAndLogInRoutes from './routes/sign-up-and-log-in.js';

const app = express();
// Render assigns the port through PORT; 3000 is only the local fallback.
const port = process.env.PORT || 3000;

// Resolved from this file so the server works no matter which folder it is started from.
app.use(express.static(path.join(import.meta.dirname, '..', 'public')));
// A profile save carries up to four photos of at most 100 KB each (about 540 KB as base64 text),
// over the 100 KB default; every other route keeps the small default.
app.use('/api/profile', express.json({ limit: '1mb' }));
app.use(express.json());

app.use(signUpAndLogInRoutes);
app.use(deckRoutes);
app.use(matchRevealedRoutes);
app.use(profileRoutes);
app.use(buddiesRoutes);
app.use(accountRoutes);

// Unknown API paths answer in JSON like every other API response, not with an HTML page.
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'not_found', message: 'No such API route.' });
});

// Express 5 sends errors from express.json (such as a malformed body) here; without this they become HTML.
app.use((error, req, res, next) => {
  console.error('Request failed:', error.message || error.code);
  if (res.headersSent) {
    return next(error);
  }
  const status = error.status && error.status < 500 ? error.status : 500;
  return res.status(status).json({
    error: status === 500 ? 'server_error' : 'bad_request',
    message: "Can't reach Campus Buddy right now. Check your connection and try again.",
  });
});

const startServer = async () => {
  try {
    // Without this check pg silently falls back to a database on localhost.
    if (!process.env.DATABASE_URL) {
      throw new Error('DATABASE_URL is missing. Add it to your .env file.');
    }

    // The pool connects lazily, so a query is needed to prove the connection works.
    await pool.query('SELECT 1');
    console.log('Connected to the database.');

    const server = app.listen(port, (error) => {
      // Express 5 reports listen failures, such as a busy port, through this callback.
      if (error) {
        console.error('Server could not start:', error.message);
        process.exit(1);
      }
      console.log(`Server running at http://localhost:${port}`);
    });
    // Render reuses its connections to us. Node closes an idle one after 5 seconds, so a request sent at
    // that moment fails with a 502 that nothing here ever logs. Render's docs suggest 120 seconds.
    server.keepAliveTimeout = 120_000;
    server.headersTimeout = 125_000;
  } catch (error) {
    // No request exists yet to receive a JSON error, so log and stop instead of serving a broken app.
    console.error('Startup failed:', error.message || error.code);
    process.exit(1);
  }
};

startServer();
