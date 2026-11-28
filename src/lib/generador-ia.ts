import { generateText, Output } from 'ai';
import { google } from '@ai-sdk/google';
import { RespuestaIASchema } from './visado-schema';
import type { RespuestaIA } from './visado-schema';

/**
 * Generador de la respuesta estructurada del modelo (Google Gemini, salida validada con Zod).
 * Solo servidor: la clave GOOGLE_GENERATIVE_AI_API_KEY nunca se expone al cliente.
 */

export type GeneradorIA = (entrada: { system: string; prompt: string }) => Promise<RespuestaIA>;

const MODELO_POR_DEFECTO = 'gemini-2.5-flash';

/** Devuelve el generador de Gemini o `null` si no hay clave de API configurada. */
export function crearGeneradorGemini(): GeneradorIA | null {
  if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY) return null;
  const modelo = process.env.GOOGLE_MODEL || MODELO_POR_DEFECTO;
  return async ({ system, prompt }) => {
    // AI SDK 7: `generateObject` está obsoleto; la salida estructurada se pide con `output`.
    const { output } = await generateText({
      model: google(modelo),
      output: Output.object({ schema: RespuestaIASchema }),
      instructions: system,
      prompt,
      temperature: 0,
    });
    return output;
  };
}
