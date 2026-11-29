import { useState, useEffect } from 'react';
import { Save, Loader2, AlertCircle, X } from 'lucide-react';
import { api } from '../../api';

const MODALIDADES = [
  { value: 'presencial', label: 'Presencial' },
  { value: 'hibrida', label: 'Híbrida' },
  { value: 'remota', label: 'Remota' }
];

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

const UBICACIONES_CHILE = [
  'Arica', 'Iquique', 'Antofagasta', 'Calama', 'Copiapó', 'La Serena', 'Coquimbo',
  'Valparaíso', 'Viña del Mar', 'San Antonio', 'Rancagua', 'Talca', 'Curicó',
  'Chillán', 'Concepción', 'Los Ángeles', 'Temuco', 'Valdivia', 'Osorno',
  'Puerto Montt', 'Puerto Varas', 'Castro', 'Coyhaique', 'Punta Arenas',
  'Santiago', 'Puente Alto', 'Maipú', 'La Florida', 'Las Condes', 'Providencia',
  'Ñuñoa', 'San Bernardo', 'Peñaflor', 'Buin', 'Paine', 'Melipilla',
  'Quellón', 'Ancud', 'Chonchi', 'Quinchao'
];

export default function FormOferta({ onOfertaCreated, onOfertaUpdated, ofertaToEdit, onCancelEdit }) {
  const [formData, setFormData] = useState({
    cargo: '',
    categoria: '',
    ubicacion: '',
    modalidad: 'presencial',
    fecha_publicacion: '',
    cupos: 1,
    descripcion: '',
    funciones: '',
    requisitos: '',
    beneficios: '',
    sueldo_rango: '',
    publicada: false
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  // Cargar datos al editar
  useEffect(() => {
    if (ofertaToEdit) {
      setIsEditing(true);
      setFormData({
        cargo: ofertaToEdit.cargo || '',
        categoria: ofertaToEdit.categoria || '',
        ubicacion: ofertaToEdit.ubicacion || '',
        modalidad: ofertaToEdit.modalidad || 'presencial',
        fecha_publicacion: ofertaToEdit.fecha_publicacion ? ofertaToEdit.fecha_publicacion.split('T')[0] : '',
        cupos: ofertaToEdit.cupos || 1,
        descripcion: ofertaToEdit.descripcion || '',
        funciones: ofertaToEdit.funciones || '',
        requisitos: ofertaToEdit.requisitos || '',
        beneficios: ofertaToEdit.beneficios || '',
        sueldo_rango: ofertaToEdit.sueldo_rango || '',
        publicada: ofertaToEdit.publicada || false
      });
    } else {
      setIsEditing(false);
      setFormData({
        cargo: '', categoria: '', ubicacion: '', modalidad: 'presencial',
        fecha_publicacion: '', cupos: 1, descripcion: '', funciones: '',
        requisitos: '', beneficios: '', sueldo_rango: '', publicada: false
      });
    }
  }, [ofertaToEdit]);

  const handleChange = (e) => {
    const { name, value, type } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? e.target.checked : value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    // Validaciones
    const required = ['cargo', 'categoria', 'ubicacion', 'modalidad', 'cupos',
      'descripcion', 'funciones', 'requisitos', 'beneficios', 'sueldo_rango'];
    for (const field of required) {
      if (!formData[field] && formData[field] !== 0) {
        setError(`El campo ${field} es obligatorio`);
        return;
      }
    }

    setLoading(true);
    try {
      let result;
      if (isEditing && ofertaToEdit) {
        result = await api.updateOferta(ofertaToEdit.id, formData);
        if (onOfertaUpdated) onOfertaUpdated(result);
      } else {
        result = await api.createOferta(formData);
        if (onOfertaCreated) onOfertaCreated(result);
      }

      // Reset form
      setFormData({
        cargo: '', categoria: '', ubicacion: '', modalidad: 'presencial',
        fecha_publicacion: '', cupos: 1, descripcion: '', funciones: '',
        requisitos: '', beneficios: '', sueldo_rango: '', publicada: false
      });
      if (onCancelEdit) onCancelEdit();
    } catch (err) {
      setError(err.message || 'Error al guardar la oferta');
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    if (onCancelEdit) onCancelEdit();
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 space-y-5">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-gray-800">
          {isEditing ? '✏️ Editar Oferta Laboral' : '➕ Crear Nueva Oferta Laboral'}
        </h3>
        {isEditing && (
          <button
            type="button"
            onClick={handleCancel}
            className="text-gray-500 hover:text-gray-700 p-1"
            aria-label="Cancelar edición"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg flex items-center space-x-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Sección 1: Información Básica */}
      <fieldset className="space-y-4">
        <legend className="text-sm font-semibold text-gray-700 uppercase tracking-wider">Información Básica</legend>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">Cargo *</label>
            <input
              name="cargo"
              value={formData.cargo}
              onChange={handleChange}
              className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
              placeholder="Ej. Operador de Planta"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">Categoría / Familia *</label>
            <select
              name="categoria"
              value={formData.categoria}
              onChange={handleChange}
              className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
              required
            >
              <option value="">Seleccionar...</option>
              {CATEGORIAS.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">Ubicación *</label>
            <select
              name="ubicacion"
              value={formData.ubicacion}
              onChange={handleChange}
              className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
              required
            >
              <option value="">Seleccionar...</option>
              {UBICACIONES_CHILE.map(u => <option key={u} value={u}>{u}</option>)}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">Modalidad *</label>
            <select
              name="modalidad"
              value={formData.modalidad}
              onChange={handleChange}
              className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
              required
            >
              {MODALIDADES.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">Fecha Publicación</label>
            <input
              name="fecha_publicacion"
              type="date"
              value={formData.fecha_publicacion}
              onChange={handleChange}
              className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">Cupos *</label>
            <input
              name="cupos"
              type="number"
              min="1"
              max="99"
              value={formData.cupos}
              onChange={handleChange}
              className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
              required
            />
          </div>
        </div>
      </fieldset>

      {/* Sección 2: Detalles de la Oferta */}
      <fieldset className="space-y-4">
        <legend className="text-sm font-semibold text-gray-700 uppercase tracking-wider">Detalles de la Oferta</legend>

        <div>
          <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">Descripción *</label>
          <textarea
            name="descripcion"
            value={formData.descripcion}
            onChange={handleChange}
            rows={3}
            className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
            placeholder="Descripción general del cargo y la posición..."
            required
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">Funciones Principales *</label>
            <textarea
              name="funciones"
              value={formData.funciones}
              onChange={handleChange}
              rows={3}
              className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
              placeholder="Ej. Operar equipos; Monitorear parámetros; Reportar incidencias"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">Requisitos *</label>
            <textarea
              name="requisitos"
              value={formData.requisitos}
              onChange={handleChange}
              rows={3}
              className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
              placeholder="Ej. Enseñanza media completa; Experiencia 1 año; Disponibilidad turnos"
              required
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">Beneficios *</label>
            <textarea
              name="beneficios"
              value={formData.beneficios}
              onChange={handleChange}
              rows={3}
              className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
              placeholder="Ej. Alimentación; Transporte; Seguro complementario; Bonos"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">Sueldo / Rango Salarial *</label>
            <input
              name="sueldo_rango"
              value={formData.sueldo_rango}
              onChange={handleChange}
              className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
              placeholder="Ej. $800.000 - $1.000.000"
              required
            />
          </div>
        </div>
      </fieldset>

      {/* Sección 3: Estado */}
      <fieldset className="space-y-4">
        <legend className="text-sm font-semibold text-gray-700 uppercase tracking-wider">Estado</legend>
        <div className="flex items-center space-x-3">
          <input
            name="publicada"
            type="checkbox"
            id="publicada"
            checked={formData.publicada}
            onChange={handleChange}
            className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
          />
          <label htmlFor="publicada" className="text-sm font-medium text-gray-700 cursor-pointer">
            Publicada (visible en portal público)
          </label>
        </div>
      </fieldset>

      <div className="flex justify-end space-x-3 pt-4 border-t border-gray-100">
        <button
          type="button"
          onClick={handleCancel}
          className="px-6 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium rounded-lg text-sm transition-colors"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={loading}
          className="px-6 py-2.5 bg-blue-900 hover:bg-blue-800 text-white font-medium rounded-lg text-sm transition-colors disabled:opacity-60 flex items-center space-x-2"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Guardando...</span>
            </>
          ) : (
            <>
              <Save className="w-4 h-4" />
              <span>{isEditing ? 'Actualizar Oferta' : 'Crear Oferta'}</span>
            </>
          )}
        </button>
      </div>
    </form>
  );
}