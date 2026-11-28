import type { NextConfig } from 'next';
import path from 'node:path';

const nextConfig: NextConfig = {
  // pdf-parse (pdf.js) debe cargarse como dependencia externa de Node en el servidor.
  serverExternalPackages: ['pdf-parse', 'pdfjs-dist', '@napi-rs/canvas'],
  // La normativa en Markdown se lee en tiempo de ejecución desde las rutas de API.
  outputFileTracingIncludes: {
    '/api/analizar': ['./src/data/normativa/**/*'],
  },
  outputFileTracingRoot: path.join(__dirname),
};

export default nextConfig;
