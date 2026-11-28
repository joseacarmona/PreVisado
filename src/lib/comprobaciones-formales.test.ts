import { describe, expect, it } from 'vitest';
import {
  comprobarNomenclatura,
  comprobacionesFormales,
  TAMANO_MAXIMO_BYTES,
  type ArchivoAnalizable,
} from './comprobaciones-formales';
import type { TipoTrabajo } from './visado-schema';

const archivo = (nombre: string, sobre: Partial<ArchivoAnalizable> = {}): ArchivoAnalizable => ({
  nombre,
  tamanoBytes: 1_000_000,
  conTexto: true,
  firmaDetectada: true,
  paginas: [
    { numero: 1, texto: 'PROYECTO BÁSICO Y DE EJECUCIÓN DE VIVIENDA UNIFAMILIAR' },
    { numero: 2, texto: 'ÍNDICE\n1. Agentes ........ 3' },
    { numero: 3, texto: '1. AGENTES\nPágina 3 de 10' },
  ],
  ...sobre,
});

const expedienteCompleto = (): ArchivoAnalizable[] => [
  archivo('D_COMUNICACION ENCARGO PROFESIONAL.pdf'),
  archivo('D_DECLARACION SEGURO RC OBRA CONCRETA.pdf'),
  archivo('M01_MEMORIA DESCRIPTIVA.pdf'),
  archivo('M02_MEMORIA CONSTRUCTIVA.pdf'),
  archivo('M03_CUMPLIMIENTO DEL CTE.pdf'),
  archivo('M04_CUMPLIMIENTO DE OTROS REGLAMENTOS Y DISPOSICIONES.pdf'),
  archivo('M05_ANEJOS A MEMORIA.pdf'),
  archivo('PL_PLANOS.pdf'),
  archivo('P_PLIEGO DE CONDICIONES.pdf'),
  archivo('MP_MEDICIONES Y PRESUPUESTO.pdf'),
];

const requisito = (lista: ReturnType<typeof comprobacionesFormales>, id: string) => {
  const r = lista.find((x) => x.id === id);
  if (!r) throw new Error(`Requisito ${id} no encontrado en: ${lista.map((x) => x.id).join(', ')}`);
  return r;
};

const tipo: TipoTrabajo = 'edificacion_loe_basico_ejecucion';

describe('comprobarNomenclatura (Normas COAJ §2.2)', () => {
  it.each([
    'M01_MEMORIA DESCRIPTIVA.pdf',
    'PL_PLANOS.pdf',
    'PL_INSTALACIONES.pdf',
    'M01_MEMORIA DESCRIPTIVA_R1.pdf',
    'D_DECLARACION SEGURO RC OBRA CONCRETA.pdf',
    'O_ESTUDIO GEOTECNICO.pdf',
  ])('acepta %s', (nombre) => {
    expect(comprobarNomenclatura(nombre).valido).toBe(true);
  });

  it.each([
    ['memoria descriptiva.pdf', /mayúsculas/],
    ['M01_MEMORIA (V2).pdf', /símbolos/],
    ['PLANOS.pdf', /prefijo/],
    ['M01_MEMORIA.docx', /pdf/i],
  ])('rechaza %s', (nombre, motivo) => {
    const r = comprobarNomenclatura(nombre);
    expect(r.valido).toBe(false);
    expect(r.motivo).toMatch(motivo);
  });
});

describe('comprobacionesFormales', () => {
  it('un expediente completo y correcto no tiene incumplimientos', () => {
    const lista = comprobacionesFormales(tipo, expedienteCompleto());
    expect(lista.filter((r) => r.estado === 'incumple')).toEqual([]);
  });

  it('marca como bloqueante la falta de un fichero exigido', () => {
    const sinPliego = expedienteCompleto().filter((a) => !a.nombre.startsWith('P_'));
    const r = requisito(comprobacionesFormales(tipo, sinPliego), 'fichero_p_pliego');
    expect(r.estado).toBe('incumple');
    expect(r.gravedad).toBe('bloqueante');
  });

  it('marca como bloqueante un fichero de más de 18 MB', () => {
    const archivos = expedienteCompleto();
    archivos[7] = archivo('PL_PLANOS.pdf', { tamanoBytes: TAMANO_MAXIMO_BYTES + 1 });
    const r = requisito(comprobacionesFormales(tipo, archivos), 'tamano_maximo');
    expect(r.estado).toBe('incumple');
    expect(r.gravedad).toBe('bloqueante');
    expect(r.archivo).toBe('PL_PLANOS.pdf');
  });

  it('señala la nomenclatura incorrecta como advertencia', () => {
    const archivos = [...expedienteCompleto(), archivo('anexo fotos.pdf')];
    const r = requisito(comprobacionesFormales(tipo, archivos), 'nomenclatura');
    expect(r.estado).toBe('incumple');
    expect(r.gravedad).toBe('advertencia');
    expect(r.observacion).toContain('anexo fotos.pdf');
  });

  it('deja como dudosa la firma digital cuando no hay indicios', () => {
    const archivos = expedienteCompleto();
    archivos[2] = archivo('M01_MEMORIA DESCRIPTIVA.pdf', { firmaDetectada: false });
    const r = requisito(comprobacionesFormales(tipo, archivos), 'firma_digital');
    expect(r.estado).toBe('dudoso');
    expect(r.observacion).toContain('M01_MEMORIA DESCRIPTIVA.pdf');
  });

  it('señala un PDF sin texto extraíble (escaneado sin OCR)', () => {
    const archivos = expedienteCompleto();
    archivos[2] = archivo('M01_MEMORIA DESCRIPTIVA.pdf', { conTexto: false });
    const r = requisito(comprobacionesFormales(tipo, archivos), 'texto_extraible');
    expect(r.estado).toBe('incumple');
    expect(r.observacion).toMatch(/OCR/);
  });

  it('exige índice en los documentos escritos', () => {
    const archivos = expedienteCompleto();
    archivos[2] = archivo('M01_MEMORIA DESCRIPTIVA.pdf', {
      paginas: [{ numero: 1, texto: 'MEMORIA' }, { numero: 2, texto: 'AGENTES' }],
    });
    const r = requisito(comprobacionesFormales(tipo, archivos), 'indice');
    expect(r.estado).toBe('incumple');
    expect(r.observacion).toContain('M01_MEMORIA DESCRIPTIVA.pdf');
  });

  it('en legalización advierte de documentos que NO PROCEDEN', () => {
    const archivos = [
      archivo('D_COMUNICACION ENCARGO PROFESIONAL.pdf'),
      archivo('D_DECLARACION SEGURO RC OBRA CONCRETA.pdf'),
      archivo('M01_MEMORIA DESCRIPTIVA.pdf', {
        paginas: [{ numero: 1, texto: 'PROYECTO DE LEGALIZACION DE AMPLIACION DE VIVIENDA' }, { numero: 2, texto: 'ÍNDICE' }],
      }),
      archivo('M02_MEMORIA DE LEGALIZACION.pdf'),
      archivo('PL_PLANOS.pdf'),
      archivo('MP_MEDICIONES Y PRESUPUESTO.pdf'),
      archivo('P_PLIEGO DE CONDICIONES.pdf'),
    ];
    const lista = comprobacionesFormales('legalizacion', archivos);
    const r = requisito(lista, 'no_procede');
    expect(r.estado).toBe('incumple');
    expect(r.observacion).toContain('P_PLIEGO DE CONDICIONES.pdf');
    expect(requisito(lista, 'titulo_legalizacion').estado).toBe('cumple');
  });
});
