import { describe, it, expect, vi } from 'vitest';

// Unmock the serviceLoader to test the actual implementation
vi.unmock('./serviceLoader.js');

// Mock the service modules at the top level
vi.mock('./email.js', () => ({
  default: { sendEmail: vi.fn(), send: vi.fn() },
}));

vi.mock('./calendar.js', () => ({
  default: { createEvent: vi.fn(), createEvaluationEvent: vi.fn() },
}));

vi.mock('./drive.js', () => ({
  default: { uploadFile: vi.fn(), uploadCandidateCV: vi.fn() },
}));

describe('Service Loader', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it('debe cargar servicios correctamente', async () => {
    const { loadServices } = await import('./serviceLoader.js');
    const services = await loadServices();
    expect(services).toHaveProperty('emailService');
    expect(services).toHaveProperty('calendarService');
    expect(services).toHaveProperty('driveService');
  });
});