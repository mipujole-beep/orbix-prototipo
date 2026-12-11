import type { ProviderId } from './ai';

/** Ajustes de la app (guardados solo en este navegador). Valores indicativos: las reglas siguen pendientes de validación jurídica (D02). */
export interface Settings {
  orgName: string;
  defaultLang: 'es' | 'en';
  renewalWindowDays: number;   // anticipación para marcar un órgano "por renovar"
  powerWarnDays: number;       // anticipación para marcar un poder "por vencer"
  bcThreshold: number;         // umbral indicativo de beneficiario controlador (%)
  ocrQuality: 'rapida' | 'normal' | 'alta';
  ocrMaxPages: number;
  ocrAutoRotate: boolean;      // probar páginas giradas si la confianza es baja
  ocrForce: boolean;           // leer con OCR aunque el PDF traiga texto
  aiProvider: ProviderId;
  aiModel: string;
  aiBaseUrl: string;           // solo para "otra compatible" u Ollama
  aiKeyStore: 'session' | 'local';
  docling: boolean;            // leer documentos con un servidor Docling
  doclingUrl: string;
  doclingOcr: boolean;
  doclingTables: 'fast' | 'accurate';
  forms: string[];             // catálogo de tipos sociales
}

export const DEFAULT_SETTINGS: Settings = {
  orgName: '', defaultLang: 'es', renewalWindowDays: 180, powerWarnDays: 60, bcThreshold: 25,
  ocrQuality: 'normal', ocrMaxPages: 30, ocrAutoRotate: true, ocrForce: false,
  aiProvider: 'none', aiModel: '', aiBaseUrl: '', aiKeyStore: 'session',
  docling: false, doclingUrl: 'http://localhost:5001', doclingOcr: true, doclingTables: 'accurate',
  forms: ['S.A. de C.V.', 'S.A.P.I. de C.V.', 'S.A.S.', 'S. de R.L. de C.V.', 'S.C.', 'A.C.'],
};

const KEY = 'orbix-proto-settings-v1';
let cache: Settings | null = null;

export function getSettings(): Settings {
  if (cache) return cache;
  try { const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null; cache = { ...DEFAULT_SETTINGS, ...(raw ? JSON.parse(raw) : {}) }; }
  catch { cache = { ...DEFAULT_SETTINGS }; }
  return cache!;
}
export function saveSettings(s: Settings) { cache = s; localStorage.setItem(KEY, JSON.stringify(s)); }
export function resetSettings(): Settings { cache = { ...DEFAULT_SETTINGS }; localStorage.removeItem(KEY); return cache; }

/** Escala de render para OCR según la calidad elegida. */
export const OCR_SCALE = { rapida: 1.5, normal: 2.2, alta: 3 } as const;
