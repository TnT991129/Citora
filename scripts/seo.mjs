// Después de "vite build": prepara dist/ para buscadores y asistentes de IA, y para GitHub Pages.
//
// GitHub Pages no sabe que /terminos o /barberia-leo son páginas de la app: lo que no existe como
// archivo lo sirve desde 404.html, con código 404, y Google no indexa esas páginas. Aquí:
//   1. Cada página pública (crear, términos, privacidad…) tiene su propio index.html: responde 200,
//      con su título, su descripción y su URL canónica.
//   2. La portada (/ y /cu/) lleva dentro de <div id="root"> un resumen en HTML (qué es, funciones,
//      precios y preguntas), para quien no ejecuta JavaScript: la mayoría de rastreadores de IA y la
//      primera pasada de Google. React lo sustituye al arrancar y, con JavaScript, ni se llega a ver.
//   3. JSON-LD (Organization, SoftwareApplication con precios y FAQPage), robots.txt, sitemap.xml y llms.txt.
//   4. La web de cada negocio (/<slug>/client) con su nombre, su foto y sus servicios (business-pages.mjs), si
//      el flujo de publicar dejó la lista (BUSINESSES_FILE). Las que falten salen de 404.html, como siempre.
// Las preguntas salen de src/pages/landing/faq.json, las mismas que enseña la portada.
// Los precios se piden a la base de datos al compilar; sin conexión, se publica sin precios.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { businessHtml, businessPaths, cleanList } from './business-pages.mjs'

const SITE = 'https://citora-app.com'
const DIST = 'dist'
const SUPPORT_EMAIL = 'businesscitora@gmail.com' // = src/lib/legal.ts
const SUPPORT_WHATSAPP = '+53 5441 1364' // = src/lib/legal.ts
const WA_URL = `https://wa.me/${SUPPORT_WHATSAPP.replace(/\D/g, '')}`
const faq = JSON.parse(readFileSync('src/pages/landing/faq.json', 'utf8'))
const topics = JSON.parse(readFileSync('src/pages/landing/topics.json', 'utf8')).topics
// El index.html que deja vite build. Si este paso ya se ejecutó, ese está guardado en 404.html (abajo)
let template = readFileSync(join(DIST, 'index.html'), 'utf8')
if (template.includes('rel="canonical"')) template = readFileSync(join(DIST, '404.html'), 'utf8')
const today = new Date().toISOString().slice(0, 10)

/* ---------- Datos ---------- */

