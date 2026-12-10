import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { generarPreguntasEntrevista, analizarCVPotencial, AiError, CRITERIOS, ADVERTENCIA } from './aiService.js';

describe('aiService - generarPreguntasEntrevista', () => {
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

    try {
      await generarPreguntasEntrevista({ cargo: 'Test', familia: 'Test', unidad: 'Test' });
    } catch (err) {
      expect(err).toBeInstanceOf(AiError);
      expect(err.status).toBe(503);
      expect(err.message).toBe('No se puede conectar con Ollama');
    }
  });

  it('debe lanzar 504 si el error es TimeoutError', async () => {
    const timeoutError = new Error('Timeout');
    timeoutError.name = 'TimeoutError';
    fetchMock.mockRejectedValue(timeoutError);

    try {
      await generarPreguntasEntrevista({ cargo: 'Test', familia: 'Test', unidad: 'Test' });
    } catch (err) {
      expect(err).toBeInstanceOf(AiError);
      expect(err.status).toBe(504);
      expect(err.message).toBe('Timeout al conectar con Ollama');
    }
  });

  it('debe lanzar 504 si el error es AbortError (timeout)', async () => {
    const abortError = new Error('Aborted');
    abortError.name = 'AbortError';
    fetchMock.mockRejectedValue(abortError);

    try {
      await generarPreguntasEntrevista({ cargo: 'Test', familia: 'Test', unidad: 'Test' });
    } catch (err) {
      expect(err).toBeInstanceOf(AiError);
      expect(err.status).toBe(504);
      expect(err.message).toBe('Timeout al conectar con Ollama');
    }
  });

  it('PRIVACIDAD: body enviado a fetch solo contiene cargo, familia y unidad (sin datos personales)', async () => {
    const preguntasMock = [
      { categoria: 'conductual', pregunta: 'Pregunta 1', objetivo: 'Objetivo 1' }
    ];

    fetchMock.mockResolvedValue(mockOllamaResponse(preguntasMock));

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

    await generarPreguntasEntrevista({ cargo: 'Test', familia: 'Test', unidad: 'Test' });

    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('http://localhost:11434/api/chat');

    const body = JSON.parse(options.body);
    expect(body.model).toBe('llama3.2:3b');

    // Restaurar
    process.env = originalEnv;
  });
});

describe('aiService - analizarCVPotencial', () => {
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
      expect(err.message).toBe('No se puede conectar con Ollama');
    }
  });

  it('debe lanzar 504 si el error es TimeoutError', async () => {
    const timeoutError = new Error('Timeout');
    timeoutError.name = 'TimeoutError';
    fetchMock.mockRejectedValue(timeoutError);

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
      expect(err.message).toBe('Timeout al conectar con Ollama');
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