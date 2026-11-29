import { create } from 'zustand';

// Simple state management sin dependencias extra
// Si prefieres usar Context, podemos cambiarlo

const STORAGE_KEY = 'aquachile_session';

function loadSession() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      return JSON.parse(saved);
    }
  } catch (e) {
    console.error('Error loading session:', e);
  }
  return { user: null, token: null, refreshToken: null };
}

function saveSession(session) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  } catch (e) {
    console.error('Error saving session:', e);
  }
}

function clearSession() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (e) {
    console.error('Error clearing session:', e);
  }
}

export const useAuthStore = create((set, get) => ({
  // State
  user: null,
  token: null,
  refreshToken: null,
  loading: true,

  // Initialize from localStorage
  init: () => {
    const session = loadSession();
    if (session.token) {
      // Import api dynamically to avoid circular dependency
      import('../api.js').then(({ api }) => {
        api.setToken(session.token);
      });
    }
    set({
      user: session.user,
      token: session.token,
      refreshToken: session.refreshToken,
      loading: false
    });
  },

  // Actions
  login: (userData, token, refreshToken) => {
    const session = { user: userData, token, refreshToken };
    saveSession(session);
    import('../api.js').then(({ api }) => {
      api.setToken(token);
    });
    set({ user: userData, token, refreshToken, loading: false });
  },

  logout: () => {
    clearSession();
    import('../api.js').then(({ api }) => {
      api.clearToken();
    });
    set({ user: null, token: null, refreshToken: null });
  },

  updateUser: (userData) => {
    const { user, token, refreshToken } = get();
    const newUser = { ...user, ...userData };
    saveSession({ user: newUser, token, refreshToken });
    set({ user: newUser });
  },

  setTokens: (token, refreshToken) => {
    const { user } = get();
    saveSession({ user, token, refreshToken });
    import('../api.js').then(({ api }) => {
      api.setToken(token);
    });
    set({ token, refreshToken });
  },

  hasRole: (roles) => {
    const { user } = get();
    if (!user) return false;
    const userRoles = Array.isArray(roles) ? roles : [roles];
    return userRoles.includes(user.rol);
  },

  isAuthenticated: () => {
    const { token, user } = get();
    return !!token && !!user;
  }
}));

// Initialize on module load
if (typeof window !== 'undefined') {
  useAuthStore.getState().init();
}