# AquaChile - Sistema de Evaluación Psicolaboral

Sistema Full Stack para la gestión de evaluaciones psicolaborales de AquaChile.

## Stack Tecnológico

- **Frontend**: React 19 + Vite + Tailwind CSS 4 + Lucide React + React Router v7
- **Backend**: Node.js + Express + PostgreSQL
- **Base de Datos**: PostgreSQL 15 (Docker)
- **Contenedorización**: Docker Compose
- **Testing**: Vitest + @testing-library/react + @testing-library/jest-dom

## Estructura del Proyecto

```
AquaChile_FSTK/
├── docker-compose.yml          # Configuración de PostgreSQL
├── package.json                # Dependencias del frontend
├── docs/                       # Documentación del proyecto (PDFs)
│   ├── Especificación de Requisitos de Software (ERS).pdf
│   └── Evidencia de Vitest.pdf
├── postman/                    # Colecciones y environments Postman
│   ├── collections/
│   ├── environments/
│   └── globals/
├── server/
│   ├── package.json            # Dependencias del backend
│   ├── src/
│   │   ├── index.js            # Servidor Express (API REST)
│   │   └── schema.sql          # Esquema de base de datos
│   └── uploads/                # Carpeta para CVs subidos
└── src/
    ├── components/
    │   ├── candidatos/         # FormCandidato, TablaCandidatos
    │   ├── solicitudes/        # FormSolicitud, TablaSolicitudes
    │   ├── Navbar, Sidebar, ProtectedRoute, LoadingSpinner
    ├── context/AuthContext.jsx # Autenticación con localStorage
    ├── layouts/AppLayout.jsx   # Layout principal con Navbar + Sidebar
    ├── pages/
    │   ├── login.jsx           # Login con validación @aquachile.cl
    │   ├── DashboardPage.jsx   # Dashboard con KPIs desde API
    │   ├── CandidatosPage.jsx  # CRUD candidatos conectado a API
    │   ├── SolicitudesPage.jsx # CRUD solicitudes + cambio de estado
    │   └── NotFoundPage.jsx
    ├── data.js                 # Datos mock (legacy)
    ├── App.jsx                 # Rutas protegidas + públicas
    └── main.jsx                # Punto de entrada
```

## Requisitos Previos

- Node.js 18+
- Docker y Docker Compose
- Git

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

## Endpoints de la API

### Dashboard
- `GET /api/dashboard/stats` - Estadísticas para el dashboard

### Candidatos
- `GET /api/candidatos` - Listar todos los candidatos
- `POST /api/candidatos` - Crear nuevo candidato (con archivo CV opcional)

### Solicitudes
- `GET /api/solicitudes` - Listar todas las solicitudes
- `POST /api/solicitudes` - Crear nueva solicitud
- `PUT /api/solicitudes/:id` - Actualizar estado de solicitud

### Usuarios
- `GET /api/usuarios` - Listar usuarios
- `POST /api/usuarios` - Crear usuario

### Health Check
- `GET /api/health` - Verificar estado del servidor

## Estados de Solicitudes

Los estados válidos para las solicitudes son:
- `Pendiente` - Solicitud creada, pendiente de asignación
- `En Proceso` - Evaluación en curso
- `Completado` - Evaluación finalizada
- `Finalizada` - Proceso completamente cerrado

## Subida de Archivos

Los CVs se suben a la carpeta `server/uploads/` y son accesibles vía `http://localhost:5000/uploads/<filename>`.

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

## Variables de Entorno

El backend usa las siguientes variables (configuradas en `server/src/index.js`):

```javascript
const pool = new Pool({
  user: process.env.DB_USER || 'postgres',
  host: process.env.DB_HOST || 'localhost',
  database: process.env.DB_NAME || 'aquachile_db',
  password: process.env.DB_PASSWORD || 'aquachile_secure_pass',
  port: process.env.DB_PORT || 5432,
});
```

Para desarrollo local, crear `server/.env`:
```env
DB_USER=postgres
DB_HOST=localhost
DB_NAME=aquachile_db
DB_PASSWORD=aquachile_secure_pass
DB_PORT=5432
```

### Modo Desarrollo (sin PostgreSQL)

El servidor incluye un **modo de desarrollo** que permite ejecutar la aplicación sin necesidad de tener PostgreSQL instalado o ejecutándose. Esto es útil para:

- Desarrollo frontend sin configurar base de datos
- Testing rápido de la UI
- Demostraciones sin infraestructura completa

**Cómo funciona:**
- Si las credenciales de base de datos usan los valores por defecto (`localhost` + `aquachile_secure_pass`), el servidor detecta que está en modo desarrollo
- Los endpoints de base de datos retornan **datos mock** (simulados) en lugar de fallar
- Las funcionalidades que no requieren BD (Google Drive, Calendar, Email) funcionan normalmente
- Verás el mensaje: `[DB] Using development mode - PostgreSQL connection skipped` al iniciar

**Para habilitar PostgreSQL real:**
1. Levantar PostgreSQL con Docker: `docker compose up -d`
2. O configurar credenciales reales en `server/.env` (cambiar password, host, etc.)

---

### Integraciones Externas (Resend, Google Calendar, Google Drive)

Para habilitar las integraciones, agregar al archivo `server/.env`:

