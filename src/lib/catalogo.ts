import type { DocumentoProyecto, Obligatoriedad, TipoTrabajo } from './visado-schema';

/**
 * Catálogo normalizado de apartados y ficheros exigibles por tipo de trabajo.
 * Fuente: «Normas de Presentación» del COAJ (src/data/normativa/NORMAS-PRESENTACION-VISADO-COAJ.md),
 * basadas en el Anejo I de la Parte I del CTE, la LOE y la Normativa Común de Visado del CSCAE.
 * Los apartados marcados con asterisco (*) en las Normas son los mínimos del Proyecto Básico.
 */

export interface ApartadoExigible {
  id: string;
  nombre: string;
  documento: DocumentoProyecto;
  obligatoriedad: Obligatoriedad;
  /** Fichero en el que las Normas COAJ ubican el apartado. */
  ficheroSugerido: string;
  referencia: string;
  /** Términos para localizar el apartado en el PDF y recuperar su fragmento normativo. */
  palabrasClave: string[];
}

export interface FicheroExigible {
  id: string;
  nombre: string;
  documento: DocumentoProyecto;
  /** Patrón sobre el nombre del fichero en mayúsculas y sin el sufijo de reparo _R1, _R2… */
  patron: RegExp;
  obligatoriedad: Obligatoriedad;
  referencia: string;
}

type Def = Omit<ApartadoExigible, 'obligatoriedad'> & { obligatoriedad?: Obligatoriedad };

const ap = (d: Def): ApartadoExigible => ({ obligatoriedad: 'obligatorio', ...d });

const M01 = 'M01_MEMORIA DESCRIPTIVA.pdf';
const M02 = 'M02_MEMORIA CONSTRUCTIVA.pdf';
const M03 = 'M03_CUMPLIMIENTO DEL CTE.pdf';
const M04 = 'M04_CUMPLIMIENTO DE OTROS REGLAMENTOS Y DISPOSICIONES.pdf';
const M05 = 'M05_ANEJOS A MEMORIA.pdf';
const PL = 'PL_PLANOS.pdf';
const P = 'P_PLIEGO DE CONDICIONES.pdf';
const MP = 'MP_MEDICIONES Y PRESUPUESTO.pdf';

// ── Edificación dentro del ámbito de la LOE (Normas COAJ §1.1) ────────────────────────────

const R11 = 'Normas COAJ §1.1';

/** Apartados con asterisco: contenido mínimo del Proyecto Básico. */
const LOE_BASICO: ApartadoExigible[] = [
  ap({ id: 'm01_agentes', nombre: 'Agentes (promotor, proyectista, otros técnicos)', documento: 'memoria', ficheroSugerido: M01, referencia: `${R11}.A M01`, palabrasClave: ['agentes', 'promotor', 'proyectista'] }),
  ap({ id: 'm01_informacion_previa', nombre: 'Información previa', documento: 'memoria', ficheroSugerido: M01, referencia: `${R11}.A M01`, palabrasClave: ['información previa', 'antecedentes', 'condicionantes', 'emplazamiento', 'normativa urbanística'] }),
  ap({ id: 'm01_ficha_urbanistica', nombre: 'Ficha Técnica Urbanística y certificado de cumplimiento', documento: 'memoria', ficheroSugerido: M01, referencia: `${R11}.A M01 y Normas COAJ §8.B`, palabrasClave: ['ficha técnica urbanística', 'ficha urbanística', 'circunstancias urbanísticas'] }),
  ap({ id: 'm01_descripcion_proyecto', nombre: 'Descripción del proyecto', documento: 'memoria', ficheroSugerido: M01, referencia: `${R11}.A M01`, palabrasClave: ['descripción del proyecto', 'programa de necesidades', 'uso característico', 'descripción general del edificio'] }),
  ap({ id: 'm01_cuadro_superficies', nombre: 'Cuadro de superficies útiles y construidas', documento: 'memoria', ficheroSugerido: M01, referencia: 'Normas COAJ §8.C', palabrasClave: ['cuadro de superficies', 'superficie útil', 'superficie construida', 'superficies útiles'] }),
  ap({ id: 'm01_prestaciones', nombre: 'Prestaciones del edificio', documento: 'memoria', ficheroSugerido: M01, referencia: `${R11}.A M01`, palabrasClave: ['prestaciones del edificio', 'requisitos básicos', 'limitaciones de uso'] }),
  ap({ id: 'm02_sustentacion', nombre: 'Sustentación del edificio', documento: 'memoria', ficheroSugerido: M02, referencia: `${R11}.A M02`, palabrasClave: ['sustentación del edificio', 'características del suelo', 'cimentación'] }),
  ap({ id: 'm03_db_si', nombre: 'Seguridad en caso de incendio (DB-SI)', documento: 'memoria', ficheroSugerido: M03, referencia: `${R11}.A M03`, palabrasClave: ['DB-SI', 'seguridad en caso de incendio'] }),
  ap({ id: 'pl_situacion', nombre: 'Plano de situación', documento: 'planos', ficheroSugerido: PL, referencia: `${R11}.B`, palabrasClave: ['situación', 'plano de situación'] }),
  ap({ id: 'pl_emplazamiento', nombre: 'Plano de emplazamiento', documento: 'planos', ficheroSugerido: PL, referencia: `${R11}.B`, palabrasClave: ['emplazamiento', 'plano de emplazamiento'] }),
  ap({ id: 'pl_urbanizacion', nombre: 'Plano de urbanización', documento: 'planos', ficheroSugerido: PL, referencia: `${R11}.B`, palabrasClave: ['urbanización', 'plano de urbanización'] }),
  ap({ id: 'pl_plantas_generales', nombre: 'Plantas generales', documento: 'planos', ficheroSugerido: PL, referencia: `${R11}.B`, palabrasClave: ['planta baja', 'plantas generales', 'planta primera', 'distribución'] }),
  ap({ id: 'pl_cubiertas', nombre: 'Plano de cubiertas', documento: 'planos', ficheroSugerido: PL, referencia: `${R11}.B`, palabrasClave: ['cubierta', 'planta de cubiertas'] }),
  ap({ id: 'pl_alzados_secciones', nombre: 'Planos de alzados y secciones', documento: 'planos', ficheroSugerido: PL, referencia: `${R11}.B`, palabrasClave: ['alzado', 'sección', 'alzados y secciones'] }),
];

