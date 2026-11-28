import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MockLanguageModelV4 } from 'ai/test';

const respuesta = {
  apartados: [{ id: 'm01_agentes', estado: 'presente', archivo: 'M01.pdf', pagina: 1, citaLiteral: 'AGENTES', observacion: '' }],
  datosIdentificativos: { titulo: null, promotor: 'Ayuntamiento', autor: null, numeroColegiado: null, emplazamiento: null, fecha: null },
  observacionesGenerales: [],
};

const { modelo } = vi.hoisted(() => ({ modelo: { actual: null as unknown } }));
vi.mock('@ai-sdk/google', () => ({ google: () => modelo.actual }));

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
