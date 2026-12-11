// Modelo mínimo derivado de D01 (docs/specs/corporate.md). SOLO DATOS SINTÉTICOS.
import { getSettings } from './settings';

export type Evidence = 'confirmado' | 'pendiente' | 'inconsistente' | 'no_evaluado';
export type ObligationState = 'no_evaluado' | 'no_aplica' | 'por_vencer' | 'vencida' | 'cumplida' | 'cumplida_extemporanea';
export type PowerLifecycle = 'vigente' | 'por_vencer' | 'vencido' | 'revocado';

export interface ShareClass { cls: string; series: string; units: number; nominal: string; kind: 'fijo' | 'variable' }
export type FedKind = 'notario' | 'corredor' | 'extranjero' | 'no_determinado';
export interface Attestation { kind: FedKind; number: string; place: string; instrumentType: 'escritura' | 'poliza' | 'acta' | 'otro'; instrumentNo: string; date: string; rpc: string }
export interface Member { name: string; role: string }
export interface Organ { type: string; actuation: 'individual' | 'colegiada' | 'mancomunada' | 'no_aplica'; appointed: string; termYears: number | null; members: Member[]; evidence: Evidence; note?: string }
export interface Officer { name: string; role: string; since: string; status: 'vigente' | 'por_renovar' | 'vencido' | 'revocado'; basis: string }
export interface BcRecord { name: string; basis: string; pct: string; evidence: Evidence }
export interface Entity {
  id: string; name: string; form: string; jurisdiction: string; foreign: boolean;
  incorporated: string; registry: string; taxId: string; domicile: string; object: string;
  administration: string; classes: ShareClass[]; evidence: Evidence; observations?: string;
  duration: string; domicileFiscal: string; satActivities: { activity: string; pct: number; since: string }[];
  objectMatch: 'coincide' | 'difiere' | 'no_evaluado'; branches: { name: string; address: string; since: string }[];
  foreignClause: 'admision' | 'exclusion' | 'no_determinado'; attestation: Attestation;
  board: Organ; oversight: Organ; officers: Officer[]; bc: BcRecord[]; books: Evidence;
}
export interface Party { id: string; name: string; kind: 'persona' | 'externa' }
export interface Holding { id: string; ownerId: string; ownedId: string; cls: string; units: number; evidence: Evidence; note?: string }
export interface CapitalEvent { id: string; entityId: string; date: string; kind: string; instrument: string; units: number; amount: string; evidence: Evidence; note?: string }
export interface Power {
  id: string; entityId: string; instrument: string; date: string; notary: string; grantor: string; grantee: string;
  faculties: string[]; limits: string; exercise: 'individual' | 'mancomunada' | 'no_determinado';
  validTo: string | null; revoked: boolean; evidence: Evidence; source: 'manual' | 'piloto_ia';
  citations?: Record<string, string>;
}
export interface Meeting { id: string; entityId: string; date: string; kind: string; fiscalYear: string; resolutions: string; evidence: Evidence; gap?: string }
export interface Obligation { id: string; entityId: string; regime: string; authority: string; state: ObligationState; evidence: Evidence; note: string }
export interface AuditEntry { at: string; who: string; action: string }

export interface Db {
  entities: Entity[]; parties: Party[]; holdings: Holding[]; events: CapitalEvent[];
  powers: Power[]; meetings: Meeting[]; obligations: Obligation[]; audit: AuditEntry[];
}

export const TODAY = '2026-12-11';
export const RULE_NOTE = 'Regla pendiente de validación jurídica (D02) — inactiva';


