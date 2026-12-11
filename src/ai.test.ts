import { describe, it, expect } from 'vitest';
import { mergeAi } from './ai';
import type { ExtractionResult } from './extract';

const doc = 'ESCRITURA PÚBLICA NÚMERO 45,678\nOtorga poder general a favor del señor Persona Ficticia C.';
const base = (): ExtractionResult => ({ engine: 'reglas', docType: 'poder', fedatario: { kind: 'notario', instrumentType: 'escritura', warnings: [] }, warnings: [],
  fields: [{ key: 'instrument', value: '', found: false, citation: null, confidence: 'baja' }, { key: 'grantee', value: '', found: false, citation: null, confidence: 'baja' }, { key: 'limits', value: '', found: false, citation: null, confidence: 'baja' }] });

describe('mergeAi', () => {
  it('acepta solo valores con cita literal del documento', () => {
    const raw = JSON.stringify({ instrument: { value: '45,678', quote: 'ESCRITURA PÚBLICA NÚMERO 45,678' }, grantee: { value: 'Persona Ficticia C', quote: 'a favor del señor Persona Ficticia C' }, limits: { value: 'Hasta 1 millón', quote: 'hasta un millón de pesos' } });
    const r = mergeAi(doc, raw, base(), 'prueba');
    expect(r.fields.find((f) => f.key === 'instrument')?.value).toBe('45,678');
    expect(r.fields.find((f) => f.key === 'grantee')?.citation?.line).toBe(2);
    expect(r.fields.find((f) => f.key === 'limits')?.found).toBe(false);
    expect(r.warnings.some((w) => w.includes('limits'))).toBe(true);
  });
  it('rechaza respuestas que no son JSON', () => {
    expect(() => mergeAi(doc, 'no es json', base(), 'prueba')).toThrow();
  });
});
