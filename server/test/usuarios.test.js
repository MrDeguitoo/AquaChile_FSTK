import { describe, it, expect, beforeEach } from 'vitest';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { testPool, cleanDatabase } from './setup.js';
import app from '../src/index.js';
import { generateAccessToken } from '../src/middleware/auth.js';

describe('Usuarios Routes (HTTP)', () => {
  let adminToken, analistaToken, evaluadorToken;
  let adminUser;

  beforeEach(async () => {
    await cleanDatabase();
    const hash = await bcrypt.hash('123456', 10);

    // Admin
    const adminResult = await testPool.query(
      `INSERT INTO usuarios (nombre, email, password, rol) VALUES ($1, $2, $3, $4) RETURNING *`,
      ['Admin User', 'admin@test.cl', hash, 'admin']
    );
    adminUser = adminResult.rows[0];
    adminToken = generateAccessToken(adminUser);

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

    // Create additional test users
    await testPool.query(`
      INSERT INTO usuarios (nombre, email, password, rol)
      VALUES
        ('Analista 2', 'analista2@test.cl', $1, 'analista'),
        ('Evaluador 2', 'evaluador2@test.cl', $1, 'evaluador')
    `, [hash]);
  });

  describe('GET /api/usuarios', () => {
    it('should return all users for admin', async () => {
      const res = await request(app)
        .get('/api/usuarios')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body).toHaveLength(5); // admin + analista + evaluador + 2 created in beforeEach
      expect(res.body[0]).toHaveProperty('id');
      expect(res.body[0]).toHaveProperty('nombre');
      expect(res.body[0]).toHaveProperty('email');
      expect(res.body[0]).toHaveProperty('rol');
      expect(res.body[0]).toHaveProperty('created_at');
      expect(res.body[0]).not.toHaveProperty('password');
    });

    it('should return 403 for analista', async () => {
      const res = await request(app)
        .get('/api/usuarios')
        .set('Authorization', `Bearer ${analistaToken}`)
        .expect(403);
    });

    it('should return 403 for evaluador', async () => {
      const res = await request(app)
        .get('/api/usuarios')
        .set('Authorization', `Bearer ${evaluadorToken}`)
        .expect(403);
    });

    it('should return 401 without token', async () => {
      const res = await request(app)
        .get('/api/usuarios')
        .expect(401);
    });
  });

  describe('GET /api/usuarios/:id', () => {
    let targetUserId;

    beforeEach(async () => {
      const result = await testPool.query(
        `INSERT INTO usuarios (nombre, email, password, rol) VALUES ($1, $2, $3, $4) RETURNING id`,
        ['Target User', 'target@test.cl', await bcrypt.hash('123456', 10), 'analista']
      );
      targetUserId = result.rows[0].id;
    });

    it('should return user by id for admin', async () => {
      const res = await request(app)
        .get(`/api/usuarios/${targetUserId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body).toHaveProperty('id', targetUserId);
      expect(res.body).toHaveProperty('email', 'target@test.cl');
      expect(res.body).not.toHaveProperty('password');
    });

    it('should return 404 for non-existent user', async () => {
      const res = await request(app)
        .get('/api/usuarios/99999')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(404);

      expect(res.body).toHaveProperty('error', 'Usuario no encontrado');
    });

    it('should return 403 for non-admin', async () => {
      const res = await request(app)
        .get(`/api/usuarios/${targetUserId}`)
        .set('Authorization', `Bearer ${analistaToken}`)
        .expect(403);
    });
  });

  describe('POST /api/usuarios', () => {
    it('should create user as admin with bcrypt password', async () => {
      const res = await request(app)
        .post('/api/usuarios')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          nombre: 'Nuevo Usuario',
          email: 'nuevo@test.cl',
          password: 'password123',
          rol: 'analista'
        })
        .expect(201);

      expect(res.body).toHaveProperty('id');
      expect(res.body).toHaveProperty('email', 'nuevo@test.cl');
      expect(res.body).toHaveProperty('rol', 'analista');
      expect(res.body).not.toHaveProperty('password');

      // Verify password is hashed in database
      const dbResult = await testPool.query('SELECT password FROM usuarios WHERE email = $1', ['nuevo@test.cl']);
      const storedHash = dbResult.rows[0].password;
      const isValid = await bcrypt.compare('password123', storedHash);
      expect(isValid).toBe(true);

      // Verify it's not plain text
      expect(storedHash).not.toBe('password123');
      expect(storedHash).toMatch(/^\$2[aby]\$\d+\$/); // bcrypt hash format
    });

    it('should create user with different roles', async () => {
      for (const rol of ['analista', 'evaluador', 'admin']) {
        const email = `new_${rol}@test.cl`;
        const res = await request(app)
          .post('/api/usuarios')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            nombre: `Nuevo ${rol}`,
            email,
            password: 'password123',
            rol
          })
          .expect(201);

        expect(res.body.rol).toBe(rol);
      }
    });

    it('should return 403 for non-admin', async () => {
      const res = await request(app)
        .post('/api/usuarios')
        .set('Authorization', `Bearer ${analistaToken}`)
        .send({
          nombre: 'Intento',
          email: 'intento@test.cl',
          password: 'password123',
          rol: 'analista'
        })
        .expect(403);
    });

    it('should return 401 without token', async () => {
      const res = await request(app)
        .post('/api/usuarios')
        .send({
          nombre: 'Sin Token',
          email: 'sin@token.cl',
          password: 'password123',
          rol: 'analista'
        })
        .expect(401);
    });

    it('should return 400 for missing required fields', async () => {
      const res = await request(app)
        .post('/api/usuarios')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ nombre: 'Solo Nombre' })
        .expect(400);

      expect(res.body).toHaveProperty('error');
      expect(res.body.error).toContain('Campos obligatorios');
    });

    it('should return 400 for invalid email format', async () => {
      const res = await request(app)
        .post('/api/usuarios')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          nombre: 'Test',
          email: 'invalid-email',
          password: 'password123',
          rol: 'analista'
        })
        .expect(400);

      expect(res.body).toHaveProperty('error');
      expect(res.body.error).toContain('email');
    });

    it('should return 400 for invalid rol', async () => {
      const res = await request(app)
        .post('/api/usuarios')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          nombre: 'Test',
          email: 'test@test.cl',
          password: 'password123',
          rol: 'invalido'
        })
        .expect(400);

      expect(res.body).toHaveProperty('error');
      expect(res.body.error).toContain('rol');
    });

    it('should return 409 for duplicate email', async () => {
      const res = await request(app)
        .post('/api/usuarios')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          nombre: 'Duplicado',
          email: 'analista@test.cl', // Already exists from beforeEach
          password: 'password123',
          rol: 'analista'
        })
        .expect(409);

      expect(res.body).toHaveProperty('error', 'Email ya registrado');
    });
  });

  describe('PUT /api/usuarios/:id', () => {
    let targetUserId;

    beforeEach(async () => {
      const result = await testPool.query(
        `INSERT INTO usuarios (nombre, email, password, rol) VALUES ($1, $2, $3, $4) RETURNING id`,
        ['Original', 'original@test.cl', await bcrypt.hash('123456', 10), 'analista']
      );
      targetUserId = result.rows[0].id;
    });

    it('should update nombre as admin', async () => {
      const res = await request(app)
        .put(`/api/usuarios/${targetUserId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ nombre: 'Actualizado' })
        .expect(200);

      expect(res.body.nombre).toBe('Actualizado');
    });

    it('should update email as admin', async () => {
      const res = await request(app)
        .put(`/api/usuarios/${targetUserId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ email: 'nuevo@test.cl' })
        .expect(200);

      expect(res.body.email).toBe('nuevo@test.cl');
    });

    it('should update rol as admin', async () => {
      const res = await request(app)
        .put(`/api/usuarios/${targetUserId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ rol: 'evaluador' })
        .expect(200);

      expect(res.body.rol).toBe('evaluador');
    });

    it('should update multiple fields at once', async () => {
      const res = await request(app)
        .put(`/api/usuarios/${targetUserId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          nombre: 'Completo',
          email: 'completo@test.cl',
          rol: 'admin'
        })
        .expect(200);

      expect(res.body.nombre).toBe('Completo');
      expect(res.body.email).toBe('completo@test.cl');
      expect(res.body.rol).toBe('admin');
    });

    it('should return 400 for invalid rol', async () => {
      const res = await request(app)
        .put(`/api/usuarios/${targetUserId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ rol: 'invalido' })
        .expect(400);

      expect(res.body).toHaveProperty('error', 'Rol inválido');
    });

    it('should return 400 for no fields to update', async () => {
      const res = await request(app)
        .put(`/api/usuarios/${targetUserId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({})
        .expect(400);

      expect(res.body).toHaveProperty('error', 'No hay campos para actualizar');
    });

    it('should return 409 for duplicate email', async () => {
      const res = await request(app)
        .put(`/api/usuarios/${targetUserId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ email: 'analista@test.cl' }) // Already exists
        .expect(409);

      expect(res.body).toHaveProperty('error', 'Email ya registrado');
    });

    it('should return 404 for non-existent user', async () => {
      const res = await request(app)
        .put('/api/usuarios/99999')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ nombre: 'Test' })
        .expect(404);

      expect(res.body).toHaveProperty('error', 'Usuario no encontrado');
    });

    it('should return 403 for non-admin', async () => {
      const res = await request(app)
        .put(`/api/usuarios/${targetUserId}`)
        .set('Authorization', `Bearer ${analistaToken}`)
        .send({ nombre: 'Intento' })
        .expect(403);
    });
  });

  describe('DELETE /api/usuarios/:id', () => {
    let targetUserId;

    beforeEach(async () => {
      const result = await testPool.query(
        `INSERT INTO usuarios (nombre, email, password, rol) VALUES ($1, $2, $3, $4) RETURNING id`,
        ['Para Eliminar', 'eliminar@test.cl', await bcrypt.hash('123456', 10), 'analista']
      );
      targetUserId = result.rows[0].id;
    });

    it('should delete user as admin', async () => {
      const res = await request(app)
        .delete(`/api/usuarios/${targetUserId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body).toHaveProperty('message', 'Usuario eliminado');

      // Verify deleted from database
      const check = await testPool.query('SELECT * FROM usuarios WHERE id = $1', [targetUserId]);
      expect(check.rows.length).toBe(0);
    });

    it('should return 400 when trying to delete self', async () => {
      const res = await request(app)
        .delete(`/api/usuarios/${adminUser.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(400);

      expect(res.body).toHaveProperty('error', 'No puede eliminarse a sí mismo');
    });

    it('should return 404 for non-existent user', async () => {
      const res = await request(app)
        .delete('/api/usuarios/99999')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(404);

      expect(res.body).toHaveProperty('error', 'Usuario no encontrado');
    });

    it('should return 403 for non-admin', async () => {
      const res = await request(app)
        .delete(`/api/usuarios/${targetUserId}`)
        .set('Authorization', `Bearer ${analistaToken}`)
        .expect(403);
    });

    it('should return 401 without token', async () => {
      const res = await request(app)
        .delete(`/api/usuarios/${targetUserId}`)
        .expect(401);
    });
  });
});