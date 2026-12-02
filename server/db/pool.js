import pg from 'pg';

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  connectionTimeoutMillis: 5000, // Optional: Set a timeout for acquiring a connection  
});

// Neon suspends idle compute and drops open connections; an unhandled pool error would crash the server.
pool.on('error', (error) => {
  console.error('Idle database connection failed:', error.message || error.code);
});

export default pool;
