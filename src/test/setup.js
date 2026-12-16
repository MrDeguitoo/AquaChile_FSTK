import React from 'react';
import { cleanup } from '@testing-library/react';
import { afterEach, vi, beforeEach } from 'vitest';
import '@testing-library/jest-dom';

// Mock import.meta.env for Vite environment variables
vi.stubGlobal('import', {
  meta: {
    env: {
      VITE_API_BASE: '/api',
    },
  },
});

// Hacer React disponible globalmente para JSX runtime automático
global.React = React;

// Mock de localStorage que realmente almacena datos
const localStorageMock = (() => {
  let store = {};
  return {
    getItem: vi.fn((key) => store[key] || null),
    setItem: vi.fn((key, value) => {
      store[key] = typeof value === 'string' ? value : String(value);
    }),
    removeItem: vi.fn((key) => { delete store[key]; }),
    clear: vi.fn(() => { store = {}; }),
    _store: store,
  };
})();

Object.defineProperty(global, 'localStorage', {
  value: localStorageMock,
  writable: true,
});

// Helper para crear mock responses de fetch
const createFetchMock = (responseData, ok = true, status = 200) => {
  return Promise.resolve({
    ok,
    status,
    json: () => Promise.resolve(responseData),
    text: () => Promise.resolve(JSON.stringify(responseData)),
  });
};

// Mock global de fetch con respuesta por defecto exitosa
global.fetch = vi.fn(() => createFetchMock({}));

// Mock de ResizeObserver (necesario para algunos componentes)
global.ResizeObserver = vi.fn().mockImplementation(() => ({
  observe: vi.fn(),
  unobserve: vi.fn(),
  disconnect: vi.fn(),
}));

// Limpiar después de cada test
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  localStorageMock.clear();
  // Reset fetch to default successful response
  global.fetch.mockImplementation(() => createFetchMock({}));
});

// Exportar helpers para uso en tests
global.__testHelpers = {
  createFetchMock,
  localStorageMock,
};