const LOE_PRESUPUESTO_APROXIMADO = ap({ id: 'mp_presupuesto_aproximado', nombre: 'Presupuesto aproximado por capítulos', documento: 'mediciones_presupuesto', ficheroSugerido: MP, referencia: `${R11}.D`, palabrasClave: ['presupuesto aproximado', 'valoración aproximada', 'ejecución material'] });

/** Apartados adicionales de la fase de Proyecto de Ejecución. */
const LOE_EJECUCION: ApartadoExigible[] = [
  ap({ id: 'm02_sistema_estructural', nombre: 'Sistema estructural', documento: 'memoria', ficheroSugerido: M02, referencia: `${R11}.A M02`, palabrasClave: ['sistema estructural', 'bases de cálculo'] }),
  ap({ id: 'm02_sistema_envolvente', nombre: 'Sistema envolvente', documento: 'memoria', ficheroSugerido: M02, referencia: `${R11}.A M02`, palabrasClave: ['sistema envolvente', 'envolvente'] }),
  ap({ id: 'm02_sistema_compartimentacion', nombre: 'Sistema de compartimentación', documento: 'memoria', ficheroSugerido: M02, referencia: `${R11}.A M02`, palabrasClave: ['compartimentación'] }),
  ap({ id: 'm02_sistema_acabados', nombre: 'Sistema de acabados', documento: 'memoria', ficheroSugerido: M02, referencia: `${R11}.A M02`, palabrasClave: ['sistema de acabados', 'acabados'] }),
  ap({ id: 'm02_sistema_instalaciones', nombre: 'Sistema de acondicionamiento, instalaciones y servicios', documento: 'memoria', ficheroSugerido: M02, referencia: `${R11}.A M02`, palabrasClave: ['acondicionamiento', 'instalaciones y servicios', 'instalaciones'] }),
  ap({ id: 'm02_equipamiento', nombre: 'Equipamiento', documento: 'memoria', ficheroSugerido: M02, referencia: `${R11}.A M02`, palabrasClave: ['equipamiento'] }),
  ap({ id: 'm03_db_se', nombre: 'Seguridad estructural (DB-SE)', documento: 'memoria', ficheroSugerido: M03, referencia: `${R11}.A M03`, palabrasClave: ['DB-SE', 'seguridad estructural'] }),
  ap({ id: 'm03_db_sua', nombre: 'Seguridad de utilización y accesibilidad (DB-SUA)', documento: 'memoria', ficheroSugerido: M03, referencia: `${R11}.A M03`, palabrasClave: ['DB-SUA', 'seguridad de utilización'] }),
  ap({ id: 'm03_db_hs', nombre: 'Salubridad (DB-HS)', documento: 'memoria', ficheroSugerido: M03, referencia: `${R11}.A M03`, palabrasClave: ['DB-HS', 'salubridad'] }),
  ap({ id: 'm03_db_hr', nombre: 'Protección frente al ruido (DB-HR)', documento: 'memoria', ficheroSugerido: M03, referencia: `${R11}.A M03`, palabrasClave: ['DB-HR', 'protección frente al ruido', 'protección contra el ruido'] }),
  ap({ id: 'm03_db_he', nombre: 'Ahorro de energía (DB-HE)', documento: 'memoria', ficheroSugerido: M03, referencia: `${R11}.A M03`, palabrasClave: ['DB-HE', 'ahorro de energía'] }),
  ap({ id: 'm04_otros_reglamentos', nombre: 'Cumplimiento de otros reglamentos y disposiciones', documento: 'memoria', ficheroSugerido: M04, referencia: `${R11}.A M04`, palabrasClave: ['otros reglamentos', 'disposiciones'] }),
  ap({ id: 'm05_seguridad_salud', nombre: 'Estudio de Seguridad y Salud o Estudio Básico', documento: 'memoria', ficheroSugerido: M05, referencia: `${R11}.A M05 y §1.1.D`, palabrasClave: ['estudio de seguridad y salud', 'estudio básico de seguridad'] }),
  ap({ id: 'm05_control_calidad', nombre: 'Plan de Control de Calidad', documento: 'memoria', ficheroSugerido: M05, referencia: `${R11}.A M05 y §1.1.D`, palabrasClave: ['plan de control de calidad', 'control de calidad'] }),
  ap({ id: 'm05_gestion_residuos', nombre: 'Estudio de Gestión de Residuos', documento: 'memoria', ficheroSugerido: M05, referencia: `${R11}.D y Normas COAJ §6`, palabrasClave: ['gestión de residuos', 'estudio de gestión de residuos'] }),
  ap({ id: 'm05_normativa_obligado', nombre: 'Normativa de obligado cumplimiento', documento: 'memoria', ficheroSugerido: M05, referencia: `${R11}.A M05`, obligatoriedad: 'condicional', palabrasClave: ['normativa de obligado cumplimiento'] }),
  ap({ id: 'm05_manual_uso', nombre: 'Manual o instrucciones de uso y mantenimiento', documento: 'memoria', ficheroSugerido: M05, referencia: `${R11}.A M05 y Normas COAJ §7.A`, obligatoriedad: 'condicional', palabrasClave: ['manual de uso', 'uso y mantenimiento', 'instrucciones de uso'] }),
  ap({ id: 'm05_calculo_estructura', nombre: 'Anejo de cálculo de la estructura', documento: 'memoria', ficheroSugerido: M05, referencia: `${R11}.A M05`, obligatoriedad: 'condicional', palabrasClave: ['cálculo de la estructura', 'memoria de cálculo'] }),
  ap({ id: 'm05_eficiencia_energetica', nombre: 'Eficiencia energética / Certificado de Eficiencia Energética', documento: 'memoria', ficheroSugerido: M05, referencia: `${R11}.A M05`, obligatoriedad: 'condicional', palabrasClave: ['eficiencia energética', 'certificado de eficiencia'] }),
  ap({ id: 'm05_geotecnico', nombre: 'Información geotécnica', documento: 'memoria', ficheroSugerido: M05, referencia: `${R11}.A M05`, obligatoriedad: 'condicional', palabrasClave: ['geotécnico', 'información geotécnica'] }),
  ap({ id: 'm05_accesibilidad', nombre: 'Cumplimiento de la normativa de accesibilidad (D. 293/2009)', documento: 'memoria', ficheroSugerido: M05, referencia: `${R11}.A M05`, obligatoriedad: 'condicional', palabrasClave: ['accesibilidad', '293/2009'] }),
  ap({ id: 'm05_ict', nombre: 'Infraestructura Común de Telecomunicaciones (ICT)', documento: 'memoria', ficheroSugerido: M05, referencia: `${R11}.A M05`, obligatoriedad: 'condicional', palabrasClave: ['ICT', 'telecomunicaciones'] }),
  ap({ id: 'pl_estructura', nombre: 'Planos de estructura', documento: 'planos', ficheroSugerido: PL, referencia: `${R11}.B`, palabrasClave: ['estructura', 'cimentación', 'forjado'] }),
  ap({ id: 'pl_instalaciones', nombre: 'Planos de instalaciones', documento: 'planos', ficheroSugerido: PL, referencia: `${R11}.B`, palabrasClave: ['instalaciones', 'fontanería', 'electricidad', 'saneamiento'] }),
  ap({ id: 'pl_definicion_constructiva', nombre: 'Planos de definición constructiva', documento: 'planos', ficheroSugerido: PL, referencia: `${R11}.B`, palabrasClave: ['detalles constructivos', 'definición constructiva', 'detalle'] }),
  ap({ id: 'pl_memorias_graficas', nombre: 'Memorias gráficas (carpintería, cerrajería…)', documento: 'planos', ficheroSugerido: PL, referencia: `${R11}.B`, palabrasClave: ['carpintería', 'cerrajería', 'memoria gráfica'] }),
  ...pliegoCompleto(R11 + '.C'),
  ap({ id: 'mp_mediciones_partidas', nombre: 'Mediciones y presupuesto por partidas agrupadas en capítulos', documento: 'mediciones_presupuesto', ficheroSugerido: MP, referencia: `${R11}.D`, palabrasClave: ['mediciones', 'partidas', 'capítulo'] }),
  ap({ id: 'mp_presupuesto_seguridad_salud', nombre: 'Presupuesto del Estudio de Seguridad y Salud', documento: 'mediciones_presupuesto', ficheroSugerido: MP, referencia: `${R11}.D`, palabrasClave: ['seguridad y salud'] }),
  ap({ id: 'mp_presupuesto_control_calidad', nombre: 'Presupuesto del Control de Calidad', documento: 'mediciones_presupuesto', ficheroSugerido: MP, referencia: `${R11}.D`, palabrasClave: ['control de calidad'] }),
  ap({ id: 'mp_presupuesto_residuos', nombre: 'Presupuesto del Estudio de Gestión de Residuos', documento: 'mediciones_presupuesto', ficheroSugerido: MP, referencia: `${R11}.D`, palabrasClave: ['gestión de residuos'] }),
  ap({ id: 'mp_resumen_capitulos', nombre: 'Resumen por capítulos (ejecución material y contrata)', documento: 'mediciones_presupuesto', ficheroSugerido: MP, referencia: `${R11}.D`, palabrasClave: ['resumen de presupuesto', 'resumen por capítulos', 'ejecución material', 'contrata'] }),
];

