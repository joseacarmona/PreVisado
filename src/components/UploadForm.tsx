'use client';

import { useId, useMemo, useRef, useState } from 'react';
import type { DragEvent, FormEvent } from 'react';
import { upload } from '@vercel/blob/client';
import {
  AlertTriangle,
  ChevronDown,
  FileText,
  Loader2,
  Send,
  Trash2,
  UploadCloud,
  XCircle,
} from 'lucide-react';
import {
  ETIQUETAS_TIPO_TRABAJO,
  InformeVisadoSchema,
  TIPOS_TRABAJO,
} from '@/lib/visado-schema';
import type { InformeVisado, TipoTrabajo } from '@/lib/visado-schema';
import { ficherosExigibles } from '@/lib/catalogo';

/** Tamaño máximo por fichero admitido por el Colegio (Normas COAJ §2.1). */
const TAMANO_MAXIMO_MB = 18;
const BYTES_POR_MB = 1024 * 1024;
/** Tiempo máximo por archivo para la subida directa a Vercel Blob. */
const LIMITE_SUBIDA_MS = 5 * 60_000;

type Fase = 'inactivo' | 'subiendo' | 'analizando';

interface UploadFormProps {
  onResultado: (informe: InformeVisado) => void;
}

const formatearMB = (bytes: number): string =>
  `${(bytes / BYTES_POR_MB).toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} MB`;

const esPdf = (archivo: File): boolean =>
  archivo.type === 'application/pdf' || (archivo.type === '' && /\.pdf$/i.test(archivo.name));

const claveArchivo = (archivo: File): string => `${archivo.name}::${archivo.size}::${archivo.lastModified}`;

async function leerError(respuesta: Response): Promise<string> {
  try {
    const cuerpo: unknown = await respuesta.json();
    if (cuerpo && typeof cuerpo === 'object' && 'error' in cuerpo && typeof cuerpo.error === 'string') {
      return cuerpo.error;
    }
  } catch {
    // El cuerpo no es JSON: se usa el mensaje genérico.
  }
  return `No se ha podido completar el análisis (error ${respuesta.status}).`;
}

