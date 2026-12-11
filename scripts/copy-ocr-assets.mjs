// Copia los archivos del OCR (tesseract.js, Apache-2.0; datos de español, MIT) a public/ocr para servirlos localmente,
// sin depender de CDN externos. Se ejecuta antes de dev y build.
import { cpSync, mkdirSync, readdirSync, existsSync } from 'node:fs';
const out = 'public/ocr';
mkdirSync(`${out}/core`, { recursive: true }); mkdirSync(`${out}/lang`, { recursive: true });
cpSync('node_modules/tesseract.js/dist/worker.min.js', `${out}/worker.min.js`);
for (const f of readdirSync('node_modules/tesseract.js-core')) if (/^tesseract-core.*lstm\.(wasm\.js|wasm|js)$/.test(f)) cpSync(`node_modules/tesseract.js-core/${f}`, `${out}/core/${f}`);
const lang = 'node_modules/@tesseract.js-data/spa/4.0.0_best_int/spa.traineddata.gz';
if (!existsSync(lang)) throw new Error('Faltan los datos de idioma español');
cpSync(lang, `${out}/lang/spa.traineddata.gz`);
console.log('OCR: archivos copiados a', out);
