import { useState, useEffect, useCallback } from 'react';
import { Search, Filter, X, Briefcase, MapPin, Clock, Loader2, AlertTriangle, RefreshCw } from 'lucide-react';
import OfertaCard from '../components/ofertas/OfertaCard';
import { api } from '../api';

const CATEGORIAS = [
  'Operaciones / Producción',
  'Mantenimiento & Logística',
  'Calidad & Medio Ambiente',
  'Administración & RRHH',
  'Comercial & Ventas',
  'Finanzas & Contabilidad',
  'Tecnología & Sistemas',
  'Legal & Compliance'
];

const UBICACIONES = [
  'Puerto Montt', 'Puerto Varas', 'Quellón', 'Ancud', 'Castro', 'Osorno',
  'Valdivia', 'Temuco', 'Concepción', 'Los Ángeles', 'Chillán', 'Curicó',
  'Talca', 'Rancagua', 'San Antonio', 'Viña del Mar', 'Valparaíso',
  'Santiago', 'Puente Alto', 'Maipú', 'La Florida', 'Las Condes',
  'Providencia', 'Ñuñoa', 'San Bernardo'
];

const MODALIDADES = [
  { value: 'presencial', label: 'Presencial' },
  { value: 'hibrida', label: 'Híbrida' },
  { value: 'remota', label: 'Remota' }
];

function PortalSkeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {[...Array(6)].map((_, i) => (
        <OfertaCard key={i} oferta={{}} isLoading />
      ))}
    </div>
  );
}

function ErrorMessage({ message, onRetry }) {
  return (
    <div className="bg-red-50 border border-red-200 rounded-xl p-8 text-center">
      <AlertTriangle className="w-16 h-16 text-red-500 mx-auto mb-4" />
      <h3 className="text-xl font-semibold text-red-800 mb-2">Error al cargar ofertas</h3>
      <p className="text-red-600 text-sm mb-6 max-w-md mx-auto">{message}</p>
      <button
        onClick={onRetry}
        className="inline-flex items-center space-x-2 bg-red-600 hover:bg-red-700 text-white px-6 py-3 rounded-lg font-medium transition-colors"
      >
        <RefreshCw className="w-5 h-5" />
        <span>Reintentar</span>
      </button>
    </div>
  );
}

function EmptyState({ hasFilters }) {
  return (
    <div className="col-span-full bg-white rounded-xl shadow-sm border border-gray-200 p-12 text-center">
      <Briefcase className="w-16 h-16 text-gray-300 mx-auto mb-4" />
      <h3 className="text-lg font-semibold text-gray-700 mb-2">
        {hasFilters ? 'No hay ofertas que coincidan' : 'No hay ofertas publicadas actualmente'}
      </h3>
      <p className="text-gray-500 text-sm max-w-md mx-auto">
        {hasFilters
          ? 'Intenta ajustar tus filtros de búsqueda para ver más resultados.'
          : 'Vuelve pronto para ver nuevas oportunidades laborales en AquaChile.'}
      </p>
    </div>
  );
}

