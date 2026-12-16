import { vi, beforeAll, afterAll, beforeEach, afterEach } from 'vitest';
import pg from 'pg';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { readFileSync } from 'fs';

const { Pool } = pg;

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// ============================================
// Test Database Configuration
// ============================================

// Use a separate test database or Neon branch
// For local development: uses local PostgreSQL with test database
// For CI/CD: can use Neon branch (set NEON_TEST_BRANCH_URL)
const getTestDbConfig = () => {
  // Option 1: Neon branch URL (for CI/isolated tests)
  if (process.env.NEON_TEST_BRANCH_URL) {
    return {
      connectionString: process.env.NEON_TEST_BRANCH_URL,
      ssl: { rejectUnauthorized: false },
    };
  }

  // Option 2: Local test database (DATABASE_URL with test suffix or separate config)
  if (process.env.TEST_DATABASE_URL) {
    return {
      connectionString: process.env.TEST_DATABASE_URL,
      ssl: false,
    };
  }

  // Option 3: Default local test database
  return {
    user: process.env.DB_USER || 'postgres',
    host: process.env.DB_HOST || 'localhost',
    database: process.env.DB_NAME_TEST || 'aquachile_test',
    password: process.env.DB_PASSWORD || 'aquachile_secure_pass',
    port: process.env.DB_PORT || 5432,
  };
};

// Global test pool
let testPool: pg.Pool | null = null;
let testClient: pg.PoolClient | null = null;

// ============================================
// JWT Test Configuration
// ============================================

const TEST_JWT_SECRET = 'test-jwt-secret-key-for-testing-only-32chars';
const TEST_REFRESH_SECRET = 'test-refresh-secret-key-for-testing-only-32chars';
const TEST_ACCESS_TTL = '15m';
const TEST_REFRESH_TTL = '7d';

// ============================================
// Schema Initialization
// ============================================

async function initializeSchema(pool: pg.Pool) {
  const schemaPath = join(__dirname, '..', 'schema.sql');
  const schema = readFileSync(schemaPath, 'utf-8');

  // Split by semicolon and execute each statement
  const statements = schema
    .split(';')
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && !s.startsWith('--'));

  for (const statement of statements) {
    try {
      await pool.query(statement);
    } catch (error) {
      // Ignore errors for DROP TABLE IF EXISTS etc.
      if (!error.message.includes('does not exist')) {
        console.warn('Schema statement warning:', error.message);
      }
    }
  }
}

// ============================================
// Test Database Setup/Teardown
// ============================================

export async function setupTestDb() {
  const config = getTestDbConfig();
  testPool = new Pool(config);

  // Test connection
  await testPool.query('SELECT 1');

  // Initialize schema
  await initializeSchema(testPool);

  return testPool;
}

export async function teardownTestDb() {
  if (testPool) {
    await testPool.end();
    testPool = null;
  }
}

// ============================================
// Transaction-based Test Isolation (Rollback)
// ============================================

/**
 * Begins a transaction for a test. All queries in the test will run in this transaction.
 * Call `rollbackTestTransaction()` after the test to rollback changes.
 */
export async function beginTestTransaction() {
  if (!testPool) {
    throw new Error('Test pool not initialized. Call setupTestDb() first.');
  }

  testClient = await testPool.connect();
  await testClient.query('BEGIN');
  return testClient;
}

/**
 * Rolls back the test transaction, isolating test data.
 */
export async function rollbackTestTransaction() {
  if (testClient) {
    try {
      await testClient.query('ROLLBACK');
    } finally {
      testClient.release();
      testClient = null;
    }
  }
}

/**
 * Commits the test transaction (use sparingly, mainly for debugging).
 */
export async function commitTestTransaction() {
  if (testClient) {
    try {
      await testClient.query('COMMIT');
    } finally {
      testClient.release();
      testClient = null;
    }
  }
}

// ============================================
// Test Utilities - Database Helpers
// ============================================

function ensureDbInitialized() {
  if (!testPool) {
    throw new Error(
      'Test database not initialized. Set TEST_DB=true environment variable or call setupTestDb() first.'
    );
  }
}

/**
 * Executes a query using the test transaction (if active) or the pool.
 */
export async function testQuery(text: string, params?: unknown[]) {
  ensureDbInitialized();
  const client = testClient || testPool!;
  return client.query(text, params);
}

