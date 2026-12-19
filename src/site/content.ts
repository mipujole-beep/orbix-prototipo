/**
 * Contenido editable de la página de inicio (panel del sitio).
 * Todo lo que se puede cambiar sin código vive aquí: textos (ES/EN), orden y visibilidad de secciones
 * y un tema limitado al Brand Kit. Nada fuera de estas listas se acepta (ver normalize).
 * Los datos ficticios de las ilustraciones interactivas siguen en el código de cada sección.
 */

export type Bi = { es: string; en: string };

export type GroupId = 'top' | 'hero' | 'ba' | 'tl' | 'dr' | 'ch' | 'lg' | 'close' | 'foot';
export interface TextDef { id: string; group: GroupId; label: string; es: string; en: string; long?: boolean; optional?: boolean }

export const GROUPS: { id: GroupId; label: string }[] = [
  { id: 'top', label: 'Encabezado' },
  { id: 'hero', label: 'Portada' },
  { id: 'ba', label: 'Antes y después' },
  { id: 'tl', label: 'Línea de tiempo' },
  { id: 'dr', label: 'Lectura de escrituras' },
  { id: 'ch', label: 'Cadena de propiedad' },
  { id: 'lg', label: 'Reglas y bitácora' },
  { id: 'close', label: 'Cierre y acceso' },
  { id: 'foot', label: 'Pie de página' },
];

const T = (group: GroupId, id: string, label: string, es: string, en: string, o: { long?: boolean; optional?: boolean } = {}): TextDef => ({ id, group, label, es, en, ...o });

