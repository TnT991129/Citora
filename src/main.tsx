// Arranque: decide qué versión abrir (internacional en la raíz, Cuba en /cu/; ver lib/start.ts) y
// después carga la app (boot.tsx). Va aparte porque la versión se fija al cargar lib/market.ts, y
// para una dirección de negocio en la raíz hay que preguntar antes de qué versión es ese negocio.
// No importa nada de la app: solo lo justo para decidir.
import { startRoute } from './lib/start'
import { detectLang } from './lib/langDetect'
import { connectionInCuba, isCubaTimezone, knownCuba, stayInternational, wantsInternational } from './lib/country'

const SITE_BASE = import.meta.env.BASE_URL || '/'
const cacheKey = (slug: string) => `citora:version:${slug}` // = marketCacheKey en market.ts
/** Lo que se espera a saber el país antes de enseñar la internacional a quien navega en español */
const COUNTRY_WAIT_MS = 1500

function read(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value)
  } catch {
    /* sin almacenamiento: se decide cada vez */
  }
}

/** Móvil con la hora de Cuba, o que ya se sabe que está allí (ver lib/country.ts) */
function inCuba(): boolean {
  try {
    return knownCuba() || isCubaTimezone(Intl.DateTimeFormat().resolvedOptions().timeZone)
  } catch {
    return knownCuba()
  }
}

const supabaseUrl = () => (import.meta.env.VITE_SUPABASE_URL || '').trim().replace(/^["']|["']$/g, '').replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '')

/** Versión de un negocio, preguntando a la base de datos (null: no existe; error: sin respuesta) */
async function fetchMarket(slug: string): Promise<'cu' | 'int' | null> {
  const url = supabaseUrl()
  const key = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim().replace(/^["']|["']$/g, '')
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 6000)
  try {
    const res = await fetch(`${url}/rest/v1/rpc/get_public_business`, {
      method: 'POST',
      headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_slug: slug }),
      signal: ctrl.signal,
    })
    if (!res.ok) throw new Error(String(res.status))
    const b = (await res.json()) as { market?: string } | null
    return b ? (b.market === 'int' ? 'int' : 'cu') : null
  } finally {
    clearTimeout(timer)
  }
}

async function decide(): Promise<boolean> {
  const wantsInt = wantsInternational()
  const start = startRoute(window.location, SITE_BASE, inCuba(), wantsInt)
  if ('go' in start) {
    window.location.replace(start.go)
    return false
  }
  if ('slug' in start) {
    let m = read(cacheKey(start.slug))
    if (m !== 'cu' && m !== 'int') {
      try {
        // Que no exista: la internacional (la de la raíz). Sin respuesta: Cuba, que era la de la raíz
        m = (await fetchMarket(start.slug)) || 'int'
        write(cacheKey(start.slug), m)
      } catch {
        m = 'cu'
      }
    }
    window.__citoraLegacyCu = m === 'cu'
    return true
  }
  if ('stayInt' in start && start.stayInt) stayInternational()
  else if (!wantsInt) return !(await goToCuba())
  return true
}

/** El móvil no lleva la hora de Cuba: se mira el país de la conexión. true = se va a la misma página en /cu/ */
async function goToCuba(): Promise<boolean> {
  const { pathname } = window.location
  const cuba = startRoute(window.location, SITE_BASE, true)
  // Ya es la de Cuba, o una página que solo existe en la internacional (/app/…)
  if (!('go' in cuba)) return false
  const asked = connectionInCuba(supabaseUrl())
  const spanish = (navigator.languages || [navigator.language]).some((l) => /^es\b/i.test(l || ''))
  if (spanish && (await Promise.race([asked, new Promise<boolean>((r) => setTimeout(() => r(false), COUNTRY_WAIT_MS))]))) {
    window.location.replace(cuba.go)
    return true
  }
  // Conexión lenta: si la respuesta llega después, solo se cambia la portada (en crear o entrar ya puede
  // estar escribiendo). Queda recordado para la próxima vez
  asked.then((yes) => {
    if (yes && pathname === SITE_BASE && window.location.pathname === pathname) window.location.replace(cuba.go)
  })
  return false
}

/** El diccionario de inglés solo se descarga si esta visita va en inglés (ver lib/i18n.ts) */
async function loadDictionary(): Promise<void> {
  const path = window.location.pathname
  const cuPath = path === `${SITE_BASE}cu` || path.startsWith(`${SITE_BASE}cu/`)
  if (detectLang(!cuPath && window.__citoraLegacyCu !== true) !== 'en') return
  try {
    window.__citoraEN = (await import('./lib/i18n.en')).EN
  } catch {
    /* sin conexión: la app sale en español, mejor que no salir */
  }
}

decide().then(async (go) => {
  if (!go) return
  await loadDictionary()
  import('./boot')
})
