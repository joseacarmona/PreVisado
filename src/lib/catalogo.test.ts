import { describe, expect, it } from 'vitest';
import { apartadosExigibles, ficherosExigibles } from './catalogo';
import { TIPOS_TRABAJO } from './visado-schema';

const ids = (tipo: Parameters<typeof apartadosExigibles>[0]) => apartadosExigibles(tipo).map((a) => a.id);

describe('catálogo de apartados exigibles (Normas COAJ §1)', () => {
  it('todos los tipos tienen apartados con id único y referencia normativa', () => {
    for (const tipo of TIPOS_TRABAJO) {
      const lista = apartadosExigibles(tipo);
      expect(lista.length).toBeGreaterThan(0);
      expect(new Set(lista.map((a) => a.id)).size).toBe(lista.length);
      for (const a of lista) expect(a.referencia).toMatch(/Normas COAJ|Normativa Común/);
    }
  });

  it('el proyecto básico exige solo los apartados marcados con asterisco', () => {
    const basico = ids('edificacion_loe_basico');
    expect(basico).toEqual(
      expect.arrayContaining([
        'm01_agentes', 'm01_ficha_urbanistica', 'm01_cuadro_superficies', 'm02_sustentacion',
        'm03_db_si', 'pl_situacion', 'pl_alzados_secciones', 'mp_presupuesto_aproximado',
      ]),
    );
    expect(basico).not.toContain('p_disposiciones_generales');
    expect(basico).not.toContain('m03_db_se');
    expect(basico).not.toContain('pl_estructura');
  });

  it('el proyecto de ejecución incluye memoria, planos, pliego, mediciones y presupuesto', () => {
    const ejecucion = apartadosExigibles('edificacion_loe_basico_ejecucion');
    const documentos = new Set(ejecucion.map((a) => a.documento));
    expect([...documentos]).toEqual(
      expect.arrayContaining(['memoria', 'planos', 'pliego', 'mediciones_presupuesto']),
    );
    expect(ejecucion.map((a) => a.id)).toEqual(
      expect.arrayContaining(['m03_db_se', 'm03_db_he', 'p_prescripciones_materiales', 'mp_resumen_capitulos']),
    );
  });

  it('la legalización no exige pliego ni estudio de seguridad y salud (NO PROCEDE)', () => {
    const legalizacion = apartadosExigibles('legalizacion');
    expect(legalizacion.some((a) => a.documento === 'pliego')).toBe(false);
    expect(legalizacion.map((a) => a.id)).not.toContain('m05_seguridad_salud');
  });

  it('la demolición exige el procedimiento de demolición y los capítulos de SyS y residuos', () => {
    expect(ids('demolicion')).toEqual(
      expect.arrayContaining(['m02_procedimiento_demolicion', 'mp_capitulo_seguridad_salud', 'mp_capitulo_residuos']),
    );
  });
});

describe('ficheros exigibles (Normas COAJ §1-§4)', () => {
  it('el proyecto de ejecución sin básico exige aportar el proyecto básico en depósito', () => {
    expect(ficherosExigibles('edificacion_loe_ejecucion').map((f) => f.id)).toContain('o_proyecto_basico');
    expect(ficherosExigibles('edificacion_loe_basico_ejecucion').map((f) => f.id)).not.toContain('o_proyecto_basico');
  });

  it('todos los tipos exigen comunicación de encargo y declaración de seguro', () => {
    for (const tipo of TIPOS_TRABAJO) {
      const fs = ficherosExigibles(tipo).map((f) => f.id);
      expect(fs).toEqual(expect.arrayContaining(['d_comunicacion_encargo', 'd_seguro_rc']));
    }
  });

  it('la legalización no exige pliego de condiciones', () => {
    expect(ficherosExigibles('legalizacion').map((f) => f.id)).not.toContain('p_pliego');
  });
});
