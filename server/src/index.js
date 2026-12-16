import dotenv from 'dotenv';
dotenv.config();

import pg from 'pg';
import { createApp } from './app.js';

const { Pool } = pg;

const PORT = process.env.PORT || 5000;

// Pool de conexiones PostgreSQL
// Usa DATABASE_URL si está disponible (Vercel/Producción), sino variables individuales (Desarrollo local)
const pool = process.env.DATABASE_URL ? new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL?.includes('sslmode=require')
    ? { rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED === 'true' }
    : false,
}) : new Pool({
  user: process.env.DB_USER || 'postgres',
  host: process.env.DB_HOST || 'localhost',
  database: process.env.DB_NAME || 'aquachile_db',
  password: process.env.DB_PASSWORD || 'aquachile_secure_pass',
  port: process.env.DB_PORT || 5432,
});

// Create app with pool (all routes registered inside createApp)
const app = createApp(pool);

// Iniciar servidor
app.listen(PORT, () => {
  console.log(`Servidor corriendo en puerto ${PORT}`);
});