function pliegoCompleto(referencia: string): ApartadoExigible[] {
  const base = { documento: 'pliego' as const, ficheroSugerido: P, referencia };
  return [
    ap({ ...base, id: 'p_disposiciones_generales', nombre: 'Pliego de cláusulas administrativas: disposiciones generales', palabrasClave: ['disposiciones generales', 'cláusulas administrativas'] }),
    ap({ ...base, id: 'p_disposiciones_facultativas', nombre: 'Pliego de cláusulas administrativas: disposiciones facultativas', palabrasClave: ['disposiciones facultativas'] }),
    ap({ ...base, id: 'p_disposiciones_economicas', nombre: 'Pliego de cláusulas administrativas: disposiciones económicas', palabrasClave: ['disposiciones económicas'] }),
    ap({ ...base, id: 'p_prescripciones_materiales', nombre: 'Pliego técnico: prescripciones sobre los materiales', palabrasClave: ['prescripciones sobre los materiales', 'condiciones técnicas particulares'] }),
    ap({ ...base, id: 'p_prescripciones_ejecucion', nombre: 'Pliego técnico: prescripciones en cuanto a la ejecución por unidades de obra', palabrasClave: ['ejecución por unidades de obra', 'unidades de obra'] }),
    ap({ ...base, id: 'p_verificaciones_edificio_terminado', nombre: 'Pliego técnico: prescripciones sobre verificaciones en el edificio terminado', palabrasClave: ['verificaciones en el edificio terminado', 'edificio terminado'] }),
  ];
}

