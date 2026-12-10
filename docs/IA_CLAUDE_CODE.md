# Plan de implementación para Claude Code: IA de preguntas de entrevista (Ollama local)

Proyecto AquaChile_FSTK · DSY1104 · EA3

> **Cómo usar este archivo (para la persona, no para Claude Code)**
>
> 1. Copia este archivo al repo como `docs/IA_CLAUDE_CODE.md` y crea una rama: `git checkout -b feature/ia-backend`.
> 2. Instala Ollama y el modelo tú mismo (Fase 0 lo comprueba, pero no lo instala).
> 3. Abre Claude Code en la raíz del repo y pega este primer mensaje:
>    `Lee docs/IA_CLAUDE_CODE.md completo. Ejecuta SOLO la Fase 0 y repórtame. No modifiques archivos.`
> 4. Revisa el reporte y avanza una fase por vez: `Continúa con la Fase 1`, y así. Revisa el diff de cada fase antes de seguir y haz tú los commits con tu usuario de Git.
> 5. Opcional: pega las secciones «Contexto» y «Reglas de trabajo» en un `CLAUDE.md` en la raíz para que se carguen siempre.

---

## Objetivo

Agregar una función de IA que apoye al analista de reclutamiento: desde una solicitud, generar **preguntas de entrevista sugeridas** según cargo, familia de cargo y unidad, usando un modelo pequeño **local con Ollama**.

Requisitos de la pauta que esta función debe cumplir:

- La IA es **apoyo**, nunca decide contratación ni descarte.
- Se **muestran los criterios** usados y se **advierten las limitaciones**.
- **Revisión humana obligatoria**: nada se usa hasta que el analista selecciona las preguntas.
- **No se envían datos personales** ni CV a ningún modelo. Solo cargo, familia de cargo y unidad.
- Pruebas unitarias y funcionales, con cobertura de líneas ≥85% en frontend y backend por separado.

## Contexto del proyecto (verificado en el repo)

- Monorepo: frontend React 19 + Vite + Tailwind 4 en la raíz (`src/`), backend Node + Express (ESM) + PostgreSQL en `server/`.
- Backend: todo en `server/src/index.js` (~300 líneas). Ya hace `import dotenv from 'dotenv'; dotenv.config();`. Variables en `server/.env` (ya ignorado por `.gitignore`). Endpoints actuales: `/api/dashboard/stats`, `/api/candidatos` (GET, POST con multer), `/api/solicitudes` (GET, POST, PUT /:id), `/api/usuarios` (GET, POST), `/api/health`. Conexión con `pg.Pool`.
- Base de datos: tablas `usuarios`, `candidatos` (con `familia_cargo`), `solicitudes` (con `cargo_postulado`, `unidad`, `candidato_id`), `evaluaciones`. Esquema en `server/schema.sql`. **No modificar el esquema.**
- Frontend: las llamadas usan `const API_BASE = import.meta.env.VITE_API_BASE || '/api';` (proxy de Vite en desarrollo). Seguir esa convención.
- Sesión actual: `AuthContext` guarda el usuario en `localStorage` con la clave `aquachile_session`. **Todavía no hay JWT** ni Swagger.
- Frontend tests: Vitest + React Testing Library + user-event, `globals: true`, `src/test/setup.js` ya define `global.fetch = vi.fn()` y un mock de `localStorage`. Cobertura con v8 (`npx vitest run --coverage`).
- Backend: **no tiene pruebas ni script de test** todavía.
- Estilos: clases Tailwind inline; mira `SolicitudesPage.jsx` (skeleton, `ErrorMessage`) para mantener el estilo.
- Idioma: textos de interfaz, mensajes de error y comentarios en español.

## Reglas de trabajo (obligatorias)

