/**
 * Servicio de IA para generar preguntas de entrevista.
 * Soporta Ollama (local) y Gemini (producción) según AI_PROVIDER.
 * No importa Express ni pg; solo usa fetch nativo y variables de entorno.
 */

// Variables de entorno
const AI_PROVIDER = process.env.AI_PROVIDER || 'ollama'; // 'ollama' | 'gemini'
const OLLAMA_URL = process.env.OLLAMA_URL || 'http://localhost:11434';
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'llama3.2:3b';
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-4-carbon';
const AI_TIMEOUT_MS = parseInt(process.env.AI_TIMEOUT_MS || '120000', 10);

// Cliente Gemini (inicialización perezosa)
let geminiClient = null;
let geminiClientFactory = null; // Allow test injection

function getGeminiClient() {
  // If a test factory is set, use it
  if (geminiClientFactory) {
    return geminiClientFactory();
  }
  if (!geminiClient && GEMINI_API_KEY) {
    const { GoogleGenAI } = require('@google/genai');
    geminiClient = new GoogleGenAI({ apiKey: GEMINI_API_KEY });
  }
  return geminiClient;
}

// For testing: inject a factory function that returns a mock client
export function __setGeminiClientFactory(factory) {
  geminiClientFactory = factory;
  geminiClient = null; // Reset cached client
}

export function __resetGeminiClientFactory() {
  geminiClientFactory = null;
  geminiClient = null;
}

export { getGeminiClient };

// Límite máximo de cantidad de preguntas
const MAX_CANTIDAD = 12;

// Mensaje de sistema en español para preguntas de entrevista
const SYSTEM_PROMPT = `Eres un asistente para analistas de reclutamiento de una empresa acuícola chilena.
Tu tarea es proponer preguntas de entrevista claras y **sin sesgos** (nada sobre edad, género, religión, salud o situación familiar).
Responde **SOLO** un objeto JSON con la clave "preguntas", que es una lista de objetos con:
- "categoria": "conductual" | "situacional" | "tecnica"
- "pregunta": string
- "objetivo": string`;

// Mensaje de sistema para análisis de CV
const CV_ANALYSIS_PROMPT = `Eres un experto en reclutamiento para una empresa acuícola chilena (AquaChile).
Tu tarea es analizar el CV de un candidato y evaluar su potencial para un cargo específico.
Debes responder **SOLO** un objeto JSON con las siguientes claves:
- "puntaje_potencial": number (1-100)
- "fortalezas": string[] (máximo 3)
- "areas_mejora": string[] (máximo 3)
- "resumen_ejecutivo": string (2-3 frases)
- "recomendacion": "Alto potencial" | "Potencial medio" | "Bajo potencial" | "Requiere evaluación adicional"`;

// Criterios exportados
export const CRITERIOS = [
  'Preguntas basadas solo en cargo, familia de cargo y unidad',
  'Mezcla de preguntas conductuales, situacionales y técnicas',
  'Sin datos personales del candidato'
];

// Advertencia genérica (sin distinguir modelo)
function getAdvertencia() {
  return 'Son sugerencias generadas por IA, pueden contener errores o sesgos, requieren revisión humana y no constituyen una decisión de contratación o descarte.';
}

// Export compatible con tests
export const ADVERTENCIA = getAdvertencia();

/**
 * Error personalizado para el servicio de IA
 */
export class AiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'AiError';
    this.status = status;
  }
}

/**
 * Normaliza la categoría a uno de los valores válidos
 */
function normalizarCategoria(categoria) {
  const validas = ['conductual', 'situacional', 'tecnica'];
  const c = (categoria || '').toLowerCase().trim();
  return validas.includes(c) ? c : 'general';
}

/**
 * Valida y limpia una pregunta individual
 */
function validarPregunta(item) {
  if (!item || typeof item !== 'object') return null;
  const pregunta = typeof item.pregunta === 'string' ? item.pregunta.trim() : '';
  if (!pregunta) return null;
  return {
    categoria: normalizarCategoria(item.categoria),
    pregunta,
    objetivo: typeof item.objetivo === 'string' ? item.objetivo.trim() : ''
  };
}

/**
 * Genera preguntas de entrevista usando Ollama (local) u OpenAI (producción).
 * @param {{ cargo: string, familia: string, unidad: string, cantidad?: number }} params
 * @returns {Promise<{ preguntas: Array<{categoria:string, pregunta:string, objetivo:string}>, criterios: string[], advertencia: string, modelo: string, requiere_revision_humana: boolean, generado_en: string }>}
 */
