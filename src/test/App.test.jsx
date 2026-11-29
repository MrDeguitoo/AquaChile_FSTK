import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import LoginPage from '../pages/login';
import DashboardPage from '../pages/DashboardPage';
import CandidatosPage from '../pages/CandidatosPage';
import SolicitudesPage from '../pages/SolicitudesPage';
import ProtectedRoute from '../components/ProtectedRoute';
import AppLayout from '../layouts/AppLayout';

// Mock the useAuthStore to return authenticated user immediately
vi.mock('../hooks/useAuthStore', () => ({
  useAuthStore: vi.fn(() => ({
    user: { id: 1, nombre: 'Analista de Reclutamiento', email: 'analista@aquachile.cl', rol: 'analista' },
    token: 'mock-token',
    loading: false,
    init: vi.fn(),
    login: vi.fn(),
    logout: vi.fn(),
    updateUser: vi.fn(),
    hasRole: vi.fn((roles) => {
      const userRoles = Array.isArray(roles) ? roles : [roles];
      return userRoles.includes('analista');
    }),
    isAuthenticated: vi.fn(() => true),
  })),
}));

// Wrapper que usa MemoryRouter para testing de navegación
const renderWithRouter = (initialPath = '/login') => {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route element={<ProtectedRoute />}>
            <Route element={<AppLayout />}>
              <Route path="/" element={<DashboardPage />} />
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
  });

  it('muestra formulario de login en /login', () => {
    renderWithRouter('/login');

    expect(screen.getByText('Ingresar al Sistema')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { type: 'email' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { type: 'password' })).toBeInTheDocument();
  });

  it('renderiza DashboardPage cuando hay sesión y navega a /', () => {
    renderWithRouter('/');

    expect(screen.getByText('Dashboard de Evaluaciones')).toBeInTheDocument();
  });
});

describe('App - Login page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('muestra formulario de login con campos correctos', () => {
    renderWithRouter('/login');

    expect(screen.getByText('Ingresar al Sistema')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('usuario@aquachile.cl')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Ingresar al Sistema/i })).toBeInTheDocument();

    // Botones demo
    expect(screen.getByText('👔 analista')).toBeInTheDocument();
    expect(screen.getByText('🧠 evaluador')).toBeInTheDocument();
    expect(screen.getByText('👑 admin')).toBeInTheDocument();
  });

  it('muestra título AquaChile MVP', () => {
    renderWithRouter('/login');

    expect(screen.getByText('AquaChile MVP')).toBeInTheDocument();
    expect(screen.getByText('Plataforma de Evaluación Psicolaboral')).toBeInTheDocument();
  });
});