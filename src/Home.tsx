import { Fragment, useContext, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { Lang } from './i18n';
import { signInWithPassword } from './auth';
import LegalLinks from './LegalLinks';
import GroupChart, { type Mode } from './home/GroupChart';
import BeforeAfter from './home/BeforeAfter';
import Timeline from './home/Timeline';
import DeedReader from './home/DeedReader';
import OwnershipChain from './home/OwnershipChain';
import Ledger from './home/Ledger';
import { reducedMotion } from './home/util';
import { themeVars, type SectionId, type SiteContent } from './site/content';
import { SiteContext, useSiteText } from './site/context';

export interface HomeProps {
  lang: Lang; setLang: (l: Lang) => void; onDemo: () => void; onLogin: () => void; onSignedIn: () => void; signedIn: boolean;
  /** Contenido editable (panel del sitio). Sin él se usa el del contexto o los textos de marca predeterminados. */
  content?: SiteContent;
  /** Vista previa del panel: no inicia sesión y marca los textos editables. */
  preview?: boolean;
}

/** Página de inicio: siete secciones, cada una con una interacción que muestra el valor (datos ficticios). */
export default function Home({ content, preview, ...rest }: HomeProps) {
  const ctx = useContext(SiteContext);
  const value = { content: content ?? ctx.content, preview: preview ?? ctx.preview };
  return <SiteContext.Provider value={value}><HomeBody {...rest} /></SiteContext.Provider>;
}

function HomeBody({ lang, setLang, onDemo, onLogin, onSignedIn, signedIn }: Omit<HomeProps, 'content' | 'preview'>) {
  const { t, e, preview } = useSiteText(lang);
  const { content } = useContext(SiteContext);
  const [mode, setMode] = useState<Mode>('own');
  const [sel, setSel] = useState('l');
  // Acceso con cuenta, en la misma página.
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const emailRef = useRef<HTMLInputElement>(null);
  const goAccess = () => { document.getElementById('acceso')?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'center' }); setTimeout(() => emailRef.current?.focus({ preventScroll: true }), 350); };
  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (preview) return; // en la vista previa del panel nunca se inicia sesión
    setBusy(true); setErr('');
    try { await signInWithPassword(email, pw); setPw(''); onSignedIn(); } catch (x) { setErr(x instanceof Error ? x.message : String(x)); } finally { setBusy(false); }
  };
  const key = (m: Mode, id: string) => (
    <button className={`hm-key k-${m} ${mode === m ? 'on' : ''}`} aria-pressed={mode === m} aria-controls="hm-chart" onClick={() => setMode(m)} onMouseEnter={() => setMode(m)} onFocus={() => setMode(m)} {...e(id)}>{t(id)}</button>
  );
  const sections: Record<SectionId, ReactNode> = {
    ba: <BeforeAfter lang={lang} />, tl: <Timeline lang={lang} />, dr: <DeedReader lang={lang} />, ch: <OwnershipChain lang={lang} />, lg: <Ledger lang={lang} />,
  };
  const cookedEm = t('foot.cookedEm');

  return (
    <div className="hm" style={themeVars(content.theme) as CSSProperties}>
      <header className="hm-top">
        <img src="/brand/orbix-logo-primary.svg" alt="Orbix by Casiopea" className="hm-logo" />
        <nav>
          <button className="hm-link" onClick={() => setLang(lang === 'es' ? 'en' : 'es')} lang={lang === 'es' ? 'en' : 'es'}>{lang === 'es' ? 'English' : 'Español'}</button>
          <button className="hm-link strong" onClick={signedIn ? onDemo : goAccess} {...e(signedIn ? 'nav.myfirm' : 'nav.signin')}>{signedIn ? t('nav.myfirm') : t('nav.signin')}</button>
        </nav>
      </header>

      <main>
        <section className="hm-hero" aria-labelledby="hm-h1">
          <div className="hm-copy">
            <h1 id="hm-h1" {...e('hero.title')}>{t('hero.title')}</h1>
            <p>{key('own', 'hero.key.own')}, {key('sign', 'hero.key.sign')} <span {...e('hero.and')}>{t('hero.and')}</span> {key('due', 'hero.key.due')}. <span {...e('hero.tail')}>{t('hero.tail')}</span></p>
            <div className="hm-actions">
              <button className="hm-btn" onClick={onDemo} {...e('hero.cta')}>{t('hero.cta')}</button>
              {t('hero.ctaNote') && <span {...e('hero.ctaNote')}>{t('hero.ctaNote')}</span>}
            </div>
          </div>
          <GroupChart lang={lang} mode={mode} setMode={setMode} sel={sel} setSel={setSel} />
        </section>

        {content.sections.filter((s) => s.visible).map((s) => <Fragment key={s.id}>{sections[s.id]}</Fragment>)}

        <section className={`hm-sec hm-close ${signedIn ? 'solo' : ''}`} aria-labelledby="hm-close-h">
          <div className="hm-cta">
            <h2 id="hm-close-h" className="hm-h2" {...e('close.title')}>{t('close.title')}</h2>
            <p {...e('close.body')}>{t('close.body')}</p>
            <button className="hm-btn" onClick={onDemo} {...e('close.cta')}>{t('close.cta')}</button>
          </div>
          {!signedIn && <div id="acceso" className="hm-access" role="region" aria-labelledby="hm-access-h">
            <h3 id="hm-access-h" className="hm-h3" {...e('access.title')}>{t('access.title')}</h3>
            <p {...e('access.body')}>{t('access.body')}</p>
            <form className="hm-form" onSubmit={submit}>
              <label><span {...e('access.email')}>{t('access.email')}</span><input ref={emailRef} id="hm-email" type="email" autoComplete="username" required value={email} onChange={(ev) => setEmail(ev.target.value)} readOnly={preview} tabIndex={preview ? -1 : undefined} /></label>
              <label><span {...e('access.password')}>{t('access.password')}</span><input id="hm-pw" type="password" autoComplete="current-password" required value={pw} onChange={(ev) => setPw(ev.target.value)} readOnly={preview} tabIndex={preview ? -1 : undefined} /></label>
              <div className="hm-form-row">
                <button type="submit" className="hm-btn" disabled={busy || !email || !pw} {...e(busy ? 'access.busy' : 'access.submit')}>{busy ? t('access.busy') : t('access.submit')}</button>
                <button type="button" className="hm-link" onClick={onLogin} {...e('access.forgot')}>{t('access.forgot')}</button>
              </div>
              {err && <p className="hm-err" role="alert">{err}</p>}
              <p className="hm-form-legal"><span {...e('access.legalPre')}>{t('access.legalPre')}</span> <a href="/legal/terminos.html" target="_blank" rel="noopener noreferrer" {...e('access.terms')}>{t('access.terms')}</a> <span {...e('access.legalMid')}>{t('access.legalMid')}</span> <a href="/legal/privacidad.html" target="_blank" rel="noopener noreferrer" {...e('access.privacy')}>{t('access.privacy')}</a>.</p>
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
          <span {...e('foot.rules')}>{t('foot.rules')}</span>
          <span className="hm-cooked" {...e('foot.cookedPre')}>{t('foot.cookedPre')}{cookedEm && <>{' '}<em>{cookedEm}</em></>}{' '}{t('foot.cookedPost')}</span>
        </div>
      </footer>
    </div>
  );
}