// ── Edificación fuera del ámbito de la LOE (Normas COAJ §1.2) ─────────────────────────────

const R12 = 'Normas COAJ §1.2';
const NO_LOE: ApartadoExigible[] = [
  ...LOE_BASICO.filter((a) => a.id.startsWith('m01_') && a.id !== 'm01_prestaciones').map((a) => ({ ...a, referencia: a.referencia.replace(R11, R12) })),
  ap({ id: 'm02_justificacion_dbs', nombre: 'Justificación de los DB del CTE de aplicación o causa de su no aplicación', documento: 'memoria', ficheroSugerido: M02, referencia: `${R12}.A M02`, palabrasClave: ['documentos básicos', 'no es de aplicación', 'CTE'] }),
  ap({ id: 'm03_cumplimiento_cte', nombre: 'Cumplimiento del CTE (solo DB de aplicación)', documento: 'memoria', ficheroSugerido: M03, referencia: `${R12}.A M03`, palabrasClave: ['cumplimiento del CTE', 'exigencias básicas'] }),
  ap({ id: 'pl_situacion', nombre: 'Plano de situación', documento: 'planos', ficheroSugerido: PL, referencia: `${R12}.B`, palabrasClave: ['situación'] }),
  ap({ id: 'pl_emplazamiento', nombre: 'Plano de emplazamiento', documento: 'planos', ficheroSugerido: PL, referencia: `${R12}.B`, palabrasClave: ['emplazamiento'] }),
  ap({ id: 'pl_plantas_generales', nombre: 'Plantas generales', documento: 'planos', ficheroSugerido: PL, referencia: `${R12}.B`, palabrasClave: ['planta', 'distribución'] }),
  ap({ id: 'pl_alzados_secciones', nombre: 'Planos de alzados y secciones', documento: 'planos', ficheroSugerido: PL, referencia: `${R12}.B`, palabrasClave: ['alzado', 'sección'] }),
  ...pliegoCompleto(`${R12}.C`),
  ap({ id: 'mp_mediciones_partidas', nombre: 'Desarrollo por partidas agrupadas en capítulos', documento: 'mediciones_presupuesto', ficheroSugerido: MP, referencia: `${R12}.D`, palabrasClave: ['mediciones', 'partidas'] }),
  ap({ id: 'mp_resumen_capitulos', nombre: 'Resumen por capítulos (ejecución material y contrata)', documento: 'mediciones_presupuesto', ficheroSugerido: MP, referencia: `${R12}.D`, palabrasClave: ['resumen', 'ejecución material', 'contrata'] }),
  ap({ id: 'mp_presupuesto_seguridad_salud', nombre: 'Presupuesto del Estudio de Seguridad y Salud', documento: 'mediciones_presupuesto', ficheroSugerido: MP, referencia: `${R12}.D`, palabrasClave: ['seguridad y salud'] }),
  ap({ id: 'mp_presupuesto_control_calidad', nombre: 'Presupuesto del Control de Calidad (cuando proceda)', documento: 'mediciones_presupuesto', ficheroSugerido: MP, referencia: `${R12}.D`, obligatoriedad: 'condicional', palabrasClave: ['control de calidad'] }),
  ap({ id: 'mp_presupuesto_residuos', nombre: 'Estudio de Gestión de Residuos (cuando proceda)', documento: 'mediciones_presupuesto', ficheroSugerido: MP, referencia: `${R12}.D`, obligatoriedad: 'condicional', palabrasClave: ['gestión de residuos'] }),
];

