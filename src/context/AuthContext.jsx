import { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { jwtDecode } from 'jwt-decode';

export const AuthContext = createContext();

const TOKEN_KEY = 'aq_access_token';
const SESSION_KEY = 'aq_session';
const SESSION_TTL = 8 * 60 * 60 * 1000; // 8 hours
const INACTIVITY_LIMIT = 30 * 60 * 1000; // 30 minutes

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const inactivityTimerRef = useRef(null);
  const refreshTimeoutRef = useRef(null);

  // Decodificar JWT y validar expiración
  const decodeAndValidate = useCallback((token) => {
    try {
      const decoded = jwtDecode(token);
      if (decoded.exp * 1000 < Date.now()) return null; // expirado
      return { id: decoded.sub, email: decoded.email, rol: decoded.rol, nombre: decoded.nombre };
    } catch {
      return null;
    }
  }, []);

  // Programar auto-refresh 1 min antes de expirar
  const scheduleRefresh = useCallback((expiresAt) => {
    if (refreshTimeoutRef.current) clearTimeout(refreshTimeoutRef.current);
    const delay = expiresAt - Date.now() - 60000; // 1 min antes
    if (delay > 0) {
      refreshTimeoutRef.current = setTimeout(() => trySilentRefresh(), delay);
    }
  }, []);

  // Inactivity timer
  const resetInactivityTimer = useCallback(() => {
    if (inactivityTimerRef.current) clearTimeout(inactivityTimerRef.current);
    inactivityTimerRef.current = setTimeout(() => logout(), INACTIVITY_LIMIT);
  }, []);

  const startInactivityTimer = useCallback(() => {
    const events = ['mousemove', 'keydown', 'click', 'scroll'];
    events.forEach(event => window.addEventListener(event, resetInactivityTimer, { passive: true }));
    resetInactivityTimer();

    return () => {
      events.forEach(event => window.removeEventListener(event, resetInactivityTimer));
      if (inactivityTimerRef.current) clearTimeout(inactivityTimerRef.current);
    };
  }, [resetInactivityTimer]);

  // Silent refresh using httpOnly cookie
  const trySilentRefresh = useCallback(async () => {
    if (refreshing) return false;
    setRefreshing(true);
    try {
      const res = await fetch('/api/auth/refresh', {
        method: 'POST',
        credentials: 'include'
      });
      if (res.ok) {
        const { accessToken, user: refreshedUser } = await res.json();
        localStorage.setItem(TOKEN_KEY, accessToken);
        const decoded = decodeAndValidate(accessToken);
        if (decoded) {
          setUser(decoded);
          scheduleRefresh(jwtDecode(accessToken).exp * 1000);

          // Update session
          const sessionData = { user: decoded, loginTime: Date.now(), expiresAt: Date.now() + SESSION_TTL };
          localStorage.setItem(SESSION_KEY, JSON.stringify(sessionData));
        }
        setRefreshing(false);
        return true;
      }
    } catch (error) {
      console.error('Silent refresh failed:', error);
    }
    setRefreshing(false);
    return false;
  }, [refreshing, decodeAndValidate, scheduleRefresh]);

  // Initialize auth on mount
  useEffect(() => {
    const initAuth = async () => {
      const storedToken = localStorage.getItem(TOKEN_KEY);
      const sessionStr = localStorage.getItem(SESSION_KEY);

      if (storedToken) {
        const decoded = decodeAndValidate(storedToken);
        if (decoded) {
          // Check session TTL
          if (sessionStr) {
            try {
              const session = JSON.parse(sessionStr);
              if (Date.now() > session.expiresAt) {
                // Session expired
                localStorage.removeItem(SESSION_KEY);
                localStorage.removeItem(TOKEN_KEY);
                await trySilentRefresh();
                setLoading(false);
                return;
              }
            } catch {
              // Invalid session data
            }
          }

          setUser(decoded);
          scheduleRefresh(decoded.exp * 1000);
          startInactivityTimer();
          setLoading(false);
          return;
        } else {
          // Token invalid, try silent refresh
          localStorage.removeItem(TOKEN_KEY);
        }
      }

      // No valid token, try silent refresh
      await trySilentRefresh();
      setLoading(false);
    };

    initAuth();

    return () => {
      if (refreshTimeoutRef.current) clearTimeout(refreshTimeoutRef.current);
      if (inactivityTimerRef.current) clearTimeout(inactivityTimerRef.current);
    };
  }, [decodeAndValidate, scheduleRefresh, startInactivityTimer, trySilentRefresh]);

  const login = useCallback(async (email, password) => {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include', // importante para cookies
      body: JSON.stringify({ email, password })
    });

    if (!res.ok) {
      const error = await res.json();
      throw new Error(error.error || 'Login fallido');
    }

    const { accessToken, user: userData } = await res.json();
    localStorage.setItem(TOKEN_KEY, accessToken);

    const decoded = decodeAndValidate(accessToken);
    if (decoded) {
      setUser(decoded);
      scheduleRefresh(decoded.exp * 1000);

      const sessionData = { user: decoded, loginTime: Date.now(), expiresAt: Date.now() + SESSION_TTL };
      localStorage.setItem(SESSION_KEY, JSON.stringify(sessionData));

      startInactivityTimer();
    }

    return userData;
  }, [decodeAndValidate, scheduleRefresh, startInactivityTimer]);

  const logout = useCallback(async () => {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include'
      });
    } catch {
      // Ignore logout errors
    }

    // Clean up local storage
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(SESSION_KEY);

    // Clear timers
    if (refreshTimeoutRef.current) clearTimeout(refreshTimeoutRef.current);
    if (inactivityTimerRef.current) clearTimeout(inactivityTimerRef.current);

    // Remove event listeners
    ['mousemove', 'keydown', 'click', 'scroll'].forEach(event => {
      window.removeEventListener(event, resetInactivityTimer);
    });

    setUser(null);
  }, [resetInactivityTimer]);

  const value = {
    user,
    login,
    logout,
    loading,
    refreshing,
    isAuthenticated: !!user
  };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return context;
}