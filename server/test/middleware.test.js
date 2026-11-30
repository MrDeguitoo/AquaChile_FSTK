import { describe, it, expect, vi } from 'vitest';
import multer from 'multer';
import { errorHandler } from '../src/middleware/errorHandler.js';

describe('Middleware: errorHandler', () => {
  let mockReq, mockRes, mockNext;

  beforeEach(() => {
    mockReq = {};
    mockRes = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn().mockReturnThis(),
    };
    mockNext = vi.fn();
  });

  it('should handle multer LIMIT_FILE_SIZE error', () => {
    const err = new multer.MulterError('LIMIT_FILE_SIZE');
    errorHandler(err, mockReq, mockRes, mockNext);
    expect(mockRes.status).toHaveBeenCalledWith(400);
    expect(mockRes.json).toHaveBeenCalledWith({ error: 'Archivo demasiado grande. Máximo 5 MB' });
  });

  it('should handle multer LIMIT_FILE_COUNT error', () => {
    const err = new multer.MulterError('LIMIT_FILE_COUNT');
    errorHandler(err, mockReq, mockRes, mockNext);
    expect(mockRes.status).toHaveBeenCalledWith(400);
    expect(mockRes.json).toHaveBeenCalledWith({ error: 'Demasiados archivos' });
  });

  it('should handle generic multer error', () => {
    const err = new multer.MulterError('UNEXPECTED_FIELD');
    errorHandler(err, mockReq, mockRes, mockNext);
    expect(mockRes.status).toHaveBeenCalledWith(400);
    expect(mockRes.json).toHaveBeenCalledWith({ error: err.message });
  });

  it('should handle file format validation error', () => {
    const err = new Error('Formato no permitido. Solo .pdf, .doc, .docx');
    errorHandler(err, mockReq, mockRes, mockNext);
    expect(mockRes.status).toHaveBeenCalledWith(400);
    expect(mockRes.json).toHaveBeenCalledWith({ error: err.message });
  });

  it('should handle PostgreSQL unique violation (23505) for email', () => {
    const err = { code: '23505', constraint: 'usuarios_email_key' };
    errorHandler(err, mockReq, mockRes, mockNext);
    expect(mockRes.status).toHaveBeenCalledWith(409);
    expect(mockRes.json).toHaveBeenCalledWith({ error: 'El email ya está registrado' });
  });

  it('should handle PostgreSQL unique violation (23505) for rut', () => {
    const err = { code: '23505', constraint: 'candidatos_rut_key' };
    errorHandler(err, mockReq, mockRes, mockNext);
    expect(mockRes.status).toHaveBeenCalledWith(409);
    expect(mockRes.json).toHaveBeenCalledWith({ error: 'El RUT ya está registrado' });
  });

  it('should handle PostgreSQL unique violation (23505) generic', () => {
    const err = { code: '23505', constraint: 'other_unique' };
    errorHandler(err, mockReq, mockRes, mockNext);
    expect(mockRes.status).toHaveBeenCalledWith(409);
    expect(mockRes.json).toHaveBeenCalledWith({ error: 'El campo único ya está registrado' });
  });

  it('should handle PostgreSQL foreign key violation (23503)', () => {
    const err = { code: '23503' };
    errorHandler(err, mockReq, mockRes, mockNext);
    expect(mockRes.status).toHaveBeenCalledWith(400);
    expect(mockRes.json).toHaveBeenCalledWith({ error: 'Referencia inválida: el recurso relacionado no existe' });
  });

  it('should handle PostgreSQL check violation (23514)', () => {
    const err = { code: '23514' };
    errorHandler(err, mockReq, mockRes, mockNext);
    expect(mockRes.status).toHaveBeenCalledWith(400);
    expect(mockRes.json).toHaveBeenCalledWith({ error: 'Dato no cumple restricción de validación' });
  });

  it('should handle PostgreSQL undefined table (42P01)', () => {
    const err = { code: '42P01' };
    errorHandler(err, mockReq, mockRes, mockNext);
    expect(mockRes.status).toHaveBeenCalledWith(500);
    expect(mockRes.json).toHaveBeenCalledWith({ error: 'Tabla no encontrada. Ejecutar migraciones.' });
  });

  it('should handle JWT JsonWebTokenError', () => {
    const err = { name: 'JsonWebTokenError', message: 'invalid signature' };
    errorHandler(err, mockReq, mockRes, mockNext);
    expect(mockRes.status).toHaveBeenCalledWith(401);
    expect(mockRes.json).toHaveBeenCalledWith({ error: 'Token inválido' });
  });

  it('should handle JWT TokenExpiredError', () => {
    const err = { name: 'TokenExpiredError', message: 'jwt expired' };
    errorHandler(err, mockReq, mockRes, mockNext);
    expect(mockRes.status).toHaveBeenCalledWith(401);
    expect(mockRes.json).toHaveBeenCalledWith({ error: 'Token expirado' });
  });

  it('should handle generic error with status', () => {
    const err = { status: 422, message: 'Validation failed' };
    errorHandler(err, mockReq, mockRes, mockNext);
    expect(mockRes.status).toHaveBeenCalledWith(422);
    expect(mockRes.json).toHaveBeenCalledWith({ error: 'Validation failed' });
  });

  it('should handle generic error with statusCode', () => {
    const err = { statusCode: 400, message: 'Bad request' };
    errorHandler(err, mockReq, mockRes, mockNext);
    expect(mockRes.status).toHaveBeenCalledWith(400);
    expect(mockRes.json).toHaveBeenCalledWith({ error: 'Bad request' });
  });

  it('should handle generic error default 500', () => {
    const err = new Error('Something went wrong');
    errorHandler(err, mockReq, mockRes, mockNext);
    expect(mockRes.status).toHaveBeenCalledWith(500);
    expect(mockRes.json).toHaveBeenCalledWith({ error: 'Something went wrong' });
  });

  it('should include stack in development', () => {
    const originalEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'development';
    const err = new Error('Test error');
    errorHandler(err, mockReq, mockRes, mockNext);
    expect(mockRes.json).toHaveBeenCalledWith(expect.objectContaining({ stack: expect.any(String) }));
    process.env.NODE_ENV = originalEnv;
  });
});