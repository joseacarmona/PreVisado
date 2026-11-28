# previsado-mvp — Asistente de Pre-Visado Colegial (RAG sobre PDF)

Aplicación web mobile-first que comprueba solo la corrección formal e integridad documental de un expediente (varios PDF) frente a la normativa de `src/data/normativa/` (Normas de Presentación COAJ y Normativa Común de Visado CSCAE). Rama: `feat/previsado-mvp`.

## Specs

- **S1** — Alcance: «un asistente de visado de colegio oficial de arquitectos con RAG (generación aumentada por recuperación) sobre ficheros en PDF que contemple solo la Corrección formal e integridad documental, es decir Comprueba que el trabajo incluye los apartados mínimos exigidos según la normativa aplicable (como memoria, planos, pliego de condiciones, mediciones y presupuesto en proyectos regulados por el CTE/LOE) y cumple los requisitos formales de presentación».
- **S2** — Interfaz: «diseñado como web responsive (adaptable a móvil)».
- **S3** — Proveedor de LLM: «google».
- **S4** — Despliegue: «Vercel».
- **S5** — Corpus RAG: «el texto oficial está en data/normativa» (ruta real: `src/data/normativa/`).
- **S6** — Tipo de trabajo: «se elige en la primera pagina».
- **S7** — Archivos: «Varios pdf por expediente».

## Tasks

| ID | Specs | Ruta | Estado | Commit |
|---|---|---|---|---|
| T1 | S2, S4 | inline | hecho | 1167995 |
| T2 | S1 | inline | hecho | 1167995 |
| T3 | S1, S5, S6 | inline | hecho | 1167995 |
| T4 | S1, S7 | gentle-ai-worker (paralelo con T5) | hecho | 1167995 |
| T5 | S1, S7 | gentle-ai-worker (paralelo con T4) | hecho | 1167995 |
| T6 | S1, S3, S4, S7 | gentle-ai-worker · Risk item 2 → verify | hecho | 1167995 |
| T7 | S2, S6, S7 | gentle-ai-worker | hecho | 1167995 |
| T8 | S1, S2 | gentle-ai-worker | hecho | 1167995 |

- **T1** Base Next.js 15 (App Router, TS `strict`), Tailwind, Vitest, `lucide-react`.
- **T2** `src/lib/visado-schema.ts`: esquemas Zod del informe y cálculo determinista del semáforo.
- **T3** `src/lib/catalogo.ts` (apartados exigibles por tipo de trabajo según las Normas COAJ §1.1–1.4) y `src/lib/rag-retriever.ts` (troceado por encabezados de `src/data/normativa/*.md` y recuperación por tipo y apartado).
- **T4** `src/lib/pdf-extractor.ts`: texto por página, detección de PDF escaneado sin OCR, esqueleto reducido para el LLM.
- **T5** `src/lib/comprobaciones-formales.ts`: nomenclatura de ficheros (Normas COAJ §2.2), tamaño máximo 18 MB, ficheros exigidos por tipo, indicios de firma digital, índice y paginación.
- **T6** Subida directa a Vercel Blob (`/api/subida`) y `/api/analizar` (Gemini con salida estructurada Zod, verificación de citas, borrado de blobs).
- **T7** UI: `UploadForm` (tipo de trabajo en la primera pantalla, varios PDF) e `InformeResultado` (semáforo, tarjetas por documento).
- **T8** `ArquitecturaModal`, aviso legal, README y actualización de `AGENTS.md` (contrato del endpoint).

## Log

