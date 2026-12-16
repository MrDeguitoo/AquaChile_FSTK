import { useState, useEffect, useCallback, useRef } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import FormCandidato from '../components/candidatos/FormCandidato';
import TablaCandidatosEnEspera from '../components/candidatos/TablaCandidatosEnEspera';
import TablaEntrevistados from '../components/candidatos/TablaEntrevistados';
import CancelModal from '../components/candidatos/CancelModal';
import api from '../api';

const API_BASE = import.meta.env.VITE_API_BASE || '/api';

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
      <h3 className="text-lg font-semibold text-red-800 mb-2">Error al cargar candidatos</h3>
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

export default function CandidatosPage() {
  const { user } = useAuth();
  const [candidatos, setCandidatos] = useState([]);
  const [selectedCandidateForInterview, setSelectedCandidateForInterview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [cancelLoading, setCancelLoading] = useState(false);
  const [cancelCandidate, setCancelCandidate] = useState(null);
  const [deleteCandidate, setDeleteCandidate] = useState(null);
  const [deleteReason, setDeleteReason] = useState('');
  const [deleteLoading, setDeleteLoading] = useState(false);
  const formRef = useRef(null);

  // Scroll to form when a candidate is selected for editing
  const handleSelectCandidate = useCallback((candidate) => {
    setSelectedCandidateForInterview(candidate);
    if (candidate && formRef.current) {
      // Small delay to ensure form is expanded/rendered
      setTimeout(() => {
        formRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 100);
    }
  }, []);

  const fetchCandidatos = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.candidates.list();
      // Mapear campos de BD a formato esperado por las tablas
      const mapped = data.map(c => ({
        ...c,
        nombre: c.nombre,
        correo: c.email,
        cargo: c.cargo,
        familiaCargo: c.familia_cargo,
        cvAdjunto: c.cv_url,
        drive_cv_file_id: c.drive_cv_file_id,
        comentarios: c.comentarios,
        fecha_reunion: c.fecha_reunion,
        estado: c.estado || 'Nuevo',
      }));
      setCandidatos(mapped);
    } catch (err) {
      console.error('Error al cargar candidatos:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCandidatos();
  }, [fetchCandidatos]);

  // Listen for refresh event from TablaCandidatosEnEspera when interview is completed
  useEffect(() => {
    const handleRefresh = () => {
      fetchCandidatos();
    };
    window.addEventListener('candidatos-refresh', handleRefresh);
    return () => window.removeEventListener('candidatos-refresh', handleRefresh);
  }, [fetchCandidatos]);

  const handleCandidatoCreated = useCallback((nuevo) => {
    // Map server field names to component field names (same as fetchCandidatos)
    const mapped = {
      ...nuevo,
      nombre: nuevo.nombre,
      correo: nuevo.email,
      cargo: nuevo.cargo,
      familiaCargo: nuevo.familia_cargo,
      cvAdjunto: nuevo.cv_url,
      drive_cv_file_id: nuevo.drive_cv_file_id,
      comentarios: nuevo.comentarios,
      fecha_reunion: nuevo.fecha_reunion,
      estado: nuevo.estado || 'Nuevo',
    };
    setCandidatos(prev => {
      // If updating existing, replace it
      const exists = prev.some(c => c.id === mapped.id);
      if (exists) {
        return prev.map(c => c.id === mapped.id ? mapped : c);
      }
      // Otherwise add to top
      return [mapped, ...prev];
    });
  }, []);

  const handleCancelCandidate = useCallback((candidate) => {
    setCancelCandidate(candidate);
  }, []);

  const handleCancelConfirm = useCallback(async (reason) => {
    if (!cancelCandidate) return;
    setCancelLoading(true);
    try {
      const result = await api.candidates.cancel(cancelCandidate.id, reason);
      console.log('[DEBUG] Cancel result:', result);
      // Refresh the list
      await fetchCandidatos();
      // Clear selection if the cancelled candidate was selected
      if (selectedCandidateForInterview?.id === cancelCandidate.id) {
        setSelectedCandidateForInterview(null);
      }
      setCancelCandidate(null);
    } catch (err) {
      console.error('Error al cancelar entrevista:', err);
      alert(`Error al cancelar: ${err.message}`);
    } finally {
      setCancelLoading(false);
    }
  }, [cancelCandidate, fetchCandidatos, selectedCandidateForInterview]);

  const handleOpenDeleteModal = useCallback((candidate) => {
    setDeleteCandidate(candidate);
    setDeleteReason('');
  }, []);

  const handleCloseDeleteModal = useCallback(() => {
    setDeleteCandidate(null);
    setDeleteReason('');
  }, []);

  const handleConfirmDelete = useCallback(async () => {
    if (!deleteCandidate || !deleteReason.trim()) return;

    setDeleteLoading(true);
    try {
      await api.candidates.delete(deleteCandidate.id);
      // Refresh the list
      await fetchCandidatos();
      // Clear selection if the deleted candidate was selected
      if (selectedCandidateForInterview?.id === deleteCandidate.id) {
        setSelectedCandidateForInterview(null);
      }
      handleCloseDeleteModal();
    } catch (err) {
      console.error('Error al eliminar candidato:', err);
      alert(`Error al eliminar: ${err.message}`);
    } finally {
      setDeleteLoading(false);
    }
  }, [deleteCandidate, deleteReason, fetchCandidatos, selectedCandidateForInterview, handleCloseDeleteModal]);

  if (loading) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold text-gray-800">Candidatos</h1>
        <TablaSkeleton />
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold text-gray-800">Candidatos</h1>
        <ErrorMessage message={error} onRetry={fetchCandidatos} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-800">Candidatos</h1>
      <FormCandidato
        ref={formRef}
        onCandidatoCreated={handleCandidatoCreated}
        candidateToEdit={selectedCandidateForInterview}
        onClearSelection={() => setSelectedCandidateForInterview(null)}
      />
      <div className="space-y-6">
        <TablaCandidatosEnEspera
          candidatos={candidatos}
          selectedCandidateId={selectedCandidateForInterview}
          onSelectCandidate={handleSelectCandidate}
          onCancelCandidate={handleCancelCandidate}
          onDeleteCandidate={handleOpenDeleteModal}
          user={user}
        />
        <TablaEntrevistados
          candidatos={candidatos}
          selectedCandidateId={selectedCandidateForInterview}
          onSelectCandidate={handleSelectCandidate}
          onDeleteCandidate={handleOpenDeleteModal}
          user={user}
        />
      </div>

      {/* Delete Confirmation Modal */}
      {deleteCandidate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="delete-modal-title">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full">
            <div className="p-6">
              <div className="flex items-center space-x-3 mb-4">
                <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center">
                  <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                </div>
                <h3 id="delete-modal-title" className="text-lg font-semibold text-gray-900">Eliminar Candidato</h3>
              </div>
              <p className="text-gray-600 mb-4">
                ¿Está seguro de que desea eliminar a <strong>{deleteCandidate.nombre}</strong> ({deleteCandidate.correo})?
              </p>
              <p className="text-sm text-amber-700 bg-amber-50 p-3 rounded-lg mb-4 border border-amber-200">
                <strong>Esta acción es irreversible.</strong> Se eliminarán todos los datos del candidato, incluyendo su CV y comentarios.
              </p>
              <div className="mb-4">
                <label htmlFor="delete-reason" className="block text-sm font-medium text-gray-700 mb-2">
                  Razón de la eliminación <span className="text-red-500">*</span>
                </label>
                <textarea
                  id="delete-reason"
                  value={deleteReason}
                  onChange={(e) => setDeleteReason(e.target.value)}
                  rows={3}
                  className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-red-500 focus:border-transparent resize-none"
                  placeholder="Escriba la razón por la que se elimina a este candidato..."
                  required
                  aria-required="true"
                />
                {!deleteReason.trim() && (
                  <p className="mt-1 text-xs text-red-600">La razón es obligatoria para confirmar la eliminación</p>
                )}
              </div>
              <div className="flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={handleCloseDeleteModal}
                  disabled={deleteLoading}
                  className="px-4 py-2 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg font-medium transition-colors disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  disabled={deleteLoading || !deleteReason.trim()}
                  className="px-4 py-2 text-white bg-red-600 hover:bg-red-700 rounded-lg font-medium transition-colors disabled:opacity-50 flex items-center space-x-2"
                >
                  {deleteLoading ? (
                    <>
                      <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                      </svg>
                      <span>Eliminando...</span>
                    </>
                  ) : (
                    <span>Eliminar definitivamente</span>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Cancel Interview Modal */}
      <CancelModal
        isOpen={!!cancelCandidate}
        onClose={() => setCancelCandidate(null)}
        onConfirm={handleCancelConfirm}
        candidateName={cancelCandidate?.nombre || ''}
        interviewDate={cancelCandidate?.fecha_reunion || null}
        loading={cancelLoading}
      />
    </div>
  );
}