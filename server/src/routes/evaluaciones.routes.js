import express from 'express';
import { pool } from '../config/database.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { validateRequired, validateEnum } from '../middleware/validation.js';

const router = express.Router();

const RESULTADOS = ['Recomendado', 'Recomendado con Observaciones', 'No Recomendado'];

/**
 * @swagger
 * /evaluaciones:
 *   get:
 *     summary: Listar evaluaciones psicolaborales
 *     tags: [Evaluaciones]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Lista de evaluaciones
 */
router.get('/', authenticate, requireRole('evaluador', 'admin', 'analista'), async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        e.id,
        e.solicitud_id,
        e.evaluador_id,
        e.resultado,
        e.informe_url,
        e.observaciones,
        e.fecha_evaluacion,
        s.cargo_postulado,
        c.nombre as candidato_nombre,
        c.rut as candidato_rut,
        u.nombre as evaluador_nombre
      FROM evaluaciones e
      JOIN solicitudes s ON e.solicitud_id = s.id
      JOIN candidatos c ON s.candidato_id = c.id
      LEFT JOIN usuarios u ON e.evaluador_id = u.id
      ORDER BY e.fecha_evaluacion DESC
    `);
    res.json(result.rows);
  } catch (err) {
    console.error('Error listando evaluaciones:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

/**
 * @swagger
 * /evaluaciones:
 *   post:
 *     summary: Crear evaluación psicolaboral (solo evaluador)
 *     tags: [Evaluaciones]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [solicitud_id, resultado]
 *             properties:
 *               solicitud_id:
 *                 type: integer
 *               resultado:
 *                 type: string
 *                 enum: [Recomendado, Recomendado con Observaciones, No Recomendado]
 *               informe_url:
 *                 type: string
 *               observaciones:
 *                 type: string
 *     responses:
 *       201:
 *         description: Evaluación creada
 */
router.post('/', authenticate, requireRole('evaluador', 'admin'), validateRequired(['solicitud_id', 'resultado']), validateEnum('resultado', RESULTADOS), async (req, res) => {
  try {
    const { solicitud_id, resultado, informe_url, observaciones } = req.body;
    const evaluador_id = req.user.id;

    // Verificar que la solicitud existe
    const solResult = await pool.query('SELECT * FROM solicitudes WHERE id = $1', [solicitud_id]);
    if (solResult.rows.length === 0) {
      return res.status(404).json({ error: 'Solicitud no encontrada' });
    }

    // Verificar si ya existe evaluación para esta solicitud
    const existing = await pool.query('SELECT id FROM evaluaciones WHERE solicitud_id = $1', [solicitud_id]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'Ya existe evaluación para esta solicitud' });
    }

    const result = await pool.query(
      `INSERT INTO evaluaciones (solicitud_id, evaluador_id, resultado, informe_url, observaciones)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [solicitud_id, evaluador_id, resultado, informe_url, observaciones]
    );

    // Actualizar estado de solicitud a Finalizada
    await pool.query(
      `UPDATE solicitudes SET estado = 'Finalizada' WHERE id = $1`,
      [solicitud_id]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('Error creando evaluación:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

/**
 * @swagger
 * /evaluaciones/{id}:
 *   put:
 *     summary: Actualizar evaluación (solo evaluador que la creó o admin)
 *     tags: [Evaluaciones]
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
 *             properties:
 *               resultado:
 *                 type: string
 *                 enum: [Recomendado, Recomendado con Observaciones, No Recomendado]
 *               informe_url:
 *                 type: string
 *               observaciones:
 *                 type: string
 *     responses:
 *       200:
 *         description: Evaluación actualizada
 */
router.put('/:id', authenticate, requireRole('evaluador', 'admin'), async (req, res) => {
  try {
    const { id } = req.params;
    const { resultado, informe_url, observaciones } = req.body;

    // Verificar propiedad (evaluador que creó o admin)
    const checkResult = await pool.query('SELECT evaluador_id FROM evaluaciones WHERE id = $1', [id]);
    if (checkResult.rows.length === 0) {
      return res.status(404).json({ error: 'Evaluación no encontrada' });
    }

    if (req.user.rol !== 'admin' && checkResult.rows[0].evaluador_id !== req.user.id) {
      return res.status(403).json({ error: 'Solo el evaluador que creó la evaluación puede modificarla' });
    }

    const fields = [];
    const values = [];
    let paramIndex = 1;

    if (resultado !== undefined) {
      if (!RESULTADOS.includes(resultado)) {
        return res.status(400).json({ error: 'Resultado inválido' });
      }
      fields.push(`resultado = $${paramIndex++}`);
      values.push(resultado);
    }
    if (informe_url !== undefined) {
      fields.push(`informe_url = $${paramIndex++}`);
      values.push(informe_url);
    }
    if (observaciones !== undefined) {
      fields.push(`observaciones = $${paramIndex++}`);
      values.push(observaciones);
    }

    if (fields.length === 0) {
      return res.status(400).json({ error: 'No hay campos para actualizar' });
    }

    values.push(id);
    const result = await pool.query(
      `UPDATE evaluaciones SET ${fields.join(', ')} WHERE id = $${paramIndex} RETURNING *`,
      values
    );

    res.json(result.rows[0]);
  } catch (err) {
    console.error('Error actualizando evaluación:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

export default router;