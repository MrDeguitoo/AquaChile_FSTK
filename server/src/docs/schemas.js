/**
 * @file schemas.js
 * @description Esquemas de componentes reutilizables para Swagger/OpenAPI 3.0
 * @module docs/schemas
 */

const schemas = {
  // ==========================================
  // AUTH SCHEMAS
  // ==========================================
  LoginRequest: {
    type: 'object',
    required: ['email', 'password'],
    properties: {
      email: {
        type: 'string',
        format: 'email',
        description: 'Email del usuario',
        example: 'usuario@aquachile.cl'
      },
      password: {
        type: 'string',
        format: 'password',
        description: 'Contraseña del usuario',
        example: '********'
      },
      rememberMe: {
        type: 'boolean',
        description: 'Extender expiración del token a 30 días',
        default: false
      }
    }
  },

  LoginResponse: {
    type: 'object',
    properties: {
      success: {
        type: 'boolean',
        example: true
      },
      data: {
        type: 'object',
        properties: {
          user: {
            $ref: '#/components/schemas/Usuario'
          },
          accessToken: {
            type: 'string',
            description: 'JWT Access Token (expira en 15 min por defecto)',
            example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...'
          },
          refreshToken: {
            type: 'string',
            description: 'JWT Refresh Token (expira en 7 días)',
            example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...'
          },
          expiresIn: {
            type: 'integer',
            description: 'Segundos hasta expiración del access token',
            example: 900
          }
        }
      },
      message: {
        type: 'string',
        example: 'Login exitoso'
      }
    }
  },

  RefreshResponse: {
    type: 'object',
    properties: {
      success: {
        type: 'boolean',
        example: true
      },
      data: {
        type: 'object',
        properties: {
          accessToken: {
            type: 'string',
            description: 'Nuevo JWT Access Token',
            example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...'
          },
          expiresIn: {
            type: 'integer',
            description: 'Segundos hasta expiración del access token',
            example: 900
          }
        }
      },
      message: {
        type: 'string',
        example: 'Token renovado exitosamente'
      }
    }
  },

  RegisterRequest: {
    type: 'object',
    required: ['email', 'password', 'nombre', 'apellido', 'rol'],
    properties: {
      email: {
        type: 'string',
        format: 'email',
        example: 'nuevo@aquachile.cl'
      },
      password: {
        type: 'string',
        format: 'password',
        minLength: 8,
        example: 'Password123!'
      },
      nombre: {
        type: 'string',
        minLength: 1,
        maxLength: 50,
        example: 'Juan'
      },
      apellido: {
        type: 'string',
        minLength: 1,
        maxLength: 50,
        example: 'Pérez'
      },
      rol: {
        type: 'string',
        enum: ['admin', 'reclutador', 'evaluador', 'jefatura'],
        description: 'Rol del usuario en el sistema',
        example: 'reclutador'
      },
      telefono: {
        type: 'string',
        pattern: '^\\+?[0-9]{8,15}$',
        example: '+56912345678'
      }
    }
  },

  ChangePasswordRequest: {
    type: 'object',
    required: ['currentPassword', 'newPassword'],
    properties: {
      currentPassword: {
        type: 'string',
        format: 'password'
      },
      newPassword: {
        type: 'string',
        format: 'password',
        minLength: 8
      }
    }
  },

  ForgotPasswordRequest: {
    type: 'object',
    required: ['email'],
    properties: {
      email: {
        type: 'string',
        format: 'email',
        example: 'usuario@aquachile.cl'
      }
    }
  },

  ResetPasswordRequest: {
    type: 'object',
    required: ['token', 'newPassword'],
    properties: {
      token: {
        type: 'string',
        description: 'Token recibido por email'
      },
      newPassword: {
        type: 'string',
        format: 'password',
        minLength: 8
      }
    }
  },

  // ==========================================
  // USUARIO SCHEMAS
  // ==========================================
  Usuario: {
    type: 'object',
    properties: {
      id: {
        type: 'integer',
        description: 'ID único del usuario',
        example: 1
      },
      email: {
        type: 'string',
        format: 'email',
        example: 'usuario@aquachile.cl'
      },
      nombre: {
        type: 'string',
        example: 'Juan'
      },
      apellido: {
        type: 'string',
        example: 'Pérez'
      },
      nombreCompleto: {
        type: 'string',
        description: 'Nombre completo concatenado',
        example: 'Juan Pérez'
      },
      rol: {
        type: 'string',
        enum: ['admin', 'reclutador', 'evaluador', 'jefatura'],
        example: 'reclutador'
      },
      telefono: {
        type: 'string',
        nullable: true,
        example: '+56912345678'
      },
      avatar: {
        type: 'string',
        format: 'uri',
        nullable: true,
        description: 'URL del avatar del usuario',
        example: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Juan'
      },
      activo: {
        type: 'boolean',
        example: true
      },
      ultimoAcceso: {
        type: 'string',
        format: 'date-time',
        nullable: true,
        example: '2024-01-15T10:30:00.000Z'
      },
      createdAt: {
        type: 'string',
        format: 'date-time',
        example: '2024-01-01T00:00:00.000Z'
      },
      updatedAt: {
        type: 'string',
        format: 'date-time',
        example: '2024-01-15T10:30:00.000Z'
      }
    }
  },

  UsuarioInput: {
    type: 'object',
    required: ['email', 'nombre', 'apellido', 'rol'],
    properties: {
      email: {
        type: 'string',
        format: 'email',
        example: 'usuario@aquachile.cl'
      },
      nombre: {
        type: 'string',
        minLength: 1,
        maxLength: 50,
        example: 'Juan'
      },
      apellido: {
        type: 'string',
        minLength: 1,
        maxLength: 50,
        example: 'Pérez'
      },
      rol: {
        type: 'string',
        enum: ['admin', 'reclutador', 'evaluador', 'jefatura'],
        example: 'reclutador'
      },
      telefono: {
        type: 'string',
        pattern: '^\\+?[0-9]{8,15}$',
        nullable: true,
        example: '+56912345678'
      },
      password: {
        type: 'string',
        format: 'password',
        minLength: 8,
        description: 'Requerido solo para creación',
        example: 'Password123!'
      },
      activo: {
        type: 'boolean',
        default: true,
        example: true
      }
    }
  },

  UsuarioUpdate: {
    type: 'object',
    properties: {
      nombre: {
        type: 'string',
        minLength: 1,
        maxLength: 50
      },
      apellido: {
        type: 'string',
        minLength: 1,
        maxLength: 50
      },
      rol: {
        type: 'string',
        enum: ['admin', 'reclutador', 'evaluador', 'jefatura']
      },
      telefono: {
        type: 'string',
        pattern: '^\\+?[0-9]{8,15}$',
        nullable: true
      },
      avatar: {
        type: 'string',
        format: 'uri',
        nullable: true
      },
      activo: {
        type: 'boolean'
      }
    }
  },

  UsuarioListQuery: {
    type: 'object',
    properties: {
      page: {
        type: 'integer',
        minimum: 1,
        default: 1,
        example: 1
      },
      limit: {
        type: 'integer',
        minimum: 1,
        maximum: 100,
        default: 20,
        example: 20
      },
      search: {
        type: 'string',
        description: 'Buscar por nombre, apellido o email',
        example: 'juan'
      },
      rol: {
        type: 'string',
        enum: ['admin', 'reclutador', 'evaluador', 'jefatura'],
        description: 'Filtrar por rol'
      },
      activo: {
        type: 'boolean',
        description: 'Filtrar por estado activo'
      },
      sortBy: {
        type: 'string',
        enum: ['nombre', 'apellido', 'email', 'rol', 'createdAt', 'ultimoAcceso'],
        default: 'nombre',
        example: 'nombre'
      },
      sortOrder: {
        type: 'string',
        enum: ['asc', 'desc'],
        default: 'asc',
        example: 'asc'
      }
    }
  },

  // ==========================================
  // CANDIDATO SCHEMAS
  // ==========================================
  Candidate: {
    type: 'object',
    properties: {
      id: {
        type: 'integer',
        example: 1
      },
      rut: {
        type: 'string',
        pattern: '^\\d{1,2}\\.\\d{3}\\.\\d{3}[-][0-9kK]{1}$',
        description: 'RUT chileno con formato XX.XXX.XXX-X',
        example: '12.345.678-9'
      },
      nombre: {
        type: 'string',
        example: 'Juan'
      },
      apellidoPaterno: {
        type: 'string',
        example: 'Pérez'
      },
      apellidoMaterno: {
        type: 'string',
        nullable: true,
        example: 'González'
      },
      nombreCompleto: {
        type: 'string',
        example: 'Juan Pérez González'
      },
      email: {
        type: 'string',
        format: 'email',
        example: 'juan.perez@email.com'
      },
      telefono: {
        type: 'string',
        pattern: '^\\+?[0-9]{8,15}$',
        example: '+56912345678'
      },
      fechaNacimiento: {
        type: 'string',
        format: 'date',
        nullable: true,
        example: '1990-05-15'
      },
      genero: {
        type: 'string',
        enum: ['masculino', 'femenino', 'otro', 'prefiero_no_decir'],
        nullable: true,
        example: 'masculino'
      },
      nacionalidad: {
        type: 'string',
        nullable: true,
        example: 'Chilena'
      },
      direccion: {
        type: 'string',
        nullable: true,
        example: 'Av. Providencia 123, Santiago'
      },
      region: {
        type: 'string',
        nullable: true,
        example: 'Región Metropolitana'
      },
      comuna: {
        type: 'string',
        nullable: true,
        example: 'Providencia'
      },
      nivelEstudios: {
        type: 'string',
        enum: ['basica', 'media', 'tecnica', 'universitaria', 'postgrado', 'doctorado'],
        nullable: true,
        example: 'universitaria'
      },
      tituloProfesional: {
        type: 'string',
        nullable: true,
        example: 'Ingeniero Civil Industrial'
      },
      institucionTitulo: {
        type: 'string',
        nullable: true,
        example: 'Universidad de Chile'
      },
      anosExperiencia: {
        type: 'integer',
        minimum: 0,
        nullable: true,
        example: 5
      },
      habilidades: {
        type: 'array',
        items: { type: 'string' },
        nullable: true,
        example: ['JavaScript', 'Python', 'SQL', 'Gestión de Proyectos']
      },
      idiomas: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            idioma: { type: 'string', example: 'Inglés' },
            nivel: { type: 'string', enum: ['basico', 'intermedio', 'avanzado', 'nativo'], example: 'avanzado' }
          }
        },
        nullable: true
      },
      disponibilidad: {
        type: 'string',
        enum: ['inmediata', '15_dias', '30_dias', '60_dias', 'no_disponible'],
        nullable: true,
        example: 'inmediata'
      },
      pretensionRenta: {
        type: 'number',
        nullable: true,
        example: 1200000
      },
      fuente: {
        type: 'string',
        enum: ['linkedin', 'computrabajo', 'portalinmobiliario', 'referido', 'web_propia', 'otro'],
        nullable: true,
        example: 'linkedin'
      },
      estado: {
        type: 'string',
        enum: ['nuevo', 'en_revision', 'entrevista', 'evaluacion', 'oferta', 'contratado', 'rechazado', 'retirado'],
        default: 'nuevo',
        example: 'en_revision'
      },
      notas: {
        type: 'string',
        nullable: true,
        example: 'Candidato con buena experiencia en liderazgo'
      },
      cvUrl: {
        type: 'string',
        format: 'uri',
        nullable: true,
        description: 'URL del CV en Google Drive',
        example: 'https://drive.google.com/file/d/abc123/view'
      },
      fotoUrl: {
        type: 'string',
        format: 'uri',
        nullable: true,
        example: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Juan'
      },
      creadoPor: {
        type: 'integer',
        description: 'ID del usuario que creó el candidato',
        example: 1
      },
      asignadoA: {
        type: 'integer',
        nullable: true,
        description: 'ID del reclutador asignado',
        example: 2
      },
      createdAt: {
        type: 'string',
        format: 'date-time',
        example: '2024-01-15T10:30:00.000Z'
      },
      updatedAt: {
        type: 'string',
        format: 'date-time',
        example: '2024-01-20T15:45:00.000Z'
      }
    }
  },

  CandidateInput: {
    type: 'object',
    required: ['rut', 'nombre', 'apellidoPaterno', 'email'],
    properties: {
      rut: {
        type: 'string',
        pattern: '^\\d{1,2}\\.\\d{3}\\.\\d{3}[-][0-9kK]{1}$',
        example: '12.345.678-9'
      },
      nombre: {
        type: 'string',
        minLength: 1,
        maxLength: 50,
        example: 'Juan'
      },
      apellidoPaterno: {
        type: 'string',
        minLength: 1,
        maxLength: 50,
        example: 'Pérez'
      },
      apellidoMaterno: {
        type: 'string',
        maxLength: 50,
        nullable: true,
        example: 'González'
      },
      email: {
        type: 'string',
        format: 'email',
        example: 'juan.perez@email.com'
      },
      telefono: {
        type: 'string',
        pattern: '^\\+?[0-9]{8,15}$',
        example: '+56912345678'
      },
      fechaNacimiento: {
        type: 'string',
        format: 'date',
        nullable: true,
        example: '1990-05-15'
      },
      genero: {
        type: 'string',
        enum: ['masculino', 'femenino', 'otro', 'prefiero_no_decir'],
        nullable: true
      },
      nacionalidad: {
        type: 'string',
        maxLength: 50,
        nullable: true
      },
      direccion: {
        type: 'string',
        maxLength: 200,
        nullable: true
      },
      region: {
        type: 'string',
        maxLength: 100,
        nullable: true
      },
      comuna: {
        type: 'string',
        maxLength: 100,
        nullable: true
      },
      nivelEstudios: {
        type: 'string',
        enum: ['basica', 'media', 'tecnica', 'universitaria', 'postgrado', 'doctorado'],
        nullable: true
      },
      tituloProfesional: {
        type: 'string',
        maxLength: 150,
        nullable: true
      },
      institucionTitulo: {
        type: 'string',
        maxLength: 150,
        nullable: true
      },
      anosExperiencia: {
        type: 'integer',
        minimum: 0,
        nullable: true
      },
      habilidades: {
        type: 'array',
        items: { type: 'string', maxLength: 50 },
        nullable: true
      },
      idiomas: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            idioma: { type: 'string' },
            nivel: { type: 'string', enum: ['basico', 'intermedio', 'avanzado', 'nativo'] }
          }
        },
        nullable: true
      },
      disponibilidad: {
        type: 'string',
        enum: ['inmediata', '15_dias', '30_dias', '60_dias', 'no_disponible'],
        nullable: true
      },
      pretensionRenta: {
        type: 'number',
        minimum: 0,
        nullable: true
      },
      fuente: {
        type: 'string',
        enum: ['linkedin', 'computrabajo', 'portalinmobiliario', 'referido', 'web_propia', 'otro'],
        nullable: true
      },
      notas: {
        type: 'string',
        maxLength: 2000,
        nullable: true
      },
      asignadoA: {
        type: 'integer',
        nullable: true,
        description: 'ID del reclutador a asignar'
      }
    }
  },

  CandidateUpdate: {
    type: 'object',
    properties: {
      nombre: { type: 'string', minLength: 1, maxLength: 50 },
      apellidoPaterno: { type: 'string', minLength: 1, maxLength: 50 },
      apellidoMaterno: { type: 'string', maxLength: 50, nullable: true },
      email: { type: 'string', format: 'email' },
      telefono: { type: 'string', pattern: '^\\+?[0-9]{8,15}$' },
      fechaNacimiento: { type: 'string', format: 'date', nullable: true },
      genero: { type: 'string', enum: ['masculino', 'femenino', 'otro', 'prefiero_no_decir'], nullable: true },
      nacionalidad: { type: 'string', maxLength: 50, nullable: true },
      direccion: { type: 'string', maxLength: 200, nullable: true },
      region: { type: 'string', maxLength: 100, nullable: true },
      comuna: { type: 'string', maxLength: 100, nullable: true },
      nivelEstudios: { type: 'string', enum: ['basica', 'media', 'tecnica', 'universitaria', 'postgrado', 'doctorado'], nullable: true },
      tituloProfesional: { type: 'string', maxLength: 150, nullable: true },
      institucionTitulo: { type: 'string', maxLength: 150, nullable: true },
      anosExperiencia: { type: 'integer', minimum: 0, nullable: true },
      habilidades: { type: 'array', items: { type: 'string', maxLength: 50 }, nullable: true },
      idiomas: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            idioma: { type: 'string' },
            nivel: { type: 'string', enum: ['basico', 'intermedio', 'avanzado', 'nativo'] }
          }
        },
        nullable: true
      },
      disponibilidad: { type: 'string', enum: ['inmediata', '15_dias', '30_dias', '60_dias', 'no_disponible'], nullable: true },
      pretensionRenta: { type: 'number', minimum: 0, nullable: true },
      fuente: { type: 'string', enum: ['linkedin', 'computrabajo', 'portalinmobiliario', 'referido', 'web_propia', 'otro'], nullable: true },
      estado: { type: 'string', enum: ['nuevo', 'en_revision', 'entrevista', 'evaluacion', 'oferta', 'contratado', 'rechazado', 'retirado'] },
      notas: { type: 'string', maxLength: 2000, nullable: true },
      cvUrl: { type: 'string', format: 'uri', nullable: true },
      fotoUrl: { type: 'string', format: 'uri', nullable: true },
      asignadoA: { type: 'integer', nullable: true }
    }
  },

  CandidateListQuery: {
    type: 'object',
    properties: {
      page: { type: 'integer', minimum: 1, default: 1, example: 1 },
      limit: { type: 'integer', minimum: 1, maximum: 100, default: 20, example: 20 },
      search: { type: 'string', description: 'Buscar por nombre, apellido, email, RUT o habilidades', example: 'juan' },
      estado: { type: 'string', enum: ['nuevo', 'en_revision', 'entrevista', 'evaluacion', 'oferta', 'contratado', 'rechazado', 'retirado'] },
      fuente: { type: 'string', enum: ['linkedin', 'computrabajo', 'portalinmobiliario', 'referido', 'web_propia', 'otro'] },
      region: { type: 'string', example: 'Región Metropolitana' },
      comuna: { type: 'string', example: 'Providencia' },
      nivelEstudios: { type: 'string', enum: ['basica', 'media', 'tecnica', 'universitaria', 'postgrado', 'doctorado'] },
      disponibilidad: { type: 'string', enum: ['inmediata', '15_dias', '30_dias', '60_dias', 'no_disponible'] },
      asignadoA: { type: 'integer', description: 'Filtrar por reclutador asignado' },
      habilidades: { type: 'string', description: 'Filtrar por habilidad (búsqueda parcial)', example: 'JavaScript' },
      fechaDesde: { type: 'string', format: 'date', description: 'Fecha de creación desde', example: '2024-01-01' },
      fechaHasta: { type: 'string', format: 'date', description: 'Fecha de creación hasta', example: '2024-12-31' },
      sortBy: { type: 'string', enum: ['nombreCompleto', 'email', 'estado', 'createdAt', 'updatedAt', 'anosExperiencia'], default: 'createdAt', example: 'createdAt' },
      sortOrder: { type: 'string', enum: ['asc', 'desc'], default: 'desc', example: 'desc' }
    }
  },

  CandidateListResponse: {
    allOf: [
      { $ref: '#/components/schemas/PaginatedResponse' },
      {
        type: 'object',
        properties: {
          data: {
            type: 'array',
            items: { $ref: '#/components/schemas/Candidate' }
          }
        }
      }
    ]
  },

  // ==========================================
  // SOLICITUD SCHEMAS
  // ==========================================
  Solicitud: {
    type: 'object',
    properties: {
      id: { type: 'integer', example: 1 },
      codigo: { type: 'string', description: 'Código único de la solicitud (ej: SOL-2024-001)', example: 'SOL-2024-001' },
      titulo: { type: 'string', example: 'Ingeniero DevOps Senior' },
      descripcion: { type: 'string', example: 'Buscamos ingeniero con experiencia en AWS, Docker, Kubernetes...' },
      area: { type: 'string', example: 'Tecnología' },
      cargo: { type: 'string', example: 'Ingeniero DevOps Senior' },
      cantidadVacantes: { type: 'integer', minimum: 1, example: 2 },
      tipoContrato: { type: 'string', enum: ['indefinido', 'plazo_fijo', 'obra_faena', 'practica', 'freelance'], example: 'indefinido' },
      jornada: { type: 'string', enum: ['completa', 'media', 'turnos', 'flexible'], example: 'completa' },
      modalidad: { type: 'string', enum: ['presencial', 'hibrido', 'remoto'], example: 'hibrido' },
      ubicacion: { type: 'string', example: 'Santiago, Región Metropolitana' },
      rentaOfrecida: { type: 'number', nullable: true, example: 1500000 },
      rentaMinima: { type: 'number', nullable: true, example: 1200000 },
      rentaMaxima: { type: 'number', nullable: true, example: 1800000 },
      experienciaRequerida: { type: 'integer', minimum: 0, example: 3 },
      nivelEstudiosRequerido: { type: 'string', enum: ['basica', 'media', 'tecnica', 'universitaria', 'postgrado', 'doctorado'], nullable: true, example: 'universitaria' },
      habilidadesRequeridas: { type: 'array', items: { type: 'string' }, example: ['AWS', 'Docker', 'Kubernetes', 'Terraform', 'CI/CD'] },
      habilidadesDeseables: { type: 'array', items: { type: 'string' }, nullable: true, example: ['Python', 'Go', 'Monitoring', 'Security'] },
      idiomasRequeridos: { type: 'array', items: { type: 'object', properties: { idioma: { type: 'string' }, nivel: { type: 'string', enum: ['basico', 'intermedio', 'avanzado', 'nativo'] } } }, nullable: true },
      fechaInicio: { type: 'string', format: 'date', nullable: true, example: '2024-02-01' },
      fechaCierre: { type: 'string', format: 'date', nullable: true, example: '2024-03-01' },
      estado: { type: 'string', enum: ['borrador', 'publicada', 'en_proceso', 'finalizada', 'cancelada', 'pausada'], default: 'borrador', example: 'publicada' },
      prioridad: { type: 'string', enum: ['baja', 'media', 'alta', 'critica'], default: 'media', example: 'alta' },
      publicadoEn: { type: 'array', items: { type: 'string', enum: ['linkedin', 'computrabajo', 'web_propia', 'internamente'] }, nullable: true, example: ['linkedin', 'web_propia'] },
      urlPublicacion: { type: 'string', format: 'uri', nullable: true, example: 'https://linkedin.com/jobs/view/123456' },
      solicitanteId: { type: 'integer', description: 'ID del usuario que solicita', example: 3 },
      responsableId: { type: 'integer', nullable: true, description: 'ID del reclutador responsable', example: 2 },
      aprobadorId: { type: 'integer', nullable: true, description: 'ID del aprobador (jefatura)' },
      fechaAprobacion: { type: 'string', format: 'date-time', nullable: true },
      observaciones: { type: 'string', nullable: true, example: 'Urgente por proyecto nuevo' },
      createdAt: { type: 'string', format: 'date-time', example: '2024-01-15T10:30:00.000Z' },
      updatedAt: { type: 'string', format: 'date-time', example: '2024-01-20T15:45:00.000Z' }
    }
  },

  SolicitudInput: {
    type: 'object',
    required: ['titulo', 'descripcion', 'area', 'cargo', 'cantidadVacantes', 'tipoContrato', 'jornada', 'modalidad', 'ubicacion', 'experienciaRequerida', 'habilidadesRequeridas', 'solicitanteId'],
    properties: {
      titulo: { type: 'string', minLength: 5, maxLength: 150, example: 'Ingeniero DevOps Senior' },
      descripcion: { type: 'string', minLength: 20, maxLength: 5000, example: 'Buscamos ingeniero con experiencia en AWS, Docker, Kubernetes...' },
      area: { type: 'string', maxLength: 100, example: 'Tecnología' },
      cargo: { type: 'string', maxLength: 100, example: 'Ingeniero DevOps Senior' },
      cantidadVacantes: { type: 'integer', minimum: 1, maximum: 50, example: 2 },
      tipoContrato: { type: 'string', enum: ['indefinido', 'plazo_fijo', 'obra_faena', 'practica', 'freelance'], example: 'indefinido' },
      jornada: { type: 'string', enum: ['completa', 'media', 'turnos', 'flexible'], example: 'completa' },
      modalidad: { type: 'string', enum: ['presencial', 'hibrido', 'remoto'], example: 'hibrido' },
      ubicacion: { type: 'string', maxLength: 200, example: 'Santiago, Región Metropolitana' },
      rentaOfrecida: { type: 'number', minimum: 0, nullable: true, example: 1500000 },
      rentaMinima: { type: 'number', minimum: 0, nullable: true, example: 1200000 },
      rentaMaxima: { type: 'number', minimum: 0, nullable: true, example: 1800000 },
      experienciaRequerida: { type: 'integer', minimum: 0, example: 3 },
      nivelEstudiosRequerido: { type: 'string', enum: ['basica', 'media', 'tecnica', 'universitaria', 'postgrado', 'doctorado'], nullable: true, example: 'universitaria' },
      habilidadesRequeridas: { type: 'array', items: { type: 'string', maxLength: 50 }, minItems: 1, example: ['AWS', 'Docker', 'Kubernetes', 'Terraform', 'CI/CD'] },
      habilidadesDeseables: { type: 'array', items: { type: 'string', maxLength: 50 }, nullable: true, example: ['Python', 'Go', 'Monitoring', 'Security'] },
      idiomasRequeridos: { type: 'array', items: { type: 'object', properties: { idioma: { type: 'string' }, nivel: { type: 'string', enum: ['basico', 'intermedio', 'avanzado', 'nativo'] } } }, nullable: true },
      fechaInicio: { type: 'string', format: 'date', nullable: true, example: '2024-02-01' },
      fechaCierre: { type: 'string', format: 'date', nullable: true, example: '2024-03-01' },
      prioridad: { type: 'string', enum: ['baja', 'media', 'alta', 'critica'], default: 'media', example: 'alta' },
      publicadoEn: { type: 'array', items: { type: 'string', enum: ['linkedin', 'computrabajo', 'web_propia', 'internamente'] }, nullable: true },
      urlPublicacion: { type: 'string', format: 'uri', nullable: true },
      solicitanteId: { type: 'integer', example: 3 },
      responsableId: { type: 'integer', nullable: true, example: 2 },
      observaciones: { type: 'string', maxLength: 2000, nullable: true }
    }
  },

  SolicitudUpdate: {
    type: 'object',
    properties: {
      titulo: { type: 'string', minLength: 5, maxLength: 150 },
      descripcion: { type: 'string', minLength: 20, maxLength: 5000 },
      area: { type: 'string', maxLength: 100 },
      cargo: { type: 'string', maxLength: 100 },
      cantidadVacantes: { type: 'integer', minimum: 1, maximum: 50 },
      tipoContrato: { type: 'string', enum: ['indefinido', 'plazo_fijo', 'obra_faena', 'practica', 'freelance'] },
      jornada: { type: 'string', enum: ['completa', 'media', 'turnos', 'flexible'] },
      modalidad: { type: 'string', enum: ['presencial', 'hibrido', 'remoto'] },
      ubicacion: { type: 'string', maxLength: 200 },
      rentaOfrecida: { type: 'number', minimum: 0, nullable: true },
      rentaMinima: { type: 'number', minimum: 0, nullable: true },
      rentaMaxima: { type: 'number', minimum: 0, nullable: true },
      experienciaRequerida: { type: 'integer', minimum: 0 },
      nivelEstudiosRequerido: { type: 'string', enum: ['basica', 'media', 'tecnica', 'universitaria', 'postgrado', 'doctorado'], nullable: true },
      habilidadesRequeridas: { type: 'array', items: { type: 'string', maxLength: 50 } },
      habilidadesDeseables: { type: 'array', items: { type: 'string', maxLength: 50 }, nullable: true },
      idiomasRequeridos: { type: 'array', items: { type: 'object', properties: { idioma: { type: 'string' }, nivel: { type: 'string', enum: ['basico', 'intermedio', 'avanzado', 'nativo'] } } }, nullable: true },
      fechaInicio: { type: 'string', format: 'date', nullable: true },
      fechaCierre: { type: 'string', format: 'date', nullable: true },
      estado: { type: 'string', enum: ['borrador', 'publicada', 'en_proceso', 'finalizada', 'cancelada', 'pausada'] },
      prioridad: { type: 'string', enum: ['baja', 'media', 'alta', 'critica'] },
      publicadoEn: { type: 'array', items: { type: 'string', enum: ['linkedin', 'computrabajo', 'web_propia', 'internamente'] }, nullable: true },
      urlPublicacion: { type: 'string', format: 'uri', nullable: true },
      responsableId: { type: 'integer', nullable: true },
      aprobadorId: { type: 'integer', nullable: true },
      observaciones: { type: 'string', maxLength: 2000, nullable: true }
    }
  },

  SolicitudListQuery: {
    type: 'object',
    properties: {
      page: { type: 'integer', minimum: 1, default: 1, example: 1 },
      limit: { type: 'integer', minimum: 1, maximum: 100, default: 20, example: 20 },
      search: { type: 'string', description: 'Buscar por título, cargo, código o descripción', example: 'devops' },
      estado: { type: 'string', enum: ['borrador', 'publicada', 'en_proceso', 'finalizada', 'cancelada', 'pausada'] },
      area: { type: 'string', example: 'Tecnología' },
      modalidad: { type: 'string', enum: ['presencial', 'hibrido', 'remoto'] },
      prioridad: { type: 'string', enum: ['baja', 'media', 'alta', 'critica'] },
      responsableId: { type: 'integer' },
      solicitanteId: { type: 'integer' },
      fechaDesde: { type: 'string', format: 'date', example: '2024-01-01' },
      fechaHasta: { type: 'string', format: 'date', example: '2024-12-31' },
      sortBy: { type: 'string', enum: ['codigo', 'titulo', 'estado', 'prioridad', 'createdAt', 'fechaCierre'], default: 'createdAt', example: 'createdAt' },
      sortOrder: { type: 'string', enum: ['asc', 'desc'], default: 'desc', example: 'desc' }
    }
  },

  SolicitudListResponse: {
    allOf: [
      { $ref: '#/components/schemas/PaginatedResponse' },
      {
        type: 'object',
        properties: {
          data: { type: 'array', items: { $ref: '#/components/schemas/Solicitud' } }
        }
      }
    ]
  },

  // ==========================================
  // OFERTA SCHEMAS
  // ==========================================
  Oferta: {
    type: 'object',
    properties: {
      id: { type: 'integer', example: 1 },
      codigo: { type: 'string', example: 'OFE-2024-001' },
      solicitudId: { type: 'integer', example: 1 },
      candidatoId: { type: 'integer', example: 1 },
      rentaOfrecida: { type: 'number', example: 1500000 },
      beneficios: { type: 'array', items: { type: 'string' }, nullable: true, example: ['Seguro complementario', 'Días administrativos', 'Capacitación'] },
      fechaInicio: { type: 'string', format: 'date', example: '2024-03-01' },
      fechaVencimiento: { type: 'string', format: 'date', example: '2024-03-15' },
      estado: { type: 'string', enum: ['borrador', 'enviada', 'aceptada', 'rechazada', 'contraoferta', 'vencida', 'retirada'], default: 'borrador', example: 'enviada' },
      observaciones: { type: 'string', nullable: true },
      creadoPor: { type: 'integer', example: 2 },
      aprobadoPor: { type: 'integer', nullable: true },
      fechaAprobacion: { type: 'string', format: 'date-time', nullable: true },
      createdAt: { type: 'string', format: 'date-time', example: '2024-02-15T10:30:00.000Z' },
      updatedAt: { type: 'string', format: 'date-time', example: '2024-02-20T15:45:00.000Z' }
    }
  },

  OfertaInput: {
    type: 'object',
    required: ['solicitudId', 'candidatoId', 'rentaOfrecida', 'fechaInicio', 'fechaVencimiento'],
    properties: {
      solicitudId: { type: 'integer', example: 1 },
      candidatoId: { type: 'integer', example: 1 },
      rentaOfrecida: { type: 'number', minimum: 0, example: 1500000 },
      beneficios: { type: 'array', items: { type: 'string' }, nullable: true },
      fechaInicio: { type: 'string', format: 'date', example: '2024-03-01' },
      fechaVencimiento: { type: 'string', format: 'date', example: '2024-03-15' },
      observaciones: { type: 'string', maxLength: 2000, nullable: true }
    }
  },

  OfertaUpdate: {
    type: 'object',
    properties: {
      rentaOfrecida: { type: 'number', minimum: 0 },
      beneficios: { type: 'array', items: { type: 'string' }, nullable: true },
      fechaInicio: { type: 'string', format: 'date' },
      fechaVencimiento: { type: 'string', format: 'date' },
      estado: { type: 'string', enum: ['borrador', 'enviada', 'aceptada', 'rechazada', 'contraoferta', 'vencida', 'retirada'] },
      observaciones: { type: 'string', maxLength: 2000, nullable: true }
    }
  },

  OfertaPublicResponse: {
    type: 'object',
    properties: {
      id: { type: 'integer' },
      codigo: { type: 'string' },
      cargo: { type: 'string' },
      rentaOfrecida: { type: 'number' },
      beneficios: { type: 'array', items: { type: 'string' } },
      fechaInicio: { type: 'string', format: 'date' },
      fechaVencimiento: { type: 'string', format: 'date' },
      estado: { type: 'string' }
    }
  },

  // ==========================================
  // PAGINATION & RESPONSE WRAPPERS
  // ==========================================
  PaginatedResponse: {
    type: 'object',
    properties: {
      success: { type: 'boolean', example: true },
      data: {
        type: 'array',
        items: { type: 'object' },
        description: 'Array de elementos (estructura definida en cada endpoint)'
      },
      pagination: {
        type: 'object',
        required: ['page', 'limit', 'total', 'totalPages', 'hasNext', 'hasPrev'],
        properties: {
          page: { type: 'integer', minimum: 1, example: 1 },
          limit: { type: 'integer', minimum: 1, maximum: 100, example: 20 },
          total: { type: 'integer', minimum: 0, example: 150 },
          totalPages: { type: 'integer', minimum: 0, example: 8 },
          hasNext: { type: 'boolean', example: true },
          hasPrev: { type: 'boolean', example: false }
        }
      },
      message: { type: 'string', nullable: true, example: 'Resultados obtenidos exitosamente' }
    }
  },

  // ==========================================
  // ERROR SCHEMAS
  // ==========================================
  ErrorResponse: {
    type: 'object',
    properties: {
      success: { type: 'boolean', example: false },
      error: {
        type: 'object',
        required: ['code', 'message'],
        properties: {
          code: { type: 'string', example: 'VALIDATION_ERROR' },
          message: { type: 'string', example: 'Error de validación en los datos enviados' },
          details: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                field: { type: 'string', example: 'email' },
                message: { type: 'string', example: 'El email es requerido' },
                value: { type: 'string', example: '' }
              }
            }
          },
          timestamp: { type: 'string', format: 'date-time', example: '2024-01-15T10:30:00.000Z' },
          path: { type: 'string', example: '/api/candidatos' },
          method: { type: 'string', example: 'POST' }
        }
      }
    }
  },

  ValidationErrorResponse: {
    allOf: [
      { $ref: '#/components/schemas/ErrorResponse' },
      {
        type: 'object',
        properties: {
          error: {
            type: 'object',
            properties: {
              code: { type: 'string', enum: ['VALIDATION_ERROR', 'VALIDATION_FAILED'], example: 'VALIDATION_ERROR' },
              details: {
                type: 'array',
                items: {
                  type: 'object',
                  required: ['field', 'message'],
                  properties: {
                    field: { type: 'string' },
                    message: { type: 'string' },
                    value: {}
                  }
                }
              }
            }
          }
        }
      }
    ]
  },

  NotFoundErrorResponse: {
    allOf: [
      { $ref: '#/components/schemas/ErrorResponse' },
      {
        type: 'object',
        properties: {
          error: {
            type: 'object',
            properties: {
              code: { type: 'string', enum: ['NOT_FOUND'], example: 'NOT_FOUND' },
              message: { type: 'string', example: 'Recurso no encontrado' }
            }
          }
        }
      }
    ]
  },

  UnauthorizedErrorResponse: {
    allOf: [
      { $ref: '#/components/schemas/ErrorResponse' },
      {
        type: 'object',
        properties: {
          error: {
            type: 'object',
            properties: {
              code: { type: 'string', enum: ['UNAUTHORIZED', 'TOKEN_EXPIRED', 'TOKEN_INVALID'], example: 'UNAUTHORIZED' },
              message: { type: 'string', example: 'No autorizado - Token inválido o expirado' }
            }
          }
        }
      }
    ]
  },

  ForbiddenErrorResponse: {
    allOf: [
      { $ref: '#/components/schemas/ErrorResponse' },
      {
        type: 'object',
        properties: {
          error: {
            type: 'object',
            properties: {
              code: { type: 'string', enum: ['FORBIDDEN', 'INSUFFICIENT_PERMISSIONS'], example: 'FORBIDDEN' },
              message: { type: 'string', example: 'No tiene permisos para realizar esta acción' }
            }
          }
        }
      }
    ]
  },

  ConflictErrorResponse: {
    allOf: [
      { $ref: '#/components/schemas/ErrorResponse' },
      {
        type: 'object',
        properties: {
          error: {
            type: 'object',
            properties: {
              code: { type: 'string', enum: ['CONFLICT', 'DUPLICATE_ENTRY'], example: 'CONFLICT' },
              message: { type: 'string', example: 'Ya existe un registro con estos datos' }
            }
          }
        }
      }
    ]
  },

  // ==========================================
  // CALENDAR SCHEMAS
  // ==========================================
  CalendarEvent: {
    type: 'object',
    properties: {
      id: { type: 'string', example: 'evt_abc123' },
      summary: { type: 'string', example: 'Entrevista Técnica - Juan Pérez' },
      description: { type: 'string', nullable: true, example: 'Entrevista técnica para puesto de DevOps' },
      location: { type: 'string', nullable: true, example: 'Google Meet / Oficina Santiago' },
      start: {
        type: 'object',
        properties: {
          dateTime: { type: 'string', format: 'date-time', example: '2024-01-20T10:00:00-03:00' },
          timeZone: { type: 'string', example: 'America/Santiago' }
        }
      },
      end: {
        type: 'object',
        properties: {
          dateTime: { type: 'string', format: 'date-time', example: '2024-01-20T11:00:00-03:00' },
          timeZone: { type: 'string', example: 'America/Santiago' }
        }
      },
      attendees: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            email: { type: 'string', format: 'email' },
            displayName: { type: 'string' },
            responseStatus: { type: 'string', enum: ['needsAction', 'declined', 'tentative', 'accepted'] }
          }
        }
      },
      reminders: {
        type: 'object',
        properties: {
          useDefault: { type: 'boolean' },
          overrides: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                method: { type: 'string', enum: ['email', 'popup'] },
                minutes: { type: 'integer' }
              }
            }
          }
        }
      },
      conferencing: {
        type: 'object',
        properties: {
          meetLink: { type: 'string', format: 'uri', nullable: true },
          meetCode: { type: 'string', nullable: true }
        }
      },
      status: { type: 'string', enum: ['confirmed', 'tentative', 'cancelled'], default: 'confirmed' },
      visibility: { type: 'string', enum: ['default', 'public', 'private', 'confidential'], default: 'default' },
      createdAt: { type: 'string', format: 'date-time' },
      updatedAt: { type: 'string', format: 'date-time' }
    }
  },

  CalendarEventInput: {
    type: 'object',
    required: ['summary', 'start', 'end'],
    properties: {
      summary: { type: 'string', minLength: 1, maxLength: 200 },
      description: { type: 'string', maxLength: 5000, nullable: true },
      location: { type: 'string', maxLength: 500, nullable: true },
      start: {
        type: 'object',
        required: ['dateTime', 'timeZone'],
        properties: {
          dateTime: { type: 'string', format: 'date-time' },
          timeZone: { type: 'string', default: 'America/Santiago' }
        }
      },
      end: {
        type: 'object',
        required: ['dateTime', 'timeZone'],
        properties: {
          dateTime: { type: 'string', format: 'date-time' },
          timeZone: { type: 'string', default: 'America/Santiago' }
        }
      },
      attendees: {
        type: 'array',
        items: {
          type: 'object',
          required: ['email'],
          properties: {
            email: { type: 'string', format: 'email' },
            displayName: { type: 'string' }
          }
        }
      },
      reminders: {
        type: 'object',
        properties: {
          useDefault: { type: 'boolean', default: true },
          overrides: {
            type: 'array',
            items: {
              type: 'object',
              required: ['method', 'minutes'],
              properties: {
                method: { type: 'string', enum: ['email', 'popup'] },
                minutes: { type: 'integer', minimum: 0 }
              }
            }
          }
        }
      },
      conferencing: {
        type: 'object',
        properties: {
          createMeetLink: { type: 'boolean', default: true }
        }
      }
    }
  },

  // ==========================================
  // DRIVE SCHEMAS
  // ==========================================
  DriveFile: {
    type: 'object',
    properties: {
      id: { type: 'string', example: '1a2b3c4d5e6f' },
      name: { type: 'string', example: 'CV_Juan_Perez.pdf' },
      mimeType: { type: 'string', example: 'application/pdf' },
      size: { type: 'integer', description: 'Tamaño en bytes', example: 245760 },
      webViewLink: { type: 'string', format: 'uri', example: 'https://drive.google.com/file/d/1a2b3c4d5e6f/view' },
      webContentLink: { type: 'string', format: 'uri', nullable: true, description: 'Link de descarga directa' },
      thumbnailLink: { type: 'string', format: 'uri', nullable: true },
      parents: { type: 'array', items: { type: 'string' }, example: ['folder_id_123'] },
      createdTime: { type: 'string', format: 'date-time', example: '2024-01-15T10:30:00.000Z' },
      modifiedTime: { type: 'string', format: 'date-time', example: '2024-01-15T10:30:00.000Z' },
      createdBy: {
        type: 'object',
        properties: {
          displayName: { type: 'string' },
          emailAddress: { type: 'string', format: 'email' }
        }
      },
      lastModifyingUser: {
        type: 'object',
        properties: {
          displayName: { type: 'string' },
          emailAddress: { type: 'string', format: 'email' }
        }
      },
      shared: { type: 'boolean', example: false },
      ownedByMe: { type: 'boolean', example: true },
      capabilities: {
        type: 'object',
        properties: {
          canEdit: { type: 'boolean' },
          canDelete: { type: 'boolean' },
          canShare: { type: 'boolean' },
          canDownload: { type: 'boolean' }
        }
      }
    }
  },

  DriveFileInput: {
    type: 'object',
    required: ['name', 'mimeType', 'content'],
    properties: {
      name: { type: 'string', maxLength: 255 },
      mimeType: { type: 'string', example: 'application/pdf' },
      content: { type: 'string', format: 'binary', description: 'Archivo en base64 o multipart/form-data' },
      parents: { type: 'array', items: { type: 'string' }, description: 'IDs de carpetas padre' },
      description: { type: 'string', maxLength: 1000 }
    }
  },

  DriveFolder: {
    type: 'object',
    properties: {
      id: { type: 'string' },
      name: { type: 'string' },
      mimeType: { type: 'string', enum: ['application/vnd.google-apps.folder'] },
      parents: { type: 'array', items: { type: 'string' } },
      webViewLink: { type: 'string', format: 'uri' },
      createdTime: { type: 'string', format: 'date-time' },
      modifiedTime: { type: 'string', format: 'date-time' }
    }
  },

  // ==========================================
  // IA SCHEMAS
  // ==========================================
  IAResponse: {
    type: 'object',
    properties: {
      success: { type: 'boolean', example: true },
      data: {
        type: 'object',
        properties: {
          tipo: { type: 'string', enum: ['evaluacion', 'matching', 'analisis_cv', 'recomendacion', 'screening'], example: 'matching' },
          resultado: { type: 'object', description: 'Resultado específico según el tipo de análisis' },
          confianza: { type: 'number', minimum: 0, maximum: 1, example: 0.87 },
          metadata: {
            type: 'object',
            properties: {
              modelo: { type: 'string', example: 'gpt-4-turbo' },
              tokensUsados: { type: 'integer', example: 1250 },
              tiempoProcesamiento: { type: 'number', example: 2.34 },
              version: { type: 'string', example: '1.0.0' }
            }
          }
        }
      },
      message: { type: 'string', example: 'Análisis completado exitosamente' }
    }
  },

  IAEvaluacionRequest: {
    type: 'object',
    required: ['candidatoId', 'solicitudId', 'tipo'],
    properties: {
      candidatoId: { type: 'integer' },
      solicitudId: { type: 'integer' },
      tipo: { type: 'string', enum: ['tecnica', 'psicolaboral', 'cultural', 'completa'] },
      parametros: {
        type: 'object',
        properties: {
          ponderaciones: {
            type: 'object',
            properties: {
              experiencia: { type: 'number', minimum: 0, maximum: 1 },
              habilidades: { type: 'number', minimum: 0, maximum: 1 },
              educacion: { type: 'number', minimum: 0, maximum: 1 },
              softSkills: { type: 'number', minimum: 0, maximum: 1 }
            }
          }
        }
      }
    }
  },

  IAMatchingRequest: {
    type: 'object',
    required: ['solicitudId'],
    properties: {
      solicitudId: { type: 'integer' },
      candidatosIds: { type: 'array', items: { type: 'integer' }, description: 'Opcional: IDs específicos a evaluar. Si no se envía, evalúa todos los candidatos de la solicitud' },
      topN: { type: 'integer', minimum: 1, maximum: 50, default: 10 }
    }
  },

  // ==========================================
  // EMAIL SCHEMAS
  // ==========================================
  EmailTemplate: {
    type: 'object',
    properties: {
      id: { type: 'string', example: 'bienvenida_candidato' },
      nombre: { type: 'string', example: 'Bienvenida Candidato' },
      asunto: { type: 'string', example: 'Bienvenido al proceso de selección {{empresa}}' },
      cuerpoHtml: { type: 'string', example: '<h1>Hola {{nombre}}</h1><p>Gracias por postular...</p>' },
      cuerpoTexto: { type: 'string', nullable: true, example: 'Hola {{nombre}},\n\nGracias por postular...' },
      variables: { type: 'array', items: { type: 'string' }, example: ['nombre', 'empresa', 'cargo', 'fechaEntrevista'] },
      categoria: { type: 'string', enum: ['bienvenida', 'entrevista', 'oferta', 'rechazo', 'recordatorio', 'notificacion', 'custom'], example: 'bienvenida' },
      activo: { type: 'boolean', example: true }
    }
  },

  EmailSendRequest: {
    type: 'object',
    required: ['to', 'subject', 'html'],
    properties: {
      to: { type: 'array', items: { type: 'string', format: 'email' }, minItems: 1 },
      cc: { type: 'array', items: { type: 'string', format: 'email' } },
      bcc: { type: 'array', items: { type: 'string', format: 'email' } },
      subject: { type: 'string', maxLength: 200 },
      html: { type: 'string' },
      text: { type: 'string' },
      templateId: { type: 'string', description: 'Si se usa template, las variables se pasan en templateData' },
      templateData: { type: 'object', additionalProperties: true },
      attachments: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            filename: { type: 'string' },
            content: { type: 'string', format: 'binary' },
            contentType: { type: 'string' }
          }
        }
      },
      priority: { type: 'string', enum: ['low', 'normal', 'high'], default: 'normal' },
      scheduledAt: { type: 'string', format: 'date-time', nullable: true }
    }
  },

  EmailLog: {
    type: 'object',
    properties: {
      id: { type: 'integer' },
      to: { type: 'array', items: { type: 'string', format: 'email' } },
      cc: { type: 'array', items: { type: 'string', format: 'email' } },
      bcc: { type: 'array', items: { type: 'string', format: 'email' } },
      subject: { type: 'string' },
      status: { type: 'string', enum: ['pendiente', 'enviado', 'fallido', 'rechazado', 'rebotado'] },
      error: { type: 'string', nullable: true },
      messageId: { type: 'string', nullable: true },
      templateId: { type: 'string', nullable: true },
      intentos: { type: 'integer', default: 0 },
      enviadoEn: { type: 'string', format: 'date-time', nullable: true },
      createdAt: { type: 'string', format: 'date-time' }
    }
  },

  // ==========================================
  // DASHBOARD SCHEMAS
  // ==========================================
  DashboardMetrics: {
    type: 'object',
    properties: {
      totalCandidatos: { type: 'integer', example: 1250 },
      candidatosNuevos: { type: 'integer', example: 45 },
      candidatosEnProceso: { type: 'integer', example: 120 },
      candidatosContratados: { type: 'integer', example: 89 },
      totalSolicitudes: { type: 'integer', example: 85 },
      solicitudesAbiertas: { type: 'integer', example: 12 },
      solicitudesEnProceso: { type: 'integer', example: 25 },
      solicitudesFinalizadas: { type: 'integer', example: 48 },
      tiempoPromedioContratacion: { type: 'number', example: 23.5, description: 'Días promedio' },
      tasaConversion: { type: 'number', example: 0.18, description: 'Porcentaje de candidatos contratados / postulados' },
      costoPromedioContratacion: { type: 'number', example: 450000, description: 'CLP' },
      candidatosPorFuente: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            fuente: { type: 'string' },
            cantidad: { type: 'integer' },
            porcentaje: { type: 'number' }
          }
        }
      },
      candidatosPorEstado: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            estado: { type: 'string' },
            cantidad: { type: 'integer' }
          }
        }
      },
      solicitudesPorArea: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            area: { type: 'string' },
            cantidad: { type: 'integer' }
          }
        }
      },
      tendenciaMensual: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            mes: { type: 'string', example: '2024-01' },
            postulaciones: { type: 'integer' },
            contrataciones: { type: 'integer' }
          }
        }
      }
    }
  },

  // ==========================================
  // HEALTH CHECK
  // ==========================================
  HealthCheck: {
    type: 'object',
    properties: {
      status: { type: 'string', enum: ['ok', 'degraded', 'down'], example: 'ok' },
      timestamp: { type: 'string', format: 'date-time', example: '2024-01-15T10:30:00.000Z' },
      uptime: { type: 'number', example: 3600.5, description: 'Segundos de actividad' },
      version: { type: 'string', example: '1.0.0' },
      environment: { type: 'string', enum: ['development', 'staging', 'production'], example: 'development' },
      checks: {
        type: 'object',
        properties: {
          database: {
            type: 'object',
            properties: {
              status: { type: 'string', enum: ['up', 'down'], example: 'up' },
              latency: { type: 'number', example: 12.5 },
              details: { type: 'object' }
            }
          },
          redis: {
            type: 'object',
            properties: {
              status: { type: 'string', enum: ['up', 'down'], example: 'up' },
              latency: { type: 'number', example: 5.2 }
            }
          },
          googleApis: {
            type: 'object',
            properties: {
              drive: { type: 'string', enum: ['up', 'down'], example: 'up' },
              calendar: { type: 'string', enum: ['up', 'down'], example: 'up' },
              gmail: { type: 'string', enum: ['up', 'down'], example: 'up' }
            }
          },
          externalServices: {
            type: 'object',
            properties: {
              ia: { type: 'string', enum: ['up', 'down'], example: 'up' },
              storage: { type: 'string', enum: ['up', 'down'], example: 'up' }
            }
          }
        }
      }
    }
  }
};

export default schemas;