import pg from 'pg';

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  connectionTimeoutMillis: 20000, // Allow up to 20s for Neon serverless cold-start wake-up
  idleTimeoutMillis: 30000,       // Close idle clients after 30s before Neon suspends them
  keepAlive: true,
});

// Neon suspends idle compute and drops open connections; an unhandled pool error would crash the server.
pool.on('error', (error) => {
  console.error('Idle database connection failed:', error.message || error.code);
});

export default pool;