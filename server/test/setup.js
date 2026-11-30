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

// Función para limpiar BD - exportada para uso manual en tests
export async function cleanDatabase() {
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
  // Debug: verificar conteo
  const count = await testPool.query('SELECT COUNT(*) FROM ofertas');
  console.error(`[CLEAN] ofertas count after truncate: ${count.rows[0].count}`);
}

// beforeEach automático DESHABILITADO - cada test file llama cleanDatabase() explícitamente
// beforeEach(async () => {
//   await cleanDatabase();
// });

// Mock de console para tests limpios (solo log/warn, NO error para ver fallos)
const originalConsole = { ...console };
beforeAll(() => {
  console.log = vi.fn();
  console.warn = vi.fn();
  // console.error se mantiene para ver errores reales
});

afterAll(() => {
  Object.assign(console, originalConsole);
});