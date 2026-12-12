import { createContext, useContext } from 'react';
import type { Lang } from '../i18n';
import { DEFAULT_CONTENT, type SiteContent } from './content';

/** Contenido de la página de inicio y si se está mostrando dentro del panel (vista previa). */
export interface SiteCtx { content: SiteContent; preview: boolean }
export const SiteContext = createContext<SiteCtx>({ content: DEFAULT_CONTENT, preview: false });

/**
 * Textos editables de la página de inicio.
 * `t(id)` devuelve el texto en el idioma activo (texto plano: React lo escapa).
 * `e(id)` marca el nodo como editable solo en la vista previa del panel (data-edit), para seleccionarlo con un clic.
 */
export function useSiteText(lang: Lang) {
  const { content, preview } = useContext(SiteContext);
  const t = (id: string): string => {
    const v = content.texts[id] ?? DEFAULT_CONTENT.texts[id];
    return v ? v[lang] : '';
  };
  const e = (id: string): Record<string, string> => (preview ? { 'data-edit': id } : {});
  return { t, e, preview };
}
