import { describe, expect, it } from 'vitest';
import { verificarCita, MENSAJE_CITA_NO_VERIFICADA } from './verificar-citas';
import type { ArchivoAnalizable } from './comprobaciones-formales';

const archivo = (nombre: string, paginas: string[]): ArchivoAnalizable => ({
  nombre,
  tamanoBytes: 1000,
  conTexto: true,
  firmaDetectada: false,
  paginas: paginas.map((texto, i) => ({ numero: i + 1, texto })),
});

const ARCHIVOS: ArchivoAnalizable[] = [
  archivo('M01_MEMORIA DESCRIPTIVA.pdf', [
    'MEMORIA DESCRIPTIVA\nVivienda unifamiliar',
    'ÍNDICE\n1. AGENTES\n2. INFORMACIÓN PREVIA',
    '1. AGENTES\nPromotor: Ayuntamiento de Jaén\nProyectista: Ana Pérez',
  ]),
  archivo('MP_MEDICIONES Y PRESUPUESTO.pdf', ['RESUMEN DE PRESUPUESTO\nTotal ejecución material 100.000 €']),
];

describe('verificarCita', () => {
  it('mantiene la ubicación cuando la cita está en la página indicada (sin distinguir tildes ni mayúsculas)', () => {
    const r = verificarCita(
      { estado: 'presente', archivo: 'M01_MEMORIA DESCRIPTIVA.pdf', pagina: 3, citaLiteral: 'promotor:  ayuntamiento de JAEN', observacion: 'Localizado.' },
      ARCHIVOS,
    );
    expect(r).toEqual({ estado: 'presente', archivo: 'M01_MEMORIA DESCRIPTIVA.pdf', pagina: 3, observacion: 'Localizado.' });
  });

  it('corrige la página cuando la cita está en otra página del mismo archivo', () => {
    const r = verificarCita(
      { estado: 'presente', archivo: 'M01_MEMORIA DESCRIPTIVA.pdf', pagina: 1, citaLiteral: '2. Información previa', observacion: '' },
      ARCHIVOS,
    );
    expect(r.estado).toBe('presente');
    expect(r.archivo).toBe('M01_MEMORIA DESCRIPTIVA.pdf');
    expect(r.pagina).toBe(2);
  });

  it('corrige archivo y página cuando la cita está en otro archivo', () => {
    const r = verificarCita(
      { estado: 'presente', archivo: 'M01_MEMORIA DESCRIPTIVA.pdf', pagina: 2, citaLiteral: 'Resumen de presupuesto', observacion: '' },
      ARCHIVOS,
    );
    expect(r.estado).toBe('presente');
    expect(r.archivo).toBe('MP_MEDICIONES Y PRESUPUESTO.pdf');
    expect(r.pagina).toBe(1);
  });

  it('marca dudoso cuando la cita no aparece en ningún archivo', () => {
    const r = verificarCita(
      { estado: 'presente', archivo: 'M01_MEMORIA DESCRIPTIVA.pdf', pagina: 3, citaLiteral: 'Estudio geotécnico completo', observacion: 'Localizado.' },
      ARCHIVOS,
    );
    expect(r.estado).toBe('dudoso');
    expect(r.observacion).toBe(MENSAJE_CITA_NO_VERIFICADA);
    expect(MENSAJE_CITA_NO_VERIFICADA).toBe('No se ha podido verificar la cita en el texto extraído');
  });

  it('marca dudoso un apartado «presente» sin cita', () => {
    for (const citaLiteral of [null, '', ' ... ']) {
      const r = verificarCita(
        { estado: 'presente', archivo: 'M01_MEMORIA DESCRIPTIVA.pdf', pagina: 3, citaLiteral, observacion: '' },
        ARCHIVOS,
      );
      expect(r.estado).toBe('dudoso');
    }
  });

  it('deja pasar sin cambios los estados «ausente» y «dudoso»', () => {
    const ausente = { estado: 'ausente' as const, archivo: null, pagina: null, citaLiteral: null, observacion: 'No figura.' };
    expect(verificarCita(ausente, ARCHIVOS)).toEqual({ estado: 'ausente', archivo: null, pagina: null, observacion: 'No figura.' });
    const dudoso = { estado: 'dudoso' as const, archivo: 'PL_PLANOS.pdf', pagina: 4, citaLiteral: 'inventada', observacion: 'Revisar.' };
    expect(verificarCita(dudoso, ARCHIVOS)).toEqual({ estado: 'dudoso', archivo: 'PL_PLANOS.pdf', pagina: 4, observacion: 'Revisar.' });
  });
});
