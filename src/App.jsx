import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import AppLayout from './layouts/AppLayout';

import LoginPage from './pages/login';
import DashboardPage from './pages/DashboardPage';
import CandidatosPage from './pages/CandidatosPage';
import SolicitudesPage from './pages/SolicitudesPage';
import AdminOfertasPage from './pages/AdminOfertasPage';
import PortalOfertasPage from './pages/PortalOfertasPage';
import PostulacionPage from './pages/PostulacionPage';
import NotFoundPage from './pages/NotFoundPage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Rutas públicas */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/ofertas" element={<PortalOfertasPage />} />
          <Route path="/ofertas/:id/postular" element={<PostulacionPage />} />

          {/* Rutas protegidas dentro del marco con Navbar y Sidebar */}
          <Route element={<ProtectedRoute />}>
            <Route element={<AppLayout />}>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/candidatos" element={<CandidatosPage />} />
              <Route path="/solicitudes" element={<SolicitudesPage />} />
              <Route path="/admin/ofertas" element={<AdminOfertasPage />} />
              <Route path="/postulaciones" element={<div className="p-6"><h1 className="text-2xl font-bold">Postulaciones - En desarrollo</h1></div>} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}