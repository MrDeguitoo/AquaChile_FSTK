import { verifyAccessToken } from '../services/auth.js';

export function verifyToken(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Token de acceso requerido' });
  }

  const token = authHeader.slice(7);
  verifyAccessToken(token)
    .then(payload => {
      if (!payload) {
        return res.status(401).json({ error: 'Token inválido o expirado' });
      }
      req.user = payload; // { sub, email, rol, nombre }
      next();
    })
    .catch(() => {
      res.status(401).json({ error: 'Token inválido o expirado' });
    });
}

export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'No autenticado' });
    }
    if (!allowedRoles.includes(req.user.rol)) {
      return res.status(403).json({ error: 'Permisos insuficientes' });
    }
    next();
  };
}

export function optionalAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.slice(7);
    verifyAccessToken(token)
      .then(payload => {
        if (payload) req.user = payload;
        next();
      })
      .catch(() => next());
  } else {
    next();
  }
}