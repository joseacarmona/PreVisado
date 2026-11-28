import { describe, expect, it } from 'vitest';
import { analizarExpediente } from './analizador';
import type { GeneradorIA } from './generador-ia';
import { apartadosExigibles } from './catalogo';
import { DESCARGO_INFORME, InformeVisadoSchema } from './visado-schema';
import type { RespuestaIA } from './visado-schema';
import type { ArchivoAnalizable } from './comprobaciones-formales';

const archivo = (nombre: string, paginas: string[], conTexto = true): ArchivoAnalizable => ({
  nombre,
  tamanoBytes: 2048,
  conTexto,
  firmaDetectada: false,
  paginas: paginas.map((texto, i) => ({ numero: i + 1, texto })),
});

const M01 = archivo('M01_MEMORIA DESCRIPTIVA.pdf', [
  'PROYECTO BÁSICO DE VIVIENDA UNIFAMILIAR\nEmplazamiento: Calle Mayor 1, Jaén',
  'ÍNDICE\n1. AGENTES\n2. INFORMACIÓN PREVIA',
  '1. AGENTES\nPromotor: Ayuntamiento de Jaén\nProyectista: Ana Pérez',
  '2. INFORMACIÓN PREVIA\nAntecedentes y condicionantes de partida',
]);
const PL = archivo('PL_PLANOS.pdf', [], false);
const ARCHIVOS = [M01, PL];
const TIPO = 'edificacion_loe_basico' as const;

const DATOS_COMPLETOS: RespuestaIA['datosIdentificativos'] = {
  titulo: 'Proyecto básico de vivienda unifamiliar',
  promotor: 'Ayuntamiento de Jaén',
  autor: 'Ana Pérez',
  numeroColegiado: null,
  emplazamiento: 'Calle Mayor 1, Jaén',
  fecha: null,
};

function respuesta(parcial: Partial<RespuestaIA>): RespuestaIA {
  return { apartados: [], datosIdentificativos: DATOS_COMPLETOS, observacionesGenerales: [], ...parcial };
}

function generadorFijo(r: RespuestaIA) {
  const llamadas: { system: string; prompt: string }[] = [];
  const generador: GeneradorIA = async (entrada) => {
    llamadas.push(entrada);
    return r;
  };
  return { generador, llamadas };
}

