// Portada de Citora, versión oscura (prueba): negro cálido con naranja, el nombre enorme detrás del móvil,
// sombras naranjas y bordes que brillan, objetos 3D que flotan (three.js, ver landing/Scene3D.tsx) y
// textos de venta. Sin flechas en los botones ni puntos entre palabras.
import { lazy, Suspense, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { track } from '../lib/analytics'
import { setBrandColor } from '../lib/brand'
import { money } from '../lib/format'
import { approx, visitorCurrency } from '../lib/fx'
import { DEFAULT_PRICE, DEFAULT_TEAM_PRICE, PLANS, trialDaysOf } from '../lib/plans'
import { supabase } from '../lib/supabase'
import { rememberCuba } from '../lib/country'
import { IS_INT, MARKET, marketBase } from '../lib/market'
import { TESTIMONIALS } from './landing/proof'
import { SUPPORT_EMAIL, SUPPORT_WHATSAPP } from '../lib/legal'
import { waLink } from '../lib/whatsapp'
import { isAndroid, isStandalone } from '../lib/pwa'
import type { Prices } from '../lib/types'
import { Phone, ScreenAgenda } from './landing/Demos'
import faqData from './landing/faq.json'
import topicsData from './landing/topics.json'
import './landing/landing.css'
import { LANG, setLang, t as tx } from '../lib/i18n'

const Scene3D = lazy(() => import('./landing/Scene3D'))

const NAV = [
  { id: 'como-funciona', label: tx('Cómo funciona') },
  { id: 'funciones', label: tx('Funciones') },
  { id: 'calculadora', label: tx('Calculadora') },
  { id: 'precio', label: tx('Precio') },
  { id: 'preguntas', label: tx('Preguntas') },
]

const STEPS = [
  { title: tx('Crea tu app en 5 minutos'), text: tx('Eliges tu tipo de negocio y te la damos lista, con servicios, precios y horarios de ejemplo. Tú pones tu nombre, tu logo y tus colores.') },
  { title: tx('Compártela donde ya están tus clientes'), text: tx('Tu enlace va en tu estado de WhatsApp, en tu Instagram o en un mensaje. Reservan en segundos, sin descargar nada ni crear cuentas.') },
  { title: tx('Recibe citas mientras trabajas'), text: tx('Las reservas entran solas, tu móvil te avisa de cada una y el recordatorio para el cliente ya está escrito: solo lo envías.') },
]

const FEATURES = [
  [tx('Abierta las 24 horas'), tx('Tus clientes reservan de noche, en fin de semana o mientras atiendes. Tu agenda nunca cierra.')],
  [tx('Menos citas perdidas'), IS_INT ? tx('El día antes mandas el recordatorio por WhatsApp con un toque. Con Pro, además, sale solo por correo.') : tx('El día antes mandas el recordatorio por WhatsApp con un toque, ya escrito. Menos huecos vacíos.')],
  [tx('Aviso de cada reserva'), tx('Tu móvil suena con cada cita nueva. La confirmas con un toque y sigues trabajando.')],
  [tx('Tu web, tu marca'), tx('Tu logo, tus colores y tu propio enlace. Tus clientes reservan contigo, no en la web de otro.')],
  [tx('Opiniones que venden'), tx('Las reseñas y las fotos de tus trabajos convencen a los clientes nuevos antes de llegar.')],
  [tx('Clientes que vuelven'), tx('Cupones, bonos y lista de espera para llenar los huecos y que repitan más a menudo.')],
  [tx('Tus números claros'), tx('Ingresos, gastos y tus servicios estrella siempre al día. Sin libretas ni hojas de cálculo.')],
  [tx('Tu equipo, en orden'), tx('Cada profesional con su agenda, sus servicios y su enlace. El cliente elige con quién.')],
]

// Las preguntas viven en landing/faq.json: de ahí salen también el HTML para buscadores y el JSON-LD (scripts/seo.mjs)
const FAQ: [string, string][] = faqData.order.map((k) => {
  const own: Record<string, string[]> = IS_INT ? faqData.int : faqData.cu
  const common: Record<string, string[]> = faqData.common
  const [q, a] = own[k] ?? common[k]
  return [tx(q), tx(a)]
})

/** Chat de soporte de Citora por WhatsApp, con el saludo ya escrito */
const supportWa = () => waLink(SUPPORT_WHATSAPP, tx('Hola, tengo una pregunta sobre Citora'))

/** Moneda de la mensualidad en esta versión: CUP (Cuba) o USD (internacional) */
const PAY = IS_INT ? 'USD' : 'CUP'
/** La mensualidad escrita sin dudas: «12,99 USD» (con «$12,99» un mexicano o un colombiano pensaría en pesos) */
const pay = (n: number) => money(n, PAY, false)

export default function Landing() {
  const [prices, setPrices] = useState<Prices>({ basico: DEFAULT_PRICE, plus: DEFAULT_PRICE, ultra: DEFAULT_TEAM_PRICE, trial_days: 5 })

  useEffect(() => {
    setBrandColor(null)
    document.title = tx('Citora · La app de reservas de tu negocio')
    track('visita', { page: 'portada' })
    supabase.rpc('get_public_prices').then(({ data }) => data && setPrices(data as Prices))
  }, [])

  const trial = trialDaysOf(prices) ?? 5
  const price = IS_INT ? prices.int_basico ?? 12.99 : prices.basico
  const basicPrice = prices.int_inicio ?? 7.99
  const teamPrice = IS_INT ? prices.int_ultra ?? 22.99 : prices.ultra || DEFAULT_TEAM_PRICE

  useScrollFade()

  return (
    <div className="lpx relative min-h-dvh">
      <Suspense fallback={null}><Scene3D variant="page" /></Suspense>
      <a href="#contenido" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-[60] focus:rounded-xl focus:bg-[#ff6b1a] focus:px-4 focus:py-3 focus:font-bold focus:text-[#140a04]">{tx('Saltar al contenido')}</a>
      <GlassBar trial={trial} />
      <main id="contenido" tabIndex={-1} className="relative z-10 outline-none">
        <Hero trial={trial} from={IS_INT ? basicPrice : price} />
        <Statement />
        <HowItWorks />
        <Features />
        <Changes />
        <Testimonials />
        <Calculator price={price} trial={trial} />
        <Pricing price={price} basicPrice={basicPrice} teamPrice={teamPrice} trial={trial} fx={prices.fx} />
        <Faq />
        <FinalCta trial={trial} />
      </main>
      <Footer />
    </div>
  )
}

/* ================================================================== */

/** Los textos con data-fade aparecen al entrar en pantalla y se desvanecen al salir. Sin JavaScript o con
 *  "reducir movimiento" se ven siempre: la clase lpx-fx (que los esconde) solo se pone aquí */
function useScrollFade() {
  useEffect(() => {
    const root = document.querySelector('.lpx')
    if (!root || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    root.classList.add('lpx-fx')
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.target.classList.toggle('is-in', e.isIntersecting)),
      { rootMargin: '-6% 0px -6% 0px', threshold: 0.12 },
    )
    root.querySelectorAll('[data-fade]').forEach((n) => io.observe(n))
    return () => {
      io.disconnect()
      root.classList.remove('lpx-fx')
    }
  }, [])
}

/** Retraso del fundido, para que los elementos de una fila entren uno detrás de otro */
const delay = (i: number) => ({ ['--d' as string]: `${i * 90}ms` })

function Logo({ className = '' }: { className?: string }) {
  return <span className={`lp-h ${className}`}>Citora<span className="text-[#ff6b1a]">.</span></span>
}

function Title({ id, children, center }: { id?: string; children: string; center?: boolean }) {
  return <h2 id={id} data-fade className={`lp-h max-w-3xl text-4xl text-[#f7f2ec] sm:text-[3.3rem] ${center ? 'mx-auto text-center' : ''}`}>{children}</h2>
}

function Sub({ children, center }: { children: string; center?: boolean }) {
  return <p data-fade style={delay(1)} className={`mt-6 max-w-2xl text-lg leading-relaxed text-[#a8a29e] ${center ? 'mx-auto text-center' : ''}`}>{children}</p>
}

/** Menú: barra de vidrio que flota arriba. En pantallas grandes, las secciones a la vista y la que estás
 *  leyendo marcada en naranja; en el móvil, un botón abre la lista. Al bajar, el vidrio se oscurece un poco */
function GlassBar({ trial }: { trial: number }) {
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState('')
  const links = NAV.filter((n) => n.id !== 'calculadora')

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActive(e.target.id)),
      { rootMargin: '-45% 0px -50% 0px' },
    )
    NAV.forEach((n) => {
      const el = document.getElementById(n.id)
      if (el) io.observe(el)
    })
    return () => {
      window.removeEventListener('scroll', onScroll)
      io.disconnect()
    }
  }, [])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <header className="fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:px-5 sm:pt-4">
      <nav aria-label={tx('Principal')} className="lpx-nav mx-auto max-w-6xl rounded-[14px]" data-scrolled={scrolled || open ? '' : undefined} data-menu={open ? '' : undefined}>
        <div className="flex h-14 items-center justify-between gap-2 pl-4 pr-1.5 sm:h-[60px] sm:gap-3 sm:pl-5 sm:pr-2">
          <Link to="/" className="flex min-h-11 shrink-0 items-center text-lg text-[#f7f2ec] sm:text-xl" aria-label="Citora"><Logo /></Link>
          <ul className="hidden items-center gap-1 lg:flex">
            {links.map((n) => (
              <li key={n.id}>
                <a href={`#${n.id}`} className="lpx-navlink" aria-current={active === n.id ? 'location' : undefined}>{n.label}</a>
              </li>
            ))}
          </ul>
          <div className="flex items-center gap-0.5 sm:gap-1.5">
            {IS_INT && (
              <button type="button" onClick={() => setLang(LANG === 'es' ? 'en' : 'es')} lang={LANG === 'es' ? 'en' : 'es'}
                aria-label={LANG === 'es' ? 'Switch to English' : 'Cambiar a español'}
                className="flex min-h-10 min-w-9 items-center justify-center gap-1 rounded-[10px] px-1 text-xs sm:px-2 font-bold tracking-wide text-[#d6d3d1] transition-colors hover:bg-white/5 hover:text-white">
                <svg aria-hidden viewBox="0 0 24 24" className="hidden h-4 w-4 sm:block" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 010 18M12 3a14 14 0 000 18" /></svg>
                {LANG === 'es' ? 'EN' : 'ES'}
              </button>
            )}
            <Link to="/entrar" className="flex min-h-10 items-center whitespace-nowrap px-2 text-sm font-medium max-[374px]:px-1.5 text-[#d6d3d1] transition-colors hover:text-white sm:px-3">{tx('Entrar')}</Link>
            <Link to="/crear" className="lpx-btn flex min-h-10 items-center whitespace-nowrap rounded-[10px] px-3 text-[13px] font-semibold max-[374px]:px-2.5 sm:px-4 sm:text-sm">
              <span className="sm:hidden max-[359px]:hidden">{tx('Pruébala gratis')}</span>
              <span className="hidden max-[359px]:inline">{tx('Gratis')}</span>
              <span className="hidden sm:inline">{tx('Empieza tus {trial} días gratis', { trial })}</span>
            </Link>
            <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="menu-movil" aria-label={open ? tx('Cerrar menú') : tx('Abrir menú')} className="lpx-burger ml-1 max-[374px]:ml-0 flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] lg:hidden" data-open={open ? '' : undefined}>
              <span aria-hidden />
            </button>
          </div>
        </div>
        <div id="menu-movil" className="lpx-acc lg:hidden" data-open={open ? '' : undefined}>
          <div>
            <ul className="border-t border-white/10 px-3 pb-3 pt-2">
              {NAV.map((n) => (
                <li key={n.id}><a href={`#${n.id}`} onClick={() => setOpen(false)} className="flex min-h-12 items-center rounded-[10px] px-3 text-[17px] font-medium text-[#f7f2ec] hover:bg-white/5">{n.label}</a></li>
              ))}
            </ul>
          </div>
        </div>
      </nav>
    </header>
  )
}

