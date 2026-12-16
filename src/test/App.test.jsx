import { render, screen, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import LoginPage from '../pages/login';
import DashboardPage from '../pages/DashboardPage';
import CandidatosPage from '../pages/CandidatosPage';
import SolicitudesPage from '../pages/SolicitudesPage';
import ProtectedRoute from '../components/ProtectedRoute';
import AppLayout from '../layouts/AppLayout';
import { vi } from 'vitest';
import * as apiModule from '../api';

// Helper to create a valid JWT token for testing
const createTestToken = (payload) => {
  const header = { alg: 'HS256', typ: 'JWT' };
  const encodedHeader = btoa(JSON.stringify(header)).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
  const encodedPayload = btoa(JSON.stringify(payload)).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
  const signature = btoa('test-signature').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
  return `${encodedHeader}.${encodedPayload}.${signature}`;
};

const createValidPayload = (overrides = {}) => ({
  sub: '1',
  email: 'analista@aquachile.cl',
  rol: 'analista',
  nombre: 'Analista de Reclutamiento',
  exp: Math.floor(Date.now() / 1000) + 3600,
  ...overrides,
});

const mockUser = {
  id: 1,
  nombre: 'Analista de Reclutamiento',
  email: 'analista@aquachile.cl',
  rol: 'analista',
};

// Wrapper que usa MemoryRouter para testing de navegación
const renderWithRouter = (initialPath = '/login') => {
  // Set up localStorage with valid token for protected routes
  if (initialPath !== '/login') {
    const validToken = createTestToken(createValidPayload());
    localStorage.setItem('aq_access_token', validToken);
    localStorage.setItem('aq_session', JSON.stringify({
      user: mockUser,
      loginTime: Date.now(),
      expiresAt: Date.now() + 8 * 60 * 60 * 1000
    }));
  }

  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route element={<ProtectedRoute />}>
            <Route element={<AppLayout />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/candidatos" element={<CandidatosPage />} />
              <Route path="/solicitudes" element={<SolicitudesPage />} />
            </Route>
          </Route>
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
};

describe('App - Rutas', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    // Mock fetch for silent refresh - return a valid token
    const validToken = createTestToken(createValidPayload());
    global.fetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: () => Promise.resolve({ accessToken: validToken, user: mockUser }),
    });
    // Mock api.auth.login for login tests
    vi.spyOn(apiModule.api.auth, 'login').mockResolvedValue({
      accessToken: validToken,
      user: mockUser
    });
  });

  it('redirige a /login si no hay sesión', async () => {
    renderWithRouter('/login');

    await waitFor(() => {
      expect(screen.getByText('AquaChile MVP')).toBeInTheDocument();
      expect(screen.getByRole('textbox', { type: 'email' })).toBeInTheDocument();
    });
  });

  it('muestra formulario de login en /login', async () => {
    act(() => {
      renderWithRouter('/login');
    });

    await waitFor(() => {
      expect(screen.getByText('Ingresar al Sistema')).toBeInTheDocument();
    });
    expect(screen.getByRole('combobox')).toBeInTheDocument();
  });
});

describe('App - Login flow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    // Mock fetch for silent refresh - return a valid token
    const validToken = createTestToken(createValidPayload());
    global.fetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: () => Promise.resolve({ accessToken: validToken, user: mockUser }),
    });
    // Mock login API
    vi.spyOn(apiModule.api.auth, 'login').mockResolvedValue({
      accessToken: validToken,
      user: mockUser
    });
  });

  it('permite login como analista y redirige a dashboard', async () => {
    renderWithRouter('/login');

    await waitFor(() => {
      expect(screen.getByText('AquaChile MVP')).toBeInTheDocument();
    });

    // Seleccionar perfil analista
    const select = screen.getByRole('combobox');
    await userEvent.selectOptions(select, 'analista');

    // Llenar formulario
    const emailInput = screen.getByRole('textbox', { type: 'email' });
    await userEvent.clear(emailInput);
    await userEvent.type(emailInput, 'analista@aquachile.cl');

    const passwordInput = document.querySelector('input[type="password"]');
    await userEvent.clear(passwordInput);
    await userEvent.type(passwordInput, '123456');

    // Submit
    await userEvent.click(screen.getByRole('button', { name: /Ingresar al Sistema/i }));

    // Debe redirigir a dashboard - MemoryRouter maneja la navegación
    await waitFor(() => {
      expect(screen.getByText('Dashboard de Evaluaciones')).toBeInTheDocument();
    }, { timeout: 3000 });
  });
});