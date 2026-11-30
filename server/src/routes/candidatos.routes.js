import express from 'express';
import multer from 'multer';
import { pool } from '../config/database.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { validateRequired, validateEmail, validateRUT } from '../middleware/validation.js';
import { fileURLToPath } from 'url';
import { dirname, join, extname } from 'path';
import { Readable } from 'stream';

const router = express.Router();

// Configuración multer para CVs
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
 * /candidatos:
 *   get:
 *     summary: Listar todos los candidatos
 *     tags: [Candidatos]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Lista de candidatos
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/Candidato'
 *       401:
 *         description: No autenticado
 */
router.get('/', authenticate, requireRole('analista', 'admin'), async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM candidatos ORDER BY created_at DESC');
    res.json(result.rows);
  } catch (err) {
    console.error('Error obteniendo candidatos:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

/**
 * @swagger
 * /candidatos:
 *   post:
 *     summary: Crear nuevo candidato con CV opcional
 *     tags: [Candidatos]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [rut, nombre, email, cargo, familia_cargo]
 *             properties:
 *               rut:
 *                 type: string
 *               nombre:
 *                 type: string
 *               email:
 *                 type: string
 *                 format: email
 *               cargo:
 *                 type: string
 *               familia_cargo:
 *                 type: string
 *               cv:
 *                 type: string
 *                 format: binary
 *     responses:
 *       201:
 *         description: Candidato creado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Candidato'
 *       400:
 *         description: Datos inválidos
 *       409:
 *         description: RUT o email ya existe
 */
router.post('/', authenticate, requireRole('analista', 'admin'), handleMulterUpload, validateRequired(['rut', 'nombre', 'email', 'cargo', 'familia_cargo']), validateEmail(), validateRUT(), async (req, res) => {
  try {
    const { nombre, email, cargo, familia_cargo, rut } = req.body;
    const cvFile = req.file;

    let cv_url = null;
    if (cvFile) {
      // TODO: Subir a Google Drive y obtener URL
      // Por ahora guardamos nombre de archivo local
      cv_url = `uploads/${cvFile.originalname}`;
    }

    const result = await pool.query(
      `INSERT INTO candidatos (rut, nombre, email, cargo, familia_cargo, cv_url)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [rut.trim(), nombre, email, cargo, familia_cargo, cv_url]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('Error creando candidato:', err);
    if (err.code === '23505') {
      const field = err.constraint?.includes('rut') ? 'RUT' : 'email';
      return res.status(409).json({ error: `El ${field} ya está registrado` });
    }
    res.status(500).json({ error: 'Error interno' });
  }
});

/**
 * @swagger
 * /candidatos/{id}:
 *   put:
 *     summary: Actualizar candidato
 *     tags: [Candidatos]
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
 *               nombre:
 *                 type: string
 *               email:
 *                 type: string
 *               cargo:
 *                 type: string
 *               familia_cargo:
 *                 type: string
 *               estado:
 *                 type: string
 *                 enum: [Nuevo, En Proceso, Entrevistado, Contratado, Rechazado]
 *     responses:
 *       200:
 *         description: Candidato actualizado
 *       404:
 *         description: No encontrado
 */
router.put('/:id', authenticate, requireRole('analista', 'admin'), async (req, res) => {
  try {
    const { id } = req.params;
    const { nombre, email, cargo, familia_cargo, estado } = req.body;

    // Validar estado enum si se proporciona
    const validEstados = ['Nuevo', 'En Proceso', 'Entrevistado', 'Contratado', 'Rechazado', 'Eliminado'];
    if (estado !== undefined && !validEstados.includes(estado)) {
      return res.status(400).json({ error: 'Estado inválido' });
    }

    // Build dynamic query to only update provided fields
    const fields = [];
    const values = [];
    let paramIndex = 1;

    if (nombre !== undefined) {
      fields.push(`nombre = $${paramIndex++}`);
      values.push(nombre);
    }
    if (email !== undefined) {
      fields.push(`email = $${paramIndex++}`);
      values.push(email);
    }
    if (cargo !== undefined) {
      fields.push(`cargo = $${paramIndex++}`);
      values.push(cargo);
    }
    if (familia_cargo !== undefined) {
      fields.push(`familia_cargo = $${paramIndex++}`);
      values.push(familia_cargo);
    }
    if (estado !== undefined) {
      fields.push(`estado = $${paramIndex++}`);
      values.push(estado);
    }

    if (fields.length === 0) {
      return res.status(400).json({ error: 'No hay campos para actualizar' });
    }

    values.push(id);
    const result = await pool.query(
      `UPDATE candidatos SET ${fields.join(', ')} WHERE id = $${paramIndex} RETURNING *`,
      values
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Candidato no encontrado' });
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error('Error actualizando candidato:', err);
    if (err.code === '23505') {
      const field = err.constraint?.includes('rut') ? 'RUT' : 'email';
      return res.status(409).json({ error: `El ${field} ya está registrado` });
    }
    if (err.code === '23502') {
      return res.status(400).json({ error: 'Campo obligatorio no puede ser nulo' });
    }
    res.status(500).json({ error: 'Error interno' });
  }
});

/**
 * @swagger
 * /candidatos/{id}:
 *   delete:
 *     summary: Eliminar candidato (soft delete recomendado)
 *     tags: [Candidatos]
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
 *         description: Candidato eliminado
 *       404:
 *         description: No encontrado
 */
router.delete('/:id', authenticate, requireRole('admin'), async (req, res) => {
  try {
    const { id } = req.params;
    // Soft delete: agregar columna deleted_at o actualizar estado
    const result = await pool.query(
      `UPDATE candidatos SET estado = 'Eliminado' WHERE id = $1 RETURNING *`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Candidato no encontrado' });
    }

    res.json({ message: 'Candidato eliminado (soft delete)' });
  } catch (err) {
    console.error('Error eliminando candidato:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

export default router;