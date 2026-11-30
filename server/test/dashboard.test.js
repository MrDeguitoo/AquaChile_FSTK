import { describe, it, expect, beforeEach } from 'vitest';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { testPool, cleanDatabase } from './setup.js';
import app from '../src/index.js';
import { generateAccessToken } from '../src/middleware/auth.js';

describe('Dashboard Routes (HTTP)', () => {
  let adminToken, analistaToken, evaluadorToken;
  let adminUser, analistaUser;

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
    evaluadorToken = generateAccessToken(evaluadorResult.rows[0]);

    // Create test data
    await testPool.query(`
      INSERT INTO candidatos (rut, nombre, email, cargo, familia_cargo, estado)
      VALUES
        ('15.420.180-5', 'Roberto Gómez', 'roberto@test.cl', 'Jefe de Centro', 'Operaciones', 'Nuevo'),
        ('18.230.450-K', 'Camila Silva', 'camila@test.cl', 'Supervisora', 'Calidad', 'En Proceso'),
        ('12.345.678-9', 'Juan Pérez', 'juan@test.cl', 'Operador', 'Operaciones', 'Nuevo')
    `);

    const ofertaResult = await testPool.query(`
      INSERT INTO ofertas (cargo, categoria, ubicacion, modalidad, cupos, descripcion, funciones, requisitos, beneficios, sueldo_rango, publicada)
      VALUES
        ('Oferta 1', 'Operaciones', 'Puerto Montt', 'presencial', 2, 'D', 'F', 'R', 'B', '$1000', true),
        ('Oferta 2', 'Calidad', 'Puerto Varas', 'hibrida', 1, 'D', 'F', 'R', 'B', '$2000', true),
        ('Oferta 3', 'Mantenimiento', 'Quellón', 'remota', 1, 'D', 'F', 'R', 'B', '$3000', false)
      RETURNING id
    `);
    const ofertaIds = ofertaResult.rows.map(r => r.id);

    await testPool.query(`
      INSERT INTO postulaciones (oferta_id, rut, nombre, email, telefono, estado)
      VALUES
        ($1, '20.111.222-3', 'Pedro', 'pedro@test.cl', '+56912345678', 'Recibida'),
        ($1, '21.222.333-4', 'María', 'maria@test.cl', '+56922222222', 'En Revisión'),
        ($2, '22.333.444-5', 'Carlos', 'carlos@test.cl', '+56933333333', 'Rechazada'),
        ($3, '23.444.555-6', 'Ana', 'ana@test.cl', '+56944444444', 'Recibida')
    `, [ofertaIds[0], ofertaIds[1], ofertaIds[2]]);

    await testPool.query(`
      INSERT INTO solicitudes (candidato_id, analista_id, usuario_id, cargo_postulado, unidad, ubicacion, estado, observaciones)
      VALUES
        ((SELECT id FROM candidatos WHERE rut = '15.420.180-5'), $1, $1, 'Jefe de Centro', 'Operaciones', 'Puerto Montt', 'En Proceso', 'Entrevista programada'),
        ((SELECT id FROM candidatos WHERE rut = '18.230.450-K'), $1, $1, 'Supervisora', 'Calidad', 'Puerto Montt', 'Pendiente', 'En espera'),
        ((SELECT id FROM candidatos WHERE rut = '12.345.678-9'), $1, $1, 'Operador', 'Operaciones', 'Quellón', 'Completado', 'Finalizado'),
        ((SELECT id FROM candidatos WHERE rut = '15.420.180-5'), $1, $1, 'Jefe Centro 2', 'Operaciones', 'Puerto Montt', 'Finalizada', 'Contratado'),
        ((SELECT id FROM candidatos WHERE rut = '12.345.678-9'), $1, $1, 'Operador 2', 'Operaciones', 'Quellón', 'Rechazado', 'No cumple')
    `, [analistaUser.id]);

    await testPool.query(`
      INSERT INTO evaluaciones (solicitud_id, evaluador_id, resultado, observaciones)
      VALUES
        ((SELECT id FROM solicitudes WHERE cargo_postulado = 'Jefe de Centro' LIMIT 1), (SELECT id FROM usuarios WHERE rol = 'evaluador' LIMIT 1), 'Recomendado', 'Buen perfil'),
        ((SELECT id FROM solicitudes WHERE cargo_postulado = 'Supervisora' LIMIT 1), (SELECT id FROM usuarios WHERE rol = 'evaluador' LIMIT 1), 'Recomendado con Observaciones', 'Condicional')
    `);
  });

  describe('GET /api/dashboard/stats', () => {
    it('should return stats for admin', async () => {
      const res = await request(app)
        .get('/api/dashboard/stats')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body).toHaveProperty('totalCandidatos', 3);
      expect(res.body).toHaveProperty('totalOfertas', 3);
      expect(res.body).toHaveProperty('ofertasPublicadas', 2);
      expect(res.body).toHaveProperty('totalPostulaciones', 4);
      expect(res.body).toHaveProperty('postulacionesNuevas', 2); // estado = 'Recibida'
      expect(res.body).toHaveProperty('totalSolicitudes', 5);
      expect(res.body).toHaveProperty('pendientes', 1);
      expect(res.body).toHaveProperty('enProceso', 1);
      expect(res.body).toHaveProperty('completadas', 2); // Completado + Finalizada
      expect(res.body).toHaveProperty('totalEvaluaciones', 2);

      // All values should be numbers
      Object.values(res.body).forEach(val => {
        expect(typeof val).toBe('number');
      });
    });

    it('should return stats for analista', async () => {
      const res = await request(app)
        .get('/api/dashboard/stats')
        .set('Authorization', `Bearer ${analistaToken}`)
        .expect(200);

      expect(res.body.totalCandidatos).toBe(3);
      expect(res.body.totalOfertas).toBe(3);
    });

    it('should return stats for evaluador', async () => {
      const res = await request(app)
        .get('/api/dashboard/stats')
        .set('Authorization', `Bearer ${evaluadorToken}`)
        .expect(200);

      expect(res.body.totalCandidatos).toBe(3);
    });

    it('should return 401 without token', async () => {
      const res = await request(app)
        .get('/api/dashboard/stats')
        .expect(401);
    });

    it('should return correct counts with empty database', async () => {
      // Clean all tables
      const tables = ['evaluaciones', 'solicitudes', 'postulaciones', 'ofertas', 'candidatos'];
      for (const table of tables) {
        await testPool.query(`TRUNCATE TABLE ${table} RESTART IDENTITY CASCADE`);
      }

      const res = await request(app)
        .get('/api/dashboard/stats')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body.totalCandidatos).toBe(0);
      expect(res.body.totalOfertas).toBe(0);
      expect(res.body.ofertasPublicadas).toBe(0);
      expect(res.body.totalPostulaciones).toBe(0);
      expect(res.body.postulacionesNuevas).toBe(0);
      expect(res.body.totalSolicitudes).toBe(0);
      expect(res.body.pendientes).toBe(0);
      expect(res.body.enProceso).toBe(0);
      expect(res.body.completadas).toBe(0);
      expect(res.body.totalEvaluaciones).toBe(0);
    });
  });

  describe('GET /api/dashboard/recent', () => {
    it('should return recent activity for admin', async () => {
      const res = await request(app)
        .get('/api/dashboard/recent')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body).toHaveProperty('recentCandidatos');
      expect(res.body).toHaveProperty('recentPostulaciones');
      expect(res.body).toHaveProperty('recentSolicitudes');

      expect(res.body.recentCandidatos).toHaveLength(3);
      expect(res.body.recentPostulaciones).toHaveLength(4);
      expect(res.body.recentSolicitudes).toHaveLength(5);

      // Check structure
      expect(res.body.recentCandidatos[0]).toHaveProperty('tipo', 'candidato');
      expect(res.body.recentCandidatos[0]).toHaveProperty('nombre');
      expect(res.body.recentCandidatos[0]).toHaveProperty('rut');
      expect(res.body.recentCandidatos[0]).toHaveProperty('cargo');
      expect(res.body.recentCandidatos[0]).toHaveProperty('fecha');

      expect(res.body.recentPostulaciones[0]).toHaveProperty('tipo', 'postulacion');
      expect(res.body.recentPostulaciones[0]).toHaveProperty('oferta_cargo');
      expect(res.body.recentPostulaciones[0]).toHaveProperty('estado');

      expect(res.body.recentSolicitudes[0]).toHaveProperty('tipo', 'solicitud');
      expect(res.body.recentSolicitudes[0]).toHaveProperty('candidato_nombre');
      expect(res.body.recentSolicitudes[0]).toHaveProperty('cargo_postulado');
      expect(res.body.recentSolicitudes[0]).toHaveProperty('estado');
    });

    it('should return recent activity for analista', async () => {
      const res = await request(app)
        .get('/api/dashboard/recent')
        .set('Authorization', `Bearer ${analistaToken}`)
        .expect(200);

      expect(res.body.recentCandidatos).toHaveLength(3);
    });

    it('should return recent activity for evaluador', async () => {
      const res = await request(app)
        .get('/api/dashboard/recent')
        .set('Authorization', `Bearer ${evaluadorToken}`)
        .expect(200);

      expect(res.body.recentCandidatos).toHaveLength(3);
    });

    it('should return 401 without token', async () => {
      const res = await request(app)
        .get('/api/dashboard/recent')
        .expect(401);
    });

    it('should limit results to 5 per category', async () => {
      // Add more candidates
      for (let i = 0; i < 10; i++) {
        await testPool.query(`
          INSERT INTO candidatos (rut, nombre, email, cargo, familia_cargo, estado)
          VALUES ($1, $2, $3, 'Cargo', 'Familia', 'Nuevo')
        `, [`24.555.${i}66-${i}`, `Candidato ${i}`, `candidato${i}@test.cl`]);
      }

      const res = await request(app)
        .get('/api/dashboard/recent')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body.recentCandidatos).toHaveLength(5);
    });

    it('should order by created_at/fecha_solicitud DESC', async () => {
      const res = await request(app)
        .get('/api/dashboard/recent')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      // Candidates should be ordered by created_at DESC
      const fechas = res.body.recentCandidatos.map(c => new Date(c.fecha).getTime());
      for (let i = 1; i < fechas.length; i++) {
        expect(fechas[i]).toBeLessThanOrEqual(fechas[i - 1]);
      }

      // Postulaciones should be ordered by created_at DESC
      const fechasPost = res.body.recentPostulaciones.map(p => new Date(p.fecha).getTime());
      for (let i = 1; i < fechasPost.length; i++) {
        expect(fechasPost[i]).toBeLessThanOrEqual(fechasPost[i - 1]);
      }

      // Solicitudes should be ordered by fecha_solicitud DESC
      const fechasSol = res.body.recentSolicitudes.map(s => new Date(s.fecha).getTime());
      for (let i = 1; i < fechasSol.length; i++) {
        expect(fechasSol[i]).toBeLessThanOrEqual(fechasSol[i - 1]);
      }
    });
  });
});