// ── Demolición (Normas COAJ §1.3) ──────────────────────────────────────────────────────────

const R13 = 'Normas COAJ §1.3';
const M02_DEMOLICION = 'M02_MEMORIA DE DEMOLICION.pdf';
const DEMOLICION: ApartadoExigible[] = [
  ap({ id: 'm01_agentes', nombre: 'Datos generales (promotor, proyectista, otros técnicos, identificación del proyecto)', documento: 'memoria', ficheroSugerido: M01, referencia: `${R13}.A M01`, palabrasClave: ['datos generales', 'promotor', 'proyectista'] }),
  ap({ id: 'm01_emplazamiento', nombre: 'Datos de emplazamiento', documento: 'memoria', ficheroSugerido: M01, referencia: `${R13}.A M01`, palabrasClave: ['emplazamiento', 'parcela'] }),
  ap({ id: 'm01_ficha_urbanistica', nombre: 'Declaración de condiciones urbanísticas (ficha urbanística y protección)', documento: 'memoria', ficheroSugerido: M01, referencia: `${R13}.A M01 y Normas COAJ §8.B`, palabrasClave: ['ficha urbanística', 'condiciones urbanísticas', 'protección'] }),
  ap({ id: 'm01_descripcion', nombre: 'Descripción de la edificación a demoler', documento: 'memoria', ficheroSugerido: M01, referencia: `${R13}.A M01`, palabrasClave: ['descripción', 'edificio', 'derribar'] }),
  ap({ id: 'm01_cuadro_superficies', nombre: 'Cuadro de superficies (desglose de la demolición)', documento: 'memoria', ficheroSugerido: M01, referencia: 'Normas COAJ §8.C', palabrasClave: ['cuadro de superficies', 'superficie construida'] }),
  ap({ id: 'm02_procedimiento_demolicion', nombre: 'Procedimiento de demolición y medidas de seguridad respecto a colindantes', documento: 'memoria', ficheroSugerido: M02_DEMOLICION, referencia: `${R13}.A M02`, palabrasClave: ['procedimiento de demolición', 'derribo', 'colindantes'] }),
  ap({ id: 'fotografias', nombre: 'Documentación fotográfica del edificio a demoler', documento: 'memoria', ficheroSugerido: `${M01} o ${PL}`, referencia: `${R13}.C`, palabrasClave: ['fotografía', 'reportaje fotográfico', 'documentación fotográfica'] }),
  ap({ id: 'pl_situacion', nombre: 'Plano de situación', documento: 'planos', ficheroSugerido: PL, referencia: `${R13}.B`, palabrasClave: ['situación'] }),
  ap({ id: 'pl_emplazamiento', nombre: 'Plano de emplazamiento', documento: 'planos', ficheroSugerido: PL, referencia: `${R13}.B`, palabrasClave: ['emplazamiento'] }),
  ap({ id: 'pl_descriptivos', nombre: 'Planos descriptivos acotados (plantas, cubiertas, alzados y sección)', documento: 'planos', ficheroSugerido: PL, referencia: `${R13}.B`, palabrasClave: ['planta', 'alzado', 'sección', 'cubierta'] }),
  ap({ id: 'p_pliego_derribo', nombre: 'Pliego de condiciones generales y particulares del derribo', documento: 'pliego', ficheroSugerido: P, referencia: `${R13}.D`, palabrasClave: ['pliego de condiciones', 'derribo'] }),
  ap({ id: 'mp_mediciones_derribo', nombre: 'Mediciones de la edificación a derribar', documento: 'mediciones_presupuesto', ficheroSugerido: MP, referencia: `${R13}.E`, palabrasClave: ['mediciones', 'derribo', 'demolición'] }),
  ap({ id: 'mp_presupuesto_partidas', nombre: 'Presupuesto por partidas de la ejecución del derribo', documento: 'mediciones_presupuesto', ficheroSugerido: MP, referencia: `${R13}.E`, palabrasClave: ['presupuesto', 'partidas'] }),
  ap({ id: 'mp_resumen_capitulos', nombre: 'Resumen de presupuesto por capítulos', documento: 'mediciones_presupuesto', ficheroSugerido: MP, referencia: `${R13}.E`, palabrasClave: ['resumen', 'capítulos'] }),
  ap({ id: 'mp_capitulo_seguridad_salud', nombre: 'Capítulo separado de Seguridad y Salud', documento: 'mediciones_presupuesto', ficheroSugerido: MP, referencia: `${R13}.E`, palabrasClave: ['seguridad y salud'] }),
  ap({ id: 'mp_capitulo_residuos', nombre: 'Capítulo separado de Gestión de Residuos', documento: 'mediciones_presupuesto', ficheroSugerido: MP, referencia: `${R13}.E`, palabrasClave: ['gestión de residuos'] }),
  ap({ id: 'o_seguridad_salud', nombre: 'Estudio o Estudio Básico de Seguridad y Salud', documento: 'otros', ficheroSugerido: 'O_ESTUDIO DE SEGURIDAD Y SALUD.pdf', referencia: `${R13}.F`, palabrasClave: ['estudio de seguridad y salud', 'estudio básico'] }),
  ap({ id: 'o_gestion_residuos', nombre: 'Gestión de residuos de demolición', documento: 'otros', ficheroSugerido: 'O_GESTION DE RESIDUOS.pdf', referencia: `${R13}.F`, palabrasClave: ['gestión de residuos', 'residuos de demolición'] }),
];

