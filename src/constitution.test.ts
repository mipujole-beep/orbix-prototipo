import { describe, it, expect } from 'vitest';
import { extractAuto, SAMPLE_CONSTITUTION, SAMPLE_POWER, detectFedatario } from './extract';
const v = (r: ReturnType<typeof extractAuto>, k: string) => r.fields.find((f) => f.key === k)?.value;
describe('constitución por póliza de corredor (sintético)', () => {
  const r = extractAuto(SAMPLE_CONSTITUTION);
  it('detecta tipo y fedatario', () => {
    expect(r.docType).toBe('constitucion');
    expect(r.fedatario).toMatchObject({ kind: 'corredor', instrumentType: 'poliza' });
    expect(extractAuto(SAMPLE_POWER).fedatario).toMatchObject({ kind: 'notario', instrumentType: 'escritura' });
  });
  it('extrae campos de estatutos', () => {
    expect(v(r, 'c_name')).toBe('Nueva Ejemplo Logística');
    expect(v(r, 'c_form')).toMatch(/Sociedad Anónima de Capital Variable/);
    expect(v(r, 'instrument')).toBe('7,890');
    expect(v(r, 'date')).toBe('2025-09-02');
    expect(v(r, 'c_duration')).toMatch(/indefinida/i);
    expect(v(r, 'c_domicile')).toBe('Zapopan, Jalisco');
    expect(v(r, 'c_capFixed')).toBe('$50,000.00');
    expect(v(r, 'c_foreign')).toBe('Admisión de extranjeros');
    expect(v(r, 'c_admin')).toMatch(/Consejo de Administraci/);
    expect(v(r, 'c_actuation')).toBe('Colegiada');
    expect(v(r, 'c_oversight')).toBe('Comisario');
  });
  it('alerta corredor en sociedad civil e inconsistencias', () => {
    expect(detectFedatario('Corredor Público número 1 ... sociedad civil ... póliza').warnings.join()).toMatch(/verificar competencia/);
    expect(detectFedatario('Notario Público número 2 ... póliza número 3').warnings.join()).toMatch(/Inconsistencia/);
  });
});
