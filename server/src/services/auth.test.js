import { describe, it, expect, vi, beforeEach } from 'vitest';
import bcrypt from 'bcryptjs';

// Mock pg pool
const mockPool = {
  query: vi.fn(),
};

vi.mock('pg', () => ({
  default: {
    Pool: vi.fn(() => mockPool),
  },
  Pool: vi.fn(() => mockPool),
}));

// Mock jsonwebtoken for auth service tests
vi.mock('jsonwebtoken', () => ({
  default: {
    sign: vi.fn((payload, secret, options) => `mock-token-${JSON.stringify(payload)}`),
    verify: vi.fn((token, secret) => {
      if (token === 'invalid-token') throw new Error('Invalid token');
      if (token?.includes('refresh')) return { sub: '1', type: 'refresh' };
      return { sub: '1', email: 'test@test.cl', rol: 'admin', nombre: 'Test' };
    }),
    decode: vi.fn((token) => ({ sub: '1' })),
  },
  sign: vi.fn((payload, secret, options) => `mock-token-${JSON.stringify(payload)}`),
  verify: vi.fn((token, secret) => {
    if (token === 'invalid-token') throw new Error('Invalid token');
    if (token?.includes('refresh')) return { sub: '1', type: 'refresh' };
    return { sub: '1', email: 'test@test.cl', rol: 'admin', nombre: 'Test' };
  }),
}));