export async function generarPreguntasEntrevista({ cargo, familia, unidad, cantidad = 8 }) {
  // Validar y limitar cantidad
  const n = Math.min(Math.max(1, Math.floor(cantidad)), MAX_CANTIDAD);

  // Recortar strings a 100 caracteres
  const safeCargo = String(cargo || '').slice(0, 100);
  const safeFamilia = String(familia || '').slice(0, 100);
  const safeUnidad = String(unidad || '').slice(0, 100);

  // Construir mensaje de usuario (sin datos personales)
  const userPrompt = `Cargo: ${safeCargo}
Familia de cargo: ${safeFamilia}
Unidad: ${safeUnidad}
Cantidad de preguntas: ${n}

Responde SOLO el JSON con la clave "preguntas".`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);

  // DEBUG: Log environment variables
  console.log('[DEBUG AI] AI_PROVIDER:', process.env.AI_PROVIDER);
  console.log('[DEBUG AI] GEMINI_API_KEY length:', process.env.GEMINI_API_KEY?.length || 0);
  console.log('[DEBUG AI] GEMINI_MODEL:', process.env.GEMINI_MODEL);
  console.log('[DEBUG AI] OLLAMA_URL:', process.env.OLLAMA_URL);

  try {
    let preguntasValidas;
    let modeloUsado;

    if (AI_PROVIDER === 'gemini') {
      if (!GEMINI_API_KEY) {
        throw new AiError('GEMINI_API_KEY no configurada', 500);
      }
      const client = getGeminiClient();
      if (!client) {
        throw new AiError('No se pudo inicializar cliente Gemini', 500);
      }

      const response = await client.models.generateContent({
        model: GEMINI_MODEL,
        contents: `${SYSTEM_PROMPT}\n\n${userPrompt}`,
        config: {
          responseMimeType: 'application/json',
          temperature: 0.4,
        },
      });

      clearTimeout(timeoutId);

      const content = response.text;
      if (!content) throw new AiError('Respuesta de Gemini vacía', 502);

      let parsed;
      try {
        parsed = JSON.parse(content);
      } catch {
        throw new AiError('Respuesta del modelo no es JSON válido', 502);
      }
      preguntasValidas = parsed.preguntas?.map(validarPregunta).filter(Boolean) || [];
      modeloUsado = GEMINI_MODEL;
    } else {
      // Ollama (local)
      const body = {
        model: OLLAMA_MODEL,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: userPrompt }
        ],
        stream: false,
        format: 'json',
        keep_alive: '10m',
        options: { temperature: 0.4 }
      };

      const response = await fetch(`${OLLAMA_URL}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new AiError(`Ollama respondió con HTTP ${response.status}`, 502);
      }

      const data = await response.json();
      let content;
      try {
        content = data.message?.content;
        if (!content) throw new Error('Sin content');
        const parsed = JSON.parse(content);
        content = parsed.preguntas;
      } catch {
        throw new AiError('Respuesta del modelo no es JSON válido', 502);
      }

      if (!Array.isArray(content)) {
        throw new AiError('Respuesta del modelo no contiene lista de preguntas', 502);
      }

      preguntasValidas = content.map(validarPregunta).filter(Boolean);
      modeloUsado = OLLAMA_MODEL;
    }

    if (preguntasValidas.length === 0) {
      throw new AiError('El modelo no devolvió preguntas válidas', 502);
    }

    return {
      preguntas: preguntasValidas,
      criterios: CRITERIOS,
      advertencia: getAdvertencia(),
      modelo: modeloUsado,
      requiere_revision_humana: true,
      generado_en: new Date().toISOString()
    };
  } catch (err) {
    clearTimeout(timeoutId);

    // DEBUG: Log the actual error
    console.error('[DEBUG AI] Error caught:', err);
    console.error('[DEBUG AI] Error message:', err?.message);
    console.error('[DEBUG AI] Error stack:', err?.stack);
    console.error('[DEBUG AI] Error name:', err?.name);
    console.error('[DEBUG AI] Error cause:', err?.cause);

    if (err instanceof AiError) throw err;

    if (err.name === 'TimeoutError' || err.name === 'AbortError') {
      throw new AiError(`Timeout al conectar con ${AI_PROVIDER}`, 504);
    }

    if (err instanceof TypeError && err.message.includes('fetch')) {
      throw new AiError(`No se puede conectar con ${AI_PROVIDER}`, 503);
    }

    throw new AiError('Error interno del servicio de IA', 500);
  }
}

/**
 * Analiza el CV de un candidato y evalúa su potencial para un cargo
 * @param {{ cvText: string, cargo: string, familiaCargo: string, unidad: string, nombreCandidato: string }} params
 * @returns {Promise<{ puntaje_potencial: number, fortalezas: string[], areas_mejora: string[], resumen_ejecutivo: string, recomendacion: string, modelo: string, generado_en: string }>}
 */
export async function analizarCVPotencial({ cvText, cargo, familiaCargo, unidad, nombreCandidato }) {
  // Limitar textos a 2000 caracteres para evitar exceder límites del modelo
  const safeCvText = String(cvText || '').slice(0, 2000);
  const safeCargo = String(cargo || '').slice(0, 100);
  const safeFamilia = String(familiaCargo || '').slice(0, 100);
  const safeUnidad = String(unidad || '').slice(0, 100);
  const safeNombre = String(nombreCandidato || '').slice(0, 100);

  const userPrompt = `Candidato: ${safeNombre}
Cargo postulado: ${safeCargo}
Familia de cargo: ${safeFamilia}
Unidad: ${safeUnidad}

CV del candidato:
${safeCvText}

Responde SOLO el JSON con las claves: puntaje_potencial, fortalezas, areas_mejora, resumen_ejecutivo, recomendacion.`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);

  try {
    let content;
    let modeloUsado;

    if (AI_PROVIDER === 'gemini') {
      if (!GEMINI_API_KEY) {
        throw new AiError('GEMINI_API_KEY no configurada', 500);
      }
      const client = getGeminiClient();
      if (!client) {
        throw new AiError('No se pudo inicializar cliente Gemini', 500);
      }

      const response = await client.models.generateContent({
        model: GEMINI_MODEL,
        contents: `${CV_ANALYSIS_PROMPT}\n\n${userPrompt}`,
        config: {
          responseMimeType: 'application/json',
          temperature: 0.3,
        },
      });

      clearTimeout(timeoutId);

      const responseContent = response.text;
      if (!responseContent) throw new AiError('Respuesta de Gemini vacía', 502);

      try {
        content = JSON.parse(responseContent);
      } catch (parseErr) {
        console.error('[DEBUG AI] JSON parse error:', parseErr);
        console.error('[DEBUG AI] responseContent:', responseContent);
        throw new AiError('Respuesta del modelo no es JSON válido', 502);
      }
      modeloUsado = GEMINI_MODEL;
    } else {
      // Ollama (local)
      const body = {
        model: OLLAMA_MODEL,
        messages: [
          { role: 'system', content: CV_ANALYSIS_PROMPT },
          { role: 'user', content: userPrompt }
        ],
        stream: false,
        format: 'json',
        keep_alive: '10m',
        options: { temperature: 0.3 }
      };

      const response = await fetch(`${OLLAMA_URL}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new AiError(`Ollama respondió con HTTP ${response.status}`, 502);
      }

      const data = await response.json();
      try {
        content = data.message?.content;
        if (!content) throw new Error('Sin content');
        content = JSON.parse(content);
      } catch {
        throw new AiError('Respuesta del modelo no es JSON válido', 502);
      }
      modeloUsado = OLLAMA_MODEL;
    }

    // Validar estructura de respuesta
    const requiredKeys = ['puntaje_potencial', 'fortalezas', 'areas_mejora', 'resumen_ejecutivo', 'recomendacion'];
    for (const key of requiredKeys) {
      if (!(key in content)) {
        throw new AiError(`Respuesta del modelo incompleta: falta ${key}`, 502);
      }
    }

    // Validar rangos
    const puntaje = Math.min(100, Math.max(1, Number(content.puntaje_potencial) || 50));
    const recomendacionesValidas = ['Alto potencial', 'Potencial medio', 'Bajo potencial', 'Requiere evaluación adicional'];
    const recomendacion = recomendacionesValidas.includes(content.recomendacion) ? content.recomendacion : 'Requiere evaluación adicional';

    return {
      puntaje_potencial: puntaje,
      fortalezas: Array.isArray(content.fortalezas) ? content.fortalezas.slice(0, 3) : [],
      areas_mejora: Array.isArray(content.areas_mejora) ? content.areas_mejora.slice(0, 3) : [],
      resumen_ejecutivo: String(content.resumen_ejecutivo || '').slice(0, 500),
      recomendacion,
      advertencia: getAdvertencia(),
      modelo: modeloUsado,
      generado_en: new Date().toISOString()
    };
  } catch (err) {
    clearTimeout(timeoutId);

    if (err instanceof AiError) throw err;

    if (err.name === 'TimeoutError' || err.name === 'AbortError') {
      throw new AiError(`Timeout al conectar con ${AI_PROVIDER}`, 504);
    }

    if (err instanceof TypeError && err.message.includes('fetch')) {
      throw new AiError(`No se puede conectar con ${AI_PROVIDER}`, 503);
    }

    throw new AiError('Error interno del servicio de IA', 500);
  }
}