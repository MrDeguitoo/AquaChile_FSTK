import dotenv from 'dotenv';
dotenv.config();

import pg from 'pg';
import { createApp } from './app.js';

const { Pool } = pg;

const PORT = process.env.PORT || 5000;

// Pool de conexiones PostgreSQL
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL?.includes('sslmode=require')
    ? { rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED === 'true' }
    : false,
});

// Create app with pool (all routes registered inside createApp)
const app = createApp(pool);

// Iniciar servidor
app.listen(PORT, () => {
  console.log(`Servidor corriendo en puerto ${PORT}`);
});