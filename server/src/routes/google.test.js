// Tests for Google Services Routes (Email, Calendar, Drive)
// Run with: npm test (from server directory)

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import express from 'express';
import pg from 'pg';
import fileUpload from 'express-fileupload';
import { createApp } from '../app.js';

// Mock the service loader
vi.mock('../services/serviceLoader.js', () => {
  const mockEmailService = {
    sendEmail: vi.fn().mockResolvedValue({ success: true, data: { id: 'test-email-id' } }),
    sendCandidateConfirmation: vi.fn().mockResolvedValue({ success: true, data: { id: 'test-email-id' } }),
    sendSolicitudNotification: vi.fn().mockResolvedValue({ success: true, data: { id: 'test-email-id' } }),
    sendStatusUpdateEmail: vi.fn().mockResolvedValue({ success: true, data: { id: 'test-email-id' } }),
    sendEvaluationScheduledEmail: vi.fn().mockResolvedValue({ success: true, data: { id: 'test-email-id' } }),
  };

  const mockCalendarService = {
    createEvent: vi.fn().mockResolvedValue({ success: true, event: { id: 'test-event-id', summary: 'Test Event' } }),
    createEvaluationEvent: vi.fn().mockResolvedValue({ success: true, event: { id: 'test-eval-id', summary: 'Evaluation' } }),
    listEvents: vi.fn().mockResolvedValue({ success: true, events: [] }),
    getEvent: vi.fn().mockResolvedValue({ success: true, event: { id: 'test-event-id', summary: 'Test Event' } }),
    updateEvent: vi.fn().mockResolvedValue({ success: true, event: { id: 'test-event-id', summary: 'Updated Event' } }),
    deleteEvent: vi.fn().mockResolvedValue({ success: true }),
  };

  const mockDriveService = {
    uploadFile: vi.fn().mockResolvedValue({ success: true, file: { id: 'test-file-id', name: 'test.pdf', size: 1024 } }),
    uploadCandidateCV: vi.fn().mockResolvedValue({ success: true, file: { id: 'test-cv-id', name: 'CV_Test_123.pdf', size: 1024 } }),
    getFileLink: vi.fn().mockResolvedValue({ success: true, link: 'https://drive.google.com/file/d/test-file-id/view', downloadLink: 'https://drive.google.com/uc?id=test-file-id' }),
    deleteFile: vi.fn().mockResolvedValue({ success: true }),
    createFolder: vi.fn().mockResolvedValue({ success: true, folder: { id: 'test-folder-id', name: 'Test Folder' } }),
    listFiles: vi.fn().mockResolvedValue({ success: true, files: [] }),
  };

  let loadCount = 0;
  return {
    loadServices: vi.fn().mockImplementation(() => {
      loadCount++;
      return Promise.resolve({
        emailService: mockEmailService,
        calendarService: mockCalendarService,
        driveService: mockDriveService,
      });
    }),
    // Expose mocks for test assertions
    _mocks: {
      emailService: mockEmailService,
      calendarService: mockCalendarService,
      driveService: mockDriveService,
    },
    _reset: () => {
      loadCount = 0;
      Object.values(mockEmailService).forEach(fn => fn.mockClear?.());
      Object.values(mockCalendarService).forEach(fn => fn.mockClear?.());
      Object.values(mockDriveService).forEach(fn => fn.mockClear?.());
    },
  };
});

// Mock pg.Pool to avoid real DB connections
vi.mock('pg', async (importOriginal) => {
  const actual = await importOriginal();
  const mockQuery = vi.fn().mockResolvedValue({ rows: [], rowCount: 0 });
  return {
    ...actual,
    Pool: vi.fn().mockImplementation(() => ({
      query: mockQuery,
      end: vi.fn().mockResolvedValue(undefined),
    })),
  };
});

// Mock process.env for tests
const originalEnv = { ...process.env };

