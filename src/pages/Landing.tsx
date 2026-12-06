// Portada de Citora: el tocador del salón (ver .impeccable/surfaces/src-pages-landing-tsx.md).
// El negocio es el espejo: cada reserva enciende una bombilla y deja su nota en el marco.
// Sin imágenes que descargar (todo es CSS y una sola letra de rótulo), para gastar pocos datos en Cuba.
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { track } from '../lib/analytics'
import { setBrandColor } from '../lib/brand'
import { money } from '../lib/format'
import { DEFAULT_PRICE, DEFAULT_TEAM_PRICE, PLANS } from '../lib/plans'
import { supabase } from '../lib/supabase'
import { IS_INT, MARKET } from '../lib/market'
import { SUPPORT_EMAIL } from '../lib/legal'
import { isAndroid, isStandalone } from '../lib/pwa'
import type { Prices } from '../lib/types'
import { AgendaClean, ChatChaos, Ico, ScreenAgenda, ScreenCreate, ScreenShare } from './landing/Demos'
import { useCountUp, useInView, useReveal } from './landing/motion'
import { Frame, MirrorBooking, Slip, VanityLogo, type DemoBooking, type SlipState } from './landing/Vanity'
import { SHOWCASE, TESTIMONIALS } from './landing/proof'
import { TypeIcon } from '../components/TypeIcon'
import './landing/landing.css'
import './landing/vanity.css'
import { t as tx } from '../lib/i18n'
import { LangSwitch } from '../components/LangSwitch'

const NAV = [
  { id: 'como-funciona', label: tx('Cómo funciona') },
  { id: 'funciones', label: tx('Funciones') },
  { id: 'calculadora', label: tx('Calculadora') },
  { id: 'precio', label: tx('Precio') },
  { id: 'preguntas', label: tx('Preguntas') },
]

// Lo que hace el dueño mientras Citora le llena la agenda (va cambiando bajo el titular)
const WHILE = [tx('mientras atiendes'), tx('mientras duermes'), tx('mientras cortas el pelo'), tx('mientras haces uñas'), tx('mientras descansas')]

const STEPS = [
  { title: tx('Crea tu app en 5 minutos'), text: tx('Eliges tu tipo de negocio y te damos los servicios, precios y horarios ya puestos. Solo ajustas lo tuyo: nombre, colores y logo. Sin saber nada de tecnología.'), screen: ScreenCreate },
  { title: tx('Comparte tu enlace'), text: tx('Ponlo en tu estado de WhatsApp, en tu Instagram o mándalo por mensaje. Tus clientes reservan desde ahí, sin instalar nada y sin crearse una cuenta.'), screen: ScreenShare },
  { title: tx('Las reservas llegan solas'), text: tx('Te avisa el móvil con cada cita nueva. Ves tu día de un vistazo, confirmas con un toque y Citora le recuerda la cita al cliente para que no falte.'), screen: ScreenAgenda },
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
    // La portada es una pieza de color propia (laca y espejo): siempre en claro, también con el modo oscuro puesto
    const root = document.documentElement
    const wasDark = root.classList.contains('dark')
    root.classList.remove('dark')
    return () => {
      if (wasDark) root.classList.add('dark')
    }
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

  // Las bombillas de la navegación: se enciende la de la sección que se está viendo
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
    <div ref={revealRef} className="lp vm min-h-dvh">
      <Header scrolled={scrolled} active={active} />
      <main>
        <Hero trial={trial} />
        <Proof stats={showStats ? stats : null} />
        <BeforeAfter />
        <HowItWorks />
        <Features />
        <Calculator price={price} trial={trial} />
        <Pricing price={price} basicPrice={prices.int_inicio ?? 7.99} teamPrice={IS_INT ? prices.int_ultra ?? 22.99 : prices.ultra || DEFAULT_TEAM_PRICE} trial={trial} />
        <Faq />
        <FinalCta trial={trial} />
      </main>
      <Footer />

      {/* Móvil: el botón de crear siempre a mano, al pasar la portada */}
      <div className="lp-sticky fixed inset-x-0 bottom-0 z-40 bg-[var(--lacquer-deep)]/95 px-4 py-3 backdrop-blur safe-bottom md:hidden" data-show={showSticky ? '' : undefined}>
        <Link to="/crear" className="vm-cta flex min-h-12 w-full items-center justify-center gap-2 rounded-full py-3 font-bold">
          {tx('Crear mi app gratis')}<Ico name="arrow" className="h-5 w-5" />
        </Link>
        <p className="mt-1.5 text-center text-xs text-[var(--cream-soft)]">{trial} {tx('días gratis · Sin tarjeta')}</p>
      </div>
    </div>
  )
}

