# AquaChile — MVP de Reclutamiento y Evaluación Psicolaboral

Proyecto Full Stack desarrollado para el caso de Vinculación con el Medio (VcM) de AquaChile — **DSY1104 · Desarrollo Fullstack II**. Centraliza el proceso de reclutamiento: publicación/postulación a cargos, gestión de candidatos y solicitudes de evaluación psicolaboral, agendamiento de entrevistas y apoyo de IA para el analista.

## Stack Tecnológico

- **Frontend**: React 19 + Vite + Tailwind CSS 4 + Lucide React + React Router v7
- **Backend**: Node.js + Express (ESM) + PostgreSQL
- **Base de Datos**: PostgreSQL 15 (Docker)
- **Contenedorización**: Docker Compose
- **IA de apoyo**: Ollama (modelo local, por defecto `llama3.2:3b`)
- **Integraciones externas**: Resend (correo), Google Calendar/Meet, Google Drive
- **Testing**: Vitest + @testing-library/react + @testing-library/jest-dom (frontend) · Vitest + Supertest (backend)

## Estructura del Proyecto

```
AquaChile_FSTK/
├── docker-compose.yml           # Configuración de PostgreSQL
├── package.json                 # Dependencias del frontend
├── vitest.config.js             # Config de tests/cobertura frontend
├── docs/                        # Documentación del proyecto (PDFs + notas)
│   ├── ERS.pdf                  # Especificación de Requisitos de Software
│   ├── Evidencia_de_Vitest.pdf  # Evidencia de pruebas backend
│   └── IA_CLAUDE_CODE.md        # Plan de implementación de la función de IA
├── Evidencia_Vitest_Frontend.pdf
├── postman/                     # Colecciones y environments Postman
│   ├── collections/
│   ├── environments/
│   └── globals/
├── server/
│   ├── package.json              # Dependencias del backend
│   ├── schema.sql                # Esquema de base de datos
│   ├── vitest.config.js          # Config de tests/cobertura backend (umbral 85% líneas)
│   ├── uploads/                  # Carpeta local para CVs subidos
│   └── src/
│       ├── app.js                # Fábrica de la app Express (todos los endpoints REST)
│       ├── index.js               # Punto de entrada del servidor
│       ├── routes/google.js       # Endpoints de Email (Resend), Calendar y Drive
│       └── services/
│           ├── aiService.js       # Preguntas de entrevista y análisis de CV (Ollama)
│           ├── email.js           # Envío de correos vía Resend
│           ├── calendar.js        # Integración Google Calendar/Meet
│           ├── drive.js           # Integración Google Drive
│           └── serviceLoader.js   # Carga perezosa de los servicios externos
└── src/
    ├── components/
    │   ├── candidatos/            # FormCandidato, TablaCandidatos, TablaEntrevistados,
    │   │                          # TablaCandidatosEnEspera, CancelModal
    │   ├── solicitudes/            # FormSolicitud, TablaSolicitudes, PreguntasIA
    │   ├── dashboard/              # MejorCandidatoCard (sugerencia de IA)
    │   ├── DriveFileUpload.jsx     # Subida de CV a Google Drive
    │   ├── CalendarPicker.jsx      # Selección de fecha/hora para Calendar
    │   ├── EmailNotification.jsx
    │   ├── Navbar, Sidebar, ProtectedRoute, LoadingSpinner
    ├── context/AuthContext.jsx    # Sesión de usuario (ver sección Roles y Autenticación)
    ├── layouts/AppLayout.jsx      # Layout interno (Navbar + Sidebar)
    ├── pages/
    │   ├── LandingPage.jsx         # Portal público de inicio
    │   ├── login.jsx                # Login
    │   ├── PostulacionPage.jsx      # Postulación pública a un cargo (con CV)
    │   ├── DashboardPage.jsx        # Dashboard con KPIs + mejor candidato (IA)
    │   ├── CandidatosPage.jsx       # CRUD candidatos conectado a la API
    │   ├── SolicitudesPage.jsx      # CRUD solicitudes + cambio de estado + IA
    │   └── NotFoundPage.jsx
    ├── constants/cargos.js         # Catálogo de cargos y familias de cargo
    ├── utils/rut.js                # Validación/formato de RUT
    ├── api.js
    ├── App.jsx                     # Definición de rutas públicas y protegidas
    └── main.jsx
```

