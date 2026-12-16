import { describe, it, expect, vi, beforeEach, afterEach, beforeAll } from 'vitest';

// ============================================
// Create fresh mocks for each test
// ============================================

function createGeminiMocks() {
  const generateContentMock = vi.fn();
  const GoogleGenAIMock = vi.fn().mockImplementation(() => ({
    models: {
      generateContent: generateContentMock,
    },
  }));
  return { generateContentMock, GoogleGenAIMock };
}

// Import the base module (Ollama mode - no special env needed)
let aiServiceModule;
beforeAll(async () => {
  // Ensure default env for base tests
  process.env.AI_PROVIDER = 'ollama';
  delete process.env.GEMINI_API_KEY;
  vi.resetModules();
  aiServiceModule = await import('./aiService.js');
});

// ============================================
// Ollama Provider Tests (default AI_PROVIDER=ollama)
// ============================================

describe('aiService - generarPreguntasEntrevista (Ollama)', () => {
  let originalFetch;
  let fetchMock;

  beforeEach(() => {
    originalFetch = global.fetch;
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    global.fetch = originalFetch;
    vi.clearAllMocks();
  });

  const mockOllamaResponse = (preguntas) => ({
    ok: true,
    json: async () => ({
      message: {
        content: JSON.stringify({ preguntas })
      }
    })
  });

  const mockOllamaError = (status, statusText = '') => ({
    ok: false,
    status,
    statusText,
    json: async () => ({})
  });

  it('debe devolver preguntas válidas con criterios, advertencia, modelo y requiere_revision_humana true', async () => {
    const preguntasMock = [
      { categoria: 'conductual', pregunta: '¿Cómo manejas el estrés?', objetivo: 'Evaluar manejo de estrés' },
      { categoria: 'situacional', pregunta: '¿Qué harías ante un conflicto?', objetivo: 'Evaluar resolución de conflictos' },
      { categoria: 'tecnica', pregunta: 'Explica el proceso X', objetivo: 'Evaluar conocimiento técnico' }
    ];

    fetchMock.mockResolvedValue(mockOllamaResponse(preguntasMock));

    const { generarPreguntasEntrevista, CRITERIOS, ADVERTENCIA } = aiServiceModule;
    const resultado = await generarPreguntasEntrevista({
      cargo: 'Supervisor',
      familia: 'Operaciones',
      unidad: 'Planta',
      cantidad: 3
    });

    expect(resultado).toHaveProperty('preguntas');
    expect(resultado.preguntas).toHaveLength(3);
    expect(resultado.preguntas[0]).toHaveProperty('categoria');
    expect(resultado.preguntas[0]).toHaveProperty('pregunta');
    expect(resultado.preguntas[0]).toHaveProperty('objetivo');
    expect(resultado.criterios).toEqual(CRITERIOS);
    expect(resultado.advertencia).toBe(ADVERTENCIA);
    expect(resultado.modelo).toBe('llama3.2:3b');
    expect(resultado.requiere_revision_humana).toBe(true);
    expect(resultado.generado_en).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
  });

  it('debe descartar elementos malformados y normalizar categoria y objetivo', async () => {
    const preguntasMock = [
      { categoria: 'conductual', pregunta: 'Pregunta válida 1', objetivo: 'Objetivo 1' },
      { categoria: 'INVALIDA', pregunta: 'Pregunta válida 2', objetivo: 'Objetivo 2' },
      { pregunta: 'Sin categoria', objetivo: 'Objetivo 3' },
      { categoria: 'tecnica', objetivo: 'Sin pregunta' },
      { categoria: 'situacional', pregunta: '', objetivo: 'Pregunta vacía' },
      { categoria: 'tecnica', pregunta: '  Pregunta con espacios  ', objetivo: '  Objetivo con espacios  ' },
      null,
      undefined,
      { categoria: 'conductual', pregunta: 'Última válida', objetivo: '' },
      // Caso: objetivo no es string (cobertura línea 62)
      { categoria: 'conductual', pregunta: 'Objetivo no string', objetivo: 123 },
      { categoria: 'conductual', pregunta: 'Objetivo undefined', objetivo: undefined },
      { categoria: 'conductual', pregunta: 'Objetivo null', objetivo: null }
    ];

    fetchMock.mockResolvedValue(mockOllamaResponse(preguntasMock));

    const { generarPreguntasEntrevista } = aiServiceModule;
    const resultado = await generarPreguntasEntrevista({
      cargo: 'Test',
      familia: 'Test',
      unidad: 'Test'
    });

    // 8 preguntas válidas deben quedar (las que tienen pregunta no vacía)
    expect(resultado.preguntas).toHaveLength(8);
    expect(resultado.preguntas[0].categoria).toBe('conductual');
    expect(resultado.preguntas[0].pregunta).toBe('Pregunta válida 1');
    expect(resultado.preguntas[0].objetivo).toBe('Objetivo 1');

    expect(resultado.preguntas[1].categoria).toBe('general'); // INVALIDA normalizada
    expect(resultado.preguntas[1].pregunta).toBe('Pregunta válida 2');
    expect(resultado.preguntas[1].objetivo).toBe('Objetivo 2');

    expect(resultado.preguntas[2].categoria).toBe('general'); // sin categoria normalizada
    expect(resultado.preguntas[2].pregunta).toBe('Sin categoria');
    expect(resultado.preguntas[2].objetivo).toBe('Objetivo 3');

    expect(resultado.preguntas[3].categoria).toBe('tecnica');
    expect(resultado.preguntas[3].pregunta).toBe('Pregunta con espacios');
    expect(resultado.preguntas[3].objetivo).toBe('Objetivo con espacios');

    expect(resultado.preguntas[4].categoria).toBe('conductual');
    expect(resultado.preguntas[4].pregunta).toBe('Última válida');
    expect(resultado.preguntas[4].objetivo).toBe('');

    // Objetivos no-string deben convertirse a string vacío
    expect(resultado.preguntas[5].objetivo).toBe('');
    expect(resultado.preguntas[6].objetivo).toBe('');
    expect(resultado.preguntas[7].objetivo).toBe('');
  });

  it('debe lanzar 502 si la lista de preguntas válidas queda vacía', async () => {
    const preguntasMock = [
      { categoria: 'conductual', pregunta: '', objetivo: 'Objetivo' },
      null,
      { pregunta: '   ', objetivo: 'Objetivo' }
    ];

    fetchMock.mockResolvedValue(mockOllamaResponse(preguntasMock));

    const { generarPreguntasEntrevista, AiError } = aiServiceModule;

    await expect(generarPreguntasEntrevista({ cargo: 'Test', familia: 'Test', unidad: 'Test' }))
      .rejects.toThrow(AiError);

    try {
      await generarPreguntasEntrevista({ cargo: 'Test', familia: 'Test', unidad: 'Test' });
    } catch (err) {
      expect(err).toBeInstanceOf(AiError);
      expect(err.status).toBe(502);
      expect(err.message).toBe('El modelo no devolvió preguntas válidas');
    }
  });

  it('debe lanzar 502 si el contenido no es JSON válido', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({
        message: { content: 'no es json válido' }
      })
    });

    const { generarPreguntasEntrevista, AiError } = aiServiceModule;

    try {
      await generarPreguntasEntrevista({ cargo: 'Test', familia: 'Test', unidad: 'Test' });
    } catch (err) {
      expect(err).toBeInstanceOf(AiError);
      expect(err.status).toBe(502);
      expect(err.message).toBe('Respuesta del modelo no es JSON válido');
    }
  });

  it('debe lanzar 502 si el JSON no contiene lista de preguntas', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({
        message: { content: JSON.stringify({ preguntas: 'no es array' }) }
      })
    });

    const { generarPreguntasEntrevista, AiError } = aiServiceModule;

    try {
      await generarPreguntasEntrevista({ cargo: 'Test', familia: 'Test', unidad: 'Test' });
    } catch (err) {
      expect(err).toBeInstanceOf(AiError);
      expect(err.status).toBe(502);
      expect(err.message).toBe('Respuesta del modelo no contiene lista de preguntas');
    }
  });

  it('debe lanzar 500 para errores no capturados (catch-all)', async () => {
    // Simular un error genérico que no sea AiError, TimeoutError, AbortError, ni TypeError de fetch
    const genericError = new Error('Error genérico');
    genericError.name = 'GenericError';
    fetchMock.mockRejectedValue(genericError);

    const { generarPreguntasEntrevista, AiError } = aiServiceModule;

    try {
      await generarPreguntasEntrevista({ cargo: 'Test', familia: 'Test', unidad: 'Test' });
    } catch (err) {
      expect(err).toBeInstanceOf(AiError);
      expect(err.status).toBe(500);
      expect(err.message).toBe('Error interno del servicio de IA');
    }
  });

  it('debe lanzar 502 si Ollama responde HTTP no OK', async () => {
    fetchMock.mockResolvedValue(mockOllamaError(500, 'Internal Server Error'));

    const { generarPreguntasEntrevista, AiError } = aiServiceModule;

    try {
      await generarPreguntasEntrevista({ cargo: 'Test', familia: 'Test', unidad: 'Test' });
    } catch (err) {
      expect(err).toBeInstanceOf(AiError);
      expect(err.status).toBe(502);
      expect(err.message).toBe('Ollama respondió con HTTP 500');
    }
  });

  it('debe lanzar 503 si fetch rechaza por error de conexión', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));

    const { generarPreguntasEntrevista, AiError } = aiServiceModule;

    try {
      await generarPreguntasEntrevista({ cargo: 'Test', familia: 'Test', unidad: 'Test' });
    } catch (err) {
      expect(err).toBeInstanceOf(AiError);
      expect(err.status).toBe(503);
      expect(err.message).toBe('No se puede conectar con ollama');
    }
  });

  it('debe lanzar 504 si el error es TimeoutError', async () => {
    const timeoutError = new Error('Timeout');
    timeoutError.name = 'TimeoutError';
    fetchMock.mockRejectedValue(timeoutError);

    const { generarPreguntasEntrevista, AiError } = aiServiceModule;

    try {
      await generarPreguntasEntrevista({ cargo: 'Test', familia: 'Test', unidad: 'Test' });
    } catch (err) {
      expect(err).toBeInstanceOf(AiError);
      expect(err.status).toBe(504);
      expect(err.message).toBe('Timeout al conectar con ollama');
    }
  });

  it('debe lanzar 504 si el error es AbortError (timeout)', async () => {
    const abortError = new Error('Aborted');
    abortError.name = 'AbortError';
    fetchMock.mockRejectedValue(abortError);

    const { generarPreguntasEntrevista, AiError } = aiServiceModule;

    try {
      await generarPreguntasEntrevista({ cargo: 'Test', familia: 'Test', unidad: 'Test' });
    } catch (err) {
      expect(err).toBeInstanceOf(AiError);
      expect(err.status).toBe(504);
      expect(err.message).toBe('Timeout al conectar con ollama');
    }
  });

  it('PRIVACIDAD: body enviado a fetch solo contiene cargo, familia y unidad (sin datos personales)', async () => {
    const preguntasMock = [
      { categoria: 'conductual', pregunta: 'Pregunta 1', objetivo: 'Objetivo 1' }
    ];

    fetchMock.mockResolvedValue(mockOllamaResponse(preguntasMock));

    const { generarPreguntasEntrevista } = aiServiceModule;

    await generarPreguntasEntrevista({
      cargo: 'Supervisor de Calidad',
      familia: 'Calidad',
      unidad: 'Planta Central',
      cantidad: 5
    });

    // Verificar que fetch fue llamado
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('http://localhost:11434/api/chat');

    const body = JSON.parse(options.body);

    // Verificar estructura del body
    expect(body).toHaveProperty('model', 'llama3.2:3b');
    expect(body).toHaveProperty('stream', false);
    expect(body).toHaveProperty('format', 'json');
    expect(body).toHaveProperty('keep_alive', '10m');
    expect(body.options).toEqual({ temperature: 0.4 });

    // Verificar mensajes: system + user
    expect(body.messages).toHaveLength(2);
    expect(body.messages[0].role).toBe('system');
    expect(body.messages[1].role).toBe('user');

    // Verificar que el prompt de usuario SOLO contiene cargo, familia, unidad y cantidad
    const userContent = body.messages[1].content;

    // Debe contener los datos permitidos
    expect(userContent).toContain('Cargo: Supervisor de Calidad');
    expect(userContent).toContain('Familia de cargo: Calidad');
    expect(userContent).toContain('Unidad: Planta Central');
    expect(userContent).toContain('Cantidad de preguntas: 5');

    // NO debe contener datos personales
    expect(userContent).not.toContain('nombre');
    expect(userContent).not.toContain('rut');
    expect(userContent).not.toContain('email');
    expect(userContent).not.toContain('cv');
    expect(userContent).not.toContain('observaciones');
    expect(userContent).not.toContain('candidato');
    expect(userContent).not.toContain('personal');
  });

  it('debe respetar el tope máximo de cantidad (12)', async () => {
    const preguntasMock = Array(15).fill(null).map((_, i) => ({
      categoria: 'conductual',
      pregunta: `Pregunta ${i + 1}`,
      objetivo: `Objetivo ${i + 1}`
    }));

    fetchMock.mockResolvedValue(mockOllamaResponse(preguntasMock));

    const { generarPreguntasEntrevista } = aiServiceModule;

    // Pedir 20, debe limitar a 12
    await generarPreguntasEntrevista({
      cargo: 'Test',
      familia: 'Test',
      unidad: 'Test',
      cantidad: 20
    });

    const [, options] = fetchMock.mock.calls[0];
    const body = JSON.parse(options.body);
    const userContent = body.messages[1].content;

    expect(userContent).toContain('Cantidad de preguntas: 12');
  });

  it('debe recortar strings a 100 caracteres', async () => {
    const preguntasMock = [{ categoria: 'conductual', pregunta: 'Pregunta', objetivo: 'Objetivo' }];
    fetchMock.mockResolvedValue(mockOllamaResponse(preguntasMock));

    const { generarPreguntasEntrevista } = aiServiceModule;

    const largo = 'a'.repeat(150);
    await generarPreguntasEntrevista({
      cargo: largo,
      familia: largo,
      unidad: largo
    });

    const [, options] = fetchMock.mock.calls[0];
    const body = JSON.parse(options.body);
    const userContent = body.messages[1].content;

    // Cada campo debe estar recortado a 100
    const cargoMatch = userContent.match(/Cargo: (.+)/);
    const familiaMatch = userContent.match(/Familia de cargo: (.+)/);
    const unidadMatch = userContent.match(/Unidad: (.+)/);

    expect(cargoMatch[1].length).toBeLessThanOrEqual(100);
    expect(familiaMatch[1].length).toBeLessThanOrEqual(100);
    expect(unidadMatch[1].length).toBeLessThanOrEqual(100);
  });

  it('debe manejar cargo, familia, unidad no-strings (null/undefined/number)', async () => {
    const preguntasMock = [{ categoria: 'conductual', pregunta: 'Pregunta', objetivo: 'Objetivo' }];
    fetchMock.mockResolvedValue(mockOllamaResponse(preguntasMock));

    const { generarPreguntasEntrevista } = aiServiceModule;

    await generarPreguntasEntrevista({
      cargo: null,
      familia: undefined,
      unidad: 123
    });

    const [, options] = fetchMock.mock.calls[0];
    const body = JSON.parse(options.body);
    const userContent = body.messages[1].content;

    expect(userContent).toContain('Cargo: ');
    expect(userContent).toContain('Familia de cargo: ');
    expect(userContent).toContain('Unidad: 123');
  });

  it('debe lanzar 502 si content es null/undefined en la respuesta de Ollama', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({
        message: { content: null }
      })
    });

    const { generarPreguntasEntrevista, AiError } = aiServiceModule;

    try {
      await generarPreguntasEntrevista({ cargo: 'Test', familia: 'Test', unidad: 'Test' });
    } catch (err) {
      expect(err).toBeInstanceOf(AiError);
      expect(err.status).toBe(502);
      expect(err.message).toBe('Respuesta del modelo no es JSON válido');
    }
  });

  it('debe usar valores por defecto si no se pasan variables de entorno', async () => {
    const preguntasMock = [{ categoria: 'conductual', pregunta: 'Pregunta', objetivo: 'Objetivo' }];
    fetchMock.mockResolvedValue(mockOllamaResponse(preguntasMock));

    // Limpiar variables de entorno temporalmente
    const originalEnv = { ...process.env };
    delete process.env.OLLAMA_URL;
    delete process.env.OLLAMA_MODEL;
    delete process.env.AI_TIMEOUT_MS;

    vi.resetModules();
    const { generarPreguntasEntrevista } = await import('./aiService.js');

    await generarPreguntasEntrevista({ cargo: 'Test', familia: 'Test', unidad: 'Test' });

    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('http://localhost:11434/api/chat');

    const body = JSON.parse(options.body);
    expect(body.model).toBe('llama3.2:3b');

    // Restaurar
    process.env = originalEnv;
  });
});

