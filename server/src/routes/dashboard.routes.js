import express from 'express';
import { pool } from '../config/database.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

/**
 * @swagger
 * /dashboard/stats:
 *   get:
 *     summary: Estadísticas para dashboard
 *     tags: [Dashboard]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Métricas del dashboard
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 totalCandidatos:
 *                   type: integer
 *                 totalOfertas:
 *                   type: integer
 *                 ofertasPublicadas:
 *                   type: integer
 *                 totalPostulaciones:
 *                   type: integer
 *                 postulacionesNuevas:
 *                   type: integer
 *                 totalSolicitudes:
 *                   type: integer
 *                 pendientes:
 *                   type: integer
 *                 enProceso:
 *                   type: integer
 *                 completadas:
 *                   type: integer
 *                 totalEvaluaciones:
 *                   type: integer
 */
router.get('/stats', authenticate, async (req, res) => {
  try {
    const [
      totalCandidatos,
      totalOfertas,
      ofertasPublicadas,
      totalPostulaciones,
      postulacionesNuevas,
      totalSolicitudes,
      pendientes,
      enProceso,
      completadas,
      totalEvaluaciones
    ] = await Promise.all([
      pool.query('SELECT COUNT(*) FROM candidatos'),
      pool.query('SELECT COUNT(*) FROM ofertas'),
      pool.query("SELECT COUNT(*) FROM ofertas WHERE publicada = true"),
      pool.query('SELECT COUNT(*) FROM postulaciones'),
      pool.query("SELECT COUNT(*) FROM postulaciones WHERE estado = 'Recibida'"),
      pool.query('SELECT COUNT(*) FROM solicitudes'),
      pool.query("SELECT COUNT(*) FROM solicitudes WHERE estado = 'Pendiente'"),
      pool.query("SELECT COUNT(*) FROM solicitudes WHERE estado = 'En Proceso'"),
      pool.query("SELECT COUNT(*) FROM solicitudes WHERE estado IN ('Completado', 'Finalizada')"),
      pool.query('SELECT COUNT(*) FROM evaluaciones')
    ]);

    res.json({
      totalCandidatos: parseInt(totalCandidatos.rows[0].count),
      totalOfertas: parseInt(totalOfertas.rows[0].count),
      ofertasPublicadas: parseInt(ofertasPublicadas.rows[0].count),
      totalPostulaciones: parseInt(totalPostulaciones.rows[0].count),
      postulacionesNuevas: parseInt(postulacionesNuevas.rows[0].count),
      totalSolicitudes: parseInt(totalSolicitudes.rows[0].count),
      pendientes: parseInt(pendientes.rows[0].count),
      enProceso: parseInt(enProceso.rows[0].count),
      completadas: parseInt(completadas.rows[0].count),
      totalEvaluaciones: parseInt(totalEvaluaciones.rows[0].count)
    });
  } catch (err) {
    console.error('Error obteniendo stats:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

/**
 * @swagger
 * /dashboard/recent:
 *   get:
 *     summary: Actividad reciente para dashboard
 *     tags: [Dashboard]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Actividad reciente
 */
router.get('/recent', authenticate, async (req, res) => {
  try {
    const [recentCandidatos, recentPostulaciones, recentSolicitudes] = await Promise.all([
      pool.query(`
        SELECT id, nombre, rut, cargo, created_at as fecha, 'candidato' as tipo
        FROM candidatos
        ORDER BY created_at DESC LIMIT 5
      `),
      pool.query(`
        SELECT p.id, p.nombre, p.rut, o.cargo as oferta_cargo, p.estado, p.created_at as fecha, 'postulacion' as tipo
        FROM postulaciones p
        JOIN ofertas o ON p.oferta_id = o.id
        ORDER BY p.created_at DESC LIMIT 5
      `),
      pool.query(`
        SELECT s.id, c.nombre as candidato_nombre, s.cargo_postulado, s.estado, s.fecha_solicitud as fecha, 'solicitud' as tipo
        FROM solicitudes s
        JOIN candidatos c ON s.candidato_id = c.id
        ORDER BY s.fecha_solicitud DESC LIMIT 5
      `)
    ]);

    res.json({
      recentCandidatos: recentCandidatos.rows,
      recentPostulaciones: recentPostulaciones.rows,
      recentSolicitudes: recentSolicitudes.rows
    });
  } catch (err) {
    console.error('Error obteniendo actividad reciente:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

export default router;