'use client';

import { useId, useState } from 'react';
import type { ReactNode } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  CircleSlash,
  FileText,
  HelpCircle,
  Info,
  PenLine,
  Quote,
  ScanText,
  XCircle,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import {
  ETIQUETAS_DOCUMENTO,
  ETIQUETAS_TIPO_TRABAJO,
} from '@/lib/visado-schema';
import type {
  ApartadoComprobado,
  DatosIdentificativos,
  DocumentoProyecto,
  EstadoApartado,
  EstadoRequisito,
  Gravedad,
  InformeVisado,
  RequisitoFormal,
  Semaforo,
} from '@/lib/visado-schema';

interface InformeResultadoProps {
  informe: InformeVisado;
}

interface Estilo {
  icono: LucideIcon;
  texto: string;
  clase: string;
}

const SEMAFORO: Record<Semaforo, Estilo & { tarjeta: string }> = {
  verde: {
    icono: CheckCircle2,
    texto: 'Sin incidencias formales detectadas',
    clase: 'text-emerald-700',
    tarjeta: 'border-emerald-300 bg-emerald-50',
  },
  ambar: {
    icono: AlertTriangle,
    texto: 'Revisar antes de presentar',
    clase: 'text-amber-700',
    tarjeta: 'border-amber-300 bg-amber-50',
  },
  rojo: {
    icono: XCircle,
    texto: 'Incidencias que impedirían el visado',
    clase: 'text-red-700',
    tarjeta: 'border-red-300 bg-red-50',
  },
};

const ESTADO_APARTADO: Record<EstadoApartado, Estilo> = {
  presente: { icono: CheckCircle2, texto: 'Presente', clase: 'text-emerald-700' },
  dudoso: { icono: HelpCircle, texto: 'Dudoso', clase: 'text-amber-700' },
  ausente: { icono: XCircle, texto: 'Ausente', clase: 'text-red-700' },
  no_aplica: { icono: CircleSlash, texto: 'No aplica', clase: 'text-slate-500' },
};

const ESTADO_REQUISITO: Record<EstadoRequisito, Estilo> = {
  cumple: { icono: CheckCircle2, texto: 'Cumple', clase: 'text-emerald-700' },
  dudoso: { icono: HelpCircle, texto: 'Dudoso', clase: 'text-amber-700' },
  incumple: { icono: XCircle, texto: 'Incumple', clase: 'text-red-700' },
  no_aplica: { icono: CircleSlash, texto: 'No aplica', clase: 'text-slate-500' },
};

const GRAVEDAD: Record<Gravedad, { texto: string; clase: string }> = {
  bloqueante: { texto: 'Bloqueante', clase: 'bg-red-100 text-red-800' },
  advertencia: { texto: 'Advertencia', clase: 'bg-amber-100 text-amber-800' },
  informativo: { texto: 'Informativo', clase: 'bg-slate-100 text-slate-700' },
};

const CAMPOS_IDENTIFICATIVOS: { clave: keyof DatosIdentificativos; etiqueta: string }[] = [
  { clave: 'titulo', etiqueta: 'Título del trabajo' },
  { clave: 'promotor', etiqueta: 'Promotor' },
  { clave: 'autor', etiqueta: 'Arquitecto autor' },
  { clave: 'numeroColegiado', etiqueta: 'Nº de colegiado' },
  { clave: 'emplazamiento', etiqueta: 'Emplazamiento' },
  { clave: 'fecha', etiqueta: 'Fecha' },
];

const ORDEN_DOCUMENTOS = Object.keys(ETIQUETAS_DOCUMENTO) as DocumentoProyecto[];

const formatearMB = (bytes: number): string =>
  `${(bytes / (1024 * 1024)).toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} MB`;

function Chip({ children, clase }: { children: ReactNode; clase: string }) {
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${clase}`}>{children}</span>;
}

function IndicadorEstado({ estilo }: { estilo: Estilo }) {
  const Icono = estilo.icono;
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 text-xs font-semibold ${estilo.clase}`}>
      <Icono aria-hidden="true" className="size-5" />
      <span>{estilo.texto}</span>
    </span>
  );
}

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">{titulo}</h2>
      {children}
    </section>
  );
}

