import { createClient } from '@supabase/supabase-js'
import { clockSafeStorage, noteExpired, safeLocalStorage } from './clockSkew'
import { freshTokenFetch } from './freshToken'

const localStore = typeof window === 'undefined' ? null : safeLocalStorage()

// Limpia lo que se pegó en los secretos: espacios, comillas, barra final o "/rest/v1"
function clean(v: string | undefined): string {
  return (v || '').trim().replace(/^["']|["']$/g, '').trim()
}

function cleanUrl(v: string | undefined): string {
  let u = clean(v).replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '')
  if (u && !/^https?:\/\//i.test(u)) u = `https://${u}`
  try {
    return new URL(u).origin
  } catch {
    return ''
  }
}

const url = cleanUrl(import.meta.env.VITE_SUPABASE_URL)
const key = clean(import.meta.env.VITE_SUPABASE_ANON_KEY)

export const supabaseConfigured = Boolean(url && key)

// Si faltan las claves, se crea un cliente "vacío" para que la app muestre el aviso en vez de quedarse en blanco
/** El servidor dice que la sesión caducó: se renueva ya, diga lo que diga el reloj del móvil. Si no se puede
    renovar (se cerró en otro sitio), Supabase la cierra y la app lleva a «Entrar». */
async function renewSession(expired: string): Promise<string | null> {
  // Al constar ya como caducada, getSession la renueva sola (o trae la que renovó otra pestaña)
  noteExpired(expired)
  const { data: cur } = await supabase.auth.getSession()
  if (!cur.session) return null
  if (cur.session.access_token !== expired) return cur.session.access_token
  const { data } = await supabase.auth.refreshSession()
  return data.session?.access_token ?? null
}

export const supabase = createClient(url || 'https://sin-configurar.supabase.co', key || 'sin-clave', {
  global: { fetch: freshTokenFetch(renewSession) },
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    // Que un reloj mal puesto en el móvil no cierre la sesión nada más entrar (ver clockSkew.ts)
    storage: localStore ? clockSafeStorage(localStore) : undefined,
  },
})