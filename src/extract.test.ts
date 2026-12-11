import { describe, it, expect } from 'vitest';
import { extractDeterministic, SAMPLE_POWER } from './extract';
import { seed, ownershipChains, powerLifecycle, capitalReconciles } from './data';

const get = (r: ReturnType<typeof extractDeterministic>, k: string) => r.fields.find((f) => f.key === k)!;

describe('extracción determinista de poder (sintético)', () => {
  const r = extractDeterministic(SAMPLE_POWER);
  it('extrae campos con cita de línea', () => {
    expect(get(r, 'instrument').value).toBe('45,678');
    expect(get(r, 'date').value).toBe('2024-03-14');
    expect(get(r, 'grantor').value).toBe('Operadora Ejemplo Uno, S.A. de C.V.');
    expect(get(r, 'grantee').value).toBe('Persona Ficticia C');
    expect(get(r, 'faculties').value).toContain('Pleitos y cobranzas');
    expect(get(r, 'limits').value).toContain('$500,000.00');
    expect(get(r, 'exercise').value).toBe('individual');
    expect(get(r, 'validTo').value).toBe('2027-03-14');
    expect(get(r, 'notary').value).toMatch(/Notaria Pública número 250/);
    for (const f of r.fields) if (f.found) expect(f.citation?.line).toBeGreaterThan(0);
  });
  it('trata instrucciones incrustadas como dato y avisa', () => {
    expect(r.warnings.join(' ')).toMatch(/forma de instrucción/);
  });
  it('dato ausente no se inventa', () => {
    const e = extractDeterministic('Documento sin datos relevantes.');
    expect(e.fields.every((f) => !f.found && f.value === '')).toBe(true);
    expect(e.warnings.some((w) => w.includes('obligatorio'))).toBe(true);
  });
});

describe('lógica societaria', () => {
  const db = seed();
  it('capital conciliado en todas las sociedades sintéticas', () => {
    for (const e of db.entities) expect(capitalReconciles(db, e).ok).toBe(true);
  });
  it('cadenas indirectas suman y detectan ciclos', () => {
    const ch = ownershipChains(db, 'E4');
    expect(ch.length).toBeGreaterThan(0);
    db.holdings.push({ id: 'HX', ownerId: 'E4', ownedId: 'E5', cls: 'Units', units: 0, evidence: 'pendiente' });
    expect(ownershipChains(db, 'E4').some((c) => c.cyclic)).toBe(true);
  });
  it('ciclo de vida de poderes', () => {
    expect(powerLifecycle(db.powers[2])).toBe('vencido');
    expect(powerLifecycle(db.powers[3])).toBe('revocado');
    expect(powerLifecycle({ ...db.powers[1], validTo: '2027-01-15' })).toBe('por_vencer');
  });
});
