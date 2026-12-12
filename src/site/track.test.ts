import { describe, expect, it } from 'vitest';
import { buildPayload, isSessionId, newSessionId, referrerHost, skipReason, utmSource, visitPath, type VisitEnv } from './track';

const env = (p: Partial<VisitEnv> = {}): VisitEnv => ({
  hostname: 'orbix-prototipo.vercel.app', pathname: '/', search: '', hash: '', referrer: '', language: 'es-MX', gpc: undefined, dnt: null, signedIn: false, ...p,
});

describe('skipReason', () => {
  it('registra a una visita pública normal', () => expect(skipReason(env())).toBeNull());
  it('omite entornos locales', () => {
    for (const hostname of ['localhost', '127.0.0.1', 'mi-mac.local', 'orbix.localhost', '[::1]', 'LOCALHOST']) expect(skipReason(env({ hostname }))).toBe('local');
  });
  it('respeta Global Privacy Control y Do Not Track', () => {
    expect(skipReason(env({ gpc: true }))).toBe('privacy');
    expect(skipReason(env({ dnt: '1' }))).toBe('privacy');
    expect(skipReason(env({ dnt: '0', gpc: false }))).toBeNull();
  });
  it('no cuenta el panel ni al equipo con sesión', () => {
    expect(skipReason(env({ hash: '#panel' }))).toBe('panel');
    expect(skipReason(env({ hash: '#demo' }))).toBeNull();
    expect(skipReason(env({ signedIn: true }))).toBe('signed-in');
  });
});

describe('payload', () => {
  it('construye la vista lógica a partir de la ruta', () => {
    expect(visitPath('/', '/')).toBe('/');
    expect(visitPath('/', '/demo')).toBe('/demo');
    expect(visitPath('', '/demo')).toBe('/demo');
    expect(visitPath('/app/', '/demo')).toBe('/app/demo');
    expect(visitPath('/app/', '/')).toBe('/app');
  });
  it('solo manda el dominio de otro sitio, nunca la URL completa', () => {
    expect(referrerHost('https://www.google.com/search?q=secreto', 'orbix.mx')).toBe('www.google.com');
    expect(referrerHost('https://orbix.mx/#demo', 'orbix.mx')).toBeNull();
    expect(referrerHost('', 'orbix.mx')).toBeNull();
    expect(referrerHost('no es url', 'orbix.mx')).toBeNull();
  });
  it('lee utm_source con límite de 80 caracteres', () => {
    expect(utmSource('?utm_source=linkedin&utm_medium=x')).toBe('linkedin');
    expect(utmSource('?utm_source=%20%20')).toBeNull();
    expect(utmSource('')).toBeNull();
    expect(utmSource(`?utm_source=${'a'.repeat(120)}`)).toHaveLength(80);
  });
  it('arma el cuerpo completo', () => {
    const p = buildPayload('/demo', env({ referrer: 'https://t.co/abc', search: '?utm_source=boletin', language: 'en-US' }), 'abcdefgh12345678');
    expect(p).toEqual({ path: '/demo', referrer_host: 't.co', utm_source: 'boletin', lang: 'en-US', session: 'abcdefgh12345678' });
    expect(buildPayload('/', env({ language: undefined }), 'x').lang).toBeNull();
  });
  it('genera identificadores de sesión [a-z0-9]{16}', () => {
    const id = newSessionId((n) => Uint8Array.from({ length: n }, (_, i) => i * 17));
    expect(isSessionId(id)).toBe(true);
    expect(isSessionId(newSessionId())).toBe(true);
    expect(isSessionId('ABC')).toBe(false);
  });
});
