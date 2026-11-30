import { useState, useEffect, useCallback } from 'react';
import { api } from '../api';

export function useFetch(fetchFn, deps = [], options = {}) {
  const { immediate = true, onSuccess, onError } = options;
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(immediate);
  const [error, setError] = useState(null);

  const execute = useCallback(async (...args) => {
    setLoading(true);
    setError(null);
    try {
      const result = await fetchFn(...args);
      setData(result);
      onSuccess?.(result);
      return result;
    } catch (err) {
      setError(err.message || 'Error inesperado');
      onError?.(err);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [fetchFn, onSuccess, onError]);

  useEffect(() => {
    if (immediate) {
      execute();
    }
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps

  const refetch = useCallback(() => execute(), [execute]);

  return { data, loading, error, execute, refetch };
}

// Specific hooks for common fetches
export function useOfertas(params = {}) {
  return useFetch(() => api.getOfertas(params), [JSON.stringify(params)]);
}

export function usePostulaciones(params = {}) {
  return useFetch(() => api.getPostulaciones(params), [JSON.stringify(params)]);
}

export function useCandidatos() {
  return useFetch(() => api.getCandidatos(), []);
}

export function useSolicitudes() {
  return useFetch(() => api.getSolicitudes(), []);
}

export function useUsuarios() {
  return useFetch(() => api.getUsuarios(), []);
}

export function useDashboardStats() {
  return useFetch(() => api.getDashboardStats(), []);
}

export function useDashboardRecent() {
  return useFetch(() => api.getDashboardRecent(), []);
}