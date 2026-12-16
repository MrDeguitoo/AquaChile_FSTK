import express from 'express';
import cors from 'cors';
import fileUpload from 'express-fileupload';
import cookieParser from 'cookie-parser';
import pg from 'pg';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join, extname } from 'path';
import { existsSync, mkdirSync, writeFileSync } from 'fs';
import swaggerJSDoc from 'swagger-jsdoc';
import swaggerUi from 'swagger-ui-express';
import { generarPreguntasEntrevista, analizarCVPotencial, AiError } from './services/aiService.js';
import { hashPassword, comparePassword, generateAccessToken, generateRefreshToken, storeRefreshToken, verifyRefreshToken, revokeRefreshToken, rotateRefreshToken, setPool } from './services/auth.js';
import { verifyToken, requireRole } from './middleware/auth.js';
import jwt from 'jsonwebtoken';
import { uploadCandidateCV } from './services/drive.js';
import swaggerOptions from './docs/swagger.js';
// pdf-parse v2 uses ESM with PDFParse class
let PDFParse;
async function getPDFParse() {
  if (!PDFParse) {
    const mod = await import('pdf-parse');
    PDFParse = mod.PDFParse;
  }
  return PDFParse;
}

/**
 * Extrae texto de un buffer PDF usando pdf-parse v2
 */
async function extractTextFromPDF(buffer) {
  const PDFParseClass = await getPDFParse();
  const parser = new PDFParseClass({ data: buffer });
  const result = await parser.getText();
  await parser.destroy();
  return result.text;
}
import { registerGoogleRoutes } from './routes/google.js';

dotenv.config();

const { Pool } = pg;

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Directorio de subidas configurable (para tests se puede sobrescribir con process.env.UPLOAD_DIR)
// En Vercel serverless, usamos /tmp que es el único directorio escribible
const UPLOAD_DIR = process.env.UPLOAD_DIR || (process.env.VERCEL ? '/tmp/uploads' : join(__dirname, '..', 'uploads'));

/**
 * Determina el dominio de cookies para producción vs desarrollo
 * En Vercel/producción: undefined (deja que el navegador use el dominio actual)
 * En desarrollo: 'localhost' para compartir cookies entre puertos
 */
function getCookieDomain() {
  if (process.env.NODE_ENV === 'production' || process.env.VERCEL) {
    return undefined; // Same-site cookies work across subdomains automatically
  }
  return 'localhost'; // Desarrollo local: comparte cookie entre 5000 y 5173
}

/**
 * Helper para extraer mensaje de error (incluye AggregateError de pg-pool)
 */
function getErrorMessage(error) {
  if (!error) return 'Error desconocido';
  if (error.message) return error.message;
  if (error.errors && Array.isArray(error.errors) && error.errors.length > 0) {
    return error.errors[0]?.message || error.errors[0]?.toString() || 'Error de base de datos';
  }
  return error.toString();
}

/**
 * Helper para validar y subir archivo CV a Google Drive
 * En Vercel serverless NO escribimos en disco local
 * En desarrollo local, también subimos a Drive (consistente)
 */
async function saveCVFile(file, candidateData) {
  const allowedTypes = ['.pdf', '.doc', '.docx'];
  const ext = extname(file.name).toLowerCase();
  if (!allowedTypes.includes(ext)) {
    throw new Error('Formato no permitido. Solo se aceptan archivos .pdf, .doc y .docx');
  }

  // Upload directly to Google Drive (works in Vercel serverless)
  const result = await uploadCandidateCV(file, candidateData);

  if (!result.success) {
    throw new Error(`Error subiendo a Google Drive: ${result.error}`);
  }

  // Return the Drive file ID for storage in DB
  return result.file.id;
}

/**
 * Crea la aplicación Express con todas las rutas y middlewares.
 * @param {import('pg').Pool} [injectedPool] - Pool de PostgreSQL inyectado (para tests). Si no se provee, se crea uno con variables de entorno.
 * @returns {import('express').Express}
 */