export default function UploadForm({ onResultado }: UploadFormProps) {
  const idBase = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [tipoTrabajo, setTipoTrabajo] = useState<TipoTrabajo | null>(null);
  const [archivos, setArchivos] = useState<File[]>([]);
  const [rechazados, setRechazados] = useState<string[]>([]);
  const [arrastrando, setArrastrando] = useState(false);
  const [verFicheros, setVerFicheros] = useState(false);
  const [fase, setFase] = useState<Fase>('inactivo');
  const [error, setError] = useState<string | null>(null);

  const ocupado = fase !== 'inactivo';
  const puedeEnviar = tipoTrabajo !== null && archivos.length > 0 && !ocupado;
  const ficherosEsperados = useMemo(() => (tipoTrabajo ? ficherosExigibles(tipoTrabajo) : []), [tipoTrabajo]);

  function anadirArchivos(lista: FileList | null) {
    if (!lista) return;
    const nuevos = Array.from(lista);
    const pdfs = nuevos.filter(esPdf);
    setRechazados(nuevos.filter((a) => !esPdf(a)).map((a) => a.name));
    setError(null);
    setArchivos((previos) => {
      const claves = new Set(previos.map(claveArchivo));
      return [...previos, ...pdfs.filter((a) => !claves.has(claveArchivo(a)))];
    });
  }

  function quitarArchivo(clave: string) {
    setArchivos((previos) => previos.filter((a) => claveArchivo(a) !== clave));
  }

  function alSoltar(evento: DragEvent<HTMLDivElement>) {
    evento.preventDefault();
    setArrastrando(false);
    if (!ocupado) anadirArchivos(evento.dataTransfer.files);
  }

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!tipoTrabajo || archivos.length === 0 || ocupado) return;
    setError(null);

    try {
      let respuesta: Response;
      if (process.env.NEXT_PUBLIC_SUBIDA_BLOB === '1') {
        setFase('subiendo');
        const subidos = await Promise.all(
          archivos.map(async (archivo) => {
            let blob: Awaited<ReturnType<typeof upload>>;
            try {
              blob = await upload(`expedientes/${archivo.name}`, archivo, {
                // Debe coincidir con el tipo del almacén de Vercel Blob; privado por defecto (datos personales).
                access: process.env.NEXT_PUBLIC_BLOB_ACCESS === 'public' ? 'public' : 'private',
                handleUploadUrl: '/api/subida',
                contentType: 'application/pdf',
                // Evita esperas indefinidas: el SDK reintenta hasta 10 veces ante errores de configuración.
                abortSignal: AbortSignal.timeout(LIMITE_SUBIDA_MS),
              });
            } catch (error) {
              const nombre = error instanceof Error ? error.name : '';
              if (/abort|timeout/i.test(nombre)) {
                throw new Error(
                  `La subida de «${archivo.name}» no ha terminado en ${LIMITE_SUBIDA_MS / 60_000} minutos. ` +
                    'Compruebe la conexión y que el tipo de acceso configurado coincide con el del almacén de Vercel Blob.',
                );
              }
              throw error;
            }
            return { url: blob.url, nombre: archivo.name, tamanoBytes: archivo.size };
          }),
        );
        setFase('analizando');
        respuesta = await fetch('/api/analizar', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ tipoTrabajo, archivos: subidos }),
        });
      } else {
        // Envío directo: la subida y el análisis se producen en la misma petición.
        setFase('analizando');
        const datos = new FormData();
        datos.append('tipoTrabajo', tipoTrabajo);
        for (const archivo of archivos) datos.append('archivos', archivo);
        respuesta = await fetch('/api/analizar', { method: 'POST', body: datos });
      }

      if (!respuesta.ok) {
        setError(await leerError(respuesta));
        return;
      }

      const cuerpo: unknown = await respuesta.json();
      const validado = InformeVisadoSchema.safeParse(cuerpo);
      if (!validado.success) {
        setError('La respuesta del servidor no tiene el formato de informe esperado. Inténtelo de nuevo.');
        return;
      }
      onResultado(validado.data);
    } catch (e) {
      setError(
        e instanceof Error && e.message
          ? `No se ha podido completar el análisis: ${e.message}`
          : 'No se ha podido completar el análisis. Compruebe la conexión e inténtelo de nuevo.',
      );
    } finally {
      setFase('inactivo');
    }
  }

  const idPista = `${idBase}-pista-ficheros`;

  return (
    <form onSubmit={enviar} className="flex flex-col gap-6" noValidate>
      {/* Paso 1: tipo de trabajo */}
      <fieldset className="flex flex-col gap-3" disabled={ocupado}>
        <legend className="mb-2 text-lg font-semibold">1. Tipo de trabajo profesional</legend>
        <div className="flex flex-col gap-2">
          {TIPOS_TRABAJO.map((tipo) => {
            const seleccionado = tipoTrabajo === tipo;
            return (
              <label
                key={tipo}
                className={`flex min-h-[44px] cursor-pointer items-center gap-3 rounded-xl border-2 bg-white p-4 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-sky-500 ${
                  seleccionado ? 'border-sky-600 bg-sky-50' : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <input
                  type="radio"
                  name="tipoTrabajo"
                  value={tipo}
                  checked={seleccionado}
                  onChange={() => setTipoTrabajo(tipo)}
                  className="size-5 shrink-0 accent-sky-600"
                />
                <span className="text-base font-medium">{ETIQUETAS_TIPO_TRABAJO[tipo]}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {/* Paso 2: ficheros PDF del expediente */}
      <section className="flex flex-col gap-3" aria-labelledby={`${idBase}-paso2`}>
        <h2 id={`${idBase}-paso2`} className="text-lg font-semibold">
          2. Documentación del expediente (PDF)
        </h2>

        {tipoTrabajo && ficherosEsperados.length > 0 && (
          <div className="rounded-xl border border-slate-200 bg-white">
            <button
              type="button"
              onClick={() => setVerFicheros((v) => !v)}
              aria-expanded={verFicheros}
              aria-controls={idPista}
              className="flex min-h-[44px] w-full items-center justify-between gap-2 px-4 py-2 text-left text-sm font-medium text-sky-800"
            >
              <span>Ficheros esperados según las Normas de Presentación</span>
              <ChevronDown
                aria-hidden="true"
                className={`size-5 shrink-0 transition-transform ${verFicheros ? 'rotate-180' : ''}`}
              />
            </button>
            {verFicheros && (
              <ul id={idPista} className="flex flex-col gap-1 border-t border-slate-200 px-4 py-3 text-sm">
                {ficherosEsperados.map((f) => (
                  <li key={f.id} className="flex flex-wrap items-baseline gap-x-2">
                    <span className="break-all font-mono text-slate-800">{f.nombre}</span>
                    <span className="text-xs text-slate-500">
                      {f.obligatoriedad === 'obligatorio' ? 'Obligatorio' : 'Condicional'}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (!ocupado) setArrastrando(true);
          }}
          onDragLeave={() => setArrastrando(false)}
          onDrop={alSoltar}
          className={`flex flex-col items-center gap-3 rounded-xl border-2 border-dashed p-6 text-center transition-colors ${
            arrastrando ? 'border-sky-500 bg-sky-50' : 'border-slate-300 bg-white'
          }`}
        >
          <UploadCloud aria-hidden="true" className="size-10 text-slate-400" />
          <p className="text-sm text-slate-600">
            <span className="hidden sm:inline">Arrastre aquí los PDF del expediente o </span>
            <span className="sm:hidden">Seleccione los PDF del expediente</span>
          </p>
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={ocupado}
            className="min-h-[44px] rounded-lg bg-slate-800 px-5 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50"
          >
            Seleccionar archivos PDF
          </button>
          <input
            ref={inputRef}
            type="file"
            accept="application/pdf"
            multiple
            className="sr-only"
            tabIndex={-1}
            aria-label="Archivos PDF del expediente"
            onChange={(e) => {
              anadirArchivos(e.target.files);
              e.target.value = '';
            }}
          />
          <p className="text-xs text-slate-500">
            Puede adjuntar varios PDF por expediente. Tamaño máximo recomendado: {TAMANO_MAXIMO_MB} MB por fichero.
          </p>
        </div>

        {rechazados.length > 0 && (
          <p role="alert" className="flex items-start gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-800">
            <XCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <span>
              Solo se admiten ficheros PDF. Se han descartado: <span className="break-all">{rechazados.join(', ')}</span>.
            </span>
          </p>
        )}

        {archivos.length > 0 && (
          <ul className="flex flex-col gap-2" aria-label="Archivos seleccionados">
            {archivos.map((archivo) => {
              const clave = claveArchivo(archivo);
              const excede = archivo.size > TAMANO_MAXIMO_MB * BYTES_POR_MB;
              return (
                <li key={clave} className="flex flex-col gap-1 rounded-xl border border-slate-200 bg-white p-3">
                  <div className="flex items-center gap-3">
                    <FileText aria-hidden="true" className="size-5 shrink-0 text-slate-500" />
                    <div className="min-w-0 flex-1">
                      <p className="break-all text-sm font-medium">{archivo.name}</p>
                      <p className="text-xs text-slate-500">{formatearMB(archivo.size)}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => quitarArchivo(clave)}
                      disabled={ocupado}
                      aria-label={`Quitar ${archivo.name}`}
                      className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
                    >
                      <Trash2 aria-hidden="true" className="size-5" />
                    </button>
                  </div>
                  {excede && (
                    <p className="flex items-start gap-2 text-xs text-amber-800">
                      <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                      <span>
                        Supera los {TAMANO_MAXIMO_MB} MB admitidos por fichero (Normas COAJ §2.1). Se analizará, pero
                        deberá dividirse antes de presentarlo a visado.
                      </span>
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {error && (
        <p role="alert" className="flex items-start gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-800">
          <XCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </p>
      )}

      <button
        type="submit"
        disabled={!puedeEnviar}
        aria-busy={ocupado}
        className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-sky-700 px-5 py-3 text-base font-semibold text-white hover:bg-sky-800 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600"
      >
        {ocupado ? (
          <>
            <Loader2 aria-hidden="true" className="size-5 animate-spin" />
            {fase === 'subiendo' ? 'Subiendo…' : 'Analizando…'}
          </>
        ) : (
          <>
            <Send aria-hidden="true" className="size-5" />
            Comprobar documentación
          </>
        )}
      </button>
      {!puedeEnviar && !ocupado && (
        <p className="-mt-4 text-center text-xs text-slate-500">
          Elija el tipo de trabajo y adjunte al menos un PDF para iniciar la comprobación.
        </p>
      )}
      <p className="sr-only" aria-live="polite">
        {fase === 'subiendo' ? 'Subiendo archivos' : fase === 'analizando' ? 'Analizando documentación' : ''}
      </p>
    </form>
  );
}
