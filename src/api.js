const API_BASE = import.meta.env.VITE_API_BASE || '/api';

const TOKEN_KEY = 'aq_access_token';

/**
 * Global silent refresh function (outside React component)
 */
async function trySilentRefreshGlobal() {
  try {
    const res = await fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      credentials: 'include'
    });
    if (res.ok) {
      const { accessToken } = await res.json();
      localStorage.setItem(TOKEN_KEY, accessToken);
      return true;
    }
  } catch {}
  return false;
}

/**
 * Generic fetch wrapper with error handling, auth header, timeout, retry, and 401 handling
 */
async function fetchApi(endpoint, options = {}, retryCount = 0) {
  const url = `${API_BASE}${endpoint}`;
  const token = localStorage.getItem(TOKEN_KEY);

  const defaultOptions = {
    headers: {
      'Content-Type': 'application/json',
      ...(token && { 'Authorization': `Bearer ${token}` }),
    },
  };

  const config = { ...defaultOptions, ...options };

  // Don't set Content-Type for FormData
  if (config.body instanceof FormData) {
    delete config.headers['Content-Type'];
  }

  // Add timeout and AbortController
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 30000); // 30s timeout
  config.signal = controller.signal;

  try {
    const response = await fetch(url, config);
    clearTimeout(timeoutId);

    // Handle 401 - try silent refresh and retry once
    if (response.status === 401 && retryCount === 0) {
      const refreshed = await trySilentRefreshGlobal();
      if (refreshed) {
        // Retry original request with new token
        const newToken = localStorage.getItem(TOKEN_KEY);
        const retryConfig = {
          ...config,
          headers: { ...config.headers, 'Authorization': `Bearer ${newToken}` }
        };
        const retryResponse = await fetch(url, retryConfig);
        return handleResponse(retryResponse);
      } else {
        // Refresh failed - redirect to login
        window.location.href = '/login';
        throw new Error('Sesión expirada');
      }
    }

    return handleResponse(response);
  } catch (error) {
    clearTimeout(timeoutId);
    if (error.name === 'AbortError') throw new Error('Timeout: la petición tardó demasiado');

    // Retry on network errors (exponential backoff, max 3 retries)
    if (retryCount < 3 && (error instanceof TypeError || error.message.includes('NetworkError'))) {
      const delay = Math.min(1000 * Math.pow(2, retryCount), 10000); // 1s, 2s, 4s, max 10s
      await new Promise(resolve => setTimeout(resolve, delay));
      return fetchApi(endpoint, options, retryCount + 1);
    }

    console.error(`API Error (${endpoint}):`, error);
    throw error;
  }
}

async function handleResponse(response) {
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || `HTTP ${response.status}: ${response.statusText}`);
  }

  return data;
}

