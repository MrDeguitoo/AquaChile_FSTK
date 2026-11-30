import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

import { pool } from './config/database.js';
import { swaggerUiMiddleware, swaggerUiSetup } from './config/swagger.js';
import { errorHandler } from './middleware/errorHandler.js';

// Importar rutas
import authRoutes from './routes/auth.routes.js';
import candidatosRoutes from './routes/candidatos.routes.js';
import ofertasRoutes from './routes/ofertas.routes.js';
import postulacionesRoutes from './routes/postulaciones.routes.js';
import solicitudesRoutes from './routes/solicitudes.routes.js';
import usuariosRoutes from './routes/usuarios.routes.js';
import evaluacionesRoutes from './routes/evaluaciones.routes.js';
import dashboardRoutes from './routes/dashboard.routes.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000;

// Middlewares globales
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(join(__dirname, '..', 'uploads')));

// Health check (sin autenticación)
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    version: '1.0.0'
  });
});

// Swagger Documentation
app.use('/api-docs', swaggerUiMiddleware, swaggerUiSetup);

// Rutas de la API
app.use('/api/auth', authRoutes);
app.use('/api/candidatos', candidatosRoutes);
app.use('/api/ofertas', ofertasRoutes);
app.use('/api/postulaciones', postulacionesRoutes);
app.use('/api/solicitudes', solicitudesRoutes);
app.use('/api/usuarios', usuariosRoutes);
app.use('/api/evaluaciones', evaluacionesRoutes);
app.use('/api/dashboard', dashboardRoutes);

// Middleware de manejo de errores (DEBE ir al final)
app.use(errorHandler);

// 404 handler para rutas no encontradas
app.use((req, res) => {
  res.status(404).json({ error: 'Endpoint no encontrado', path: req.originalUrl });
});

// Iniciar servidor solo si se ejecuta directamente (no en tests)
async function startServer() {
  try {
    // Verificar conexión a BD
    await pool.query('SELECT NOW()');
    console.log('✅ Base de datos conectada');

    app.listen(PORT, () => {
      console.log(`🚀 Servidor corriendo en http://localhost:${PORT}`);
      console.log(`📚 Documentación API: http://localhost:${PORT}/api-docs`);
      console.log(`🔐 Auth endpoints: http://localhost:${PORT}/api/auth`);
    });
  } catch (err) {
    console.error('❌ Error iniciando servidor:', err);
    process.exit(1);
  }
}

// Solo iniciar servidor si no es un módulo de test
if (import.meta.url === `file://${process.argv[1]}`) {
  startServer();
}

export default app;