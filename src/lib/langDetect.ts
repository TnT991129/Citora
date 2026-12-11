// Qué idioma toca en esta visita. Va aparte y sin dependencias porque lo usan dos sitios: main.tsx, que
// lo necesita antes de cargar la app para descargar el diccionario de inglés solo si hace falta, e i18n.ts.

export type Lang = 'es' | 'en'

export const LANG_KEY = 'citora:lang'
/** En Cuba, el idioma que el dueño elija en Ajustes (aparte, para no mezclarse con el de la internacional) */
export const LANG_KEY_CU = 'citora:lang:cu'

/** Rastreadores de buscadores y de IA, por su nombre exacto (un «bot» suelto pillaría móviles Cubot) */
const BOTS = /Googlebot|Google-InspectionTool|GoogleOther|Storebot-Google|bingbot|DuckDuckBot|YandexBot|Applebot|GPTBot|OAI-SearchBot|ChatGPT-User|ClaudeBot|Claude-User|PerplexityBot|Perplexity-User|Amazonbot|Bytespider|Chrome-Lighthouse/i

export function isBot(ua: string): boolean {
  return BOTS.test(ua || '')
}

/** La versión de Cuba en español salvo que se elija inglés a mano (Ajustes del panel); la internacional,
 *  la elegida o la del móvil */
export function detectLang(intl: boolean): Lang {
  if (typeof window === 'undefined') return 'es'
  if (!intl) {
    try {
      return localStorage.getItem(LANG_KEY_CU) === 'en' ? 'en' : 'es'
    } catch {
      return 'es'
    }
  }
  try {
    const saved = localStorage.getItem(LANG_KEY)
    if (saved === 'es' || saved === 'en') return saved
  } catch {
    /* sin almacenamiento: el del móvil */
  }
  // Buscadores y asistentes de IA (Googlebot se presenta en inglés): la versión en español, la que
  // tiene la URL, el título y el resumen de la página. Las personas siguen con el idioma de su móvil
  if (isBot(navigator.userAgent)) return 'es'
  const langs = navigator.languages?.length ? navigator.languages : [navigator.language || 'es']
  return langs.some((l) => /^es\b/i.test(l)) && !/^en\b/i.test(langs[0]) ? 'es' : 'en'
}
