import { useState, type FormEvent } from 'react';
import { Modal } from './AddEntity';
import type { Lang } from './i18n';
import { signInWithPassword, sendMagicLink, sendPasswordReset, setNewPassword, passwordProblem } from './auth';

type Mode = 'password' | 'link' | 'reset' | 'setpw';

/** Pantalla de acceso. Acceso por invitación: no hay botón de "crear cuenta". */
export default function Login({ lang, initialMode = 'password', onClose, onDone }: { lang: Lang; initialMode?: Mode; onClose: () => void; onDone: () => void }) {
  const tx = (es: string, en: string) => (lang === 'es' ? es : en);
  const [mode, setMode] = useState<Mode>(initialMode);
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState('');

  const switchTo = (m: Mode) => { setMode(m); setError(''); setSent(''); };
  const run = async (e: FormEvent, fn: () => Promise<void>) => {
    e.preventDefault(); setBusy(true); setError(''); setSent('');
    try { await fn(); } catch (err) { setError(err instanceof Error ? err.message : String(err)); } finally { setBusy(false); }
  };
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  const title = mode === 'setpw' ? tx('Crea tu contraseña', 'Set your password') : mode === 'reset' ? tx('Recuperar contraseña', 'Reset password') : tx('Inicia sesión', 'Sign in');

  return (
    <Modal title={title} onClose={onClose}>
      {mode !== 'setpw' && <p className="muted login-lead">{tx('Entra para ver y trabajar los datos de tu despacho. El acceso es por invitación.', 'Sign in to work with your firm’s data. Access is by invitation.')}</p>}

      {(mode === 'password' || mode === 'link') && (
        <div className="seg-ctl" role="tablist" aria-label={tx('Forma de entrar', 'Sign-in method')}>
          <button role="tab" aria-selected={mode === 'password'} className={mode === 'password' ? 'on' : ''} onClick={() => switchTo('password')}>{tx('Con contraseña', 'Password')}</button>
          <button role="tab" aria-selected={mode === 'link'} className={mode === 'link' ? 'on' : ''} onClick={() => switchTo('link')}>{tx('Con enlace al correo', 'Email link')}</button>
        </div>
      )}

      {mode === 'password' && (
        <form className="login-form" onSubmit={(e) => run(e, async () => { await signInWithPassword(email, pw); onDone(); })}>
          <label className="field"><span>{tx('Correo', 'Email')}</span><input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} autoFocus /></label>
          <label className="field"><span>{tx('Contraseña', 'Password')}</span><input type="password" autoComplete="current-password" required value={pw} onChange={(e) => setPw(e.target.value)} /></label>
          <div className="login-row">
            <button type="submit" className="btn-s" disabled={busy || !emailOk || !pw}>{busy ? tx('Entrando…', 'Signing in…') : tx('Entrar', 'Sign in')}</button>
            <button type="button" className="link" onClick={() => switchTo('reset')}>{tx('¿Olvidaste tu contraseña?', 'Forgot your password?')}</button>
          </div>
        </form>
      )}

      {mode === 'link' && (
        <form className="login-form" onSubmit={(e) => run(e, async () => { await sendMagicLink(email); setSent(tx('Listo. Si el correo tiene invitación, te llegará un enlace para entrar. Ábrelo en este mismo navegador.', 'Done. If the email is invited, a sign-in link is on its way. Open it in this same browser.')); })}>
          <label className="field"><span>{tx('Correo', 'Email')}</span><input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} autoFocus /></label>
          <div className="login-row"><button type="submit" className="btn-s" disabled={busy || !emailOk}>{busy ? tx('Enviando…', 'Sending…') : tx('Enviarme el enlace', 'Email me a link')}</button></div>
        </form>
      )}

      {mode === 'reset' && (
        <form className="login-form" onSubmit={(e) => run(e, async () => { await sendPasswordReset(email); setSent(tx('Si el correo tiene cuenta, te llegará un enlace para crear una contraseña nueva.', 'If the email has an account, a reset link is on its way.')); })}>
          <label className="field"><span>{tx('Correo', 'Email')}</span><input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} autoFocus /></label>
          <div className="login-row">
            <button type="submit" className="btn-s" disabled={busy || !emailOk}>{busy ? tx('Enviando…', 'Sending…') : tx('Enviar enlace', 'Send link')}</button>
            <button type="button" className="link" onClick={() => switchTo('password')}>{tx('Volver', 'Back')}</button>
          </div>
        </form>
      )}

      {mode === 'setpw' && (
        <form className="login-form" onSubmit={(e) => run(e, async () => { if (pw !== pw2) throw new Error(tx('Las contraseñas no coinciden.', 'Passwords do not match.')); await setNewPassword(pw); onDone(); })}>
          <p className="muted login-lead">{tx('Elige una contraseña para entrar a Orbix de aquí en adelante.', 'Choose a password for future sign-ins.')}</p>
          <label className="field"><span>{tx('Contraseña nueva', 'New password')}</span><input type="password" autoComplete="new-password" required value={pw} onChange={(e) => setPw(e.target.value)} autoFocus /><small>{tx('Mínimo 10 caracteres, con letras y números.', 'At least 10 characters, letters and numbers.')}</small></label>
          <label className="field"><span>{tx('Repítela', 'Repeat it')}</span><input type="password" autoComplete="new-password" required value={pw2} onChange={(e) => setPw2(e.target.value)} /></label>
          <div className="login-row"><button type="submit" className="btn-s" disabled={busy || !!passwordProblem(pw) || !pw2}>{busy ? tx('Guardando…', 'Saving…') : tx('Guardar y entrar', 'Save and continue')}</button></div>
        </form>
      )}

      {error && <p className="login-msg err" role="alert">{error}</p>}
      {sent && <p className="login-msg ok" role="status">{sent}</p>}
    </Modal>
  );
}
