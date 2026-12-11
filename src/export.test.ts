import { describe, it, expect } from 'vitest';
import { buildWorkbook, neutralize } from './export';
import { seed } from './data';

describe('exportación Corporate Chart', () => {
  it('5 hojas + metadatos, sin inmuebles, ES y EN', () => {
    for (const lang of ['es', 'en'] as const) {
      const x = buildWorkbook(seed(), lang);
      expect((x.match(/<Worksheet /g) ?? []).length).toBe(6);
      expect(/Inmuebles<\/Data><\/Cell><\/Row>|Relación Inmuebles"/.test(x)).toBe(false);
    }
  });
  it('neutraliza fórmulas', () => {
    expect(neutralize('=HYPERLINK("x")')).toBe(`'=HYPERLINK("x")`);
    expect(neutralize('@SUM(A1)')).toBe("'@SUM(A1)");
    expect(neutralize(5)).toBe(5);
  });
});
