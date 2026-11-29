import { useAuthStore } from './hooks/useAuthStore';

const API_BASE = import.meta.env.VITE_API_BASE || '/api';

class ApiClient {
  constructor() {
    this.baseURL = API_BASE;
    this.token = null;
  }

  setToken(token) {
    this.token = token;
  }

  clearToken() {
    this.token = null;
  }

  getHeaders(contentType = 'application/json') {
    const headers = {};
    if (contentType) {
      headers['Content-Type'] = contentType;
    }
    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }
    return headers;
  }

  async request(endpoint, options = {}) {
    const url = `${this.baseURL}${endpoint}`;
    const config = {
      headers: this.getHeaders(options.body instanceof FormData ? null : 'application/json'),
      ...options,
    };

    if (options.body instanceof FormData) {
      delete config.headers['Content-Type']; // Let browser set it with boundary
    } else if (config.body && typeof config.body === 'object') {
      config.body = JSON.stringify(config.body);
    }

    try {
      const response = await fetch(url, config);

      // Handle 401 - token expired
      if (response.status === 401) {
        const { logout } = useAuthStore.getState();
        logout();
        window.location.href = '/login';
        throw new Error('Sesión expirada. Por favor inicie sesión nuevamente.');
      }

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || `Error ${response.status}: ${response.statusText}`);
      }

      return data;
    } catch (err) {
      if (err.name === 'TypeError' && err.message.includes('fetch')) {
        throw new Error('No se puede conectar al servidor. Verifique su conexión.');
      }
      throw err;
    }
  }

  // ========== AUTH ==========
  async login(email, password) {
    return this.request('/auth/login', {
      method: 'POST',
      body: { email, password }
    });
  }

  async refreshToken(refreshToken) {
    return this.request('/auth/refresh', {
      method: 'POST',
      body: { refreshToken }
    });
  }

  async getMe() {
    return this.request('/auth/me');
  }

  async logout() {
    return this.request('/auth/logout', { method: 'POST' });
  }

  // ========== CANDIDATOS ==========
  async getCandidatos() {
    return this.request('/candidatos');
  }

  async createCandidato(formData) {
    return this.request('/candidatos', {
      method: 'POST',
      body: formData
    });
  }

  async updateCandidato(id, data) {
    return this.request(`/candidatos/${id}`, {
      method: 'PUT',
      body: data
    });
  }

  async deleteCandidato(id) {
    return this.request(`/candidatos/${id}`, {
      method: 'DELETE'
    });
  }

  // ========== OFERTAS ==========
  async getOfertas(params = {}) {
    const query = new URLSearchParams(params).toString();
    return this.request(`/ofertas${query ? `?${query}` : ''}`);
  }

  async getOferta(id) {
    return this.request(`/ofertas/${id}`);
  }

  async createOferta(data) {
    return this.request('/ofertas', {
      method: 'POST',
      body: data
    });
  }

  async updateOferta(id, data) {
    return this.request(`/ofertas/${id}`, {
      method: 'PUT',
      body: data
    });
  }

  async togglePublicarOferta(id, publicada) {
    return this.request(`/ofertas/${id}/publicar`, {
      method: 'PATCH',
      body: { publicada }
    });
  }

  async deleteOferta(id) {
    return this.request(`/ofertas/${id}`, {
      method: 'DELETE'
    });
  }

  // ========== POSTULACIONES ==========
  async createPostulacion(formData) {
    return this.request('/postulaciones', {
      method: 'POST',
      body: formData
    });
  }

  async getPostulaciones(params = {}) {
    const query = new URLSearchParams(params).toString();
    return this.request(`/postulaciones${query ? `?${query}` : ''}`);
  }

  async getPostulacion(id) {
    return this.request(`/postulaciones/${id}`);
  }

  async updatePostulacionEstado(id, estado) {
    return this.request(`/postulaciones/${id}/estado`, {
      method: 'PATCH',
      body: { estado }
    });
  }

  async getPostulacionCV(id) {
    return this.request(`/postulaciones/${id}/cv`);
  }

  // ========== SOLICITUDES ==========
  async getSolicitudes() {
    return this.request('/solicitudes');
  }

  async createSolicitud(data) {
    return this.request('/solicitudes', {
      method: 'POST',
      body: data
    });
  }

  async updateSolicitudEstado(id, estado) {
    return this.request(`/solicitudes/${id}`, {
      method: 'PUT',
      body: { estado }
    });
  }

  // ========== USUARIOS ==========
  async getUsuarios() {
    return this.request('/usuarios');
  }

  async createUsuario(data) {
    return this.request('/usuarios', {
      method: 'POST',
      body: data
    });
  }

  async updateUsuario(id, data) {
    return this.request(`/usuarios/${id}`, {
      method: 'PUT',
      body: data
    });
  }

  async deleteUsuario(id) {
    return this.request(`/usuarios/${id}`, {
      method: 'DELETE'
    });
  }

  // ========== EVALUACIONES ==========
  async getEvaluaciones() {
    return this.request('/evaluaciones');
  }

  async createEvaluacion(data) {
    return this.request('/evaluaciones', {
      method: 'POST',
      body: data
    });
  }

  async updateEvaluacion(id, data) {
    return this.request(`/evaluaciones/${id}`, {
      method: 'PUT',
      body: data
    });
  }

  // ========== DASHBOARD ==========
  async getDashboardStats() {
    return this.request('/dashboard/stats');
  }

  async getDashboardRecent() {
    return this.request('/dashboard/recent');
  }
}

// Singleton instance
export const api = new ApiClient();

// Helper para obtener token del localStorage al cargar
export function initApiFromStorage() {
  try {
    const saved = localStorage.getItem('aquachile_session');
    if (saved) {
      const { token } = JSON.parse(saved);
      if (token) {
        api.setToken(token);
      }
    }
  } catch (e) {
    console.error('Error inicializando API:', e);
  }
}