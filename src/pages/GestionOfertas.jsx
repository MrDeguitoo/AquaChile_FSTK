import { useState, useEffect, useCallback } from 'react';
import { AlertTriangle, RefreshCw, Plus, Search, Filter, MoreVertical, Edit, Trash2, Eye, Send, X, Loader2 } from 'lucide-react';
import api from '../api';
import FormOferta from '../components/ofertas/FormOferta';
import { getEstadoLabel, getEstadoColor, getModalidadLabel } from '../constants/ofertas';

const ESTADOS_VALIDOS = ['borrador', 'publicada', 'cerrada'];

function TablaSkeleton() {
  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden animate-pulse">
      <div className="p-4 border-b border-gray-100">
        <div className="h-5 w-48 bg-gray-200 rounded"></div>
      </div>
      <div className="p-4">
        <div className="h-10 bg-gray-200 rounded mb-2"></div>
        <div className="h-10 bg-gray-200 rounded mb-2"></div>
        <div className="h-10 bg-gray-200 rounded mb-2"></div>
        <div className="h-10 bg-gray-200 rounded"></div>
      </div>
    </div>
  );
}

function ErrorMessage({ message, onRetry }) {
  return (
    <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-center">
      <AlertTriangle className="w-12 h-12 text-red-500 mx-auto mb-3" />
      <h3 className="text-lg font-semibold text-red-800 mb-2">Error al cargar ofertas</h3>
      <p className="text-red-600 text-sm mb-4">{message}</p>
      <button
        onClick={onRetry}
        className="inline-flex items-center space-x-2 bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
      >
        <RefreshCw className="w-4 h-4" />
        <span>Reintentar</span>
      </button>
    </div>
  );
}

