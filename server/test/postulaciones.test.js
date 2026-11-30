import { describe, it, expect, beforeEach } from 'vitest';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { testPool, cleanDatabase } from './setup.js';
import app from '../src/index.js';
import { generateAccessToken } from '../src/middleware/auth.js';

describe('Postulaciones Routes (HTTP)', () => {
  let adminToken, analistaToken, evaluadorToken;
  let ofertaPublicadaId, ofertaNoPublicadaId;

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

    // Create test ofertas
    const pubResult = await testPool.query(`
      INSERT INTO ofertas (cargo, categoria, ubicacion, modalidad, cupos, descripcion, funciones, requisitos, beneficios, sueldo_rango, publicada)
      VALUES ('Oferta Pública', 'Operaciones', 'Puerto Montt', 'presencial', 2, 'Desc', 'Func', 'Req', 'Ben', '$1000', true)
      RETURNING id
    `);
    ofertaPublicadaId = pubResult.rows[0].id;

    const noPubResult = await testPool.query(`
      INSERT INTO ofertas (cargo, categoria, ubicacion, modalidad, cupos, descripcion, funciones, requisitos, beneficios, sueldo_rango, publicada)
      VALUES ('Oferta Borrador', 'Operaciones', 'Puerto Montt', 'presencial', 1, 'Desc', 'Func', 'Req', 'Ben', '$1000', false)
      RETURNING id
    `);
    ofertaNoPublicadaId = noPubResult.rows[0].id;
  });

  describe('POST /api/postulaciones (Public)', () => {
    const validPostulacion = {
      oferta_id: 1, // Will be replaced in tests
      rut: '20.111.222-3',
      nombre: 'Pedro López',
      email: 'pedro@test.cl',
      telefono: '+56912345678'
    };

    it('should create postulacion without auth for published oferta', async () => {
      const res = await request(app)
        .post('/api/postulaciones')
        .field('oferta_id', ofertaPublicadaId)
        .field('rut', validPostulacion.rut)
        .field('nombre', validPostulacion.nombre)
        .field('email', validPostulacion.email)
        .field('telefono', validPostulacion.telefono)
        .expect(201);

      expect(res.body).toHaveProperty('id');
      expect(res.body.oferta_id).toBe(ofertaPublicadaId);
      expect(res.body.rut).toBe(validPostulacion.rut);
      expect(res.body.estado).toBe('Recibida');
    });

    it('should return 404 for non-published oferta', async () => {
      const res = await request(app)
        .post('/api/postulaciones')
        .field('oferta_id', ofertaNoPublicadaId)
        .field('rut', '21.222.333-4')
        .field('nombre', 'Test')
        .field('email', 'test@test.cl')
        .field('telefono', '+56911111111')
        .expect(404);

      expect(res.body).toHaveProperty('error', 'Oferta no encontrada o no disponible');
    });

    it('should return 404 for non-existent oferta', async () => {
      const res = await request(app)
        .post('/api/postulaciones')
        .field('oferta_id', 99999)
        .field('rut', '21.222.333-4')
        .field('nombre', 'Test')
        .field('email', 'test@test.cl')
        .field('telefono', '+56911111111')
        .expect(404);
    });

    it('should return 409 for duplicate rut on same oferta', async () => {
      // First postulacion
      await request(app)
        .post('/api/postulaciones')
        .field('oferta_id', ofertaPublicadaId)
        .field('rut', '20.111.222-3')
        .field('nombre', 'Pedro')
        .field('email', 'pedro@test.cl')
        .field('telefono', '+56912345678')
        .expect(201);

      // Second postulacion with same rut and oferta
      const res = await request(app)
        .post('/api/postulaciones')
        .field('oferta_id', ofertaPublicadaId)
        .field('rut', '20.111.222-3')
        .field('nombre', 'Pedro')
        .field('email', 'pedro@test.cl')
        .field('telefono', '+56912345678')
        .expect(409);

      expect(res.body).toHaveProperty('error', 'Ya se ha postulado a esta oferta con este RUT');
    });

    it('should allow same rut on different oferta', async () => {
      const oferta2Result = await testPool.query(`
        INSERT INTO ofertas (cargo, categoria, ubicacion, modalidad, cupos, descripcion, funciones, requisitos, beneficios, sueldo_rango, publicada)
        VALUES ('Oferta 2', 'Cat', 'Ubi', 'presencial', 1, 'D', 'F', 'R', 'B', '$1', true)
        RETURNING id
      `);
      const oferta2Id = oferta2Result.rows[0].id;

      await request(app)
        .post('/api/postulaciones')
        .field('oferta_id', ofertaPublicadaId)
        .field('rut', '20.111.222-3')
        .field('nombre', 'Pedro')
        .field('email', 'pedro@test.cl')
        .field('telefono', '+56912345678')
        .expect(201);

      const res = await request(app)
        .post('/api/postulaciones')
        .field('oferta_id', oferta2Id)
        .field('rut', '20.111.222-3')
        .field('nombre', 'Pedro')
        .field('email', 'pedro@test.cl')
        .field('telefono', '+56912345678')
        .expect(201);

      expect(res.body).toHaveProperty('id');
    });

    it('should return 400 for missing required fields', async () => {
      const res = await request(app)
        .post('/api/postulaciones')
        .field('oferta_id', ofertaPublicadaId)
        .field('rut', '20.111.222-3')
        .expect(400);

      expect(res.body).toHaveProperty('error');
      expect(res.body.error).toContain('Campos obligatorios');
    });

    it('should return 400 for invalid email format', async () => {
      const res = await request(app)
        .post('/api/postulaciones')
        .field('oferta_id', ofertaPublicadaId)
        .field('rut', '20.111.222-3')
        .field('nombre', 'Pedro')
        .field('email', 'invalid-email')
        .field('telefono', '+56912345678')
        .expect(400);

      expect(res.body).toHaveProperty('error');
      expect(res.body.error).toContain('email');
    });

    it('should return 400 for invalid RUT format', async () => {
      const res = await request(app)
        .post('/api/postulaciones')
        .field('oferta_id', ofertaPublicadaId)
        .field('rut', '12345')
        .field('nombre', 'Pedro')
        .field('email', 'pedro@test.cl')
        .field('telefono', '+56912345678')
        .expect(400);

      expect(res.body).toHaveProperty('error');
      expect(res.body.error).toContain('RUT');
    });

    it('should handle CV upload', async () => {
      const res = await request(app)
        .post('/api/postulaciones')
        .field('oferta_id', ofertaPublicadaId)
        .field('rut', '22.333.444-5')
        .field('nombre', 'CV Test')
        .field('email', 'cv@test.cl')
        .field('telefono', '+56911111111')
        .attach('cv', Buffer.from('fake pdf content'), 'cv.pdf')
        .expect(201);

      expect(res.body).toHaveProperty('cv_url');
      expect(res.body.cv_url).toContain('postulaciones');
    });

    it('should return 400 for invalid file type', async () => {
      const res = await request(app)
        .post('/api/postulaciones')
        .field('oferta_id', ofertaPublicadaId)
        .field('rut', '22.333.444-5')
        .field('nombre', 'CV Test')
        .field('email', 'cv@test.cl')
        .field('telefono', '+56911111111')
        .attach('cv', Buffer.from('fake exe content'), 'cv.exe')
        .expect(400);

      expect(res.body).toHaveProperty('error');
      expect(res.body.error).toContain('Formato no permitido');
    });

    it('should return 400 for file too large', async () => {
      const largeFile = Buffer.alloc(6 * 1024 * 1024); // 6MB

      const res = await request(app)
        .post('/api/postulaciones')
        .field('oferta_id', ofertaPublicadaId)
        .field('rut', '22.333.444-5')
        .field('nombre', 'CV Test')
        .field('email', 'cv@test.cl')
        .field('telefono', '+56911111111')
        .attach('cv', largeFile, 'cv.pdf')
        .expect(400);

      expect(res.body).toHaveProperty('error');
      expect(res.body.error).toContain('Archivo demasiado grande');
    });
  });

  describe('GET /api/postulaciones', () => {
    beforeEach(async () => {
      // Create some postulaciones
      await testPool.query(`
        INSERT INTO postulaciones (oferta_id, rut, nombre, email, telefono, estado)
        VALUES
          ($1, '20.111.222-3', 'Pedro', 'pedro@test.cl', '+56912345678', 'Recibida'),
          ($1, '21.222.333-4', 'María', 'maria@test.cl', '+56922222222', 'En Revisión'),
          ($1, '22.333.444-5', 'Carlos', 'carlos@test.cl', '+56933333333', 'Rechazada')
      `, [ofertaPublicadaId]);
    });

    it('should return all postulaciones for admin', async () => {
      const res = await request(app)
        .get('/api/postulaciones')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body).toHaveLength(3);
    });

    it('should return all postulaciones for analista', async () => {
      const res = await request(app)
        .get('/api/postulaciones')
        .set('Authorization', `Bearer ${analistaToken}`)
        .expect(200);

      expect(res.body).toHaveLength(3);
    });

    it('should return 403 for evaluador', async () => {
      const res = await request(app)
        .get('/api/postulaciones')
        .set('Authorization', `Bearer ${evaluadorToken}`)
        .expect(403);
    });

    it('should return 401 without token', async () => {
      const res = await request(app)
        .get('/api/postulaciones')
        .expect(401);
    });

    it('should filter by oferta_id', async () => {
      const res = await request(app)
        .get(`/api/postulaciones?oferta_id=${ofertaPublicadaId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body).toHaveLength(3);
      expect(res.body.every(p => p.oferta_id === ofertaPublicadaId)).toBe(true);
    });

    it('should filter by estado', async () => {
      const res = await request(app)
        .get('/api/postulaciones?estado=Recibida')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body).toHaveLength(1);
      expect(res.body[0].estado).toBe('Recibida');
    });
  });

  describe('GET /api/postulaciones/:id', () => {
    let postulacionId;

    beforeEach(async () => {
      const result = await testPool.query(`
        INSERT INTO postulaciones (oferta_id, rut, nombre, email, telefono, estado, cv_url)
        VALUES ($1, '20.111.222-3', 'Pedro', 'pedro@test.cl', '+56912345678', 'Recibida', 'postulaciones/1/test.pdf')
        RETURNING id
      `, [ofertaPublicadaId]);
      postulacionId = result.rows[0].id;
    });

    it('should return postulacion detail for admin', async () => {
      const res = await request(app)
        .get(`/api/postulaciones/${postulacionId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body).toHaveProperty('id', postulacionId);
      expect(res.body).toHaveProperty('oferta_cargo');
    });

    it('should return postulacion detail for analista', async () => {
      const res = await request(app)
        .get(`/api/postulaciones/${postulacionId}`)
        .set('Authorization', `Bearer ${analistaToken}`)
        .expect(200);

      expect(res.body).toHaveProperty('id', postulacionId);
    });

    it('should return 403 for evaluador', async () => {
      const res = await request(app)
        .get(`/api/postulaciones/${postulacionId}`)
        .set('Authorization', `Bearer ${evaluadorToken}`)
        .expect(403);
    });

    it('should return 404 for non-existent postulacion', async () => {
      const res = await request(app)
        .get('/api/postulaciones/99999')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(404);

      expect(res.body).toHaveProperty('error', 'Postulación no encontrada');
    });
  });

  describe('PATCH /api/postulaciones/:id/estado', () => {
    let postulacionId;

    beforeEach(async () => {
      const result = await testPool.query(`
        INSERT INTO postulaciones (oferta_id, rut, nombre, email, telefono, estado)
        VALUES ($1, '20.111.222-3', 'Pedro', 'pedro@test.cl', '+56912345678', 'Recibida')
        RETURNING id
      `, [ofertaPublicadaId]);
      postulacionId = result.rows[0].id;
    });

    const validEstados = ['Recibida', 'En Revisión', 'Entrevista', 'Rechazada', 'Contratada'];

    it.each(validEstados)('should update estado to %s as admin', async (estado) => {
      const res = await request(app)
        .patch(`/api/postulaciones/${postulacionId}/estado`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ estado })
        .expect(200);

      expect(res.body.estado).toBe(estado);
    });

    it.each(validEstados)('should update estado to %s as analista', async (estado) => {
      const res = await request(app)
        .patch(`/api/postulaciones/${postulacionId}/estado`)
        .set('Authorization', `Bearer ${analistaToken}`)
        .send({ estado })
        .expect(200);

      expect(res.body.estado).toBe(estado);
    });

    it('should return 403 for evaluador', async () => {
      const res = await request(app)
        .patch(`/api/postulaciones/${postulacionId}/estado`)
        .set('Authorization', `Bearer ${evaluadorToken}`)
        .send({ estado: 'Entrevista' })
        .expect(403);
    });

    it('should return 400 for invalid estado', async () => {
      const res = await request(app)
        .patch(`/api/postulaciones/${postulacionId}/estado`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ estado: 'Invalido' })
        .expect(400);

      expect(res.body).toHaveProperty('error');
      expect(res.body.error).toContain('estado');
    });

    it('should return 400 for missing estado', async () => {
      const res = await request(app)
        .patch(`/api/postulaciones/${postulacionId}/estado`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({})
        .expect(400);

      expect(res.body).toHaveProperty('error');
      expect(res.body.error).toContain('estado');
    });

    it('should return 404 for non-existent postulacion', async () => {
      const res = await request(app)
        .patch('/api/postulaciones/99999/estado')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ estado: 'Entrevista' })
        .expect(404);
    });
  });

  describe('GET /api/postulaciones/:id/cv', () => {
    let postulacionId, postulacionSinCvId;

    beforeEach(async () => {
      const result1 = await testPool.query(`
        INSERT INTO postulaciones (oferta_id, rut, nombre, email, telefono, estado, cv_url)
        VALUES ($1, '20.111.222-3', 'Pedro', 'pedro@test.cl', '+56912345678', 'Recibida', 'postulaciones/1/test.pdf')
        RETURNING id
      `, [ofertaPublicadaId]);
      postulacionId = result1.rows[0].id;

      const result2 = await testPool.query(`
        INSERT INTO postulaciones (oferta_id, rut, nombre, email, telefono, estado)
        VALUES ($1, '21.222.333-4', 'María', 'maria@test.cl', '+56922222222', 'Recibida')
        RETURNING id
      `, [ofertaPublicadaId]);
      postulacionSinCvId = result2.rows[0].id;
    });

    it('should return CV URL for admin', async () => {
      const res = await request(app)
        .get(`/api/postulaciones/${postulacionId}/cv`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body).toHaveProperty('cv_url');
      expect(res.body.cv_url).toBe('postulaciones/1/test.pdf');
    });

    it('should return CV URL for analista', async () => {
      const res = await request(app)
        .get(`/api/postulaciones/${postulacionId}/cv`)
        .set('Authorization', `Bearer ${analistaToken}`)
        .expect(200);

      expect(res.body).toHaveProperty('cv_url');
    });

    it('should return 403 for evaluador', async () => {
      const res = await request(app)
        .get(`/api/postulaciones/${postulacionId}/cv`)
        .set('Authorization', `Bearer ${evaluadorToken}`)
        .expect(403);
    });

    it('should return 404 for postulacion without CV', async () => {
      const res = await request(app)
        .get(`/api/postulaciones/${postulacionSinCvId}/cv`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(404);

      expect(res.body).toHaveProperty('error', 'CV no encontrado');
    });

    it('should return 404 for non-existent postulacion', async () => {
      const res = await request(app)
        .get('/api/postulaciones/99999/cv')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(404);
    });
  });
});