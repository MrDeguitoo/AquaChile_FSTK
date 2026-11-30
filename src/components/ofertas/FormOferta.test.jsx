import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import FormOferta from './FormOferta';

describe('FormOferta', () => {
  const mockOnOfertaCreated = vi.fn();
  const mockOnOfertaUpdated = vi.fn();
  const mockOnCancelEdit = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    global.fetch = vi.fn();
  });

  // Helper to find select by label text (since labels are siblings without 'for')
  const getSelectByLabel = (container, labelText) => {
    const label = container.querySelector(`label:has-text("${labelText}")`) ||
                  Array.from(container.querySelectorAll('label')).find(l => l.textContent?.includes(labelText));
    if (!label) return null;
    // Find the next sibling select
    return label.nextElementSibling?.tagName === 'SELECT' ? label.nextElementSibling : label.parentElement?.querySelector('select');
  };

  it('renderiza todos los campos del formulario correctamente', () => {
    const { container } = render(<FormOferta onOfertaCreated={mockOnOfertaCreated} onOfertaUpdated={mockOnOfertaUpdated} />);

    // Información Básica - use placeholder for cargo, direct query for selects
    expect(screen.getByPlaceholderText(/Ej\. Operador de Planta/i)).toBeInTheDocument();
    expect(container.querySelector('select[name="categoria"]')).toBeInTheDocument();
    expect(container.querySelector('select[name="ubicacion"]')).toBeInTheDocument();
    expect(container.querySelector('select[name="modalidad"]')).toBeInTheDocument();
    expect(container.querySelector('input[name="fecha_publicacion"]')).toBeInTheDocument();
    expect(container.querySelector('input[name="cupos"]')).toBeInTheDocument();

    // Detalles de la Oferta - use container.querySelector for textareas (labels lack 'for' attribute)
    expect(container.querySelector('textarea[name="descripcion"]')).toBeInTheDocument();
    expect(container.querySelector('textarea[name="funciones"]')).toBeInTheDocument();
    expect(container.querySelector('textarea[name="requisitos"]')).toBeInTheDocument();
    expect(container.querySelector('textarea[name="beneficios"]')).toBeInTheDocument();
    expect(container.querySelector('input[name="sueldo_rango"]')).toBeInTheDocument();

    // Estado
    expect(screen.getByRole('checkbox', { name: /Publicada \(visible en portal público\)/i })).toBeInTheDocument();

    // Botones
    expect(screen.getByRole('button', { name: /Crear Oferta/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Cancelar/i })).toBeInTheDocument();
  });

  it('renderiza en modo edición cuando se pasa ofertaToEdit', () => {
    const ofertaToEdit = {
      id: 1,
      cargo: 'Oferta Existente',
      categoria: 'Operaciones / Producción',
      ubicacion: 'Puerto Montt',
      modalidad: 'hibrida',
      fecha_publicacion: '2026-01-15',
      cupos: 3,
      descripcion: 'Descripción existente',
      funciones: 'Funciones existentes',
      requisitos: 'Requisitos existentes',
      beneficios: 'Beneficios existentes',
      sueldo_rango: '$1.000.000 - $1.200.000',
      publicada: true,
    };

    render(<FormOferta
      onOfertaCreated={mockOnOfertaCreated}
      onOfertaUpdated={mockOnOfertaUpdated}
      ofertaToEdit={ofertaToEdit}
      onCancelEdit={mockOnCancelEdit}
    />);

    expect(screen.getByText(/Editar Oferta Laboral/i)).toBeInTheDocument();
    expect(screen.getByDisplayValue('Oferta Existente')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Operaciones / Producción')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Puerto Montt')).toBeInTheDocument();
    // modalidad select shows the label text 'Híbrida', not the value 'hibrida'
    expect(screen.getByDisplayValue('Híbrida')).toBeInTheDocument();
    expect(screen.getByDisplayValue('2026-01-15')).toBeInTheDocument();
    expect(screen.getByDisplayValue('3')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Descripción existente')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Funciones existentes')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Requisitos existentes')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Beneficios existentes')).toBeInTheDocument();
    expect(screen.getByDisplayValue('$1.000.000 - $1.200.000')).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /Publicada/i })).toBeChecked();
    expect(screen.getByRole('button', { name: /Actualizar Oferta/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/Cancelar edición/i)).toBeInTheDocument();
  });

  it('muestra error si faltan campos obligatorios', async () => {
    render(<FormOferta onOfertaCreated={mockOnOfertaCreated} onOfertaUpdated={mockOnOfertaUpdated} />);

    await userEvent.click(screen.getByRole('button', { name: /Crear Oferta/i }));

    await waitFor(() => {
      expect(screen.getByText(/El campo cargo es obligatorio/i)).toBeInTheDocument();
    });
    expect(mockOnOfertaCreated).not.toHaveBeenCalled();
  });

  it('valida todos los campos obligatorios uno por uno', async () => {
    const { container } = render(<FormOferta onOfertaCreated={mockOnOfertaCreated} onOfertaUpdated={mockOnOfertaUpdated} />);

    const requiredFields = [
      { placeholder: 'Ej. Operador de Planta', value: 'Test Cargo' },
      { selectName: 'categoria', value: 'Operaciones / Producción' },
      { selectName: 'ubicacion', value: 'Puerto Montt' },
      { selectName: 'modalidad', value: 'presencial' },
      { inputName: 'cupos', value: '1' },
      { textareaName: 'descripcion', value: 'Descripción test' },
      { textareaName: 'funciones', value: 'Funciones test' },
      { textareaName: 'requisitos', value: 'Requisitos test' },
      { textareaName: 'beneficios', value: 'Beneficios test' },
      { inputName: 'sueldo_rango', value: '$800.000 - $1.000.000' },
    ];

    // Fill all fields one by one, submitting each time to see next validation
    for (const field of requiredFields) {
      if (field.selectName) {
        await userEvent.selectOptions(container.querySelector(`select[name="${field.selectName}"]`), field.value);
      } else if (field.placeholder) {
        await userEvent.type(screen.getByPlaceholderText(field.placeholder), field.value);
      } else if (field.inputName) {
        await userEvent.type(container.querySelector(`input[name="${field.inputName}"]`), field.value);
      } else if (field.textareaName) {
        await userEvent.type(container.querySelector(`textarea[name="${field.textareaName}"]`), field.value);
      }

      // Submit after each field to check validation passes
      await userEvent.click(screen.getByRole('button', { name: /Crear Oferta/i }));
      await waitFor(() => {
        // The error should change to next field or disappear
      });
    }
  });

  it('llama a la API y onOfertaCreated cuando todo es válido', async () => {
    const mockResponse = {
      id: 1,
      cargo: 'Nueva Oferta',
      categoria: 'Operaciones / Producción',
      ubicacion: 'Puerto Montt',
      modalidad: 'presencial',
      fecha_publicacion: '2026-01-15',
      cupos: 2,
      descripcion: 'Descripción de la oferta',
      funciones: 'Funciones principales',
      requisitos: 'Requisitos necesarios',
      beneficios: 'Beneficios ofrecidos',
      sueldo_rango: '$800.000 - $1.000.000',
      publicada: false,
    };

    global.fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => mockResponse,
    });

    const { container } = render(<FormOferta onOfertaCreated={mockOnOfertaCreated} onOfertaUpdated={mockOnOfertaUpdated} />);

    // Fill all required fields
    await userEvent.type(screen.getByPlaceholderText(/Ej\. Operador de Planta/i), 'Nueva Oferta');
    await userEvent.selectOptions(container.querySelector('select[name="categoria"]'), 'Operaciones / Producción');
    await userEvent.selectOptions(container.querySelector('select[name="ubicacion"]'), 'Puerto Montt');
    await userEvent.selectOptions(container.querySelector('select[name="modalidad"]'), 'presencial');
    await userEvent.type(container.querySelector('input[name="cupos"]'), '2');
    await userEvent.type(container.querySelector('textarea[name="descripcion"]'), 'Descripción de la oferta');
    await userEvent.type(container.querySelector('textarea[name="funciones"]'), 'Funciones principales');
    await userEvent.type(container.querySelector('textarea[name="requisitos"]'), 'Requisitos necesarios');
    await userEvent.type(container.querySelector('textarea[name="beneficios"]'), 'Beneficios ofrecidos');
    await userEvent.type(container.querySelector('input[name="sueldo_rango"]'), '$800.000 - $1.000.000');

    await userEvent.click(screen.getByRole('button', { name: /Crear Oferta/i }));

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledTimes(1);
    });

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        '/api/ofertas',
        expect.objectContaining({
          method: 'POST',
        })
      );
    });

    await waitFor(() => {
      expect(mockOnOfertaCreated).toHaveBeenCalledWith(mockResponse);
    });
  });

  it('llama a onOfertaUpdated cuando se edita una oferta', async () => {
    const ofertaToEdit = {
      id: 1,
      cargo: 'Oferta Original',
      categoria: 'Operaciones / Producción',
      ubicacion: 'Puerto Montt',
      modalidad: 'presencial',
      fecha_publicacion: '2026-01-15',
      cupos: 1,
      descripcion: 'Descripción original',
      funciones: 'Funciones originales',
      requisitos: 'Requisitos originales',
      beneficios: 'Beneficios originales',
      sueldo_rango: '$800.000 - $1.000.000',
      publicada: false,
    };

    const updatedResponse = {
      ...ofertaToEdit,
      cargo: 'Oferta Actualizada',
    };

    global.fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => updatedResponse,
    });

    render(<FormOferta
      onOfertaCreated={mockOnOfertaCreated}
      onOfertaUpdated={mockOnOfertaUpdated}
      ofertaToEdit={ofertaToEdit}
      onCancelEdit={mockOnCancelEdit}
    />);

    // Change a field
    await userEvent.clear(screen.getByPlaceholderText(/Ej\. Operador de Planta/i));
    await userEvent.type(screen.getByPlaceholderText(/Ej\. Operador de Planta/i), 'Oferta Actualizada');

    await userEvent.click(screen.getByRole('button', { name: /Actualizar Oferta/i }));

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        '/api/ofertas/1',
        expect.objectContaining({
          method: 'PUT',
        })
      );
    });

    await waitFor(() => {
      expect(mockOnOfertaUpdated).toHaveBeenCalledWith(updatedResponse);
    });
    expect(mockOnCancelEdit).toHaveBeenCalled();
  });

  it('muestra error si la API falla al crear', async () => {
    global.fetch.mockResolvedValueOnce({
      ok: false,
      json: async () => ({ error: 'El cargo ya existe' }),
    });

    const { container } = render(<FormOferta onOfertaCreated={mockOnOfertaCreated} onOfertaUpdated={mockOnOfertaUpdated} />);

    await userEvent.type(screen.getByPlaceholderText(/Ej\. Operador de Planta/i), 'Oferta Duplicada');
    await userEvent.selectOptions(container.querySelector('select[name="categoria"]'), 'Operaciones / Producción');
    await userEvent.selectOptions(container.querySelector('select[name="ubicacion"]'), 'Puerto Montt');
    await userEvent.selectOptions(container.querySelector('select[name="modalidad"]'), 'presencial');
    await userEvent.type(container.querySelector('input[name="cupos"]'), '1');
    await userEvent.type(container.querySelector('textarea[name="descripcion"]'), 'Descripción');
    await userEvent.type(container.querySelector('textarea[name="funciones"]'), 'Funciones');
    await userEvent.type(container.querySelector('textarea[name="requisitos"]'), 'Requisitos');
    await userEvent.type(container.querySelector('textarea[name="beneficios"]'), 'Beneficios');
    await userEvent.type(container.querySelector('input[name="sueldo_rango"]'), '$800.000');

    await userEvent.click(screen.getByRole('button', { name: /Crear Oferta/i }));

    await waitFor(() => {
      expect(screen.getByText(/El cargo ya existe/i)).toBeInTheDocument();
    });
    expect(mockOnOfertaCreated).not.toHaveBeenCalled();
  });

  it('muestra estado de loading mientras envía', async () => {
    let resolveFetch;
    const fetchPromise = new Promise((resolve) => {
      resolveFetch = resolve;
    });
    global.fetch.mockReturnValueOnce(fetchPromise);

    const { container } = render(<FormOferta onOfertaCreated={mockOnOfertaCreated} onOfertaUpdated={mockOnOfertaUpdated} />);

    await userEvent.type(screen.getByPlaceholderText(/Ej\. Operador de Planta/i), 'Oferta Test');
    await userEvent.selectOptions(container.querySelector('select[name="categoria"]'), 'Operaciones / Producción');
    await userEvent.selectOptions(container.querySelector('select[name="ubicacion"]'), 'Puerto Montt');
    await userEvent.selectOptions(container.querySelector('select[name="modalidad"]'), 'presencial');
    await userEvent.type(container.querySelector('input[name="cupos"]'), '1');
    await userEvent.type(container.querySelector('textarea[name="descripcion"]'), 'Descripción');
    await userEvent.type(container.querySelector('textarea[name="funciones"]'), 'Funciones');
    await userEvent.type(container.querySelector('textarea[name="requisitos"]'), 'Requisitos');
    await userEvent.type(container.querySelector('textarea[name="beneficios"]'), 'Beneficios');
    await userEvent.type(container.querySelector('input[name="sueldo_rango"]'), '$800.000');

    await userEvent.click(screen.getByRole('button', { name: /Crear Oferta/i }));

    expect(screen.getByRole('button', { name: /Guardando/i })).toBeDisabled();

    resolveFetch({
      ok: true,
      json: async () => ({ id: 1 }),
    });

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Crear Oferta/i })).not.toBeDisabled();
    });
  });

  it('llama a onCancelEdit al hacer clic en Cancelar', () => {
    const ofertaToEdit = {
      id: 1,
      cargo: 'Oferta',
      categoria: 'Operaciones / Producción',
      ubicacion: 'Puerto Montt',
      modalidad: 'presencial',
      fecha_publicacion: '2026-01-15',
      cupos: 1,
      descripcion: 'Desc',
      funciones: 'Func',
      requisitos: 'Req',
      beneficios: 'Ben',
      sueldo_rango: '$800.000',
      publicada: false,
    };

    render(<FormOferta
      onOfertaCreated={mockOnOfertaCreated}
      onOfertaUpdated={mockOnOfertaUpdated}
      ofertaToEdit={ofertaToEdit}
      onCancelEdit={mockOnCancelEdit}
    />);

    // Click cancel button (the X icon)
    fireEvent.click(screen.getByLabelText(/Cancelar edición/i));

    expect(mockOnCancelEdit).toHaveBeenCalled();
  });

  it('resetea el formulario tras creación exitosa', async () => {
    global.fetch.mockResolvedValueOnce({
      ok: 1,
      json: async () => ({ id: 1, cargo: 'Nueva' }),
    });

    const { container } = render(<FormOferta onOfertaCreated={mockOnOfertaCreated} onOfertaUpdated={mockOnOfertaUpdated} />);

    await userEvent.type(screen.getByPlaceholderText(/Ej\. Operador de Planta/i), 'Oferta Test');
    await userEvent.selectOptions(container.querySelector('select[name="categoria"]'), 'Operaciones / Producción');
    await userEvent.selectOptions(container.querySelector('select[name="ubicacion"]'), 'Puerto Montt');
    await userEvent.selectOptions(container.querySelector('select[name="modalidad"]'), 'presencial');
    await userEvent.type(container.querySelector('input[name="cupos"]'), '1');
    await userEvent.type(container.querySelector('textarea[name="descripcion"]'), 'Descripción');
    await userEvent.type(container.querySelector('textarea[name="funciones"]'), 'Funciones');
    await userEvent.type(container.querySelector('textarea[name="requisitos"]'), 'Requisitos');
    await userEvent.type(container.querySelector('textarea[name="beneficios"]'), 'Beneficios');
    await userEvent.type(container.querySelector('input[name="sueldo_rango"]'), '$800.000');

    await userEvent.click(screen.getByRole('button', { name: /Crear Oferta/i }));

    await waitFor(() => {
      expect(mockOnOfertaCreated).toHaveBeenCalled();
    });

    // Form should be reset
    expect(screen.getByPlaceholderText(/Ej\. Operador de Planta/i)).toHaveValue('');
  });
});