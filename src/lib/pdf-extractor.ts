// Extracción de texto de los PDF del expediente (solo servidor).
// Únicamente obtiene texto por página y metadatos formales; no evalúa contenido técnico.
// Debe importarse antes que pdf-parse: define DOMMatrix/Path2D/ImageData con @napi-rs/canvas en Node y
// expone el worker de pdf.js embebido. Con importaciones estáticas, el empaquetado de Vercel incluye
// ambas dependencias (las cargas dinámicas de pdf.js no se detectan y la función falla al arrancar).
import { CanvasFactory, getData } from 'pdf-parse/worker';
import { PDFParse } from 'pdf-parse';
import type { ArchivoAnalizable, PaginaTexto } from './comprobaciones-formales';

/** Error de validación o lectura de un PDF, con mensaje apto para el usuario. */
export class ErrorPdf extends Error {
  constructor(mensaje: string, opciones?: { cause?: unknown }) {
    super(mensaje, opciones);
    this.name = 'ErrorPdf';
  }
}

/** Media mínima de caracteres no blancos por página para considerar que hay texto extraíble. */
const MIN_CARACTERES_POR_PAGINA = 20;

const CABECERA_PDF = '%PDF-';

function aLatin1(bytes: Uint8Array): string {
  return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString('latin1');
}

function empiezaPorCabeceraPdf(bytes: Uint8Array): boolean {
  if (bytes.byteLength < CABECERA_PDF.length) return false;
  for (let i = 0; i < CABECERA_PDF.length; i++) {
    if (bytes[i] !== CABECERA_PDF.charCodeAt(i)) return false;
  }
  return true;
}

function contarNoBlancos(texto: string): number {
  return texto.replace(/\s+/g, '').length;
}

/**
 * Heurística de indicios de firma digital: exige un diccionario con /ByteRange
 * y alguna marca propia de firma (/Type /Sig, /FT /Sig, adbe.pkcs7, ETSI.CAdES).
 * No valida criptográficamente la firma.
 */
export function detectarFirma(bytes: Uint8Array): boolean {
  const contenido = aLatin1(bytes);
  if (!contenido.includes('/ByteRange')) return false;
  return (
    /\/Type\s*\/Sig\b/.test(contenido) ||
    /\/FT\s*\/Sig\b/.test(contenido) ||
    contenido.includes('adbe.pkcs7') ||
    contenido.includes('ETSI.CAdES')
  );
}

function traducirError(error: unknown, nombre: string): ErrorPdf {
  const tipo = error instanceof Error ? error.name : '';
  if (tipo === 'PasswordException') {
    return new ErrorPdf(
      `El archivo «${nombre}» está protegido con contraseña o cifrado y no puede leerse. Preséntelo sin protección de apertura.`,
      { cause: error },
    );
  }
  if (tipo === 'InvalidPDFException' || tipo === 'FormatError') {
    return new ErrorPdf(`El archivo «${nombre}» está dañado o no tiene una estructura PDF válida.`, { cause: error });
  }
  return new ErrorPdf(`No se ha podido leer el texto del archivo «${nombre}».`, { cause: error });
}

/** Extrae el texto por página de un PDF y sus metadatos formales. Solo servidor. */
export async function extraerPdf(bytes: Uint8Array, nombre: string): Promise<ArchivoAnalizable> {
  if (bytes.byteLength === 0) {
    throw new ErrorPdf(`El archivo «${nombre}» está vacío.`);
  }
  if (!empiezaPorCabeceraPdf(bytes)) {
    throw new ErrorPdf(`El archivo «${nombre}» no es un PDF válido.`);
  }

  // pdf.js puede transferir (desvincular) el búfer recibido: se le entrega una copia.
  PDFParse.setWorker(getData());
  const parser = new PDFParse({ data: bytes.slice(), CanvasFactory });
  let paginas: PaginaTexto[];
  try {
    const resultado = await parser.getText();
    paginas = resultado.pages.map((p) => ({ numero: p.num, texto: p.text ?? '' }));
  } catch (error) {
    throw traducirError(error, nombre);
  } finally {
    await parser.destroy().catch(() => undefined);
  }

  const totalNoBlancos = paginas.reduce((suma, p) => suma + contarNoBlancos(p.texto), 0);
  const conTexto = paginas.length > 0 && totalNoBlancos / paginas.length >= MIN_CARACTERES_POR_PAGINA;

  return {
    nombre,
    tamanoBytes: bytes.byteLength,
    conTexto,
    firmaDetectada: detectarFirma(bytes),
    paginas,
  };
}

