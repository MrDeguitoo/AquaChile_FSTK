import { renderHook, act, waitFor } from '@testing-library/react';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { beforeEach, afterEach, vi } from 'vitest';
import { jwtDecode } from 'jwt-decode';

// Helper to create a valid JWT token for testing
const createTestToken = (payload, secret = 'test-secret') => {
  const header = { alg: 'HS256', typ: 'JWT' };
  const encodedHeader = btoa(JSON.stringify(header)).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
  const encodedPayload = btoa(JSON.stringify(payload)).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
  const signature = btoa('test-signature').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
  return `${encodedHeader}.${encodedPayload}.${signature}`;
};

const createValidPayload = (overrides = {}) => ({
  sub: '1',
  email: 'test@aquachile.cl',
  rol: 'analista',
  nombre: 'Test User',
  exp: Math.floor(Date.now() / 1000) + 3600, // 1 hour from now
  ...overrides,
});

// The decoded user object shape from AuthContext.decodeAndValidate
const createExpectedUser = (payload) => ({
  id: payload.sub,
  email: payload.email,
  rol: payload.rol,
  nombre: payload.nombre,
});

describe('AuthContext', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    // Mock fetch to return successful silent refresh by default
    const validToken = createTestToken(createValidPayload());
    global.fetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: () => Promise.resolve({ accessToken: validToken, user: { name: 'Test', email: 'test@test.cl', role: 'analista' } }),
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  const wrapper = ({ children }) => <AuthProvider>{children}</AuthProvider>;

  it('provee login, logout, user y loading en el contexto', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(typeof result.current.login).toBe('function');
    expect(typeof result.current.logout).toBe('function');
    expect(result.current).toHaveProperty('user');
    expect(result.current).toHaveProperty('loading');
  });

  it('guarda la sesión del usuario al hacer login', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    // Mock login response with valid JWT
    const loginPayload = createValidPayload({
      email: 'analista@aquachile.cl',
      rol: 'analista',
      nombre: 'Analista',
    });
    const loginToken = createTestToken(loginPayload);
    global.fetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: () => Promise.resolve({
        accessToken: loginToken,
        user: { name: 'Analista', role: 'analista', email: 'analista@aquachile.cl' }
      }),
    });

    await act(async () => {
      await result.current.login('analista@aquachile.cl', '123456');
    });

    // The user object from decodeAndValidate has { id, email, rol, nombre }
    const expectedUser = createExpectedUser(loginPayload);
    expect(result.current.user).toEqual(expectedUser);
    expect(result.current.user.nombre).toBe('Analista');
    expect(result.current.user.rol).toBe('analista');
    expect(localStorage.setItem).toHaveBeenCalledWith(
      'aq_access_token',
      loginToken
    );
  });

  it('limpia la sesión al hacer logout', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    // First login with valid JWT
    const loginPayload = createValidPayload({
      email: 'analista@aquachile.cl',
      rol: 'analista',
      nombre: 'Analista',
    });
    const loginToken = createTestToken(loginPayload);
    global.fetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: () => Promise.resolve({
        accessToken: loginToken,
        user: { name: 'Analista', role: 'analista', email: 'analista@aquachile.cl' }
      }),
    });

    await act(async () => {
      await result.current.login('analista@aquachile.cl', '123456');
    });

    expect(result.current.user).not.toBeNull();

    // Mock logout response
    global.fetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: () => Promise.resolve({}),
    });

    await act(async () => {
      await result.current.logout();
    });

    expect(result.current.user).toBeNull();
    expect(localStorage.removeItem).toHaveBeenCalledWith('aq_access_token');
    expect(localStorage.removeItem).toHaveBeenCalledWith('aq_session');
  });

  it('restaura la sesión desde localStorage al montar', async () => {
    const savedUser = { name: 'Usuario Guardado', role: 'evaluador', email: 'eval@aquachile.cl' };
    // Set up localStorage with valid token and session
    const loginPayload = createValidPayload({
      email: 'eval@aquachile.cl',
      rol: 'evaluador',
      nombre: 'Usuario Guardado',
    });
    const validToken = createTestToken(loginPayload);
    localStorage.setItem('aq_access_token', validToken);
    localStorage.setItem('aq_session', JSON.stringify({
      user: savedUser,
      loginTime: Date.now(),
      expiresAt: Date.now() + 8 * 60 * 60 * 1000
    }));

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    // The restored user comes from decodeAndValidate, not from session
    const expectedUser = createExpectedUser(loginPayload);
    expect(result.current.user).toEqual(expectedUser);
  });

  it('maneja localStorage corrupto limpiándolo', async () => {
    localStorage.setItem('aq_access_token', 'invalid-token');
    localStorage.setItem('aq_session', 'invalid-json{');
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    // With corrupt token, decodeAndValidate returns null, then trySilentRefresh is called
    // which succeeds (mocked in beforeEach), so user will be set from the refresh
    // The cleanup only removes the invalid token (aq_access_token), not the session
    expect(result.current.user).not.toBeNull();
    expect(localStorage.removeItem).toHaveBeenCalledWith('aq_access_token');
    // Note: aq_session is NOT removed when token is invalid, only when session expires
    consoleSpy.mockRestore();
  });

  it('inicializa user como null cuando no hay token y silent refresh falla', async () => {
    // Override the default fetch to fail for silent refresh
    global.fetch.mockReset();
    global.fetch.mockResolvedValueOnce({
      ok: false,
      status: 401,
      json: () => Promise.resolve({ error: 'Unauthorized' }),
    });

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.user).toBeNull();
  });
});