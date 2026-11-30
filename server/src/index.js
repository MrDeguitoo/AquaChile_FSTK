import pg from 'pg';
import { createApp } from './app.js';
import dotenv from 'dotenv';

dotenv.config();

const { Pool } = pg;

const PORT = process.env.PORT || 5000;

// Pool de conexiones PostgreSQL real (producción/desarrollo)
const pool = new Pool({
  user: process.env.DB_USER || 'postgres',
  host: process.env.DB_HOST || 'localhost',
  database: process.env.DB_NAME || 'aquachile_db',
  password: process.env.DB_PASSWORD || 'aquachile_secure_pass',
  port: process.env.DB_PORT || 5432,
});

// Crear la app Express inyectando el pool real
const app = createApp(pool);

// Iniciar servidor
app.listen(PORT, () => {
  console.log(`Servidor corriendo en puerto ${PORT}`);
});