describe('Google Services Routes', () => {
  let app;
  let pool;

  beforeEach(async () => {
    vi.resetModules();
    process.env = { ...originalEnv };
    process.env.NODE_ENV = 'test';
    process.env.UPLOAD_DIR = '/tmp/test-uploads';
    process.env.RESEND_API_KEY = 'test-key';
    process.env.GOOGLE_CLIENT_ID = 'test-client-id';
    process.env.GOOGLE_CLIENT_SECRET = 'test-client-secret';
    process.env.GOOGLE_REFRESH_TOKEN = 'test-refresh-token';
    process.env.GOOGLE_DRIVE_FOLDER_ID = 'test-folder-id';
    process.env.FRONTEND_URL = 'http://localhost:5173';

    const { Pool } = await import('pg');
    pool = new Pool();
    app = createApp(pool);
  });

  afterEach(() => {
    vi.clearAllMocks();
    process.env = originalEnv;
  });

  // ============================================
  // EMAIL ENDPOINTS
  // ============================================

  describe('POST /api/email/send', () => {
    it('should send email successfully', async () => {
      const { _mocks } = await import('../services/serviceLoader.js');
      const res = await request(app)
        .post('/api/email/send')
        .send({
          to: 'test@example.com',
          subject: 'Test Subject',
          html: '<p>Test HTML</p>',
          text: 'Test Text',
        })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(_mocks.emailService.sendEmail).toHaveBeenCalledWith({
        to: 'test@example.com',
        subject: 'Test Subject',
        html: '<p>Test HTML</p>',
        text: 'Test Text',
      });
    });

    it('should return 400 for missing required fields', async () => {
      const res = await request(app)
        .post('/api/email/send')
        .send({ subject: 'Test', html: '<p>Test</p>' })
        .expect(400);

      expect(res.body.error).toContain('Campos obligatorios');
    });

    it('should return 400 for missing subject', async () => {
      const res = await request(app)
        .post('/api/email/send')
        .send({ to: 'test@example.com', html: '<p>Test</p>' })
        .expect(400);

      expect(res.body.error).toContain('Campos obligatorios');
    });

    it('should return 400 for missing html', async () => {
      const res = await request(app)
        .post('/api/email/send')
        .send({ to: 'test@example.com', subject: 'Test' })
        .expect(400);

      expect(res.body.error).toContain('Campos obligatorios');
    });
  });

  describe('POST /api/email/candidate-confirmation', () => {
    it('should send candidate confirmation successfully', async () => {
      const { _mocks } = await import('../services/serviceLoader.js');
      const res = await request(app)
        .post('/api/email/candidate-confirmation')
        .send({
          candidate: {
            email: 'candidate@example.com',
            nombre: 'Juan Pérez',
            cargo: 'Desarrollador',
          },
        })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(_mocks.emailService.sendCandidateConfirmation).toHaveBeenCalledWith({
        email: 'candidate@example.com',
        nombre: 'Juan Pérez',
        cargo: 'Desarrollador',
      });
    });

    it('should return 400 for missing candidate email', async () => {
      const res = await request(app)
        .post('/api/email/candidate-confirmation')
        .send({ candidate: { nombre: 'Juan' } })
        .expect(400);

      expect(res.body.error).toContain('email obligatorio');
    });
  });

  describe('POST /api/email/solicitud-notification', () => {
    it('should send solicitud notification successfully', async () => {
      const { _mocks } = await import('../services/serviceLoader.js');
      const res = await request(app)
        .post('/api/email/solicitud-notification')
        .send({
          solicitud: { id: 1, cargo_postulado: 'Analista' },
          analista: { email: 'analyst@example.com', nombre: 'Analista' },
          candidato: { email: 'candidate@example.com', nombre: 'Candidato' },
        })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(_mocks.emailService.sendSolicitudNotification).toHaveBeenCalled();
    });

    it('should return 400 for missing required fields', async () => {
      const res = await request(app)
        .post('/api/email/solicitud-notification')
        .send({ solicitud: {} })
        .expect(400);

      expect(res.body.error).toContain('Datos requeridos');
    });
  });

  describe('POST /api/email/status-update', () => {
    it('should send status update successfully', async () => {
      const { _mocks } = await import('../services/serviceLoader.js');
      const res = await request(app)
        .post('/api/email/status-update')
        .send({
          solicitud: { id: 1 },
          oldStatus: 'Pendiente',
          newStatus: 'En Proceso',
          candidato: { email: 'candidate@example.com', nombre: 'Candidato' },
          analista: { email: 'analyst@example.com', nombre: 'Analista' },
        })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(_mocks.emailService.sendStatusUpdateEmail).toHaveBeenCalled();
    });
  });

  describe('POST /api/email/evaluation-scheduled', () => {
    it('should send evaluation scheduled successfully', async () => {
      const { _mocks } = await import('../services/serviceLoader.js');
      const res = await request(app)
        .post('/api/email/evaluation-scheduled')
        .send({
          solicitud: { id: 1 },
          eventDetails: { start: '2024-01-15T10:00:00Z', end: '2024-01-15T11:00:00Z' },
          candidato: { email: 'candidate@example.com', nombre: 'Candidato' },
          analista: { email: 'analyst@example.com', nombre: 'Analista' },
        })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(_mocks.emailService.sendEvaluationScheduledEmail).toHaveBeenCalled();
    });
  });

  // ============================================
  // CALENDAR ENDPOINTS
  // ============================================

  describe('POST /api/calendar/events', () => {
    it('should create calendar event successfully', async () => {
      const { _mocks } = await import('../services/serviceLoader.js');
      const res = await request(app)
        .post('/api/calendar/events')
        .send({
          summary: 'Test Event',
          description: 'Test Description',
          start: '2024-01-15T10:00:00Z',
          end: '2024-01-15T11:00:00Z',
        })
        .expect(201);

      expect(res.body.success).toBe(true);
      expect(res.body.event.id).toBe('test-event-id');
      expect(_mocks.calendarService.createEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          summary: 'Test Event',
          description: 'Test Description',
        })
      );
    });

    it('should return 400 for missing required fields', async () => {
      const res = await request(app)
        .post('/api/calendar/events')
        .send({ summary: 'Test' })
        .expect(400);

      expect(res.body.error).toContain('Campos obligatorios');
    });
  });

  describe('POST /api/calendar/evaluation', () => {
    it('should create evaluation event successfully', async () => {
      const { _mocks } = await import('../services/serviceLoader.js');
      const res = await request(app)
        .post('/api/calendar/evaluation')
        .send({
          solicitud: { id: 1, cargo_postulado: 'Analista' },
          candidato: { nombre: 'Candidato', email: 'c@example.com' },
          analista: { nombre: 'Analista', email: 'a@example.com' },
          startDate: '2024-01-15T10:00:00Z',
        })
        .expect(201);

      expect(res.body.success).toBe(true);
      expect(_mocks.calendarService.createEvaluationEvent).toHaveBeenCalled();
    });

    it('should return 400 for missing required fields', async () => {
      const res = await request(app)
        .post('/api/calendar/evaluation')
        .send({ solicitud: { id: 1 } })
        .expect(400);

      expect(res.body.error).toContain('Datos requeridos');
    });
  });

  describe('GET /api/calendar/events', () => {
    it('should list calendar events successfully', async () => {
      const { _mocks } = await import('../services/serviceLoader.js');
      const res = await request(app)
        .get('/api/calendar/events')
        .query({ timeMin: '2024-01-01', timeMax: '2024-12-31', maxResults: '10' })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.events)).toBe(true);
      expect(_mocks.calendarService.listEvents).toHaveBeenCalledWith({
        timeMin: expect.any(Date),
        timeMax: expect.any(Date),
        maxResults: 10,
        calendarId: undefined,
      });
    });
  });

  describe('GET /api/calendar/events/:id', () => {
    it('should get calendar event by id successfully', async () => {
      const { _mocks } = await import('../services/serviceLoader.js');
      const res = await request(app)
        .get('/api/calendar/events/test-event-id')
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.event.id).toBe('test-event-id');
      expect(_mocks.calendarService.getEvent).toHaveBeenCalledWith('test-event-id', undefined);
    });

    it('should return 404 for non-existent event', async () => {
      const { _mocks } = await import('../services/serviceLoader.js');
      _mocks.calendarService.getEvent.mockResolvedValueOnce({ success: false, error: 'Event not found' });

      const res = await request(app)
        .get('/api/calendar/events/non-existent')
        .expect(404);

      expect(res.body.error).toBe('Event not found');
    });
  });

  describe('PUT /api/calendar/events/:id', () => {
    it('should update calendar event successfully', async () => {
      const { _mocks } = await import('../services/serviceLoader.js');
      const res = await request(app)
        .put('/api/calendar/events/test-event-id')
        .send({ summary: 'Updated Event', description: 'Updated Description' })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(_mocks.calendarService.updateEvent).toHaveBeenCalledWith(
        'test-event-id',
        expect.objectContaining({ summary: 'Updated Event' }),
        undefined
      );
    });
  });

  describe('DELETE /api/calendar/events/:id', () => {
    it('should delete calendar event successfully', async () => {
      const { _mocks } = await import('../services/serviceLoader.js');
      const res = await request(app)
        .delete('/api/calendar/events/test-event-id')
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(_mocks.calendarService.deleteEvent).toHaveBeenCalledWith('test-event-id', undefined);
    });
  });

  // ============================================
  // DRIVE ENDPOINTS
  // ============================================

  describe('POST /api/drive/upload', () => {
    it('should upload file successfully', async () => {
      const { _mocks } = await import('../services/serviceLoader.js');
      const res = await request(app)
        .post('/api/drive/upload')
        .attach('file', Buffer.from('test content'), 'test.pdf')
        .field('folderId', 'custom-folder-id')
        .expect(201);

      expect(res.body.success).toBe(true);
      expect(_mocks.driveService.uploadFile).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'test.pdf',
          mimeType: 'application/pdf',
          folderId: 'custom-folder-id',
        })
      );
    });

    it('should return 400 for missing file', async () => {
      const res = await request(app)
        .post('/api/drive/upload')
        .field('folderId', 'custom-folder-id')
        .expect(400);

      expect(res.body.error).toContain('No se proporcionó ningún archivo');
    });
  });

  describe('POST /api/drive/candidate-cv', () => {
    it('should upload candidate CV and update database', async () => {
      const { _mocks } = await import('../services/serviceLoader.js');
      const mockQuery = vi.fn()
        .mockResolvedValueOnce({ rows: [], rowCount: 0 }); // UPDATE query

      // Access pool from app
      const testApp = express();
      testApp.use(express.json());
      testApp.use(fileUpload({ limits: { fileSize: 5 * 1024 * 1024 } }));
      const { registerGoogleRoutes } = await import('../routes/google.js');
      registerGoogleRoutes(testApp, { query: mockQuery });

      const res = await request(testApp)
        .post('/api/drive/candidate-cv')
        .attach('cv', Buffer.from('CV content'), 'CV_Test.pdf')
        .field('candidato', JSON.stringify({ id: 1, rut: '12345678-9', nombre: 'Juan Pérez' }))
        .expect(201);

      expect(res.body.success).toBe(true);
      expect(_mocks.driveService.uploadCandidateCV).toHaveBeenCalled();
      expect(mockQuery).toHaveBeenCalledWith(
        'UPDATE candidatos SET drive_cv_file_id = $1 WHERE id = $2',
        ['test-cv-id', 1]
      );
    });

    it('should return 400 for missing CV file', async () => {
      const res = await request(app)
        .post('/api/drive/candidate-cv')
        .field('candidato', JSON.stringify({ id: 1, nombre: 'Juan' }))
        .expect(400);

      expect(res.body.error).toContain('No se proporcionó ningún archivo CV');
    });

    it('should return 400 for missing candidato data', async () => {
      const res = await request(app)
        .post('/api/drive/candidate-cv')
        .attach('cv', Buffer.from('CV content'), 'CV_Test.pdf')
        .expect(400);

      expect(res.body.error).toContain('Datos de candidato requeridos');
    });
  });

  describe('GET /api/drive/files/:id', () => {
    it('should get file link successfully', async () => {
      const { _mocks } = await import('../services/serviceLoader.js');
      const res = await request(app)
        .get('/api/drive/files/test-file-id')
        .query({ anyoneWithLink: 'true' })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.link).toContain('drive.google.com');
      expect(_mocks.driveService.getFileLink).toHaveBeenCalledWith('test-file-id', true);
    });

    it('should return 404 for non-existent file', async () => {
      const { _mocks } = await import('../services/serviceLoader.js');
      _mocks.driveService.getFileLink.mockResolvedValueOnce({ success: false, error: 'File not found' });

      const res = await request(app)
        .get('/api/drive/files/non-existent')
        .expect(404);

      expect(res.body.error).toBe('File not found');
    });
  });

  describe('DELETE /api/drive/files/:id', () => {
    it('should delete file successfully', async () => {
      const { _mocks } = await import('../services/serviceLoader.js');
      const res = await request(app)
        .delete('/api/drive/files/test-file-id')
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(_mocks.driveService.deleteFile).toHaveBeenCalledWith('test-file-id');
    });
  });

  describe('POST /api/drive/folders', () => {
    it('should create folder successfully', async () => {
      const { _mocks } = await import('../services/serviceLoader.js');
      const res = await request(app)
        .post('/api/drive/folders')
        .send({ name: 'Test Folder', parentId: 'parent-folder-id' })
        .expect(201);

      expect(res.body.success).toBe(true);
      expect(res.body.folder.id).toBe('test-folder-id');
      expect(_mocks.driveService.createFolder).toHaveBeenCalledWith('Test Folder', 'parent-folder-id');
    });

    it('should return 400 for missing folder name', async () => {
      const res = await request(app)
        .post('/api/drive/folders')
        .send({ parentId: 'parent-folder-id' })
        .expect(400);

      expect(res.body.error).toContain('Nombre de carpeta requerido');
    });
  });

  describe('GET /api/drive/folders/:id/files', () => {
    it('should list folder files successfully', async () => {
      const { _mocks } = await import('../services/serviceLoader.js');
      const res = await request(app)
        .get('/api/drive/folders/test-folder-id/files')
        .query({ maxResults: '20' })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.files)).toBe(true);
      expect(_mocks.driveService.listFiles).toHaveBeenCalledWith('test-folder-id', 20);
    });
  });
});