function Corner({ value, label, className = '' }: { value: string; label: string; className?: string }) {
  return (
    <p className={`text-sm leading-snug ${className}`}>
      <span className="block font-semibold text-[#f7f2ec]">{value}</span>
      <span className="block text-[#a8a29e]">{label}</span>
    </p>
  )
}

/* ---- Portada: de noche, con el local cerrado, las reservas siguen llegando ---- */
// Tres citas para mañana que llegan volando al móvil; cada una se enciende también en el reloj 3D
const BASE_HOURS = [9, 10, 11.5, 1, 3]
const INCOMING_HOURS = [4, 5, 6]

/** Cuántas de las citas nuevas han llegado ya, y cuál está volando ahora. Sin movimiento: todas, quietas */
function useIncoming(count: number) {
  const [added, setAdded] = useState(0)
  const [flying, setFlying] = useState<number | null>(null)
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setAdded(count)
      return
    }
    let timers: number[] = []
    const at = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms))
    const run = () => {
      timers = []
      let t = 1600
      for (let i = 0; i < count; i++) {
        at(t, () => setFlying(i))
        at(t + 2250, () => setAdded(i + 1))
        at(t + 2800, () => setFlying(null))
        t += 3600
      }
      at(t + 4200, () => setAdded(0))
      at(t + 4800, run)
    }
    run()
    return () => timers.forEach(clearTimeout)
  }, [count])
  return { added, flying }
}