/* ================================================================== */

function Header({ scrolled, active }: { scrolled: boolean; active: string | null }) {
  const [open, setOpen] = useState(false)
  return (
    <header className={`fixed inset-x-0 top-0 z-50 transition-colors duration-300 ${scrolled || open ? 'bg-[var(--lacquer-deep)]/95 shadow-[0_8px_24px_-12px_rgb(0_0_0/0.5)] backdrop-blur' : 'bg-transparent'}`}>
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5">
        <Link to="/" className="text-[1.7rem] text-[var(--cream)]"><VanityLogo /></Link>
        {/* La navegación son bombillas: se enciende la de la sección que estás viendo */}
        <nav className="hidden items-center gap-1 lg:flex" aria-label={tx('Secciones')}>
          {NAV.map((n) => (
            <a key={n.id} href={`#${n.id}`} aria-current={active === n.id ? 'true' : undefined} className="flex min-h-11 items-center gap-2 rounded-full px-3 text-sm font-semibold text-[var(--cream-soft)] transition hover:text-[var(--cream)]">
              <span className="vm-bulb vm-bulb-sm" data-on={active === n.id ? '' : undefined} aria-hidden />
              {n.label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <LangSwitch onImage className="hidden sm:flex" />
          <Link to="/entrar" className="vm-ghost flex min-h-11 items-center whitespace-nowrap rounded-full px-4 text-sm font-semibold">{tx('Entrar')}</Link>
          <Link to="/crear" className="vm-cta hidden min-h-11 items-center whitespace-nowrap rounded-full px-5 text-sm font-bold sm:flex">{tx('Crear mi app')}</Link>
          <button
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? tx('Cerrar menú') : tx('Abrir menú')}
            aria-expanded={open}
            className="flex h-11 w-11 items-center justify-center rounded-full text-[var(--cream)] hover:bg-white/10 lg:hidden"
          >
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>
      </div>
      {open && (
        <nav className="border-t border-white/10 px-4 pb-4 pt-2 lg:hidden" aria-label={tx('Secciones')}>
          <div className="flex flex-col">
            {NAV.map((n) => (
              <a key={n.id} href={`#${n.id}`} onClick={() => setOpen(false)} className="flex min-h-11 items-center gap-3 rounded-xl px-3 font-semibold text-[var(--cream)] hover:bg-white/10">
                <span className="vm-bulb vm-bulb-sm" data-on={active === n.id ? '' : undefined} aria-hidden />
                {n.label}
              </a>
            ))}
            <div className="flex items-center gap-2 px-1 pt-2">
              <LangSwitch onImage />
              <Link to="/crear" className="vm-cta flex min-h-11 flex-1 items-center justify-center rounded-full px-5 text-sm font-bold">{tx('Crear mi app gratis')}</Link>
            </div>
          </div>
        </nav>
      )}
    </header>
  )
}

/* ---- 1. El tocador: el espejo con la reserva funcionando ---- */

/** Dónde se meten las notas en el marco (alrededor del espejo, sin tapar la reserva) */
const TUCKS = [
  { cls: '-left-32 top-6', r: -8, fx: '140px', fy: '40px' },
  { cls: '-right-32 top-1/2', r: 6, fx: '-140px', fy: '-20px' },
  { cls: '-left-32 bottom-8', r: 4, fx: '140px', fy: '-60px' },
]

function Hero({ trial }: { trial: number }) {
  const [w, setW] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setW((i) => (i + 1) % WHILE.length), 2600)
    return () => clearInterval(id)
  }, [])

  // Bombillas encendidas: 9 de 28 al llegar; cada reserva enciende una más
  const TOTAL = 28
  const [lit, setLit] = useState(9)
  const [slips, setSlips] = useState<(DemoBooking & { id: number; state: SlipState })[]>([
    { id: 0, day: tx('Jue'), time: '3:00 p.m.', service: tx('Manicura'), name: tx('Ana M.'), state: 'confirmada' },
  ])
  const booked = (b: DemoBooking) => {
    setLit((n) => Math.min(TOTAL, n + 1))
    setSlips((list) => [...list.slice(-2), { ...b, id: Date.now(), state: 'pedida' }])
  }

  return (
    <section className="vm-lacquer relative overflow-hidden pb-16 pt-24 sm:pb-24 sm:pt-28">
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 lg:grid-cols-[1fr_minmax(0,25rem)] lg:gap-28">
        <div>
          <p className="vm-rise inline-flex items-center gap-2 text-sm font-semibold text-[var(--cream-soft)]" style={{ ['--i' as string]: 0 }}>
            <span className="vm-bulb vm-bulb-sm" data-on="" aria-hidden />
            {IS_INT ? tx('La app de reservas de tu negocio') : tx('La app de reservas para negocios en Cuba')}
          </p>
          <h1 className="vm-display vm-rise mt-4 text-[3.1rem] text-[var(--cream)] sm:text-7xl lg:text-[5.4rem]" style={{ ['--i' as string]: 1 }}>
            {tx('Tu agenda se llena sola')}
          </h1>
          <p className="vm-display vm-rise mt-2 min-h-[1.2em] text-2xl text-[var(--gold)] sm:text-4xl" style={{ ['--i' as string]: 2 }} aria-live="off">
            <span key={w} className="inline-block animate-[vm-rise_0.6s_var(--ease)_both]">{WHILE[w]}</span>
          </p>
          <p className="vm-rise mt-6 max-w-xl text-lg text-[var(--cream-soft)]" style={{ ['--i' as string]: 3 }}>
            {tx('Tu negocio tiene su propia app de reservas: tus clientes eligen servicio, día y hora desde un enlace, y a ti se te enciende el móvil con cada cita.')}
          </p>
          <div className="vm-rise mt-8 flex flex-col gap-3 sm:flex-row" style={{ ['--i' as string]: 4 }}>
            <Link to="/crear" className="vm-cta inline-flex min-h-14 items-center justify-center gap-2 rounded-full px-8 text-lg font-bold">
              {tx('Crear mi app gratis')}<Ico name="arrow" />
            </Link>
            <a href="#como-funciona" className="vm-ghost inline-flex min-h-14 items-center justify-center rounded-full px-7 font-semibold">{tx('Ver cómo funciona')}</a>
          </div>
          <ul className="vm-rise mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm text-[var(--cream-soft)]" style={{ ['--i' as string]: 5 }}>
            {[tx('{trial} días gratis', { trial }), tx('Sin tarjeta'), tx('Lista en 5 minutos'), IS_INT ? tx('Pagas en USD') : tx('Pagas en CUP')].map((t) => (
              <li key={t} className="flex items-center gap-1.5"><Ico name="check" className="h-4 w-4 text-[var(--gold)]" />{t}</li>
            ))}
          </ul>
          {showApk() && (
            <a href={APK_URL} download="Citora.apk" className="vm-ghost mt-6 inline-flex items-center gap-3 rounded-2xl px-4 py-3 text-left">
              <AndroidIcon className="h-7 w-7 shrink-0 text-[var(--gold)]" />
              <span>
                <span className="block font-bold">{tx('Descargar la app para Android')}</span>
                <span className="block text-xs text-[var(--cream-soft)]">{tx('Para entrar a tu panel con un toque · 1,3 MB')}</span>
              </span>
            </a>
          )}
        </div>

        {/* El espejo: la reserva de demostración se hace de verdad aquí dentro */}
        <div className="relative mx-auto w-full max-w-[25rem] lg:max-w-none">
          <Frame lit={lit} top={6} side={8} corners={slips.map((s, i) => {
            const pos = TUCKS[(s.id === 0 ? 0 : i) % TUCKS.length]
            return (
              <Slip
                key={s.id}
                day={s.day}
                time={s.time}
                service={s.service}
                name={s.name}
                state={s.state}
                rotate={pos.r}
                fresh={s.id !== 0}
                className={`absolute z-10 hidden xl:block ${pos.cls}`}
                style={{ ['--fx' as string]: pos.fx, ['--fy' as string]: pos.fy }}
              />
            )
          })}>
            <div className="vm-glass min-h-[25rem] rounded-[16px] p-5 sm:min-h-[26rem] sm:rounded-[20px] sm:p-6">
              <MirrorBooking onBooked={booked} />
            </div>
          </Frame>
          {/* Pantallas más estrechas: la última nota se mete por debajo del marco, montada sobre el borde */}
          {(() => {
            const s = slips[slips.length - 1]
            return (
              <div className="relative z-10 -mt-7 flex justify-center xl:hidden">
                <Slip key={s.id} day={s.day} time={s.time} service={s.service} name={s.name} state={s.state} rotate={-3} fresh={s.id !== 0} style={{ ['--fx' as string]: '0px', ['--fy' as string]: '-80px' }} />
              </div>
            )
          })()}
          <p className="mt-3 text-center text-sm text-[var(--cream-soft)]" aria-live="polite">
            {tx('{n} de {t} bombillas encendidas: cada reserva enciende una', { n: lit, t: TOTAL })}
          </p>
        </div>
      </div>
    </section>
  )
}

