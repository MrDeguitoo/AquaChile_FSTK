// Mock import.meta BEFORE imports using vi.hoisted (runs before any imports)
const { mockImportMeta } = vi.hoisted(() => {
  globalThis.import = {
    meta: {
      env: {
        VITE_API_BASE: '/api',
      },
    },
  };
  return { mockImportMeta: true };
});

// Now import the test utilities and component
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import FormCandidato from './FormCandidato';

describe('FormCandidato', () => {
  const mockOnCandidatoCreated = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    global.fetch = vi.fn();
    // Ensure import.meta.env is set for each test
    globalThis.import = {
      meta: {
        env: {
          VITE_API_BASE: '/api',
        },
      },
    };
  });

  const fillForm = async ({
    nombre = 'Juan Pérez',
    rut = '12345678-5',
    email = 'juan@correo.cl',
    fechaReunion = null, // Will default to tomorrow 9:00 AM
    comentarios = 'Fortalezas detectadas, experiencia relevante',
    cvFile = null,
  } = {}) => {
    await userEvent.type(screen.getByPlaceholderText(/12345678-9/i), rut);
    await userEvent.type(screen.getByPlaceholderText(/Ej\. María González/i), nombre);
    await userEvent.type(screen.getByPlaceholderText(/ejemplo@correo\.com/i), email);

    // Fecha y Hora de la Reunión (datetime-local)
    if (fechaReunion) {
      const dateInput = screen.getByLabelText(/Fecha y Hora de la Entrevista/i);
      await userEvent.clear(dateInput);
      await userEvent.type(dateInput, fechaReunion);
    }

    // Comentarios
    const comentariosTextarea = screen.getByPlaceholderText(/Fortalezas detectadas/i);
    await userEvent.clear(comentariosTextarea);
    await userEvent.type(comentariosTextarea, comentarios);

    if (cvFile) {
      const fileInput = screen.getByLabelText(/Adjuntar CV/i).closest('div').querySelector('input[type="file"]');
      if (fileInput) {
        const fileList = {
          0: cvFile,
          length: 1,
          item: (index) => fileList[index],
        };
        fireEvent.change(fileInput, { target: { files: fileList } });
        await waitFor(() => expect(fileInput.files).toHaveLength(1));
      }
    }
  };

  it('renderiza todos los campos del formulario correctamente', () => {
    render(<FormCandidato onCandidatoCreated={mockOnCandidatoCreated} />);

    expect(screen.getByPlaceholderText(/12345678-9/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Ej\. María González/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/ejemplo@correo\.com/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Fecha y Hora de la Entrevista/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Fortalezas detectadas/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Adjuntar CV/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Guardar Entrevista/i })).toBeInTheDocument();
    // Email confirmation checkbox - solo texto, sin icono
    expect(screen.getByRole('checkbox', { name: /Enviar email de confirmación al candidato/i })).toBeInTheDocument();
  });

  it('muestra error si faltan campos obligatorios', async () => {
    render(<FormCandidato onCandidatoCreated={mockOnCandidatoCreated} />);

    await userEvent.click(screen.getByRole('button', { name: /Guardar Entrevista/i }));

    await waitFor(() => {
      expect(screen.getByText(/campos obligatorios/i)).toBeInTheDocument();
    });
    expect(mockOnCandidatoCreated).not.toHaveBeenCalled();
  });

  it('muestra error si el formato de RUT es inválido', async () => {
    render(<FormCandidato onCandidatoCreated={mockOnCandidatoCreated} />);

    // 12345678-9 tiene dígito verificador incorrecto (debe ser 5)
    await fillForm({ rut: '12345678-9' });
    await userEvent.click(screen.getByRole('button', { name: /Guardar Entrevista/i }));

    await waitFor(() => {
      expect(screen.getByText(/RUT inválido/i)).toBeInTheDocument();
    });
    expect(mockOnCandidatoCreated).not.toHaveBeenCalled();
  });

  it('muestra error si el correo no es válido', async () => {
    render(<FormCandidato onCandidatoCreated={mockOnCandidatoCreated} />);

    await fillForm({ email: 'correo-invalido' });
    await userEvent.click(screen.getByRole('button', { name: /Guardar Entrevista/i }));

    await waitFor(() => {
      expect(screen.getByText(/correo electrónico válido/i)).toBeInTheDocument();
    });
    expect(mockOnCandidatoCreated).not.toHaveBeenCalled();
  });

  it('rechaza un CV con extensión no permitida', async () => {
    render(<FormCandidato onCandidatoCreated={mockOnCandidatoCreated} />);

    await fillForm();
    const invalidFile = new File(['contenido'], 'cv.txt', { type: 'text/plain' });
    const fileInput = screen.getByLabelText(/Adjuntar CV/i).closest('div').querySelector('input[type="file"]');
    const fileList = {
      0: invalidFile,
      length: 1,
      item: (index) => fileList[index],
    };
    fireEvent.change(fileInput, { target: { files: fileList } });
    await waitFor(() => expect(fileInput.files).toHaveLength(1));
    await userEvent.click(screen.getByRole('button', { name: /Guardar Entrevista/i }));

    await waitFor(() => {
      expect(screen.getByText(/Formato no permitido/i)).toBeInTheDocument();
    });
    expect(mockOnCandidatoCreated).not.toHaveBeenCalled();
  });

  it('llama a la API y onCandidatoCreated cuando todo es válido', async () => {
    const mockResponse = {
      id: 1,
      nombre: 'Juan Pérez',
      email: 'juan@correo.cl',
      rut: '12.345.678-9',
      cv_url: 'cv-123.pdf',
    };

    // Mock 2 calls: 1. create candidate, 2. send email (no drive upload without cvFile)
    global.fetch
      .mockResolvedValueOnce({ ok: true, json: async () => mockResponse }) // create candidate
      .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true }) }); // send email

    render(<FormCandidato onCandidatoCreated={mockOnCandidatoCreated} />);

    await fillForm(); // No cvFile to simplify
    const form = screen.getByTestId('candidato-form');
    fireEvent.submit(form);

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledTimes(2); // candidate + email (no drive upload without cvFile)
    });

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        '/api/candidatos',
        expect.objectContaining({
          method: 'POST',
        })
      );
    });

    await waitFor(() => {
      expect(mockOnCandidatoCreated).toHaveBeenCalledWith(mockResponse);
    });
  });

  it('muestra error si la API falla', async () => {
    global.fetch.mockResolvedValueOnce({
      ok: false,
      json: async () => ({ error: 'El RUT ya está registrado' }),
    });

    // Mock email call (will be attempted but fail silently)
    global.fetch.mockResolvedValueOnce({ ok: true, json: async () => ({ success: true }) });

    render(<FormCandidato onCandidatoCreated={mockOnCandidatoCreated} />);

    await fillForm(); // No cvFile
    const form = screen.getByTestId('candidato-form');
    fireEvent.submit(form);

    await waitFor(() => {
      expect(screen.getByText(/El RUT ya está registrado/i)).toBeInTheDocument();
    });
    expect(mockOnCandidatoCreated).not.toHaveBeenCalled();
  });

  it('muestra estado de loading mientras envía', async () => {
    let resolveFetch;
    const fetchPromise = new Promise((resolve) => {
      resolveFetch = resolve;
    });
    // Mock 2 calls: 1. create candidate, 2. send email (no drive upload without cvFile)
    global.fetch
      .mockReturnValueOnce(fetchPromise) // create candidate
      .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true }) }); // send email

    render(<FormCandidato onCandidatoCreated={mockOnCandidatoCreated} />);

    await fillForm(); // No cvFile
    const form = screen.getByTestId('candidato-form');
    const submitButton = screen.getByRole('button', { name: /Guardar Entrevista/i });

    // Use fireEvent.submit on form for more reliable submission in jsdom
    fireEvent.submit(form);

    // Button should be disabled while loading
    await waitFor(() => {
      expect(submitButton).toBeDisabled();
    });

    resolveFetch({
      ok: true,
      json: async () => ({ id: 1 }),
    });

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Guardar Entrevista/i })).not.toBeDisabled();
    });
  });

  it('puebla el formulario cuando se pasa candidateToEdit', async () => {
    const candidateData = {
      id: 1,
      rut: '12345678-5',
      nombre: 'Roberto Gómez',
      email: 'roberto@correo.cl',
      cargo: 'Jefe',
      familia_cargo: 'Operaciones',
      comentarios: 'Comentario existente',
      fecha_reunion: '2026-01-15T10:00:00.000Z',
    };

    render(<FormCandidato onCandidatoCreated={mockOnCandidatoCreated} candidateToEdit={candidateData} />);

    // Verificar que los campos se poblaron
    await waitFor(() => {
      expect(screen.getByPlaceholderText(/12345678-9/i)).toHaveValue('12.345.678-5');
    });
    await waitFor(() => {
      expect(screen.getByPlaceholderText(/Ej\. María González/i)).toHaveValue('Roberto Gómez');
    });
    await waitFor(() => {
      expect(screen.getByPlaceholderText(/ejemplo@correo\.com/i)).toHaveValue('roberto@correo.cl');
    });

    // Los comentarios se mantienen del candidato
    await waitFor(() => {
      expect(screen.getByPlaceholderText(/Fortalezas detectadas/i)).toHaveValue('Comentario existente');
    });

    // La fecha de reunión se mantiene
    await waitFor(() => {
      expect(screen.getByLabelText(/Fecha y Hora de la Entrevista/i)).toHaveValue('2026-01-15T10:00');
    });

    // El formulario se expande automáticamente
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Guardar Entrevista/i })).toBeInTheDocument();
    });
  });
});