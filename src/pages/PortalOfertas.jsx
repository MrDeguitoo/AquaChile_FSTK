import { useState, useEffect, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Briefcase, MapPin, Clock, Users, ChevronRight, Filter, X, Loader2, Search, Building2, ArrowLeft } from 'lucide-react';
import api from '../api';
import { getModalidadLabel } from '../constants/ofertas';

const API_BASE = import.meta.env.VITE_API_BASE || '/api';

export default function PortalOfertas() {
  const navigate = useNavigate();
  const [ofertas, setOfertas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedOferta, setSelectedOferta] = useState(null);

  // Filtros
  const [search, setSearch] = useState('');
  const [ubicacionFilter, setUbicacionFilter] = useState('');
  const [modalidadFilter, setModalidadFilter] = useState('');
  const [tipoContratoFilter, setTipoContratoFilter] = useState('');

  // Opciones de filtros
  const [filterOptions, setFilterOptions] = useState({
    ubicaciones: [],
    modalidades: [],
    tiposContrato: [],
  });

  // Paginación
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const limit = 12;

  const fetchOfertas = useCallback(async (pageNum = 1) => {
    setLoading(true);
    setError('');
    try {
      const params = {
        page: pageNum,
        limit,
      };
      if (search) params.search = search;
      if (ubicacionFilter) params.ubicacion = ubicacionFilter;
      if (modalidadFilter) params.modalidad = modalidadFilter;
      if (tipoContratoFilter) params.tipo_contrato = tipoContratoFilter;

      const data = await api.ofertasPublicas.list(params);
      setOfertas(data.data || []);
      setTotal(data.pagination?.total || 0);
      setTotalPages(data.pagination?.totalPages || 1);
      setPage(data.pagination?.page || 1);
    } catch (err) {
      console.error('Error al cargar ofertas:', err);
      setError(err.message || 'Error al cargar las ofertas');
    } finally {
      setLoading(false);
    }
  }, [search, ubicacionFilter, modalidadFilter, tipoContratoFilter, limit]);

  const fetchFilterOptions = useCallback(async () => {
    try {
      const data = await api.ofertasPublicas.getFilterOptions();
      setFilterOptions(data);
    } catch (err) {
      console.warn('Error al cargar opciones de filtros:', err);
    }
  }, []);

  useEffect(() => {
    fetchOfertas(1);
    fetchFilterOptions();
  }, [fetchOfertas, fetchFilterOptions]);

  // Reset to page 1 when filters change
  useEffect(() => {
    if (page !== 1) setPage(1);
  }, [search, ubicacionFilter, modalidadFilter, tipoContratoFilter]);

  const handleSearch = (e) => {
    e.preventDefault();
    fetchOfertas(1);
  };

  const clearFilters = () => {
    setSearch('');
    setUbicacionFilter('');
    setModalidadFilter('');
    setTipoContratoFilter('');
  };

  const hasActiveFilters = search || ubicacionFilter || modalidadFilter || tipoContratoFilter;

  const goToPostulacion = (oferta) => {
    // Navigate to postulacion page with oferta_id and pre-selected cargo
    navigate(`/postular?oferta_id=${oferta.id}&cargo=${encodeURIComponent(oferta.titulo)}`);
  };

  const goBack = () => navigate('/');

  // Modal de detalle
  const [detailOferta, setDetailOferta] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const openDetail = async (oferta) => {
    setDetailLoading(true);
    try {
      const data = await api.ofertasPublicas.get(oferta.id);
      setDetailOferta(data);
    } catch (err) {
      console.error('Error al cargar detalle:', err);
      setDetailOferta(oferta); // Fallback to list data
    } finally {
      setDetailLoading(false);
    }
  };

  const closeDetail = () => setDetailOferta(null);

  if (loading && ofertas.length === 0) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-900 via-blue-800 to-indigo-900 py-12 px-4">
        <div className="max-w-6xl mx-auto">
          <div className="mb-8">
            <button onClick={goBack} className="inline-flex items-center space-x-2 text-blue-100 hover:text-white transition-colors mb-6">
              <ArrowLeft className="w-5 h-5" />
              <span>Volver al inicio</span>
            </button>
            <div className="flex items-center justify-center space-x-3 mb-4">
              <Building2 className="w-10 h-10 text-white" />
              <span className="text-2xl font-bold text-white">AquaChile</span>
            </div>
            <p className="text-center text-blue-200 opacity-80">Portal de Ofertas de Empleo</p>
          </div>
          <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-8 text-center">
            <Loader2 className="w-10 h-10 animate-spin text-blue-300 mx-auto mb-4" />
            <p className="text-blue-100">Cargando ofertas...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-900 via-blue-800 to-indigo-900 py-12 px-4">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <button onClick={goBack} className="inline-flex items-center space-x-2 text-blue-100 hover:text-white transition-colors mb-6">
            <ArrowLeft className="w-5 h-5" />
            <span>Volver al inicio</span>
          </button>
          <div className="flex items-center justify-center space-x-3 mb-4">
            <Building2 className="w-10 h-10 text-white" />
            <span className="text-2xl font-bold text-white">AquaChile</span>
          </div>
          <h1 className="text-3xl font-bold text-white text-center mb-2">Portal de Ofertas</h1>
          <p className="text-center text-blue-200 opacity-80">Encuentra tu próxima oportunidad laboral en AquaChile</p>
        </div>

        {/* Error state */}
        {error && (
          <div className="mb-6 p-4 bg-red-500/20 border border-red-400/50 text-red-100 rounded-xl backdrop-blur-sm">
            <p>{error}</p>
            <button onClick={() => fetchOfertas(1)} className="mt-2 text-sm underline hover:text-white">Reintentar</button>
          </div>
        )}

        {/* Filtros */}
        <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-6 mb-8 border border-white/20">
          <form onSubmit={handleSearch} className="space-y-4">
            <div className="flex flex-col md:flex-row gap-4">
              <div className="flex-1 relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar por título, descripción..."
                  className="w-full pl-10 pr-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-transparent"
                />
              </div>
              <div className="flex gap-2">
                <select
                  value={ubicacionFilter}
                  onChange={(e) => setUbicacionFilter(e.target.value)}
                  className="px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-blue-400 min-w-[180px]"
                >
                  <option value="">Todas las ubicaciones</option>
                  {filterOptions.ubicaciones.map((u) => <option key={u} value={u}>{u}</option>)}
                </select>
                <select
                  value={modalidadFilter}
                  onChange={(e) => setModalidadFilter(e.target.value)}
                  className="px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-blue-400 min-w-[150px]"
                >
                  <option value="">Todas las modalidades</option>
                  {filterOptions.modalidades.map((m) => <option key={m} value={m}>{getModalidadLabel(m)}</option>)}
                </select>
                <select
                  value={tipoContratoFilter}
                  onChange={(e) => setTipoContratoFilter(e.target.value)}
                  className="px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-blue-400 min-w-[180px]"
                >
                  <option value="">Todos los contratos</option>
                  {filterOptions.tiposContrato.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center space-x-2 text-blue-200 hover:text-white text-sm font-medium"
              >
                <X className="w-4 h-4" />
                <span>Limpiar filtros</span>
              </button>
            )}
          </form>
        </div>

        {/* Resultados */}
        <div className="flex justify-between items-center mb-4">
          <p className="text-blue-100">
            {total > 0 ? `Se encontraron ${total} oferta${total !== 1 ? 's' : ''}` : 'No hay ofertas disponibles'}
          </p>
        </div>

        {ofertas.length === 0 ? (
          <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-12 text-center border border-white/20">
            <Briefcase className="w-16 h-16 text-blue-300 mx-auto mb-4 opacity-50" />
            <h3 className="text-xl font-semibold text-white mb-2">No hay ofertas disponibles</h3>
            <p className="text-blue-200 opacity-80">
              {hasActiveFilters ? 'Intenta ajustar tus filtros de búsqueda' : 'Actualmente no tenemos ofertas publicadas'}
            </p>
          </div>
        ) : (
          <>
            {/* Grid de ofertas */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
              {ofertas.map((oferta) => (
                <article
                  key={oferta.id}
                  className="bg-white/10 backdrop-blur-sm rounded-2xl p-6 border border-white/20 hover:border-blue-400/50 transition-all duration-300 hover:shadow-xl hover:shadow-blue-900/20 flex flex-col"
                >
                  <div className="flex items-start justify-between mb-3">
                    <h3 className="text-lg font-bold text-white line-clamp-2 flex-1 pr-2">{oferta.titulo}</h3>
                    {oferta.estado === 'publicada' && (
                      <span className="px-2 py-1 bg-emerald-500/20 text-emerald-300 text-xs font-medium rounded-full flex-shrink-0">Activa</span>
                    )}
                  </div>

                  <div className="space-y-2 text-blue-100 text-sm opacity-90 mb-4 flex-1">
                    {oferta.ubicacion && (
                      <div className="flex items-center space-x-2">
                        <MapPin className="w-4 h-4 opacity-70 flex-shrink-0" />
                        <span className="truncate">{oferta.ubicacion}</span>
                      </div>
                    )}
                    {oferta.modalidad && (
                      <div className="flex items-center space-x-2">
                        <Building2 className="w-4 h-4 opacity-70 flex-shrink-0" />
                        <span>{getModalidadLabel(oferta.modalidad)}</span>
                      </div>
                    )}
                    {oferta.tipo_contrato && (
                      <div className="flex items-center space-x-2">
                        <Clock className="w-4 h-4 opacity-70 flex-shrink-0" />
                        <span>{oferta.tipo_contrato}</span>
                      </div>
                    )}
                    {oferta.cupos > 1 && (
                      <div className="flex items-center space-x-2">
                        <Users className="w-4 h-4 opacity-70 flex-shrink-0" />
                        <span>{oferta.cupos} cupo{oferta.cupos !== 1 ? 's' : ''} disponible{oferta.cupos !== 1 ? 's' : ''}</span>
                      </div>
                    )}
                  </div>

                  {oferta.descripcion && (
                    <p className="text-blue-200 text-sm line-clamp-3 mb-4 opacity-80">{oferta.descripcion}</p>
                  )}

                  <div className="flex items-center justify-between pt-4 border-t border-white/10">
                    {oferta.fecha_publicacion && (
                      <span className="text-xs text-blue-300 opacity-70">
                        Publicada: {new Date(oferta.fecha_publicacion).toLocaleDateString('es-CL')}
                      </span>
                    )}
                    <button
                      onClick={() => openDetail(oferta)}
                      className="inline-flex items-center space-x-1 text-blue-300 hover:text-white text-sm font-medium transition-colors"
                    >
                      <span>Ver detalles</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </article>
              ))}
            </div>

            {/* Paginación */}
            {totalPages > 1 && (
              <nav className="flex items-center justify-center space-x-2" aria-label="Paginación">
                <button
                  onClick={() => fetchOfertas(page - 1)}
                  disabled={page <= 1 || loading}
                  className="px-4 py-2 bg-white/10 border border-white/20 rounded-xl text-white hover:bg-white/20 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  aria-label="Página anterior"
                >
                  <ChevronRight className="w-5 h-5 rotate-180" />
                </button>
                <span className="px-4 py-2 text-blue-100">
                  Página {page} de {totalPages}
                </span>
                <button
                  onClick={() => fetchOfertas(page + 1)}
                  disabled={page >= totalPages || loading}
                  className="px-4 py-2 bg-white/10 border border-white/20 rounded-xl text-white hover:bg-white/20 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  aria-label="Página siguiente"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </nav>
            )}
          </>
        )}

        {/* Modal Detalle */}
        {detailOferta && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="detail-title">
            <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto animate-fade-in">
              <div className="p-6 border-b border-gray-100 flex items-start justify-between">
                <div>
                  <h2 id="detail-title" className="text-2xl font-bold text-gray-900 mb-2">{detailOferta.titulo}</h2>
                  <div className="flex flex-wrap items-center gap-3 text-sm text-gray-600">
                    {detailOferta.ubicacion && (
                      <span className="flex items-center space-x-1 px-3 py-1 bg-gray-100 rounded-full">
                        <MapPin className="w-3.5 h-3.5" />
                        <span>{detailOferta.ubicacion}</span>
                      </span>
                    )}
                    {detailOferta.modalidad && (
                      <span className="flex items-center space-x-1 px-3 py-1 bg-blue-50 text-blue-700 rounded-full">
                        <Building2 className="w-3.5 h-3.5" />
                        <span>{getModalidadLabel(detailOferta.modalidad)}</span>
                      </span>
                    )}
                    {detailOferta.tipo_contrato && (
                      <span className="flex items-center space-x-1 px-3 py-1 bg-emerald-50 text-emerald-700 rounded-full">
                        <Clock className="w-3.5 h-3.5" />
                        <span>{detailOferta.tipo_contrato}</span>
                      </span>
                    )}
                    {detailOferta.cupos > 1 && (
                      <span className="flex items-center space-x-1 px-3 py-1 bg-amber-50 text-amber-700 rounded-full">
                        <Users className="w-3.5 h-3.5" />
                        <span>{detailOferta.cupos} cupos</span>
                      </span>
                    )}
                  </div>
                </div>
                <button
                  onClick={closeDetail}
                  className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                  aria-label="Cerrar detalle"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 space-y-6">
                {detailLoading && (
                  <div className="flex justify-center py-8">
                    <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
                  </div>
                )}

                {!detailLoading && (
                  <>
                    {detailOferta.descripcion && (
                      <section>
                        <h3 className="text-lg font-semibold text-gray-800 mb-2 flex items-center space-x-2">
                          <Briefcase className="w-5 h-5 text-blue-600" />
                          <span>Descripción del Cargo</span>
                        </h3>
                        <p className="text-gray-700 whitespace-pre-wrap">{detailOferta.descripcion}</p>
                      </section>
                    )}

                    {detailOferta.requisitos && (
                      <section>
                        <h3 className="text-lg font-semibold text-gray-800 mb-2 flex items-center space-x-2">
                          <Users className="w-5 h-5 text-emerald-600" />
                          <span>Requisitos</span>
                        </h3>
                        <p className="text-gray-700 whitespace-pre-wrap">{detailOferta.requisitos}</p>
                      </section>
                    )}

                    <section className="pt-4 border-t border-gray-100">
                      <h3 className="text-lg font-semibold text-gray-800 mb-3 flex items-center space-x-2">
                        <Clock className="w-5 h-5 text-amber-600" />
                        <span>Información Adicional</span>
                      </h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                        {detailOferta.fecha_publicacion && (
                          <div className="flex items-center space-x-2 text-gray-600">
                            <span className="text-gray-400 w-32">Publicada:</span>
                            <span className="font-medium">{new Date(detailOferta.fecha_publicacion).toLocaleDateString('es-CL', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</span>
                          </div>
                        )}
                        {detailOferta.fecha_cierre && (
                          <div className="flex items-center space-x-2 text-gray-600">
                            <span className="text-gray-400 w-32">Cierra:</span>
                            <span className="font-medium">{new Date(detailOferta.fecha_cierre).toLocaleDateString('es-CL', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</span>
                          </div>
                        )}
                      </div>
                    </section>

                    <div className="pt-6 border-t border-gray-100 flex justify-end">
                      <button
                        onClick={() => {
                          closeDetail();
                          goToPostulacion(detailOferta);
                        }}
                        className="w-full md:w-auto px-8 py-3.5 bg-blue-900 hover:bg-blue-800 text-white font-semibold rounded-xl transition-colors flex items-center justify-center space-x-2 shadow-lg hover:shadow-xl"
                      >
                        <span>Postular a esta oferta</span>
                        <ChevronRight className="w-5 h-5" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        <style jsx>{`
          @keyframes fade-in {
            from { opacity: 0; transform: scale(0.95); }
            to { opacity: 1; transform: scale(1); }
          }
          .animate-fade-in {
            animation: fade-in 0.2s ease-out;
          }
        `}</style>
      </div>
    </div>
  );
}