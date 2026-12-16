// Rutas de Ofertas (CRUD para analista/admin)
// Registradas desde createApp(pool) - pool disponible por closure

import { verifyToken, requireRole } from '../middleware/auth.js';

const VALID_ESTADOS = ['borrador', 'publicada', 'cerrada'];
const VALID_MODALIDADES = ['presencial', 'hibrido', 'remoto'];

export function registerOfertasRoutes(app, pool) {
  // ============================================
  // GET /api/ofertas - Listar ofertas con filtros y paginación
  // ============================================
  app.get('/api/ofertas', verifyToken, requireRole('analista', 'admin'), async (req, res) => {
    try {
      const { search, estado, page = 1, limit = 20 } = req.query;
      const pageNum = Math.max(1, parseInt(page));
      const limitNum = Math.min(100, Math.max(1, parseInt(limit)));
      const offset = (pageNum - 1) * limitNum;

      let query = `
        SELECT o.*, u.nombre as creador_nombre
        FROM ofertas o
        LEFT JOIN usuarios u ON o.creado_por = u.id
      `;
      const params = [];
      const conditions = [];

      if (search) {
        params.push(`%${search}%`);
        conditions.push(`(o.titulo ILIKE $${params.length} OR o.descripcion ILIKE $${params.length})`);
      }

      if (estado && VALID_ESTADOS.includes(estado)) {
        params.push(estado);
        conditions.push(`o.estado = $${params.length}`);
      }

      if (conditions.length > 0) {
        query += ' WHERE ' + conditions.join(' AND ');
      }

      query += ' ORDER BY o.created_at DESC';

      // Count total
      let countQuery = 'SELECT COUNT(*) FROM ofertas o';
      if (conditions.length > 0) {
        countQuery += ' WHERE ' + conditions.join(' AND ');
      }
      const countResult = await pool.query(countQuery, params);
      const total = parseInt(countResult.rows[0].count);

      // Add pagination
      params.push(limitNum, offset);
      query += ` LIMIT $${params.length - 1} OFFSET $${params.length}`;

      const result = await pool.query(query, params);

      res.json({
        data: result.rows,
        pagination: {
          page: pageNum,
          limit: limitNum,
          total,
          totalPages: Math.ceil(total / limitNum)
        }
      });
    } catch (error) {
      console.error('Error al listar ofertas:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // ============================================
  // POST /api/ofertas - Crear nueva oferta
  // ============================================
  app.post('/api/ofertas', verifyToken, requireRole('analista', 'admin'), async (req, res) => {
    try {
      const { titulo, descripcion, requisitos, ubicacion, modalidad, tipo_contrato, cupos, estado, fecha_cierre } = req.body;

      // Validaciones
      if (!titulo || !titulo.trim()) {
        return res.status(400).json({ error: 'El título es obligatorio' });
      }

      if (modalidad && !VALID_MODALIDADES.includes(modalidad)) {
        return res.status(400).json({ error: 'Modalidad inválida', validModaldades: VALID_MODALIDADES });
      }

      if (estado && !VALID_ESTADOS.includes(estado)) {
        return res.status(400).json({ error: 'Estado inválido', validEstados: VALID_ESTADOS });
      }

      if (cupos !== undefined && (!Number.isInteger(cupos) || cupos < 1)) {
        return res.status(400).json({ error: 'Cupos debe ser un entero positivo' });
      }

      const now = new Date();
      const fechaPublicacion = (estado === 'publicada') ? now : null;

      const result = await pool.query(
        `INSERT INTO ofertas (titulo, descripcion, requisitos, ubicacion, modalidad, tipo_contrato, cupos, estado, fecha_publicacion, fecha_cierre, creado_por)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
         RETURNING *`,
        [
          titulo.trim(),
          descripcion?.trim() || null,
          requisitos?.trim() || null,
          ubicacion?.trim() || null,
          modalidad || null,
          tipo_contrato?.trim() || null,
          cupos || 1,
          estado || 'borrador',
          fechaPublicacion,
          fecha_cierre || null,
          req.user.sub // user ID from JWT
        ]
      );

      res.status(201).json(result.rows[0]);
    } catch (error) {
      console.error('Error al crear oferta:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // ============================================
  // GET /api/ofertas/:id - Obtener oferta por ID
  // ============================================
  app.get('/api/ofertas/:id', verifyToken, requireRole('analista', 'admin'), async (req, res) => {
    try {
      const { id } = req.params;
      const result = await pool.query(
        `SELECT o.*, u.nombre as creador_nombre
         FROM ofertas o
         LEFT JOIN usuarios u ON o.creado_por = u.id
         WHERE o.id = $1`,
        [id]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({ error: 'Oferta no encontrada' });
      }

      res.json(result.rows[0]);
    } catch (error) {
      console.error('Error al obtener oferta:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // ============================================
  // PUT /api/ofertas/:id - Actualizar oferta
  // ============================================
  app.put('/api/ofertas/:id', verifyToken, requireRole('analista', 'admin'), async (req, res) => {
    try {
      const { id } = req.params;
      const { titulo, descripcion, requisitos, ubicacion, modalidad, tipo_contrato, cupos, estado, fecha_cierre } = req.body;

      // Validaciones
      if (modalidad && !VALID_MODALIDADES.includes(modalidad)) {
        return res.status(400).json({ error: 'Modalidad inválida', validModaldades: VALID_MODALIDADES });
      }

      if (estado && !VALID_ESTADOS.includes(estado)) {
        return res.status(400).json({ error: 'Estado inválido', validEstados: VALID_ESTADOS });
      }

      if (cupos !== undefined && (!Number.isInteger(cupos) || cupos < 1)) {
        return res.status(400).json({ error: 'Cupos debe ser un entero positivo' });
      }

      // Get current oferta to check state transitions
      const currentResult = await pool.query('SELECT * FROM ofertas WHERE id = $1', [id]);
      if (currentResult.rows.length === 0) {
        return res.status(404).json({ error: 'Oferta no encontrada' });
      }
      const current = currentResult.rows[0];

      const updates = [];
      const values = [];
      let paramIndex = 1;

      if (titulo !== undefined) {
        if (!titulo.trim()) return res.status(400).json({ error: 'El título no puede estar vacío' });
        updates.push(`titulo = $${paramIndex++}`);
        values.push(titulo.trim());
      }
      if (descripcion !== undefined) {
        updates.push(`descripcion = $${paramIndex++}`);
        values.push(descripcion?.trim() || null);
      }
      if (requisitos !== undefined) {
        updates.push(`requisitos = $${paramIndex++}`);
        values.push(requisitos?.trim() || null);
      }
      if (ubicacion !== undefined) {
        updates.push(`ubicacion = $${paramIndex++}`);
        values.push(ubicacion?.trim() || null);
      }
      if (modalidad !== undefined) {
        updates.push(`modalidad = $${paramIndex++}`);
        values.push(modalidad);
      }
      if (tipo_contrato !== undefined) {
        updates.push(`tipo_contrato = $${paramIndex++}`);
        values.push(tipo_contrato?.trim() || null);
      }
      if (cupos !== undefined) {
        updates.push(`cupos = $${paramIndex++}`);
        values.push(cupos);
      }
      if (fecha_cierre !== undefined) {
        updates.push(`fecha_cierre = $${paramIndex++}`);
        values.push(fecha_cierre || null);
      }

      // Handle estado change with fecha_publicacion logic
      if (estado !== undefined && estado !== current.estado) {
        if (!VALID_ESTADOS.includes(estado)) {
          return res.status(400).json({ error: 'Estado inválido', validEstados: VALID_ESTADOS });
        }
        updates.push(`estado = $${paramIndex++}`);
        values.push(estado);

        // Set fecha_publicacion when publishing
        if (estado === 'publicada' && current.estado !== 'publicada') {
          updates.push(`fecha_publicacion = $${paramIndex++}`);
          values.push(new Date());
        }
        // Clear fecha_publicacion when unpublishing
        if (estado === 'borrador' && current.estado === 'publicada') {
          updates.push(`fecha_publicacion = $${paramIndex++}`);
          values.push(null);
        }
      }

      if (updates.length === 0) {
        return res.status(400).json({ error: 'No hay campos para actualizar' });
      }

      updates.push(`updated_at = NOW()`);
      values.push(id);

      const result = await pool.query(
        `UPDATE ofertas SET ${updates.join(', ')} WHERE id = $${paramIndex} RETURNING *`,
        values
      );

      res.json(result.rows[0]);
    } catch (error) {
      console.error('Error al actualizar oferta:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // ============================================
  // DELETE /api/ofertas/:id - Eliminar oferta
  // ============================================
  app.delete('/api/ofertas/:id', verifyToken, requireRole('analista', 'admin'), async (req, res) => {
    try {
      const { id } = req.params;
      const result = await pool.query(
        'DELETE FROM ofertas WHERE id = $1 RETURNING *',
        [id]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({ error: 'Oferta no encontrada' });
      }

      res.json({ success: true, message: 'Oferta eliminada correctamente' });
    } catch (error) {
      console.error('Error al eliminar oferta:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // ============================================
  // PUT /api/ofertas/:id/publicar - Publicar oferta
  // ============================================
  app.put('/api/ofertas/:id/publicar', verifyToken, requireRole('analista', 'admin'), async (req, res) => {
    try {
      const { id } = req.params;

      const currentResult = await pool.query('SELECT * FROM ofertas WHERE id = $1', [id]);
      if (currentResult.rows.length === 0) {
        return res.status(404).json({ error: 'Oferta no encontrada' });
      }
      const current = currentResult.rows[0];

      if (current.estado === 'publicada') {
        return res.status(400).json({ error: 'La oferta ya está publicada' });
      }

      if (current.estado === 'cerrada') {
        return res.status(400).json({ error: 'No se puede publicar una oferta cerrada' });
      }

      const now = new Date();
      const result = await pool.query(
        `UPDATE ofertas SET estado = 'publicada', fecha_publicacion = $1, updated_at = NOW() WHERE id = $2 RETURNING *`,
        [now, id]
      );

      res.json(result.rows[0]);
    } catch (error) {
      console.error('Error al publicar oferta:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // ============================================
  // PUT /api/ofertas/:id/despublicar - Despublicar oferta
  // ============================================
  app.put('/api/ofertas/:id/despublicar', verifyToken, requireRole('analista', 'admin'), async (req, res) => {
    try {
      const { id } = req.params;

      const currentResult = await pool.query('SELECT * FROM ofertas WHERE id = $1', [id]);
      if (currentResult.rows.length === 0) {
        return res.status(404).json({ error: 'Oferta no encontrada' });
      }
      const current = currentResult.rows[0];

      if (current.estado !== 'publicada') {
        return res.status(400).json({ error: 'Solo se pueden despublicar ofertas publicadas' });
      }

      const result = await pool.query(
        `UPDATE ofertas SET estado = 'borrador', fecha_publicacion = NULL, updated_at = NOW() WHERE id = $1 RETURNING *`,
        [id]
      );

      res.json(result.rows[0]);
    } catch (error) {
      console.error('Error al despublicar oferta:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // ============================================
  // PUT /api/ofertas/:id/cerrar - Cerrar oferta
  // ============================================
  app.put('/api/ofertas/:id/cerrar', verifyToken, requireRole('analista', 'admin'), async (req, res) => {
    try {
      const { id } = req.params;

      const currentResult = await pool.query('SELECT * FROM ofertas WHERE id = $1', [id]);
      if (currentResult.rows.length === 0) {
        return res.status(404).json({ error: 'Oferta no encontrada' });
      }
      const current = currentResult.rows[0];

      if (current.estado === 'cerrada') {
        return res.status(400).json({ error: 'La oferta ya está cerrada' });
      }

      const result = await pool.query(
        `UPDATE ofertas SET estado = 'cerrada', updated_at = NOW() WHERE id = $1 RETURNING *`,
        [id]
      );

      res.json(result.rows[0]);
    } catch (error) {
      console.error('Error al cerrar oferta:', error);
      res.status(500).json({ error: error.message });
    }
  });
}