type ExtraKeys = 'duration' | 'domicileFiscal' | 'satActivities' | 'objectMatch' | 'branches' | 'foreignClause' | 'attestation' | 'board' | 'oversight' | 'officers' | 'bc' | 'books';
type BaseEntity = Omit<Entity, ExtraKeys>;
const EXTRA: Record<string, Pick<Entity, ExtraKeys>> = {
  E1: { duration: 'Indefinida', domicileFiscal: 'Av. Ficticia 100, CDMX (coincide con social)', satActivities: [{ activity: 'Servicios de administración de grupos', pct: 70, since: '2012-04-01' }, { activity: 'Tenencia de acciones', pct: 30, since: '2012-04-01' }], objectMatch: 'coincide', branches: [{ name: 'Oficina Monterrey (sintética)', address: 'Av. Prueba 9, Monterrey', since: '2021-01-10' }], foreignClause: 'admision',
    attestation: { kind: 'notario', number: '99', place: 'Ciudad de México', instrumentType: 'escritura', instrumentNo: '1,000', date: '2012-03-15', rpc: 'FME-SINT-0001' },
    board: { type: 'Consejo de Administración', actuation: 'colegiada', appointed: '2025-04-28', termYears: 2, members: [{ name: 'Persona Ficticia A', role: 'Presidente' }, { name: 'Persona Ficticia B', role: 'Secretario' }, { name: 'Persona Ficticia D', role: 'Consejero independiente' }, { name: 'Persona Ficticia E', role: 'Consejero' }, { name: 'Persona Ficticia F', role: 'Consejero' }], evidence: 'confirmado', note: 'Sesiona válidamente con la mayoría; resoluciones por mayoría (según estatutos sintéticos).' },
    oversight: { type: 'Comité de Auditoría (S.A.P.I.)', actuation: 'colegiada', appointed: '2024-04-28', termYears: 2, members: [{ name: 'Persona Ficticia D', role: 'Presidente del comité' }], evidence: 'confirmado' },
    officers: [{ name: 'Persona Ficticia G', role: 'Director General', since: '2022-02-01', status: 'vigente', basis: 'Sesión de consejo 2022 (sintética)' }],
    bc: [{ name: 'Persona Ficticia A', basis: 'Titularidad indirecta vía Example Holdings LLC', pct: '37.50 %', evidence: 'pendiente' }], books: 'confirmado' },
  E2: { duration: '99 años', domicileFiscal: 'Calle Imaginaria 22, Guadalajara', satActivities: [{ activity: 'Comercio al por mayor de otros productos', pct: 100, since: '2015-08-01' }], objectMatch: 'difiere', branches: [], foreignClause: 'exclusion',
    attestation: { kind: 'corredor', number: '15', place: 'Jalisco', instrumentType: 'poliza', instrumentNo: '3,000', date: '2015-07-01', rpc: 'FME-SINT-0002' },
    board: { type: 'Administrador Único', actuation: 'individual', appointed: '2015-07-01', termYears: null, members: [{ name: 'Persona Ficticia B', role: 'Administrador Único' }], evidence: 'confirmado', note: 'Por tiempo indefinido hasta que se designe sustituto (sintético).' },
    oversight: { type: 'Comisario', actuation: 'individual', appointed: '2020-04-30', termYears: 1, members: [{ name: 'Despacho Ficticio, S.C.', role: 'Comisario' }], evidence: 'pendiente', note: 'Sin evidencia de ratificación desde 2020.' },
    officers: [{ name: 'Persona Ficticia H', role: 'Gerente General', since: '2019-01-15', status: 'vigente', basis: 'Poder 23,456 (sintético)' }],
    bc: [], books: 'pendiente' },
  E3: { duration: 'Indefinida', domicileFiscal: 'Blvd. Supuesto 5, Monterrey', satActivities: [{ activity: 'Servicios de apoyo a los negocios', pct: 100, since: '2019-01-01' }], objectMatch: 'coincide', branches: [{ name: 'Bodega Saltillo (sintética)', address: 'Calle Demo 3, Saltillo', since: '2022-06-01' }, { name: 'Oficina Querétaro (sintética)', address: 'Av. Muestra 77, Querétaro', since: '2024-02-15' }], foreignClause: 'admision',
    attestation: { kind: 'notario', number: '7', place: 'Nuevo León', instrumentType: 'escritura', instrumentNo: '2,000', date: '2018-11-20', rpc: 'FME-SINT-0003' },
    board: { type: 'Consejo de Gerentes', actuation: 'mancomunada', appointed: '2023-04-12', termYears: 3, members: [{ name: 'Persona Ficticia A', role: 'Gerente' }, { name: 'Persona Ficticia H', role: 'Gerente' }, { name: 'Persona Ficticia I', role: 'Gerente' }], evidence: 'pendiente', note: 'Firma mancomunada de dos gerentes (sintético).' },
    oversight: { type: 'No aplica', actuation: 'no_aplica', appointed: '', termYears: null, members: [], evidence: 'no_evaluado', note: 'S. de R.L.: consejo de vigilancia opcional según estatutos (pendiente D02).' },
    officers: [{ name: 'Persona Ficticia A', role: 'Apoderado (títulos de crédito)', since: '2019-03-03', status: 'vencido', basis: 'Poder 34,567 (sintético)' }],
    bc: [], books: 'pendiente' },
  E4: { duration: '50 años', domicileFiscal: 'Privada Inventada 8, CDMX', satActivities: [{ activity: 'Servicios de consultoría en computación', pct: 100, since: '2020-03-01' }], objectMatch: 'no_evaluado', branches: [], foreignClause: 'no_determinado',
    attestation: { kind: 'corredor', number: '40', place: 'Ciudad de México', instrumentType: 'poliza', instrumentNo: '4,000', date: '2020-02-10', rpc: 'RPP-SINT-0004' },
    board: { type: 'Administrador', actuation: 'individual', appointed: '2020-02-10', termYears: 5, members: [{ name: 'Persona Ficticia J', role: 'Administrador' }], evidence: 'confirmado' },
    oversight: { type: 'No aplica', actuation: 'no_aplica', appointed: '', termYears: null, members: [], evidence: 'no_evaluado' },
    officers: [], bc: [], books: 'no_evaluado' },
  E5: { duration: 'Perpetua (según ley extranjera, no verificada)', domicileFiscal: 'N/A', satActivities: [], objectMatch: 'no_evaluado', branches: [], foreignClause: 'no_determinado',
    attestation: { kind: 'extranjero', number: '—', place: 'Delaware', instrumentType: 'otro', instrumentNo: 'Certificate (sintético)', date: '2010-05-05', rpc: '—' },
    board: { type: 'Managers', actuation: 'colegiada', appointed: '2010-05-05', termYears: null, members: [{ name: 'Persona Ficticia A', role: 'Manager' }, { name: 'Persona Ficticia B', role: 'Manager' }], evidence: 'pendiente' },
    oversight: { type: 'No aplica', actuation: 'no_aplica', appointed: '', termYears: null, members: [], evidence: 'no_evaluado' },
    officers: [], bc: [], books: 'no_evaluado' },
};

