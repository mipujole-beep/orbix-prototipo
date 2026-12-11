import { useState } from 'react';
import { Db, Entity, Holding, Party, TODAY } from './data';
import { Lang } from './i18n';

const FORMS = ['S.A. de C.V.', 'S.A.P.I. de C.V.', 'S.A.S.', 'S. de R.L. de C.V.', 'S.C.', 'A.C.'];
const ADMIN: Record<string, { label: string; act: Entity['board']['actuation'] }> = {
  au: { label: 'Administrador Único', act: 'individual' },
  ca: { label: 'Consejo de Administración', act: 'colegiada' },
  gu: { label: 'Gerente Único', act: 'individual' },
  cg: { label: 'Consejo de Gerentes', act: 'colegiada' },
  gm: { label: 'Gerentes mancomunados', act: 'mancomunada' },
};
interface Row { name: string; units: string }

/** Alta guiada de una sociedad: captura manual con ayudas, accionistas y validaciones básicas. */
export default function AddEntity({ db, lang, onClose, onSave, onRead }: { db: Db; lang: Lang; onClose: () => void; onSave: (e: Entity, parties: Party[], holdings: Holding[], msg: string) => void; onRead: () => void }) {
  const tx = (es: string, en: string) => (lang === 'es' ? es : en);
  const [step, setStep] = useState<'elegir' | 'form'>('elegir');
  const [f, setF] = useState({ name: '', form: 'S.A. de C.V.', state: '', date: '', fed: 'notario' as 'notario' | 'corredor', fedNo: '', place: '', instr: '', duration: 'Indefinida', domicile: '', object: '', foreign: 'admision' as Entity['foreignClause'], units: '', nominal: '', admin: 'au', term: '', oversight: 'comisario' });
  const [rows, setRows] = useState<Row[]>([{ name: '', units: '' }, { name: '', units: '' }]);
  const [err, setErr] = useState('');
  const set = (k: keyof typeof f) => (ev: { target: { value: string } }) => setF((s) => ({ ...s, [k]: ev.target.value }));
  const civil = f.form === 'S.C.' || f.form === 'A.C.';
  const total = Number(f.units || 0);
  const assigned = rows.reduce((s, r) => s + Number(r.units || 0), 0);
  const instrName = f.fed === 'notario' ? tx('escritura', 'deed') : tx('póliza', 'póliza');
  const unitName = f.form.startsWith('S. de R.L.') || civil ? tx('partes sociales', 'partnership interests') : tx('acciones', 'shares');

  if (step === 'elegir') return (
    <Modal onClose={onClose} title={tx('Agregar una sociedad', 'Add a company')}>
      <p>{tx('Puede capturar los datos usted misma con un formulario guiado, o dejar que Orbix lea la escritura o póliza constitutiva y le proponga cada dato con su cita para que usted lo revise.', 'Fill a guided form, or let Orbix read the incorporation deed and propose each field with its citation for your review.')}</p>
      <div className="choice">
        <button onClick={() => setStep('form')}><b>{tx('Llenar formulario', 'Fill a form')}</b><span>{tx('Recomendado si ya tiene los datos a la mano.', 'Best if you already have the data.')}</span></button>
        <button onClick={onRead}><b>{tx('Leer escritura o póliza', 'Read deed or póliza')}</b><span>{tx('Suba el PDF o pegue el texto; usted confirma cada dato.', 'Upload the PDF or paste the text; you confirm each field.')}</span></button>
      </div>
    </Modal>
  );

  const submit = () => {
    if (!f.name.trim() || !f.date) { setErr(tx('Falta la denominación o la fecha de constitución.', 'Name or incorporation date missing.')); return; }
    if (db.entities.some((e) => e.name.toLowerCase().startsWith(f.name.trim().toLowerCase()))) { setErr(tx('Ya existe una sociedad con esa denominación.', 'A company with that name already exists.')); return; }
    if (total && assigned !== total) { setErr(tx(`Los accionistas suman ${assigned.toLocaleString('es-MX')} de ${total.toLocaleString('es-MX')} ${unitName}. Corrija antes de guardar.`, `Holders add up to ${assigned} of ${total}.`)); return; }
    const id = 'E' + Date.now();
    const a = ADMIN[f.admin];
    const parties: Party[] = []; const holdings: Holding[] = [];
    rows.filter((r) => r.name.trim() && Number(r.units) > 0).forEach((r, i) => {
      const n = r.name.trim();
      const ent = db.entities.find((e) => e.name.toLowerCase().startsWith(n.toLowerCase()));
      const par = db.parties.find((p) => p.name.toLowerCase() === n.toLowerCase());
      let owner = ent?.id ?? par?.id;
      if (!owner) { owner = `P${Date.now()}${i}`; parties.push({ id: owner, name: n, kind: 'persona' }); }
      holdings.push({ id: `H${Date.now()}${i}`, ownerId: owner, ownedId: id, cls: 'Única', units: Number(r.units), evidence: 'pendiente', note: tx('Capturado manualmente; falta respaldo documental', 'Manually entered; pending evidence') });
    });
    const e: Entity = {
      id, name: `${f.name.trim()}, ${f.form}`, form: f.form, jurisdiction: `México${f.state ? ' — ' + f.state : ''}`, foreign: false, incorporated: f.date,
      registry: tx('Inscripción pendiente', 'Registration pending'), taxId: tx('Pendiente', 'Pending'), domicile: f.domicile || '—', object: f.object || '—', administration: a.label,
      classes: total ? [{ cls: 'Única', series: 'A', units: total, nominal: f.nominal || '0', kind: 'fijo' }] : [], evidence: 'pendiente',
      observations: tx('Alta manual. Datos pendientes de respaldo documental.', 'Manual entry, pending evidence.'),
      duration: f.duration || '—', domicileFiscal: tx('Pendiente', 'Pending'), satActivities: [], objectMatch: 'no_evaluado', branches: [], foreignClause: f.foreign,
      attestation: { kind: f.fed, number: f.fedNo || '—', place: f.place || '—', instrumentType: f.fed === 'notario' ? 'escritura' : 'poliza', instrumentNo: f.instr || '—', date: f.date, rpc: tx('Pendiente', 'Pending') },
      board: { type: a.label, actuation: a.act, appointed: f.date, termYears: f.term ? Number(f.term) : null, members: [], evidence: 'pendiente', note: tx('Miembros pendientes de capturar.', 'Members pending.') },
      oversight: f.oversight === 'no' ? { type: tx('No aplica', 'Not applicable'), actuation: 'no_aplica', appointed: '', termYears: null, members: [], evidence: 'no_evaluado' } : { type: f.oversight === 'comite' ? 'Comité de Auditoría' : 'Comisario', actuation: f.oversight === 'comite' ? 'colegiada' : 'individual', appointed: f.date, termYears: null, members: [], evidence: 'pendiente' },
      officers: [], bc: [], books: 'no_evaluado',
    };
    onSave(e, parties, holdings, `Alta manual de ${e.name} (${f.fed === 'notario' ? 'escritura' : 'póliza'} ${f.instr || 's/n'}) con ${holdings.length} accionista(s)`);
  };

  return (
    <Modal onClose={onClose} title={tx('Nueva sociedad', 'New company')} wide>
      <p className="muted">{tx('Solo la denominación y la fecha son obligatorias. Lo que no sepa puede dejarlo en blanco: la ficha le indicará qué falta.', 'Only name and date are required. Leave blank what you do not know.')}</p>

      <fieldset><legend>1. {tx('Identidad', 'Identity')}</legend>
        <div className="fg">
          <Field label={tx('Denominación', 'Name')} req><input value={f.name} onChange={set('name')} placeholder={tx('p. ej. Comercializadora Ejemplo', 'e.g. Example Trading')} /></Field>
          <Field label={tx('Tipo social', 'Legal form')} help={tx('La S.A.P.I. permite pactos entre accionistas; la S. de R.L. divide su capital en partes sociales; la S.C. y la A.C. son civiles.', 'S.A.P.I. allows shareholder agreements; S. de R.L. has partnership interests; S.C. and A.C. are civil.')}><select value={f.form} onChange={set('form')}>{FORMS.map((x) => <option key={x}>{x}</option>)}</select></Field>
          <Field label={tx('Estado', 'State')}><input value={f.state} onChange={set('state')} placeholder="Jalisco" /></Field>
          <Field label={tx('Duración', 'Duration')}><input value={f.duration} onChange={set('duration')} /></Field>
        </div>
      </fieldset>

      <fieldset><legend>2. {tx('Constitución', 'Incorporation')}</legend>
        <div className="radio-row">
          <label className={f.fed === 'notario' ? 'on' : ''}><input type="radio" checked={f.fed === 'notario'} onChange={() => setF((s) => ({ ...s, fed: 'notario' }))} /> {tx('Ante notario público', 'Before a notary')} <small>{tx('(otorga una escritura)', '(issues a deed)')}</small></label>
          <label className={f.fed === 'corredor' ? 'on' : ''}><input type="radio" checked={f.fed === 'corredor'} onChange={() => setF((s) => ({ ...s, fed: 'corredor' }))} /> {tx('Ante corredor público', 'Before a corredor')} <small>{tx('(otorga una póliza)', '(issues a póliza)')}</small></label>
        </div>
        {f.fed === 'corredor' && civil && <p className="note">{tx('El corredor público solo interviene en actos mercantiles. Una sociedad o asociación civil normalmente se constituye ante notario. Verifique el instrumento.', 'A corredor only handles commercial acts; civil entities are usually formed before a notary.')}</p>}
        <div className="fg">
          <Field label={tx('Fecha de constitución', 'Incorporation date')} req><input type="date" max={TODAY} value={f.date} onChange={set('date')} /></Field>
          <Field label={tx(`Número de ${instrName}`, `${instrName} number`)}><input value={f.instr} onChange={set('instr')} /></Field>
          <Field label={tx(f.fed === 'notario' ? 'Número de notaría' : 'Número de correduría', 'Office number')}><input value={f.fedNo} onChange={set('fedNo')} /></Field>
          <Field label={tx('Plaza o ciudad', 'City')}><input value={f.place} onChange={set('place')} /></Field>
        </div>
      </fieldset>

      <fieldset><legend>3. {tx('Estatutos', 'Bylaws')}</legend>
        <div className="fg">
          <Field label={tx('Domicilio social', 'Registered domicile')} help={tx('La ciudad que fijan los estatutos, no necesariamente la dirección de las oficinas.', 'The city set in the bylaws.')}><input value={f.domicile} onChange={set('domicile')} /></Field>
          <Field label={tx('Cláusula de extranjeros', 'Foreigners clause')} help={tx('Admisión: puede tener socios extranjeros. Exclusión: no puede.', 'Admission: foreign holders allowed. Exclusion: not allowed.')}><select value={f.foreign} onChange={set('foreign')}><option value="admision">{tx('Admisión', 'Admission')}</option><option value="exclusion">{tx('Exclusión', 'Exclusion')}</option><option value="no_determinado">{tx('No lo sé', 'Unknown')}</option></select></Field>
        </div>
        <Field label={tx('Objeto social', 'Corporate purpose')}><textarea rows={2} value={f.object} onChange={set('object')} /></Field>
      </fieldset>

      <fieldset><legend>4. {tx('Capital y accionistas', 'Capital and holders')}</legend>
        <div className="fg">
          <Field label={tx(`Número total de ${unitName}`, 'Total units')}><input inputMode="numeric" value={f.units} onChange={set('units')} placeholder="1000" /></Field>
          <Field label={tx('Valor nominal de cada una ($)', 'Par value ($)')}><input inputMode="decimal" value={f.nominal} onChange={set('nominal')} placeholder="100" /></Field>
        </div>
        {total > 0 && f.nominal && <p className="small muted">{tx('Capital social', 'Share capital')}: ${(total * Number(f.nominal)).toLocaleString('es-MX', { minimumFractionDigits: 2 })}</p>}
        <table className="ed-table holders"><thead><tr><th>{tx('Accionista o socio', 'Holder')}</th><th className="num">{unitName}</th><th className="num">%</th><th /></tr></thead><tbody>
          {rows.map((r, i) => <tr key={i}>
            <td><input list="known" value={r.name} onChange={(ev) => setRows((rs) => rs.map((x, j) => j === i ? { ...x, name: ev.target.value } : x))} placeholder={tx('Persona o sociedad del grupo', 'Person or group company')} /></td>
            <td className="num"><input inputMode="numeric" value={r.units} onChange={(ev) => setRows((rs) => rs.map((x, j) => j === i ? { ...x, units: ev.target.value } : x))} /></td>
            <td className="num">{total && Number(r.units) ? ((Number(r.units) / total) * 100).toFixed(2) + ' %' : '—'}</td>
            <td><button className="link" onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))} aria-label={tx('Quitar', 'Remove')}>{tx('Quitar', 'Remove')}</button></td></tr>)}
        </tbody></table>
        <datalist id="known">{[...db.entities.map((e) => e.name.split(',')[0]), ...db.parties.map((p) => p.name)].map((n) => <option key={n} value={n} />)}</datalist>
        <div className="row"><button className="btn-o" onClick={() => setRows((rs) => [...rs, { name: '', units: '' }])}>{tx('Agregar accionista', 'Add holder')}</button>
          {total > 0 && <span className={`small ${assigned === total ? 'tx-ok' : 'tx-atencion'}`}>{tx('Asignadas', 'Assigned')}: {assigned.toLocaleString('es-MX')} {tx('de', 'of')} {total.toLocaleString('es-MX')}</span>}</div>
        <p className="small muted">{tx('Si el accionista es una sociedad que ya está en Orbix, escriba su nombre y aparecerá en la lista: así queda conectada en el Corporate Chart.', 'If the holder is a company already in Orbix, pick it from the list so it connects in the chart.')}</p>
      </fieldset>

      <fieldset><legend>5. {tx('Gobierno', 'Governance')}</legend>
        <div className="fg">
          <Field label={tx('Órgano de administración', 'Management body')} help={tx('Individual: decide una persona. Colegiada: el consejo decide en sesión. Mancomunada: deben firmar juntos.', 'Individual, collegiate or joint.')}><select value={f.admin} onChange={set('admin')}>{Object.entries(ADMIN).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></Field>
          <Field label={tx('Plazo del nombramiento (años)', 'Term (years)')} help={tx('Déjelo en blanco si los estatutos no fijan plazo.', 'Leave blank if no term.')}><input inputMode="numeric" value={f.term} onChange={set('term')} /></Field>
          <Field label={tx('Órgano de vigilancia', 'Oversight body')}><select value={f.oversight} onChange={set('oversight')}><option value="comisario">Comisario</option><option value="comite">Comité de Auditoría</option><option value="no">{tx('No aplica', 'Not applicable')}</option></select></Field>
        </div>
      </fieldset>

      {err && <p className="note" role="alert">{err}</p>}
      <div className="row end"><button className="btn-o" onClick={onClose}>{tx('Cancelar', 'Cancel')}</button><button className="btn-s" onClick={submit}>{tx('Guardar sociedad', 'Save company')}</button></div>
    </Modal>
  );
}

function Field({ label, help, req, children }: { label: string; help?: string; req?: boolean; children: React.ReactNode }) {
  return <label className="field"><span>{label}{req && <b className="req"> *</b>}</span>{children}{help && <small>{help}</small>}</label>;
}

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className={`modal ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()} onKeyDown={(e) => { if (e.key === 'Escape') onClose(); }}>
        <header><h2>{title}</h2><button className="x" onClick={onClose} aria-label="Cerrar">×</button></header>
        {children}
      </div>
    </div>
  );
}
