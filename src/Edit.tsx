import { useState } from 'react';
import { Db, Entity, Evidence, Holding, Party, Power, Meeting, Obligation } from './data';
import { Lang } from './i18n';
import { Modal } from './AddEntity';
import { getSettings } from './settings';

// ---------- editor genérico de listas: agregar, corregir y quitar filas ----------
type Opt = [string, string];
export interface Col<T> { key: string; label: string; type?: 'text' | 'number' | 'date' | 'select' | 'area'; options?: Opt[]; get?: (r: T) => string; set?: (r: T, v: string) => T; wide?: boolean }

export function ListEditor<T extends object>({ rows, cols, onChange, blank, empty, addLabel }: { rows: T[]; cols: Col<T>[]; onChange: (r: T[]) => void; blank: () => T; empty: string; addLabel: string }) {
  const read = (r: T, c: Col<T>) => (c.get ? c.get(r) : String((r as Record<string, unknown>)[c.key] ?? ''));
  const write = (r: T, c: Col<T>, v: string): T => (c.set ? c.set(r, v) : ({ ...r, [c.key]: c.type === 'number' ? Number(v) : v } as T));
  const upd = (i: number, c: Col<T>, v: string) => onChange(rows.map((r, j) => (j === i ? write(r, c, v) : r)));
  return (
    <div className="le">
      {rows.length === 0 && <p className="small muted">{empty}</p>}
      {rows.map((r, i) => (
        <div className="le-row" key={i}>
          {cols.map((c) => (
            <label key={c.key} className={`le-f ${c.wide ? 'wide' : ''}`}><span>{c.label}</span>
              {c.type === 'select' ? <select value={read(r, c)} onChange={(e) => upd(i, c, e.target.value)}>{c.options!.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
                : c.type === 'area' ? <textarea rows={2} value={read(r, c)} onChange={(e) => upd(i, c, e.target.value)} />
                : <input type={c.type ?? 'text'} value={read(r, c)} onChange={(e) => upd(i, c, e.target.value)} />}
            </label>
          ))}
          <button className="le-x" onClick={() => onChange(rows.filter((_, j) => j !== i))} aria-label="Quitar fila" title="Quitar">Quitar</button>
        </div>
      ))}
      <button className="btn-o small-btn" onClick={() => onChange([...rows, blank()])}>+ {addLabel}</button>
    </div>
  );
}

const EVID: Opt[] = [['confirmado', 'Confirmado'], ['pendiente', 'Pendiente'], ['inconsistente', 'Inconsistente'], ['no_evaluado', 'No evaluado']];
const ACT: Opt[] = [['individual', 'Individual'], ['colegiada', 'Colegiada'], ['mancomunada', 'Mancomunada'], ['no_aplica', 'No aplica']];
const uid = (p: string) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Edición completa de una sociedad: todos sus datos y listas, en un solo lugar. */
export default function EditEntity({ db, entityId, lang, onClose, onSave, onDelete }: { db: Db; entityId: string; lang: Lang; onClose: () => void; onSave: (db: Db, msg: string) => void; onDelete: () => void }) {
  const tx = (es: string, en: string) => (lang === 'es' ? es : en);
  const orig = db.entities.find((x) => x.id === entityId)!;
  const [e, setE] = useState<Entity>(structuredClone(orig));
  const [parties, setParties] = useState<Party[]>(structuredClone(db.parties));
  const [holdings, setHoldings] = useState<Holding[]>(db.holdings.filter((h) => h.ownedId === entityId).map((h) => ({ ...h })));
  const [powers, setPowers] = useState<Power[]>(db.powers.filter((p) => p.entityId === entityId).map((p) => ({ ...p })));
  const [meetings, setMeetings] = useState<Meeting[]>(db.meetings.filter((m) => m.entityId === entityId).map((m) => ({ ...m })));
  const [obls, setObls] = useState<Obligation[]>(db.obligations.filter((o) => o.entityId === entityId).map((o) => ({ ...o })));
  const [tab, setTab] = useState('general');
  const [newOwner, setNewOwner] = useState('');
  const [confirmDel, setConfirmDel] = useState(false);
  const set = <K extends keyof Entity>(k: K, v: Entity[K]) => setE((s) => ({ ...s, [k]: v }));
  const setAtt = (k: keyof Entity['attestation'], v: string) => setE((s) => ({ ...s, attestation: { ...s.attestation, [k]: v } }));
  const setOrg = (o: 'board' | 'oversight', k: string, v: unknown) => setE((s) => ({ ...s, [o]: { ...s[o], [k]: v } }));

  const owners: Opt[] = [...db.entities.filter((x) => x.id !== entityId).map((x): Opt => [x.id, x.name.split(',')[0]]), ...parties.map((p): Opt => [p.id, p.name])];
  const forms = getSettings().forms;

  const tabs: [string, string][] = [['general', tx('Datos generales', 'General')], ['capital', tx('Capital y accionistas', 'Capital')], ['gobierno', tx('Gobierno', 'Governance')], ['actuar', tx('Representantes y poderes', 'Representatives')], ['bc', tx('Beneficiario controlador', 'Beneficial owner')], ['asambleas', tx('Asambleas y avisos', 'Meetings')]];

  const save = () => {
    const next: Db = {
      ...db,
      entities: db.entities.map((x) => (x.id === entityId ? e : x)),
      parties,
      holdings: [...db.holdings.filter((h) => h.ownedId !== entityId), ...holdings.filter((h) => h.ownerId && h.units > 0)],
      powers: [...db.powers.filter((p) => p.entityId !== entityId), ...powers],
      meetings: [...db.meetings.filter((m) => m.entityId !== entityId), ...meetings],
      obligations: [...db.obligations.filter((o) => o.entityId !== entityId), ...obls],
    };
    const diff: string[] = [];
    if (JSON.stringify(orig) !== JSON.stringify(e)) diff.push(tx('datos de la sociedad', 'company data'));
    if (JSON.stringify(db.holdings.filter((h) => h.ownedId === entityId)) !== JSON.stringify(holdings)) diff.push(tx('accionistas', 'shareholders'));
    if (JSON.stringify(db.powers.filter((p) => p.entityId === entityId)) !== JSON.stringify(powers)) diff.push(tx('poderes', 'powers'));
    if (JSON.stringify(db.meetings.filter((m) => m.entityId === entityId)) !== JSON.stringify(meetings)) diff.push(tx('asambleas', 'meetings'));
    if (JSON.stringify(db.obligations.filter((o) => o.entityId === entityId)) !== JSON.stringify(obls)) diff.push(tx('avisos', 'notices'));
    if (JSON.stringify(db.parties) !== JSON.stringify(parties)) diff.push(tx('personas', 'people'));
    onSave(next, diff.length ? `${tx('Edición de', 'Edited')} ${e.name.split(',')[0]}: ${diff.join(', ')}` : '');
  };

  return (
    <Modal wide onClose={onClose} title={`${tx('Editar', 'Edit')} ${orig.name.split(',')[0]}`}>
      <p className="small muted">{tx('Corrija, agregue o quite cualquier dato. Nada se guarda hasta que pulse «Guardar cambios»; cada cambio queda en la bitácora.', 'Nothing is saved until you press Save; every change is logged.')}</p>
      <div className="seg-ctl" role="tablist">{tabs.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}</div>

      {tab === 'general' && <div className="fields">
        <label className="field">{tx('Denominación completa', 'Full name')}<input value={e.name} onChange={(v) => set('name', v.target.value)} /></label>
        <label className="field">{tx('Tipo social', 'Legal form')}<select value={e.form} onChange={(v) => set('form', v.target.value)}>{[...new Set([...forms, e.form])].map((f) => <option key={f}>{f}</option>)}</select></label>
        <label className="field">{tx('Fecha de constitución', 'Incorporation date')}<input type="date" value={e.incorporated} onChange={(v) => { set('incorporated', v.target.value); setAtt('date', v.target.value); }} /></label>
        <label className="field">{tx('Duración', 'Duration')}<input value={e.duration} onChange={(v) => set('duration', v.target.value)} /></label>
        <label className="field">{tx('Fedatario', 'Attesting officer')}<select value={e.attestation.kind} onChange={(v) => setAtt('kind', v.target.value)}><option value="notario">Notario público</option><option value="corredor">Corredor público</option><option value="extranjero">{tx('Extranjero', 'Foreign')}</option><option value="no_determinado">{tx('No determinado', 'Undetermined')}</option></select></label>
        <label className="field">{tx('Número de notaría o correduría', 'Office number')}<input value={e.attestation.number} onChange={(v) => setAtt('number', v.target.value)} /></label>
        <label className="field">{tx('Plaza', 'Place')}<input value={e.attestation.place} onChange={(v) => setAtt('place', v.target.value)} /></label>
        <label className="field">{tx('Escritura o póliza número', 'Instrument number')}<input value={e.attestation.instrumentNo} onChange={(v) => setAtt('instrumentNo', v.target.value)} /></label>
        <label className="field">{tx('Folio mercantil', 'Commercial folio')}<input value={e.attestation.rpc} onChange={(v) => setAtt('rpc', v.target.value)} /></label>
        <label className="field">{tx('Registro', 'Registry')}<input value={e.registry} onChange={(v) => set('registry', v.target.value)} /></label>
        <label className="field">RFC<input value={e.taxId} onChange={(v) => set('taxId', v.target.value)} /></label>
        <label className="field">{tx('Extranjeros', 'Foreigners')}<select value={e.foreignClause} onChange={(v) => set('foreignClause', v.target.value as Entity['foreignClause'])}><option value="admision">{tx('Cláusula de admisión', 'Admission')}</option><option value="exclusion">{tx('Cláusula de exclusión', 'Exclusion')}</option><option value="no_determinado">{tx('No determinado', 'Undetermined')}</option></select></label>
        <label className="field">{tx('Domicilio social', 'Registered domicile')}<input value={e.domicile} onChange={(v) => set('domicile', v.target.value)} /></label>
        <label className="field">{tx('Domicilio fiscal', 'Tax domicile')}<input value={e.domicileFiscal} onChange={(v) => set('domicileFiscal', v.target.value)} /></label>
        <label className="field span2">{tx('Objeto social', 'Corporate purpose')}<textarea rows={3} value={e.object} onChange={(v) => set('object', v.target.value)} /></label>
        <label className="field">{tx('¿Coinciden las actividades del SAT con el objeto?', 'SAT activities match purpose?')}<select value={e.objectMatch} onChange={(v) => set('objectMatch', v.target.value as Entity['objectMatch'])}><option value="coincide">{tx('Coinciden', 'Match')}</option><option value="difiere">{tx('No coinciden', 'Differ')}</option><option value="no_evaluado">{tx('Sin comparar', 'Not compared')}</option></select></label>
        <label className="field">{tx('Libros corporativos', 'Corporate books')}<select value={e.books} onChange={(v) => set('books', v.target.value as Evidence)}>{EVID.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        <label className="field span2">{tx('Observaciones', 'Notes')}<textarea rows={2} value={e.observations ?? ''} onChange={(v) => set('observations', v.target.value)} /></label>
        <fieldset className="span2"><legend>{tx('Actividades ante el SAT', 'SAT activities')}</legend>
          <ListEditor rows={e.satActivities} onChange={(r) => set('satActivities', r)} blank={() => ({ activity: '', pct: 0, since: '' })} empty={tx('Sin actividades registradas.', 'None.')} addLabel={tx('Agregar actividad', 'Add activity')}
            cols={[{ key: 'activity', label: tx('Actividad', 'Activity'), wide: true }, { key: 'pct', label: '%', type: 'number' }, { key: 'since', label: tx('Desde', 'Since'), type: 'date' }]} /></fieldset>
        <fieldset className="span2"><legend>{tx('Sucursales y establecimientos', 'Branches')}</legend>
          <ListEditor rows={e.branches} onChange={(r) => set('branches', r)} blank={() => ({ name: '', address: '', since: '' })} empty={tx('Ninguna registrada.', 'None.')} addLabel={tx('Agregar sucursal', 'Add branch')}
            cols={[{ key: 'name', label: tx('Nombre', 'Name') }, { key: 'address', label: tx('Dirección', 'Address'), wide: true }, { key: 'since', label: tx('Desde', 'Since'), type: 'date' }]} /></fieldset>
      </div>}

      {tab === 'capital' && <>
        <fieldset><legend>{tx('Clases y series del capital', 'Share classes')}</legend>
          <ListEditor rows={e.classes} onChange={(r) => set('classes', r)} blank={() => ({ cls: 'Única', series: 'A', units: 0, nominal: '1', kind: 'fijo' as const })} empty={tx('Sin capital registrado.', 'No capital recorded.')} addLabel={tx('Agregar clase', 'Add class')}
            cols={[{ key: 'kind', label: tx('Parte', 'Part'), type: 'select', options: [['fijo', tx('Fijo', 'Fixed')], ['variable', 'Variable']] }, { key: 'cls', label: tx('Clase', 'Class') }, { key: 'series', label: tx('Serie', 'Series') }, { key: 'units', label: tx('Unidades', 'Units'), type: 'number' }, { key: 'nominal', label: tx('Valor nominal $', 'Nominal $') }]} /></fieldset>
        <fieldset><legend>{tx('Accionistas o socios', 'Shareholders')}</legend>
          <div className="row small" style={{ marginBottom: 8 }}>
            <input placeholder={tx('Nombre de una persona o tercero nuevo', 'New person or third party')} value={newOwner} onChange={(v) => setNewOwner(v.target.value)} />
            <button className="btn-o small-btn" disabled={!newOwner.trim()} onClick={() => { const p: Party = { id: uid('P'), name: newOwner.trim(), kind: 'persona' }; setParties([...parties, p]); setHoldings([...holdings, { id: uid('H'), ownerId: p.id, ownedId: entityId, cls: e.classes[0]?.cls ?? 'Única', units: 0, evidence: 'pendiente' }]); setNewOwner(''); }}>+ {tx('Crear y agregar como accionista', 'Create and add')}</button>
          </div>
          <ListEditor rows={holdings} onChange={setHoldings} blank={() => ({ id: uid('H'), ownerId: owners[0]?.[0] ?? '', ownedId: entityId, cls: e.classes[0]?.cls ?? 'Única', units: 0, evidence: 'pendiente' as Evidence })} empty={tx('Sin accionistas registrados.', 'No shareholders.')} addLabel={tx('Agregar accionista existente', 'Add existing holder')}
            cols={[{ key: 'ownerId', label: tx('Titular', 'Holder'), type: 'select', options: owners, wide: true }, { key: 'cls', label: tx('Clase', 'Class') }, { key: 'units', label: tx('Unidades', 'Units'), type: 'number' }, { key: 'evidence', label: tx('Evidencia', 'Evidence'), type: 'select', options: EVID }, { key: 'note', label: tx('Nota', 'Note') }]} />
          {(() => { const tot = e.classes.reduce((s, c) => s + Number(c.units || 0), 0); const as = holdings.reduce((s, h) => s + Number(h.units || 0), 0); return tot ? <p className={`small ${tot === as ? 'tx-ok' : 'tx-atencion'}`}>{tx(`Asignadas ${as.toLocaleString('es-MX')} de ${tot.toLocaleString('es-MX')} unidades.`, `Assigned ${as} of ${tot}.`)}{tot !== as && tx(' Puede guardar, pero el capital aparecerá como no conciliado.', ' You can save, but capital will show as not reconciled.')}</p> : null; })()}
        </fieldset>
      </>}

      {tab === 'gobierno' && (['board', 'oversight'] as const).map((o) => (
        <fieldset key={o}><legend>{o === 'board' ? tx('Administración', 'Management') : tx('Vigilancia', 'Oversight')}</legend>
          <div className="fields">
            <label className="field">{tx('Órgano', 'Body')}<input value={e[o].type} onChange={(v) => setOrg(o, 'type', v.target.value)} /></label>
            <label className="field">{tx('Forma de actuar', 'Acts')}<select value={e[o].actuation} onChange={(v) => setOrg(o, 'actuation', v.target.value)}>{ACT.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
            <label className="field">{tx('Fecha de nombramiento', 'Appointed')}<input type="date" value={e[o].appointed} onChange={(v) => setOrg(o, 'appointed', v.target.value)} /></label>
            <label className="field">{tx('Plazo en años (vacío = sin plazo)', 'Term in years (blank = none)')}<input type="number" min={0} value={e[o].termYears ?? ''} onChange={(v) => setOrg(o, 'termYears', v.target.value === '' ? null : Number(v.target.value))} /></label>
            <label className="field">{tx('Evidencia', 'Evidence')}<select value={e[o].evidence} onChange={(v) => setOrg(o, 'evidence', v.target.value)}>{EVID.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
            <label className="field">{tx('Nota', 'Note')}<input value={e[o].note ?? ''} onChange={(v) => setOrg(o, 'note', v.target.value)} /></label>
          </div>
          <ListEditor rows={e[o].members} onChange={(r) => setOrg(o, 'members', r)} blank={() => ({ name: '', role: '' })} empty={tx('Sin integrantes.', 'No members.')} addLabel={tx('Agregar integrante', 'Add member')}
            cols={[{ key: 'name', label: tx('Nombre', 'Name'), wide: true }, { key: 'role', label: tx('Cargo', 'Role') }]} />
        </fieldset>
      ))}

      {tab === 'actuar' && <>
        <fieldset><legend>{tx('Funcionarios y cargos', 'Officers')}</legend>
          <ListEditor rows={e.officers} onChange={(r) => set('officers', r)} blank={() => ({ name: '', role: '', since: '', status: 'vigente' as const, basis: '' })} empty={tx('Sin funcionarios.', 'None.')} addLabel={tx('Agregar funcionario', 'Add officer')}
            cols={[{ key: 'name', label: tx('Nombre', 'Name') }, { key: 'role', label: tx('Cargo', 'Role') }, { key: 'since', label: tx('Desde', 'Since'), type: 'date' }, { key: 'status', label: tx('Estatus', 'Status'), type: 'select', options: [['vigente', 'Vigente'], ['por_renovar', 'Por renovar'], ['vencido', 'Vencido'], ['revocado', 'Revocado']] }, { key: 'basis', label: tx('Fundamento', 'Basis') }]} /></fieldset>
        <fieldset><legend>{tx('Poderes otorgados', 'Powers of attorney')}</legend>
          <ListEditor rows={powers} onChange={setPowers} empty={tx('Sin poderes.', 'None.')} addLabel={tx('Agregar poder', 'Add power')}
            blank={() => ({ id: uid('W'), entityId, instrument: '', date: '', notary: '', grantor: e.name, grantee: '', faculties: [], limits: '', exercise: 'individual' as const, validTo: null, revoked: false, evidence: 'pendiente' as Evidence, source: 'manual' as const })}
            cols={[{ key: 'grantee', label: tx('Apoderado', 'Attorney') }, { key: 'instrument', label: tx('Escritura', 'Instrument') }, { key: 'date', label: tx('Fecha', 'Date'), type: 'date' }, { key: 'notary', label: tx('Notario o corredor', 'Notary') },
              { key: 'faculties', label: tx('Facultades (separe con ;)', 'Faculties (; separated)'), wide: true, get: (p) => p.faculties.join('; '), set: (p, v) => ({ ...p, faculties: v.split(';').map((s) => s.trim()).filter(Boolean) }) },
              { key: 'limits', label: tx('Límites', 'Limits') }, { key: 'exercise', label: tx('Ejercicio', 'Exercise'), type: 'select', options: [['individual', 'Individual'], ['mancomunada', 'Mancomunada'], ['no_determinado', 'No determinado']] },
              { key: 'validTo', label: tx('Vigencia hasta (vacío = indefinida)', 'Valid to'), type: 'date', get: (p) => p.validTo ?? '', set: (p, v) => ({ ...p, validTo: v || null }) },
              { key: 'revoked', label: tx('¿Revocado?', 'Revoked?'), type: 'select', options: [['no', 'No'], ['si', 'Sí']], get: (p) => (p.revoked ? 'si' : 'no'), set: (p, v) => ({ ...p, revoked: v === 'si' }) },
              { key: 'evidence', label: tx('Evidencia', 'Evidence'), type: 'select', options: EVID }]} /></fieldset>
      </>}

      {tab === 'bc' && <fieldset><legend>{tx('Beneficiario controlador en el expediente', 'Beneficial owner on file')}</legend>
        <ListEditor rows={e.bc} onChange={(r) => set('bc', r)} blank={() => ({ name: '', basis: '', pct: '', evidence: 'pendiente' as Evidence })} empty={tx('Sin beneficiario controlador identificado.', 'None identified.')} addLabel={tx('Agregar beneficiario controlador', 'Add beneficial owner')}
          cols={[{ key: 'name', label: tx('Nombre', 'Name') }, { key: 'basis', label: tx('Fundamento (titularidad, control…)', 'Basis'), wide: true }, { key: 'pct', label: '%' }, { key: 'evidence', label: tx('Evidencia', 'Evidence'), type: 'select', options: EVID }]} /></fieldset>}

      {tab === 'asambleas' && <>
        <fieldset><legend>{tx('Asambleas', 'Meetings')}</legend>
          <ListEditor rows={meetings} onChange={setMeetings} blank={() => ({ id: uid('M'), entityId, date: '', kind: 'Ordinaria anual', fiscalYear: '', resolutions: '', evidence: 'pendiente' as Evidence })} empty={tx('Sin asambleas registradas.', 'None.')} addLabel={tx('Agregar asamblea', 'Add meeting')}
            cols={[{ key: 'date', label: tx('Fecha', 'Date'), type: 'date' }, { key: 'kind', label: tx('Tipo', 'Type') }, { key: 'fiscalYear', label: tx('Ejercicio', 'FY') }, { key: 'resolutions', label: tx('Resoluciones', 'Resolutions'), type: 'area', wide: true }, { key: 'evidence', label: tx('Evidencia', 'Evidence'), type: 'select', options: EVID }, { key: 'gap', label: tx('Pendiente', 'Gap') }]} /></fieldset>
        <fieldset><legend>{tx('Avisos y obligaciones', 'Notices')}</legend>
          <ListEditor rows={obls} onChange={setObls} blank={() => ({ id: uid('O'), entityId, regime: '', authority: '', state: 'no_evaluado' as const, evidence: 'no_evaluado' as Evidence, note: '' })} empty={tx('Sin avisos registrados.', 'None.')} addLabel={tx('Agregar aviso', 'Add notice')}
            cols={[{ key: 'regime', label: tx('Aviso u obligación', 'Notice'), wide: true }, { key: 'authority', label: tx('Autoridad', 'Authority') }, { key: 'state', label: tx('Estado', 'State'), type: 'select', options: [['no_evaluado', 'No evaluado'], ['no_aplica', 'No aplica'], ['por_vencer', 'Por vencer'], ['vencida', 'Vencida'], ['cumplida', 'Cumplida'], ['cumplida_extemporanea', 'Cumplida extemporánea']] }, { key: 'evidence', label: tx('Evidencia', 'Evidence'), type: 'select', options: EVID }, { key: 'note', label: tx('Nota', 'Note') }]} /></fieldset>
      </>}

      <div className="modal-actions">
        {!confirmDel ? <button className="link danger" onClick={() => setConfirmDel(true)}>{tx('Eliminar esta sociedad', 'Delete this company')}</button>
          : <span className="small danger-box">{tx('Se quitarán la sociedad, sus accionistas, poderes, asambleas y avisos, y su participación en otras sociedades. ¿Continuar?', 'This removes the company and all its records. Continue?')} <button className="btn-danger" onClick={onDelete}>{tx('Sí, eliminar', 'Yes, delete')}</button> <button className="link" onClick={() => setConfirmDel(false)}>{tx('No', 'No')}</button></span>}
        <span style={{ flex: 1 }} />
        <button className="btn-o" onClick={onClose}>{tx('Cancelar', 'Cancel')}</button>
        <button className="btn-s" disabled={!e.name.trim()} onClick={save}>{tx('Guardar cambios', 'Save changes')}</button>
      </div>
    </Modal>
  );
}

/** Quita una sociedad y todo lo que depende de ella. */
export function deleteEntity(db: Db, id: string): Db {
  return {
    ...db,
    entities: db.entities.filter((e) => e.id !== id),
    holdings: db.holdings.filter((h) => h.ownedId !== id && h.ownerId !== id),
    events: db.events.filter((x) => x.entityId !== id),
    powers: db.powers.filter((p) => p.entityId !== id),
    meetings: db.meetings.filter((m) => m.entityId !== id),
    obligations: db.obligations.filter((o) => o.entityId !== id),
  };
}