export function seed(): Db {
  return {
    entities: ([
      { id: 'E1', name: 'Grupo Ejemplo Holding, S.A.P.I. de C.V.', form: 'S.A.P.I. de C.V.', jurisdiction: 'México — CDMX', foreign: false, incorporated: '2012-03-15', registry: 'FME-SINT-0001', taxId: 'SINT-RFC-0001', domicile: 'Av. Ficticia 100, Ciudad de México', object: 'Tenencia de acciones y servicios corporativos', administration: 'Consejo de Administración (5)', classes: [{ cls: 'A', series: 'I', units: 50000, nominal: '100.00', kind: 'fijo' }, { cls: 'B', series: 'II', units: 30000, nominal: '100.00', kind: 'variable' }], evidence: 'confirmado' },
      { id: 'E2', name: 'Operadora Ejemplo Uno, S.A. de C.V.', form: 'S.A. de C.V.', jurisdiction: 'México — Jalisco', foreign: false, incorporated: '2015-07-01', registry: 'FME-SINT-0002', taxId: 'SINT-RFC-0002', domicile: 'Calle Imaginaria 22, Guadalajara', object: 'Comercialización de bienes', administration: 'Administrador Único', classes: [{ cls: 'Única', series: 'A', units: 10000, nominal: '1000.00', kind: 'fijo' }], evidence: 'confirmado' },
      { id: 'E3', name: 'Servicios Ejemplo Dos, S. de R.L. de C.V.', form: 'S. de R.L. de C.V.', jurisdiction: 'México — Nuevo León', foreign: false, incorporated: '2018-11-20', registry: 'FME-SINT-0003', taxId: 'SINT-RFC-0003', domicile: 'Blvd. Supuesto 5, Monterrey', object: 'Prestación de servicios administrativos', administration: 'Consejo de Gerentes (3)', classes: [{ cls: 'Partes sociales', series: '—', units: 3000, nominal: '1.00', kind: 'fijo' }], evidence: 'pendiente', observations: 'Falta evidencia de inscripción del último aumento.' },
      { id: 'E4', name: 'Ejemplo Tech, S.C.', form: 'S.C.', jurisdiction: 'México — CDMX', foreign: false, incorporated: '2020-02-10', registry: 'RPP-SINT-0004', taxId: 'SINT-RFC-0004', domicile: 'Privada Inventada 8, Ciudad de México', object: 'Servicios profesionales de tecnología', administration: 'Administrador', classes: [{ cls: 'Partes sociales', series: '—', units: 100, nominal: '1000.00', kind: 'fijo' }], evidence: 'inconsistente', observations: 'Dos fuentes reportan porcentajes distintos para el socio externo.' },
      { id: 'E5', name: 'Example Holdings LLC', form: 'LLC (extranjera)', jurisdiction: 'EE. UU. — Delaware', foreign: true, incorporated: '2010-05-05', registry: 'EXT-SINT-0005', taxId: 'N/A', domicile: 'Fictional St. 1, Wilmington', object: 'Holding', administration: 'Managers', classes: [{ cls: 'Units', series: '—', units: 1000, nominal: '1.00', kind: 'fijo' }], evidence: 'pendiente', observations: 'Entidad extranjera registrada; sin cobertura normativa extranjera.' },
    ] as BaseEntity[]).map((e) => ({ ...e, ...EXTRA[e.id] }) as Entity),
    parties: [
      { id: 'P1', name: 'Persona Ficticia A', kind: 'persona' },
      { id: 'P2', name: 'Persona Ficticia B', kind: 'persona' },
      { id: 'X1', name: 'Fondo Externo Sintético (no tipificado)', kind: 'externa' },
    ],
    holdings: [
      { id: 'H1', ownerId: 'P1', ownedId: 'E5', cls: 'Units', units: 600, evidence: 'pendiente' },
      { id: 'H2', ownerId: 'P2', ownedId: 'E5', cls: 'Units', units: 400, evidence: 'pendiente' },
      { id: 'H3', ownerId: 'E5', ownedId: 'E1', cls: 'A', units: 50000, evidence: 'confirmado' },
      { id: 'H4', ownerId: 'X1', ownedId: 'E1', cls: 'B', units: 30000, evidence: 'confirmado' },
      { id: 'H5', ownerId: 'E1', ownedId: 'E2', cls: 'Única', units: 9999, evidence: 'confirmado' },
      { id: 'H6', ownerId: 'P1', ownedId: 'E2', cls: 'Única', units: 1, evidence: 'confirmado' },
      { id: 'H7', ownerId: 'E1', ownedId: 'E3', cls: 'Partes sociales', units: 2700, evidence: 'confirmado' },
      { id: 'H8', ownerId: 'E2', ownedId: 'E3', cls: 'Partes sociales', units: 300, evidence: 'pendiente', note: 'Participación cruzada' },
      { id: 'H9', ownerId: 'E3', ownedId: 'E4', cls: 'Partes sociales', units: 70, evidence: 'confirmado' },
      { id: 'H10', ownerId: 'X1', ownedId: 'E4', cls: 'Partes sociales', units: 30, evidence: 'inconsistente', note: 'Otra fuente reporta 25' },
    ],
    events: [
      { id: 'C1', entityId: 'E1', date: '2012-03-15', kind: 'Constitución', instrument: 'Escritura 1,000 (sintética)', units: 50000, amount: '5000000.00', evidence: 'confirmado' },
      { id: 'C2', entityId: 'E1', date: '2019-06-30', kind: 'Aumento (variable)', instrument: 'Acta AGE 2019 (sintética)', units: 30000, amount: '3000000.00', evidence: 'confirmado' },
      { id: 'C3', entityId: 'E3', date: '2018-11-20', kind: 'Constitución', instrument: 'Escritura 2,000 (sintética)', units: 2000, amount: '2000.00', evidence: 'confirmado' },
      { id: 'C4', entityId: 'E3', date: '2023-04-12', kind: 'Aumento', instrument: 'Acta AGE 2023 (sintética)', units: 1000, amount: '1000.00', evidence: 'pendiente', note: 'Sin evidencia de inscripción' },
      { id: 'C5', entityId: 'E2', date: '2015-07-01', kind: 'Constitución', instrument: 'Escritura 3,000 (sintética)', units: 10000, amount: '10000000.00', evidence: 'confirmado' },
    ],
    powers: [
      { id: 'PW1', entityId: 'E1', instrument: '12,345', date: '2022-02-01', notary: 'Notario Público 99 CDMX (sintético)', grantor: 'Grupo Ejemplo Holding, S.A.P.I. de C.V.', grantee: 'Persona Ficticia A', faculties: ['Pleitos y cobranzas', 'Actos de administración'], limits: 'Sin límite', exercise: 'individual', validTo: null, revoked: false, evidence: 'confirmado', source: 'manual' },
      { id: 'PW2', entityId: 'E2', instrument: '23,456', date: '2021-08-15', notary: 'Notario Público 12 Jalisco (sintético)', grantor: 'Operadora Ejemplo Uno, S.A. de C.V.', grantee: 'Persona Ficticia B', faculties: ['Actos de dominio'], limits: 'Hasta $1,000,000.00 MXN', exercise: 'mancomunada', validTo: '2027-01-15', revoked: false, evidence: 'confirmado', source: 'manual' },
      { id: 'PW3', entityId: 'E3', instrument: '34,567', date: '2019-03-03', notary: 'Notario Público 7 Nuevo León (sintético)', grantor: 'Servicios Ejemplo Dos, S. de R.L. de C.V.', grantee: 'Persona Ficticia A', faculties: ['Títulos de crédito'], limits: 'Sin límite', exercise: 'individual', validTo: '2025-03-03', revoked: false, evidence: 'pendiente', source: 'manual' },
      { id: 'PW4', entityId: 'E1', instrument: '11,111', date: '2016-05-05', notary: 'Notario Público 99 CDMX (sintético)', grantor: 'Grupo Ejemplo Holding, S.A.P.I. de C.V.', grantee: 'Persona Ficticia B', faculties: ['Actos de administración'], limits: 'Sin límite', exercise: 'individual', validTo: null, revoked: true, evidence: 'confirmado', source: 'manual' },
    ],
    meetings: [
      { id: 'M1', entityId: 'E1', date: '2026-04-28', kind: 'Asamblea General Ordinaria Anual', fiscalYear: '2025', resolutions: 'Aprobación de estados financieros 2025; ratificación del consejo', evidence: 'confirmado' },
      { id: 'M2', entityId: 'E2', date: '', kind: 'Asamblea General Ordinaria Anual', fiscalYear: '2025', resolutions: '—', evidence: 'no_evaluado', gap: 'No hay evidencia de asamblea anual 2025 (ausencia ≠ incumplimiento demostrado)' },
      { id: 'M3', entityId: 'E3', date: '2023-04-12', kind: 'Asamblea Extraordinaria', fiscalYear: '2023', resolutions: 'Aumento de capital', evidence: 'pendiente', gap: 'Falta constancia de inscripción' },
      { id: 'M4', entityId: 'E4', date: '2026-03-30', kind: 'Asamblea de Socios', fiscalYear: '2025', resolutions: 'Aprobación de cuentas', evidence: 'confirmado' },
    ],
    obligations: [
      { id: 'O1', entityId: 'E1', regime: 'Beneficiario controlador (fiscal)', authority: 'SAT', state: 'no_evaluado', evidence: 'pendiente', note: RULE_NOTE },
      { id: 'O2', entityId: 'E1', regime: 'Aviso de accionistas', authority: 'SAT', state: 'no_evaluado', evidence: 'no_evaluado', note: RULE_NOTE },
      { id: 'O3', entityId: 'E2', regime: 'Beneficiario controlador (fiscal)', authority: 'SAT', state: 'no_evaluado', evidence: 'confirmado', note: RULE_NOTE },
      { id: 'O4', entityId: 'E1', regime: 'Inversión extranjera', authority: 'RNIE', state: 'no_evaluado', evidence: 'pendiente', note: RULE_NOTE },
      { id: 'O5', entityId: 'E4', regime: 'Beneficiario controlador (fiscal)', authority: 'SAT', state: 'no_evaluado', evidence: 'inconsistente', note: RULE_NOTE },
    ],
    audit: [{ at: '2026-12-11T09:00:00', who: 'sistema', action: 'Carga de datos sintéticos de demostración' }],
  };
}

