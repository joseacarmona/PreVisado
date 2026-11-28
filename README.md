# Asistente de Pre-Visado Colegial (IA + RAG)

Aplicación web *mobile-first* que actúa como asistente de pre-visado para un Colegio Oficial de Arquitectos. Analiza los PDF de un expediente mediante RAG (generación aumentada por recuperación) sobre la normativa de `src/data/normativa/` (Normas de Presentación de Visado del COAJ y Normativa Común de Visado del CSCAE).

## Alcance estricto

- **Qué hace:** comprueba exclusivamente la **corrección formal e integridad documental** del trabajo: que incluye los apartados mínimos exigidos según la normativa aplicable (memoria, planos, pliego de condiciones, mediciones y presupuesto en proyectos regulados por el CTE/LOE), los ficheros exigidos por tipo de trabajo, la nomenclatura y el tamaño de los ficheros, el índice y la paginación, los datos identificativos y los indicios de firma digital.
- **Qué no hace:** no evalúa cálculos estructurales, el cumplimiento técnico de las instalaciones ni el diseño arquitectónico, ni emite juicios técnicos de fondo. Conforme al art. 2.3 de la Normativa Común de Visado, «el visado no comprenderá el control técnico de los elementos facultativos del trabajo profesional».

El resultado es orientativo y no sustituye al visado colegial.

## Stack

- Next.js 16 (App Router) y React 19, TypeScript estricto.
- Tailwind CSS v4 y `lucide-react`.
- Vercel AI SDK (`ai`) con Google Gemini (`@ai-sdk/google`) y salida estructurada validada con `zod`.
- `pdf-parse` (solo en el servidor) para la extracción de texto.
- Vercel Blob (`@vercel/blob`) para la subida directa de los PDF.
- Vitest para los tests.

## Requisitos

- Node.js ≥ 22.

## Puesta en marcha

```bash
npm install
npm run dev
```

Crea un fichero `.env.local` en la raíz con las variables de la tabla siguiente (no se versiona):

```bash
GOOGLE_GENERATIVE_AI_API_KEY=
GOOGLE_MODEL=gemini-2.5-flash
BLOB_READ_WRITE_TOKEN=
NEXT_PUBLIC_SUBIDA_BLOB=1
```

## Variables de entorno

| Variable | Uso |
|---|---|
| `GOOGLE_GENERATIVE_AI_API_KEY` | Clave de Google Gemini. Sin ella, el análisis ejecuta igualmente las comprobaciones formales deterministas y marca los apartados como dudosos. |
| `GOOGLE_MODEL` | Modelo de Gemini. Por defecto, `gemini-2.5-flash`. |
| `BLOB_READ_WRITE_TOKEN` | Token del almacén de Vercel Blob para la subida directa desde el navegador. |
| `NEXT_PUBLIC_SUBIDA_BLOB` | Con valor `1`, el cliente sube los PDF a Vercel Blob y envía solo las URL al análisis. |
| `NEXT_PUBLIC_BLOB_ACCESS` | Tipo de acceso del almacén Blob: `private` (por defecto, recomendado por contener datos personales) o `public`. Debe coincidir con la configuración del almacén; si no coincide, Vercel rechaza la subida y, tras los reintentos del SDK, la aplicación muestra un error (como máximo a los 5 minutos por archivo). |

Sin `BLOB_READ_WRITE_TOKEN` y `NEXT_PUBLIC_SUBIDA_BLOB=1`, el cliente envía los PDF directamente en un `FormData` multipart: es suficiente en local, pero en Vercel queda limitado a unos 4,5 MB por petición.

## Comandos

| Comando | Descripción |
|---|---|
| `npm run dev` | Servidor de desarrollo. |
| `npm test` | Tests (Vitest). |
| `npm run typecheck` | Verificación de tipos (`tsc --noEmit`). |
| `npm run lint` | ESLint. |
| `npm run build` | Build de producción. |

## Despliegue en Vercel

