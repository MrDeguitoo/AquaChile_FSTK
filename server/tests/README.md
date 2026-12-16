# Server Test Setup

This directory contains test utilities for integration testing with a real PostgreSQL database.

## Overview

The test setup (`setup.ts`) provides:

1. **Test Database Management** - Uses Neon branch (CI) or local test database
2. **Transaction-based Isolation** - Fast rollback between tests
3. **Test Data Factories** - `createTestUser`, `createTestCandidate`, `createTestSolicitud`
4. **Authentication Helpers** - `authHeader`, `generateTestAccessToken`, `createAuthenticatedTestUser`
5. **Database Utilities** - `cleanDb`, `testQuery`, `beginTestTransaction`, `rollbackTestTransaction`

## Configuration

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `NEON_TEST_BRANCH_URL` | Neon branch connection string (CI) | - |
| `TEST_DATABASE_URL` | Full connection string for test DB | - |
| `DB_HOST` | PostgreSQL host | localhost |
| `DB_USER` | PostgreSQL user | postgres |
| `DB_PASSWORD` | PostgreSQL password | aquachile_secure_pass |
| `DB_NAME_TEST` | Test database name | aquachile_test |
| `DB_PORT` | PostgreSQL port | 5432 |
| `TEST_DB` | Enable real DB tests | false |

### Database Options (in priority order)

1. **Neon Branch** (CI/CD) - Set `NEON_TEST_BRANCH_URL` for isolated per-PR databases
2. **Custom Test DB** - Set `TEST_DATABASE_URL` for any PostgreSQL instance
3. **Local Test DB** - Uses `DB_NAME_TEST` (default: `aquachile_test`) on localhost

## Usage

### Enable Real Database Tests

```bash
# Run tests with real database
TEST_DB=true npm test

# Or with specific database
TEST_DATABASE_URL=postgresql://user:pass@localhost/test_db TEST_DB=true npm test
```

### Using Test Utilities in Tests

```typescript
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import {
  setupTestDb,
  teardownTestDb,
  cleanDb,
  createTestUser,
  createAuthenticatedTestUser,
  createTestCandidate,
  createTestSolicitud,
  authHeader,
  getTestPool,
} from './setup.js';
import { createApp } from '../src/app.js';

describe('My Integration Tests', () => {
  let app;
  let pool;

  beforeAll(async () => {
    await setupTestDb();
    pool = getTestPool();
    app = createApp(pool);
  });

  afterAll(async () => {
    await teardownTestDb();
  });

  // Option 1: Transaction rollback (fastest)
  beforeEach(async () => {
    await beginTestTransaction();
  });

  afterEach(async () => {
    await rollbackTestTransaction();
  });

  // Option 2: Clean database (alternative)
  // beforeEach(async () => {
  //   await cleanDb();
  // });

  it('should create user and authenticate', async () => {
    const { user, authHeader: headers } = await createAuthenticatedTestUser({
      email: 'test@example.com',
      rol: 'analista',
    });

    const res = await request(app)
      .get('/api/usuarios')
      .set(headers);

    expect(res.status).toBe(200);
  });

  it('should test full CRUD flow', async () => {
    const { authHeader: headers } = await createAuthenticatedTestUser({ rol: 'analista' });

    // Create candidate
    const createRes = await request(app)
      .post('/api/candidatos')
      .set(headers)
      .field({
        nombre: 'Test Candidate',
        email: 'candidate@test.cl',
        cargo: 'Developer',
        familia_cargo: 'IT',
        rut: '11.111.111-1',
      });

    expect(createRes.status).toBe(201);
    const candidateId = createRes.body.id;

    // List candidates
    const listRes = await request(app).get('/api/candidatos').set(headers);
    expect(listRes.body.some(c => c.id === candidateId)).toBe(true);

    // Get candidate
    const getRes = await request(app).get(`/api/candidatos/${candidateId}`).set(headers);
    expect(getRes.status).toBe(200);

    // Update
    const updateRes = await request(app)
      .put(`/api/candidatos/${candidateId}`)
      .set(headers)
      .send({ cargo: 'Senior Developer' });
    expect(updateRes.body.cargo).toBe('Senior Developer');

    // Delete
    const deleteRes = await request(app).delete(`/api/candidatos/${candidateId}`).set(headers);
    expect(deleteRes.status).toBe(200);
  });
});
```

### Using Factories Directly

```typescript
it('should create test data directly in DB', async () => {
  // Create user
  const user = await createTestUser({
    nombre: 'Custom User',
    email: 'custom@test.cl',
    rol: 'admin',
  });

  // Create candidate
  const candidate = await createTestCandidate({
    nombre: 'Juan Pérez',
    rut: '12.345.678-9',
    estado: 'entrevistado',
  });

  // Create solicitud (auto-creates candidate & analyst if not provided)
  const solicitud = await createTestSolicitud({
    candidato_id: candidate.id,
    analista_id: user.id,
    cargo_postulado: 'Tech Lead',
    estado: 'En Proceso',
  });
});
```

### Authentication Helpers

```typescript
// Generate token manually
const token = generateTestAccessToken(user);
const headers = { Authorization: `Bearer ${token}` };

// Or use the helper
const headers = authHeader(user);

// Or create user + headers in one call
const { user, authHeader: headers, accessToken } = await createAuthenticatedTestUser();
```

### Transaction Isolation (Recommended)

For fastest tests, use transaction rollback:

```typescript
beforeEach(async () => {
  await beginTestTransaction();  // Start transaction
});

afterEach(async () => {
  await rollbackTestTransaction();  // Rollback - all changes undone
});
```

This is much faster than `cleanDb()` because it doesn't truncate tables.

## CI/CD with Neon

For GitHub Actions, create a Neon branch per PR:

```yaml
# .github/workflows/test.yml
name: Tests
on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - name: Create Neon Branch
        uses: neondatabase/create-branch-action@v5
        id: neon
        with:
          project_id: ${{ secrets.NEON_PROJECT_ID }}
          branch_name: test-${{ github.run_id }}
          api_key: ${{ secrets.NEON_API_KEY }}

      - name: Run Tests
        env:
          NEON_TEST_BRANCH_URL: ${{ steps.neon.outputs.connection_string }}
          TEST_DB: true
        run: |
          cd server
          npm ci
          npm test
```

## Troubleshooting

### Database Connection Failed

```
Error: connect ECONNREFUSED 127.0.0.1:5432
```

- Ensure PostgreSQL is running: `pg_ctl status` or `systemctl status postgresql`
- Check connection settings in environment variables
- Verify test database exists: `createdb aquachile_test`

### Schema Not Found

```
Error: relation "usuarios" does not exist
```

- The schema is auto-created from `schema.sql`
- Ensure the test user has CREATE privileges

### Tests Hanging

- Increase timeout: `testTimeout: 30000` in vitest.config.js
- Check for unclosed connections in tests

## Files

- `setup.ts` - Main test utilities and global setup
- `example.test.ts` - Comprehensive usage examples
- `README.md` - This file