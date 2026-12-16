/**
 * @file swagger.js
 * @description Configuración principal de Swagger/OpenAPI 3.0 para la API de AquaChile FSTK
 * @module docs/swagger
 */

import schemas from './schemas.js';

const swaggerDefinition = {
  openapi: '3.0.0',
  info: {
    title: 'AquaChile FSTK API',
    version: '1.0.0',
    description: 'MVP Reclutamiento y Evaluación Psicolaboral',
    contact: {
      name: 'Equipo de Desarrollo AquaChile',
      email: 'desarrollo@aquachile.cl'
    },
    license: {
      name: 'Proprietary',
      url: 'https://aquachile.cl/licencia'
    }
  },
  servers: [
    {
      url: 'http://localhost:5000/api',
      description: 'Desarrollo'
    },
    {
      url: 'https://tu-backend.railway.app/api',
      description: 'Producción'
    }
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Token de acceso JWT obtenido al hacer login'
      }
    },
    parameters: {
      EstadoCandidato: {
        name: 'estado',
        in: 'query',
        description: 'Filtrar por estado del candidato',
        schema: {
          type: 'string',
          enum: ['nuevo', 'en_revision', 'entrevista', 'evaluacion', 'oferta', 'contratado', 'rechazado', 'retirado', 'entrevistado', 'cancelado']
        },
        example: 'entrevistado'
      },
      Page: {
        name: 'page',
        in: 'query',
        description: 'Número de página',
        schema: {
          type: 'integer',
          minimum: 1,
          default: 1
        },
        example: 1
      },
      Limit: {
        name: 'limit',
        in: 'query',
        description: 'Elementos por página',
        schema: {
          type: 'integer',
          minimum: 1,
          maximum: 100,
          default: 20
        },
        example: 20
      },
      SortBy: {
        name: 'sortBy',
        in: 'query',
        description: 'Campo por el cual ordenar',
        schema: {
          type: 'string',
          enum: ['nombreCompleto', 'email', 'estado', 'createdAt', 'updatedAt', 'anosExperiencia'],
          default: 'createdAt'
        },
        example: 'createdAt'
      },
      SortOrder: {
        name: 'sortOrder',
        in: 'query',
        description: 'Orden de los resultados',
        schema: {
          type: 'string',
          enum: ['asc', 'desc'],
          default: 'desc'
        },
        example: 'desc'
      }
    },
    responses: {
      ValidationError: {
        description: 'Error de validación en los datos enviados',
        content: {
          'application/json': {
            schema: {
              $ref: '#/components/schemas/ValidationErrorResponse'
            }
          }
        }
      },
      BadRequestError: {
        description: 'Error de validación en los datos enviados',
        content: {
          'application/json': {
            schema: {
              $ref: '#/components/schemas/ValidationErrorResponse'
            }
          }
        }
      },
      UnauthorizedError: {
        description: 'No autorizado - Token inválido o expirado',
        content: {
          'application/json': {
            schema: {
              $ref: '#/components/schemas/UnauthorizedErrorResponse'
            }
          }
        }
      },
      ForbiddenError: {
        description: 'No tiene permisos para realizar esta acción',
        content: {
          'application/json': {
            schema: {
              $ref: '#/components/schemas/ForbiddenErrorResponse'
            }
          }
        }
      },
      NotFoundError: {
        description: 'Recurso no encontrado',
        content: {
          'application/json': {
            schema: {
              $ref: '#/components/schemas/NotFoundErrorResponse'
            }
          }
        }
      },
      ConflictError: {
        description: 'Conflicto - El recurso ya existe',
        content: {
          'application/json': {
            schema: {
              $ref: '#/components/schemas/ConflictErrorResponse'
            }
          }
        }
      },
      InternalServerError: {
        description: 'Error interno del servidor',
        content: {
          'application/json': {
            schema: {
              $ref: '#/components/schemas/ErrorResponse'
            }
          }
        }
      }
    },
    schemas: schemas
  },
  security: [
    {
      bearerAuth: []
    }
  ],
  tags: [
    {
      name: 'Auth',
      description: 'Autenticación y autorización (login, refresh, logout, registro)'
    },
    {
      name: 'Candidatos',
      description: 'Gestión de candidatos (CRUD, búsqueda, filtros, adjuntos)'
    },
    {
      name: 'Solicitudes',
      description: 'Gestión de solicitudes de reclutamiento (CRUD, estados, asignaciones)'
    },
    {
      name: 'Usuarios',
      description: 'Gestión de usuarios del sistema (perfiles, roles, permisos)'
    },
    {
      name: 'Dashboard',
      description: 'Métricas y estadísticas para dashboards (KPIs, gráficos, reportes)'
    },
    {
      name: 'Email',
      description: 'Envío y gestión de correos electrónicos (plantillas, colas, historial)'
    },
    {
      name: 'Calendar',
      description: 'Integración con calendarios (eventos, disponibilidad, sincronización)'
    },
    {
      name: 'Drive',
      description: 'Gestión de archivos en Google Drive (subida, descarga, carpetas, permisos)'
    },
    {
      name: 'IA',
      description: 'Servicios de Inteligencia Artificial (evaluaciones, matching, análisis)'
    },
    {
      name: 'Health',
      description: 'Health checks y monitoreo del sistema'
    },
    {
      name: 'Ofertas',
      description: 'Gestión de ofertas laborales (publicación, candidaturas, estados)'
    }
  ]
};

const swaggerOptions = {
  definition: swaggerDefinition,
  apis: [
    'src/routes/*.js',
    'src/app.js'
  ]
};

export default swaggerOptions;