const STORE = 'orbix-proto-db-v3';
export function load(): Db {
  try { const raw = localStorage.getItem(STORE); if (raw) return JSON.parse(raw) as Db; } catch { /* ignore */ }
  return seed();
}
export function hasLocalData(): boolean { try { return !!localStorage.getItem(STORE); } catch { return false; } }
export function save(db: Db) { localStorage.setItem(STORE, JSON.stringify(db)); }
export function reset(): Db { localStorage.removeItem(STORE); return seed(); }
export function emptyDb(): Db { return { entities: [], parties: [], holdings: [], events: [], powers: [], meetings: [], obligations: [], audit: [] }; }
/** Valida un respaldo importado: estructura mínima, sin ejecutar nada de su contenido. */
export function parseBackup(text: string): Db {
  const d = JSON.parse(text);
  const keys: (keyof Db)[] = ['entities', 'parties', 'holdings', 'events', 'powers', 'meetings', 'obligations', 'audit'];
  if (!d || typeof d !== 'object' || !keys.every((k) => Array.isArray(d[k]))) throw new Error('El archivo no es un respaldo válido de Orbix.');
  if (!d.entities.every((e: Entity) => e && typeof e.id === 'string' && typeof e.name === 'string' && e.board && e.oversight && e.attestation)) throw new Error('Hay sociedades incompletas en el respaldo.');
  return d as Db;
}