1. **Una fase por vez.** Al terminar una fase: corre sus verificaciones, reporta qué hiciste (archivos tocados, comandos y resultados) y **detente** hasta que te digan que continúes.
2. **Inspecciona antes de editar.** Si algo del contexto de arriba no coincide con el repo, repórtalo en vez de asumir.
3. **No hagas `git commit` ni `git push`.** Deja los cambios en el árbol de trabajo y propón un mensaje de commit (formato `feat(ia): ...`, `test(ia): ...`, `docs(ia): ...`). La persona commitea con su usuario para que el historial de Git refleje sus aportes.
4. **Alcance mínimo.** No refactorices ni reformatees código que no pertenezca a la tarea (la Fase 5 es la única que reestructura `index.js`, y solo con plan aprobado).
5. **Dependencias:** instala solo las listadas en cada fase. Nada global.
6. **Secretos:** nunca escribas credenciales reales. Solo `server/.env.example`. No toques `server/uploads/` ni subas CV.
7. **Privacidad:** al modelo solo viajan `cargo`, `familia` y `unidad`. Prohibido enviar nombre, RUT, email, CV u observaciones.
8. **Sin trampas de cobertura:** no bajes umbrales, no excluyas archivos de la cobertura para cumplir el 85%, no uses `it.skip`. Si algo falla dos veces seguidas, detente y explica el problema.
9. **No inventes seguridad:** no crees una autenticación falsa. Donde falte JWT deja un comentario `// TODO(JWT): proteger con middleware de autenticación y rol` y menciónalo en tu reporte.

---

## Fase 0 · Reconocimiento (sin modificar archivos)

**Objetivo:** confirmar el entorno y el punto de partida.

Tareas:

1. Lee: `server/src/index.js`, `server/schema.sql`, `src/pages/SolicitudesPage.jsx`, `src/components/solicitudes/TablaSolicitudes.jsx`, `src/components/solicitudes/FormSolicitud.jsx`, `src/context/AuthContext.jsx`, `vitest.config.js`, `src/test/setup.js` y un test existente (por ejemplo `TablaSolicitudes.test.jsx`).
2. Verifica `node --version` (se requiere 18 o superior).
3. Verifica Ollama: `curl http://localhost:11434/api/tags`. Si no responde o no aparece el modelo `llama3.2:3b`, **no intentes instalarlo**: dile a la persona qué falta (`ollama pull llama3.2:3b`).
4. Corre la línea base del frontend: `npx vitest run --coverage` y anota el % de líneas actual y los tests que fallen antes de cualquier cambio.

**Reporta:** estructura relevante, cómo `TablaSolicitudes` recibe filas y acciones (props), si existe algún patrón de modal o panel lateral reutilizable, el estado de Ollama, la cobertura base y cualquier discrepancia con el contexto.

---

## Fase 1 · Servicio de IA en el backend

**Objetivo:** `server/src/services/aiService.js`, aislado y testeable.

Contrato de la función:

```js
generarPreguntasEntrevista({ cargo, familia, unidad, cantidad = 8 })
```

Debe devolver exactamente:

```js
{
  preguntas: [{ categoria, pregunta, objetivo }],
  criterios: [/* strings */],
  advertencia: '...',
  modelo: '<nombre del modelo>',
  requiere_revision_humana: true,
  generado_en: '<ISO 8601>'
}
```

Requisitos:

