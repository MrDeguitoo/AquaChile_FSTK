import { jest } from '@jest/globals';

export const mockEmailService = {
  sendEmail: jest.fn().mockResolvedValue({ success: true, data: { id: 'test-email-id' } }),
  sendCandidateConfirmation: jest.fn().mockResolvedValue({ success: true, data: { id: 'test-email-id' } }),
  sendSolicitudNotification: jest.fn().mockResolvedValue({ success: true, data: { id: 'test-email-id' } }),
  sendStatusUpdateEmail: jest.fn().mockResolvedValue({ success: true, data: { id: 'test-email-id' } }),
  sendEvaluationScheduledEmail: jest.fn().mockResolvedValue({ success: true, data: { id: 'test-email-id' } }),
  send: jest.fn().mockResolvedValue({ success: true, data: { id: 'test-email-id' } }),
};

export const mockCalendarService = {
  createEvent: jest.fn().mockResolvedValue({ success: true, event: { id: 'test-event-id', summary: 'Test Event' } }),
  createEvaluationEvent: jest.fn().mockResolvedValue({ success: true, event: { id: 'test-eval-id', summary: 'Evaluation' } }),
  listEvents: jest.fn().mockResolvedValue({ success: true, events: [] }),
  getEvent: jest.fn().mockResolvedValue({ success: true, event: { id: 'test-event-id', summary: 'Test Event' } }),
  updateEvent: jest.fn().mockResolvedValue({ success: true, event: { id: 'test-event-id', summary: 'Updated Event' } }),
  deleteEvent: jest.fn().mockResolvedValue({ success: true }),
};

export const mockDriveService = {
  uploadFile: jest.fn().mockResolvedValue({ success: true, file: { id: 'test-file-id', name: 'test.pdf', size: 1024 } }),
  uploadCandidateCV: jest.fn().mockResolvedValue({ success: true, file: { id: 'test-cv-id', name: 'CV_Test_123.pdf', size: 1024 } }),
  getFileLink: jest.fn().mockResolvedValue({ success: true, link: 'https://drive.google.com/file/d/test-file-id/view', downloadLink: 'https://drive.google.com/uc?id=test-file-id' }),
  deleteFile: jest.fn().mockResolvedValue({ success: true }),
  createFolder: jest.fn().mockResolvedValue({ success: true, folder: { id: 'test-folder-id', name: 'Test Folder' } }),
  listFiles: jest.fn().mockResolvedValue({ success: true, files: [] }),
  downloadFile: jest.fn().mockResolvedValue({ success: true, content: [Buffer.from('test')] }),
};

export const loadServices = jest.fn().mockResolvedValue({
  emailService: mockEmailService,
  calendarService: mockCalendarService,
  driveService: mockDriveService,
});

export const _mocks = {
  emailService: mockEmailService,
  calendarService: mockCalendarService,
  driveService: mockDriveService,
};

export const _reset = () => {
  Object.values(mockEmailService).forEach(fn => fn.mockClear?.());
  Object.values(mockCalendarService).forEach(fn => fn.mockClear?.());
  Object.values(mockDriveService).forEach(fn => fn.mockClear?.());
};