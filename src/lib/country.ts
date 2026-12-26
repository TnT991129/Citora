// ¿Está en Cuba? Lo usa main.tsx para llevar a /cu/ a quien abre la raíz. Dos señales:
//   1. La hora del móvil (America/Havana): inmediata, pero muchos móviles en Cuba llevan otra zona puesta,
//      porque con la de La Habana marcan una hora menos en invierno.
//   2. El país de la conexión: lo dice Cloudflare, por donde ya pasa la base de datos (/cdn-cgi/trace).
// Lo que se sepa se recuerda en el móvil unos días. Sin nada de la app: se prueba sola (country.test.ts).

const KEY = 'citora:pais'
/** Quien abrió la raíz con ?int: se queda en la internacional hasta que cierre la pestaña */
const STAY_INT_KEY = 'citora:internacional'
const DAY = 24 * 3600 * 1000

function attempt<T>(f: () => T, fallback: T): T {
  try {
    return f()
  } catch {
    return fallback // sin almacenamiento: se decide cada vez
  }
}

export const isCubaTimezone = (tz: string | undefined) => tz === 'America/Havana' || tz === 'Cuba'

/** País (2 letras) de la respuesta de /cdn-cgi/trace, o null */
export const parseTrace = (text: string): string | null => /^loc=([A-Z]{2})$/m.exec(text)?.[1] ?? null

/** Recuerda que está en Cuba: unos días si se dedujo (puede viajar), más si lo eligió */
export function rememberCuba(days = 7, now = Date.now()): void {
  attempt(() => localStorage.setItem(KEY, String(now + days * DAY)), undefined)
  attempt(() => sessionStorage.removeItem(STAY_INT_KEY), undefined)
}

export function knownCuba(now = Date.now()): boolean {
  return attempt(() => Number(localStorage.getItem(KEY)) > now, false)
}

export function stayInternational(): void {
  attempt(() => sessionStorage.setItem(STAY_INT_KEY, '1'), undefined)
  attempt(() => localStorage.removeItem(KEY), undefined)
}

export function wantsInternational(): boolean {
  // Antes se recordaba para siempre y no había forma de volver
  attempt(() => localStorage.removeItem(STAY_INT_KEY), undefined)
  return attempt(() => sessionStorage.getItem(STAY_INT_KEY) === '1', false)
}

/** Pregunta el país de la conexión. true = Cuba (y lo recuerda); sin respuesta, false */
export async function connectionInCuba(supabaseUrl: string): Promise<boolean> {
  try {
    const res = await fetch(`${supabaseUrl}/cdn-cgi/trace`, { cache: 'no-store', credentials: 'omit' })
    if (!res.ok || parseTrace(await res.text()) !== 'CU') return false
    rememberCuba()
    return true
  } catch {
    return false
  }
}
