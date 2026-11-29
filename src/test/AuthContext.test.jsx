import { renderHook, act, waitFor } from '@testing-library/react';
import { AuthProvider, useAuth } from '../context/AuthContext';
import * as useAuthStoreModule from '../hooks/useAuthStore';
import * as apiModule from '../api';

vi.mock('../hooks/useAuthStore');
vi.mock('../api');

describe('AuthContext', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  const mockUser = { nombre: 'Analista', email: 'analista@aquachile.cl', rol: 'analista' };
  const mockLogin = vi.fn();
  const mockLogout = vi.fn();
  const mockUpdateUser = vi.fn();
  const mockHasRole = vi.fn(() => true);
  const mockIsAuthenticated = vi.fn(() => true);
  const mockInit = vi.fn();
  const mockApiLogin = vi.fn();
  const mockApiLogout = vi.fn();
  const mockApiGetMe = vi.fn();

  const setupMockStore = (overrides = {}) => {
    useAuthStoreModule.useAuthStore.mockReturnValue({
      user: mockUser,
      token: 'mock-token',
      loading: false, // Always false for tests
      init: mockInit,
      login: mockLogin,
      logout: mockLogout,
      updateUser: mockUpdateUser,
      hasRole: mockHasRole,
      isAuthenticated: mockIsAuthenticated,
      ...overrides
    });
  };

  const setupMockApi = (overrides = {}) => {
    apiModule.api = {
      login: mockApiLogin,
      logout: mockApiLogout,
      getMe: mockApiGetMe,
      setToken: vi.fn(),
      clearToken: vi.fn(),
      ...overrides
    };
  };

  const wrapper = ({ children }) => <AuthProvider>{children}</AuthProvider>;

  it('provee login, logout, user y loading en el contexto', () => {
    setupMockStore();
    setupMockApi();
    const { result } = renderHook(() => useAuth(), { wrapper });

    expect(typeof result.current.login).toBe('function');
    expect(typeof result.current.logout).toBe('function');
    expect(result.current).toHaveProperty('user');
    expect(result.current).toHaveProperty('loading');
    expect(result.current.loading).toBe(false);
  });

  it('expone hasRole y isAuthenticated', () => {
    setupMockStore();
    setupMockApi();
    const { result } = renderHook(() => useAuth(), { wrapper });

    expect(typeof result.current.hasRole).toBe('function');
    expect(typeof result.current.isAuthenticated).toBe('boolean');
    expect(result.current.isAuthenticated).toBe(true);
  });

  it('llama a api.login y store.login al hacer login', async () => {
    setupMockStore();
    setupMockApi({ login: mockApiLogin.mockResolvedValue({ token: 'new-token', refreshToken: 'refresh', user: mockUser }) });

    const { result } = renderHook(() => useAuth(), { wrapper });

    let loginResult;
    await act(async () => {
      loginResult = await result.current.login('analista@aquachile.cl', '123456');
    });

    expect(mockApiLogin).toHaveBeenCalledWith('analista@aquachile.cl', '123456');
    expect(mockLogin).toHaveBeenCalledWith(mockUser, 'new-token', 'refresh');
    expect(loginResult).toEqual({ success: true });
  });

  it('llama a api.logout y store.logout al hacer logout', async () => {
    setupMockStore();
    setupMockApi({ logout: mockApiLogout.mockResolvedValue(undefined) });

    const { result } = renderHook(() => useAuth(), { wrapper });

    await act(async () => {
      await result.current.logout();
    });

    expect(mockApiLogout).toHaveBeenCalled();
    expect(mockLogout).toHaveBeenCalled();
  });

  it('llama a init al montar para restaurar sesión', () => {
    const savedSession = { user: mockUser, token: 'token', refreshToken: 'refresh' };
    localStorage.getItem.mockReturnValue(JSON.stringify(savedSession));
    setupMockStore();
    setupMockApi();

    renderHook(() => useAuth(), { wrapper });

    expect(mockInit).toHaveBeenCalled();
  });

  it('llama a init al montar sin sesión guardada', () => {
    setupMockStore();
    setupMockApi();

    renderHook(() => useAuth(), { wrapper });

    expect(mockInit).toHaveBeenCalled();
  });

  it('expone refreshUser y updateUser', () => {
    setupMockStore();
    setupMockApi();
    const { result } = renderHook(() => useAuth(), { wrapper });

    expect(typeof result.current.refreshUser).toBe('function');
    expect(typeof result.current.updateUser).toBe('function');
  });

  it('llama a api.getMe y store.updateUser al hacer refreshUser', async () => {
    setupMockStore();
    setupMockApi({ getMe: mockApiGetMe.mockResolvedValue({ ...mockUser, nombre: 'Updated' }) });

    const { result } = renderHook(() => useAuth(), { wrapper });

    await act(async () => {
      await result.current.refreshUser();
    });

    expect(mockApiGetMe).toHaveBeenCalled();
    expect(mockUpdateUser).toHaveBeenCalledWith({ ...mockUser, nombre: 'Updated' });
  });

  it('maneja error en login y retorna error', async () => {
    setupMockStore();
    setupMockApi({ login: mockApiLogin.mockRejectedValue(new Error('Credenciales inválidas')) });

    const { result } = renderHook(() => useAuth(), { wrapper });

    let loginResult;
    await act(async () => {
      loginResult = await result.current.login('wrong@email.cl', 'wrong');
    });

    expect(loginResult).toEqual({ success: false, error: 'Credenciales inválidas' });
    expect(mockLogin).not.toHaveBeenCalled();
  });
});