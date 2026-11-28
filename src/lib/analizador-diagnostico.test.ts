import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { analizarExpediente, describirErrorIA } from './analizador';
import type { ArchivoAnalizable } from './comprobaciones-formales';

const TEXTO_PERSONAL = 'Promotor: Juan Pérez García, DNI 12345678Z';
const archivos: ArchivoAnalizable[] = [
  {
    nombre: 'M01_MEMORIA DESCRIPTIVA.pdf',
    tamanoBytes: 1000,
    conTexto: true,
    firmaDetectada: true,
    paginas: [{ numero: 1, texto: `MEMORIA DESCRIPTIVA\n${TEXTO_PERSONAL}` }],
  },
];

let claveOriginal: string | undefined;
beforeEach(() => {
  claveOriginal = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  process.env.GOOGLE_GENERATIVE_AI_API_KEY = 'AIzaClaveSecretaDePrueba';
});
afterEach(() => {
  if (claveOriginal === undefined) delete process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  else process.env.GOOGLE_GENERATIVE_AI_API_KEY = claveOriginal;
  vi.restoreAllMocks();
});

describe('diagnóstico del análisis con IA en el registro del servidor', () => {
  it('registra tipo, código HTTP y mensaje del fallo, sin la clave ni el texto del PDF', async () => {
    const registro = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const fallo = Object.assign(new Error('API key not valid: AIzaClaveSecretaDePrueba. Please pass a valid API key.'), {
      name: 'AI_APICallError',
      statusCode: 400,
      responseBody: TEXTO_PERSONAL,
    });

    const informe = await analizarExpediente({
      tipo: 'edificacion_loe_basico',
      archivos,
      generador: async () => {
        throw fallo;
      },
    });

    expect(informe.avisos[0]).toMatch(/^Análisis con IA no disponible/);
    const lineas = registro.mock.calls.map((c) => c.join(' '));
    expect(lineas).toHaveLength(1);
    expect(lineas[0]).toContain('AI_APICallError (HTTP 400): API key not valid: ***.');
    expect(lineas[0]).not.toContain('AIzaClaveSecretaDePrueba');
    expect(lineas[0]).not.toContain('Juan Pérez');
  });

  it('registra la falta de clave de API cuando no hay generador', async () => {
    const registro = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await analizarExpediente({ tipo: 'edificacion_loe_basico', archivos, generador: null });
    expect(registro).toHaveBeenCalledWith(
      '[analizador] Análisis con IA desactivado: falta GOOGLE_GENERATIVE_AI_API_KEY.',
    );
  });

  it('enmascara la clave aunque quede en el límite del recorte', () => {
    const d = describirErrorIA(new Error('x'.repeat(290) + 'AIzaClaveSecretaDePrueba'));
    expect(d).not.toContain('AIzaClave');
  });

  it('recorta los mensajes largos y tolera valores que no son errores', () => {
    expect(describirErrorIA(new Error('x'.repeat(1000))).length).toBeLessThan(320);
    expect(describirErrorIA('cadena')).toBe('string');
  });
});
