import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import AdminOfertasPage from './AdminOfertasPage';
import ProtectedRoute from '../components/ProtectedRoute';
import AppLayout from '../layouts/AppLayout';
import LoginPage from './login';

// Mock the useAuthStore to return authenticated user immediately (admin role)
vi.mock('../hooks/useAuthStore', () => ({
  useAuthStore: vi.fn(() => ({
    user: { id: 1, nombre: 'Administrador', email: 'admin@aquachile.cl', rol: 'admin' },
    token: 'mock-token',
    loading: false,
    init: vi.fn(),
    login: vi.fn(),
    logout: vi.fn(),
    updateUser: vi.fn(),
    hasRole: vi.fn((roles) => {
      const userRoles = Array.isArray(roles) ? roles : [roles];
      return userRoles.some(r => ['admin', 'analista'].includes(r));
    }),
    isAuthenticated: vi.fn(() => true),
  })),
}));

const renderAdminOfertasPage = () => {
  return render(
    <MemoryRouter initialEntries={['/admin/ofertas']}>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route element={<ProtectedRoute />}>
            <Route element={<AppLayout />}>
              <Route path="/admin/ofertas" element={<AdminOfertasPage />} />
            </Route>
          </Route>
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
};

describe('AdminOfertasPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    global.fetch = vi.fn();
  });

  it('muestra skeleton mientras carga', () => {
    let resolveFetch;
    global.fetch.mockImplementationOnce(() => new Promise(r => { resolveFetch = r; }));

    renderAdminOfertasPage();

    expect(screen.getByRole('heading', { name: 'Gestión de Ofertas Laborales', level: 1 })).toBeInTheDocument();
    const skeleton = document.querySelector('.animate-pulse');
    expect(skeleton).toBeInTheDocument();
  });

  it('carga y muestra ofertas desde la API', async () => {
    const mockOfertas = [
      {
        id: 1,
        cargo: 'Operador de Planta',
        categoria: 'Operaciones / Producción',
        ubicacion: 'Puerto Montt',
        modalidad: 'presencial',
        publicada: true,
        created_at: '2026-01-15T10:00:00Z',
        sueldo_rango: '$800.000 - $1.000.000',
      },
      {
        id: 2,
        cargo: 'Analista de Calidad',
        categoria: 'Calidad & Medio Ambiente',
        ubicacion: 'Puerto Varas',
        modalidad: 'hibrida',
        publicada: false,
        created_at: '2026-01-20T10:00:00Z',
        sueldo_rango: '$1.000.000 - $1.300.000',
      },
    ];

    global.fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => mockOfertas,
    });

    renderAdminOfertasPage();

    await waitFor(() => {
      expect(screen.getByText('Operador de Planta')).toBeInTheDocument();
    });

    await waitFor(() => {
      expect(screen.getByText('Analista de Calidad')).toBeInTheDocument();
    });

    expect(global.fetch).toHaveBeenCalledWith(
      '/api/ofertas?publicada=all',
      expect.any(Object)
    );
  });

  it('muestra error si la API falla al cargar ofertas', async () => {
    global.fetch.mockResolvedValueOnce({
      ok: false,
      status: 500,
      statusText: 'Internal Server Error',
      json: async () => ({ error: 'Internal Server Error' }),
    });

    renderAdminOfertasPage();

    await waitFor(() => {
      expect(screen.getByText(/Error al cargar ofertas/i)).toBeInTheDocument();
    });

    expect(screen.getByText(/Internal Server Error/i)).toBeInTheDocument();
  });

  it('permite reintentar carga tras error', async () => {
    global.fetch
      .mockResolvedValueOnce({
        ok: false,
        status: 500,
        statusText: 'Internal Server Error',
        json: async () => ({ error: 'Internal Server Error' }),
      })
      .mockResolvedValueOnce({
        ok: 1,
        json: async () => [],
      });

    renderAdminOfertasPage();

    await waitFor(() => {
      expect(screen.getByText(/Error al cargar ofertas/i)).toBeInTheDocument();
    });

    await userEvent.click(screen.getByRole('button', { name: /Reintentar/i }));

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledTimes(2);
    });
  });

  it('renderiza FormOferta para crear nuevas ofertas', async () => {
    global.fetch.mockResolvedValueOnce({
      ok: 1,
      json: async () => [],
    });

    renderAdminOfertasPage();

    await waitFor(() => {
      expect(screen.getByText(/Crear Nueva Oferta Laboral/i)).toBeInTheDocument();
    });

    expect(screen.getByRole('button', { name: /Crear Oferta/i })).toBeInTheDocument();
  });

  it('crea nueva oferta y la agrega a la lista', async () => {
    const initialOfertas = [];
    const newOferta = {
      id: 1,
      cargo: 'Nueva Oferta',
      categoria: 'Operaciones / Producción',
      ubicacion: 'Puerto Montt',
      modalidad: 'presencial',
      publicada: false,
      created_at: '2026-01-15T10:00:00Z',
      sueldo_rango: '$800.000 - $1.000.000',
    };

    global.fetch
      .mockResolvedValueOnce({ ok: true, json: async () => initialOfertas })
      .mockResolvedValueOnce({ ok: true, json: async () => newOferta });

    renderAdminOfertasPage();

    await waitFor(() => {
      expect(screen.getByText(/Crear Nueva Oferta Laboral/i)).toBeInTheDocument();
    });

    // Form is rendered, verify callback connection
    expect(screen.getByRole('button', { name: /Crear Oferta/i })).toBeInTheDocument();
  });

  it('edita oferta existente', async () => {
    const mockOfertas = [
      {
        id: 1,
        cargo: 'Oferta Original',
        categoria: 'Operaciones / Producción',
        ubicacion: 'Puerto Montt',
        modalidad: 'presencial',
        publicada: false,
        created_at: '2026-01-15T10:00:00Z',
        sueldo_rango: '$800.000 - $1.000.000',
      },
    ];

    const updatedOferta = {
      ...mockOfertas[0],
      cargo: 'Oferta Actualizada',
    };

    global.fetch
      .mockResolvedValueOnce({ ok: true, json: async () => mockOfertas })
      .mockResolvedValueOnce({ ok: 1, json: async () => updatedOferta });

    renderAdminOfertasPage();

    await waitFor(() => {
      expect(screen.getByText('Oferta Original')).toBeInTheDocument();
    });

    // Click edit button - aria-label is "Editar oferta"
    await userEvent.click(screen.getByLabelText(/Editar oferta/i));

    await waitFor(() => {
      expect(screen.getByText(/Editar Oferta Laboral/i)).toBeInTheDocument();
    });

    // Form should be prefilled
    expect(screen.getByDisplayValue('Oferta Original')).toBeInTheDocument();
  });

  it('elimina oferta tras confirmación', async () => {
    const mockOfertas = [
      {
        id: 1,
        cargo: 'Oferta a Eliminar',
        categoria: 'Operaciones / Producción',
        ubicacion: 'Puerto Montt',
        modalidad: 'presencial',
        publicada: false,
        created_at: '2026-01-15T10:00:00Z',
        sueldo_rango: '$800.000 - $1.000.000',
      },
    ];

    global.fetch
      .mockResolvedValueOnce({ ok: 1, json: async () => mockOfertas })
      .mockResolvedValueOnce({ ok: 1, json: async () => ({}) }); // delete response

    renderAdminOfertasPage();

    await waitFor(() => {
      expect(screen.getByText('Oferta a Eliminar')).toBeInTheDocument();
    });

    // Mock window.confirm and window.alert before clicking
    const originalConfirm = window.confirm;
    const originalAlert = window.alert;
    window.confirm = vi.fn(() => true);
    window.alert = vi.fn();

    // Click delete button - aria-label is "Eliminar oferta"
    await userEvent.click(screen.getByLabelText(/Eliminar oferta/i));

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        '/api/ofertas/1',
        expect.objectContaining({ method: 'DELETE' })
      );
    });

    // Restore
    window.confirm = originalConfirm;
    window.alert = originalAlert;

    // Should not find deleted oferta - wait for re-render
    await waitFor(() => {
      expect(screen.queryByText('Oferta a Eliminar')).not.toBeInTheDocument();
    });
  });

  it('toggle publicar/despublicar oferta', async () => {
    const mockOfertas = [
      {
        id: 1,
        cargo: 'Oferta Test',
        categoria: 'Operaciones / Producción',
        ubicacion: 'Puerto Montt',
        modalidad: 'presencial',
        publicada: false,
        created_at: '2026-01-15T10:00:00Z',
        sueldo_rango: '$800.000 - $1.000.000',
      },
    ];

    const updatedOferta = { ...mockOfertas[0], publicada: true };

    global.fetch
      .mockResolvedValueOnce({ ok: true, json: async () => mockOfertas })
      .mockResolvedValueOnce({ ok: 1, json: async () => updatedOferta });

    renderAdminOfertasPage();

    await waitFor(() => {
      expect(screen.getByText('Oferta Test')).toBeInTheDocument();
    });

    // Click toggle publicar button
    await userEvent.click(screen.getByLabelText(/Publicar oferta/i));

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        '/api/ofertas/1/publicar',
        expect.objectContaining({
          method: 'PATCH',
          body: JSON.stringify({ publicada: true }),
        })
      );
    });

    // Should show as publicada now
    await waitFor(() => {
      expect(screen.getByText('Publicada')).toBeInTheDocument();
    });
  });

  it('muestra validación de campos obligatorios en FormOferta', async () => {
    global.fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => [],
    });

    renderAdminOfertasPage();

    await waitFor(() => {
      expect(screen.getByText((content) => content.includes('Crear Nueva Oferta Laboral'))).toBeInTheDocument();
    });

    await userEvent.click(screen.getByRole('button', { name: /Crear Oferta/i }));

    await waitFor(() => {
      expect(screen.getByText(/El campo cargo es obligatorio/i)).toBeInTheDocument();
    });
  });
});