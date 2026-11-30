/**
 * Middleware de validación de requests
 */

export function validateRequired(fields) {
  return (req, res, next) => {
    const missing = fields.filter(field => {
      const value = req.body[field];
      return value === undefined || value === null || value === '';
    });

    if (missing.length > 0) {
      return res.status(400).json({
        error: `Campos obligatorios faltantes: ${missing.join(', ')}`
      });
    }
    next();
  };
}

export function validateEmail(field = 'email') {
  return (req, res, next) => {
    const email = req.body[field];
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (email && !emailRegex.test(email)) {
      return res.status(400).json({ error: `Formato de email inválido en campo ${field}` });
    }
    next();
  };
}

export function validateRUT(field = 'rut') {
  return (req, res, next) => {
    const rut = req.body[field];
    // RUT chileno: 12.345.678-9 o 12345678-9
    const rutRegex = /^\d{1,2}\.?\d{3}\.?\d{3}[-][0-9kK]{1}$/;
    if (rut && !rutRegex.test(rut)) {
      return res.status(400).json({ error: `Formato de RUT inválido en campo ${field}. Use: 12.345.678-9` });
    }
    next();
  };
}

export function validateEnum(field, allowedValues) {
  return (req, res, next) => {
    const value = req.body[field];
    if (value && !allowedValues.includes(value)) {
      return res.status(400).json({
        error: `Valor inválido para ${field}. Valores permitidos: ${allowedValues.join(', ')}`
      });
    }
    next();
  };
}

export function validatePositiveInteger(field) {
  return (req, res, next) => {
    const value = req.body[field];
    if (value !== undefined && (!Number.isInteger(Number(value)) || Number(value) <= 0)) {
      return res.status(400).json({ error: `${field} debe ser un entero positivo` });
    }
    next();
  };
}