/**
 * Cleans all test data from tables (truncates with cascade).
 * Use this if not using transaction rollback.
 */
export async function cleanDb() {
  if (!testPool) {
    throw new Error('Test pool not initialized');
  }

  const tables = [
    'evaluaciones',
    'solicitudes',
    'candidatos',
    'usuarios',
    'refresh_tokens',
  ];

  for (const table of tables) {
    await testPool.query(`TRUNCATE TABLE ${table} RESTART IDENTITY CASCADE`);
  }
}

/**
 * Inserts a test user directly into the database.
 */
export interface TestUser {
  id: number;
  nombre: string;
  email: string;
  password: string; // plain text password
  rol: 'analista' | 'evaluador' | 'admin';
  passwordHash?: string;
}

export async function createTestUser(
  overrides: Partial<TestUser> = {}
): Promise<TestUser> {
  const defaultUser: TestUser = {
    id: 0, // will be set by DB
    nombre: 'Test User',
    email: `test-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@test.cl`,
    password: 'password123',
    rol: 'analista',
  };

  const user = { ...defaultUser, ...overrides };
  const passwordHash = await bcrypt.hash(user.password, 10);

  const result = await testQuery(
    `INSERT INTO usuarios (nombre, email, password, rol)
     VALUES ($1, $2, $3, $4)
     RETURNING id, nombre, email, rol`,
    [user.nombre, user.email, passwordHash, user.rol]
  );

  return {
    ...user,
    id: result.rows[0].id,
    passwordHash,
  };
}

/**
 * Creates multiple test users at once.
 */
export async function createTestUsers(
  users: Partial<TestUser>[]
): Promise<TestUser[]> {
  return Promise.all(users.map((u) => createTestUser(u)));
}

// ============================================
// Test Utilities - Authentication Helpers
// ============================================

/**
 * Generates a valid access token for a test user.
 */
export function generateTestAccessToken(user: Pick<TestUser, 'id' | 'email' | 'rol' | 'nombre'>): string {
  return jwt.sign(
    { sub: user.id, email: user.email, rol: user.rol, nombre: user.nombre },
    TEST_JWT_SECRET,
    { expiresIn: TEST_ACCESS_TTL }
  );
}

/**
 * Generates a valid refresh token for a test user.
 */
export function generateTestRefreshToken(userId: number): string {
  const { randomUUID } = require('crypto');
  return jwt.sign(
    { sub: userId, type: 'refresh', jti: randomUUID() },
    TEST_REFRESH_SECRET,
    { expiresIn: TEST_REFRESH_TTL }
  );
}

/**
 * Creates an Authorization header with a valid access token for a test user.
 */
export function authHeader(user: Pick<TestUser, 'id' | 'email' | 'rol' | 'nombre'>): Record<string, string> {
  const token = generateTestAccessToken(user);
  return { Authorization: `Bearer ${token}` };
}

/**
 * Creates a test user and returns both the user object and auth header.
 */
export async function createAuthenticatedTestUser(
  overrides: Partial<TestUser> = {}
): Promise<{ user: TestUser; authHeader: Record<string, string>; accessToken: string }> {
  const user = await createTestUser(overrides);
  const accessToken = generateTestAccessToken(user);
  return {
    user,
    authHeader: { Authorization: `Bearer ${accessToken}` },
    accessToken,
  };
}

/**
 * Verifies a test access token (for testing middleware).
 */
export async function verifyTestAccessToken(token: string) {
  try {
    return jwt.verify(token, TEST_JWT_SECRET) as {
      sub: number;
      email: string;
      rol: string;
      nombre: string;
    };
  } catch {
    return null;
  }
}

// ============================================
// Test Utilities - Test Data Factories
// ============================================

export interface TestCandidate {
  id: number;
  rut: string;
  nombre: string;
  email: string;
  cargo: string | null;
  familia_cargo: string;
  cv_url: string | null;
  estado: string;
}

