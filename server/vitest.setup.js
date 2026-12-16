import { vi, beforeAll, afterAll, beforeEach } from 'vitest';
import fs from 'fs';
import path from 'path';
import os from 'os';

// ============================================
// Mock pg.Pool (PostgreSQL)
// ============================================
const poolMock = {
  query: vi.fn(),
  end: vi.fn().mockResolvedValue(undefined),
  connect: vi.fn().mockResolvedValue({
    query: vi.fn(),
    release: vi.fn(),
  }),
  on: vi.fn(),
};

vi.mock('pg', () => ({
  default: {
    Pool: vi.fn(() => poolMock),
  },
  Pool: vi.fn(() => poolMock),
}));

// ============================================
// Mock aiService
// ============================================
const generarPreguntasEntrevistaMock = vi.fn();
const analizarCVPotencialMock = vi.fn();
const AiErrorMock = class extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'AiError';
    this.status = status;
  }
};

vi.mock('./src/services/aiService.js', () => ({
  generarPreguntasEntrevista: generarPreguntasEntrevistaMock,
  analizarCVPotencial: analizarCVPotencialMock,
  AiError: AiErrorMock,
}));

// ============================================
// Mock Google services (email, calendar, drive)
// ============================================
const mockEmailService = {
  sendEmail: vi.fn().mockResolvedValue({ success: true, data: { id: 'test-email-id' } }),
  sendCandidateConfirmation: vi.fn().mockResolvedValue({ success: true, data: { id: 'test-email-id' } }),
  sendSolicitudNotification: vi.fn().mockResolvedValue({ success: true, data: { id: 'test-email-id' } }),
  sendStatusUpdateEmail: vi.fn().mockResolvedValue({ success: true, data: { id: 'test-email-id' } }),
  sendEvaluationScheduledEmail: vi.fn().mockResolvedValue({ success: true, data: { id: 'test-email-id' } }),
  send: vi.fn().mockResolvedValue({ success: true, data: { id: 'test-email-id' } }),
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
  downloadFile: vi.fn().mockResolvedValue({ success: true, content: [Buffer.from('test')] }),
};

vi.mock('./src/services/serviceLoader.js', () => ({
  loadServices: vi.fn().mockResolvedValue({
    emailService: mockEmailService,
    calendarService: mockCalendarService,
    driveService: mockDriveService,
  }),
  _mocks: {
    emailService: mockEmailService,
    calendarService: mockCalendarService,
    driveService: mockDriveService,
  },
  _reset: () => {
    Object.values(mockEmailService).forEach(fn => fn.mockClear?.());
    Object.values(mockCalendarService).forEach(fn => fn.mockClear?.());
    Object.values(mockDriveService).forEach(fn => fn.mockClear?.());
  },
}));

// ============================================
// Mock dotenv
// ============================================
vi.mock('dotenv', () => ({
  default: { config: vi.fn() },
  config: vi.fn(),
}));

// ============================================
// Mock pdf-parse
// ============================================
vi.mock('pdf-parse', () => ({
  PDFParse: class {
    constructor({ data }) { this.data = data; }
    async getText() { return { text: 'Mock PDF text content' }; }
    async destroy() {}
  },
}));

// ============================================
// Mock express-fileupload
// ============================================
vi.mock('express-fileupload', () => ({
  default: vi.fn(() => (req, res, next) => {
    req.files = req.files || {};
    next();
  }),
  __esModule: true,
}));

// ============================================
// Mock cookie-parser
// ============================================
vi.mock('cookie-parser', () => ({
  default: vi.fn(() => (req, res, next) => {
    req.cookies = req.cookies || {};
    next();
  }),
  __esModule: true,
}));

// ============================================
// Mock jsonwebtoken
// ============================================
vi.mock('jsonwebtoken', () => ({
  default: {
    sign: vi.fn((payload, secret, options) => `mock-token-${JSON.stringify(payload)}`),
    verify: vi.fn((token, secret) => {
      if (token.includes('refresh')) return { sub: '1', type: 'refresh' };
      return { sub: '1', email: 'test@test.cl', rol: 'analista', nombre: 'Test User' };
    }),
    decode: vi.fn((token) => ({ sub: '1' })),
  },
  sign: vi.fn((payload, secret, options) => `mock-token-${JSON.stringify(payload)}`),
  verify: vi.fn((token, secret) => {
    if (token.includes('refresh')) return { sub: '1', type: 'refresh' };
    return { sub: '1', email: 'test@test.cl', rol: 'analista', nombre: 'Test User' };
  }),
}));