describe('aiService - analizarCVPotencial (Ollama)', () => {
  let originalFetch;
  let fetchMock;

  beforeEach(() => {
    originalFetch = global.fetch;
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    global.fetch = originalFetch;
    vi.clearAllMocks();
  });

  const mockOllamaResponse = (content) => ({
    ok: true,
    json: async () => ({
      message: {
        content: JSON.stringify(content)
      }
    })
  });

  const mockOllamaError = (status, statusText = '') => ({
    ok: false,
    status,
    statusText,
    json: async () => ({})
  });

  it('debe devolver análisis completo con puntaje, fortalezas, áreas mejora, resumen y recomendación', async () => {
    const analisisMock = {
      puntaje_potencial: 85,
      fortalezas: ['Experiencia en acuicultura', 'Liderazgo de equipos', 'Certificaciones relevantes'],
      areas_mejora: ['Inglés técnico', 'Gestión de proyectos ágiles'],
      resumen_ejecutivo: 'Candidato con sólida experiencia en el sector acuícola y habilidades de liderazgo demostradas.',
      recomendacion: 'Alto potencial'
    };

    fetchMock.mockResolvedValue(mockOllamaResponse(analisisMock));

    const { analizarCVPotencial } = aiServiceModule;

    const resultado = await analizarCVPotencial({
      cvText: 'Experiencia en acuicultura por 10 años...',
      cargo: 'Jefe de Centro de Cultivo',
      familiaCargo: 'Operaciones',
      unidad: 'CECO Centro de Cultivo Norte',
      nombreCandidato: 'Juan Pérez'
    });

    expect(resultado).toHaveProperty('puntaje_potencial', 85);
    expect(resultado).toHaveProperty('fortalezas');
    expect(resultado.fortalezas).toHaveLength(3);
    expect(resultado).toHaveProperty('areas_mejora');
    expect(resultado.areas_mejora).toHaveLength(2);
    expect(resultado).toHaveProperty('resumen_ejecutivo');
    expect(resultado).toHaveProperty('recomendacion', 'Alto potencial');
    expect(resultado).toHaveProperty('modelo', 'llama3.2:3b');
    expect(resultado.generado_en).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
  });

  it('debe limitar puntaje entre 1 y 100', async () => {
    const analisisMock = {
      puntaje_potencial: 150, // Fuera de rango
      fortalezas: ['Fortaleza 1'],
      areas_mejora: ['Mejora 1'],
      resumen_ejecutivo: 'Resumen',
      recomendacion: 'Alto potencial'
    };

    fetchMock.mockResolvedValue(mockOllamaResponse(analisisMock));

    const { analizarCVPotencial } = aiServiceModule;

    const resultado = await analizarCVPotencial({
      cvText: 'CV de prueba',
      cargo: 'Cargo Test',
      familiaCargo: 'Familia Test',
      unidad: 'Unidad Test',
      nombreCandidato: 'Test'
    });

    expect(resultado.puntaje_potencial).toBe(100); // Debe limitar a 100
  });

  it('debe validar recomendación y usar valor por defecto si es inválida', async () => {
    const analisisMock = {
      puntaje_potencial: 50,
      fortalezas: ['Fortaleza 1'],
      areas_mejora: ['Mejora 1'],
      resumen_ejecutivo: 'Resumen',
      recomendacion: 'Recomendación inválida'
    };

    fetchMock.mockResolvedValue(mockOllamaResponse(analisisMock));

    const { analizarCVPotencial } = aiServiceModule;

    const resultado = await analizarCVPotencial({
      cvText: 'CV de prueba',
      cargo: 'Cargo Test',
      familiaCargo: 'Familia Test',
      unidad: 'Unidad Test',
      nombreCandidato: 'Test'
    });

    expect(resultado.recomendacion).toBe('Requiere evaluación adicional');
  });

  it('debe recortar fortalezas y áreas de mejora a máximo 3', async () => {
    const analisisMock = {
      puntaje_potencial: 70,
      fortalezas: ['F1', 'F2', 'F3', 'F4', 'F5'],
      areas_mejora: ['M1', 'M2', 'M3', 'M4'],
      resumen_ejecutivo: 'Resumen',
      recomendacion: 'Potencial medio'
    };

    fetchMock.mockResolvedValue(mockOllamaResponse(analisisMock));

    const { analizarCVPotencial } = aiServiceModule;

    const resultado = await analizarCVPotencial({
      cvText: 'CV de prueba',
      cargo: 'Cargo Test',
      familiaCargo: 'Familia Test',
      unidad: 'Unidad Test',
      nombreCandidato: 'Test'
    });

    expect(resultado.fortalezas).toHaveLength(3);
    expect(resultado.areas_mejora).toHaveLength(3);
  });

  it('debe lanzar 502 si el contenido no es JSON válido', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({
        message: { content: 'no es json válido' }
      })
    });

    const { analizarCVPotencial, AiError } = aiServiceModule;

    try {
      await analizarCVPotencial({
        cvText: 'CV de prueba',
        cargo: 'Cargo Test',
        familiaCargo: 'Familia Test',
        unidad: 'Unidad Test',
        nombreCandidato: 'Test'
      });
    } catch (err) {
      expect(err).toBeInstanceOf(AiError);
      expect(err.status).toBe(502);
      expect(err.message).toBe('Respuesta del modelo no es JSON válido');
    }
  });

  it('debe lanzar 502 si faltan campos requeridos en la respuesta', async () => {
    const analisisMock = {
      puntaje_potencial: 85,
      fortalezas: ['Fortaleza 1'],
      // Falta areas_mejora, resumen_ejecutivo, recomendacion
    };

    fetchMock.mockResolvedValue(mockOllamaResponse(analisisMock));

    const { analizarCVPotencial, AiError } = aiServiceModule;

    try {
      await analizarCVPotencial({
        cvText: 'CV de prueba',
        cargo: 'Cargo Test',
        familiaCargo: 'Familia Test',
        unidad: 'Unidad Test',
        nombreCandidato: 'Test'
      });
    } catch (err) {
      expect(err).toBeInstanceOf(AiError);
      expect(err.status).toBe(502);
      expect(err.message).toContain('Respuesta del modelo incompleta');
    }
  });

  it('debe lanzar 502 si Ollama responde HTTP no OK', async () => {
    fetchMock.mockResolvedValue(mockOllamaError(500, 'Internal Server Error'));

    const { analizarCVPotencial, AiError } = aiServiceModule;

    try {
      await analizarCVPotencial({
        cvText: 'CV de prueba',
        cargo: 'Cargo Test',
        familiaCargo: 'Familia Test',
        unidad: 'Unidad Test',
        nombreCandidato: 'Test'
      });
    } catch (err) {
      expect(err).toBeInstanceOf(AiError);
      expect(err.status).toBe(502);
      expect(err.message).toBe('Ollama respondió con HTTP 500');
    }
  });

  it('debe lanzar 503 si fetch rechaza por error de conexión', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));

    const { analizarCVPotencial, AiError } = aiServiceModule;

    try {
      await analizarCVPotencial({
        cvText: 'CV de prueba',
        cargo: 'Cargo Test',
        familiaCargo: 'Familia Test',
        unidad: 'Unidad Test',
        nombreCandidato: 'Test'
      });
    } catch (err) {
      expect(err).toBeInstanceOf(AiError);
      expect(err.status).toBe(503);
      expect(err.message).toBe('No se puede conectar con ollama');
    }
  });

  it('debe lanzar 504 si el error es TimeoutError', async () => {
    const timeoutError = new Error('Timeout');
    timeoutError.name = 'TimeoutError';
    fetchMock.mockRejectedValue(timeoutError);

    const { analizarCVPotencial, AiError } = aiServiceModule;

    try {
      await analizarCVPotencial({
        cvText: 'CV de prueba',
        cargo: 'Cargo Test',
        familiaCargo: 'Familia Test',
        unidad: 'Unidad Test',
        nombreCandidato: 'Test'
      });
    } catch (err) {
      expect(err).toBeInstanceOf(AiError);
      expect(err.status).toBe(504);
      expect(err.message).toBe('Timeout al conectar con ollama');
    }
  });

  it('debe recortar strings de entrada a longitudes máximas', async () => {
    const analisisMock = {
      puntaje_potencial: 70,
      fortalezas: ['F1'],
      areas_mejora: ['M1'],
      resumen_ejecutivo: 'Resumen',
      recomendacion: 'Potencial medio'
    };

    fetchMock.mockResolvedValue(mockOllamaResponse(analisisMock));

    const { analizarCVPotencial } = aiServiceModule;

    const largo = 'a'.repeat(3000);
    await analizarCVPotencial({
      cvText: largo,
      cargo: largo,
      familiaCargo: largo,
      unidad: largo,
      nombreCandidato: largo
    });

    const [, options] = fetchMock.mock.calls[0];
    const body = JSON.parse(options.body);
    const userContent = body.messages[1].content;

    // Verificar que los textos se recortan (cvText a 2000, otros a 100)
    expect(userContent.length).toBeLessThan(5000); // No debería ser extremadamente largo
  });

  it('debe manejar inputs no-strings (null/undefined/number)', async () => {
    const analisisMock = {
      puntaje_potencial: 70,
      fortalezas: ['F1'],
      areas_mejora: ['M1'],
      resumen_ejecutivo: 'Resumen',
      recomendacion: 'Potencial medio'
    };

    fetchMock.mockResolvedValue(mockOllamaResponse(analisisMock));

    const { analizarCVPotencial } = aiServiceModule;

    await analizarCVPotencial({
      cvText: null,
      cargo: null,
      familiaCargo: undefined,
      unidad: 123,
      nombreCandidato: null
    });

    const [, options] = fetchMock.mock.calls[0];
    const body = JSON.parse(options.body);
    const userContent = body.messages[1].content;

    expect(userContent).toContain('Candidato: ');
    expect(userContent).toContain('Cargo postulado: ');
    expect(userContent).toContain('Familia de cargo: ');
    expect(userContent).toContain('Unidad: 123');
  });

  it('debe usar valores por defecto si no se pasan variables de entorno', async () => {
    const analisisMock = {
      puntaje_potencial: 70,
      fortalezas: ['F1'],
      areas_mejora: ['M1'],
      resumen_ejecutivo: 'Resumen',
      recomendacion: 'Potencial medio'
    };

    fetchMock.mockResolvedValue(mockOllamaResponse(analisisMock));

    const originalEnv = { ...process.env };
    delete process.env.OLLAMA_URL;
    delete process.env.OLLAMA_MODEL;
    delete process.env.AI_TIMEOUT_MS;

    vi.resetModules();
    const { analizarCVPotencial } = await import('./aiService.js');

    await analizarCVPotencial({
      cvText: 'CV de prueba',
      cargo: 'Cargo Test',
      familiaCargo: 'Familia Test',
      unidad: 'Unidad Test',
      nombreCandidato: 'Test'
    });

    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('http://localhost:11434/api/chat');

    const body = JSON.parse(options.body);
    expect(body.model).toBe('llama3.2:3b');

    process.env = originalEnv;
  });
});