```env
# Resend (Email transaccional)
RESEND_API_KEY=re_xxxxxxxxxxxx
RESEND_FROM_EMAIL=noreply@aquachile.cl

# Google OAuth (Calendar & Drive)
GOOGLE_CLIENT_ID=xxxxx.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=xxxxx
GOOGLE_REDIRECT_URI=http://localhost:5000/api/auth/google/callback
GOOGLE_REFRESH_TOKEN=xxxxx

# Google Drive
GOOGLE_DRIVE_FOLDER_ID=xxxxx

# Frontend URL (para enlaces en emails)
FRONTEND_URL=http://localhost:5173
```

Ver sección **Credenciales Requeridas** más abajo para detalles sobre cómo obtener cada credencial.

## Nuevas Integraciones

### Resend (Emails Transaccionales)
Envío de emails automáticos para:
- **Confirmación de postulación** - Email de bienvenida al candidato al registrarse
- **Notificación de nueva solicitud** - Aviso al analista cuando se le asigna una solicitud
- **Actualización de estado** - Notificación a analista y candidato al cambiar estado
- **Evaluación programada** - Confirmación de cita con detalles y enlace a Google Calendar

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

### Nuevos Endpoints de la API

#### Email (Resend)
| Método | Endpoint | Descripción |
|--------|----------|-------------|
| POST | `/api/email/send` | Enviar email genérico |
| POST | `/api/email/candidate-confirmation` | Confirmación de postulación |
| POST | `/api/email/solicitud-notification` | Notificar analista de nueva solicitud |
| POST | `/api/email/status-update` | Notificar cambio de estado |
| POST | `/api/email/evaluation-scheduled` | Confirmar evaluación programada |

#### Google Calendar
| Método | Endpoint | Descripción |
|--------|----------|-------------|
| POST | `/api/calendar/events` | Crear evento genérico |
| POST | `/api/calendar/evaluation` | Crear evaluación desde solicitud |
| GET | `/api/calendar/events` | Listar eventos próximos |
| GET | `/api/calendar/events/:id` | Obtener evento específico |
| PUT | `/api/calendar/events/:id` | Actualizar evento |
| DELETE | `/api/calendar/events/:id` | Eliminar evento |

#### Google Drive
| Método | Endpoint | Descripción |
|--------|----------|-------------|
| POST | `/api/drive/upload` | Subir archivo genérico |
| POST | `/api/drive/candidate-cv` | Subir CV de candidato |
| GET | `/api/drive/files/:id` | Obtener enlace de archivo |
| DELETE | `/api/drive/files/:id` | Eliminar archivo |
| POST | `/api/drive/folders` | Crear carpeta |
| GET | `/api/drive/folders/:id/files` | Listar archivos en carpeta |
| GET | `/api/drive/health` | Verificar conexión a Google Drive |

### Troubleshooting Google Drive

**Error: "Could not create or find candidate folder"**
- Verificar que `GOOGLE_DRIVE_FOLDER_ID` apunte a una carpeta existente en Google Drive
- La cuenta de servicio / usuario OAuth debe tener permisos de **Editor** en esa carpeta
- Usar el endpoint `GET /api/drive/health` para diagnosticar la conexión

**Error: "Google Drive authentication failed"**
- Verificar que `GOOGLE_REFRESH_TOKEN` sea válido (expiran si no se usan por mucho tiempo)
- Regenerar el refresh token siguiendo los pasos en **Credenciales Requeridas → Google Cloud Console**

**Error: "Insufficient permissions"**
- La carpeta raíz (`GOOGLE_DRIVE_FOLDER_ID`) debe ser propiedad de la cuenta OAuth o compartida con permisos de Editor
- Para cuentas de servicio: compartir la carpeta con el email de la cuenta de servicio

**CV no aparece en Google Drive:**
1. Verificar logs del servidor: `[DEBUG SERVER] Drive CV upload request`
2. Verificar endpoint health: `GET /api/drive/health`
3. Revisar que el archivo se subió correctamente (respuesta `success: true` con `file.id`)
4. El CV se organiza en: `GOOGLE_DRIVE_FOLDER_ID / {RUT - Nombre} / CV_Nombre_timestamp.pdf`

## Credenciales Requeridas

### Resend
1. Crear cuenta en [resend.com](https://resend.com)
2. Verificar dominio (`aquachile.cl`) o usar dominio sandbox
3. Crear API Key en **API Keys** → **Create API Key**
4. Agregar a `server/.env`:
   ```env
   RESEND_API_KEY=re_xxxxxxxxxxxx
   RESEND_FROM_EMAIL=noreply@aquachile.cl
   ```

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
7. Agregar a `server/.env`:
   ```env
   GOOGLE_CLIENT_ID=xxxxx.apps.googleusercontent.com
   GOOGLE_CLIENT_SECRET=xxxxx
   GOOGLE_REDIRECT_URI=http://localhost:5000/api/auth/google/callback
   GOOGLE_REFRESH_TOKEN=xxxxx
   GOOGLE_DRIVE_FOLDER_ID=xxxxx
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

Los siguientes documentos están disponibles en la carpeta [`docs/`](docs/):

### Especificaciones y Evidencias
- **[Especificación de Requisitos de Software (ERS)](docs/Especificaci%C3%B3n%20de%20Requisitos%20de%20Software%20(ERS).pdf)** — Documento técnico con requisitos funcionales, no funcionales, alcance del sistema, correspondencia con stakeholders y matriz de trazabilidad.
- **[Evidencia de Vitest](docs/Evidencia%20de%20Vitest.pdf)** — Capturas y resultados de la suite de pruebas automatizadas (57 tests pasando) con Vitest + @testing-library/react.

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

## Licencia

Proyecto interno de AquaChile - 2026