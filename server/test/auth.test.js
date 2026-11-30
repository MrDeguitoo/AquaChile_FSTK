import { describe, it, expect, beforeEach, vi } from 'vitest';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { testPool, cleanDatabase } from './setup.js';
import app from '../src/index.js';

import {
  generateAccessToken,
  generateRefreshToken,
  verifyToken,
  JWT_SECRET
} from '../src/middleware/auth.js';

describe('Auth Middleware', () => {
  const testUser = { id: 1, email: 'test@aquachile.cl', rol: 'analista' };

  describe('generateAccessToken', () => {
    it('should generate a valid JWT', () => {
      const token = generateAccessToken(testUser);
      expect(token).toBeDefined();
      expect(typeof token).toBe('string');
      expect(token.split('.').length).toBe(3);
    });

    it('should include user payload', () => {
      const token = generateAccessToken(testUser);
      const decoded = verifyToken(token);
      expect(decoded).toEqual(expect.objectContaining({
        id: testUser.id,
        email: testUser.email,
        rol: testUser.rol
      }));
    });
  });

  describe('generateRefreshToken', () => {
    it('should generate a refresh token with type', () => {
      const token = generateRefreshToken(testUser);
      const decoded = verifyToken(token);
      expect(decoded).toEqual(expect.objectContaining({
        id: testUser.id,
        type: 'refresh'
      }));
    });
  });

  describe('verifyToken', () => {
    it('should return null for invalid token', () => {
      const result = verifyToken('invalid.token.here');
      expect(result).toBeNull();
    });

    it('should return null for expired token', () => {
      const expiredToken = jwt.sign(
        { id: 1, exp: Math.floor(Date.now() / 1000) - 3600 },
        JWT_SECRET
      );
      const result = verifyToken(expiredToken);
      expect(result).toBeNull();
    });
  });
});

describe('Password Hashing', () => {
  it('should hash and verify password', async () => {
    const password = 'miPassword123';
    const hash = await bcrypt.hash(password, 10);

    const valid = await bcrypt.compare(password, hash);
    expect(valid).toBe(true);

    const invalid = await bcrypt.compare('wrongPassword', hash);
    expect(invalid).toBe(false);
  });

  it('should produce different hashes for same password', async () => {
    const password = 'samePassword';
    const hash1 = await bcrypt.hash(password, 10);
    const hash2 = await bcrypt.hash(password, 10);
    expect(hash1).not.toBe(hash2);
  });
});

describe('Database: Usuarios', () => {
  beforeEach(async () => {
    await cleanDatabase();
    const hash = await bcrypt.hash('123456', 10);
    await testPool.query(
      `INSERT INTO usuarios (nombre, email, password, rol) VALUES ($1, $2, $3, $4)`,
      ['Test User', 'test@aquachile.cl', hash, 'analista']
    );
  });

  it('should find user by email', async () => {
    const result = await testPool.query(
      'SELECT * FROM usuarios WHERE email = $1',
      ['test@aquachile.cl']
    );
    expect(result.rows.length).toBe(1);
    expect(result.rows[0].email).toBe('test@aquachile.cl');
    expect(result.rows[0].rol).toBe('analista');
  });

  it('should verify password with bcrypt', async () => {
    const result = await testPool.query(
      'SELECT password FROM usuarios WHERE email = $1',
      ['test@aquachile.cl']
    );
    const valid = await bcrypt.compare('123456', result.rows[0].password);
    expect(valid).toBe(true);
  });
});

describe('Database: Ofertas', () => {
  beforeEach(async () => {
    await testPool.query(`
      INSERT INTO ofertas (cargo, categoria, ubicacion, modalidad, cupos, descripcion, funciones, requisitos, beneficios, sueldo_rango, publicada)
      VALUES ('Test Cargo', 'Test Categoria', 'Test Ubicacion', 'presencial', 1, 'Desc', 'Func', 'Req', 'Ben', '$1000', true)
    `);
  });

  it('should create and retrieve oferta', async () => {
    const result = await testPool.query('SELECT * FROM ofertas WHERE publicada = true');
    expect(result.rows.length).toBe(1);
    expect(result.rows[0].cargo).toBe('Test Cargo');
    expect(result.rows[0].modalidad).toBe('presencial');
  });
});