// ── Legalización (Normas COAJ §1.4, contenido orientativo) ───────────────────────────────

const R14 = 'Normas COAJ §1.4';
const M02_LEGALIZACION = 'M02_MEMORIA DE LEGALIZACION.pdf';
const LEGALIZACION: ApartadoExigible[] = [
  ap({ id: 'm01_agentes', nombre: 'Datos generales y objeto del proyecto de legalización', documento: 'memoria', ficheroSugerido: M01, referencia: `${R14}.A M01`, palabrasClave: ['datos generales', 'promotor', 'objeto'] }),
  ap({ id: 'm01_emplazamiento', nombre: 'Datos de emplazamiento', documento: 'memoria', ficheroSugerido: M01, referencia: `${R14}.A M01`, palabrasClave: ['emplazamiento', 'parcela'] }),
  ap({ id: 'm01_ficha_urbanistica', nombre: 'Declaración de condiciones urbanísticas (ficha urbanística)', documento: 'memoria', ficheroSugerido: M01, referencia: `${R14}.A M01 y Normas COAJ §8.B`, palabrasClave: ['ficha urbanística', 'planeamiento'] }),
  ap({ id: 'm01_descripcion', nombre: 'Descripción del edificio y año estimado de finalización', documento: 'memoria', ficheroSugerido: M01, referencia: `${R14}.A M01`, palabrasClave: ['descripción del edificio', 'año', 'finalización', 'finalizado'] }),
  ap({ id: 'm01_cuadro_superficies', nombre: 'Cuadro de superficies (ámbito objeto de legalización)', documento: 'memoria', ficheroSugerido: M01, referencia: 'Normas COAJ §8.C', palabrasClave: ['cuadro de superficies', 'superficie'] }),
  ap({ id: 'm01_anejo_fotografico', nombre: 'Anejo fotográfico del estado del edificio', documento: 'memoria', ficheroSugerido: M01, referencia: `${R14}.A M01`, obligatoriedad: 'condicional', palabrasClave: ['fotográfico', 'fotografía'] }),
  ap({ id: 'm02_obras_ejecutadas', nombre: 'Descripción de las obras ejecutadas («según se observa»)', documento: 'memoria', ficheroSugerido: M02_LEGALIZACION, referencia: `${R14}.A M02`, palabrasClave: ['obras ejecutadas', 'según se observa'] }),
  ap({ id: 'm02_cumplimiento_cte', nombre: 'Justificación de las exigencias del CTE de aplicación y de las no aplicables', documento: 'memoria', ficheroSugerido: M02_LEGALIZACION, referencia: `${R14}.A M02`, palabrasClave: ['CTE', 'documentos básicos', 'no resulta de aplicación'] }),
  ap({ id: 'm02_otros_reglamentos', nombre: 'Justificación de uso, accesibilidad y otros reglamentos', documento: 'memoria', ficheroSugerido: M02_LEGALIZACION, referencia: `${R14}.A M02`, palabrasClave: ['accesibilidad', 'reglamentos'] }),
  ap({ id: 'pl_situacion', nombre: 'Plano de situación', documento: 'planos', ficheroSugerido: PL, referencia: `${R14}.B`, palabrasClave: ['situación'] }),
  ap({ id: 'pl_emplazamiento', nombre: 'Plano de emplazamiento', documento: 'planos', ficheroSugerido: PL, referencia: `${R14}.B`, palabrasClave: ['emplazamiento'] }),
  ap({ id: 'pl_legalizacion', nombre: 'Planos de legalización acotados (plantas, cubiertas, alzados y sección)', documento: 'planos', ficheroSugerido: PL, referencia: `${R14}.B`, palabrasClave: ['planta', 'alzado', 'sección', 'legalización'] }),
  ap({ id: 'pl_esquemas_instalaciones', nombre: 'Esquemas de instalaciones, estructura y cimentación', documento: 'planos', ficheroSugerido: PL, referencia: `${R14}.B`, obligatoriedad: 'condicional', palabrasClave: ['esquema', 'instalaciones', 'estructura'] }),
  ap({ id: 'mp_valoracion', nombre: 'Mediciones y valoración por unidades de obra y/o resumen por capítulos', documento: 'mediciones_presupuesto', ficheroSugerido: MP, referencia: `${R14}.D`, palabrasClave: ['mediciones', 'valoración', 'resumen'] }),
];