export default function GestionOfertas() {
  const [ofertas, setOfertas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [estadoFilter, setEstadoFilter] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const limit = 20;
  const [loadingActions, setLoadingActions] = useState({});

  const [showForm, setShowForm] = useState(false);
  const [editingOferta, setEditingOferta] = useState(null);

  const fetchOfertas = useCallback(async (pageNum = 1) => {
    try {
      const params = { page: pageNum, limit };
      if (search) params.search = search;
      if (estadoFilter) params.estado = estadoFilter;

      const data = await api.ofertas.list(params);
      setOfertas(data.data || []);
      setTotal(data.pagination?.total || 0);
      setTotalPages(data.pagination?.totalPages || 1);
      setPage(data.pagination?.page || 1);
    } catch (err) {
      console.error('Error al cargar ofertas:', err);
      throw err;
    }
  }, [search, estadoFilter, limit]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      await fetchOfertas(1);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [fetchOfertas]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Reset to page 1 when filters change
  useEffect(() => {
    if (page !== 1) setPage(1);
  }, [search, estadoFilter]);

  const handleSearch = (e) => {
    e.preventDefault();
    fetchOfertas(1);
  };

  const handleEstadoChange = useCallback(async (ofertaId, nuevoEstado) => {
    setLoadingActions(prev => ({ ...prev, [ofertaId]: true }));
    try {
      let result;
      switch (nuevoEstado) {
        case 'publicada':
          result = await api.ofertas.publicar(ofertaId);
          break;
        case 'borrador':
          result = await api.ofertas.despublicar(ofertaId);
          break;
        case 'cerrada':
          result = await api.ofertas.cerrar(ofertaId);
          break;
        default:
          result = await api.ofertas.update(ofertaId, { estado: nuevoEstado });
      }
      setOfertas(prev => prev.map(o => o.id === ofertaId ? result : o));
    } catch (err) {
      console.error('Error al cambiar estado:', err);
      alert(`Error: ${err.message}`);
      await fetchOfertas(page); // Recargar para consistencia
    } finally {
      setLoadingActions(prev => ({ ...prev, [ofertaId]: false }));
    }
  }, [fetchOfertas, page]);

  const handleDelete = useCallback(async (ofertaId) => {
    if (!window.confirm('¿Está seguro de eliminar esta oferta? Esta acción no se puede deshacer.')) return;

    setLoadingActions(prev => ({ ...prev, [ofertaId]: true }));
    try {
      await api.ofertas.delete(ofertaId);
      setOfertas(prev => prev.filter(o => o.id !== ofertaId));
    } catch (err) {
      console.error('Error al eliminar oferta:', err);
      alert(`Error: ${err.message}`);
    } finally {
      setLoadingActions(prev => ({ ...prev, [ofertaId]: false }));
    }
  }, []);

  const handleOpenCreate = () => {
    setEditingOferta(null);
    setShowForm(true);
  };

  const handleOpenEdit = (oferta) => {
    setEditingOferta(oferta);
    setShowForm(true);
  };

  const handleCloseForm = () => {
    setShowForm(false);
    setEditingOferta(null);
  };

  const handleOfertaSaved = (savedOferta) => {
    if (editingOferta) {
      setOfertas(prev => prev.map(o => o.id === savedOferta.id ? savedOferta : o));
    } else {
      setOfertas(prev => [savedOferta, ...prev]);
      setTotal(prev => prev + 1);
    }
    handleCloseForm();
  };

  const ESTADO_OPCIONES = [
    { value: 'borrador', label: 'Borrador' },
    { value: 'publicada', label: 'Publicada' },
    { value: 'cerrada', label: 'Cerrada' },
  ];

  const renderEstadoBadge = (estado) => (
    <span className={`inline-block px-2.5 py-1 rounded-full text-xs font-semibold ${getEstadoColor(estado)}`}>
      {getEstadoLabel(estado)}
    </span>
  );

  const renderEstadoSelect = (oferta) => {
    const isLoading = loadingActions[oferta.id];
    if (isLoading) {
      return <span className="inline-block px-2.5 py-1 rounded-full text-xs font-semibold bg-gray-100 text-gray-500 animate-pulse">Guardando...</span>;
    }

    return (
      <select
        value={oferta.estado}
        onChange={(e) => handleEstadoChange(oferta.id, e.target.value)}
        disabled={isLoading}
        className={`w-full p-1.5 text-xs border border-gray-300 rounded-md bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:opacity-50 ${getEstadoColor(oferta.estado)}`}
      >
        {ESTADO_OPCIONES.map((e) => (
          <option key={e.value} value={e.value}>{e.label}</option>
        ))}
      </select>
    );
  };

  const renderActions = (oferta) => {
    const isLoading = loadingActions[oferta.id];
    return (
      <div className="inline-flex items-center space-x-1">
        <button
          onClick={() => handleOpenEdit(oferta)}
          disabled={isLoading}
          className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors disabled:opacity-50"
          title="Editar"
          aria-label={`Editar oferta ${oferta.titulo}`}
        >
          <Edit className="w-4 h-4" />
        </button>
        <button
          onClick={() => handleDelete(oferta.id)}
          disabled={isLoading}
          className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50"
          title="Eliminar"
          aria-label={`Eliminar oferta ${oferta.titulo}`}
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-gray-800">Gestión de Ofertas</h1>
          <button onClick={handleOpenCreate} className="px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white font-medium rounded-lg transition-colors flex items-center space-x-2">
            <Plus className="w-4 h-4" />
            <span>Nueva Oferta</span>
          </button>
        </div>
        <TablaSkeleton />
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-gray-800">Gestión de Ofertas</h1>
          <button onClick={handleOpenCreate} className="px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white font-medium rounded-lg transition-colors flex items-center space-x-2">
            <Plus className="w-4 h-4" />
            <span>Nueva Oferta</span>
          </button>
        </div>
        <ErrorMessage message={error} onRetry={loadAll} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800">Gestión de Ofertas</h1>
        <button onClick={handleOpenCreate} className="px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white font-medium rounded-lg transition-colors flex items-center space-x-2">
          <Plus className="w-4 h-4" />
          <span>Nueva Oferta</span>
        </button>
      </div>

      {/* Filtros */}
      <form onSubmit={handleSearch} className="bg-white p-4 rounded-xl shadow-sm border border-gray-200">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por título, descripción..."
              className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <select
            value={estadoFilter}
            onChange={(e) => setEstadoFilter(e.target.value)}
            className="px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 min-w-[160px]"
          >
            <option value="">Todos los estados</option>
            {ESTADO_OPCIONES.map((e) => <option key={e.value} value={e.value}>{e.label}</option>)}
          </select>
        </div>
      </form>

      {/* Tabla */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="p-4 border-b border-gray-100 flex justify-between items-center">
          <h3 className="font-semibold text-gray-800">Listado de Ofertas</h3>
          <span className="text-xs bg-gray-100 text-gray-600 px-2.5 py-1 rounded-full font-medium">
            Total: {total}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-gray-50 text-gray-500 uppercase text-xs tracking-wider border-b">
                <th className="p-3.5">Título</th>
                <th className="p-3.5 hidden md:table-cell">Ubicación</th>
                <th className="p-3.5 hidden lg:table-cell">Modalidad</th>
                <th className="p-3.5 hidden lg:table-cell">Contrato</th>
                <th className="p-3.5">Cupos</th>
                <th className="p-3.5 text-center">Estado</th>
                <th className="p-3.5 hidden md:table-cell">Creado</th>
                <th className="p-3.5 text-center w-24">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {ofertas.length === 0 && (
                <tr>
                  <td colSpan={8} className="p-6 text-center text-gray-400">
                    No hay ofertas registradas.
                  </td>
                </tr>
              )}
              {ofertas.map((oferta) => (
                <tr key={oferta.id} className="hover:bg-gray-50 transition-colors">
                  <td className="p-3.5">
                    <div>
                      <p className="font-medium text-gray-900 truncate max-w-xs">{oferta.titulo}</p>
                      {oferta.descripcion && (
                        <p className="text-xs text-gray-500 line-clamp-1 mt-0.5 truncate max-w-xs">{oferta.descripcion}</p>
                      )}
                    </div>
                  </td>
                  <td className="p-3.5 hidden md:table-cell text-gray-600">{oferta.ubicacion || '—'}</td>
                  <td className="p-3.5 hidden lg:table-cell">
                    {oferta.modalidad ? (
                      <span className="inline-block px-2 py-0.5 bg-blue-50 text-blue-700 text-xs rounded-full">
                        {getModalidadLabel(oferta.modalidad)}
                      </span>
                    ) : '—'}
                  </td>
                  <td className="p-3.5 hidden lg:table-cell text-gray-600">{oferta.tipo_contrato || '—'}</td>
                  <td className="p-3.5 text-gray-600">{oferta.cupos}</td>
                  <td className="p-3.5 text-center">
                    {renderEstadoSelect(oferta)}
                  </td>
                  <td className="p-3.5 hidden md:table-cell text-gray-500 text-xs">
                    {oferta.created_at ? new Date(oferta.created_at).toLocaleDateString('es-CL') : '—'}
                  </td>
                  <td className="p-3.5 text-center">
                    {renderActions(oferta)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Paginación */}
        {totalPages > 1 && (
          <div className="p-4 border-t border-gray-100 flex items-center justify-between">
            <span className="text-sm text-gray-600">
              Mostrando {((page - 1) * limit) + 1} - {Math.min(page * limit, total)} de {total}
            </span>
            <nav className="flex items-center space-x-2" aria-label="Paginación">
              <button
                onClick={() => fetchOfertas(page - 1)}
                disabled={page <= 1 || loading}
                className="px-3 py-1.5 bg-white border border-gray-300 rounded-lg text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                aria-label="Página anterior"
              >
                Anterior
              </button>
              <span className="px-3 py-1.5 text-sm text-gray-600">
                Página {page} de {totalPages}
              </span>
              <button
                onClick={() => fetchOfertas(page + 1)}
                disabled={page >= totalPages || loading}
                className="px-3 py-1.5 bg-white border border-gray-300 rounded-lg text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                aria-label="Página siguiente"
              >
                Siguiente
              </button>
            </nav>
          </div>
        )}
      </div>

      {/* Form Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 overflow-y-auto" role="dialog" aria-modal="true" aria-labelledby="form-title">
          <div className="bg-white rounded-xl shadow-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto animate-fade-in">
            <div className="p-6 border-b border-gray-100 flex items-center justify-between sticky top-0 bg-white z-10 rounded-t-xl">
              <h2 id="form-title" className="text-xl font-semibold text-gray-800">
                {editingOferta ? 'Editar Oferta' : 'Crear Nueva Oferta'}
              </h2>
              <button
                onClick={handleCloseForm}
                className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                aria-label="Cerrar formulario"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <FormOferta
              onOfertaSaved={handleOfertaSaved}
              ofertaToEdit={editingOferta}
              onClose={handleCloseForm}
            />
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
  );
}