1. Importar el repositorio en Vercel.
2. Crear un almacén de Vercel Blob y vincularlo al proyecto (esto define `BLOB_READ_WRITE_TOKEN`).
3. Definir `GOOGLE_GENERATIVE_AI_API_KEY`, `GOOGLE_MODEL` (opcional) y `NEXT_PUBLIC_SUBIDA_BLOB=1`.
4. Desplegar.

## Contrato de la API

### `POST /api/analizar`

Acepta dos formatos:

- **JSON** (recomendado; obligatorio en Vercel para ficheros grandes):

  ```json
  {
    "tipoTrabajo": "…",
    "archivos": [{ "url": "https://<almacén>.private.blob.vercel-storage.com/expedientes/…pdf", "nombre": "…", "tamanoBytes": 123456 }]
  }
  ```

  Solo se admiten URL del almacén propio (`<almacén>.private.blob.vercel-storage.com` o `<almacén>.public.blob.vercel-storage.com`, donde `<almacén>` sale de `BLOB_READ_WRITE_TOKEN`). Los blobs privados se descargan con el token del servidor, que nunca se envía a otros hosts. Los blobs se borran al terminar el análisis.

- **Multipart `FormData`**: campo `tipoTrabajo` y campo `archivos` repetido por cada PDF.

Respuesta: un `InformeVisado` (definido en `src/lib/visado-schema.ts`) o `{ "error": "…" }` con código 4xx/5xx.

### `POST /api/subida`

Emite los tokens de subida directa de cliente a Vercel Blob. Solo admite rutas `expedientes/*.pdf`, tipo `application/pdf` y un tamaño máximo de 25 MB por fichero.

## Límites

- Hasta 30 ficheros por expediente.
- El tamaño máximo de 18 MB por fichero de las Normas COAJ (§2.1) se comprueba y, si se supera, se informa como incidencia bloqueante.

## Estructura del proyecto

```text
src/
├── app/
│   ├── api/analizar/route.ts      # Análisis del expediente (JSON con URL de Blob o FormData)
│   ├── api/subida/route.ts        # Tokens de subida directa a Vercel Blob
│   ├── layout.tsx
│   └── page.tsx                   # Vista principal (formulario + informe)
├── components/
│   ├── UploadForm.tsx             # Tipo de trabajo y carga de varios PDF
│   ├── InformeResultado.tsx       # Semáforo y tarjetas por documento
│   └── ArquitecturaModal.tsx      # Explicación del flujo RAG
├── data/
│   └── normativa/                 # Corpus normativo del RAG
└── lib/
    ├── analizador.ts              # Orquestación del análisis
    ├── catalogo.ts                # Apartados y ficheros exigibles por tipo de trabajo
    ├── comprobaciones-formales.ts # Comprobaciones deterministas
    ├── generador-ia.ts            # Gemini con salida estructurada Zod
    ├── pdf-extractor.ts           # Texto por página y detección de PDF escaneado
    ├── rag-retriever.ts           # Recuperación de fragmentos normativos
    ├── verificar-citas.ts         # Verificación anti-alucinación de citas
    └── visado-schema.ts           # Esquemas Zod y tipos compartidos
```

## Privacidad

Los PDF de un expediente contienen datos personales (promotor, técnicos, emplazamiento). La aplicación no los persiste: los blobs se borran tras el análisis. No obstante, el texto extraído se envía a Google Gemini, por lo que deben revisarse las condiciones de tratamiento de datos del proveedor y su adecuación al RGPD antes de usarla con expedientes reales.

## Limitaciones conocidas

- La firma digital solo se detecta por indicios; no se valida criptográficamente.
- El texto de las hojas de planos puede extraerse de forma deficiente.
- En Windows, `next build` local compila y pasa lint y tipos, pero ha fallado al generar las páginas estáticas con `spawn UNKNOWN` (véase el registro L6 en `odd/tasks/previsado-mvp.md`).