export function createApp(injectedPool) {
  const app = express();

  // Pool de conexiones PostgreSQL (inyectado o creado por defecto)
  // Prioridad: 1. Inyectado (tests/Vercel), 2. DATABASE_URL (Vercel/Producción), 3. Variables individuales (Desarrollo local)
  const pool = injectedPool || (process.env.DATABASE_URL ? new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.DATABASE_URL?.includes('sslmode=require')
      ? { rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED === 'true' }
      : false,
  }) : new Pool({
    user: process.env.DB_USER || 'postgres',
    host: process.env.DB_HOST || 'localhost',
    database: process.env.DB_NAME || 'aquachile_db',
    password: process.env.DB_PASSWORD || 'aquachile_secure_pass',
    port: process.env.DB_PORT || 5432,
  }));

  // Make pool accessible via app.get('pool') for other modules
  app.set('pool', pool);

  // Ensure uploads directory exists (skip on Vercel since /tmp is ephemeral)
  const isVercel = process.env.VERCEL === '1' || process.env.VERCEL === true;
  if (!isVercel && !existsSync(UPLOAD_DIR)) {
    mkdirSync(UPLOAD_DIR, { recursive: true });
  }

  // Middleware
  app.use(cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    credentials: true
  }));
  app.use(express.json());
  app.use(cookieParser());

  // Static file serving for uploads (only works locally, not on Vercel serverless)
  if (!isVercel) {
    app.use('/uploads', express.static(UPLOAD_DIR));
  }

  // Initialize auth service with pool
  setPool(pool);

  // express-fileupload middleware (configuración idéntica a main)
  // En Vercel usamos useTempFiles: true para escribir en /tmp (único directorio escribible)
  app.use(fileUpload({
    limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
    abortOnLimit: true,
    createParentPath: true,
    useTempFiles: isVercel,
    tempFileDir: isVercel ? '/tmp' : undefined,
    preserveExtension: true,
  }));

  // Middleware para manejar errores de express-fileupload
  app.use((err, req, res, next) => {
    if (err.name === 'FileUploadError') {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ error: 'Archivo demasiado grande. Máximo 5 MB' });
      }
      return res.status(400).json({ error: err.message });
    } else if (err) {
      return res.status(400).json({ error: err.message });
    }
    next();
  });

  // ============================================
  // SWAGGER / API DOCUMENTATION
  // ============================================
  const spec = swaggerJSDoc(swaggerOptions);
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(spec, { explorer: true }));
  app.get('/api/docs.json', (req, res) => res.json(spec));

  // ============================================
  // AUTH ENDPOINTS
  // ============================================

  /**
   * @openapi
   * /api/auth/login:
   *   post:
   *     summary: Iniciar sesión de usuario
   *     description: Autentica un usuario con email y contraseña, retorna access token (JWT) y establece refresh token como cookie httpOnly
   *     tags: [Auth]
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/LoginRequest'
   *           example:
   *             email: usuario@aquachile.cl
   *             password: '********'
   *     responses:
   *       '200':
   *         description: Login exitoso
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 accessToken:
   *                   type: string
   *                   description: JWT Access Token (expira en 15 min)
   *                   example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...'
   *                 user:
   *                   type: object
   *                   properties:
   *                     id:
   *                       type: integer
   *                       example: 1
   *                     nombre:
   *                       type: string
   *                       example: 'Juan Pérez'
   *                     email:
   *                       type: string
   *                       format: email
   *                       example: 'juan@aquachile.cl'
   *                     rol:
   *                       type: string
   *                       enum: [admin, analista, evaluador, jefatura]
   *                       example: 'analista'
   *       '400':
   *         description: Email y password requeridos
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
   *             example:
   *               error: 'Email y password requeridos'
   *       '401':
   *         description: Credenciales inválidas
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/UnauthorizedErrorResponse'
   *             example:
   *               error: 'Credenciales inválidas'
   *       '500':
   *         description: Error interno del servidor
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
   *             example:
   *               error: 'Error interno'
   */
  app.post('/api/auth/login', async (req, res) => {
    try {
      const { email, password } = req.body;
      if (!email || !password) return res.status(400).json({ error: 'Email y password requeridos' });

      const result = await pool.query(`SELECT * FROM usuarios WHERE email = $1`, [email]);
      if (result.rows.length === 0) return res.status(401).json({ error: 'Credenciales inválidas' });

      const user = result.rows[0];
      const valid = await comparePassword(password, user.password);
      if (!valid) return res.status(401).json({ error: 'Credenciales inválidas' });

      const accessToken = generateAccessToken({ id: user.id, email: user.email, rol: user.rol, nombre: user.nombre });
      const refreshToken = generateRefreshToken(user.id);
      await storeRefreshToken(user.id, refreshToken);

      // Set refresh token as httpOnly cookie
      const isProd = process.env.NODE_ENV === 'production' || process.env.VERCEL;
      const cookieDomain = getCookieDomain();
      res.cookie('refreshToken', refreshToken, {
        httpOnly: true,
        secure: isProd,
        sameSite: 'lax',
        domain: cookieDomain,
        maxAge: 7 * 24 * 60 * 60 * 1000 // 7 días
      });

      res.json({
        accessToken,
        user: { id: user.id, nombre: user.nombre, email: user.email, rol: user.rol }
      });
    } catch (error) {
      console.error('Login error:', error);
      res.status(500).json({ error: 'Error interno' });
    }
  });

  /**
   * @openapi
   * /api/auth/refresh:
   *   post:
   *     summary: Renovar access token usando refresh token
   *     description: Obtiene un nuevo access token JWT utilizando el refresh token (desde cookie httpOnly o body). Rota el refresh token por seguridad.
   *     tags: [Auth]
   *     requestBody:
   *       required: false
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             properties:
   *               refreshToken:
   *                 type: string
   *                 description: Refresh token (opcional si se envía como cookie httpOnly)
   *                 example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...'
   *     responses:
   *       '200':
   *         description: Token renovado exitosamente
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/RefreshResponse'
   *             example:
   *               accessToken: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...'
   *               user:
   *                 id: 1
   *       '401':
   *         description: Refresh token requerido, inválido o revocado
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/UnauthorizedErrorResponse'
   *             examples:
   *               missing:
   *                 summary: Refresh token requerido
   *                 value:
   *                   error: 'Refresh token requerido'
   *               invalid:
   *                 summary: Token inválido
   *                 value:
   *                   error: 'Refresh token inválido'
   *               revoked:
   *                 summary: Token revocado
   *                 value:
   *                   error: 'Refresh token inválido o revocado'
   *       '500':
   *         description: Error interno del servidor
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
   *             example:
   *               error: 'Error renovando token'
   */
  app.post('/api/auth/refresh', async (req, res) => {
    try {
      const refreshToken = req.cookies?.refreshToken || req.body.refreshToken;
      if (!refreshToken) return res.status(401).json({ error: 'Refresh token requerido' });

      // Extract user ID from refresh token
      let userId;
      try {
        const payload = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
        if (payload.type !== 'refresh') return res.status(401).json({ error: 'Token inválido' });
        userId = payload.sub;
      } catch {
        return res.status(401).json({ error: 'Refresh token inválido' });
      }

      const rotated = await rotateRefreshToken(userId, refreshToken);
      if (!rotated) return res.status(401).json({ error: 'Refresh token inválido o revocado' });

      const isProd = process.env.NODE_ENV === 'production' || process.env.VERCEL;
      const cookieDomain = getCookieDomain();
      res.cookie('refreshToken', rotated.refreshToken, {
        httpOnly: true,
        secure: isProd,
        sameSite: 'lax',
        domain: cookieDomain,
        maxAge: 7 * 24 * 60 * 60 * 1000
      });

      res.json({ accessToken: rotated.accessToken, user: { id: userId } });
    } catch (error) {
      console.error('Refresh error:', error);
      res.status(500).json({ error: 'Error renovando token' });
    }
  });

  /**
   * @openapi
   * /api/auth/logout:
   *   post:
   *     summary: Cerrar sesión y revocar refresh token
   *     description: Invalida el refresh token del usuario y limpia la cookie httpOnly. Requiere autenticación (access token válido).
   *     tags: [Auth]
   *     security:
   *       - bearerAuth: []
   *     responses:
   *       '200':
   *         description: Logout exitoso
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 success:
   *                   type: boolean
   *                   example: true
   *       '401':
   *         description: No autorizado - Token de acceso inválido o expirado
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/UnauthorizedErrorResponse'
   *             example:
   *               error: 'No autorizado - Token inválido o expirado'
   *       '403':
   *         description: Prohibido - Permisos insuficientes
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ForbiddenErrorResponse'
   *             example:
   *               error: 'No tiene permisos para realizar esta acción'
   *       '500':
   *         description: Error interno del servidor
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
   *             example:
   *               error: 'Error en logout'
   */
  app.post('/api/auth/logout', verifyToken, async (req, res) => {
    try {
      const refreshToken = req.cookies?.refreshToken;
      if (refreshToken) await revokeRefreshToken(req.user.sub, refreshToken);
      const isProd = process.env.NODE_ENV === 'production' || process.env.VERCEL;
      const cookieDomain = getCookieDomain();
      res.clearCookie('refreshToken', { httpOnly: true, secure: isProd, sameSite: 'lax', domain: cookieDomain });
      res.json({ success: true });
    } catch (error) {
      console.error('Logout error:', error);
      res.status(500).json({ error: 'Error en logout' });
    }
  });

  // ============================================
  // ENDPOINTS DEL DASHBOARD
  // ============================================

  /**
   * @openapi
   * /api/dashboard/stats:
   *   get:
   *     summary: Obtener estadísticas del dashboard
   *     description: Retorna métricas agregadas para el dashboard principal (total candidatos, solicitudes pendientes, en proceso y completadas)
   *     tags:
   *       - Dashboard
   *     security:
   *       - bearerAuth: []
   *     responses:
   *       '200':
   *         description: Estadísticas obtenidas exitosamente
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 totalCandidatos:
   *                   type: integer
   *                   description: Total de candidatos registrados
   *                   example: 1250
   *                 pendientes:
   *                   type: integer
   *                   description: Solicitudes en estado Pendiente
   *                   example: 45
   *                 enProceso:
   *                   type: integer
   *                   description: Solicitudes en estado En Proceso
   *                   example: 120
   *                 completadas:
   *                   type: integer
   *                   description: Solicitudes en estado Completado o Finalizada
   *                   example: 89
   *             example:
   *               totalCandidatos: 1250
   *               pendientes: 45
   *               enProceso: 120
   *               completadas: 89
   *       '401':
   *         $ref: '#/components/responses/UnauthorizedError'
   *       '403':
   *         $ref: '#/components/responses/ForbiddenError'
   *       '500':
   *         $ref: '#/components/responses/InternalServerError'
   */
  // GET /api/dashboard/stats - Estadísticas para el dashboard
  app.get('/api/dashboard/stats', verifyToken, async (req, res) => {
    try {
      const totalCandidatosResult = await pool.query('SELECT COUNT(*) FROM candidatos');
      const pendientesResult = await pool.query("SELECT COUNT(*) FROM solicitudes WHERE estado = 'Pendiente'");
      const enProcesoResult = await pool.query("SELECT COUNT(*) FROM solicitudes WHERE estado = 'En Proceso'");
      const completadasResult = await pool.query("SELECT COUNT(*) FROM solicitudes WHERE estado = 'Completado' OR estado = 'Finalizada'");

      res.json({
        totalCandidatos: parseInt(totalCandidatosResult.rows[0].count),
        pendientes: parseInt(pendientesResult.rows[0].count),
        enProceso: parseInt(enProcesoResult.rows[0].count),
        completadas: parseInt(completadasResult.rows[0].count)
      });
    } catch (error) {
      console.error('Error al obtener estadísticas:', error);
      const message = getErrorMessage(error);
      res.status(500).json({ error: message });
    }
  });

  // ============================================
  // ENDPOINTS CANDIDATOS
  // ============================================

  /**
   * @openapi
   * /api/candidatos:
   *   get:
   *     summary: Listar candidatos con filtros y paginación
   *     description: Obtiene una lista de candidatos aplicando filtros opcionales. Si `availableForSolicitud=true`, retorna solo candidatos en estado 'entrevistado' que no tienen solicitud pendiente o en proceso.
   *     tags: [Candidatos]
   *     security:
   *       - bearerAuth: []
   *     parameters:
   *       - $ref: '#/components/parameters/EstadoCandidato'
   *       - name: availableForSolicitud
   *         in: query
   *         description: Filtrar candidatos disponibles para crear solicitud (estado=entrevistado sin solicitud pendiente/en proceso)
   *         schema:
   *           type: boolean
   *           default: false
   *         example: true
   *       - $ref: '#/components/parameters/Page'
   *       - $ref: '#/components/parameters/Limit'
   *       - $ref: '#/components/parameters/SortBy'
   *       - $ref: '#/components/parameters/SortOrder'
   *     responses:
   *       '200':
   *         description: Lista de candidatos obtenida exitosamente
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/CandidateListResponse'
   *             examples:
   *               success:
   *                 summary: Respuesta exitosa
   *                 value:
   *                   success: true
   *                   data:
   *                     - id: 1
   *                       rut: "12.345.678-9"
   *                       nombre: "Juan"
   *                       apellidoPaterno: "Pérez"
   *                       email: "juan.perez@email.com"
   *                       estado: "entrevistado"
   *                       createdAt: "2024-01-15T10:30:00.000Z"
   *                   pagination:
   *                     page: 1
   *                     limit: 20
   *                     total: 1
   *                     totalPages: 1
   *                     hasNext: false
   *                     hasPrev: false
   *       '400':
   *         $ref: '#/components/responses/ValidationError'
   *       '401':
   *         $ref: '#/components/responses/UnauthorizedError'
   *       '403':
   *         $ref: '#/components/responses/ForbiddenError'
   *       '500':
   *         $ref: '#/components/responses/InternalServerError'
   */
  app.get('/api/candidatos', verifyToken, requireRole('analista', 'admin'), async (req, res) => {
    try {
      const { estado, availableForSolicitud } = req.query;

      let query = 'SELECT * FROM candidatos';
      const params = [];
      const conditions = [];

      if (availableForSolicitud === 'true') {
        // Candidatos en estado 'entrevistado' que NO tienen solicitud en estado Pendiente o En Proceso
        query = `
          SELECT c.*
          FROM candidatos c
          WHERE c.estado = 'entrevistado'
          AND NOT EXISTS (
            SELECT 1 FROM solicitudes s
            WHERE s.candidato_id = c.id
            AND s.estado IN ('Pendiente', 'En Proceso')
          )
          ORDER BY c.created_at DESC
        `;
      } else {
        if (estado) {
          conditions.push(`estado = $${params.length + 1}`);
          params.push(estado);
        }

        if (conditions.length > 0) {
          query += ' WHERE ' + conditions.join(' AND ');
        }
        query += ' ORDER BY created_at DESC';
      }

      const result = await pool.query(query, params);
      res.json(result.rows);
    } catch (error) {
      console.error('Error al obtener candidatos:', error);
      const message = getErrorMessage(error);
      res.status(500).json({ error: message });
    }
  });

  /**
   * @openapi
   * /api/candidatos:
   *   post:
   *     summary: Crear un nuevo candidato
   *     description: Crea un nuevo candidato en el sistema. Requiere autenticación y rol analista o admin. Soporta subida opcional de CV via multipart/form-data (campo 'cv').
   *     tags: [Candidatos]
   *     security:
   *       - bearerAuth: []
   *     requestBody:
   *       required: true
   *       content:
   *         multipart/form-data:
   *           schema:
   *             type: object
   *             required: [rut]
   *             properties:
   *               rut:
   *                 type: string
   *                 pattern: '^\\d{1,2}\\.\\d{3}\\.\\d{3}[-][0-9kK]{1}$'
   *                 description: RUT chileno con formato XX.XXX.XXX-X (obligatorio)
   *                 example: '12.345.678-9'
   *               nombre:
   *                 type: string
   *                 maxLength: 100
   *                 example: 'Juan'
   *               email:
   *                 type: string
   *                 format: email
   *                 example: 'juan.perez@email.com'
   *               cargo:
   *                 type: string
   *                 maxLength: 100
   *                 nullable: true
   *                 example: 'Ingeniero DevOps'
   *               familia_cargo:
   *                 type: string
   *                 maxLength: 100
   *                 nullable: true
   *                 example: 'Tecnología'
   *               comentarios:
   *                 type: string
   *                 maxLength: 2000
   *                 nullable: true
   *                 example: 'Candidato con experiencia en AWS'
   *               fecha_reunion:
   *                 type: string
   *                 format: date-time
   *                 nullable: true
   *                 description: Fecha programada para la entrevista
   *                 example: '2024-01-20T10:00:00-03:00'
   *               cv:
   *                 type: string
   *                 format: binary
   *                 description: Archivo CV (PDF, DOC, DOCX - máx 5MB)
   *     responses:
   *       '201':
   *         description: Candidato creado exitosamente
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/Candidate'
   *             examples:
   *               success:
   *                 summary: Candidato creado
   *                 value:
   *                   id: 1
   *                   rut: "12.345.678-9"
   *                   nombre: "Juan"
   *                   email: "juan.perez@email.com"
   *                   cargo: "Ingeniero DevOps"
   *                   familia_cargo: "Tecnología"
   *                   estado: "nuevo"
   *                   createdAt: "2024-01-15T10:30:00.000Z"
   *       '400':
   *         $ref: '#/components/responses/ValidationError'
   *       '401':
   *         $ref: '#/components/responses/UnauthorizedError'
   *       '403':
   *         $ref: '#/components/responses/ForbiddenError'
   *       '409':
   *         $ref: '#/components/responses/ConflictError'
   *       '500':
   *         $ref: '#/components/responses/InternalServerError'
   */
  app.post('/api/candidatos', verifyToken, requireRole('analista', 'admin'), async (req, res) => {
    try {
      const { nombre, email, cargo, familia_cargo, rut, comentarios, fecha_reunion } = req.body;

      // Validar rut obligatorio
      if (!rut || !rut.trim()) {
        return res.status(400).json({ error: 'El RUT es obligatorio' });
      }

      // Create candidate first to get ID
      const result = await pool.query(
        `INSERT INTO candidatos (rut, nombre, email, cargo, familia_cargo, cv_url, comentarios, fecha_reunion)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING *`,
        [rut.trim(), nombre, email, cargo || null, familia_cargo || null, null, comentarios || null, fecha_reunion || null]
      );

      const candidate = result.rows[0];

      // Handle file upload to Google Drive (after candidate exists)
      if (req.files && req.files.cv) {
        const cvFile = Array.isArray(req.files.cv) ? req.files.cv[0] : req.files.cv;
        try {
          const candidateData = {
            id: candidate.id,
            rut: rut.trim(),
            nombre,
            email,
            cargo: cargo || '',
            familia_cargo: familia_cargo || '',
          };
          const driveFileId = await saveCVFile(cvFile, candidateData);
          // Update candidate with Drive file ID
          await pool.query(
            `UPDATE candidatos SET cv_url = $1, drive_cv_file_id = $2 WHERE id = $3`,
            [driveFileId, driveFileId, candidate.id]
          );
          candidate.cv_url = driveFileId;
          candidate.drive_cv_file_id = driveFileId;
        } catch (fileError) {
          console.error('Error uploading CV to Drive:', fileError);
          // Don't fail the request, candidate was created
        }
      }

      res.status(201).json(candidate);
    } catch (error) {
      console.error('Error al crear candidato:', error);
      // Manejar error de duplicado de RUT o email
      if (error.code === '23505') {
        const field = error.constraint?.includes('rut') ? 'RUT' : 'email';
        return res.status(409).json({ error: `El ${field} ya está registrado` });
      }
      res.status(500).json({ error: getErrorMessage(error) });
    }
  });

  // POST /api/postulaciones - Crear postulación pública (sin autenticación)
  // Endpoint para que candidatos externos postulen desde la página pública
  app.post('/api/postulaciones', async (req, res) => {
    try {
      const { nombre, email, cargo, familia_cargo, rut, comentarios, fecha_reunion } = req.body;

      // Validar campos obligatorios
      if (!rut || !rut.trim()) {
        return res.status(400).json({ error: 'El RUT es obligatorio' });
      }
      if (!nombre || !nombre.trim()) {
        return res.status(400).json({ error: 'El nombre es obligatorio' });
      }
      if (!email || !email.trim()) {
        return res.status(400).json({ error: 'El correo es obligatorio' });
      }
      if (!cargo || !cargo.trim()) {
        return res.status(400).json({ error: 'El cargo es obligatorio' });
      }
      if (!familia_cargo || !familia_cargo.trim()) {
        return res.status(400).json({ error: 'La familia de cargo es obligatoria' });
      }

      // Create candidate first to get ID
      const result = await pool.query(
        `INSERT INTO candidatos (rut, nombre, email, cargo, familia_cargo, cv_url, comentarios, fecha_reunion)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING *`,
        [rut.trim(), nombre.trim(), email.trim(), cargo.trim(), familia_cargo.trim(), null, comentarios || null, fecha_reunion || null]
      );

      const candidate = result.rows[0];

      // Handle file upload to Google Drive (after candidate exists)
      if (req.files && req.files.cv) {
        const cvFile = Array.isArray(req.files.cv) ? req.files.cv[0] : req.files.cv;
        try {
          const candidateData = {
            id: candidate.id,
            rut: rut.trim(),
            nombre: nombre.trim(),
            email: email.trim(),
            cargo: cargo.trim(),
            familia_cargo: familia_cargo.trim(),
          };
          const driveFileId = await saveCVFile(cvFile, candidateData);
          // Update candidate with Drive file ID
          await pool.query(
            `UPDATE candidatos SET cv_url = $1, drive_cv_file_id = $2 WHERE id = $3`,
            [driveFileId, driveFileId, candidate.id]
          );
          candidate.cv_url = driveFileId;
          candidate.drive_cv_file_id = driveFileId;
        } catch (fileError) {
          console.error('Error uploading CV to Drive:', fileError);
          // Don't fail the request, candidate was created
        }
      }

      res.status(201).json(candidate);
    } catch (error) {
      console.error('Error al crear postulación:', error);
      // Manejar error de duplicado de RUT o email
      if (error.code === '23505') {
        const field = error.constraint?.includes('rut') ? 'RUT' : 'email';
        return res.status(409).json({ error: `El ${field} ya está registrado` });
      }
      res.status(500).json({ error: getErrorMessage(error) });
    }
  });

  /**
   * @openapi
   * /api/candidatos/{id}:
   *   get:
   *     summary: Obtener un candidato por ID
   *     description: Retorna los detalles completos de un candidato específico.
   *     tags: [Candidatos]
   *     security:
   *       - bearerAuth: []
   *     parameters:
   *       - name: id
   *         in: path
   *         required: true
   *         description: ID único del candidato
   *         schema:
   *           type: integer
   *           minimum: 1
   *         example: 1
   *     responses:
   *       '200':
   *         description: Candidato encontrado
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/Candidate'
   *             examples:
   *               success:
   *                 summary: Candidato encontrado
   *                 value:
   *                   id: 1
   *                   rut: "12.345.678-9"
   *                   nombre: "Juan"
   *                   apellidoPaterno: "Pérez"
   *                   email: "juan.perez@email.com"
   *                   cargo: "Ingeniero DevOps"
   *                   familia_cargo: "Tecnología"
   *                   estado: "entrevistado"
   *                   fecha_reunion: "2024-01-20T10:00:00.000Z"
   *                   cv_url: "https://drive.google.com/file/d/abc123/view"
   *                   createdAt: "2024-01-15T10:30:00.000Z"
   *       '401':
   *         $ref: '#/components/responses/UnauthorizedError'
   *       '403':
   *         $ref: '#/components/responses/ForbiddenError'
   *       '404':
   *         $ref: '#/components/responses/NotFoundError'
   *       '500':
   *         $ref: '#/components/responses/InternalServerError'
   */
  app.get('/api/candidatos/:id', verifyToken, requireRole('analista', 'admin'), async (req, res) => {
    try {
      const { id } = req.params;
      const result = await pool.query('SELECT * FROM candidatos WHERE id = $1', [id]);
      if (result.rows.length === 0) {
        return res.status(404).json({ error: 'Candidato no encontrado' });
      }
      res.json(result.rows[0]);
    } catch (error) {
      console.error('Error al obtener candidato:', error);
      res.status(500).json({ error: getErrorMessage(error) });
    }
  });

  /**
   * @openapi
   * /api/candidatos/{id}:
   *   delete:
   *     summary: Eliminar un candidato
   *     description: Elimina permanentemente un candidato del sistema. Requiere rol analista, evaluador o admin.
   *     tags: [Candidatos]
   *     security:
   *       - bearerAuth: []
   *     parameters:
   *       - name: id
   *         in: path
   *         required: true
   *         description: ID único del candidato a eliminar
   *         schema:
   *           type: integer
   *           minimum: 1
   *         example: 1
   *     responses:
   *       '200':
   *         description: Candidato eliminado exitosamente
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 success:
   *                   type: boolean
   *                   example: true
   *                 message:
   *                   type: string
   *                   example: 'Candidato eliminado correctamente'
   *       '401':
   *         $ref: '#/components/responses/UnauthorizedError'
   *       '403':
   *         $ref: '#/components/responses/ForbiddenError'
   *       '404':
   *         $ref: '#/components/responses/NotFoundError'
   *       '500':
   *         $ref: '#/components/responses/InternalServerError'
   */
  app.delete('/api/candidatos/:id', verifyToken, requireRole('analista', 'evaluador', 'admin'), async (req, res) => {
    try {
      const { id } = req.params;
      const result = await pool.query(
        'DELETE FROM candidatos WHERE id = $1 RETURNING *',
        [id]
      );
      if (result.rows.length === 0) {
        return res.status(404).json({ error: 'Candidato no encontrado' });
      }
      res.json({ success: true, message: 'Candidato eliminado correctamente' });
    } catch (error) {
      console.error('Error al eliminar candidato:', error);
      res.status(500).json({ error: getErrorMessage(error) });
    }
  });

  /**
   * @openapi
   * /api/candidatos/{id}/complete-interview:
   *   post:
   *     summary: Completar entrevista de un candidato
   *     description: Cambia el estado del candidato a 'entrevistado' si la fecha de entrevista ya pasó (con buffer de 1 minuto). Requiere rol analista o admin.
   *     tags: [Candidatos]
   *     security:
   *       - bearerAuth: []
   *     parameters:
   *       - name: id
   *         in: path
   *         required: true
   *         description: ID único del candidato
   *         schema:
   *           type: integer
   *           minimum: 1
   *         example: 1
   *     responses:
   *       '200':
   *         description: Entrevista completada, estado actualizado a 'entrevistado'
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/Candidate'
   *             examples:
   *               success:
   *                 summary: Entrevista completada
   *                 value:
   *                   id: 1
   *                   rut: "12.345.678-9"
   *                   nombre: "Juan"
   *                   email: "juan.perez@email.com"
   *                   estado: "entrevistado"
   *                   fecha_reunion: "2024-01-20T10:00:00.000Z"
   *                   updatedAt: "2024-01-20T11:30:00.000Z"
   *       '400':
   *         description: La entrevista aún no ha finalizado o no hay fecha programada
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
   *             examples:
   *               no_fecha:
   *                 summary: Sin fecha de entrevista
   *                 value:
   *                   error: "El candidato no tiene fecha de entrevista programada"
   *               not_finished:
   *                 summary: Entrevista no finalizada
   *                 value:
   *                   error: "La entrevista aún no ha finalizado"
   *                   fechaReunion: "2024-01-20T10:00:00.000Z"
   *                   bufferEnd: "2024-01-20T10:01:00.000Z"
   *       '401':
   *         $ref: '#/components/responses/UnauthorizedError'
   *       '403':
   *         $ref: '#/components/responses/ForbiddenError'
   *       '404':
   *         $ref: '#/components/responses/NotFoundError'
   *       '500':
   *         $ref: '#/components/responses/InternalServerError'
   */
  app.post('/api/candidatos/:id/complete-interview', verifyToken, requireRole('analista', 'admin'), async (req, res) => {
    try {
      const { id } = req.params;

      // Get candidate
      const candidateResult = await pool.query(
        'SELECT * FROM candidatos WHERE id = $1',
        [id]
      );

      if (candidateResult.rows.length === 0) {
        return res.status(404).json({ error: 'Candidato no encontrado' });
      }

      const candidate = candidateResult.rows[0];

      // Check if fecha_reunion exists and has passed (with 1 minute buffer)
      if (!candidate.fecha_reunion) {
        return res.status(400).json({ error: 'El candidato no tiene fecha de entrevista programada' });
      }

      const fechaReunion = new Date(candidate.fecha_reunion);
      const now = new Date();
      const bufferMs = 60 * 1000; // 1 minute buffer

      if (now < new Date(fechaReunion.getTime() + bufferMs)) {
        return res.status(400).json({
          error: 'La entrevista aún no ha finalizado',
          fechaReunion: fechaReunion.toISOString(),
          bufferEnd: new Date(fechaReunion.getTime() + bufferMs).toISOString()
        });
      }

      // Update candidate estado to 'entrevistado'
      const result = await pool.query(
        `UPDATE candidatos SET estado = 'entrevistado' WHERE id = $1 RETURNING *`,
        [id]
      );

      res.json(result.rows[0]);
    } catch (error) {
      console.error('Error al completar entrevista:', error);
      res.status(500).json({ error: getErrorMessage(error) });
    }
  });

  /**
   * @openapi
   * /api/candidatos/{id}:
   *   put:
   *     summary: Actualizar un candidato
   *     description: Actualiza los datos de un candidato existente. Permite actualización parcial de campos y subida opcional de CV via multipart/form-data (campo 'cv'). Requiere rol analista o admin.
   *     tags: [Candidatos]
   *     security:
   *       - bearerAuth: []
   *     parameters:
   *       - name: id
   *         in: path
   *         required: true
   *         description: ID único del candidato
   *         schema:
   *           type: integer
   *           minimum: 1
   *         example: 1
   *     requestBody:
   *       required: true
   *       content:
   *         multipart/form-data:
   *           schema:
   *             type: object
   *             properties:
   *               nombre:
   *                 type: string
   *                 maxLength: 100
   *                 example: 'Juan Carlos'
   *               email:
   *                 type: string
   *                 format: email
   *                 example: 'juan.carlos@email.com'
   *               cargo:
   *                 type: string
   *                 maxLength: 100
   *                 nullable: true
   *                 example: 'Senior DevOps Engineer'
   *               familia_cargo:
   *                 type: string
   *                 maxLength: 100
   *                 nullable: true
   *                 example: 'Tecnología'
   *               rut:
   *                 type: string
   *                 pattern: '^\\d{1,2}\\.\\d{3}\\.\\d{3}[-][0-9kK]{1}$'
   *                 description: RUT chileno con formato XX.XXX.XXX-X
   *                 example: '12.345.678-9'
   *               comentarios:
   *                 type: string
   *                 maxLength: 2000
   *                 nullable: true
   *                 example: 'Actualizado: candidato con certificación AWS'
   *               fecha_reunion:
   *                 type: string
   *                 format: date-time
   *                 nullable: true
   *                 description: Fecha programada para la entrevista
   *                 example: '2024-01-25T10:00:00-03:00'
   *               cv:
   *                 type: string
   *                 format: binary
   *                 description: Nuevo archivo CV (PDF, DOC, DOCX - máx 5MB)
   *     responses:
   *       '200':
   *         description: Candidato actualizado exitosamente
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/Candidate'
   *             examples:
   *               success:
   *                 summary: Candidato actualizado
   *                 value:
   *                   id: 1
   *                   rut: "12.345.678-9"
   *                   nombre: "Juan Carlos"
   *                   email: "juan.carlos@email.com"
   *                   cargo: "Senior DevOps Engineer"
   *                   familia_cargo: "Tecnología"
   *                   estado: "entrevistado"
   *                   fecha_reunion: "2024-01-25T10:00:00.000Z"
   *                   cv_url: "https://drive.google.com/file/d/abc123/view"
   *                   updatedAt: "2024-01-20T11:30:00.000Z"
   *       '400':
   *         $ref: '#/components/responses/ValidationError'
   *       '401':
   *         $ref: '#/components/responses/UnauthorizedError'
   *       '403':
   *         $ref: '#/components/responses/ForbiddenError'
   *       '404':
   *         $ref: '#/components/responses/NotFoundError'
   *       '409':
   *         $ref: '#/components/responses/ConflictError'
   *       '500':
   *         $ref: '#/components/responses/InternalServerError'
   */
  app.put('/api/candidatos/:id', verifyToken, requireRole('analista', 'admin'), async (req, res) => {
    try {
      const { id } = req.params;
      const { nombre, email, cargo, familia_cargo, rut, comentarios, fecha_reunion } = req.body;

      // Get current candidate data for Drive upload
      const candidateResult = await pool.query('SELECT * FROM candidatos WHERE id = $1', [id]);
      if (candidateResult.rows.length === 0) {
        return res.status(404).json({ error: 'Candidato no encontrado' });
      }
      const currentCandidate = candidateResult.rows[0];

      // Handle file upload to Google Drive
      let driveFileId = null;
      if (req.files && req.files.cv) {
        const cvFile = Array.isArray(req.files.cv) ? req.files.cv[0] : req.files.cv;
        try {
          const candidateData = {
            id,
            rut: rut?.trim() || currentCandidate.rut,
            nombre: nombre || currentCandidate.nombre,
            email: email || currentCandidate.email,
            cargo: cargo || currentCandidate.cargo,
            familia_cargo: familia_cargo || currentCandidate.familia_cargo,
          };
          driveFileId = await saveCVFile(cvFile, candidateData);
        } catch (fileError) {
          console.error('Error uploading CV to Drive:', fileError);
          // Don't fail the request
        }
      }

      const updates = [];
      const values = [];
      let paramIndex = 1;

      if (nombre !== undefined) {
        updates.push(`nombre = $${paramIndex++}`);
        values.push(nombre);
      }
      if (email !== undefined) {
        updates.push(`email = $${paramIndex++}`);
        values.push(email);
      }
      if (cargo !== undefined) {
        updates.push(`cargo = $${paramIndex++}`);
        values.push(cargo);
      }
      if (familia_cargo !== undefined) {
        updates.push(`familia_cargo = $${paramIndex++}`);
        values.push(familia_cargo);
      }
      if (rut !== undefined) {
        updates.push(`rut = $${paramIndex++}`);
        values.push(rut.trim());
      }
      if (comentarios !== undefined) {
        updates.push(`comentarios = $${paramIndex++}`);
        values.push(comentarios);
      }
      if (fecha_reunion !== undefined) {
        updates.push(`fecha_reunion = $${paramIndex++}`);
        values.push(fecha_reunion);
      }
      if (driveFileId !== null) {
        updates.push(`cv_url = $${paramIndex++}, drive_cv_file_id = $${paramIndex++}`);
        values.push(driveFileId, driveFileId);
      }

      if (updates.length === 0) {
        return res.status(400).json({ error: 'No hay campos para actualizar' });
      }

      values.push(id); // for WHERE clause

      const result = await pool.query(
        `UPDATE candidatos SET ${updates.join(', ')} WHERE id = $${paramIndex} RETURNING *`,
        values
      );

      if (result.rows.length === 0) {
        return res.status(404).json({ error: 'Candidato no encontrado' });
      }

      res.json(result.rows[0]);
    } catch (error) {
      console.error('Error al actualizar candidato:', error);
      if (error.code === '23505') {
        const field = error.constraint?.includes('rut') ? 'RUT' : 'email';
        return res.status(409).json({ error: `El ${field} ya está registrado` });
      }
      res.status(500).json({ error: getErrorMessage(error) });
    }
  });

  /**
   * @openapi
   * /api/candidatos/{id}/cancel:
   *   post:
   *     summary: Cancelar entrevista de un candidato
   *     description: Cancela la entrevista programada de un candidato, limpia la fecha de reunión y agrega la razón de cancelación a los comentarios. Envía email de notificación al candidato y elimina el evento de Google Calendar si existe. Requiere rol analista o admin.
   *     tags: [Candidatos]
   *     security:
   *       - bearerAuth: []
   *     parameters:
   *       - name: id
   *         in: path
   *         required: true
   *         description: ID único del candidato
   *         schema:
   *           type: integer
   *           minimum: 1
   *         example: 1
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required: [reason]
   *             properties:
   *               reason:
   *                 type: string
   *                 minLength: 1
   *                 maxLength: 2000
   *                 description: Razón de la cancelación
   *                 example: 'El candidato no cumple con los requisitos técnicos mínimos'
   *     responses:
   *       '200':
   *         description: Entrevista cancelada exitosamente
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 success:
   *                   type: boolean
   *                   example: true
   *                 message:
   *                   type: string
   *                   example: 'Entrevista cancelada correctamente'
   *                 candidate:
   *                   $ref: '#/components/schemas/Candidate'
   *             examples:
   *               success:
   *                 summary: Entrevista cancelada
   *                 value:
   *                   success: true
   *                   message: "Entrevista cancelada correctamente"
   *                   candidate:
   *                     id: 1
   *                     rut: "12.345.678-9"
   *                     nombre: "Juan"
   *                     email: "juan.perez@email.com"
   *                     fecha_reunion: null
   *                     comentarios: "Comentarios previos\n\n[CANCELADO - 20/01/2024, 15:30:00]: El candidato no cumple con los requisitos técnicos mínimos"
   *       '400':
   *         $ref: '#/components/responses/ValidationError'
   *       '401':
   *         $ref: '#/components/responses/UnauthorizedError'
   *       '403':
   *         $ref: '#/components/responses/ForbiddenError'
   *       '404':
   *         $ref: '#/components/responses/NotFoundError'
   *       '500':
   *         $ref: '#/components/responses/InternalServerError'
   */
  app.post('/api/candidatos/:id/cancel', verifyToken, requireRole('analista', 'admin'), async (req, res) => {
    try {
      const { id } = req.params;
      const { reason } = req.body;

      if (!reason || !reason.trim()) {
        return res.status(400).json({ error: 'La razón de cancelación es obligatoria' });
      }

      // Get candidate info before updating
      const candidateResult = await pool.query(
        'SELECT * FROM candidatos WHERE id = $1',
        [id]
      );

      if (candidateResult.rows.length === 0) {
        return res.status(404).json({ error: 'Candidato no encontrado' });
      }

      const candidate = candidateResult.rows[0];

      // Update candidate: clear interview date and add cancellation reason to comments
      const cancellationNote = `\n\n[CANCELADO - ${new Date().toLocaleString('es-CL')}]: ${reason.trim()}`;
      const updatedComments = (candidate.comentarios || '') + cancellationNote;

      const result = await pool.query(
        `UPDATE candidatos
         SET fecha_reunion = NULL, comentarios = $1
         WHERE id = $2
         RETURNING *`,
        [updatedComments, id]
      );

      // Send cancellation email to candidate
      try {
        const { emailService } = await loadServices();
        await emailService.send({
          to: candidate.email,
          subject: 'Entrevista cancelada - AquaChile',
          html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
              <h2 style="color: #dc2626;">Entrevista cancelada</h2>
              <p>Estimado/a <strong>${candidate.nombre}</strong>,</p>
              <p>Le informamos que su entrevista programada para el ${candidate.fecha_reunion ? new Date(candidate.fecha_reunion).toLocaleString('es-CL') : 'la fecha acordada'} ha sido <strong>cancelada</strong>.</p>
              <div style="background: #fef2f2; border: 1px solid #fecaca; border-radius: 8px; padding: 16px; margin: 16px 0;">
                <strong>Razón de la cancelación:</strong>
                <p style="margin: 8px 0 0; color: #991b1b;">${reason.trim()}</p>
              </div>
              <p>Si tiene alguna duda, puede contactarnos respondiendo a este correo.</p>
              <hr style="margin: 24px 0; border-color: #e5e7eb;">
              <p style="color: #6b7280; font-size: 12px;">AquaChile - Sistema de Gestión de Entrevistas</p>
            </div>
          `,
        });
        console.log('[DEBUG] Cancellation email sent to:', candidate.email);
      } catch (emailError) {
        console.error('[ERROR] Failed to send cancellation email:', emailError);
        // Don't fail the request if email fails
      }

      // Delete Google Calendar event if exists
      if (candidate.calendar_event_id) {
        try {
          const { calendarService } = await loadServices();
          await calendarService.deleteEvent(candidate.calendar_event_id);
          console.log('[DEBUG] Calendar event deleted:', candidate.calendar_event_id);
        } catch (calendarError) {
          console.error('[ERROR] Failed to delete calendar event:', calendarError);
          // Don't fail the request if calendar deletion fails
        }
      }

      res.json({ success: true, message: 'Entrevista cancelada correctamente', candidate: result.rows[0] });
    } catch (error) {
      console.error('Error al cancelar entrevista:', error);
      res.status(500).json({ error: getErrorMessage(error) });
    }
  });

  // ============================================
  // ENDPOINTS SOLICITUDES
  // ============================================

  /**
   * @openapi
   * /api/solicitudes:
   *   get:
   *     summary: Listar todas las solicitudes de jefatura
   *     description: Obtiene la lista completa de solicitudes de contratación con información del candidato asociado
   *     tags:
   *       - Solicitudes
   *     security:
   *       - bearerAuth: []
   *     responses:
   *       '200':
   *         description: Lista de solicitudes obtenida exitosamente
   *         content:
   *           application/json:
   *             schema:
   *               type: array
   *               items:
   *                 type: object
   *                 properties:
   *                   id:
   *                     type: integer
   *                     example: 1
   *                   candidato_id:
   *                     type: integer
   *                     example: 5
   *                   analista_id:
   *                     type: integer
   *                     example: 2
   *                   usuario_id:
   *                     type: integer
   *                     example: 2
   *                   cargo_postulado:
   *                     type: string
   *                     example: "Ingeniero DevOps Senior"
   *                   unidad:
   *                     type: string
   *                     example: "Tecnología"
   *                   ubicacion:
   *                     type: string
   *                     example: "Santiago, Región Metropolitana"
   *                   estado:
   *                     type: string
   *                     enum: [Pendiente, En Proceso, Completado, Finalizada, Rechazado]
   *                     example: "Pendiente"
   *                   fecha_solicitud:
   *                     type: string
   *                     format: date-time
   *                     example: "2024-01-15T10:30:00.000Z"
   *                   observaciones:
   *                     type: string
   *                     nullable: true
   *                     example: "Urgente por proyecto nuevo"
   *                   candidato_nombre:
   *                     type: string
   *                     example: "Juan Pérez"
   *                   candidato_correo:
   *                     type: string
   *                     format: email
   *                     example: "juan.perez@email.com"
   *       '401':
   *         $ref: '#/components/responses/UnauthorizedError'
   *       '403':
   *         $ref: '#/components/responses/ForbiddenError'
   *       '500':
   *         $ref: '#/components/responses/InternalServerError'
   */
  app.get('/api/solicitudes', verifyToken, requireRole('analista', 'evaluador', 'admin'), async (req, res) => {
    try {
      const result = await pool.query(`
        SELECT
          s.id,
          s.candidato_id,
          s.analista_id,
          s.usuario_id,
          s.cargo_postulado,
          s.unidad,
          s.ubicacion,
          s.estado,
          s.fecha_solicitud,
          s.observaciones,
          c.nombre as candidato_nombre,
          c.email as candidato_correo
        FROM solicitudes s
        LEFT JOIN candidatos c ON s.candidato_id = c.id
        ORDER BY s.fecha_solicitud DESC
      `);
      res.json(result.rows);
    } catch (error) {
      console.error('Error al obtener solicitudes:', error);
      const message = getErrorMessage(error);
      res.status(500).json({ error: message });
    }
  });

  /**
   * @openapi
   * /api/solicitudes/{id}:
   *   put:
   *     summary: Actualizar estado de una solicitud
   *     description: Actualiza el estado de una solicitud de jefatura existente. Solo se permite cambiar el campo 'estado'.
   *     tags:
   *       - Solicitudes
   *     security:
   *       - bearerAuth: []
   *     parameters:
   *       - name: id
   *         in: path
   *         required: true
   *         description: ID de la solicitud
   *         schema:
   *           type: integer
   *           example: 1
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required:
   *               - estado
   *             properties:
   *               estado:
   *                 type: string
   *                 enum: [Pendiente, En Proceso, Completado, Finalizada, Rechazado]
   *                 description: Nuevo estado de la solicitud
   *                 example: "En Proceso"
   *     responses:
   *       '200':
   *         description: Solicitud actualizada exitosamente
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 id:
   *                   type: integer
   *                   example: 1
   *                 candidato_id:
   *                   type: integer
   *                   example: 5
   *                 analista_id:
   *                   type: integer
   *                   example: 2
   *                 usuario_id:
   *                   type: integer
   *                   example: 2
   *                 cargo_postulado:
   *                   type: string
   *                   example: "Ingeniero DevOps Senior"
   *                 unidad:
   *                   type: string
   *                   example: "Tecnología"
   *                 ubicacion:
   *                   type: string
   *                   example: "Santiago, Región Metropolitana"
   *                 estado:
   *                   type: string
   *                   enum: [Pendiente, En Proceso, Completado, Finalizada, Rechazado]
   *                   example: "En Proceso"
   *                 fecha_solicitud:
   *                   type: string
   *                   format: date-time
   *                   example: "2024-01-15T10:30:00.000Z"
   *                 observaciones:
   *                   type: string
   *                   nullable: true
   *                   example: "Urgente por proyecto nuevo"
   *       '400':
   *         $ref: '#/components/responses/BadRequestError'
   *       '401':
   *         $ref: '#/components/responses/UnauthorizedError'
   *       '403':
   *         $ref: '#/components/responses/ForbiddenError'
   *       '404':
   *         $ref: '#/components/responses/NotFoundError'
   *       '500':
   *         $ref: '#/components/responses/InternalServerError'
   */
  app.put('/api/solicitudes/:id', verifyToken, requireRole('analista', 'evaluador', 'admin'), async (req, res) => {
    try {
      const { id } = req.params;
      const { estado } = req.body;

      // Estados válidos según schema.sql CHECK constraint
      const validEstados = ['Pendiente', 'En Proceso', 'Completado', 'Finalizada', 'Rechazado'];
      if (!validEstados.includes(estado)) {
        return res.status(400).json({
          error: 'Estado inválido',
          validEstados
        });
      }

      const result = await pool.query(
        `UPDATE solicitudes SET estado = $1 WHERE id = $2 RETURNING *`,
        [estado, id]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({ error: 'Solicitud no encontrada' });
      }

      res.json(result.rows[0]);
    } catch (error) {
      console.error('Error al actualizar solicitud:', error);
      res.status(500).json({ error: error.message });
    }
  });

  /**
   * @openapi
   * /api/solicitudes/{id}:
   *   delete:
   *     summary: Eliminar una solicitud
   *     description: Elimina permanentemente una solicitud de jefatura por su ID
   *     tags:
   *       - Solicitudes
   *     security:
   *       - bearerAuth: []
   *     parameters:
   *       - name: id
   *         in: path
   *         required: true
   *         description: ID de la solicitud a eliminar
   *         schema:
   *           type: integer
   *           example: 1
   *     responses:
   *       '200':
   *         description: Solicitud eliminada exitosamente
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 success:
   *                   type: boolean
   *                   example: true
   *                 message:
   *                   type: string
   *                   example: "Solicitud eliminada correctamente"
   *       '401':
   *         $ref: '#/components/responses/UnauthorizedError'
   *       '403':
   *         $ref: '#/components/responses/ForbiddenError'
   *       '404':
   *         $ref: '#/components/responses/NotFoundError'
   *       '500':
   *         $ref: '#/components/responses/InternalServerError'
   */
  app.delete('/api/solicitudes/:id', verifyToken, requireRole('analista', 'evaluador', 'admin'), async (req, res) => {
    try {
      const { id } = req.params;
      const result = await pool.query(
        'DELETE FROM solicitudes WHERE id = $1 RETURNING *',
        [id]
      );
      if (result.rows.length === 0) {
        return res.status(404).json({ error: 'Solicitud no encontrada' });
      }
      res.json({ success: true, message: 'Solicitud eliminada correctamente' });
    } catch (error) {
      console.error('Error al eliminar solicitud:', error);
      res.status(500).json({ error: getErrorMessage(error) });
    }
  });

  /**
   * @openapi
   * /api/solicitudes:
   *   post:
   *     summary: Crear nueva solicitud de jefatura
   *     description: Crea una nueva solicitud de contratación para un candidato que ya ha sido entrevistado (estado 'entrevistado'). Requiere rol analista o admin.
   *     tags:
   *       - Solicitudes
   *     security:
   *       - bearerAuth: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required:
   *               - candidato_id
   *               - analista_id
   *               - cargo_postulado
   *             properties:
   *               candidato_id:
   *                 type: integer
   *                 description: ID del candidato (debe tener estado 'entrevistado')
   *                 example: 5
   *               analista_id:
   *                 type: integer
   *                 description: ID del analista que crea la solicitud
   *                 example: 2
   *               usuario_id:
   *                 type: integer
   *                 description: ID del usuario responsable (opcional, por defecto analista_id)
   *                 example: 2
   *               cargo_postulado:
   *                 type: string
   *                 description: Cargo al que postula el candidato
   *                 example: "Ingeniero DevOps Senior"
   *               unidad:
   *                 type: string
   *                 description: Unidad organizacional
   *                 example: "Tecnología"
   *               ubicacion:
   *                 type: string
   *                 description: Ubicación del cargo
   *                 example: "Santiago, Región Metropolitana"
   *               observaciones:
   *                 type: string
   *                 description: Observaciones adicionales
   *                 example: "Urgente por proyecto nuevo"
   *     responses:
   *       '201':
   *         description: Solicitud creada exitosamente
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 id:
   *                   type: integer
   *                   example: 1
   *                 candidato_id:
   *                   type: integer
   *                   example: 5
   *                 analista_id:
   *                   type: integer
   *                   example: 2
   *                 usuario_id:
   *                   type: integer
   *                   example: 2
   *                 cargo_postulado:
   *                   type: string
   *                   example: "Ingeniero DevOps Senior"
   *                 unidad:
   *                   type: string
   *                   example: "Tecnología"
   *                 ubicacion:
   *                   type: string
   *                   example: "Santiago, Región Metropolitana"
   *                 estado:
   *                   type: string
   *                   enum: [Pendiente, En Proceso, Completado, Finalizada, Rechazado]
   *                   example: "Pendiente"
   *                 fecha_solicitud:
   *                   type: string
   *                   format: date-time
   *                   example: "2024-01-15T10:30:00.000Z"
   *                 observaciones:
   *                   type: string
   *                   nullable: true
   *                   example: "Urgente por proyecto nuevo"
   *       '400':
   *         $ref: '#/components/responses/BadRequestError'
   *       '401':
   *         $ref: '#/components/responses/UnauthorizedError'
   *       '403':
   *         $ref: '#/components/responses/ForbiddenError'
   *       '404':
   *         $ref: '#/components/responses/NotFoundError'
   *       '409':
   *         $ref: '#/components/responses/ConflictError'
   *       '500':
   *         $ref: '#/components/responses/InternalServerError'
   */
  app.post('/api/solicitudes', verifyToken, requireRole('analista', 'admin'), async (req, res) => {
    try {
      const { candidato_id, analista_id, usuario_id, cargo_postulado, unidad, ubicacion, observaciones } = req.body;

      // Validaciones básicas
      if (!candidato_id || !analista_id || !cargo_postulado) {
        return res.status(400).json({
          error: 'Campos obligatorios: candidato_id, analista_id, cargo_postulado'
        });
      }

      // Validate candidate exists and has estado = 'entrevistado'
      const candidateResult = await pool.query(
        `SELECT id, nombre, estado FROM candidatos WHERE id = $1`,
        [candidato_id]
      );

      if (candidateResult.rows.length === 0) {
        return res.status(404).json({ error: 'Candidato no encontrado' });
      }

      const candidate = candidateResult.rows[0];
      if (candidate.estado !== 'entrevistado') {
        return res.status(400).json({
          error: `El candidato debe tener estado 'entrevistado' para crear una solicitud. Estado actual: ${candidate.estado || 'Nuevo'}`
        });
      }

      // Check if candidate already has a pending or in-progress solicitud
      const existingSolicitudResult = await pool.query(
        `SELECT id, estado FROM solicitudes WHERE candidato_id = $1 AND estado IN ('Pendiente', 'En Proceso')`,
        [candidato_id]
      );

      if (existingSolicitudResult.rows.length > 0) {
        const existing = existingSolicitudResult.rows[0];
        return res.status(400).json({
          error: `El candidato ya tiene una solicitud en estado '${existing.estado}' (ID: ${existing.id})`
        });
      }

      const result = await pool.query(
        `INSERT INTO solicitudes (candidato_id, analista_id, usuario_id, cargo_postulado, unidad, ubicacion, observaciones)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING *`,
        [candidato_id, analista_id, usuario_id || analista_id, cargo_postulado, unidad, ubicacion, observaciones]
      );

      res.status(201).json(result.rows[0]);
    } catch (error) {
      console.error('Error al crear solicitud:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // ============================================
  // ENDPOINTS USUARIOS
  // ============================================

  /**
   * @openapi
   * /api/usuarios:
   *   get:
   *     summary: Listar todos los usuarios
   *     description: Obtiene la lista completa de usuarios del sistema. Requiere rol admin o analista.
   *     tags:
   *       - Usuarios
   *     security:
   *       - bearerAuth: []
   *     responses:
   *       '200':
   *         description: Lista de usuarios obtenida exitosamente
   *         content:
   *           application/json:
   *             schema:
   *               type: array
   *               items:
   *                 $ref: '#/components/schemas/Usuario'
   *             example:
   *               - id: 1
   *                 email: "admin@aquachile.cl"
   *                 nombre: "Juan"
   *                 apellido: "Pérez"
   *                 nombreCompleto: "Juan Pérez"
   *                 rol: "admin"
   *                 telefono: "+56912345678"
   *                 activo: true
   *                 createdAt: "2024-01-01T00:00:00.000Z"
   *                 updatedAt: "2024-01-15T10:30:00.000Z"
   *       '401':
   *         $ref: '#/components/responses/UnauthorizedError'
   *       '403':
   *         $ref: '#/components/responses/ForbiddenError'
   *       '500':
   *         $ref: '#/components/responses/InternalServerError'
   */
  // GET /api/usuarios - Listar usuarios (analistas también necesitan ver usuarios para crear solicitudes)
  app.get('/api/usuarios', verifyToken, requireRole('admin', 'analista'), async (req, res) => {
    try {
      const result = await pool.query('SELECT * FROM usuarios ORDER BY nombre');
      res.json(result.rows);
    } catch (error) {
      console.error('Error al obtener usuarios:', error);
      res.status(500).json({ error: error.message });
    }
  });

  /**
   * @openapi
   * /api/usuarios:
   *   post:
   *     summary: Crear un nuevo usuario
   *     description: Crea un nuevo usuario en el sistema. Requiere rol admin.
   *     tags:
   *       - Usuarios
   *     security:
   *       - bearerAuth: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/UsuarioInput'
   *           example:
   *             nombre: "Juan"
   *             apellido: "Pérez"
   *             correo: "juan.perez@aquachile.cl"
   *             rol: "analista"
   *             telefono: "+56912345678"
   *             password: "Password123!"
   *             activo: true
   *     responses:
   *       '201':
   *         description: Usuario creado exitosamente
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/Usuario'
   *             example:
   *               id: 5
   *               nombre: "Juan"
   *               apellido: "Pérez"
   *               correo: "juan.perez@aquachile.cl"
   *               rol: "analista"
   *               telefono: "+56912345678"
   *               activo: true
   *               createdAt: "2024-01-15T10:30:00.000Z"
   *               updatedAt: "2024-01-15T10:30:00.000Z"
   *       '400':
   *         $ref: '#/components/responses/ValidationError'
   *       '401':
   *         $ref: '#/components/responses/UnauthorizedError'
   *       '403':
   *         $ref: '#/components/responses/ForbiddenError'
   *       '409':
   *         $ref: '#/components/responses/ConflictError'
   *       '500':
   *         $ref: '#/components/responses/InternalServerError'
   */
  // POST /api/usuarios - Crear usuario
  app.post('/api/usuarios', verifyToken, requireRole('admin'), async (req, res) => {
    try {
      const { nombre, correo, rol } = req.body;

      const result = await pool.query(
        `INSERT INTO usuarios (nombre, correo, rol) VALUES ($1, $2, $3) RETURNING *`,
        [nombre, correo, rol]
      );

      res.status(201).json(result.rows[0]);
    } catch (error) {
      console.error('Error al crear usuario:', error);
      res.status(500).json({ error: error.message });
    }
  });

  /**
   * @openapi
   * /api/health:
   *   get:
   *     summary: Verificar estado de la API
   *     description: Endpoint público para comprobar que el servicio está funcionando correctamente. No requiere autenticación.
   *     tags: [Health]
   *     responses:
   *       '200':
   *         description: Servicio operativo
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 status:
   *                   type: string
   *                   enum: [ok]
   *                   example: 'ok'
   *                 timestamp:
   *                   type: string
   *                   format: date-time
   *                   description: Timestamp ISO 8601 de la respuesta
   *                   example: '2024-01-15T10:30:00.000Z'
   *             example:
   *               status: 'ok'
   *               timestamp: '2024-01-15T10:30:00.000Z'
   *       '500':
   *         description: Error interno del servidor
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
   *             example:
   *               error: 'Error interno'
   */
  // Health check
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  // ============================================
  // GOOGLE SERVICES ROUTES (Email, Calendar, Drive)
  // ============================================
  registerGoogleRoutes(app, pool);

  // ============================================
  // ENDPOINT IA - Preguntas de entrevista
  // ============================================

  /**
   * @openapi
   * /api/ia/preguntas-entrevista:
   *   post:
   *     summary: Generar preguntas de entrevista personalizadas con IA
   *     description: Genera un conjunto de preguntas de entrevista adaptadas al cargo, familia de cargo y unidad de la solicitud especificada. Requiere autenticación y rol analista o admin.
   *     tags: [IA]
   *     security:
   *       - bearerAuth: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required:
   *               - solicitud_id
   *             properties:
   *               solicitud_id:
   *                 type: integer
   *                 minimum: 1
   *                 description: ID de la solicitud de jefatura para la cual generar preguntas
   *                 example: 15
   *           example:
   *             solicitud_id: 15
   *     responses:
   *       '200':
   *         description: Preguntas generadas exitosamente
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 preguntas:
   *                   type: array
   *                   items:
   *                     type: object
   *                     properties:
   *                       categoria:
   *                         type: string
   *                         enum: [tecnica, comportamental, situacional, cultural, idiomas]
   *                         example: "tecnica"
   *                       pregunta:
   *                         type: string
   *                         example: "¿Cómo diseñarías una arquitectura escalable para un sistema de alta disponibilidad?"
   *                       objetivo:
   *                         type: string
   *                         example: "Evaluar conocimientos de arquitectura de sistemas distribuidos"
   *                       peso:
   *                         type: number
   *                         minimum: 1
   *                         maximum: 5
   *                         example: 5
   *                 meta:
   *                   type: object
   *                   properties:
   *                     cargo:
   *                       type: string
   *                       example: "Ingeniero DevOps Senior"
   *                     familia_cargo:
   *                       type: string
   *                       example: "Tecnología"
   *                     unidad:
   *                       type: string
   *                       example: "Infraestructura Cloud"
   *                     totalPreguntas:
   *                       type: integer
   *                       example: 12
   *             example:
   *               preguntas:
   *                 - categoria: "tecnica"
   *                   pregunta: "¿Cómo diseñarías una arquitectura escalable para un sistema de alta disponibilidad?"
   *                   objetivo: "Evaluar conocimientos de arquitectura de sistemas distribuidos"
   *                   peso: 5
   *                 - categoria: "comportamental"
   *                   pregunta: "Cuéntame de una vez que resolviste un incidente crítico en producción bajo presión."
   *                   objetivo: "Evaluar manejo de estrés y resolución de problemas"
   *                   peso: 4
   *               meta:
   *                 cargo: "Ingeniero DevOps Senior"
   *                 familia_cargo: "Tecnología"
   *                 unidad: "Infraestructura Cloud"
   *                 totalPreguntas: 12
   *       '400':
   *         $ref: '#/components/responses/ValidationError'
   *       '401':
   *         $ref: '#/components/responses/UnauthorizedError'
   *       '403':
   *         $ref: '#/components/responses/ForbiddenError'
   *       '404':
   *         $ref: '#/components/responses/NotFoundError'
   *       '500':
   *         $ref: '#/components/responses/InternalServerError'
   *       '502':
   *         description: Error en el servicio de IA
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
   *             example:
   *               error: "Error en el servicio de IA: Límite de tokens excedido"
   */
  // TODO(JWT): proteger con middleware de autenticación y rol
  app.post('/api/ia/preguntas-entrevista', verifyToken, requireRole('analista', 'admin'), async (req, res) => {
    try {
      const { solicitud_id } = req.body;

      // Validar solicitud_id: entero positivo
      if (!Number.isInteger(solicitud_id) || solicitud_id <= 0) {
        return res.status(400).json({ error: 'solicitud_id inválido' });
      }

      // Consultar solicitud con join para obtener cargo, unidad y familia_cargo
      const result = await pool.query(
        `SELECT s.cargo_postulado, s.unidad, c.familia_cargo
         FROM solicitudes s
         JOIN candidatos c ON c.id = s.candidato_id
         WHERE s.id = $1`,
        [solicitud_id]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({ error: 'Solicitud no encontrada' });
      }

      const { cargo_postulado, unidad, familia_cargo } = result.rows[0];

      // Llamar al servicio de IA
      const data = await generarPreguntasEntrevista({
        cargo: cargo_postulado,
        familia: familia_cargo,
        unidad: unidad || ''
      });

      res.json(data);
    } catch (error) {
      console.error('Error en /api/ia/preguntas-entrevista:', error);

      if (error instanceof AiError) {
        return res.status(error.status).json({ error: error.message });
      }

      res.status(500).json({ error: 'Error interno del servidor' });
    }
  });

  // ENDPOINT IA - Análisis de CV para potencial de candidato
  // ============================================

  /**
   * @openapi
   * /api/ia/analizar-cv:
   *   post:
   *     summary: Analizar CV de candidato con IA para evaluar potencial
   *     description: Extrae el texto del CV del candidato (desde archivo local o Google Drive) y utiliza IA para analizar su potencial para el cargo, considerando competencias técnicas, experiencia, formación y encaje cultural. Requiere autenticación y rol analista o admin.
   *     tags: [IA]
   *     security:
   *       - bearerAuth: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required:
   *               - candidato_id
   *             properties:
   *               candidato_id:
   *                 type: integer
   *                 minimum: 1
   *                 description: ID del candidato cuyo CV se analizará
   *                 example: 42
   *           example:
   *             candidato_id: 42
   *     responses:
   *       '200':
   *         description: Análisis completado exitosamente
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 resumen_ejecutivo:
   *                   type: string
   *                   description: Resumen ejecutivo del análisis de potencial
   *                   example: "Candidato con 8 años de experiencia en DevOps y Cloud. Fuerte perfil técnico en AWS, Kubernetes y CI/CD. Experiencia liderando migraciones complejas. Buen encaje cultural para equipos ágiles."
   *                 competencias:
   *                   type: array
   *                   items:
   *                     type: object
   *                     properties:
   *                       nombre:
   *                         type: string
   *                         example: "Cloud Architecture"
   *                       nivel:
   *                         type: string
   *                         enum: [basico, intermedio, avanzado, experto]
   *                         example: "avanzado"
   *                       evidencia:
   *                         type: string
   *                         example: "Diseñó arquitectura multi-AZ en AWS para 500+ servicios"
   *                       peso:
   *                         type: number
   *                         minimum: 1
   *                         maximum: 5
   *                         example: 5
   *                 fortalezas:
   *                   type: array
   *                   items:
   *                     type: string
   *                   example: ["Experiencia en migraciones enterprise", "Certificaciones AWS vigentes", "Liderazgo técnico comprobado"]
   *                 areas_mejora:
   *                   type: array
   *                   items:
   *                     type: string
   *                   example: ["Experiencia limitada en GCP", "Falta de experiencia en equipos >20 personas"]
   *                 encaje_cultural:
   *                   type: object
   *                   properties:
   *                     puntuacion:
   *                       type: number
   *                       minimum: 0
   *                       maximum: 100
   *                       example: 85
   *                     observaciones:
   *                       type: string
   *                       example: "Valores alineados con cultura de innovación y excelencia operacional"
   *                 puntaje_potencial:
   *                   type: number
   *                   minimum: 0
   *                   maximum: 100
   *                   description: Puntuación global de potencial (0-100)
   *                   example: 82
   *                 recomendacion:
   *                   type: string
   *                   enum: [muy_recomendado, recomendado, considerar_con_reservas, no_recomendado]
   *                   example: "recomendado"
   *                 meta:
   *                   type: object
   *                   properties:
   *                     candidato:
   *                       type: string
   *                       example: "María González"
   *                     cargo:
   *                       type: string
   *                       example: "Ingeniero DevOps Senior"
   *                     familia_cargo:
   *                       type: string
   *                       example: "Tecnología"
   *                     unidad:
   *                       type: string
   *                       example: "Infraestructura Cloud"
   *                     cv_fuente:
   *                       type: string
   *                       enum: [local, google_drive]
   *                       example: "google_drive"
   *             example:
   *               resumen_ejecutivo: "Candidato con 8 años de experiencia en DevOps y Cloud. Fuerte perfil técnico en AWS, Kubernetes y CI/CD. Experiencia liderando migraciones complejas. Buen encaje cultural para equipos ágiles."
   *               competencias:
   *                 - nombre: "Cloud Architecture"
   *                   nivel: "avanzado"
   *                   evidencia: "Diseñó arquitectura multi-AZ en AWS para 500+ servicios"
   *                   peso: 5
   *                 - nombre: "Kubernetes"
   *                   nivel: "experto"
   *                   evidencia: "Gestiona clusters EKS con 200+ nodos en producción"
   *                   peso: 5
   *                 - nombre: "CI/CD"
   *                   nivel: "avanzado"
   *                   evidencia: "Implementó pipelines GitLab CI para 50+ microservicios"
   *                   peso: 4
   *               fortalezas:
   *                 - "Experiencia en migraciones enterprise"
   *                 - "Certificaciones AWS vigentes"
   *                 - "Liderazgo técnico comprobado"
   *               areas_mejora:
   *                 - "Experiencia limitada en GCP"
   *                 - "Falta de experiencia en equipos >20 personas"
   *               encaje_cultural:
   *                 puntuacion: 85
   *                 observaciones: "Valores alineados con cultura de innovación y excelencia operacional"
   *               puntaje_potencial: 82
   *               recomendacion: "recomendado"
   *               meta:
   *                 candidato: "María González"
   *                 cargo: "Ingeniero DevOps Senior"
   *                 familia_cargo: "Tecnología"
   *                 unidad: "Infraestructura Cloud"
   *                 cv_fuente: "google_drive"
   *       '400':
   *         $ref: '#/components/responses/ValidationError'
   *       '401':
   *         $ref: '#/components/responses/UnauthorizedError'
   *       '403':
   *         $ref: '#/components/responses/ForbiddenError'
   *       '404':
   *         $ref: '#/components/responses/NotFoundError'
   *       '500':
   *         $ref: '#/components/responses/InternalServerError'
   *       '502':
   *         description: Error en el servicio de IA o CV sin texto extraíble
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
   *             examples:
   *               no_cv:
   *                 summary: Candidato sin CV
   *                 value:
   *                   error: "El candidato no tiene CV o el CV no tiene texto extraíble"
   *               ai_error:
   *                 summary: Error en servicio de IA
   *                 value:
   *                   error: "Error en el servicio de IA: Límite de tokens excedido"
   */
  app.post('/api/ia/analizar-cv', verifyToken, requireRole('analista', 'admin'), async (req, res) => {
    try {
      const { candidato_id } = req.body;

      // Validar candidato_id: entero positivo
      if (!Number.isInteger(candidato_id) || candidato_id <= 0) {
        return res.status(400).json({ error: 'candidato_id inválido' });
      }

      // Consultar candidato con su CV
      const result = await pool.query(
        `SELECT c.id, c.nombre, c.cargo, c.familia_cargo, c.cv_url, c.drive_cv_file_id
         FROM candidatos c
         WHERE c.id = $1`,
        [candidato_id]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({ error: 'Candidato no encontrado' });
      }

      const candidato = result.rows[0];

      // Obtener texto del CV
      let cvText = '';
      const isVercel = process.env.VERCEL === '1' || process.env.VERCEL === true;
      if (candidato.cv_url && !isVercel) {
        try {
          const fs = await import('fs');
          const path = await import('path');
          const cvPath = path.join(UPLOAD_DIR, candidato.cv_url);
          if (existsSync(cvPath)) {
            const fileBuffer = fs.readFileSync(cvPath);
            cvText = await extractTextFromPDF(fileBuffer);
          }
        } catch (pdfError) {
          console.warn('Error leyendo CV local:', pdfError.message);
        }
      } else if (isVercel && candidato.cv_url) {
        console.warn('Vercel: Saltando lectura de CV local (filesystem efímero). Usando Google Drive si está disponible.');
      }

      // Si no hay CV local, intentar desde Google Drive
      if (!cvText && candidato.drive_cv_file_id) {
        try {
          const { downloadFile } = await import('./services/drive.js');
          const driveResult = await downloadFile(candidato.drive_cv_file_id);
          if (driveResult.success && driveResult.content) {
            // Convertir stream a buffer
            const chunks = [];
            for await (const chunk of driveResult.content) {
              chunks.push(chunk);
            }
            const buffer = Buffer.concat(chunks);
            cvText = await extractTextFromPDF(buffer);
          }
        } catch (driveError) {
          console.warn('Error leyendo CV de Google Drive:', driveError.message);
        }
      }

      if (!cvText || cvText.trim().length < 50) {
        return res.status(400).json({ error: 'El candidato no tiene CV o el CV no tiene texto extraíble' });
      }

      // Obtener unidad de la solicitud más reciente del candidato
      const solicitudResult = await pool.query(
        `SELECT s.unidad FROM solicitudes s WHERE s.candidato_id = $1 ORDER BY s.fecha_solicitud DESC LIMIT 1`,
        [candidato_id]
      );
      const unidad = solicitudResult.rows[0]?.unidad || '';

      // Llamar al servicio de IA para análisis de potencial
      const data = await analizarCVPotencial({
        cvText,
        cargo: candidato.cargo,
        familiaCargo: candidato.familia_cargo,
        unidad,
        nombreCandidato: candidato.nombre
      });

      res.json(data);
    } catch (error) {
      console.error('Error en /api/ia/analizar-cv:', error);

      if (error instanceof AiError) {
        return res.status(error.status).json({ error: error.message });
      }

      res.status(500).json({ error: 'Error interno del servidor' });
    }
  });

  // ENDPOINT IA - Obtener mejor candidato por potencial
  // ============================================

  /**
   * @openapi
   * /api/ia/mejor-candidato:
   *   get:
   *     summary: Obtener el mejor candidato según análisis de potencial con IA
   *     description: Analiza los CVs de los 20 candidatos más recientes que tienen CV disponible (local o Google Drive) y retorna el candidato con mayor puntuación de potencial. Útil para jefatura para identificar rápidamente al candidato más prometedor. Requiere autenticación y rol analista o admin.
   *     tags: [IA]
   *     security:
   *       - bearerAuth: []
   *     responses:
   *       '200':
   *         description: Mejor candidato identificado (o null si no hay candidatos con CV)
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 mejorCandidato:
   *                   type: object
   *                   nullable: true
   *                   properties:
   *                     id:
   *                       type: integer
   *                       example: 42
   *                     nombre:
   *                       type: string
   *                       example: "María González"
   *                     cargo:
   *                       type: string
   *                       example: "Ingeniero DevOps Senior"
   *                     analisis:
   *                       type: object
   *                       properties:
   *                         resumen_ejecutivo:
   *                           type: string
   *                           example: "Candidato con 8 años de experiencia en DevOps y Cloud..."
   *                         competencias:
   *                           type: array
   *                           items:
   *                             type: object
   *                             properties:
   *                               nombre:
   *                                 type: string
   *                               nivel:
   *                                 type: string
   *                                 enum: [basico, intermedio, avanzado, experto]
   *                               evidencia:
   *                                 type: string
   *                               peso:
   *                                 type: number
   *                         fortalezas:
   *                           type: array
   *                           items:
   *                             type: string
   *                         areas_mejora:
   *                           type: array
   *                           items:
   *                             type: string
   *                         encaje_cultural:
   *                           type: object
   *                           properties:
   *                             puntuacion:
   *                               type: number
   *                             observaciones:
   *                               type: string
   *                         puntaje_potencial:
   *                           type: number
   *                           minimum: 0
   *                           maximum: 100
   *                           example: 82
   *                         recomendacion:
   *                           type: string
   *                           enum: [muy_recomendado, recomendado, considerar_con_reservas, no_recomendado]
   *                           example: "recomendado"
   *                         meta:
   *                           type: object
   *                           properties:
   *                             candidato:
   *                               type: string
   *                             cargo:
   *                               type: string
   *                             familia_cargo:
   *                               type: string
   *                             unidad:
   *                               type: string
   *                             cv_fuente:
   *                               type: string
   *                               enum: [local, google_drive]
   *                 mensaje:
   *                   type: string
   *                   nullable: true
   *                   example: "No hay candidatos con CV para analizar"
   *             examples:
   *               with_candidate:
   *                 summary: Mejor candidato encontrado
   *                 value:
   *                   mejorCandidato:
   *                     id: 42
   *                     nombre: "María González"
   *                     cargo: "Ingeniero DevOps Senior"
   *                     analisis:
   *                       resumen_ejecutivo: "Candidato con 8 años de experiencia en DevOps y Cloud..."
   *                       puntaje_potencial: 82
   *                       recomendacion: "recomendado"
   *               no_candidates:
   *                 summary: No hay candidatos con CV
   *                 value:
   *                   mejorCandidato: null
   *                   mensaje: "No hay candidatos con CV para analizar"
   *       '401':
   *         $ref: '#/components/responses/UnauthorizedError'
   *       '403':
   *         $ref: '#/components/responses/ForbiddenError'
   *       '500':
   *         $ref: '#/components/responses/InternalServerError'
   *       '502':
   *         description: Error en el servicio de IA durante el análisis en lote
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
   *             example:
   *               error: "Error en el servicio de IA: Límite de tokens excedido"
   */
  app.get('/api/ia/mejor-candidato', verifyToken, requireRole('analista', 'admin'), async (req, res) => {
    try {
      // Obtener candidatos que tienen CV y están en estado "Nuevo" o con solicitud pendiente
      const result = await pool.query(
        `SELECT c.id, c.nombre, c.cargo, c.familia_cargo, c.cv_url, c.drive_cv_file_id
         FROM candidatos c
         WHERE (c.cv_url IS NOT NULL OR c.drive_cv_file_id IS NOT NULL)
         ORDER BY c.created_at DESC
         LIMIT 20`
      );

      if (result.rows.length === 0) {
        return res.json({ mejorCandidato: null, mensaje: 'No hay candidatos con CV para analizar' });
      }

      let mejorCandidato = null;
      let mejorPuntaje = 0;

      // Analizar cada candidato (en producción esto se haría en batch o con caché)
      const isVercel = process.env.VERCEL === '1' || process.env.VERCEL === true;
      for (const candidato of result.rows) {
        try {
          let cvText = '';
          if (candidato.cv_url && !isVercel) {
            try {
              const fs = await import('fs');
              const path = await import('path');
              const cvPath = path.join(UPLOAD_DIR, candidato.cv_url);
              if (existsSync(cvPath)) {
                const fileBuffer = fs.readFileSync(cvPath);
                cvText = await extractTextFromPDF(fileBuffer);
              }
            } catch (pdfError) {
              console.warn('Error leyendo CV local:', pdfError.message);
            }
          } else if (isVercel && candidato.cv_url) {
            console.warn('Vercel: Saltando lectura de CV local (filesystem efímero).');
          }

          if (!cvText && candidato.drive_cv_file_id) {
            try {
              const { downloadFile } = await import('./services/drive.js');
              const driveResult = await downloadFile(candidato.drive_cv_file_id);
              if (driveResult.success && driveResult.content) {
                const chunks = [];
                for await (const chunk of driveResult.content) {
                  chunks.push(chunk);
                }
                const buffer = Buffer.concat(chunks);
                cvText = await extractTextFromPDF(buffer);
              }
            } catch (driveError) {
              console.warn('Error leyendo CV de Google Drive:', driveError.message);
            }
          }

          if (!cvText || cvText.trim().length < 50) continue;

          const solicitudResult = await pool.query(
            `SELECT s.unidad FROM solicitudes s WHERE s.candidato_id = $1 ORDER BY s.fecha_solicitud DESC LIMIT 1`,
            [candidato.id]
          );
          const unidad = solicitudResult.rows[0]?.unidad || '';

          const analisis = await analizarCVPotencial({
            cvText,
            cargo: candidato.cargo,
            familiaCargo: candidato.familia_cargo,
            unidad,
            nombreCandidato: candidato.nombre
          });

          if (analisis.puntaje_potencial > mejorPuntaje) {
            mejorPuntaje = analisis.puntaje_potencial;
            mejorCandidato = {
              id: candidato.id,
              nombre: candidato.nombre,
              cargo: candidato.cargo,
              analisis
            };
          }
        } catch (err) {
          console.warn(`Error analizando candidato ${candidato.id}:`, err.message);
        }
      }

      res.json({ mejorCandidato });
    } catch (error) {
      console.error('Error en /api/ia/mejor-candidato:', error);
      res.status(500).json({ error: 'Error interno del servidor' });
    }
  });

  // Exponer pool para que los tests puedan cerrarlo si lo inyectaron
  app.set('pool', pool);

  return app;
}