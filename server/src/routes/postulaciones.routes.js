import express from 'express';
import multer from 'multer'
import { pool } from '../config/database.js';
import { authenticate, optionalAuth, requireRole } from '../middleware/auth.js';
import { validateRequired, validateEmail, validateRUT, validateEnum } from '../middleware/validation.js';
import { extname } from 'path';

const router = express.Router();

// Configuración multer para CVs de postulaciones
const storage = multer.memoryStorage();
const fileFilter = (req, file, cb) => {
  const allowedTypes = ['.pdf', '.doc', '.docx'];
  const ext = extname(file.originalname).toLowerCase();
  if (allowedTypes.includes(ext)) {
    cb(null, true);
  } else {
    cb(new Error('Formato no permitido. Solo .pdf, .doc, .docx'), false);
  }
};
const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 }
});

const handleMulterUpload = (req, res, next) => {
  upload.single('cv')(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ error: 'Archivo demasiado grande. Máximo 5 MB' });
      }
      return res.status(400).json({ error: err.message });
    } else if (err) {
      return res.status(400).json({ error: err.message });
    }
    next();
  });
};

/**
 * @swagger
 * /postulaciones:
 *   post:
 *     summary: Postular a una oferta (público) con CV
 *     tags: [Postulaciones]
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [oferta_id, rut, nombre, email, telefono]
 *             properties:
 *               oferta_id:
 *                 type: integer
 *               rut:
 *                 type: string
 *               nombre:
 *                 type: string
 *               email:
 *                 type: string
 *                 format: email
 *               telefono:
 *                 type: string
 *               cv:
 *                 type: string
 *                 format: binary
 *     responses:
 *       201:
 *         description: Postulación creada
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Postulacion'
 *       400:
 *         description: Datos inválidos
 *       404:
 *         description: Oferta no encontrada o no publicada
 *       409:
 *         description: Ya postuló a esta oferta
 */
router.post('/', handleMulterUpload, validateRequired(['oferta_id', 'rut', 'nombre', 'email', 'telefono']), validateEmail(), validateRUT(), async (req, res) => {
  try {
    const { oferta_id, rut, nombre, email, telefono } = req.body;
    const cvFile = req.file;

    // Verificar que la oferta existe y está publicada
    const ofertaResult = await pool.query(
      'SELECT * FROM ofertas WHERE id = $1 AND publicada = true',
      [oferta_id]
    );

    if (ofertaResult.rows.length === 0) {
      return res.status(404).json({ error: 'Oferta no encontrada o no disponible' });
    }

    // Verificar si ya postuló
    const existing = await pool.query(
      'SELECT id FROM postulaciones WHERE oferta_id = $1 AND rut = $2',
      [oferta_id, rut.trim()]
    );

    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'Ya se ha postulado a esta oferta con este RUT' });
    }

    // TODO: Subir CV a Google Drive - crear carpeta "RUT - Nombre"
    let cv_url = null;
    if (cvFile) {
      // Por ahora guardamos referencia local
      // En producción: subir a Google Drive y obtener URL
      cv_url = `postulaciones/${oferta_id}/${rut.trim()}-${cvFile.originalname}`;
    }

    const result = await pool.query(
      `INSERT INTO postulaciones (oferta_id, rut, nombre, email, telefono, cv_url)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [oferta_id, rut.trim(), nombre, email, telefono, cv_url]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('Error creando postulación:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

/**
 * @swagger
 * /postulaciones:
 *   get:
 *     summary: Listar postulaciones (admin/analista ve todas)
 *     tags: [Postulaciones]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: oferta_id
 *         schema:
 *           type: integer
 *       - in: query
 *         name: estado
 *         schema:
 *           type: string
 *           enum: [Recibida, En Revisión, Entrevista, Rechazada, Contratada]
 *     responses:
 *       200:
 *         description: Lista de postulaciones
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/Postulacion'
 */
router.get('/', optionalAuth, requireRole('admin', 'analista'), async (req, res) => {
  try {
    const { oferta_id, estado } = req.query;

    let query = `
      SELECT p.*, o.cargo as oferta_cargo
      FROM postulaciones p
      JOIN ofertas o ON p.oferta_id = o.id
      WHERE 1=1
    `;
    const params = [];
    let paramIndex = 1;

    if (oferta_id) {
      query += ` AND p.oferta_id = $${paramIndex++}`;
      params.push(oferta_id);
    }
    if (estado) {
      query += ` AND p.estado = $${paramIndex++}`;
      params.push(estado);
    }

    query += ' ORDER BY p.created_at DESC';

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    console.error('Error listando postulaciones:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

/**
 * @swagger
 * /postulaciones/{id}:
 *   get:
 *     summary: Obtener detalle de postulación con CV
 *     tags: [Postulaciones]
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
 *         description: Detalle de postulación
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Postulacion'
 *       403:
 *         description: Solo admin/analista
 *       404:
 *         description: No encontrada
 */
router.get('/:id', authenticate, requireRole('admin', 'analista'), async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      `SELECT p.*, o.cargo as oferta_cargo
       FROM postulaciones p
       JOIN ofertas o ON p.oferta_id = o.id
       WHERE p.id = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Postulación no encontrada' });
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error('Error obteniendo postulación:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

/**
 * @swagger
 * /postulaciones/{id}/estado:
 *   patch:
 *     summary: Actualizar estado de postulación (admin/analista)
 *     tags: [Postulaciones]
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
 *                 enum: [Recibida, En Revisión, Entrevista, Rechazada, Contratada]
 *     responses:
 *       200:
 *         description: Estado actualizado
 */
router.patch('/:id/estado', authenticate, requireRole('admin', 'analista'), validateRequired(['estado']), validateEnum('estado', ['Recibida', 'En Revisión', 'Entrevista', 'Rechazada', 'Contratada']), async (req, res) => {
  try {
    const { id } = req.params;
    const { estado } = req.body;

    const result = await pool.query(
      `UPDATE postulaciones SET estado = $1 WHERE id = $2 RETURNING *`,
      [estado, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Postulación no encontrada' });
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error('Error actualizando estado:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

/**
 * @swagger
 * /postulaciones/{id}/cv:
 *   get:
 *     summary: Descargar/ver CV de postulación (solo admin/analista)
 *     tags: [Postulaciones]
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
 *         description: Archivo CV
 *       403:
 *         description: No autorizado
 *       404:
 *         description: CV no encontrado
 */
router.get('/:id/cv', authenticate, requireRole('admin', 'analista'), async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query('SELECT cv_url FROM postulaciones WHERE id = $1', [id]);

    if (result.rows.length === 0 || !result.rows[0].cv_url) {
      return res.status(404).json({ error: 'CV no encontrado' });
    }

    // TODO: Si está en Google Drive, redirigir o hacer proxy
    // Por ahora devolvemos la URL
    res.json({ cv_url: result.rows[0].cv_url });
  } catch (err) {
    console.error('Error obteniendo CV:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

export default router;