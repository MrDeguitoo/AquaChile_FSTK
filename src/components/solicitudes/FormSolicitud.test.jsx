import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import FormSolicitud from './FormSolicitud';

// Mock the API module
vi.mock('../../api', () => ({
  default: {
    candidates: {
      listAvailableForSolicitud: vi.fn(),
    },
    users: {
      list: vi.fn(),
    },
    solicitudes: {
      create: vi.fn(),
      update: vi.fn(),
    },
    calendar: {
      createEvaluationEvent: vi.fn(),
    },
    email: {
      sendSolicitudNotification: vi.fn(),
      sendEvaluationScheduled: vi.fn(),
    },
  },
}));

import api from '../../api';

const candidatosPrueba = [
  { id: 1, nombre: 'Juan Pérez', correo: 'juan@aquachile.cl', cargo: 'Jefe de Centro de Cultivo' },
  { id: 2, nombre: 'María López', correo: 'maria@aquachile.cl', cargo: 'Supervisora de Calidad Planta' },
];

const usuariosPrueba = [
  { id: 1, nombre: 'Analista 1', correo: 'analista1@aquachile.cl', rol: 'analista' },
  { id: 2, nombre: 'Evaluador 1', correo: 'evaluador1@aquachile.cl', rol: 'evaluador' },
];