/** Todos los textos visibles de la página de inicio, con sus valores actuales como predeterminados. */
export const TEXT_DEFS: TextDef[] = [
  T('top', 'nav.signin', 'Botón «Entrar» (sin sesión)', 'Entrar', 'Sign in'),
  T('top', 'nav.myfirm', 'Botón con sesión iniciada', 'Mi despacho', 'My firm'),

  T('hero', 'hero.title', 'Título principal', 'La información corporativa de tu grupo, en un solo lugar.', 'Your group’s corporate information, in one place.', { long: true }),
  T('hero', 'hero.key.own', 'Frase 1 (resalta propiedad)', 'Quién es dueño de qué', 'Who owns what'),
  T('hero', 'hero.key.sign', 'Frase 2 (resalta firmas)', 'quién puede firmar', 'who can sign'),
  T('hero', 'hero.and', 'Conector entre frases 2 y 3', 'y', 'and'),
  T('hero', 'hero.key.due', 'Frase 3 (resalta vencimientos)', 'qué está por vencer', 'what is about to expire'),
  T('hero', 'hero.tail', 'Cierre del párrafo', 'Cada dato con su documento.', 'Every fact tied to its document.'),
  T('hero', 'hero.cta', 'Botón principal', 'Ver la demo', 'See the demo'),
  T('hero', 'hero.ctaNote', 'Nota junto al botón', 'Con datos ficticios, sin crear cuenta.', 'Fictitious data, no account needed.', { optional: true }),
  T('hero', 'hero.stamp', 'Etiqueta del organigrama', 'Grupo de ejemplo · Ficticio', 'Sample group · Fictitious'),
  T('hero', 'hero.asOf', 'Fecha de corte del organigrama', 'Al 30 de noviembre de 2026', 'As of 30 November 2026', { optional: true }),
  T('hero', 'hero.hintHover', 'Indicación (con ratón)', 'Pasa el cursor por una sociedad', 'Hover over a company', { optional: true }),
  T('hero', 'hero.hintTouch', 'Indicación (pantalla táctil)', 'Toca una sociedad', 'Tap a company', { optional: true }),

  T('ba', 'ba.title', 'Título', 'Hoy, la respuesta está repartida en cinco lugares.', 'Today, the answer is spread across five places.', { long: true }),
  T('ba', 'ba.lead', 'Párrafo', 'Escrituras en PDF, un Excel de accionistas, actas en una carpeta, poderes en el correo. Un poder vence y nadie lo nota.', 'Deeds as PDFs, a shareholder spreadsheet, minutes in a folder, powers in an inbox. A power expires and no one notices.', { long: true }),
  T('ba', 'ba.compare', 'Nombre accesible del selector', 'Comparar', 'Compare'),
  T('ba', 'ba.today', 'Opción «antes»', 'Como está hoy', 'As it is today'),
  T('ba', 'ba.orbix', 'Opción «después»', 'En Orbix', 'In Orbix'),
  T('ba', 'ba.note', 'Nota', 'Al bajar, los papeles se acomodan en la ficha. Datos ficticios.', 'As you scroll, the papers settle into the record. Fictitious data.', { long: true, optional: true }),
  T('ba', 'ba.seeResult', 'Botón', 'Ver el resultado', 'See the result'),
  T('ba', 'ba.shotAlt', 'Texto alternativo de la captura', 'Ficha de una sociedad en Orbix: datos generales y lo que hay que atender.', 'A company record in Orbix: key facts and what needs attention.', { long: true }),
  T('ba', 'ba.caption', 'Pie de la captura', 'El resultado: la ficha de una sociedad en la demo. Captura con datos ficticios.', 'The result: a company record in the demo. Screenshot with fictitious data.', { long: true, optional: true }),

  T('tl', 'tl.title', 'Título', 'Lo que vence, antes de que urja.', 'What expires, before it becomes urgent.', { long: true }),
  T('tl', 'tl.lead', 'Párrafo', 'Poderes, consejos y comisarios por renovar y asambleas pendientes, en una sola línea de tiempo.', 'Powers, boards and auditors up for renewal and pending meetings, on one timeline.', { long: true }),
  T('tl', 'tl.today', 'Etiqueta «Hoy»', 'Hoy', 'Today'),
  T('tl', 'tl.fict', 'Aviso de datos ficticios', 'Fechas ficticias', 'Fictitious dates', { optional: true }),
  T('tl', 'tl.help', 'Ayuda', 'Arrastra «hoy» o usa las flechas del teclado. El aviso empieza 60 días antes (ejemplo).', 'Drag “today” or use the arrow keys. The warning starts 60 days ahead (example).', { long: true, optional: true }),

  T('dr', 'dr.title', 'Título', 'La IA propone. Una persona aprueba.', 'AI proposes. A person approves.', { long: true }),
  T('dr', 'dr.lead', 'Párrafo', 'Orbix propone cada dato con la cita del texto. Sin cita, no hay propuesta. Nada se guarda sin aprobación.', 'Orbix proposes each fact with a quote from the text. No quote, no proposal. Nothing is saved without approval.', { long: true }),
  T('dr', 'dr.note', 'Nota de simulación', 'Simulación: aquí no se guarda nada. Pasa el cursor o el foco por las frases resaltadas.', 'Simulation: nothing is saved here. Hover or focus the highlighted phrases.', { long: true, optional: true }),

  T('ch', 'ch.title', 'Título', 'De la sociedad a la persona, paso a paso.', 'From the company to the person, step by step.', { long: true }),
  T('ch', 'ch.lead', 'Párrafo', 'Participaciones directas e indirectas, multiplicadas a lo largo de la cadena, con la fuente de cada eslabón.', 'Direct and indirect stakes, multiplied along the chain, with the source of each link.', { long: true }),
  T('ch', 'ch.fict', 'Aviso de datos ficticios', 'Cadena ficticia', 'Fictitious chain', { optional: true }),
  T('ch', 'ch.law', 'Nota legal', 'La determinación la revisa y aprueba un abogado.', 'A lawyer reviews and approves the determination.', { long: true }),

  T('lg', 'lg.title', 'Título', 'Reglas claras sobre los datos.', 'Clear rules about the data.', { long: true }),
  T('lg', 'lg.r1h', 'Regla 1', 'La IA propone, una persona aprueba.', 'AI proposes, a person approves.', { long: true }),
  T('lg', 'lg.r1d', 'Regla 1 · detalle', 'Cada propuesta llega con su cita. Quien aprueba puede corregirla.', 'Each proposal comes with its quote. Whoever approves can correct it.', { long: true }),
  T('lg', 'lg.r2h', 'Regla 2', 'Las reglas legales se activan solo después de la revisión de un abogado.', 'Legal rules go live only after a lawyer reviews them.', { long: true }),
  T('lg', 'lg.r2d', 'Regla 2 · detalle', 'Mientras tanto, quedan inactivas y se ven así.', 'Until then they stay inactive, and are shown as such.', { long: true }),
  T('lg', 'lg.r3h', 'Regla 3', 'Cada cambio queda en la bitácora, con fecha y autor.', 'Every change is logged, with date and author.', { long: true }),
  T('lg', 'lg.r3d', 'Regla 3 · detalle', 'Lo que propuso la IA y lo que decidió una persona, por separado.', 'What AI proposed and what a person decided, kept apart.', { long: true }),
  T('lg', 'lg.sheet', 'Título de la bitácora', 'Bitácora', 'Audit log'),

  T('close', 'close.title', 'Título del cierre', 'Recorre un grupo de ejemplo completo.', 'Walk through a complete sample group.', { long: true }),
  T('close', 'close.body', 'Párrafo del cierre', 'Cinco sociedades ficticias, con sus fichas, organigrama, poderes y vencimientos. Sin crear cuenta.', 'Five fictitious companies, with their records, chart, powers and deadlines. No account needed.', { long: true }),
  T('close', 'close.cta', 'Botón del cierre', 'Ver la demo', 'See the demo'),
  T('close', 'access.title', 'Título del acceso', 'Acceso para empresas', 'Company sign-in'),
  T('close', 'access.body', 'Párrafo del acceso', 'Si tu despacho ya usa Orbix, entra con tu correo y contraseña. El acceso es por invitación.', 'If your firm already uses Orbix, sign in with your email and password. Access is by invitation.', { long: true }),
  T('close', 'access.email', 'Etiqueta «Correo»', 'Correo', 'Email'),
  T('close', 'access.password', 'Etiqueta «Contraseña»', 'Contraseña', 'Password'),
  T('close', 'access.submit', 'Botón de acceso', 'Entrar', 'Sign in'),
  T('close', 'access.busy', 'Botón mientras entra', 'Entrando…', 'Signing in…'),
  T('close', 'access.forgot', 'Enlace de contraseña olvidada', '¿Olvidaste tu contraseña?', 'Forgot your password?'),
  T('close', 'access.legalPre', 'Aviso legal · inicio', 'Al entrar aceptas los', 'By signing in you accept the'),
  T('close', 'access.terms', 'Aviso legal · enlace a términos', 'Términos y condiciones', 'Terms and conditions'),
  T('close', 'access.legalMid', 'Aviso legal · conector', 'y el', 'and the'),
  T('close', 'access.privacy', 'Aviso legal · enlace a privacidad', 'Aviso de privacidad', 'Privacy notice'),

  T('foot', 'foot.rules', 'Línea de reglas', 'La IA propone, una persona aprueba. Las reglas legales se activan solo después de la revisión de un abogado.', 'AI proposes, a person approves. Legal rules go live only after a lawyer reviews them.', { long: true, optional: true }),
  T('foot', 'foot.cookedPre', 'Firma · inicio', 'Cocinado', 'Slow-cooked', { optional: true }),
  T('foot', 'foot.cookedEm', 'Firma · cursiva', 'a fuego lento', '', { optional: true }),
  T('foot', 'foot.cookedPost', 'Firma · final', 'en el Hackathon Lawgic 2026', 'at the Lawgic Hackathon 2026', { optional: true }),
];
const DEF_BY_ID = new Map(TEXT_DEFS.map((d) => [d.id, d]));
export const textDef = (id: string) => DEF_BY_ID.get(id);

