import { useState } from 'react';
import { Edit, Trash2, Eye, ExternalLink, CheckCircle, Clock, XCircle } from 'lucide-react';
import { api } from '../../api';

const MODALIDAD_LABELS = {
  presencial: { label: 'Presencial', icon: '🏢', color: 'bg-blue-100 text-blue-700' },
  hibrida: { label: 'Híbrida', icon: '🏢🏠', color: 'bg-purple-100 text-purple-700' },
  remota: { label: 'Remota', icon: '🏠', color: 'bg-green-100 text-green-700' }
};

const ESTADO_BADGES = {
  true: { label: 'Publicada', className: 'bg-emerald-100 text-emerald-700' },
  false: { label: 'Borrador', className: 'bg-gray-100 text-gray-700' }
};

export default function TablaOfertas({
  ofertas = [],
  onEdit,
  onDelete,
  onView,
  onTogglePublicar,
  loading = false,
  showActions = true,
  isAdmin = false
}) {
  const [sortConfig, setSortConfig] = useState({ key: 'created_at', direction: 'desc' });

  const sortedOfertas = [...ofertas].sort((a, b) => {
    if (a[sortConfig.key] < b[sortConfig.key]) return sortConfig.direction === 'asc' ? -1 : 1;
    if (a[sortConfig.key] > b[sortConfig.key]) return sortConfig.direction === 'asc' ? 1 : -1;
    return 0;
  });

  const handleSort = (key) => {
    setSortConfig(prev => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc'
    }));
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleDateString('es-CL', {
      day: '2-digit', month: '2-digit', year: 'numeric'
    });
  };

  if (loading) {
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

  if (ofertas.length === 0) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12 text-center">
        <Clock className="w-12 h-12 text-gray-300 mx-auto mb-3" />
        <h3 className="text-lg font-semibold text-gray-700 mb-1">No hay ofertas laborales</h3>
        <p className="text-gray-500 text-sm">{isAdmin ? 'Crea la primera oferta desde el formulario superior' : 'No hay ofertas publicadas actualmente'}</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-100">
              <th className="p-3 text-left text-xs font-semibold text-gray-600 uppercase cursor-pointer hover:bg-gray-100"
                onClick={() => handleSort('cargo')}>
                Cargo {sortConfig.key === 'cargo' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
              </th>
              <th className="p-3 text-left text-xs font-semibold text-gray-600 uppercase cursor-pointer hover:bg-gray-100"
                onClick={() => handleSort('categoria')}>
                Categoría {sortConfig.key === 'categoria' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
              </th>
              <th className="p-3 text-left text-xs font-semibold text-gray-600 uppercase cursor-pointer hover:bg-gray-100"
                onClick={() => handleSort('ubicacion')}>
                Ubicación {sortConfig.key === 'ubicacion' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
              </th>
              <th className="p-3 text-left text-xs font-semibold text-gray-600 uppercase cursor-pointer hover:bg-gray-100"
                onClick={() => handleSort('modalidad')}>
                Modalidad {sortConfig.key === 'modalidad' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
              </th>
              <th className="p-3 text-left text-xs font-semibold text-gray-600 uppercase cursor-pointer hover:bg-gray-100"
                onClick={() => handleSort('publicada')}>
                Estado {sortConfig.key === 'publicada' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
              </th>
              <th className="p-3 text-left text-xs font-semibold text-gray-600 uppercase cursor-pointer hover:bg-gray-100"
                onClick={() => handleSort('created_at')}>
                Creada {sortConfig.key === 'created_at' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
              </th>
              {showActions && (
                <th className="p-3 text-right text-xs font-semibold text-gray-600 uppercase">Acciones</th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {sortedOfertas.map(oferta => {
              const modalidad = MODALIDAD_LABELS[oferta.modalidad] || { label: oferta.modalidad, icon: '', color: 'bg-gray-100 text-gray-700' };
              const estado = ESTADO_BADGES[oferta.publicada ? 'true' : 'false'];

              return (
                <tr key={oferta.id} className="hover:bg-gray-50 transition-colors">
                  <td className="p-3">
                    <div className="font-medium text-gray-900">{oferta.cargo}</div>
                    <div className="text-xs text-gray-500 truncate max-w-xs">{oferta.sueldo_rango}</div>
                  </td>
                  <td className="p-3 text-sm text-gray-700">{oferta.categoria}</td>
                  <td className="p-3 text-sm text-gray-700">{oferta.ubicacion}</td>
                  <td className="p-3">
                    <span className={`inline-flex items-center space-x-1 px-2 py-1 rounded-full text-xs font-medium ${modalidad.color}`}>
                      <span>{modalidad.icon}</span>
                      <span>{modalidad.label}</span>
                    </span>
                  </td>
                  <td className="p-3">
                    <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${estado.className}`}>
                      {estado.label}
                    </span>
                  </td>
                  <td className="p-3 text-sm text-gray-500">{formatDate(oferta.created_at)}</td>
                  {showActions && (
                    <td className="p-3 text-right">
                      <div className="flex items-center justify-end space-x-1">
                        {onView && (
                          <button
                            onClick={() => onView(oferta)}
                            className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            title="Ver detalle"
                            aria-label="Ver oferta"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        )}
                        {isAdmin && onEdit && (
                          <button
                            onClick={() => onEdit(oferta)}
                            className="p-2 text-gray-400 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-colors"
                            title="Editar"
                            aria-label="Editar oferta"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                        )}
                        {isAdmin && onTogglePublicar && (
                          <button
                            onClick={() => onTogglePublicar(oferta)}
                            className={`p-2 rounded-lg transition-colors ${
                              oferta.publicada
                                ? 'text-amber-600 hover:bg-amber-50'
                                : 'text-emerald-600 hover:bg-emerald-50'
                            }`}
                            title={oferta.publicada ? 'Despublicar' : 'Publicar'}
                            aria-label={oferta.publicada ? 'Despublicar oferta' : 'Publicar oferta'}
                          >
                            {oferta.publicada ? <Clock className="w-4 h-4" /> : <CheckCircle className="w-4 h-4" />}
                          </button>
                        )}
                        {isAdmin && onDelete && (
                          <button
                            onClick={() => onDelete(oferta)}
                            className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            title="Eliminar"
                            aria-label="Eliminar oferta"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="px-4 py-3 bg-gray-50 border-t border-gray-100 text-xs text-gray-500 text-right">
        {ofertas.length} oferta{ofertas.length !== 1 ? 's' : ''} en total
      </div>
    </div>
  );
}