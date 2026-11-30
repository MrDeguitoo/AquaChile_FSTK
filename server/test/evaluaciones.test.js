import { describe, it, expect, beforeEach } from 'vitest';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { testPool, cleanDatabase } from './setup.js';
import app from '../src/index.js';
import { generateAccessToken } from '../src/middleware/auth.js';

describe('Evaluaciones Routes (HTTP)', () => {
  let adminToken, analistaToken, evaluadorToken, evaluador2Token;
  let adminUser, analistaUser, evaluadorUser, evaluador2User;
  let candidatoId, solicitudId;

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
    analistaUser = analistaResult.rows[0];
    analistaToken = generateAccessToken(analistaUser);

    // Evaluador 1
    const evaluadorResult = await testPool.query(
      `INSERT INTO usuarios (nombre, email, password, rol) VALUES ($1, $2, $3, $4) RETURNING *`,
      ['Evaluador 1', 'evaluador1@test.cl', hash, 'evaluador']
    );
    evaluadorUser = evaluadorResult.rows[0];
    evaluadorToken = generateAccessToken(evaluadorUser);

    // Evaluador 2
    const evaluador2Result = await testPool.query(
      `INSERT INTO usuarios (nombre, email, password, rol) VALUES ($1, $2, $3, $4) RETURNING *`,
      ['Evaluador 2', 'evaluador2@test.cl', hash, 'evaluador']
    );
    evaluador2User = evaluador2Result.rows[0];
    evaluador2Token = generateAccessToken(evaluador2User);

    // Create candidato
    const candidatoResult = await testPool.query(`
      INSERT INTO candidatos (rut, nombre, email, cargo, familia_cargo, estado)
      VALUES ('15.420.180-5', 'Roberto Gómez', 'roberto@test.cl', 'Jefe de Centro', 'Operaciones', 'Nuevo')
      RETURNING id
    `);
    candidatoId = candidatoResult.rows[0].id;

    // Create solicitud
    const solicitudResult = await testPool.query(`
      INSERT INTO solicitudes (candidato_id, analista_id, usuario_id, cargo_postulado, estado)
      VALUES ($1, $2, $2, 'Jefe de Centro', 'En Proceso')
      RETURNING id
    `, [candidatoId, analistaUser.id]);
    solicitudId = solicitudResult.rows[0].id;
  });

  describe('GET /api/evaluaciones', () => {
    beforeEach(async () => {
      await testPool.query(`
        INSERT INTO evaluaciones (solicitud_id, evaluador_id, resultado, informe_url, observaciones)
        VALUES
          ($1, $2, 'Recomendado', 'https://drive.google.com/informe1.pdf', 'Buen candidato'),
          ($1, $3, 'No Recomendado', null, 'No cumple requisitos')
      `, [solicitudId, evaluadorUser.id, evaluador2User.id]);
    });

    it('should return all evaluaciones for evaluador', async () => {
      const res = await request(app)
        .get('/api/evaluaciones')
        .set('Authorization', `Bearer ${evaluadorToken}`)
        .expect(200);

      expect(res.body).toHaveLength(2);
      expect(res.body[0]).toHaveProperty('candidato_nombre');
      expect(res.body[0]).toHaveProperty('candidato_rut');
      expect(res.body[0]).toHaveProperty('evaluador_nombre');
    });

    it('should return all evaluaciones for admin', async () => {
      const res = await request(app)
        .get('/api/evaluaciones')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body).toHaveLength(2);
    });

    it('should return all evaluaciones for analista', async () => {
      const res = await request(app)
        .get('/api/evaluaciones')
        .set('Authorization', `Bearer ${analistaToken}`)
        .expect(200);

      expect(res.body).toHaveLength(2);
    });

    it('should return 401 without token', async () => {
      const res = await request(app)
        .get('/api/evaluaciones')
        .expect(401);
    });
  });

  describe('POST /api/evaluaciones', () => {
    const validEvaluacion = {
      solicitud_id: 1, // Will be replaced
      resultado: 'Recomendado',
      informe_url: 'https://drive.google.com/informe.pdf',
      observaciones: 'Observaciones de la evaluación'
    };

    it('should create evaluacion as evaluador', async () => {
      const res = await request(app)
        .post('/api/evaluaciones')
        .set('Authorization', `Bearer ${evaluadorToken}`)
        .send({ ...validEvaluacion, solicitud_id: solicitudId })
        .expect(201);

      expect(res.body).toHaveProperty('id');
      expect(res.body.solicitud_id).toBe(solicitudId);
      expect(res.body.evaluador_id).toBe(evaluadorUser.id);
      expect(res.body.resultado).toBe('Recomendado');
      expect(res.body.fecha_evaluacion).toBeDefined();

      // Verify solicitud estado updated to Finalizada
      const solCheck = await testPool.query('SELECT estado FROM solicitudes WHERE id = $1', [solicitudId]);
      expect(solCheck.rows[0].estado).toBe('Finalizada');
    });

    it('should create evaluacion as admin', async () => {
      const res = await request(app)
        .post('/api/evaluaciones')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...validEvaluacion, solicitud_id: solicitudId })
        .expect(201);

      expect(res.body).toHaveProperty('id');
    });

    it('should return 403 for analista', async () => {
      const res = await request(app)
        .post('/api/evaluaciones')
        .set('Authorization', `Bearer ${analistaToken}`)
        .send({ ...validEvaluacion, solicitud_id: solicitudId })
        .expect(403);
    });

    it('should return 401 without token', async () => {
      const res = await request(app)
        .post('/api/evaluaciones')
        .send({ ...validEvaluacion, solicitud_id: solicitudId })
        .expect(401);
    });

    it('should return 400 for missing required fields', async () => {
      const res = await request(app)
        .post('/api/evaluaciones')
        .set('Authorization', `Bearer ${evaluadorToken}`)
        .send({ solicitud_id: solicitudId })
        .expect(400);

      expect(res.body).toHaveProperty('error');
      expect(res.body.error).toContain('Campos obligatorios');
    });

    it('should return 400 for invalid resultado enum', async () => {
      const res = await request(app)
        .post('/api/evaluaciones')
        .set('Authorization', `Bearer ${evaluadorToken}`)
        .send({ ...validEvaluacion, solicitud_id: solicitudId, resultado: 'Invalido' })
        .expect(400);

      expect(res.body).toHaveProperty('error');
      expect(res.body.error).toContain('resultado');
    });

    it('should return 404 for non-existent solicitud', async () => {
      const res = await request(app)
        .post('/api/evaluaciones')
        .set('Authorization', `Bearer ${evaluadorToken}`)
        .send({ ...validEvaluacion, solicitud_id: 99999 })
        .expect(404);

      expect(res.body).toHaveProperty('error', 'Solicitud no encontrada');
    });

    it('should return 409 if evaluacion already exists for solicitud', async () => {
      // Create first evaluacion
      await request(app)
        .post('/api/evaluaciones')
        .set('Authorization', `Bearer ${evaluadorToken}`)
        .send({ ...validEvaluacion, solicitud_id: solicitudId })
        .expect(201);

      // Try to create second evaluacion for same solicitud
      const res = await request(app)
        .post('/api/evaluaciones')
        .set('Authorization', `Bearer ${evaluadorToken}`)
        .send({ ...validEvaluacion, solicitud_id: solicitudId, resultado: 'No Recomendado' })
        .expect(409);

      expect(res.body).toHaveProperty('error', 'Ya existe evaluación para esta solicitud');
    });

    it('should accept all valid resultado values', async () => {
      const resultados = ['Recomendado', 'Recomendado con Observaciones', 'No Recomendado'];

      for (const resultado of resultados) {
        // Create new solicitud for each test
        const newSolResult = await testPool.query(`
          INSERT INTO solicitudes (candidato_id, analista_id, usuario_id, cargo_postulado, estado)
          VALUES ($1, $2, $2, 'Cargo Test', 'En Proceso')
          RETURNING id
        `, [candidatoId, analistaUser.id]);
        const newSolicitudId = newSolResult.rows[0].id;

        const res = await request(app)
          .post('/api/evaluaciones')
          .set('Authorization', `Bearer ${evaluadorToken}`)
          .send({ ...validEvaluacion, solicitud_id: newSolicitudId, resultado })
          .expect(201);

        expect(res.body.resultado).toBe(resultado);
      }
    });
  });

  describe('PUT /api/evaluaciones/:id', () => {
    let evaluacionId;

    beforeEach(async () => {
      const result = await testPool.query(`
        INSERT INTO evaluaciones (solicitud_id, evaluador_id, resultado, observaciones)
        VALUES ($1, $2, 'Recomendado', 'Original')
        RETURNING id
      `, [solicitudId, evaluadorUser.id]);
      evaluacionId = result.rows[0].id;
    });

    it('should update evaluacion by its creator (evaluador)', async () => {
      const res = await request(app)
        .put(`/api/evaluaciones/${evaluacionId}`)
        .set('Authorization', `Bearer ${evaluadorToken}`)
        .send({
          resultado: 'Recomendado con Observaciones',
          observaciones: 'Actualizado por evaluador'
        })
        .expect(200);

      expect(res.body.resultado).toBe('Recomendado con Observaciones');
      expect(res.body.observaciones).toBe('Actualizado por evaluador');
    });

    it('should update evaluacion as admin', async () => {
      const res = await request(app)
        .put(`/api/evaluaciones/${evaluacionId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          resultado: 'No Recomendado',
          informe_url: 'https://drive.google.com/new.pdf'
        })
        .expect(200);

      expect(res.body.resultado).toBe('No Recomendado');
      expect(res.body.informe_url).toBe('https://drive.google.com/new.pdf');
    });

    it('should return 403 when different evaluador tries to update', async () => {
      const res = await request(app)
        .put(`/api/evaluaciones/${evaluacionId}`)
        .set('Authorization', `Bearer ${evaluador2Token}`)
        .send({ resultado: 'No Recomendado' })
        .expect(403);

      expect(res.body).toHaveProperty('error', 'Solo el evaluador que creó la evaluación puede modificarla');
    });

    it('should return 403 for analista', async () => {
      const res = await request(app)
        .put(`/api/evaluaciones/${evaluacionId}`)
        .set('Authorization', `Bearer ${analistaToken}`)
        .send({ resultado: 'No Recomendado' })
        .expect(403);
    });

    it('should return 400 for invalid resultado', async () => {
      const res = await request(app)
        .put(`/api/evaluaciones/${evaluacionId}`)
        .set('Authorization', `Bearer ${evaluadorToken}`)
        .send({ resultado: 'Invalido' })
        .expect(400);

      expect(res.body).toHaveProperty('error', 'Resultado inválido');
    });

    it('should return 400 for no fields to update', async () => {
      const res = await request(app)
        .put(`/api/evaluaciones/${evaluacionId}`)
        .set('Authorization', `Bearer ${evaluadorToken}`)
        .send({})
        .expect(400);

      expect(res.body).toHaveProperty('error', 'No hay campos para actualizar');
    });

    it('should return 404 for non-existent evaluacion', async () => {
      const res = await request(app)
        .put('/api/evaluaciones/99999')
        .set('Authorization', `Bearer ${evaluadorToken}`)
        .send({ resultado: 'No Recomendado' })
        .expect(404);

      expect(res.body).toHaveProperty('error', 'Evaluación no encontrada');
    });

    it('should allow partial updates', async () => {
      // Update only observaciones
      let res = await request(app)
        .put(`/api/evaluaciones/${evaluacionId}`)
        .set('Authorization', `Bearer ${evaluadorToken}`)
        .send({ observaciones: 'Solo observaciones' })
        .expect(200);

      expect(res.body.observaciones).toBe('Solo observaciones');
      expect(res.body.resultado).toBe('Recomendado'); // unchanged

      // Update only resultado
      res = await request(app)
        .put(`/api/evaluaciones/${evaluacionId}`)
        .set('Authorization', `Bearer ${evaluadorToken}`)
        .send({ resultado: 'No Recomendado' })
        .expect(200);

      expect(res.body.resultado).toBe('No Recomendado');
      expect(res.body.observaciones).toBe('Solo observaciones'); // unchanged
    });
  });
});