/** Secciones que se pueden mover u ocultar. La portada va siempre primero; el cierre y acceso, al final. */
export type SectionId = 'ba' | 'tl' | 'dr' | 'ch' | 'lg';
export const SECTION_LABELS: Record<SectionId, string> = { ba: 'Antes y después', tl: 'Línea de tiempo', dr: 'Lectura de escrituras', ch: 'Cadena de propiedad', lg: 'Reglas y bitácora' };
export const SECTION_IDS: SectionId[] = ['ba', 'tl', 'dr', 'ch', 'lg'];
export interface SectionItem { id: SectionId; visible: boolean }

/* ---- Tema: solo valores del Brand Kit ---- */
export const ACCENTS = {
  ink: { label: 'Tinta', hex: '#29213B', fg: '#FFFFFF', hover: '#3A3050' },
  'mint-dark': { label: 'Menta oscura', hex: '#236B58', fg: '#FFFFFF', hover: '#1B5546' },
  mint: { label: 'Menta', hex: '#82CCB8', fg: '#29213B', hover: '#6FBFA9' },
  apricot: { label: 'Chabacano', hex: '#F8A86C', fg: '#29213B', hover: '#F39A57' },
} as const;
export const BACKGROUNDS = {
  white: { label: 'Blanco', hex: '#FFFFFF', panel: '#F9F5EE' },
  paper: { label: 'Papel', hex: '#FDFBF7', panel: '#F9F5EE' },
  oat: { label: 'Avena', hex: '#F9F5EE', panel: '#FFFFFF' },
} as const;
export const FONTS = {
  'Source Serif 4': '"Source Serif 4",Georgia,"Times New Roman",serif',
  'Instrument Sans': '"Instrument Sans",Arial,Helvetica,sans-serif',
} as const;
export const WIDTHS = [1040, 1180, 1320] as const;
export const LIMITS = { base: [14, 20], scale: [0.85, 1.25], radius: [0, 16] } as const;

