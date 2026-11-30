import { describe, it, expect, vi, beforeEach } from 'vitest';

// ============================================
// Test de index.js: verificar que escucha en el puerto correcto
// Usamos vi.hoisted para los mocks que necesitan estar disponibles antes de importar index.js
// ============================================
const indexTestMocks = vi.hoisted(() => ({
  createAppMock: vi.fn(() => ({
    listen: vi.fn((port, cb) => { if (cb) cb(); return { close: vi.fn() }; }),
    set: vi.fn(),
    get: vi.fn(),
  })),
  poolMockForIndex: {
    query: vi.fn(),
    end: vi.fn().mockResolvedValue(undefined),
  },
  pgPoolConstructor: vi.fn(function() { return indexTestMocks.poolMockForIndex; }),
}));

vi.mock('./app.js', () => ({
  createApp: indexTestMocks.createAppMock,
}));

vi.mock('pg', () => ({
  default: {
    Pool: indexTestMocks.pgPoolConstructor,
  },
}));

vi.mock('dotenv', () => ({
  default: { config: vi.fn() },
}));

describe('server/src/index.js - arranque del servidor', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    indexTestMocks.createAppMock.mockClear();
    indexTestMocks.pgPoolConstructor.mockClear();
    indexTestMocks.poolMockForIndex.query.mockClear();
    indexTestMocks.poolMockForIndex.end.mockClear();
  });

  it('debe crear pool real, llamar createApp con el pool y hacer listen en PORT', async () => {
    process.env.PORT = '5000';

    await import('./index.js');

    // Verificar que Pool se instanció con config por defecto
    expect(indexTestMocks.pgPoolConstructor).toHaveBeenCalledWith({
      user: 'postgres',
      host: 'localhost',
      database: 'aquachile_db',
      password: 'aquachile_secure_pass',
      port: 5432,
    });

    // Verificar que createApp recibió el pool
    expect(indexTestMocks.createAppMock).toHaveBeenCalled();
    const passedPool = indexTestMocks.createAppMock.mock.calls[0][0];
    expect(passedPool).toBe(indexTestMocks.poolMockForIndex);

    // Verificar que listen se llamó con el puerto correcto (process.env.PORT es string)
    const mockApp = indexTestMocks.createAppMock.mock.results[0].value;
    expect(mockApp.listen).toHaveBeenCalledWith('5000', expect.any(Function));
  });

  it('debe usar PORT de process.env si existe', async () => {
    process.env.PORT = '3000';

    await import('./index.js');

    const mockApp = indexTestMocks.createAppMock.mock.results[0].value;
    expect(mockApp.listen).toHaveBeenCalledWith('3000', expect.any(Function));
  });
});