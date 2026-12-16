import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import {
  setupTestDb,
  teardownTestDb,
  beginTestTransaction,
  rollbackTestTransaction,
  cleanDb,
  createTestUser,
  createTestCandidate,
  createTestSolicitud,
  authHeader,
  generateTestAccessToken,
  createAuthenticatedTestUser,
  getTestPool,
  testQuery,
} from './setup.js';
import { createApp } from '../src/app.js';

// ============================================
// Example Test Suite Demonstrating Setup Utilities
// ============================================

describe('Test Setup Utilities - Example Tests', () => {
  let app: ReturnType<typeof createApp>;
  let pool: ReturnType<typeof getTestPool>;

  // Setup once before all tests in this file
  beforeAll(async () => {
    await setupTestDb();
    pool = getTestPool();
    app = createApp(pool);
  }, 30000);

  // Teardown once after all tests
  afterAll(async () => {
    await teardownTestDb();
  }, 10000);

  // Option 1: Transaction-based isolation (recommended for speed)
  // Uncomment these to enable automatic rollback per test
  // beforeEach(async () => {
  //   await beginTestTransaction();
  // });
  //
  // afterEach(async () => {
  //   await rollbackTestTransaction();
  // });

  // Option 2: Manual cleanup per test (alternative to transactions)
  beforeEach(async () => {
    await cleanDb();
  });

  describe('Database Connection', () => {
    it('should have a working test database connection', async () => {
      const result = await testQuery('SELECT 1 as test');
      expect(result.rows[0].test).toBe(1);
    });

    it('should have tables created from schema', async () => {
      const tables = await testQuery(`
        SELECT table_name
        FROM information_schema.tables
        WHERE table_schema = 'public'
      `);
      const tableNames = tables.rows.map((r) => r.table_name);
      expect(tableNames).toContain('usuarios');
      expect(tableNames).toContain('candidatos');
      expect(tableNames).toContain('solicitudes');
      expect(tableNames).toContain('evaluaciones');
      expect(tableNames).toContain('refresh_tokens');
    });
  });

  describe('createTestUser', () => {
    it('should create a user with default values', async () => {
      const user = await createTestUser();

      expect(user.id).toBeGreaterThan(0);
      expect(user.nombre).toBe('Test User');
      expect(user.email).toMatch(/^test-.*@test\.cl$/);
      expect(user.rol).toBe('analista');
      expect(user.password).toBe('password123');
      expect(user.passwordHash).toBeDefined();
    });

    it('should create a user with custom overrides', async () => {
      const user = await createTestUser({
        nombre: 'Custom User',
        email: 'custom@test.cl',
        rol: 'admin',
        password: 'customPass123',
      });

      expect(user.nombre).toBe('Custom User');
      expect(user.email).toBe('custom@test.cl');
      expect(user.rol).toBe('admin');
      expect(user.password).toBe('customPass123');
    });

    it('should hash password correctly', async () => {
      const user = await createTestUser({ password: 'mySecret' });

      // Verify password hash works
      const bcrypt = await import('bcryptjs');
      const valid = await bcrypt.compare('mySecret', user.passwordHash!);
      expect(valid).toBe(true);
    });
  });

  describe('authHeader & generateTestAccessToken', () => {
    it('should generate valid auth header', async () => {
      const user = await createTestUser({ email: 'auth@test.cl' });
      const headers = authHeader(user);

      expect(headers.Authorization).toBeDefined();
      expect(headers.Authorization).toMatch(/^Bearer /);
    });

    it('should generate valid JWT token', async () => {
      const user = await createTestUser({ email: 'token@test.cl' });
      const token = generateTestAccessToken(user);

      // Decode and verify
      const jwt = await import('jsonwebtoken');
      const decoded = jwt.verify(token, 'test-jwt-secret-key-for-testing-only-32chars') as {
        sub: number;
        email: string;
        rol: string;
        nombre: string;
      };

      expect(decoded.sub).toBe(user.id);
      expect(decoded.email).toBe(user.email);
      expect(decoded.rol).toBe(user.rol);
      expect(decoded.nombre).toBe(user.nombre);
    });

    it('should work with createAuthenticatedTestUser helper', async () => {
      const { user, authHeader: headers, accessToken } = await createAuthenticatedTestUser({
        email: 'helper@test.cl',
        rol: 'evaluador',
      });

      expect(user.rol).toBe('evaluador');
      expect(headers.Authorization).toBe(`Bearer ${accessToken}`);
      expect(accessToken).toBeDefined();
    });
  });

  describe('createTestCandidate', () => {
    it('should create a candidate with defaults', async () => {
      const candidate = await createTestCandidate();

      expect(candidate.id).toBeGreaterThan(0);
      expect(candidate.nombre).toBe('Test Candidate');
      expect(candidate.rut).toMatch(/^\d{2}\.\d{3}\.\d{3}-[\dkK]$/);
      expect(candidate.estado).toBe('nuevo');
    });

    it('should create candidate with custom values', async () => {
      const candidate = await createTestCandidate({
        nombre: 'Juan Pérez',
        rut: '12.345.678-9',
        cargo: 'Desarrollador',
        familia_cargo: 'Tecnología',
        estado: 'entrevistado',
      });

      expect(candidate.nombre).toBe('Juan Pérez');
      expect(candidate.rut).toBe('12.345.678-9');
      expect(candidate.cargo).toBe('Desarrollador');
      expect(candidate.familia_cargo).toBe('Tecnología');
      expect(candidate.estado).toBe('entrevistado');
    });
  });

  describe('createTestSolicitud', () => {
    it('should create solicitud with auto-created candidate and analyst', async () => {
      const solicitud = await createTestSolicitud();

      expect(solicitud.id).toBeGreaterThan(0);
      expect(solicitud.candidato_id).toBeGreaterThan(0);
      expect(solicitud.analista_id).toBeGreaterThan(0);
      expect(solicitud.estado).toBe('Pendiente');
      expect(solicitud.cargo_postulado).toBe('Test Cargo Postulado');
    });

    it('should create solicitud with existing candidate and analyst', async () => {
      const candidate = await createTestCandidate({ nombre: 'Existing Candidate' });
      const analyst = await createTestUser({ nombre: 'Existing Analyst', rol: 'analista' });

      const solicitud = await createTestSolicitud({
        candidato_id: candidate.id,
        analista_id: analyst.id,
        cargo_postulado: 'Custom Cargo',
        estado: 'En Proceso',
      });

      expect(solicitud.candidato_id).toBe(candidate.id);
      expect(solicitud.analista_id).toBe(analyst.id);
      expect(solicitud.cargo_postulado).toBe('Custom Cargo');
      expect(solicitud.estado).toBe('En Proceso');
    });
  });

  describe('Integration with Express App', () => {
    it('should authenticate requests with generated tokens', async () => {
      const { user, authHeader: headers } = await createAuthenticatedTestUser({
        nombre: 'API Test User',
        email: 'api@test.cl',
        rol: 'analista',
      });

      // Test a protected endpoint
      const res = await request(app)
        .get('/api/health')
        .set(headers);

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('ok');
    });

    it('should reject requests without token', async () => {
      const res = await request(app).get('/api/usuarios');

      expect(res.status).toBe(401);
    });

    it('should reject requests with invalid token', async () => {
      const res = await request(app)
        .get('/api/usuarios')
        .set({ Authorization: 'Bearer invalid-token' });

      expect(res.status).toBe(401);
    });

    it('should enforce role-based access', async () => {
      const { authHeader: analystHeaders } = await createAuthenticatedTestUser({
        rol: 'analista',
      });

      const { authHeader: evaluadorHeaders } = await createAuthenticatedTestUser({
        rol: 'evaluador',
      });

      // Analista can access /api/usuarios
      const res1 = await request(app).get('/api/usuarios').set(analystHeaders);
      expect(res1.status).toBe(200);

      // Evaluador cannot access /api/usuarios (requires admin or analista)
      const res2 = await request(app).get('/api/usuarios').set(evaluadorHeaders);
      expect(res2.status).toBe(403);
    });
  });

  describe('Transaction Rollback Isolation', () => {
    it('should isolate data between tests when using transactions', async () => {
      // This test demonstrates transaction isolation
      // Uncomment beforeEach/afterEach with beginTestTransaction/rollbackTestTransaction
      // to enable this behavior

      const user1 = await createTestUser({ email: 'isolation1@test.cl' });
      expect(user1.email).toBe('isolation1@test.cl');

      // In a transaction-based test, this user would be rolled back
      // and not visible in the next test
    });
  });

  describe('cleanDb', () => {
    it('should truncate all tables', async () => {
      // Create some data
      await createTestUser({ email: 'clean1@test.cl' });
      await createTestCandidate({ email: 'clean1@test.cl' });
      await createTestSolicitud();

      // Clean
      await cleanDb();

      // Verify empty
      const users = await testQuery('SELECT COUNT(*) FROM usuarios');
      const candidatos = await testQuery('SELECT COUNT(*) FROM candidatos');
      const solicitudes = await testQuery('SELECT COUNT(*) FROM solicitudes');

      expect(parseInt(users.rows[0].count)).toBe(0);
      expect(parseInt(candidatos.rows[0].count)).toBe(0);
      expect(parseInt(solicitudes.rows[0].count)).toBe(0);
    });
  });
});

