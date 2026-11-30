import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Loader2, AlertCircle, CheckCircle, FileText, X, ArrowLeft, Paperclip, Eye, Clock, ChevronDown } from 'lucide-react';
import { api } from '../api';

const EXTENSIONES_CV = ['pdf', 'doc', 'docx'];
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

const formatDate = (dateStr) => {
  if (!dateStr) return 'No especificada';
  return new Date(dateStr).toLocaleDateString('es-CL', {
    day: '2-digit', month: 'long', year: 'numeric'
  });
};

const MODALIDAD_LABELS = {
  presencial: { label: 'Presencial', icon: '🏢' },
  hibrida: { label: 'Híbrida', icon: '🏢🏠' },
  remota: { label: 'Remota', icon: '🏠' }
};

export default function PostulacionPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [oferta, setOferta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [cvFile, setCvFile] = useState(null);
  const [fileInputKey, setFileInputKey] = useState(0);

  // Form state
  const [formData, setFormData] = useState({
    rut: '',
    nombre: '',
    email: '',
    telefono: '',
    linkedin: '',
    portfolio: '',
    carta_presentacion: ''
  });

  // Validaciones
  const RUT_REGEX = /^\d{1,2}\.?\d{3}\.?\d{3}[-][0-9kK]{1}$/;
  const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const PHONE_REGEX = /^(\+56\s?)?(9\s?)?\d{4}\s?\d{4}$/;

  const fetchOferta = useCallback(async () => {
    try {
      const data = await api.getOferta(id);
      setOferta(data);
    } catch (err) {
      console.error('Error cargando oferta:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchOferta();
  }, [fetchOferta]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleCvChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      // Validar tipo
      const ext = file.name.split('.').pop().toLowerCase();
      if (!EXTENSIONES_CV.includes(ext)) {
        setError('Formato no permitido. Solo .pdf, .doc, .docx');
        e.target.value = '';
        return;
      }
      // Validar tamaño
      if (file.size > MAX_FILE_SIZE) {
        setError('Archivo demasiado grande. Máximo 5 MB');
        e.target.value = '';
        return;
      }
      setCvFile(file);
      setError('');
    } else {
      setCvFile(null);
    }
  };

  const removeCv = () => {
    setCvFile(null);
    setFileInputKey(k => k + 1);
  };

  const validateForm = () => {
    if (!formData.rut.trim() || !formData.nombre.trim() || !formData.email.trim() || !formData.telefono.trim()) {
      setError('Por favor completa todos los campos obligatorios (*)');
      return false;
    }
    if (!RUT_REGEX.test(formData.rut.trim())) {
      setError('Formato de RUT inválido. Use: 12.345.678-9');
      return false;
    }
    if (!EMAIL_REGEX.test(formData.email.trim())) {
      setError('Formato de email inválido');
      return false;
    }
    if (!PHONE_REGEX.test(formData.telefono.trim())) {
      setError('Formato de teléfono inválido. Use: +56 9 1234 5678');
      return false;
    }
    if (formData.linkedin && !formData.linkedin.startsWith('https://')) {
      setError('LinkedIn debe ser una URL válida (https://...)');
      return false;
    }
    if (formData.portfolio && !formData.portfolio.startsWith('https://')) {
      setError('Portfolio debe ser una URL válida (https://...)');
      return false;
    }
    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!validateForm()) return;

    setSubmitting(true);
    try {
      const formDataToSend = new FormData();
      formDataToSend.append('oferta_id', id);
      formDataToSend.append('rut', formData.rut.trim());
      formDataToSend.append('nombre', formData.nombre.trim());
      formDataToSend.append('email', formData.email.trim());
      formDataToSend.append('telefono', formData.telefono.trim());
      if (formData.linkedin) formDataToSend.append('linkedin', formData.linkedin);
      if (formData.portfolio) formDataToSend.append('portfolio', formData.portfolio);
      if (formData.carta_presentacion) formDataToSend.append('carta_presentacion', formData.carta_presentacion);
      if (cvFile) formDataToSend.append('cv', cvFile);

      await api.createPostulacion(formDataToSend);
      setSuccess(true);
    } catch (err) {
      console.error('Error postulación:', err);
      if (err.message.includes('Ya se ha postulado')) {
        setError('Ya te has postulado a esta oferta con este RUT');
      } else {
        setError(err.message || 'Error al enviar la postulación. Intenta nuevamente.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-8 text-center max-w-md w-full">
          <Loader2 className="w-10 h-10 text-blue-600 animate-spin mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-800">Cargando oferta...</h3>
          <p className="text-gray-500 text-sm mt-1">Obteniendo detalles de la posición</p>
        </div>
      </div>
    );
  }

  if (error && !oferta) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-8 text-center max-w-md w-full">
          <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-800 mb-2">Oferta no encontrada</h3>
          <p className="text-gray-500 text-sm mb-6">{error}</p>
          <button
            onClick={() => navigate('/ofertas')}
            className="inline-flex items-center space-x-2 bg-blue-900 hover:bg-blue-800 text-white px-6 py-3 rounded-lg font-medium transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Volver a ofertas</span>
          </button>
        </div>
      </div>
    );
  }

  if (success) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-8 text-center max-w-md w-full">
          <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <CheckCircle className="w-8 h-8 text-emerald-600" />
          </div>
          <h3 className="text-xl font-semibold text-gray-800 mb-2">¡Postulación enviada!</h3>
          <p className="text-gray-500 text-sm mb-6">
            Hemos recibido tu postulación para <strong>{oferta?.cargo}</strong>.
            Nuestro equipo de reclutamiento la revisará y te contactará si tu perfil
            coincide con los requisitos.
          </p>
          <div className="space-y-3">
            <button
              onClick={() => navigate('/ofertas')}
              className="w-full inline-flex items-center justify-center space-x-2 bg-blue-900 hover:bg-blue-800 text-white px-6 py-3 rounded-lg font-medium transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Ver más ofertas</span>
            </button>
            <button
              onClick={() => {
                setSuccess(false);
                setFormData({ rut: '', nombre: '', email: '', telefono: '', linkedin: '', portfolio: '', carta_presentacion: '' });
                setCvFile(null);
                setFileInputKey(k => k + 1);
              }}
              className="w-full inline-flex items-center justify-center space-x-2 bg-gray-100 hover:bg-gray-200 text-gray-700 px-6 py-3 rounded-lg font-medium transition-colors"
            >
              <span>Postular a otra oferta</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const modalidad = MODALIDAD_LABELS[oferta?.modalidad] || { label: oferta?.modalidad, icon: '' };

  return (
    <div className="min-h-screen bg-gray-50 py-8 px-4">
      <div className="max-w-3xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <button
            onClick={() => navigate('/ofertas')}
            className="inline-flex items-center space-x-2 text-gray-500 hover:text-gray-700 text-sm font-medium mb-4 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Volver a ofertas</span>
          </button>
        </div>

        {/* Oferta Summary */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6">
          <div className="flex items-start justify-between mb-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900 mb-1">{oferta?.cargo}</h1>
              <p className="text-gray-600">{oferta?.categoria} · {oferta?.ubicacion}</p>
            </div>
            <span className={`inline-flex items-center space-x-1 px-3 py-1 rounded-full text-sm font-medium ${
              oferta?.modalidad === 'remota' ? 'bg-green-100 text-green-700' :
              oferta?.modalidad === 'hibrida' ? 'bg-purple-100 text-purple-700' :
              'bg-blue-100 text-blue-700'
            }`}>
              <span>{modalidad.icon}</span>
              <span>{modalidad.label}</span>
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
            <div className="flex items-center space-x-2 text-gray-600">
              <Clock className="w-4 h-4 flex-shrink-0 text-gray-400" />
              <span>Publicada: {formatDate(oferta?.fecha_publicacion)}</span>
            </div>
            <div className="flex items-center space-x-2 text-gray-600">
              <FileText className="w-4 h-4 flex-shrink-0 text-gray-400" />
              <span>{oferta?.cupos} cupo{oferta?.cupos !== 1 ? 's' : ''} disponible{oferta?.cupos !== 1 ? 's' : ''}</span>
            </div>
            <div className="flex items-center space-x-2 font-medium text-gray-900">
              <span className="text-green-600">{oferta?.sueldo_rango}</span>
            </div>
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-6" noValidate>
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold text-gray-800">Formulario de Postulación</h2>
            <span className="text-sm text-gray-500">Los campos con * son obligatorios</span>
          </div>

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Datos Personales */}
          <fieldset className="space-y-4">
            <legend className="text-sm font-semibold text-gray-700 uppercase tracking-wider">Datos Personales *</legend>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="rut" className="block text-xs font-semibold text-gray-600 uppercase mb-1">RUT *</label>
                <input
                  id="rut"
                  name="rut"
                  type="text"
                  value={formData.rut}
                  onChange={handleChange}
                  className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                  placeholder="12.345.678-9"
                  maxLength={12}
                  required
                />
              </div>

              <div>
                <label htmlFor="nombre" className="block text-xs font-semibold text-gray-600 uppercase mb-1">Nombre Completo *</label>
                <input
                  id="nombre"
                  name="nombre"
                  type="text"
                  value={formData.nombre}
                  onChange={handleChange}
                  className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                  placeholder="Ej. María González"
                  required
                />
              </div>

              <div>
                <label htmlFor="email" className="block text-xs font-semibold text-gray-600 uppercase mb-1">Email *</label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  value={formData.email}
                  onChange={handleChange}
                  className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                  placeholder="maria.gonzalez@email.com"
                  required
                />
              </div>

              <div>
                <label htmlFor="telefono" className="block text-xs font-semibold text-gray-600 uppercase mb-1">Teléfono *</label>
                <input
                  id="telefono"
                  name="telefono"
                  type="tel"
                  value={formData.telefono}
                  onChange={handleChange}
                  className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                  placeholder="+56 9 1234 5678"
                  required
                />
              </div>
            </div>
          </fieldset>

          {/* Perfiles Profesionales (Opcional) */}
          <fieldset className="space-y-4">
            <legend className="text-sm font-semibold text-gray-700 uppercase tracking-wider">Perfiles Profesionales (Opcional)</legend>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="linkedin" className="block text-xs font-semibold text-gray-600 uppercase mb-1">LinkedIn</label>
                <input
                  id="linkedin"
                  name="linkedin"
                  type="url"
                  value={formData.linkedin}
                  onChange={handleChange}
                  className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                  placeholder="https://linkedin.com/in/tu-perfil"
                />
              </div>

              <div>
                <label htmlFor="portfolio" className="block text-xs font-semibold text-gray-600 uppercase mb-1">Portfolio / Web</label>
                <input
                  id="portfolio"
                  name="portfolio"
                  type="url"
                  value={formData.portfolio}
                  onChange={handleChange}
                  className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                  placeholder="https://tu-portfolio.cl"
                />
              </div>
            </div>
          </fieldset>

          {/* Carta de Presentación */}
          <fieldset className="space-y-4">
            <legend className="text-sm font-semibold text-gray-700 uppercase tracking-wider">Carta de Presentación (Opcional)</legend>
            <textarea
              name="carta_presentacion"
              value={formData.carta_presentacion}
              onChange={handleChange}
              rows={4}
              className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
              placeholder="Cuéntanos por qué te interesa esta posición y qué valor puedes aportar a AquaChile..."
            />
          </fieldset>

          {/* CV Upload */}
          <fieldset className="space-y-4">
            <legend className="text-sm font-semibold text-gray-700 uppercase tracking-wider">Curriculum Vitae *</legend>
            <div className="flex items-center space-x-3">
              <input
                id="cv-file"
                data-testid="cv-file-input"
                key={fileInputKey}
                type="file"
                accept=".pdf,.doc,.docx"
                onChange={handleCvChange}
                className="text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 flex-1"
                required
              />
              {cvFile && (
                <div className="flex items-center space-x-2 bg-green-50 border border-green-200 rounded-lg p-2">
                  <FileText className="w-5 h-5 text-green-600" />
                  <span className="text-sm text-green-700 font-medium truncate flex-1">{cvFile.name}</span>
                  <span className="text-xs text-green-500">{(cvFile.size / 1024).toFixed(1)} KB</span>
                  <button
                    type="button"
                    onClick={removeCv}
                    className="p-1 text-green-500 hover:text-green-700 hover:bg-green-100 rounded"
                    aria-label="Eliminar CV"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
            <p className="text-xs text-gray-500">
              Formatos permitidos: PDF, DOC, DOCX · Tamaño máximo: 5 MB
              <br />
              El CV se almacenará de forma segura en nuestra nube privada, accesible solo al equipo de reclutamiento.
            </p>
          </fieldset>

          {/* Submit */}
          <div className="pt-4 border-t border-gray-100">
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 bg-blue-900 hover:bg-blue-800 text-white font-semibold rounded-lg text-base transition-colors disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center space-x-2"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Enviando postulación...</span>
                </>
              ) : (
                <>
                  <Paperclip className="w-5 h-5" />
                  <span>Enviar Postulación</span>
                </>
              )}
            </button>
            <p className="text-center text-xs text-gray-500 mt-3">
              Al enviar, aceptas que tus datos sean tratados según nuestra política de privacidad.
              Solo el equipo de reclutamiento de AquaChile tendrá acceso a tu información.
            </p>
          </div>
        </form>

        {/* Oferta Details Expandable */}
        <details className="mt-6 bg-white rounded-xl shadow-sm border border-gray-200">
          <summary className="p-4 cursor-pointer font-medium text-gray-700 flex items-center justify-between">
            <span>Ver detalles completos de la oferta</span>
            <ChevronDown className="w-5 h-5 text-gray-400" />
          </summary>
          <div className="px-4 pb-4 border-t border-gray-100 space-y-4 text-sm text-gray-600">
            <div>
              <h4 className="font-semibold text-gray-900 mb-1">Descripción</h4>
              <p className="whitespace-pre-line">{oferta?.descripcion}</p>
            </div>
            <div>
              <h4 className="font-semibold text-gray-900 mb-1">Funciones Principales</h4>
              <p className="whitespace-pre-line">{oferta?.funciones}</p>
            </div>
            <div>
              <h4 className="font-semibold text-gray-900 mb-1">Requisitos</h4>
              <p className="whitespace-pre-line">{oferta?.requisitos}</p>
            </div>
            <div>
              <h4 className="font-semibold text-gray-900 mb-1">Beneficios</h4>
              <p className="whitespace-pre-line">{oferta?.beneficios}</p>
            </div>
          </div>
        </details>
      </div>
    </div>
  );
}