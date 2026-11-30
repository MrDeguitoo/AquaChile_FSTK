import { useState, useCallback, useEffect } from 'react';
import { AlertTriangle, Check, Copy, Loader2, X, Info, ChevronDown } from 'lucide-react';

const API_BASE = import.meta.env.VITE_API_BASE || '/api';

/**
 * Obtiene el header de Authorization si hay token en la sesión
 */
function getAuthHeader() {
  try {
    const session = localStorage.getItem('aquachile_session');
    if (session) {
      const user = JSON.parse(session);
      if (user?.token) {
        return { Authorization: `Bearer ${user.token}` };
      }
    }
  } catch {
    // Ignorar errores de parseo
  }
  return {};
}

export default function PreguntasIA({ solicitudId, onClose }) {
  const [preguntas, setPreguntas] = useState([]);
  const [criterios, setCriterios] = useState([]);
  const [advertencia, setAdvertencia] = useState('');
  const [modelo, setModelo] = useState('');
  const [loading, setLoading] = useState(true); // Iniciar en true para mostrar loading al montar
  const [error, setError] = useState(null);
  const [seleccionadas, setSeleccionadas] = useState(new Set());

  const cargarPreguntas = useCallback(async () => {
    if (!solicitudId) return;

    setLoading(true);
    setError(null);
    setPreguntas([]);
    setSeleccionadas(new Set());
    if (!solicitudId) return;

    setLoading(true);
    setError(null);
    setPreguntas([]);
    setSeleccionadas(new Set());

    try {
      const headers = {
        'Content-Type': 'application/json',
        ...getAuthHeader(),
      };

      const res = await fetch(`${API_BASE}/ia/preguntas-entrevista`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ solicitud_id: solicitudId }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || `Error HTTP ${res.status}`);
      }

      if (!data.preguntas || !Array.isArray(data.preguntas)) {
        throw new Error('Respuesta del servidor inválida');
      }

      setPreguntas(data.preguntas);
      setCriterios(data.criterios || []);
      setAdvertencia(data.advertencia || '');
      setModelo(data.modelo || '');
    } catch (err) {
      console.error('Error al cargar preguntas IA:', err);
      setError(err.message || 'Error desconocido al generar preguntas');
    } finally {
      setLoading(false);
    }
  }, [solicitudId]);

  // Cargar preguntas al montar y cuando cambia solicitudId
  useEffect(() => {
    cargarPreguntas();
  }, [cargarPreguntas]);

  const toggleSeleccion = (index) => {
    setSeleccionadas(prev => {
      const next = new Set(prev);
      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
      }
      return next;
    });
  };

  const copiarSeleccionadas = async () => {
    const seleccionadasArray = Array.from(seleccionadas).sort((a, b) => a - b);
    if (seleccionadasArray.length === 0) return;

    const texto = seleccionadasArray
      .map(i => `${i + 1}. [${preguntas[i].categoria}] ${preguntas[i].pregunta}`)
      .join('\n\n');

    try {
      await navigator.clipboard.writeText(texto);
      alert('Preguntas copiadas al portapapeles');
    } catch (err) {
      console.error('Error al copiar:', err);
      // Fallback: mostrar en prompt
      prompt('Copia manualmente:', texto);
    }
  };

  if (!solicitudId) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="preguntas-ia-title"
    >
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-3xl max-h-[90vh] overflow-hidden flex flex-col animate-in fade-in zoom-in-95">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-100">
          <h2 id="preguntas-ia-title" className="text-xl font-semibold text-gray-800 flex items-center space-x-2">
            <Info className="w-5 h-5 text-emerald-600" />
            <span>Preguntas sugeridas por IA</span>
          </h2>
          <button
            onClick={onClose}
            disabled={loading}
            className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors disabled:opacity-50"
            aria-label="Cerrar panel"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Contenido */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Estado de carga */}
          {loading && (
            <div className="flex flex-col items-center justify-center py-12 space-y-3">
              <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
              <p className="text-gray-600">Generando preguntas con IA...</p>
              <p className="text-xs text-gray-400">Esto puede tardar unos segundos</p>
            </div>
          )}

          {/* Error */}
          {error && !loading && (
            <div
              role="alert"
              className="p-4 bg-red-50 border border-red-200 rounded-xl flex items-start space-x-3"
            >
              <AlertTriangle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-red-800">Error al generar preguntas</p>
                <p className="text-red-600 text-sm mt-1">{error}</p>
                <button
                  onClick={cargarPreguntas}
                  className="mt-3 text-sm text-red-600 hover:text-red-700 underline"
                >
                  Reintentar
                </button>
              </div>
            </div>
          )}

          {/* Resultados */}
          {!loading && !error && preguntas.length > 0 && (
            <>
              {/* Advertencia */}
              <div
                role="note"
                className="p-4 bg-amber-50 border border-amber-200 rounded-xl flex items-start space-x-3"
              >
                <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-medium text-amber-800">Advertencia importante</p>
                  <p className="text-amber-700 text-sm mt-1">{advertencia}</p>
                </div>
              </div>

              {/* Criterios */}
              <details className="border border-gray-200 rounded-xl overflow-hidden">
                <summary className="p-3 bg-gray-50 cursor-pointer flex items-center justify-between font-medium text-gray-700">
                  <span>Criterios de generación ({criterios.length})</span>
                  <ChevronDown className="w-5 h-5 text-gray-500" />
                </summary>
                <div className="p-3 space-y-2">
                  {criterios.map((c, i) => (
                    <p key={i} className="text-sm text-gray-600 flex items-center space-x-2">
                      <Check className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                      <span>{c}</span>
                    </p>
                  ))}
                  <p className="text-xs text-gray-500 mt-2">
                    Modelo: <code className="bg-gray-100 px-1.5 py-0.5 rounded text-emerald-700">{modelo}</code>
                  </p>
                </div>
              </details>

              {/* Lista de preguntas con checkboxes */}
              <div className="space-y-3">
                <h3 className="font-semibold text-gray-800 flex items-center space-x-2">
                  <span>Preguntas sugeridas ({preguntas.length})</span>
                  <span className="text-xs bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full">
                    {seleccionadas.size} seleccionadas
                  </span>
                </h3>
                {preguntas.map((p, i) => (
                  <label
                    key={i}
                    className={`flex items-start space-x-3 p-3 rounded-xl border transition-colors cursor-pointer ${
                      seleccionadas.has(i)
                        ? 'bg-emerald-50 border-emerald-200'
                        : 'bg-gray-50 border-gray-200 hover:bg-gray-100'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={seleccionadas.has(i)}
                      onChange={() => toggleSeleccion(i)}
                      className="mt-1 w-4 h-4 text-emerald-600 border-gray-300 rounded focus:ring-2 focus:ring-emerald-500"
                      aria-label={`Seleccionar pregunta ${i + 1}`}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center space-x-2 mb-1">
                        <span className="inline-block px-2 py-0.5 text-xs font-medium rounded-full bg-emerald-100 text-emerald-700">
                          {p.categoria}
                        </span>
                        <span className="text-xs text-gray-400">#{i + 1}</span>
                      </div>
                      <p className="text-gray-800 text-sm">{p.pregunta}</p>
                      {p.objetivo && (
                        <p className="text-xs text-gray-500 mt-1">Objetivo: {p.objetivo}</p>
                      )}
                    </div>
                  </label>
                ))}
              </div>

              {/* Botón copiar */}
              <div className="pt-2 border-t border-gray-100">
                <button
                  onClick={copiarSeleccionadas}
                  disabled={seleccionadas.size === 0 || loading}
                  className="w-full px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-medium rounded-lg text-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center space-x-2"
                >
                  <Copy className="w-4 h-4" />
                  <span>Copiar {seleccionadas.size} pregunta{seleccionadas.size !== 1 ? 's' : ''} seleccionada{seleccionadas.size !== 1 ? 's' : ''}</span>
                </button>
                <p className="text-xs text-gray-500 text-center mt-2">
                  Las preguntas copiadas solo incluyen las que has marcado. Revísalas antes de usarlas.
                </p>
              </div>
            </>
          )}

          {/* Sin resultados */}
          {!loading && !error && preguntas.length === 0 && (
            <div className="text-center py-8 text-gray-500">
              <Info className="w-12 h-12 mx-auto text-gray-300 mb-3" />
              <p>No hay preguntas disponibles para esta solicitud.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}