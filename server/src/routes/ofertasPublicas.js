// Rutas públicas de Ofertas (sin autenticación requerida)
// Registradas desde createApp(pool) - pool disponible por closure

const VALID_MODALIDADES = ['presencial', 'hibrido', 'remoto'];

export function registerOfertasPublicasRoutes(app, pool) {
  // ============================================
  // GET /api/ofertas/publicas - Listar ofertas publicadas con filtros y paginación
  // ============================================
  app.get('/api/ofertas/publicas', async (req, res) => {
    try {
      const { search, ubicacion, modalidad, tipo_contrato, page = 1, limit = 20 } = req.query;
      const pageNum = Math.max(1, parseInt(page));
      const limitNum = Math.min(100, Math.max(1, parseInt(limit)));
      const offset = (pageNum - 1) * limitNum;

      let query = `
        SELECT o.*
        FROM ofertas o
      `;
      const params = [];
      const conditions = [];

      // Solo ofertas publicadas y vigentes
      conditions.push(`o.estado = 'publicada'`);
      conditions.push(`o.fecha_publicacion <= NOW()`);
      conditions.push(`(o.fecha_cierre IS NULL OR o.fecha_cierre > NOW())`);

      if (search) {
        params.push(`%${search}%`);
        conditions.push(`(o.titulo ILIKE $${params.length} OR o.descripcion ILIKE $${params.length})`);
      }

      if (ubicacion) {
        params.push(`%${ubicacion}%`);
        conditions.push(`o.ubicacion ILIKE $${params.length}`);
      }

      if (modalidad && VALID_MODALIDADES.includes(modalidad)) {
        params.push(modalidad);
        conditions.push(`o.modalidad = $${params.length}`);
      }

      if (tipo_contrato) {
        params.push(`%${tipo_contrato}%`);
        conditions.push(`o.tipo_contrato ILIKE $${params.length}`);
      }

      if (conditions.length > 0) {
        query += ' WHERE ' + conditions.join(' AND ');
      }

      query += ' ORDER BY o.fecha_publicacion DESC';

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
      console.error('Error al listar ofertas públicas:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // ============================================
  // GET /api/ofertas/publicas/:id - Obtener oferta publicada por ID
  // ============================================
  app.get('/api/ofertas/publicas/:id', async (req, res) => {
    try {
      const { id } = req.params;

      const result = await pool.query(
        `SELECT o.*
         FROM ofertas o
         WHERE o.id = $1
           AND o.estado = 'publicada'
           AND o.fecha_publicacion <= NOW()
           AND (o.fecha_cierre IS NULL OR o.fecha_cierre > NOW())`,
        [id]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({ error: 'Oferta no encontrada o no disponible' });
      }

      res.json(result.rows[0]);
    } catch (error) {
      console.error('Error al obtener oferta pública:', error);
      res.status(500).json({ error: error.message });
    }
  });
}