describe('Services Auth - hashPassword, comparePassword, tokens, refresh tokens', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    mockPool.query.mockReset();
    process.env.JWT_SECRET = 'test-secret';
    process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';
    process.env.ACCESS_TOKEN_TTL = '15m';
    process.env.REFRESH_TOKEN_TTL = '7d';
  });

  it('debe hashear y comparar contraseñas', async () => {
    const { hashPassword, comparePassword } = await import('./auth.js');
    const password = 'testPassword123';
    const hash = await hashPassword(password);
    expect(hash).not.toBe(password);
    expect(await comparePassword(password, hash)).toBe(true);
    expect(await comparePassword('wrong', hash)).toBe(false);
  });

  it('debe generar access token', async () => {
    const { generateAccessToken } = await import('./auth.js');
    const user = { id: 1, email: 'test@test.cl', rol: 'admin', nombre: 'Test' };
    const token = generateAccessToken(user);
    expect(typeof token).toBe('string');
    expect(token.length).toBeGreaterThan(0);
  });

  it('debe generar refresh token', async () => {
    const { generateRefreshToken } = await import('./auth.js');
    const token = generateRefreshToken(1);
    expect(typeof token).toBe('string');
    expect(token.length).toBeGreaterThan(0);
  });

  it('debe verificar access token válido', async () => {
    const { verifyAccessToken, generateAccessToken } = await import('./auth.js');
    const user = { id: 1, email: 'test@test.cl', rol: 'admin', nombre: 'Test' };
    const token = generateAccessToken(user);
    const payload = await verifyAccessToken(token);
    expect(payload).toMatchObject({ sub: '1', email: 'test@test.cl', rol: 'admin' });
  });

  it('debe retornar null para access token inválido', async () => {
    const { verifyAccessToken } = await import('./auth.js');
    const payload = await verifyAccessToken('invalid-token');
    expect(payload).toBeNull();
  });

  it('debe almacenar refresh token en BD', async () => {
    const { setPool, storeRefreshToken } = await import('./auth.js');
    setPool(mockPool);
    mockPool.query.mockResolvedValueOnce({ rows: [] });

    await storeRefreshToken(1, 'refresh-token');
    expect(mockPool.query).toHaveBeenCalled();
  });

  it('debe lanzar error si pool no está inicializado en storeRefreshToken', async () => {
    const { setPool, storeRefreshToken } = await import('./auth.js');
    setPool(null);

    await expect(storeRefreshToken(1, 'token')).rejects.toThrow('Database pool not initialized');
  });

  it('debe verificar refresh token válido', async () => {
    const { setPool, verifyRefreshToken, generateRefreshToken } = await import('./auth.js');
    setPool(mockPool);
    const token = generateRefreshToken(1);
    const tokenHash = await bcrypt.hash(token, 10);
    mockPool.query.mockResolvedValueOnce({
      rows: [{ user_id: 1, token_hash: tokenHash }],
    });

    const result = await verifyRefreshToken(token);
    expect(result).toEqual({ sub: '1' });
  });

  it('debe retornar null si refresh token no existe en BD', async () => {
    const { setPool, verifyRefreshToken } = await import('./auth.js');
    setPool(mockPool);
    mockPool.query.mockResolvedValueOnce({ rows: [] });

    const result = await verifyRefreshToken('some-token');
    expect(result).toBeNull();
  });

  it('debe retornar null si hash no coincide', async () => {
    const { setPool, verifyRefreshToken } = await import('./auth.js');
    setPool(mockPool);
    mockPool.query.mockResolvedValueOnce({
      rows: [{ user_id: 1, token_hash: '$2a$10$wronghash' }],
    });

    const result = await verifyRefreshToken('some-token');
    expect(result).toBeNull();
  });

  it('debe retornar null si verifyRefreshToken lanza error', async () => {
    const { setPool, verifyRefreshToken } = await import('./auth.js');
    setPool(mockPool);
    mockPool.query.mockRejectedValueOnce(new Error('DB error'));

    const result = await verifyRefreshToken('token');
    expect(result).toBeNull();
  });

  it('debe revocar refresh token específico', async () => {
    const { setPool, revokeRefreshToken } = await import('./auth.js');
    setPool(mockPool);
    mockPool.query.mockResolvedValueOnce({ rows: [] });

    await revokeRefreshToken(1, 'token');
    expect(mockPool.query).toHaveBeenCalledWith(
      expect.stringContaining('UPDATE refresh_tokens SET revoked = true'),
      [1, expect.any(String)]
    );
  });

  it('debe revocar todos los tokens del usuario si no se pasa token', async () => {
    const { setPool, revokeRefreshToken } = await import('./auth.js');
    setPool(mockPool);
    mockPool.query.mockResolvedValueOnce({ rows: [] });

    await revokeRefreshToken(1, null);
    expect(mockPool.query).toHaveBeenCalledWith(
      expect.stringContaining('UPDATE refresh_tokens SET revoked = true WHERE user_id'),
      [1]
    );
  });

  it('debe rotar refresh token correctamente', async () => {
    const { setPool, rotateRefreshToken, generateRefreshToken } = await import('./auth.js');
    setPool(mockPool);
    const oldToken = generateRefreshToken(1);

    const tokenHash = await bcrypt.hash(oldToken, 10);

    mockPool.query
      .mockResolvedValueOnce({ rows: [{ user_id: 1, token_hash: tokenHash }] }) // verifyRefreshToken
      .mockResolvedValueOnce({ rows: [] }) // revokeRefreshToken (all)
      .mockResolvedValueOnce({ rows: [{ id: 1, email: 'test@test.cl', rol: 'admin', nombre: 'Test' }] }) // user lookup
      .mockResolvedValueOnce({ rows: [] }); // storeRefreshToken

    const result = await rotateRefreshToken(1, oldToken);
    expect(result).toHaveProperty('accessToken');
    expect(result).toHaveProperty('refreshToken');
  });

  it('debe retornar null si rotateRefreshToken falla en verifyRefreshToken', async () => {
    const { setPool, rotateRefreshToken } = await import('./auth.js');
    setPool(mockPool);
    mockPool.query.mockResolvedValueOnce({ rows: [] }); // verifyRefreshToken returns null

    const result = await rotateRefreshToken(1, 'invalid-token');
    expect(result).toBeNull();
  });

  it('debe retornar null si usuario no existe en rotateRefreshToken', async () => {
    const { setPool, rotateRefreshToken, generateRefreshToken } = await import('./auth.js');
    setPool(mockPool);
    const oldToken = generateRefreshToken(1);
    const tokenHash = await bcrypt.hash(oldToken, 10);

    mockPool.query
      .mockResolvedValueOnce({ rows: [{ user_id: 1, token_hash: tokenHash }] })
      .mockResolvedValueOnce({ rows: [] }) // revoke
      .mockResolvedValueOnce({ rows: [] }); // user not found

    const result = await rotateRefreshToken(1, oldToken);
    expect(result).toBeNull();
  });
});