// ---------- lógica determinista ----------
export function powerLifecycle(p: Power, today = TODAY): PowerLifecycle {
  if (p.revoked) return 'revocado';
  if (!p.validTo) return 'vigente';
  if (p.validTo < today) return 'vencido';
  const days = (Date.parse(p.validTo) - Date.parse(today)) / 86400000;
  return days <= getSettings().powerWarnDays ? 'por_vencer' : 'vigente';
}

export function totalUnits(e: Entity) { return e.classes.reduce((s, c) => s + c.units, 0); }

/** Porcentaje con precisión completa como fracción; formato solo al mostrar. */
export function holdingFraction(db: Db, h: Holding): number {
  const e = db.entities.find((x) => x.id === h.ownedId);
  if (!e) return 0;
  const t = totalUnits(e);
  return t ? h.units / t : 0;
}
export function fmtPct(f: number) { return (f * 100).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 4 }) + ' %'; }

export function nameOf(db: Db, id: string) {
  return db.entities.find((e) => e.id === id)?.name ?? db.parties.find((p) => p.id === id)?.name ?? id;
}

export interface Chain { path: string[]; fraction: number; cyclic: boolean }
/** Cadenas de titularidad indirecta hacia arriba (con detección de ciclos). */
export function ownershipChains(db: Db, entityId: string, maxDepth = 8): Chain[] {
  const out: Chain[] = [];
  const walk = (id: string, path: string[], frac: number, depth: number) => {
    const owners = db.holdings.filter((h) => h.ownedId === id);
    if (!owners.length || depth >= maxDepth) { if (path.length > 1) out.push({ path, fraction: frac, cyclic: false }); return; }
    for (const h of owners) {
      const f = frac * holdingFraction(db, h);
      if (path.includes(h.ownerId)) { out.push({ path: [...path, h.ownerId], fraction: f, cyclic: true }); continue; }
      walk(h.ownerId, [...path, h.ownerId], f, depth + 1);
    }
  };
  walk(entityId, [entityId], 1, 0);
  return out.sort((a, b) => b.fraction - a.fraction);
}

