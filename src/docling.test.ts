import { describe, it, expect, vi, afterEach } from 'vitest';
import { cleanMarkdown, convertWithDocling } from './docling';

afterEach(() => vi.unstubAllGlobals());

describe('docling', () => {
  it('limpia el Markdown sin perder el texto', () => {
    expect(cleanMarkdown('## ESCRITURA NÚMERO 1\n\n![img](data:image/png;base64,AAA)\n**Poder** general')).toBe('ESCRITURA NÚMERO 1\n\nPoder general');
  });
  it('envía el archivo a /v1/convert/file y devuelve el texto', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ document: { md_content: '# PODER GENERAL\nNotario 250' }, status: 'success', processing_time: 2.5 }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const r = await convertWithDocling(new Blob(['%PDF']), 'a.pdf', { url: 'http://localhost:5001/', ocr: true, tables: 'fast' });
    expect(r.ok).toBe(true);
    expect(r.text).toBe('PODER GENERAL\nNotario 250');
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('http://localhost:5001/v1/convert/file');
    expect((init.body as FormData).get('to_formats')).toBe('md');
  });
  it('explica cuando Docling no está abierto', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch'); }));
    await expect(convertWithDocling(new Blob(['x']), 'a.pdf', { url: '', ocr: true, tables: 'fast' })).rejects.toThrow(/No se encontró Docling/);
  });
});
