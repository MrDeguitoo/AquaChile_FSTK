import { useState, useEffect } from 'react';
import { Loader2, AlertCircle, X } from 'lucide-react';
import api from '../../api';
import { MODALIDADES, TIPOS_CONTRATO } from '../../constants/ofertas';

export default function FormOferta({ onOfertaSaved, ofertaToEdit = null, onClose, initialData = {} }) {
  const [titulo, setTitulo] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [requisitos, setRequisitos] = useState('');
  const [ubicacion, setUbicacion] = useState('');
  const [modalidad, setModalidad] = useState('');
  const [tipoContrato, setTipoContrato] = useState('');
  const [cupos, setCupos] = useState(1);
  const [fechaCierre, setFechaCierre] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Poblar formulario cuando se edita
  useEffect(() => {
    if (ofertaToEdit) {
      setTitulo(ofertaToEdit.titulo || '');
      setDescripcion(ofertaToEdit.descripcion || '');
      setRequisitos(ofertaToEdit.requisitos || '');
      setUbicacion(ofertaToEdit.ubicacion || '');
      setModalidad(ofertaToEdit.modalidad || '');
      setTipoContrato(ofertaToEdit.tipo_contrato || '');
      setCupos(ofertaToEdit.cupos || 1);
      setFechaCierre(ofertaToEdit.fecha_cierre ? ofertaToEdit.fecha_cierre.split('T')[0] : '');
    } else {
      // Reset with initialData or defaults
      setTitulo(initialData.titulo || '');
      setDescripcion(initialData.descripcion || '');
      setRequisitos(initialData.requisitos || '');
      setUbicacion(initialData.ubicacion || '');
      setModalidad(initialData.modalidad || '');
      setTipoContrato(initialData.tipo_contrato || '');
      setCupos(initialData.cupos || 1);
      setFechaCierre(initialData.fecha_cierre || '');
    }
  }, [ofertaToEdit, initialData]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!titulo.trim()) {
      setError('El título es obligatorio');
      return;
    }

    setLoading(true);

    try {
      const data = {
        titulo: titulo.trim(),
        descripcion: descripcion.trim() || null,
        requisitos: requisitos.trim() || null,
        ubicacion: ubicacion.trim() || null,
        modalidad: modalidad || null,
        tipo_contrato: tipoContrato.trim() || null,
        cupos: parseInt(cupos) || 1,
        fecha_cierre: fechaCierre || null,
      };

      let result;
      if (ofertaToEdit) {
        result = await api.ofertas.update(ofertaToEdit.id, data);
      } else {
        result = await api.ofertas.create(data);
      }

      if (onOfertaSaved) {
        onOfertaSaved(result);
      }

      // Reset form
      setTitulo('');
      setDescripcion('');
      setRequisitos('');
      setUbicacion('');
      setModalidad('');
      setTipoContrato('');
      setCupos(1);
      setFechaCierre('');

      if (onClose) onClose();
    } catch (err) {
      console.error('Error al guardar oferta:', err);
      setError(err.message || 'Error al guardar la oferta');
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    if (onClose) onClose();
    // Reset form
    setTitulo('');
    setDescripcion('');
    setRequisitos('');
    setUbicacion('');
    setModalidad('');
    setTipoContrato('');
    setCupos(1);
    setFechaCierre('');
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {error && (
        <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg flex items-center space-x-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="md:col-span-2">
          <label htmlFor="titulo" className="block text-xs font-semibold text-gray-600 uppercase mb-1">Título de la Oferta *</label>
          <input
            type="text"
            id="titulo"
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
            className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
            placeholder="Ej. Operador de Centro de Cultivo - Puerto Montt"
            required
            maxLength={200}
          />
        </div>

        <div className="md:col-span-2">
          <label htmlFor="descripcion" className="block text-xs font-semibold text-gray-600 uppercase mb-1">Descripción</label>
          <textarea
            id="descripcion"
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
            rows={3}
            className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 resize-none"
            placeholder="Descripción general del cargo, responsabilidades principales, equipo de trabajo..."
          />
        </div>

        <div className="md:col-span-2">
          <label htmlFor="requisitos" className="block text-xs font-semibold text-gray-600 uppercase mb-1">Requisitos</label>
          <textarea
            id="requisitos"
            value={requisitos}
            onChange={(e) => setRequisitos(e.target.value)}
            rows={3}
            className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 resize-none"
            placeholder="Experiencia, estudios, certificaciones, conocimientos técnicos, disponibilidad..."
          />
        </div>

        <div>
          <label htmlFor="ubicacion" className="block text-xs font-semibold text-gray-600 uppercase mb-1">Ubicación</label>
          <input
            type="text"
            id="ubicacion"
            value={ubicacion}
            onChange={(e) => setUbicacion(e.target.value)}
            className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
            placeholder="Ej. Puerto Montt, Santiago, Puerto Varas..."
            list="ubicaciones-list"
          />
          <datalist id="ubicaciones-list">
            {[
              'Puerto Montt', 'Puerto Varas', 'Santiago', 'Punta Arenas', 'Puerto Natales',
              'Coyhaique', 'Puerto Aysén', 'Valdivia', 'Osorno', 'Temuco', 'Concepción',
              'Ancud', 'Castro', 'Quellón', 'Chonchi', 'Dalcahue', 'Curaco de Vélez',
              'Maullín', 'Calbuco', 'Cochamó', 'Futaleufú', 'Palena', 'Chaitén',
              'Chile Chico', 'Cisnes', 'Guaitecas', 'Lago Verde', 'Río Ibáñez', 'Tortel',
              'Porvenir', 'Primavera', 'Timaukel', 'Torres del Paine', 'La Unión',
              'Río Bueno', 'Futrono', 'Lago Ranco', 'Mariquina', 'Corral', 'Lanco',
              'Panguipulli', 'Los Lagos', 'Máfil', 'Paillaco'
            ].map((u) => <option key={u} value={u} />)}
          </datalist>
        </div>

        <div>
          <label htmlFor="modalidad" className="block text-xs font-semibold text-gray-600 uppercase mb-1">Modalidad</label>
          <select
            id="modalidad"
            value={modalidad}
            onChange={(e) => setModalidad(e.target.value)}
            className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
          >
            <option value="">Seleccionar modalidad...</option>
            {MODALIDADES.map((m) => (
              <option key={m.value} value={m.value}>{m.label}</option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="tipo_contrato" className="block text-xs font-semibold text-gray-600 uppercase mb-1">Tipo de Contrato</label>
          <input
            type="text"
            id="tipo_contrato"
            value={tipoContrato}
            onChange={(e) => setTipoContrato(e.target.value)}
            className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
            placeholder="Ej. Indefinido, Plazo fijo, Práctica profesional..."
            list="tipos-contrato-list"
          />
          <datalist id="tipos-contrato-list">
            {TIPOS_CONTRATO.map((t) => <option key={t} value={t} />)}
          </datalist>
        </div>

        <div>
          <label htmlFor="cupos" className="block text-xs font-semibold text-gray-600 uppercase mb-1">Cupos *</label>
          <input
            type="number"
            id="cupos"
            value={cupos}
            onChange={(e) => setCupos(Math.max(1, parseInt(e.target.value) || 1))}
            min="1"
            max="99"
            className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
            required
          />
        </div>

        <div>
          <label htmlFor="fecha_cierre" className="block text-xs font-semibold text-gray-600 uppercase mb-1">Fecha de Cierre (opcional)</label>
          <input
            type="date"
            id="fecha_cierre"
            value={fechaCierre}
            onChange={(e) => setFechaCierre(e.target.value)}
            className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
            min={new Date().toISOString().split('T')[0]}
          />
        </div>
      </div>

      <div className="flex justify-end space-x-3 pt-4 border-t border-gray-100">
        <button
          type="button"
          onClick={handleClose}
          disabled={loading}
          className="px-4 py-2 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg font-medium transition-colors disabled:opacity-50"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={loading}
          className="px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white font-medium rounded-lg transition-colors disabled:opacity-60 disabled:cursor-not-allowed flex items-center space-x-2"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Guardando...</span>
            </>
          ) : (
            <span>{ofertaToEdit ? 'Actualizar Oferta' : 'Crear Oferta'}</span>
          )}
        </button>
      </div>
    </form>
  );
}