describe('Database: Postulaciones', () => {
  beforeEach(async () => {
    const ofertaResult = await testPool.query(`
      INSERT INTO ofertas (cargo, categoria, ubicacion, modalidad, cupos, descripcion, funciones, requisitos, beneficios, sueldo_rango, publicada)
      VALUES ('Test', 'Cat', 'Ubi', 'presencial', 1, 'D', 'F', 'R', 'B', '$1', true)
      RETURNING id
    `);
    const ofertaId = ofertaResult.rows[0].id;

    await testPool.query(`
      INSERT INTO postulaciones (oferta_id, rut, nombre, email, telefono, estado)
      VALUES ($1, '20.111.222-3', 'Pedro', 'pedro@test.cl', '+56912345678', 'Recibida')
    `, [ofertaId]);
  });

  it('should enforce unique constraint on oferta_id + rut', async () => {
    const ofertaResult = await testPool.query('SELECT id FROM ofertas LIMIT 1');
    const ofertaId = ofertaResult.rows[0].id;

    await testPool.query(`
      INSERT INTO postulaciones (oferta_id, rut, nombre, email, telefono)
      VALUES ($1, '20.111.222-3', 'Pedro', 'pedro@test.cl', '+56912345678')
    `, [ofertaId]);

    await expect(testPool.query(`
      INSERT INTO postulaciones (oferta_id, rut, nombre, email, telefono)
      VALUES ($1, '20.111.222-3', 'Pedro', 'pedro@test.cl', '+56912345678')
    `, [ofertaId])).rejects.toThrow();
  });
});

