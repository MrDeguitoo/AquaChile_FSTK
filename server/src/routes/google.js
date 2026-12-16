// Google Services Routes (Email, Calendar, Drive)
// Registrados desde createApp(pool) - pool disponible por closure

import { loadServices } from '../services/serviceLoader.js';

export function registerGoogleRoutes(app, pool) {
  // ============================================
  // EMAIL ENDPOINTS (Resend)
  // ============================================

  /**
   * @openapi
   * /api/email/send:
   *   post:
   *     summary: Send a generic email
   *     description: |
   *       Send a custom email with full control over recipients, subject, HTML/text content,
   *       attachments, and scheduling. Uses Resend as the email provider.
   *     tags:
   *       - Email
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/EmailSendRequest'
   *     responses:
   *       '200':
   *         description: Email sent successfully
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 success:
   *                   type: boolean
   *                   example: true
   *                 data:
   *                   type: object
   *                   properties:
   *                     id:
   *                       type: string
   *                       description: Resend message ID
   *                       example: "8c9e4e7b-3b6e-4c8a-9f1d-2a3b4c5d6e7f"
   *       '400':
   *         description: Validation error - missing required fields
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ValidationErrorResponse'
   *       '500':
   *         description: Email sending failed
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
   */
  app.post('/api/email/send', async (req, res) => {
    try {
      const { emailService } = await loadServices();
      const { to, subject, html, text } = req.body;

      if (!to || !subject || !html) {
        return res.status(400).json({ error: 'Campos obligatorios: to, subject, html' });
      }

      const result = await emailService.sendEmail({ to, subject, html, text });
      if (result.success) {
        res.json({ success: true, data: result.data });
      } else {
        res.status(500).json({ error: result.error });
      }
    } catch (error) {
      console.error('Error en endpoint de email:', error);
      res.status(500).json({ error: error.message });
    }
  });

  /**
   * @openapi
   * /api/email/candidate-confirmation:
   *   post:
   *     summary: Send candidate welcome/confirmation email
   *     description: |
   *       Sends a welcome email to a candidate confirming their application or interview.
   *       Uses a predefined template with candidate-specific data.
   *     tags:
   *       - Email
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required:
   *               - candidate
   *             properties:
   *               candidate:
   *                 type: object
   *                 required:
   *                   - email
   *                   - nombre
   *                 properties:
   *                   email:
   *                     type: string
   *                     format: email
   *                     description: Candidate email address
   *                     example: "juan.perez@email.com"
   *                   nombre:
   *                     type: string
   *                     description: Candidate full name
   *                     example: "Juan Pérez"
   *                   cargo:
   *                     type: string
   *                     description: Position applied for
   *                     example: "Ingeniero DevOps Senior"
   *                   fechaEntrevista:
   *                     type: string
   *                     format: date-time
   *                     description: Scheduled interview date (optional)
   *                     example: "2024-01-20T10:00:00-03:00"
   *     responses:
   *       '200':
   *         description: Confirmation email sent successfully
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 success:
   *                   type: boolean
   *                   example: true
   *                 data:
   *                   type: object
   *                   properties:
   *                     id:
   *                       type: string
   *                       description: Resend message ID
   *                       example: "8c9e4e7b-3b6e-4c8a-9f1d-2a3b4c5d6e7f"
   *       '400':
   *         description: Validation error - candidate data missing
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ValidationErrorResponse'
   *       '500':
   *         description: Email sending failed
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
   */
  app.post('/api/email/candidate-confirmation', async (req, res) => {
    try {
      const { emailService } = await loadServices();
      const { candidate } = req.body;

      if (!candidate || !candidate.email) {
        return res.status(400).json({ error: 'Datos de candidato requeridos (email obligatorio)' });
      }

      const result = await emailService.sendCandidateConfirmation(candidate);
      if (result.success) {
        res.json({ success: true, data: result.data });
      } else {
        res.status(500).json({ error: result.error });
      }
    } catch (error) {
      console.error('Error enviando confirmación de candidato:', error);
      res.status(500).json({ error: error.message });
    }
  });

  /**
   * @openapi
   * /api/email/solicitud-notification:
   *   post:
   *     summary: Notify analyst of new recruitment request
   *     description: |
   *       Sends a notification email to an analyst when a new solicitud (recruitment request)
   *       is created and assigned to them. Includes solicitud details, candidate info, and analyst info.
   *     tags:
   *       - Email
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required:
   *               - solicitud
   *               - analista
   *               - candidato
   *             properties:
   *               solicitud:
   *                 type: object
   *                 required:
   *                   - id
   *                   - cargo_postulado
   *                   - unidad
   *                   - ubicacion
   *                 properties:
   *                   id:
   *                     type: integer
   *                     example: 1
   *                   cargo_postulado:
   *                     type: string
   *                     example: "Ingeniero DevOps Senior"
   *                   unidad:
   *                     type: string
   *                     example: "Tecnología"
   *                   ubicacion:
   *                     type: string
   *                     example: "Santiago, Región Metropolitana"
   *                   prioridad:
   *                     type: string
   *                     enum: [baja, media, alta, critica]
   *                     example: "alta"
   *               analista:
   *                 type: object
   *                 required:
   *                   - email
   *                   - nombre
   *                 properties:
   *                   email:
   *                     type: string
   *                     format: email
   *                     example: "analista@aquachile.cl"
   *                   nombre:
   *                     type: string
   *                     example: "María González"
   *               candidato:
   *                 type: object
   *                 required:
   *                   - nombre
   *                   - email
   *                 properties:
   *                   nombre:
   *                     type: string
   *                     example: "Juan Pérez"
   *                   email:
   *                     type: string
   *                     format: email
   *                     example: "juan.perez@email.com"
   *                   cargo:
   *                     type: string
   *                     example: "Ingeniero DevOps Senior"
   *                   experiencia:
   *                     type: string
   *                     example: "5 años en AWS, Docker, Kubernetes"
   *     responses:
   *       '200':
   *         description: Notification email sent successfully
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 success:
   *                   type: boolean
   *                   example: true
   *                 data:
   *                   type: object
   *                   properties:
   *                     id:
   *                       type: string
   *                       description: Resend message ID
   *                       example: "8c9e4e7b-3b6e-4c8a-9f1d-2a3b4c5d6e7f"
   *       '400':
   *         description: Validation error - required data missing
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ValidationErrorResponse'
   *       '500':
   *         description: Email sending failed
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
   */
  app.post('/api/email/solicitud-notification', async (req, res) => {
    try {
      const { emailService } = await loadServices();
      const { solicitud, analista, candidato } = req.body;

      if (!solicitud || !analista || !candidato) {
        return res.status(400).json({ error: 'Datos requeridos: solicitud, analista, candidato' });
      }

      const result = await emailService.sendSolicitudNotification(solicitud, analista, candidato);
      if (result.success) {
        res.json({ success: true, data: result.data });
      } else {
        res.status(500).json({ error: result.error });
      }
    } catch (error) {
      console.error('Error enviando notificación de solicitud:', error);
      res.status(500).json({ error: error.message });
    }
  });

  /**
   * @openapi
   * /api/email/status-update:
   *   post:
   *     summary: Send solicitud status change notification
   *     description: |
   *       Sends an email notification when a solicitud's status changes.
   *       Notifies relevant parties (candidate, analyst, hiring manager) about the status transition.
   *     tags:
   *       - Email
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required:
   *               - solicitud
   *               - oldStatus
   *               - newStatus
   *               - candidato
   *               - analista
   *             properties:
   *               solicitud:
   *                 type: object
   *                 required:
   *                   - id
   *                   - cargo_postulado
   *                   - estado
   *                 properties:
   *                   id:
   *                     type: integer
   *                     example: 1
   *                   cargo_postulado:
   *                     type: string
   *                     example: "Ingeniero DevOps Senior"
   *                   estado:
   *                     type: string
   *                     enum: [Pendiente, 'En Proceso', Completado, Finalizada, Rechazado]
   *                     example: "En Proceso"
   *               oldStatus:
   *                 type: string
   *                 enum: [Pendiente, 'En Proceso', Completado, Finalizada, Rechazado]
   *                 description: Previous status of the solicitud
   *                 example: "Pendiente"
   *               newStatus:
   *                 type: string
   *                 enum: [Pendiente, 'En Proceso', Completado, Finalizada, Rechazado]
   *                 description: New status of the solicitud
   *                 example: "En Proceso"
   *               candidato:
   *                 type: object
   *                 required:
   *                   - nombre
   *                   - email
   *                 properties:
   *                   nombre:
   *                     type: string
   *                     example: "Juan Pérez"
   *                   email:
   *                     type: string
   *                     format: email
   *                     example: "juan.perez@email.com"
   *               analista:
   *                 type: object
   *                 required:
   *                   - nombre
   *                   - email
   *                 properties:
   *                   nombre:
   *                     type: string
   *                     example: "María González"
   *                   email:
   *                     type: string
   *                     format: email
   *                     example: "analista@aquachile.cl"
   *     responses:
   *       '200':
   *         description: Status update email sent successfully
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 success:
   *                   type: boolean
   *                   example: true
   *                 data:
   *                   type: object
   *                   properties:
   *                     id:
   *                       type: string
   *                       description: Resend message ID
   *                       example: "8c9e4e7b-3b6e-4c8a-9f1d-2a3b4c5d6e7f"
   *       '400':
   *         description: Validation error - required data missing
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ValidationErrorResponse'
   *       '500':
   *         description: Email sending failed
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
   */
  app.post('/api/email/status-update', async (req, res) => {
    try {
      const { emailService } = await loadServices();
      const { solicitud, oldStatus, newStatus, candidato, analista } = req.body;

      if (!solicitud || !oldStatus || !newStatus || !candidato || !analista) {
        return res.status(400).json({ error: 'Datos requeridos: solicitud, oldStatus, newStatus, candidato, analista' });
      }

      const result = await emailService.sendStatusUpdateEmail(solicitud, oldStatus, newStatus, candidato, analista);
      if (result.success) {
        res.json({ success: true, data: result.data });
      } else {
        res.status(500).json({ error: result.error });
      }
    } catch (error) {
      console.error('Error enviando actualización de estado:', error);
      res.status(500).json({ error: error.message });
    }
  });

  /**
   * @openapi
   * /api/email/evaluation-scheduled:
   *   post:
   *     summary: Send evaluation scheduled confirmation email
   *     description: |
   *       Sends a confirmation email when an evaluation/interview is scheduled for a candidate.
   *       Includes calendar event details (date, time, location, Meet link) and sends to both candidate and analyst.
   *     tags:
   *       - Email
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required:
   *               - solicitud
   *               - eventDetails
   *               - candidato
   *               - analista
   *             properties:
   *               solicitud:
   *                 type: object
   *                 required:
   *                   - id
   *                   - cargo_postulado
   *                 properties:
   *                   id:
   *                     type: integer
   *                     example: 1
   *                   cargo_postulado:
   *                     type: string
   *                     example: "Ingeniero DevOps Senior"
   *               eventDetails:
   *                 type: object
   *                 required:
   *                   - start
   *                   - end
   *                 properties:
   *                   start:
   *                     type: object
   *                     required:
   *                       - dateTime
   *                       - timeZone
   *                     properties:
   *                       dateTime:
   *                         type: string
   *                         format: date-time
   *                         example: "2024-01-20T10:00:00-03:00"
   *                       timeZone:
   *                         type: string
   *                         example: "America/Santiago"
   *                   end:
   *                     type: object
   *                     required:
   *                       - dateTime
   *                       - timeZone
   *                     properties:
   *                       dateTime:
   *                         type: string
   *                         format: date-time
   *                         example: "2024-01-20T11:00:00-03:00"
   *                       timeZone:
   *                         type: string
   *                         example: "America/Santiago"
   *                   location:
   *                     type: string
   *                     description: Physical location or "Google Meet"
   *                     example: "Google Meet"
   *                   meetLink:
   *                     type: string
   *                     format: uri
   *                     description: Google Meet video conference link
   *                     example: "https://meet.google.com/abc-defg-hij"
   *                   description:
   *                     type: string
   *                     description: Event description/notes
   *                     example: "Entrevista técnica para puesto de DevOps"
   *               candidato:
   *                 type: object
   *                 required:
   *                   - nombre
   *                   - email
   *                 properties:
   *                   nombre:
   *                     type: string
   *                     example: "Juan Pérez"
   *                   email:
   *                     type: string
   *                     format: email
   *                     example: "juan.perez@email.com"
   *               analista:
   *                 type: object
   *                 required:
   *                   - nombre
   *                   - email
   *                 properties:
   *                   nombre:
   *                     type: string
   *                     example: "María González"
   *                   email:
   *                     type: string
   *                     format: email
   *                     example: "analista@aquachile.cl"
   *     responses:
   *       '200':
   *         description: Evaluation scheduled email sent successfully
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 success:
   *                   type: boolean
   *                   example: true
   *                 data:
   *                   type: object
   *                   properties:
   *                     id:
   *                       type: string
   *                       description: Resend message ID
   *                       example: "8c9e4e7b-3b6e-4c8a-9f1d-2a3b4c5d6e7f"
   *       '400':
   *         description: Validation error - required data missing
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ValidationErrorResponse'
   *       '500':
   *         description: Email sending failed
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
   */
  app.post('/api/email/evaluation-scheduled', async (req, res) => {
    try {
      const { emailService } = await loadServices();
      const { solicitud, eventDetails, candidato, analista } = req.body;

      if (!solicitud || !eventDetails || !candidato || !analista) {
        return res.status(400).json({ error: 'Datos requeridos: solicitud, eventDetails, candidato, analista' });
      }

      const result = await emailService.sendEvaluationScheduledEmail(solicitud, eventDetails, candidato, analista);
      if (result.success) {
        res.json({ success: true, data: result.data });
      } else {
        res.status(500).json({ error: result.error });
      }
    } catch (error) {
      console.error('Error enviando confirmación de evaluación programada:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // ============================================
  // GOOGLE CALENDAR ENDPOINTS
  // ============================================

  /**
   * @openapi
   * /api/calendar/events:
   *   post:
   *     summary: Crear un nuevo evento en Google Calendar
   *     description: Crea un evento en el calendario de Google con los detalles proporcionados. Permite especificar asistentes, ubicación, recordatorios y enlace de Google Meet.
   *     tags: [Calendar]
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/CalendarEventInput'
   *           example:
   *             summary: "Entrevista Técnica - Juan Pérez"
   *             description: "Entrevista técnica para puesto de DevOps"
   *             location: "Google Meet"
   *             start:
   *               dateTime: "2024-01-20T10:00:00-03:00"
   *               timeZone: "America/Santiago"
   *             end:
   *               dateTime: "2024-01-20T11:00:00-03:00"
   *               timeZone: "America/Santiago"
   *             attendees:
   *               - email: "juan.perez@email.com"
   *                 displayName: "Juan Pérez"
   *               - email: "analista@aquachile.cl"
   *                 displayName: "María González"
   *             reminders:
   *               useDefault: false
   *               overrides:
   *                 - method: "email"
   *                   minutes: 30
   *                 - method: "popup"
   *                   minutes: 10
   *             conferencing:
   *               createMeetLink: true
   *     responses:
   *       '201':
   *         description: Evento creado exitosamente
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 success:
   *                   type: boolean
   *                   example: true
   *                 event:
   *                   $ref: '#/components/schemas/CalendarEvent'
   *             example:
   *               success: true
   *               event:
   *                 id: "evt_abc123"
   *                 summary: "Entrevista Técnica - Juan Pérez"
   *                 start:
   *                   dateTime: "2024-01-20T10:00:00-03:00"
   *                   timeZone: "America/Santiago"
   *                 end:
   *                   dateTime: "2024-01-20T11:00:00-03:00"
   *                   timeZone: "America/Santiago"
   *                 conferencing:
   *                   meetLink: "https://meet.google.com/abc-defg-hij"
   *       '400':
   *         description: Error de validación - campos obligatorios faltantes
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ValidationErrorResponse'
   *             example:
   *               error: "Campos obligatorios: summary, start, end"
   *       '500':
   *         description: Error interno del servidor
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
   *             example:
   *               error: "Error creando evento de calendario"
   */
  // POST /api/calendar/events
  app.post('/api/calendar/events', async (req, res) => {
    try {
      const { calendarService } = await loadServices();
      const { summary, description, start, end, attendees, location, calendarId } = req.body;

      if (!summary || !start || !end) {
        return res.status(400).json({ error: 'Campos obligatorios: summary, start, end' });
      }

      const result = await calendarService.createEvent({
        summary,
        description,
        start,
        end,
        attendees,
        location,
        calendarId,
      });

      if (result.success) {
        res.status(201).json({ success: true, event: result.event });
      } else {
        res.status(500).json({ error: result.error });
      }
    } catch (error) {
      console.error('Error creando evento de calendario:', error);
      res.status(500).json({ error: error.message });
    }
  });

  /**
   * @openapi
   * /api/calendar/evaluation:
   *   post:
   *     summary: Crear evento de evaluación/entrevista en Google Calendar
   *     description: |
   *       Crea un evento de evaluación técnica o entrevista en Google Calendar preconfigurado con los datos
   *       de la solicitud, candidato, analista y evaluador. Incluye automáticamente enlace de Google Meet
   *       y notificaciones por email a los participantes.
   *     tags: [Calendar]
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required:
   *               - solicitud
   *               - candidato
   *               - analista
   *               - startDate
   *             properties:
   *               solicitud:
   *                 type: object
   *                 required:
   *                   - id
   *                   - cargo_postulado
   *                 properties:
   *                   id:
   *                     type: integer
   *                     example: 1
   *                   cargo_postulado:
   *                     type: string
   *                     example: "Ingeniero DevOps Senior"
   *               candidato:
   *                 type: object
   *                 required:
   *                   - nombre
   *                   - email
   *                 properties:
   *                   nombre:
   *                     type: string
   *                     example: "Juan Pérez"
   *                   email:
   *                     type: string
   *                     format: email
   *                     example: "juan.perez@email.com"
   *               analista:
   *                 type: object
   *                 required:
   *                   - nombre
   *                   - email
   *                 properties:
   *                   nombre:
   *                     type: string
   *                     example: "María González"
   *                   email:
   *                     type: string
   *                     format: email
   *                     example: "analista@aquachile.cl"
   *               evaluador:
   *                 type: object
   *                 required:
   *                   - nombre
   *                   - email
   *                 properties:
   *                   nombre:
   *                     type: string
   *                     example: "Carlos Ruiz"
   *                   email:
   *                     type: string
   *                     format: email
   *                     example: "evaluador@aquachile.cl"
   *               startDate:
   *                 type: string
   *                 format: date-time
   *                 description: Fecha y hora de inicio de la evaluación
   *                 example: "2024-01-20T10:00:00-03:00"
   *               durationMinutes:
   *                 type: integer
   *                 minimum: 15
   *                 maximum: 480
   *                 default: 60
   *                 description: Duración de la evaluación en minutos
   *                 example: 60
   *           example:
   *             solicitud:
   *               id: 1
   *               cargo_postulado: "Ingeniero DevOps Senior"
   *             candidato:
   *               nombre: "Juan Pérez"
   *               email: "juan.perez@email.com"
   *             analista:
   *               nombre: "María González"
   *               email: "analista@aquachile.cl"
   *             evaluador:
   *               nombre: "Carlos Ruiz"
   *               email: "evaluador@aquachile.cl"
   *             startDate: "2024-01-20T10:00:00-03:00"
   *             durationMinutes: 60
   *     responses:
   *       '201':
   *         description: Evento de evaluación creado exitosamente
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 success:
   *                   type: boolean
   *                   example: true
   *                 event:
   *                   $ref: '#/components/schemas/CalendarEvent'
   *             example:
   *               success: true
   *               event:
   *                 id: "evt_eval_123"
   *                 summary: "Evaluación Técnica - Juan Pérez - Ingeniero DevOps Senior"
   *                 description: "Evaluación para solicitud #1\nCandidato: Juan Pérez\nAnalista: María González\nEvaluador: Carlos Ruiz"
   *                 start:
   *                   dateTime: "2024-01-20T10:00:00-03:00"
   *                   timeZone: "America/Santiago"
   *                 end:
   *                   dateTime: "2024-01-20T11:00:00-03:00"
   *                   timeZone: "America/Santiago"
   *                 attendees:
   *                   - email: "juan.perez@email.com"
   *                     displayName: "Juan Pérez"
   *                     responseStatus: "needsAction"
   *                   - email: "analista@aquachile.cl"
   *                     displayName: "María González"
   *                     responseStatus: "needsAction"
   *                   - email: "evaluador@aquachile.cl"
   *                     displayName: "Carlos Ruiz"
   *                     responseStatus: "needsAction"
   *                 conferencing:
   *                   meetLink: "https://meet.google.com/abc-defg-hij"
   *       '400':
   *         description: Error de validación - datos requeridos faltantes
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ValidationErrorResponse'
   *             example:
   *               error: "Datos requeridos: solicitud, candidato, analista, startDate"
   *       '500':
   *         description: Error interno del servidor
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
   *             example:
   *               error: "Error creando evento de evaluación"
   */
  // POST /api/calendar/evaluation
  app.post('/api/calendar/evaluation', async (req, res) => {
    try {
      const { calendarService } = await loadServices();
      const { solicitud, candidato, analista, evaluador, startDate, durationMinutes } = req.body;

      if (!solicitud || !candidato || !analista || !startDate) {
        return res.status(400).json({ error: 'Datos requeridos: solicitud, candidato, analista, startDate' });
      }

      const result = await calendarService.createEvaluationEvent(
        solicitud,
        candidato,
        analista,
        evaluador,
        new Date(startDate),
        durationMinutes
      );

      if (result.success) {
        res.status(201).json({ success: true, event: result.event });
      } else {
        res.status(500).json({ error: result.error });
      }
    } catch (error) {
      console.error('Error creando evento de evaluación:', error);
      res.status(500).json({ error: error.message });
    }
  });

  /**
   * @openapi
   * /api/calendar/events:
   *   get:
   *     summary: Listar eventos de Google Calendar
   *     description: Obtiene una lista de eventos del calendario de Google dentro del rango de fechas especificado. Permite filtrar por calendario específico y limitar el número de resultados.
   *     tags: [Calendar]
   *     parameters:
   *       - name: timeMin
   *         in: query
   *         description: Fecha y hora mínima (inicio del rango) en formato ISO 8601
   *         schema:
   *           type: string
   *           format: date-time
   *         example: "2024-01-01T00:00:00-03:00"
   *       - name: timeMax
   *         in: query
   *         description: Fecha y hora máxima (fin del rango) en formato ISO 8601
   *         schema:
   *           type: string
   *           format: date-time
   *         example: "2024-12-31T23:59:59-03:00"
   *       - name: maxResults
   *         in: query
   *         description: Número máximo de eventos a retornar
   *         schema:
   *           type: integer
   *           minimum: 1
   *           maximum: 2500
   *           default: 250
   *         example: 50
   *       - name: calendarId
   *         in: query
   *         description: ID del calendario de Google (por defecto usa el calendario primario)
   *         schema:
   *           type: string
   *         example: "primary"
   *     responses:
   *       '200':
   *         description: Lista de eventos obtenida exitosamente
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 success:
   *                   type: boolean
   *                   example: true
   *                 events:
   *                   type: array
   *                   items:
   *                     $ref: '#/components/schemas/CalendarEvent'
   *             example:
   *               success: true
   *               events:
   *                 - id: "evt_abc123"
   *                   summary: "Entrevista Técnica - Juan Pérez"
   *                   start:
   *                     dateTime: "2024-01-20T10:00:00-03:00"
   *                     timeZone: "America/Santiago"
   *                   end:
   *                     dateTime: "2024-01-20T11:00:00-03:00"
   *                     timeZone: "America/Santiago"
   *                 - id: "evt_def456"
   *                   summary: "Evaluación Psicolaboral - María López"
   *                   start:
   *                     dateTime: "2024-01-21T14:00:00-03:00"
   *                     timeZone: "America/Santiago"
   *                   end:
   *                     dateTime: "2024-01-21T15:30:00-03:00"
   *                     timeZone: "America/Santiago"
   *       '400':
   *         description: Parámetros de consulta inválidos
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ValidationErrorResponse'
   *             example:
   *               error: "Formato de fecha inválido en timeMin"
   *       '500':
   *         description: Error interno del servidor
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
   *             example:
   *               error: "Error listando eventos de calendario"
   */
  // GET /api/calendar/events
  app.get('/api/calendar/events', async (req, res) => {
    try {
      const { calendarService } = await loadServices();
      const { timeMin, timeMax, maxResults, calendarId } = req.query;

      const result = await calendarService.listEvents({
        timeMin: timeMin ? new Date(timeMin) : undefined,
        timeMax: timeMax ? new Date(timeMax) : undefined,
        maxResults: maxResults ? parseInt(maxResults) : undefined,
        calendarId,
      });

      if (result.success) {
        res.json({ success: true, events: result.events });
      } else {
        res.status(500).json({ error: result.error });
      }
    } catch (error) {
      console.error('Error listando eventos de calendario:', error);
      res.status(500).json({ error: error.message });
    }
  });

  /**
   * @openapi
   * /api/calendar/events/{id}:
   *   get:
   *     summary: Obtener un evento específico de Google Calendar por ID
   *     description: Retorna los detalles completos de un evento del calendario de Google identificado por su ID único.
   *     tags: [Calendar]
   *     parameters:
   *       - name: id
   *         in: path
   *         required: true
   *         description: ID único del evento en Google Calendar
   *         schema:
   *           type: string
   *         example: "evt_abc123"
   *       - name: calendarId
   *         in: query
   *         description: ID del calendario de Google (por defecto usa el calendario primario)
   *         schema:
   *           type: string
   *         example: "primary"
   *     responses:
   *       '200':
   *         description: Evento encontrado
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 success:
   *                   type: boolean
   *                   example: true
   *                 event:
   *                   $ref: '#/components/schemas/CalendarEvent'
   *             example:
   *               success: true
   *               event:
   *                 id: "evt_abc123"
   *                 summary: "Entrevista Técnica - Juan Pérez"
   *                 description: "Entrevista técnica para puesto de DevOps"
   *                 location: "Google Meet"
   *                 start:
   *                   dateTime: "2024-01-20T10:00:00-03:00"
   *                   timeZone: "America/Santiago"
   *                 end:
   *                   dateTime: "2024-01-20T11:00:00-03:00"
   *                   timeZone: "America/Santiago"
   *                 attendees:
   *                   - email: "juan.perez@email.com"
   *                     displayName: "Juan Pérez"
   *                     responseStatus: "accepted"
   *                   - email: "analista@aquachile.cl"
   *                     displayName: "María González"
   *                     responseStatus: "needsAction"
   *                 conferencing:
   *                   meetLink: "https://meet.google.com/abc-defg-hij"
   *                   meetCode: "abc-defg-hij"
   *                 status: "confirmed"
   *                 createdAt: "2024-01-15T10:30:00.000Z"
   *                 updatedAt: "2024-01-15T10:30:00.000Z"
   *       '404':
   *         description: Evento no encontrado
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/NotFoundErrorResponse'
   *             example:
   *               error: "Evento no encontrado"
   *       '500':
   *         description: Error interno del servidor
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
   *             example:
   *               error: "Error obteniendo evento de calendario"
   */
  // GET /api/calendar/events/:id
  app.get('/api/calendar/events/:id', async (req, res) => {
    try {
      const { calendarService } = await loadServices();
      const { id } = req.params;
      const { calendarId } = req.query;

      const result = await calendarService.getEvent(id, calendarId);

      if (result.success) {
        res.json({ success: true, event: result.event });
      } else {
        res.status(404).json({ error: result.error });
      }
    } catch (error) {
      console.error('Error obteniendo evento de calendario:', error);
      res.status(500).json({ error: error.message });
    }
  });

  /**
   * @openapi
   * /api/calendar/events/{id}:
   *   put:
   *     summary: Actualizar un evento de Google Calendar
   *     description: Actualiza un evento existente en Google Calendar. Se pueden modificar campos como summary, description, start, end, attendees, location, reminders, etc. El ID del evento no se puede modificar.
   *     tags: [Calendar]
   *     parameters:
   *       - name: id
   *         in: path
   *         required: true
   *         description: ID único del evento en Google Calendar
   *         schema:
   *           type: string
   *         example: "evt_abc123"
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             properties:
   *               calendarId:
   *                 type: string
   *                 description: ID del calendario de Google (opcional, por defecto usa el primario)
   *                 example: "primary"
   *               summary:
   *                 type: string
   *                 minLength: 1
   *                 maxLength: 200
   *                 description: Título del evento
   *                 example: "Entrevista Técnica - Juan Pérez (Actualizado)"
   *               description:
   *                 type: string
   *                 maxLength: 5000
   *                 nullable: true
   *                 description: Descripción del evento
   *                 example: "Entrevista técnica actualizada para puesto de DevOps Senior"
   *               location:
   *                 type: string
   *                 maxLength: 500
   *                 nullable: true
   *                 description: Ubicación física o "Google Meet"
   *                 example: "Google Meet"
   *               start:
   *                 type: object
   *                 required: ['dateTime', 'timeZone']
   *                 properties:
   *                   dateTime:
   *                     type: string
   *                     format: date-time
   *                   timeZone:
   *                     type: string
   *                     default: "America/Santiago"
   *               end:
   *                 type: object
   *                 required: ['dateTime', 'timeZone']
   *                 properties:
   *                   dateTime:
   *                     type: string
   *                     format: date-time
   *                   timeZone:
   *                     type: string
   *                     default: "America/Santiago"
   *               attendees:
   *                 type: array
   *                 items:
   *                   type: object
   *                   required: ['email']
   *                   properties:
   *                     email:
   *                       type: string
   *                       format: email
   *                     displayName:
   *                       type: string
   *               reminders:
   *                 type: object
   *                 properties:
   *                   useDefault:
   *                     type: boolean
   *                     default: true
   *                   overrides:
   *                     type: array
   *                     items:
   *                       type: object
   *                       required: ['method', 'minutes']
   *                       properties:
   *                         method:
   *                           type: string
   *                           enum: ['email', 'popup']
   *                         minutes:
   *                           type: integer
   *                           minimum: 0
   *               conferencing:
   *                 type: object
   *                 properties:
   *                   createMeetLink:
   *                     type: boolean
   *                     default: true
   *           example:
   *             summary: "Entrevista Técnica - Juan Pérez (Actualizado)"
   *             start:
   *               dateTime: "2024-01-20T11:00:00-03:00"
   *               timeZone: "America/Santiago"
   *             end:
   *               dateTime: "2024-01-20T12:00:00-03:00"
   *               timeZone: "America/Santiago"
   *     responses:
   *       '200':
   *         description: Evento actualizado exitosamente
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 success:
   *                   type: boolean
   *                   example: true
   *                 event:
   *                   $ref: '#/components/schemas/CalendarEvent'
   *             example:
   *               success: true
   *               event:
   *                 id: "evt_abc123"
   *                 summary: "Entrevista Técnica - Juan Pérez (Actualizado)"
   *                 start:
   *                   dateTime: "2024-01-20T11:00:00-03:00"
   *                   timeZone: "America/Santiago"
   *                 end:
   *                   dateTime: "2024-01-20T12:00:00-03:00"
   *                   timeZone: "America/Santiago"
   *                 updatedAt: "2024-01-16T09:15:00.000Z"
   *       '400':
   *         description: Error de validación en los datos enviados
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ValidationErrorResponse'
   *             example:
   *               error: "Formato de fecha inválido en start.dateTime"
   *       '404':
   *         description: Evento no encontrado
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/NotFoundErrorResponse'
   *             example:
   *               error: "Evento no encontrado"
   *       '500':
   *         description: Error interno del servidor
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
   *             example:
   *               error: "Error actualizando evento de calendario"
   */
  // PUT /api/calendar/events/:id
  app.put('/api/calendar/events/:id', async (req, res) => {
    try {
      const { calendarService } = await loadServices();
      const { id } = req.params;
      const { calendarId, ...updates } = req.body;

      const result = await calendarService.updateEvent(id, updates, calendarId);

      if (result.success) {
        res.json({ success: true, event: result.event });
      } else {
        res.status(500).json({ error: result.error });
      }
    } catch (error) {
      console.error('Error actualizando evento de calendario:', error);
      res.status(500).json({ error: error.message });
    }
  });

  /**
   * @openapi
   * /api/calendar/events/{id}:
   *   delete:
   *     summary: Eliminar un evento de Google Calendar
   *     description: Elimina permanentemente un evento del calendario de Google por su ID único. Esta acción no se puede deshacer.
   *     tags: [Calendar]
   *     parameters:
   *       - name: id
   *         in: path
   *         required: true
   *         description: ID único del evento en Google Calendar a eliminar
   *         schema:
   *           type: string
   *         example: "evt_abc123"
   *       - name: calendarId
   *         in: query
   *         description: ID del calendario de Google (por defecto usa el calendario primario)
   *         schema:
   *           type: string
   *         example: "primary"
   *     responses:
   *       '200':
   *         description: Evento eliminado exitosamente
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 success:
   *                   type: boolean
   *                   example: true
   *             example:
   *               success: true
   *       '404':
   *         description: Evento no encontrado
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/NotFoundErrorResponse'
   *             example:
   *               error: "Evento no encontrado"
   *       '500':
   *         description: Error interno del servidor
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
   *             example:
   *               error: "Error eliminando evento de calendario"
   */
  // DELETE /api/calendar/events/:id
  app.delete('/api/calendar/events/:id', async (req, res) => {
    try {
      const { calendarService } = await loadServices();
      const { id } = req.params;
      const { calendarId } = req.query;

      const result = await calendarService.deleteEvent(id, calendarId);

      if (result.success) {
        res.json({ success: true });
      } else {
        res.status(500).json({ error: result.error });
      }
    } catch (error) {
      console.error('Error eliminando evento de calendario:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // ============================================
  // GOOGLE DRIVE ENDPOINTS
  // ============================================

  /**
   * @openapi
   * /api/drive/upload:
   *   post:
   *     summary: Subir un archivo genérico a Google Drive
   *     description: Sube un archivo a Google Drive en la carpeta especificada (o raíz si no se indica). Requiere autenticación.
   *     tags: [Drive]
   *     security:
   *       - bearerAuth: []
   *     requestBody:
   *       required: true
   *       content:
   *         multipart/form-data:
   *           schema:
   *             type: object
   *             required: [file]
   *             properties:
   *               file:
   *                 type: string
   *                 format: binary
   *                 description: Archivo a subir (máx. 5MB)
   *               folderId:
   *                 type: string
   *                 description: ID de la carpeta de Drive donde guardar el archivo (opcional)
   *                 example: '1ABC123DEF456'
   *     responses:
   *       '201':
   *         description: Archivo subido exitosamente
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/DriveFileUploadResponse'
   *             example:
   *               success: true
   *               file:
   *                 id: '1ABC123DEF456'
   *                 name: 'documento.pdf'
   *                 mimeType: 'application/pdf'
   *                 size: '1024567'
   *                 webViewLink: 'https://drive.google.com/file/d/1ABC123DEF456/view'
   *                 webContentLink: 'https://drive.google.com/uc?id=1ABC123DEF456&export=download'
   *       '400':
   *         $ref: '#/components/responses/ValidationError'
   *       '401':
   *         $ref: '#/components/responses/UnauthorizedError'
   *       '403':
   *         $ref: '#/components/responses/ForbiddenError'
   *       '500':
   *         $ref: '#/components/responses/InternalServerError'
   */
  // POST /api/drive/upload
  app.post('/api/drive/upload', async (req, res) => {
    try {
      const { driveService } = await loadServices();
      if (!req.files || !req.files.file) {
        return res.status(400).json({ error: 'No se proporcionó ningún archivo' });
      }

      const file = Array.isArray(req.files.file) ? req.files.file[0] : req.files.file;
      const { folderId } = req.body;

      const result = await driveService.uploadFile({
        name: file.name,
        mimeType: file.mimetype,
        content: file.data,
        folderId,
      });

      if (result.success) {
        res.status(201).json({ success: true, file: result.file });
      } else {
        res.status(500).json({ error: result.error });
      }
    } catch (error) {
      console.error('Error subiendo archivo a Drive:', error);
      res.status(500).json({ error: error.message });
    }
  });

  /**
   * @openapi
   * /api/drive/candidate-cv:
   *   post:
   *     summary: Subir CV de un candidato a Google Drive
   *     description: Sube el CV de un candidato a Google Drive y actualiza el registro del candidato con el file ID de Drive. Requiere autenticación y rol analista o admin.
   *     tags: [Drive]
   *     security:
   *       - bearerAuth: []
   *     requestBody:
   *       required: true
   *       content:
   *         multipart/form-data:
   *           schema:
   *             type: object
   *             required: [cv, candidato]
   *             properties:
   *               cv:
   *                 type: string
   *                 format: binary
   *                 description: Archivo CV (PDF, DOC, DOCX - máx. 5MB)
   *               candidato:
   *                 type: string
   *                 description: Datos del candidato en formato JSON (string)
   *                 example: '{"id": 1, "rut": "12.345.678-9", "nombre": "Juan", "email": "juan@email.com", "cargo": "Ingeniero", "familia_cargo": "Tecnología"}'
   *     responses:
   *       '201':
   *         description: CV subido exitosamente y candidato actualizado
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/DriveFileUploadResponse'
   *             example:
   *               success: true
   *               file:
   *                 id: '1ABC123DEF456'
   *                 name: 'CV_Juan_Perez_12.345.678-9.pdf'
   *                 mimeType: 'application/pdf'
   *                 size: '1024567'
   *                 webViewLink: 'https://drive.google.com/file/d/1ABC123DEF456/view'
   *                 webContentLink: 'https://drive.google.com/uc?id=1ABC123DEF456&export=download'
   *       '400':
   *         $ref: '#/components/responses/ValidationError'
   *       '401':
   *         $ref: '#/components/responses/UnauthorizedError'
   *       '403':
   *         $ref: '#/components/responses/ForbiddenError'
   *       '500':
   *         $ref: '#/components/responses/InternalServerError'
   */
  // POST /api/drive/candidate-cv
  app.post('/api/drive/candidate-cv', async (req, res) => {
    try {
      const { driveService } = await loadServices();

      console.log('[DEBUG] /drive/candidate-cv received:');
      console.log('[DEBUG] req.body:', req.body);
      console.log('[DEBUG] req.files:', req.files ? Object.keys(req.files) : 'none');
      if (req.files && req.files.cv) {
        const cvFile = Array.isArray(req.files.cv) ? req.files.cv[0] : req.files.cv;
        console.log('[DEBUG] cv file:', cvFile.name, cvFile.size, cvFile.mimetype);
      }

      if (!req.files || !req.files.cv) {
        return res.status(400).json({ error: 'No se proporcionó ningún archivo CV' });
      }

      const cvFile = Array.isArray(req.files.cv) ? req.files.cv[0] : req.files.cv;
      const { candidato } = req.body;

      console.log('[DEBUG] candidato from req.body:', candidato);

      if (!candidato) {
        return res.status(400).json({ error: 'Datos de candidato requeridos' });
      }

      const candidatoData = typeof candidato === 'string' ? JSON.parse(candidato) : candidato;

      console.log('[DEBUG] parsed candidatoData:', candidatoData);

      const result = await driveService.uploadCandidateCV(cvFile, candidatoData);

      if (result.success) {
        if (result.file && result.file.id) {
          // Update candidate record with Drive file ID using pool from closure
          await pool.query(
            'UPDATE candidatos SET drive_cv_file_id = $1 WHERE id = $2',
            [result.file.id, candidatoData.id]
          );
        }
        res.status(201).json({ success: true, file: result.file });
      } else {
        res.status(500).json({ error: result.error });
      }
    } catch (error) {
      console.error('Error subiendo CV de candidato a Drive:', error);
      res.status(500).json({ error: error.message });
    }
  });

  /**
   * @openapi
   * /api/drive/files/{id}:
   *   get:
   *     summary: Obtener enlace de acceso a un archivo de Google Drive
   *     description: Genera y retorna enlaces de visualización y descarga para un archivo de Drive por su ID. Opcionalmente permite acceso a cualquiera con el enlace.
   *     tags: [Drive]
   *     security:
   *       - bearerAuth: []
   *     parameters:
   *       - name: id
   *         in: path
   *         required: true
   *         description: ID del archivo en Google Drive
   *         schema:
   *           type: string
   *           example: '1ABC123DEF456'
   *       - name: anyoneWithLink
   *         in: query
   *         description: Si el enlace debe permitir acceso a cualquiera con el enlace (default: true)
   *         schema:
   *           type: boolean
   *           default: true
   *         example: true
   *     responses:
   *       '200':
   *         description: Enlaces generados exitosamente
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/DriveFileLinkResponse'
   *             example:
   *               success: true
   *               webViewLink: 'https://drive.google.com/file/d/1ABC123DEF456/view'
   *               webContentLink: 'https://drive.google.com/uc?id=1ABC123DEF456&export=download'
   *               anyoneWithLink: true
   *       '401':
   *         $ref: '#/components/responses/UnauthorizedError'
   *       '403':
   *         $ref: '#/components/responses/ForbiddenError'
   *       '404':
   *         $ref: '#/components/responses/NotFoundError'
   *       '500':
   *         $ref: '#/components/responses/InternalServerError'
   */
  // GET /api/drive/files/:id
  app.get('/api/drive/files/:id', async (req, res) => {
    try {
      const { driveService } = await loadServices();
      const { id } = req.params;
      const { anyoneWithLink } = req.query;

      const result = await driveService.getFileLink(id, anyoneWithLink !== 'false');

      if (result.success) {
        res.json({ success: true, ...result });
      } else {
        res.status(404).json({ error: result.error });
      }
    } catch (error) {
      console.error('Error obteniendo enlace de archivo:', error);
      res.status(500).json({ error: error.message });
    }
  });

  /**
   * @openapi
   * /api/drive/files/{id}:
   *   delete:
   *     summary: Eliminar un archivo de Google Drive
   *     description: Elimina permanentemente un archivo de Google Drive por su ID. Requiere autenticación.
   *     tags: [Drive]
   *     security:
   *       - bearerAuth: []
   *     parameters:
   *       - name: id
   *         in: path
   *         required: true
   *         description: ID del archivo en Google Drive a eliminar
   *         schema:
   *           type: string
   *           example: '1ABC123DEF456'
   *     responses:
   *       '200':
   *         description: Archivo eliminado exitosamente
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 success:
   *                   type: boolean
   *                   example: true
   *             example:
   *               success: true
   *       '401':
   *         $ref: '#/components/responses/UnauthorizedError'
   *       '403':
   *         $ref: '#/components/responses/ForbiddenError'
   *       '404':
   *         $ref: '#/components/responses/NotFoundError'
   *       '500':
   *         $ref: '#/components/responses/InternalServerError'
   */
  // DELETE /api/drive/files/:id
  app.delete('/api/drive/files/:id', async (req, res) => {
    try {
      const { driveService } = await loadServices();
      const { id } = req.params;

      const result = await driveService.deleteFile(id);

      if (result.success) {
        res.json({ success: true });
      } else {
        res.status(500).json({ error: result.error });
      }
    } catch (error) {
      console.error('Error eliminando archivo de Drive:', error);
      res.status(500).json({ error: error.message });
    }
  });

  /**
   * @openapi
   * /api/drive/folders:
   *   post:
   *     summary: Crear una carpeta en Google Drive
   *     description: Crea una nueva carpeta en Google Drive, opcionalmente dentro de una carpeta padre. Requiere autenticación.
   *     tags: [Drive]
   *     security:
   *       - bearerAuth: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required: [name]
   *             properties:
   *               name:
   *                 type: string
   *                 description: Nombre de la carpeta a crear
   *                 example: 'CVs Candidatos 2024'
   *               parentId:
   *                 type: string
   *                 description: ID de la carpeta padre (opcional, raíz si no se especifica)
   *                 example: '1ABC123DEF456'
   *     responses:
   *       '201':
   *         description: Carpeta creada exitosamente
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/DriveFolderResponse'
   *             example:
   *               success: true
   *               folder:
   *                 id: '1FOLDER123DEF456'
   *                 name: 'CVs Candidatos 2024'
   *                 mimeType: 'application/vnd.google-apps.folder'
   *                 webViewLink: 'https://drive.google.com/drive/folders/1FOLDER123DEF456'
   *       '400':
   *         $ref: '#/components/responses/ValidationError'
   *       '401':
   *         $ref: '#/components/responses/UnauthorizedError'
   *       '403':
   *         $ref: '#/components/responses/ForbiddenError'
   *       '500':
   *         $ref: '#/components/responses/InternalServerError'
   */
  // POST /api/drive/folders
  app.post('/api/drive/folders', async (req, res) => {
    try {
      const { driveService } = await loadServices();
      const { name, parentId } = req.body;

      if (!name) {
        return res.status(400).json({ error: 'Nombre de carpeta requerido' });
      }

      const result = await driveService.createFolder(name, parentId);

      if (result.success) {
        res.status(201).json({ success: true, folder: result.folder });
      } else {
        res.status(500).json({ error: result.error });
      }
    } catch (error) {
      console.error('Error creando carpeta en Drive:', error);
      res.status(500).json({ error: error.message });
    }
  });

  /**
   * @openapi
   * /api/drive/folders/{id}/files:
   *   get:
   *     summary: Listar archivos dentro de una carpeta de Google Drive
   *     description: Retorna la lista de archivos contenidos en una carpeta específica de Google Drive. Requiere autenticación.
   *     tags: [Drive]
   *     security:
   *       - bearerAuth: []
   *     parameters:
   *       - name: id
   *         in: path
   *         required: true
   *         description: ID de la carpeta en Google Drive
   *         schema:
   *           type: string
   *           example: '1FOLDER123DEF456'
   *       - name: maxResults
   *         in: query
   *         description: Número máximo de archivos a retornar (opcional)
   *         schema:
   *           type: integer
   *           minimum: 1
   *           maximum: 1000
   *           default: 100
   *         example: 50
   *     responses:
   *       '200':
   *         description: Lista de archivos obtenida exitosamente
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/DriveFileListResponse'
   *             example:
   *               success: true
   *               files:
   *                 - id: '1FILE123DEF456'
   *                   name: 'CV_Juan_Perez.pdf'
   *                   mimeType: 'application/pdf'
   *                   size: '1024567'
   *                   createdTime: '2024-01-15T10:30:00.000Z'
   *                   modifiedTime: '2024-01-15T10:30:00.000Z'
   *                   webViewLink: 'https://drive.google.com/file/d/1FILE123DEF456/view'
   *                 - id: '1FILE789DEF012'
   *                   name: 'CV_Maria_Gonzalez.docx'
   *                   mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
   *                   size: '2048123'
   *                   createdTime: '2024-01-16T09:15:00.000Z'
   *                   modifiedTime: '2024-01-16T09:15:00.000Z'
   *                   webViewLink: 'https://drive.google.com/file/d/1FILE789DEF012/view'
   *       '401':
   *         $ref: '#/components/responses/UnauthorizedError'
   *       '403':
   *         $ref: '#/components/responses/ForbiddenError'
   *       '404':
   *         $ref: '#/components/responses/NotFoundError'
   *       '500':
   *         $ref: '#/components/responses/InternalServerError'
   */
  // GET /api/drive/folders/:id/files
  app.get('/api/drive/folders/:id/files', async (req, res) => {
    try {
      const { driveService } = await loadServices();
      const { id } = req.params;
      const { maxResults } = req.query;

      const result = await driveService.listFiles(id, maxResults ? parseInt(maxResults) : undefined);

      if (result.success) {
        res.json({ success: true, files: result.files });
      } else {
        res.status(500).json({ error: result.error });
      }
    } catch (error) {
      console.error('Error listando archivos de carpeta:', error);
      res.status(500).json({ error: error.message });
    }
  });
}