/**
 * Lector básico de PDF sin dependencias (prototipo).
 * Extrae texto de PDF digitales sencillos (flujos sin comprimir o FlateDecode, fuentes con codificación simple).
 * No lee PDF escaneados (requieren OCR) ni fuentes con codificación CID compleja: en ese caso devuelve ok=false.
 * En el navegador se usa primero pdf.js (Apache-2.0, aprobado por la PO el 2026-12-11) y este lector queda de respaldo.
 */
export interface PdfText { ok: boolean; text: string; pages: number; reason?: string }

const latin1 = (b: Uint8Array) => { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return s; };

async function inflate(data: Uint8Array): Promise<Uint8Array | null> {
  try {
    const ds = new DecompressionStream('deflate');
    const out = new Blob([data.slice()]).stream().pipeThrough(ds);
    return new Uint8Array(await new Response(out).arrayBuffer());
  } catch { return null; }
}

function decodeLiteral(s: string): string {
  return s.replace(/\\([nrtbf()\\]|[0-7]{1,3})/g, (_, c: string) => {
    if (/^[0-7]+$/.test(c)) return String.fromCharCode(parseInt(c, 8));
    return ({ n: '\n', r: '\r', t: '\t', b: '\b', f: '\f' } as Record<string, string>)[c] ?? c;
  });
}

/** Extrae texto de los operadores Tj, TJ, ' y " de un flujo de contenido. */
export function textFromContent(c: string): string {
  const out: string[] = [];
  const re = /\[((?:\\.|[^\]])*)\]\s*TJ|\(((?:\\.|[^\\)])*)\)\s*(?:Tj|'|")|(T\*|Td|TD|ET)(?=\s|$)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(c))) {
    if (m[1] !== undefined) {
      const parts = [...m[1].matchAll(/\(((?:\\.|[^\\)])*)\)|(-?\d+(?:\.\d+)?)/g)];
      out.push(parts.map((p) => (p[1] !== undefined ? decodeLiteral(p[1]) : Number(p[2]) < -200 ? ' ' : '')).join(''));
    } else if (m[2] !== undefined) out.push(decodeLiteral(m[2]));
    else out.push('\n');
  }
  return out.join('').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

export async function extractPdfBasic(buf: ArrayBuffer): Promise<PdfText> {
  const bytes = new Uint8Array(buf);
  const raw = latin1(bytes);
  if (!raw.startsWith('%PDF')) return { ok: false, text: '', pages: 0, reason: 'El archivo no es un PDF.' };
  if (/\/Encrypt\b/.test(raw)) return { ok: false, text: '', pages: 0, reason: 'El PDF está protegido con contraseña o cifrado.' };
  const pages = (raw.match(/\/Type\s*\/Page\b/g) ?? []).length;
  const chunks: string[] = [];
  const re = /<<((?:(?!>>\s*stream)[\s\S])*?)>>\s*stream\r?\n/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(raw))) {
    const dict = m[1].slice(Math.max(0, m[1].lastIndexOf('obj')));  // solo el diccionario del objeto que contiene el flujo
    if (/\/Subtype\s*\/Image|\/Type\s*\/XObject|\/Length1|\/FontFile/.test(dict)) continue;
    const start = m.index + m[0].length;
    const end = raw.indexOf('endstream', start);
    if (end < 0) break;
    const len = Number((dict.match(/\/Length\s+(\d+)(?!\s+\d+\s+R)/) ?? [])[1]);
    let stop = len > 0 && start + len <= end ? start + len : end;
    while (stop > start && (bytes[stop - 1] === 10 || bytes[stop - 1] === 13)) stop--;
    let data: Uint8Array | null = bytes.subarray(start, stop);
    if (/\/FlateDecode/.test(dict)) data = await inflate(data);
    else if (/\/Filter/.test(dict)) continue;
    if (!data) continue;
    const txt = textFromContent(latin1(data));
    if (txt) chunks.push(txt);
    re.lastIndex = end;
  }
  const text = chunks.join('\n\n');
  const letters = (text.match(/[A-Za-zÁÉÍÓÚÑáéíóúñ]/g) ?? []).length;
  if (letters < 40) return { ok: false, text, pages, reason: 'No se encontró texto legible. Puede ser un PDF escaneado (requiere OCR) o con una codificación que este lector básico no soporta.' };
  return { ok: true, text, pages };
}

/** Lee el PDF con pdf.js (en el navegador) y reconstruye las líneas por posición; si falla, usa el lector básico. */
export async function extractPdfText(buf: ArrayBuffer): Promise<PdfText> {
  if (typeof window === 'undefined') return extractPdfBasic(buf);
  try {
    const pdfjs = await import('pdfjs-dist');
    const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
    pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
    const task = pdfjs.getDocument({ data: new Uint8Array(buf.slice(0)), disableFontFace: true, enableXfa: false });
    const doc = await task.promise;
    const pages: string[] = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      const tc = await page.getTextContent();
      let line = '', lastY: number | null = null; const lines: string[] = [];
      for (const it of tc.items as { str?: string; transform?: number[]; hasEOL?: boolean }[]) {
        if (typeof it.str !== 'string') continue;
        const y: number | null = it.transform ? Math.round(it.transform[5]) : lastY;
        if (lastY !== null && y !== null && Math.abs(y - lastY) > 2 && line.trim()) { lines.push(line.trim()); line = ''; }
        line += it.str; lastY = y;
        if (it.hasEOL) { lines.push(line.trim()); line = ''; }
      }
      if (line.trim()) lines.push(line.trim());
      pages.push(lines.filter(Boolean).join('\n'));
    }
    await task.destroy();
    const text = pages.join('\n\n').replace(/[ \t]{2,}/g, ' ');
    const letters = (text.match(/[A-Za-zÁÉÍÓÚÑáéíóúñ]/g) ?? []).length;
    if (letters < 40) return { ok: false, text, pages: doc.numPages, reason: 'El PDF no contiene texto seleccionable: parece escaneado. Se intentará leer con OCR.' };
    if (looksGarbled(text)) return { ok: false, text, pages: doc.numPages, reason: 'El texto incrustado en el PDF está dañado o es ilegible. Se intentará leer con OCR.' };
    return { ok: true, text, pages: doc.numPages };
  } catch (e) {
    const msg = String((e as Error)?.message ?? e);
    if (/password/i.test(msg)) return { ok: false, text: '', pages: 0, reason: 'El PDF está protegido con contraseña.' };
    return extractPdfBasic(buf);
  }
}

/** Detecta capas de texto inservibles (OCR de escáner de mala calidad o fuentes sin mapa de caracteres). */
export function looksGarbled(text: string): boolean {
  const toks = text.split(/\s+/).filter((t) => t.length >= 2);
  if (toks.length < 20) return false;
  const good = toks.filter((t) => /^[(¿¡"“«]?[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+[.,;:)"”»?!]*$|^[\d$.,%/-]+$/.test(t)).length;
  return good / toks.length < 0.55;
}