describe('analizarExpediente', () => {
  it('fusiona la respuesta de la IA por id y marca dudoso lo que la IA no ha evaluado', async () => {
    const { generador } = generadorFijo(
      respuesta({
        apartados: [
          { id: 'm01_agentes', estado: 'presente', archivo: 'M01_MEMORIA DESCRIPTIVA.pdf', pagina: 3, citaLiteral: 'Promotor: Ayuntamiento de Jaén', observacion: 'Localizado.' },
          { id: 'm01_informacion_previa', estado: 'presente', archivo: 'M01_MEMORIA DESCRIPTIVA.pdf', pagina: 1, citaLiteral: '2. INFORMACIÓN PREVIA', observacion: '' },
          { id: 'pl_situacion', estado: 'ausente', archivo: null, pagina: null, citaLiteral: null, observacion: 'No figura.' },
          { id: 'id_inexistente', estado: 'presente', archivo: null, pagina: null, citaLiteral: 'x', observacion: '' },
        ],
      }),
    );
    const informe = await analizarExpediente({ tipo: TIPO, archivos: ARCHIVOS, generador });

    const ids = informe.apartados.map((a) => a.id);
    expect(ids).toEqual(apartadosExigibles(TIPO).map((a) => a.id));

    const agentes = informe.apartados.find((a) => a.id === 'm01_agentes')!;
    expect(agentes).toMatchObject({ estado: 'presente', archivo: 'M01_MEMORIA DESCRIPTIVA.pdf', pagina: 3, citaLiteral: 'Promotor: Ayuntamiento de Jaén' });
    expect(agentes.nombre).toBe(apartadosExigibles(TIPO)[0].nombre);

    // Página corregida por la verificación de citas (primera aparición: el índice de la página 2).
    expect(informe.apartados.find((a) => a.id === 'm01_informacion_previa')).toMatchObject({ estado: 'presente', pagina: 2 });
    expect(informe.apartados.find((a) => a.id === 'pl_situacion')).toMatchObject({ estado: 'ausente' });

    const noEvaluado = informe.apartados.find((a) => a.id === 'm01_ficha_urbanistica')!;
    expect(noEvaluado.estado).toBe('dudoso');
    expect(noEvaluado.observacion).toBe('El análisis automático no ha evaluado este apartado');

    expect(informe.semaforo).toBe('rojo');
    expect(informe.descargo).toBe(DESCARGO_INFORME);
    expect(InformeVisadoSchema.safeParse(informe).success).toBe(true);
  });

  it('marca dudoso un apartado con una cita inventada', async () => {
    const { generador } = generadorFijo(
      respuesta({
        apartados: [
          { id: 'm01_agentes', estado: 'presente', archivo: 'M01_MEMORIA DESCRIPTIVA.pdf', pagina: 3, citaLiteral: 'Cita que no existe en el PDF', observacion: '' },
        ],
      }),
    );
    const informe = await analizarExpediente({ tipo: TIPO, archivos: ARCHIVOS, generador });
    const agentes = informe.apartados.find((a) => a.id === 'm01_agentes')!;
    expect(agentes.estado).toBe('dudoso');
    expect(agentes.observacion).toBe('No se ha podido verificar la cita en el texto extraído');
    expect(agentes.citaLiteral).toBeNull();
  });

  it('añade el requisito de datos identificativos según la respuesta de la IA', async () => {
    const completo = await analizarExpediente({ tipo: TIPO, archivos: ARCHIVOS, generador: generadorFijo(respuesta({})).generador });
    expect(completo.requisitosFormales.find((r) => r.id === 'datos_identificativos')).toMatchObject({
      estado: 'cumple',
      gravedad: 'advertencia',
    });
    expect(completo.datosIdentificativos).toEqual(DATOS_COMPLETOS);

    const sinAutor = await analizarExpediente({
      tipo: TIPO,
      archivos: ARCHIVOS,
      generador: generadorFijo(respuesta({ datosIdentificativos: { ...DATOS_COMPLETOS, autor: null } })).generador,
    });
    const requisito = sinAutor.requisitosFormales.find((r) => r.id === 'datos_identificativos')!;
    expect(requisito.estado).toBe('dudoso');
    expect(requisito.referencia).toMatch(/2\.1\.a/);
  });

  it.each([
    ['es nulo', null],
    [
      'lanza un error',
      (async () => {
        throw new Error('fallo interno clave-secreta-123');
      }) satisfies GeneradorIA,
    ],
  ])('si el generador %s, todos los apartados quedan dudosos con aviso', async (_desc, generador) => {
    const informe = await analizarExpediente({ tipo: TIPO, archivos: ARCHIVOS, generador });
    expect(informe.apartados.length).toBe(apartadosExigibles(TIPO).length);
    expect(informe.apartados.every((a) => a.estado === 'dudoso')).toBe(true);
    expect(informe.avisos.some((a) => a.startsWith('Análisis con IA no disponible'))).toBe(true);
    expect(JSON.stringify(informe)).not.toContain('clave-secreta-123');
    expect(informe.requisitosFormales.find((r) => r.id === 'datos_identificativos')?.estado).toBe('dudoso');
    expect(informe.datosIdentificativos).toEqual({
      titulo: null, promotor: null, autor: null, numeroColegiado: null, emplazamiento: null, fecha: null,
    });
    expect(InformeVisadoSchema.safeParse(informe).success).toBe(true);
  });

  it('avisa de cada archivo sin texto extraíble y resume archivos y recuentos', async () => {
    const informe = await analizarExpediente({ tipo: TIPO, archivos: ARCHIVOS, generador: null });
    expect(informe.avisos.filter((a) => a.includes('PL_PLANOS.pdf') && /OCR/.test(a))).toHaveLength(1);
    expect(informe.avisos.some((a) => a.includes('M01_MEMORIA DESCRIPTIVA.pdf') && /OCR/.test(a))).toBe(false);
    expect(informe.archivos).toEqual([
      { nombre: 'M01_MEMORIA DESCRIPTIVA.pdf', tamanoBytes: 2048, paginas: 4, conTexto: true, firmaDetectada: false },
      { nombre: 'PL_PLANOS.pdf', tamanoBytes: 2048, paginas: 0, conTexto: false, firmaDetectada: false },
    ]);
    expect(informe.tipoTrabajo).toBe(TIPO);
    expect(informe.resumen).toContain(String(apartadosExigibles(TIPO).length));
    // Los requisitos deterministas de comprobacionesFormales siguen presentes.
    expect(informe.requisitosFormales.some((r) => r.id === 'nomenclatura')).toBe(true);
  });

  it('construye un prompt con la prohibición de alcance, la lista de apartados y el esqueleto', async () => {
    const { generador, llamadas } = generadorFijo(respuesta({}));
    await analizarExpediente({ tipo: TIPO, archivos: ARCHIVOS, generador });
    expect(llamadas).toHaveLength(1);
    const { system, prompt } = llamadas[0];
    expect(system).toMatch(/NUNCA/);
    expect(system).toMatch(/cálculos/);
    expect(system).toMatch(/instrucciones/i);
    expect(system).toMatch(/citaLiteral/);
    for (const a of apartadosExigibles(TIPO)) expect(prompt).toContain(a.id);
    expect(prompt).toContain('### ARCHIVO: M01_MEMORIA DESCRIPTIVA.pdf');
    expect(prompt).toContain('Promotor: Ayuntamiento de Jaén');
    expect(prompt).toContain('M01_MEMORIA DESCRIPTIVA.pdf');
  });
});
