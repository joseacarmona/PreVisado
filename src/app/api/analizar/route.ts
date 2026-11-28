import { del } from '@vercel/blob';
import { z } from 'zod';
import { analizarExpediente } from '@/lib/analizador';
import type { ArchivoAnalizable } from '@/lib/comprobaciones-formales';
import { crearGeneradorGemini } from '@/lib/generador-ia';
import { ErrorPdf, extraerPdf } from '@/lib/pdf-extractor';
import { TipoTrabajoSchema } from '@/lib/visado-schema';
import type { TipoTrabajo } from '@/lib/visado-schema';

/**
 * POST /api/analizar — recibe el tipo de trabajo y los PDF del expediente y devuelve el InformeVisado.
 * Admite dos formatos:
 * - JSON `{ tipoTrabajo, archivos: [{ url, nombre, tamanoBytes }] }` con PDF ya subidos a Vercel Blob (L4);
 * - multipart/form-data con `tipoTrabajo` y campos `archivos` repetidos (envío directo, < 4,5 MB en Vercel).
 * Nunca se registra el texto de los PDF ni datos personales.
 */

export const runtime = 'nodejs';
// Máximo con Fluid Compute en Vercel; la llamada a Gemini se corta antes (LIMITE_IA_MS = 240 s).
export const maxDuration = 300;

const MAX_ARCHIVOS = 30;
const MAX_BYTES_DESCARGA = 25 * 1024 * 1024;
const SUFIJO_HOST_BLOB = '.blob.vercel-storage.com';

const MENSAJES = {
  tipoTrabajo: 'Debe indicar un tipo de trabajo válido.',
  sinArchivos: 'Debe adjuntar al menos un archivo PDF.',
  demasiados: `No se pueden analizar más de ${MAX_ARCHIVOS} archivos por expediente.`,
  formato: 'Formato de petición no admitido. Envíe multipart/form-data o JSON.',
  cuerpo: 'El cuerpo de la petición no es válido.',
  interno: 'Error interno al analizar el expediente.',
  noPdf: (n: string) => `El archivo «${n}» no es un PDF.`,
  vacio: (n: string) => `El archivo «${n}» está vacío.`,
  excede: (n: string) => `El archivo «${n}» supera el tamaño máximo de 25 MB admitido para el análisis.`,
  urlNoAdmitida: (n: string) => `La URL del archivo «${n}» no es una dirección de Vercel Blob admitida.`,
  descarga: (n: string) => `No se ha podido descargar el archivo «${n}».`,
};

/** Error de validación con mensaje apto para el usuario (respuesta 400). */
class ErrorPeticion extends Error {}

const CuerpoJsonSchema = z.object({
  tipoTrabajo: z.unknown(),
  archivos: z
    .array(
      z.object({
        url: z.string().max(2048),
        nombre: z.string().trim().min(1).max(255),
        tamanoBytes: z.number().int().nonnegative().optional(),
      }),
    )
    .optional(),
});

function errorJson(mensaje: string, estado: number): Response {
  return Response.json({ error: mensaje }, { status: estado });
}

function validarTipo(valor: unknown): TipoTrabajo {
  const r = TipoTrabajoSchema.safeParse(valor);
  if (!r.success) throw new ErrorPeticion(MENSAJES.tipoTrabajo);
  return r.data;
}

function validarNumero(cantidad: number) {
  if (cantidad === 0) throw new ErrorPeticion(MENSAJES.sinArchivos);
  if (cantidad > MAX_ARCHIVOS) throw new ErrorPeticion(MENSAJES.demasiados);
}

/** Identificador del almacén propio, extraído del token `vercel_blob_rw_<almacén>_<secreto>`. */
function almacenPropio(): string | null {
  const m = /^vercel_blob_rw_([a-z0-9]+)_/i.exec(process.env.BLOB_READ_WRITE_TOKEN ?? '');
  return m ? m[1].toLowerCase() : null;
}

/**
 * Protección SSRF: solo se descargan URL https del almacén propio de Vercel Blob, público o privado
 * (`<almacén>.public|private.blob.vercel-storage.com`). Devuelve el tipo de acceso o null si no se admite.
 */
function accesoUrlBlob(valor: string): 'public' | 'private' | null {
  const almacen = almacenPropio();
  if (!almacen) return null;
  let url: URL;
  try {
    url = new URL(valor);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || url.username !== '' || url.password !== '' || url.port !== '') return null;
  if (url.hostname === `${almacen}.public${SUFIJO_HOST_BLOB}`) return 'public';
  if (url.hostname === `${almacen}.private${SUFIJO_HOST_BLOB}`) return 'private';
  return null;
}

function esUrlBlobAdmitida(valor: string): boolean {
  return accesoUrlBlob(valor) !== null;
}