const CATALOGO: Record<TipoTrabajo, ApartadoExigible[]> = {
  edificacion_loe_basico: [...LOE_BASICO, LOE_PRESUPUESTO_APROXIMADO],
  edificacion_loe_ejecucion: [...LOE_BASICO, ...LOE_EJECUCION],
  edificacion_loe_basico_ejecucion: [...LOE_BASICO, ...LOE_EJECUCION],
  edificacion_no_loe: NO_LOE,
  demolicion: DEMOLICION,
  legalizacion: LEGALIZACION,
};

export function apartadosExigibles(tipo: TipoTrabajo): ApartadoExigible[] {
  return CATALOGO[tipo];
}

// ── Ficheros exigibles (nomenclatura de las Normas COAJ §1–§4) ────────────────────────────

const f = (
  id: string,
  nombre: string,
  documento: DocumentoProyecto,
  patron: RegExp,
  referencia: string,
  obligatoriedad: Obligatoriedad = 'obligatorio',
): FicheroExigible => ({ id, nombre, documento, patron, referencia, obligatoriedad });

const TRAMITACION: FicheroExigible[] = [
  f('d_comunicacion_encargo', 'D_COMUNICACION ENCARGO PROFESIONAL.pdf', 'tramitacion', /^D_.*ENCARGO/, 'Normas COAJ §3.A'),
  f('d_seguro_rc', 'D_DECLARACION SEGURO RC OBRA CONCRETA.pdf', 'tramitacion', /^D_.*SEGURO/, 'Normas COAJ §3.B'),
];