describe('Auth Routes (HTTP)', () => {
  let adminToken, analistaToken, evaluadorToken;

  beforeEach(async () => {
    await cleanDatabase();
    // Create test users
    const hash = await bcrypt.hash('123456', 10);

    // Admin
    const adminResult = await testPool.query(
      `INSERT INTO usuarios (nombre, email, password, rol) VALUES ($1, $2, $3, $4) RETURNING *`,
      ['Admin User', 'admin@test.cl', hash, 'admin']
    );
    adminToken = generateAccessToken(adminResult.rows[0]);

    // Analista
    const analistaResult = await testPool.query(
      `INSERT INTO usuarios (nombre, email, password, rol) VALUES ($1, $2, $3, $4) RETURNING *`,
      ['Analista User', 'analista@test.cl', hash, 'analista']
    );
    analistaToken = generateAccessToken(analistaResult.rows[0]);

    // Evaluador
    const evaluadorResult = await testPool.query(
      `INSERT INTO usuarios (nombre, email, password, rol) VALUES ($1, $2, $3, $4) RETURNING *`,
      ['Evaluador User', 'evaluador@test.cl', hash, 'evaluador']
    );
    evaluadorToken = generateAccessToken(evaluadorResult.rows[0]);
  });

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      const hash = await bcrypt.hash('123456', 10);
      await testPool.query(
        `INSERT INTO usuarios (nombre, email, password, rol) VALUES ($1, $2, $3, $4)`,
        ['Login Test', 'login@test.cl', hash, 'analista']
      );
    });

    it('should login successfully with valid credentials', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'login@test.cl', password: '123456' })
        .expect(200);

      expect(res.body).toHaveProperty('token');
      expect(res.body).toHaveProperty('refreshToken');
      expect(res.body.user).toHaveProperty('email', 'login@test.cl');
      expect(res.body.user).toHaveProperty('rol', 'analista');
    });

    it('should return 401 for invalid email', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'wrong@test.cl', password: '123456' })
        .expect(401);

      expect(res.body).toHaveProperty('error', 'Credenciales inválidas');
    });

    it('should return 401 for invalid password', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'login@test.cl', password: 'wrongpassword' })
        .expect(401);

      expect(res.body).toHaveProperty('error', 'Credenciales inválidas');
    });

    it('should return 400 for missing email', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ password: '123456' })
        .expect(400);

      expect(res.body).toHaveProperty('error');
      expect(res.body.error).toContain('email');
    });

    it('should return 400 for missing password', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'login@test.cl' })
        .expect(400);

      expect(res.body).toHaveProperty('error');
      expect(res.body.error).toContain('password');
    });

    it('should return 400 for invalid email format', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'invalid-email', password: '123456' })
        .expect(400);

      expect(res.body).toHaveProperty('error');
      expect(res.body.error).toContain('email');
    });
  });

  describe('POST /api/auth/register', () => {
    it('should register new user as admin', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          nombre: 'New User',
          email: 'newuser@test.cl',
          password: 'password123',
          rol: 'analista'
        })
        .expect(201);

      expect(res.body).toHaveProperty('id');
      expect(res.body).toHaveProperty('email', 'newuser@test.cl');
      expect(res.body).toHaveProperty('rol', 'analista');
      expect(res.body).not.toHaveProperty('password');
    });

    it('should return 403 when non-admin tries to register', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .set('Authorization', `Bearer ${analistaToken}`)
        .send({
          nombre: 'New User',
          email: 'newuser2@test.cl',
          password: 'password123',
          rol: 'analista'
        })
        .expect(403);

      expect(res.body).toHaveProperty('error');
      expect(res.body.error).toContain('permisos');
    });

    it('should return 400 for invalid rol', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          nombre: 'New User',
          email: 'newuser3@test.cl',
          password: 'password123',
          rol: 'invalid_rol'
        })
        .expect(400);

      expect(res.body).toHaveProperty('error', 'Rol inválido');
    });

    it('should return 409 for duplicate email', async () => {
      const hash = await bcrypt.hash('123456', 10);
      await testPool.query(
        `INSERT INTO usuarios (nombre, email, password, rol) VALUES ($1, $2, $3, $4)`,
        ['Existing User', 'duplicate@test.cl', hash, 'analista']
      );

      const res = await request(app)
        .post('/api/auth/register')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          nombre: 'New User',
          email: 'duplicate@test.cl',
          password: 'password123',
          rol: 'analista'
        })
        .expect(409);

      expect(res.body).toHaveProperty('error', 'Email ya registrado');
    });

    it('should return 401 without token', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          nombre: 'New User',
          email: 'newuser4@test.cl',
          password: 'password123',
          rol: 'analista'
        })
        .expect(401);
    });
  });

  describe('POST /api/auth/refresh', () => {
    it('should refresh access token with valid refresh token', async () => {
      const hash = await bcrypt.hash('123456', 10);
      const userResult = await testPool.query(
        `INSERT INTO usuarios (nombre, email, password, rol) VALUES ($1, $2, $3, $4) RETURNING *`,
        ['Refresh Test', 'refresh@test.cl', hash, 'analista']
      );
      const user = userResult.rows[0];
      const refreshToken = generateRefreshToken(user);

      const res = await request(app)
        .post('/api/auth/refresh')
        .send({ refreshToken })
        .expect(200);

      expect(res.body).toHaveProperty('token');
      expect(res.body).toHaveProperty('refreshToken');
    });

    it('should return 401 for invalid refresh token', async () => {
      const res = await request(app)
        .post('/api/auth/refresh')
        .send({ refreshToken: 'invalid.token.here' })
        .expect(401);

      expect(res.body).toHaveProperty('error', 'Refresh token inválido');
    });

    it('should return 401 for access token used as refresh token', async () => {
      const hash = await bcrypt.hash('123456', 10);
      const userResult = await testPool.query(
        `INSERT INTO usuarios (nombre, email, password, rol) VALUES ($1, $2, $3, $4) RETURNING *`,
        ['Refresh Test 2', 'refresh2@test.cl', hash, 'analista']
      );
      const user = userResult.rows[0];
      const accessToken = generateAccessToken(user);

      const res = await request(app)
        .post('/api/auth/refresh')
        .send({ refreshToken: accessToken })
        .expect(401);

      expect(res.body).toHaveProperty('error', 'Refresh token inválido');
    });

    it('should return 400 for missing refreshToken', async () => {
      const res = await request(app)
        .post('/api/auth/refresh')
        .send({})
        .expect(400);

      expect(res.body).toHaveProperty('error');
      expect(res.body.error).toContain('refreshToken');
    });
  });

  describe('GET /api/auth/me', () => {
    it('should return current user with valid token', async () => {
      const hash = await bcrypt.hash('123456', 10);
      const userResult = await testPool.query(
        `INSERT INTO usuarios (nombre, email, password, rol) VALUES ($1, $2, $3, $4) RETURNING *`,
        ['Me Test', 'me@test.cl', hash, 'analista']
      );
      const token = generateAccessToken(userResult.rows[0]);

      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(res.body).toHaveProperty('id');
      expect(res.body).toHaveProperty('email', 'me@test.cl');
      expect(res.body).toHaveProperty('rol', 'analista');
    });

    it('should return 401 without token', async () => {
      const res = await request(app)
        .get('/api/auth/me')
        .expect(401);

      expect(res.body).toHaveProperty('error', 'Token de acceso requerido');
    });

    it('should return 401 for invalid token', async () => {
      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer invalid.token.here')
        .expect(401);

      expect(res.body).toHaveProperty('error', 'Token inválido o expirado');
    });

    it('should return 401 for expired token', async () => {
      const expiredToken = jwt.sign(
        { id: 1, exp: Math.floor(Date.now() / 1000) - 3600 },
        JWT_SECRET
      );

      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${expiredToken}`)
        .expect(401);

      expect(res.body).toHaveProperty('error', 'Token inválido o expirado');
    });
  });

  describe('POST /api/auth/logout', () => {
    it('should logout successfully with valid token', async () => {
      const hash = await bcrypt.hash('123456', 10);
      const userResult = await testPool.query(
        `INSERT INTO usuarios (nombre, email, password, rol) VALUES ($1, $2, $3, $4) RETURNING *`,
        ['Logout Test', 'logout@test.cl', hash, 'analista']
      );
      const token = generateAccessToken(userResult.rows[0]);

      const res = await request(app)
        .post('/api/auth/logout')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(res.body).toHaveProperty('message', 'Sesión cerrada correctamente');
    });

    it('should return 401 without token', async () => {
      const res = await request(app)
        .post('/api/auth/logout')
        .expect(401);
    });
  });
});