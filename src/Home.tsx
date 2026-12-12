import { useRef, useState } from 'react';
import type { Lang } from './i18n';
import { signInWithPassword } from './auth';
import LegalLinks from './LegalLinks';
import GroupChart, { type Mode } from './home/GroupChart';
import BeforeAfter from './home/BeforeAfter';
import Timeline from './home/Timeline';
import DeedReader from './home/DeedReader';
import OwnershipChain from './home/OwnershipChain';
import Ledger from './home/Ledger';
import { makeTx, reducedMotion } from './home/util';

/** Página de inicio: siete secciones, cada una con una interacción que muestra el valor (datos ficticios). */
export default function Home({ lang, setLang, onDemo, onLogin, onSignedIn, signedIn }: { lang: Lang; setLang: (l: Lang) => void; onDemo: () => void; onLogin: () => void; onSignedIn: () => void; signedIn: boolean }) {
  const tx = makeTx(lang);
  const [mode, setMode] = useState<Mode>('own');
  const [sel, setSel] = useState('l');
  // Acceso con cuenta, en la misma página.
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const emailRef = useRef<HTMLInputElement>(null);
  const goAccess = () => { document.getElementById('acceso')?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'center' }); setTimeout(() => emailRef.current?.focus({ preventScroll: true }), 350); };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr('');
    try { await signInWithPassword(email, pw); setPw(''); onSignedIn(); } catch (x) { setErr(x instanceof Error ? x.message : String(x)); } finally { setBusy(false); }
  };
  const key = (m: Mode, label: string) => (
    <button className={`hm-key k-${m} ${mode === m ? 'on' : ''}`} aria-pressed={mode === m} aria-controls="hm-chart" onClick={() => setMode(m)} onMouseEnter={() => setMode(m)} onFocus={() => setMode(m)}>{label}</button>
  );

  return (
    <div className="hm">
      <header className="hm-top">
        <img src="/brand/orbix-logo-primary.svg" alt="Orbix by Casiopea" className="hm-logo" />
        <nav>
          <button className="hm-link" onClick={() => setLang(lang === 'es' ? 'en' : 'es')} lang={lang === 'es' ? 'en' : 'es'}>{lang === 'es' ? 'English' : 'Español'}</button>
          <button className="hm-link strong" onClick={signedIn ? onDemo : goAccess}>{signedIn ? tx('Mi despacho', 'My firm') : tx('Entrar', 'Sign in')}</button>
        </nav>
      </header>

      <main>
        <section className="hm-hero" aria-labelledby="hm-h1">
          <div className="hm-copy">
            <h1 id="hm-h1">{tx('La información corporativa de tu grupo, en un solo lugar.', 'Your group’s corporate information, in one place.')}</h1>
            <p>{key('own', tx('Quién es dueño de qué', 'Who owns what'))}, {key('sign', tx('quién puede firmar', 'who can sign'))} {tx('y', 'and')} {key('due', tx('qué está por vencer', 'what is about to expire'))}. {tx('Cada dato con su documento.', 'Every fact tied to its document.')}</p>
            <div className="hm-actions">
              <button className="hm-btn" onClick={onDemo}>{tx('Ver la demo', 'See the demo')}</button>
              <span>{tx('Con datos ficticios, sin crear cuenta.', 'Fictitious data, no account needed.')}</span>
            </div>
          </div>
          <GroupChart lang={lang} mode={mode} setMode={setMode} sel={sel} setSel={setSel} />
        </section>

        <BeforeAfter lang={lang} />
        <Timeline lang={lang} />
        <DeedReader lang={lang} />
        <OwnershipChain lang={lang} />
        <Ledger lang={lang} />

        <section className={`hm-sec hm-close ${signedIn ? 'solo' : ''}`} aria-labelledby="hm-close-h">
          <div className="hm-cta">
            <h2 id="hm-close-h" className="hm-h2">{tx('Recorre un grupo de ejemplo completo.', 'Walk through a complete sample group.')}</h2>
            <p>{tx('Cinco sociedades ficticias, con sus fichas, organigrama, poderes y vencimientos. Sin crear cuenta.', 'Five fictitious companies, with their records, chart, powers and deadlines. No account needed.')}</p>
            <button className="hm-btn" onClick={onDemo}>{tx('Ver la demo', 'See the demo')}</button>
          </div>
          {!signedIn && <div id="acceso" className="hm-access" role="region" aria-labelledby="hm-access-h">
            <h3 id="hm-access-h" className="hm-h3">{tx('Acceso para despachos', 'Firm sign-in')}</h3>
            <p>{tx('Si tu despacho ya usa Orbix, entra con tu correo y contraseña. El acceso es por invitación.', 'If your firm already uses Orbix, sign in with your email and password. Access is by invitation.')}</p>
            <form className="hm-form" onSubmit={submit}>
              <label><span>{tx('Correo', 'Email')}</span><input ref={emailRef} id="hm-email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
              <label><span>{tx('Contraseña', 'Password')}</span><input id="hm-pw" type="password" autoComplete="current-password" required value={pw} onChange={(e) => setPw(e.target.value)} /></label>
              <div className="hm-form-row">
                <button type="submit" className="hm-btn" disabled={busy || !email || !pw}>{busy ? tx('Entrando…', 'Signing in…') : tx('Entrar', 'Sign in')}</button>
                <button type="button" className="hm-link" onClick={onLogin}>{tx('¿Olvidaste tu contraseña?', 'Forgot your password?')}</button>
              </div>
              {err && <p className="hm-err" role="alert">{err}</p>}
              <p className="hm-form-legal">{tx('Al entrar aceptas los ', 'By signing in you accept the ')}<a href="/legal/terminos.html" target="_blank" rel="noopener noreferrer">{tx('Términos y condiciones', 'Terms and conditions')}</a>{tx(' y el ', ' and the ')}<a href="/legal/privacidad.html" target="_blank" rel="noopener noreferrer">{tx('Aviso de privacidad', 'Privacy notice')}</a>.</p>
            </form>
          </div>}
        </section>
      </main>

      <footer className="hm-foot">
        <div className="hm-foot-row">
          <span className="hm-foot-brand">Orbix by Casiopea</span>
          <LegalLinks lang={lang} className="hm-legal" />
        </div>
        <div className="hm-foot-row sub">
          <span>{tx('La IA propone, una persona aprueba. Las reglas legales se activan solo después de la revisión de un abogado.', 'AI proposes, a person approves. Legal rules go live only after a lawyer reviews them.')}</span>
          <span className="hm-cooked">{tx('Cocinado ', 'Slow-cooked ')}<em>{tx('a fuego lento', '')}</em>{tx(' en el Hackathon Lawgic 2026', 'at the Lawgic Hackathon 2026')}</span>
        </div>
      </footer>
    </div>
  );
}
