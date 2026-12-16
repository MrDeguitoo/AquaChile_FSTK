/**
 * Jest Setup File
 * Runs before each test suite - configures mocks for Supertest, database, and external services
 */

import { jest } from '@jest/globals';
import fs from 'fs';
import path from 'path';
import os from 'os';

// Import mocks from __mocks__ for reset access
import {
  generarPreguntasEntrevistaMock,
  analizarCVPotencialMock,
} from './src/services/__mocks__/aiService.js';

import {
  mockEmailService,
  mockCalendarService,
  mockDriveService,
} from './src/services/__mocks__/serviceLoader.js';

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
// Mock pg.Pool (PostgreSQL)
// ============================================
const poolMock = {
  query: jest.fn(),
  end: jest.fn().mockResolvedValue(undefined),
  connect: jest.fn().mockResolvedValue({
    query: jest.fn(),
    release: jest.fn(),
  }),
  on: jest.fn(),
};

jest.unstable_mockModule('pg', () => ({
  default: {
    Pool: jest.fn(() => poolMock),
  },
  Pool: jest.fn(() => poolMock),
}));

// ============================================
// Mock dotenv
// ============================================
jest.unstable_mockModule('dotenv', () => ({
  default: { config: jest.fn() },
  config: jest.fn(),
}));

// ============================================
// Mock pdf-parse
// ============================================
jest.unstable_mockModule('pdf-parse', () => ({
  PDFParse: class {
    constructor({ data }) { this.data = data; }
    async getText() { return { text: 'Mock PDF text content' }; }
    async destroy() {}
  },
}));

// ============================================
// Mock express-fileupload
// ============================================
jest.unstable_mockModule('express-fileupload', () => ({
  default: jest.fn(() => (req, res, next) => {
    req.files = req.files || {};
    next();
  }),
  __esModule: true,
}));

// ============================================
// Mock cookie-parser
// ============================================
jest.unstable_mockModule('cookie-parser', () => ({
  default: jest.fn(() => (req, res, next) => {
    req.cookies = req.cookies || {};
    next();
  }),
  __esModule: true,
}));

// ============================================
// Mock jsonwebtoken
// ============================================
jest.unstable_mockModule('jsonwebtoken', () => ({
  default: {
    sign: jest.fn((payload, secret, options) => `mock-token-${JSON.stringify(payload)}`),
    verify: jest.fn((token, secret) => {
      if (token.includes('refresh')) return { sub: '1', type: 'refresh' };
      return { sub: '1', email: 'test@test.cl', rol: 'analista', nombre: 'Test User' };
    }),
    decode: jest.fn((token) => ({ sub: '1' })),
  },
  sign: jest.fn((payload, secret, options) => `mock-token-${JSON.stringify(payload)}`),
  verify: jest.fn((token, secret) => {
    if (token.includes('refresh')) return { sub: '1', type: 'refresh' };
    return { sub: '1', email: 'test@test.cl', rol: 'analista', nombre: 'Test User' };
  }),
}));

// ============================================
// Mock googleapis
// ============================================
jest.unstable_mockModule('googleapis', () => ({
  google: {
    auth: {
      OAuth2: jest.fn().mockImplementation(() => ({
        setCredentials: jest.fn(),
        getAccessToken: jest.fn().mockResolvedValue({ token: 'mock-access-token' }),
      })),
    },
    calendar: jest.fn().mockReturnValue({
      events: {
        insert: jest.fn().mockResolvedValue({ data: { id: 'test-event-id' } }),
        list: jest.fn().mockResolvedValue({ data: { items: [] } }),
        get: jest.fn().mockResolvedValue({ data: { id: 'test-event-id' } }),
        update: jest.fn().mockResolvedValue({ data: { id: 'test-event-id' } }),
        delete: jest.fn().mockResolvedValue({ data: {} }),
      },
    }),
    drive: jest.fn().mockReturnValue({
      files: {
        create: jest.fn().mockResolvedValue({ data: { id: 'test-file-id' } }),
        get: jest.fn().mockResolvedValue({ data: { id: 'test-file-id', webViewLink: 'https://drive.google.com/file/d/test-file-id/view' } }),
        delete: jest.fn().mockResolvedValue({ data: {} }),
        list: jest.fn().mockResolvedValue({ data: { files: [] } }),
      },
      permissions: {
        create: jest.fn().mockResolvedValue({ data: {} }),
      },
    }),
  },
}));

// ============================================
// Mock resend
// ============================================
jest.unstable_mockModule('resend', () => ({
  Resend: jest.fn().mockImplementation(() => ({
    emails: {
      send: jest.fn().mockResolvedValue({ data: { id: 'test-email-id' }, error: null }),
    },
  })),
}));

// ============================================
// Helper to reset all mocks before each test
// ============================================
beforeEach(() => {
  jest.clearAllMocks();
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