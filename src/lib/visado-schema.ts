import { z } from 'zod';

/**
 * Esquemas y tipos compartidos (cliente y servidor) del Asistente de Pre-Visado.
 * Alcance estricto: corrección formal e integridad documental (art. 2 Normativa Común de Visado).
 * Ningún esquema admite valoraciones técnicas de fondo.
 */

export const TIPOS_TRABAJO = [
  'edificacion_loe_basico',
  'edificacion_loe_ejecucion',
  'edificacion_loe_basico_ejecucion',
  'edificacion_no_loe',
  'demolicion',
  'legalizacion',
] as const;

export const TipoTrabajoSchema = z.enum(TIPOS_TRABAJO);
export type TipoTrabajo = z.infer<typeof TipoTrabajoSchema>;

export const ETIQUETAS_TIPO_TRABAJO: Record<TipoTrabajo, string> = {
  edificacion_loe_basico: 'Proyecto Básico de edificación (LOE)',
  edificacion_loe_ejecucion: 'Proyecto de Ejecución de edificación (LOE)',
  edificacion_loe_basico_ejecucion: 'Proyecto Básico y de Ejecución de edificación (LOE)',
  edificacion_no_loe: 'Proyecto de edificación fuera del ámbito de la LOE',
  demolicion: 'Proyecto de demolición',
  legalizacion: 'Proyecto de legalización',
};

export const DocumentoProyectoSchema = z.enum([
  'memoria',
  'planos',
  'pliego',
  'mediciones_presupuesto',
  'otros',
  'tramitacion',
]);
export type DocumentoProyecto = z.infer<typeof DocumentoProyectoSchema>;

export const ETIQUETAS_DOCUMENTO: Record<DocumentoProyecto, string> = {
  memoria: 'Memoria',
  planos: 'Planos',
  pliego: 'Pliego de condiciones',
  mediciones_presupuesto: 'Mediciones y presupuesto',
  otros: 'Otros documentos',
  tramitacion: 'Documentación de tramitación',
};

export const ObligatoriedadSchema = z.enum(['obligatorio', 'condicional']);
export type Obligatoriedad = z.infer<typeof ObligatoriedadSchema>;

export const EstadoApartadoSchema = z.enum(['presente', 'dudoso', 'ausente', 'no_aplica']);
export type EstadoApartado = z.infer<typeof EstadoApartadoSchema>;

export const EstadoRequisitoSchema = z.enum(['cumple', 'dudoso', 'incumple', 'no_aplica']);
export type EstadoRequisito = z.infer<typeof EstadoRequisitoSchema>;

export const GravedadSchema = z.enum(['bloqueante', 'advertencia', 'informativo']);
export type Gravedad = z.infer<typeof GravedadSchema>;

export const SemaforoSchema = z.enum(['verde', 'ambar', 'rojo']);
export type Semaforo = z.infer<typeof SemaforoSchema>;

const textoONulo = z.string().nullable();

export const DatosIdentificativosSchema = z.object({
  titulo: textoONulo.describe('Título o denominación del trabajo tal como figura en la portada'),
  promotor: textoONulo.describe('Promotor o cliente'),
  autor: textoONulo.describe('Arquitecto autor del trabajo'),
  numeroColegiado: textoONulo.describe('Número de colegiado del autor'),
  emplazamiento: textoONulo.describe('Emplazamiento (dirección, parcela, municipio)'),
  fecha: textoONulo.describe('Fecha del documento'),
});
export type DatosIdentificativos = z.infer<typeof DatosIdentificativosSchema>;

/** Salida estructurada que se pide al modelo (solo localización de apartados, sin juicios técnicos). */
export const ApartadoEvaluadoIASchema = z.object({
  id: z.string().describe('Identificador del apartado exigible, copiado literalmente de la lista'),
  estado: z.enum(['presente', 'dudoso', 'ausente']),
  archivo: textoONulo.describe('Nombre del archivo donde aparece el apartado'),
  pagina: z.number().int().positive().nullable().describe('Número de página donde aparece'),
  citaLiteral: z
    .string()
    .max(300)
    .nullable()
    .describe('Fragmento literal y breve del texto del PDF que prueba la presencia del apartado'),
  observacion: z.string().max(400).describe('Observación formal breve; nunca valoraciones técnicas'),
});
export type ApartadoEvaluadoIA = z.infer<typeof ApartadoEvaluadoIASchema>;

