import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MockLanguageModelV4 } from 'ai/test';
import { APICallError } from 'ai';

const respuesta = {
  apartados: [{ id: 'm01_agentes', estado: 'presente', archivo: 'M01.pdf', pagina: 1, citaLiteral: 'AGENTES', observacion: '' }],
  datosIdentificativos: { titulo: null, promotor: 'Ayuntamiento', autor: null, numeroColegiado: null, emplazamiento: null, fecha: null },
  observacionesGenerales: [],
};

const { modelo, google } = vi.hoisted(() => {
  const modelo = { actual: null as unknown };
  return { modelo, google: vi.fn<(id: string) => unknown>(() => modelo.actual) };
});
vi.mock('@ai-sdk/google', () => ({ google }));

import { crearGeneradorGemini } from './generador-ia';

let claveOriginal: string | undefined;
beforeEach(() => {
  claveOriginal = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  process.env.GOOGLE_GENERATIVE_AI_API_KEY = 'clave-de-prueba';
});
afterEach(() => {
  if (claveOriginal === undefined) delete process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  else process.env.GOOGLE_GENERATIVE_AI_API_KEY = claveOriginal;
  vi.restoreAllMocks();
});

describe('crearGeneradorGemini', () => {
  it('usa gemini-3.8-flash por defecto y respeta GOOGLE_MODEL', async () => {
    const original = process.env.GOOGLE_MODEL;
    const mock = new MockLanguageModelV4({
      doGenerate: async () => ({
        content: [{ type: 'text', text: JSON.stringify(respuesta) }],
        finishReason: { unified: 'stop', raw: 'stop' },
        usage: {
          inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
          outputTokens: { total: 1, text: 1, reasoning: 0 },
        },
        warnings: [],
      }),
    });
    modelo.actual = mock;
    try {
      delete process.env.GOOGLE_MODEL;
      await crearGeneradorGemini()!({ system: 's', prompt: 'p' });
      expect(google).toHaveBeenLastCalledWith('gemini-3.8-flash');
      process.env.GOOGLE_MODEL = 'gemini-otro';
      await crearGeneradorGemini()!({ system: 's', prompt: 'p' });
      expect(google).toHaveBeenLastCalledWith('gemini-otro');
    } finally {
      if (original === undefined) delete process.env.GOOGLE_MODEL;
      else process.env.GOOGLE_MODEL = original;
    }
  });

  it('pide razonamiento bajo para acotar la latencia', async () => {
    const mock = new MockLanguageModelV4({
      doGenerate: async () => ({
        content: [{ type: 'text', text: JSON.stringify(respuesta) }],
        finishReason: { unified: 'stop', raw: 'stop' },
        usage: {
          inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
          outputTokens: { total: 1, text: 1, reasoning: 0 },
        },
        warnings: [],
      }),
    });
    modelo.actual = mock;
    await crearGeneradorGemini()!({ system: 's', prompt: 'p' });
    expect(mock.doGenerateCalls[0].providerOptions).toMatchObject({ google: { thinkingConfig: { thinkingLevel: 'low' } } });
  });

  it('reintenta cuando Gemini responde 503 (modelo saturado) y termina obteniendo la respuesta', async () => {
    let intentos = 0;
    const mock = new MockLanguageModelV4({
      doGenerate: async () => {
        intentos += 1;
        if (intentos <= 3) {
          throw new APICallError({
            message: 'The model is overloaded. Please try again later.',
            url: 'https://generativelanguage.googleapis.com',
            requestBodyValues: {},
            statusCode: 503,
            isRetryable: true,
          });
        }
        return {
          content: [{ type: 'text', text: JSON.stringify(respuesta) }],
          finishReason: { unified: 'stop', raw: 'stop' },
          usage: {
            inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
            outputTokens: { total: 1, text: 1, reasoning: 0 },
          },
          warnings: [],
        };
      },
    });
    modelo.actual = mock;
    await expect(crearGeneradorGemini()!({ system: 's', prompt: 'p' })).resolves.toEqual(respuesta);
    expect(mock.doGenerateCalls).toHaveLength(4);
  }, 60_000);

  it('aborta la llamada al modelo al superar el tiempo límite', async () => {
    const mock = new MockLanguageModelV4({
      doGenerate: ({ abortSignal }) =>
        new Promise((_resolver, rechazar) => {
          abortSignal?.addEventListener('abort', () => rechazar(abortSignal.reason));
        }),
    });
    modelo.actual = mock;
    const inicio = Date.now();
    await expect(crearGeneradorGemini({ limiteMs: 100 })!({ system: 's', prompt: 'p' })).rejects.toThrow();
    expect(Date.now() - inicio).toBeLessThan(5_000);
    expect(mock.doGenerateCalls).toHaveLength(1);
  });

  it('devuelve null sin clave de API', () => {
    delete process.env.GOOGLE_GENERATIVE_AI_API_KEY;
    expect(crearGeneradorGemini()).toBeNull();
  });

  it('obtiene la salida estructurada con las instrucciones y sin avisos de API obsoleta', async () => {
    const mock = new MockLanguageModelV4({
      doGenerate: async () => ({
        content: [{ type: 'text', text: JSON.stringify(respuesta) }],
        finishReason: { unified: 'stop', raw: 'stop' },
        usage: {
          inputTokens: { total: 10, noCache: 10, cacheRead: 0, cacheWrite: 0 },
          outputTokens: { total: 10, text: 10, reasoning: 0 },
        },
        warnings: [],
      }),
    });
    modelo.actual = mock;
    const avisos = vi.spyOn(process, 'emitWarning').mockImplementation(() => undefined);

    const generador = crearGeneradorGemini();
    const resultado = await generador!({ system: 'INSTRUCCIONES DE ALCANCE', prompt: 'EXPEDIENTE' });

    expect(resultado).toEqual(respuesta);
    const llamada = mock.doGenerateCalls[0];
    expect(llamada.temperature).toBe(0);
    expect(JSON.stringify(llamada.prompt)).toContain('INSTRUCCIONES DE ALCANCE');
    expect(llamada.responseFormat).toMatchObject({ type: 'json' });
    const obsoletos = avisos.mock.calls.filter((c) => JSON.stringify(c).includes('AISDK_DEP'));
    expect(obsoletos).toEqual([]);
  });
});
