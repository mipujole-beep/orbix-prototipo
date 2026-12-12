import type { Session } from '@supabase/supabase-js';
import { sb } from './cloud';

/**
 * Acceso por invitación. No hay registro público: un administrador invita a cada persona
 * desde Supabase (Authentication → Users → Invite) y la agrega a su despacho (tabla memberships).
 * Aunque alguien lograra crear una cuenta, sin membresía RLS no le muestra ningún dato.
 */
export type Role = 'admin' | 'editor' | 'lector';
export interface Workspace { tenantId: string; name: string; role: Role }

// Se lee antes de que el cliente limpie la URL: una invitación o una recuperación piden fijar contraseña.
const URL_HASH = typeof window !== 'undefined' ? window.location.hash : '';
export const ARRIVED_TO_SET_PASSWORD = /type=(invite|recovery)/.test(URL_HASH);

export async function currentSession(): Promise<Session | null> {
  const { data } = await sb().auth.getSession();
  return data.session;
}

export function onAuth(cb: (s: Session | null, event: string) => void): () => void {
  const { data } = sb().auth.onAuthStateChange((event, s) => cb(s, event));
  return () => data.subscription.unsubscribe();
}

const redirect = () => window.location.origin;

export async function signInWithPassword(email: string, password: string) {
  const { error } = await sb().auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw new Error(authMessage(error.message));
}

/** Enlace de acceso por correo. shouldCreateUser:false → solo cuentas ya invitadas. */
export async function sendMagicLink(email: string) {
  const { error } = await sb().auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: false, emailRedirectTo: redirect() } });
  if (error) throw new Error(authMessage(error.message));
}

export async function sendPasswordReset(email: string) {
  const { error } = await sb().auth.resetPasswordForEmail(email.trim(), { redirectTo: redirect() });
  if (error) throw new Error(authMessage(error.message));
}

export async function setNewPassword(password: string) {
  const problem = passwordProblem(password);
  if (problem) throw new Error(problem);
  const { error } = await sb().auth.updateUser({ password });
  if (error) throw new Error(authMessage(error.message));
}

export async function signOut() { await sb().auth.signOut(); }

/** Despachos (organizaciones) a los que pertenece la persona. RLS solo devuelve sus propias membresías. */
export async function myWorkspaces(): Promise<Workspace[]> {
  const { data, error } = await sb().from('memberships').select('tenant_id, role, tenants(name)');
  if (error) throw new Error(authMessage(error.message));
  return parseWorkspaces(data);
}

export function parseWorkspaces(rows: unknown): Workspace[] {
  if (!Array.isArray(rows)) return [];
  return rows.flatMap((r) => {
    const row = r as { tenant_id?: unknown; role?: unknown; tenants?: { name?: unknown } | { name?: unknown }[] | null };
    if (typeof row.tenant_id !== 'string') return [];
    const t = Array.isArray(row.tenants) ? row.tenants[0] : row.tenants;
    const role: Role = row.role === 'admin' || row.role === 'lector' ? row.role : 'editor';
    return [{ tenantId: row.tenant_id, role, name: typeof t?.name === 'string' && t.name ? t.name : 'Despacho' }];
  }).sort((a, b) => a.name.localeCompare(b.name, 'es'));
}

/** Mínimo razonable para un sistema con datos corporativos; Supabase puede exigir más. */
export function passwordProblem(pw: string): string | null {
  if (pw.length < 10) return 'La contraseña debe tener al menos 10 caracteres.';
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return 'Usa letras y al menos un número.';
  return null;
}

/** Traduce los mensajes de Supabase Auth a algo claro para la persona usuaria. */
export function authMessage(raw: string): string {
  const m = raw.toLowerCase();
  if (m.includes('invalid login credentials')) return 'Correo o contraseña incorrectos.';
  if (m.includes('email not confirmed')) return 'Tu correo aún no está confirmado. Revisa la invitación que te llegó.';
  if (m.includes('signups not allowed') || m.includes('user not found')) return 'Ese correo no tiene una cuenta. El acceso es por invitación: pídela a quien administra tu despacho.';
  if (m.includes('rate limit') || m.includes('too many') || m.includes('security purposes')) return 'Demasiados intentos o correos en poco tiempo. Espera unos minutos y vuelve a intentar.';
  if (m.includes('same password') || m.includes('different from the old')) return 'La nueva contraseña debe ser distinta de la anterior.';
  if (m.includes('weak') || m.includes('password should')) return 'La contraseña es muy débil. Usa una más larga, con letras y números.';
  if (m.includes('failed to fetch') || m.includes('network')) return 'No hay conexión con el servidor. Revisa tu internet.';
  return 'No se pudo completar el acceso. Intenta de nuevo.';
}