## Rutas de la Aplicación

| Ruta | Acceso | Descripción |
|---|---|---|
| `/` | Público | Landing con acceso a postulación y login |
| `/login` | Público | Inicio de sesión interno |
| `/postular` | Público | Formulario de postulación a un cargo + CV |
| `/dashboard` | Protegida | KPIs y sugerencia de mejor candidato (IA) |
| `/candidatos` | Protegida | Gestión de candidatos |
| `/solicitudes` | Protegida | Gestión de solicitudes, estados y preguntas de entrevista (IA) |

## Roles y Autenticación

- La base de datos define el rol de cada usuario interno en `usuarios.rol`, restringido a `analista` o `evaluador` (ver `server/schema.sql`).
- La sesión se gestiona en el **frontend** (`AuthContext`), guardando el usuario en `localStorage` bajo la clave `aquachile_session`. `ProtectedRoute` solo valida que exista una sesión activa; **aún no diferencia vistas ni permisos por rol** (analista, evaluador, jefatura), y **todavía no implementa JWT real** en el backend (los endpoints internos no verifican token ni rol).
- Esto es una tarea pendiente respecto a la pauta de la EFT — ver [Estado frente a la pauta de la EFT](#estado-frente-a-la-pauta-de-la-eft).

## Requisitos Previos

- Node.js 18+
- Docker y Docker Compose
- Git
- [Ollama](https://ollama.com) instalado localmente (opcional, solo para la función de IA — ver [Asistencia de IA](#asistencia-de-ia-ollama-local))

## Instalación y Configuración

### 1. Clonar el repositorio

```bash
git clone <url-del-repositorio>
cd AquaChile_FSTK
```

### 2. Levantar la base de datos con Docker

```bash
docker compose up -d
```

Esto creará un contenedor PostgreSQL con:
- **Usuario**: postgres
- **Contraseña**: aquachile_secure_pass
- **Base de datos**: aquachile_db
- **Puerto**: 5432

El esquema SQL se ejecuta automáticamente al iniciar el contenedor.

### 3. Instalar dependencias del Frontend

```bash
npm install
```

### 4. Instalar dependencias del Backend

```bash
cd server && npm install && cd ..
```

### 5. Iniciar el servidor Backend

```bash
cd server && npm run dev
```

El servidor se ejecutará en `http://localhost:5000`

### 6. Iniciar el Frontend

En una nueva terminal:

```bash
npm run dev
```

El frontend se ejecutará en `http://localhost:5173`

### Modo Desarrollo (sin PostgreSQL)

El servidor incluye un **modo de desarrollo** que permite ejecutar la aplicación sin tener PostgreSQL instalado o ejecutándose:

- Si las credenciales de base de datos usan los valores por defecto (`localhost` + `aquachile_secure_pass`), el servidor detecta que está en modo desarrollo.
- Los endpoints de base de datos retornan **datos mock** en lugar de fallar.
- Verás el mensaje `[DB] Using development mode - PostgreSQL connection skipped` al iniciar.

Para habilitar PostgreSQL real: levantar `docker compose up -d` o configurar credenciales reales en `server/.env`.

## Variables de Entorno

El backend usa las siguientes variables (ver `server/.env.example`):

```env
# Base de datos
DB_USER=postgres
DB_HOST=localhost
DB_NAME=aquachile_db
DB_PASSWORD=aquachile_secure_pass
DB_PORT=5432

# IA (Ollama local)
OLLAMA_URL=http://localhost:11434
OLLAMA_MODEL=llama3.2:3b
AI_TIMEOUT_MS=120000

# Resend (correo transaccional)
RESEND_API_KEY=re_xxxxxxxxxxxx
RESEND_FROM_EMAIL=noreply@aquachile.cl

# Google OAuth (Calendar & Drive)
GOOGLE_CLIENT_ID=xxxxx.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=xxxxx
GOOGLE_REDIRECT_URI=http://localhost:5000/api/auth/google/callback
GOOGLE_REFRESH_TOKEN=xxxxx
GOOGLE_DRIVE_FOLDER_ID=xxxxx

# Frontend URL (para enlaces en emails)
FRONTEND_URL=http://localhost:5173
```

Ver [Credenciales Requeridas](#credenciales-requeridas) para cómo obtener cada una.

## Endpoints de la API

### Dashboard y salud
| Método | Endpoint | Descripción |
|---|---|---|
| GET | `/api/dashboard/stats` | Estadísticas para el dashboard |
| GET | `/api/health` | Verificar estado del servidor |

### Candidatos
| Método | Endpoint | Descripción |
|---|---|---|
| GET | `/api/candidatos` | Listar todos los candidatos |
| POST | `/api/candidatos` | Crear candidato (con CV opcional) |
| PUT | `/api/candidatos/:id` | Actualizar candidato (p. ej. fecha de entrevista) |
| DELETE | `/api/candidatos/:id` | Eliminar candidato |
| POST | `/api/candidatos/:id/cancel` | Cancelar entrevista (requiere motivo; notifica por correo) |

### Solicitudes
| Método | Endpoint | Descripción |
|---|---|---|
| GET | `/api/solicitudes` | Listar todas las solicitudes |
| POST | `/api/solicitudes` | Crear nueva solicitud |
| PUT | `/api/solicitudes/:id` | Actualizar estado de la solicitud |

### Usuarios
| Método | Endpoint | Descripción |
|---|---|---|
| GET | `/api/usuarios` | Listar usuarios |
| POST | `/api/usuarios` | Crear usuario |

### IA de apoyo
| Método | Endpoint | Descripción |
|---|---|---|
| POST | `/api/ia/preguntas-entrevista` | Generar preguntas de entrevista sugeridas |
| POST | `/api/ia/analizar-cv` | Estimar puntaje/potencial de un CV para un cargo |
| GET | `/api/ia/mejor-candidato` | Sugerencia de mejor candidato para el dashboard |

### Email (Resend)
| Método | Endpoint | Descripción |
|---|---|---|
| POST | `/api/email/send` | Enviar email genérico |
| POST | `/api/email/candidate-confirmation` | Confirmación de postulación |
| POST | `/api/email/solicitud-notification` | Notificar analista de nueva solicitud |
| POST | `/api/email/status-update` | Notificar cambio de estado |
| POST | `/api/email/evaluation-scheduled` | Confirmar evaluación programada |

### Google Calendar
| Método | Endpoint | Descripción |
|---|---|---|
| POST | `/api/calendar/events` | Crear evento genérico |
| POST | `/api/calendar/evaluation` | Crear evaluación desde una solicitud |
| GET | `/api/calendar/events` | Listar eventos próximos |
| GET | `/api/calendar/events/:id` | Obtener evento específico |
| PUT | `/api/calendar/events/:id` | Actualizar evento |
| DELETE | `/api/calendar/events/:id` | Eliminar evento |

### Google Drive
| Método | Endpoint | Descripción |
|---|---|---|
| POST | `/api/drive/upload` | Subir archivo genérico |
| POST | `/api/drive/candidate-cv` | Subir CV de candidato |
| GET | `/api/drive/files/:id` | Obtener enlace de archivo |
| DELETE | `/api/drive/files/:id` | Eliminar archivo |
| POST | `/api/drive/folders` | Crear carpeta |
| GET | `/api/drive/folders/:id/files` | Listar archivos en carpeta |

> Ninguno de estos endpoints valida todavía un token JWT ni el rol del usuario (ver [Roles y Autenticación](#roles-y-autenticación)).

## Estados de Solicitudes

Los estados válidos para las solicitudes son:
- `Pendiente` - Solicitud creada, pendiente de asignación
- `En Proceso` - Evaluación en curso
- `Completado` - Evaluación finalizada
- `Finalizada` - Proceso completamente cerrado

El cambio de estado se gestiona desde `TablaSolicitudes` (selector de estado con persistencia y notificación por correo), a modo de control equivalente a un tablero Kanban.

## Subida de Archivos

Los CVs se suben a `server/uploads/` (modo local) y son accesibles vía `http://localhost:5000/uploads/<filename>`, o se sincronizan a Google Drive cuando la integración está configurada (ver [Google Drive](#google-drive)).

## Asistencia de IA (Ollama local)

El analista cuenta con dos funciones de apoyo basadas en un modelo local servido por Ollama (`server/src/services/aiService.js`), pensadas como **apoyo, nunca como decisión automática**:

- **Preguntas de entrevista** (`POST /api/ia/preguntas-entrevista`): sugiere preguntas conductuales, situacionales y técnicas según cargo, familia de cargo y unidad. El analista las revisa y selecciona antes de usarlas (`PreguntasIA.jsx`).
- **Análisis de CV** (`POST /api/ia/analizar-cv` y `GET /api/ia/mejor-candidato`): entrega un puntaje de potencial, fortalezas, áreas de mejora y una recomendación orientativa, mostrada en el dashboard (`MejorCandidatoCard.jsx`).

Salvaguardas implementadas:
- Al modelo solo se envían **cargo, familia de cargo y unidad** — nunca nombre, RUT, email, CV ni observaciones del candidato.
- Toda respuesta incluye los **criterios usados** y una **advertencia** de que son sugerencias de un modelo local que pueden contener errores o sesgos, requieren revisión humana y no constituyen una decisión de contratación o descarte.
- No existe descarte automático de postulantes: la decisión final siempre la toma una persona.

Detalle del diseño y plan de implementación en [`docs/IA_CLAUDE_CODE.md`](docs/IA_CLAUDE_CODE.md).

## Integraciones Externas (Resend, Google Calendar, Google Drive)

Para habilitar las integraciones, agregar las variables correspondientes a `server/.env` (ver [Variables de Entorno](#variables-de-entorno)).

### Resend (Emails Transaccionales)
Envío de emails automáticos para:
- **Confirmación de postulación** - Email de bienvenida al candidato al registrarse
- **Notificación de nueva solicitud** - Aviso al analista cuando se le asigna una solicitud
- **Actualización de estado** - Notificación a analista y candidato al cambiar estado
- **Evaluación programada / cancelada** - Confirmación o aviso de cancelación de la entrevista

### Google Calendar
Programación automática de evaluaciones:
- Crear eventos de evaluación con candidatos, analistas y evaluadores
- Invitaciones automáticas por email a todos los participantes
- Recordatorios configurables (1 día antes, 30 min antes)
- Zona horaria configurable (Chile Continental, Isla de Pascua, Magallanes, UTC)

### Google Drive
Almacenamiento de documentos en la nube:
- Subida de CVs organizados por carpeta de candidato (RUT + Nombre)
- Enlaces compartibles para visualización y descarga
- Carpeta raíz configurable vía `GOOGLE_DRIVE_FOLDER_ID`
- Sincronización automática al crear candidatos con CV

### Troubleshooting Google Drive

**Error: "Could not create or find candidate folder"**
- Verificar que `GOOGLE_DRIVE_FOLDER_ID` apunte a una carpeta existente en Google Drive
- La cuenta de servicio / usuario OAuth debe tener permisos de **Editor** en esa carpeta

**Error: "Google Drive authentication failed"**
- Verificar que `GOOGLE_REFRESH_TOKEN` sea válido (expiran si no se usan por mucho tiempo)
- Regenerar el refresh token siguiendo los pasos en [Credenciales Requeridas](#credenciales-requeridas)

**Error: "Insufficient permissions"**
- La carpeta raíz (`GOOGLE_DRIVE_FOLDER_ID`) debe ser propiedad de la cuenta OAuth o compartida con permisos de Editor

**CV no aparece en Google Drive:**
1. Revisar los logs del servidor (`[DEBUG SERVER] Drive CV upload request`)
2. Verificar que la subida respondió `success: true` con `file.id`
3. El CV se organiza en: `GOOGLE_DRIVE_FOLDER_ID / {RUT - Nombre} / CV_Nombre_timestamp.pdf`

> Nota: el endpoint `GET /api/drive/health` mencionado en versiones anteriores de este documento **no existe** en el código actual; usar `GET /api/health` y los logs del servidor para diagnosticar.

## Credenciales Requeridas

### Resend
1. Crear cuenta en [resend.com](https://resend.com)
2. Verificar dominio (`aquachile.cl`) o usar dominio sandbox
3. Crear API Key en **API Keys** → **Create API Key**
4. Agregar a `server/.env`: `RESEND_API_KEY`, `RESEND_FROM_EMAIL`

### Google Cloud Console (Calendar & Drive)
1. Crear proyecto en [Google Cloud Console](https://console.cloud.google.com)
2. Habilitar APIs: **Google Calendar API** y **Google Drive API**
3. Crear credenciales OAuth 2.0 (Tipo: Aplicación web)
4. Agregar URI de redirección autorizada: `http://localhost:5000/api/auth/google/callback`
5. Obtener **Client ID** y **Client Secret**

#### Obtener Refresh Token
Ejecutar en navegador:
```
https://accounts.google.com/o/oauth2/auth?
  client_id=TU_CLIENT_ID&
  redirect_uri=http://localhost:5000/api/auth/google/callback&
  scope=https://www.googleapis.com/auth/calendar+https://www.googleapis.com/auth/drive.file&
  response_type=code&
  access_type=offline&
  prompt=consent
```

Intercambiar el código `code` por refresh token:
```bash
curl -X POST https://oauth2.googleapis.com/token \
  -d "code=CODIGO_OBTENIDO" \
  -d "client_id=TU_CLIENT_ID" \
  -d "client_secret=TU_CLIENT_SECRET" \
  -d "redirect_uri=http://localhost:5000/api/auth/google/callback" \
  -d "grant_type=authorization_code"
```

6. Crear carpeta en Google Drive para CVs, obtener **Folder ID** de la URL
7. Agregar a `server/.env` el resto de variables de Google (ver [Variables de Entorno](#variables-de-entorno))

### Ollama (IA local)
1. Instalar Ollama desde [ollama.com](https://ollama.com)
2. Descargar el modelo por defecto: `ollama pull llama3.2:3b`
3. Dejar Ollama corriendo (`ollama serve`, puerto `11434` por defecto)
4. Opcional: ajustar `OLLAMA_URL`, `OLLAMA_MODEL` y `AI_TIMEOUT_MS` en `server/.env`

## Pruebas Automatizadas

- **Frontend**: Vitest + @testing-library/react + jest-dom, cobertura con `@vitest/coverage-v8`. Cubre páginas (`SolicitudesPage`, `CandidatosPage`, `NotFoundPage`) y componentes (`TablaCandidatos`, `FormCandidato`, `TablaSolicitudes`, `FormSolicitud`, `PreguntasIA`, etc.).
- **Backend**: Vitest + Supertest sobre `server/src` (`app.test.js`, `index.test.js`, y pruebas por servicio: `aiService`, `email`, `calendar`, `drive`, `routes/google`). El umbral de cobertura está configurado en `server/vitest.config.js` (**85% de líneas**).

```bash
# Frontend
npm run test          # Ejecutar una vez
npm run test:watch    # Modo watch
npm run test:ui       # Interfaz visual de Vitest

# Frontend con cobertura
npx vitest run --coverage

# Backend
cd server
npm run test          # Ejecuta con cobertura (--coverage)
```

Evidencia de ejecución en [`docs/Evidencia_de_Vitest.pdf`](docs/Evidencia_de_Vitest.pdf) (backend) y [`Evidencia_Vitest_Frontend.pdf`](Evidencia_Vitest_Frontend.pdf) (frontend).

## Desarrollo

### Frontend
```bash
npm run dev          # Servidor de desarrollo
npm run build        # Build para producción
npm run lint         # Linting con Oxlint
```

### Backend
```bash
cd server
npm run dev          # Servidor con watch mode
npm run start        # Servidor en producción
```

## Scripts Útiles

```bash
# Ver logs de la base de datos
docker compose logs -f postgres-db

# Detener la base de datos
docker compose down

# Detener y eliminar volúmenes (¡borra los datos!)
docker compose down -v

# Reiniciar la base de datos
docker compose restart postgres-db
```

## Documentación del Proyecto

Documentos disponibles en [`docs/`](docs/) y en la raíz del repositorio:

- **[Especificación de Requisitos de Software (ERS)](docs/ERS.pdf)** — Requisitos funcionales, no funcionales, alcance del sistema y correspondencia con stakeholders.
- **[Evidencia de Vitest (backend)](docs/Evidencia_de_Vitest.pdf)** y **[Evidencia de Vitest (frontend)](Evidencia_Vitest_Frontend.pdf)** — Capturas y resultados de la suite de pruebas automatizadas.
- **[IA_CLAUDE_CODE.md](docs/IA_CLAUDE_CODE.md)** — Plan de implementación de la función de IA (contexto, fases y reglas de trabajo seguidas).

### Colecciones Postman
La carpeta [`postman/`](postman/) contiene la configuración para probar la API REST:
- **Environment**: `New Collection` — Variable `baseUrl` apuntando a `http://localhost:5000`
- **Collections**: Definición de endpoints en `collections/New Collection/.resources/definition.yaml`

> **Nota**: Para importar en Postman, usar `File > Import` y seleccionar los archivos `.yaml` de la carpeta `postman/`.

## Flujo de Trabajo Git

La rama principal es `main`. Se trabaja en ramas de feature/fix.

```bash
# Ver estado actual
git status

# Cambiar a rama de desarrollo
git checkout fix/Correcciones-varias

# Commit y push
git add .
git commit -m "feat: descripción del cambio"
git push origin fix/Correcciones-varias

# Crear PR hacia main
```

## Estado frente a la pauta de la EFT

Este MVP cubre el flujo de postulación pública, gestión interna de candidatos/solicitudes, correos (Resend), agendamiento (Calendar/Meet), almacenamiento de CV (Drive/local) e IA de apoyo con pruebas automatizadas. Quedan pendientes, a la fecha de este documento, los siguientes puntos de la pauta:

- **JWT real y autorización por rol**: hoy la sesión es un objeto en `localStorage` (sin verificación de token ni de rol en el backend); falta middleware JWT y diferenciación de vistas por rol (analista / evaluador / jefatura).
- **Documentación Swagger/OpenAPI**: la API está documentada vía colecciones Postman, pero no existe especificación Swagger/OpenAPI.
- **Gestión de ofertas públicas**: los cargos disponibles (`src/constants/cargos.js`) son un catálogo fijo; falta un CRUD para que personal autorizado cree, edite, publique, despublique o cierre ofertas.
- **Rol "jefatura"**: la tabla `usuarios` solo admite `analista` o `evaluador`; falta un rol de solo lectura para jefatura con panel diferenciado.
- **Simulación de Microsoft Entra ID** y **tutorial guiado** para nuevos usuarios: aún no implementados.

Se recomienda registrar estos puntos (junto con su solución o justificación) en el informe de correcciones exigido por la EFT.

## Licencia

Proyecto académico — Adaptación de caso VcM AquaChile · DSY1104 · Full Stack II · 2026