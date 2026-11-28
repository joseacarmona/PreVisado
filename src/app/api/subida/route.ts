import { handleUpload } from '@vercel/blob/client';
import type { HandleUploadBody } from '@vercel/blob/client';

/**
 * POST /api/subida — emite tokens de subida directa del navegador a Vercel Blob (L4: evita el límite
 * de ~4,5 MB del cuerpo de las funciones). Solo admite PDF dentro de la carpeta `expedientes/`.
 * Los blobs se eliminan en /api/analizar tras el análisis.
 */

export const runtime = 'nodejs';

const TAMANO_MAXIMO_SUBIDA = 25 * 1024 * 1024;
const MENSAJE_SOLO_PDF = 'Solo se admite la subida de archivos PDF del expediente.';
const MENSAJE_GENERICO = 'No se ha podido autorizar la subida.';

export async function POST(request: Request): Promise<Response> {
  try {
    const body = (await request.json()) as HandleUploadBody;
    const resultado = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname) => {
        if (!pathname.startsWith('expedientes/') || !/\.pdf$/i.test(pathname)) {
          throw new Error(MENSAJE_SOLO_PDF);
        }
        return {
          allowedContentTypes: ['application/pdf'],
          maximumSizeInBytes: TAMANO_MAXIMO_SUBIDA,
          addRandomSuffix: true,
        };
      },
      onUploadCompleted: async () => {
        // Sin acciones: los blobs se procesan y eliminan en /api/analizar.
      },
    });
    return Response.json(resultado);
  } catch (error) {
    // Nunca se reenvían mensajes internos (p. ej., de configuración del token) al cliente.
    const mensaje = error instanceof Error && error.message === MENSAJE_SOLO_PDF ? MENSAJE_SOLO_PDF : MENSAJE_GENERICO;
    return Response.json({ error: mensaje }, { status: 400 });
  }
}
