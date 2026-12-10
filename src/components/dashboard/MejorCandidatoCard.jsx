import { useState, useEffect, useCallback } from 'react';
import { Target, TrendingUp, Sparkles, ArrowRight, Loader2, AlertCircle, FileText, User, Briefcase } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import api from '../../api';

const API_BASE = import.meta.env.VITE_API_BASE || '/api';

export default function MejorCandidatoCard() {
  const [mejorCandidato, setMejorCandidato] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const navigate = useNavigate();
  const location = useLocation();

  const fetchMejorCandidato = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/ia/mejor-candidato`);
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`);
      const data = await res.json();
      setMejorCandidato(data.mejorCandidato);
    } catch (err) {
      console.error('Error al cargar mejor candidato:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMejorCandidato();
  }, [fetchMejorCandidato]);

  const handleClick = () => {
    if (!mejorCandidato) return;
    // Si estamos en /solicitudes, ir a solicitudes; si estamos en /candidatos, ir a candidatos
    const currentPath = location.pathname;
    if (currentPath.startsWith('/solicitudes')) {
      navigate('/solicitudes');
    } else {
      navigate('/candidatos');
    }
  };

  if (loading) {
    return (
      <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-200 animate-pulse">
        <div className="h-5 w-48 bg-gray-200 rounded mb-3"></div>
        <div className="h-8 w-32 bg-gray-200 rounded mb-2"></div>
        <div className="h-4 w-40 bg-gray-200 rounded mb-2"></div>
        <div className="h-4 w-48 bg-gray-200 rounded"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-200">
        <div className="flex items-center space-x-2 text-red-600 mb-3">
          <AlertCircle className="w-5 h-5" />
          <span className="text-sm font-medium">Error al cargar análisis</span>
        </div>
        <p className="text-sm text-gray-500">{error}</p>
        <button
          onClick={fetchMejorCandidato}
          className="mt-3 text-xs text-emerald-600 hover:underline"
        >
          Reintentar
        </button>
      </div>
    );
  }

  if (!mejorCandidato) {
    return (
      <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-200 text-center">
        <FileText className="w-12 h-12 text-gray-300 mx-auto mb-3" />
        <p className="text-gray-500 text-sm">No hay candidatos con CV para analizar</p>
      </div>
    );
  }

  const { nombre, cargo, analisis } = mejorCandidato;
  const { puntaje_potencial, fortalezas, areas_mejora, resumen_ejecutivo, recomendacion } = analisis;

  // Color basado en puntaje
  const getScoreColor = (score) => {
    if (score >= 80) return 'text-emerald-600 bg-emerald-50';
    if (score >= 60) return 'text-blue-600 bg-blue-50';
    if (score >= 40) return 'text-amber-600 bg-amber-50';
    return 'text-red-600 bg-red-50';
  };

  const getRecommendationColor = (rec) => {
    switch (rec) {
      case 'Alto potencial': return 'text-emerald-700 bg-emerald-50 border-emerald-200';
      case 'Potencial medio': return 'text-blue-700 bg-blue-50 border-blue-200';
      case 'Bajo potencial': return 'text-amber-700 bg-amber-50 border-amber-200';
      default: return 'text-gray-700 bg-gray-50 border-gray-200';
    }
  };

  return (
    <div
      className="bg-white p-5 rounded-xl shadow-sm border border-gray-200 cursor-pointer hover:shadow-md hover:border-emerald-300 transition-all duration-200"
      onClick={handleClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleClick(); } }}
      aria-label={`Ver detalles de ${nombre}, candidato con mayor potencial`}
    >
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center space-x-3">
          <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider">Mejor Potencial</h3>
            <p className="text-lg font-bold text-gray-900 truncate max-w-[200px]">{nombre}</p>
          </div>
        </div>
        <div className={`px-3 py-1 rounded-full text-xs font-semibold border ${getRecommendationColor(recomendacion)}`}>
          {recomendacion}
        </div>
      </div>

      <div className="mb-3">
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Cargo Postulado</p>
        <p className="text-sm font-medium text-gray-900 flex items-center space-x-1">
          <Briefcase className="w-3.5 h-3.5 text-gray-400" />
          <span className="truncate">{cargo || 'Sin cargo asignado'}</span>
        </p>
      </div>

      <div className="flex items-center justify-between mb-3">
        <div className={`flex items-center space-x-2 px-3 py-2 rounded-lg ${getScoreColor(puntaje_potencial)}`}>
          <Target className="w-4 h-4" />
          <span className="text-sm font-bold">Potencial: {puntaje_potencial}%</span>
        </div>
        <TrendingUp className="w-5 h-5 text-emerald-500" />
      </div>

      <div className="text-xs text-gray-600 line-clamp-2 mb-3">
        {resumen_ejecutivo}
      </div>

      <div className="flex items-center space-x-2 text-xs text-gray-500">
        <ArrowRight className="w-3.5 h-3.5" />
        <span>Click para ver detalles</span>
      </div>

      {/* Fortalezas y áreas de mejora - visible en hover o focus */}
      <div className="mt-3 pt-3 border-t border-gray-100 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity duration-200">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <p className="text-xs font-semibold text-emerald-700 flex items-center space-x-1">
              <Target className="w-3 h-3" />
              <span>Fortalezas</span>
            </p>
            <ul className="text-xs text-gray-600 space-y-0.5 mt-1">
              {fortalezas.map((f, i) => (
                <li key={i} className="flex items-center space-x-1">
                  <span className="text-emerald-500">•</span>
                  <span className="truncate">{f}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="text-xs font-semibold text-amber-700 flex items-center space-x-1">
              <TrendingUp className="w-3 h-3" />
              <span>Mejorar</span>
            </p>
            <ul className="text-xs text-gray-600 space-y-0.5 mt-1">
              {areas_mejora.map((a, i) => (
                <li key={i} className="flex items-center space-x-1">
                  <span className="text-amber-500">•</span>
                  <span className="truncate">{a}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}