export const api = {
  // ============================================
  // AUTH
  // ============================================
  auth: {
    login: (email, password) => fetchApi('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
    logout: () => fetchApi('/auth/logout', { method: 'POST', credentials: 'include' }),
    refresh: () => fetchApi('/auth/refresh', { method: 'POST', credentials: 'include' }),
  },

  // ============================================
  // CANDIDATES
  // ============================================
  candidates: {
    list: (params = {}) => {
      const query = new URLSearchParams(params).toString();
      return fetchApi(`/candidatos${query ? `?${query}` : ''}`);
    },
    create: (formData) => fetchApi('/candidatos', {
      method: 'POST',
      body: formData,
    }),
    createPublic: (formData) => fetchApi('/postulaciones', {
      method: 'POST',
      body: formData,
    }),
    update: (id, formData) => fetchApi(`/candidatos/${id}`, {
      method: 'PUT',
      body: formData,
    }),
    cancel: (id, reason) => fetchApi(`/candidatos/${id}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),
    completeInterview: (id) => fetchApi(`/candidatos/${id}/complete-interview`, {
      method: 'POST',
    }),
    listAvailableForSolicitud: () => fetchApi('/candidatos?availableForSolicitud=true'),
    uploadCV: (candidateId, file) => {
      const formData = new FormData();
      formData.append('cv', file);
      formData.append('candidato', JSON.stringify({ id: candidateId }));
      return fetchApi('/drive/candidate-cv', {
        method: 'POST',
        body: formData,
      });
    },
    delete: (id) => fetchApi(`/candidatos/${id}`, {
      method: 'DELETE',
    }),
  },

  // ============================================
  // SOLICITUDES (REQUESTS)
  // ============================================
  solicitudes: {
    list: () => fetchApi('/solicitudes'),
    create: (data) => fetchApi('/solicitudes', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
    updateStatus: (id, estado) => fetchApi(`/solicitudes/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ estado }),
    }),
    update: (id, data) => fetchApi(`/solicitudes/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
    delete: (id) => fetchApi(`/solicitudes/${id}`, {
      method: 'DELETE',
    }),
  },

  // ============================================
  // USERS
  // ============================================
  users: {
    list: () => fetchApi('/usuarios'),
    create: (data) => fetchApi('/usuarios', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  },

  // ============================================
  // DASHBOARD
  // ============================================
  dashboard: {
    getStats: () => fetchApi('/dashboard/stats'),
  },

  // ============================================
  // EMAIL (RESEND)
  // ============================================
  email: {
    send: (data) => fetchApi('/email/send', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
    sendCandidateConfirmation: (candidate) => fetchApi('/email/candidate-confirmation', {
      method: 'POST',
      body: JSON.stringify({ candidate }),
    }),
    sendSolicitudNotification: (solicitud, analista, candidato) => fetchApi('/email/solicitud-notification', {
      method: 'POST',
      body: JSON.stringify({ solicitud, analista, candidato }),
    }),
    sendStatusUpdate: (solicitud, oldStatus, newStatus, candidato, analista) => fetchApi('/email/status-update', {
      method: 'POST',
      body: JSON.stringify({ solicitud, oldStatus, newStatus, candidato, analista }),
    }),
    sendEvaluationScheduled: (solicitud, eventDetails, candidato, analista) => fetchApi('/email/evaluation-scheduled', {
      method: 'POST',
      body: JSON.stringify({ solicitud, eventDetails, candidato, analista }),
    }),
  },

  // ============================================
  // GOOGLE CALENDAR
  // ============================================
  calendar: {
    createEvent: (eventData) => fetchApi('/calendar/events', {
      method: 'POST',
      body: JSON.stringify(eventData),
    }),
    createEvaluationEvent: (data) => fetchApi('/calendar/evaluation', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
    listEvents: (params = {}) => {
      const query = new URLSearchParams();
      if (params.timeMin) query.append('timeMin', params.timeMin);
      if (params.timeMax) query.append('timeMax', params.timeMax);
      if (params.maxResults) query.append('maxResults', params.maxResults);
      if (params.calendarId) query.append('calendarId', params.calendarId);
      return fetchApi(`/calendar/events?${query.toString()}`);
    },
    getEvent: (id, calendarId) => {
      const query = calendarId ? `?calendarId=${calendarId}` : '';
      return fetchApi(`/calendar/events/${id}${query}`);
    },
    updateEvent: (id, data) => fetchApi(`/calendar/events/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
    deleteEvent: (id, calendarId) => {
      const query = calendarId ? `?calendarId=${calendarId}` : '';
      return fetchApi(`/calendar/events/${id}${query}`, {
        method: 'DELETE',
      })
    },
  },

  // ============================================
  // GOOGLE DRIVE
  // ============================================
  drive: {
    uploadFile: (file, folderId) => {
      const formData = new FormData();
      formData.append('file', file);
      if (folderId) formData.append('folderId', folderId);
      return fetchApi('/drive/upload', {
        method: 'POST',
        body: formData,
      });
    },
    uploadCandidateCV: (candidateData, file) => {
      console.log('[DEBUG API] uploadCandidateCV called:', candidateData?.id, file?.name, file?.size);
      const formData = new FormData();
      formData.append('cv', file);
      formData.append('candidato', JSON.stringify(candidateData));
      return fetchApi('/drive/candidate-cv', {
        method: 'POST',
        body: formData,
      });
    },
    getFileLink: (fileId, anyoneWithLink = true) => {
      const query = anyoneWithLink ? '' : '?anyoneWithLink=false';
      return fetchApi(`/drive/files/${fileId}${query}`);
    },
    deleteFile: (fileId) => fetchApi(`/drive/files/${fileId}`, {
      method: 'DELETE',
    }),
    createFolder: (name, parentId) => fetchApi('/drive/folders', {
      method: 'POST',
      body: JSON.stringify({ name, parentId }),
    }),
    listFiles: (folderId, maxResults) => {
      const query = maxResults ? `?maxResults=${maxResults}` : '';
      return fetchApi(`/drive/folders/${folderId}/files${query}`);
    },
    checkHealth: () => fetchApi('/drive/health'),
  },

  // ============================================
  // IA (AI)
  // ============================================
  ia: {
    preguntasEntrevista: (solicitud_id) => fetchApi('/ia/preguntas-entrevista', {
      method: 'POST',
      body: JSON.stringify({ solicitud_id }),
    }),
    analizarCV: (candidato_id) => fetchApi('/ia/analizar-cv', {
      method: 'POST',
      body: JSON.stringify({ candidato_id }),
    }),
    mejorCandidato: () => fetchApi('/ia/mejor-candidato'),
  },

  // ============================================
  // HEALTH
  // ============================================
  health: {
    check: () => fetchApi('/health'),
  },
};

export default api;