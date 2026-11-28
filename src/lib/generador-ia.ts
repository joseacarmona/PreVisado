import { generateText, Output } from 'ai';
import { google } from '@ai-sdk/google';
import { RespuestaIASchema } from './visado-schema';
import type { RespuestaIA } from './visado-schema';

/**
 * Generador de la respuesta estructurada del modelo (Google Gemini, salida validada con Zod).
 * Solo servidor: la clave GOOGLE_GENERATIVE_AI_API_KEY nunca se expone al cliente.
 */

export type GeneradorIA = (entrada: { system: string; prompt: string }) => Promise<RespuestaIA>;

// gemini-2.5-flash ya no está disponible para usuarios nuevos (HTTP 404); se puede cambiar con GOOGLE_MODEL.
const MODELO_POR_DEFECTO = 'gemini-3.8-flash';

/**
 * Tiempo máximo de la llamada al modelo. Debe quedar por debajo de `maxDuration` de /api/analizar (300 s)
 * para que, si se agota, la función aún devuelva el informe con las comprobaciones deterministas.
 */
export const LIMITE_IA_MS = 240_000;

/** Devuelve el generador de Gemini o `null` si no hay clave de API configurada. */
export function crearGeneradorGemini(opciones: { limiteMs?: number } = {}): GeneradorIA | null {
  if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY) return null;
  const modelo = process.env.GOOGLE_MODEL || MODELO_POR_DEFECTO;
  const limiteMs = opciones.limiteMs ?? LIMITE_IA_MS;
  return async ({ system, prompt }) => {
    // AI SDK 7: `generateObject` está obsoleto; la salida estructurada se pide con `output`.
    const { output } = await generateText({
      model: google(modelo),
      output: Output.object({ schema: RespuestaIASchema }),
      instructions: system,
      prompt,
      temperature: 0,
      // Localizar apartados no requiere razonamiento profundo: menos latencia y coste.
      providerOptions: { google: { thinkingConfig: { thinkingLevel: 'low' } } },
      // Reintentos con espera creciente ante saturación del modelo (HTTP 503/429); el corte por tiempo
      // acota la duración total para no agotar la de la función.
      maxRetries: 3,
      abortSignal: AbortSignal.timeout(limiteMs),
    });
    return output;
  };
}
