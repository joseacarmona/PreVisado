import fs from 'node:fs';
import path from 'node:path';
import type { ApartadoExigible } from './catalogo';
import type { TipoTrabajo } from './visado-schema';

/**
 * Recuperación de contexto normativo (la «R» de RAG) sobre los textos oficiales de src/data/normativa.
 * El corpus es pequeño y está estructurado por encabezados, así que se trocea por «## » y se recupera
 * por sección (según el tipo de trabajo) y por coincidencia léxica (según el apartado).
 * No requiere base vectorial ni embeddings.
 */

export interface FragmentoNormativo {
  id: string;
  fuente: string;
  /** Sección de nivel superior: «1.1», «2.1», «Artículo 16»… */
  seccion: string;
  titulo: string;
  texto: string;
}

const DIRECTORIO_NORMATIVA = path.join(process.cwd(), 'src', 'data', 'normativa');

const FUENTES: Record<string, string> = {
  'NORMAS-PRESENTACION-VISADO-COAJ.md': 'Normas de Presentación COAJ',
  'Normativa_Comun_Visado_AGO_30112023.md': 'Normativa Común de Visado (CSCAE)',
};

const RE_SECCION_NUMERADA = /^(\d+(?:\.\d+)?)\s+[A-ZÁÉÍÓÚÑ]/;
const RE_ARTICULO = /^(Artículo \d+)\.?-/;

export function trocearMarkdown(contenido: string, fuente: string, prefijoId: string): FragmentoNormativo[] {
  const fragmentos: FragmentoNormativo[] = [];
  let seccion = 'preambulo';
  let titulo = 'Preámbulo';
  let lineas: string[] = [];

  const cerrar = () => {
    const texto = lineas.join('\n').replace(/\n{3,}/g, '\n\n').trim();
    if (texto.length > 0 || titulo !== 'Preámbulo') {
      fragmentos.push({ id: `${prefijoId}-${fragmentos.length}`, fuente, seccion, titulo, texto: `${titulo}\n${texto}`.trim() });
    }
    lineas = [];
  };

  for (const linea of contenido.split(/\r?\n/)) {
    if (linea.startsWith('## ')) {
      cerrar();
      titulo = linea.slice(3).trim();
      const numerada = RE_SECCION_NUMERADA.exec(titulo);
      const articulo = RE_ARTICULO.exec(titulo);
      if (numerada) seccion = numerada[1];
      else if (articulo) seccion = articulo[1];
    } else {
      lineas.push(linea);
    }
  }
  cerrar();
  return fragmentos;
}

let cache: FragmentoNormativo[] | null = null;

export function cargarFragmentos(): FragmentoNormativo[] {
  if (cache) return cache;
  const ficheros = fs.readdirSync(DIRECTORIO_NORMATIVA).filter((n) => n.endsWith('.md')).sort();
  cache = ficheros.flatMap((nombre, i) =>
    trocearMarkdown(
      fs.readFileSync(path.join(DIRECTORIO_NORMATIVA, nombre), 'utf8'),
      FUENTES[nombre] ?? nombre.replace(/\.md$/, ''),
      `n${i}`,
    ),
  );
  return cache;
}

/** Secciones de las Normas COAJ que regulan cada tipo de trabajo. */
const SECCIONES_POR_TIPO: Record<TipoTrabajo, string[]> = {
  edificacion_loe_basico: ['1.1'],
  edificacion_loe_ejecucion: ['1.1', '4'],
  edificacion_loe_basico_ejecucion: ['1.1'],
  edificacion_no_loe: ['1.2'],
  demolicion: ['1.3'],
  legalizacion: ['1.4'],
};

/** Secciones comunes a todo trabajo: contenido general, protocolo, tramitación, incidencias y objeto del visado. */
const SECCIONES_COMUNES = ['1', '2.1', '2.2', '3', '7', '8', 'Artículo 2', 'Artículo 16', 'Artículo 19'];

const enSeccion = (seccion: string, buscadas: string[]) => buscadas.includes(seccion);

export function recuperarContexto(
  tipo: TipoTrabajo,
  opciones: { maxCaracteres?: number } = {},
): FragmentoNormativo[] {
  const max = opciones.maxCaracteres ?? 24_000;
  const fragmentos = cargarFragmentos();
  // Primero lo específico del tipo de trabajo; después lo común.
  const ordenados = [
    ...fragmentos.filter((f) => enSeccion(f.seccion, SECCIONES_POR_TIPO[tipo])),
    ...fragmentos.filter((f) => enSeccion(f.seccion, SECCIONES_COMUNES)),
  ];
  const resultado: FragmentoNormativo[] = [];
  let total = 0;
  for (const f of ordenados) {
    if (total + f.texto.length > max) continue;
    resultado.push(f);
    total += f.texto.length;
  }
  return resultado;
}

export function normalizar(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9ñ]+/g, ' ')
    .trim();
}

/** Devuelve el fragmento normativo más afín al apartado, dentro de las secciones de su tipo de trabajo. */
export function fragmentoParaApartado(
  apartado: ApartadoExigible,
  tipo: TipoTrabajo,
): FragmentoNormativo | undefined {
  const candidatos = cargarFragmentos().filter((f) =>
    enSeccion(f.seccion, [...SECCIONES_POR_TIPO[tipo], ...SECCIONES_COMUNES]),
  );
  const terminos = [apartado.nombre, ...apartado.palabrasClave].map(normalizar).filter(Boolean);

  let mejor: FragmentoNormativo | undefined;
  let mejorPuntuacion = 0;
  for (const f of candidatos) {
    const titulo = normalizar(f.titulo);
    const cuerpo = normalizar(f.texto);
    let puntuacion = 0;
    for (const t of terminos) {
      if (titulo.includes(t)) puntuacion += 3;
      else if (cuerpo.includes(t)) puntuacion += 1;
    }
    // Preferir las secciones específicas del tipo frente a las comunes.
    if (enSeccion(f.seccion, SECCIONES_POR_TIPO[tipo])) puntuacion += 0.5;
    if (puntuacion > mejorPuntuacion) {
      mejor = f;
      mejorPuntuacion = puntuacion;
    }
  }
  return mejor;
}
