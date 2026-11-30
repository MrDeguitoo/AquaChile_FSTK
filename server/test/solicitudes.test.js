import { describe, it, expect, beforeEach } from 'vitest';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { testPool, cleanDatabase } from './setup.js';
import app from '../src/index.js';
import { generateAccessToken } from '../src/middleware/auth.js';

describe('Solicitudes Routes (HTTP)', () => {
  let adminToken, analistaToken, evaluadorToken;
  let analistaUser;
  let candidatoId;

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
    analistaUser = analistaResult.rows[0];
    analistaToken = generateAccessToken(analistaUser);

    // Evaluador
    const evaluadorResult = await testPool.query(
      `INSERT INTO usuarios (nombre, email, password, rol) VALUES ($1, $2, $3, $4) RETURNING *`,
      ['Evaluador User', 'evaluador@test.cl', hash, 'evaluador']
    );
    evaluadorToken = generateAccessToken(evaluadorResult.rows[0]);

    // Create test candidato
    const candidatoResult = await testPool.query(`
      INSERT INTO candidatos (rut, nombre, email, cargo, familia_cargo, estado)
      VALUES ('15.420.180-5', 'Roberto Gómez', 'roberto@test.cl', 'Jefe de Centro', 'Operaciones', 'Nuevo')
      RETURNING id
    `);
    candidatoId = candidatoResult.rows[0].id;
  });

  describe('GET /api/solicitudes', () => {
    beforeEach(async () => {
      await testPool.query(`
        INSERT INTO solicitudes (candidato_id, analista_id, usuario_id, cargo_postulado, unidad, ubicacion, estado, observaciones)
        VALUES
          ($1, $2, $2, 'Jefe de Centro', 'Operaciones', 'Puerto Montt', 'En Proceso', 'Entrevista programada'),
          ($1, $2, $2, 'Supervisor', 'Calidad', 'Puerto Montt', 'Pendiente', 'En espera'),
          ($1, $2, $2, 'Operador', 'Operaciones', 'Quellón', 'Completado', 'Finalizado')
      `, [candidatoId, analistaUser.id]);
    });

    it('should return all solicitudes for analista', async () => {
      const res = await request(app)
        .get('/api/solicitudes')
        .set('Authorization', `Bearer ${analistaToken}`)
        .expect(200);

      expect(res.body).toHaveLength(3);
      expect(res.body[0]).toHaveProperty('candidato_nombre');
      expect(res.body[0]).toHaveProperty('candidato_rut');
    });

    it('should return all solicitudes for admin', async () => {
      const res = await request(app)
        .get('/api/solicitudes')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body).toHaveLength(3);
    });

    it('should return all solicitudes for evaluador', async () => {
      const res = await request(app)
        .get('/api/solicitudes')
        .set('Authorization', `Bearer ${evaluadorToken}`)
        .expect(200);

      expect(res.body).toHaveLength(3);
    });

    it('should return 401 without token', async () => {
      const res = await request(app)
        .get('/api/solicitudes')
        .expect(401);
    });
  });

  describe('POST /api/solicitudes', () => {
    const validSolicitud = {
      candidato_id: 1, // Will be replaced
      analista_id: 1,  // Will be replaced
      cargo_postulado: 'Nuevo Cargo',
      unidad: 'Nueva Unidad',
      ubicacion: 'Nueva Ubicación',
      observaciones: 'Observaciones de prueba'
    };

    it('should create solicitud as analista', async () => {
      const res = await request(app)
        .post('/api/solicitudes')
        .set('Authorization', `Bearer ${analistaToken}`)
        .send({
          ...validSolicitud,
          candidato_id: candidatoId,
          analista_id: analistaUser.id
        })
        .expect(201);

      expect(res.body).toHaveProperty('id');
      expect(res.body.candidato_id).toBe(candidatoId);
      expect(res.body.analista_id).toBe(analistaUser.id);
      expect(res.body.usuario_id).toBe(analistaUser.id); // defaults to analista_id
      expect(res.body.estado).toBe('Pendiente');
      expect(res.body.cargo_postulado).toBe('Nuevo Cargo');
    });

    it('should create solicitud as admin', async () => {
      const res = await request(app)
        .post('/api/solicitudes')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          ...validSolicitud,
          candidato_id: candidatoId,
          analista_id: analistaUser.id
        })
        .expect(201);

      expect(res.body).toHaveProperty('id');
    });

    it('should return 403 for evaluador', async () => {
      const res = await request(app)
        .post('/api/solicitudes')
        .set('Authorization', `Bearer ${evaluadorToken}`)
        .send({
          ...validSolicitud,
          candidato_id: candidatoId,
          analista_id: analistaUser.id
        })
        .expect(403);
    });

    it('should return 401 without token', async () => {
      const res = await request(app)
        .post('/api/solicitudes')
        .send({
          ...validSolicitud,
          candidato_id: candidatoId,
          analista_id: analistaUser.id
        })
        .expect(401);
    });

    it('should return 400 for missing required fields', async () => {
      const res = await request(app)
        .post('/api/solicitudes')
        .set('Authorization', `Bearer ${analistaToken}`)
        .send({ cargo_postulado: 'Solo Cargo' })
        .expect(400);

      expect(res.body).toHaveProperty('error');
      expect(res.body.error).toContain('Campos obligatorios');
    });

    it('should allow optional usuario_id', async () => {
      const res = await request(app)
        .post('/api/solicitudes')
        .set('Authorization', `Bearer ${analistaToken}`)
        .send({
          candidato_id: candidatoId,
          analista_id: analistaUser.id,
          usuario_id: analistaUser.id,
          cargo_postulado: 'Cargo con Usuario'
        })
        .expect(201);

      expect(res.body.usuario_id).toBe(analistaUser.id);
    });
  });

  describe('PUT /api/solicitudes/:id (estado management)', () => {
    let solicitudId;

    beforeEach(async () => {
      const result = await testPool.query(`
        INSERT INTO solicitudes (candidato_id, analista_id, usuario_id, cargo_postulado, estado)
        VALUES ($1, $2, $2, 'Cargo Test', 'Pendiente')
        RETURNING id
      `, [candidatoId, analistaUser.id]);
      solicitudId = result.rows[0].id;
    });

    const validEstados = ['Pendiente', 'En Proceso', 'Completado', 'Finalizada', 'Rechazado'];

    it.each(validEstados)('should update estado to %s as analista', async (estado) => {
      const res = await request(app)
        .put(`/api/solicitudes/${solicitudId}`)
        .set('Authorization', `Bearer ${analistaToken}`)
        .send({ estado })
        .expect(200);

      expect(res.body.estado).toBe(estado);
    });

    it.each(validEstados)('should update estado to %s as admin', async (estado) => {
      const res = await request(app)
        .put(`/api/solicitudes/${solicitudId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ estado })
        .expect(200);

      expect(res.body.estado).toBe(estado);
    });

    it.each(validEstados)('should update estado to %s as evaluador', async (estado) => {
      const res = await request(app)
        .put(`/api/solicitudes/${solicitudId}`)
        .set('Authorization', `Bearer ${evaluadorToken}`)
        .send({ estado })
        .expect(200);

      expect(res.body.estado).toBe(estado);
    });

    it('should return 400 for invalid estado', async () => {
      const res = await request(app)
        .put(`/api/solicitudes/${solicitudId}`)
        .set('Authorization', `Bearer ${analistaToken}`)
        .send({ estado: 'Invalido' })
        .expect(400);

      expect(res.body).toHaveProperty('error');
      expect(res.body.error).toContain('estado');
    });

    it('should return 400 for missing estado', async () => {
      const res = await request(app)
        .put(`/api/solicitudes/${solicitudId}`)
        .set('Authorization', `Bearer ${analistaToken}`)
        .send({})
        .expect(400);

      expect(res.body).toHaveProperty('error');
      expect(res.body.error).toContain('estado');
    });

    it('should return 404 for non-existent solicitud', async () => {
      const res = await request(app)
        .put('/api/solicitudes/99999')
        .set('Authorization', `Bearer ${analistaToken}`)
        .send({ estado: 'En Proceso' })
        .expect(404);

      expect(res.body).toHaveProperty('error', 'Solicitud no encontrada');
    });

    it('should return 401 without token', async () => {
      const res = await request(app)
        .put(`/api/solicitudes/${solicitudId}`)
        .send({ estado: 'En Proceso' })
        .expect(401);
    });

    it('should track estado transitions correctly', async () => {
      // Pendiente -> En Proceso
      let res = await request(app)
        .put(`/api/solicitudes/${solicitudId}`)
        .set('Authorization', `Bearer ${analistaToken}`)
        .send({ estado: 'En Proceso' })
        .expect(200);
      expect(res.body.estado).toBe('En Proceso');

      // En Proceso -> Completado
      res = await request(app)
        .put(`/api/solicitudes/${solicitudId}`)
        .set('Authorization', `Bearer ${analistaToken}`)
        .send({ estado: 'Completado' })
        .expect(200);
      expect(res.body.estado).toBe('Completado');

      // Completado -> Finalizada
      res = await request(app)
        .put(`/api/solicitudes/${solicitudId}`)
        .set('Authorization', `Bearer ${analistaToken}`)
        .send({ estado: 'Finalizada' })
        .expect(200);
      expect(res.body.estado).toBe('Finalizada');
    });
  });
});