// ============================================
// Mock googleapis
// ============================================
vi.mock('googleapis', () => ({
  google: {
    auth: {
      OAuth2: vi.fn().mockImplementation(() => ({
        setCredentials: vi.fn(),
        getAccessToken: vi.fn().mockResolvedValue({ token: 'mock-access-token' }),
      })),
    },
    calendar: vi.fn().mockReturnValue({
      events: {
        insert: vi.fn().mockResolvedValue({ data: { id: 'test-event-id' } }),
        list: vi.fn().mockResolvedValue({ data: { items: [] } }),
        get: vi.fn().mockResolvedValue({ data: { id: 'test-event-id' } }),
        update: vi.fn().mockResolvedValue({ data: { id: 'test-event-id' } }),
        delete: vi.fn().mockResolvedValue({ data: {} }),
      },
    }),
    drive: vi.fn().mockReturnValue({
      files: {
        create: vi.fn().mockResolvedValue({ data: { id: 'test-file-id' } }),
        get: vi.fn().mockResolvedValue({ data: { id: 'test-file-id', webViewLink: 'https://drive.google.com/file/d/test-file-id/view' } }),
        delete: vi.fn().mockResolvedValue({ data: {} }),
        list: vi.fn().mockResolvedValue({ data: { files: [] } }),
      },
      permissions: {
        create: vi.fn().mockResolvedValue({ data: {} }),
      },
    }),
  },
}));

// ============================================
// Mock resend
// ============================================
vi.mock('resend', () => ({
  Resend: vi.fn().mockImplementation(() => ({
    emails: {
      send: vi.fn().mockResolvedValue({ data: { id: 'test-email-id' }, error: null }),
    },
  })),
}));

// ============================================
// Test upload directory setup
// ============================================
const TEST_UPLOAD_DIR = path.join(os.tmpdir(), 'aquachile_test_uploads');

beforeAll(() => {
  if (!fs.existsSync(TEST_UPLOAD_DIR)) {
    fs.mkdirSync(TEST_UPLOAD_DIR, { recursive: true });
  }
  process.env.UPLOAD_DIR = TEST_UPLOAD_DIR;
  process.env.NODE_ENV = 'test';
  process.env.VERCEL = 'false';
  process.env.FRONTEND_URL = 'http://localhost:5173';
  process.env.JWT_SECRET = 'test-jwt-secret';
  process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';
  process.env.RESEND_API_KEY = 'test-resend-key';
  process.env.GOOGLE_CLIENT_ID = 'test-client-id';
  process.env.GOOGLE_CLIENT_SECRET = 'test-client-secret';
  process.env.GOOGLE_REFRESH_TOKEN = 'test-refresh-token';
  process.env.GOOGLE_DRIVE_FOLDER_ID = 'test-folder-id';
});

afterAll(() => {
  if (fs.existsSync(TEST_UPLOAD_DIR)) {
    fs.rmSync(TEST_UPLOAD_DIR, { recursive: true, force: true });
  }
  delete process.env.UPLOAD_DIR;
});

// ============================================
// Helper to reset all mocks before each test
// ============================================
beforeEach(() => {
  vi.clearAllMocks();
  poolMock.query.mockReset();
  poolMock.end.mockReset();
  poolMock.connect.mockReset();
  generarPreguntasEntrevistaMock.mockReset();
  analizarCVPotencialMock.mockReset();
  Object.values(mockEmailService).forEach(fn => fn.mockClear?.());
  Object.values(mockCalendarService).forEach(fn => fn.mockClear?.());
  Object.values(mockDriveService).forEach(fn => fn.mockClear?.());
});

// ============================================
// Export mocks for use in tests
// ============================================
export {
  poolMock,
  generarPreguntasEntrevistaMock,
  analizarCVPotencialMock,
  mockEmailService,
  mockCalendarService,
  mockDriveService,
  TEST_UPLOAD_DIR,
};