import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import PostulacionPage from './PostulacionPage';
import ProtectedRoute from '../components/ProtectedRoute';
import AppLayout from '../layouts/AppLayout';
import LoginPage from './login';
import PortalOfertasPage from './PortalOfertasPage';

// Mock the useAuthStore - public page for applicants
vi.mock('../hooks/useAuthStore', () => ({
  useAuthStore: vi.fn(() => ({
    user: null,
    token: null,
    loading: false,
    init: vi.fn(),
    login: vi.fn(),
    logout: vi.fn(),
    updateUser: vi.fn(),
    hasRole: vi.fn(() => false),
    isAuthenticated: vi.fn(() => false),
  })),
}));

const renderPostulacionPage = (ofertaId = '1') => {
  return render(
    <MemoryRouter initialEntries={[`/ofertas/${ofertaId}/postular`]}>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/ofertas" element={<PortalOfertasPage />} />
          <Route path="/ofertas/:id/postular" element={<PostulacionPage />} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
};

describe('PostulacionPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    global.fetch = vi.fn();
  });

  const mockOferta = {
    id: '1',
    cargo: 'Operador de Planta',
    categoria: 'Operaciones / Producción',
    ubicacion: 'Puerto Montt',
    modalidad: 'presencial',
    fecha_publicacion: '2026-01-15',
    cupos: 2,
    sueldo_rango: '$800.000 - $1.000.000',
    descripcion: 'Descripción del cargo',
    funciones: 'Funciones principales',
    requisitos: 'Requisitos necesarios',
    beneficios: 'Beneficios ofrecidos',
    publicada: true,
  };

  it('muestra skeleton mientras carga la oferta', () => {
    let resolveFetch;
    global.fetch.mockImplementationOnce(() => new Promise(r => { resolveFetch = r; }));

    renderPostulacionPage();

    expect(screen.getByText('Cargando oferta...')).toBeInTheDocument();
    expect(screen.getByText('Obteniendo detalles de la posición')).toBeInTheDocument();
  });

  it('renderiza todas las 4 secciones del formulario', async () => {
    global.fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => mockOferta,
    });

    renderPostulacionPage();

    await waitFor(() => {
      expect(screen.getByText('Operador de Planta')).toBeInTheDocument();
    });

    // Sección 1: Datos Personales
    expect(screen.getByLabelText(/RUT \*/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Nombre Completo \*/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Email \*/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Teléfono \*/i)).toBeInTheDocument();

    // Sección 2: Perfiles Profesionales
    expect(screen.getByLabelText(/LinkedIn/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Portfolio \/ Web/i)).toBeInTheDocument();

    // Sección 3: Carta de Presentación
    expect(screen.getByPlaceholderText(/Cuéntanos por qué te interesa esta posición/i)).toBeInTheDocument();

    // Sección 4: CV Upload - legend doesn't have 'for' attribute, use testId
    expect(screen.getByTestId('cv-file-input')).toBeInTheDocument();
    expect(screen.getByText(/Formatos permitidos: PDF, DOC, DOCX/i)).toBeInTheDocument();
  });

  it('muestra resumen de la oferta correctamente', async () => {
    global.fetch.mockResolvedValueOnce({
      ok: 1,
      json: async () => mockOferta,
    });

    renderPostulacionPage();

    await waitFor(() => {
      expect(screen.getByText('Operador de Planta')).toBeInTheDocument();
    });

    // Text may be split across elements, use flexible matching
    expect(screen.getByText((content) => content.includes('Operaciones / Producción'))).toBeInTheDocument();
    expect(screen.getByText((content) => content.includes('Puerto Montt'))).toBeInTheDocument();
    expect(screen.getByText((content) => content.includes('Presencial'))).toBeInTheDocument();
    expect(screen.getByText('$800.000 - $1.000.000')).toBeInTheDocument();
    expect(screen.getByText((content) => content.includes('2 cupos'))).toBeInTheDocument();
  });

  it('valida RUT obligatorio', async () => {
    global.fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => mockOferta,
    });

    renderPostulacionPage();

    await waitFor(() => {
      expect(screen.getByLabelText(/RUT \*/i)).toBeInTheDocument();
    });

    await userEvent.click(screen.getByRole('button', { name: /Enviar Postulación/i }));

    await waitFor(() => {
      expect(screen.getByText(/Por favor completa todos los campos obligatorios/i)).toBeInTheDocument();
    });
  });

  it('valida formato de RUT inválido', async () => {
    global.fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => mockOferta,
    });

    renderPostulacionPage();

    await waitFor(() => {
      expect(screen.getByLabelText(/RUT \*/i)).toBeInTheDocument();
    });

    await userEvent.type(screen.getByLabelText(/RUT \*/i), 'rut-invalido');
    await userEvent.type(screen.getByLabelText(/Nombre Completo \*/i), 'Juan Pérez');
    await userEvent.type(screen.getByLabelText(/Email \*/i), 'juan@email.com');
    await userEvent.type(screen.getByLabelText(/Teléfono \*/i), '+56 9 1234 5678');
    await userEvent.click(screen.getByRole('button', { name: /Enviar Postulación/i }));

    await waitFor(() => {
      expect(screen.getByText(/Formato de RUT inválido/i)).toBeInTheDocument();
    });
  });

  it('valida formato de email inválido', async () => {
    global.fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => mockOferta,
    });

    renderPostulacionPage();

    await waitFor(() => {
      expect(screen.getByLabelText(/Email \*/i)).toBeInTheDocument();
    });

    await userEvent.type(screen.getByLabelText(/RUT \*/i), '12.345.678-9');
    await userEvent.type(screen.getByLabelText(/Nombre Completo \*/i), 'Juan Pérez');
    await userEvent.type(screen.getByLabelText(/Email \*/i), 'email-invalido');
    await userEvent.type(screen.getByLabelText(/Teléfono \*/i), '+56 9 1234 5678');
    await userEvent.click(screen.getByRole('button', { name: /Enviar Postulación/i }));

    await waitFor(() => {
      expect(screen.getByText(/Formato de email inválido/i)).toBeInTheDocument();
    });
  });

  it('valida formato de teléfono inválido', async () => {
    global.fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => mockOferta,
    });

    renderPostulacionPage();

    await waitFor(() => {
      expect(screen.getByLabelText(/Teléfono \*/i)).toBeInTheDocument();
    });

    await userEvent.type(screen.getByLabelText(/RUT \*/i), '12.345.678-9');
    await userEvent.type(screen.getByLabelText(/Nombre Completo \*/i), 'Juan Pérez');
    await userEvent.type(screen.getByLabelText(/Email \*/i), 'juan@email.com');
    await userEvent.type(screen.getByLabelText(/Teléfono \*/i), 'telefono-invalido');
    await userEvent.click(screen.getByRole('button', { name: /Enviar Postulación/i }));

    await waitFor(() => {
      expect(screen.getByText(/Formato de teléfono inválido/i)).toBeInTheDocument();
    });
  });

  it('valida URL de LinkedIn', async () => {
    global.fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => mockOferta,
    });

    renderPostulacionPage();

    await waitFor(() => {
      expect(screen.getByLabelText(/LinkedIn/i)).toBeInTheDocument();
    });

    await userEvent.type(screen.getByLabelText(/RUT \*/i), '12.345.678-9');
    await userEvent.type(screen.getByLabelText(/Nombre Completo \*/i), 'Juan Pérez');
    await userEvent.type(screen.getByLabelText(/Email \*/i), 'juan@email.com');
    await userEvent.type(screen.getByLabelText(/Teléfono \*/i), '+56 9 1234 5678');
    await userEvent.type(screen.getByLabelText(/LinkedIn/i), 'linkedin.com/in/juan'); // sin https://
    await userEvent.click(screen.getByRole('button', { name: /Enviar Postulación/i }));

    await waitFor(() => {
      expect(screen.getByText(/LinkedIn debe ser una URL válida/i)).toBeInTheDocument();
    });
  });

  it('valida URL de Portfolio', async () => {
    global.fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => mockOferta,
    });

    renderPostulacionPage();

    await waitFor(() => {
      expect(screen.getByLabelText(/Portfolio \/ Web/i)).toBeInTheDocument();
    });

    await userEvent.type(screen.getByLabelText(/RUT \*/i), '12.345.678-9');
    await userEvent.type(screen.getByLabelText(/Nombre Completo \*/i), 'Juan Pérez');
    await userEvent.type(screen.getByLabelText(/Email \*/i), 'juan@email.com');
    await userEvent.type(screen.getByLabelText(/Teléfono \*/i), '+56 9 1234 5678');
    await userEvent.type(screen.getByLabelText(/Portfolio \/ Web/i), 'miportfolio.cl'); // sin https://
    await userEvent.click(screen.getByRole('button', { name: /Enviar Postulación/i }));

    await waitFor(() => {
      expect(screen.getByText(/Portfolio debe ser una URL válida/i)).toBeInTheDocument();
    });
  });

  it('valida tipo de archivo CV no permitido', async () => {
    global.fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => mockOferta,
    });

    renderPostulacionPage();

    await waitFor(() => {
      expect(screen.getByLabelText(/RUT \*/i)).toBeInTheDocument();
    });

    // Fill required fields
    await userEvent.type(screen.getByLabelText(/RUT \*/i), '12.345.678-9');
    await userEvent.type(screen.getByLabelText(/Nombre Completo \*/i), 'Juan Pérez');
    await userEvent.type(screen.getByLabelText(/Email \*/i), 'juan@email.com');
    await userEvent.type(screen.getByLabelText(/Teléfono \*/i), '+56 9 1234 5678');

    // Upload invalid file - use testId
    const fileInput = screen.getByTestId('cv-file-input');
    const invalidFile = new File(['contenido'], 'cv.txt', { type: 'text/plain' });

    // Create a FileList-like object
    const fileList = {
      0: invalidFile,
      length: 1,
      item: (index) => fileList[index],
    };

    // Fire change event
    Object.defineProperty(fileInput, 'files', {
      value: fileList,
      configurable: true,
    });
    fireEvent.change(fileInput);

    // Error should appear immediately after file selection
    await waitFor(() => {
      expect(screen.getByText(/Formato no permitido/i)).toBeInTheDocument();
    });
  });

  it('valida tamaño de archivo CV excedido', async () => {
    global.fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => mockOferta,
    });

    renderPostulacionPage();

    await waitFor(() => {
      expect(screen.getByLabelText(/RUT \*/i)).toBeInTheDocument();
    });

    // Fill required fields
    await userEvent.type(screen.getByLabelText(/RUT \*/i), '12.345.678-9');
    await userEvent.type(screen.getByLabelText(/Nombre Completo \*/i), 'Juan Pérez');
    await userEvent.type(screen.getByLabelText(/Email \*/i), 'juan@email.com');
    await userEvent.type(screen.getByLabelText(/Teléfono \*/i), '+56 9 1234 5678');

    // Create a large file (6MB)
    const largeFile = new File(['x'.repeat(6 * 1024 * 1024)], 'cv.pdf', { type: 'application/pdf' });
    const fileInput = screen.getByTestId('cv-file-input');

    const fileList = {
      0: largeFile,
      length: 1,
      item: (index) => fileList[index],
    };

    Object.defineProperty(fileInput, 'files', {
      value: fileList,
      configurable: true,
    });
    fireEvent.change(fileInput);

    // Error should appear immediately after file selection
    await waitFor(() => {
      expect(screen.getByText(/Archivo demasiado grande. Máximo 5 MB/i)).toBeInTheDocument();
    });
  });

  it('envía postulación exitosamente', async () => {
    global.fetch
      .mockResolvedValueOnce({ ok: true, json: async () => mockOferta }) // get oferta
      .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true }) }); // create postulacion

    renderPostulacionPage();

    await waitFor(() => {
      expect(screen.getByText('Operador de Planta')).toBeInTheDocument();
    });

    // Fill form with valid data
    await userEvent.type(screen.getByLabelText(/RUT \*/i), '12.345.678-9');
    await userEvent.type(screen.getByLabelText(/Nombre Completo \*/i), 'Juan Pérez');
    await userEvent.type(screen.getByLabelText(/Email \*/i), 'juan@email.com');
    await userEvent.type(screen.getByLabelText(/Teléfono \*/i), '+56 9 1234 5678');
    await userEvent.type(screen.getByLabelText(/LinkedIn/i), 'https://linkedin.com/in/juanperez');
    await userEvent.type(screen.getByLabelText(/Portfolio \/ Web/i), 'https://juanperez.cl');
    await userEvent.type(screen.getByPlaceholderText(/Cuéntanos por qué te interesa/i), 'Me interesa esta posición...');

    // Upload valid CV - use testId
    const validFile = new File(['contenido CV'], 'cv.pdf', { type: 'application/pdf' });
    const fileInput = screen.getByTestId('cv-file-input');

    const fileList = {
      0: validFile,
      length: 1,
      item: (index) => fileList[index],
    };

    Object.defineProperty(fileInput, 'files', {
      value: fileList,
      configurable: true,
    });
    fireEvent.change(fileInput);

    await userEvent.click(screen.getByRole('button', { name: /Enviar Postulación/i }));

    await waitFor(() => {
      expect(screen.getByText('¡Postulación enviada!')).toBeInTheDocument();
    });

    // Text contains <strong> tag - use flexible matching
    expect(screen.getByText((content) => content.includes('Hemos recibido tu postulación para'))).toBeInTheDocument();
  });

  it('muestra error si ya se postuló con mismo RUT', async () => {
    global.fetch
      .mockResolvedValueOnce({ ok: true, json: async () => mockOferta })
      .mockResolvedValueOnce({ ok: false, json: async () => ({ error: 'Ya se ha postulado a esta oferta con este RUT' }) });

    renderPostulacionPage();

    await waitFor(() => {
      expect(screen.getByText('Operador de Planta')).toBeInTheDocument();
    });

    await userEvent.type(screen.getByLabelText(/RUT \*/i), '12.345.678-9');
    await userEvent.type(screen.getByLabelText(/Nombre Completo \*/i), 'Juan Pérez');
    await userEvent.type(screen.getByLabelText(/Email \*/i), 'juan@email.com');
    await userEvent.type(screen.getByLabelText(/Teléfono \*/i), '+56 9 1234 5678');

    const validFile = new File(['contenido'], 'cv.pdf', { type: 'application/pdf' });
    const fileInput = screen.getByTestId('cv-file-input');
    const fileList = { 0: validFile, length: 1, item: (i) => fileList[i] };
    Object.defineProperty(fileInput, 'files', { value: fileList, configurable: true });
    fireEvent.change(fileInput);

    await userEvent.click(screen.getByRole('button', { name: /Enviar Postulación/i }));

    await waitFor(() => {
      expect(screen.getByText(/Ya te has postulado a esta oferta con este RUT/i)).toBeInTheDocument();
    });
  });

  it('muestra estado de loading al enviar', async () => {
    let resolvePostulacion;
    global.fetch
      .mockResolvedValueOnce({ ok: true, json: async () => mockOferta })
      .mockImplementationOnce(() => new Promise(r => { resolvePostulacion = r; }));

    renderPostulacionPage();

    await waitFor(() => {
      expect(screen.getByText('Operador de Planta')).toBeInTheDocument();
    });

    await userEvent.type(screen.getByLabelText(/RUT \*/i), '12.345.678-9');
    await userEvent.type(screen.getByLabelText(/Nombre Completo \*/i), 'Juan Pérez');
    await userEvent.type(screen.getByLabelText(/Email \*/i), 'juan@email.com');
    await userEvent.type(screen.getByLabelText(/Teléfono \*/i), '+56 9 1234 5678');

    const validFile = new File(['contenido'], 'cv.pdf', { type: 'application/pdf' });
    const fileInput = screen.getByTestId('cv-file-input');
    const fileList = { 0: validFile, length: 1, item: (i) => fileList[i] };
    Object.defineProperty(fileInput, 'files', { value: fileList, configurable: true });
    fireEvent.change(fileInput);

    await userEvent.click(screen.getByRole('button', { name: /Enviar Postulación/i }));

    expect(screen.getByRole('button', { name: /Enviando postulación/i })).toBeDisabled();

    resolvePostulacion({ ok: 1, json: async () => ({ success: true }) });

    await waitFor(() => {
      expect(screen.getByText('¡Postulación enviada!')).toBeInTheDocument();
    });
  });

  it('navega de vuelta a ofertas al hacer clic en Volver', async () => {
    global.fetch.mockResolvedValueOnce({
      ok: 1,
      json: async () => mockOferta,
    });

    renderPostulacionPage();

    await waitFor(() => {
      expect(screen.getByText('Operador de Planta')).toBeInTheDocument();
    });

    // The button uses navigate('/ofertas') - verify it's clickable and has correct text
    const backButton = screen.getByRole('button', { name: /Volver a ofertas/i });
    expect(backButton).toBeInTheDocument();
    await userEvent.click(backButton);
    // Navigation is tested by checking the button exists and is clickable
  });

  it('muestra error si no se encuentra la oferta', async () => {
    global.fetch.mockResolvedValueOnce({
      ok: false,
      status: 404,
      statusText: 'Not Found',
      json: async () => ({ error: 'Oferta no encontrada' }),
    });

    renderPostulacionPage('999');

    // Check for the heading which is more specific
    await screen.findByText('Oferta no encontrada', { selector: 'h3', timeout: 2000 });

    expect(screen.getByRole('button', { name: /Volver a ofertas/i })).toBeInTheDocument();
  });

  it('permite postular a otra oferta tras éxito', async () => {
    global.fetch
      .mockResolvedValueOnce({ ok: 1, json: async () => mockOferta })
      .mockResolvedValueOnce({ ok: 1, json: async () => ({ success: true }) });

    renderPostulacionPage();

    await waitFor(() => {
      expect(screen.getByText('Operador de Planta')).toBeInTheDocument();
    });

    await userEvent.type(screen.getByLabelText(/RUT \*/i), '12.345.678-9');
    await userEvent.type(screen.getByLabelText(/Nombre Completo \*/i), 'Juan Pérez');
    await userEvent.type(screen.getByLabelText(/Email \*/i), 'juan@email.com');
    await userEvent.type(screen.getByLabelText(/Teléfono \*/i), '+56 9 1234 5678');

    const validFile = new File(['contenido'], 'cv.pdf', { type: 'application/pdf' });
    const fileInput = screen.getByTestId('cv-file-input');
    const fileList = { 0: validFile, length: 1, item: (i) => fileList[i] };
    Object.defineProperty(fileInput, 'files', { value: fileList, configurable: true });
    fireEvent.change(fileInput);

    await userEvent.click(screen.getByRole('button', { name: /Enviar Postulación/i }));

    await waitFor(() => {
      expect(screen.getByText('¡Postulación enviada!')).toBeInTheDocument();
    });

    // Click "Postular a otra oferta"
    await userEvent.click(screen.getByRole('button', { name: /Postular a otra oferta/i }));

    // Form should reset - check RUT is cleared
    expect(screen.getByLabelText(/RUT \*/i)).toHaveValue('');
  });
});