import multer from 'multer';

/**
 * Middleware centralizado de manejo de errores
 */
export function errorHandler(err, req, res, next) {
  console.error('❌ Error:', err);

  // Errores de multer (subida de archivos)
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'Archivo demasiado grande. Máximo 5 MB' });
    }
    if (err.code === 'LIMIT_FILE_COUNT') {
      return res.status(400).json({ error: 'Demasiados archivos' });
    }
    return res.status(400).json({ error: err.message });
  }

  // Errores de validación de archivos
  if (err.message && err.message.includes('Formato no permitido')) {
    return res.status(400).json({ error: err.message });
  }

  // Errores de base de datos PostgreSQL
  if (err.code) {
    switch (err.code) {
      case '23505': // unique_violation
        const field = err.constraint?.includes('email') ? 'email' :
                      err.constraint?.includes('rut') ? 'RUT' :
                      'campo único';
        return res.status(409).json({ error: `El ${field} ya está registrado` });
      case '23503': // foreign_key_violation
        return res.status(400).json({ error: 'Referencia inválida: el recurso relacionado no existe' });
      case '23514': // check_violation
        return res.status(400).json({ error: 'Dato no cumple restricción de validación' });
      case '42P01': // undefined_table
        return res.status(500).json({ error: 'Tabla no encontrada. Ejecutar migraciones.' });
      default:
        console.error('DB Error:', err.code, err.message);
    }
  }

  // Errores de JWT
  if (err.name === 'JsonWebTokenError') {
    return res.status(401).json({ error: 'Token inválido' });
  }
  if (err.name === 'TokenExpiredError') {
    return res.status(401).json({ error: 'Token expirado' });
  }

  // Error genérico
  const status = err.status || err.statusCode || 500;
  const message = err.message || 'Error interno del servidor';

  res.status(status).json({
    error: message,
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
}