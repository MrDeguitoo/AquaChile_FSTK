import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { LogIn, AlertCircle, Loader2, Eye, EyeOff } from 'lucide-react';

// Emails permitidos para demo (en producción validar contra BD)
const DEMO_USERS = {
  'analista@aquachile.cl': { role: 'analista', name: 'Analista de Reclutamiento' },
  'psicologo@aquachile.cl': { role: 'evaluador', name: 'Psicólogo Evaluador' },
  'admin@aquachile.cl': { role: 'admin', name: 'Administrador Sistema' }
};

export default function LoginPage() {
  const [email, setEmail] = useState('analista@aquachile.cl');
  const [password, setPassword] = useState('123456');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setIsSubmitting(true);

    try {
      const result = await login(email.trim(), password);

      if (result.success) {
        navigate('/');
      } else {
        setErrorMessage(result.error || 'Credenciales inválidas');
      }
    } catch (err) {
      setErrorMessage(err.message || 'Error al iniciar sesión');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDemoLogin = async (demoEmail) => {
    setEmail(demoEmail);
    setPassword('123456');
    setErrorMessage('');
    setIsSubmitting(true);

    try {
      const result = await login(demoEmail, '123456');
      if (result.success) {
        navigate('/');
      } else {
        setErrorMessage(result.error);
      }
    } catch (err) {
      setErrorMessage(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-900 via-blue-800 to-indigo-900 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-8">
        <div className="text-center mb-6">
          <h1 className="text-2xl font-bold text-gray-900">AquaChile MVP</h1>
          <p className="text-sm text-gray-500 mt-1">Plataforma de Evaluación Psicolaboral</p>
        </div>

        {errorMessage && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg flex items-center space-x-2">
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Correo Electrónico</label>
            <div className="relative">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 pr-10"
                required
                placeholder="usuario@aquachile.cl"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Contraseña</label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 pr-10"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-blue-900 hover:bg-blue-800 text-white py-2.5 rounded-lg text-sm font-semibold transition-colors flex items-center justify-center space-x-2 disabled:opacity-60"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Autenticando...</span>
              </>
            ) : (
              <>
                <LogIn className="w-4 h-4" />
                <span>Ingresar al Sistema</span>
              </>
            )}
          </button>
        </form>

        {/* Demo Accounts */}
        <div className="mt-6 pt-4 border-t border-gray-100">
          <p className="text-xs text-gray-500 text-center mb-3">Cuentas de demostración (contraseña: 123456)</p>
          <div className="grid grid-cols-3 gap-2">
            {Object.entries(DEMO_USERS).map(([demoEmail, info]) => (
              <button
                key={demoEmail}
                type="button"
                onClick={() => handleDemoLogin(demoEmail)}
                disabled={isSubmitting}
                className="px-3 py-2 bg-gray-50 hover:bg-gray-100 text-gray-700 text-xs font-medium rounded-lg transition-colors disabled:opacity-60"
                title={info.name}
              >
                {info.role === 'admin' ? '👑' : info.role === 'analista' ? '👔' : '🧠'} {info.role}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}