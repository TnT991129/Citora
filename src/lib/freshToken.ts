// Sesión caducada según el servidor ("JWT expired") aunque el móvil la crea buena: pasa cuando se cambia
// la hora del móvil después de entrar (ver clockSkew.ts). Supabase solo la renueva mirando el reloj, así
// que la app se quedaba en ese error y «Reintentar» no servía. Aquí manda el servidor: si dice que caducó,
// se renueva y se repite la petición una vez (la primera no llegó a hacer nada: se rechazó al entrar).

type Fetch = typeof fetch

/** ¿La respuesta es un rechazo por sesión caducada? (no otro 401) */
async function isExpired(res: Response): Promise<boolean> {
  if (res.status !== 401) return false
  try {
    return /JWT expired|PGRST303/i.test(await res.clone().text())
  } catch {
    return false
  }
}

/** renew: renueva la sesión que llevaba ese token y devuelve el token nuevo, o null si no se pudo */
export function freshTokenFetch(renew: (expired: string) => Promise<string | null>, doFetch: Fetch = (...a) => fetch(...a)): Fetch {
  let renewing: Promise<string | null> | null = null
  return async (input, init) => {
    const res = await doFetch(input, init)
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    // Las de la propia sesión (/auth/) no: renovar pasa por ahí
    if (url.includes('/auth/v1/') || !(await isExpired(res))) return res
    const headers = new Headers(init?.headers)
    const sent = (headers.get('Authorization') || '').replace(/^Bearer /i, '')
    if (!sent) return res
    // El panel pide varias cosas a la vez: se renueva una sola vez para todas
    renewing ??= renew(sent).catch(() => null).finally(() => { renewing = null })
    const token = await renewing
    if (!token || token === sent) return res
    headers.set('Authorization', `Bearer ${token}`)
    return doFetch(input, { ...init, headers })
  }
}
