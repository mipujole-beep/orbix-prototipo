import type { Lang } from './i18n';

/** Enlaces a los documentos legales; cada uno se abre en una pestaña nueva. Los documentos están en español. */
export default function LegalLinks({ lang, className }: { lang: Lang; className?: string }) {
  const tx = (es: string, en: string) => (lang === 'es' ? es : en);
  const docs: [string, string][] = [
    ['/legal/privacidad.html', tx('Aviso de privacidad', 'Privacy notice')],
    ['/legal/terminos.html', tx('Términos y condiciones', 'Terms and conditions')],
    ['/legal/cookies.html', tx('Cookies y almacenamiento', 'Cookies and storage')],
  ];
  return (
    <nav className={className} aria-label={tx('Documentos legales', 'Legal documents')}>
      {docs.map(([href, label]) => (
        <a key={href} href={href} target="_blank" rel="noopener noreferrer" hrefLang="es">
          {label}<span className="sr-only">{tx(' (se abre en una pestaña nueva)', ' (opens in a new tab; in Spanish)')}</span>
        </a>
      ))}
    </nav>
  );
}