export type Accent = keyof typeof ACCENTS;
export type Background = keyof typeof BACKGROUNDS;
export type FontName = keyof typeof FONTS;
export type Width = (typeof WIDTHS)[number];
export interface Theme { accent: Accent; background: Background; headingFont: FontName; bodyFont: FontName; baseSize: number; headingScale: number; radius: number; width: Width }

export const DEFAULT_THEME: Theme = { accent: 'ink', background: 'white', headingFont: 'Source Serif 4', bodyFont: 'Instrument Sans', baseSize: 16, headingScale: 1, radius: 8, width: 1180 };

export interface SiteContent { version: 1; texts: Record<string, Bi>; sections: SectionItem[]; theme: Theme }

export const DEFAULT_CONTENT: SiteContent = Object.freeze({
  version: 1,
  texts: Object.fromEntries(TEXT_DEFS.map((d) => [d.id, { es: d.es, en: d.en }])),
  sections: SECTION_IDS.map((id) => ({ id, visible: true })),
  theme: DEFAULT_THEME,
}) as SiteContent;

/** Copia profunda de los predeterminados (para editar sin tocar el objeto congelado). */
export const freshDefaults = (): SiteContent => JSON.parse(JSON.stringify(DEFAULT_CONTENT));

/* ---- Validación ---- */
export const MAX_SHORT = 160;
export const MAX_LONG = 600;
export const maxLen = (d: TextDef) => (d.long ? MAX_LONG : MAX_SHORT);

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** Texto plano: quita etiquetas HTML, los signos < > sueltos y caracteres de control; colapsa espacios. */
export function cleanText(v: unknown, max = MAX_LONG): string {
  if (typeof v !== 'string') return '';
  return v
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<\/?[a-zA-Z][^>]*>/g, '')
    .replace(/[<>]/g, '')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, '')
    .replace(/[ \t ]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, max)
    .trim();
}

