import { describe, expect, it } from 'vitest';
import {
  calcularSemaforo,
  InformeVisadoSchema,
  RespuestaIASchema,
  DESCARGO_INFORME,
  type ApartadoComprobado,
  type RequisitoFormal,
} from './visado-schema';

const apartado = (sobre: Partial<ApartadoComprobado> = {}): ApartadoComprobado => ({
  id: 'm01_agentes',
  nombre: 'Agentes',
  documento: 'memoria',
  obligatoriedad: 'obligatorio',
  referencia: 'Normas COAJ §1.1.A M01',
  estado: 'presente',
  archivo: 'M01_MEMORIA DESCRIPTIVA.pdf',
  pagina: 2,
  citaLiteral: 'AGENTES',
  observacion: '',
  ...sobre,
});

const requisito = (sobre: Partial<RequisitoFormal> = {}): RequisitoFormal => ({
  id: 'nomenclatura',
  descripcion: 'Nomenclatura de ficheros',
  gravedad: 'bloqueante',
  estado: 'cumple',
  archivo: null,
  observacion: '',
  referencia: 'Normas COAJ §2.2',
  ...sobre,
});

describe('calcularSemaforo', () => {
  it('devuelve verde cuando todo está presente y se cumple', () => {
    expect(calcularSemaforo([apartado()], [requisito()])).toBe('verde');
  });

  it('devuelve rojo si falta un apartado obligatorio', () => {
    expect(calcularSemaforo([apartado({ estado: 'ausente' })], [requisito()])).toBe('rojo');
  });

  it('devuelve rojo si se incumple un requisito bloqueante', () => {
    expect(calcularSemaforo([apartado()], [requisito({ estado: 'incumple' })])).toBe('rojo');
  });

  it('devuelve ámbar si un apartado obligatorio es dudoso', () => {
    expect(calcularSemaforo([apartado({ estado: 'dudoso' })], [requisito()])).toBe('ambar');
  });

  it('devuelve ámbar si se incumple un requisito de advertencia', () => {
    expect(
      calcularSemaforo([apartado()], [requisito({ gravedad: 'advertencia', estado: 'incumple' })]),
    ).toBe('ambar');
  });

  it('devuelve ámbar si un requisito es dudoso', () => {
    expect(calcularSemaforo([apartado()], [requisito({ estado: 'dudoso' })])).toBe('ambar');
  });

  it('no penaliza un apartado condicional ausente ni los no aplicables', () => {
    expect(
      calcularSemaforo(
        [apartado({ obligatoriedad: 'condicional', estado: 'ausente' }), apartado({ estado: 'no_aplica' })],
        [requisito({ estado: 'no_aplica' })],
      ),
    ).toBe('verde');
  });

  it('un requisito informativo nunca altera el semáforo', () => {
    expect(
      calcularSemaforo([apartado()], [requisito({ gravedad: 'informativo', estado: 'incumple' })]),
    ).toBe('verde');
  });

  it('el rojo prevalece sobre el ámbar', () => {
    expect(
      calcularSemaforo([apartado({ estado: 'dudoso' }), apartado({ estado: 'ausente' })], [requisito()]),
    ).toBe('rojo');
  });
});

describe('RespuestaIASchema', () => {
  it('rechaza un estado ajeno al ámbito formal', () => {
    const resultado = RespuestaIASchema.safeParse({
      apartados: [
        { id: 'x', estado: 'incorrecto', archivo: null, pagina: null, citaLiteral: null, observacion: '' },
      ],
      datosIdentificativos: {
        titulo: null, promotor: null, autor: null, numeroColegiado: null, emplazamiento: null, fecha: null,
      },
      observacionesGenerales: [],
    });
    expect(resultado.success).toBe(false);
  });
});

describe('InformeVisadoSchema', () => {
  it('exige el descargo literal', () => {
    const base = {
      tipoTrabajo: 'demolicion',
      semaforo: 'verde',
      resumen: 'ok',
      archivos: [],
      apartados: [apartado()],
      requisitosFormales: [requisito()],
      datosIdentificativos: {
        titulo: null, promotor: null, autor: null, numeroColegiado: null, emplazamiento: null, fecha: null,
      },
      avisos: [],
    };
    expect(InformeVisadoSchema.safeParse({ ...base, descargo: DESCARGO_INFORME }).success).toBe(true);
    expect(InformeVisadoSchema.safeParse({ ...base, descargo: 'otro' }).success).toBe(false);
  });
});
