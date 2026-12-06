// Portada de Citora: la portada clásica de una app de reservas, hecha con todo el cuidado
// (ver .impeccable/surfaces/src-pages-landing-tsx.md). Blanca y limpia, el coral de Citora para lo que importa,
// y animaciones que enseñan el producto: el móvil que reserva solo, los pasos que cambian al bajar, el mosaico
// de funciones que se mueve y los avisos de reservas que entran. Sin imágenes que descargar.
import { Fragment, useEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { track } from '../lib/analytics'
import { setBrandColor } from '../lib/brand'
import { money } from '../lib/format'
import { approx, visitorCurrency } from '../lib/fx'
import { DEFAULT_PRICE, DEFAULT_TEAM_PRICE, PLANS } from '../lib/plans'
import { supabase } from '../lib/supabase'
import { IS_INT, MARKET } from '../lib/market'
import { SUPPORT_EMAIL } from '../lib/legal'
import { isAndroid, isStandalone } from '../lib/pwa'
import type { Prices } from '../lib/types'
import { AgendaClean, BarsArt, ChatChaos, HeroPhone, Ico, NightArt, Phone, ScreenAgenda, ScreenCreate, ScreenShare, StarsArt } from './landing/Demos'
import { magnet, prefersReducedMotion, spotlight, tilt, unmagnet, untilt, useCountUp, useInView, useReveal, useScrollProgress } from './landing/motion'
import { SHOWCASE, TESTIMONIALS } from './landing/proof'
import { TypeIcon } from '../components/TypeIcon'
import './landing/landing.css'
import { t as tx } from '../lib/i18n'
import { LangSwitch } from '../components/LangSwitch'
import { ThemeToggle } from '../components/ThemeToggle'

const NAV = [
  { id: 'como-funciona', label: tx('Cómo funciona') },
  { id: 'funciones', label: tx('Funciones') },
  { id: 'calculadora', label: tx('Calculadora') },
  { id: 'precio', label: tx('Precio') },
  { id: 'preguntas', label: tx('Preguntas') },
]

// Lo que hace el dueño mientras Citora le llena la agenda (va cambiando bajo el titular)
const WHILE = [tx('mientras atiendes'), tx('mientras duermes'), tx('mientras cortas el pelo'), tx('mientras haces uñas'), tx('mientras descansas')]

const KINDS: [string, string][] = [
  ['barberia', tx('Barberías')], ['unas', tx('Uñas')], ['peluqueria', tx('Peluquerías')], ['cejas', tx('Cejas y pestañas')],
  ['spa', tx('Spa y masajes')], ['maquillaje', tx('Maquillaje')], ['tatuajes', tx('Tatuajes')], ['consulta', tx('Consultas')],
]

const STEPS = [
  { title: tx('Crea tu app en 5 minutos'), text: tx('Eliges tu tipo de negocio y te damos los servicios, precios y horarios ya puestos. Solo ajustas lo tuyo: nombre, colores y logo. Sin saber nada de tecnología.'), screen: ScreenCreate },
  { title: tx('Comparte tu enlace'), text: tx('Ponlo en tu estado de WhatsApp, en tu Instagram o mándalo por mensaje. Tus clientes reservan desde ahí, sin instalar nada y sin crearse una cuenta.'), screen: ScreenShare },
  { title: tx('Las reservas llegan solas'), text: tx('Te avisa el móvil con cada cita nueva. Ves tu día de un vistazo, confirmas con un toque y Citora le recuerda la cita al cliente para que no falte.'), screen: () => <ScreenAgenda /> },
]

const FAQ = [
  [tx('¿Necesito saber de tecnología?'), tx('No. Al crear tu app te damos servicios, precios y horarios de ejemplo para tu tipo de negocio, y en el panel tienes un recorrido guiado y ayudas en cada pantalla.')],
  [tx('¿Mis clientes tienen que instalar algo?'), tx('No. Reservan desde un enlace, en el navegador de su teléfono, sin cuenta ni contraseña. Si quieren, la añaden a su pantalla de inicio como una app.')],
  [tx('¿Y si mis clientes prefieren escribirme por WhatsApp?'), tx('Pueden seguir haciéndolo: tu web tiene un botón directo a tu WhatsApp. La diferencia es que la mayoría ya no te escribirá para preguntar si tienes hueco: lo verán ellos mismos.')],
  IS_INT
    ? [tx('¿Qué diferencia hay entre Básico, Pro y Equipo?'), tx('Básico trae lo esencial: tu web de reservas, tu agenda, tus clientes y los mensajes de WhatsApp. Pro añade recordatorios, opiniones, galería, cobros y estadísticas, cupones, lista de espera y tu web sin la marca de Citora. Equipo trae todo lo de Pro, más las personas que trabajan contigo: cada una con sus servicios, su horario y su propio enlace. Puedes cambiar de plan cuando quieras.')]
    : [tx('¿Qué diferencia hay entre Solo y Equipo?'), tx('Los dos traen todo: reservas, recordatorios, clientes, cobros, cupones, galería y opiniones. Equipo añade a las personas que trabajan contigo: cada una con sus servicios, su horario y su propio enlace para ver su agenda, y tus clientes eligen con quién reservar.')],
  [tx('¿Qué pasa cuando acaba la prueba gratis?'), tx('Eliges el plan que te va mejor, pagas el mes y sigues igual, con todo lo que ya tenías. Si no pagas, tu web deja de aceptar reservas, y a los 5 días tu app se borra.')],
  [tx('¿Cómo pago la mensualidad?'), IS_INT ? tx('Con PayPal o con tarjeta, desde tu panel. Tu app se activa al momento.') : tx('Por transferencia (Transfermóvil o EnZona). Subes la captura del comprobante desde tu panel y se activa enseguida.')],
  [tx('¿Puedo cancelar cuando quiera?'), tx('Sí. No hay permanencia ni letra pequeña: pagas mes a mes y lo dejas cuando quieras. Si ya pagaste alguna vez, tus datos se quedan guardados por si vuelves.')],
  [tx('¿Funciona con mala conexión?'), tx('Sí. Está hecha para gastar pocos datos y funciona bien con datos móviles normales.')],
  [tx('¿Mis datos están seguros?'), tx('Sí. Cada negocio solo ve su propia información, protegida a nivel de base de datos, y nunca se comparte con otros negocios.')],
]

/** Moneda de la mensualidad en esta versión: CUP (Cuba) o USD (internacional) */
const PAY = IS_INT ? 'USD' : 'CUP'
/** La mensualidad escrita sin dudas: «12,99 USD» (con «$12,99» un mexicano o un colombiano pensaría en pesos) */
const pay = (n: number) => money(n, PAY, false)

export default function Landing() {
  const [prices, setPrices] = useState<Prices>({ basico: DEFAULT_PRICE, plus: DEFAULT_PRICE, ultra: DEFAULT_TEAM_PRICE, trial_days: 5 })
  const [stats, setStats] = useState<{ businesses: number; bookings: number } | null>(null)
  const [scrolled, setScrolled] = useState(false)
  const [showSticky, setShowSticky] = useState(false)
  const [active, setActive] = useState<string | null>(null)
  const revealRef = useReveal<HTMLDivElement>()

  useEffect(() => {
    setBrandColor(null)
    document.title = tx('Citora · La app de reservas de tu negocio')
    track('visita', { page: 'portada' })
    supabase.rpc('get_public_prices').then(({ data }) => data && setPrices(data as Prices))
    supabase.rpc('get_public_stats').then(({ data }) => data && setStats(data as { businesses: number; bookings: number }))
  }, [])

  // Cabecera: transparente sobre la portada; botón fijo abajo en el móvil al pasarla
  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY
      setScrolled(y > 24)
      const nearEnd = y + window.innerHeight > document.documentElement.scrollHeight - 700
      setShowSticky(y > window.innerHeight * 0.85 && !nearEnd)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // La sección que se está viendo se marca en la cabecera
  useEffect(() => {
    if (!('IntersectionObserver' in window)) return
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(e.target.id)
      },
      { rootMargin: '-45% 0px -50% 0px' },
    )
    NAV.forEach((n) => {
      const el = document.getElementById(n.id)
      if (el) io.observe(el)
    })
    return () => io.disconnect()
  }, [])

  const trial = prices.trial_days ?? 5
  const price = IS_INT ? prices.int_basico ?? 12.99 : prices.basico
  // Las cifras solo se enseñan cuando dicen algo (y siempre las reales)
  const showStats = !!stats && stats.businesses >= 10 && stats.bookings >= 100

  return (
    <div ref={revealRef} className="lp min-h-dvh">
      <Header scrolled={scrolled} active={active} />
      <main>
        <Hero trial={trial} />
        <Kinds />
        <Proof stats={showStats ? stats : null} />
        <BeforeAfter />
        <HowItWorks />
        <Features />
        <LitLine />
        <Calculator price={price} trial={trial} />
        <Pricing price={price} basicPrice={prices.int_inicio ?? 7.99} teamPrice={IS_INT ? prices.int_ultra ?? 22.99 : prices.ultra || DEFAULT_TEAM_PRICE} trial={trial} fx={prices.fx} />
        <Faq />
        <FinalCta trial={trial} />
      </main>
      <Footer />

      {/* Móvil: el botón de crear siempre a mano, al pasar la portada */}
      <div className="lp-sticky fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur safe-bottom md:hidden" data-show={showSticky ? '' : undefined}>
        <Link to="/crear" className="lp-cta flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl py-3 text-lg font-bold">
          {tx('Crear mi app gratis')}<Ico name="arrow" className="h-5 w-5" />
        </Link>
        <p className="mt-1.5 text-center text-xs text-slate-600">{trial} {tx('días gratis · Sin tarjeta')}</p>
      </div>
    </div>
  )
}

