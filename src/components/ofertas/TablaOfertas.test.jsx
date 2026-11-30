import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import TablaOfertas from './TablaOfertas';

const ofertasPrueba = [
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
  {
    id: 3,
    cargo: 'Desarrollador Full Stack',
    categoria: 'Tecnología & Sistemas',
    ubicacion: 'Santiago',
    modalidad: 'remota',
    publicada: true,
    created_at: '2026-01-25T10:00:00Z',
    sueldo_rango: '$1.500.000 - $2.000.000',
  },
];

describe('TablaOfertas', () => {
  const mockOnEdit = vi.fn();
  const mockOnDelete = vi.fn();
  const mockOnTogglePublicar = vi.fn();
  const mockOnView = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renderiza las ofertas correctamente', () => {
    render(
      <TablaOfertas
        ofertas={ofertasPrueba}
        onEdit={mockOnEdit}
        onDelete={mockOnDelete}
        onTogglePublicar={mockOnTogglePublicar}
        onView={mockOnView}
        showActions={true}
        isAdmin={true}
      />
    );

    expect(screen.getByText('Operador de Planta')).toBeInTheDocument();
    expect(screen.getByText('Analista de Calidad')).toBeInTheDocument();
    expect(screen.getByText('Desarrollador Full Stack')).toBeInTheDocument();
    expect(screen.getByText('3 ofertas en total')).toBeInTheDocument();
  });

  it('muestra estado de cada oferta (Publicada/Borrador)', () => {
    render(
      <TablaOfertas
        ofertas={ofertasPrueba}
        onEdit={mockOnEdit}
        onDelete={mockOnDelete}
        onTogglePublicar={mockOnTogglePublicar}
        onView={mockOnView}
        showActions={true}
        isAdmin={true}
      />
    );

    // Primera y tercera están publicadas
    expect(screen.getAllByText('Publicada')).toHaveLength(2);
    // Segunda es borrador
    expect(screen.getByText('Borrador')).toBeInTheDocument();
  });

  it('muestra modalidad con iconos y colores correctos', () => {
    render(
      <TablaOfertas
        ofertas={ofertasPrueba}
        onEdit={mockOnEdit}
        onDelete={mockOnDelete}
        onTogglePublicar={mockOnTogglePublicar}
        onView={mockOnView}
        showActions={true}
        isAdmin={true}
      />
    );

    expect(screen.getByText('Presencial')).toBeInTheDocument();
    expect(screen.getByText('Híbrida')).toBeInTheDocument();
    expect(screen.getByText('Remota')).toBeInTheDocument();
  });

  it('ordena columnas al hacer clic en encabezados', async () => {
    const user = userEvent.setup();
    render(
      <TablaOfertas
        ofertas={ofertasPrueba}
        onEdit={mockOnEdit}
        onDelete={mockOnDelete}
        onTogglePublicar={mockOnTogglePublicar}
        onView={mockOnView}
        showActions={true}
        isAdmin={true}
      />
    );

    // Click en encabezado Cargo para ordenar
    await user.click(screen.getByRole('columnheader', { name: /Cargo/i }));

    // Primera debería ser "Analista de Calidad" (alfabéticamente)
    const rows = screen.getAllByRole('row');
    const firstDataRow = rows[1]; // rows[0] es header
    expect(firstDataRow).toHaveTextContent('Analista de Calidad');

    // Click de nuevo para orden descendente
    await user.click(screen.getByRole('columnheader', { name: /Cargo/i }));
    const rowsDesc = screen.getAllByRole('row');
    const firstDataRowDesc = rowsDesc[1];
    expect(firstDataRowDesc).toHaveTextContent('Operador de Planta');
  });

  it('ordena por categoría', async () => {
    const user = userEvent.setup();
    render(
      <TablaOfertas
        ofertas={ofertasPrueba}
        onEdit={mockOnEdit}
        onDelete={mockOnDelete}
        onTogglePublicar={mockOnTogglePublicar}
        onView={mockOnView}
        showActions={true}
        isAdmin={true}
      />
    );

    await user.click(screen.getByRole('columnheader', { name: /Categoría/i }));

    const rows = screen.getAllByRole('row');
    const firstDataRow = rows[1];
    // "Calidad & Medio Ambiente" viene antes que "Operaciones / Producción"
    expect(firstDataRow).toHaveTextContent('Calidad & Medio Ambiente');
  });

  it('ordena por ubicación', async () => {
    const user = userEvent.setup();
    render(
      <TablaOfertas
        ofertas={ofertasPrueba}
        onEdit={mockOnEdit}
        onDelete={mockOnDelete}
        onTogglePublicar={mockOnTogglePublicar}
        onView={mockOnView}
        showActions={true}
        isAdmin={true}
      />
    );

    await user.click(screen.getByRole('columnheader', { name: /Ubicación/i }));

    const rows = screen.getAllByRole('row');
    const firstDataRow = rows[1];
    // "Puerto Montt" viene antes que "Puerto Varas" alfabéticamente
    expect(firstDataRow).toHaveTextContent('Puerto Montt');
  });

  it('ordena por estado (publicada)', async () => {
    const user = userEvent.setup();
    render(
      <TablaOfertas
        ofertas={ofertasPrueba}
        onEdit={mockOnEdit}
        onDelete={mockOnDelete}
        onTogglePublicar={mockOnTogglePublicar}
        onView={mockOnView}
        showActions={true}
        isAdmin={true}
      />
    );

    await user.click(screen.getByRole('columnheader', { name: /Estado/i }));

    const rows = screen.getAllByRole('row');
    const firstDataRow = rows[1];
    // Borrador (false) viene antes que Publicada (true)
    expect(firstDataRow).toHaveTextContent('Borrador');
  });

  it('ordena por fecha de creación', async () => {
    const user = userEvent.setup();
    render(
      <TablaOfertas
        ofertas={ofertasPrueba}
        onEdit={mockOnEdit}
        onDelete={mockOnDelete}
        onTogglePublicar={mockOnTogglePublicar}
        onView={mockOnView}
        showActions={true}
        isAdmin={true}
      />
    );

    await user.click(screen.getByRole('columnheader', { name: /Creada/i }));

    const rows = screen.getAllByRole('row');
    const firstDataRow = rows[1];
    // Más antigua primero (ascendente por defecto al cambiar de desc)
    // Date format in es-CL locale uses - as separator
    expect(firstDataRow).toHaveTextContent('15-01-2026');
  });

  it('invoca onEdit al hacer clic en botón editar', async () => {
    const user = userEvent.setup();
    render(
      <TablaOfertas
        ofertas={ofertasPrueba}
        onEdit={mockOnEdit}
        onDelete={mockOnDelete}
        onTogglePublicar={mockOnTogglePublicar}
        onView={mockOnView}
        showActions={true}
        isAdmin={true}
      />
    );

    // Default sort is by created_at desc (newest first), so "Operador de Planta" (oldest) is last row
    // Find the row with "Operador de Planta" and click its edit button
    const operadorRow = screen.getByText('Operador de Planta').closest('tr');
    const editButton = operadorRow.querySelector('[aria-label="Editar oferta"]');
    await user.click(editButton);

    expect(mockOnEdit).toHaveBeenCalledTimes(1);
    expect(mockOnEdit).toHaveBeenCalledWith(ofertasPrueba[0]);
  });

  it('invoca onDelete al hacer clic en botón eliminar', async () => {
    const user = userEvent.setup();
    render(
      <TablaOfertas
        ofertas={ofertasPrueba}
        onEdit={mockOnEdit}
        onDelete={mockOnDelete}
        onTogglePublicar={mockOnTogglePublicar}
        onView={mockOnView}
        showActions={true}
        isAdmin={true}
      />
    );

    // Find the row with "Operador de Planta" and click its delete button
    const operadorRow = screen.getByText('Operador de Planta').closest('tr');
    const deleteButton = operadorRow.querySelector('[aria-label="Eliminar oferta"]');
    await user.click(deleteButton);

    expect(mockOnDelete).toHaveBeenCalledTimes(1);
    expect(mockOnDelete).toHaveBeenCalledWith(ofertasPrueba[0]);
  });

  it('invoca onTogglePublicar al hacer clic en botón publicar/despublicar', async () => {
    const user = userEvent.setup();
    render(
      <TablaOfertas
        ofertas={ofertasPrueba}
        onEdit={mockOnEdit}
        onDelete={mockOnDelete}
        onTogglePublicar={mockOnTogglePublicar}
        onView={mockOnView}
        showActions={true}
        isAdmin={true}
      />
    );

    // Primera oferta (Operador de Planta) está publicada, click para despublicar
    const operadorRow = screen.getByText('Operador de Planta').closest('tr');
    const despublicarButton = operadorRow.querySelector('[aria-label="Despublicar oferta"]');
    await user.click(despublicarButton);

    expect(mockOnTogglePublicar).toHaveBeenCalledTimes(1);
    expect(mockOnTogglePublicar).toHaveBeenCalledWith(ofertasPrueba[0]);

    // Segunda oferta (Analista de Calidad) es borrador, click para publicar
    const analistaRow = screen.getByText('Analista de Calidad').closest('tr');
    const publicarButton = analistaRow.querySelector('[aria-label="Publicar oferta"]');
    await user.click(publicarButton);

    expect(mockOnTogglePublicar).toHaveBeenCalledTimes(2);
    expect(mockOnTogglePublicar).toHaveBeenCalledWith(ofertasPrueba[1]);
  });

  it('invoca onView al hacer clic en botón ver', async () => {
    const user = userEvent.setup();
    render(
      <TablaOfertas
        ofertas={ofertasPrueba}
        onEdit={mockOnEdit}
        onDelete={mockOnDelete}
        onTogglePublicar={mockOnTogglePublicar}
        onView={mockOnView}
        showActions={true}
        isAdmin={true}
      />
    );

    // Find the row with "Operador de Planta" and click its view button
    const operadorRow = screen.getByText('Operador de Planta').closest('tr');
    const viewButton = operadorRow.querySelector('[aria-label="Ver oferta"]');
    await user.click(viewButton);

    expect(mockOnView).toHaveBeenCalledTimes(1);
    expect(mockOnView).toHaveBeenCalledWith(ofertasPrueba[0]);
  });

  it('no muestra botones de acción cuando showActions es false', () => {
    render(
      <TablaOfertas
        ofertas={ofertasPrueba}
        onEdit={mockOnEdit}
        onDelete={mockOnDelete}
        onTogglePublicar={mockOnTogglePublicar}
        onView={mockOnView}
        showActions={false}
        isAdmin={true}
      />
    );

    expect(screen.queryByLabelText(/Editar oferta/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Eliminar oferta/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Publicar oferta/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Ver oferta/i)).not.toBeInTheDocument();
  });

  it('no muestra botones de admin cuando isAdmin es false', () => {
    render(
      <TablaOfertas
        ofertas={ofertasPrueba}
        onEdit={mockOnEdit}
        onDelete={mockOnDelete}
        onTogglePublicar={mockOnTogglePublicar}
        onView={mockOnView}
        showActions={true}
        isAdmin={false}
      />
    );

    // Solo debería mostrar botón Ver - aria-label es "Ver oferta"
    // Multiple offers have same aria-label, use getAllByLabelText
    const viewButtons = screen.getAllByLabelText(/Ver oferta/i);
    expect(viewButtons.length).toBeGreaterThan(0);
    expect(screen.queryByLabelText(/Editar oferta/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Eliminar oferta/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Publicar oferta/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Despublicar oferta/i)).not.toBeInTheDocument();
  });

  it('muestra skeleton mientras loading es true', () => {
    render(
      <TablaOfertas
        ofertas={[]}
        onEdit={mockOnEdit}
        onDelete={mockOnDelete}
        onTogglePublicar={mockOnTogglePublicar}
        onView={mockOnView}
        loading={true}
        showActions={true}
        isAdmin={true}
      />
    );

    const skeleton = document.querySelector('.animate-pulse');
    expect(skeleton).toBeInTheDocument();
  });

  it('muestra mensaje cuando no hay ofertas (isAdmin=true)', () => {
    render(
      <TablaOfertas
        ofertas={[]}
        onEdit={mockOnEdit}
        onDelete={mockOnDelete}
        onTogglePublicar={mockOnTogglePublicar}
        onView={mockOnView}
        loading={false}
        showActions={true}
        isAdmin={true}
      />
    );

    expect(screen.getByText('No hay ofertas laborales')).toBeInTheDocument();
    expect(screen.getByText('Crea la primera oferta desde el formulario superior')).toBeInTheDocument();
  });

  it('muestra mensaje cuando no hay ofertas (isAdmin=false)', () => {
    render(
      <TablaOfertas
        ofertas={[]}
        onEdit={mockOnEdit}
        onDelete={mockOnDelete}
        onTogglePublicar={mockOnTogglePublicar}
        onView={mockOnView}
        loading={false}
        showActions={true}
        isAdmin={false}
      />
    );

    expect(screen.getByText('No hay ofertas laborales')).toBeInTheDocument();
    expect(screen.getByText('No hay ofertas publicadas actualmente')).toBeInTheDocument();
  });

  it('muestra sueldo_rango en la columna Cargo', () => {
    render(
      <TablaOfertas
        ofertas={ofertasPrueba}
        onEdit={mockOnEdit}
        onDelete={mockOnDelete}
        onTogglePublicar={mockOnTogglePublicar}
        onView={mockOnView}
        showActions={true}
        isAdmin={true}
      />
    );

    expect(screen.getByText('$800.000 - $1.000.000')).toBeInTheDocument();
    expect(screen.getByText('$1.000.000 - $1.300.000')).toBeInTheDocument();
    expect(screen.getByText('$1.500.000 - $2.000.000')).toBeInTheDocument();
  });

  it('formatea fecha correctamente', () => {
    render(
      <TablaOfertas
        ofertas={ofertasPrueba}
        onEdit={mockOnEdit}
        onDelete={mockOnDelete}
        onTogglePublicar={mockOnTogglePublicar}
        onView={mockOnView}
        showActions={true}
        isAdmin={true}
      />
    );

    // Date format is DD-MM-YYYY or DD/MM/YYYY depending on locale
    expect(screen.getByText(/15[\/-]01[\/-]2026/)).toBeInTheDocument();
    expect(screen.getByText(/20[\/-]01[\/-]2026/)).toBeInTheDocument();
    expect(screen.getByText(/25[\/-]01[\/-]2026/)).toBeInTheDocument();
  });
});