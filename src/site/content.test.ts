import { describe, expect, it } from 'vitest';
import { DEFAULT_CONTENT, DEFAULT_THEME, MAX_LONG, MAX_SHORT, SECTION_IDS, TEXT_DEFS, cleanText, normalize, themeVars } from './content';
import { exportJson, importJson } from './store';

describe('normalize', () => {
  it('devuelve los predeterminados ante entradas vacías o inválidas', () => {
    for (const v of [undefined, null, 42, 'hola', [], {}]) expect(normalize(v)).toEqual(DEFAULT_CONTENT);
  });

  it('los predeterminados incluyen todos los textos y secciones', () => {
    expect(Object.keys(DEFAULT_CONTENT.texts)).toHaveLength(TEXT_DEFS.length);
    expect(DEFAULT_CONTENT.texts['hero.title'].es).toBe('La información corporativa de tu grupo, en un solo lugar.');
    expect(DEFAULT_CONTENT.sections.map((s) => s.id)).toEqual(SECTION_IDS);
    expect(normalize(DEFAULT_CONTENT)).toEqual(DEFAULT_CONTENT);
  });

  it('conserva textos válidos y completa los faltantes', () => {
    const c = normalize({ texts: { 'hero.title': { es: '  Hola mundo  ', en: 'Hello' } } });
    expect(c.texts['hero.title']).toEqual({ es: 'Hola mundo', en: 'Hello' });
    expect(c.texts['ba.title']).toEqual(DEFAULT_CONTENT.texts['ba.title']);
  });

  it('limita números al rango permitido', () => {
    const c = normalize({ theme: { baseSize: 99, headingScale: 0.1, radius: -5 } });
    expect(c.theme.baseSize).toBe(20);
    expect(c.theme.headingScale).toBe(0.85);
    expect(c.theme.radius).toBe(0);
    expect(normalize({ theme: { baseSize: 'abc', radius: 12.6 } }).theme).toMatchObject({ baseSize: 16, radius: 13 });
  });

  it('rechaza colores, fondos, fuentes y anchos fuera del Brand Kit', () => {
    const c = normalize({ theme: { accent: '#ff0000', background: 'black', headingFont: 'Comic Sans MS', bodyFont: 'Arial', width: 999 } });
    expect(c.theme).toEqual(DEFAULT_THEME);
    const ok = normalize({ theme: { accent: 'apricot', background: 'oat', headingFont: 'Instrument Sans', bodyFont: 'Source Serif 4', width: 1320 } });
    expect(ok.theme).toMatchObject({ accent: 'apricot', background: 'oat', headingFont: 'Instrument Sans', bodyFont: 'Source Serif 4', width: 1320 });
  });

  it('quita el HTML y deja texto plano', () => {
    const c = normalize({ texts: { 'hero.title': { es: '<script>alert(1)</script>Hola <b>mundo</b> <img src=x onerror=alert(1)>', en: 'a < b > c' } } });
    expect(c.texts['hero.title'].es).toBe('alert(1)Hola mundo');
    expect(c.texts['hero.title'].en).toBe('a b c');
    expect(cleanText('<!-- x -->ok')).toBe('ok');
  });

  it('limita la longitud de los textos', () => {
    const c = normalize({ texts: { 'hero.title': { es: 'x'.repeat(5000) }, 'hero.cta': { es: 'y'.repeat(5000) } } });
    expect(c.texts['hero.title'].es).toHaveLength(MAX_LONG);
    expect(c.texts['hero.cta'].es).toHaveLength(MAX_SHORT);
  });

  it('un texto obligatorio vacío vuelve al predeterminado; uno opcional puede quedar vacío', () => {
    const c = normalize({ texts: { 'hero.title': { es: '   ' }, 'hero.ctaNote': { es: '' } } });
    expect(c.texts['hero.title'].es).toBe(DEFAULT_CONTENT.texts['hero.title'].es);
    expect(c.texts['hero.ctaNote'].es).toBe('');
  });

  it('descarta claves desconocidas', () => {
    const c = normalize({ evil: 1, texts: { 'no.existe': { es: 'x', en: 'y' }, 'hero.cta': { es: 'Ir', fr: 'Aller' } }, theme: { logo: 'otro.svg', accent: 'mint' }, sections: [{ id: 'zz', visible: false }] }) as unknown as Record<string, unknown>;
    expect(Object.keys(c).sort()).toEqual(['sections', 'texts', 'theme', 'version']);
    const texts = c.texts as Record<string, Record<string, string>>;
    expect(texts['no.existe']).toBeUndefined();
    expect(Object.keys(texts['hero.cta'])).toEqual(['es', 'en']);
    expect(Object.keys(c.theme as object)).not.toContain('logo');
  });

  it('ordena secciones sin duplicados y agrega las que falten', () => {
    const c = normalize({ sections: [{ id: 'lg', visible: false }, { id: 'ba' }, { id: 'lg', visible: true }, 'tl'] });
    expect(c.sections).toEqual([{ id: 'lg', visible: false }, { id: 'ba', visible: true }, { id: 'tl', visible: true }, { id: 'dr', visible: true }, { id: 'ch', visible: true }]);
  });
});

describe('tema y exportación', () => {
  it('genera las variables CSS de la raíz con los valores de marca', () => {
    const v = themeVars(DEFAULT_THEME);
    expect(v['--hm-accent']).toBe('#29213B');
    expect(v['--hm-bg']).toBe('#FFFFFF');
    expect(v['--hm-k']).toBe('1');
    expect(v['--hm-width']).toBe('1180px');
  });

  it('exportar e importar conserva el contenido', () => {
    const c = normalize({ texts: { 'hero.title': { es: 'Nuevo', en: 'New' } }, theme: { accent: 'mint-dark', radius: 3 }, sections: [{ id: 'ch', visible: false }] });
    expect(importJson(exportJson(c))).toEqual(c);
    expect(() => importJson('no es json')).toThrow();
    expect(() => importJson('[1,2]')).toThrow();
  });
});
