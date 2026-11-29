import express from 'express';
import { pool } from '../config/database.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { validateRequired, validateEnum } from '../middleware/validation.js';

const router = express.Router();

const ESTADOS_SOLICITUD = ['Pendiente', 'En Proceso', 'Completado', 'Finalizada', 'Rechazado'];

/**
 * @swagger
 * /solicitudes:
 *   get:
 *     summary: Listar solicitudes de evaluación
 *     tags: [Solicitudes]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Lista de solicitudes
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/Solicitud'
 */
router.get('/', authenticate, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        s.id,
        s.candidato_id,
        s.analista_id,
        s.usuario_id,
        s.cargo_postulado,
        s.unidad,
        s.ubicacion,
        s.estado,
        s.fecha_solicitud,
        s.observaciones,
        c.nombre as candidato_nombre,
        c.email as candidato_correo,
        c.rut as candidato_rut
      FROM solicitudes s
      LEFT JOIN candidatos c ON s.candidato_id = c.id
      ORDER BY s.fecha_solicitud DESC
    `);
    res.json(result.rows);
  } catch (err) {
    console.error('Error listando solicitudes:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

/**
 * @swagger
 * /solicitudes:
 *   post:
 *     summary: Crear nueva solicitud de evaluación
 *     tags: [Solicitudes]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [candidato_id, analista_id, cargo_postulado]
 *             properties:
 *               candidato_id:
 *                 type: integer
 *               analista_id:
 *                 type: integer
 *               usuario_id:
 *                 type: integer
 *               cargo_postulado:
 *                 type: string
 *               unidad:
 *                 type: string
 *               ubicacion:
 *                 type: string
 *               observaciones:
 *                 type: string
 *     responses:
 *       201:
 *         description: Solicitud creada
 */
router.post('/', authenticate, requireRole('analista', 'admin'), validateRequired(['candidato_id', 'analista_id', 'cargo_postulado']), async (req, res) => {
  try {
    const { candidato_id, analista_id, usuario_id, cargo_postulado, unidad, ubicacion, observaciones } = req.body;

    const result = await pool.query(
      `INSERT INTO solicitudes (candidato_id, analista_id, usuario_id, cargo_postulado, unidad, ubicacion, observaciones)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [candidato_id, analista_id, usuario_id || analista_id, cargo_postulado, unidad, ubicacion, observaciones]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('Error creando solicitud:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

/**
 * @swagger
 * /solicitudes/{id}:
 *   put:
 *     summary: Actualizar estado de solicitud
 *     tags: [Solicitudes]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [estado]
 *             properties:
 *               estado:
 *                 type: string
 *                 enum: [Pendiente, En Proceso, Completado, Finalizada, Rechazado]
 *     responses:
 *       200:
 *         description: Solicitud actualizada
 *       404:
 *         description: No encontrada
 */
router.put('/:id', authenticate, requireRole('analista', 'evaluador', 'admin'), validateRequired(['estado']), validateEnum('estado', ESTADOS_SOLICITUD), async (req, res) => {
  try {
    const { id } = req.params;
    const { estado } = req.body;

    const result = await pool.query(
      `UPDATE solicitudes SET estado = $1 WHERE id = $2 RETURNING *`,
      [estado, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Solicitud no encontrada' });
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error('Error actualizando solicitud:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

export default router;