export function capitalReconciles(db: Db, e: Entity) {
  const held = db.holdings.filter((h) => h.ownedId === e.id).reduce((s, h) => s + h.units, 0);
  return { held, total: totalUnits(e), ok: held === totalUnits(e) };
}

// ---------- ficha viva y matriz de cumplimiento (indicativa; reglas pendientes D02) ----------
export function addYears(d: string, y: number) { return d ? `${Number(d.slice(0, 4)) + y}${d.slice(4)}` : ''; }
export type OrganStatus = 'vigente' | 'por_renovar' | 'vencido' | 'indefinido' | 'no_aplica';
export function organStatus(o: Organ, today = TODAY): { status: OrganStatus; renewal: string } {
  if (o.actuation === 'no_aplica') return { status: 'no_aplica', renewal: '' };
  if (!o.termYears) return { status: 'indefinido', renewal: '' };
  const r = addYears(o.appointed, o.termYears);
  if (r < today) return { status: 'vencido', renewal: r };
  const days = (Date.parse(r) - Date.parse(today)) / 86400000;
  return { status: days <= getSettings().renewalWindowDays ? 'por_renovar' : 'vigente', renewal: r };
}
export type Light = 'ok' | 'atencion' | 'riesgo' | 'no_evaluado';
export interface MatrixRow { area: string; light: Light; detail: string; action: string; evidence: Evidence }
export function complianceMatrix(db: Db, e: Entity, today = TODAY): MatrixRow[] {
  const rows: MatrixRow[] = [];
  const lastYear = String(Number(today.slice(0, 4)) - 1);
  const m = db.meetings.find((x) => x.entityId === e.id && /anual|socios/i.test(x.kind) && x.fiscalYear === lastYear);
  rows.push(m && m.evidence === 'confirmado' ? { area: 'Asamblea anual ' + lastYear, light: 'ok', detail: `Celebrada ${m.date}`, action: '—', evidence: 'confirmado' }
    : { area: 'Asamblea anual ' + lastYear, light: e.foreign ? 'no_evaluado' : 'atencion', detail: m?.gap ?? 'Sin registro', action: e.foreign ? 'Fuera de cobertura (extranjera)' : 'Localizar acta o programar asamblea', evidence: m?.evidence ?? 'no_evaluado' });
  const b = organStatus(e.board);
  rows.push({ area: 'Órgano de administración', light: b.status === 'vencido' ? 'riesgo' : b.status === 'por_renovar' ? 'atencion' : e.board.evidence === 'confirmado' ? 'ok' : 'atencion', detail: `${e.board.type} · ${b.status === 'indefinido' ? 'sin plazo' : 'renovar ' + b.renewal}`, action: b.status === 'vencido' ? 'Renovar nombramientos' : b.status === 'por_renovar' ? 'Preparar renovación' : e.board.evidence !== 'confirmado' ? 'Confirmar evidencia' : '—', evidence: e.board.evidence });
  const v = organStatus(e.oversight);
  rows.push({ area: 'Órgano de vigilancia', light: v.status === 'no_aplica' ? 'no_evaluado' : v.status === 'vencido' ? 'riesgo' : v.status === 'por_renovar' ? 'atencion' : 'ok', detail: v.status === 'no_aplica' ? (e.oversight.note ?? 'No aplica') : `${e.oversight.type} · ${v.renewal ? 'renovar ' + v.renewal : 'sin plazo'}`, action: v.status === 'vencido' ? 'Ratificar o designar' : '—', evidence: e.oversight.evidence });
  const ps = db.powers.filter((p) => p.entityId === e.id).map((p) => powerLifecycle(p, today));
  rows.push({ area: 'Poderes', light: ps.includes('vencido') ? 'riesgo' : ps.includes('por_vencer') ? 'atencion' : ps.length ? 'ok' : 'no_evaluado', detail: ((a: number, b: number, c: number) => `${a} vigente${a === 1 ? '' : 's'} · ${b} por vencer · ${c} vencido${c === 1 ? '' : 's'}`)(ps.filter((s) => s === 'vigente').length, ps.filter((s) => s === 'por_vencer').length, ps.filter((s) => s === 'vencido').length), action: ps.includes('vencido') ? 'Revocar formalmente u otorgar nuevo' : ps.includes('por_vencer') ? 'Renovar antes del vencimiento' : '—', evidence: 'confirmado' });
  const rec = capitalReconciles(db, e); const evPend = db.events.some((c) => c.entityId === e.id && c.evidence !== 'confirmado');
  rows.push({ area: 'Capital social', light: !rec.ok ? 'riesgo' : evPend ? 'atencion' : 'ok', detail: rec.ok ? 'Conciliado' : 'No conciliado', action: evPend ? 'Obtener inscripción del último movimiento' : '—', evidence: evPend ? 'pendiente' : 'confirmado' });
  rows.push({ area: 'Beneficiario controlador', light: e.foreign ? 'no_evaluado' : e.bc.length ? (e.bc.every((x) => x.evidence === 'confirmado') ? 'ok' : 'atencion') : 'riesgo', detail: e.bc.length ? e.bc.map((x) => x.name).join(', ') : 'Sin identificar', action: e.bc.length ? 'Integrar expediente con evidencia' : 'Identificar e integrar expediente', evidence: e.bc[0]?.evidence ?? 'no_evaluado' });
  rows.push({ area: 'Objeto social vs SAT', light: e.objectMatch === 'coincide' ? 'ok' : e.objectMatch === 'difiere' ? 'atencion' : 'no_evaluado', detail: e.objectMatch === 'coincide' ? 'Actividades SAT dentro del objeto' : e.objectMatch === 'difiere' ? 'Actividad SAT no prevista en estatutos' : 'No evaluado', action: e.objectMatch === 'difiere' ? 'Revisar objeto o actividades' : '—', evidence: e.objectMatch === 'no_evaluado' ? 'no_evaluado' : 'confirmado' });
  rows.push({ area: 'Libros corporativos', light: e.books === 'confirmado' ? 'ok' : e.books === 'pendiente' ? 'atencion' : 'no_evaluado', detail: e.books === 'confirmado' ? 'Actualizados' : e.books === 'pendiente' ? 'Pendiente de revisar' : 'No evaluado', action: e.books !== 'confirmado' ? 'Revisar libros de actas y registro' : '—', evidence: e.books });
  if (e.attestation.kind === 'corredor' && /S\.C\.|A\.C\./.test(e.form)) rows.push({ area: 'Fedatario', light: 'riesgo', detail: 'Corredor público en sociedad civil', action: 'Verificar competencia del fedatario (D02)', evidence: 'inconsistente' });
  return rows;
}
