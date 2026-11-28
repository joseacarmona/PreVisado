# AGENTS.md - Asistente de Pre-Visado Colegial (IA + RAG)

## 1. Visión y Alcance del Proyecto
Consiste en una aplicación web *mobile-first* que actúa como **Asistente de Pre-Visado para un Colegio Oficial de Arquitectos** en España.

### Regla de Oro del Dominio (Alcance Estricto)
- **QUÉ HACE:** Comprueba exclusivamente la **corrección formal e integridad documental** de proyectos arquitectónicos en PDF (presencia de apartados mínimos exigidos por el Anejo I del CTE, LOE y Reglamento de Visado, índices, numeración, datos identificativos).
- **QUÉ NO HACE (PROHIBIDO):** Jamás debe evaluar cálculos estructurales, cumplimiento técnico de instalaciones, diseño arquitectónico ni emitir juicios técnicos de fondo. Cualquier prompt o lógica generada debe respetar este límite legal y funcional.

## 2. Stack Tecnológico y Convenciones
- **Framework:** Next.js 16 (App Router) con TypeScript estricto (`strict: true`).
- **Estilos:** Tailwind CSS (enfoque *mobile-first*, sin tablas anchas que rompan el viewport móvil).
- **IA y Salidas Estructuradas:** Vercel AI SDK (`ai`) con Google Gemini como proveedor de LLM (`@ai-sdk/google`) combinado con `zod` (`generateObject`). No usar respuestas en texto plano sin esquema.
- **Procesamiento PDF:** `pdf-parse` ejecutado únicamente en el servidor (API Routes / Server Actions).
- **Iconografía:** `lucide-react`.

## 3. Arquitectura y Estructura de Carpetas
```text
src/
├── app/
│   ├── api/analizar/route.ts    # Endpoint POST: recibe JSON con URLs de Vercel Blob (o FormData en local) + tipoTrabajo, aplica RAG y devuelve JSON validado
│   ├── api/subida/route.ts      # Endpoint POST: emite tokens de subida directa a Vercel Blob (solo PDF)
│   ├── layout.tsx               # Layout principal con metadatos y fuente limpia
│   └── page.tsx                 # Vista principal responsive (Formulario + Resultados)
├── components/
│   ├── UploadForm.tsx           # Selector de tipo de expediente y área de carga de PDF
│   ├── InformeResultado.tsx     # Renderizado móvil (tarjetas, semáforo, checklist de apartados)
│   └── ArquitecturaModal.tsx    # Explicación visual del flujo RAG para la defensa ante el tribunal
├── data/
│   └── normativa/               # Base de conocimiento RAG (Anejo I CTE, LOE, Normas de Visado)
└── lib/
    ├── analizador.ts            # Orquestación del análisis: extracción, comprobaciones, RAG, IA y semáforo
    ├── catalogo.ts              # Catálogo normalizado de apartados y ficheros exigibles por tipo de trabajo
    ├── comprobaciones-formales.ts # Comprobaciones deterministas (nomenclatura, tamaño, ficheros exigidos, firma, índice)
    ├── generador-ia.ts          # Llamada a Gemini con salida estructurada Zod
    ├── pdf-extractor.ts         # Extracción de texto por página, detección de PDF escaneado y esqueleto reducido
    ├── rag-retriever.ts         # Lógica de recuperación de contexto normativo según tipo de trabajo
    ├── verificar-citas.ts       # Verificación anti-alucinación de citas literales contra el texto extraído
    └── visado-schema.ts         # Esquemas Zod y tipos TypeScript compartidos (Front/Back)
```

## 4. Directrices de Desarrollo para Agentes IA
1. **Tipado Compartido:** Todos los tipos de respuesta de la IA deben inferirse desde `src/lib/visado-schema.ts` usando `z.infer<typeof ...>`. Nunca duplicar interfaces manualmente.
2. **Optimización de Contexto (Tokens):** Al procesar PDFs largos en `route.ts`, priorizar la extracción de portada, índice general, encabezados de capítulos y metadatos de paginación. No enviar documentos completos de cientos de páginas sin filtrar.
3. **Diseño Mobile-First:**
   - Usar tarjetas apiladas (`flex-col`) con indicadores visuales claros (semáforos de estado: verde/ámbar/rojo).
   - Garantizar áreas táctiles cómodas (`min-h-[44px]`) en botones y selectores.
   - Evitar dependencias pesadas de UI; usar Tailwind puro y `lucide-react`.
4. **Manejo de Errores:** Validar siempre en el servidor que el archivo recibido sea `application/pdf`, no esté vacío y tenga texto extraíble (alertar claramente si es un PDF escaneado sin OCR).
5. **Idioma:** Todo el código (variables, comentarios, tipos) y toda la interfaz de usuario y prompts deben estar redactados en **español de España** con terminología arquitectónica y colegial precisa.

## 5. Comandos Útiles
- Desarrollo local: `npm run dev`
- Tests: `npm test`
- Verificación de tipos antes de desplegar: `npx tsc --noEmit`
- Build de producción: `npm run build`

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
