import { describe, it, expect } from 'vitest';
import { authMessage, parseWorkspaces, passwordProblem } from './auth';

describe('auth', () => {
  it('traduce errores de Supabase sin filtrar detalles técnicos', () => {
    expect(authMessage('Invalid login credentials')).toBe('Correo o contraseña incorrectos.');
    expect(authMessage('Signups not allowed for otp')).toMatch(/invitación/);
    expect(authMessage('email rate limit exceeded')).toMatch(/minutos/);
    expect(authMessage('something odd: stack trace')).toBe('No se pudo completar el acceso. Intenta de nuevo.');
  });
  it('lee membresías y normaliza rol y nombre', () => {
    const ws = parseWorkspaces([
      { tenant_id: 't2', role: 'lector', tenants: { name: 'Zeta' } },
      { tenant_id: 't1', role: 'raro', tenants: [{ name: 'Alfa' }] },
      { tenant_id: 3, role: 'admin', tenants: null },
    ]);
    expect(ws).toEqual([{ tenantId: 't1', role: 'editor', name: 'Alfa' }, { tenantId: 't2', role: 'lector', name: 'Zeta' }]);
    expect(parseWorkspaces(null)).toEqual([]);
  });
  it('exige una contraseña mínima', () => {
    expect(passwordProblem('corta1')).toMatch(/10/);
    expect(passwordProblem('soloLetrasLargas')).toMatch(/número/);
    expect(passwordProblem('orbixPiloto2026')).toBeNull();
  });
});
