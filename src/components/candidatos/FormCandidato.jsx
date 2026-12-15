import { useState, useEffect, useRef, useImperativeHandle, forwardRef } from 'react';
import { UserPlus, Loader2, AlertCircle, Calendar, MessageSquare, ChevronDown, User, Mail, Building2, X, RotateCcw } from 'lucide-react';
import DriveFileUpload from '../../components/DriveFileUpload';
import api from '../../api';
import { cleanRUT, formatRUT, isValidRUT } from '../../utils/rut';
import { CARGOS_DISPONIBLES, FAMILIAS_CARGO, getFamiliaForCargo } from '../../constants/cargos';

const API_BASE = import.meta.env.VITE_API_BASE || '/api';

// Email normal (cualquier formato válido)
const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

// Convert Date to datetime-local format (YYYY-MM-DDTHH:MM) in LOCAL time
function toDatetimeLocal(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

const FormCandidato = forwardRef(function FormCandidato({ onCandidatoCreated, candidateToEdit = null, onClearSelection }, ref) {
  const formRef = useRef(null);

  useImperativeHandle(ref, () => ({
    scrollIntoView: () => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }));
  const [nombre, setNombre] = useState('');
  const [rut, setRut] = useState('');
  const [email, setEmail] = useState('');
  const [cargo, setCargo] = useState('');
  const [familiaCargo, setFamiliaCargo] = useState('');
  const [comentarios, setComentarios] = useState('');
  const [fechaReunion, setFechaReunion] = useState('');
  const [cvFile, setCvFile] = useState(null);
  const [sendConfirmationEmail, setSendConfirmationEmail] = useState(true);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [isExpanded, setIsExpanded] = useState(true);

  // Poblar formulario cuando se selecciona un candidato de la tabla
  useEffect(() => {
    if (candidateToEdit) {
      setNombre(candidateToEdit.nombre || '');
      setRut(formatRUT(candidateToEdit.rut || ''));
      setEmail(candidateToEdit.correo || candidateToEdit.email || '');
      setCargo(candidateToEdit.cargo || '');
      setFamiliaCargo(candidateToEdit.familia_cargo || '');
      setComentarios(candidateToEdit.comentarios || ''); // Mantener comentarios existentes
      setFechaReunion(candidateToEdit.fecha_reunion ? toDatetimeLocal(new Date(candidateToEdit.fecha_reunion)) : '');
      setCvFile(null);
      setSendConfirmationEmail(true);
      setIsExpanded(true); // Expandir formulario al recibir datos
    }
  }, [candidateToEdit]);

  // Set default meeting date to tomorrow at 9:00 AM (initial load)
  useEffect(() => {
    if (!candidateToEdit && !fechaReunion) {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      tomorrow.setHours(9, 0, 0, 0);
      const formatted = tomorrow.toISOString().slice(0, 16);
      setFechaReunion(formatted);
    }
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    // Validaciones
    if (!nombre.trim() || !rut.trim() || !email.trim() || !cargo.trim() || !familiaCargo.trim()) {
      setError('Por favor completa todos los campos obligatorios (RUT, Nombre, Correo, Cargo, Familia de Cargo).');
      return;
    }

    if (!isValidRUT(rut)) {
      setError('RUT inválido. Verifique el número e intente nuevamente.');
      return;
    }

    if (!EMAIL_REGEX.test(email.trim())) {
      setError('Por favor ingrese un correo electrónico válido.');
      return;
    }

    setLoading(true);

    try {
      const formData = new FormData();
      formData.append('nombre', nombre.trim());
      formData.append('rut', cleanRUT(rut));
      formData.append('email', email.trim());
      formData.append('cargo', cargo.trim());
      formData.append('familia_cargo', familiaCargo.trim());
      formData.append('comentarios', comentarios.trim());
      if (fechaReunion) {
        // Convert datetime-local (naive) to ISO string with local timezone offset
        // e.g., "2026-12-14T22:16" -> "2026-12-14T22:16:00-03:00" (for Chile)
        const localDate = new Date(fechaReunion);
        const offsetMinutes = -localDate.getTimezoneOffset();
        const sign = offsetMinutes >= 0 ? '+' : '-';
        const pad = (n) => String(Math.abs(n)).padStart(2, '0');
        const offsetStr = `${sign}${pad(Math.floor(Math.abs(offsetMinutes) / 60))}:${pad(Math.abs(offsetMinutes) % 60)}`;
        const isoWithTZ = `${fechaReunion}:00${offsetStr}`;
        formData.append('fecha_reunion', isoWithTZ);
      }
      if (cvFile) {
        console.log('[DEBUG] Adding CV to FormData:', cvFile.name, cvFile.size, cvFile.type);
        formData.append('cv', cvFile);
      } else {
        console.log('[DEBUG] No cvFile attached');
      }

      let data;
      if (candidateToEdit) {
        // UPDATE existing candidate
        console.log('[DEBUG] Updating candidate:', candidateToEdit.id);
        data = await api.candidates.update(candidateToEdit.id, formData);
      } else {
        // CREATE new candidate
        data = await api.candidates.create(formData);
        console.log('[DEBUG] Candidate created:', data.id, data);
      }

      // Upload CV to Google Drive if provided
      if (cvFile) {
        try {
          console.log('[DEBUG] Uploading CV to Drive for candidate:', data.id);
          const candidateData = {
            id: data.id,
            rut: cleanRUT(rut),
            nombre: nombre.trim(),
            email: email.trim(),
            cargo: cargo.trim(),
            familia_cargo: familiaCargo.trim(),
          };
          const driveResult = await api.drive.uploadCandidateCV(candidateData, cvFile);
          console.log('[DEBUG] Drive upload result:', driveResult);
          if (!driveResult.success) {
            throw new Error(driveResult.error || 'Drive upload failed');
          }
        } catch (driveError) {
          console.error('[ERROR] Drive upload failed:', driveError);
          setError(`Candidato guardado, pero error al subir CV a Drive: ${driveError.message}`);
          // Don't return - candidate was saved
        }
      }

      // Send confirmation email if enabled
      if (sendConfirmationEmail) {
        try {
          await api.email.sendCandidateConfirmation({
            ...data,
            nombre: nombre.trim(),
            email: email.trim(),
            cargo: cargo.trim(),
            familiaCargo: familiaCargo.trim(),
            comentarios: comentarios.trim(),
            fecha_reunion: fechaReunion || null,
          });
        } catch (emailError) {
          console.warn('Candidato guardado, error al enviar email:', emailError);
        }
      }

      // Limpiar formulario
      setNombre('');
      setRut('');
      setEmail('');
      setCargo('');
      setFamiliaCargo('');
      setComentarios('');
      setFechaReunion('');
      setCvFile(null);
      setSendConfirmationEmail(true);

      // Notificar al padre para actualizar lista
      if (onCandidatoCreated) {
        onCandidatoCreated(data);
      }

      // Clear selection after successful save
      if (candidateToEdit && onClearSelection) {
        onClearSelection();
      }
    } catch (err) {
      console.error('Error al guardar candidato:', err);
      setError(err.message || 'Error al guardar el candidato');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div ref={formRef} className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
      {/* Header clickeable para expandir/colapsar */}
      <button
        type="button"
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full p-4 bg-gray-50 border-b border-gray-200 flex items-center justify-between space-x-2 hover:bg-gray-100 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-inset"
        aria-expanded={isExpanded}
        aria-controls="form-content"
      >
        <div className="flex items-center space-x-2">
          <UserPlus className="w-5 h-5 text-blue-600" />
          <span className="text-lg font-semibold text-gray-800">Registrar Nueva Entrevista</span>
          {candidateToEdit && (
            <>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                Editando: {candidateToEdit.nombre}
              </span>
              <span
                onClick={() => onClearSelection?.()}
                className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                title="Deseleccionar candidato y limpiar formulario"
                role="button"
                tabIndex={0}
                aria-label="Deseleccionar candidato"
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClearSelection?.(); } }}
              >
                <X className="w-4 h-4" />
              </span>
            </>
          )}
        </div>
        <ChevronDown
          className={`w-5 h-5 text-gray-500 transition-transform duration-200 ${
            isExpanded ? 'rotate-180' : 'rotate-0'
          }`}
          aria-hidden="true"
        />
      </button>

      {/* Contenido del formulario - colapsable */}
      <div id="form-content" role="region" className={isExpanded ? 'p-6 space-y-5' : 'hidden'}>
        <form
          onSubmit={handleSubmit}
          noValidate
          data-testid="candidato-form"
        >

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Campos principales */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-600 uppercase mb-1 flex items-center space-x-1">
                <User className="w-3.5 h-3.5 text-gray-400" />
                <span>RUT *</span>
              </label>
              <input
                type="text"
                value={rut}
                onChange={(e) => {
                  const formatted = formatRUT(e.target.value);
                  setRut(formatted);
                }}
                className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                placeholder="12345678-9"
                maxLength={12}
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-600 uppercase mb-1 flex items-center space-x-1">
                <User className="w-3.5 h-3.5 text-gray-400" />
                <span>Nombre Completo *</span>
              </label>
              <input
                type="text"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                placeholder="Ej. María González"
                required
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-gray-600 uppercase mb-1 flex items-center space-x-1">
                <Mail className="w-3.5 h-3.5 text-gray-400" />
                <span>Correo Electrónico *</span>
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                placeholder="ejemplo@correo.com"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-600 uppercase mb-1 flex items-center space-x-1">
                <Building2 className="w-3.5 h-3.5 text-gray-400" />
                <span>Cargo *</span>
              </label>
              <select
                value={cargo}
                onChange={(e) => {
                  const selectedCargo = e.target.value;
                  setCargo(selectedCargo);
                  // Auto-seleccionar familia si solo hay una opción
                  const familias = getFamiliaForCargo(selectedCargo);
                  if (familias.length === 1) {
                    setFamiliaCargo(familias[0]);
                  } else if (familias.length > 1 && !familias.includes(familiaCargo)) {
                    setFamiliaCargo(familias[0]);
                  }
                }}
                className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                required
              >
                <option value="">Seleccionar cargo...</option>
                {CARGOS_DISPONIBLES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-600 uppercase mb-1 flex items-center space-x-1">
                <Building2 className="w-3.5 h-3.5 text-gray-400" />
                <span>Familia de Cargo *</span>
              </label>
              <select
                value={familiaCargo}
                onChange={(e) => setFamiliaCargo(e.target.value)}
                className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                required
              >
                <option value="">Seleccionar familia...</option>
                {FAMILIAS_CARGO.map((f) => (
                  <option key={f} value={f}>{f}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Fecha de reunión */}
          <div>
            <label htmlFor="fecha-reunion" className="block text-xs font-semibold text-gray-600 uppercase mb-1 flex items-center space-x-1">
              <Calendar className="w-3.5 h-3.5 text-gray-400" />
              <span>Fecha y Hora de la Entrevista *</span>
            </label>
            <input
              id="fecha-reunion"
              type="datetime-local"
              value={fechaReunion}
              onChange={(e) => setFechaReunion(e.target.value)}
              className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
              required
            />
          </div>

          {/* Comentarios - Contexto: entrevista para puesto nuevo */}
          <div>
            <label htmlFor="comentarios" className="block text-xs font-semibold text-gray-600 uppercase mb-1 flex items-center space-x-1">
              <MessageSquare className="w-3.5 h-3.5 text-gray-400" />
              <span>Comentarios / Evaluación del Candidato</span>
            </label>
            <textarea
              id="comentarios"
              value={comentarios}
              onChange={(e) => setComentarios(e.target.value)}
              rows={4}
              className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 resize-none"
              placeholder="Ej: Fortalezas detectadas, áreas de mejora, experiencia relevante, aptitud para el cargo, observaciones psicolaborales..."
            />
          </div>

          {/* CV Upload */}
          <DriveFileUpload
            onUpload={async (file) => {
              setCvFile(file);
            }}
            onDelete={() => {
              setCvFile(null);
            }}
            value={cvFile}
            label="Adjuntar CV / Documentos del Candidato (.pdf, .doc, .docx)"
            uploadToDrive={false}
            disabled={loading}
          />

          {/* Email confirmation option - solo texto y checkbox, sin icono */}
          <div className="flex items-center space-x-3 p-3 bg-blue-50 rounded-lg">
            <input
              type="checkbox"
              id="send-confirmation-email"
              checked={sendConfirmationEmail}
              onChange={(e) => setSendConfirmationEmail(e.target.checked)}
              className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
            />
            <label htmlFor="send-confirmation-email" className="flex-1 cursor-pointer">
              <span className="font-medium text-gray-800">Enviar email de confirmación al candidato</span>
              <p className="text-xs text-gray-500 ml-6 mt-1">Incluye opción para añadir la entrevista a Google Calendar</p>
            </label>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full md:w-auto px-6 py-2.5 bg-blue-900 hover:bg-blue-800 text-white font-medium rounded-lg text-sm transition-colors disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center space-x-2"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Guardando Entrevista</span>
              </>
            ) : (
              'Guardar Entrevista'
            )}
          </button>
        </form>
      </div>
    </div>
  );
});

export default FormCandidato;