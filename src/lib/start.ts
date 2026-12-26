// Qué versión de Citora abrir según la dirección, ANTES de cargar la app (ver main.tsx y market.ts):
//   citora-app.com/      → Internacional (negocios fuera de Cuba)
//   citora-app.com/cu/   → Cuba
// Hasta diciembre de 2026 Cuba estaba en la raíz y la internacional en /int/. Para que nadie lo note:
// - /int/… lleva a lo mismo sin /int/ (esa versión ahora es la raíz).
// - Las direcciones de negocio de siempre en la raíz (/barberia-leo/panel-admin, ?c=barberia-leo…)
//   siguen abriendo en la raíz, sin cambiar la dirección, pero con la versión de su negocio. Así las
//   apps ya instaladas (atadas a esa dirección) no ven la barra del navegador ni se abren en Safari.
// - La portada, crear, entrar… de la raíz son la internacional, salvo para quien está en Cuba (hora
//   del móvil o país de la conexión: ver country.ts): a esa persona se la lleva a lo mismo en /cu/.
//   Con ?int se queda en la internacional en esa pestaña (para verla desde Cuba).
// Sin import.meta ni nada de la app: se prueba sola (start.test.ts).

/** Primeras partes de la dirección que son páginas de Citora, no el enlace de un negocio */
const PAGES = new Set(['', 'crear', 'entrar', 'restablecer', 'terminos', 'privacidad', 'reembolsos', 'panel', 'admin', 'assets', 'descargas', 'app', 'index.html', '404.html'])

/** Direcciones escritas a mano que llevan a una página de Citora */
const ALIASES: Record<string, string> = { login: 'entrar', registro: 'crear' }

const SLUG = /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/

export type Start =
  /** Ir a otra dirección (recargando) */
  | { go: string }
  /** Abrir aquí con esta versión. stayInt: recordar que quiere la internacional aunque esté en Cuba */
  | { market: 'cu' | 'int'; stayInt?: boolean }
  /** Dirección de un negocio en la raíz: hay que mirar de qué versión es */
  | { slug: string }

export function startRoute(loc: { pathname: string; search: string; hash: string }, siteBase: string, inCuba = false, wantsInt = false): Start {
  const { pathname, search, hash } = loc
  const rel = pathname.startsWith(siteBase) ? pathname.slice(siteBase.length) : pathname.replace(/^\//, '')
  const first = rel.split('/')[0]

  // Nombres que la gente escribe a mano (/login, /cu/registro…): la página de Citora que buscan.
  // Están reservados en la base (is_reserved_slug), así que ningún negocio puede llamarse así
  const parts = rel.split('/')
  const at = parts[0] === 'cu' ? 1 : 0
  if (Object.prototype.hasOwnProperty.call(ALIASES, parts[at])) {
    parts[at] = ALIASES[parts[at]]
    return { go: `${siteBase}${parts.join('/')}${search}${hash}` }
  }

  // La internacional de antes: ahora en la raíz
  if (first === 'int') return { go: `${siteBase}${rel.slice(4)}${search}${hash}` }
  // Páginas para buscadores (/app/barberias…): solo existen en la raíz, en la internacional. Se abren
  // igual desde Cuba (su botón de crear recarga la página y ahí sí se lleva a /cu/crear)
  if (rel === 'cu/app' || rel.startsWith('cu/app/')) return { go: `${siteBase}${rel.slice(3)}${search}${hash}` }
  if (first === 'app') return { market: 'int' }
  if (first === 'cu') return { market: 'cu' }

  const q = new URLSearchParams(search)
  const shared = (q.get('c') || q.get('p') || '').toLowerCase()
  const slug = SLUG.test(shared) ? shared : !PAGES.has(first) && SLUG.test(first.toLowerCase()) ? first.toLowerCase() : ''
  if (slug) return { slug }

  // Portada y demás páginas de Citora
  if (q.has('int')) return { market: 'int', stayInt: true }
  if (inCuba && !wantsInt) return { go: `${siteBase}cu/${rel}${search}${hash}` }
  return { market: 'int' }
}
