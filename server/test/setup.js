import { vi, beforeAll, afterAll, beforeEach } from 'vitest';
import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.test' });

const { Pool } = pg;

// Pool de test separado
export const testPool = new Pool({
  user: process.env.DB_USER || 'postgres',
  host: process.env.DB_HOST || 'localhost',
  database: process.env.DB_TEST_NAME || 'aquachile_test',
  password: process.env.DB_PASSWORD || 'aquachile_secure_pass',
  port: process.env.DB_PORT || 5432,
});

// Configuración global
beforeAll(async () => {
  // Verificar conexión
  await testPool.query('SELECT 1');
  console.log('✅ Test DB connected');
});

afterAll(async () => {
  await testPool.end();
  console.log('✅ Test DB disconnected');
});

beforeEach(async () => {
  // Limpiar tablas en orden inverso de FK
  const tables = [
    'evaluaciones',
    'solicitudes',
    'postulaciones',
    'ofertas',
    'candidatos',
    'usuarios'
  ];

  for (const table of tables) {
    await testPool.query(`TRUNCATE TABLE ${table} RESTART IDENTITY CASCADE`);
  }
});

// Mock de console para tests limpios
const originalConsole = { ...console };
beforeAll(() => {
  console.log = vi.fn();
  console.error = vi.fn();
  console.warn = vi.fn();
});

afterAll(() => {
  Object.assign(console, originalConsole);
});