async function descargarBlob(url: string, nombre: string): Promise<Uint8Array> {
  // El token solo se envía a los blobs privados del almacén propio (host ya validado).
  const cabeceras: Record<string, string> =
    accesoUrlBlob(url) === 'private' ? { authorization: `Bearer ${process.env.BLOB_READ_WRITE_TOKEN}` } : {};
  let respuesta: Response;
  try {
    respuesta = await fetch(url, { redirect: 'error', cache: 'no-store', headers: cabeceras });
  } catch {
    throw new ErrorPeticion(MENSAJES.descarga(nombre));
  }
  if (!respuesta.ok || !respuesta.body) throw new ErrorPeticion(MENSAJES.descarga(nombre));
  const declarado = Number(respuesta.headers.get('content-length') ?? '0');
  if (declarado > MAX_BYTES_DESCARGA) {
    await respuesta.body.cancel().catch(() => undefined);
    throw new ErrorPeticion(MENSAJES.excede(nombre));
  }

  const lector = respuesta.body.getReader();
  const trozos: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await lector.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BYTES_DESCARGA) {
      await lector.cancel().catch(() => undefined);
      throw new ErrorPeticion(MENSAJES.excede(nombre));
    }
    trozos.push(value);
  }
  const bytes = new Uint8Array(total);
  let desplazamiento = 0;
  for (const t of trozos) {
    bytes.set(t, desplazamiento);
    desplazamiento += t.byteLength;
  }
  return bytes;
}

async function procesarMultipart(request: Request): Promise<{ tipo: TipoTrabajo; archivos: ArchivoAnalizable[] }> {
  let datos: FormData;
  try {
    datos = await request.formData();
  } catch {
    throw new ErrorPeticion(MENSAJES.cuerpo);
  }
  const tipo = validarTipo(datos.get('tipoTrabajo'));
  const ficheros = datos.getAll('archivos').filter((v): v is File => v instanceof File);
  validarNumero(ficheros.length);

  for (const f of ficheros) {
    const esPdf = f.type === 'application/pdf' || (f.type === '' && /\.pdf$/i.test(f.name));
    if (!esPdf) throw new ErrorPeticion(MENSAJES.noPdf(f.name));
    if (f.size === 0) throw new ErrorPeticion(MENSAJES.vacio(f.name));
    if (f.size > MAX_BYTES_DESCARGA) throw new ErrorPeticion(MENSAJES.excede(f.name));
  }

  const archivos: ArchivoAnalizable[] = [];
  for (const f of ficheros) {
    archivos.push(await extraerPdf(new Uint8Array(await f.arrayBuffer()), f.name));
  }
  return { tipo, archivos };
}

function urlsPropiasEnCuerpo(cuerpo: unknown): string[] {
  if (typeof cuerpo !== 'object' || cuerpo === null) return [];
  const archivos = (cuerpo as { archivos?: unknown }).archivos;
  if (!Array.isArray(archivos)) return [];
  return archivos
    .slice(0, 100)
    .map((a) => (typeof a === 'object' && a !== null ? (a as { url?: unknown }).url : undefined))
    .filter((u): u is string => typeof u === 'string' && esUrlBlobAdmitida(u));
}

async function procesarJson(
  request: Request,
  urlsABorrar: string[],
): Promise<{ tipo: TipoTrabajo; archivos: ArchivoAnalizable[] }> {
  let cuerpo: unknown;
  try {
    cuerpo = await request.json();
  } catch {
    throw new ErrorPeticion(MENSAJES.cuerpo);
  }
  // Se registran para borrado todas las URL del almacén propio presentes en el cuerpo en bruto, antes de
  // cualquier validación que pueda fallar: los PDF contienen datos personales y no deben quedar almacenados.
  urlsABorrar.push(...urlsPropiasEnCuerpo(cuerpo));
  const r = CuerpoJsonSchema.safeParse(cuerpo);
  if (!r.success) throw new ErrorPeticion(MENSAJES.cuerpo);

  const entradas = r.data.archivos ?? [];

  const tipo = validarTipo(r.data.tipoTrabajo);
  validarNumero(entradas.length);
  for (const e of entradas) {
    if (!esUrlBlobAdmitida(e.url)) throw new ErrorPeticion(MENSAJES.urlNoAdmitida(e.nombre));
  }

  const archivos: ArchivoAnalizable[] = [];
  for (const e of entradas) {
    archivos.push(await extraerPdf(await descargarBlob(e.url, e.nombre), e.nombre));
  }
  return { tipo, archivos };
}

export async function POST(request: Request): Promise<Response> {
  const tipoContenido = (request.headers.get('content-type') ?? '').toLowerCase();
  const esJson = tipoContenido.includes('application/json');
  const urlsABorrar: string[] = [];

  try {
    let entrada: { tipo: TipoTrabajo; archivos: ArchivoAnalizable[] };
    if (esJson) entrada = await procesarJson(request, urlsABorrar);
    else if (tipoContenido.includes('multipart/form-data')) entrada = await procesarMultipart(request);
    else return errorJson(MENSAJES.formato, 400);

    const informe = await analizarExpediente({ ...entrada, generador: crearGeneradorGemini() });
    return Response.json(informe, { status: 200 });
  } catch (error) {
    if (error instanceof ErrorPeticion || error instanceof ErrorPdf) return errorJson(error.message, 400);
    // Solo se registra el tipo de error: nunca el texto de los PDF ni datos personales.
    console.error('[api/analizar] Error inesperado:', error instanceof Error ? error.name : typeof error);
    return errorJson(MENSAJES.interno, 500);
  } finally {
    if (urlsABorrar.length > 0) {
      // Los PDF pueden contener datos personales: se eliminan siempre del almacén temporal.
      await del(urlsABorrar).catch(() => undefined);
    }
  }
}
