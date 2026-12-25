// La página propia de cada negocio para buscadores y vistas previas (WhatsApp, Instagram…): su
// nombre, su foto y sus servicios en un archivo de verdad, que GitHub Pages sirve con código 200.
// Al abrirla con JavaScript arranca la app de siempre. Aquí solo se LEE: la lista de negocios la saca
// el flujo de publicar (deploy.yml) con una consulta de solo lectura, y lo que sale en cada página es
// lo mismo que ya enseña su web pública (get_public_business). El teléfono y la dirección no se ponen.
const SITE = 'https://citora-app.com'
const SLUG = /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/
const SCHEMA_TYPE = { barberia: 'HairSalon', peluqueria: 'HairSalon', unas: 'NailSalon', cejas: 'BeautySalon', spa: 'DaySpa', maquillaje: 'BeautySalon', tatuajes: 'TattooParlor' }

export const escapeHtml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const oneLine = (s) => String(s || '').replace(/\s+/g, ' ').trim()
const cut = (s, max) => (s.length <= max ? s : `${s.slice(0, max - 1).replace(/\s+\S*$/, '')}…`)
const photo = (u) => (/^https:\/\/[^\s"<>]+$/.test(u || '') ? u : null)

/** Lista del flujo de publicar: solo direcciones válidas y sin pisar páginas de Citora */
export function cleanList(list, taken = []) {
  return (Array.isArray(list) ? list : []).filter((x) => x && SLUG.test(x.slug || '') && !taken.includes(x.slug))
}

/** Dónde va la página: la buena y, en Cuba, también la dirección de antes (en la raíz) */
export function businessPaths(b) {
  const root = `/${b.slug}/client`
  return b.market === 'cu' ? [`/cu${root}`, root] : [root]
}

/** El HTML de la app con los datos del negocio puestos. index: si los buscadores pueden enseñarla */
export function businessHtml(template, b, { index = false, lang = 'es' } = {}) {
  const en = lang === 'en' && b.market === 'int'
  const look = b.appearance || {}
  const url = `${SITE}${businessPaths(b)[0]}`
  const services = (b.services || []).filter((s) => !s.is_extra).map((s) => oneLine(s.name)).filter(Boolean)
  const title = `${oneLine(b.name)} · ${en ? 'Book online' : 'Reserva tu cita'}`
  const about = oneLine(look.tagline) || oneLine(b.description)
  const offer = services.length ? `${services.slice(0, 5).join(', ')}.` : ''
  const call = en ? 'Pick a day and time and book online, no account needed.' : 'Elige día y hora y reserva online, sin crear cuenta.'
  const description = cut([about && (/[.!?…]$/.test(about) ? about : `${about}.`), offer, call].filter(Boolean).join(' '), 200)
  const cover = photo(b.cover_url)
  const image = cover || photo(b.logo_url)

  let html = template
  // Siempre con una función: en los datos de un negocio puede haber "$" y replace() lo interpretaría
  const set = (re, value) => {
    if (!re.test(html)) throw new Error(`business-pages.mjs: no encuentro ${re} en index.html`)
    html = html.replace(re, (m, a, z) => (typeof a === 'string' ? `${a}${value}${z}` : value))
  }
  const meta = (attr, name, value) => set(new RegExp(`(<meta ${attr}="${name}" content=")[^"]*(")`), escapeHtml(value))
  if (en) set(/(<html lang=")[^"]*(")/, 'en')
  set(/(<title>)[^<]*(<\/title>)/, escapeHtml(title))
  meta('name', 'description', description)
  for (const [attr, p] of [['property', 'og'], ['name', 'twitter']]) {
    meta(attr, `${p}:title`, title)
    meta(attr, `${p}:description`, description)
    if (image) meta(attr, `${p}:image`, image)
  }
  if (image) {
    // Las medidas del index.html son las de la imagen de Citora
    html = html.replace(/\s*<meta property="og:image:(?:width|height)"[^>]*>/g, '')
    if (!cover) meta('name', 'twitter:card', 'summary')
  }
  const ld = {
    '@context': 'https://schema.org',
    '@type': SCHEMA_TYPE[b.business_type] || 'LocalBusiness',
    name: oneLine(b.name),
    url,
    description,
    ...(image && { image }),
    potentialAction: { '@type': 'ReserveAction', target: `${url}/reservar` },
  }
  const head = [
    `<link rel="canonical" href="${url}" />`,
    `<meta property="og:url" content="${url}" />`,
    index ? '' : '<meta name="robots" content="noindex" />',
    `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`,
  ].filter(Boolean)
  set(/<\/head>/, `    ${head.join('\n    ')}\n  </head>`)
  const items = services.length ? `<h2>${en ? 'Services' : 'Servicios'}</h2><ul>${services.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}</ul>` : ''
  set(/<div id="root"><\/div>/, `<div id="root"><div class="seo-static"><main><h1>${escapeHtml(oneLine(b.name))}</h1>${about ? `<p>${escapeHtml(about)}</p>` : ''}${items}<p><a href="${url}/reservar">${en ? 'Book an appointment' : 'Reservar cita'}</a></p></main></div></div>`)
  return html
}
