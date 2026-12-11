import { useRef, useState } from 'react';
import { Db, Party, emptyDb, parseBackup, reset, TODAY } from './data';
import { Lang } from './i18n';
import { getSettings, saveSettings, resetSettings, DEFAULT_SETTINGS, type Settings } from './settings';
import { PROVIDERS, providerInfo, getKey, setKey, forgetAllKeys, maskKey, testConnection, type ProviderId } from './ai';
import { ListEditor } from './Edit';
import { download } from './export';
import { doclingHealth, getDoclingKey, setDoclingKey } from './docling';
import { buildSupabaseSql } from './supabaseExport';
import { loadDemoFromCloud } from './cloud';

function Block({ n, title, intro, children }: { n: string; title: string; intro?: string; children: React.ReactNode }) {
  return (
    <section className="ed-sec">
      <header className="ed-h"><span className="ed-n">{n}</span><h2>{title}</h2></header>
      {intro && <p className="small muted">{intro}</p>}
      {children}
    </section>
  );
}

/** Ajustes: lo básico para que la app funcione. Todo se guarda solo en este navegador. */
export default function SettingsView({ db, setDb, lang, log }: { db: Db; setDb: (d: Db) => void; lang: Lang; log: (a: string) => void }) {
  const tx = (es: string, en: string) => (lang === 'es' ? es : en);
  const [s, setS] = useState<Settings>({ ...getSettings() });
  const [saved, setSaved] = useState('');
  const [keyIn, setKeyIn] = useState('');
  const [aiMsg, setAiMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [testing, setTesting] = useState(false);
  const [dlMsg, setDlMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [dlKey, setDlKey] = useState('');
  const [danger, setDanger] = useState<'' | 'reset' | 'wipe'>('');
  const [dataMsg, setDataMsg] = useState('');
  const [parties, setParties] = useState<Party[]>(db.parties);
  const fileRef = useRef<HTMLInputElement>(null);
  const up = <K extends keyof Settings>(k: K, v: Settings[K]) => { setS((x) => ({ ...x, [k]: v })); setSaved(''); };
  const info = providerInfo(s.aiProvider);
  const storedKey = getKey(s.aiProvider);

  const persist = () => { saveSettings(s); setSaved(tx('Ajustes guardados.', 'Settings saved.')); log(tx('Ajustes actualizados', 'Settings updated')); };
  const pickProvider = (p: ProviderId) => { setS((x) => ({ ...x, aiProvider: p, aiModel: providerInfo(p).defaultModel, aiBaseUrl: p === 'ollama' ? providerInfo(p).baseUrl : '' })); setKeyIn(''); setAiMsg(null); setSaved(''); };
  const test = async () => {
    setTesting(true); setAiMsg(null);
    try { if (keyIn.trim()) setKey(s.aiProvider, keyIn, s.aiKeyStore); const m = await testConnection({ provider: s.aiProvider, model: s.aiModel, baseUrl: s.aiBaseUrl, keyStore: s.aiKeyStore }); setAiMsg({ ok: true, text: m }); }
    catch (e) { setAiMsg({ ok: false, text: (e as Error).message }); }
    setTesting(false);
  };

  return (
    <>
      <div className="eyebrow"><span>{tx('Ajustes', 'Settings')}</span><span>{tx('Se guardan solo en este navegador', 'Stored only in this browser')}</span></div>
      <h1 className="display">{tx('Ajustes, ', 'Settings, ')}<em>{tx('lo básico', 'the basics')}<span className="dot" /></em></h1>
      <p className="lead">{tx('Aquí se configura cómo trabaja Orbix: los plazos de aviso, la lectura de documentos escaneados, la inteligencia artificial que quiera conectar y sus datos. Los cambios aplican al pulsar «Guardar ajustes».', 'Configure deadlines, scanned-document reading, the AI you want to connect and your data.')}</p>

      <Block n="01" title={tx('General', 'General')}>
        <div className="fields">
          <label className="field">{tx('Nombre de su despacho o empresa', 'Firm or company name')}<input value={s.orgName} onChange={(e) => up('orgName', e.target.value)} placeholder={tx('Aparece en las exportaciones', 'Shown in exports')} /></label>
          <label className="field">{tx('Idioma al abrir', 'Default language')}<select value={s.defaultLang} onChange={(e) => up('defaultLang', e.target.value as Lang)}><option value="es">Español</option><option value="en">English</option></select></label>
        </div>
      </Block>

      <Block n="02" title={tx('Plazos y umbrales', 'Deadlines and thresholds')} intro={tx('Valores indicativos para las alertas. No sustituyen la validación jurídica de cada regla (D02).', 'Indicative values for alerts; not a substitute for legal validation (D02).')}>
        <div className="fields">
          <label className="field">{tx('Avisar renovación de órganos con anticipación de (días)', 'Warn organ renewal (days ahead)')}<input type="number" min={0} max={730} value={s.renewalWindowDays} onChange={(e) => up('renewalWindowDays', Number(e.target.value))} /></label>
          <label className="field">{tx('Avisar vencimiento de poderes con anticipación de (días)', 'Warn power expiry (days ahead)')}<input type="number" min={0} max={365} value={s.powerWarnDays} onChange={(e) => up('powerWarnDays', Number(e.target.value))} /></label>
          <label className="field">{tx('Umbral indicativo de beneficiario controlador (%)', 'Indicative beneficial-owner threshold (%)')}<input type="number" min={1} max={100} value={s.bcThreshold} onChange={(e) => up('bcThreshold', Number(e.target.value))} /></label>
        </div>
      </Block>

      <Block n="03" title={tx('Lectura de documentos escaneados (OCR)', 'Scanned documents (OCR)')} intro={tx('El OCR corre dentro de su navegador: el documento no sale de su computadora. Si un escaneo no se lee bien, suba la calidad a «Alta».', 'OCR runs in your browser; the document never leaves your computer.')}>
        <div className="fields">
          <label className="field">{tx('Calidad', 'Quality')}<select value={s.ocrQuality} onChange={(e) => up('ocrQuality', e.target.value as Settings['ocrQuality'])}><option value="rapida">{tx('Rápida (documentos nítidos)', 'Fast')}</option><option value="normal">{tx('Normal (recomendada)', 'Normal')}</option><option value="alta">{tx('Alta (escaneos borrosos o letra pequeña; más lenta)', 'High (slower)')}</option></select></label>
          <label className="field">{tx('Máximo de páginas a leer', 'Max pages')}<input type="number" min={1} max={300} value={s.ocrMaxPages} onChange={(e) => up('ocrMaxPages', Number(e.target.value))} /></label>
          <label className="check"><input type="checkbox" checked={s.ocrAutoRotate} onChange={(e) => up('ocrAutoRotate', e.target.checked)} /> {tx('Enderezar páginas giradas automáticamente', 'Auto-rotate sideways pages')}</label>
          <label className="check"><input type="checkbox" checked={s.ocrForce} onChange={(e) => up('ocrForce', e.target.checked)} /> {tx('Leer siempre con OCR, aunque el PDF traiga texto (útil si el texto sale con caracteres raros)', 'Always use OCR, even if the PDF has text')}</label>
        </div>
      </Block>

      <Block n="04" title={tx('Docling (lectura avanzada de documentos)', 'Docling (advanced document reading)')} intro={tx('Docling es una herramienta de código abierto (licencia MIT) que entiende la estructura del documento: títulos, párrafos, tablas y páginas escaneadas. Corre en Python, fuera del navegador: se abre en su computadora o en un servidor de su organización, y Orbix le envía ahí el archivo. Si no está disponible, Orbix usa su lectura normal del navegador.', 'Docling is an open-source (MIT) tool that understands document structure. It runs outside the browser; Orbix falls back to browser reading if unavailable.')}>
        <div className="fields">
          <label className="check"><input type="checkbox" checked={s.docling} onChange={(e) => up('docling', e.target.checked)} /> {tx('Leer los PDF y fotos con Docling', 'Read PDFs and photos with Docling')}</label>
          <label className="field">{tx('Dirección del servidor Docling', 'Docling server URL')}<input value={s.doclingUrl} onChange={(e) => up('doclingUrl', e.target.value)} placeholder="http://localhost:5001" /></label>
          <label className="field">{tx('Tablas', 'Tables')}<select value={s.doclingTables} onChange={(e) => up('doclingTables', e.target.value as Settings['doclingTables'])}><option value="accurate">{tx('Precisas (recomendado para cuadros de accionistas)', 'Accurate')}</option><option value="fast">{tx('Rápidas', 'Fast')}</option></select></label>
          <label className="check"><input type="checkbox" checked={s.doclingOcr} onChange={(e) => up('doclingOcr', e.target.checked)} /> {tx('Reconocer texto de páginas escaneadas (OCR en español)', 'OCR scanned pages (Spanish)')}</label>
          <label className="field">{tx('Clave del servidor (solo si la pide; se borra al cerrar la pestaña)', 'Server key (only if required)')}<input type="password" autoComplete="off" value={dlKey} onChange={(e) => setDlKey(e.target.value)} placeholder={getDoclingKey() ? tx('Guardada en esta pestaña', 'Stored in this tab') : tx('Opcional', 'Optional')} /></label>
          <p className="small muted span2">{tx('Para abrirlo en su computadora (una sola vez se instala): en la Terminal escriba «pip install docling-serve» y después «docling-serve run». La primera lectura descarga sus modelos y tarda unos minutos. Con Docling en su computadora, el documento no sale de ella.', 'Install once with pip install docling-serve, then run docling-serve run.')}</p>
        </div>
        <div className="row">
          <button className="btn-o" disabled={testing} onClick={async () => { if (dlKey.trim()) { setDoclingKey(dlKey); setDlKey(''); } setDlMsg(null); try { setDlMsg({ ok: true, text: await doclingHealth({ url: s.doclingUrl, ocr: s.doclingOcr, tables: s.doclingTables }) }); } catch (e) { setDlMsg({ ok: false, text: (e as Error).message }); } }}>{tx('Probar conexión con Docling', 'Test Docling connection')}</button>
          {getDoclingKey() && <button className="link" onClick={() => { setDoclingKey(''); setDlMsg({ ok: true, text: tx('Clave de Docling borrada.', 'Docling key removed.') }); }}>{tx('Borrar clave', 'Remove key')}</button>}
        </div>
        {dlMsg && <p className={`small ${dlMsg.ok ? 'tx-ok' : 'tx-riesgo'}`}>{dlMsg.text}</p>}
      </Block>

      <Block n="05" title={tx('Inteligencia artificial', 'Artificial intelligence')} intro={tx('Orbix siempre lee primero con sus reglas locales. Si conecta una IA, esta solo completa los datos faltantes y cada dato debe venir con una cita literal del documento; si la cita no existe, se descarta. Usted confirma todo antes de guardarlo.', 'Local rules first; the AI only fills gaps, each value must cite the document, and you confirm everything.')}>
        <div className="fields">
          <label className="field">{tx('Proveedor', 'Provider')}<select value={s.aiProvider} onChange={(e) => pickProvider(e.target.value as ProviderId)}>{PROVIDERS.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
          {s.aiProvider !== 'none' && <label className="field">{tx('Modelo', 'Model')}<input value={s.aiModel} onChange={(e) => up('aiModel', e.target.value)} placeholder={info.defaultModel} /></label>}
          {(s.aiProvider === 'custom' || s.aiProvider === 'ollama') && <label className="field span2">{tx('Dirección (URL) de la API', 'API base URL')}<input value={s.aiBaseUrl} onChange={(e) => up('aiBaseUrl', e.target.value)} placeholder={s.aiProvider === 'ollama' ? 'http://127.0.0.1:11434' : 'https://…/v1'} /></label>}
          {info.needsKey && <>
            <label className="field">{tx('Clave de API', 'API key')}<input type="password" autoComplete="off" value={keyIn} onChange={(e) => setKeyIn(e.target.value)} placeholder={storedKey ? `${tx('Guardada', 'Stored')}: ${maskKey(storedKey)}` : tx('Pegue aquí su clave', 'Paste your key')} /></label>
            <label className="field">{tx('Recordar la clave', 'Remember key')}<select value={s.aiKeyStore} onChange={(e) => up('aiKeyStore', e.target.value as Settings['aiKeyStore'])}><option value="session">{tx('Solo mientras la pestaña esté abierta (recomendado)', 'This tab only (recommended)')}</option><option value="local">{tx('En este navegador hasta que la borre', 'In this browser until removed')}</option></select></label>
            <p className="small muted span2">{info.keyHelp} {tx('La clave se envía solo al proveedor elegido. Fije un límite de gasto en su cuenta del proveedor y no use esta opción en una computadora compartida.', 'The key goes only to the chosen provider. Set a spend limit and avoid shared computers.')}</p>
          </>}
          {s.aiProvider !== 'none' && s.aiProvider !== 'ollama' && <p className="small tx-atencion span2">{tx('Al usar un proveedor externo, el texto del documento sale de su computadora hacia ese proveedor. Úselo solo con documentos sintéticos o autorizados: la revisión de privacidad (D04) sigue pendiente para datos reales.', 'External providers receive the document text. Use only synthetic or authorized documents; privacy review D04 pending.')}</p>}
        </div>
        {s.aiProvider !== 'none' && <div className="row">
          {info.needsKey && <button className="btn-o" disabled={!keyIn.trim()} onClick={() => { setKey(s.aiProvider, keyIn, s.aiKeyStore); setKeyIn(''); setAiMsg({ ok: true, text: tx('Clave guardada.', 'Key saved.') }); log(tx(`Clave de IA guardada para ${info.name}`, `AI key saved for ${info.name}`)); }}>{tx('Guardar clave', 'Save key')}</button>}
          <button className="btn-o" disabled={testing || (info.needsKey && !storedKey && !keyIn.trim())} onClick={test}>{testing ? tx('Probando…', 'Testing…') : tx('Probar conexión', 'Test connection')}</button>
          {storedKey && <button className="link" onClick={() => { setKey(s.aiProvider, '', 'session'); setAiMsg({ ok: true, text: tx('Clave borrada.', 'Key removed.') }); log(tx(`Clave de IA borrada para ${info.name}`, `AI key removed for ${info.name}`)); }}>{tx('Borrar clave', 'Remove key')}</button>}
          <button className="link" onClick={() => { forgetAllKeys(); setAiMsg({ ok: true, text: tx('Se borraron todas las claves de IA de este navegador.', 'All AI keys removed.') }); }}>{tx('Borrar todas las claves', 'Remove all keys')}</button>
        </div>}
        {aiMsg && <p className={`small ${aiMsg.ok ? 'tx-ok' : 'tx-riesgo'}`}>{aiMsg.text}</p>}
      </Block>

      <Block n="06" title={tx('Catálogo de tipos sociales', 'Legal forms catalogue')} intro={tx('Las opciones que aparecen al agregar o editar una sociedad.', 'Options shown when adding or editing a company.')}>
        <ListEditor rows={s.forms.map((f) => ({ f }))} onChange={(r) => up('forms', r.map((x) => x.f))} blank={() => ({ f: '' })} empty={tx('Sin tipos sociales.', 'None.')} addLabel={tx('Agregar tipo social', 'Add legal form')} cols={[{ key: 'f', label: tx('Tipo social', 'Legal form'), wide: true }]} />
      </Block>

      <div className="cta-row"><button className="btn-s" onClick={persist}>{tx('Guardar ajustes', 'Save settings')}</button><button className="link" onClick={() => { setS({ ...DEFAULT_SETTINGS }); resetSettings(); setSaved(tx('Se restablecieron los ajustes de fábrica.', 'Defaults restored.')); }}>{tx('Volver a los valores de fábrica', 'Restore defaults')}</button>{saved && <span className="small tx-ok">{saved}</span>}</div>

      <Block n="07" title={tx('Personas y terceros', 'People and third parties')} intro={tx('Accionistas personas físicas o terceros que aparecen en el grupo. Si quita a alguien, también se quitan sus participaciones.', 'Removing someone also removes their holdings.')}>
        <ListEditor rows={parties} onChange={setParties} blank={() => ({ id: `P${Date.now().toString(36)}`, name: '', kind: 'persona' as const })} empty={tx('Sin personas registradas.', 'None.')} addLabel={tx('Agregar persona', 'Add person')}
          cols={[{ key: 'name', label: tx('Nombre', 'Name'), wide: true }, { key: 'kind', label: tx('Tipo', 'Type'), type: 'select', options: [['persona', tx('Persona física', 'Individual')], ['externa', tx('Tercero no tipificado', 'Untyped third party')]] }]} />
        <div className="row"><button className="btn-o" disabled={JSON.stringify(parties) === JSON.stringify(db.parties)} onClick={() => { const ids = new Set(parties.map((p) => p.id)); const gone = db.parties.filter((p) => !ids.has(p.id)).map((p) => p.id); setDb({ ...db, parties: parties.filter((p) => p.name.trim()), holdings: db.holdings.filter((h) => !gone.includes(h.ownerId)) }); log(tx(`Personas actualizadas${gone.length ? ` (${gone.length} eliminada(s))` : ''}`, 'People updated')); setDataMsg(tx('Personas guardadas.', 'People saved.')); }}>{tx('Guardar personas', 'Save people')}</button></div>
      </Block>

      <Block n="08" title={tx('Sus datos', 'Your data')} intro={tx('La demo pública se guarda en Supabase (solo lectura). Lo que usted edite vive solo en este navegador. Descargue un respaldo con frecuencia; si borra los datos del navegador sin respaldo, no se pueden recuperar.', 'All data lives in this browser only. Back up often.')}>
        <div className="row">
          <button className="btn-o" onClick={() => { download(`orbix-respaldo-${TODAY}.json`, JSON.stringify(db, null, 2), 'application/json'); log(tx('Respaldo descargado', 'Backup downloaded')); }}>{tx('Descargar respaldo', 'Download backup')}</button>
          <button className="btn-o" title={tx('Archivo SQL para pegar en Supabase › SQL Editor, después del esquema', 'SQL file for Supabase SQL Editor')} onClick={() => { download(`orbix-supabase-${TODAY}.sql`, buildSupabaseSql(db, s.orgName, crypto.randomUUID()), 'application/sql'); log(tx('Exportación para Supabase (SQL) descargada', 'Supabase SQL export downloaded')); }}>{tx('Descargar para Supabase (SQL)', 'Download for Supabase (SQL)')}</button>
          <button className="btn-o" title={tx('Reemplaza los datos de este navegador por la demo pública guardada en Supabase', 'Replace with the public demo stored in Supabase')} onClick={async () => { setDataMsg(tx('Leyendo desde Supabase…', 'Reading from Supabase…')); try { const d = await loadDemoFromCloud(); setDb(d); setParties(d.parties); setDataMsg(tx(`Demo cargada desde Supabase: ${d.entities.length} sociedades.`, `Loaded from Supabase: ${d.entities.length} companies.`)); } catch (err) { setDataMsg((err as Error).message); } }}>{tx('Cargar la demo desde Supabase', 'Load demo from Supabase')}</button>
          <button className="btn-o" onClick={() => fileRef.current?.click()}>{tx('Restaurar un respaldo', 'Restore a backup')}</button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; try { const d = parseBackup(await f.text()); setDb({ ...d, audit: [{ at: new Date().toISOString(), who: 'Usuario demo (PO)', action: `Respaldo restaurado (${f.name})` }, ...d.audit] }); setParties(d.parties); setDataMsg(tx(`Respaldo restaurado: ${d.entities.length} sociedades.`, `Restored ${d.entities.length} companies.`)); } catch (err) { setDataMsg((err as Error).message); } }} />
          <button className="link" onClick={() => setDanger('reset')}>{tx('Volver al ejemplo', 'Reload sample')}</button>
          <button className="link danger" onClick={() => setDanger('wipe')}>{tx('Empezar en blanco', 'Start blank')}</button>
        </div>
        {danger && <p className="small danger-box">{danger === 'reset' ? tx('Se reemplazará todo por el grupo de ejemplo sintético.', 'Everything will be replaced by the synthetic sample.') : tx('Se borrarán todas las sociedades, personas, poderes y la bitácora de este navegador.', 'All data in this browser will be deleted.')} {tx('No se puede deshacer, salvo que tenga un respaldo. ¿Continuar?', 'Cannot be undone without a backup. Continue?')} <button className="btn-danger" onClick={() => { const d = danger === 'reset' ? reset() : emptyDb(); setDb({ ...d, audit: [{ at: new Date().toISOString(), who: 'Usuario demo (PO)', action: danger === 'reset' ? 'Datos reemplazados por el ejemplo' : 'Datos borrados (inicio en blanco)' }, ...d.audit] }); setParties(d.parties); setDanger(''); setDataMsg(tx('Listo.', 'Done.')); }}>{tx('Sí, continuar', 'Yes, continue')}</button> <button className="link" onClick={() => setDanger('')}>{tx('Cancelar', 'Cancel')}</button></p>}
        {dataMsg && <p className="small">{dataMsg}</p>}
      </Block>

      <Block n="09" title={tx('Acerca de', 'About')}>
        <p className="small">{tx('Orbix by Casiopea · prototipo piloto con datos sintéticos. Las reglas normativas están inactivas hasta su validación jurídica (D02).', 'Orbix by Casiopea · pilot prototype with synthetic data.')}</p>
        <p className="small muted">{tx('Componentes de código abierto: React (MIT), pdf.js (Apache-2.0), Tesseract.js y su modelo en español (Apache-2.0 / MIT), SDK de Anthropic (Apache-2.0); conector opcional a Docling (MIT), que corre fuera de la app.', 'Open-source components: React, pdf.js, Tesseract.js, Anthropic SDK.')}</p>
      </Block>
    </>
  );
}
