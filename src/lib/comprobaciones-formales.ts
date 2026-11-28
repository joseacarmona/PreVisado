import { ficherosExigibles, NO_PROCEDE_LEGALIZACION } from './catalogo';
import type { RequisitoFormal, TipoTrabajo } from './visado-schema';

/**
 * Comprobaciones formales deterministas (sin IA) sobre los ficheros del expediente.
 * Fuente: «Normas de Presentación» del COAJ (src/data/normativa/NORMAS-PRESENTACION-VISADO-COAJ.md).
 * Alcance estricto: corrección formal e integridad documental; nunca valoraciones técnicas.
 */

export interface PaginaTexto {
  numero: number;
  texto: string;
}

export interface ArchivoAnalizable {
  nombre: string;
  tamanoBytes: number;
  conTexto: boolean;
  firmaDetectada: boolean;
  paginas: PaginaTexto[];
}

/** Tamaño máximo por archivo: 18 MB (Normas COAJ §2.1). */
export const TAMANO_MAXIMO_BYTES = 18 * 1024 * 1024;

const PREFIJOS_VALIDOS = /^(M\d{2}|PL|P|MP|O|D)_/;
const CARACTERES_PERMITIDOS = /^[A-Z0-9ÁÉÍÓÚÜÑ _-]+$/;
const DOCUMENTO_ESCRITO = /^(M\d{2}|P|MP)_/;
const PAGINAS_BUSQUEDA_INDICE = 5;

