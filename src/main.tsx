// Arranque: decide qué versión abrir (internacional en la raíz, Cuba en /cu/; ver lib/start.ts) y
// después carga la app (boot.tsx). Va aparte porque la versión se fija al cargar lib/market.ts, y
// para una dirección de negocio en la raíz hay que preguntar antes de qué versión es ese negocio.
// No importa nada de la app: solo lo justo para decidir.
import { startRoute, type Pref } from './lib/start'

const SITE_BASE = import.meta.env.BASE_URL || '/'
const PREF_KEY = 'citora:version' // = MARKET_PREF_KEY en market.ts
const cacheKey = (slug: string) => `citora:version:${slug}` // = marketCacheKey en market.ts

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

function inCuba(): boolean {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
    return tz === 'America/Havana' || tz === 'Cuba'
  } catch {
    return false
  }
}

/** Versión de un negocio, preguntando a la base de datos (null: no existe; error: sin respuesta) */
async function fetchMarket(slug: string): Promise<'cu' | 'int' | null> {
  const url = (import.meta.env.VITE_SUPABASE_URL || '').trim().replace(/^["']|["']$/g, '').replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '')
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
  const pref = read(PREF_KEY)
  const start = startRoute(window.location, SITE_BASE, inCuba(), pref === 'cu' || pref === 'int' ? (pref as Pref) : null)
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
  if (start.pref) write(PREF_KEY, start.pref)
  return true
}

decide().then((go) => {
  if (go) import('./boot')
})
