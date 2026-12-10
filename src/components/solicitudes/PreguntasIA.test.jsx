import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PreguntasIA from './PreguntasIA';

// Mock alert para tests
vi.stubGlobal('alert', vi.fn());

const preguntasMock = [
  {
    categoria: 'conductual',
    pregunta: '¿Cómo manejas el estrés en el trabajo?',
    objetivo: 'Evaluar manejo de presión'
  },
  {
    categoria: 'situacional',
    pregunta: '¿Qué harías ante un conflicto con un compañero?',
    objetivo: 'Evaluar resolución de conflictos'
  },
  {
    categoria: 'tecnica',
    pregunta: 'Explica el proceso de acuicultura',
    objetivo: 'Evaluar conocimiento técnico'
  }
];

const respuestaExitosa = {
  preguntas: preguntasMock,
  criterios: [
    'Preguntas basadas solo en cargo, familia de cargo y unidad',
    'Mezcla de preguntas conductuales, situacionales y técnicas',
    'Sin datos personales del candidato'
  ],
  advertencia: 'Son sugerencias de un modelo de IA local, pueden contener errores o sesgos, requieren revisión humana y no constituyen una decisión de contratación o descarte.',
  modelo: 'llama3.2:3b',
  requiere_revision_humana: true,
  generado_en: '2026-11-29T22:00:00.000Z'
};