- Llamar a `POST ${OLLAMA_URL}/api/chat` con `fetch` nativo (sin librerías nuevas), con `stream: false`, `format: 'json'`, `keep_alive: '10m'`, `options: { temperature: 0.4 }` y `signal: AbortSignal.timeout(AI_TIMEOUT_MS)`.
- Variables de entorno con valores por defecto: `OLLAMA_URL=http://localhost:11434`, `OLLAMA_MODEL=llama3.2:3b`, `AI_TIMEOUT_MS=60000`. Crear `server/.env.example` con estas tres.
- Mensaje de sistema (en español) que indique: asistente para analistas de reclutamiento de una empresa acuícola chilena; proponer preguntas de entrevista claras y **sin sesgos** (nada sobre edad, género, religión, salud o situación familiar); responder SOLO un objeto JSON con la clave `preguntas`, lista de objetos con `categoria` (conductual, situacional o tecnica), `pregunta` y `objetivo`.
- Mensaje de usuario construido solo con cargo, familia y unidad (cada uno recortado a 100 caracteres) y la cantidad pedida. Limitar `cantidad` a un máximo razonable (12).
- Validar la respuesta del modelo: descartar elementos sin `pregunta` de tipo string no vacío, normalizar `categoria` (por defecto `general`) y `objetivo` (por defecto vacío). Si no queda ninguna pregunta válida, error 502.
- Exportar `AiError` (con `status`), `CRITERIOS` y `ADVERTENCIA`. Criterios sugeridos: «Preguntas basadas solo en cargo, familia de cargo y unidad», «Mezcla de preguntas conductuales, situacionales y técnicas», «Sin datos personales del candidato». La advertencia debe decir que son sugerencias de un modelo de IA local, pueden contener errores o sesgos, requieren revisión humana y no constituyen una decisión de contratación o descarte.

Tabla de errores del servicio:

| Situación | `status` |
|---|---|
| No se puede conectar con Ollama | 503 |
| Timeout (`err.name === 'TimeoutError'`) | 504 |
| Ollama responde HTTP no OK | 502 |
| `message.content` no es JSON válido | 502 |
| JSON sin preguntas válidas | 502 |

**Criterios de aceptación:** el módulo no importa nada de Express ni de `pg`; no lee variables fuera de las tres indicadas; no hay datos personales en el cuerpo enviado a Ollama.

**Verificación manual:** con Ollama activo, `cd server && node -e "import('./src/services/aiService.js').then(m => m.generarPreguntasEntrevista({cargo:'Supervisor de Calidad', familia:'Calidad', unidad:'Planta'})).then(r => console.log(JSON.stringify(r, null, 2)))"`.

**Commit sugerido:** `feat(ia): servicio de preguntas de entrevista con Ollama`

---

## Fase 2 · Endpoint REST

**Objetivo:** `POST /api/ia/preguntas-entrevista` en `server/src/index.js`.

Requisitos:

- Body: `{ solicitud_id }`. Validar que sea entero positivo; si no, **400** con `{ error: 'solicitud_id inválido' }`.
- Consultar con parámetros (nunca concatenar SQL): `SELECT s.cargo_postulado, s.unidad, c.familia_cargo FROM solicitudes s JOIN candidatos c ON c.id = s.candidato_id WHERE s.id = $1`. Si no hay filas, **404** con `{ error: 'Solicitud no encontrada' }`.
- Llamar a `generarPreguntasEntrevista` y responder **200** con el objeto completo.
- Si el error es `AiError`, responder `err.status` con `{ error: err.message }`. Cualquier otro error: log y **500** con `{ error: 'Error interno del servidor' }`.
- Dejar `// TODO(JWT)` justo en la definición de la ruta.
- Usar el mismo estilo de manejo de errores que los otros endpoints del archivo.

**Verificación:** con el backend y la BD levantados (`docker compose up -d`, luego `cd server && npm run dev`), probar con curl o Postman: `solicitud_id` válido (los datos de prueba traen 1 y 2), inválido, inexistente y con Ollama detenido (debe dar 503). Reportar los códigos obtenidos.

**Commit sugerido:** `feat(ia): endpoint POST /api/ia/preguntas-entrevista`

---

## Fase 3 · Pruebas del servicio de IA (backend)

**Objetivo:** infraestructura de pruebas en `server/` y tests de `aiService`.

Tareas:

1. `cd server && npm i -D vitest @vitest/coverage-v8`.
2. Agregar en `server/package.json` el script `"test": "vitest run --coverage"`.
3. Crear `server/vitest.config.js` (entorno `node`, cobertura v8 con reportes `text` y `html`, `include: ['src/**/*.js']`, excluyendo solo archivos de test).
4. Crear `server/src/services/aiService.test.js` simulando `fetch` con `vi.stubGlobal` y limpiando con `vi.unstubAllGlobals()` en `afterEach`. Casos mínimos:
   - Flujo exitoso: devuelve preguntas, criterios, advertencia, modelo y `requiere_revision_humana === true`.
   - Descarta elementos malformados y normaliza `categoria` y `objetivo`.
   - 502 por lista vacía, por contenido no JSON y por HTTP no OK.
   - 503 si `fetch` rechaza (conexión) y 504 si el error es `TimeoutError`.
   - **Privacidad:** parsear el `body` enviado a `fetch` y comprobar que el prompt contiene cargo, familia y unidad, y que no incluye ningún otro dato.
   - Respeta el tope de `cantidad`.

**Aceptación:** `cd server && npm test` pasa y `aiService.js` queda con cobertura de líneas ≥90%. Ten en cuenta que el porcentaje global del backend seguirá bajo hasta la Fase 5; repórtalo tal cual.

**Commit sugerido:** `test(ia): pruebas unitarias de aiService`

---

## Fase 4 · Frontend: componente y pruebas

**Objetivo:** `src/components/solicitudes/PreguntasIA.jsx`, integrado en la pantalla de solicitudes, con revisión humana explícita.

Requisitos del componente (props: `solicitudId`):

- Botón **«Sugerir preguntas con IA»**, deshabilitado y con texto de carga mientras espera.
- Llamada con `fetch` a `` `${API_BASE}/ia/preguntas-entrevista` `` con método POST y body JSON `{ solicitud_id }`, usando `const API_BASE = import.meta.env.VITE_API_BASE || '/api';` como el resto del proyecto.
- Encabezado `Authorization: Bearer <token>` solo si existe `token` en el JSON de `localStorage['aquachile_session']` (preparación para JWT; hoy no estará). Aislarlo en una función pequeña para cambiarlo fácil luego.
- Mostrar siempre la **advertencia** (`role='note'`) y los **criterios** y el modelo (en un `<details>`).
- Lista de preguntas con **checkbox** por pregunta (selección manual) y la categoría visible.
- Botón **«Copiar preguntas seleccionadas»**, deshabilitado si no hay selección; copia con `navigator.clipboard.writeText`.
- Errores: mostrar el mensaje del backend en un elemento con `role='alert'`; si la respuesta no trae JSON, un mensaje genérico.
- Estilos con Tailwind coherentes con el resto de la pantalla. Accesible (labels reales, roles).

Integración: lee `TablaSolicitudes.jsx` y `SolicitudesPage.jsx` y elige la forma **menos invasiva** (por ejemplo un botón de acción por fila que abre un panel o modal; reutiliza el patrón existente si lo hay). No debe romper los tests existentes ni cambiar el flujo de cambio de estado.

Pruebas (`PreguntasIA.test.jsx`, con RTL + user-event y el `global.fetch` mockeado de `setup.js`):

- Éxito: tras clic se ven advertencia, criterios y preguntas.
- Selección: marcar un checkbox habilita «Copiar» y el texto copiado contiene solo las preguntas marcadas (usar `userEvent.setup()` y `navigator.clipboard.readText()`).
- Error 503: aparece `role='alert'` con el mensaje.
- Estado de carga: el botón se deshabilita mientras se espera.
- Con sesión sin `token` no se envía `Authorization`; con `token` sí.
- Un test de integración en `SolicitudesPage` (o `TablaSolicitudes`) que compruebe que el botón de IA aparece y dispara la llamada al endpoint.

**Aceptación:** `npx vitest run --coverage` pasa completo; la cobertura de líneas global del frontend es **≥85%** y no cayó respecto de la línea base de la Fase 0; `npm run lint` sin errores nuevos. Reporta antes/después.

**Commit sugerido:** `feat(ia): panel de preguntas sugeridas en solicitudes` y `test(ia): pruebas del componente PreguntasIA`

---

## Fase 5 · Cobertura del backend ≥85% (hacer en sesión aparte)

