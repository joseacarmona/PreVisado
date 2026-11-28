import { describe, expect, it } from 'vitest';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { construirEsqueleto, detectarFirma, extraerPdf, ErrorPdf } from './pdf-extractor';
import type { ArchivoAnalizable } from './comprobaciones-formales';

async function crearPdf(paginas: string[][]): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const fuente = await doc.embedFont(StandardFonts.Helvetica);
  for (const lineas of paginas) {
    const pagina = doc.addPage([595, 842]);
    lineas.forEach((linea, i) => pagina.drawText(linea, { x: 50, y: 780 - i * 20, size: 12, font: fuente }));
  }
  return doc.save();
}

describe('extraerPdf', () => {
  it('extrae el texto de cada página con su número', async () => {
    const bytes = await crearPdf([['MEMORIA DESCRIPTIVA'], ['INDICE', '1. AGENTES'], ['1. AGENTES', 'Promotor: Ayuntamiento']]);
    const r = await extraerPdf(bytes, 'M01_MEMORIA DESCRIPTIVA.pdf');
    expect(r.nombre).toBe('M01_MEMORIA DESCRIPTIVA.pdf');
    expect(r.paginas).toHaveLength(3);
    expect(r.paginas[0]).toMatchObject({ numero: 1 });
    expect(r.paginas[2].texto).toContain('Promotor: Ayuntamiento');
    expect(r.conTexto).toBe(true);
    expect(r.tamanoBytes).toBe(bytes.byteLength);
    expect(r.firmaDetectada).toBe(false);
  });

  it('marca sin texto un PDF de páginas vacías (escaneado sin OCR)', async () => {
    const r = await extraerPdf(await crearPdf([[], []]), 'PL_PLANOS.pdf');
    expect(r.conTexto).toBe(false);
  });

  it('rechaza un fichero que no es PDF', async () => {
    await expect(extraerPdf(new TextEncoder().encode('hola'), 'x.pdf')).rejects.toBeInstanceOf(ErrorPdf);
    await expect(extraerPdf(new TextEncoder().encode('hola'), 'x.pdf')).rejects.toThrow(/no es un PDF válido/);
  });

  it('rechaza un fichero vacío', async () => {
    await expect(extraerPdf(new Uint8Array(), 'x.pdf')).rejects.toThrow(/vacío/);
  });
});

describe('detectarFirma', () => {
  it('detecta los indicios de un diccionario de firma', () => {
    const bytes = new TextEncoder().encode('%PDF-1.7 << /Type /Sig /Filter /Adobe.PPKLite /ByteRange [0 100 200 300] >>');
    expect(detectarFirma(bytes)).toBe(true);
  });

  it('no detecta firma sin /ByteRange', () => {
    expect(detectarFirma(new TextEncoder().encode('%PDF-1.7 << /Type /Page >>'))).toBe(false);
  });
});

describe('construirEsqueleto', () => {
  const archivo = (paginas: string[]): ArchivoAnalizable => ({
    nombre: 'M01_MEMORIA DESCRIPTIVA.pdf',
    tamanoBytes: 1,
    conTexto: true,
    firmaDetectada: false,
    paginas: paginas.map((texto, i) => ({ numero: i + 1, texto })),
  });

  it('incluye portada, índice y encabezados con su número de página', () => {
    const relleno = 'texto corriente '.repeat(200);
    const esqueleto = construirEsqueleto([
      archivo(['PORTADA PROYECTO BÁSICO', `ÍNDICE\n1. Agentes .... 3`, `1. AGENTES\n${relleno}`, `${relleno}\n2. INFORMACIÓN PREVIA\n${relleno}`]),
    ]);
    expect(esqueleto).toContain('### ARCHIVO: M01_MEMORIA DESCRIPTIVA.pdf');
    expect(esqueleto).toContain('[pág. 1]');
    expect(esqueleto).toContain('PORTADA PROYECTO BÁSICO');
    expect(esqueleto).toContain('1. Agentes .... 3');
    expect(esqueleto).toMatch(/\[pág\. 4\][^]*2\. INFORMACIÓN PREVIA/);
    expect(esqueleto.length).toBeLessThan(relleno.length * 3);
  });

  it('respeta el límite total de caracteres', () => {
    const paginas = Array.from({ length: 300 }, (_, i) => `${i + 1}. CAPÍTULO ${i}\n${'x'.repeat(500)}`);
    expect(construirEsqueleto([archivo(paginas)], { maxCaracteres: 5000 }).length).toBeLessThanOrEqual(5200);
  });
});
