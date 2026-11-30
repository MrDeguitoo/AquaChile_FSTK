import { describe, it, expect, beforeEach } from 'vitest';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { testPool, cleanDatabase } from './setup.js';
import app from '../src/index.js';
import { generateAccessToken } from '../src/middleware/auth.js';

describe('Candidatos Routes (HTTP)', () => {
  let adminToken, analistaToken, evaluadorToken;

  beforeEach(async () => {
    await cleanDatabase();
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

  describe('GET /api/candidatos', () => {
    beforeEach(async () => {
      await testPool.query(`
        INSERT INTO candidatos (rut, nombre, email, cargo, familia_cargo, estado)
        VALUES
          ('15.420.180-5', 'Roberto Gómez', 'roberto@test.cl', 'Jefe de Centro', 'Operaciones', 'Nuevo'),
          ('18.230.450-K', 'Camila Silva', 'camila@test.cl', 'Supervisora', 'Calidad', 'En Proceso'),
          ('12.345.678-9', 'Juan Pérez', 'juan@test.cl', 'Operador', 'Operaciones', 'Nuevo')
      `);
    });

    it('should return all candidatos for analista', async () => {
      const res = await request(app)
        .get('/api/candidatos')
        .set('Authorization', `Bearer ${analistaToken}`)
        .expect(200);

      expect(res.body).toHaveLength(3);
    });

    it('should return all candidatos for admin', async () => {
      const res = await request(app)
        .get('/api/candidatos')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body).toHaveLength(3);
    });

    it('should return 401 without token', async () => {
      const res = await request(app)
        .get('/api/candidatos')
        .expect(401);
    });

    it('should return 403 for evaluador', async () => {
      const res = await request(app)
        .get('/api/candidatos')
        .set('Authorization', `Bearer ${evaluadorToken}`)
        .expect(403);
    });
  });

  describe('POST /api/candidatos', () => {
    const validCandidato = {
      rut: '20.111.222-3',
      nombre: 'Nuevo Candidato',
      email: 'nuevo@test.cl',
      cargo: 'Analista',
      familia_cargo: 'Administración'
    };

    it('should create candidato as analista', async () => {
      const res = await request(app)
        .post('/api/candidatos')
        .set('Authorization', `Bearer ${analistaToken}`)
        .field('rut', validCandidato.rut)
        .field('nombre', validCandidato.nombre)
        .field('email', validCandidato.email)
        .field('cargo', validCandidato.cargo)
        .field('familia_cargo', validCandidato.familia_cargo)
        .expect(201);

      expect(res.body).toHaveProperty('id');
      expect(res.body.rut).toBe(validCandidato.rut);
      expect(res.body.nombre).toBe(validCandidato.nombre);
      expect(res.body.estado).toBe('Nuevo');
    });

    it('should create candidato as admin', async () => {
      const res = await request(app)
        .post('/api/candidatos')
        .set('Authorization', `Bearer ${adminToken}`)
        .field('rut', '21.222.333-4')
        .field('nombre', 'Admin Candidato')
        .field('email', 'admin@candidato.cl')
        .field('cargo', 'Cargo')
        .field('familia_cargo', 'Familia')
        .expect(201);

      expect(res.body).toHaveProperty('id');
    });

    it('should return 403 for evaluador', async () => {
      const res = await request(app)
        .post('/api/candidatos')
        .set('Authorization', `Bearer ${evaluadorToken}`)
        .field('rut', '22.333.444-5')
        .field('nombre', 'Evaluador Candidato')
        .field('email', 'eval@candidato.cl')
        .field('cargo', 'Cargo')
        .field('familia_cargo', 'Familia')
        .expect(403);
    });

    it('should return 401 without token', async () => {
      const res = await request(app)
        .post('/api/candidatos')
        .field('rut', '23.444.555-6')
        .field('nombre', 'Sin Token')
        .field('email', 'sin@token.cl')
        .field('cargo', 'Cargo')
        .field('familia_cargo', 'Familia')
        .expect(401);
    });

    it('should return 400 for missing required fields', async () => {
      const res = await request(app)
        .post('/api/candidatos')
        .set('Authorization', `Bearer ${analistaToken}`)
        .field('rut', '20.111.222-3')
        .field('nombre', 'Solo Nombre')
        .expect(400);

      expect(res.body).toHaveProperty('error');
      expect(res.body.error).toContain('Campos obligatorios');
    });

    it('should return 400 for invalid email format', async () => {
      const res = await request(app)
        .post('/api/candidatos')
        .set('Authorization', `Bearer ${analistaToken}`)
        .field('rut', '20.111.222-3')
        .field('nombre', 'Test')
        .field('email', 'invalid-email')
        .field('cargo', 'Cargo')
        .field('familia_cargo', 'Familia')
        .expect(400);

      expect(res.body).toHaveProperty('error');
      expect(res.body.error).toContain('email');
    });

    it('should return 400 for invalid RUT format', async () => {
      const res = await request(app)
        .post('/api/candidatos')
        .set('Authorization', `Bearer ${analistaToken}`)
        .field('rut', '12345')
        .field('nombre', 'Test')
        .field('email', 'test@test.cl')
        .field('cargo', 'Cargo')
        .field('familia_cargo', 'Familia')
        .expect(400);

      expect(res.body).toHaveProperty('error');
      expect(res.body.error).toContain('RUT');
    });

    it('should return 409 for duplicate RUT', async () => {
      await testPool.query(`
        INSERT INTO candidatos (rut, nombre, email, cargo, familia_cargo)
        VALUES ('20.111.222-3', 'Existente', 'existente@test.cl', 'Cargo', 'Familia')
      `);

      const res = await request(app)
        .post('/api/candidatos')
        .set('Authorization', `Bearer ${analistaToken}`)
        .field('rut', '20.111.222-3')
        .field('nombre', 'Nuevo')
        .field('email', 'nuevo@test.cl')
        .field('cargo', 'Cargo')
        .field('familia_cargo', 'Familia')
        .expect(409);

      expect(res.body).toHaveProperty('error');
      expect(res.body.error).toContain('RUT');
    });

    it('should return 409 for duplicate email', async () => {
      await testPool.query(`
        INSERT INTO candidatos (rut, nombre, email, cargo, familia_cargo)
        VALUES ('20.111.222-3', 'Existente', 'duplicado@test.cl', 'Cargo', 'Familia')
      `);

      const res = await request(app)
        .post('/api/candidatos')
        .set('Authorization', `Bearer ${analistaToken}`)
        .field('rut', '21.222.333-4')
        .field('nombre', 'Nuevo')
        .field('email', 'duplicado@test.cl')
        .field('cargo', 'Cargo')
        .field('familia_cargo', 'Familia')
        .expect(409);

      expect(res.body).toHaveProperty('error');
      expect(res.body.error).toContain('email');
    });

    it('should handle CV upload', async () => {
      const res = await request(app)
        .post('/api/candidatos')
        .set('Authorization', `Bearer ${analistaToken}`)
        .field('rut', '25.555.666-7')
        .field('nombre', 'CV Candidato')
        .field('email', 'cv@candidato.cl')
        .field('cargo', 'Cargo')
        .field('familia_cargo', 'Familia')
        .attach('cv', Buffer.from('fake pdf content'), 'cv.pdf')
        .expect(201);

      expect(res.body).toHaveProperty('cv_url');
      expect(res.body.cv_url).toContain('uploads');
    });

    it('should return 400 for invalid file type on CV', async () => {
      const res = await request(app)
        .post('/api/candidatos')
        .set('Authorization', `Bearer ${analistaToken}`)
        .field('rut', '25.555.666-7')
        .field('nombre', 'CV Candidato')
        .field('email', 'cv@candidato.cl')
        .field('cargo', 'Cargo')
        .field('familia_cargo', 'Familia')
        .attach('cv', Buffer.from('fake exe content'), 'cv.exe')
        .expect(400);

      expect(res.body).toHaveProperty('error');
      expect(res.body.error).toContain('Formato no permitido');
    });
  });

  describe('PUT /api/candidatos/:id', () => {
    let candidatoId;

    beforeEach(async () => {
      const result = await testPool.query(`
        INSERT INTO candidatos (rut, nombre, email, cargo, familia_cargo, estado)
        VALUES ('20.111.222-3', 'Original', 'original@test.cl', 'Cargo Original', 'Familia Original', 'Nuevo')
        RETURNING id
      `);
      candidatoId = result.rows[0].id;
    });

    it('should update candidato as analista', async () => {
      const res = await request(app)
        .put(`/api/candidatos/${candidatoId}`)
        .set('Authorization', `Bearer ${analistaToken}`)
        .send({
          nombre: 'Actualizado',
          email: 'actualizado@test.cl',
          cargo: 'Nuevo Cargo',
          familia_cargo: 'Nueva Familia',
          estado: 'En Proceso'
        })
        .expect(200);

      expect(res.body.nombre).toBe('Actualizado');
      expect(res.body.email).toBe('actualizado@test.cl');
      expect(res.body.cargo).toBe('Nuevo Cargo');
      expect(res.body.familia_cargo).toBe('Nueva Familia');
      expect(res.body.estado).toBe('En Proceso');
    });

    it('should update candidato as admin', async () => {
      const res = await request(app)
        .put(`/api/candidatos/${candidatoId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ nombre: 'Admin Actualizado' })
        .expect(200);

      expect(res.body.nombre).toBe('Admin Actualizado');
    });

    it('should return 403 for evaluador', async () => {
      const res = await request(app)
        .put(`/api/candidatos/${candidatoId}`)
        .set('Authorization', `Bearer ${evaluadorToken}`)
        .send({ nombre: 'Intento' })
        .expect(403);
    });

    it('should return 404 for non-existent candidato', async () => {
      const res = await request(app)
        .put('/api/candidatos/99999')
        .set('Authorization', `Bearer ${analistaToken}`)
        .send({ nombre: 'Test' })
        .expect(404);

      expect(res.body).toHaveProperty('error', 'Candidato no encontrado');
    });

    it('should return 400 for invalid estado enum', async () => {
      const res = await request(app)
        .put(`/api/candidatos/${candidatoId}`)
        .set('Authorization', `Bearer ${analistaToken}`)
        .send({ estado: 'Estado Invalido' })
        .expect(400);

      expect(res.body).toHaveProperty('error');
      expect(res.body.error).toContain('Estado');
    });
  });

  describe('DELETE /api/candidatos/:id', () => {
    let candidatoId;

    beforeEach(async () => {
      const result = await testPool.query(`
        INSERT INTO candidatos (rut, nombre, email, cargo, familia_cargo, estado)
        VALUES ('20.111.222-3', 'Para Eliminar', 'eliminar@test.cl', 'Cargo', 'Familia', 'Nuevo')
        RETURNING id
      `);
      candidatoId = result.rows[0].id;
    });

    it('should soft delete candidato as admin', async () => {
      const res = await request(app)
        .delete(`/api/candidatos/${candidatoId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body).toHaveProperty('message', 'Candidato eliminado (soft delete)');

      // Verify soft delete (estado changed to 'Eliminado')
      const check = await testPool.query('SELECT estado FROM candidatos WHERE id = $1', [candidatoId]);
      expect(check.rows[0].estado).toBe('Eliminado');
    });

    it('should return 403 for analista', async () => {
      const res = await request(app)
        .delete(`/api/candidatos/${candidatoId}`)
        .set('Authorization', `Bearer ${analistaToken}`)
        .expect(403);
    });

    it('should return 403 for evaluador', async () => {
      const res = await request(app)
        .delete(`/api/candidatos/${candidatoId}`)
        .set('Authorization', `Bearer ${evaluadorToken}`)
        .expect(403);
    });

    it('should return 404 for non-existent candidato', async () => {
      const res = await request(app)
        .delete('/api/candidatos/99999')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(404);

      expect(res.body).toHaveProperty('error', 'Candidato no encontrado');
    });
  });
});