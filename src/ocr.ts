/**
 * OCR local en el navegador con tesseract.js (Apache-2.0) y datos de español (MIT), aprobado por la PO el 2026-12-11.
 * Todos los archivos se sirven desde /ocr (copiados por scripts/copy-ocr-assets.mjs): el documento no sale del equipo.
 * El texto reconocido siempre pasa por revisión humana; la confianza baja se informa.
 */
export interface OcrResult { ok: boolean; text: string; pages: number; confidence: number; reason?: string }
export type Progress = (msg: string, pct: number) => void;

import { getSettings, OCR_SCALE } from './settings';

type Worker = Awaited<ReturnType<typeof import('tesseract.js')['createWorker']>>;

async function makeWorker(): Promise<Worker> {
  const { createWorker, OEM } = await import('tesseract.js');
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  const w = await createWorker('spa', OEM.LSTM_ONLY, {
    workerPath: `${base}/ocr/worker.min.js`, corePath: `${base}/ocr/core`, langPath: `${base}/ocr/lang`, gzip: true, workerBlobURL: false,
  });
  await w.setParameters({ preserve_interword_spaces: '1', user_defined_dpi: '300' });
  return w;
}

/** Escala de grises y estiramiento de contraste: mejora mucho los escaneos pálidos o con fondo gris. */
function enhance(c: HTMLCanvasElement) {
  const g = c.getContext('2d', { willReadFrequently: true })!; const img = g.getImageData(0, 0, c.width, c.height); const d = img.data;
  const hist = new Uint32Array(256);
  for (let i = 0; i < d.length; i += 4) { const y = (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000 | 0; d[i] = y; hist[y]++; }
  const n = d.length / 4; let lo = 0, hi = 255, acc = 0;
  for (; lo < 255 && (acc += hist[lo]) < n * 0.01; lo++); acc = 0;
  for (; hi > 0 && (acc += hist[hi]) < n * 0.01; hi--);
  const k = 255 / Math.max(1, hi - lo);
  for (let i = 0; i < d.length; i += 4) { const v = Math.max(0, Math.min(255, (d[i] - lo) * k)); d[i] = d[i + 1] = d[i + 2] = v; }
  g.putImageData(img, 0, 0);
}

function rotated(src: HTMLCanvasElement, deg: number): HTMLCanvasElement {
  if (!deg) return src;
  const c = document.createElement('canvas'); const swap = deg % 180 !== 0;
  c.width = swap ? src.height : src.width; c.height = swap ? src.width : src.height;
  const g = c.getContext('2d')!; g.translate(c.width / 2, c.height / 2); g.rotate((deg * Math.PI) / 180); g.drawImage(src, -src.width / 2, -src.height / 2);
  return c;
}

/** Reconoce un lienzo; si la confianza es baja y está activado, prueba la página girada y se queda con la mejor lectura. */
async function recognizeBest(w: Worker, c: HTMLCanvasElement, tryRotate: boolean, fixed: number | null) {
  const run = async (deg: number) => { const r = await w.recognize(rotated(c, deg)); return { deg, text: r.data.text.trim(), conf: r.data.confidence }; };
  if (fixed !== null) return run(fixed);
  let best = await run(0);
  if (tryRotate && best.conf < 60) for (const deg of [90, 270, 180]) { const r = await run(deg); if (r.conf > best.conf + 5) best = r; if (best.conf >= 75) break; }
  return best;
}

/** Convierte cada página del PDF en imagen (con pdf.js), la mejora y la reconoce. */
export async function ocrPdf(buf: ArrayBuffer, onProgress?: Progress): Promise<OcrResult> {
  const st = getSettings();
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
  const task = pdfjs.getDocument({ data: new Uint8Array(buf.slice(0)), disableFontFace: true, enableXfa: false });
  const doc = await task.promise;
  const total = Math.min(doc.numPages, st.ocrMaxPages);
  onProgress?.('Preparando el reconocimiento de texto', 2);
  const worker = await makeWorker();
  const texts: string[] = []; let conf = 0; let rot: number | null = null;
  try {
    for (let n = 1; n <= total; n++) {
      onProgress?.(`Reconociendo texto, página ${n} de ${total}`, Math.round(((n - 1) / total) * 100));
      const page = await doc.getPage(n);
      const base = page.getViewport({ scale: 1 });
      const scale = Math.min(OCR_SCALE[st.ocrQuality], 4000 / Math.max(base.width, base.height));
      const vp = page.getViewport({ scale });
      const canvas = document.createElement('canvas'); canvas.width = Math.ceil(vp.width); canvas.height = Math.ceil(vp.height);
      await page.render({ canvas, viewport: vp }).promise;
      enhance(canvas);
      const r = await recognizeBest(worker, canvas, st.ocrAutoRotate, rot);
      if (n === 1 && r.deg) rot = r.deg;  // si la primera página venía girada, se aplica igual a las demás
      texts.push(r.text); conf += r.conf;
      canvas.width = canvas.height = 0;
    }
  } finally { await worker.terminate(); await task.destroy(); }
  onProgress?.('Listo', 100);
  const notes = [doc.numPages > total ? `Solo se leyeron las primeras ${total} páginas de ${doc.numPages} (ajustable en Ajustes).` : '', rot ? `Las páginas venían giradas ${rot}°; se corrigieron.` : ''].filter(Boolean).join(' ');
  return finish(texts, total, conf / Math.max(1, total), notes || undefined);
}

/** Reconoce una foto o imagen escaneada (JPG, PNG, WebP). Respeta la orientación de la foto del celular. */
export async function ocrImage(file: Blob, onProgress?: Progress): Promise<OcrResult> {
  const st = getSettings();
  if (/heic|heif/i.test(file.type) || /\.hei[cf]$/i.test((file as File).name ?? '')) return { ok: false, text: '', pages: 0, confidence: 0, reason: 'Las fotos HEIC del iPhone no se pueden leer en el navegador. Expórtela como JPG (en el iPhone: Ajustes › Cámara › Formatos › Más compatible) o tómele una captura de pantalla.' };
  onProgress?.('Preparando la imagen', 2);
  let bmp: ImageBitmap;
  try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch { return { ok: false, text: '', pages: 0, confidence: 0, reason: 'No se pudo abrir la imagen. Use JPG o PNG.' }; }
  const long = Math.max(bmp.width, bmp.height);
  const k = long < 1800 ? 1800 / long : long > 4000 ? 4000 / long : 1;
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  const g = c.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(bmp, 0, 0, c.width, c.height); bmp.close();
  enhance(c);
  onProgress?.('Reconociendo texto', 30);
  const worker = await makeWorker();
  try { const r = await recognizeBest(worker, c, st.ocrAutoRotate, null); onProgress?.('Listo', 100); return finish([r.text], 1, r.conf, r.deg ? `La imagen venía girada ${r.deg}°; se corrigió.` : undefined); }
  finally { await worker.terminate(); }
}

function finish(texts: string[], pages: number, confidence: number, note?: string): OcrResult {
  const text = texts.join('\n\n').replace(/[ \t]{2,}/g, ' ').replace(/\n{3,}/g, '\n\n');
  const letters = (text.match(/[A-Za-zÁÉÍÓÚÑáéíóúñ]/g) ?? []).length;
  if (letters < 40) return { ok: false, text, pages, confidence, reason: `No se pudo reconocer texto suficiente (confianza ${Math.round(confidence)} %). Pruebe con calidad "alta" en Ajustes, o con un escaneo más nítido, derecho y con buena luz (300 dpi o más).` };
  return { ok: true, text, pages, confidence: Math.round(confidence), reason: note };
}

/** Genera un PDF "escaneado" sintético (solo imagen, sin texto seleccionable) para demostrar y probar el OCR. */
export async function buildScannedSample(text: string): Promise<ArrayBuffer> {
  const W = 1240, H = 1754; // A4 a 150 dpi
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  g.fillStyle = '#f7f4ec'; g.fillRect(0, 0, W, H);
  g.save(); g.translate(W / 2, H / 2); g.rotate(-0.006); g.translate(-W / 2, -H / 2);
  g.fillStyle = '#1d1b22'; g.font = '26px "Times New Roman", serif';
  let y = 130;
  for (const para of text.split('\n')) {
    let line = '';
    for (const w of para.split(' ')) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > W - 220) { g.fillText(line, 110, y); y += 38; line = w; } else line = t; }
    g.fillText(line, 110, y); y += 44;
  }
  g.restore();
  for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(60,50,40,${Math.random() * 0.12})`; g.fillRect(Math.random() * W, Math.random() * H, 1.5, 1.5); }
  const jpg = new Uint8Array(await (await new Promise<Blob>((r) => c.toBlob((b) => r(b!), 'image/jpeg', 0.8))).arrayBuffer());
  const enc = (s: string) => Uint8Array.from(s, (ch) => ch.charCodeAt(0));
  const content = enc('q 595 0 0 842 0 0 cm /Im1 Do Q');
  const objs: Uint8Array[] = [
    enc('<</Type /Catalog /Pages 2 0 R>>'),
    enc('<</Type /Pages /Kids [3 0 R] /Count 1>>'),
    enc('<</Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources <</XObject <</Im1 5 0 R>>>> /Contents 4 0 R>>'),
    new Uint8Array([...enc(`<</Length ${content.length}>>\nstream\n`), ...content, ...enc('\nendstream')]),
    new Uint8Array([...enc(`<</Type /XObject /Subtype /Image /Width ${W} /Height ${H} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length}>>\nstream\n`), ...jpg, ...enc('\nendstream')]),
  ];
  const parts: Uint8Array[] = [enc('%PDF-1.4\n')]; const offs: number[] = []; let len = parts[0].length;
  objs.forEach((o, i) => { offs.push(len); const p = new Uint8Array([...enc(`${i + 1} 0 obj\n`), ...o, ...enc('\nendobj\n')]); parts.push(p); len += p.length; });
  parts.push(enc(`xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offs.map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer <</Size ${objs.length + 1} /Root 1 0 R>>\nstartxref\n${len}\n%%EOF\n`));
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let i = 0; parts.forEach((p) => { out.set(p, i); i += p.length; });
  return out.buffer;
}