export async function createTestCandidate(
  overrides: Partial<TestCandidate> = {}
): Promise<TestCandidate> {
  const defaultCandidate: TestCandidate = {
    id: 0,
    rut: `20.000.00${Math.floor(Math.random() * 10)}-${Math.floor(Math.random() * 10)}`,
    nombre: 'Test Candidate',
    email: `candidate-${Date.now()}@test.cl`,
    cargo: 'Test Cargo',
    familia_cargo: 'Test Familia',
    cv_url: null,
    estado: 'nuevo',
  };

  const candidate = { ...defaultCandidate, ...overrides };

  const result = await testQuery(
    `INSERT INTO candidatos (rut, nombre, email, cargo, familia_cargo, cv_url, estado)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [
      candidate.rut,
      candidate.nombre,
      candidate.email,
      candidate.cargo,
      candidate.familia_cargo,
      candidate.cv_url,
      candidate.estado,
    ]
  );

  return result.rows[0];
}

export interface TestSolicitud {
  id: number;
  candidato_id: number;
  analista_id: number;
  usuario_id: number;
  cargo_postulado: string;
  unidad: string | null;
  ubicacion: string | null;
  estado: string;
  observaciones: string | null;
}

export async function createTestSolicitud(
  overrides: Partial<TestSolicitud> = {}
): Promise<TestSolicitud> {
  // Ensure we have a candidate and analyst
  const candidato = overrides.candidato_id
    ? await testQuery('SELECT id FROM candidatos WHERE id = $1', [overrides.candidato_id])
    : await createTestCandidate();

  const analista = overrides.analista_id
    ? await testQuery('SELECT id FROM usuarios WHERE id = $1', [overrides.analista_id])
    : await createTestUser({ rol: 'analista' });

  const defaultSolicitud: TestSolicitud = {
    id: 0,
    candidato_id: candidato.rows?.[0]?.id || candidato.id,
    analista_id: analista.rows?.[0]?.id || analista.id,
    usuario_id: analista.rows?.[0]?.id || analista.id,
    cargo_postulado: 'Test Cargo Postulado',
    unidad: 'Test Unidad',
    ubicacion: 'Test Ubicación',
    estado: 'Pendiente',
    observaciones: null,
  };

  const solicitud = { ...defaultSolicitud, ...overrides };

  const result = await testQuery(
    `INSERT INTO solicitudes (candidato_id, analista_id, usuario_id, cargo_postulado, unidad, ubicacion, estado, observaciones)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING *`,
    [
      solicitud.candidato_id,
      solicitud.analista_id,
      solicitud.usuario_id,
      solicitud.cargo_postulado,
      solicitud.unidad,
      solicitud.ubicacion,
      solicitud.estado,
      solicitud.observaciones,
    ]
  );

  return result.rows[0];
}

// ============================================
// Vitest Global Setup/Teardown
// ============================================

// These run once per test file when using `setupFiles` in vitest.config.js
// Only initialize DB if explicitly requested (e.g., via TEST_DB=true env var)
// This allows existing mock-based tests to continue working without a real DB
let dbInitialized = false;

beforeAll(async () => {
  if (process.env.TEST_DB === 'true') {
    try {
      await setupTestDb();
      dbInitialized = true;
    } catch (error) {
      console.warn('Test database not available, skipping DB tests:', error.message);
      // Don't throw - let tests that don't need DB continue
    }
  }
}, 30000);

afterAll(async () => {
  if (dbInitialized) {
    await teardownTestDb();
  }
}, 10000);

// Optional: Run before each test for transaction isolation
// Uncomment if you want automatic transaction rollback per test
// beforeEach(async () => {
//   await beginTestTransaction();
// });

// afterEach(async () => {
//   await rollbackTestTransaction();
// });

// ============================================
// Export Test Pool for Direct Access
// ============================================

export function getTestPool(): pg.Pool | null {
  return testPool;
}

export function getTestClient(): pg.PoolClient | null {
  return testClient;
}

// ============================================
// Environment Variables for Tests
// ============================================

// Set test-specific environment variables
process.env.JWT_SECRET = TEST_JWT_SECRET;
process.env.JWT_REFRESH_SECRET = TEST_REFRESH_SECRET;
process.env.ACCESS_TOKEN_TTL = TEST_ACCESS_TTL;
process.env.REFRESH_TOKEN_TTL = TEST_REFRESH_TTL;
process.env.NODE_ENV = 'test';
process.env.FRONTEND_URL = 'http://localhost:5173';

// ============================================
// Type Declarations for Global Test Helpers
// ============================================

declare global {
  namespace Vi {
    interface Jest {
      // Add custom matchers here if needed
    }
  }
}

// Make test utilities available globally (optional)
// globalThis.createTestUser = createTestUser;
// globalThis.authHeader = authHeader;
// globalThis.cleanDb = cleanDb;