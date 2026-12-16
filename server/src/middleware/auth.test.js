import { describe, it, expect, vi, beforeEach } from 'vitest';
import { verifyToken, requireRole, optionalAuth } from './auth.js';
import { verifyAccessToken } from '../services/auth.js';

// Mock verifyAccessToken
vi.mock('../services/auth.js', () => ({
  verifyAccessToken: vi.fn(),
}));

describe('Auth Middleware - Unit Tests', () => {
  let req, res, next;

  beforeEach(() => {
    vi.clearAllMocks();
    req = {
      headers: {},
      user: undefined,
    };
    res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn().mockReturnThis(),
    };
    next = vi.fn();
  });

  describe('verifyToken', () => {
    it('debe responder 401 si falta Authorization header', async () => {
      req.headers = {};
      await verifyToken(req, res, next);
      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({ error: 'Token de acceso requerido' });
      expect(next).not.toHaveBeenCalled();
    });

    it('debe responder 401 si Authorization no empieza con Bearer', async () => {
      req.headers = { authorization: 'Basic token' };
      await verifyToken(req, res, next);
      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({ error: 'Token de acceso requerido' });
      expect(next).not.toHaveBeenCalled();
    });

    it('debe responder 401 si token es inválido (verifyAccessToken retorna null)', async () => {
      req.headers = { authorization: 'Bearer invalid-token' };
      verifyAccessToken.mockResolvedValue(null);
      await verifyToken(req, res, next);
      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({ error: 'Token inválido o expirado' });
      expect(next).not.toHaveBeenCalled();
    });

    it('debe responder 401 si verifyAccessToken lanza error (catch branch)', async () => {
      req.headers = { authorization: 'Bearer token-that-throws' };
      verifyAccessToken.mockRejectedValue(new Error('Token expired'));
      // verifyToken doesn't return a promise, so we need to wait for the microtask queue
      verifyToken(req, res, next);
      await new Promise(resolve => setImmediate(resolve));
      // The catch block calls res.status(401).json() but doesn't call next
      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({ error: 'Token inválido o expirado' });
      expect(next).not.toHaveBeenCalled();
    });

    it('debe adjuntar user y llamar next si token válido', async () => {
      req.headers = { authorization: 'Bearer valid-token' };
      const payload = { sub: '1', email: 'test@test.cl', rol: 'analista', nombre: 'Test' };
      verifyAccessToken.mockResolvedValue(payload);
      await verifyToken(req, res, next);
      expect(req.user).toEqual(payload);
      expect(next).toHaveBeenCalled();
      expect(res.status).not.toHaveBeenCalled();
    });
  });

  describe('requireRole', () => {
    it('debe responder 401 si no hay usuario autenticado', async () => {
      req.user = undefined;
      const middleware = requireRole('admin');
      await middleware(req, res, next);
      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({ error: 'No autenticado' });
      expect(next).not.toHaveBeenCalled();
    });

    it('debe responder 403 si rol no está permitido', async () => {
      req.user = { sub: '1', email: 'test@test.cl', rol: 'analista', nombre: 'Test' };
      const middleware = requireRole('admin', 'evaluador');
      await middleware(req, res, next);
      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith({ error: 'Permisos insuficientes' });
      expect(next).not.toHaveBeenCalled();
    });

    it('debe llamar next si rol está permitido', async () => {
      req.user = { sub: '1', email: 'test@test.cl', rol: 'admin', nombre: 'Test' };
      const middleware = requireRole('admin', 'analista');
      await middleware(req, res, next);
      expect(next).toHaveBeenCalled();
      expect(res.status).not.toHaveBeenCalled();
    });

    it('debe permitir múltiples roles permitidos', async () => {
      req.user = { sub: '1', email: 'test@test.cl', rol: 'evaluador', nombre: 'Test' };
      const middleware = requireRole('admin', 'analista', 'evaluador');
      await middleware(req, res, next);
      expect(next).toHaveBeenCalled();
      expect(res.status).not.toHaveBeenCalled();
    });
  });

  describe('optionalAuth', () => {
    it('debe llamar next sin adjuntar user si no hay token', async () => {
      req.headers = {};
      await optionalAuth(req, res, next);
      expect(next).toHaveBeenCalled();
      expect(req.user).toBeUndefined();
      expect(res.status).not.toHaveBeenCalled();
    });

    it('debe llamar next sin adjuntar user si Authorization no es Bearer', async () => {
      req.headers = { authorization: 'Basic token' };
      await optionalAuth(req, res, next);
      expect(next).toHaveBeenCalled();
      expect(req.user).toBeUndefined();
      expect(res.status).not.toHaveBeenCalled();
    });

    it('debe adjuntar user y llamar next si token válido', async () => {
      req.headers = { authorization: 'Bearer valid-token' };
      const payload = { sub: '1', email: 'test@test.cl', rol: 'analista', nombre: 'Test' };
      verifyAccessToken.mockResolvedValue(payload);
      await optionalAuth(req, res, next);
      expect(req.user).toEqual(payload);
      expect(next).toHaveBeenCalled();
      expect(res.status).not.toHaveBeenCalled();
    });

    it('debe llamar next sin adjuntar user si verifyAccessToken retorna null', async () => {
      req.headers = { authorization: 'Bearer invalid-token' };
      verifyAccessToken.mockResolvedValue(null);
      await optionalAuth(req, res, next);
      expect(req.user).toBeUndefined();
      expect(next).toHaveBeenCalled();
      expect(res.status).not.toHaveBeenCalled();
    });

    it('debe llamar next sin adjuntar user si verifyAccessToken lanza error (catch branch)', async () => {
      req.headers = { authorization: 'Bearer token-that-throws' };
      verifyAccessToken.mockRejectedValue(new Error('Token expired'));
      // optionalAuth doesn't return a promise, so we need to wait for the microtask queue
      optionalAuth(req, res, next);
      await new Promise(resolve => setImmediate(resolve));
      // The catch block calls next() but doesn't call res.status
      expect(req.user).toBeUndefined();
      expect(next).toHaveBeenCalled();
      expect(res.status).not.toHaveBeenCalled();
    });
  });
});