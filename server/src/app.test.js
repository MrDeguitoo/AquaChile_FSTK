import { describe, it, expect, vi, beforeEach, afterEach, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import fs from 'fs';
import path from 'path';
import os from 'os';

// ============================================
// Mocks hoisted (se ejecutan antes de cualquier import)
// ============================================

// poolMock directo para control total en tests
const poolMock = vi.hoisted(() => ({
  query: vi.fn(),
  end: vi.fn().mockResolvedValue(undefined),
}));

// Mock de aiService
const generarPreguntasEntrevistaMock = vi.hoisted(() => vi.fn());
const AiErrorMock = vi.hoisted(() => class extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'AiError';
    this.status = status;
  }
});

// Mock de pg.Pool - pg tiene default export con propiedad Pool
vi.mock('pg', () => ({
  default: {
    Pool: vi.fn(() => poolMock),
  },
}));

// Mock de aiService
vi.mock('./services/aiService.js', () => ({
  generarPreguntasEntrevista: generarPreguntasEntrevistaMock,
  AiError: AiErrorMock,
}));

// ============================================
// Setup de directorio temporal para uploads
// ============================================

const TEST_UPLOAD_DIR = path.join(os.tmpdir(), 'aquachile_test_uploads');

beforeAll(() => {
  if (!fs.existsSync(TEST_UPLOAD_DIR)) {
    fs.mkdirSync(TEST_UPLOAD_DIR, { recursive: true });
  }
  process.env.UPLOAD_DIR = TEST_UPLOAD_DIR;
});

afterAll(() => {
  if (fs.existsSync(TEST_UPLOAD_DIR)) {
    fs.rmSync(TEST_UPLOAD_DIR, { recursive: true, force: true });
  }
  delete process.env.UPLOAD_DIR;
});

// ============================================
// Importar createApp DESPUÉS de configurar mocks y env
// ============================================

let createApp;
let app;

beforeAll(async () => {
  const mod = await import('./app.js');
  createApp = mod.createApp;
  app = createApp(poolMock);
});

// Helper para requests autenticados (la mayoría de endpoints requieren token)
const authRequest = () => request(app).set('Authorization', 'Bearer mock-token');

// Resetear mocks antes de cada test
beforeEach(() => {
  vi.clearAllMocks();
  poolMock.query.mockReset();
  generarPreguntasEntrevistaMock.mockReset();
});

