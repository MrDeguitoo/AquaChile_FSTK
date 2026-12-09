// Google Services Routes (Email, Calendar, Drive)
// Registrados desde createApp(pool) - pool disponible por closure

import { loadServices } from '../services/serviceLoader.js';

export function registerGoogleRoutes(app, pool) {
  // ============================================
  // EMAIL ENDPOINTS (Resend)
  // ============================================

  // POST /api/email/send - Send generic email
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

  // POST /api/email/candidate-confirmation - Send candidate welcome email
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

  // POST /api/email/solicitud-notification - Notify analista of new solicitud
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

  // POST /api/email/status-update - Send status change notification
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

  // POST /api/email/evaluation-scheduled - Send evaluation scheduled confirmation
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