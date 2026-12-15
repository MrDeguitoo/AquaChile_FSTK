// api/index.js - Vercel Serverless Function Entry Point
import pg from 'pg';
import { createApp } from '../server/src/app.js';

const { Pool } = pg;

// Create pool with DATABASE_URL (uses connection pooler for Vercel serverless)
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL?.includes('sslmode=require')
    ? { rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED === 'true' }
    : false,
  // Vercel serverless connection pool settings
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});

// Create Express app with the pooled connection
const app = createApp(pool);

// Export the app as default for Vercel
export default app;