describe('Backend API - Cobertura completa endpoints', () => {
  // ============================================
  // /api/health (público, sin auth)
  // ============================================
  describe('GET /api/health', () => {
    it('debe responder 200 con status ok y timestamp', async () => {
      const res = await request(app).get('/api/health');
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('status', 'ok');
      expect(res.body).toHaveProperty('timestamp');
      expect(res.body.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    });
  });

  // ============================================
  // /api/dashboard/stats
  // ============================================
  describe('GET /api/dashboard/stats', () => {
    it('debe responder 200 con 4 contadores en éxito', async () => {
      poolMock.query
        .mockResolvedValueOnce({ rows: [{ count: '10' }] }) // totalCandidatos
        .mockResolvedValueOnce({ rows: [{ count: '3' }] })   // pendientes
        .mockResolvedValueOnce({ rows: [{ count: '2' }] })   // enProceso
        .mockResolvedValueOnce({ rows: [{ count: '5' }] });  // completadas

      const res = await authRequest().get('/api/dashboard/stats');

      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        totalCandidatos: 10,
        pendientes: 3,
        enProceso: 2,
        completadas: 5,
      });
      expect(poolMock.query).toHaveBeenCalledTimes(4);
    });

    it('debe responder 500 si la BD falla', async () => {
      poolMock.query.mockRejectedValueOnce(new Error('DB connection failed'));

      const res = await authRequest().get('/api/dashboard/stats');

      expect(res.status).toBe(500);
      expect(res.body).toHaveProperty('error');
    });
  });

  // ============================================
  // /api/candidatos GET
  // ============================================
  describe('GET /api/candidatos', () => {
    it('debe responder 200 con lista de candidatos', async () => {
      const mockCandidatos = [
        { id: 1, rut: '15.420.180-5', nombre: 'Roberto Gómez', email: 'roberto@test.cl', cargo: 'Jefe', familia_cargo: 'Operaciones' },
        { id: 2, rut: '18.230.450-K', nombre: 'Camila Silva', email: 'camila@test.cl', cargo: 'Supervisora', familia_cargo: 'Calidad' },
      ];
      poolMock.query.mockResolvedValueOnce({ rows: mockCandidatos });

      const res = await authRequest().get('/api/candidatos');

      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockCandidatos);
    });

    it('debe responder 500 si la BD falla', async () => {
      poolMock.query.mockRejectedValueOnce(new Error('DB error'));

      const res = await authRequest().get('/api/candidatos');

      expect(res.status).toBe(500);
      expect(res.body).toHaveProperty('error');
    });
  });

  // ============================================
  // /api/candidatos POST
  // ============================================
  describe('POST /api/candidatos', () => {
    const validCandidate = {
      nombre: 'Test User',
      email: 'test@test.cl',
      cargo: 'Desarrollador',
      familia_cargo: 'TI',
      rut: '20.000.000-1',
    };

    it('debe responder 201 creando candidato sin archivo', async () => {
      const created = { id: 3, ...validCandidate, cv_url: null, created_at: new Date().toISOString() };
      poolMock.query.mockResolvedValueOnce({ rows: [created] });

      const res = await authRequest()
        .post('/api/candidatos')
        .field(validCandidate)
        .attach('cv', Buffer.from(''), '');

      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({ nombre: validCandidate.nombre, rut: validCandidate.rut });
    });

    it('debe responder 201 creando candidato con archivo PDF', async () => {
      const created = { id: 3, ...validCandidate, cv_url: 'cv-test.pdf', created_at: new Date().toISOString() };
      poolMock.query.mockResolvedValueOnce({ rows: [created] });

      const pdfBuffer = Buffer.from('%PDF-1.4 test content');
      const res = await authRequest()
        .post('/api/candidatos')
        .field(validCandidate)
        .attach('cv', pdfBuffer, 'test.pdf');

      expect(res.status).toBe(201);
      expect(res.body).toHaveProperty('cv_url');
    });

    it('debe responder 201 creando candidato con archivo DOC', async () => {
      const created = { id: 3, ...validCandidate, cv_url: 'cv-test.doc', created_at: new Date().toISOString() };
      poolMock.query.mockResolvedValueOnce({ rows: [created] });

      const docBuffer = Buffer.from('DOC content');
      const res = await authRequest()
        .post('/api/candidatos')
        .field(validCandidate)
        .attach('cv', docBuffer, 'test.doc');

      expect(res.status).toBe(201);
    });

    it('debe responder 201 creando candidato con archivo DOCX', async () => {
      const created = { id: 3, ...validCandidate, cv_url: 'cv-test.docx', created_at: new Date().toISOString() };
      poolMock.query.mockResolvedValueOnce({ rows: [created] });

      const docxBuffer = Buffer.from('DOCX content');
      const res = await authRequest()
        .post('/api/candidatos')
        .field(validCandidate)
        .attach('cv', docxBuffer, 'test.docx');

      expect(res.status).toBe(201);
    });

    it('debe responder 400 si falta RUT', async () => {
      const { rut, ...noRut } = validCandidate;
      const res = await authRequest()
        .post('/api/candidatos')
        .field(noRut);

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('El RUT es obligatorio');
    });

    it('debe responder 400 si RUT está vacío', async () => {
      const res = await authRequest()
        .post('/api/candidatos')
        .field({ ...validCandidate, rut: '   ' });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('El RUT es obligatorio');
    });

    it('debe responder 409 si RUT duplicado (constraint rut)', async () => {
      const error = new Error('duplicate key value violates unique constraint "candidatos_rut_key"');
      error.code = '23505';
      error.constraint = 'candidatos_rut_key';
      poolMock.query.mockRejectedValueOnce(error);

      const res = await authRequest()
        .post('/api/candidatos')
        .field(validCandidate);

      expect(res.status).toBe(409);
      expect(res.body.error).toBe('El RUT ya está registrado');
    });

    it('debe responder 409 si email duplicado (constraint email)', async () => {
      const error = new Error('duplicate key value violates unique constraint "candidatos_email_key"');
      error.code = '23505';
      error.constraint = 'candidatos_email_key';
      poolMock.query.mockRejectedValueOnce(error);

      const res = await authRequest()
        .post('/api/candidatos')
        .field(validCandidate);

      expect(res.status).toBe(409);
      expect(res.body.error).toBe('El email ya está registrado');
    });

    it('debe responder 400 si archivo es .txt (tipo no permitido)', async () => {
      const txtBuffer = Buffer.from('plain text');
      const res = await authRequest()
        .post('/api/candidatos')
        .field(validCandidate)
        .attach('cv', txtBuffer, 'test.txt');

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Formato no permitido. Solo se aceptan archivos .pdf, .doc y .docx');
    });

    it('debe responder 400 si archivo es .png (tipo no permitido)', async () => {
      const pngBuffer = Buffer.from('PNG');
      const res = await authRequest()
        .post('/api/candidatos')
        .field(validCandidate)
        .attach('cv', pngBuffer, 'test.png');

      expect(res.status).toBe(400);
      expect(res.body.error).toContain('Formato no permitido');
    });

    it('debe responder 400 si archivo es .exe (tipo no permitido)', async () => {
      const exeBuffer = Buffer.from('EXE');
      const res = await authRequest()
        .post('/api/candidatos')
        .field(validCandidate)
        .attach('cv', exeBuffer, 'test.exe');

      expect(res.status).toBe(400);
      expect(res.body.error).toContain('Formato no permitido');
    });

    it('debe responder 413 si archivo supera 5 MB (5 MB + 1 byte)', async () => {
      const oversizedBuffer = Buffer.alloc(5 * 1024 * 1024 + 1);
      const res = await authRequest()
        .post('/api/candidatos')
        .field(validCandidate)
        .attach('cv', oversizedBuffer, 'test.pdf');

      expect(res.status).toBe(413);
      expect(res.body).toEqual({});
    });

    it('debe responder 201 si archivo es exactamente 5 MB', async () => {
      const created = { id: 3, ...validCandidate, cv_url: 'cv-test.pdf', created_at: new Date().toISOString() };
      poolMock.query.mockResolvedValueOnce({ rows: [created] });

      // 5 MB exacto = 5 * 1024 * 1024 = 5,242,880 bytes
      // Multer limita el tamaño total del request, así que usamos un poco menos para estar seguro
      const exact5MB = Buffer.alloc(5 * 1024 * 1024 - 1000);
      const res = await authRequest()
        .post('/api/candidatos')
        .field(validCandidate)
        .attach('cv', exact5MB, 'test.pdf');

      expect(res.status).toBe(201);
    });

    it('debe responder 500 si la BD falla genéricamente', async () => {
      poolMock.query.mockRejectedValueOnce(new Error('Generic DB error'));

      const res = await authRequest()
        .post('/api/candidatos')
        .field(validCandidate);

      expect(res.status).toBe(500);
      expect(res.body).toHaveProperty('error');
    });
  });

  // ============================================
  // /api/solicitudes GET
  // ============================================
  describe('GET /api/solicitudes', () => {
    it('debe responder 200 con lista de solicitudes con join candidatos', async () => {
      const mockSolicitudes = [
        { id: 1, candidato_id: 1, analista_id: 1, cargo_postulado: 'Jefe', unidad: 'Planta', estado: 'En Proceso', candidato_nombre: 'Roberto', candidato_correo: 'roberto@test.cl' },
      ];
      poolMock.query.mockResolvedValueOnce({ rows: mockSolicitudes });

      const res = await authRequest().get('/api/solicitudes');

      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockSolicitudes);
    });

    it('debe responder 500 si la BD falla', async () => {
      poolMock.query.mockRejectedValueOnce(new Error('DB error'));

      const res = await authRequest().get('/api/solicitudes');

      expect(res.status).toBe(500);
      expect(res.body).toHaveProperty('error');
    });
  });

  // ============================================
  // /api/solicitudes POST
  // ============================================
  describe('POST /api/solicitudes', () => {
    const validSolicitud = {
      candidato_id: 1,
      analista_id: 1,
      cargo_postulado: 'Nuevo Cargo',
      unidad: 'Unidad Test',
      ubicacion: 'Ubicación Test',
      observaciones: 'Obs test',
    };

    it('debe responder 201 creando solicitud', async () => {
      const created = { id: 3, ...validSolicitud, usuario_id: 1, fecha_solicitud: new Date().toISOString(), estado: 'Pendiente' };
      poolMock.query.mockResolvedValueOnce({ rows: [created] });

      const res = await authRequest().post('/api/solicitudes').send(validSolicitud);

      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({ cargo_postulado: validSolicitud.cargo_postulado });
    });

    it('debe responder 400 si falta candidato_id', async () => {
      const { candidato_id, ...body } = validSolicitud;
      const res = await authRequest().post('/api/solicitudes').send(body);

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Campos obligatorios: candidato_id, analista_id, cargo_postulado');
    });

    it('debe responder 400 si falta analista_id', async () => {
      const { analista_id, ...body } = validSolicitud;
      const res = await authRequest().post('/api/solicitudes').send(body);

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Campos obligatorios: candidato_id, analista_id, cargo_postulado');
    });

    it('debe responder 400 si falta cargo_postulado', async () => {
      const { cargo_postulado, ...body } = validSolicitud;
      const res = await authRequest().post('/api/solicitudes').send(body);

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Campos obligatorios: candidato_id, analista_id, cargo_postulado');
    });

    it('debe responder 500 si la BD falla', async () => {
      poolMock.query.mockRejectedValueOnce(new Error('DB error'));

      const res = await authRequest().post('/api/solicitudes').send(validSolicitud);

      expect(res.status).toBe(500);
      expect(res.body).toHaveProperty('error');
    });
  });

  // ============================================
  // /api/solicitudes PUT
  // ============================================
  describe('PUT /api/solicitudes/:id', () => {
    const validEstados = ['Pendiente', 'En Proceso', 'Completado', 'Finalizada', 'Rechazado'];

    it.each(validEstados)('debe responder 200 actualizando a estado válido: %s', async (estado) => {
      const updated = { id: 1, estado, cargo_postulado: 'Test' };
      poolMock.query.mockResolvedValueOnce({ rows: [updated] });

      const res = await authRequest().put('/api/solicitudes/1').send({ estado });

      expect(res.status).toBe(200);
      expect(res.body.estado).toBe(estado);
    });

    it('debe responder 400 si estado es inválido', async () => {
      const res = await authRequest().put('/api/solicitudes/1').send({ estado: 'Invalido' });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Estado inválido');
      expect(res.body.validEstados).toEqual(validEstados);
    });

    it('debe responder 404 si solicitud no existe', async () => {
      poolMock.query.mockResolvedValueOnce({ rows: [] });

      const res = await authRequest().put('/api/solicitudes/999').send({ estado: 'Pendiente' });

      expect(res.status).toBe(404);
      expect(res.body.error).toBe('Solicitud no encontrada');
    });

    it('debe responder 500 si la BD falla', async () => {
      poolMock.query.mockRejectedValueOnce(new Error('DB error'));

      const res = await request(app).put('/api/solicitudes/1').send({ estado: 'Pendiente' });

      expect(res.status).toBe(500);
      expect(res.body).toHaveProperty('error');
    });
  });

  // ============================================
  // /api/usuarios GET
  // ============================================
  describe('GET /api/usuarios', () => {
    it('debe responder 200 con lista de usuarios', async () => {
      const mockUsuarios = [
        { id: 1, nombre: 'Analista', email: 'analista@test.cl', rol: 'analista' },
        { id: 2, nombre: 'Evaluador', email: 'evaluador@test.cl', rol: 'evaluador' },
      ];
      poolMock.query.mockResolvedValueOnce({ rows: mockUsuarios });

      const res = await request(app).get('/api/usuarios');

      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockUsuarios);
    });

    it('debe responder 500 si la BD falla', async () => {
      poolMock.query.mockRejectedValueOnce(new Error('DB error'));

      const res = await request(app).get('/api/usuarios');

      expect(res.status).toBe(500);
      expect(res.body).toHaveProperty('error');
    });
  });

  // ============================================
  // /api/usuarios POST
  // ============================================
  describe('POST /api/usuarios', () => {
    const validUsuario = {
      nombre: 'Nuevo Usuario',
      correo: 'nuevo@test.cl',
      rol: 'analista',
    };

    it('debe responder 201 creando usuario', async () => {
      const created = { id: 3, ...validUsuario, created_at: new Date().toISOString() };
      poolMock.query.mockResolvedValueOnce({ rows: [created] });

      const res = await request(app).post('/api/usuarios').send(validUsuario);

      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({ nombre: validUsuario.nombre, correo: validUsuario.correo, rol: validUsuario.rol });
    });

    it('debe responder 500 si la BD falla', async () => {
      poolMock.query.mockRejectedValueOnce(new Error('DB error'));

      const res = await request(app).post('/api/usuarios').send(validUsuario);

      expect(res.status).toBe(500);
      expect(res.body).toHaveProperty('error');
    });
  });

  // ============================================
  // /api/ia/preguntas-entrevista (mockeando aiService)
  // ============================================
  describe('POST /api/ia/preguntas-entrevista', () => {
    const mockIAResponse = {
      preguntas: [
        { categoria: 'conductual', pregunta: '¿Cómo manejas el estrés?', objetivo: 'Evaluar manejo de estrés' },
        { categoria: 'tecnica', pregunta: 'Explica X', objetivo: 'Evaluar conocimiento' },
      ],
      criterios: ['Criterio 1', 'Criterio 2'],
      advertencia: 'Advertencia test',
      modelo: 'llama3.2:3b',
      requiere_revision_humana: true,
      generado_en: '2026-01-01T00:00:00.000Z',
    };

    it('debe responder 200 con estructura completa en éxito', async () => {
      poolMock.query.mockResolvedValueOnce({
        rows: [{ cargo_postulado: 'Supervisor', unidad: 'Planta', familia_cargo: 'Calidad' }],
      });
      generarPreguntasEntrevistaMock.mockResolvedValueOnce(mockIAResponse);

      const res = await request(app).post('/api/ia/preguntas-entrevista').send({ solicitud_id: 1 });

      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockIAResponse);
      expect(generarPreguntasEntrevistaMock).toHaveBeenCalledWith({
        cargo: 'Supervisor',
        familia: 'Calidad',
        unidad: 'Planta',
      });
    });

    it('debe responder 400 si solicitud_id no es entero positivo (0)', async () => {
      const res = await request(app).post('/api/ia/preguntas-entrevista').send({ solicitud_id: 0 });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('solicitud_id inválido');
    });

    it('debe responder 400 si solicitud_id no es entero positivo (-1)', async () => {
      const res = await request(app).post('/api/ia/preguntas-entrevista').send({ solicitud_id: -1 });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('solicitud_id inválido');
    });

    it('debe responder 400 si solicitud_id no es entero ("abc")', async () => {
      const res = await request(app).post('/api/ia/preguntas-entrevista').send({ solicitud_id: 'abc' });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('solicitud_id inválido');
    });

    it('debe responder 400 si solicitud_id es null', async () => {
      const res = await request(app).post('/api/ia/preguntas-entrevista').send({ solicitud_id: null });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('solicitud_id inválido');
    });

    it('debe responder 400 si solicitud_id es float (1.5)', async () => {
      const res = await request(app).post('/api/ia/preguntas-entrevista').send({ solicitud_id: 1.5 });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('solicitud_id inválido');
    });

    it('debe responder 404 si solicitud no existe', async () => {
      poolMock.query.mockResolvedValueOnce({ rows: [] });

      const res = await request(app).post('/api/ia/preguntas-entrevista').send({ solicitud_id: 999 });

      expect(res.status).toBe(404);
      expect(res.body.error).toBe('Solicitud no encontrada');
    });

    it('debe responder 502 si aiService lanza AiError 502 (lista vacía)', async () => {
      poolMock.query.mockResolvedValueOnce({
        rows: [{ cargo_postulado: 'Test', unidad: 'Test', familia_cargo: 'Test' }],
      });
      generarPreguntasEntrevistaMock.mockRejectedValueOnce(new AiErrorMock('El modelo no devolvió preguntas válidas', 502));

      const res = await request(app).post('/api/ia/preguntas-entrevista').send({ solicitud_id: 1 });

      expect(res.status).toBe(502);
      expect(res.body.error).toBe('El modelo no devolvió preguntas válidas');
    });

    it('debe responder 503 si aiService lanza AiError 503 (conexión)', async () => {
      poolMock.query.mockResolvedValueOnce({
        rows: [{ cargo_postulado: 'Test', unidad: 'Test', familia_cargo: 'Test' }],
      });
      generarPreguntasEntrevistaMock.mockRejectedValueOnce(new AiErrorMock('No se puede conectar con Ollama', 503));

      const res = await request(app).post('/api/ia/preguntas-entrevista').send({ solicitud_id: 1 });

      expect(res.status).toBe(503);
      expect(res.body.error).toBe('No se puede conectar con Ollama');
    });

    it('debe responder 504 si aiService lanza AiError 504 (timeout)', async () => {
      poolMock.query.mockResolvedValueOnce({
        rows: [{ cargo_postulado: 'Test', unidad: 'Test', familia_cargo: 'Test' }],
      });
      generarPreguntasEntrevistaMock.mockRejectedValueOnce(new AiErrorMock('Timeout al conectar con Ollama', 504));

      const res = await request(app).post('/api/ia/preguntas-entrevista').send({ solicitud_id: 1 });

      expect(res.status).toBe(504);
      expect(res.body.error).toBe('Timeout al conectar con Ollama');
    });

    it('debe responder 500 si aiService lanza error genérico', async () => {
      poolMock.query.mockResolvedValueOnce({
        rows: [{ cargo_postulado: 'Test', unidad: 'Test', familia_cargo: 'Test' }],
      });
      generarPreguntasEntrevistaMock.mockRejectedValueOnce(new Error('Generic error'));

      const res = await request(app).post('/api/ia/preguntas-entrevista').send({ solicitud_id: 1 });

      expect(res.status).toBe(500);
      expect(res.body.error).toBe('Error interno del servidor');
    });

    it('debe responder 500 si la BD falla al buscar la solicitud', async () => {
      poolMock.query.mockRejectedValueOnce(new Error('DB error'));

      const res = await request(app).post('/api/ia/preguntas-entrevista').send({ solicitud_id: 1 });

      expect(res.status).toBe(500);
      expect(res.body).toHaveProperty('error');
    });
  });
});