/** Elimina tildes y diacríticos para comparaciones insensibles a acentos. */
function sinTildes(texto: string): string {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

/** Nombre en mayúsculas, sin extensión .pdf y sin el sufijo de reparo _R1, _R2… */
function nombreNormalizado(nombre: string): string {
  return nombre
    .trim()
    .toUpperCase()
    .replace(/\.PDF$/, '')
    .replace(/_R\d+$/, '');
}

function listar(nombres: string[]): string {
  return nombres.join(', ');
}

/** Comprueba la denominación de un fichero según las Normas COAJ §2.2. */
export function comprobarNomenclatura(nombre: string): { valido: boolean; motivo?: string } {
  const recortado = nombre.trim();
  const coincidencia = /^(.*)\.([^.]+)$/.exec(recortado);
  if (!coincidencia || coincidencia[2].toLowerCase() !== 'pdf') {
    return { valido: false, motivo: 'La extensión del archivo debe ser .pdf.' };
  }
  const base = coincidencia[1];
  if (base !== base.toUpperCase()) {
    return { valido: false, motivo: 'El nombre debe estar escrito íntegramente en mayúsculas.' };
  }
  if (!CARACTERES_PERMITIDOS.test(base)) {
    return {
      valido: false,
      motivo: 'El nombre contiene símbolos no admitidos (solo letras, números, espacios, guion y guion bajo).',
    };
  }
  if (!PREFIJOS_VALIDOS.test(base)) {
    return {
      valido: false,
      motivo: 'El nombre no empieza por un prefijo reconocido (M01_…M05_, PL_, P_, MP_, O_, D_).',
    };
  }
  return { valido: true };
}

function comprobarFicherosExigibles(tipo: TipoTrabajo, archivos: ArchivoAnalizable[]): RequisitoFormal[] {
  const normalizados = archivos.map((a) => ({ nombre: a.nombre, clave: nombreNormalizado(a.nombre) }));
  return ficherosExigibles(tipo).map((fichero) => {
    const encontrado = normalizados.find((a) => fichero.patron.test(a.clave));
    const descripcion = `Fichero exigido: ${fichero.nombre}`;
    if (encontrado) {
      return {
        id: `fichero_${fichero.id}`,
        descripcion,
        gravedad: fichero.obligatoriedad === 'obligatorio' ? 'bloqueante' : 'informativo',
        estado: 'cumple',
        archivo: encontrado.nombre,
        observacion: `Se ha presentado el fichero ${encontrado.nombre}.`,
        referencia: fichero.referencia,
      };
    }
    if (fichero.obligatoriedad === 'obligatorio') {
      return {
        id: `fichero_${fichero.id}`,
        descripcion,
        gravedad: 'bloqueante',
        estado: 'incumple',
        archivo: null,
        observacion: `No se ha presentado el fichero obligatorio ${fichero.nombre}.`,
        referencia: fichero.referencia,
      };
    }
    return {
      id: `fichero_${fichero.id}`,
      descripcion,
      gravedad: 'informativo',
      estado: 'no_aplica',
      archivo: null,
      observacion: `No se ha presentado ${fichero.nombre}. Compruebe si procede su inclusión en este trabajo.`,
      referencia: fichero.referencia,
    };
  });
}

function comprobarNomenclaturaExpediente(archivos: ArchivoAnalizable[]): RequisitoFormal {
  const incorrectos = archivos
    .map((a) => ({ nombre: a.nombre, resultado: comprobarNomenclatura(a.nombre) }))
    .filter((a) => !a.resultado.valido);
  const base = {
    id: 'nomenclatura',
    descripcion: 'Denominación de los ficheros conforme a las Normas de Presentación',
    gravedad: 'advertencia' as const,
    referencia: 'Normas COAJ §2.2',
  };
  if (incorrectos.length === 0) {
    return { ...base, estado: 'cumple', archivo: null, observacion: 'Todos los ficheros siguen la nomenclatura establecida.' };
  }
  return {
    ...base,
    estado: 'incumple',
    archivo: incorrectos[0].nombre,
    observacion: `Ficheros con denominación incorrecta: ${incorrectos
      .map((a) => `${a.nombre} (${a.resultado.motivo ?? 'motivo no especificado'})`)
      .join('; ')}.`,
  };
}

function comprobarTamano(archivos: ArchivoAnalizable[]): RequisitoFormal {
  const excedidos = archivos.filter((a) => a.tamanoBytes > TAMANO_MAXIMO_BYTES);
  const base = {
    id: 'tamano_maximo',
    descripcion: 'Tamaño máximo de 18 MB por archivo',
    gravedad: 'bloqueante' as const,
    referencia: 'Normas COAJ §2.1',
  };
  if (excedidos.length === 0) {
    return { ...base, estado: 'cumple', archivo: null, observacion: 'Ningún archivo supera los 18 MB.' };
  }
  return {
    ...base,
    estado: 'incumple',
    archivo: excedidos[0].nombre,
    observacion: `Superan los 18 MB y deben dividirse en varios archivos: ${listar(excedidos.map((a) => a.nombre))}.`,
  };
}

function comprobarTextoExtraible(archivos: ArchivoAnalizable[]): RequisitoFormal {
  const sinTexto = archivos.filter((a) => !a.conTexto);
  const base = {
    id: 'texto_extraible',
    descripcion: 'PDF generado digitalmente con texto extraíble',
    gravedad: 'advertencia' as const,
    referencia: 'Normas COAJ §2.1',
  };
  if (sinTexto.length === 0) {
    return { ...base, estado: 'cumple', archivo: null, observacion: 'Todos los archivos contienen texto extraíble.' };
  }
  return {
    ...base,
    estado: 'incumple',
    archivo: sinTexto[0].nombre,
    observacion: `Archivos sin texto extraíble (posible PDF escaneado sin OCR): ${listar(sinTexto.map((a) => a.nombre))}. No se ha podido revisar su contenido.`,
  };
}

function comprobarFirma(archivos: ArchivoAnalizable[]): RequisitoFormal {
  const sinFirma = archivos.filter((a) => !a.firmaDetectada);
  const base = {
    id: 'firma_digital',
    descripcion: 'Indicios de firma digital en los archivos',
    gravedad: 'advertencia' as const,
    referencia: 'Normas COAJ §2.4',
  };
  if (sinFirma.length === 0) {
    return {
      ...base,
      estado: 'cumple',
      archivo: null,
      observacion:
        'Todos los archivos presentan indicios de firma digital. La firma NO se ha validado criptográficamente.',
    };
  }
  return {
    ...base,
    estado: 'dudoso',
    archivo: sinFirma[0].nombre,
    observacion: `No se han detectado indicios de firma digital en: ${listar(sinFirma.map((a) => a.nombre))}. Compruebe que están firmados digitalmente.`,
  };
}

function tieneIndice(archivo: ArchivoAnalizable): boolean {
  return [...archivo.paginas]
    .sort((a, b) => a.numero - b.numero)
    .slice(0, PAGINAS_BUSQUEDA_INDICE)
    .some((p) => /\b(INDICE|SUMARIO)\b/.test(sinTildes(p.texto).toUpperCase()));
}

function comprobarIndice(archivos: ArchivoAnalizable[]): RequisitoFormal {
  const escritos = archivos.filter((a) => DOCUMENTO_ESCRITO.test(nombreNormalizado(a.nombre)));
  const base = {
    id: 'indice',
    descripcion: 'Índice en los documentos escritos',
    gravedad: 'advertencia' as const,
    referencia: 'Normas COAJ §1',
  };
  if (escritos.length === 0) {
    return { ...base, estado: 'no_aplica', archivo: null, observacion: 'No se han presentado documentos escritos.' };
  }
  const sinIndice = escritos.filter((a) => !tieneIndice(a));
  if (sinIndice.length === 0) {
    return { ...base, estado: 'cumple', archivo: null, observacion: 'Todos los documentos escritos incluyen índice.' };
  }
  return {
    ...base,
    estado: 'incumple',
    archivo: sinIndice[0].nombre,
    observacion: `No se ha detectado índice en las primeras ${PAGINAS_BUSQUEDA_INDICE} páginas de: ${listar(sinIndice.map((a) => a.nombre))}.`,
  };
}

function comprobarNoProcede(archivos: ArchivoAnalizable[]): RequisitoFormal {
  const improcedentes = archivos.flatMap((a) => {
    const clave = nombreNormalizado(a.nombre);
    const regla = NO_PROCEDE_LEGALIZACION.find((r) => r.patron.test(clave));
    return regla ? [{ nombre: a.nombre, motivo: regla.motivo }] : [];
  });
  const base = {
    id: 'no_procede',
    descripcion: 'Documentos que no proceden en un proyecto de legalización',
    gravedad: 'advertencia' as const,
    referencia: 'Normas COAJ §1.4',
  };
  if (improcedentes.length === 0) {
    return { ...base, estado: 'cumple', archivo: null, observacion: 'No se han presentado documentos improcedentes.' };
  }
  return {
    ...base,
    estado: 'incumple',
    archivo: improcedentes[0].nombre,
    observacion: `En legalización NO PROCEDE presentar: ${improcedentes
      .map((a) => `${a.nombre} (${a.motivo})`)
      .join('; ')}.`,
  };
}

function comprobarTituloLegalizacion(archivos: ArchivoAnalizable[]): RequisitoFormal {
  const m01 = archivos.find((a) => /^M01_/.test(nombreNormalizado(a.nombre)));
  const base = {
    id: 'titulo_legalizacion',
    descripcion: 'Denominación del trabajo como «Proyecto de legalización»',
    gravedad: 'advertencia' as const,
    referencia: 'Normas COAJ §1.4',
  };
  if (!m01) {
    return {
      ...base,
      estado: 'dudoso',
      archivo: null,
      observacion: 'No se ha presentado M01 y no se puede comprobar la denominación del trabajo.',
    };
  }
  const portada = m01.paginas.find((p) => p.numero === 1)?.texto ?? '';
  const correcto = /PROYECTO\s+DE\s+LEGALIZACION/.test(sinTildes(portada).toUpperCase());
  return correcto
    ? { ...base, estado: 'cumple', archivo: m01.nombre, observacion: 'La portada indica «Proyecto de legalización».' }
    : {
        ...base,
        estado: 'incumple',
        archivo: m01.nombre,
        observacion: 'La portada de M01 no denomina el trabajo como «Proyecto de legalización».',
      };
}

/** Ejecuta todas las comprobaciones formales deterministas del expediente. */
export function comprobacionesFormales(tipo: TipoTrabajo, archivos: ArchivoAnalizable[]): RequisitoFormal[] {
  const requisitos: RequisitoFormal[] = [
    ...comprobarFicherosExigibles(tipo, archivos),
    comprobarNomenclaturaExpediente(archivos),
    comprobarTamano(archivos),
    comprobarTextoExtraible(archivos),
    comprobarFirma(archivos),
    comprobarIndice(archivos),
  ];
  if (tipo === 'legalizacion') {
    requisitos.push(comprobarNoProcede(archivos), comprobarTituloLegalizacion(archivos));
  }
  return requisitos;
}