- **L1** (petición original): «Planifica un asistente de visado de colegio oficial de arquitectos con RAG (generación aumentada por recuperación) sobre ficheros en PDF que contemple solo la Corrección formal e integridad documental, es decir Comprueba que el trabajo incluye los apartados mínimos exigidos según la normativa aplicable (como memoria, planos, pliego de condiciones, mediciones y presupuesto en proyectos regulados por el CTE/LOE) y cumple los requisitos formales de presentación, diseñado como web responsive (adaptable a móvil).»
- **L2** (decisiones del usuario): «decision 1: google, 2: Vercel, 3: el texto oficial está en data/normativa, 4: se elige en la primera pagina. Varios pdf por expediente»
- **L3** (interpretación): «se elige en la primera pagina» se toma como selector del tipo de trabajo en la pantalla inicial, con todos los tipos que cubren las Normas COAJ §1: edificación LOE (básico, ejecución, básico y ejecución), edificación fuera de LOE, demolición y legalización.
- **L4** (decisión técnica): Vercel limita el cuerpo de las funciones a ~4,5 MB y las Normas COAJ permiten ficheros de hasta 18 MB; los PDF se suben directamente desde el navegador a Vercel Blob y `/api/analizar` recibe JSON con las URL. Esto sustituye al contrato `FormData` de `AGENTS.md`, que se actualiza en T8.
- **L5** Memoria Engram no disponible en esta sesión (sin herramientas `mem_*` en el agente principal): sin espejo `odd/previsado-mvp/tasks`.
- **L6** Incidente de entorno: `next build` local compila, pasa lint y tipos, pero falla al generar páginas estáticas con `spawn UNKNOWN` (errno -4094, Windows); con `workerThreads` falla con DataCloneError. Pendiente de comprobar en el build de Vercel (Linux).
- **L7** Tramo de commits: T1 supera las ~400 líneas porque incluye el corpus normativo aportado por el usuario (~1.700 líneas de Markdown); el resto de tareas va en commits independientes por tarea.
- **L8** Tests RED de T4 y T5 escritos por el agente principal antes de delegar; T4 y T5 se implementan en paralelo con superficies disjuntas (umbral de contexto alcanzado).
- **L6** Incidente de entorno: `next build` local compila, pasa lint y tipos, pero falla al generar páginas estáticas con `spawn UNKNOWN` (errno -4094, Windows); con `workerThreads` falla con DataCloneError. Pendiente de comprobar en el build de Vercel (Linux).
- **L7** Tramo de commits: T1 supera las ~400 líneas porque incluye el corpus normativo aportado por el usuario (~1.700 líneas de Markdown); el resto va en un commit por tarea.
- **L8** Tests RED de T4 y T5 escritos por el agente principal antes de delegar; T4 y T5 se implementan en paralelo con superficies disjuntas (umbral de contexto alcanzado).
- **L9** T7 sin tests de componentes (no hay entorno DOM y no se añaden dependencias); verificado con tsc y eslint. Suite completa tras T4/T5/T7: 49/49 tests, tsc y eslint OK.
- **L10** La política de seguridad del entorno bloqueó crear `.env.example`; las variables se documentan en el README (bloque para `.env.local`). Suite tras T6/T8: 70/70 tests, tsc y eslint OK.
- **L11** Evaluación RDD de 61d1ebd..e57f53a: riesgo alto (escalado por el item 2), revisión nativa no debida (por debajo del presupuesto); plan: autoverificación del worker + verificador independiente (gentle-ai-verify sobre b5d1928).
- **L12** gentle-ai-verify sobre b5d1928: PASS (S1, S3, S7 cumplidos; S4 cumplido en código, build de Vercel sin comprobar). Corregidos en b978180: F1 (blobs sin borrar con cuerpo JSON inválido; test RED→GREEN) y F3 (/api/subida reenviaba mensajes internos). Pendientes como mejora: F2 limpieza programada de blobs abandonados y restringir el borrado al almacén propio; F4 sin autenticación ni límite de peticiones en /api/analizar y /api/subida; F5 multipart leído entero antes de comprobar tamaños (solo local). Suite: 71/71, tsc y eslint OK.
- **L13** El usuario reinició el repositorio git: el historial por tareas y la rama `feat/previsado-mvp` se sustituyeron por un único commit `1167995 Initial commit` en `main` (ya en `origin/main`). La tabla de tareas apunta a ese commit; los identificadores citados en entradas anteriores del Log son históricos y ya no existen. Comprobado tras el reinicio: 39 archivos, 71/71 tests, tsc y eslint OK.