function Desplegable({
  titulo,
  children,
  inicialmenteAbierto = false,
  claseBoton = '',
  comoEncabezado = false,
}: {
  titulo: ReactNode;
  children: ReactNode;
  inicialmenteAbierto?: boolean;
  claseBoton?: string;
  /** Envuelve el botón en un <h3> (los encabezados no pueden ir dentro de un <button>). */
  comoEncabezado?: boolean;
}) {
  const id = useId();
  const [abierto, setAbierto] = useState(inicialmenteAbierto);
  const boton = (
    <button
        type="button"
        aria-expanded={abierto}
        aria-controls={id}
        onClick={() => setAbierto((v) => !v)}
        className={`flex min-h-[44px] w-full items-center justify-between gap-2 text-left ${claseBoton}`}
      >
        {titulo}
        <ChevronDown aria-hidden="true" className={`size-5 shrink-0 transition-transform ${abierto ? 'rotate-180' : ''}`} />
      </button>
  );
  return (
    <>
      {comoEncabezado ? <h3 className="text-base font-semibold">{boton}</h3> : boton}
      {abierto && <div id={id}>{children}</div>}
    </>
  );
}

function FilaApartado({ apartado }: { apartado: ApartadoComprobado }) {
  return (
    <li className="flex flex-col gap-2 border-t border-slate-100 px-4 py-3 first:border-t-0">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="min-w-0 flex-1 text-sm font-medium">{apartado.nombre}</p>
        <IndicadorEstado estilo={ESTADO_APARTADO[apartado.estado]} />
      </div>
      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
        <Chip clase={apartado.obligatoriedad === 'obligatorio' ? 'bg-sky-100 text-sky-800' : 'bg-slate-100 text-slate-700'}>
          {apartado.obligatoriedad === 'obligatorio' ? 'Obligatorio' : 'Condicional'}
        </Chip>
        {apartado.archivo && (
          <span className="inline-flex items-center gap-1 break-all">
            <FileText aria-hidden="true" className="size-3.5 shrink-0" />
            {apartado.archivo}
            {apartado.pagina !== null && <span className="whitespace-nowrap">· pág. {apartado.pagina}</span>}
          </span>
        )}
      </div>
      {apartado.citaLiteral && (
        <Desplegable
          claseBoton="text-xs font-medium text-sky-800"
          titulo={
            <span className="inline-flex items-center gap-1">
              <Quote aria-hidden="true" className="size-3.5" />
              Ver cita literal del documento
            </span>
          }
        >
          <blockquote className="rounded-lg border-l-4 border-slate-300 bg-slate-50 p-3 text-xs italic text-slate-700">
            «{apartado.citaLiteral}»
          </blockquote>
        </Desplegable>
      )}
      {apartado.observacion && <p className="text-sm text-slate-700">{apartado.observacion}</p>}
      <p className="text-xs text-slate-500">Referencia: {apartado.referencia}</p>
    </li>
  );
}

function TarjetaRequisito({ requisito }: { requisito: RequisitoFormal }) {
  const gravedad = GRAVEDAD[requisito.gravedad];
  return (
    <li className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="min-w-0 flex-1 text-sm font-medium">{requisito.descripcion}</p>
        <IndicadorEstado estilo={ESTADO_REQUISITO[requisito.estado]} />
      </div>
      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
        <Chip clase={gravedad.clase}>{gravedad.texto}</Chip>
        {requisito.archivo && (
          <span className="inline-flex items-center gap-1 break-all">
            <FileText aria-hidden="true" className="size-3.5 shrink-0" />
            {requisito.archivo}
          </span>
        )}
      </div>
      {requisito.observacion && <p className="text-sm text-slate-700">{requisito.observacion}</p>}
      <p className="text-xs text-slate-500">Referencia: {requisito.referencia}</p>
    </li>
  );
}