/** Llama a una función pública de la base de datos (solo lectura). null si no hay respuesta */
async function rpc(name, args = {}) {
  const clean = (v) => (v || '').trim().replace(/^["']|["']$/g, '')
  const url = clean(process.env.VITE_SUPABASE_URL).replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '')
  const key = clean(process.env.VITE_SUPABASE_ANON_KEY)
  if (!url || !key) return null
  try {
    const res = await fetch(`${url}/rest/v1/rpc/${name}`, {
      method: 'POST',
      headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(args),
      signal: AbortSignal.timeout(8000),
    })
    return res.ok ? await res.json() : null
  } catch {
    return null
  }
}

const prices = await rpc('get_public_prices')
const trial = prices?.trial_days ?? 5

const usd = (n) => `${Number(n).toFixed(2).replace('.', ',')} USD`
const cup = (n) => `${Math.round(Number(n)).toLocaleString('es-ES')} CUP`

/** Planes de cada versión: [nombre, precio al mes (número), moneda, descripción] (= planInfo en src/lib/plans.ts) */
function plans(market) {
  if (!prices) return []
  return market === 'cu'
    ? [
        ['Citora Solo', prices.basico, 'CUP', 'Para quien atiende solo: todo incluido, menos el equipo.'],
        ['Citora Equipo', prices.ultra, 'CUP', 'Para salones con varias personas: todo, más tu equipo con sus servicios y su agenda.'],
      ]
    : [
        ['Citora Básico', prices.int_inicio, 'USD', 'Para empezar: tu web de reservas, tu agenda y tus clientes.'],
        ['Citora Pro', prices.int_basico, 'USD', 'Para quien atiende solo y quiere todo: galería, opiniones, cobros, cupones, recordatorios y tu web sin la marca de Citora.'],
        ['Citora Equipo', prices.int_ultra, 'USD', 'Para salones con varias personas: todo, más tu equipo con sus servicios y su agenda.'],
      ].filter((p) => p[1] != null)
}

const faqFor = (market) => faq.order.map((k) => faq[market][k] ?? faq.common[k])

const FEATURES = [
  ['Tu agenda, siempre al día', 'Las reservas entran solas en tu calendario. Confirmas con un toque y ves tu día de un vistazo.'],
  ['Recordatorios con un toque', 'El día antes, le mandas a cada cliente su recordatorio por WhatsApp, ya escrito. Menos ausencias.'],
  ['Sabes cuánto ganas', 'Ingresos, gastos y tus servicios estrella, sin sumar a mano.'],
  ['Reservas a cualquier hora', 'Tu web no cierra: tus clientes reservan de noche, en fin de semana o mientras atiendes.'],
  ['Opiniones y galería', 'Tus mejores fotos y lo que dicen tus clientes, en tu propia web.'],
  ['Tu equipo', 'Cada profesional con su agenda, sus servicios y su propio enlace. El cliente elige con quién.'],
  ['Cupones y bonos', 'Promociones y paquetes de sesiones para que vuelvan más seguido.'],
  ['Tu web con tu marca', 'Tu logo, tus colores y tu enlace propio. Tus clientes reservan en tu web, no en la de otro.'],
]
const STEPS = [
  ['Crea tu app en 5 minutos', 'Eliges tu tipo de negocio y te damos los servicios, precios y horarios ya puestos. Solo ajustas lo tuyo: nombre, colores y logo. Sin saber nada de tecnología.'],
  ['Comparte tu enlace', 'Ponlo en tu estado de WhatsApp, en tu Instagram o mándalo por mensaje. Tus clientes reservan desde ahí, sin instalar nada y sin crearse una cuenta.'],
  ['Las reservas llegan solas', 'Te avisa el móvil con cada cita nueva. Ves tu día de un vistazo, confirmas con un toque y el recordatorio para el cliente ya está escrito: solo lo envías.'],
]
const KINDS = 'barberías, peluquerías, uñas, cejas y pestañas, spa y masajes, maquillaje, tatuajes y consultas'

/* ---------- HTML ---------- */

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const list = (items) => items.map(([h, p]) => `<li><h3>${esc(h)}</h3><p>${esc(p)}</p></li>`).join('')

/** El resumen de la portada que ven quienes no ejecutan JavaScript */
function staticLanding(market) {
  const base = market === 'cu' ? '/cu/' : '/'
  const priced = plans(market)
  const money = (n, cur) => (cur === 'CUP' ? cup(n) : usd(n))
  const pricing = priced.length
    ? `<ul>${priced.map(([n, p, cur, d]) => `<li><strong>${esc(n)}: ${money(p, cur)} al mes.</strong> ${esc(d)}</li>`).join('')}</ul>`
    : ''
  const pay = market === 'cu' ? 'Se paga por Transfermóvil o EnZona.' : 'Se paga en USD con PayPal o con tarjeta.'
  return `<div class="seo-static">
<header><a href="${base}">Citora</a> · <a href="${base}crear">Crear mi app gratis</a> · <a href="${base}entrar">Entrar a mi panel</a></header>
<main>
<h1>La app de reservas de tu negocio${market === 'cu' ? ' en Cuba' : ''}</h1>
<p>Tu negocio tiene su propia app de reservas: tus clientes eligen servicio, día y hora desde un enlace, y a ti se te enciende el móvil con cada cita. Para ${KINDS}. ${trial} días gratis, sin tarjeta, lista en 5 minutos.</p>
<h2>Cómo funciona</h2><ol>${list(STEPS)}</ol>
<h2>Todo lo que tu negocio necesita, en un solo sitio</h2><ul>${list(FEATURES)}</ul>
<h2>Precio</h2><p>Pruébalo ${trial} días gratis con todo, equipo incluido. Sin permanencia. ${pay}</p>${pricing}
<h2>Preguntas frecuentes</h2>${faqFor(market).map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join('')}
</main>
${market === 'cu' ? '' : `<nav><h2>Citora según tu negocio</h2><ul>${topics.map((t) => `<li><a href="/app/${t.slug}/">${esc(t.h1)}</a></li>`).join('')}</ul></nav>`}
<footer><p>Contacto: <a href="${WA_URL}">WhatsApp ${SUPPORT_WHATSAPP}</a> · <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a> · <a href="${base}terminos">Términos de uso</a> · <a href="${base}privacidad">Privacidad</a>${market === 'cu' ? '' : ` · <a href="${base}reembolsos">Reembolsos</a>`}</p></footer>
</div>`
}

function jsonLd(market) {
  const url = market === 'cu' ? `${SITE}/cu/` : `${SITE}/`
  const org = {
    '@type': 'Organization',
    '@id': `${SITE}/#organizacion`,
    name: 'Citora',
    url: `${SITE}/`,
    logo: `${SITE}/favicon.svg`,
    email: SUPPORT_EMAIL,
    telephone: SUPPORT_WHATSAPP.replace(/ /g, ''),
    contactPoint: { '@type': 'ContactPoint', contactType: 'customer support', email: SUPPORT_EMAIL, telephone: SUPPORT_WHATSAPP.replace(/ /g, ''), url: WA_URL, availableLanguage: ['es', 'en'] },
  }
  const priced = plans(market)
  const app = {
    '@type': 'SoftwareApplication',
    name: 'Citora',
    url,
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Web, Android, iOS',
    inLanguage: market === 'cu' ? 'es' : ['es', 'en'],
    description: 'App de reservas y agenda online para barberías, peluquerías, salones de uñas, spas y cualquier negocio que trabaje con citas.',
    publisher: { '@id': org['@id'] },
    ...(priced.length && {
      offers: priced.map(([name, price, cur]) => ({ '@type': 'Offer', name, price: Number(price).toFixed(2), priceCurrency: cur, url: `${url}crear` })),
    }),
  }
  const faqPage = {
    '@type': 'FAQPage',
    mainEntity: faqFor(market).map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
  }
  const data = { '@context': 'https://schema.org', '@graph': [org, app, faqPage] }
  return `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`
}

/** Una página: el index.html de la app con su título, descripción, canónica y extras */
function page({ path, title, description, noindex = false, landing = null, ld = null, body = null }) {
  let html = template
  const set = (re, value) => {
    if (!re.test(html)) throw new Error(`seo.mjs: no encuentro ${re} en index.html`)
    html = html.replace(re, value)
  }
  set(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`)
  set(/(<meta name="description" content=")[^"]*(")/, `$1${esc(description)}$2`)
  set(/(<meta property="og:title" content=")[^"]*(")/, `$1${esc(title)}$2`)
  set(/(<meta property="og:description" content=")[^"]*(")/, `$1${esc(description)}$2`)
  const head = [
    `<link rel="canonical" href="${SITE}${path}" />`,
    `<meta property="og:url" content="${SITE}${path}" />`,
    noindex ? '<meta name="robots" content="noindex" />' : '',
    landing ? jsonLd(landing) : '',
    ld ? `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>` : '',
  ].filter(Boolean)
  html = html.replace('</head>', `    ${head.join('\n    ')}\n  </head>`)
  const root = landing ? staticLanding(landing) : body
  if (root) html = html.replace('<div id="root"></div>', `<div id="root">${root}</div>`)
  const file = join(DIST, path, 'index.html')
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, html)
}

/* ---------- Páginas ---------- */

const DESC = {
  int: 'App de reservas para tu negocio en 5 minutos: agenda online, recordatorios por WhatsApp y tu propia web. Para barberías, salones, uñas y spas. Prueba gratis.',
  cu: 'App de reservas para tu negocio en Cuba: agenda online, recordatorios por WhatsApp y tu web. Pagas en CUP por Transfermóvil o EnZona. Prueba gratis.',
}
const sitemap = []
for (const market of ['int', 'cu']) {
  const base = market === 'cu' ? '/cu/' : '/'
  const pages = [
    { path: base, title: market === 'cu' ? 'Citora · La app de reservas de tu negocio en Cuba' : 'Citora · La app de reservas de tu negocio', description: DESC[market], landing: market, prio: '1.0' },
    { path: `${base}crear/`, title: 'Crear mi app · Citora', description: `Crea gratis la app de reservas de tu negocio: eliges tu tipo de negocio, ajustas servicios y horarios, y compartes tu enlace. ${trial} días gratis, sin tarjeta.`, prio: '0.8' },
    { path: `${base}terminos/`, title: 'Términos de uso · Citora', description: 'Términos de uso de Citora, la app de reservas para negocios.', prio: '0.3' },
    { path: `${base}privacidad/`, title: 'Privacidad · Citora', description: 'Política de privacidad de Citora: qué datos se guardan, para qué y cómo protegerlos.', prio: '0.3' },
    ...(market === 'int' ? [{ path: '/reembolsos/', title: 'Reembolsos · Citora', description: 'Política de reembolsos de Citora: cuándo y cómo se devuelve un pago.', prio: '0.3' }] : []),
    { path: `${base}entrar/`, title: 'Entrar · Citora', description: 'Entra al panel de tu negocio en Citora.', noindex: true },
    { path: `${base}restablecer/`, title: 'Nueva contraseña · Citora', description: 'Elige una contraseña nueva para tu cuenta de Citora.', noindex: true },
  ]
  for (const p of pages) {
    page(p)
    if (!p.noindex) sitemap.push(`  <url><loc>${SITE}${p.path}</loc><lastmod>${today}</lastmod><priority>${p.prio}</priority></url>`)
  }
}
// Páginas para búsquedas de Google (/app/<slug>, ver src/pages/Topic.tsx): mismo texto que la app
const fillTrial = (s) => s.split('{trial}').join(String(trial))
const fromUsd = prices?.int_inicio != null ? ` Planes desde ${usd(prices.int_inicio)} al mes.` : ''
for (const t of topics) {
  const path = `/app/${t.slug}/`
  const faqs = t.faq.map(([q, a]) => [q, fillTrial(a)])
  const others = topics.filter((o) => o.slug !== t.slug)
  const body = `<div class="seo-static">
<header><a href="/">Citora</a> · <a href="/crear">Crear mi app gratis</a> · <a href="/entrar">Entrar</a></header>
<main>
<h1>${esc(t.h1)}</h1>
<p>${esc(t.intro)}</p>
<p><a href="/crear">Crear mi app gratis</a>: ${trial} días gratis, sin tarjeta.${fromUsd}</p>
<h2>Lo que incluye</h2><ul>${t.points.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
${t.sections.map((x) => `<h2>${esc(x.h2)}</h2><p>${esc(fillTrial(x.p))}</p>`).join('\n')}
<h2>Precios en tu moneda</h2><p>Tus servicios salen con el precio en la moneda de tu país: pesos mexicanos, colombianos, argentinos, chilenos, uruguayos o dominicanos, soles, euros, dólares, reales, dólares canadienses o libras. La mensualidad de Citora se paga en dólares (USD) con PayPal o con tarjeta.</p>
<h2>Preguntas frecuentes</h2>${faqs.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join('')}
</main>
<footer><p>${others.map((o) => `<a href="/app/${o.slug}/">${esc(o.h1)}</a>`).join(' · ')}</p><p>Contacto: <a href="${WA_URL}">WhatsApp ${SUPPORT_WHATSAPP}</a> · <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a></p></footer>
</div>`
  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebPage', name: t.title, url: `${SITE}${path}`, description: t.description, inLanguage: 'es', isPartOf: { '@type': 'WebSite', name: 'Citora', url: `${SITE}/` } },
      { '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Citora', item: `${SITE}/` },
        { '@type': 'ListItem', position: 2, name: t.h1, item: `${SITE}${path}` },
      ] },
      { '@type': 'FAQPage', mainEntity: faqs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
    ],
  }
  page({ path, title: t.title, description: t.description, ld, body })
  sitemap.push(`  <url><loc>${SITE}${path}</loc><lastmod>${today}</lastmod><priority>0.7</priority></url>`)
}

// Enlaces de antes a /int/: abren la internacional (canónica: la raíz). 404.html: el HTML de siempre, sin resumen.
page({ path: '/int/', title: 'Citora · La app de reservas de tu negocio', description: DESC.int, noindex: true })
// Direcciones escritas a mano: la app las lleva a Entrar o a Crear (ver ALIASES en src/lib/start.ts).
// Con su página aquí, el servidor responde bien en vez de con un 404
for (const base of ['/', '/cu/']) {
  page({ path: `${base}login/`, title: 'Entrar · Citora', description: 'Entra al panel de tu negocio en Citora.', noindex: true })
  page({ path: `${base}registro/`, title: 'Crear mi app · Citora', description: 'Crea gratis la app de reservas de tu negocio.', noindex: true })
}
writeFileSync(join(DIST, '404.html'), template)

// La web de cada negocio. Van como "client.html" para que /<slug>/client responda sin redirección
let businessCount = 0
const listFile = process.env.BUSINESSES_FILE
if (listFile && existsSync(listFile)) {
  const taken = readdirSync(DIST).filter((d) => !existsSync(join(DIST, d, 'client.html')))
  const queue = cleanList(JSON.parse(readFileSync(listFile, 'utf8') || '[]'), taken)
  const total = queue.length
  const work = async () => {
    for (let x = queue.shift(); x; x = queue.shift()) {
      const b = (await rpc('get_public_business', { p_slug: x.slug })) ?? (await rpc('get_public_business', { p_slug: x.slug }))
      if (!b?.accepting || b.slug !== x.slug) continue
      const html = businessHtml(template, b, { index: x.index === true, lang: x.lang })
      const paths = businessPaths(b)
      for (const p of paths) {
        mkdirSync(dirname(join(DIST, p)), { recursive: true })
        writeFileSync(join(DIST, `${p}.html`), html)
      }
      if (x.index === true) sitemap.push(`  <url><loc>${SITE}${paths[0]}</loc><priority>0.6</priority></url>`)
      businessCount++
    }
  }
  await Promise.all(Array.from({ length: 6 }, work))
  // Si la base no contestó a casi ninguno, mejor dejar publicada la web de antes
  if (total && businessCount < total / 2) throw new Error(`seo.mjs: solo ${businessCount} de ${total} negocios`)
}

/* ---------- robots.txt, sitemap.xml y llms.txt ---------- */

writeFileSync(
  join(DIST, 'robots.txt'),
  `# Citora. Se permite a todos los buscadores y asistentes de IA leer las páginas públicas.
# Se excluyen los paneles y los enlaces privados de citas y del equipo (llevan un código personal).
# Entrar y Nueva contraseña no se excluyen aquí: llevan noindex, y para verlo hay que poder leerlas.
User-agent: *
Allow: /
Disallow: /panel$
Disallow: /panel/
Disallow: /admin$
Disallow: /admin/
Disallow: /*/panel-admin
Disallow: /*/equipo/
Disallow: /*/cita/
Disallow: /*/client/cita/
Disallow: /*/mis-citas
Disallow: /*/client/mis-citas

Sitemap: ${SITE}/sitemap.xml
`,
)

writeFileSync(
  join(DIST, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemap.join('\n')}\n</urlset>\n`,
)

const llmsPlans = (market) =>
  plans(market)
    .map(([n, p, cur, d]) => `- ${n}: ${cur === 'CUP' ? cup(p) : usd(p)} al mes. ${d}`)
    .join('\n')
writeFileSync(
  join(DIST, 'llms.txt'),
  `# Citora

> Citora es una app de reservas y agenda online para negocios que trabajan con citas: ${KINDS}. Cada negocio crea en 5 minutos su propia web de reservas con su nombre, colores y logo; sus clientes reservan desde un enlace, sin instalar nada ni crear cuenta, y el dueño recibe cada cita en el móvil. Disponible en español e inglés, con una versión para Cuba.

## Qué incluye

${FEATURES.map(([h, p]) => `- ${h}: ${p}`).join('\n')}

## Precios

Prueba gratis de ${trial} días con todo incluido, sin tarjeta y sin permanencia.${prices ? ` Precios al ${today}:` : ''}

Versión internacional (${SITE}/), en USD con PayPal o tarjeta:
${llmsPlans('int') || `- Ver ${SITE}/#precio`}

Versión de Cuba (${SITE}/cu/), en CUP por Transfermóvil o EnZona:
${llmsPlans('cu') || `- Ver ${SITE}/cu/#precio`}

## Preguntas frecuentes

${faqFor('int').map(([q, a]) => `### ${q}\n${a}`).join('\n\n')}

## Enlaces

- [Portada](${SITE}/)
- [Crear mi app](${SITE}/crear/)
- [Versión de Cuba](${SITE}/cu/)
- [Términos de uso](${SITE}/terminos/)
- [Privacidad](${SITE}/privacidad/)
- [Reembolsos](${SITE}/reembolsos/)
${topics.map((t) => `- [${t.h1}](${SITE}/app/${t.slug}/)`).join('\n')}
- Contacto: ${SUPPORT_EMAIL} · WhatsApp ${SUPPORT_WHATSAPP} (${WA_URL})
`,
)

console.log(`seo.mjs: ${sitemap.length} páginas en el sitemap, ${businessCount} negocios, ${prices ? 'con' : 'SIN'} precios; 404.html, robots.txt y llms.txt listos`)