/* ---- 2. Pruebas reales: cifras de la base de datos, palabras de dueños y negocios de verdad ---- */
function Proof({ stats }: { stats: { businesses: number; bookings: number } | null }) {
  const quotes = TESTIMONIALS.filter((q) => !q.market || q.market === MARKET)
  const shops = SHOWCASE.filter((s) => !s.market || s.market === MARKET)
  if (!stats && quotes.length === 0 && shops.length === 0) return null
  const fmt = (n: number) => new Intl.NumberFormat(IS_INT ? undefined : 'es-ES').format(n)
  return (
    <section className="vm-lacquer-deep px-4 py-16 sm:py-24" aria-labelledby="pruebas-titulo">
      <div className="mx-auto max-w-6xl">
        <h2 id="pruebas-titulo" className="vm-display text-4xl text-[var(--cream)] sm:text-5xl">{tx('Ya pasa en muchos espejos')}</h2>
        {stats && (
          <div className="mt-10 flex flex-wrap gap-6">
            <Slip day="" time={fmt(stats.bookings)} service={tx('citas reservadas solas por internet')} name={tx('Desde el primer día')} state="atendida" rotate={-2} className="w-60" />
            <Slip day="" time={fmt(stats.businesses)} service={tx('negocios abiertos ahora mismo')} name={tx('Salones, barberías, uñas…')} state="confirmada" rotate={3} className="w-60" />
          </div>
        )}
        {quotes.length > 0 && (
          <ul className="mt-12 grid gap-6 md:grid-cols-2">
            {quotes.map((q) => (
              <li key={q.name + q.business} data-reveal className="vm-glass rounded-[20px] p-6">
                <p className="text-lg font-semibold">«{q.quote}»</p>
                <p className="mt-3 text-sm text-[var(--ink-soft)]"><b className="text-[var(--ink)]">{q.name}</b> · {q.business}</p>
              </li>
            ))}
          </ul>
        )}
        {shops.length > 0 && (
          <div className="mt-12">
            <p className="font-semibold text-[var(--cream-soft)]">{tx('Algunos negocios que reservan con Citora:')}</p>
            <ul className="mt-4 flex flex-wrap gap-3">
              {shops.map((s) => (
                <li key={s.slug}>
                  <a href={`${MARKET === 'cu' ? '/cu/' : '/'}${s.slug}`} className="vm-glass flex min-h-11 items-center gap-3 rounded-full py-2 pl-2 pr-4 text-sm font-semibold">
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--lacquer)] text-[var(--cream)]"><TypeIcon kind={s.kind} className="h-5 w-5" /></span>
                    {s.name}<span className="font-normal text-[var(--ink-soft)]">· {s.place}</span>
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

/* ---- 3. Antes y ahora: el espejo empañado de mensajes y el espejo limpio ---- */
function BeforeAfter() {
  return (
    <section className="vm-lacquer px-4 py-20 sm:py-28">
      <div className="mx-auto max-w-6xl">
        <h2 className="vm-display max-w-3xl text-4xl text-[var(--cream)] sm:text-6xl">{tx('Del espejo empañado de mensajes al espejo limpio')}</h2>
        <div className="mt-12 grid gap-8 md:grid-cols-2">
          <div data-reveal="left">
            <p className="text-lg font-bold text-[var(--cream)]">{tx('Sin Citora: contestas mensajes todo el día')}</p>
            <p className="text-[var(--cream-soft)]">{tx('Y aun así se te escapan clientes, se te cruzan citas y otros no vienen.')}</p>
            <div className="vm-glass vm-fog mt-5 rounded-[24px] p-5 sm:p-6"><ChatChaos /></div>
          </div>
          <div data-reveal="right">
            <p className="text-lg font-bold text-[var(--cream)]">{tx('Con Citora: tus clientes reservan solos')}</p>
            <p className="text-[var(--cream-soft)]">{tx('Solo ven las horas libres, reciben su recordatorio y tú no escribes nada.')}</p>
            <div className="vm-glass mt-5 rounded-[24px] p-5 sm:p-6"><AgendaClean /></div>
          </div>
        </div>
      </div>
    </section>
  )
}

/* ---- 4. Cómo funciona: tres espejos en fila, como los puestos de un salón ---- */
function HowItWorks() {
  return (
    <section id="como-funciona" className="vm-lacquer-deep scroll-mt-16 px-4 py-20 sm:py-28">
      <div className="mx-auto max-w-6xl">
        <h2 className="vm-display max-w-3xl text-4xl text-[var(--cream)] sm:text-6xl">{tx('De cero a recibir reservas, hoy mismo')}</h2>
        <ol className="mt-14 grid gap-14 md:grid-cols-3 md:gap-8">
          {STEPS.map((s, i) => (
            <li key={s.title}>
              <div data-reveal className="vm-station" style={{ ['--i' as string]: i }}>
                <Frame lit={0} top={4} side={6} className="mx-auto max-w-[19rem] [--edge:24px] [--inset:34px] sm:[--edge:26px] sm:[--inset:38px]">
                  <div className="vm-glass relative h-[26rem] overflow-hidden rounded-[14px]">
                    <s.screen />
                  </div>
                </Frame>
              </div>
              <p className="vm-display mt-8 text-5xl text-[var(--gold)]" aria-hidden>{i + 1}</p>
              <h3 className="mt-2 text-2xl font-extrabold text-[var(--cream)]">{s.title}</h3>
              <p className="mt-2 text-[var(--cream-soft)]">{s.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

/* ---- 5. Funciones: notas clavadas al espejo, cada una junto a lo que explica ---- */
const NOTES: { icon: string; title: string; text: string; tag?: string }[] = [
  { icon: 'bell', title: tx('Recordatorios automáticos'), text: tx('El día antes, tus clientes reciben el aviso de su cita. Menos ausencias.') },
  { icon: 'card', title: tx('Ficha de clientes'), text: tx('Cuántas veces vino, cuánto gastó y tus notas privadas sobre cada uno.') },
  { icon: 'chart', title: tx('Sabes cuánto ganas'), text: tx('Ingresos, gastos y tus servicios estrella, sin sumar a mano.') },
  { icon: 'users', title: tx('Tu equipo'), text: tx('Cada profesional con su agenda, sus servicios y su propio enlace. El cliente elige con quién.'), tag: tx('Plan Equipo') },
  { icon: 'ticket', title: tx('Cupones y bonos'), text: tx('Promociones y paquetes de sesiones para que vuelvan más seguido.') },
  { icon: 'star', title: tx('Opiniones y galería'), text: tx('Tus mejores fotos y lo que dicen tus clientes, en tu propia web.') },
]

const STATES: SlipState[] = ['pedida', 'confirmada', 'recordada', 'atendida']
const STATE_TEXT: Record<SlipState, string> = {
  pedida: tx('La cliente reserva desde tu enlace'),
  confirmada: tx('Tú la confirmas con un toque (o se confirma sola)'),
  recordada: tx('El día antes le llega el recordatorio'),
  atendida: tx('Vino, cobraste y queda en su ficha'),
}

function Features() {
  const note = (n: (typeof NOTES)[number], i: number) => (
    <li key={n.title} data-reveal style={{ ['--i' as string]: i }} className="vm-slip vm-pin px-4 pb-4 pt-5" >
      <span className="flex items-center gap-2">
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--lacquer)] text-[var(--cream)]"><Ico name={n.icon} className="h-[18px] w-[18px]" /></span>
        <b className="text-base">{n.title}</b>
      </span>
      <p className="mt-2 text-sm text-[var(--ink-soft)]">{n.text}</p>
      {n.tag && <span className="mt-2 inline-block rounded-full bg-[var(--ink)] px-2.5 py-0.5 text-xs font-bold text-[var(--cream)]">{n.tag}</span>}
    </li>
  )
  return (
    <section id="funciones" className="vm-lacquer scroll-mt-16 px-4 py-20 sm:py-28">
      <div className="mx-auto max-w-6xl">
        <h2 className="vm-display max-w-3xl text-4xl text-[var(--cream)] sm:text-6xl">{tx('Todo lo de tu negocio, pegado a tu espejo')}</h2>
        <div className="mt-14 grid items-start gap-8 lg:grid-cols-[1fr_minmax(0,22rem)_1fr]">
          <ul className="grid gap-6 sm:grid-cols-2 lg:order-1 lg:grid-cols-1 lg:pt-6" style={{ ['--r' as string]: '-2deg' }}>{NOTES.slice(0, 3).map(note)}</ul>
          <div className="lg:order-2">
            <Frame lit={20} top={5} side={7} className="mx-auto max-w-[22rem] [--edge:26px] [--inset:38px]">
              <div className="vm-glass relative h-[30rem] overflow-hidden rounded-[14px]"><ScreenAgenda /></div>
            </Frame>
          </div>
          <ul className="grid gap-6 sm:grid-cols-2 lg:order-3 lg:grid-cols-1 lg:pt-20" style={{ ['--r' as string]: '2deg' }}>{NOTES.slice(3).map(note)}</ul>
        </div>

        {/* Cada cita, a la vista: sus estados, de pedida a atendida */}
        <h3 className="mt-24 text-2xl font-extrabold text-[var(--cream)]">{tx('Cada cita, a la vista: de pedida a atendida')}</h3>
        <ol className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {STATES.map((s, i) => (
            <li key={s} data-reveal style={{ ['--i' as string]: i }}>
              <Slip day={tx('Jue')} time="3:00 p.m." service={tx('Manicura')} name={tx('Ana M.')} state={s} rotate={i % 2 ? 2 : -2} className="w-full max-w-[15rem]" />
              <p className="mt-4 text-[var(--cream-soft)]">{STATE_TEXT[s]}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

/* ---- 6. Calculadora: cuánto dinero se escapa sin reservas online ---- */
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
    <section id="calculadora" className="vm-lacquer-deep scroll-mt-16 px-4 py-20 sm:py-28">
      <div className="mx-auto max-w-6xl">
        <h2 className="vm-display max-w-3xl text-4xl text-[var(--cream)] sm:text-6xl">{tx('¿Cuánto dinero se te escapa cada mes?')}</h2>
        <p className="mt-4 max-w-2xl text-lg text-[var(--cream-soft)]">{tx('Clientes que escribieron y no contestaste a tiempo, que no encontraron hueco o que reservaron en otro sitio.')}</p>
        <div ref={ref} className="mt-12 grid items-center gap-10 md:grid-cols-2">
          <div className="vm-glass space-y-8 rounded-[24px] p-7 sm:p-9">
            <label className="block">
              <span className="flex items-baseline justify-between gap-3 font-semibold">
                {tx('Clientes que pierdes por semana')} <b className="vm-display text-3xl text-[var(--lacquer)]">{lost}</b>
              </span>
              <input type="range" min={1} max={20} value={lost} onChange={(e) => setLost(Number(e.target.value))} className="mt-3 w-full" />
            </label>
            <label className="block">
              <span className="flex items-baseline justify-between gap-3 font-semibold">
                {tx('Precio medio de tu servicio')} <b className="vm-display text-3xl text-[var(--lacquer)]">{money(avg, PAY)}</b>
              </span>
              <input type="range" min={IS_INT ? 5 : 200} max={IS_INT ? 200 : 6000} step={IS_INT ? 5 : 100} value={avg} onChange={(e) => setAvg(Number(e.target.value))} className="mt-3 w-full" />
            </label>
          </div>
          <div>
            <p className="font-semibold text-[var(--cream-soft)]">{tx('Pierdes cada mes, más o menos')}</p>
            <p className="vm-display mt-1 text-6xl text-[var(--gold)] sm:text-7xl" aria-live="polite">{money(shownLoss, PAY)}</p>
            <p className="mt-5 text-lg text-[var(--cream-soft)]">
              {tx('Citora cuesta')} <b className="text-[var(--cream)]">{money(price, PAY)} {tx('al mes')}</b>{tx(': se paga sola con')}{' '}
              <b className="text-[var(--cream)]">{paysWith === 1 ? tx('una sola cita') : tx('{paysWith} citas', { paysWith })}</b> {tx('que antes se te escapaban.')}
            </p>
            <Link to="/crear" className="vm-cta mt-7 inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-7 font-bold">
              {tx('Dejar de perder clientes')}<Ico name="arrow" className="h-5 w-5" />
            </Link>
            <p className="mt-2 text-sm text-[var(--cream-soft)]">{tx('Pruébala')} {trial} {tx('días gratis')}</p>
          </div>
        </div>
      </div>
    </section>
  )
}

/* ---- 7. Precio: la lista de precios pegada al espejo ---- */
function Pricing({ price, teamPrice, basicPrice, trial }: { price: number; teamPrice: number; basicPrice: number; trial: number }) {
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
    <div className="flex h-full flex-col">
      <p className="text-sm font-semibold text-[var(--ink-soft)]">{p.who}</p>
      <p className="mt-1 text-xl font-extrabold">{p.name}</p>
      <p className="vm-display mt-2 text-5xl text-[var(--lacquer)]">{money(p.price, PAY)}</p>
      <p className="text-sm text-[var(--ink-soft)]">{tx('al mes · unos')} <b className="text-[var(--ink)]">{money(IS_INT ? Math.round((p.price / 30) * 100) / 100 : Math.round(p.price / 30), PAY)} {tx('al día')}</b></p>
      <ul className="mt-6 grid flex-1 content-start gap-2.5 text-sm">
        {p.items.map((name) => (
          <li key={name} className="flex items-start gap-2">
            <Ico name="check" className="mt-0.5 h-4 w-4 shrink-0 text-[var(--lacquer)]" />{name}
          </li>
        ))}
      </ul>
      <Link to="/crear" className={`mt-8 flex min-h-12 items-center justify-center gap-2 rounded-full font-bold ${p.highlight ? 'vm-cta' : 'bg-[var(--ink)] text-[var(--cream)] hover:opacity-90'}`}>
        {tx('Empezar')} {trial} {tx('días gratis')}<Ico name="arrow" className="h-5 w-5" />
      </Link>
    </div>
  )

  return (
    <section id="precio" className="vm-lacquer scroll-mt-16 px-4 py-20 sm:py-28">
      <div className="mx-auto max-w-6xl">
        <h2 className="vm-display max-w-3xl text-4xl text-[var(--cream)] sm:text-6xl">{IS_INT ? tx('Tres planes. Sin sorpresas.') : tx('Dos planes. Todo incluido.')}</h2>
        <p className="mt-4 max-w-2xl text-lg text-[var(--cream-soft)]">{tx('Sin módulos escondidos ni cobros sorpresa. Pruébalo {trial} días gratis con todo, equipo incluido.', { trial })}</p>
        <div className={`mt-14 grid items-stretch gap-8 ${IS_INT ? 'lg:grid-cols-3' : 'mx-auto max-w-4xl md:grid-cols-2'}`}>
          {plans.map((p, i) => (
            <div key={p.key} data-reveal style={{ ['--i' as string]: i }} className="h-full">
              {p.highlight ? (
                <Frame lit={18} top={5} side={7} className="h-full [--edge:24px] [--inset:34px]">
                  <div className="vm-glass h-full rounded-[14px] p-6 sm:p-7">{card(p)}</div>
                </Frame>
              ) : (
                <div className="vm-glass h-full rounded-[22px] p-6 sm:p-7">{card(p)}</div>
              )}
            </div>
          ))}
        </div>
        <div className="mt-10">
          <p className="font-semibold text-[var(--cream)]">{IS_INT ? tx('Y en todos los planes') : tx('Y en los dos planes también')}</p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {both.map((t) => <li key={t} className="rounded-full bg-white/10 px-3.5 py-1.5 text-sm font-semibold text-[var(--cream)]">{t}</li>)}
          </ul>
          <p className="mt-6 text-sm text-[var(--cream-soft)]">
            {tx('Sin tarjeta · Sin permanencia · Al acabar la prueba eliges el plan que te va mejor')} · {IS_INT ? tx('Pagas con PayPal o con tarjeta') : tx('Pagas por Transfermóvil o EnZona')}
          </p>
        </div>
      </div>
    </section>
  )
}

/* ---- 8. Preguntas ---- */
function Faq() {
  return (
    <section id="preguntas" className="vm-lacquer-deep scroll-mt-16 px-4 py-20 sm:py-28">
      <div className="mx-auto max-w-3xl">
        <h2 className="vm-display text-4xl text-[var(--cream)] sm:text-6xl">{tx('Lo que todos preguntan antes de empezar')}</h2>
        <div className="mt-10 divide-y divide-white/15 border-y border-white/15">
          {FAQ.map(([q, a]) => (
            <details key={q} className="group">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-4 text-lg font-bold text-[var(--cream)] [&::-webkit-details-marker]:hidden">
                {q}
                <span className="vm-bulb shrink-0 group-open:[background:radial-gradient(circle_at_40%_34%,#fff_0_20%,var(--bulb)_48%,var(--bulb-hot)_100%)] group-open:shadow-[0_0_14px_3px_rgb(255_214_120/0.6)]" aria-hidden />
              </summary>
              <p className="pb-6 pr-10 text-[var(--cream-soft)]">{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}

/* ---- 9. Llamada final: el espejo con todas las bombillas encendidas ---- */
function FinalCta({ trial }: { trial: number }) {
  return (
    <section className="vm-lacquer px-4 py-20 sm:py-28">
      <Frame lit={28} className="mx-auto max-w-4xl">
        <div className="vm-glass rounded-[16px] px-6 py-14 text-center sm:rounded-[20px] sm:py-20">
          <h2 className="vm-display mx-auto max-w-2xl text-4xl text-[var(--ink)] sm:text-6xl">{tx('Tu próxima cita puede reservarse sola esta noche')}</h2>
          <p className="mx-auto mt-5 max-w-xl text-lg text-[var(--ink-soft)]">{tx('En 5 minutos tienes tu app lista para compartir con tus clientes.')}</p>
          <Link to="/crear" className="vm-cta mt-9 inline-flex min-h-14 items-center gap-2 rounded-full px-9 text-lg font-bold">
            {tx('Crear mi app gratis')}<Ico name="arrow" />
          </Link>
          <p className="mt-4 text-sm text-[var(--ink-soft)]">{tx('{trial} días gratis · Sin tarjeta · Lista en 5 minutos', { trial })}</p>
        </div>
      </Frame>
    </section>
  )
}

function Footer() {
  const link = 'inline-flex min-h-10 items-center text-[var(--cream-soft)] transition hover:text-[var(--cream)]'
  return (
    <footer className="vm-lacquer-deep pb-28 pt-14 text-sm md:pb-12">
      <div className="mx-auto grid max-w-6xl grid-cols-2 gap-x-6 gap-y-10 px-4 sm:grid-cols-3 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
        <div className="col-span-2 sm:col-span-3 lg:col-span-1">
          <VanityLogo className="text-3xl text-[var(--cream)]" />
          <p className="mt-3 max-w-xs text-[var(--cream-soft)]">{IS_INT ? tx('La app de reservas para barberías, salones, uñas, spas y cualquier negocio que trabaje con citas.') : tx('La app de reservas para barberías, salones, uñas, spas y cualquier negocio que trabaje con citas en Cuba.')}</p>
        </div>
        <nav aria-label={tx('Producto')}>
          <p className="font-bold text-[var(--cream)]">{tx('Producto')}</p>
          <ul className="mt-2">{NAV.map((n) => <li key={n.id}><a href={`#${n.id}`} className={link}>{n.label}</a></li>)}</ul>
        </nav>
        <nav aria-label={tx('Tu cuenta')}>
          <p className="font-bold text-[var(--cream)]">{tx('Tu cuenta')}</p>
          <ul className="mt-2">
            <li><Link to="/crear" className={link}>{tx('Crear mi app')}</Link></li>
            <li><Link to="/entrar" className={link}>{tx('Entrar a mi panel')}</Link></li>
            {showApk() && <li><a href={APK_URL} download="Citora.apk" className={link}>{tx('App para Android')}</a></li>}
          </ul>
        </nav>
        <nav aria-label={tx('Legal')}>
          <p className="font-bold text-[var(--cream)]">{tx('Legal')}</p>
          <ul className="mt-2">
            <li><Link to="/terminos" className={link}>{tx('Términos de uso')}</Link></li>
            <li><Link to="/privacidad" className={link}>{tx('Privacidad')}</Link></li>
            {IS_INT && <li><Link to="/reembolsos" className={link}>{tx('Reembolsos')}</Link></li>}
            {IS_INT && <li><a href={`mailto:${SUPPORT_EMAIL}`} className={`${link} break-all`}>{SUPPORT_EMAIL}</a></li>}
          </ul>
        </nav>
      </div>
      <div className="mx-auto mt-12 flex max-w-6xl flex-col items-center justify-between gap-2 border-t border-white/10 px-4 pt-6 text-xs text-[var(--cream-soft)] sm:flex-row">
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