export default function InformeResultado({ informe }: InformeResultadoProps) {
  const semaforo = SEMAFORO[informe.semaforo];
  const IconoSemaforo = semaforo.icono;

  const contar = (estado: EstadoApartado) => informe.apartados.filter((a) => a.estado === estado).length;
  const requisitosIncumplidos = informe.requisitosFormales.filter((r) => r.estado === 'incumple').length;

  const grupos = ORDEN_DOCUMENTOS.map((documento) => ({
    documento,
    apartados: informe.apartados.filter((a) => a.documento === documento),
  })).filter((g) => g.apartados.length > 0);

  return (
    <article className="flex flex-col gap-6" aria-labelledby="titulo-informe">
      <h2 id="titulo-informe" className="sr-only">
        Informe de pre-visado
      </h2>

      {/* Semáforo */}
      <section className={`flex flex-col gap-3 rounded-2xl border-2 p-5 ${semaforo.tarjeta}`} aria-live="polite">
        <div className={`flex items-center gap-3 ${semaforo.clase}`}>
          <IconoSemaforo aria-hidden="true" className="size-10 shrink-0" />
          <p className="text-xl font-bold">{semaforo.texto}</p>
        </div>
        <p className="text-sm font-medium text-slate-700">{ETIQUETAS_TIPO_TRABAJO[informe.tipoTrabajo]}</p>
        <p className="text-sm text-slate-800">{informe.resumen}</p>
        <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
          {[
            { etiqueta: 'Presentes', valor: contar('presente') },
            { etiqueta: 'Dudosos', valor: contar('dudoso') },
            { etiqueta: 'Ausentes', valor: contar('ausente') },
            { etiqueta: 'Requisitos incumplidos', valor: requisitosIncumplidos },
          ].map((c) => (
            <div key={c.etiqueta} className="flex flex-col rounded-lg bg-white/70 p-2">
              <dt className="text-xs text-slate-600">{c.etiqueta}</dt>
              <dd className="text-lg font-semibold">{c.valor}</dd>
            </div>
          ))}
        </dl>
      </section>

      {informe.avisos.length > 0 && (
        <Seccion titulo="Avisos">
          <ul className="flex flex-col gap-2">
            {informe.avisos.map((aviso, i) => (
              <li key={i} className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                <span>{aviso}</span>
              </li>
            ))}
          </ul>
        </Seccion>
      )}

      <Seccion titulo="Datos identificativos">
        <dl className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4">
          {CAMPOS_IDENTIFICATIVOS.map(({ clave, etiqueta }) => {
            const valor = informe.datosIdentificativos[clave];
            return (
              <div key={clave} className="flex flex-col gap-0.5">
                <dt className="text-xs font-medium text-slate-500">{etiqueta}</dt>
                <dd className={`break-words text-sm ${valor ? 'text-slate-900' : 'italic text-slate-500'}`}>
                  {valor ?? 'No detectado'}
                </dd>
              </div>
            );
          })}
        </dl>
      </Seccion>

      {informe.requisitosFormales.length > 0 && (
        <Seccion titulo="Requisitos formales de presentación">
          <ul className="flex flex-col gap-2">
            {informe.requisitosFormales.map((r) => (
              <TarjetaRequisito key={r.id} requisito={r} />
            ))}
          </ul>
        </Seccion>
      )}

      {grupos.length > 0 && (
        <Seccion titulo="Apartados mínimos exigibles">
          <div className="flex flex-col gap-3">
            {grupos.map(({ documento, apartados }) => {
              const incidencias = apartados.filter((a) => a.estado === 'ausente' || a.estado === 'dudoso').length;
              return (
                <section key={documento} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                  <Desplegable
                    inicialmenteAbierto={incidencias > 0}
                    claseBoton="px-4 py-3"
                    comoEncabezado
                    titulo={
                      <span className="flex flex-1 flex-wrap items-center gap-2">
                        {ETIQUETAS_DOCUMENTO[documento]}
                        <span className="text-xs font-normal text-slate-500">
                          {apartados.length} {apartados.length === 1 ? 'apartado' : 'apartados'}
                        </span>
                        {incidencias > 0 && (
                          <Chip clase="bg-amber-100 text-amber-800">
                            {incidencias} {incidencias === 1 ? 'incidencia' : 'incidencias'}
                          </Chip>
                        )}
                      </span>
                    }
                  >
                    <ul className="border-t border-slate-200">
                      {apartados.map((a) => (
                        <FilaApartado key={a.id} apartado={a} />
                      ))}
                    </ul>
                  </Desplegable>
                </section>
              );
            })}
          </div>
        </Seccion>
      )}

      {informe.archivos.length > 0 && (
        <Seccion titulo="Archivos analizados">
          <ul className="flex flex-col gap-2">
            {informe.archivos.map((archivo) => (
              <li key={archivo.nombre} className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white p-3">
                <p className="flex items-start gap-2 break-all text-sm font-medium">
                  <FileText aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-slate-500" />
                  {archivo.nombre}
                </p>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                  <span>
                    {archivo.paginas} {archivo.paginas === 1 ? 'página' : 'páginas'}
                  </span>
                  <span>{formatearMB(archivo.tamanoBytes)}</span>
                  <span className={`inline-flex items-center gap-1 ${archivo.conTexto ? 'text-emerald-700' : 'text-red-700'}`}>
                    <ScanText aria-hidden="true" className="size-3.5" />
                    {archivo.conTexto ? 'Texto extraíble' : 'Sin texto extraíble (¿escaneado sin OCR?)'}
                  </span>
                  <span className={`inline-flex items-center gap-1 ${archivo.firmaDetectada ? 'text-emerald-700' : 'text-amber-700'}`}>
                    <PenLine aria-hidden="true" className="size-3.5" />
                    {archivo.firmaDetectada ? 'Indicios de firma digital' : 'Sin indicios de firma digital'}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </Seccion>
      )}

      <p className="flex items-start gap-2 rounded-xl bg-slate-100 p-4 text-xs text-slate-600">
        <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        <span>{informe.descargo}</span>
      </p>
    </article>
  );
}