/* ================================================================== */

function Logo({ className = '' }: { className?: string }) {
  return <span className={`lp-h ${className}`}>Citora<span className="text-[#f0532e]">.</span></span>
}

/** Título de sección: grande, con su entradilla debajo (sin rótulos encima) */
function SectionHead({ id, title, sub, center, dark }: { id?: string; title: ReactNode; sub?: ReactNode; center?: boolean; dark?: boolean }) {
  return (
    <div data-reveal className={center ? 'mx-auto max-w-3xl text-center' : 'max-w-3xl'}>
      <h2 id={id} className={`lp-h text-4xl sm:text-[3.4rem] ${dark ? 'text-white' : ''}`}>{title}</h2>
      {sub && <p className={`mt-5 text-lg leading-relaxed ${dark ? 'text-slate-300' : 'text-slate-600'}`}>{sub}</p>}
    </div>
  )
}

function Header({ scrolled, active }: { scrolled: boolean; active: string | null }) {
  const [open, setOpen] = useState(false)
  // Barra fina de lectura: cuánto de la portada llevas visto
  const bar = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    let frame = 0
    const update = () => {
      frame = 0
      const h = document.documentElement.scrollHeight - window.innerHeight
      bar.current?.style.setProperty('--read', String(h > 0 ? Math.min(1, window.scrollY / h) : 0))
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [])
  return (
    <header className={`fixed inset-x-0 top-0 z-50 transition-[background,box-shadow] duration-300 ${scrolled || open ? 'bg-white/90 shadow-[0_1px_0_rgb(17_24_39/0.06),0_10px_30px_-20px_rgb(17_24_39/0.4)] backdrop-blur' : 'bg-transparent'}`}>
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5">
        <Link to="/" className="flex min-h-11 items-center text-2xl" aria-label="Citora"><Logo /></Link>
        <nav className="hidden items-center gap-1 lg:flex" aria-label={tx('Secciones')}>
          {NAV.map((n) => (
            <a key={n.id} href={`#${n.id}`} aria-current={active === n.id ? 'true' : undefined} className={`relative flex min-h-11 items-center rounded-full px-3.5 text-sm font-semibold transition hover:text-slate-900 ${active === n.id ? 'text-slate-900' : 'text-slate-600'}`}>
              {n.label}
              <span aria-hidden className={`absolute inset-x-3.5 bottom-1.5 h-0.5 origin-left rounded-full bg-[#f0532e] transition-transform duration-300 ${active === n.id ? 'scale-x-100' : 'scale-x-0'}`} />
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <LangSwitch className="hidden sm:flex" />
          <ThemeToggle className="hidden sm:flex" />
          <Link to="/entrar" className="flex min-h-11 items-center whitespace-nowrap rounded-full px-4 text-sm font-semibold text-slate-700 hover:bg-slate-100">{tx('Entrar')}</Link>
          <Link to="/crear" className="hidden min-h-11 items-center whitespace-nowrap rounded-full bg-slate-900 px-5 text-sm font-bold text-white transition hover:bg-slate-700 sm:flex">{tx('Crear mi app')}</Link>
          <button
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? tx('Cerrar menú') : tx('Abrir menú')}
            aria-expanded={open}
            className="flex h-11 w-11 items-center justify-center rounded-full text-slate-900 hover:bg-slate-100 lg:hidden"
          >
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>
      </div>
      <span ref={bar} aria-hidden className={`lp-read absolute inset-x-0 bottom-0 h-0.5 bg-[#f0532e] transition-opacity duration-300 ${scrolled ? 'opacity-100' : 'opacity-0'}`} />
      {open && (
        <nav className="border-t border-slate-200 px-4 pb-4 pt-2 lg:hidden" aria-label={tx('Secciones')}>
          <div className="flex flex-col">
            {NAV.map((n) => (
              <a key={n.id} href={`#${n.id}`} onClick={() => setOpen(false)} className="flex min-h-11 items-center rounded-xl px-3 font-semibold hover:bg-slate-100">{n.label}</a>
            ))}
            <div className="flex items-center gap-2 px-1 pt-2">
              <LangSwitch />
              <ThemeToggle />
              <Link to="/crear" className="flex min-h-11 flex-1 items-center justify-center rounded-full bg-slate-900 px-5 text-sm font-bold text-white">{tx('Crear mi app gratis')}</Link>
            </div>
          </div>
        </nav>
      )}
    </header>
  )
}

/* ---- 1. Portada: titular que sube palabra a palabra y el móvil reservando solo ---- */
function Hero({ trial }: { trial: number }) {
  const [w, setW] = useState(0)
  useEffect(() => {
    if (prefersReducedMotion()) return
    const id = setInterval(() => setW((i) => (i + 1) % WHILE.length), 2600)
    return () => clearInterval(id)
  }, [])
  const words = tx('Tu agenda se llena sola').split(' ')

  return (
    <section className="relative overflow-hidden" aria-labelledby="portada-titulo">
      {/* Luz cálida detrás del móvil */}
      <div aria-hidden className="pointer-events-none absolute -right-40 -top-40 h-[42rem] w-[42rem] rounded-full bg-[radial-gradient(closest-side,rgb(255_209_190/0.75),rgb(255_236_228/0.35)_55%,transparent)]" />
      <div className="relative mx-auto grid max-w-6xl items-center gap-14 px-4 pb-20 pt-28 sm:pt-32 lg:grid-cols-[1.1fr_0.9fr] lg:pb-28">
        <div>
          <h1 id="portada-titulo" className="lp-h text-[3.1rem] sm:text-7xl lg:text-[5rem]">
            {words.map((wd, i) => (
              <Fragment key={i}><span className="lp-mask"><span style={{ ['--i' as string]: i }}>{wd}</span></span>{i < words.length - 1 ? ' ' : ''}</Fragment>
            ))}
            <span className="mt-2 block min-h-[1.1em] whitespace-nowrap text-[0.62em] sm:text-[0.7em]">
              <span key={w} className="lp-word lp-accent">{WHILE[w]}</span>
            </span>
          </h1>
          <p className="lp-fade-in mt-7 max-w-xl text-lg leading-relaxed text-slate-600 sm:text-xl" style={{ ['--i' as string]: 1 }}>
            {tx('Tu negocio tiene su propia app de reservas: tus clientes eligen servicio, día y hora desde un enlace, y a ti se te enciende el móvil con cada cita.')}
          </p>
          <div className="lp-fade-in mt-9 flex flex-col gap-3 sm:flex-row" style={{ ['--i' as string]: 2 }}>
            <Link to="/crear" onPointerMove={magnet} onPointerLeave={unmagnet} className="lp-cta inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl px-8 text-[1.2rem] font-bold">
              {tx('Crear mi app gratis')}<span className="lp-nudge"><Ico name="arrow" /></span>
            </Link>
            <a href="#como-funciona" className="inline-flex min-h-14 items-center justify-center rounded-2xl bg-slate-100 px-7 font-semibold text-slate-900 transition hover:bg-slate-200">{tx('Ver cómo funciona')}</a>
          </div>
          <ul className="lp-fade-in mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium text-slate-600" style={{ ['--i' as string]: 3 }}>
            {[tx('{trial} días gratis', { trial }), tx('Sin tarjeta'), tx('Lista en 5 minutos'), IS_INT ? tx('Pagas en USD') : tx('Pagas en CUP')].map((t) => (
              <li key={t} className="flex items-center gap-1.5"><Ico name="check" className="h-4 w-4 text-[#c93c19]" />{t}</li>
            ))}
          </ul>
          {showApk() && (
            <a href={APK_URL} download="Citora.apk" className="mt-6 inline-flex items-center gap-3 rounded-2xl bg-slate-100 px-4 py-3 text-left transition hover:bg-slate-200">
              <AndroidIcon className="h-7 w-7 shrink-0 text-[#3ddc84]" />
              <span>
                <span className="block font-bold">{tx('Descargar la app para Android')}</span>
                <span className="block text-xs text-slate-600">{tx('Para entrar a tu panel con un toque · 1,3 MB')}</span>
              </span>
            </a>
          )}
        </div>
        <div className="lp-fade-in" style={{ ['--i' as string]: 2 }}>
          <HeroPhone />
          <p className="mt-6 text-center text-xs font-medium text-slate-500">{tx('Ejemplo: así reservan tus clientes')}</p>
        </div>
      </div>
    </section>
  )
}

/* ---- 2. Cinta de tipos de negocio que pasa sola ---- */
function Kinds() {
  const row = (hidden: boolean) => (
    <ul className="flex shrink-0 gap-3 pr-3" aria-hidden={hidden || undefined}>
      {KINDS.map(([k, label]) => (
        <li key={k} className="group flex items-center gap-2.5 whitespace-nowrap rounded-full bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-[0_0_0_1px_rgb(17_24_39/0.07),0_8px_20px_-14px_rgb(17_24_39/0.4)] transition hover:-translate-y-0.5">
          <span className="lp-wig inline-flex"><TypeIcon kind={k} className="h-5 w-5 text-[#c93c19]" /></span>{label}
        </li>
      ))}
    </ul>
  )
  return (
    <section className="border-y border-slate-100 bg-[#fafafa] py-8" aria-label={tx('Para qué negocios es')}>
      <p className="px-4 text-center text-sm font-semibold text-slate-600">{tx('Para cualquier negocio que trabaje con citas')}</p>
      <div className="lp-marquee-wrap lp-fade-edges mt-5 overflow-hidden">
        <div className="lp-marquee">{row(false)}{row(true)}</div>
      </div>
    </section>
  )
}

/* ---- 3. Pruebas reales: cifras de la base de datos, palabras de dueños y negocios de verdad ---- */
function Proof({ stats }: { stats: { businesses: number; bookings: number } | null }) {
  const quotes = TESTIMONIALS.filter((q) => !q.market || q.market === MARKET)
  const shops = SHOWCASE.filter((s) => !s.market || s.market === MARKET)
  if (!stats && quotes.length === 0 && shops.length === 0) return null
  const fmt = (n: number) => new Intl.NumberFormat(IS_INT ? undefined : 'es-ES').format(n)
  return (
    <section className="px-4 py-20 sm:py-28" aria-labelledby="pruebas-titulo">
      <div className="mx-auto max-w-6xl">
        <SectionHead id="pruebas-titulo" title={tx('Ya pasa en muchos negocios')} />
        {stats && (
          <p data-reveal className="mt-6 max-w-3xl text-xl leading-relaxed text-slate-600 sm:text-2xl">
            {tx('Ya se han reservado')} <b className="lp-h lp-num text-[1.3em] text-slate-900">{fmt(stats.bookings)}</b> {tx('citas solas por internet, en')} <b className="lp-h lp-num text-[1.3em] text-slate-900">{fmt(stats.businesses)}</b> {tx('negocios abiertos ahora mismo.')}
          </p>
        )}
        {quotes.length > 0 && (
          <ul className="mt-12 grid gap-6 md:grid-cols-2">
            {quotes.map((q, i) => (
              <li key={q.name + q.business} data-reveal style={{ ['--i' as string]: i }} className="rounded-3xl bg-[#fafafa] p-7">
                <p className="text-xl font-semibold leading-snug">«{q.quote}»</p>
                <p className="mt-4 text-sm text-slate-600"><b className="text-slate-900">{q.name}</b> · {q.business}</p>
              </li>
            ))}
          </ul>
        )}
        {shops.length > 0 && (
          <div className="mt-12">
            <p className="font-semibold text-slate-600">{tx('Algunos negocios que reservan con Citora:')}</p>
            <ul className="mt-4 flex flex-wrap gap-3">
              {shops.map((s) => (
                <li key={s.slug}>
                  <a href={`${MARKET === 'cu' ? '/cu/' : '/'}${s.slug}`} className="flex min-h-11 items-center gap-3 rounded-full bg-white py-2 pl-2 pr-4 text-sm font-semibold shadow-[0_0_0_1px_rgb(17_24_39/0.08)] transition hover:-translate-y-0.5">
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#fff1ec] text-[#c93c19]"><TypeIcon kind={s.kind} className="h-5 w-5" /></span>
                    {s.name}<span className="font-normal text-slate-600">· {s.place}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  )
}

/* ---- 4. Antes y con Citora: un interruptor que cambia el día entero ---- */
function BeforeAfter() {
  const [on, setOn] = useState(0)
  const { ref, inView } = useInView<HTMLDivElement>('-25% 0px')
  const [touched, setTouched] = useState(false)
  // La primera vez que se ve, pasa sola a «Con Citora» para enseñar el cambio
  useEffect(() => {
    if (!inView || touched || prefersReducedMotion()) return
    const t = setTimeout(() => setOn(1), 1600)
    return () => clearTimeout(t)
  }, [inView, touched])
  const pick = (v: number) => {
    setTouched(true)
    setOn(v)
  }
  const tabs = [tx('Sin Citora'), tx('Con Citora')]
  return (
    <section className="bg-[#fafafa] px-4 py-20 sm:py-28" aria-labelledby="antes-titulo">
      <div ref={ref} className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-2">
        <div>
          <SectionHead id="antes-titulo" title={tx('Deja de contestar mensajes todo el día')} sub={on ? tx('Solo ven las horas libres, reciben su recordatorio y tú no escribes nada.') : tx('Y aun así se te escapan clientes, se te cruzan citas y otros no vienen.')} />
          <div className="lp-seg mt-8" data-on={on} role="tablist" aria-label={tx('Antes y después')}>
            <span className="lp-seg-thumb" aria-hidden />
            {tabs.map((t, i) => (
              <button key={t} type="button" role="tab" aria-selected={on === i} onClick={() => pick(i)} className={`relative z-10 min-h-11 rounded-full px-5 text-sm font-bold transition ${on === i ? 'text-slate-900' : 'text-slate-600'}`}>
                {t}
              </button>
            ))}
          </div>
        </div>
        <div className="relative min-h-[22rem]" role="tabpanel" aria-live="polite">
          <div key={on} className="lp-swap">
            {on ? (
              <div className="rounded-[28px] bg-white p-6 shadow-[0_30px_60px_-30px_rgb(17_24_39/0.35),0_0_0_1px_rgb(17_24_39/0.05)] sm:p-8">
                <p className="mb-4 flex items-center gap-2 text-sm font-bold text-emerald-800"><span className="h-2 w-2 rounded-full bg-emerald-500" />{tx('Con Citora: tus clientes reservan solos')}</p>
                <AgendaClean />
              </div>
            ) : (
              <div className="rounded-[28px] bg-[#ece9e4] p-6 sm:p-8">
                <p className="mb-4 flex items-center gap-2 text-sm font-bold text-rose-800"><span className="h-2 w-2 rounded-full bg-rose-500" />{tx('Sin Citora: contestas mensajes todo el día')}</p>
                <ChatChaos />
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}

/* ---- 5. Cómo funciona: en pantallas anchas el móvil se queda fijo y cambia de pantalla al bajar ---- */
function HowItWorks() {
  const [step, setStep] = useState(0)
  useEffect(() => {
    if (!('IntersectionObserver' in window)) return
    const els = Array.from(document.querySelectorAll<HTMLElement>('[data-step]'))
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setStep(Number((e.target as HTMLElement).dataset.step))
      },
      { rootMargin: '-45% 0px -45% 0px' },
    )
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [])
  return (
    <section id="como-funciona" className="scroll-mt-16 px-4 py-20 sm:py-28" aria-labelledby="como-titulo">
      <div className="mx-auto max-w-6xl">
        <SectionHead id="como-titulo" title={tx('De cero a recibir reservas, hoy mismo')} sub={tx('Tres pasos y ya está. Sin instalar nada, sin saber de tecnología.')} />
        <div className="mt-14 grid gap-16 lg:grid-cols-[1fr_auto] lg:gap-20">
          <ol className="relative">
            {/* La barra que se llena con cada paso (pantallas anchas) */}
            <span aria-hidden className="absolute bottom-10 left-[1.2rem] top-10 hidden w-0.5 rounded-full bg-slate-200 lg:block" />
            <span aria-hidden className="lp-progress absolute left-[1.2rem] top-10 hidden h-[calc(100%-5rem)] w-0.5 rounded-full bg-[#f0532e] lg:block" style={{ ['--fill' as string]: step / (STEPS.length - 1) }} />
            {STEPS.map((s, i) => (
              <li key={s.title} data-step={i} className="relative flex gap-5 py-6 lg:min-h-[62vh] lg:items-center">
                <span key={step === i ? 'now' : 'idle'} className={`relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-extrabold transition duration-500 ${step === i ? 'lp-bump' : ''} ${step >= i ? 'bg-[#d9461f] text-white shadow-[0_8px_20px_-8px_rgb(217_70_31/0.8)]' : 'bg-slate-100 text-slate-600'}`}>{i + 1}</span>
                <div className={`min-w-0 flex-1 transition duration-500 lg:max-w-md ${step === i ? 'lg:opacity-100' : 'lg:opacity-45'}`}>
                  <h3 className="lp-h text-2xl sm:text-3xl">{s.title}</h3>
                  <p className="mt-3 text-lg leading-relaxed text-slate-600">{s.text}</p>
                  {/* En el móvil, la pantalla de cada paso va debajo de su texto */}
                  <div data-reveal className="relative mt-6 h-[26rem] overflow-hidden rounded-[28px] shadow-[0_24px_50px_-28px_rgb(17_24_39/0.45),0_0_0_1px_rgb(17_24_39/0.06)] lg:hidden">
                    <s.screen />
                  </div>
                </div>
              </li>
            ))}
          </ol>
          <div className="hidden lg:block">
            <div className="sticky top-24">
              <Phone>
                {STEPS.map((s, i) => (
                  <div key={s.title} className="lp-screen" data-active={step === i ? '' : undefined} aria-hidden={step !== i}>
                    <s.screen />
                  </div>
                ))}
              </Phone>
              <p className="mt-4 text-center text-xs font-medium text-slate-500">{tx('Ejemplo')} · {tx('Paso {n} de 3', { n: step + 1 })}</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

/* ---- 6. Funciones: un mosaico de piezas de distinto tamaño, cada una con su animación ---- */
const SWATCHES = ['#d4431d', '#0e7490', '#7c3aed', '#047857', '#be185d']

function Tile({ className = '', dark, children, i = 0 }: { className?: string; dark?: boolean; children: ReactNode; i?: number }) {
  // Fuera, la entrada al aparecer; dentro, la inclinación hacia el ratón (las dos mueven transform)
  return (
    <div data-reveal style={{ ['--i' as string]: i }} className={className}>
      <div
        onPointerMove={(e: PointerEvent<HTMLDivElement>) => { spotlight(e); tilt(e) }}
        onPointerLeave={untilt}
        className={`lp-spot lp-tilt relative h-full overflow-hidden rounded-[28px] p-6 sm:p-7 ${dark ? 'bg-slate-900 text-white' : 'bg-[#fafafa] shadow-[0_0_0_1px_rgb(17_24_39/0.05)] hover:shadow-[0_0_0_1px_rgb(17_24_39/0.06),0_24px_44px_-28px_rgb(17_24_39/0.45)]'}`}
      >
        {children}
      </div>
    </div>
  )
}

function Features() {
  const { ref, inView } = useInView<HTMLDivElement>()
  const [c, setC] = useState(0)
  useEffect(() => {
    if (!inView || prefersReducedMotion()) return
    const id = setInterval(() => setC((v) => (v + 1) % SWATCHES.length), 1800)
    return () => clearInterval(id)
  }, [inView])
  return (
    <section id="funciones" className="scroll-mt-16 bg-white px-4 py-20 sm:py-28" aria-labelledby="funciones-titulo">
      <div ref={ref} className="mx-auto max-w-6xl">
        <SectionHead id="funciones-titulo" title={tx('Todo lo que tu negocio necesita, en un solo sitio')} sub={tx('Tu agenda, tus clientes, tus cobros y tu web. Sin hojas de cálculo ni libretas.')} />
        <div className="mt-14 grid gap-4 md:grid-cols-6">
          {/* La agenda: la pieza grande */}
          <Tile className="md:col-span-4 md:row-span-2">
            <h3 className="lp-h text-2xl">{tx('Tu agenda, siempre al día')}</h3>
            <p className="mt-2 max-w-md text-slate-600">{tx('Las reservas entran solas en tu calendario. Confirmas con un toque y ves tu día de un vistazo.')}</p>
            <div className="relative mt-6 h-[21rem] overflow-hidden rounded-2xl shadow-[0_0_0_1px_rgb(17_24_39/0.06)]">
              <ScreenAgenda />
              <div className="lp-notif absolute inset-x-3 top-3 z-10 flex items-center gap-3 rounded-2xl bg-white/95 p-3 shadow-[0_16px_30px_-14px_rgb(17_24_39/0.5),0_0_0_1px_rgb(17_24_39/0.06)] backdrop-blur" aria-hidden>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#d9461f] text-white"><Ico name="bell" className="h-4 w-4" /></span>
                <span className="min-w-0 leading-tight">
                  <span className="block text-sm font-bold">{tx('Nueva cita: Yoan P.')}</span>
                  <span className="block truncate text-xs text-slate-600">{tx('Barba · Hoy · 11:30 a.m.')}</span>
                </span>
                <span className="ml-auto text-[11px] text-slate-500">{tx('ahora')}</span>
              </div>
            </div>
          </Tile>
          <Tile className="md:col-span-2" i={1}>
            <span className="lp-ring inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#fff1ec] text-[#c93c19]"><Ico name="bell" /></span>
            <h3 className="lp-h mt-4 text-xl">{tx('Recordatorios automáticos')}</h3>
            <p className="mt-2 text-sm text-slate-600">{tx('El día antes, tus clientes reciben el aviso de su cita. Menos ausencias.')}</p>
          </Tile>
          <Tile className="md:col-span-2" i={2}>
            <h3 className="lp-h text-xl">{tx('Sabes cuánto ganas')}</h3>
            <p className="mt-2 text-sm text-slate-600">{tx('Ingresos, gastos y tus servicios estrella, sin sumar a mano.')}</p>
            <div className="mt-5"><BarsArt /></div>
          </Tile>
          <Tile className="md:col-span-3" dark i={3}>
            <NightArt />
            <h3 className="lp-h mt-6 text-xl text-white">{tx('Reservas a cualquier hora')}</h3>
            <p className="mt-2 text-sm text-slate-300">{tx('Tu web no cierra: tus clientes reservan de noche, en fin de semana o mientras atiendes.')}</p>
          </Tile>
          <Tile className="md:col-span-3" i={4}>
            <StarsArt />
            <h3 className="lp-h mt-4 text-xl">{tx('Opiniones y galería')}</h3>
            <p className="mt-2 text-sm text-slate-600">{tx('Tus mejores fotos y lo que dicen tus clientes, en tu propia web.')}</p>
          </Tile>
          <Tile className="md:col-span-2" i={5}>
            <div className="flex -space-x-2" aria-hidden>
              {['bg-[#d4431d]', 'bg-sky-700', 'bg-violet-700', 'bg-emerald-700'].map((b, k) => (
                <span key={b} className={`flex h-10 w-10 items-center justify-center rounded-full ${b} text-sm font-bold text-white ring-4 ring-[#fafafa]`}>{['L', 'M', 'R', 'A'][k]}</span>
              ))}
            </div>
            <h3 className="lp-h mt-4 text-xl">{tx('Tu equipo')}</h3>
            <p className="mt-2 text-sm text-slate-600">{tx('Cada profesional con su agenda, sus servicios y su propio enlace. El cliente elige con quién.')}</p>
          </Tile>
          <Tile className="md:col-span-2" i={6}>
            <div className="flex w-fit items-center gap-2 rounded-xl border-2 border-dashed border-[#f0532e] px-3 py-1.5 text-sm font-extrabold text-[#c93c19]">
              <Ico name="ticket" className="h-4 w-4" />{tx('VUELVE10')}
            </div>
            <h3 className="lp-h mt-4 text-xl">{tx('Cupones y bonos')}</h3>
            <p className="mt-2 text-sm text-slate-600">{tx('Promociones y paquetes de sesiones para que vuelvan más seguido.')}</p>
          </Tile>
          <Tile className="md:col-span-2" i={7}>
            <div className="overflow-hidden rounded-2xl bg-white shadow-[0_0_0_1px_rgb(17_24_39/0.06)]" aria-hidden>
              <div className="lp-brand flex h-12 items-center gap-2 px-3 text-sm font-bold text-white" style={{ backgroundColor: SWATCHES[c] }}>
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/25">N</span>Nails Studio
              </div>
              <div className="flex gap-1.5 p-3">
                {SWATCHES.map((s, k) => <span key={s} className={`h-5 w-5 rounded-full transition ${k === c ? 'ring-2 ring-slate-900 ring-offset-2' : ''}`} style={{ backgroundColor: s }} />)}
              </div>
            </div>
            <h3 className="lp-h mt-4 text-xl">{tx('Tu web con tu marca')}</h3>
            <p className="mt-2 text-sm text-slate-600">{tx('Tu logo, tus colores y tu enlace propio. Tus clientes reservan en tu web, no en la de otro.')}</p>
          </Tile>
        </div>
      </div>
    </section>
  )
}

/* ---- 7. Frase que se va iluminando palabra a palabra al bajar ---- */
function LitLine() {
  const ref = useScrollProgress<HTMLDivElement>()
  const words = useMemo(() => tx('Mientras tú atiendes, Citora contesta, reserva y recuerda cada cita. Tú solo te preocupas de tus clientes.').split(' '), [])
  return (
    <section className="bg-slate-900 px-4 py-24 sm:py-32" aria-label={tx('Lo que hace Citora por ti')}>
      <div ref={ref} className="mx-auto max-w-4xl">
        <p data-progress className="lp-lit lp-h text-3xl leading-tight text-white sm:text-5xl">
          {words.map((wd, i) => (
            <span key={i} style={{ ['--w' as string]: (i / words.length).toFixed(3) }}>{wd} </span>
          ))}
        </p>
      </div>
    </section>
  )
}

/* ---- 8. Calculadora: cuánto dinero se escapa sin reservas online ---- */
function Calculator({ price, trial }: { price: number; trial: number }) {
  const [lost, setLost] = useState(4)
  const [avg, setAvg] = useState(IS_INT ? 30 : 1200)
  const { ref, inView } = useInView<HTMLDivElement>('-20% 0px')
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    if (inView) setSeen(true)
  }, [inView])
  const monthly = Math.round(lost * avg * 4.3)
  const shownLoss = useCountUp(seen ? monthly : 0, seen)
  const paysWith = Math.max(1, Math.ceil(price / Math.max(1, avg)))

  return (
    <section id="calculadora" className="scroll-mt-16 px-4 py-20 sm:py-28" aria-labelledby="calc-titulo">
      <div className="mx-auto max-w-6xl">
        <SectionHead id="calc-titulo" title={tx('¿Cuánto dinero se te escapa cada mes?')} sub={tx('Clientes que escribieron y no contestaste a tiempo, que no encontraron hueco o que reservaron en otro sitio.')} />
        <div ref={ref} className="mt-12 grid items-stretch gap-4 md:grid-cols-2">
          <div data-reveal className="space-y-9 rounded-[28px] bg-[#fafafa] p-7 shadow-[0_0_0_1px_rgb(17_24_39/0.05)] sm:p-9">
            <label className="block">
              <span className="flex items-baseline justify-between gap-3 font-semibold">
                {tx('Clientes que pierdes por semana')} <b className="lp-h lp-num text-3xl">{lost}</b>
              </span>
              <input type="range" min={1} max={20} value={lost} onChange={(e) => setLost(Number(e.target.value))} className="mt-4 w-full" />
            </label>
            <label className="block">
              <span className="flex items-baseline justify-between gap-3 font-semibold">
                {tx('Precio medio de tu servicio')} <b className="lp-h lp-num text-3xl">{money(avg, PAY)}</b>
              </span>
              <input type="range" min={IS_INT ? 5 : 200} max={IS_INT ? 200 : 6000} step={IS_INT ? 5 : 100} value={avg} onChange={(e) => setAvg(Number(e.target.value))} className="mt-4 w-full" />
            </label>
          </div>
          <div data-reveal style={{ ['--i' as string]: 1 }} className="flex flex-col justify-center rounded-[28px] bg-[#fff1ec] p-7 sm:p-9">
            <p className="font-semibold text-[#8a2a10]">{tx('Pierdes cada mes, más o menos')}</p>
            <p className="lp-h lp-num mt-1 text-6xl text-[#b8360f] sm:text-7xl" aria-live="polite"><span key={`${lost}-${avg}`} className="lp-bump">{money(shownLoss, PAY)}</span></p>
            <p className="mt-5 text-lg text-[#5c1d0b]">
              {tx('Citora cuesta')} <b>{pay(price)} {tx('al mes')}</b>{tx(': se paga sola con')}{' '}
              <b>{paysWith === 1 ? tx('una sola cita') : tx('{paysWith} citas', { paysWith })}</b> {tx('que antes se te escapaban.')}
            </p>
            <Link to="/crear" className="lp-cta mt-7 inline-flex min-h-12 w-fit items-center justify-center gap-2 rounded-2xl px-7 text-lg font-bold">
              {tx('Dejar de perder clientes')}<Ico name="arrow" className="h-5 w-5" />
            </Link>
            <p className="mt-2 text-sm text-[#5c1d0b]">{tx('Pruébala')} {trial} {tx('días gratis')}</p>
          </div>
        </div>
      </div>
    </section>
  )
}

/* ---- 9. Precio ---- */
function Pricing({ price, teamPrice, basicPrice, trial, fx }: { price: number; teamPrice: number; basicPrice: number; trial: number; fx?: Record<string, number> }) {
  // Precio aproximado en la moneda de quien mira (solo internacional; se cobra en USD)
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

  const card = (p: (typeof plans)[number]) => (
    <div className={`flex h-full flex-col rounded-[28px] p-7 sm:p-8 ${p.highlight ? 'bg-slate-900 text-white' : 'bg-white shadow-[0_0_0_1px_rgb(17_24_39/0.08)]'}`}>
      <div className="flex items-center justify-between gap-3">
        <p className="lp-h text-2xl">{p.name}</p>
        {p.highlight && <span className="rounded-full bg-[#f0532e] px-3 py-1 text-xs font-extrabold text-slate-900">{tx('Recomendado')}</span>}
      </div>
      <p className={`mt-1 text-sm ${p.highlight ? 'text-slate-300' : 'text-slate-600'}`}>{p.who}</p>
      <p className="lp-h lp-num mt-6 text-5xl">{pay(p.price)}</p>
      {local(p.price) && <p className={`mt-1 text-sm font-semibold ${p.highlight ? 'text-slate-300' : 'text-slate-600'}`}>{tx('unos {v} al mes', { v: local(p.price) })}</p>}
      <p className={`mt-1 text-sm ${p.highlight ? 'text-slate-300' : 'text-slate-600'}`}>
        {tx('al mes · unos')} <b className={p.highlight ? 'text-white' : 'text-slate-900'}>{pay(IS_INT ? Math.round((p.price / 30) * 100) / 100 : Math.round(p.price / 30))} {tx('al día')}</b>
      </p>
      <ul className="mt-7 grid flex-1 content-start gap-3 text-sm">
        {p.items.map((name) => (
          <li key={name} className="flex items-start gap-2.5">
            <span className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${p.highlight ? 'bg-[#f0532e] text-slate-900' : 'bg-[#fff1ec] text-[#c93c19]'}`}><Ico name="check" className="h-3 w-3" /></span>{name}
          </li>
        ))}
      </ul>
      <Link to="/crear" className={`mt-8 flex min-h-12 items-center justify-center gap-2 rounded-2xl font-bold ${p.highlight ? 'lp-cta text-lg' : 'bg-slate-900 text-white transition hover:bg-slate-700'}`}>
        {tx('Empezar')} {trial} {tx('días gratis')}<Ico name="arrow" className="h-5 w-5" />
      </Link>
    </div>
  )

  return (
    <section id="precio" className="scroll-mt-16 bg-[#fafafa] px-4 py-20 sm:py-28" aria-labelledby="precio-titulo">
      <div className="mx-auto max-w-6xl">
        <SectionHead id="precio-titulo" center title={IS_INT ? tx('Tres planes. Sin sorpresas.') : tx('Dos planes. Todo incluido.')} sub={tx('Sin módulos escondidos ni cobros sorpresa. Pruébalo {trial} días gratis con todo, equipo incluido.', { trial })} />
        <div className={`mx-auto mt-14 grid items-stretch gap-5 ${IS_INT ? 'lg:grid-cols-3' : 'max-w-4xl md:grid-cols-2'}`}>
          {plans.map((p, i) => (
            <div key={p.key} data-reveal style={{ ['--i' as string]: i }} className={`h-full ${p.highlight ? 'lp-border lg:-my-3' : ''}`}>
              {card(p)}
            </div>
          ))}
        </div>
        <div className="mt-12 text-center">
          <p className="font-semibold">{IS_INT ? tx('Y en todos los planes') : tx('Y en los dos planes también')}</p>
          <ul className="mt-4 flex flex-wrap justify-center gap-2">
            {both.map((t) => <li key={t} className="rounded-full bg-white px-3.5 py-1.5 text-sm font-semibold shadow-[0_0_0_1px_rgb(17_24_39/0.08)]">{t}</li>)}
          </ul>
          <p className="mt-6 text-sm text-slate-600">
            {tx('Sin tarjeta · Sin permanencia · Al acabar la prueba eliges el plan que te va mejor')} · {IS_INT ? tx('Pagas con PayPal o con tarjeta') : tx('Pagas por Transfermóvil o EnZona')}
          </p>
          {local(price) && (
            <p className="mt-2 text-xs text-slate-500">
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

/* ---- 10. Preguntas: se abren con suavidad, una a la vez ---- */
function Faq() {
  const [open, setOpen] = useState<number | null>(0)
  return (
    <section id="preguntas" className="scroll-mt-16 px-4 py-20 sm:py-28" aria-labelledby="preguntas-titulo">
      <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-[0.8fr_1.2fr]">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <SectionHead id="preguntas-titulo" title={tx('Lo que todos preguntan antes de empezar')} />
          {IS_INT && (
            <p className="mt-5 text-slate-600">
              {tx('¿Otra duda?')} <a href={`mailto:${SUPPORT_EMAIL}`} className="font-bold text-slate-900 underline decoration-[#f0532e] decoration-2 underline-offset-4">{tx('Escríbenos')}</a>
            </p>
          )}
        </div>
        <ul className="divide-y divide-slate-200 border-y border-slate-200">
          {FAQ.map(([q, a], i) => {
            const isOpen = open === i
            return (
              <li key={q}>
                <h3>
                  <button type="button" aria-expanded={isOpen} aria-controls={`faq-${i}`} onClick={() => setOpen(isOpen ? null : i)} className="flex min-h-16 w-full items-center justify-between gap-4 py-4 text-left text-lg font-bold">
                    {q}
                    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition duration-300 ${isOpen ? 'rotate-45 bg-[#d9461f] text-white' : 'bg-slate-100 text-slate-900'}`} aria-hidden>
                      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
                    </span>
                  </button>
                </h3>
                <div id={`faq-${i}`} className="lp-acc" data-open={isOpen ? '' : undefined}>
                  <div><p className="pb-6 pr-12 text-slate-600">{a}</p></div>
                </div>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}

/* ---- 11. Cierre: los avisos de reservas van llegando, uno tras otro, mientras decides ---- */
const TOASTS = [
  [tx('Nueva cita: Ana M.'), tx('Manicura · Mañana · 9:00 a.m.'), 'bell'],
  [tx('Nueva cita: Lucía R.'), tx('Corte y color · Mañana · 10:30 a.m.'), 'bell'],
  [tx('Recordatorio enviado'), tx('Sofía L. · Pedicura · 1:00 p.m.'), 'check'],
  [tx('Nueva opinión: 5 estrellas'), tx('«¡Me encantó, vuelvo seguro!»'), 'star'],
  [tx('Nueva cita: Marta G.'), tx('Cejas · Viernes · 4:00 p.m.'), 'bell'],
]
function FinalCta({ trial }: { trial: number }) {
  const { ref, inView } = useInView<HTMLDivElement>()
  const [n, setN] = useState(3)
  useEffect(() => {
    if (!inView || prefersReducedMotion()) return
    const id = setInterval(() => setN((v) => v + 1), 2600)
    return () => clearInterval(id)
  }, [inView])
  // Los tres últimos avisos, el más nuevo arriba
  const shown = [n - 1, n - 2, n - 3].map((k) => ({ k, t: TOASTS[k % TOASTS.length] }))
  return (
    <section className="px-4 pb-20 sm:pb-28">
      <div ref={ref} data-reveal className="relative mx-auto max-w-6xl overflow-hidden rounded-[36px] bg-slate-900 px-6 py-16 sm:px-14 sm:py-20">
        <div aria-hidden className="pointer-events-none absolute -bottom-40 -right-24 h-[30rem] w-[30rem] rounded-full bg-[radial-gradient(closest-side,rgb(240_83_46/0.4),transparent)]" />
        <div className="relative grid items-center gap-12 lg:grid-cols-[1.2fr_0.8fr]">
          <div>
            <h2 className="lp-h text-4xl text-white sm:text-6xl">{tx('Tu próxima cita puede reservarse sola esta noche')}</h2>
            <p className="mt-5 max-w-xl text-lg text-slate-300">{tx('En 5 minutos tienes tu app lista para compartir con tus clientes.')}</p>
            <Link to="/crear" onPointerMove={magnet} onPointerLeave={unmagnet} className="lp-cta lp-pulse mt-9 inline-flex min-h-14 items-center gap-2 rounded-2xl px-9 text-[1.2rem] font-bold">
              {tx('Crear mi app gratis')}<span className="lp-nudge"><Ico name="arrow" /></span>
            </Link>
            <p className="mt-4 text-sm text-slate-300">{tx('{trial} días gratis · Sin tarjeta · Lista en 5 minutos', { trial })}</p>
          </div>
          <ul className="space-y-3" aria-label={tx('Avisos de ejemplo')}>
            {shown.map(({ k, t: [title, detail, icon] }, i) => (
              <li key={k} className={`flex items-center gap-3 rounded-2xl bg-white/10 p-4 ring-1 ring-white/15 transition-opacity duration-500 ${i === 0 ? 'lp-pop' : ''} ${i === 2 ? 'opacity-75' : ''}`}>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#f0532e] text-slate-900"><Ico name={icon} fill={icon === 'star'} /></span>
                <span className="min-w-0 leading-tight">
                  <span className="block font-bold text-white">{title}</span>
                  <span className="block truncate text-sm text-slate-300">{detail}</span>
                </span>
                <span className="ml-auto shrink-0 text-xs text-slate-400">{i === 0 ? tx('ahora') : tx('hace {m} min', { m: i * 2 })}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}

function Footer() {
  const link = 'inline-flex min-h-11 items-center text-slate-600 transition hover:text-slate-900'
  return (
    <footer className="border-t border-slate-200 bg-[#fafafa] pb-28 pt-14 text-sm md:pb-12">
      <div className="mx-auto grid max-w-6xl grid-cols-2 gap-x-6 gap-y-10 px-4 sm:grid-cols-3 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
        <div className="col-span-2 sm:col-span-3 lg:col-span-1">
          <Logo className="text-3xl" />
          <p className="mt-3 max-w-xs text-slate-600">{IS_INT ? tx('La app de reservas para barberías, salones, uñas, spas y cualquier negocio que trabaje con citas.') : tx('La app de reservas para barberías, salones, uñas, spas y cualquier negocio que trabaje con citas en Cuba.')}</p>
        </div>
        <nav aria-label={tx('Producto')}>
          <p className="font-bold">{tx('Producto')}</p>
          <ul className="mt-2">{NAV.map((n) => <li key={n.id}><a href={`#${n.id}`} className={link}>{n.label}</a></li>)}</ul>
        </nav>
        <nav aria-label={tx('Tu cuenta')}>
          <p className="font-bold">{tx('Tu cuenta')}</p>
          <ul className="mt-2">
            <li><Link to="/crear" className={link}>{tx('Crear mi app')}</Link></li>
            <li><Link to="/entrar" className={link}>{tx('Entrar a mi panel')}</Link></li>
            {showApk() && <li><a href={APK_URL} download="Citora.apk" className={link}>{tx('App para Android')}</a></li>}
          </ul>
        </nav>
        <nav aria-label={tx('Legal')}>
          <p className="font-bold">{tx('Legal')}</p>
          <ul className="mt-2">
            <li><Link to="/terminos" className={link}>{tx('Términos de uso')}</Link></li>
            <li><Link to="/privacidad" className={link}>{tx('Privacidad')}</Link></li>
            {IS_INT && <li><Link to="/reembolsos" className={link}>{tx('Reembolsos')}</Link></li>}
            {IS_INT && <li><a href={`mailto:${SUPPORT_EMAIL}`} className={`${link} break-all`}>{SUPPORT_EMAIL}</a></li>}
          </ul>
        </nav>
      </div>
      <div className="mx-auto mt-12 flex max-w-6xl flex-col items-center justify-between gap-2 border-t border-slate-200 px-4 pt-6 text-xs text-slate-600 sm:flex-row">
        <p>© {new Date().getFullYear()} {tx('Citora. Todos los derechos reservados.')}</p>
        <p>{IS_INT ? tx('Hecha para negocios como el tuyo') : tx('Hecha para negocios en Cuba')}</p>
      </div>
    </footer>
  )
}

/** APK de Citora para Android (ver citora-android/crear-apk.mjs). Abre el panel del dueño. */
const APK_URL = `${import.meta.env.BASE_URL}descargas/citora.apk`

/** El APK solo se ofrece en Android, en la versión de Cuba, y no dentro de la propia app ya instalada */
const showApk = () => !IS_INT && isAndroid() && !isStandalone()

function AndroidIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M17.6 9.48l1.84-3.18a.38.38 0 0 0-.66-.38l-1.86 3.22a11.4 11.4 0 0 0-9.84 0L5.22 5.92a.38.38 0 0 0-.66.38L6.4 9.48A10.8 10.8 0 0 0 1 18h22a10.8 10.8 0 0 0-5.4-8.52zM7 15.25a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5zm10 0a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5z" />
    </svg>
  )
}