function Hero({ trial, from }: { trial: number; from: number }) {
  const incoming = [
    { name: 'Andrés M.', service: tx('Corte y barba'), at: '4:00', when: '23:41', side: 'l' },
    { name: 'Luis T.', service: tx('Barba'), at: '5:00', when: '23:52', side: 'r' },
    { name: 'Jorge C.', service: tx('Corte'), at: '6:00', when: '00:07', side: 'l' },
  ]
  const { added, flying } = useIncoming(incoming.length)
  const card = flying === null ? null : incoming[flying]
  return (
    <section className="lpx-hero relative overflow-hidden px-4 pb-10 pt-24 sm:pb-12" aria-labelledby="portada-titulo">
      <Suspense fallback={null}><Scene3D variant="hero" booked={[...BASE_HOURS, ...INCOMING_HOURS.slice(0, added)]} /></Suspense>

      {/* De noche: el local cerró, la agenda no */}
      <p className="absolute left-8 top-28 z-10 hidden text-sm leading-snug lg:block">
        <span className="flex items-center gap-2 font-semibold tabular-nums text-[#f7f2ec]"><span className="lpx-live" aria-hidden />23:47</span>
        <span className="block text-[#a8a29e]">{tx('Tu local, cerrado. Tu agenda, abierta.')}</span>
      </p>
      <Corner value={tx('Lista en 5 minutos')} label={tx('sin saber de tecnología')} className="absolute right-8 top-28 z-10 hidden text-right lg:block" />

      <div className="relative z-10 mx-auto flex max-w-6xl flex-col items-center text-center">
        {/* El nombre, enorme y detrás; el móvil delante, con la agenda de mañana llenándose */}
        <div className="relative order-2 mt-10 flex w-full justify-center sm:order-none sm:mt-0">
          <span aria-hidden className="lpx-giant pointer-events-none absolute left-1/2 top-[46%] -translate-x-1/2 -translate-y-1/2 select-none">Citora</span>
          <div className="relative -mb-[127px] origin-top scale-[0.76] sm:-mb-[176px] sm:scale-[0.685]" aria-hidden>
            <div className="lpx-device">
              <Phone>
                <ScreenAgenda added={added} day={tx('Mañana')} />
                <span className="lp-glare" />
              </Phone>
            </div>
            <div className="lpx-contact" />
          </div>
          {card && (
            <div key={flying} className="lpx-fly" data-side={card.side} aria-hidden>
              <div className="lpx-notif rounded-2xl px-3.5 py-3 text-left">
                <div className="flex items-center justify-between gap-3 text-[11px]">
                  <span className="flex items-center gap-1.5 font-semibold text-[#ff8a3d]"><span className="lpx-live" />{tx('Nueva reserva')}</span>
                  <span className="tabular-nums text-[#a8a29e]">{card.when}</span>
                </div>
                <p className="mt-1.5 text-sm font-semibold text-[#f7f2ec]">{card.name}</p>
                <p className="text-xs text-[#a8a29e]">{card.service} · {tx('mañana a las {h}', { h: card.at })}</p>
              </div>
            </div>
          )}
        </div>

        {/* En el móvil, la frase y el botón van arriba, en la primera pantalla; el móvil de la agenda, debajo */}
        <div className="order-1 flex flex-col items-center sm:order-none">
        <h1 id="portada-titulo" className="lp-h mt-2 max-w-4xl sm:mt-8 text-[2.5rem] leading-[1.04] text-[#f7f2ec] sm:text-6xl">
          {tx('Llena tu agenda sin contestar un solo mensaje')}
        </h1>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-[#a8a29e] sm:text-xl">
          {tx('Tu propia app de reservas, lista en 5 minutos. Tus clientes reservan solos a cualquier hora y tú les recuerdas la cita con un toque para que no falten.')}
        </p>
        <div className="mt-8 flex flex-col items-center gap-4 sm:flex-row sm:gap-6">
          <Link to="/crear" className="lpx-btn inline-flex min-h-[52px] items-center justify-center rounded-[10px] px-7 text-base font-semibold">{tx('Empieza tus {trial} días gratis', { trial })}</Link>
          <a href="#como-funciona" className="lpx-link inline-flex min-h-11 items-center font-semibold">{tx('Ver cómo funciona')}</a>
        </div>
        <p className="mt-4 text-sm text-[#a8a29e]">{tx('Sin tarjeta. Cancela cuando quieras.')}</p>
        {showApk() && (
          <a href={APK_URL} download="Citora.apk" className="lpx-link mt-5 inline-flex min-h-11 items-center text-sm font-semibold">{tx('Descargar la app para Android')}</a>
        )}
        </div>
      </div>

      <div className="relative z-10 mx-auto mt-12 flex max-w-6xl justify-between gap-6 text-left lg:absolute lg:inset-x-8 lg:bottom-10 lg:mt-0 lg:max-w-none">
        <Corner value={tx('{trial} días gratis', { trial })} label={tx('Sin tarjeta')} />
        <Corner value={`${tx('Desde')} ${pay(from)}`} label={tx('al mes')} className="text-right" />
      </div>
    </section>
  )
}

/* ---- El problema, en una frase ---- */
function Statement() {
  return (
    <section className="px-4 py-28 sm:py-40" aria-label={tx('Lo que hace Citora por ti')}>
      <div className="lpx-frost rounded-[24px] px-6 py-12 sm:px-12 sm:py-16 mx-auto max-w-5xl">
        <p data-fade className="lp-h text-4xl leading-[1.08] text-[#f7f2ec] sm:text-6xl">
          {tx('Tú cierras a las 8. Tu agenda no.').replace('las 8', 'las\u00a08')}{' '}
          <span className="mt-3 block text-[#ff7a2a]">{tx('Mientras descansas, tus clientes eligen hora y reservan solos.')}</span>
        </p>
        <p data-fade style={delay(1)} className="mt-10 max-w-2xl text-lg leading-relaxed text-[#a8a29e]">{tx('Cada mensaje que no contestas a tiempo es una cita que se lleva otro. Con Citora ven tus horas libres, eligen servicio y reservan desde un enlace, en segundos. Mañana abres con la agenda llena.')}</p>
        <p data-fade style={delay(2)} className="mt-4 max-w-2xl text-lg leading-relaxed text-[#a8a29e]">{tx('Para barberías, peluquerías, uñas, cejas y pestañas, spa y masajes, maquillaje, tatuajes y consultas.')}</p>
      </div>
    </section>
  )
}

function HowItWorks() {
  return (
    <section id="como-funciona" className="scroll-mt-24 px-4 py-28 sm:py-36" aria-labelledby="como-titulo">
      <div className="lpx-frost rounded-[24px] px-6 py-12 sm:px-12 sm:py-16 mx-auto max-w-6xl">
        <Title id="como-titulo">{tx('Lista hoy. Llena esta semana.')}</Title>
        <Sub>{tx('Sin instalar nada, sin saber de tecnología y sin cambiar tu forma de trabajar.')}</Sub>
        <ol className="mt-16 grid gap-12 md:grid-cols-3 md:gap-10">
          {STEPS.map((s, i) => (
            <li key={s.title} data-fade style={delay(i)} className="lpx-rule pt-8">
              <h3 className="text-xl font-semibold tracking-tight text-[#f7f2ec]">{s.title}</h3>
              <p className="mt-3 leading-relaxed text-[#a8a29e]">{s.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

function Features() {
  return (
    <section id="funciones" className="scroll-mt-24 px-4 py-28 sm:py-36" aria-labelledby="funciones-titulo">
      <div className="lpx-frost rounded-[24px] px-6 py-12 sm:px-12 sm:py-16 mx-auto max-w-6xl">
        <Title id="funciones-titulo">{tx('Todo lo que necesitas para vender más citas')}</Title>
        <Sub>{tx('Tu agenda, tus clientes, tus cobros y tu web, en una sola app que cabe en tu bolsillo.')}</Sub>
        <dl className="mt-16 grid gap-x-10 gap-y-14 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map(([title, text], i) => (
            <div key={title} data-fade style={delay(i % 4)} className="lpx-rule pt-7">
              <dt className="font-semibold text-[#f7f2ec]">{title}</dt>
              <dd className="mt-2 leading-relaxed text-[#a8a29e]">{text}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}

/* ---- Antes y ahora: lo dice Citora de sí misma. Las opiniones de dueños van aparte (landing/proof.ts) ---- */
function Changes() {
  const rows = [
    [tx('Contestas «¿a qué hora tienes?» todo el día.'), tx('Tus clientes ven tus horas libres y reservan solos.')],
    [tx('Hay quien se olvida de su cita.'), tx('El día antes les llega un recordatorio por Telegram, si lo activan.')],
    [tx('Alguien cancela y el hueco se queda vacío.'), tx('La lista de espera avisa por Telegram a quien lo pidió para ese día.')],
    [tx('Llevas las cuentas en una libreta.'), tx('Ves lo que cobras y lo que gastas cada mes.')],
  ]
  return (
    <section className="px-4 py-28 sm:py-36" aria-labelledby="cambia-titulo">
      <div className="lpx-frost rounded-[24px] px-6 py-12 sm:px-12 sm:py-16 mx-auto max-w-6xl">
        <Title id="cambia-titulo">{tx('Lo que cambia con Citora')}</Title>
        <ul className="mt-14 border-b border-white/10">
          {rows.map(([before, now], i) => (
            <li key={before} data-fade style={delay(i % 3)} className="grid gap-3 border-t border-white/10 py-7 md:grid-cols-[0.8fr_1.2fr] md:gap-12 md:py-9">
              <p className="leading-relaxed text-[#a8a29e]"><span className="mb-1 block text-sm font-semibold">{tx('Antes')}</span>{before}</p>
              <p className="text-xl font-semibold leading-snug tracking-tight text-[#f7f2ec] sm:text-2xl"><span className="mb-1 block text-sm tracking-normal text-[#ff7a2a]">{tx('Con Citora')}</span>{now}</p>
            </li>
          ))}
        </ul>
        {IS_INT && <p className="mt-6 text-sm text-[#a8a29e]">{tx('La lista de espera y las cuentas vienen con Pro y Equipo.')}</p>}
      </div>
    </section>
  )
}

/* ---- Lo que dicen los dueños (landing/proof.ts): solo frases reales y con permiso. Sin ninguna, no sale ---- */
function Testimonials() {
  const [first, ...rest] = TESTIMONIALS.filter((q) => !q.market || q.market === MARKET)
  if (!first) return null
  return (
    <section className="px-4 py-28 sm:py-36" aria-labelledby="opiniones-titulo">
      <div className="lpx-frost rounded-[24px] px-6 py-12 sm:px-12 sm:py-16 mx-auto max-w-6xl">
        <Title id="opiniones-titulo">{tx('Lo dicen quienes ya la usan')}</Title>
        <figure data-fade className="mt-14 max-w-4xl">
          <blockquote className="text-2xl font-semibold leading-snug tracking-tight text-[#f7f2ec] sm:text-3xl">«{first.quote}»</blockquote>
          <figcaption className="mt-5 font-semibold text-[#ff7a2a]">{first.who}</figcaption>
        </figure>
        {rest.length > 0 && (
          <div className="mt-14 grid gap-10 border-t border-white/10 pt-10 sm:grid-cols-2">
            {rest.map((q, i) => (
              <figure key={q.quote} data-fade style={delay(i % 3)}>
                <blockquote className="text-xl leading-snug text-[#f7f2ec]">«{q.quote}»</blockquote>
                <figcaption className="mt-3 text-sm font-semibold text-[#ff7a2a]">{q.who}</figcaption>
              </figure>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}

function Calculator({ price, trial }: { price: number; trial: number }) {
  const [lost, setLost] = useState(4)
  const [avg, setAvg] = useState(IS_INT ? 30 : 1200)
  const monthly = Math.round(lost * avg * 4.3)
  const paysWith = Math.max(1, Math.ceil(price / Math.max(1, avg)))

  return (
    <section id="calculadora" className="scroll-mt-24 px-4 py-28 sm:py-36" aria-labelledby="calc-titulo">
      <div className="lpx-frost rounded-[24px] px-6 py-12 sm:px-12 sm:py-16 mx-auto max-w-6xl">
        <Title id="calc-titulo">{tx('¿Cuánto te cuestan los mensajes que no contestas?')}</Title>
        <Sub>{tx('Clientes que escribieron y no contestaste a tiempo, que no encontraron hueco o que reservaron en otro sitio.')}</Sub>
        <div className="lpx-rule mt-16 grid items-end gap-14 pt-12 lg:grid-cols-2">
          <div data-fade className="space-y-12">
            <label className="block">
              <span className="flex items-baseline justify-between gap-3 font-semibold text-[#f7f2ec]">
                {tx('Clientes que pierdes por semana')} <b className="lp-num text-2xl">{lost}</b>
              </span>
              <input type="range" min={1} max={20} value={lost} onChange={(e) => setLost(Number(e.target.value))} className="mt-5 w-full" />
            </label>
            <label className="block">
              <span className="flex items-baseline justify-between gap-3 font-semibold text-[#f7f2ec]">
                {tx('Precio medio de tu servicio')} <b className="lp-num text-2xl">{money(avg, PAY)}</b>
              </span>
              <input type="range" min={IS_INT ? 5 : 200} max={IS_INT ? 200 : 6000} step={IS_INT ? 5 : 100} value={avg} onChange={(e) => setAvg(Number(e.target.value))} className="mt-5 w-full" />
            </label>
          </div>
          <div data-fade style={delay(1)}>
            <p className="text-[#a8a29e]">{tx('Pierdes cada mes, más o menos')}</p>
            <p className="lp-h lp-num lpx-num-glow mt-2 text-6xl text-[#ff7a2a] sm:text-8xl" aria-live="polite">{money(monthly, PAY)}</p>
            <p className="mt-6 max-w-md text-lg leading-relaxed text-[#a8a29e]">
              {tx('Citora cuesta')} <b className="text-[#f7f2ec]">{pay(price)} {tx('al mes')}</b>{tx(': se paga sola con')}{' '}
              <b className="text-[#f7f2ec]">{paysWith === 1 ? tx('una sola cita') : tx('{paysWith} citas', { paysWith })}</b> {tx('que antes se te escapaban.')}
            </p>
            <Link to="/crear" className="lpx-btn mt-9 inline-flex min-h-[52px] items-center justify-center rounded-[10px] px-7 font-semibold">{tx('Deja de perder clientes')}</Link>
            <p className="mt-3 text-sm text-[#a8a29e]">{tx('{trial} días gratis, sin tarjeta', { trial })}</p>
          </div>
        </div>
      </div>
    </section>
  )
}

function Pricing({ price, teamPrice, basicPrice, trial, fx }: { price: number; teamPrice: number; basicPrice: number; trial: number; fx?: Record<string, number> }) {
  const [localCur] = useState(() => (IS_INT ? visitorCurrency() : null))
  const local = (n: number) => (IS_INT ? approx(n, localCur, fx) : null)
  const team = [tx('Tu equipo: cada persona con sus servicios y su horario'), tx('Tus clientes eligen con quién reservar'), tx('Cada persona con su enlace: su agenda y sus números'), tx('Repartes los servicios del salón entre tu equipo'), tx('Tú lo ves todo desde tu panel')]
  const plans = IS_INT ? [
    { key: 'inicio', name: PLANS.inicio.name, who: tx('Para empezar'), price: basicPrice, highlight: false,
      items: [tx('Reservas online las 24 horas'), tx('Tu agenda con aviso de cada cita'), tx('Mensajes de WhatsApp a tus clientes'), tx('Ficha de clientes'), tx('Servicios extra'), tx('Tu web con tu logo, colores y enlace')] },
    { key: 'basico', name: PLANS.basico.name, who: tx('Si atiendes tú solo'), price, highlight: true,
      items: [tx('Todo lo de Básico'), tx('Recordatorios por WhatsApp y por correo'), tx('Opiniones y galería de trabajos'), tx('Cobros, gastos y estadísticas'), tx('Cupones, bonos y lista de espera'), tx('Depósito con tarjeta o PayPal al reservar'), tx('Tu web sin la marca de Citora')] },
    { key: 'ultra', name: PLANS.ultra.name, who: tx('Para salones con varias personas'), price: teamPrice, highlight: false,
      items: [tx('Todo lo de Pro'), ...team] },
  ] : [
    { key: 'basico', name: PLANS.basico.name, who: tx('Si atiendes tú solo'), price, highlight: false,
      items: [tx('Reservas online las 24 horas'), tx('Tu agenda con aviso de cada cita'), tx('Recordatorios por WhatsApp'), tx('Ficha de clientes y opiniones'), tx('Cobros, gastos y estadísticas'), tx('Tu web con tu logo, colores y enlace')] },
    { key: 'ultra', name: PLANS.ultra.name, who: tx('Para salones con varias personas'), price: teamPrice, highlight: true,
      items: [tx('Todo lo de Solo'), ...team] },
  ]
  const both = IS_INT
    ? [tx('Servicios extra'), tx('App instalable en el móvil'), tx('Avisos de cada reserva'), tx('Pago seguro con PayPal o tarjeta'), tx('Cambias de plan cuando quieras')]
    : [tx('Cupones y bonos'), tx('Galería de trabajos'), tx('Lista de espera'), tx('Servicios extra'), tx('Copia de tus datos en Excel'), tx('App instalable en el móvil')]

  return (
    <section id="precio" className="scroll-mt-24 px-4 py-28 sm:py-36" aria-labelledby="precio-titulo">
      <div className="lpx-frost rounded-[24px] px-6 py-12 sm:px-12 sm:py-16 mx-auto max-w-6xl">
        <Title id="precio-titulo" center>{tx('Un precio claro, sin sorpresas')}</Title>
        <Sub center>{tx('Pruébalo todo {trial} días gratis, equipo incluido. Sin tarjeta y sin permanencia.', { trial })}</Sub>
        {/* Por si no se detectó (con VPN, por ejemplo): ver lib/country.ts */}
        {IS_INT && LANG === 'es' && (
          <p className="mt-4 text-center text-[#a8a29e]">
            ¿Tu negocio está en Cuba?{' '}
            <a href={`${marketBase('cu')}#precio`} onClick={() => rememberCuba(180)} className="lpx-link inline-flex min-h-11 items-center font-semibold">Ver precios en CUP</a>
          </p>
        )}
        <div className={`mx-auto mt-16 grid items-stretch gap-14 lg:gap-10 ${IS_INT ? 'lg:grid-cols-3' : 'max-w-4xl md:grid-cols-2'}`}>
          {plans.map((p, i) => (
            <div key={p.key} data-fade style={delay(i)} className={`lpx-rule flex flex-col pt-8 ${p.highlight ? 'lpx-rule-strong' : ''}`}>
              <h3 className="text-2xl font-semibold tracking-tight text-[#f7f2ec]">{p.name}</h3>
              <p className="mt-1 text-[#a8a29e]">{p.who}</p>
              <p className={`lp-h lp-num mt-8 text-5xl ${p.highlight ? 'text-[#ff7a2a]' : 'text-[#f7f2ec]'}`}>{pay(p.price)}</p>
              <p className="mt-2 text-sm text-[#a8a29e]">
                {tx('al mes, unos')} {pay(IS_INT ? Math.round((p.price / 30) * 100) / 100 : Math.round(p.price / 30))} {tx('al día')}
              </p>
              {local(p.price) && <p className="mt-1 text-sm text-[#a8a29e]">{tx('unos {v} al mes', { v: local(p.price) })}</p>}
              <ul className="mt-8 flex-1 space-y-3 text-[15px] text-[#d6d3d1]">
                {p.items.map((name) => <li key={name}>{name}</li>)}
              </ul>
              <Link to="/crear" className={`mt-10 inline-flex min-h-12 items-center justify-center rounded-[10px] px-6 font-semibold ${p.highlight ? 'lpx-btn' : 'lpx-btn-ghost'}`}>
                {tx('Empieza tus {trial} días gratis', { trial })}
              </Link>
            </div>
          ))}
        </div>
        <div data-fade className="mx-auto mt-16 max-w-3xl space-y-3 text-center text-[#a8a29e]">
          <p>{IS_INT ? tx('Y en todos los planes') : tx('Y en los dos planes también')}: {both.join(', ')}.</p>
          <p>{tx('Al acabar la prueba eliges el plan que te va mejor.')} {IS_INT ? tx('Pagas con PayPal o con tarjeta') : tx('Pagas por Transfermóvil o EnZona')}.</p>
          {local(price) && (
            <p className="text-xs">
              {tx('Los precios en {cur} son aproximados, con el cambio del día de', { cur: localCur })}{' '}
              <a href="https://www.exchangerate-api.com" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">ExchangeRate-API</a>.{' '}
              {tx('Se cobra en USD: PayPal te enseña el cambio exacto antes de pagar.')}
            </p>
          )}
        </div>
      </div>
    </section>
  )
}

function Faq() {
  const [open, setOpen] = useState<number | null>(0)
  return (
    <section id="preguntas" className="scroll-mt-24 px-4 py-28 sm:py-36" aria-labelledby="preguntas-titulo">
      <div className="lpx-frost rounded-[24px] px-6 py-12 sm:px-12 sm:py-16 mx-auto grid max-w-6xl gap-14 lg:grid-cols-[0.8fr_1.2fr]">
        <div>
          <Title id="preguntas-titulo">{tx('Lo que todos preguntan antes de empezar')}</Title>
          <p data-fade style={delay(1)} className="mt-6 text-[#a8a29e]">
            {tx('¿Otra duda?')}{' '}
            <a href={supportWa()} target="_blank" rel="noopener noreferrer" className="lpx-link font-semibold">{tx('Escríbenos por WhatsApp')}</a>
            {IS_INT && <>{' '}<a href={`mailto:${SUPPORT_EMAIL}`} className="lpx-link font-semibold">{tx('o por correo')}</a></>}
          </p>
        </div>
        <ul className="border-b border-white/10">
          {FAQ.map(([q, a], i) => {
            const isOpen = open === i
            return (
              <li key={q} data-fade style={delay(i % 3)} className="border-t border-white/10">
                <h3>
                  <button type="button" aria-expanded={isOpen} aria-controls={`faq-${i}`} onClick={() => setOpen(isOpen ? null : i)} className="flex min-h-16 w-full items-center justify-between gap-6 py-5 text-left text-lg font-semibold text-[#f7f2ec]">
                    {q}
                    <span aria-hidden className={`text-2xl font-light leading-none transition-colors ${isOpen ? 'text-[#ff7a2a]' : 'text-[#a8a29e]'}`}>{isOpen ? '−' : '+'}</span>
                  </button>
                </h3>
                <div id={`faq-${i}`} className="lpx-acc" data-open={isOpen ? '' : undefined}>
                  <div><p className="pb-7 pr-12 leading-relaxed text-[#a8a29e]">{a}</p></div>
                </div>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}

function FinalCta({ trial }: { trial: number }) {
  return (
    <section className="relative overflow-hidden px-4 py-36 sm:py-48" aria-labelledby="cierre-titulo">
      <div className="lpx-frost rounded-[24px] px-6 py-12 sm:px-12 sm:py-16 relative z-10 mx-auto max-w-4xl text-center">
        <h2 id="cierre-titulo" data-fade className="lp-h text-4xl text-[#f7f2ec] sm:text-6xl">{tx('Ahora mismo alguien está buscando hora. Que te encuentre a ti.')}</h2>
        <p data-fade style={delay(1)} className="mx-auto mt-6 max-w-xl text-lg text-[#a8a29e]">{tx('Crea tu app hoy y recibe tu primera reserva esta misma noche.')}</p>
        <Link to="/crear" data-fade style={delay(2)} className="lpx-btn mt-10 inline-flex min-h-[52px] items-center justify-center rounded-[10px] px-7 text-base font-semibold">{tx('Empieza tus {trial} días gratis', { trial })}</Link>
        <p className="mt-4 text-sm text-[#a8a29e]">{tx('Sin tarjeta. Cancela cuando quieras.')}</p>
      </div>
    </section>
  )
}

function Footer() {
  const link = 'inline-flex min-h-11 items-center text-[#a8a29e] transition-colors hover:text-white'
  return (
    <footer className="relative z-10 border-t border-white/10 bg-[#0b0908]/80 pb-12 pt-16 text-sm backdrop-blur-sm">
      <div className="mx-auto grid max-w-6xl grid-cols-2 gap-x-6 gap-y-10 px-4 sm:grid-cols-3 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
        <div className="col-span-2 sm:col-span-3 lg:col-span-1">
          <Logo className="text-3xl text-[#f7f2ec]" />
          <p className="mt-3 max-w-xs text-[#a8a29e]">{IS_INT ? tx('La app de reservas para barberías, salones, uñas, spas y cualquier negocio que trabaje con citas.') : tx('La app de reservas para barberías, salones, uñas, spas y cualquier negocio que trabaje con citas en Cuba.')}</p>
        </div>
        <nav aria-label={tx('Producto')}>
          <p className="font-semibold text-[#f7f2ec]">{tx('Producto')}</p>
          <ul className="mt-2">{NAV.map((n) => <li key={n.id}><a href={`#${n.id}`} className={link}>{n.label}</a></li>)}</ul>
        </nav>
        <nav aria-label={tx('Tu cuenta')}>
          <p className="font-semibold text-[#f7f2ec]">{tx('Tu cuenta')}</p>
          <ul className="mt-2">
            <li><Link to="/crear" className={link}>{tx('Crear mi app')}</Link></li>
            <li><Link to="/entrar" className={link}>{tx('Entrar a mi panel')}</Link></li>
            {showApk() && <li><a href={APK_URL} download="Citora.apk" className={link}>{tx('App para Android')}</a></li>}
          </ul>
        </nav>
        <nav aria-label={tx('Legal y contacto')}>
          <p className="font-semibold text-[#f7f2ec]">{tx('Legal y contacto')}</p>
          <ul className="mt-2">
            <li><Link to="/terminos" className={link}>{tx('Términos de uso')}</Link></li>
            <li><Link to="/privacidad" className={link}>{tx('Privacidad')}</Link></li>
            {IS_INT && <li><Link to="/reembolsos" className={link}>{tx('Reembolsos')}</Link></li>}
            {IS_INT && <li><a href={`mailto:${SUPPORT_EMAIL}`} className={`${link} break-all`}>{SUPPORT_EMAIL}</a></li>}
            <li><a href={supportWa()} target="_blank" rel="noopener noreferrer" className={link}>WhatsApp {SUPPORT_WHATSAPP}</a></li>
          </ul>
        </nav>
      </div>
      {IS_INT && (
        <nav aria-label={tx('Citora según tu negocio')} className="mx-auto mt-12 max-w-6xl px-4">
          <p className="font-semibold text-[#f7f2ec]">{tx('Citora según tu negocio')}</p>
          <ul className="mt-2 flex flex-wrap gap-x-5">
            {topicsData.topics.map((t) => <li key={t.slug}><a href={`${import.meta.env.BASE_URL}app/${t.slug}`} className={link}>{t.h1}</a></li>)}
          </ul>
        </nav>
      )}
      <div className="mx-auto mt-12 flex max-w-6xl flex-col items-center justify-between gap-2 border-t border-white/10 px-4 pt-6 text-xs text-[#a8a29e] sm:flex-row">
        <p>© {new Date().getFullYear()} {tx('Citora. Todos los derechos reservados.')}</p>
        <p>{IS_INT ? tx('Hecha para negocios como el tuyo') : tx('Hecha para negocios en Cuba')}</p>
      </div>
    </footer>
  )
}

const APK_URL = `${import.meta.env.BASE_URL}descargas/citora.apk`
const showApk = () => !IS_INT && isAndroid() && !isStandalone()
