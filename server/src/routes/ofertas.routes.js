import express from 'express';
import { pool } from '../config/database.js';
import { authenticate, requireRole, optionalAuth } from '../middleware/auth.js';
import { validateRequired, validateEnum, validatePositiveInteger } from '../middleware/validation.js';

const router = express.Router();

const MODALIDADES = ['presencial', 'hibrida', 'remota'];
const ESTADOS_OFERTA = ['Borrador', 'Publicada', 'Cerrada', 'Cancelada'];

/**
 * @swagger
 * /ofertas:
 *   get:
 *     summary: Listar ofertas (admin ve todas, público ve solo publicadas)
 *     tags: [Ofertas]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: publicada
 *         schema:
 *           type: boolean
 *         description: Filtrar solo publicadas (para portal público)
 *       - in: query
 *         name: categoria
 *         schema:
 *           type: string
 *         description: Filtrar por categoría/familia
 *       - in: query
 *         name: ubicacion
 *         schema:
 *           type: string
 *         description: Filtrar por ubicación
 *       - in: query
 *         name: modalidad
 *         schema:
 *           type: string
 *           enum: [presencial, hibrida, remota]
 *     responses:
 *       200:
 *         description: Lista de ofertas
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/Oferta'
 */
router.get('/', optionalAuth, async (req, res) => {
  try {
    const { publicada, categoria, ubicacion, modalidad } = req.query;
    const isAdmin = req.user?.rol === 'admin' || req.user?.rol === 'analista';

    let query = 'SELECT * FROM ofertas WHERE 1=1';
    const params = [];
    let paramIndex = 1;

    // Si no es admin, solo ver publicadas
    if (!isAdmin) {
      query += ` AND publicada = true`;
    } else if (publicada !== undefined) {
      query += ` AND publicada = $${paramIndex++}`;
      params.push(publicada === 'true');
    }

    if (categoria) {
      query += ` AND categoria ILIKE $${paramIndex++}`;
      params.push(`%${categoria}%`);
    }
    if (ubicacion) {
      query += ` AND ubicacion ILIKE $${paramIndex++}`;
      params.push(`%${ubicacion}%`);
    }
    if (modalidad) {
      query += ` AND modalidad = $${paramIndex++}`;
      params.push(modalidad);
    }

    query += ' ORDER BY fecha_publicacion DESC NULLS LAST, created_at DESC';

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    console.error('Error listando ofertas:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

/**
 * @swagger
 * /ofertas/{id}:
 *   get:
 *     summary: Obtener detalle de una oferta
 *     tags: [Ofertas]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Detalle de la oferta
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Oferta'
 *       404:
 *         description: No encontrada
 *       403:
 *         description: No autorizado (oferta no publicada y no es admin)
 */
router.get('/:id', optionalAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query('SELECT * FROM ofertas WHERE id = $1', [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Oferta no encontrada' });
    }

    const oferta = result.rows[0];
    const isAdmin = req.user?.rol === 'admin' || req.user?.rol === 'analista';

    // Si no es admin y la oferta no está publicada, denegar acceso
    if (!isAdmin && !oferta.publicada) {
      return res.status(403).json({ error: 'Oferta no disponible públicamente' });
    }

    res.json(oferta);
  } catch (err) {
    console.error('Error obteniendo oferta:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

/**
 * @swagger
 * /ofertas:
 *   post:
 *     summary: Crear nueva oferta laboral (solo admin/analista)
 *     tags: [Ofertas]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [cargo, categoria, ubicacion, modalidad, cupos, descripcion, funciones, requisitos, beneficios, sueldo_rango]
 *             properties:
 *               cargo:
 *                 type: string
 *               categoria:
 *                 type: string
 *               ubicacion:
 *                 type: string
 *               modalidad:
 *                 type: string
 *                 enum: [presencial, hibrida, remota]
 *               fecha_publicacion:
 *                 type: string
 *                 format: date
 *               cupos:
 *                 type: integer
 *               descripcion:
 *                 type: string
 *               funciones:
 *                 type: string
 *               requisitos:
 *                 type: string
 *               beneficios:
 *                 type: string
 *               sueldo_rango:
 *                 type: string
 *               publicada:
 *                 type: boolean
 *                 default: false
 *     responses:
 *       201:
 *         description: Oferta creada
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Oferta'
 *       400:
 *         description: Datos inválidos
 *       403:
 *         description: Solo admin/analista
 */
router.post('/', authenticate, requireRole('admin', 'analista'), validateRequired([
  'cargo', 'categoria', 'ubicacion', 'modalidad', 'cupos',
  'descripcion', 'funciones', 'requisitos', 'beneficios', 'sueldo_rango'
]), validateEnum('modalidad', MODALIDADES), validatePositiveInteger('cupos'), async (req, res) => {
  try {
    const {
      cargo, categoria, ubicacion, modalidad, fecha_publicacion,
      cupos, descripcion, funciones, requisitos, beneficios, sueldo_rango,
      publicada = false
    } = req.body;

    const result = await pool.query(
      `INSERT INTO ofertas (cargo, categoria, ubicacion, modalidad, fecha_publicacion, cupos,
        descripcion, funciones, requisitos, beneficios, sueldo_rango, publicada)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       RETURNING *`,
      [cargo, categoria, ubicacion, modalidad, fecha_publicacion || null, cupos,
        descripcion, funciones, requisitos, beneficios, sueldo_rango, publicada]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('Error creando oferta:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

/**
 * @swagger
 * /ofertas/{id}:
 *   put:
 *     summary: Actualizar oferta (solo admin/analista)
 *     tags: [Ofertas]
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
 *               cargo:
 *                 type: string
 *               categoria:
 *                 type: string
 *               ubicacion:
 *                 type: string
 *               modalidad:
 *                 type: string
 *                 enum: [presencial, hibrida, remota]
 *               fecha_publicacion:
 *                 type: string
 *                 format: date
 *               cupos:
 *                 type: integer
 *               descripcion:
 *                 type: string
 *               funciones:
 *                 type: string
 *               requisitos:
 *                 type: string
 *               beneficios:
 *                 type: string
 *               sueldo_rango:
 *                 type: string
 *               publicada:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Oferta actualizada
 *       404:
 *         description: No encontrada
 */
router.put('/:id', authenticate, requireRole('admin', 'analista'), async (req, res) => {
  try {
    const { id } = req.params;
    const {
      cargo, categoria, ubicacion, modalidad, fecha_publicacion,
      cupos, descripcion, funciones, requisitos, beneficios, sueldo_rango, publicada
    } = req.body;

    const fields = [];
    const values = [];
    let paramIndex = 1;

    const allowedFields = {
      cargo, categoria, ubicacion, modalidad, fecha_publicacion,
      cupos, descripcion, funciones, requisitos, beneficios, sueldo_rango, publicada
    };

    for (const [key, value] of Object.entries(allowedFields)) {
      if (value !== undefined) {
        fields.push(`${key} = $${paramIndex++}`);
        values.push(value);
      }
    }

    if (fields.length === 0) {
      return res.status(400).json({ error: 'No hay campos para actualizar' });
    }

    values.push(id);
    const result = await pool.query(
      `UPDATE ofertas SET ${fields.join(', ')} WHERE id = $${paramIndex} RETURNING *`,
      values
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Oferta no encontrada' });
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error('Error actualizando oferta:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

/**
 * @swagger
 * /ofertas/{id}/publicar:
 *   patch:
 *     summary: Publicar/despublicar oferta
 *     tags: [Ofertas]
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
 *             required: [publicada]
 *             properties:
 *               publicada:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Estado actualizado
 */
router.patch('/:id/publicar', authenticate, requireRole('admin', 'analista'), validateRequired(['publicada']), async (req, res) => {
  try {
    const { id } = req.params;
    const { publicada } = req.body;

    const result = await pool.query(
      `UPDATE ofertas SET publicada = $1 WHERE id = $2 RETURNING *`,
      [publicada, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Oferta no encontrada' });
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error('Error publicando oferta:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

/**
 * @swagger
 * /ofertas/{id}:
 *   delete:
 *     summary: Eliminar oferta (solo admin)
 *     tags: [Ofertas]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Oferta eliminada
 *       404:
 *         description: No encontrada
 */
router.delete('/:id', authenticate, requireRole('admin'), async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query('DELETE FROM ofertas WHERE id = $1 RETURNING *', [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Oferta no encontrada' });
    }

    res.json({ message: 'Oferta eliminada' });
  } catch (err) {
    console.error('Error eliminando oferta:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

export default router;