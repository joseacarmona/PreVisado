import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PDFDocument, StandardFonts } from 'pdf-lib';

const { del } = vi.hoisted(() => ({ del: vi.fn(async (urls: string[]) => {
    void urls;
  }) }));
vi.mock('@vercel/blob', () => ({ del }));

import { POST } from './route';
import { InformeVisadoSchema } from '@/lib/visado-schema';

const URL_API = 'http://localhost/api/analizar';
const TOKEN_BLOB = 'vercel_blob_rw_abc123_secretoDePrueba';
let claveOriginal: string | undefined;
let tokenOriginal: string | undefined;

beforeEach(() => {
  claveOriginal = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  tokenOriginal = process.env.BLOB_READ_WRITE_TOKEN;
  delete process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  process.env.BLOB_READ_WRITE_TOKEN = TOKEN_BLOB;
  del.mockClear();
});

afterEach(() => {
  if (tokenOriginal === undefined) delete process.env.BLOB_READ_WRITE_TOKEN;
  else process.env.BLOB_READ_WRITE_TOKEN = tokenOriginal;
});

afterEach(() => {
  if (claveOriginal === undefined) delete process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  else process.env.GOOGLE_GENERATIVE_AI_API_KEY = claveOriginal;
  vi.unstubAllGlobals();
});

async function crearPdf(lineas: string[]): Promise<Uint8Array<ArrayBuffer>> {
  const doc = await PDFDocument.create();
  const fuente = await doc.embedFont(StandardFonts.Helvetica);
  const pagina = doc.addPage([595, 842]);
  lineas.forEach((l, i) => pagina.drawText(l, { x: 50, y: 780 - i * 20, size: 12, font: fuente }));
  return new Uint8Array(await doc.save());
}

function peticionMultipart(campos: { tipoTrabajo?: string; archivos?: File[] }): Request {
  const datos = new FormData();
  if (campos.tipoTrabajo !== undefined) datos.append('tipoTrabajo', campos.tipoTrabajo);
  for (const a of campos.archivos ?? []) datos.append('archivos', a);
  return new Request(URL_API, { method: 'POST', body: datos });
}

function peticionJson(cuerpo: unknown): Request {
  return new Request(URL_API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(cuerpo),
  });
}

async function esperarError(respuesta: Response, estado: number, mensaje: string) {
  expect(respuesta.status).toBe(estado);
  expect(await respuesta.json()).toEqual({ error: mensaje });
}