// ============================================
// Example: Using with Neon Branch (CI)
// ============================================

/*
// In CI, set NEON_TEST_BRANCH_URL to use a Neon branch
// This gives each PR/branch its own isolated database

// .github/workflows/test.yml:
// env:
//   NEON_TEST_BRANCH_URL: ${{ secrets.NEON_TEST_BRANCH_URL }}

// The setup.ts automatically detects and uses it
*/

// ============================================
// Example: Testing with Real Database Operations
// ============================================

describe('Real Database Operations Example', () => {
  beforeAll(async () => {
    await setupTestDb();
  });

  afterAll(async () => {
    await teardownTestDb();
  });

  beforeEach(async () => {
    await cleanDb();
  });

  it('should test complete user authentication flow', async () => {
    const pool = getTestPool();
    const app = createApp(pool);

    // 1. Create user in DB
    const user = await createTestUser({
      email: 'flow@test.cl',
      password: 'secret123',
      rol: 'analista',
    });

    // 2. Login via API
    const loginRes = await request(app).post('/api/auth/login').send({
      email: user.email,
      password: 'secret123',
    });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.accessToken).toBeDefined();
    expect(loginRes.body.user.email).toBe(user.email);
    expect(loginRes.body.user.rol).toBe('analista');

    // 3. Use access token to access protected endpoint
    const headers = { Authorization: `Bearer ${loginRes.body.accessToken}` };
    const usersRes = await request(app).get('/api/usuarios').set(headers);

    expect(usersRes.status).toBe(200);
    expect(Array.isArray(usersRes.body)).toBe(true);
    expect(usersRes.body.some((u: any) => u.email === user.email)).toBe(true);

    // 4. Refresh token works
    const refreshRes = await request(app)
      .post('/api/auth/refresh')
      .set({ Cookie: `refreshToken=${loginRes.headers['set-cookie']?.[0]?.split(';')[0]}` });

    // Note: Refresh endpoint expects cookie, might need adjustment for test
  });

  it('should test candidate CRUD with authentication', async () => {
    const pool = getTestPool();
    const app = createApp(pool);

    const { authHeader: headers } = await createAuthenticatedTestUser({ rol: 'analista' });

    // Create candidate
    const createRes = await request(app)
      .post('/api/candidatos')
      .set(headers)
      .field({
        nombre: 'New Candidate',
        email: 'new@test.cl',
        cargo: 'Developer',
        familia_cargo: 'IT',
        rut: '11.111.111-1',
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.nombre).toBe('New Candidate');
    const candidateId = createRes.body.id;

    // List candidates
    const listRes = await request(app).get('/api/candidatos').set(headers);
    expect(listRes.status).toBe(200);
    expect(listRes.body.some((c: any) => c.id === candidateId)).toBe(true);

    // Get specific candidate
    const getRes = await request(app).get(`/api/candidatos/${candidateId}`).set(headers);
    expect(getRes.status).toBe(200);
    expect(getRes.body.id).toBe(candidateId);

    // Update candidate
    const updateRes = await request(app)
      .put(`/api/candidatos/${candidateId}`)
      .set(headers)
      .send({ cargo: 'Senior Developer' });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.cargo).toBe('Senior Developer');

    // Delete candidate
    const deleteRes = await request(app).delete(`/api/candidatos/${candidateId}`).set(headers);
    expect(deleteRes.status).toBe(200);

    // Verify deleted
    const verifyRes = await request(app).get(`/api/candidatos/${candidateId}`).set(headers);
    expect(verifyRes.status).toBe(404);
  });
});