// ============================================
// Helper function to setup Gemini module fresh for each test
// Uses vi.spyOn to mock getGeminiClient (exported for testing)
// ============================================
async function getGeminiModule(overrides = {}) {
  // Create fresh mocks for this test
  const { generateContentMock, GoogleGenAIMock } = createGeminiMocks();

  // Apply environment overrides
  process.env.AI_PROVIDER = 'gemini';
  process.env.GEMINI_API_KEY = 'test-gemini-key';
  process.env.GEMINI_MODEL = 'gemini-test-model';
  process.env.AI_TIMEOUT_MS = '5000';

  Object.assign(process.env, overrides);

  // Reset modules and import fresh
  vi.resetModules();
  const mod = await import('./aiService.js');

  // Use the test injection API
  const mockClient = {
    models: {
      generateContent: generateContentMock,
    },
  };
  mod.__setGeminiClientFactory(() => mockClient);

  return { ...mod, generateContentMock, GoogleGenAIMock };
}

const mockGeminiResponse = (content) => ({
  text: JSON.stringify(content),
});

// ============================================
// Gemini Provider Tests (AI_PROVIDER=gemini)
// ============================================
describe('aiService - Gemini Provider (AI_PROVIDER=gemini)', () => {
  let originalEnv;

  beforeEach(() => {
    originalEnv = { ...process.env };
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.clearAllMocks();
  });

  describe('generarPreguntasEntrevista with Gemini', () => {
    it('debe devolver preguntas válidas usando Gemini', async () => {
      const preguntasMock = [
        { categoria: 'conductual', pregunta: '¿Cómo manejas el estrés?', objetivo: 'Evaluar manejo de estrés' },
        { categoria: 'tecnica', pregunta: 'Explica el proceso X', objetivo: 'Evaluar conocimiento técnico' },
      ];

      const { generarPreguntasEntrevista, generateContentMock } = await getGeminiModule();
      generateContentMock.mockResolvedValue(mockGeminiResponse({ preguntas: preguntasMock }));

      const resultado = await generarPreguntasEntrevista({
        cargo: 'Supervisor',
        familia: 'Operaciones',
        unidad: 'Planta',
        cantidad: 2,
      });

      expect(resultado.preguntas).toHaveLength(2);
      expect(resultado.modelo).toBe('gemini-test-model');
      expect(resultado.requiere_revision_humana).toBe(true);
      expect(generateContentMock).toHaveBeenCalledTimes(1);
    });

    it('debe lanzar 500 si GEMINI_API_KEY no está configurada', async () => {
      const { generarPreguntasEntrevista, AiError } = await getGeminiModule({ GEMINI_API_KEY: '' });

      try {
        await generarPreguntasEntrevista({ cargo: 'Test', familia: 'Test', unidad: 'Test' });
      } catch (err) {
        expect(err).toBeInstanceOf(AiError);
        expect(err.status).toBe(500);
        expect(err.message).toBe('GEMINI_API_KEY no configurada');
      }
    });

    it('debe lanzar 500 si cliente Gemini no se puede inicializar', async () => {
      const { generarPreguntasEntrevista, AiError } = await getGeminiModule();
      // Make the factory return null to simulate initialization failure
      const mod = await import('./aiService.js');
      mod.__setGeminiClientFactory(() => null);

      try {
        await generarPreguntasEntrevista({ cargo: 'Test', familia: 'Test', unidad: 'Test' });
      } catch (err) {
        expect(err).toBeInstanceOf(AiError);
        expect(err.status).toBe(500);
        expect(err.message).toBe('No se pudo inicializar cliente Gemini');
      }
    });

    it('debe lanzar 502 si respuesta de Gemini está vacía', async () => {
      const { generarPreguntasEntrevista, AiError, generateContentMock } = await getGeminiModule();
      generateContentMock.mockResolvedValue({ text: null });

      try {
        await generarPreguntasEntrevista({ cargo: 'Test', familia: 'Test', unidad: 'Test' });
      } catch (err) {
        expect(err).toBeInstanceOf(AiError);
        expect(err.status).toBe(502);
        expect(err.message).toBe('Respuesta de Gemini vacía');
      }
    });

    it('debe lanzar 502 si respuesta de Gemini no es JSON válido', async () => {
      const { generarPreguntasEntrevista, AiError, generateContentMock } = await getGeminiModule();
      generateContentMock.mockResolvedValue({ text: 'no es json' });

      try {
        await generarPreguntasEntrevista({ cargo: 'Test', familia: 'Test', unidad: 'Test' });
      } catch (err) {
        expect(err).toBeInstanceOf(AiError);
        expect(err.status).toBe(502);
        expect(err.message).toBe('Respuesta del modelo no es JSON válido');
      }
    });

    it('debe lanzar 502 si Gemini no devuelve preguntas válidas', async () => {
      const { generarPreguntasEntrevista, AiError, generateContentMock } = await getGeminiModule();
      generateContentMock.mockResolvedValue(mockGeminiResponse({ preguntas: [] }));

      try {
        await generarPreguntasEntrevista({ cargo: 'Test', familia: 'Test', unidad: 'Test' });
      } catch (err) {
        expect(err).toBeInstanceOf(AiError);
        expect(err.status).toBe(502);
        expect(err.message).toBe('El modelo no devolvió preguntas válidas');
      }
    });

    it('debe descartar preguntas malformadas y normalizar categoría', async () => {
      const preguntasMock = [
        { categoria: 'conductual', pregunta: 'Pregunta válida', objetivo: 'Objetivo' },
        { categoria: 'INVALIDA', pregunta: 'Otra válida', objetivo: 'Objetivo' },
        { pregunta: 'Sin categoría', objetivo: 'Objetivo' },
        null,
      ];

      const { generarPreguntasEntrevista, generateContentMock } = await getGeminiModule();
      generateContentMock.mockResolvedValue(mockGeminiResponse({ preguntas: preguntasMock }));

      const resultado = await generarPreguntasEntrevista({
        cargo: 'Test',
        familia: 'Test',
        unidad: 'Test',
      });

      expect(resultado.preguntas).toHaveLength(3);
      expect(resultado.preguntas[0].categoria).toBe('conductual');
      expect(resultado.preguntas[1].categoria).toBe('general');
      expect(resultado.preguntas[2].categoria).toBe('general');
    });

    it('debe recortar strings a 100 caracteres', async () => {
      const preguntasMock = [{ categoria: 'conductual', pregunta: 'Pregunta', objetivo: 'Objetivo' }];
      const { generarPreguntasEntrevista, generateContentMock } = await getGeminiModule();
      generateContentMock.mockResolvedValue(mockGeminiResponse({ preguntas: preguntasMock }));

      const largo = 'a'.repeat(150);
      await generarPreguntasEntrevista({ cargo: largo, familia: largo, unidad: largo });

      const call = generateContentMock.mock.calls[0];
      const contents = call[0].contents;
      // Verify the user-provided fields are truncated to 100 chars in the prompt
      expect(contents).toContain('Cargo: ' + 'a'.repeat(100));
      expect(contents).toContain('Familia de cargo: ' + 'a'.repeat(100));
      expect(contents).toContain('Unidad: ' + 'a'.repeat(100));
      // And not the full 150 chars
      expect(contents).not.toContain('a'.repeat(101));
    });

    it('debe manejar cargo, familia, unidad no-strings', async () => {
      const preguntasMock = [{ categoria: 'conductual', pregunta: 'Pregunta', objetivo: 'Objetivo' }];
      const { generarPreguntasEntrevista, generateContentMock } = await getGeminiModule();
      generateContentMock.mockResolvedValue(mockGeminiResponse({ preguntas: preguntasMock }));

      await generarPreguntasEntrevista({ cargo: null, familia: undefined, unidad: 123 });

      const call = generateContentMock.mock.calls[0];
      const contents = call[0].contents;
      expect(contents).toContain('Cargo: ');
      expect(contents).toContain('Familia de cargo: ');
      expect(contents).toContain('Unidad: 123');
    });
  });

  describe('analizarCVPotencial with Gemini', () => {
    it('debe devolver análisis completo usando Gemini', async () => {
      const analisisMock = {
        puntaje_potencial: 85,
        fortalezas: ['Experiencia en acuicultura', 'Liderazgo'],
        areas_mejora: ['Inglés técnico'],
        resumen_ejecutivo: 'Candidato sólido',
        recomendacion: 'Alto potencial',
      };

      const { analizarCVPotencial, generateContentMock } = await getGeminiModule();
      generateContentMock.mockResolvedValue(mockGeminiResponse(analisisMock));

      const resultado = await analizarCVPotencial({
        cvText: 'Experiencia en acuicultura por 10 años...',
        cargo: 'Jefe de Centro',
        familiaCargo: 'Operaciones',
        unidad: 'CECO Norte',
        nombreCandidato: 'Juan Pérez',
      });

      expect(resultado.puntaje_potencial).toBe(85);
      expect(resultado.fortalezas).toHaveLength(2);
      expect(resultado.recomendacion).toBe('Alto potencial');
      expect(resultado.modelo).toBe('gemini-test-model');
      expect(generateContentMock).toHaveBeenCalledTimes(1);
    });

    it('debe limitar puntaje entre 1 y 100', async () => {
      const analisisMock = {
        puntaje_potencial: 150,
        fortalezas: ['F1'],
        areas_mejora: ['M1'],
        resumen_ejecutivo: 'Resumen',
        recomendacion: 'Alto potencial',
      };

      const { analizarCVPotencial, generateContentMock } = await getGeminiModule();
      generateContentMock.mockResolvedValue(mockGeminiResponse(analisisMock));

      const resultado = await analizarCVPotencial({
        cvText: 'CV test',
        cargo: 'Cargo',
        familiaCargo: 'Familia',
        unidad: 'Unidad',
        nombreCandidato: 'Test',
      });

      expect(resultado.puntaje_potencial).toBe(100);
    });

    it('debe validar recomendación y usar default si inválida', async () => {
      const analisisMock = {
        puntaje_potencial: 50,
        fortalezas: ['F1'],
        areas_mejora: ['M1'],
        resumen_ejecutivo: 'Resumen',
        recomendacion: 'Invalid',
      };

      const { analizarCVPotencial, generateContentMock } = await getGeminiModule();
      generateContentMock.mockResolvedValue(mockGeminiResponse(analisisMock));

      const resultado = await analizarCVPotencial({
        cvText: 'CV test',
        cargo: 'Cargo',
        familiaCargo: 'Familia',
        unidad: 'Unidad',
        nombreCandidato: 'Test',
      });

      expect(resultado.recomendacion).toBe('Requiere evaluación adicional');
    });

    it('debe recortar fortalezas y áreas a máximo 3', async () => {
      const analisisMock = {
        puntaje_potencial: 70,
        fortalezas: ['F1', 'F2', 'F3', 'F4', 'F5'],
        areas_mejora: ['M1', 'M2', 'M3', 'M4'],
        resumen_ejecutivo: 'Resumen',
        recomendacion: 'Potencial medio',
      };

      const { analizarCVPotencial, generateContentMock } = await getGeminiModule();
      generateContentMock.mockResolvedValue(mockGeminiResponse(analisisMock));

      const resultado = await analizarCVPotencial({
        cvText: 'CV test',
        cargo: 'Cargo',
        familiaCargo: 'Familia',
        unidad: 'Unidad',
        nombreCandidato: 'Test',
      });

      expect(resultado.fortalezas).toHaveLength(3);
      expect(resultado.areas_mejora).toHaveLength(3);
    });

    it('debe lanzar 502 si respuesta no es JSON válido', async () => {
      const { analizarCVPotencial, AiError, generateContentMock } = await getGeminiModule();
      generateContentMock.mockResolvedValue({ text: 'no es json' });

      try {
        const result = await analizarCVPotencial({
          cvText: 'CV test',
          cargo: 'Cargo',
          familiaCargo: 'Familia',
          unidad: 'Unidad',
          nombreCandidato: 'Test',
        });
        console.log('Unexpected result:', result);
      } catch (err) {
        console.log('Caught error:', err);
        console.log('Error message:', err?.message);
        console.log('Error status:', err?.status);
        console.log('Error name:', err?.name);
        console.log('Error instanceof AiError:', err instanceof AiError);
        expect(err).toBeInstanceOf(AiError);
        expect(err.status).toBe(502);
        expect(err.message).toBe('Respuesta del modelo no es JSON válido');
      }
    });

    it('debe lanzar 500 si cliente Gemini no se puede inicializar', async () => {
      const { analizarCVPotencial, AiError } = await getGeminiModule();
      const mod = await import('./aiService.js');
      mod.__setGeminiClientFactory(() => null);

      try {
        await analizarCVPotencial({
          cvText: 'CV test',
          cargo: 'Cargo',
          familiaCargo: 'Familia',
          unidad: 'Unidad',
          nombreCandidato: 'Test',
        });
      } catch (err) {
        expect(err).toBeInstanceOf(AiError);
        expect(err.status).toBe(500);
        expect(err.message).toBe('No se pudo inicializar cliente Gemini');
      }
    });

    it('debe lanzar 502 si respuesta de Gemini está vacía', async () => {
      const { analizarCVPotencial, AiError, generateContentMock } = await getGeminiModule();
      generateContentMock.mockResolvedValue({ text: null });

      try {
        await analizarCVPotencial({
          cvText: 'CV test',
          cargo: 'Cargo',
          familiaCargo: 'Familia',
          unidad: 'Unidad',
          nombreCandidato: 'Test',
        });
      } catch (err) {
        expect(err).toBeInstanceOf(AiError);
        expect(err.status).toBe(502);
        expect(err.message).toBe('Respuesta de Gemini vacía');
      }
    });

    it('debe lanzar 502 si faltan campos requeridos', async () => {
      const analisisMock = { puntaje_potencial: 85, fortalezas: ['F1'] }; // Missing areas_mejora, etc.
      const { analizarCVPotencial, AiError, generateContentMock } = await getGeminiModule();
      generateContentMock.mockResolvedValue(mockGeminiResponse(analisisMock));

      try {
        await analizarCVPotencial({
          cvText: 'CV test',
          cargo: 'Cargo',
          familiaCargo: 'Familia',
          unidad: 'Unidad',
          nombreCandidato: 'Test',
        });
      } catch (err) {
        expect(err).toBeInstanceOf(AiError);
        expect(err.status).toBe(502);
        expect(err.message).toContain('Respuesta del modelo incompleta');
      }
    });

    it('debe recortar strings de entrada a longitudes máximas', async () => {
      const analisisMock = {
        puntaje_potencial: 70,
        fortalezas: ['F1'],
        areas_mejora: ['M1'],
        resumen_ejecutivo: 'Resumen',
        recomendacion: 'Potencial medio',
      };
      const { analizarCVPotencial, generateContentMock } = await getGeminiModule();
      generateContentMock.mockResolvedValue(mockGeminiResponse(analisisMock));

      const largo = 'a'.repeat(3000);
      await analizarCVPotencial({
        cvText: largo,
        cargo: largo,
        familiaCargo: largo,
        unidad: largo,
        nombreCandidato: largo,
      });

      const call = generateContentMock.mock.calls[0];
      const contents = call[0].contents;
      expect(contents.length).toBeLessThan(5000);
    });

    it('debe manejar inputs no-strings', async () => {
      const analisisMock = {
        puntaje_potencial: 70,
        fortalezas: ['F1'],
        areas_mejora: ['M1'],
        resumen_ejecutivo: 'Resumen',
        recomendacion: 'Potencial medio',
      };
      const { analizarCVPotencial, generateContentMock } = await getGeminiModule();
      generateContentMock.mockResolvedValue(mockGeminiResponse(analisisMock));

      await analizarCVPotencial({
        cvText: null,
        cargo: null,
        familiaCargo: undefined,
        unidad: 123,
        nombreCandidato: null,
      });

      const call = generateContentMock.mock.calls[0];
      const contents = call[0].contents;
      expect(contents).toContain('Candidato: ');
      expect(contents).toContain('Unidad: 123');
    });
  });
});