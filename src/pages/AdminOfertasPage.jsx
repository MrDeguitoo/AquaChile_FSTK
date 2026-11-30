import { useState, useEffect, useCallback } from 'react';
import { Plus, AlertTriangle, RefreshCw } from 'lucide-react';
import FormOferta from '../components/ofertas/FormOferta';
import TablaOfertas from '../components/ofertas/TablaOfertas';
import { api } from '../api';

function TablaSkeleton() {
  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden animate-pulse">
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="bg-gray-50">
              <th className="p-3 text-left text-xs font-semibold text-gray-600 uppercase">Cargo</th>
              <th className="p-3 text-left text-xs font-semibold text-gray-600 uppercase">Categoría</th>
              <th className="p-3 text-left text-xs font-semibold text-gray-600 uppercase">Ubicación</th>
              <th className="p-3 text-left text-xs font-semibold text-gray-600 uppercase">Modalidad</th>
              <th className="p-3 text-left text-xs font-semibold text-gray-600 uppercase">Estado</th>
              <th className="p-3 text-left text-xs font-semibold text-gray-600 uppercase">Creada</th>
              <th className="p-3 text-right text-xs font-semibold text-gray-600 uppercase">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {[...Array(5)].map((_, i) => (
              <tr key={i}>
                <td className="p-3"><div className="h-4 bg-gray-200 rounded w-3/4"></div></td>
                <td className="p-3"><div className="h-4 bg-gray-200 rounded w-1/2"></div></td>
                <td className="p-3"><div className="h-4 bg-gray-200 rounded w-1/2"></div></td>
                <td className="p-3"><div className="h-4 bg-gray-200 rounded w-1/3"></div></td>
                <td className="p-3"><div className="h-4 bg-gray-200 rounded w-1/3"></div></td>
                <td className="p-3"><div className="h-4 bg-gray-200 rounded w-1/2"></div></td>
                <td className="p-3 text-right"><div className="h-4 bg-gray-200 rounded w-24"></div></td>
              </tr>
            ))}
          </tbody>
        </table>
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

export default function AdminOfertasPage() {
  const [ofertas, setOfertas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [ofertaToEdit, setOfertaToEdit] = useState(null);

  const fetchOfertas = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getOfertas({ publicada: 'all' });
      setOfertas(data);
    } catch (err) {
      console.error('Error cargando ofertas:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOfertas();
  }, [fetchOfertas]);

  const handleOfertaCreated = useCallback((nueva) => {
    setOfertas(prev => [nueva, ...prev]);
  }, []);

  const handleOfertaUpdated = useCallback((actualizada) => {
    setOfertas(prev => prev.map(o => o.id === actualizada.id ? actualizada : o));
    setOfertaToEdit(null);
  }, []);

  const handleEdit = useCallback((oferta) => {
    setOfertaToEdit(oferta);
  }, []);

  const handleCancelEdit = useCallback(() => {
    setOfertaToEdit(null);
  }, []);

  const handleTogglePublicar = useCallback(async (oferta) => {
    try {
      const actualizada = await api.togglePublicarOferta(oferta.id, !oferta.publicada);
      setOfertas(prev => prev.map(o => o.id === actualizada.id ? actualizada : o));
    } catch (err) {
      alert(`Error: ${err.message}`);
      fetchOfertas(); // Recargar para consistencia
    }
  }, [fetchOfertas]);

  const handleDelete = useCallback(async (oferta) => {
    if (!window.confirm(`¿Eliminar la oferta "${oferta.cargo}"? Esta acción no se puede deshacer.`)) {
      return;
    }
    try {
      await api.deleteOferta(oferta.id);
      setOfertas(prev => prev.filter(o => o.id !== oferta.id));
    } catch (err) {
      alert(`Error: ${err.message}`);
    }
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-800">Gestión de Ofertas Laborales</h1>
            <p className="text-gray-600 text-sm">Panel de administración: crear, editar, publicar/despublicar y eliminar ofertas</p>
          </div>
        </div>
        <FormOferta onOfertaCreated={handleOfertaCreated} onOfertaUpdated={handleOfertaUpdated} />
        <TablaSkeleton />
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-800">Gestión de Ofertas Laborales</h1>
            <p className="text-gray-600 text-sm">Panel de administración: crear, editar, publicar/despublicar y eliminar ofertas</p>
          </div>
        </div>
        <FormOferta onOfertaCreated={handleOfertaCreated} onOfertaUpdated={handleOfertaUpdated} />
        <ErrorMessage message={error} onRetry={fetchOfertas} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Gestión de Ofertas Laborales</h1>
          <p className="text-gray-600 text-sm">Panel de administración: crear, editar, publicar/despublicar y eliminar ofertas</p>
        </div>
        <div className="flex items-center space-x-2">
          <span className="text-xs text-gray-500">{ofertas.length} ofertas totales</span>
          <span className="text-xs font-medium text-emerald-600">
            {ofertas.filter(o => o.publicada).length} publicadas
          </span>
        </div>
      </div>

      <FormOferta
        onOfertaCreated={handleOfertaCreated}
        onOfertaUpdated={handleOfertaUpdated}
        ofertaToEdit={ofertaToEdit}
        onCancelEdit={handleCancelEdit}
      />

      <TablaOfertas
        ofertas={ofertas}
        onEdit={handleEdit}
        onDelete={handleDelete}
        onTogglePublicar={handleTogglePublicar}
        loading={false}
        showActions={true}
        isAdmin={true}
      />
    </div>
  );
}