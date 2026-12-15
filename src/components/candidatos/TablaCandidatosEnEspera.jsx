import { useState, useEffect } from 'react';
import { Calendar, XCircle, Eye, Trash2, CheckCircle2, Loader2, AlertCircle } from 'lucide-react';
import CancelModal from './CancelModal';
import api from '../../api';

export default function TablaCandidatosEnEspera({
  candidatos,
  selectedCandidateId,
  onSelectCandidate,
  onCancelCandidate,
  onDeleteCandidate,
  user,
}) {
  const [cancelCandidate, setCancelCandidate] = useState(null);
  const [completingInterview, setCompletingInterview] = useState(null); // candidate id being completed
  const [now, setNow] = useState(new Date());

  // Update current time every 10 seconds for real-time 1-minute buffer check
  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 10000);
    return () => clearInterval(interval);
  }, []);

  const handleCancelClick = (cand) => {
    setCancelCandidate(cand);
  };

  const handleCancelConfirm = async (reason) => {
    if (cancelCandidate && onCancelCandidate) {
      await onCancelCandidate(cancelCandidate.id, reason);
    }
    setCancelCandidate(null);
  };

  // Parse date robustly handling both timezone-aware and naive timestamps
  const parseFechaReunion = (fechaStr) => {
    if (!fechaStr) return null;
    const date = new Date(fechaStr);
    // If the string has no timezone indicator (no Z, no +HH:MM, no -HH:MM),
    // it's a naive timestamp - assume it's in LOCAL time (user's timezone)
    const hasTimezone = /Z$|[+-]\d{2}:?\d{2}$/.test(fechaStr);
    if (!hasTimezone) {
      // Already parsed as local time by new Date(), which is what we want
      return date;
    }
    // Has timezone - new Date() correctly parses as UTC and converts to local
    return date;
  };

  // Check if interview can be completed (fecha_reunion + 1 minute has passed)
  const canCompleteInterview = (cand) => {
    if (!cand.fecha_reunion) return false;
    const fechaReunion = parseFechaReunion(cand.fecha_reunion);
    const bufferMs = 60 * 1000; // 1 minute buffer
    return now >= new Date(fechaReunion.getTime() + bufferMs);
  };

  const handleCompleteInterview = async (cand) => {
    if (!canCompleteInterview(cand)) return;

    setCompletingInterview(cand.id);
    try {
      await api.candidates.completeInterview(cand.id);
      // Trigger a refresh by calling fetchCandidatos in parent
      window.dispatchEvent(new CustomEvent('candidatos-refresh'));
    } catch (err) {
      console.error('Error completando entrevista:', err);
      alert(`Error al completar entrevista: ${err.message}`);
    } finally {
      setCompletingInterview(null);
    }
  };

  const handleCancelComplete = async (reason) => {
    if (cancelCandidate && onCancelCandidate) {
      await onCancelCandidate(cancelCandidate.id, reason);
    }
    setCancelCandidate(null);
  };

  // Candidatos en espera: los que NO tienen fecha de entrevista (pendientes de agendar)
  // O los que tienen una fecha futura (ya agendados pero pendientes de realizar)
  // O los que YA PASARON la fecha pero NO están entrevistados (necesitan completar)
  const candidatosEnEspera = candidatos.filter(c => {
    if (!c.fecha_reunion) return true; // Sin fecha = en espera de ser agendado
    const fechaReunion = parseFechaReunion(c.fecha_reunion);
    const isFuture = fechaReunion >= now;
    const isPastButPending = fechaReunion < now && c.estado !== 'entrevistado';
    return isFuture || isPastButPending;
  });

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
      <div className="p-4 border-b border-gray-100 flex justify-between items-center">
        <h3 className="font-semibold text-gray-800 flex items-center space-x-2">
          <Calendar className="w-5 h-5 text-blue-600" />
          <span>Candidatos en Espera ({candidatosEnEspera.length})</span>
        </h3>
        <span className="text-xs bg-blue-50 text-blue-700 px-2.5 py-1 rounded-full font-medium">
          Pendientes de entrevista
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="bg-gray-50 text-gray-500 uppercase text-xs tracking-wider border-b">
              <th className="p-3.5">Nombre</th>
              <th className="p-3.5">Correo</th>
              <th className="p-3.5">Cargo</th>
              <th className="p-3.5">Familia</th>
              <th className="p-3.5 text-center">CV</th>
              <th className="p-3.5">Fecha Entrevista</th>
              <th className="p-3.5 text-center">Estado</th>
              <th className="p-3.5 text-center">Comentarios</th>
              <th className="p-3.5 text-center">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {candidatosEnEspera.length === 0 && (
              <tr>
                <td colSpan={9} className="p-6 text-center text-gray-400">
                  No hay candidatos en espera de entrevista.
                </td>
              </tr>
            )}
            {candidatosEnEspera.map((cand, index) => {
              const isSelected = selectedCandidateId === cand.id;
              const isEvenRow = index % 2 === 0;
              const hasComments = cand.comentarios && cand.comentarios.trim().length > 0;
              return (
                <tr
                  key={cand.id}
                  className={`transition-colors ${
                    isSelected
                      ? 'bg-blue-50/80 font-medium'
                      : isEvenRow
                        ? 'bg-gray-50 hover:bg-gray-100'
                        : 'hover:bg-gray-50'
                  }`}
                >
                  <td className="p-3.5 text-gray-900">{cand.nombre}</td>
                  <td className="p-3.5 text-gray-600">{cand.correo}</td>
                  <td className="p-3.5 text-gray-800">{cand.cargo || '—'}</td>
                  <td className="p-3.5 text-gray-500">{cand.familiaCargo || '—'}</td>
                  <td className="p-3.5 text-center">
                    {cand.drive_cv_file_id ? (
                      <a
                        href={`https://drive.google.com/file/d/${cand.drive_cv_file_id}/view`}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Ver CV de ${cand.nombre} en Google Drive`}
                        className="inline-flex items-center text-blue-600 hover:text-blue-800 transition-colors"
                        title="Ver CV en Google Drive"
                      >
                        <Eye className="w-5 h-5" />
                      </a>
                    ) : cand.cvAdjunto ? (
                      <span className="inline-flex items-center text-green-600" title={cand.cvAdjunto}>
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                      </span>
                    ) : (
                      <span className="text-gray-300">—</span>
                    )}
                  </td>
                  <td className="p-3.5">
                    {cand.fecha_reunion ? (
                      <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                        <Calendar className="w-3.5 h-3.5 mr-1.5" />
                        {new Date(cand.fecha_reunion).toLocaleString('es-CL', {
                          day: '2-digit',
                          month: '2-digit',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-800">
                        <Calendar className="w-3.5 h-3.5 mr-1.5" />
                        Sin agendar
                      </span>
                    )}
                  </td>
                  <td className="p-3.5 text-center">
                    {cand.fecha_reunion ? (
                      <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                        Agendado
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-800">
                        Pendiente
                      </span>
                    )}
                  </td>
                  <td className="p-3.5 text-center">
                    {hasComments ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          alert(cand.comentarios);
                        }}
                        className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800 cursor-pointer hover:bg-yellow-200 transition-colors"
                        title={cand.comentarios}
                      >
                        <svg className="w-3.5 h-3.5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" /></svg>
                        Ver
                      </button>
                    ) : (
                      <span className="text-gray-300 text-xs">Sin comentarios</span>
                    )}
                  </td>
                  <td className="p-3.5 text-center">
                    <div className="flex items-center justify-center space-x-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectCandidate(isSelected ? null : cand);
                        }}
                        aria-label={isSelected ? `Deseleccionar a ${cand.nombre}` : `Seleccionar para editar a ${cand.nombre}`}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center justify-center space-x-1 ${
                          isSelected
                            ? 'bg-blue-600 text-white shadow-sm'
                            : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                        }`}
                      >
                        <span>{isSelected ? 'Deseleccionar' : 'Editar'}</span>
                      </button>
                      {cand.fecha_reunion && canCompleteInterview(cand) && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCompleteInterview(cand);
                          }}
                          disabled={completingInterview === cand.id}
                          aria-label={`Completar entrevista de ${cand.nombre}`}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center justify-center space-x-1 bg-green-600 text-white hover:bg-green-700 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
                          title="Completar entrevista"
                        >
                          {completingInterview === cand.id ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              <span>Completando...</span>
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Completar Entrevista</span>
                            </>
                          )}
                        </button>
                      )}
                      {cand.fecha_reunion && !canCompleteInterview(cand) && (
                        <span className="px-3 py-1.5 rounded-lg text-xs font-medium text-gray-400 bg-gray-100 flex items-center space-x-1" title="La entrevista aún no ha finalizado (espera 1 min después de la hora)">
                          <AlertCircle className="w-3.5 h-3.5" />
                          <span>Esperando...</span>
                        </span>
                      )}
                      {cand.fecha_reunion && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCancelClick(cand);
                          }}
                          aria-label={`Cancelar entrevista de ${cand.nombre}`}
                          className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          title="Cancelar entrevista"
                        >
                          <XCircle className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteCandidate?.(cand);
                        }}
                        aria-label={`Eliminar a ${cand.nombre}`}
                        className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                        title="Eliminar candidato"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <CancelModal
        isOpen={!!cancelCandidate}
        onClose={() => setCancelCandidate(null)}
        onConfirm={handleCancelConfirm}
        candidateName={cancelCandidate?.nombre || ''}
        interviewDate={cancelCandidate?.fecha_reunion || null}
        loading={false}
      />
    </div>
  );
}