const pick = <K extends string>(v: unknown, allowed: readonly K[], fallback: K): K => (typeof v === 'string' && (allowed as readonly string[]).includes(v) ? (v as K) : fallback);
const clampNum = (v: unknown, [lo, hi]: readonly [number, number], fallback: number, step: number): number => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN;
  if (!Number.isFinite(n)) return fallback;
  const c = Math.max(lo, Math.min(hi, n));
  return Number((Math.round(c / step) * step).toFixed(2));
};

export function normalizeTheme(v: unknown): Theme {
  const t = isObj(v) ? v : {};
  const d = DEFAULT_THEME;
  const widthN = typeof t.width === 'number' ? t.width : Number(t.width);
  return {
    accent: pick(t.accent, Object.keys(ACCENTS) as Accent[], d.accent),
    background: pick(t.background, Object.keys(BACKGROUNDS) as Background[], d.background),
    headingFont: pick(t.headingFont, Object.keys(FONTS) as FontName[], d.headingFont),
    bodyFont: pick(t.bodyFont, Object.keys(FONTS) as FontName[], d.bodyFont),
    baseSize: clampNum(t.baseSize, LIMITS.base, d.baseSize, 1),
    headingScale: clampNum(t.headingScale, LIMITS.scale, d.headingScale, 0.05),
    radius: clampNum(t.radius, LIMITS.radius, d.radius, 1),
    width: (WIDTHS as readonly number[]).includes(widthN) ? (widthN as Width) : d.width,
  };
}

/**
 * Convierte cualquier entrada (JSON de Supabase, archivo importado…) en contenido válido:
 * completa con los predeterminados, descarta claves desconocidas, limita números y longitudes,
 * rechaza valores fuera del Brand Kit y deja todo como texto plano.
 */
export function normalize(input: unknown): SiteContent {
  const src = isObj(input) ? input : {};
  const rawTexts = isObj(src.texts) ? src.texts : {};
  const texts: Record<string, Bi> = {};
  for (const d of TEXT_DEFS) {
    const r = rawTexts[d.id];
    const out: Bi = { es: d.es, en: d.en };
    if (isObj(r)) {
      for (const lang of ['es', 'en'] as const) {
        if (typeof r[lang] !== 'string') continue;
        const s = cleanText(r[lang], maxLen(d));
        out[lang] = s || (d.optional || !d[lang] ? s : d[lang]);
      }
    }
    texts[d.id] = out;
  }
  const seen = new Set<SectionId>();
  const sections: SectionItem[] = [];
  if (Array.isArray(src.sections)) {
    for (const s of src.sections) {
      if (!isObj(s)) continue;
      const id = pick(s.id, SECTION_IDS, '' as SectionId);
      if (!id || seen.has(id)) continue;
      seen.add(id);
      sections.push({ id, visible: s.visible !== false });
    }
  }
  for (const id of SECTION_IDS) if (!seen.has(id)) sections.push({ id, visible: true });
  return { version: 1, texts, sections, theme: normalizeTheme(src.theme) };
}

/** Variables CSS que aplica la raíz .hm de la página de inicio. */
export function themeVars(t: Theme): Record<string, string> {
  const a = ACCENTS[t.accent], b = BACKGROUNDS[t.background];
  return {
    '--hm-accent': a.hex, '--hm-accent-fg': a.fg, '--hm-accent-hover': a.hover,
    '--hm-bg': b.hex, '--hm-panel': b.panel,
    '--hm-font-head': FONTS[t.headingFont], '--hm-font-body': FONTS[t.bodyFont],
    '--hm-base': `${t.baseSize}px`, '--hm-k': String(Number((t.baseSize / 16).toFixed(4))),
    '--hm-scale': String(t.headingScale), '--hm-radius': `${t.radius}px`, '--hm-width': `${t.width}px`,
  };
}

export const sameContent = (a: SiteContent, b: SiteContent) => JSON.stringify(a) === JSON.stringify(b);