describe('PreguntasIA', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    global.fetch = vi.fn();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('no renderiza nada si solicitudId es null/undefined', () => {
    const { container } = render(<PreguntasIA solicitudId={null} onClose={vi.fn()} />);
    expect(container.firstChild).toBeNull();

    const { container: container2 } = render(<PreguntasIA solicitudId={undefined} onClose={vi.fn()} />);
    expect(container2.firstChild).toBeNull();
  });

  it('muestra estado de carga mientras espera la respuesta', async () => {
    let resolveFetch;
    const fetchPromise = new Promise(resolve => { resolveFetch = resolve; });
    global.fetch.mockReturnValue(fetchPromise);

    render(<PreguntasIA solicitudId={1} onClose={vi.fn()} />);

    expect(screen.getByText('Generando preguntas con IA...')).toBeInTheDocument();
    expect(screen.getByText('Esto puede tardar unos segundos')).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    resolveFetch({
      ok: true,
      json: async () => respuestaExitosa
    });

    await waitFor(() => {
      expect(screen.getByText('Preguntas sugeridas (3)')).toBeInTheDocument();
    });
  });

  it('muestra advertencia, criterios y preguntas en caso de éxito', async () => {
    global.fetch.mockResolvedValue({
      ok: true,
      json: async () => respuestaExitosa
    });

    render(<PreguntasIA solicitudId={1} onClose={vi.fn()} />);

    // Esperar a que termine el loading y aparezcan las preguntas
    await waitFor(() => {
      expect(screen.queryByText('Generando preguntas con IA...')).not.toBeInTheDocument();
    });

    await waitFor(() => {
      expect(screen.getByText('Preguntas sugeridas (3)')).toBeInTheDocument();
    });

    // Verificar que el contenedor de advertencia (role="note") existe
    await waitFor(() => {
      expect(screen.getByRole('note')).toBeInTheDocument();
    });

    // Advertencia - usar getByRole para el contenedor y luego verificar contenido
    const noteContainer = screen.getByRole('note');
    expect(noteContainer).toHaveTextContent('Advertencia importante');
    expect(noteContainer).toHaveTextContent('Son sugerencias de un modelo de IA local');

    // Criterios
    expect(screen.getByText('Criterios de generación (3)')).toBeInTheDocument();
    expect(screen.getByText('Preguntas basadas solo en cargo, familia de cargo y unidad')).toBeInTheDocument();
    expect(screen.getByText('Mezcla de preguntas conductuales, situacionales y técnicas')).toBeInTheDocument();
    expect(screen.getByText('Sin datos personales del candidato')).toBeInTheDocument();

    // Modelo
    expect(screen.getByText('llama3.2:3b')).toBeInTheDocument();

    // Preguntas
    expect(screen.getByText('Preguntas sugeridas (3)')).toBeInTheDocument();
    expect(screen.getByText('¿Cómo manejas el estrés en el trabajo?')).toBeInTheDocument();
    expect(screen.getByText('¿Qué harías ante un conflicto con un compañero?')).toBeInTheDocument();
    expect(screen.getByText('Explica el proceso de acuicultura')).toBeInTheDocument();

    // Categorías visibles
    expect(screen.getByText('conductual')).toBeInTheDocument();
    expect(screen.getByText('situacional')).toBeInTheDocument();
    expect(screen.getByText('tecnica')).toBeInTheDocument();
  });

  it('permite seleccionar preguntas con checkbox y habilita botón copiar', async () => {
    global.fetch.mockResolvedValue({
      ok: true,
      json: async () => respuestaExitosa
    });

    const user = userEvent.setup();
    render(<PreguntasIA solicitudId={1} onClose={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText('Preguntas sugeridas (3)')).toBeInTheDocument();
    });

    // Inicialmente botón copiar deshabilitado
    const botonCopiar = screen.getByRole('button', { name: /Copiar 0 pregunta/ });
    expect(botonCopiar).toBeDisabled();

    // Seleccionar primera pregunta
    const checkboxes = screen.getAllByRole('checkbox');
    await user.click(checkboxes[0]);

    // Botón copiar habilitado con 1 seleccionada
    expect(screen.getByRole('button', { name: /Copiar 1 pregunta seleccionada/ })).not.toBeDisabled();

    // Seleccionar segunda pregunta
    await user.click(checkboxes[1]);

    // Botón copiar con 2 seleccionadas
    expect(screen.getByRole('button', { name: /Copiar 2 preguntas seleccionadas/ })).not.toBeDisabled();
  });

  it('habilita botón copiar al seleccionar preguntas y muestra contador', async () => {
    global.fetch.mockResolvedValue({
      ok: true,
      json: async () => respuestaExitosa
    });

    const user = userEvent.setup();
    render(<PreguntasIA solicitudId={1} onClose={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText('Preguntas sugeridas (3)')).toBeInTheDocument();
    });

    // Esperar a que termine el loading
    await waitFor(() => {
      expect(screen.queryByText('Generando preguntas con IA...')).not.toBeInTheDocument();
    });

    // Inicialmente botón copiar deshabilitado
    let botonCopiar = screen.getByRole('button', { name: /Copiar 0 pregunta/ });
    expect(botonCopiar).toBeDisabled();

    // Seleccionar primera pregunta
    const checkboxes = screen.getAllByRole('checkbox');
    await user.click(checkboxes[0]);

    // Botón copiar habilitado con 1 seleccionada
    botonCopiar = screen.getByRole('button', { name: /Copiar 1 pregunta seleccionada/ });
    expect(botonCopiar).not.toBeDisabled();

    // Seleccionar segunda pregunta
    await user.click(checkboxes[1]);

    // Botón copiar con 2 seleccionadas
    botonCopiar = screen.getByRole('button', { name: /Copiar 2 preguntas seleccionadas/ });
    expect(botonCopiar).not.toBeDisabled();

    // Desseleccionar todas
    await user.click(checkboxes[0]);
    await user.click(checkboxes[1]);

    // Botón vuelve a estar deshabilitado
    botonCopiar = screen.getByRole('button', { name: /Copiar 0 pregunta/ });
    expect(botonCopiar).toBeDisabled();
  });

  it('muestra error 503 con role=alert cuando Ollama no está disponible', async () => {
    global.fetch.mockResolvedValue({
      ok: false,
      status: 503,
      json: async () => ({ error: 'No se puede conectar con Ollama' })
    });

    render(<PreguntasIA solicitudId={1} onClose={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument();
    });

    expect(screen.getByText('Error al generar preguntas')).toBeInTheDocument();
    expect(screen.getByText('No se puede conectar con Ollama')).toBeInTheDocument();
    expect(screen.getByText('Reintentar')).toBeInTheDocument();
  });

  it('muestra error genérico si la respuesta no es JSON válido', async () => {
    global.fetch.mockResolvedValue({
      ok: false,
      status: 500,
      json: async () => { throw new Error('Invalid JSON'); }
    });

    render(<PreguntasIA solicitudId={1} onClose={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument();
    });

    expect(screen.getByText('Error al generar preguntas')).toBeInTheDocument();
  });

  it('el botón se deshabilita mientras está en estado de carga', async () => {
    let resolveFetch;
    const fetchPromise = new Promise(resolve => { resolveFetch = resolve; });
    global.fetch.mockReturnValue(fetchPromise);

    render(<PreguntasIA solicitudId={1} onClose={vi.fn()} />);

    // El botón de cerrar debe estar deshabilitado durante la carga
    const botonCerrar = screen.getByLabelText('Cerrar panel');
    expect(botonCerrar).toBeDisabled();

    resolveFetch({
      ok: true,
      json: async () => respuestaExitosa
    });

    await waitFor(() => {
      expect(botonCerrar).not.toBeDisabled();
    });
  });

  it('envía Authorization header cuando hay token en la sesión', async () => {
    localStorage.setItem('aquachile_session', JSON.stringify({
      id: 1,
      nombre: 'Analista Test',
      token: 'test-jwt-token-123'
    }));

    global.fetch.mockResolvedValue({
      ok: true,
      json: async () => respuestaExitosa
    });

    render(<PreguntasIA solicitudId={1} onClose={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText('Preguntas sugeridas (3)')).toBeInTheDocument();
    });

    expect(global.fetch).toHaveBeenCalledTimes(1);
    const [url, options] = global.fetch.mock.calls[0];
    expect(url).toContain('/api/ia/preguntas-entrevista');
    expect(options.headers).toHaveProperty('Authorization', 'Bearer test-jwt-token-123');
  });

  it('NO envía Authorization header cuando no hay token en la sesión', async () => {
    localStorage.removeItem('aquachile_session');

    global.fetch.mockResolvedValue({
      ok: true,
      json: async () => respuestaExitosa
    });

    render(<PreguntasIA solicitudId={1} onClose={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText('Preguntas sugeridas (3)')).toBeInTheDocument();
    });

    expect(global.fetch).toHaveBeenCalledTimes(1);
    const [, options] = global.fetch.mock.calls[0];
    expect(options.headers).not.toHaveProperty('Authorization');
  });

  it('cierra el modal al hacer click en el botón X', async () => {
    global.fetch.mockResolvedValue({
      ok: true,
      json: async () => respuestaExitosa
    });

    const onClose = vi.fn();
    render(<PreguntasIA solicitudId={1} onClose={onClose} />);

    await waitFor(() => {
      expect(screen.getByText('Preguntas sugeridas (3)')).toBeInTheDocument();
    });

    await userEvent.click(screen.getByLabelText('Cerrar panel'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('maneja sesión corrupta en localStorage sin romper', async () => {
    localStorage.setItem('aquachile_session', 'invalid-json{');

    global.fetch.mockResolvedValue({
      ok: true,
      json: async () => respuestaExitosa
    });

    render(<PreguntasIA solicitudId={1} onClose={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText('Preguntas sugeridas (3)')).toBeInTheDocument();
    });

    // No debe lanzar error y no debe enviar Authorization
    const [, options] = global.fetch.mock.calls[0];
    expect(options.headers).not.toHaveProperty('Authorization');
  });

  it('usa API_BASE de variable de entorno', async () => {
    global.fetch.mockResolvedValue({
      ok: true,
      json: async () => respuestaExitosa
    });

    render(<PreguntasIA solicitudId={1} onClose={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText('Preguntas sugeridas (3)')).toBeInTheDocument();
    });

    const [url] = global.fetch.mock.calls[0];
    expect(url).toContain('/api/ia/preguntas-entrevista');
  });

  it('copia solo las preguntas seleccionadas al portapapeles', async () => {
    global.fetch.mockResolvedValue({
      ok: true,
      json: async () => respuestaExitosa
    });

    // Mock navigator.clipboard.readText para verificar el contenido
    const originalReadText = navigator.clipboard?.readText;
    const clipboardContent = { current: '' };
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: vi.fn().mockImplementation(async (text) => {
          clipboardContent.current = text;
        }),
        readText: vi.fn().mockImplementation(async () => clipboardContent.current),
      },
      configurable: true,
    });

    const user = userEvent.setup();
    render(<PreguntasIA solicitudId={1} onClose={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText('Preguntas sugeridas (3)')).toBeInTheDocument();
    });

    // Esperar a que termine el loading
    await waitFor(() => {
      expect(screen.queryByText('Generando preguntas con IA...')).not.toBeInTheDocument();
    });

    // Seleccionar primera y tercera pregunta (índices 0 y 2), saltando la 1
    const checkboxes = screen.getAllByRole('checkbox');
    await user.click(checkboxes[0]);
    await user.click(checkboxes[2]);

    // Click en botón Copiar
    const botonCopiar = screen.getByRole('button', { name: /Copiar 2 preguntas seleccionadas/ });
    await user.click(botonCopiar);

    // Verificar que solo las preguntas 0 y 2 fueron copiadas
    await waitFor(async () => {
      const textoCopiado = await navigator.clipboard.readText();
      expect(textoCopiado).toContain('1. [conductual] ¿Cómo manejas el estrés en el trabajo?');
      expect(textoCopiado).toContain('3. [tecnica] Explica el proceso de acuicultura');
      expect(textoCopiado).not.toContain('2. [situacional] ¿Qué harías ante un conflicto con un compañero?');
    });

    // Restaurar clipboard original
    if (originalReadText) {
      Object.defineProperty(navigator, 'clipboard', {
        value: { readText: originalReadText },
        configurable: true,
      });
    }
  });
});