const F_M01 = f('m01', M01, 'memoria', /^M01_/, 'Normas COAJ §1 A');
const F_PL = f('pl', 'PL_*.pdf (PL_PLANOS.pdf, PL_BASICO.pdf…)', 'planos', /^PL_/, 'Normas COAJ §1 B');
const F_P = f('p_pliego', P, 'pliego', /^P_/, 'Normas COAJ §1 C');
const F_MP = f('mp', MP, 'mediciones_presupuesto', /^MP_/, 'Normas COAJ §1 D');

const FICHEROS: Record<TipoTrabajo, FicheroExigible[]> = {
  edificacion_loe_basico: [
    ...TRAMITACION, F_M01,
    f('m02', M02, 'memoria', /^M02_/, `${R11}.A`),
    f('m03', M03, 'memoria', /^M03_/, `${R11}.A`),
    F_PL, F_MP,
  ],
  edificacion_loe_ejecucion: [],
  edificacion_loe_basico_ejecucion: [
    ...TRAMITACION, F_M01,
    f('m02', M02, 'memoria', /^M02_/, `${R11}.A`),
    f('m03', M03, 'memoria', /^M03_/, `${R11}.A`),
    f('m04', M04, 'memoria', /^M04_/, `${R11}.A`),
    f('m05', M05, 'memoria', /^M05_/, `${R11}.A`),
    F_PL, F_P, F_MP,
  ],
  edificacion_no_loe: [
    ...TRAMITACION, F_M01,
    f('m02', M02, 'memoria', /^M02_/, `${R12}.A`),
    f('m03', M03, 'memoria', /^M03_/, `${R12}.A`),
    f('m04', 'M04_ANEJOS A MEMORIA.pdf', 'memoria', /^M04_/, `${R12}.A`, 'condicional'),
    F_PL, F_P, F_MP,
  ],
  demolicion: [
    ...TRAMITACION, F_M01,
    f('m02', M02_DEMOLICION, 'memoria', /^M02_/, `${R13}.A`),
    F_PL, F_P, F_MP,
    f('o_seguridad_salud', 'O_ESTUDIO DE SEGURIDAD Y SALUD.pdf', 'otros', /^O_.*SEGURIDAD/, `${R13}.F`),
    f('o_gestion_residuos', 'O_GESTION DE RESIDUOS.pdf', 'otros', /^O_.*RESIDUOS/, `${R13}.F`),
  ],
  legalizacion: [
    ...TRAMITACION, F_M01,
    f('m02', M02_LEGALIZACION, 'memoria', /^M02_/, `${R14}.A`),
    F_PL, F_MP,
  ],
};
FICHEROS.edificacion_loe_ejecucion = [
  ...FICHEROS.edificacion_loe_basico_ejecucion,
  f('o_proyecto_basico', 'O_PROYECTO BASICO.pdf', 'otros', /^O_.*BASICO/, 'Normas COAJ §4'),
];

export function ficherosExigibles(tipo: TipoTrabajo): FicheroExigible[] {
  return FICHEROS[tipo];
}

/** Documentos que «NO PROCEDE» presentar en legalización (Normas COAJ §1.4.C y §1.4.E). */
export const NO_PROCEDE_LEGALIZACION: { patron: RegExp; motivo: string }[] = [
  { patron: /^P_/, motivo: 'Pliego de condiciones' },
  { patron: /SEGURIDAD Y SALUD/, motivo: 'Estudio de Seguridad y Salud' },
  { patron: /CONTROL DE CALIDAD/, motivo: 'Plan de Control de Calidad' },
  { patron: /GESTION DE RESIDUOS|GESTIÓN DE RESIDUOS/, motivo: 'Estudio de Gestión de Residuos' },
];
