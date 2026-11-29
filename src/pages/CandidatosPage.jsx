import { useState, useEffect, useCallback } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import FormCandidato from '../components/candidatos/FormCandidato';
import TablaCandidatosEnEspera from '../components/candidatos/TablaCandidatosEnEspera';
import TablaEntrevistados from '../components/candidatos/TablaEntrevistados';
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

  const fetchCandidatos = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/candidatos`);
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`);
      const data = await res.json();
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

  const handleCancelCandidate = useCallback(async (candidateId, reason) => {
    setCancelLoading(true);
    try {
      const result = await api.candidates.cancel(candidateId, reason);
      console.log('[DEBUG] Cancel result:', result);
      // Refresh the list
      await fetchCandidatos();
      // Clear selection if the cancelled candidate was selected
      setSelectedCandidateForInterview(null);
    } catch (err) {
      console.error('Error al cancelar entrevista:', err);
      alert(`Error al cancelar: ${err.message}`);
    } finally {
      setCancelLoading(false);
    }
  }, [fetchCandidatos]);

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
        onCandidatoCreated={handleCandidatoCreated}
        candidateToEdit={selectedCandidateForInterview}
        onClearSelection={() => setSelectedCandidateForInterview(null)}
      />
      <div className="space-y-6">
        <TablaCandidatosEnEspera
          candidatos={candidatos}
          selectedCandidateId={selectedCandidateForInterview}
          onSelectCandidate={setSelectedCandidateForInterview}
          onCancelCandidate={handleCancelCandidate}
          user={user}
        />
        <TablaEntrevistados
          candidatos={candidatos}
          selectedCandidateId={selectedCandidateForInterview}
          onSelectCandidate={setSelectedCandidateForInterview}
          user={user}
        />
      </div>
    </div>
  );
}