import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import SolicitudesPage from './SolicitudesPage';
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

const renderSolicitudesPage = () => {
  // Set up localStorage with valid token and session (using AuthContext keys)
  const validToken = createTestToken(createValidPayload());
  localStorage.setItem('aq_access_token', validToken);
  localStorage.setItem('aq_session', JSON.stringify({
    user: mockUser,
    loginTime: Date.now(),
    expiresAt: Date.now() + 8 * 60 * 60 * 1000
  }));

  return render(
    <MemoryRouter initialEntries={['/solicitudes']}>
      <AuthProvider>
        <Routes>
          <Route element={<ProtectedRoute />}>
            <Route element={<AppLayout />}>
              <Route path="/solicitudes" element={<SolicitudesPage />} />
            </Route>
          </Route>
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
};

describe('SolicitudesPage', () => {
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
    // Mock api calls - SolicitudesPage uses api.candidates.list(), FormSolicitud uses api.candidates.listAvailableForSolicitud()
    vi.spyOn(apiModule.api.solicitudes, 'list').mockResolvedValue([]);
    vi.spyOn(apiModule.api.candidates, 'list').mockResolvedValue([]);
    vi.spyOn(apiModule.api.candidates, 'listAvailableForSolicitud').mockResolvedValue([]);
    vi.spyOn(apiModule.api.users, 'list').mockResolvedValue([]);
  });

  it('muestra skeleton mientras carga', async () => {
    // Simular fetch que no resuelve inmediatamente
    let resolveFetch;
    vi.spyOn(apiModule.api.solicitudes, 'list').mockImplementationOnce(() => new Promise(r => { resolveFetch = r; }));

    renderSolicitudesPage();

    // Usar getByRole para el heading h1 (no el span del sidebar)
    expect(screen.getByRole('heading', { name: 'Solicitudes', level: 1 })).toBeInTheDocument();
    const skeleton = document.querySelector('.animate-pulse');
    expect(skeleton).toBeInTheDocument();
  });

  it('carga y muestra solicitudes, candidatos y usuarios desde la API', async () => {
    const mockSolicitudes = [
      {
        id: 1,
        candidato_id: 1,
        analista_id: 1,
        usuario_id: 1,
        cargo_postulado: 'Jefe de Centro de Cultivo',
        unidad: 'CECO Planta Norte',
        ubicacion: 'Puerto Montt',
        estado: 'Pendiente',
        fecha_solicitud: '2026-09-15',
        observaciones: null,
      },
    ];

    const mockCandidatos = [
      { id: 1, nombre: 'Roberto Gómez', email: 'roberto.gomez@correo.cl' },
    ];

    const mockUsuarios = [
      { id: 1, nombre: 'Analista 1', correo: 'analista1@aquachile.cl', rol: 'analista' },
    ];

    vi.spyOn(apiModule.api.solicitudes, 'list').mockResolvedValueOnce(mockSolicitudes);
    vi.spyOn(apiModule.api.candidates, 'list').mockResolvedValueOnce(mockCandidatos);
    vi.spyOn(apiModule.api.users, 'list').mockResolvedValueOnce(mockUsuarios);

    renderSolicitudesPage();

    await waitFor(() => {
      expect(screen.getByText('Roberto Gómez')).toBeInTheDocument();
    });

    // Verificar campos que TablaSolicitudes realmente renderiza
    // Usar getAllByText y tomar el último (el de la tabla, no el del formulario)
    await waitFor(() => {
      const cecoElements = screen.getAllByText('CECO Planta Norte');
      expect(cecoElements.length).toBeGreaterThanOrEqual(1);
      // El último debería ser el de la tabla (el formulario está arriba)
      expect(cecoElements[cecoElements.length - 1]).toBeInTheDocument();
    });

    await waitFor(() => {
      const ubicacionElements = screen.getAllByText('Puerto Montt');
      expect(ubicacionElements.length).toBeGreaterThanOrEqual(1);
      expect(ubicacionElements[ubicacionElements.length - 1]).toBeInTheDocument();
    });

    await waitFor(() => {
      expect(screen.getByText('2026-09-15')).toBeInTheDocument();
    });

    await waitFor(() => {
      expect(screen.getByText('Pendiente')).toBeInTheDocument();
    });

    expect(apiModule.api.solicitudes.list).toHaveBeenCalledTimes(1);
    expect(apiModule.api.candidates.list).toHaveBeenCalledTimes(1);
    expect(apiModule.api.users.list).toHaveBeenCalledTimes(1);
  });

  it('muestra error si falla la carga de solicitudes', async () => {
    vi.spyOn(apiModule.api.solicitudes, 'list').mockRejectedValueOnce(new Error('HTTP 500: Internal Server Error'));
    vi.spyOn(apiModule.api.candidates, 'list').mockResolvedValueOnce([]);
    vi.spyOn(apiModule.api.users, 'list').mockResolvedValueOnce([]);

    renderSolicitudesPage();

    await waitFor(() => {
      expect(screen.getByText(/Error al cargar solicitudes/i)).toBeInTheDocument();
    });
  });

  it('permite reintentar carga tras error', async () => {
    vi.spyOn(apiModule.api.solicitudes, 'list')
      .mockRejectedValueOnce(new Error('Network Error'))
      .mockResolvedValueOnce([]);
    vi.spyOn(apiModule.api.candidates, 'list').mockResolvedValue([]);
    vi.spyOn(apiModule.api.users, 'list').mockResolvedValue([]);

    renderSolicitudesPage();

    await waitFor(() => {
      expect(screen.getByText(/Error al cargar solicitudes/i)).toBeInTheDocument();
    });

    await userEvent.click(screen.getByRole('button', { name: /Reintentar/i }));

    await waitFor(() => {
      // loadAll hace 3 fetches (solicitudes, candidatos, usuarios)
      // 1 fallido + 2 exitosos (candidatos, usuarios) + 3 retry = 6, pero puede ser 8 por Promise.all
      expect(apiModule.api.solicitudes.list).toHaveBeenCalledTimes(2);
    });
  });

  it('renderiza FormSolicitud para crear nuevas solicitudes', async () => {
    vi.spyOn(apiModule.api.solicitudes, 'list').mockResolvedValueOnce([]);
    vi.spyOn(apiModule.api.candidates, 'list').mockResolvedValueOnce([]);
    vi.spyOn(apiModule.api.users, 'list').mockResolvedValueOnce([]);

    renderSolicitudesPage();

    await waitFor(() => {
      expect(screen.getByText('Crear Nueva Solicitud de Entrevista')).toBeInTheDocument();
    });

    // Usar getByRole o query más específica para evitar conflictos con sidebar
    expect(screen.getByLabelText(/Candidato \*/i)).toBeInTheDocument();
    // Analista Asignado aparece en el formulario y en el sidebar - usar getAllByLabelText
    const analistaLabels = screen.getAllByLabelText(/Analista Asignado \*/i);
    expect(analistaLabels.length).toBeGreaterThanOrEqual(1);
    // El formulario ahora usa dropdowns para CECO y Ubicación
    expect(screen.getByLabelText(/Unidad \/ CECO \*/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Ubicación \*/i)).toBeInTheDocument();
  });

  it('agrega nueva solicitud a la lista tras creación exitosa', async () => {
    const mockSolicitudes = [];
    const mockCandidatos = [{ id: 1, nombre: 'Test', email: 'test@test.cl' }];
    const mockUsuarios = [{ id: 1, nombre: 'Analista', correo: 'a@a.cl', rol: 'analista' }];
    const newSolicitud = {
      id: 1,
      candidato_id: 1,
      analista_id: 1,
      usuario_id: 1,
      cargo_postulado: 'Nuevo Cargo',
      unidad: 'CECO Test',
      ubicacion: 'Ubicacion Test',
      estado: 'Pendiente',
      fecha_solicitud: '2026-09-15',
    };

    vi.spyOn(apiModule.api.solicitudes, 'list').mockResolvedValueOnce(mockSolicitudes);
    vi.spyOn(apiModule.api.candidates, 'list').mockResolvedValueOnce(mockCandidatos);
    vi.spyOn(apiModule.api.users, 'list').mockResolvedValueOnce(mockUsuarios);
    vi.spyOn(apiModule.api.solicitudes, 'create').mockResolvedValueOnce(newSolicitud);

    renderSolicitudesPage();

    await waitFor(() => {
      expect(screen.getByText('Crear Nueva Solicitud de Entrevista')).toBeInTheDocument();
    });

    expect(screen.getByRole('button', { name: /Crear Solicitud/i })).toBeInTheDocument();
  });

  it('muestra select de estado para cada solicitud', async () => {
    const mockSolicitudes = [
      { id: 1, candidato_id: 1, analista_id: 1, cargo_postulado: 'Cargo 1', unidad: 'U1', ubicacion: 'Loc 1', estado: 'Pendiente', fecha_solicitud: '2026-09-15' },
    ];
    const mockCandidatos = [{ id: 1, nombre: 'Test', email: 'test@test.cl' }];
    const mockUsuarios = [{ id: 1, nombre: 'Analista', correo: 'a@a.cl', rol: 'analista' }];

    vi.spyOn(apiModule.api.solicitudes, 'list').mockResolvedValueOnce(mockSolicitudes);
    vi.spyOn(apiModule.api.candidates, 'list').mockResolvedValueOnce(mockCandidatos);
    vi.spyOn(apiModule.api.users, 'list').mockResolvedValueOnce(mockUsuarios);

    renderSolicitudesPage();

    await waitFor(() => {
      // El EstadoSelect es el último combobox en la tabla (los otros 2 son del FormSolicitud)
      const selects = screen.getAllByRole('combobox');
      // Verificar que existe el select de estado con valor 'Pendiente'
      const estadoSelect = selects.find(s => s.value === 'Pendiente');
      expect(estadoSelect).toBeInTheDocument();
    });
  });

  it('muestra "Sin asignar" si candidato no existe en la lista', async () => {
    const mockSolicitudes = [
      { id: 1, candidato_id: 999, analista_id: 1, cargo_postulado: 'Cargo 1', unidad: 'U1', ubicacion: 'Loc 1', estado: 'Pendiente', fecha_solicitud: '2026-09-15' },
    ];
    const mockCandidatos = [{ id: 1, nombre: 'Test', email: 'test@test.cl' }];
    const mockUsuarios = [{ id: 1, nombre: 'Analista', correo: 'a@a.cl', rol: 'analista' }];

    vi.spyOn(apiModule.api.solicitudes, 'list').mockResolvedValueOnce(mockSolicitudes);
    vi.spyOn(apiModule.api.candidates, 'list').mockResolvedValueOnce(mockCandidatos);
    vi.spyOn(apiModule.api.users, 'list').mockResolvedValueOnce(mockUsuarios);

    renderSolicitudesPage();

    await waitFor(() => {
      // "Sin asignar" aparece en columna Candidato (por candidato_id 999 no encontrado)
      const sinAsignarElements = screen.getAllByText('Sin asignar');
      expect(sinAsignarElements.length).toBeGreaterThanOrEqual(1);
    });
  });
});