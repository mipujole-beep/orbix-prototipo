// ORB-018: exportación Corporate Chart (5 hojas + metadatos) en Excel XML (SpreadsheetML), sin dependencias.
// Nunca exporta inmuebles. Celdas que empiezan con = + - @ se neutralizan.
import { Db, holdingFraction, nameOf, powerLifecycle, totalUnits, TODAY } from './data';

type Cell = string | number;
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const neutralize = (v: Cell): Cell => (typeof v === 'string' && /^[=+\-@\t\r]/.test(v) ? "'" + v : v);

function sheet(name: string, header: string[], rows: Cell[][]) {
  const row = (cells: Cell[], style?: string) => `<Row>${cells.map((c) => { const v = neutralize(c); return typeof v === 'number' ? `<Cell${style ? ` ss:StyleID="${style}"` : ''}><Data ss:Type="Number">${v}</Data></Cell>` : `<Cell${style ? ` ss:StyleID="${style}"` : ''}><Data ss:Type="String">${esc(String(v ?? ''))}</Data></Cell>`; }).join('')}</Row>`;
  return `<Worksheet ss:Name="${esc(name.slice(0, 31))}"><Table>${row(header, 'h')}${rows.map((r) => row(r)).join('')}</Table></Worksheet>`;
}

export function buildWorkbook(db: Db, lang: 'es' | 'en'): string {
  const en = lang === 'en';
  const ev = (e: string) => e;
  const sheets = [
    sheet(en ? 'General Company Information' : 'Información General Sociedad',
      en ? ['Company', 'Form', 'Jurisdiction', 'Foreign', 'Incorporation', 'Registry', 'Tax ID', 'Domicile', 'Corporate purpose', 'Administration', 'Total units', 'Evidence', 'Observations'] : ['Sociedad', 'Forma', 'Jurisdicción', 'Extranjera', 'Constitución', 'Registro', 'RFC/ID fiscal', 'Domicilio', 'Objeto', 'Administración', 'Unidades totales', 'Evidencia', 'Observaciones'],
      db.entities.map((e) => [e.name, e.form, e.jurisdiction, e.foreign ? 'Sí' : 'No', e.incorporated, e.registry, e.taxId, e.domicile, e.object, e.administration, totalUnits(e), ev(e.evidence), e.observations ?? ''])),
    sheet(en ? 'Share Capital' : 'Relación de Capital Social',
      en ? ['Company', 'Holder', 'Class', 'Units', 'Percentage (full precision)', 'Evidence', 'Note'] : ['Sociedad', 'Titular', 'Clase', 'Unidades', 'Porcentaje (precisión completa)', 'Evidencia', 'Nota'],
      [...db.holdings.map((h) => [nameOf(db, h.ownedId), nameOf(db, h.ownerId), h.cls, h.units, holdingFraction(db, h) * 100, ev(h.evidence), h.note ?? '']),
       ...db.events.map((c) => [nameOf(db, c.entityId), `${en ? 'EVENT' : 'EVENTO'}: ${c.kind} (${c.date})`, c.instrument, c.units, c.amount, ev(c.evidence), c.note ?? ''])]),
    sheet(en ? 'Powers of Attorney' : 'Relación Poderes',
      en ? ['Company', 'Instrument', 'Date', 'Notary', 'Grantor', 'Grantee', 'Faculties', 'Limits', 'Exercise', 'Valid until', 'Lifecycle', 'Evidence', 'Source'] : ['Sociedad', 'Instrumento', 'Fecha', 'Fedatario', 'Otorgante', 'Apoderado', 'Facultades', 'Límites', 'Ejercicio', 'Vigencia', 'Estado', 'Evidencia', 'Origen'],
      db.powers.map((p) => [nameOf(db, p.entityId), p.instrument, p.date, p.notary, p.grantor, p.grantee, p.faculties.join('; '), p.limits, p.exercise, p.validTo ?? 'Indefinida', powerLifecycle(p), ev(p.evidence), p.source])),
    sheet(en ? 'Meetings and Governance' : 'Asambleas y Gobierno',
      en ? ['Company', 'Type', 'Fiscal year', 'Date', 'Resolutions', 'Evidence', 'Gap / remediation'] : ['Sociedad', 'Tipo', 'Ejercicio', 'Fecha', 'Resoluciones', 'Evidencia', 'Brecha / remediación'],
      db.meetings.map((m) => [nameOf(db, m.entityId), m.kind, m.fiscalYear, m.date || '—', m.resolutions, ev(m.evidence), m.gap ?? ''])),
    sheet(en ? 'Beneficial Owner and Notices' : 'Beneficiario y Avisos',
      en ? ['Company', 'Regime', 'Authority', 'Obligation state', 'Evidence', 'Rule status'] : ['Sociedad', 'Régimen', 'Autoridad', 'Estado de obligación', 'Evidencia', 'Estado de la regla'],
      db.obligations.map((o) => [nameOf(db, o.entityId), o.regime, o.authority, o.state, ev(o.evidence), o.note])),
    sheet(en ? 'Metadata' : 'Metadatos', [en ? 'Key' : 'Clave', en ? 'Value' : 'Valor'], [
      [en ? 'Cutoff date' : 'Fecha de corte', TODAY],
      [en ? 'Generated' : 'Generado', new Date().toISOString()],
      [en ? 'Data' : 'Datos', en ? 'SYNTHETIC — demo only' : 'SINTÉTICOS — solo demostración'],
      [en ? 'Caveat' : 'Advertencia', en ? 'Regulatory rules not legally validated; inactive.' : 'Reglas normativas sin validación jurídica; inactivas.'],
      [en ? 'Excluded' : 'Excluido', en ? 'Real estate (out of scope)' : 'Inmuebles (fuera de alcance)'],
    ]),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Styles><Style ss:ID="h"><Font ss:Bold="1" ss:Color="#F9F5EE"/><Interior ss:Color="#29213B" ss:Pattern="Solid"/></Style></Styles>${sheets.join('')}</Workbook>`;
}

export function download(filename: string, content: string, mime: string) {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const a = document.createElement('a'); a.href = url; a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
