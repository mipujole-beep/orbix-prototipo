import { describe, it, expect } from 'vitest';
import { extractPdfText } from './pdf';
import { extractAuto, SAMPLE_CONSTITUTION } from './extract';

const bytes = (s: string) => Uint8Array.from(s, (c) => c.charCodeAt(0) & 0xff);
const cat = (...xs: Uint8Array[]) => { const o = new Uint8Array(xs.reduce((n, x) => n + x.length, 0)); let i = 0; xs.forEach((x) => { o.set(x, i); i += x.length; }); return o; };
/** Construye un PDF mínimo sintético con el texto dado (una línea por operador Tj, flujo FlateDecode). */
async function makePdf(text: string): Promise<ArrayBuffer> {
  const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  const content = 'BT /F1 10 Tf 40 800 Td\n' + text.split('\n').map((l) => `(${esc(l)}) Tj T*`).join('\n') + '\nET';
  const z = new Uint8Array(await new Response(new Blob([bytes(content)]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
  const head = bytes(`%PDF-1.4\n1 0 obj <</Type /Catalog /Pages 2 0 R>> endobj\n2 0 obj <</Type /Pages /Kids [3 0 R] /Count 1>> endobj\n3 0 obj <</Type /Page /Parent 2 0 R /Contents 4 0 R>> endobj\n4 0 obj <</Length ${z.length} /Filter /FlateDecode>>\nstream\n`);
  return cat(head, z, bytes('\nendstream endobj\ntrailer <</Root 1 0 R>>\n%%EOF')).buffer as ArrayBuffer;
}

describe('lector básico de PDF', () => {
  it('extrae el texto de una póliza sintética y el extractor la reconoce', async () => {
    const r = await extractPdfText(await makePdf(SAMPLE_CONSTITUTION));
    if (!r.ok) console.log(r.reason, r.text.slice(0, 200));
    expect(r.ok).toBe(true);
    expect(r.pages).toBe(1);
    expect(r.text).toMatch(/Corredor Público número 15/);
    const x = extractAuto(r.text);
    expect(x.docType).toBe('constitucion');
    expect(x.fedatario.kind).toBe('corredor');
  });
  it('rechaza archivos que no son PDF o sin texto', async () => {
    expect((await extractPdfText(new TextEncoder().encode('hola').buffer as ArrayBuffer)).ok).toBe(false);
    expect((await extractPdfText(await makePdf(''))).ok).toBe(false);
  });
});
