export type Lang = 'es' | 'en';
const D = {
  dashboard: ['Panel', 'Dashboard'], entities: ['Sociedades', 'Companies'], chart: ['Corporate Chart', 'Corporate Chart'],
  powers: ['Poderes', 'Powers of attorney'], pilot: ['Piloto IA: poderes', 'AI pilot: powers'], audit: ['Bitácora', 'Audit log'],
  synthetic: ['Datos sintéticos — prototipo piloto', 'Synthetic data — pilot prototype'], tenant: ['Grupo Ejemplo (tenant demo)', 'Example Group (demo tenant)'],
  export: ['Exportar Corporate Chart (Excel)', 'Export Corporate Chart (Excel)'], reset: ['Restablecer demo', 'Reset demo'],
  kEntities: ['Sociedades', 'Companies'], kPowersActive: ['Poderes vigentes', 'Active powers'], kPowersSoon: ['Por vencer (60 días)', 'Expiring (60 days)'],
  kPowersExpired: ['Vencidos', 'Expired'], kPending: ['Evidencias pendientes / inconsistentes', 'Pending / inconsistent evidence'], kGaps: ['Brechas de gobierno', 'Governance gaps'],
  alerts: ['Alertas para revisión humana', 'Alerts for human review'], rulesInactive: ['Reglas normativas: inactivas hasta validación jurídica (D02)', 'Regulatory rules: inactive until legal validation (D02)'],
  name: ['Sociedad', 'Company'], form: ['Forma', 'Form'], jurisdiction: ['Jurisdicción', 'Jurisdiction'], evidence: ['Evidencia', 'Evidence'],
  general: ['Información general', 'General information'], capital: ['Capital social', 'Share capital'], meetings: ['Asambleas y gobierno', 'Meetings & governance'],
  bc: ['Beneficiario y avisos', 'Beneficial owner & notices'], chains: ['Cadena de propiedad indirecta', 'Indirect ownership chain'],
  holder: ['Titular', 'Holder'], cls: ['Clase', 'Class'], units: ['Unidades', 'Units'], pct: ['Porcentaje', 'Percentage'], note: ['Nota', 'Note'],
  instrument: ['Instrumento', 'Instrument'], date: ['Fecha', 'Date'], notary: ['Fedatario', 'Notary'], grantor: ['Otorgante', 'Grantor'], grantee: ['Apoderado', 'Grantee'],
  faculties: ['Facultades', 'Faculties'], limits: ['Límites', 'Limits'], exercise: ['Ejercicio', 'Exercise'], validTo: ['Vigencia', 'Valid until'], status: ['Estado', 'Status'], source: ['Origen', 'Source'],
  events: ['Eventos de capital', 'Capital events'], kind: ['Tipo', 'Type'], amount: ['Monto', 'Amount'], fiscalYear: ['Ejercicio fiscal', 'Fiscal year'], resolutions: ['Resoluciones', 'Resolutions'], gap: ['Brecha', 'Gap'],
  regime: ['Régimen', 'Regime'], authority: ['Autoridad', 'Authority'], obligation: ['Obligación', 'Obligation'], ruleStatus: ['Estado de la regla', 'Rule status'],
  reconciled: ['Capital conciliado', 'Capital reconciled'], notReconciled: ['Capital NO conciliado', 'Capital NOT reconciled'],
  cyclic: ['ciclo detectado', 'cycle detected'], back: ['← Volver', '← Back'], open: ['Abrir', 'Open'],
  pasteDoc: ['Texto de la escritura de poder (PDF/escaneo → texto). Solo documentos sintéticos en esta demo.', 'Power of attorney text. Synthetic documents only in this demo.'],
  loadSample: ['Cargar ejemplo sintético', 'Load synthetic sample'], loadFile: ['Cargar .txt', 'Load .txt'], extract: ['Extraer propuesta', 'Extract proposal'],
  engine: ['Motor', 'Engine'], engDet: ['Determinista local (por defecto)', 'Local deterministic (default)'], engOllama: ['+ IA local (Ollama)', '+ Local AI (Ollama)'], engExt: ['Proveedor externo (bloqueado hasta revisión de privacidad D04)', 'External provider (blocked until privacy review D04)'],
  field: ['Campo', 'Field'], proposed: ['Valor propuesto (editable)', 'Proposed value (editable)'], citation: ['Cita (línea del documento)', 'Citation (document line)'], confidence: ['Confianza', 'Confidence'], confirm: ['Confirmo', 'Confirm'],
  notFound: ['No encontrado — no se asume', 'Not found — not assumed'], targetEntity: ['Sociedad destino', 'Target company'],
  approve: ['Aprobar e incorporar a Relación Poderes', 'Approve and add to Powers register'], warnings: ['Advertencias', 'Warnings'],
  humanReview: ['La IA propone; una persona revisa y aprueba. Nada se guarda sin aprobación.', 'AI proposes; a human reviews and approves. Nothing is saved without approval.'],
  added: ['Poder incorporado con evidencia', 'Power added with evidence'], needRequired: ['Faltan campos obligatorios confirmados', 'Required fields not confirmed'],
  who: ['Quién', 'Who'], when: ['Cuándo', 'When'], action: ['Acción', 'Action'],
  legend: ['Leyenda', 'Legend'], person: ['Persona', 'Person'], external: ['Relación externa no tipificada', 'Untyped external party'], foreignEnt: ['Entidad extranjera', 'Foreign entity'], mxEnt: ['Sociedad mexicana', 'Mexican company'],
  clickNode: ['Clic en una sociedad para ver su ficha', 'Click a company to open its record'],
} as const;
export type Key = keyof typeof D;
export const t = (lang: Lang, k: Key) => D[k][lang === 'es' ? 0 : 1];

const EV: Record<string, [string, string]> = { confirmado: ['Confirmado', 'Confirmed'], pendiente: ['Pendiente de confirmar', 'Pending confirmation'], inconsistente: ['Inconsistente', 'Inconsistent'], no_evaluado: ['No evaluado', 'Not assessed'] };
const ST: Record<string, [string, string]> = { vigente: ['Vigente', 'Active'], por_vencer: ['Por vencer', 'Expiring'], vencido: ['Vencido', 'Expired'], revocado: ['Revocado', 'Revoked'], no_evaluado: ['No evaluado', 'Not assessed'], no_aplica: ['No aplica', 'N/A'], vencida: ['Vencida', 'Overdue'], cumplida: ['Cumplida', 'Fulfilled'], cumplida_extemporanea: ['Cumplida extemporánea', 'Fulfilled late'], individual: ['Individual', 'Individual'], mancomunada: ['Mancomunada', 'Joint'], no_determinado: ['No determinado', 'Undetermined'], manual: ['Captura manual', 'Manual entry'], piloto_ia: ['Piloto IA (revisado)', 'AI pilot (reviewed)'] };
export const evLabel = (lang: Lang, k: string) => (EV[k] ?? [k, k])[lang === 'es' ? 0 : 1];
export const stLabel = (lang: Lang, k: string) => (ST[k] ?? [k, k])[lang === 'es' ? 0 : 1];
