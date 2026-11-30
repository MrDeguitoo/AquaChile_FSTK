import { describe, it, expect, beforeEach } from 'vitest';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { testPool, cleanDatabase } from './setup.js';
import app from '../src/index.js';
import { generateAccessToken } from '../src/middleware/auth.js';

describe('Ofertas Routes (HTTP)', () => {
  let adminToken, analistaToken, evaluadorToken;
  let adminUser, analistaUser, evaluadorUser;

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

    // Evaluador
    const evaluadorResult = await testPool.query(
      `INSERT INTO usuarios (nombre, email, password, rol) VALUES ($1, $2, $3, $4) RETURNING *`,
      ['Evaluador User', 'evaluador@test.cl', hash, 'evaluador']
    );
    evaluadorUser = evaluadorResult.rows[0];
    evaluadorToken = generateAccessToken(evaluadorUser);

    // Create test ofertas
    await testPool.query(`
      INSERT INTO ofertas (cargo, categoria, ubicacion, modalidad, cupos, descripcion, funciones, requisitos, beneficios, sueldo_rango, publicada)
      VALUES
        ('Oferta Pública 1', 'Operaciones', 'Puerto Montt', 'presencial', 2, 'Desc 1', 'Func 1', 'Req 1', 'Ben 1', '$1000', true),
        ('Oferta Pública 2', 'Calidad', 'Puerto Varas', 'hibrida', 1, 'Desc 2', 'Func 2', 'Req 2', 'Ben 2', '$2000', true),
        ('Oferta Borrador', 'Mantenimiento', 'Quellón', 'remota', 1, 'Desc 3', 'Func 3', 'Req 3', 'Ben 3', '$3000', false)
    `);
  });

  describe('GET /api/ofertas (Public filters)', () => {
    it('should return only published ofertas for public access', async () => {
      const res = await request(app)
        .get('/api/ofertas')
        .expect(200);

      expect(res.body).toHaveLength(2);
      expect(res.body.every(o => o.publicada === true)).toBe(true);
    });

    it('should filter by categoria', async () => {
      const res = await request(app)
        .get('/api/ofertas?categoria=Operaciones')
        .expect(200);

      expect(res.body).toHaveLength(1);
      expect(res.body[0].categoria).toBe('Operaciones');
    });

    it('should filter by ubicacion', async () => {
      const res = await request(app)
        .get('/api/ofertas?ubicacion=Puerto')
        .expect(200);

      expect(res.body.length).toBeGreaterThanOrEqual(1);
      expect(res.body.every(o => o.ubicacion.includes('Puerto'))).toBe(true);
    });

    it('should filter by modalidad', async () => {
      const res = await request(app)
        .get('/api/ofertas?modalidad=presencial')
        .expect(200);

      expect(res.body).toHaveLength(1);
      expect(res.body[0].modalidad).toBe('presencial');
    });

    it('should return all ofertas for admin', async () => {
      const res = await request(app)
        .get('/api/ofertas')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body).toHaveLength(3);
    });

    it('should return all ofertas for analista', async () => {
      const res = await request(app)
        .get('/api/ofertas')
        .set('Authorization', `Bearer ${analistaToken}`)
        .expect(200);

      expect(res.body).toHaveLength(3);
    });

    it('should allow admin to filter by publicada=false', async () => {
      const res = await request(app)
        .get('/api/ofertas?publicada=false')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body).toHaveLength(1);
      expect(res.body[0].publicada).toBe(false);
    });
  });

  describe('GET /api/ofertas/:id', () => {
    let publicadaId, borradorId;

    beforeEach(async () => {
      const result = await testPool.query('SELECT id, publicada FROM ofertas ORDER BY id');
      publicadaId = result.rows.find(r => r.publicada).id;
      borradorId = result.rows.find(r => !r.publicada).id;
    });

    it('should return published oferta for public access', async () => {
      const res = await request(app)
        .get(`/api/ofertas/${publicadaId}`)
        .expect(200);

      expect(res.body).toHaveProperty('id', publicadaId);
      expect(res.body.publicada).toBe(true);
    });

    it('should return 404 for non-existent oferta', async () => {
      const res = await request(app)
        .get('/api/ofertas/99999')
        .expect(404);

      expect(res.body).toHaveProperty('error', 'Oferta no encontrada');
    });

    it('should return 403 for non-published oferta (public access)', async () => {
      const res = await request(app)
        .get(`/api/ofertas/${borradorId}`)
        .expect(403);

      expect(res.body).toHaveProperty('error', 'Oferta no disponible públicamente');
    });

    it('should return non-published oferta for admin', async () => {
      const res = await request(app)
        .get(`/api/ofertas/${borradorId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body).toHaveProperty('id', borradorId);
      expect(res.body.publicada).toBe(false);
    });

    it('should return non-published oferta for analista', async () => {
      const res = await request(app)
        .get(`/api/ofertas/${borradorId}`)
        .set('Authorization', `Bearer ${analistaToken}`)
        .expect(200);

      expect(res.body).toHaveProperty('id', borradorId);
    });
  });

  describe('POST /api/ofertas', () => {
    const validOferta = {
      cargo: 'Nuevo Cargo',
      categoria: 'Nueva Categoria',
      ubicacion: 'Nueva Ubicacion',
      modalidad: 'presencial',
      cupos: 1,
      descripcion: 'Descripción',
      funciones: 'Funciones',
      requisitos: 'Requisitos',
      beneficios: 'Beneficios',
      sueldo_rango: '$1000'
    };

    it('should create oferta as admin', async () => {
      const res = await request(app)
        .post('/api/ofertas')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validOferta)
        .expect(201);

      expect(res.body).toHaveProperty('id');
      expect(res.body.cargo).toBe(validOferta.cargo);
      expect(res.body.publicada).toBe(false);
    });

    it('should create oferta as analista', async () => {
      const res = await request(app)
        .post('/api/ofertas')
        .set('Authorization', `Bearer ${analistaToken}`)
        .send(validOferta)
        .expect(201);

      expect(res.body).toHaveProperty('id');
      expect(res.body.cargo).toBe(validOferta.cargo);
    });

    it('should return 403 for evaluador', async () => {
      const res = await request(app)
        .post('/api/ofertas')
        .set('Authorization', `Bearer ${evaluadorToken}`)
        .send(validOferta)
        .expect(403);

      expect(res.body).toHaveProperty('error');
      expect(res.body.error).toContain('permisos');
    });

    it('should return 401 without token', async () => {
      const res = await request(app)
        .post('/api/ofertas')
        .send(validOferta)
        .expect(401);
    });

    it('should return 400 for missing required fields', async () => {
      const res = await request(app)
        .post('/api/ofertas')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ cargo: 'Solo Cargo' })
        .expect(400);

      expect(res.body).toHaveProperty('error');
      expect(res.body.error).toContain('Campos obligatorios');
    });

    it('should return 400 for invalid modalidad', async () => {
      const res = await request(app)
        .post('/api/ofertas')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...validOferta, modalidad: 'invalida' })
        .expect(400);

      expect(res.body).toHaveProperty('error');
      expect(res.body.error).toContain('modalidad');
    });

    it('should return 400 for non-positive cupos', async () => {
      const res = await request(app)
        .post('/api/ofertas')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...validOferta, cupos: 0 })
        .expect(400);

      expect(res.body).toHaveProperty('error');
      expect(res.body.error).toContain('cupos');
    });

    it('should create oferta with publicada=true', async () => {
      const res = await request(app)
        .post('/api/ofertas')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...validOferta, publicada: true })
        .expect(201);

      expect(res.body.publicada).toBe(true);
    });
  });

  describe('PUT /api/ofertas/:id', () => {
    let ofertaId;

    beforeEach(async () => {
      const result = await testPool.query(
        `INSERT INTO ofertas (cargo, categoria, ubicacion, modalidad, cupos, descripcion, funciones, requisitos, beneficios, sueldo_rango, publicada)
         VALUES ('Original', 'Cat', 'Ubi', 'presencial', 1, 'D', 'F', 'R', 'B', '$1', false)
         RETURNING id`
      );
      ofertaId = result.rows[0].id;
    });

    it('should update oferta as admin', async () => {
      const res = await request(app)
        .put(`/api/ofertas/${ofertaId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ cargo: 'Actualizado', cupos: 5 })
        .expect(200);

      expect(res.body.cargo).toBe('Actualizado');
      expect(res.body.cupos).toBe(5);
    });

    it('should update oferta as analista', async () => {
      const res = await request(app)
        .put(`/api/ofertas/${ofertaId}`)
        .set('Authorization', `Bearer ${analistaToken}`)
        .send({ cargo: 'Actualizado por Analista' })
        .expect(200);

      expect(res.body.cargo).toBe('Actualizado por Analista');
    });

    it('should return 403 for evaluador', async () => {
      const res = await request(app)
        .put(`/api/ofertas/${ofertaId}`)
        .set('Authorization', `Bearer ${evaluadorToken}`)
        .send({ cargo: 'Intento' })
        .expect(403);
    });

    it('should return 404 for non-existent oferta', async () => {
      const res = await request(app)
        .put('/api/ofertas/99999')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ cargo: 'Test' })
        .expect(404);

      expect(res.body).toHaveProperty('error', 'Oferta no encontrada');
    });

    it('should return 400 for no fields to update', async () => {
      const res = await request(app)
        .put(`/api/ofertas/${ofertaId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({})
        .expect(400);

      expect(res.body).toHaveProperty('error', 'No hay campos para actualizar');
    });
  });

  describe('PATCH /api/ofertas/:id/publicar', () => {
    let ofertaId;

    beforeEach(async () => {
      const result = await testPool.query(
        `INSERT INTO ofertas (cargo, categoria, ubicacion, modalidad, cupos, descripcion, funciones, requisitos, beneficios, sueldo_rango, publicada)
         VALUES ('Para Publicar', 'Cat', 'Ubi', 'presencial', 1, 'D', 'F', 'R', 'B', '$1', false)
         RETURNING id`
      );
      ofertaId = result.rows[0].id;
    });

    it('should publish oferta as admin', async () => {
      const res = await request(app)
        .patch(`/api/ofertas/${ofertaId}/publicar`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ publicada: true })
        .expect(200);

      expect(res.body.publicada).toBe(true);
    });

    it('should unpublish oferta as admin', async () => {
      // First publish
      await testPool.query(`UPDATE ofertas SET publicada = true WHERE id = $1`, [ofertaId]);

      const res = await request(app)
        .patch(`/api/ofertas/${ofertaId}/publicar`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ publicada: false })
        .expect(200);

      expect(res.body.publicada).toBe(false);
    });

    it('should return 400 for missing publicada field', async () => {
      const res = await request(app)
        .patch(`/api/ofertas/${ofertaId}/publicar`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({})
        .expect(400);

      expect(res.body).toHaveProperty('error');
      expect(res.body.error).toContain('publicada');
    });

    it('should return 404 for non-existent oferta', async () => {
      const res = await request(app)
        .patch('/api/ofertas/99999/publicar')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ publicada: true })
        .expect(404);
    });
  });

  describe('DELETE /api/ofertas/:id', () => {
    let ofertaId;

    beforeEach(async () => {
      const result = await testPool.query(
        `INSERT INTO ofertas (cargo, categoria, ubicacion, modalidad, cupos, descripcion, funciones, requisitos, beneficios, sueldo_rango, publicada)
         VALUES ('Para Eliminar', 'Cat', 'Ubi', 'presencial', 1, 'D', 'F', 'R', 'B', '$1', false)
         RETURNING id`
      );
      ofertaId = result.rows[0].id;
    });

    it('should delete oferta as admin', async () => {
      const res = await request(app)
        .delete(`/api/ofertas/${ofertaId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body).toHaveProperty('message', 'Oferta eliminada');

      // Verify deleted
      const check = await testPool.query('SELECT * FROM ofertas WHERE id = $1', [ofertaId]);
      expect(check.rows.length).toBe(0);
    });

    it('should return 403 for analista', async () => {
      const res = await request(app)
        .delete(`/api/ofertas/${ofertaId}`)
        .set('Authorization', `Bearer ${analistaToken}`)
        .expect(403);
    });

    it('should return 404 for non-existent oferta', async () => {
      const res = await request(app)
        .delete('/api/ofertas/99999')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(404);
    });
  });
});