**Advertencia:** esta fase toca casi todo `server/src/index.js` y es la más grande. **Antes de editar nada, presenta un plan** y espera aprobación.

Enfoque esperado:

1. Separar la app de Express del arranque: `server/src/app.js` exporta `app` (rutas y middlewares, sin `listen`) y `server/src/index.js` solo importa `app` y hace `listen`. Si el `pool` de `pg` se construye en `app.js`, permitir inyectarlo o mockearlo.
2. Instalar `supertest` como devDependency de `server/`.
3. Mockear `pg` con `vi.mock('pg')` y la subida de archivos con archivos temporales ficticios; no usar la BD real en las pruebas.
4. Cubrir todos los endpoints: éxito y errores (400, 404, 500) de `/api/dashboard/stats`, `/api/candidatos` (incluida validación de tipo y tamaño del archivo), `/api/solicitudes` (GET, POST, PUT con estados válidos e inválidos), `/api/usuarios`, `/api/health` y `/api/ia/preguntas-entrevista` (mockeando `aiService`).
5. Verificar que `npm start` y `npm run dev` siguen funcionando igual.

**Aceptación:** `cd server && npm test` pasa y la cobertura de líneas del backend es **≥85%** medida con el reporte de v8, sin excluir archivos de lógica. Informa el porcentaje real.

**Commit sugerido:** `refactor(server): separa app de index para pruebas` y `test(server): pruebas de endpoints`

---

## Fase 6 · Documentación

**Objetivo:** material para el documento técnico y el README.

Tareas:

1. Crear `docs/ia-integracion.md` con: motivación (por qué Ollama local), arquitectura y flujo (React → endpoint → solicitud en BD → `aiService` → Ollama → validación → React), contrato de la API (request, respuesta y tabla de errores), prompt usado, criterios, **limitaciones** (modelo pequeño, errores y sesgos posibles, latencia, calidad del español), medidas de privacidad, variables de entorno, decisiones de seguridad y la limitación de despliegue (Ollama requiere una máquina propia, por lo que la demo de IA es local).
2. Actualizar `README.md`: nuevo endpoint, variables `OLLAMA_URL`, `OLLAMA_MODEL`, `AI_TIMEOUT_MS`, pasos para instalar Ollama (`ollama pull llama3.2:3b`) y cómo correr las pruebas de frontend y backend.
3. Dejar en `docs/ia-integracion.md` una lista «Capturas para el manual de usuario» (botón, advertencia, criterios, selección y copia). **No generes imágenes**: las toma la persona.

**Aceptación:** los comandos y nombres de archivo del documento existen y funcionan tal como están escritos.

**Commit sugerido:** `docs(ia): documentación de integración y README`

---

## Verificación final (la hace la persona)

1. `docker compose up -d`, luego `cd server && npm run dev`, luego en la raíz `npm run dev` y Ollama activo.
2. Entrar a Solicitudes → abrir la solicitud 1 → **Sugerir preguntas con IA**: se ven advertencia, criterios y preguntas.
3. Seleccionar dos preguntas → **Copiar** → pegar en un editor y comprobar que solo están las seleccionadas.
4. Detener Ollama y repetir: debe verse un mensaje de error claro (503), sin romper la pantalla.
5. `npx vitest run --coverage` (raíz) y `cd server && npm test`: ambos en verde con ≥85% de líneas. Guardar capturas del reporte para el informe de pruebas.
6. Preparar para la presentación: explicar el flujo, el prompt, los límites del modelo, por qué es local, qué **no** hace la IA y cómo se probó. Antes de exponer, generar una vez para que el modelo quede cargado en memoria y tener una captura o video como plan B.

## Pendientes fuera de esta guía

- **JWT y roles:** cuando exista el middleware de autenticación, proteger el endpoint de IA (analista y evaluador) y confirmar que sin token responde 401. Reemplazar el `// TODO(JWT)`.
- **Swagger/OpenAPI:** documentar el endpoint de IA con sus códigos 200, 400, 404, 502, 503 y 504 cuando se agregue Swagger.
