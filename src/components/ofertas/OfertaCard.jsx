import { MapPin, Briefcase, Calendar, Clock, ChevronRight } from 'lucide-react';

const MODALIDAD_LABELS = {
  presencial: { label: 'Presencial', icon: '🏢', color: 'bg-blue-100 text-blue-700' },
  hibrida: { label: 'Híbrida', icon: '🏢🏠', color: 'bg-purple-100 text-purple-700' },
  remota: { label: 'Remota', icon: '🏠', color: 'bg-green-100 text-green-700' }
};

const formatDate = (dateStr) => {
  if (!dateStr) return 'No especificada';
  return new Date(dateStr).toLocaleDateString('es-CL', {
    day: '2-digit', month: 'long', year: 'numeric'
  });
};

export default function OfertaCard({ oferta, onClick, isLoading = false }) {
  const modalidad = MODALIDAD_LABELS[oferta.modalidad] || { label: oferta.modalidad, icon: '', color: 'bg-gray-100 text-gray-700' };

  if (isLoading) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 animate-pulse">
        <div className="h-5 bg-gray-200 rounded w-3/4 mb-3"></div>
        <div className="h-4 bg-gray-200 rounded w-1/2 mb-2"></div>
        <div className="flex flex-wrap gap-2 mb-3">
          <div className="h-6 bg-gray-200 rounded-full px-3 w-24"></div>
          <div className="h-6 bg-gray-200 rounded-full px-3 w-20"></div>
          <div className="h-6 bg-gray-200 rounded-full px-3 w-20"></div>
        </div>
        <div className="h-4 bg-gray-200 rounded w-full"></div>
        <div className="h-4 bg-gray-200 rounded w-2/3 mt-2"></div>
      </div>
    );
  }

  return (
    <article
      onClick={onClick}
      className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 hover:shadow-md hover:border-blue-200 transition-all duration-200 cursor-pointer group"
      role="button"
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onClick(); }}
    >
      <div className="flex items-start justify-between mb-3">
        <h3 className="text-lg font-semibold text-gray-900 group-hover:text-blue-700 transition-colors">
          {oferta.cargo}
        </h3>
        <span className={`inline-flex items-center space-x-1 px-2 py-1 rounded-full text-xs font-medium ${modalidad.color}`}>
          <span>{modalidad.icon}</span>
          <span>{modalidad.label}</span>
        </span>
      </div>

      <p className="text-gray-600 text-sm mb-4 line-clamp-2">{oferta.descripcion}</p>

      <div className="flex flex-wrap items-center gap-4 text-sm text-gray-500 mb-4">
        <span className="flex items-center space-x-1">
          <MapPin className="w-4 h-4 flex-shrink-0" />
          <span>{oferta.ubicacion}</span>
        </span>
        <span className="flex items-center space-x-1">
          <Briefcase className="w-4 h-4 flex-shrink-0" />
          <span>{oferta.categoria}</span>
        </span>
        <span className="flex items-center space-x-1">
          <Calendar className="w-4 h-4 flex-shrink-0" />
          <span>{formatDate(oferta.fecha_publicacion)}</span>
        </span>
        <span className="flex items-center space-x-1 font-medium text-gray-900">
          <Clock className="w-4 h-4 flex-shrink-0" />
          <span>{oferta.cupos} cupo{oferta.cupos !== 1 ? 's' : ''}</span>
        </span>
      </div>

      <div className="pt-4 border-t border-gray-100 flex items-center justify-between">
        <span className="text-sm font-medium text-gray-700">{oferta.sueldo_rango}</span>
        <span className="inline-flex items-center space-x-1 text-blue-600 font-medium text-sm group-hover:space-x-2 transition-all">
          <span>Ver detalles</span>
          <ChevronRight className="w-4 h-4 flex-shrink-0" />
        </span>
      </div>
    </article>
  );
}