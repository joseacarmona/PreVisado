'use client';

import { useEffect, useRef } from 'react';
import type { LucideIcon } from 'lucide-react';
import {
  ArrowDown,
  Ban,
  BookOpenText,
  CloudUpload,
  FileSearch,
  ListChecks,
  ListTodo,
  QuoteIcon,
  Sparkles,
  TrafficCone,
  X,
} from 'lucide-react';

interface PasoFlujo {
  icono: LucideIcon;
  titulo: string;
  descripcion: string;
}

const PASOS: PasoFlujo[] = [
  {
    icono: ListTodo,
    titulo: 'Selección del tipo de trabajo',
    descripcion:
      'En la primera pantalla se elige el tipo de trabajo (proyecto básico, de ejecución, básico y de ejecución, edificación fuera de la LOE, demolición o legalización), que determina los apartados y ficheros exigibles.',
  },
  {
    icono: CloudUpload,
    titulo: 'Subida directa de varios PDF a Vercel Blob',
    descripcion:
      'Los PDF del expediente se suben desde el navegador directamente a Vercel Blob, porque las funciones de Vercel limitan el cuerpo de la petición a 4,5 MB, mientras que las Normas COAJ admiten ficheros de hasta 18 MB.',
  },
  {
    icono: FileSearch,
    titulo: 'Extracción de texto por página',
    descripcion:
      'En el servidor, pdf-parse extrae el texto de cada página; se detecta si el PDF está escaneado sin OCR y se buscan indicios de firma digital.',
  },
  {
    icono: ListChecks,
    titulo: 'Comprobaciones formales deterministas',
    descripcion:
      'Reglas fijas, sin IA: nomenclatura de ficheros (Normas COAJ §2.2), tamaño máximo de 18 MB (§2.1), ficheros exigidos por tipo de trabajo (§1), índice y paginación, firma digital (§2.4) y documentos «NO PROCEDE» en legalización.',
  },
  {
    icono: BookOpenText,
    titulo: 'Recuperación (la «R» de RAG)',
    descripcion:
      'Se recupera el catálogo normalizado de apartados exigibles para el tipo de trabajo y los fragmentos de la normativa de src/data/normativa troceados por encabezados. No se usa base de datos vectorial.',
  },
  {
    icono: Sparkles,
    titulo: 'Generación aumentada con Gemini',
    descripcion:
      'Google Gemini recibe el esqueleto reducido de cada documento y la normativa recuperada, y devuelve una salida estructurada validada con Zod. Solo localiza apartados y datos identificativos; tiene prohibido emitir juicios técnicos.',
  },
  {
    icono: QuoteIcon,
    titulo: 'Verificación anti-alucinación de citas',
    descripcion:
      'Cada cita literal que aporta el modelo se contrasta con el texto realmente extraído del PDF; si no aparece, el apartado se marca como dudoso.',
  },
  {
    icono: TrafficCone,
    titulo: 'Semáforo determinista y borrado de los PDF',
    descripcion:
      'El estado verde, ámbar o rojo se calcula con reglas fijas a partir de las incidencias, y los PDF subidos se borran de Vercel Blob al terminar el análisis.',
  },
];

interface Props {
  abierto: boolean;
  onCerrar: () => void;
}

export default function ArquitecturaModal({ abierto, onCerrar }: Props) {
  const dialogoRef = useRef<HTMLDialogElement>(null);
  const disparadorRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const dialogo = dialogoRef.current;
    if (!dialogo) return;
    if (abierto && !dialogo.open) {
      disparadorRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      dialogo.showModal();
    } else if (!abierto && dialogo.open) {
      dialogo.close();
    }
  }, [abierto]);

  function alCerrar() {
    onCerrar();
    // Devuelve el foco al botón que abrió el modal.
    disparadorRef.current?.focus();
    disparadorRef.current = null;
  }

  return (
    <dialog
      ref={dialogoRef}
      aria-labelledby="arquitectura-titulo"
      onClose={alCerrar}
      onClick={(evento) => {
        // Cierra al pulsar sobre el fondo (fuera del contenido).
        if (evento.target === evento.currentTarget) dialogoRef.current?.close();
      }}
      className="m-auto max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-xl overflow-y-auto rounded-2xl bg-white p-0 text-slate-900 shadow-xl backdrop:bg-slate-900/60"
    >
      <div className="flex flex-col gap-4 p-4 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <h2 id="arquitectura-titulo" className="text-xl font-bold tracking-tight">
            ¿Cómo funciona el pre-visado?
          </h2>
          <button
            type="button"
            onClick={() => dialogoRef.current?.close()}
            className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-100"
          >
            <X aria-hidden="true" className="size-5" />
            <span className="sr-only">Cerrar</span>
          </button>
        </div>

        <p className="text-sm text-slate-600">
          Flujo RAG (generación aumentada por recuperación) que sigue el asistente para comprobar la corrección formal
          e integridad documental del expediente.
        </p>

        <ol className="flex flex-col">
          {PASOS.map((paso, indice) => {
            const Icono = paso.icono;
            return (
              <li key={paso.titulo} className="flex flex-col items-center">
                <div className="flex w-full items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-sky-100 text-sky-800">
                    <Icono aria-hidden="true" className="size-5" />
                  </span>
                  <div className="flex min-w-0 flex-col gap-1">
                    <h3 className="text-base font-semibold">
                      <span className="text-sky-800">{indice + 1}.</span> {paso.titulo}
                    </h3>
                    <p className="text-sm text-slate-700">{paso.descripcion}</p>
                  </div>
                </div>
                {indice < PASOS.length - 1 && (
                  <ArrowDown aria-hidden="true" className="my-1 size-5 text-slate-400" />
                )}
              </li>
            );
          })}
        </ol>

        <section
          aria-labelledby="arquitectura-que-no-hace"
          className="flex flex-col gap-2 rounded-xl border border-red-200 bg-red-50 p-3"
        >
          <h3 id="arquitectura-que-no-hace" className="flex items-center gap-2 text-base font-semibold text-red-900">
            <Ban aria-hidden="true" className="size-5 shrink-0" />
            Qué no hace
          </h3>
          <p className="text-sm text-red-900">
            No evalúa cálculos estructurales, el cumplimiento técnico de las instalaciones ni el diseño arquitectónico,
            ni emite juicios técnicos de fondo. Conforme al art. 2.3 de la Normativa Común de Visado, «el visado no
            comprenderá el control técnico de los elementos facultativos del trabajo profesional».
          </p>
        </section>

        <button
          type="button"
          onClick={() => dialogoRef.current?.close()}
          className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-sky-700 px-5 py-3 text-base font-semibold text-white hover:bg-sky-800"
        >
          Cerrar
        </button>
      </div>
    </dialog>
  );
}
