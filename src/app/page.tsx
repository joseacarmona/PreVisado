'use client';

import { useState } from 'react';
import { CircleHelp, RotateCcw, ShieldCheck } from 'lucide-react';
import UploadForm from '@/components/UploadForm';
import ArquitecturaModal from '@/components/ArquitecturaModal';
import InformeResultado from '@/components/InformeResultado';
import type { InformeVisado } from '@/lib/visado-schema';

export default function Inicio() {
  const [informe, setInforme] = useState<InformeVisado | null>(null);
  const [modalAbierto, setModalAbierto] = useState(false);

  function mostrarInforme(nuevo: InformeVisado) {
    setInforme(nuevo);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 p-4 pb-10 sm:p-6">
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <ShieldCheck aria-hidden="true" className="size-7 shrink-0 text-sky-700" />
            Asistente de Pre-Visado Colegial
          </h1>
          <button
            type="button"
            onClick={() => setModalAbierto(true)}
            aria-haspopup="dialog"
            className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-sky-800 hover:bg-sky-50"
          >
            <CircleHelp aria-hidden="true" className="size-5" />
            ¿Cómo funciona?
          </button>
        </div>
        <p className="text-sm text-slate-600">
          Comprueba únicamente la corrección formal y la integridad documental del expediente; no realiza ninguna
          revisión técnica del proyecto.
        </p>
      </header>

      {informe ? (
        <>
          <InformeResultado informe={informe} />
          <button
            type="button"
            onClick={() => {
              setInforme(null);
              window.scrollTo({ top: 0 });
            }}
            className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border-2 border-sky-700 bg-white px-5 py-3 text-base font-semibold text-sky-800 hover:bg-sky-50"
          >
            <RotateCcw aria-hidden="true" className="size-5" />
            Nuevo análisis
          </button>
        </>
      ) : (
        <UploadForm onResultado={mostrarInforme} />
      )}

      <ArquitecturaModal abierto={modalAbierto} onCerrar={() => setModalAbierto(false)} />
    </main>
  );
}
