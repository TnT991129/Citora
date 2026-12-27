// Dos versiones de Citora en el mismo dominio y con el mismo código:
//   citora-app.com/      → Internacional (negocios fuera de Cuba)
//   citora-app.com/cu/   → Cuba (CUP, pago por transferencia)
// La versión se decide por la dirección al abrir la página (ver start.ts y main.tsx). Cada negocio
// tiene la suya guardada (businesses.market) y, si se abre en la otra, se le lleva a la buena (ver
// goToMarket). Las direcciones de negocios de Cuba de antes de /cu/ siguen abriendo en la raíz, con
// la versión de Cuba ("legacy"), para no romper las apps ya instaladas.

export type Market = 'cu' | 'int'

declare global {
  interface Window {
    /** Lo pone main.tsx: dirección de un negocio de Cuba en la raíz (de antes de /cu/) */
    __citoraLegacyCu?: boolean
  }
}

/** Raíz del sitio, con barra al final (ej. "/" o "/citora/") */
export const SITE_BASE = import.meta.env.BASE_URL || '/'
const CU_PREFIX = `${SITE_BASE}cu`

/** Guarda en el móvil de qué versión es un negocio, para abrir sus direcciones de la raíz sin esperar */
export const marketCacheKey = (slug: string) => `citora:version:${slug}`

const pathname = typeof window === 'undefined' ? '/' : window.location.pathname
const IN_CU_PATH = pathname === CU_PREFIX || pathname.startsWith(`${CU_PREFIX}/`)
/** Cuba en la raíz: dirección de antes de /cu/ */
export const LEGACY_CU = !IN_CU_PATH && typeof window !== 'undefined' && window.__citoraLegacyCu === true

/** Versión que se está viendo */
export const MARKET: Market = IN_CU_PATH || LEGACY_CU ? 'cu' : 'int'
export const IS_INT = MARKET === 'int'

/** Raíz de una versión, con barra al final (ej. "/" o "/cu/"): la de los enlaces que se comparten */
export function marketBase(m: Market): string {
  return m === 'cu' ? `${CU_PREFIX}/` : SITE_BASE
}

/** De dónde cuelgan ahora mismo las rutas de la app (la raíz con las direcciones de Cuba de antes) */
export const APP_BASE = LEGACY_CU ? SITE_BASE : marketBase(MARKET)

/**
 * Si el negocio es de la otra versión, abre la misma página en la suya (recargando: cada versión
 * arranca con lo suyo). path: ruta de la app a la que ir (ej. "/barberia-leo/panel-admin"); sin ella,
 * la misma que se está viendo. Devuelve true si va a cambiar de página.
 */
export function goToMarket(m: Market | null | undefined, path?: string): boolean {
  if (!m || m === MARKET) return false
  const { pathname, search, hash } = window.location
  const rest = path != null ? path.replace(/^\//, '') : pathname.startsWith(APP_BASE) ? pathname.slice(APP_BASE.length) : ''
  // Para que la raíz, al abrir este negocio, sepa ya cuál es su versión (la que había guardada ya no vale)
  const slug = rest.split('/')[0] || new URLSearchParams(search).get('c') || new URLSearchParams(search).get('p')
  try {
    if (slug) localStorage.setItem(marketCacheKey(slug.toLowerCase()), m)
  } catch {
    /* sin almacenamiento: se mira al abrir */
  }
  window.location.replace(`${marketBase(m)}${rest}${path != null ? '' : search + hash}`)
  return true
}

/**
 * Números de Cuba: 8 cifras sin el código (5xxx xxxx móviles, 7xxx xxxx fijos de La Habana…)
 * o con el 53 delante. Igual que _is_cuban_phone en schema.sql.
 */
export function isCubanPhone(raw: string): boolean {
  const p = raw.replace(/\D/g, '')
  return /^53[2-7]\d{7}$/.test(p) || /^[2-7]\d{7}$/.test(p)
}

/**
 * Versión de un negocio nuevo: la decide su WhatsApp, no la hora del móvil (en Cuba muchos llevan otra
 * zona puesta). Con el 53 delante, Cuba. Con 8 cifras sin código no se sabe (en Centroamérica también
 * tienen 8): se queda la versión que se está viendo, y Crear pide el código del país.
 */
export function marketForPhone(raw: string, seen: Market = MARKET): Market {
  return isCubanPhone(raw) && raw.replace(/\D/g, '').length === 10 ? 'cu' : seen
}

/** Zona horaria del navegador (ej. "Europe/Madrid"), o null si no se sabe */
export function browserTimezone(): string | null {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || null
  } catch {
    return null
  }
}
