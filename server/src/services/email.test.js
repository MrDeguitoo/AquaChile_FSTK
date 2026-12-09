// Tests for Email Service (Resend)
// Run with: npm test (from server directory)

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Mock Resend
let mockEmailsSend = vi.fn();

vi.mock('resend', () => ({
  Resend: vi.fn().mockImplementation(() => ({
    emails: {
      send: mockEmailsSend,
    },
  })),
}));

const originalEnv = { ...process.env };

describe('Email Service', () => {
  let emailService;

  beforeEach(async () => {
    vi.resetModules();
    process.env = { ...originalEnv };
    process.env.RESEND_API_KEY = 'test-resend-key';
    process.env.FRONTEND_URL = 'http://localhost:5173';

    mockEmailsSend.mockReset();
    emailService = await import('./email.js');
  });

  afterEach(() => {
    vi.clearAllMocks();
    process.env = originalEnv;
  });

  describe('sendEmail', () => {
    it('should send email successfully with all parameters', async () => {
      mockEmailsSend.mockResolvedValue({ id: 'email-123' });

      const result = await emailService.sendEmail({
        to: 'test@example.com',
        subject: 'Test Subject',
        html: '<p>Test HTML</p>',
        text: 'Test Text',
      });

      expect(result.success).toBe(true);
      expect(result.data).toEqual({ id: 'email-123' });
      expect(mockEmailsSend).toHaveBeenCalledWith({
        from: 'onboarding@resend.dev',
        to: ['test@example.com'],
        subject: 'Test Subject',
        html: '<p>Test HTML</p>',
        text: 'Test Text',
      });
    });

    it('should send email to array of recipients', async () => {
      mockEmailsSend.mockResolvedValue({ id: 'email-123' });

      const result = await emailService.sendEmail({
        to: ['a@test.com', 'b@test.com'],
        subject: 'Test',
        html: '<p>HTML</p>',
      });

      expect(result.success).toBe(true);
      expect(mockEmailsSend).toHaveBeenCalledWith(
        expect.objectContaining({ to: ['a@test.com', 'b@test.com'] })
      );
    });

    it('should generate text from html if not provided', async () => {
      mockEmailsSend.mockResolvedValue({ id: 'email-123' });

      const result = await emailService.sendEmail({
        to: 'test@example.com',
        subject: 'Test',
        html: '<p>Hello <strong>World</strong></p>',
      });

      expect(result.success).toBe(true);
      expect(mockEmailsSend).toHaveBeenCalledWith(
        expect.objectContaining({ text: 'Hello World' })
      );
    });

    it('should return error object when Resend API fails', async () => {
      mockEmailsSend.mockRejectedValue(new Error('API Error'));

      const result = await emailService.sendEmail({
        to: 'test@example.com',
        subject: 'Test',
        html: '<p>Test</p>',
      });

      expect(result.success).toBe(false);
      expect(result.error).toBe('API Error');
    });
  });

  describe('sendCandidateConfirmation', () => {
    it('should send confirmation email with meeting details and calendar link', async () => {
      mockEmailsSend.mockResolvedValue({ id: 'confirm-123' });

      const result = await emailService.sendCandidateConfirmation({
        nombre: 'Juan Pérez',
        email: 'juan@test.cl',
        cargo: 'Desarrollador',
        familiaCargo: 'TI',
        comentarios: 'Buen candidato',
        fecha_reunion: '2024-01-15T10:00:00Z',
      });

      expect(result.success).toBe(true);
      expect(mockEmailsSend).toHaveBeenCalledWith(
        expect.objectContaining({
          to: ['juan@test.cl'],
          subject: 'Confirmación de entrevista psicolaboral - AquaChile',
          html: expect.stringContaining('Juan Pérez'),
        })
      );

      const callArgs = mockEmailsSend.mock.calls[0][0];
      expect(callArgs.html).toContain('Reunión Programada');
      expect(callArgs.html).toContain('Añadir a Google Calendar');
      expect(callArgs.html).toContain('Desarrollador');
      expect(callArgs.html).toContain('TI');
    });

    it('should send confirmation email without meeting details if fecha_reunion not provided', async () => {
      mockEmailsSend.mockResolvedValue({ id: 'confirm-123' });

      const result = await emailService.sendCandidateConfirmation({
        nombre: 'Juan Pérez',
        email: 'juan@test.cl',
      });

      expect(result.success).toBe(true);
      const callArgs = mockEmailsSend.mock.calls[0][0];
      expect(callArgs.html).not.toContain('Reunión Programada');
      expect(callArgs.html).not.toContain('Añadir a Google Calendar');
    });

    it('should handle missing optional fields gracefully', async () => {
      mockEmailsSend.mockResolvedValue({ id: 'confirm-123' });

      await emailService.sendCandidateConfirmation({
        nombre: 'Juan',
        email: 'juan@test.cl',
      });

      const callArgs = mockEmailsSend.mock.calls[0][0];
      expect(callArgs.html).toContain('Juan');
      expect(callArgs.html).not.toContain('undefined');
    });

    it('should propagate sendEmail error', async () => {
      mockEmailsSend.mockRejectedValue(new Error('Send failed'));

      const result = await emailService.sendCandidateConfirmation({
        nombre: 'Juan',
        email: 'juan@test.cl',
      });

      expect(result.success).toBe(false);
      expect(result.error).toBe('Send failed');
    });
  });

  describe('sendSolicitudNotification', () => {
    it('should send notification to analista with solicitud details', async () => {
      mockEmailsSend.mockResolvedValue({ id: 'notif-123' });

      const result = await emailService.sendSolicitudNotification(
        { id: 1, cargo_postulado: 'Analista', unidad: 'U1', ubicacion: 'Santiago', fecha_solicitud: '2024-01-01', estado: 'Pendiente', observaciones: 'Obs' },
        { email: 'analista@test.cl', nombre: 'Analista' },
        { email: 'candidato@test.cl', nombre: 'Candidato' }
      );

      expect(result.success).toBe(true);
      expect(mockEmailsSend).toHaveBeenCalledWith(
        expect.objectContaining({
          to: ['analista@test.cl'],
          subject: expect.stringContaining('Candidato - Analista'),
          html: expect.stringContaining('Analista'),
        })
      );

      const callArgs = mockEmailsSend.mock.calls[0][0];
      expect(callArgs.html).toContain('Analista');
      expect(callArgs.html).toContain('Candidato');
      expect(callArgs.html).toContain('U1');
      expect(callArgs.html).toContain('Santiago');
      expect(callArgs.html).toContain('http://localhost:5173/solicitudes');
    });

    it('should include observaciones when provided', async () => {
      mockEmailsSend.mockResolvedValue({ id: 'notif-123' });

      await emailService.sendSolicitudNotification(
        { observaciones: 'Important note' },
        { email: 'a@test.cl', nombre: 'A' },
        { email: 'c@test.cl', nombre: 'C' }
      );

      const callArgs = mockEmailsSend.mock.calls[0][0];
      expect(callArgs.html).toContain('Important note');
    });

    it('should propagate sendEmail error', async () => {
      mockEmailsSend.mockRejectedValue(new Error('Notification failed'));

      const result = await emailService.sendSolicitudNotification(
        { cargo_postulado: 'Test' },
        { email: 'a@test.cl', nombre: 'A' },
        { email: 'c@test.cl', nombre: 'C' }
      );

      expect(result.success).toBe(false);
      expect(result.error).toBe('Notification failed');
    });
  });

  describe('sendStatusUpdateEmail', () => {
    it('should send status update to both analista and candidate', async () => {
      mockEmailsSend.mockResolvedValue({ id: 'status-123' });

      const result = await emailService.sendStatusUpdateEmail(
        { id: 1, cargo_postulado: 'Dev', unidad: 'U1' },
        'Pendiente',
        'En Proceso',
        { email: 'candidato@test.cl', nombre: 'Candidato' },
        { email: 'analista@test.cl', nombre: 'Analista' }
      );

      expect(result.success).toBe(true);
      expect(mockEmailsSend).toHaveBeenCalledWith(
        expect.objectContaining({
          to: ['analista@test.cl', 'candidato@test.cl'],
          subject: expect.stringContaining('Pendiente → En Proceso'),
        })
      );

      const callArgs = mockEmailsSend.mock.calls[0][0];
      expect(callArgs.html).toContain('Pendiente');
      expect(callArgs.html).toContain('En Proceso');
      expect(callArgs.html).toContain('Candidato');
      expect(callArgs.html).toContain('Analista');
    });

    it('should not duplicate email if candidate and analista have same email', async () => {
      mockEmailsSend.mockResolvedValue({ id: 'status-123' });

      await emailService.sendStatusUpdateEmail(
        { cargo_postulado: 'Dev' },
        'Pendiente',
        'Completado',
        { email: 'same@test.cl', nombre: 'Candidato' },
        { email: 'same@test.cl', nombre: 'Analista' }
      );

      const callArgs = mockEmailsSend.mock.calls[0][0];
      expect(callArgs.to).toEqual(['same@test.cl']);
    });

    it('should use correct status colors', async () => {
      mockEmailsSend.mockResolvedValue({ id: 'status-123' });

      await emailService.sendStatusUpdateEmail(
        { cargo_postulado: 'Dev' },
        'Rechazado',
        'Completado',
        { email: 'c@test.cl', nombre: 'C' },
        { email: 'a@test.cl', nombre: 'A' }
      );

      const callArgs = mockEmailsSend.mock.calls[0][0];
      expect(callArgs.html).toContain('#ef4444'); // Rechazado
      expect(callArgs.html).toContain('#10b981'); // Completado
    });

    it('should propagate sendEmail error', async () => {
      mockEmailsSend.mockRejectedValue(new Error('Status update failed'));

      const result = await emailService.sendStatusUpdateEmail(
        { cargo_postulado: 'Dev' },
        'Pendiente',
        'En Proceso',
        { email: 'c@test.cl', nombre: 'C' },
        { email: 'a@test.cl', nombre: 'A' }
      );

      expect(result.success).toBe(false);
      expect(result.error).toBe('Status update failed');
    });
  });

  describe('sendEvaluationScheduledEmail', () => {
    it('should send evaluation scheduled confirmation to candidate', async () => {
      mockEmailsSend.mockResolvedValue({ id: 'eval-123' });

      const result = await emailService.sendEvaluationScheduledEmail(
        { id: 1, cargo_postulado: 'Analista' },
        { start: '2024-01-15T10:00:00Z', end: '2024-01-15T11:00:00Z', location: 'Oficina 1', description: 'Entrevista', htmlLink: 'https://cal.google.com/event' },
        { email: 'candidato@test.cl', nombre: 'Candidato' },
        { email: 'analista@test.cl', nombre: 'Analista' }
      );

      expect(result.success).toBe(true);
      expect(mockEmailsSend).toHaveBeenCalledWith(
        expect.objectContaining({
          to: ['candidato@test.cl'],
          subject: expect.stringContaining('Analista'),
        })
      );

      const callArgs = mockEmailsSend.mock.calls[0][0];
      expect(callArgs.html).toContain('Candidato');
      expect(callArgs.html).toContain('Analista');
      expect(callArgs.html).toContain('Oficina 1');
      expect(callArgs.html).toContain('Entrevista');
      expect(callArgs.html).toContain('Ver en Google Calendar');
      expect(callArgs.html).toContain('https://cal.google.com/event');
    });

    it('should handle missing optional event details', async () => {
      mockEmailsSend.mockResolvedValue({ id: 'eval-123' });

      await emailService.sendEvaluationScheduledEmail(
        { cargo_postulado: 'Dev' },
        { start: '2024-01-15T10:00:00Z', end: '2024-01-15T11:00:00Z' },
        { email: 'c@test.cl', nombre: 'C' },
        { email: 'a@test.cl', nombre: 'A' }
      );

      const callArgs = mockEmailsSend.mock.calls[0][0];
      expect(callArgs.html).toContain('Dev');
      expect(callArgs.html).not.toContain('undefined');
    });

    it('should not include calendar link if htmlLink not provided', async () => {
      mockEmailsSend.mockResolvedValue({ id: 'eval-123' });

      await emailService.sendEvaluationScheduledEmail(
        { cargo_postulado: 'Dev' },
        { start: '2024-01-15T10:00:00Z', end: '2024-01-15T11:00:00Z' },
        { email: 'c@test.cl', nombre: 'C' },
        { email: 'a@test.cl', nombre: 'A' }
      );

      const callArgs = mockEmailsSend.mock.calls[0][0];
      expect(callArgs.html).not.toContain('Ver en Google Calendar');
    });

    it('should propagate sendEmail error', async () => {
      mockEmailsSend.mockRejectedValue(new Error('Evaluation email failed'));

      const result = await emailService.sendEvaluationScheduledEmail(
        { cargo_postulado: 'Dev' },
        { start: '2024-01-15T10:00:00Z', end: '2024-01-15T11:00:00Z' },
        { email: 'c@test.cl', nombre: 'C' },
        { email: 'a@test.cl', nombre: 'A' }
      );

      expect(result.success).toBe(false);
      expect(result.error).toBe('Evaluation email failed');
    });
  });
});