export const RespuestaIASchema = z.object({
  apartados: z.array(ApartadoEvaluadoIASchema),
  datosIdentificativos: DatosIdentificativosSchema,
  observacionesGenerales: z.array(z.string().max(300)).max(5),
});
export type RespuestaIA = z.infer<typeof RespuestaIASchema>;

export const ApartadoComprobadoSchema = z.object({
  id: z.string(),
  nombre: z.string(),
  documento: DocumentoProyectoSchema,
  obligatoriedad: ObligatoriedadSchema,
  referencia: z.string(),
  estado: EstadoApartadoSchema,
  archivo: textoONulo,
  pagina: z.number().int().positive().nullable(),
  citaLiteral: textoONulo,
  observacion: z.string(),
});
export type ApartadoComprobado = z.infer<typeof ApartadoComprobadoSchema>;

export const RequisitoFormalSchema = z.object({
  id: z.string(),
  descripcion: z.string(),
  gravedad: GravedadSchema,
  estado: EstadoRequisitoSchema,
  archivo: textoONulo,
  observacion: z.string(),
  referencia: z.string(),
});
export type RequisitoFormal = z.infer<typeof RequisitoFormalSchema>;

export const ArchivoResumenSchema = z.object({
  nombre: z.string(),
  tamanoBytes: z.number().int().nonnegative(),
  paginas: z.number().int().nonnegative(),
  conTexto: z.boolean(),
  firmaDetectada: z.boolean(),
});
export type ArchivoResumen = z.infer<typeof ArchivoResumenSchema>;

export const DESCARGO_INFORME =
  'Informe orientativo y no vinculante. Comprueba únicamente la corrección formal e integridad documental; ' +
  'no comprende el control técnico de los elementos facultativos del trabajo (art. 2.3 Normativa Común de Visado) ' +
  'ni sustituye al visado colegial.';

export const InformeVisadoSchema = z.object({
  tipoTrabajo: TipoTrabajoSchema,
  semaforo: SemaforoSchema,
  resumen: z.string(),
  archivos: z.array(ArchivoResumenSchema),
  apartados: z.array(ApartadoComprobadoSchema),
  requisitosFormales: z.array(RequisitoFormalSchema),
  datosIdentificativos: DatosIdentificativosSchema,
  avisos: z.array(z.string()),
  descargo: z.literal(DESCARGO_INFORME),
});
export type InformeVisado = z.infer<typeof InformeVisadoSchema>;

/**
 * Semáforo determinista (nunca lo decide el modelo):
 * - rojo: falta un apartado obligatorio o se incumple un requisito bloqueante;
 * - ámbar: hay apartados obligatorios dudosos, requisitos dudosos o advertencias incumplidas;
 * - verde: en el resto de casos. Los requisitos informativos y los apartados condicionales no penalizan.
 */
export function calcularSemaforo(apartados: ApartadoComprobado[], requisitos: RequisitoFormal[]): Semaforo {
  const obligatorios = apartados.filter((a) => a.obligatoriedad === 'obligatorio');
  const relevantes = requisitos.filter((r) => r.gravedad !== 'informativo');

  const rojo =
    obligatorios.some((a) => a.estado === 'ausente') ||
    relevantes.some((r) => r.gravedad === 'bloqueante' && r.estado === 'incumple');
  if (rojo) return 'rojo';

  const ambar =
    obligatorios.some((a) => a.estado === 'dudoso') ||
    relevantes.some((r) => r.estado === 'dudoso' || r.estado === 'incumple');
  return ambar ? 'ambar' : 'verde';
}
