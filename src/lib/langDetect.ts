// Qué idioma toca en esta visita. Va aparte y sin dependencias porque lo usan dos sitios: main.tsx, que
// lo necesita antes de cargar la app para descargar el diccionario de inglés solo si hace falta, e i18n.ts.

export type Lang = 'es' | 'en'

export const LANG_KEY = 'citora:lang'

/** La versión de Cuba siempre en español; la internacional, la elegida o la del móvil */
export function detectLang(intl: boolean): Lang {
  if (!intl || typeof window === 'undefined') return 'es'
  try {
    const saved = localStorage.getItem(LANG_KEY)
    if (saved === 'es' || saved === 'en') return saved
  } catch {
    /* sin almacenamiento: el del móvil */
  }
  const langs = navigator.languages?.length ? navigator.languages : [navigator.language || 'es']
  return langs.some((l) => /^es\b/i.test(l)) && !/^en\b/i.test(langs[0]) ? 'es' : 'en'
}
