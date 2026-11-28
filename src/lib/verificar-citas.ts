import type { ArchivoAnalizable } from './comprobaciones-formales';
import { normalizar } from './rag-retriever';
import type { ApartadoEvaluadoIA } from './visado-schema';

/**
 * Verificación anti-alucinación: comprueba que la cita literal devuelta por el modelo existe
 * realmente en el texto extraído de los PDF y corrige su ubicación (archivo y página) si procede.
 * Función pura: no accede a red ni a disco.
 */

export const MENSAJE_CITA_NO_VERIFICADA = 'No se ha podido verificar la cita en el texto extraído';
const MENSAJE_SIN_CITA = 'El análisis automático no ha aportado una cita literal que acredite el apartado';
const MENSAJE_UBICACION_CORREGIDA = 'Ubicación corregida tras verificar la cita en el texto extraído.';

export type ItemCitado = Pick<ApartadoEvaluadoIA, 'estado' | 'archivo' | 'pagina' | 'citaLiteral' | 'observacion'>;

export interface ItemVerificado {
  estado: ApartadoEvaluadoIA['estado'];
  archivo: string | null;
  pagina: number | null;
  observacion: string;
}

interface Ubicacion {
  archivo: string;
  pagina: number;
}

type Pagina = ArchivoAnalizable['paginas'][number];

/** Texto normalizado por página, cacheado para no repetir la normalización en cada apartado. */
const cacheNormalizado = new WeakMap<Pagina, string>();

function textoNormalizado(pagina: Pagina): string {
  let texto = cacheNormalizado.get(pagina);
  if (texto === undefined) {
    texto = ` ${normalizar(pagina.texto)} `;
    cacheNormalizado.set(pagina, texto);
  }
  return texto;
}

function buscarEnArchivo(archivo: ArchivoAnalizable, cita: string, paginaPreferente: number | null): Ubicacion | null {
  // Coincidencia por palabras completas sobre el texto normalizado.
  const contiene = (pagina: Pagina) => textoNormalizado(pagina).includes(` ${cita} `);
  if (paginaPreferente !== null) {
    const preferida = archivo.paginas.find((p) => p.numero === paginaPreferente);
    if (preferida && contiene(preferida)) return { archivo: archivo.nombre, pagina: preferida.numero };
  }
  const otra = archivo.paginas.find(contiene);
  return otra ? { archivo: archivo.nombre, pagina: otra.numero } : null;
}

function anadirObservacion(base: string, extra: string): string {
  return base.trim() ? `${base.trim()} ${extra}` : extra;
}

export function verificarCita(item: ItemCitado, archivos: ArchivoAnalizable[]): ItemVerificado {
  const observacion = item.observacion ?? '';
  if (item.estado !== 'presente') {
    return { estado: item.estado, archivo: item.archivo, pagina: item.pagina, observacion };
  }

  const cita = normalizar(item.citaLiteral ?? '');
  if (!cita) {
    return { estado: 'dudoso', archivo: item.archivo, pagina: item.pagina, observacion: MENSAJE_SIN_CITA };
  }

  // Orden de búsqueda: archivo indicado (página indicada primero) y después el resto de archivos.
  const indicado = archivos.find((a) => a.nombre === item.archivo);
  const ordenados = indicado ? [indicado, ...archivos.filter((a) => a !== indicado)] : archivos;
  for (const archivo of ordenados) {
    const ubicacion = buscarEnArchivo(archivo, cita, archivo === indicado ? item.pagina : null);
    if (!ubicacion) continue;
    const corregida = ubicacion.archivo !== item.archivo || ubicacion.pagina !== item.pagina;
    return {
      estado: 'presente',
      archivo: ubicacion.archivo,
      pagina: ubicacion.pagina,
      observacion: corregida ? anadirObservacion(observacion, MENSAJE_UBICACION_CORREGIDA) : observacion,
    };
  }

  return { estado: 'dudoso', archivo: item.archivo, pagina: item.pagina, observacion: MENSAJE_CITA_NO_VERIFICADA };
}
