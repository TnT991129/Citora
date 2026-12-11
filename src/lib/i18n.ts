// Idioma de la app. La versión de Cuba va en español (el dueño puede pasar su panel a inglés en Ajustes). La internacional (la raíz) en español o
// inglés: el del móvil la primera vez, y después el que elija la persona (LangSwitch).
//
// Cada texto se escribe en español y se pasa por t(): t('Reservar') → "Book" en inglés. Si a un texto
// le falta la traducción (EN en i18n.en.ts), sale en español: nunca queda un hueco.
// Con datos: t('Hola, {name}', { name }) → "Hi, Ana".
//
// El diccionario de inglés (i18n.en.ts, unos 160 KB) no va en la carga de la app: main.tsx lo descarga
// antes de arrancar solo si la visita es en inglés y lo deja en window.__citoraEN. En español (y en
// Cuba, siempre) no se descarga nada.
import { detectLang, LANG_KEY, LANG_KEY_CU, type Lang } from './langDetect'
import { IS_INT } from './market'

export type { Lang }

declare global {
  interface Window {
    /** Lo pone main.tsx: el diccionario de inglés, solo en las visitas en inglés */
    __citoraEN?: Record<string, string>
  }
}

/** Idioma de esta visita (cambiarlo recarga la página: ver setLang) */
export const LANG: Lang = detectLang(IS_INT)
export const IS_EN = LANG === 'en'

const EN: Record<string, string> = (typeof window !== 'undefined' && window.__citoraEN) || {}

if (typeof document !== 'undefined') document.documentElement.lang = LANG

/** Cambia el idioma y recarga, para que toda la app (y PayPal, las fechas…) salga en el nuevo */
export function setLang(l: Lang): void {
  try {
    localStorage.setItem(IS_INT ? LANG_KEY : LANG_KEY_CU, l)
  } catch {
    /* sin almacenamiento: solo esta vez */
  }
  window.location.reload()
}

/** Texto en el idioma de la visita. vars: los {nombre} del texto */
export function t(es: string, vars?: Record<string, string | number | null | undefined>): string {
  let s = IS_EN ? EN[es] ?? es : es
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v ?? ''))
  return s
}

/** Singular o plural: tn(n, '{n} cita', '{n} citas') */
export function tn(n: number, one: string, many: string, vars?: Record<string, string | number | null | undefined>): string {
  return t(n === 1 ? one : many, { n, ...vars })
}

/** Locale para Intl (números y fechas) */
export const LOCALE = IS_EN ? 'en-US' : 'es-ES'
