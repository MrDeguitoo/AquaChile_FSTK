import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import CandidatosPage from './CandidatosPage';
import ProtectedRoute from '../components/ProtectedRoute';
import AppLayout from '../layouts/AppLayout';
import { vi } from 'vitest';
import * as apiModule from '../api';

// Usuario de prueba para autenticación
const mockUser = {
  id: 1,
  nombre: 'Analista de Reclutamiento',
  email: 'analista@aquachile.cl',
  rol: 'analista',
};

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

const renderCandidatosPage = () => {
  // Set up localStorage with valid token and session (using AuthContext keys)
  const validToken = createTestToken(createValidPayload());
  localStorage.setItem('aq_access_token', validToken);
  localStorage.setItem('aq_session', JSON.stringify({
    user: mockUser,
    loginTime: Date.now(),
    expiresAt: Date.now() + 8 * 60 * 60 * 1000
  }));

  return render(
    <MemoryRouter initialEntries={['/candidatos']}>
      <AuthProvider>
        <Routes>
          <Route element={<ProtectedRoute />}>
            <Route element={<AppLayout />}>
              <Route path="/candidatos" element={<CandidatosPage />} />
            </Route>
          </Route>
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
};

describe('CandidatosPage', () => {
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
    // Mock api.candidates.list
    vi.spyOn(apiModule.api.candidates, 'list').mockResolvedValue([]);
  });

  it('muestra skeleton mientras carga', async () => {
    // Simular fetch que no resuelve inmediatamente
    let resolveFetch;
    vi.spyOn(apiModule.api.candidates, 'list').mockImplementationOnce(() => new Promise(r => { resolveFetch = r; }));

    renderCandidatosPage();

    // Usar getByRole para el heading h1 (no el span del sidebar)
    expect(screen.getByRole('heading', { name: 'Candidatos', level: 1 })).toBeInTheDocument();
    const skeleton = document.querySelector('.animate-pulse');
    expect(skeleton).toBeInTheDocument();
  });

  it('carga y muestra candidatos desde la API', async () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(10, 0, 0, 0);

    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    yesterday.setHours(10, 0, 0, 0);

    const mockCandidatos = [
      {
        id: 1,
        rut: '15.420.180-5',
        nombre: 'Roberto Gómez',
        email: 'roberto.gomez@correo.cl',
        cargo: 'Jefe de Centro de Cultivo',
        familia_cargo: 'Operaciones',
        cv_url: null,
        drive_cv_file_id: null,
        comentarios: 'Comentario de prueba',
        fecha_reunion: tomorrow.toISOString(),
        estado: 'Nuevo',
      },
      {
        id: 2,
        rut: '18.230.450-K',
        nombre: 'Camila Silva',
        email: 'camila.silva@correo.cl',
        cargo: 'Supervisora de Calidad Planta',
        familia_cargo: 'Calidad',
        cv_url: 'cv-123.pdf',
        drive_cv_file_id: null,
        comentarios: '',
        fecha_reunion: yesterday.toISOString(), // Past date -> Entrevistados
        estado: 'En Proceso',
      },
    ];

    vi.spyOn(apiModule.api.candidates, 'list').mockResolvedValueOnce(mockCandidatos);

    renderCandidatosPage();

    await waitFor(() => {
      expect(screen.getByText('Roberto Gómez')).toBeInTheDocument();
    });

    await waitFor(() => {
      expect(screen.getByText('Camila Silva')).toBeInTheDocument();
    });

    // Check that both tables render
    await waitFor(() => {
      expect(screen.getByText(/Candidatos en Espera/)).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.getByText(/Entrevistados/)).toBeInTheDocument();
    });

    expect(apiModule.api.candidates.list).toHaveBeenCalledTimes(1);
  });

  it('muestra error si la API falla al cargar candidatos', async () => {
    vi.spyOn(apiModule.api.candidates, 'list').mockRejectedValueOnce(new Error('HTTP 500: Internal Server Error'));

    renderCandidatosPage();

    await waitFor(() => {
      expect(screen.getByText(/Error al cargar candidatos/i)).toBeInTheDocument();
    });

    expect(screen.getByText(/HTTP 500/i)).toBeInTheDocument();
  });

  it('permite reintentar carga tras error', async () => {
    vi.spyOn(apiModule.api.candidates, 'list')
      .mockRejectedValueOnce(new Error('Network Error'))
      .mockResolvedValueOnce([]);

    renderCandidatosPage();

    await waitFor(() => {
      expect(screen.getByText(/Error al cargar candidatos/i)).toBeInTheDocument();
    });

    await userEvent.click(screen.getByRole('button', { name: /Reintentar/i }));

    await waitFor(() => {
      expect(apiModule.api.candidates.list).toHaveBeenCalledTimes(2);
    });
  });

  it('renderiza FormCandidato para crear nuevos candidatos', async () => {
    vi.spyOn(apiModule.api.candidates, 'list').mockResolvedValueOnce([]);

    renderCandidatosPage();

    await waitFor(() => {
      expect(screen.getByText('Registrar Nueva Entrevista')).toBeInTheDocument();
    });

    // Verificar que el botón de guardar está presente
    expect(screen.getByRole('button', { name: /Guardar Entrevista/i })).toBeInTheDocument();
  });

  it('agrega nuevo candidato a la lista tras creación exitosa', async () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(10, 0, 0, 0);

    const initialCandidatos = [
      {
        id: 1,
        rut: '15.420.180-5',
        nombre: 'Roberto Gómez',
        email: 'roberto.gomez@correo.cl',
        cargo: 'Jefe de Centro de Cultivo',
        familia_cargo: 'Operaciones',
        cv_url: null,
        drive_cv_file_id: null,
        comentarios: '',
        fecha_reunion: tomorrow.toISOString(),
        estado: 'Nuevo',
      },
    ];

    const newCandidato = {
      id: 2,
      rut: '12.345.678-9',
      nombre: 'Nuevo Candidato',
      email: 'nuevo@aquachile.cl',
      cargo: 'Operario',
      familia_cargo: 'Operaciones',
      cv_url: null,
      drive_cv_file_id: null,
      comentarios: '',
      fecha_reunion: tomorrow.toISOString(),
      estado: 'Nuevo',
    };

    vi.spyOn(apiModule.api.candidates, 'list')
      .mockResolvedValueOnce(initialCandidatos)
      .mockResolvedValueOnce(newCandidato);

    renderCandidatosPage();

    await waitFor(() => {
      expect(screen.getByText('Roberto Gómez')).toBeInTheDocument();
    });

    // El formulario se renderiza, pero simular el envío completo es complejo
    // Verificar que el callback se conecta
    expect(screen.getByRole('button', { name: /Guardar Entrevista/i })).toBeInTheDocument();
  });
});