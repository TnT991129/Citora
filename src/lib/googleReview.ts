import type { Appearance } from './appearance'

// Reseñas en Google: se usa el enlace de Google Maps que el negocio ya guarda en Apariencia (maps_url).
// Ese campo admite cualquier enlace https (Waze, Apple Maps…), así que aquí solo valen los de Google.
const HOSTS = /^(?:maps\.app\.goo\.gl|g\.page|share\.google|(?:www\.|maps\.|search\.)?google\.(?:com|[a-z]{2}|com?\.[a-z]{2}))$/

/** Enlace para opinar en Google, o null si el negocio no tiene uno que sirva */
export function googleReviewUrl(look: Appearance | null | undefined): string | null {
  try {
    const u = new URL(look?.maps_url || '')
    if (u.protocol !== 'https:') return null
    return HOSTS.test(u.hostname) || (u.hostname === 'goo.gl' && u.pathname.startsWith('/maps/')) ? u.href : null
  } catch {
    return null
  }
}
