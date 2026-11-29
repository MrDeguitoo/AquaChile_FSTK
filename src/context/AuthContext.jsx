import { createContext, useContext, useEffect } from 'react';
import { useAuthStore } from '../hooks/useAuthStore';
import { api } from '../api';

export const AuthContext = createContext();

export function AuthProvider({ children }) {
  const { user, token, loading, init, login, logout, updateUser, hasRole, isAuthenticated } = useAuthStore();

  // Inicializar API con token guardado al montar
  useEffect(() => {
    init();
    // init() ya maneja la inicialización del token en useAuthStore
  }, [init]);

  // Login real contra API
  const loginWithApi = async (email, password) => {
    try {
      const response = await api.login(email, password);
      const { token, refreshToken, user } = response;
      login(user, token, refreshToken);
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  };

  // Logout real contra API
  const logoutWithApi = async () => {
    try {
      await api.logout();
    } catch (err) {
      console.warn('Error en logout API:', err);
    } finally {
      logout();
    }
  };

  // Obtener usuario actual (refresh)
  const refreshUser = async () => {
    try {
      const userData = await api.getMe();
      updateUser(userData);
      return userData;
    } catch (err) {
      console.error('Error refrescando usuario:', err);
      logout();
      return null;
    }
  };

  const value = {
    user,
    token,
    loading,
    login: loginWithApi,
    logout: logoutWithApi,
    refreshUser,
    updateUser,
    hasRole,
    isAuthenticated: isAuthenticated()
  };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}