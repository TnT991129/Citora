import { APP_BASE as BASE, MARKET, marketBase } from './market'
import { load, remove, save } from './storage'

// Todas las rutas cuelgan de la versión que se está viendo: "/" (internacional) o "/cu/" (Cuba; ver
// market.ts). Los enlaces que se comparten llevan siempre la dirección buena de la versión, aunque la
// página se haya abierto con una dirección de Cuba de antes de /cu/.

// Cada negocio tiene dos partes, colgando de su enlace:
//   /barberia-leo/client       → la web donde reservan sus clientes
//   /barberia-leo/panel-admin  → el panel del dueño

/** Ruta interna de la web de clientes, ej. clientPath('barberia-leo', 'reservar') = "/barberia-leo/client/reservar" */
export function clientPath(slug: string, sub = ''): string {
  return `/${slug}/client${sub ? `/${sub}` : ''}`
}

/** Ruta interna del panel del dueño, ej. panelPath('barberia-leo', 'agenda') = "/barberia-leo/panel-admin/agenda" */
export function panelPath(slug: string, sub = ''): string {
  return `/${slug}/panel-admin${sub ? `/${sub}` : ''}`
}

/** Dirección de la plataforma, ej. https://citora-app.com/ (o https://citora-app.com/cu/) */
export function siteUrl(): string {
  return `${window.location.origin}${marketBase(MARKET)}`
}

// Los enlaces que se comparten apuntan a la portada con el negocio como parámetro
// (ej. https://usuario.github.io/Citora/?c=barberia-leo). GitHub Pages solo tiene la portada:
// cualquier otra dirección responde "404" aunque la app cargue, y algunos navegadores
// (WhatsApp, vistas previas) no la abren. Al arrancar, openSharedLink() lleva a la página buena.

// La web de cada negocio sí tiene ya su propio archivo (scripts/business-pages.mjs), con su nombre y su
// foto en la vista previa, pero se crea al publicar: un negocio recién creado tarda unas horas. El panel
// lo comprueba al abrirse (checkBusinessPage) y, en cuanto existe, se comparte esa dirección. Los
// enlaces con ?c=… de siempre siguen abriendo igual.
const pageKey = (slug: string) => `pagina-propia:${MARKET}:${slug}`

/** Mira si la web del negocio ya tiene su propia página. Devuelve true si cambió lo que se sabía */
export async function checkBusinessPage(slug: string): Promise<boolean> {
  const before = load<boolean>(pageKey(slug), false) === true
  try {
    const res = await fetch(`${siteUrl()}${slug}/client`, { method: 'HEAD', cache: 'no-store' })
    if (!res.ok && res.status !== 404) return false
    if (res.ok) save(pageKey(slug), true)
    else remove(pageKey(slug))
    return res.ok !== before
  } catch {
    return false // sin conexión: se queda lo que se sabía
  }
}

/** Enlace para compartir de la web de clientes. sub: 'reservar' o 'mis-citas' */
export function publicUrl(slug: string, sub?: 'reservar' | 'mis-citas'): string {
  if (!sub && load<boolean>(pageKey(slug), false) === true) return `${siteUrl()}${slug}/client`
  return `${siteUrl()}?c=${encodeURIComponent(slug)}${sub ? `&v=${sub}` : ''}`
}

/** Enlace de invitación de un negocio: quien crea su app con él y paga, gana un mes (y el que invita, otro) */
export function referralUrl(code: string): string {
  return `${siteUrl()}?r=${encodeURIComponent(code)}`
}

/** Enlace para compartir del panel del dueño */
export function panelUrl(slug: string): string {
  return `${siteUrl()}?p=${encodeURIComponent(slug)}`
}

/** Enlace para compartir de una cita concreta */
export function bookingUrl(slug: string, token: string): string {
  return `${siteUrl()}?c=${encodeURIComponent(slug)}&cita=${encodeURIComponent(token)}`
}

/** Enlace privado de un profesional del equipo: cambia sus servicios y su horario (ver StaffPortal) */
export function staffUrl(slug: string, token: string): string {
  return `${siteUrl()}?c=${encodeURIComponent(slug)}&eq=${encodeURIComponent(token)}`
}

/** Si la página se abrió con un enlace compartido (?c=… o ?p=…), cambia la dirección a la página real sin recargar */
export function openSharedLink(): void {
  const q = new URLSearchParams(window.location.search)
  const base = BASE.replace(/\/$/, '')
  const valid = (s: string | null): s is string => !!s && /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(s.toLowerCase())
  const c = q.get('c')
  const p = q.get('p')
  const r = q.get('r')
  let path: string | null = null
  // Invitación de otro negocio: a crear la app, con su código
  if (r && /^[A-Za-z]{3}-\d{4}$/.test(r)) {
    window.history.replaceState(null, '', `${base}/crear?ref=${encodeURIComponent(r.toUpperCase())}${window.location.hash}`)
    return
  }
  if (valid(c)) {
    const slug = c.toLowerCase()
    const cita = q.get('cita')
    const v = q.get('v')
    const eq = q.get('eq')
    path = eq && /^[a-f0-9]{32,64}$/.test(eq)
      ? `/${slug}/equipo/${eq}`
      : cita && /^[a-zA-Z0-9]{8,64}$/.test(cita)
        ? clientPath(slug, `cita/${cita}`)
        : clientPath(slug, v === 'reservar' || v === 'mis-citas' ? v : '')
  } else if (valid(p)) {
    path = panelPath(p.toLowerCase())
  }
  if (path) window.history.replaceState(null, '', `${base}${path}${window.location.hash}`)
}
