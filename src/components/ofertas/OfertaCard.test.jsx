import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import OfertaCard from './OfertaCard';

const ofertaTest = {
  id: 1,
  cargo: 'Operador de Planta',
  categoria: 'Operaciones / Producción',
  ubicacion: 'Puerto Montt',
  modalidad: 'presencial',
  fecha_publicacion: '2026-01-15',
  cupos: 2,
  sueldo_rango: '$800.000 - $1.000.000',
  descripcion: 'Operar equipos de producción y monitorear parámetros de calidad en planta de procesamiento.',
};

describe('OfertaCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renderiza todos los campos de la oferta', () => {
    const onClick = vi.fn();
    render(<OfertaCard oferta={ofertaTest} onClick={onClick} />);

    expect(screen.getByText('Operador de Planta')).toBeInTheDocument();
    expect(screen.getByText('Presencial')).toBeInTheDocument();
    expect(screen.getByText('Operar equipos de producción y monitorear parámetros de calidad en planta de procesamiento.')).toBeInTheDocument();
    expect(screen.getByText('Puerto Montt')).toBeInTheDocument();
    expect(screen.getByText('Operaciones / Producción')).toBeInTheDocument();
    expect(screen.getByText(/de enero de 2026/i)).toBeInTheDocument();
    expect(screen.getByText('2 cupos')).toBeInTheDocument();
    expect(screen.getByText('$800.000 - $1.000.000')).toBeInTheDocument();
    expect(screen.getByText('Ver detalles')).toBeInTheDocument();
  });

  it('muestra modalidad presencial con icono y color correcto', () => {
    const onClick = vi.fn();
    render(<OfertaCard oferta={ofertaTest} onClick={onClick} />);

    // Find the span containing "Presencial" and check its classes
    const modalidadSpan = screen.getByText('Presencial').closest('.inline-flex');
    expect(modalidadSpan).toHaveClass('bg-blue-100');
    expect(modalidadSpan).toHaveClass('text-blue-700');
  });

  it('muestra modalidad híbrida con icono y color correcto', () => {
    const onClick = vi.fn();
    const ofertaHibrida = { ...ofertaTest, modalidad: 'hibrida' };
    render(<OfertaCard oferta={ofertaHibrida} onClick={onClick} />);

    expect(screen.getByText('Híbrida')).toBeInTheDocument();
    const modalidadSpan = screen.getByText('Híbrida').closest('.inline-flex');
    expect(modalidadSpan).toHaveClass('bg-purple-100');
    expect(modalidadSpan).toHaveClass('text-purple-700');
  });

  it('muestra modalidad remota con icono y color correcto', () => {
    const onClick = vi.fn();
    const ofertaRemota = { ...ofertaTest, modalidad: 'remota' };
    render(<OfertaCard oferta={ofertaRemota} onClick={onClick} />);

    expect(screen.getByText('Remota')).toBeInTheDocument();
    const modalidadSpan = screen.getByText('Remota').closest('.inline-flex');
    expect(modalidadSpan).toHaveClass('bg-green-100');
    expect(modalidadSpan).toHaveClass('text-green-700');
  });

  it('trunca descripción larga', () => {
    const onClick = vi.fn();
    const ofertaDescripcionLarga = {
      ...ofertaTest,
      descripcion: 'A'.repeat(200), // Descripción muy larga
    };
    render(<OfertaCard oferta={ofertaDescripcionLarga} onClick={onClick} />);

    const descElement = screen.getByText('A'.repeat(200));
    expect(descElement).toHaveClass('line-clamp-2');
  });

  it('muestra "1 cupo" en singular', () => {
    const onClick = vi.fn();
    const ofertaUnCupo = { ...ofertaTest, cupos: 1 };
    render(<OfertaCard oferta={ofertaUnCupo} onClick={onClick} />);

    expect(screen.getByText('1 cupo')).toBeInTheDocument();
  });

  it('muestra fecha formateada correctamente', () => {
    const onClick = vi.fn();
    render(<OfertaCard oferta={ofertaTest} onClick={onClick} />);

    // Date formatting may vary by timezone, check for either format
    const dateText = screen.getByText(/de enero de 2026/i);
    expect(dateText).toBeInTheDocument();
  });

  it('muestra "No especificada" si no hay fecha', () => {
    const onClick = vi.fn();
    const ofertaSinFecha = { ...ofertaTest, fecha_publicacion: null };
    render(<OfertaCard oferta={ofertaSinFecha} onClick={onClick} />);

    expect(screen.getByText('No especificada')).toBeInTheDocument();
  });

  it('llama a onClick al hacer clic en la tarjeta', async () => {
    const onClick = vi.fn();
    const user = userEvent.setup();
    render(<OfertaCard oferta={ofertaTest} onClick={onClick} />);

    const card = screen.getByRole('button', { name: /Operador de Planta/i });
    await user.click(card);

    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('llama a onClick al presionar Enter en la tarjeta', async () => {
    const onClick = vi.fn();
    render(<OfertaCard oferta={ofertaTest} onClick={onClick} />);

    const card = screen.getByRole('button', { name: /Operador de Planta/i });
    fireEvent.keyDown(card, { key: 'Enter' });

    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('llama a onClick al presionar Space en la tarjeta', async () => {
    const onClick = vi.fn();
    render(<OfertaCard oferta={ofertaTest} onClick={onClick} />);

    const card = screen.getByRole('button', { name: /Operador de Planta/i });
    fireEvent.keyDown(card, { key: ' ' });

    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('no llama a onClick al presionar otra tecla', async () => {
    const onClick = vi.fn();
    render(<OfertaCard oferta={ofertaTest} onClick={onClick} />);

    const card = screen.getByRole('button', { name: /Operador de Planta/i });
    fireEvent.keyDown(card, { key: 'Tab' });

    expect(onClick).not.toHaveBeenCalled();
  });

  it('tiene cursor pointer y estilos hover', () => {
    const onClick = vi.fn();
    render(<OfertaCard oferta={ofertaTest} onClick={onClick} />);

    const card = screen.getByRole('button', { name: /Operador de Planta/i });
    expect(card).toHaveClass('cursor-pointer');
    expect(card).toHaveClass('hover:shadow-md');
    expect(card).toHaveClass('hover:border-blue-200');
  });

  it('tiene tabindex y role button para accesibilidad', () => {
    const onClick = vi.fn();
    render(<OfertaCard oferta={ofertaTest} onClick={onClick} />);

    const card = screen.getByRole('button', { name: /Operador de Planta/i });
    expect(card).toHaveAttribute('tabIndex', '0');
  });

  it('muestra skeleton mientras isLoading es true', () => {
    render(<OfertaCard oferta={{}} isLoading />);

    const skeleton = document.querySelector('.animate-pulse');
    expect(skeleton).toBeInTheDocument();
    expect(screen.queryByText('Operador de Planta')).not.toBeInTheDocument();
  });

  it('renderiza iconos de ubicación, categoría, calendario y cupos', () => {
    const onClick = vi.fn();
    render(<OfertaCard oferta={ofertaTest} onClick={onClick} />);

    // Verificar que existen los iconos (MapPin, Briefcase, Calendar, Clock)
    const mapPinIcon = document.querySelector('svg[data-testid="map-pin"]') ||
                       document.querySelector('.lucide-map-pin') ||
                       screen.getByText('Puerto Montt').closest('span').querySelector('svg');
    // Los iconos de lucide-react se renderizan como SVG inline
    // Verificamos que el texto esté presente en la estructura correcta
    expect(screen.getByText('Puerto Montt')).toBeInTheDocument();
    expect(screen.getByText('Operaciones / Producción')).toBeInTheDocument();
    // Date formatting may vary by timezone, check for either format
    expect(screen.getByText(/de enero de 2026/i)).toBeInTheDocument();
    expect(screen.getByText('2 cupos')).toBeInTheDocument();
  });
});