describe('FormSolicitud', () => {
  const mockOnSolicitudCreated = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    // Mock API responses
    api.candidates.listAvailableForSolicitud.mockResolvedValue(candidatosPrueba);
    api.users.list.mockResolvedValue(usuariosPrueba);
    api.solicitudes.create.mockResolvedValue({ id: 1, estado: 'Pendiente' });
    api.solicitudes.update.mockResolvedValue({ success: true });
    api.calendar.createEvaluationEvent.mockResolvedValue({ success: true, event: { id: 'cal-1' } });
    api.email.sendSolicitudNotification.mockResolvedValue({ success: true });
    api.email.sendEvaluationScheduled.mockResolvedValue({ success: true });
  });

  const fillForm = async ({
    candidatoId = '1',
    analistaId = '1',
    ceco = 'CECO Planta Norte',
    ubicacion = 'Puerto Montt',
    observaciones = 'Observaciones de prueba',
  } = {}) => {
    const user = userEvent.setup();

    // Wait for candidates to load
    await waitFor(() => {
      const candidatoSelect = screen.getByLabelText(/Candidato \*/i);
      expect(candidatoSelect).not.toBeDisabled();
    });

    // Seleccionar candidato
    const candidatoSelect = screen.getByLabelText(/Candidato \*/i);
    await user.selectOptions(candidatoSelect, candidatoId);

    // Seleccionar analista
    const analistaSelect = screen.getByLabelText(/Analista Asignado \*/i);
    await user.selectOptions(analistaSelect, analistaId);

    // Seleccionar CECO (dropdown)
    const cecoSelect = screen.getByLabelText(/Unidad \/ CECO \*/i);
    await user.selectOptions(cecoSelect, ceco);

    // Seleccionar Ubicación (dropdown)
    const ubicacionSelect = screen.getByLabelText(/Ubicación \*/i);
    await user.selectOptions(ubicacionSelect, ubicacion);

    // Llenar observaciones
    await user.type(screen.getByPlaceholderText(/Motivo de la entrevista/i), observaciones);
  };

  it('renderiza todos los campos del formulario correctamente', async () => {
    render(
      <FormSolicitud
        onSolicitudCreated={mockOnSolicitudCreated}
        candidatos={candidatosPrueba}
        usuarios={usuariosPrueba}
      />
    );

    await waitFor(() => {
      expect(screen.getByLabelText(/Candidato \*/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/Analista Asignado \*/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/Unidad \/ CECO \*/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/Ubicación \*/i)).toBeInTheDocument();
      expect(screen.getByPlaceholderText(/Motivo de la entrevista/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Crear Solicitud/i })).toBeInTheDocument();
    });
  });

  it('muestra solo analistas (rol analista) en el selector', async () => {
    render(
      <FormSolicitud
        onSolicitudCreated={mockOnSolicitudCreated}
        candidatos={candidatosPrueba}
        usuarios={usuariosPrueba}
      />
    );

    await waitFor(() => {
      const analistaSelect = screen.getByLabelText(/Analista Asignado \*/i);
      const options = analistaSelect.querySelectorAll('option');

      // Solo debe haber opción "Seleccionar analista..." + 1 analista
      expect(options).toHaveLength(2);
      expect(options[1].textContent).toContain('Analista 1');
      expect(options[1].textContent).not.toContain('Evaluador 1');
    });
  });

  it('muestra CECOs disponibles en el dropdown', async () => {
    render(
      <FormSolicitud
        onSolicitudCreated={mockOnSolicitudCreated}
        candidatos={candidatosPrueba}
        usuarios={usuariosPrueba}
      />
    );

    await waitFor(() => {
      const cecoSelect = screen.getByLabelText(/Unidad \/ CECO \*/i);
      const options = cecoSelect.querySelectorAll('option');

      // Debe tener opción por defecto + al menos CECO Planta Norte
      expect(options.length).toBeGreaterThan(1);
      // Verificar que CECO Planta Norte está en las opciones
      const hasPlantaNorte = Array.from(options).some(opt => opt.textContent.includes('CECO Planta Norte'));
      expect(hasPlantaNorte).toBe(true);
    });
  });

  it('muestra ubicaciones disponibles en el dropdown', async () => {
    render(
      <FormSolicitud
        onSolicitudCreated={mockOnSolicitudCreated}
        candidatos={candidatosPrueba}
        usuarios={usuariosPrueba}
      />
    );

    await waitFor(() => {
      const ubicacionSelect = screen.getByLabelText(/Ubicación \*/i);
      const options = ubicacionSelect.querySelectorAll('option');

      // Debe tener opción por defecto + al menos Puerto Montt
      expect(options.length).toBeGreaterThan(1);
      // Verificar que Puerto Montt está en las opciones
      const hasPuertoMontt = Array.from(options).some(opt => opt.textContent.includes('Puerto Montt'));
      expect(hasPuertoMontt).toBe(true);
    });
  });

  it('muestra error si faltan campos obligatorios', async () => {
    render(
      <FormSolicitud
        onSolicitudCreated={mockOnSolicitudCreated}
        candidatos={candidatosPrueba}
        usuarios={usuariosPrueba}
      />
    );

    await waitFor(() => {
      const button = screen.getByRole('button', { name: /Crear Solicitud/i });
      userEvent.click(button);
    });

    await waitFor(() => {
      expect(screen.getByText(/campos obligatorios/i)).toBeInTheDocument();
    });
    expect(mockOnSolicitudCreated).not.toHaveBeenCalled();
  });

  it('llama a la API y onSolicitudCreated cuando todo es válido', async () => {
    const mockResponse = {
      id: 1,
      candidato_id: 1,
      analista_id: 1,
      usuario_id: 1,
      cargo_postulado: 'Jefe de Centro de Cultivo',
      unidad: 'CECO Planta Norte',
      ubicacion: 'Puerto Montt',
      observaciones: 'Observaciones de prueba',
      estado: 'Pendiente',
      fecha_solicitud: '2026-09-15',
    };

    api.solicitudes.create.mockResolvedValueOnce(mockResponse);

    render(
      <FormSolicitud
        onSolicitudCreated={mockOnSolicitudCreated}
        candidatos={candidatosPrueba}
        usuarios={usuariosPrueba}
      />
    );

    await fillForm();
    await userEvent.click(screen.getByRole('button', { name: /Crear Solicitud/i }));

    await waitFor(() => {
      expect(api.solicitudes.create).toHaveBeenCalledWith(
        expect.objectContaining({
          candidato_id: 1,
          analista_id: 1,
          usuario_id: 1,
          cargo_postulado: 'Jefe de Centro de Cultivo',
          unidad: 'CECO Planta Norte',
          ubicacion: 'Puerto Montt',
          observaciones: 'Observaciones de prueba',
        })
      );
    });

    await waitFor(() => {
      expect(mockOnSolicitudCreated).toHaveBeenCalledWith(mockResponse);
    });
  });

  it('muestra error si la API falla', async () => {
    api.solicitudes.create.mockRejectedValueOnce(new Error('Error al crear solicitud'));

    render(
      <FormSolicitud
        onSolicitudCreated={mockOnSolicitudCreated}
        candidatos={candidatosPrueba}
        usuarios={usuariosPrueba}
      />
    );

    await fillForm();
    await userEvent.click(screen.getByRole('button', { name: /Crear Solicitud/i }));

    await waitFor(() => {
      expect(screen.getByText(/Error al crear solicitud/i)).toBeInTheDocument();
    });
    expect(mockOnSolicitudCreated).not.toHaveBeenCalled();
  });

  it('muestra estado de loading mientras envía', async () => {
    let resolveFetch;
    const fetchPromise = new Promise((resolve) => {
      resolveFetch = resolve;
    });
    api.solicitudes.create.mockReturnValueOnce(fetchPromise);

    render(
      <FormSolicitud
        onSolicitudCreated={mockOnSolicitudCreated}
        candidatos={candidatosPrueba}
        usuarios={usuariosPrueba}
      />
    );

    await fillForm();
    await userEvent.click(screen.getByRole('button', { name: /Crear Solicitud/i }));

    expect(screen.getByRole('button', { name: /Creando solicitud/i })).toBeDisabled();

    resolveFetch({ id: 1, estado: 'Pendiente' });

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Crear Solicitud/i })).not.toBeDisabled();
    });
  });

  it('limpia el formulario después de crear exitosamente', async () => {
    api.solicitudes.create.mockResolvedValueOnce({ id: 1, estado: 'Pendiente' });

    render(
      <FormSolicitud
        onSolicitudCreated={mockOnSolicitudCreated}
        candidatos={candidatosPrueba}
        usuarios={usuariosPrueba}
      />
    );

    await fillForm({
      ceco: 'CECO Planta Sur',
      ubicacion: 'Puerto Varas',
      observaciones: 'Test Obs',
    });
    await userEvent.click(screen.getByRole('button', { name: /Crear Solicitud/i }));

    await waitFor(() => {
      expect(mockOnSolicitudCreated).toHaveBeenCalled();
    });

    // Verificar que los campos se limpiaron (selects vuelven a opción por defecto)
    await waitFor(() => {
      expect(screen.getByLabelText(/Candidato \*/i).value).toBe('');
      expect(screen.getByLabelText(/Analista Asignado \*/i).value).toBe('');
      expect(screen.getByLabelText(/Unidad \/ CECO \*/i).value).toBe('');
      expect(screen.getByLabelText(/Ubicación \*/i).value).toBe('');
      expect(screen.getByPlaceholderText(/Motivo de la entrevista/i).value).toBe('');
    });
  });
});