describe('POST /api/analizar', () => {
  it('rechaza la petición sin tipo de trabajo', async () => {
    const pdf = new File([await crearPdf(['MEMORIA'])], 'M01_MEMORIA DESCRIPTIVA.pdf', { type: 'application/pdf' });
    await esperarError(await POST(peticionMultipart({ archivos: [pdf] })), 400, 'Debe indicar un tipo de trabajo válido.');
    await esperarError(
      await POST(peticionMultipart({ tipoTrabajo: 'rascacielos', archivos: [pdf] })),
      400,
      'Debe indicar un tipo de trabajo válido.',
    );
  });

  it('rechaza la petición sin archivos', async () => {
    await esperarError(
      await POST(peticionMultipart({ tipoTrabajo: 'edificacion_loe_basico' })),
      400,
      'Debe adjuntar al menos un archivo PDF.',
    );
    await esperarError(
      await POST(peticionJson({ tipoTrabajo: 'edificacion_loe_basico', archivos: [] })),
      400,
      'Debe adjuntar al menos un archivo PDF.',
    );
  });

  it('rechaza un archivo multipart que no es PDF', async () => {
    const txt = new File(['hola'], 'notas.txt', { type: 'text/plain' });
    await esperarError(
      await POST(peticionMultipart({ tipoTrabajo: 'edificacion_loe_basico', archivos: [txt] })),
      400,
      'El archivo «notas.txt» no es un PDF.',
    );
  });

  it('rechaza un PDF multipart vacío', async () => {
    const vacio = new File([], 'M01_MEMORIA DESCRIPTIVA.pdf', { type: 'application/pdf' });
    await esperarError(
      await POST(peticionMultipart({ tipoTrabajo: 'edificacion_loe_basico', archivos: [vacio] })),
      400,
      'El archivo «M01_MEMORIA DESCRIPTIVA.pdf» está vacío.',
    );
  });

  it('rechaza en modo JSON una URL que no pertenece a Vercel Blob, sin descargarla', async () => {
    const fetchEspia = vi.fn();
    vi.stubGlobal('fetch', fetchEspia);
    for (const url of [
      'https://evil.example.com/expedientes/M01.pdf',
      'http://abc.public.blob.vercel-storage.com/expedientes/M01.pdf',
      'https://public.blob.vercel-storage.com.evil.com/M01.pdf',
      'https://otroalmacen.public.blob.vercel-storage.com/expedientes/M01.pdf',
      'https://otroalmacen.private.blob.vercel-storage.com/expedientes/M01.pdf',
    ]) {
      await esperarError(
        await POST(peticionJson({ tipoTrabajo: 'edificacion_loe_basico', archivos: [{ url, nombre: 'M01.pdf', tamanoBytes: 10 }] })),
        400,
        'La URL del archivo «M01.pdf» no es una dirección de Vercel Blob admitida.',
      );
    }
    expect(fetchEspia).not.toHaveBeenCalled();
  });

  it('descarga de un almacén privado propio con autorización y borra el blob', async () => {
    const bytes = await crearPdf(['MEMORIA DESCRIPTIVA']);
    const fetchEspia = vi.fn<typeof fetch>(async () => new Response(bytes, { status: 200 }));
    vi.stubGlobal('fetch', fetchEspia);
    const url = 'https://abc123.private.blob.vercel-storage.com/expedientes/M01-xyz.pdf';
    const respuesta = await POST(
      peticionJson({ tipoTrabajo: 'edificacion_loe_basico', archivos: [{ url, nombre: 'M01_MEMORIA DESCRIPTIVA.pdf', tamanoBytes: bytes.byteLength }] }),
    );
    expect(respuesta.status).toBe(200);
    const opciones = fetchEspia.mock.calls[0][1];
    expect(opciones).toMatchObject({ redirect: 'error' });
    expect(new Headers(opciones?.headers).get('authorization')).toBe(`Bearer ${TOKEN_BLOB}`);
    expect(del).toHaveBeenCalledWith([url]);
  });

  it('no envía el token al descargar de un almacén público', async () => {
    const bytes = await crearPdf(['MEMORIA DESCRIPTIVA']);
    const fetchEspia = vi.fn<typeof fetch>(async () => new Response(bytes, { status: 200 }));
    vi.stubGlobal('fetch', fetchEspia);
    const url = 'https://abc123.public.blob.vercel-storage.com/expedientes/M01-xyz.pdf';
    await POST(peticionJson({ tipoTrabajo: 'edificacion_loe_basico', archivos: [{ url, nombre: 'M01.pdf' }] }));
    expect(new Headers(fetchEspia.mock.calls[0][1]?.headers).get('authorization')).toBeNull();
  });

  it('borra solo URL del almacén propio aunque falle la validación', async () => {
    vi.stubGlobal('fetch', vi.fn());
    const propias = ['https://abc123.public.blob.vercel-storage.com/a.pdf', 'https://abc123.private.blob.vercel-storage.com/b.pdf'];
    const todas = [...propias, 'https://otro.private.blob.vercel-storage.com/c.pdf', 'https://evil.com/d.pdf'];
    await POST(peticionJson({ tipoTrabajo: 'nope', archivos: todas.map((url) => ({ url, nombre: 'x.pdf' })) }));
    expect(del).toHaveBeenCalledWith(propias);
  });

  it('nunca envía el token a hosts parecidos al almacén privado', async () => {
    for (const url of [
      'https://abc123.private.blob.vercel-storage.com./a.pdf',
      'https://abc123.privаte.blob.vercel-storage.com/a.pdf',
      'https://abc123.private.blob.vercel-storage.com:8443/a.pdf',
      'https://u:p@abc123.private.blob.vercel-storage.com/a.pdf',
    ]) {
      const fetchEspia = vi.fn();
      vi.stubGlobal('fetch', fetchEspia);
      const respuesta = await POST(peticionJson({ tipoTrabajo: 'edificacion_loe_basico', archivos: [{ url, nombre: 'a.pdf' }] }));
      expect(respuesta.status).toBe(400);
      expect(fetchEspia).not.toHaveBeenCalled();
    }
  });

  it('sin token de Vercel Blob rechaza las URL sin descargarlas', async () => {
    delete process.env.BLOB_READ_WRITE_TOKEN;
    const fetchEspia = vi.fn();
    vi.stubGlobal('fetch', fetchEspia);
    await esperarError(
      await POST(peticionJson({ tipoTrabajo: 'edificacion_loe_basico', archivos: [{ url: 'https://abc123.private.blob.vercel-storage.com/a.pdf', nombre: 'a.pdf' }] })),
      400,
      'La URL del archivo «a.pdf» no es una dirección de Vercel Blob admitida.',
    );
    expect(fetchEspia).not.toHaveBeenCalled();
  });

  it('en modo JSON descarga de Vercel Blob, analiza y borra siempre los blobs', async () => {
    const bytes = await crearPdf(['MEMORIA DESCRIPTIVA', 'Promotor: Ayuntamiento de Jaén']);
    const fetchEspia = vi.fn(async () => new Response(bytes, { status: 200 }));
    vi.stubGlobal('fetch', fetchEspia);
    const url = 'https://abc123.public.blob.vercel-storage.com/expedientes/M01-xyz.pdf';
    const respuesta = await POST(
      peticionJson({ tipoTrabajo: 'edificacion_loe_basico', archivos: [{ url, nombre: 'M01_MEMORIA DESCRIPTIVA.pdf', tamanoBytes: bytes.byteLength }] }),
    );
    expect(respuesta.status).toBe(200);
    expect(fetchEspia).toHaveBeenCalledWith(url, expect.objectContaining({ redirect: 'error' }));
    expect(del).toHaveBeenCalledWith([url]);
  });

  it('en modo JSON borra los blobs aunque el contenido no sea un PDF válido', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('no soy un pdf', { status: 200 })));
    del.mockRejectedValueOnce(new Error('fallo al borrar'));
    const url = 'https://abc123.public.blob.vercel-storage.com/expedientes/M01-xyz.pdf';
    await esperarError(
      await POST(peticionJson({ tipoTrabajo: 'edificacion_loe_basico', archivos: [{ url, nombre: 'M01.pdf', tamanoBytes: 13 }] })),
      400,
      'El archivo «M01.pdf» no es un PDF válido.',
    );
    expect(del).toHaveBeenCalledWith([url]);
  });

  it('en modo JSON borra los blobs propios aunque el cuerpo no supere la validación', async () => {
    const fetchSimulado = vi.fn();
    vi.stubGlobal('fetch', fetchSimulado);
    const url = 'https://abc123.public.blob.vercel-storage.com/expedientes/M01-xyz.pdf';
    const ajena = 'https://evil.example.com/expedientes/M01.pdf';
    const respuesta = await POST(
      peticionJson({ tipoTrabajo: 'edificacion_loe_basico', archivos: [{ url, nombre: '' }, { url: ajena, nombre: 'x' }] }),
    );
    expect(respuesta.status).toBe(400);
    expect(del).toHaveBeenCalledWith([url]);
    expect(fetchSimulado).not.toHaveBeenCalled();
  });

  it('analiza un PDF multipart sin clave de API y devuelve el informe con aviso de IA no disponible', async () => {
    const pdf = new File(
      [await crearPdf(['MEMORIA DESCRIPTIVA', 'INDICE', '1. AGENTES', 'Promotor: Ayuntamiento de Jaén'])],
      'M01_MEMORIA DESCRIPTIVA.pdf',
      { type: 'application/pdf' },
    );
    const respuesta = await POST(peticionMultipart({ tipoTrabajo: 'edificacion_loe_basico', archivos: [pdf] }));
    expect(respuesta.status).toBe(200);
    const informe = InformeVisadoSchema.parse(await respuesta.json());
    expect(informe.tipoTrabajo).toBe('edificacion_loe_basico');
    expect(informe.archivos).toHaveLength(1);
    expect(informe.archivos[0]).toMatchObject({ nombre: 'M01_MEMORIA DESCRIPTIVA.pdf', conTexto: true });
    expect(informe.avisos.some((a) => a.startsWith('Análisis con IA no disponible'))).toBe(true);
    expect(del).not.toHaveBeenCalled();
  });
});
