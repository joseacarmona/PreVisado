import { describe, expect, it } from 'vitest';
import { cargarFragmentos, fragmentoParaApartado, recuperarContexto } from './rag-retriever';
import { apartadosExigibles } from './catalogo';

describe('cargarFragmentos', () => {
  it('trocea la normativa por encabezados conservando fuente y sección', () => {
    const fragmentos = cargarFragmentos();
    expect(fragmentos.length).toBeGreaterThan(50);
    const situacion = fragmentos.find((f) => f.titulo.startsWith('Plano de situación'));
    expect(situacion).toMatchObject({ fuente: 'Normas de Presentación COAJ', seccion: '1.1' });
    const objeto = fragmentos.find((f) => f.titulo.includes('Objeto del visado'));
    expect(objeto?.fuente).toBe('Normativa Común de Visado (CSCAE)');
    expect(objeto?.texto).toContain('corrección e integridad formal');
  });
});

describe('recuperarContexto', () => {
  it('recupera la sección del tipo de trabajo, el protocolo de presentación y el objeto del visado', () => {
    const contexto = recuperarContexto('legalizacion');
    const secciones = new Set(contexto.map((f) => f.seccion));
    expect(secciones.has('1.4')).toBe(true);
    expect(secciones.has('2.1')).toBe(true);
    expect(secciones.has('Artículo 2')).toBe(true);
    expect(secciones.has('1.3')).toBe(false);
    expect(secciones.has('1.1')).toBe(false);
  });

  it('respeta el límite de caracteres', () => {
    const contexto = recuperarContexto('edificacion_loe_basico_ejecucion', { maxCaracteres: 4000 });
    const total = contexto.reduce((n, f) => n + f.texto.length, 0);
    expect(total).toBeLessThanOrEqual(4000);
    expect(contexto.length).toBeGreaterThan(0);
  });
});

describe('fragmentoParaApartado', () => {
  it('asocia cada apartado con el fragmento normativo que lo regula', () => {
    const situacion = apartadosExigibles('edificacion_loe_basico').find((a) => a.id === 'pl_situacion')!;
    expect(fragmentoParaApartado(situacion, 'edificacion_loe_basico')?.titulo).toMatch(/^Plano de situación/);

    const procedimiento = apartadosExigibles('demolicion').find((a) => a.id === 'm02_procedimiento_demolicion')!;
    expect(fragmentoParaApartado(procedimiento, 'demolicion')?.seccion).toBe('1.3');
  });
});
