import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import NotFoundPage from './NotFoundPage';
import ProtectedRoute from '../components/ProtectedRoute';
import AppLayout from '../layouts/AppLayout';
import { vi } from 'vitest';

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

const renderNotFoundPage = () => {
  // Set up localStorage with valid token and session (using AuthContext keys)
  const validToken = createTestToken(createValidPayload());
  localStorage.setItem('aq_access_token', validToken);
  localStorage.setItem('aq_session', JSON.stringify({
    user: mockUser,
    loginTime: Date.now(),
    expiresAt: Date.now() + 8 * 60 * 60 * 1000
  }));

  return render(
    <MemoryRouter initialEntries={['/ruta-inexistente']}>
      <AuthProvider>
        <Routes>
          <Route element={<ProtectedRoute />}>
            <Route element={<AppLayout />}>
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Route>
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
};

describe('NotFoundPage', () => {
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
  });

  it('renderiza mensaje de página no encontrada', async () => {
    renderNotFoundPage();

    await waitFor(() => {
      expect(screen.getByText('Página no encontrada')).toBeInTheDocument();
      expect(screen.getByText(/La ruta que intentas acceder no existe/i)).toBeInTheDocument();
    });
  });

  it('muestra icono de alerta (contenedor amber)', async () => {
    renderNotFoundPage();

    await waitFor(() => {
      // Verificar el contenedor amber que envuelve el icono
      const alertContainer = document.querySelector('.bg-amber-50');
      expect(alertContainer).toBeInTheDocument();
    });
  });

  it('tiene enlace para volver al Dashboard', async () => {
    renderNotFoundPage();

    await waitFor(() => {
      // El Link de react-router-dom se renderiza como <a>
      const link = screen.getByRole('link', { name: /Volver al Dashboard/i });
      expect(link).toBeInTheDocument();
      expect(link).toHaveAttribute('href', '/');
    });
  });

  it('tiene estilos de centrado y contenedor principal', async () => {
    renderNotFoundPage();

    await waitFor(() => {
      const container = screen.getByText('Página no encontrada').closest('div');
      expect(container).toHaveClass('min-h-[60vh]');
    });
  });
});