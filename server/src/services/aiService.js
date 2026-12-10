/**
 * Servicio de IA para generar preguntas de entrevista usando Ollama local.
 * No importa Express ni pg; solo usa fetch nativo y variables de entorno.
 */

// Variables de entorno con valores por defecto
const OLLAMA_URL = process.env.OLLAMA_URL || 'http://localhost:11434';
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'llama3.2:3b';
const AI_TIMEOUT_MS = parseInt(process.env.AI_TIMEOUT_MS || '120000', 10);

// Límite máximo de cantidad de preguntas
const MAX_CANTIDAD = 12;

// Mensaje de sistema en español
const SYSTEM_PROMPT = `Eres un asistente para analistas de reclutamiento de una empresa acuícola chilena.
Tu tarea es proponer preguntas de entrevista claras y **sin sesgos** (nada sobre edad, género, religión, salud o situación familiar).
Responde **SOLO** un objeto JSON con la clave "preguntas", que es una lista de objetos con:
- "categoria": "conductual" | "situacional" | "tecnica"
- "pregunta": string
- "objetivo": string`;

// Criterios exportados
export const CRITERIOS = [
  'Preguntas basadas solo en cargo, familia de cargo y unidad',
  'Mezcla de preguntas conductuales, situacionales y técnicas',
  'Sin datos personales del candidato'
];

// Advertencia exportada
export const ADVERTENCIA = 'Son sugerencias de un modelo de IA local, pueden contener errores o sesgos, requieren revisión humana y no constituyen una decisión de contratación o descarte.';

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
 * Genera preguntas de entrevista usando Ollama.
 * @param {{ cargo: string, familia: string, unidad: string, cantidad?: number }} params
 * @returns {Promise<{ preguntas: Array<{categoria:string, pregunta:string, objetivo:string}>, criterios: string[], advertencia: string, modelo: string, requiere_revision_humana: boolean, generado_en: string }>}
 */
export async function generarPreguntasEntrevista({ cargo, familia, unidad, cantidad = 8 }) {
  // Validar y limitar cantidad
  const n = Math.min(Math.max(1, Math.floor(cantidad)), MAX_CANTIDAD);

  // Recortar strings a 100 caracteres (convertir a string primero para manejar null/undefined/number)
  const safeCargo = String(cargo || '').slice(0, 100);
  const safeFamilia = String(familia || '').slice(0, 100);
  const safeUnidad = String(unidad || '').slice(0, 100);

  // Construir mensaje de usuario (sin datos personales)
  const userPrompt = `Cargo: ${safeCargo}
Familia de cargo: ${safeFamilia}
Unidad: ${safeUnidad}
Cantidad de preguntas: ${n}

Responde SOLO el JSON con la clave "preguntas".`;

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

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);

  try {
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

    // Validar estructura de respuesta de Ollama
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

    // Validar y normalizar cada pregunta
    const preguntasValidas = content.map(validarPregunta).filter(Boolean);

    if (preguntasValidas.length === 0) {
      throw new AiError('El modelo no devolvió preguntas válidas', 502);
    }

    return {
      preguntas: preguntasValidas,
      criterios: CRITERIOS,
      advertencia: ADVERTENCIA,
      modelo: OLLAMA_MODEL,
      requiere_revision_humana: true,
      generado_en: new Date().toISOString()
    };
  } catch (err) {
    clearTimeout(timeoutId);

    if (err instanceof AiError) throw err;

    if (err.name === 'TimeoutError' || err.name === 'AbortError') {
      throw new AiError('Timeout al conectar con Ollama', 504);
    }

    if (err instanceof TypeError && err.message.includes('fetch')) {
      throw new AiError('No se puede conectar con Ollama', 503);
    }

    throw new AiError('Error interno del servicio de IA', 500);
  }
}