// Tests for Google Calendar Service
// Run with: npm test (from server directory)

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Mock googleapis
let mockCalendarEventsInsert = vi.fn();
let mockCalendarEventsUpdate = vi.fn();
let mockCalendarEventsDelete = vi.fn();
let mockCalendarEventsList = vi.fn();
let mockCalendarEventsGet = vi.fn();
let mockOAuth2GetAccessToken = vi.fn();
let mockOAuth2SetCredentials = vi.fn();

vi.mock('googleapis', () => ({
  google: {
    auth: {
      OAuth2: vi.fn().mockImplementation(() => ({
        setCredentials: mockOAuth2SetCredentials,
        getAccessToken: mockOAuth2GetAccessToken,
      })),
    },
    calendar: vi.fn().mockImplementation(() => ({
      events: {
        insert: mockCalendarEventsInsert,
        update: mockCalendarEventsUpdate,
        delete: mockCalendarEventsDelete,
        list: mockCalendarEventsList,
        get: mockCalendarEventsGet,
      },
    })),
  },
}));

const originalEnv = { ...process.env };

describe('Google Calendar Service', () => {
  let calendarService;

  beforeEach(async () => {
    vi.resetModules();
    process.env = { ...originalEnv };
    process.env.GOOGLE_CLIENT_ID = 'test-client-id';
    process.env.GOOGLE_CLIENT_SECRET = 'test-client-secret';
    process.env.GOOGLE_REFRESH_TOKEN = 'test-refresh-token';
    process.env.GOOGLE_REDIRECT_URI = 'http://localhost:3000/oauth2callback';

    mockCalendarEventsInsert.mockReset();
    mockCalendarEventsUpdate.mockReset();
    mockCalendarEventsDelete.mockReset();
    mockCalendarEventsList.mockReset();
    mockCalendarEventsGet.mockReset();
    mockOAuth2GetAccessToken.mockReset();
    mockOAuth2SetCredentials.mockReset();

    // Default successful auth
    mockOAuth2GetAccessToken.mockResolvedValue({ token: 'test-access-token' });

    calendarService = await import('./calendar.js');
  });

  afterEach(() => {
    vi.clearAllMocks();
    process.env = originalEnv;
  });

  describe('getAuthClient', () => {
    it('should create and cache authenticated client on first call', async () => {
      const client1 = await calendarService.getAuthClient();
      const client2 = await calendarService.getAuthClient();

      expect(client1).toBe(client2);
      expect(mockOAuth2SetCredentials).toHaveBeenCalledWith({ refresh_token: 'test-refresh-token' });
      expect(mockOAuth2GetAccessToken).toHaveBeenCalledTimes(1); // Called once due to caching
    });

    it('should throw if credentials not configured', async () => {
      vi.resetModules();
      process.env = { ...originalEnv };
      delete process.env.GOOGLE_CLIENT_ID;

      const { getAuthClient } = await import('./calendar.js');

      await expect(getAuthClient()).rejects.toThrow('Google OAuth credentials not configured');
    });

    it('should throw if getAccessToken fails', async () => {
      mockOAuth2GetAccessToken.mockRejectedValueOnce(new Error('Auth failed'));

      await expect(calendarService.getAuthClient()).rejects.toThrow('Google Calendar authentication failed: Auth failed');
    });

    it('should retry authentication on subsequent call after failure', async () => {
      mockOAuth2GetAccessToken.mockRejectedValueOnce(new Error('Auth failed'));
      mockOAuth2GetAccessToken.mockResolvedValueOnce({ token: 'test-access-token' });

      await expect(calendarService.getAuthClient()).rejects.toThrow();

      const client = await calendarService.getAuthClient();
      expect(client).toBeDefined();
    });
  });

  describe('createEvent', () => {
    it('should create calendar event successfully', async () => {
      mockCalendarEventsInsert.mockResolvedValue({ data: { id: 'event-123', summary: 'Test Event' } });

      const result = await calendarService.createEvent({
        summary: 'Test Event',
        description: 'Test Description',
        start: '2024-01-15T10:00:00Z',
        end: '2024-01-15T11:00:00Z',
        attendees: ['a@test.com', 'b@test.com'],
        location: 'Office 1',
      });

      expect(result.success).toBe(true);
      expect(result.event.id).toBe('event-123');
      expect(mockCalendarEventsInsert).toHaveBeenCalledWith(
        expect.objectContaining({
          calendarId: 'primary',
          resource: expect.objectContaining({
            summary: 'Test Event',
            description: 'Test Description',
            location: 'Office 1',
            attendees: [{ email: 'a@test.com' }, { email: 'b@test.com' }],
            reminders: expect.objectContaining({
              useDefault: false,
              overrides: [
                { method: 'email', minutes: 1440 },
                { method: 'popup', minutes: 30 },
              ],
            }),
          }),
          sendUpdates: 'all',
        })
      );
    });

    it('should use default calendarId if not provided', async () => {
      mockCalendarEventsInsert.mockResolvedValue({ data: { id: 'event-123' } });

      await calendarService.createEvent({
        summary: 'Test',
        start: '2024-01-15T10:00:00Z',
        end: '2024-01-15T11:00:00Z',
      });

      expect(mockCalendarEventsInsert).toHaveBeenCalledWith(
        expect.objectContaining({ calendarId: 'primary' })
      );
    });

    it('should use custom calendarId if provided', async () => {
      mockCalendarEventsInsert.mockResolvedValue({ data: { id: 'event-123' } });

      await calendarService.createEvent({
        summary: 'Test',
        start: '2024-01-15T10:00:00Z',
        end: '2024-01-15T11:00:00Z',
        calendarId: 'custom-calendar-id',
      });

      expect(mockCalendarEventsInsert).toHaveBeenCalledWith(
        expect.objectContaining({ calendarId: 'custom-calendar-id' })
      );
    });

    it('should handle empty attendees array', async () => {
      mockCalendarEventsInsert.mockResolvedValue({ data: { id: 'event-123' } });

      await calendarService.createEvent({
        summary: 'Test',
        start: '2024-01-15T10:00:00Z',
        end: '2024-01-15T11:00:00Z',
        attendees: [],
      });

      expect(mockCalendarEventsInsert).toHaveBeenCalledWith(
        expect.objectContaining({
          resource: expect.objectContaining({ attendees: [] }),
        })
      );
    });

    it('should return error object when API fails', async () => {
      mockCalendarEventsInsert.mockRejectedValue(new Error('API Error'));

      const result = await calendarService.createEvent({
        summary: 'Test',
        start: '2024-01-15T10:00:00Z',
        end: '2024-01-15T11:00:00Z',
      });

      expect(result.success).toBe(false);
      expect(result.error).toBe('API Error');
    });

    it('should convert Date objects to ISO strings', async () => {
      mockCalendarEventsInsert.mockResolvedValue({ data: { id: 'event-123' } });

      await calendarService.createEvent({
        summary: 'Test',
        start: new Date('2024-01-15T10:00:00Z'),
        end: new Date('2024-01-15T11:00:00Z'),
      });

      const callArgs = mockCalendarEventsInsert.mock.calls[0][0];
      expect(callArgs.resource.start.dateTime).toContain('2024-01-15T10:00:00');
      expect(callArgs.resource.end.dateTime).toContain('2024-01-15T11:00:00');
    });

    it('should use America/Santiago timezone', async () => {
      mockCalendarEventsInsert.mockResolvedValue({ data: { id: 'event-123' } });

      await calendarService.createEvent({
        summary: 'Test',
        start: '2024-01-15T10:00:00Z',
        end: '2024-01-15T11:00:00Z',
      });

      const callArgs = mockCalendarEventsInsert.mock.calls[0][0];
      expect(callArgs.resource.start.timeZone).toBe('America/Santiago');
      expect(callArgs.resource.end.timeZone).toBe('America/Santiago');
    });
  });

  describe('updateEvent', () => {
    it('should update calendar event successfully', async () => {
      mockCalendarEventsGet.mockResolvedValue({ data: { id: 'event-123', summary: 'Old', description: 'Old desc' } });
      mockCalendarEventsUpdate.mockResolvedValue({ data: { id: 'event-123', summary: 'Updated Event' } });

      const result = await calendarService.updateEvent('event-123', { summary: 'Updated Event' });

      expect(result.success).toBe(true);
      expect(result.event.summary).toBe('Updated Event');
      expect(mockCalendarEventsGet).toHaveBeenCalledWith({ calendarId: 'primary', eventId: 'event-123' });
      expect(mockCalendarEventsUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          calendarId: 'primary',
          eventId: 'event-123',
          resource: expect.objectContaining({ summary: 'Updated Event' }),
          sendUpdates: 'all',
        })
      );
    });

    it('should use custom calendarId if provided', async () => {
      mockCalendarEventsGet.mockResolvedValue({ data: { id: 'event-123' } });
      mockCalendarEventsUpdate.mockResolvedValue({ data: { id: 'event-123' } });

      await calendarService.updateEvent('event-123', { summary: 'Updated' }, 'custom-cal-id');

      expect(mockCalendarEventsGet).toHaveBeenCalledWith({ calendarId: 'custom-cal-id', eventId: 'event-123' });
      expect(mockCalendarEventsUpdate).toHaveBeenCalledWith(
        expect.objectContaining({ calendarId: 'custom-cal-id' })
      );
    });

    it('should convert start date if provided in updates', async () => {
      mockCalendarEventsGet.mockResolvedValue({ data: { id: 'event-123' } });
      mockCalendarEventsUpdate.mockResolvedValue({ data: { id: 'event-123' } });

      await calendarService.updateEvent('event-123', { start: '2024-01-16T10:00:00Z' });

      const callArgs = mockCalendarEventsUpdate.mock.calls[0][0];
      expect(callArgs.resource.start.dateTime).toContain('2024-01-16T10:00:00');
      expect(callArgs.resource.start.timeZone).toBe('America/Santiago');
    });

    it('should convert end date if provided in updates', async () => {
      mockCalendarEventsGet.mockResolvedValue({ data: { id: 'event-123' } });
      mockCalendarEventsUpdate.mockResolvedValue({ data: { id: 'event-123' } });

      await calendarService.updateEvent('event-123', { end: '2024-01-16T11:00:00Z' });

      const callArgs = mockCalendarEventsUpdate.mock.calls[0][0];
      expect(callArgs.resource.end.dateTime).toContain('2024-01-16T11:00:00');
    });

    it('should convert attendees if provided in updates', async () => {
      mockCalendarEventsGet.mockResolvedValue({ data: { id: 'event-123' } });
      mockCalendarEventsUpdate.mockResolvedValue({ data: { id: 'event-123' } });

      await calendarService.updateEvent('event-123', { attendees: ['new@test.com'] });

      const callArgs = mockCalendarEventsUpdate.mock.calls[0][0];
      expect(callArgs.resource.attendees).toEqual([{ email: 'new@test.com' }]);
    });

    it('should return error object when API fails', async () => {
      mockCalendarEventsGet.mockResolvedValue({ data: { id: 'event-123' } });
      mockCalendarEventsUpdate.mockRejectedValue(new Error('Update failed'));

      const result = await calendarService.updateEvent('event-123', { summary: 'Updated' });

      expect(result.success).toBe(false);
      expect(result.error).toBe('Update failed');
    });

    it('should return error if get fails', async () => {
      mockCalendarEventsGet.mockRejectedValue(new Error('Get failed'));

      const result = await calendarService.updateEvent('event-123', { summary: 'Updated' });

      expect(result.success).toBe(false);
      expect(result.error).toBe('Get failed');
    });
  });

  describe('deleteEvent', () => {
    it('should delete calendar event successfully', async () => {
      mockCalendarEventsDelete.mockResolvedValue({});

      const result = await calendarService.deleteEvent('event-123');

      expect(result.success).toBe(true);
      expect(mockCalendarEventsDelete).toHaveBeenCalledWith({
        calendarId: 'primary',
        eventId: 'event-123',
        sendUpdates: 'all',
      });
    });

    it('should use custom calendarId if provided', async () => {
      mockCalendarEventsDelete.mockResolvedValue({});

      await calendarService.deleteEvent('event-123', 'custom-cal-id');

      expect(mockCalendarEventsDelete).toHaveBeenCalledWith(
        expect.objectContaining({ calendarId: 'custom-cal-id' })
      );
    });

    it('should return error object when API fails', async () => {
      mockCalendarEventsDelete.mockRejectedValue(new Error('Delete failed'));

      const result = await calendarService.deleteEvent('event-123');

      expect(result.success).toBe(false);
      expect(result.error).toBe('Delete failed');
    });
  });

  describe('listEvents', () => {
    it('should list events with default options', async () => {
      mockCalendarEventsList.mockResolvedValue({ data: { items: [{ id: 'event-1' }, { id: 'event-2' }] } });

      const result = await calendarService.listEvents();

      expect(result.success).toBe(true);
      expect(result.events).toHaveLength(2);
      expect(mockCalendarEventsList).toHaveBeenCalledWith(
        expect.objectContaining({
          calendarId: 'primary',
          singleEvents: true,
          orderBy: 'startTime',
          maxResults: 50,
        })
      );
    });

    it('should use provided timeMin, timeMax, maxResults', async () => {
      mockCalendarEventsList.mockResolvedValue({ data: { items: [] } });

      await calendarService.listEvents({
        timeMin: '2024-01-01T00:00:00Z',
        timeMax: '2024-12-31T23:59:59Z',
        maxResults: 10,
      });

      expect(mockCalendarEventsList).toHaveBeenCalledWith(
        expect.objectContaining({
          timeMin: '2024-01-01T00:00:00Z',
          timeMax: '2024-12-31T23:59:59Z',
          maxResults: 10,
        })
      );
    });

    it('should use custom calendarId if provided', async () => {
      mockCalendarEventsList.mockResolvedValue({ data: { items: [] } });

      await calendarService.listEvents({ calendarId: 'custom-cal-id' });

      expect(mockCalendarEventsList).toHaveBeenCalledWith(
        expect.objectContaining({ calendarId: 'custom-cal-id' })
      );
    });

    it('should return empty array if no items', async () => {
      mockCalendarEventsList.mockResolvedValue({ data: {} });

      const result = await calendarService.listEvents();

      expect(result.success).toBe(true);
      expect(result.events).toEqual([]);
    });

    it('should return error object when API fails', async () => {
      mockCalendarEventsList.mockRejectedValue(new Error('List failed'));

      const result = await calendarService.listEvents();

      expect(result.success).toBe(false);
      expect(result.error).toBe('List failed');
    });
  });

  describe('getEvent', () => {
    it('should get event successfully', async () => {
      mockCalendarEventsGet.mockResolvedValue({ data: { id: 'event-123', summary: 'Test Event' } });

      const result = await calendarService.getEvent('event-123');

      expect(result.success).toBe(true);
      expect(result.event.id).toBe('event-123');
      expect(mockCalendarEventsGet).toHaveBeenCalledWith({ calendarId: 'primary', eventId: 'event-123' });
    });

    it('should use custom calendarId if provided', async () => {
      mockCalendarEventsGet.mockResolvedValue({ data: { id: 'event-123' } });

      await calendarService.getEvent('event-123', 'custom-cal-id');

      expect(mockCalendarEventsGet).toHaveBeenCalledWith({ calendarId: 'custom-cal-id', eventId: 'event-123' });
    });

    it('should return error object when API fails', async () => {
      mockCalendarEventsGet.mockRejectedValue(new Error('Not found'));

      const result = await calendarService.getEvent('event-123');

      expect(result.success).toBe(false);
      expect(result.error).toBe('Not found');
    });
  });

  describe('createEvaluationEvent', () => {
    it('should create evaluation event with all details', async () => {
      mockCalendarEventsInsert.mockResolvedValue({ data: { id: 'eval-123', summary: 'Evaluation' } });

      const result = await calendarService.createEvaluationEvent(
        { id: 1, cargo_postulado: 'Analista', unidad: 'U1', ubicacion: 'Santiago', observaciones: 'Important' },
        { id: 1, nombre: 'Candidato', email: 'c@test.com', rut: '12345678-9' },
        { nombre: 'Analista', email: 'a@test.com' },
        { nombre: 'Evaluador', email: 'e@test.com' },
        '2024-01-15T10:00:00Z',
        90
      );

      expect(result.success).toBe(true);
      expect(mockCalendarEventsInsert).toHaveBeenCalledWith(
        expect.objectContaining({
          resource: expect.objectContaining({
            summary: 'Evaluación Psicolaboral: Candidato - Analista',
            description: expect.stringContaining('Candidato'),
            description: expect.stringContaining('Analista'),
            description: expect.stringContaining('Evaluador'),
            description: expect.stringContaining('12345678-9'),
            description: expect.stringContaining('U1'),
            description: expect.stringContaining('Santiago'),
            description: expect.stringContaining('Important'),
            attendees: [
              { email: 'c@test.com' },
              { email: 'a@test.com' },
              { email: 'e@test.com' },
            ],
            location: 'Santiago',
          }),
        })
      );
    });

    it('should default evaluador to analista if not provided', async () => {
      mockCalendarEventsInsert.mockResolvedValue({ data: { id: 'eval-123' } });

      await calendarService.createEvaluationEvent(
        { cargo_postulado: 'Dev', unidad: 'U1', ubicacion: 'Remote', observaciones: '' },
        { nombre: 'Candidato', email: 'c@test.com', rut: '123' },
        { nombre: 'Analista', email: 'a@test.com' },
        undefined,
        '2024-01-15T10:00:00Z'
      );

      const callArgs = mockCalendarEventsInsert.mock.calls[0][0];
      expect(callArgs.resource.attendees).toEqual([{ email: 'c@test.com' }, { email: 'a@test.com' }]);
    });

    it('should not duplicate evaluador email if same as analista', async () => {
      mockCalendarEventsInsert.mockResolvedValue({ data: { id: 'eval-123' } });

      await calendarService.createEvaluationEvent(
        { cargo_postulado: 'Dev', ubicacion: 'Remote' },
        { nombre: 'Candidato', email: 'c@test.com' },
        { nombre: 'Analista', email: 'a@test.com' },
        { nombre: 'Analista', email: 'a@test.com' }, // Same as analista
        '2024-01-15T10:00:00Z'
      );

      const callArgs = mockCalendarEventsInsert.mock.calls[0][0];
      expect(callArgs.resource.attendees).toEqual([{ email: 'c@test.com' }, { email: 'a@test.com' }]);
    });

    it('should calculate end time from durationMinutes', async () => {
      mockCalendarEventsInsert.mockResolvedValue({ data: { id: 'eval-123' } });

      await calendarService.createEvaluationEvent(
        { cargo_postulado: 'Dev' },
        { nombre: 'C', email: 'c@test.com' },
        { nombre: 'A', email: 'a@test.com' },
        { nombre: 'A', email: 'a@test.com' },
        '2024-01-15T10:00:00Z',
        60 // 60 minutes
      );

      const callArgs = mockCalendarEventsInsert.mock.calls[0][0];
      // Start: 10:00, End should be 11:00
      expect(callArgs.resource.end.dateTime).toContain('11:00:00');
    });

    it('should handle missing optional fields in solicitud', async () => {
      mockCalendarEventsInsert.mockResolvedValue({ data: { id: 'eval-123' } });

      await calendarService.createEvaluationEvent(
        { cargo_postulado: 'Dev' }, // Missing unidad, ubicacion, observaciones
        { nombre: 'C', email: 'c@test.com' },
        { nombre: 'A', email: 'a@test.com' },
        { nombre: 'A', email: 'a@test.com' },
        '2024-01-15T10:00:00Z'
      );

      const callArgs = mockCalendarEventsInsert.mock.calls[0][0];
      expect(callArgs.resource.description).toContain('No especificada');
      expect(callArgs.resource.description).toContain('Ninguna');
      expect(callArgs.resource.location).toBeUndefined();
    });

    it('should propagate createEvent error', async () => {
      mockCalendarEventsInsert.mockRejectedValue(new Error('Create failed'));

      const result = await calendarService.createEvaluationEvent(
        { cargo_postulado: 'Dev' },
        { nombre: 'C', email: 'c@test.com' },
        { nombre: 'A', email: 'a@test.com' },
        { nombre: 'A', email: 'a@test.com' },
        '2024-01-15T10:00:00Z'
      );

      expect(result.success).toBe(false);
      expect(result.error).toBe('Create failed');
    });
  });
});