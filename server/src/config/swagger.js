import swaggerJsdoc from 'swagger-jsdoc';
import swaggerUi from 'swagger-ui-express';

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'AquaChile MVP - API REST',
      version: '1.0.0',
      description: `
        API para el Sistema de Gestión de Reclutamiento y Evaluación Psicolaboral de AquaChile.

        ## Funcionalidades principales:
        - **Autenticación**: JWT con roles (analista, evaluador, admin)
        - **Ofertas Laborales**: CRUD completo, publicación, filtrado público
        - **Postulaciones**: Formulario público + upload CV a Google Drive
        - **Candidatos**: Gestión interna + selección para entrevistas
        - **Solicitudes**: Flujo de evaluación psicolaboral (Pendiente → En Proceso → Finalizada)
        - **Evaluaciones**: Registro de resultados psicolaborales
        - **Dashboard**: Métricas y estadísticas

        ## Autenticación
        Usar el endpoint \`POST /api/auth/login\` para obtener token JWT.
        Incluir en header: \`Authorization: Bearer <token>\`
      `,
      contact: {
        name: 'Equipo AquaChile FSTK',
        email: 'dev@aquachile.cl'
      }
    },
    servers: [
      {
        url: 'http://localhost:5000/api',
        description: 'Servidor de desarrollo'
      }
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT'
        }
      },
      schemas: {
        Error: {
          type: 'object',
          properties: {
            error: { type: 'string', example: 'Mensaje de error' }
          }
        },
        Usuario: {
          type: 'object',
          properties: {
            id: { type: 'integer', example: 1 },
            nombre: { type: 'string', example: 'Analista de Reclutamiento' },
            email: { type: 'string', example: 'analista@aquachile.cl' },
            rol: { type: 'string', enum: ['analista', 'evaluador', 'admin'], example: 'analista' },
            created_at: { type: 'string', format: 'date-time' }
          }
        },
        Candidato: {
          type: 'object',
          properties: {
            id: { type: 'integer', example: 1 },
            rut: { type: 'string', example: '15.420.180-5' },
            nombre: { type: 'string', example: 'Roberto Gómez' },
            email: { type: 'string', example: 'roberto.gomez@correo.cl' },
            cargo: { type: 'string', example: 'Jefe de Centro de Cultivo' },
            familia_cargo: { type: 'string', example: 'Operaciones' },
            cv_url: { type: 'string', nullable: true },
            created_at: { type: 'string', format: 'date-time' }
          }
        },
        Oferta: {
          type: 'object',
          properties: {
            id: { type: 'integer', example: 1 },
            cargo: { type: 'string', example: 'Operador de Planta' },
            categoria: { type: 'string', example: 'Operaciones' },
            ubicacion: { type: 'string', example: 'Puerto Montt' },
            modalidad: { type: 'string', enum: ['presencial', 'hibrida', 'remota'], example: 'presencial' },
            fecha_publicacion: { type: 'string', format: 'date' },
            cupos: { type: 'integer', example: 2 },
            descripcion: { type: 'string' },
            funciones: { type: 'string' },
            requisitos: { type: 'string' },
            beneficios: { type: 'string' },
            sueldo_rango: { type: 'string', example: '$800.000 - $1.000.000' },
            publicada: { type: 'boolean', example: true },
            created_at: { type: 'string', format: 'date-time' }
          }
        },
        Postulacion: {
          type: 'object',
          properties: {
            id: { type: 'integer', example: 1 },
            oferta_id: { type: 'integer', example: 1 },
            rut: { type: 'string', example: '15.420.180-5' },
            nombre: { type: 'string', example: 'Roberto Gómez' },
            email: { type: 'string', example: 'roberto.gomez@correo.cl' },
            telefono: { type: 'string', example: '+56 9 1234 5678' },
            cv_url: { type: 'string', nullable: true },
            estado: { type: 'string', enum: ['Recibida', 'En Revisión', 'Entrevista', 'Rechazada', 'Contratada'], example: 'Recibida' },
            created_at: { type: 'string', format: 'date-time' }
          }
        },
        Solicitud: {
          type: 'object',
          properties: {
            id: { type: 'integer', example: 1 },
            candidato_id: { type: 'integer' },
            analista_id: { type: 'integer' },
            usuario_id: { type: 'integer' },
            cargo_postulado: { type: 'string' },
            unidad: { type: 'string' },
            ubicacion: { type: 'string' },
            estado: { type: 'string', enum: ['Pendiente', 'En Proceso', 'Completado', 'Finalizada', 'Rechazado'] },
            fecha_solicitud: { type: 'string', format: 'date' },
            observaciones: { type: 'string' }
          }
        },
        LoginRequest: {
          type: 'object',
          required: ['email', 'password'],
          properties: {
            email: { type: 'string', format: 'email', example: 'analista@aquachile.cl' },
            password: { type: 'string', example: '123456' }
          }
        },
        LoginResponse: {
          type: 'object',
          properties: {
            token: { type: 'string' },
            user: { $ref: '#/components/schemas/Usuario' }
          }
        }
      }
    },
    security: [{ bearerAuth: [] }],
    tags: [
      { name: 'Auth', description: 'Autenticación y autorización' },
      { name: 'Ofertas', description: 'Gestión de ofertas laborales' },
      { name: 'Postulaciones', description: 'Postulaciones públicas y gestión de CVs' },
      { name: 'Candidatos', description: 'Gestión interna de candidatos' },
      { name: 'Solicitudes', description: 'Flujo de evaluación psicolaboral' },
      { name: 'Usuarios', description: 'Gestión de usuarios internos' },
      { name: 'Evaluaciones', description: 'Evaluaciones psicolaborales' },
      { name: 'Dashboard', description: 'Métricas y estadísticas' }
    ]
  },
  apis: ['./src/routes/*.js']
};

export const swaggerSpec = swaggerJsdoc(options);
export const swaggerUiMiddleware = swaggerUi.serve;
export const swaggerUiSetup = swaggerUi.setup(swaggerSpec, {
  customCss: '.swagger-ui .topbar { display: none }',
  customSiteTitle: 'AquaChile API Docs'
});