export default function PortalOfertasPage() {
  const [ofertas, setOfertas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filtros
  const [search, setSearch] = useState('');
  const [categoria, setCategoria] = useState('');
  const [ubicacion, setUbicacion] = useState('');
  const [modalidad, setModalidad] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  const hasActiveFilters = search || categoria || ubicacion || modalidad;

  const fetchOfertas = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = {};
      if (categoria) params.categoria = categoria;
      if (ubicacion) params.ubicacion = ubicacion;
      if (modalidad) params.modalidad = modalidad;
      // Solo publicadas
      params.publicada = 'true';

      const data = await api.getOfertas(params);
      // Filtrar por búsqueda en cliente (para búsqueda por texto en cargo/descripción)
      let filtered = data;
      if (search) {
        const searchLower = search.toLowerCase();
        filtered = data.filter(o =>
          o.cargo.toLowerCase().includes(searchLower) ||
          o.descripcion.toLowerCase().includes(searchLower) ||
          o.categoria.toLowerCase().includes(searchLower) ||
          o.ubicacion.toLowerCase().includes(searchLower)
        );
      }
      setOfertas(filtered);
    } catch (err) {
      console.error('Error cargando ofertas:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [search, categoria, ubicacion, modalidad]);

  useEffect(() => {
    fetchOfertas();
  }, [fetchOfertas]);

  const clearFilters = () => {
    setSearch('');
    setCategoria('');
    setUbicacion('');
    setModalidad('');
  };

  return (
    <div className="space-y-6">
      {/* Hero Section */}
      <div className="bg-gradient-to-br from-blue-900 via-blue-800 to-indigo-900 rounded-2xl p-8 md:p-12 text-white">
        <div className="max-w-4xl">
          <div className="inline-flex items-center space-x-2 bg-white/10 backdrop-blur-sm px-4 py-2 rounded-full text-sm mb-4">
            <span className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse" />
            <span>Ofertas actualizadas en tiempo real</span>
          </div>
          <h1 className="text-3xl md:text-4xl font-bold mb-3">
            Oportunidades Laborales en <span className="text-amber-300">AquaChile</span>
          </h1>
          <p className="text-blue-100 text-lg md:max-w-2xl">
            Únete al líder en acuicultura sostenible. Buscamos talento para nuestras operaciones
            en el sur de Chile. Encuentra la posición que mejor se adapte a tu perfil.
          </p>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 md:p-6">
        {/* Search Bar */}
        <div className="relative max-w-xl md:max-w-2xl mx-auto mb-4">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
          <input
            type="search"
            placeholder="Buscar por cargo, descripción, categoría, ubicación..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-12 pr-4 py-3 border border-gray-300 rounded-lg text-base focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            aria-label="Buscar ofertas"
          />
        </div>

        {/* Filters Toggle */}
        <button
          onClick={() => setShowFilters(!showFilters)}
          className={`inline-flex items-center space-x-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            showFilters
              ? 'bg-blue-900 text-white'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
          }`}
        >
          <Filter className="w-4 h-4" />
          <span>Filtros</span>
          {hasActiveFilters && (
            <span className="bg-white/20 text-white/80 px-2 py-0.5 rounded-full text-xs">
              {Number(!!categoria) + Number(!!ubicacion) + Number(!!modalidad) + (search ? 1 : 0)}
            </span>
          )}
        </button>

        {/* Advanced Filters */}
        {showFilters && (
          <div className="mt-4 pt-4 border-t border-gray-100 animate-slide-down">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">Categoría</label>
                <select
                  value={categoria}
                  onChange={(e) => setCategoria(e.target.value)}
                  className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Todas las categorías</option>
                  {CATEGORIAS.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">Ubicación</label>
                <select
                  value={ubicacion}
                  onChange={(e) => setUbicacion(e.target.value)}
                  className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Todas las ubicaciones</option>
                  {UBICACIONES.map(u => <option key={u} value={u}>{u}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">Modalidad</label>
                <select
                  value={modalidad}
                  onChange={(e) => setModalidad(e.target.value)}
                  className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Todas las modalidades</option>
                  {MODALIDADES.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
                </select>
              </div>

              {hasActiveFilters && (
                <div className="flex items-end">
                  <button
                    onClick={clearFilters}
                    className="w-full inline-flex items-center justify-center space-x-2 px-4 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium rounded-lg text-sm transition-colors"
                  >
                    <X className="w-4 h-4" />
                    <span>Limpiar filtros</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Results Count */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-600">
          {ofertas.length} oferta{ofertas.length !== 1 ? 's' : ''} disponible{ofertas.length !== 1 ? 's' : ''}
          {hasActiveFilters && ' (filtradas)'}
        </p>
      </div>

      {/* Ofertas Grid */}
      {loading ? (
        <PortalSkeleton />
      ) : error ? (
        <ErrorMessage message={error} onRetry={fetchOfertas} />
      ) : ofertas.length === 0 ? (
        <EmptyState hasFilters={hasActiveFilters} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {ofertas.map(oferta => (
            <OfertaCard
              key={oferta.id}
              oferta={oferta}
              onClick={() => window.location.href = `/ofertas/${oferta.id}/postular`}
            />
          ))}
        </div>
      )}
    </div>
  );
}