import { describe, it, expect, beforeEach, vi } from 'vitest';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { testPool } from './setup.js';

// Importar funciones de auth (usando rutas relativas al servidor)
import {
  generateAccessToken,
  generateRefreshToken,
  verifyToken,
  JWT_SECRET
} from '../src/middleware/auth.js';

describe('Auth Middleware', () => {
  const testUser = { id: 1, email: 'test@aquachile.cl', rol: 'analista' };

  describe('generateAccessToken', () => {
    it('should generate a valid JWT', () => {
      const token = generateAccessToken(testUser);
      expect(token).toBeDefined();
      expect(typeof token).toBe('string');
      expect(token.split('.').length).toBe(3);
    });

    it('should include user payload', () => {
      const token = generateAccessToken(testUser);
      const decoded = verifyToken(token);
      expect(decoded).toEqual(expect.objectContaining({
        id: testUser.id,
        email: testUser.email,
        rol: testUser.rol
      }));
    });
  });

  describe('generateRefreshToken', () => {
    it('should generate a refresh token with type', () => {
      const token = generateRefreshToken(testUser);
      const decoded = verifyToken(token);
      expect(decoded).toEqual(expect.objectContaining({
        id: testUser.id,
        type: 'refresh'
      }));
    });
  });

  describe('verifyToken', () => {
    it('should return null for invalid token', () => {
      const result = verifyToken('invalid.token.here');
      expect(result).toBeNull();
    });

    it('should return null for expired token', () => {
      const expiredToken = jwt.sign(
        { id: 1, exp: Math.floor(Date.now() / 1000) - 3600 },
        JWT_SECRET
      );
      const result = verifyToken(expiredToken);
      expect(result).toBeNull();
    });
  });
});

describe('Password Hashing', () => {
  it('should hash and verify password', async () => {
    const password = 'miPassword123';
    const hash = await bcrypt.hash(password, 10);

    const valid = await bcrypt.compare(password, hash);
    expect(valid).toBe(true);

    const invalid = await bcrypt.compare('wrongPassword', hash);
    expect(invalid).toBe(false);
  });

  it('should produce different hashes for same password', async () => {
    const password = 'samePassword';
    const hash1 = await bcrypt.hash(password, 10);
    const hash2 = await bcrypt.hash(password, 10);
    expect(hash1).not.toBe(hash2);
  });
});

describe('Database: Usuarios', () => {
  beforeEach(async () => {
    // Insertar usuario de prueba
    const hash = await bcrypt.hash('123456', 10);
    await testPool.query(
      `INSERT INTO usuarios (nombre, email, password, rol) VALUES ($1, $2, $3, $4)`,
      ['Test User', 'test@aquachile.cl', hash, 'analista']
    );
  });

  it('should find user by email', async () => {
    const result = await testPool.query(
      'SELECT * FROM usuarios WHERE email = $1',
      ['test@aquachile.cl']
    );
    expect(result.rows.length).toBe(1);
    expect(result.rows[0].email).toBe('test@aquachile.cl');
    expect(result.rows[0].rol).toBe('analista');
  });

  it('should verify password with bcrypt', async () => {
    const result = await testPool.query(
      'SELECT password FROM usuarios WHERE email = $1',
      ['test@aquachile.cl']
    );
    const valid = await bcrypt.compare('123456', result.rows[0].password);
    expect(valid).toBe(true);
  });
});

describe('Database: Ofertas', () => {
  beforeEach(async () => {
    await testPool.query(`
      INSERT INTO ofertas (cargo, categoria, ubicacion, modalidad, cupos, descripcion, funciones, requisitos, beneficios, sueldo_rango, publicada)
      VALUES ('Test Cargo', 'Test Categoria', 'Test Ubicacion', 'presencial', 1, 'Desc', 'Func', 'Req', 'Ben', '$1000', true)
    `);
  });

  it('should create and retrieve oferta', async () => {
    const result = await testPool.query('SELECT * FROM ofertas WHERE publicada = true');
    expect(result.rows.length).toBe(1);
    expect(result.rows[0].cargo).toBe('Test Cargo');
    expect(result.rows[0].modalidad).toBe('presencial');
  });
});

describe('Database: Postulaciones', () => {
  beforeEach(async () => {
    // Crear oferta primero
    const ofertaResult = await testPool.query(`
      INSERT INTO ofertas (cargo, categoria, ubicacion, modalidad, cupos, descripcion, funciones, requisitos, beneficios, sueldo_rango, publicada)
      VALUES ('Test', 'Cat', 'Ubi', 'presencial', 1, 'D', 'F', 'R', 'B', '$1', true)
      RETURNING id
    `);
    const ofertaId = ofertaResult.rows[0].id;

    await testPool.query(`
      INSERT INTO postulaciones (oferta_id, rut, nombre, email, telefono, estado)
      VALUES ($1, '20.111.222-3', 'Pedro', 'pedro@test.cl', '+56912345678', 'Recibida')
    `, [ofertaId]);
  });

  it('should enforce unique constraint on oferta_id + rut', async () => {
    const ofertaResult = await testPool.query('SELECT id FROM ofertas LIMIT 1');
    const ofertaId = ofertaResult.rows[0].id;

    await testPool.query(`
      INSERT INTO postulaciones (oferta_id, rut, nombre, email, telefono)
      VALUES ($1, '20.111.222-3', 'Pedro', 'pedro@test.cl', '+56912345678')
    `, [ofertaId]);

    // Segunda inserción con mismo RUT y oferta debe fallar
    await expect(testPool.query(`
      INSERT INTO postulaciones (oferta_id, rut, nombre, email, telefono)
      VALUES ($1, '20.111.222-3', 'Pedro', 'pedro@test.cl', '+56912345678')
    `, [ofertaId])).rejects.toThrow();
  });
});