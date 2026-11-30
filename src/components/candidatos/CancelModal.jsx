import { useState, useEffect } from 'react';
import { X, AlertCircle, Loader2 } from 'lucide-react';

export default function CancelModal({
  isOpen,
  onClose,
  onConfirm,
  candidateName,
  interviewDate,
  loading,
}) {
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (isOpen) {
      setReason('');
      // Focus the textarea when modal opens
      setTimeout(() => {
        const textarea = document.getElementById('cancel-reason');
        if (textarea) textarea.focus();
      }, 100);
    }
  }, [isOpen]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (reason.trim()) {
      onConfirm(reason.trim());
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 animate-fade-in">
      <div className="bg-white rounded-2xl shadow-xl max-w-md w-full animate-slide-up">
        <div className="p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center space-x-3 p-3 bg-red-50 rounded-xl">
              <AlertCircle className="w-6 h-6 text-red-600 flex-shrink-0" />
              <h3 className="text-lg font-semibold text-gray-800">Cancelar Entrevista</h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors disabled:opacity-50"
              aria-label="Cerrar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <p className="text-gray-600 mb-2">
            Está a punto de cancelar la entrevista de <strong>{candidateName}</strong>
            {interviewDate && (
              <> programada para <strong>{new Date(interviewDate).toLocaleString('es-CL')}</strong></>
            )}.
          </p>
          <p className="text-sm text-gray-500 mb-4">
            El candidato recibirá un email con la razón que ingrese a continuación.
          </p>

          <form onSubmit={handleSubmit}>
            <label htmlFor="cancel-reason" className="block text-sm font-medium text-gray-700 mb-1.5">
              Razón de la cancelación <span className="text-red-500">*</span>
            </label>
            <textarea
              id="cancel-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={4}
              required
              minLength={10}
              maxLength={500}
              placeholder="Explique la razón de la cancelación (mínimo 10 caracteres)..."
              className="w-full p-3 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-red-500 focus:border-red-500 resize-none"
              disabled={loading}
            />
            <p className="text-xs text-gray-500 mt-1 text-right">
              {reason.length}/500 caracteres
            </p>

            <div className="flex space-x-3 mt-6">
              <button
                type="button"
                onClick={onClose}
                disabled={loading}
                className="flex-1 px-4 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium rounded-lg transition-colors disabled:opacity-50"
              >
                Volver
              </button>
              <button
                type="submit"
                disabled={loading || reason.trim().length < 10}
                className="flex-1 px-4 py-2.5 bg-red-600 hover:bg-red-700 text-white font-medium rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center space-x-2"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Cancelando...</span>
                  </>
                ) : (
                  'Confirmar cancelación'
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}