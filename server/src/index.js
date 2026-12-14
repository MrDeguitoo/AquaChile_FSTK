import dotenv from 'dotenv';
dotenv.config();

import pg from 'pg';
import { createApp } from './app.js';

const { Pool } = pg;

const PORT = process.env.PORT || 5000;

// Pool de conexiones PostgreSQL
const pool = new Pool({
  user: process.env.DB_USER || 'postgres',
  host: process.env.DB_HOST || 'localhost',
  database: process.env.DB_NAME || 'aquachile_db',
  password: process.env.DB_PASSWORD || 'aquachile_secure_pass',
  port: process.env.DB_PORT || 5432,
  ssl: process.env.DB_SSL_MODE === 'require' ? { rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED === 'true' } : false,
});

// Create app with pool (all routes registered inside createApp)
const app = createApp(pool);

// Iniciar servidor
app.listen(PORT, () => {
  console.log(`Servidor corriendo en puerto ${PORT}`);
});