// --- Esqueleto reducido para el LLM (AGENTS.md §4.2) ---

const MAX_CARACTERES_POR_DEFECTO = 60000;
const MAX_PORTADA = 1500;
const MAX_INDICE = 3000;
const MAX_PLANO = 400;
const MAX_INICIO_PAGINA = 150;
const MAX_ENCABEZADOS = 8;
const PAGINAS_BUSQUEDA_INDICE = 8;
const MAX_LONGITUD_ENCABEZADO = 120;

function normalizar(texto: string): string {
  return texto
    .split('\n')
    .map((l) => l.replace(/[ \t]+/g, ' ').trim())
    .filter((l) => l.length > 0)
    .join('\n');
}

function recortar(texto: string, max: number): string {
  return texto.length <= max ? texto : `${texto.slice(0, max)}…`;
}

function esIndice(texto: string): boolean {
  return /\b(ÍNDICE|INDICE|SUMARIO)\b/i.test(texto);
}

function esEncabezado(linea: string): boolean {
  if (linea.length > MAX_LONGITUD_ENCABEZADO) return false;
  // Numeración de capítulos/apartados: «2.», «2.1 », «3.2.1. »
  if (/^\d{1,2}(\.\d{1,2})*\.?\s+\S/.test(linea) || /^\d{1,2}\.$/.test(linea)) return true;
  if (linea.length < 4 || linea.length > 90) return false;
  const letras = linea.replace(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/g, '');
  if (letras.length < 3) return false;
  const mayusculas = letras.replace(/[^A-ZÁÉÍÓÚÜÑ]/g, '').length;
  return mayusculas / letras.length >= 0.8;
}

function entradaPagina(pagina: PaginaTexto, esPlano: boolean): string | null {
  const texto = normalizar(pagina.texto);
  if (!texto) return null;
  const cabecera = `[pág. ${pagina.numero}]`;
  if (esPlano) return `${cabecera} ${recortar(texto, MAX_PLANO)}`;
  if (pagina.numero <= 2) return `${cabecera} ${recortar(texto, MAX_PORTADA)}`;
  if (pagina.numero <= PAGINAS_BUSQUEDA_INDICE && esIndice(texto)) {
    return `${cabecera} ${recortar(texto, MAX_INDICE)}`;
  }
  const inicio = recortar(texto.replace(/\n/g, ' '), MAX_INICIO_PAGINA);
  const encabezados = texto.split('\n').filter(esEncabezado).slice(0, MAX_ENCABEZADOS);
  const partes = [`${cabecera} ${inicio}`];
  if (encabezados.length > 0) partes.push(`  Encabezados: ${encabezados.join(' | ')}`);
  return partes.join('\n');
}

function esqueletoArchivo(archivo: ArchivoAnalizable, presupuesto: number): string {
  const esPlano = /^PL_/i.test(archivo.nombre);
  let salida = `### ARCHIVO: ${archivo.nombre} (${archivo.paginas.length} páginas)`;
  if (!archivo.conTexto) salida += '\n(sin texto extraíble: posible PDF escaneado sin OCR)';
  for (const pagina of archivo.paginas) {
    const entrada = entradaPagina(pagina, esPlano);
    if (!entrada) continue;
    if (salida.length + 1 + entrada.length > presupuesto) {
      const restante = presupuesto - salida.length - 1;
      if (restante > 40) salida += `\n${entrada.slice(0, restante - 1)}…`;
      break;
    }
    salida += `\n${entrada}`;
  }
  return salida.slice(0, presupuesto);
}

/**
 * Construye un esqueleto reducido del expediente (portada, índice, encabezados y
 * paginación) para ahorrar tokens. El resultado no supera `maxCaracteres`.
 */
export function construirEsqueleto(
  archivos: ArchivoAnalizable[],
  opciones?: { maxCaracteres?: number },
): string {
  const maxCaracteres = opciones?.maxCaracteres ?? MAX_CARACTERES_POR_DEFECTO;
  if (archivos.length === 0 || maxCaracteres <= 0) return '';
  const separador = '\n\n';
  const presupuesto = Math.max(
    0,
    Math.floor((maxCaracteres - separador.length * (archivos.length - 1)) / archivos.length),
  );
  const resultado = archivos.map((a) => esqueletoArchivo(a, presupuesto)).join(separador);
  return resultado.slice(0, maxCaracteres);
}
