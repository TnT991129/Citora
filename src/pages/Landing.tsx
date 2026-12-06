// Portada de Citora: «La jornada» (ver .impeccable/surfaces/src-pages-landing-tsx.md).
// La página es un día de trabajo de un negocio: cada sección es una hora, las citas caen solas en sus
// huecos y, al bajar, pasa el día de la luz de la mañana a la noche del cierre.
// Sin imágenes que descargar (todo es CSS y una sola familia de letra), para gastar pocos datos en Cuba.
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
import { AgendaClean, ChatChaos, Ico, Mark, ScreenAgenda, ScreenCreate, ScreenShare } from './landing/Demos'
import { useCountUp, useInView, useReveal } from './landing/motion'
import { ExampleTag, HeroDay, Hour, Tomorrow, clock } from './landing/Day'
import { SHOWCASE, TESTIMONIALS } from './landing/proof'
import { TypeIcon } from '../components/TypeIcon'
import './landing/landing.css'
import './landing/day.css'
import { t as tx } from '../lib/i18n'
import { LangSwitch } from '../components/LangSwitch'

const NAV = [
  { id: 'como-funciona', label: tx('Cómo funciona') },
  { id: 'funciones', label: tx('Funciones') },
  { id: 'calculadora', label: tx('Calculadora') },
  { id: 'precio', label: tx('Precio') },
  { id: 'preguntas', label: tx('Preguntas') },
]

/** Los tres pasos, con la hora a la que pasan en una misma mañana */
const STEPS = [
  { at: '9:00', title: tx('Crea tu app en 5 minutos'), text: tx('Eliges tu tipo de negocio y te damos los servicios, precios y horarios ya puestos. Solo ajustas lo tuyo: nombre, colores y logo. Sin saber nada de tecnología.'), screen: ScreenCreate },
  { at: '9:05', title: tx('Comparte tu enlace'), text: tx('Ponlo en tu estado de WhatsApp, en tu Instagram o mándalo por mensaje. Tus clientes reservan desde ahí, sin instalar nada y sin crearse una cuenta.'), screen: ScreenShare },
  { at: '9:30', title: tx('Las reservas llegan solas'), text: tx('Te avisa el móvil con cada cita nueva. Ves tu día de un vistazo, confirmas con un toque y Citora le recuerda la cita al cliente para que no falte.'), screen: () => <ScreenAgenda /> },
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
    // La portada es un día con su propia luz (mañana, tarde y noche): siempre en claro, también con el modo oscuro puesto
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

  // «Ahora»: la hora de la sección que se está viendo se pone en coral (y su enlace en la cabecera)
  useEffect(() => {
    if (!('IntersectionObserver' in window)) return
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(e.target.id || null)
      },
      { rootMargin: '-45% 0px -50% 0px' },
    )
    document.querySelectorAll('section[data-hour]').forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [])

  const trial = prices.trial_days ?? 5
  const price = IS_INT ? prices.int_basico ?? 12.99 : prices.basico
  // Las cifras solo se enseñan cuando dicen algo (y siempre las reales)
  const showStats = !!stats && stats.businesses >= 10 && stats.bookings >= 100

  return (
    <div ref={revealRef} className="lp dy min-h-dvh">
      <Header scrolled={scrolled} active={active} />
      <main>
        <Hero trial={trial} />
        <Proof stats={showStats ? stats : null} active={active} />
        <BeforeAfter active={active} />
        <HowItWorks active={active} />
        <Features active={active} />
        <Calculator price={price} trial={trial} active={active} />
        <Pricing price={price} basicPrice={prices.int_inicio ?? 7.99} teamPrice={IS_INT ? prices.int_ultra ?? 22.99 : prices.ultra || DEFAULT_TEAM_PRICE} trial={trial} active={active} />
        <Faq active={active} />
        <FinalCta trial={trial} active={active} />
      </main>
      <Footer />

      {/* Móvil: el botón de crear siempre a mano, al pasar la portada */}
      <div className="lp-sticky fixed inset-x-0 bottom-0 z-40 border-t border-[var(--line)] bg-[#fffaf4]/95 px-4 py-3 backdrop-blur safe-bottom md:hidden" data-show={showSticky ? '' : undefined}>
        <Link to="/crear" className="dy-cta flex min-h-12 w-full items-center justify-center gap-2 rounded-full py-3 font-bold">
          {tx('Crear mi app gratis')}<Ico name="arrow" className="h-5 w-5" />
        </Link>
        <p className="mt-1.5 text-center text-xs text-[var(--ink-3)]">{trial} {tx('días gratis · Sin tarjeta')}</p>
      </div>
    </div>
  )
}

/* ================================================================== */

function Logo({ className = '' }: { className?: string }) {
  return <span className={`dy-display ${className}`}>Citora<span className="text-[var(--coral)]">.</span></span>
}

function Header({ scrolled, active }: { scrolled: boolean; active: string | null }) {
  const [open, setOpen] = useState(false)
  const navLink = (n: (typeof NAV)[number], extra = '') => (
    <a
      key={n.id}
      href={`#${n.id}`}
      onClick={() => setOpen(false)}
      aria-current={active === n.id ? 'true' : undefined}
      className={`flex min-h-11 items-center gap-2 rounded-full px-3 text-sm font-semibold transition hover:text-[var(--ink)] ${active === n.id ? 'text-[var(--ink)]' : 'text-[var(--ink-2)]'} ${extra}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full transition ${active === n.id ? 'bg-[var(--coral)]' : 'bg-transparent'}`} aria-hidden />
      {n.label}
    </a>
  )
  return (
    <header className={`fixed inset-x-0 top-0 z-50 transition-[background,box-shadow] duration-300 ${scrolled || open ? 'bg-[#fffaf4]/90 shadow-[0_1px_0_var(--line),0_10px_24px_-18px_rgb(20_22_31/0.35)] backdrop-blur' : 'bg-transparent'}`}>
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5">
        <Link to="/" className="flex min-h-11 items-center text-[1.75rem]" aria-label="Citora"><Logo /></Link>
        <nav className="hidden items-center lg:flex" aria-label={tx('Secciones')}>{NAV.map((n) => navLink(n))}</nav>
        <div className="flex items-center gap-2">
          <LangSwitch className="hidden sm:flex" />
          <Link to="/entrar" className="dy-ghost flex min-h-11 items-center whitespace-nowrap rounded-full px-4 text-sm font-semibold">{tx('Entrar')}</Link>
          <Link to="/crear" className="dy-cta hidden min-h-11 items-center whitespace-nowrap rounded-full px-5 text-sm font-bold sm:flex">{tx('Crear mi app')}</Link>
          <button
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? tx('Cerrar menú') : tx('Abrir menú')}
            aria-expanded={open}
            className="flex h-11 w-11 items-center justify-center rounded-full text-[var(--ink)] hover:bg-black/5 lg:hidden"
          >
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>
      </div>
      {open && (
        <nav className="border-t border-[var(--line)] px-4 pb-4 pt-2 lg:hidden" aria-label={tx('Secciones')}>
          <div className="flex flex-col">
            {NAV.map((n) => navLink(n, 'text-base'))}
            <div className="flex items-center gap-2 px-1 pt-2">
              <LangSwitch />
              <Link to="/crear" className="dy-cta flex min-h-11 flex-1 items-center justify-center rounded-full px-5 text-sm font-bold">{tx('Crear mi app gratis')}</Link>
            </div>
          </div>
        </nav>
      )}
    </header>
  )
}

/* ---- 9:00 a 13:00 · La portada: la mañana de un negocio, con la reserva funcionando en su hueco libre ---- */
function Hero({ trial }: { trial: number }) {
  return (
    <section className="relative" aria-labelledby="portada-titulo">
      <div className="relative mx-auto max-w-6xl px-4 pb-16 pt-24 sm:pt-28 lg:min-h-[calc(7rem+var(--row)*8+5rem)]">
        <div className="relative z-10 lg:pl-[5.5rem] lg:pr-[30rem] lg:pt-4">
          <h1 id="portada-titulo" className="dy-display text-[3.3rem] sm:text-7xl lg:text-[5.6rem]">
            {tx('Tu agenda se')} <em>{tx('llena')}</em> {tx('sola.')}
          </h1>
          <p className="mt-6 max-w-[34rem] text-lg leading-relaxed text-[var(--ink-2)] sm:text-xl">
            {tx('Tu negocio tiene su propia app de reservas: tus clientes eligen servicio, día y hora desde un enlace, y a ti se te enciende el móvil con cada cita.')}
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
            <Link to="/crear" className="dy-cta inline-flex min-h-14 items-center justify-center gap-2 rounded-full px-8 text-lg font-bold">
              {tx('Crear mi app gratis')}<Ico name="arrow" />
            </Link>
            <p className="text-[var(--ink-2)]">
              {tx('¿Ya tienes cuenta?')} <Link to="/entrar" className="dy-link inline-flex min-h-11 items-center font-bold">{tx('Entrar')}</Link>
            </p>
          </div>
          <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium text-[var(--ink-2)]">
            {[tx('{trial} días gratis', { trial }), tx('Sin tarjeta'), tx('Lista en 5 minutos'), IS_INT ? tx('Pagas en USD') : tx('Pagas en CUP')].map((t) => (
              <li key={t} className="flex items-center gap-1.5"><Ico name="check" className="h-4 w-4 text-[var(--coral-ink)]" />{t}</li>
            ))}
          </ul>
          {showApk() && (
            <a href={APK_URL} download="Citora.apk" className="dy-ghost mt-6 inline-flex items-center gap-3 rounded-2xl px-4 py-3 text-left">
              <AndroidIcon className="h-7 w-7 shrink-0 text-[#3ddc84]" />
              <span>
                <span className="block font-bold">{tx('Descargar la app para Android')}</span>
                <span className="block text-xs text-[var(--ink-3)]">{tx('Para entrar a tu panel con un toque · 1,3 MB')}</span>
              </span>
            </a>
          )}
        </div>

        {/* El día: en pantallas anchas, las rayas de las horas cruzan toda la portada por detrás del texto */}
        <HeroDay className="mt-12 lg:absolute lg:inset-x-4 lg:top-28 lg:mt-0" />
      </div>
    </section>
  )
}

/* ---- 13:30 · Pruebas reales: cifras de la base de datos, palabras de dueños y negocios de verdad ---- */
function Proof({ stats, active }: { stats: { businesses: number; bookings: number } | null; active: string | null }) {
  const quotes = TESTIMONIALS.filter((q) => !q.market || q.market === MARKET)
  const shops = SHOWCASE.filter((s) => !s.market || s.market === MARKET)
  if (!stats && quotes.length === 0 && shops.length === 0) return null
  const fmt = (n: number) => new Intl.NumberFormat(IS_INT ? undefined : 'es-ES').format(n)
  return (
    <Hour id="pruebas" at="13:30" now={active === 'pruebas'} labelledBy="pruebas-titulo">
      <h2 id="pruebas-titulo" className="dy-display max-w-3xl text-4xl sm:text-6xl">{tx('Ya pasa en muchos negocios')}</h2>
      {stats && (
        <p className="mt-6 max-w-3xl text-xl leading-relaxed text-[var(--ink-2)] sm:text-2xl">
          {tx('Ya se han reservado')} <b className="dy-display dy-num text-[1.4em] text-[var(--ink)]">{fmt(stats.bookings)}</b> {tx('citas solas por internet, en')} <b className="dy-display dy-num text-[1.4em] text-[var(--ink)]">{fmt(stats.businesses)}</b> {tx('negocios abiertos ahora mismo.')}
        </p>
      )}
      {quotes.length > 0 && (
        <ul className="mt-12 grid gap-6 md:grid-cols-2">
          {quotes.map((q) => (
            <li key={q.name + q.business} data-reveal className="dy-paper rounded-[22px] p-6">
              <p className="dy-display text-2xl leading-snug">«{q.quote}»</p>
              <p className="mt-4 text-sm text-[var(--ink-3)]"><b className="text-[var(--ink)]">{q.name}</b> · {q.business}</p>
            </li>
          ))}
        </ul>
      )}
      {shops.length > 0 && (
        <div className="mt-12">
          <p className="font-semibold text-[var(--ink-2)]">{tx('Algunos negocios que reservan con Citora:')}</p>
          <ul className="mt-4 flex flex-wrap gap-3">
            {shops.map((s) => (
              <li key={s.slug}>
                <a href={`${MARKET === 'cu' ? '/cu/' : '/'}${s.slug}`} className="dy-paper flex min-h-11 items-center gap-3 rounded-full py-2 pl-2 pr-4 text-sm font-semibold transition hover:-translate-y-0.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--coral-tint)] text-[var(--coral-ink)]"><TypeIcon kind={s.kind} className="h-5 w-5" /></span>
                  {s.name}<span className="font-normal text-[var(--ink-3)]">· {s.place}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Hour>
  )
}

/* ---- 14:00 · Antes y ahora ---- */
function BeforeAfter({ active }: { active: string | null }) {
  return (
    <Hour id="antes" at="14:00" now={active === 'antes'} labelledBy="antes-titulo">
      <h2 id="antes-titulo" className="dy-display max-w-3xl text-4xl sm:text-6xl">{tx('Del caos de mensajes a una agenda que se llena sola')}</h2>
      <div className="mt-12 grid gap-8 md:grid-cols-2">
        <div data-reveal="left">
          <p className="text-lg font-bold">{tx('Sin Citora: contestas mensajes todo el día')}</p>
          <p className="mt-1 text-[var(--ink-2)]">{tx('Y aun así se te escapan clientes, se te cruzan citas y otros no vienen.')}</p>
          <div className="mt-5 rounded-[24px] bg-[#efece6] p-5 sm:p-6"><ChatChaos /></div>
        </div>
        <div data-reveal="right">
          <p className="text-lg font-bold">{tx('Con Citora: tus clientes reservan solos')}</p>
          <p className="mt-1 text-[var(--ink-2)]">{tx('Solo ven las horas libres, reciben su recordatorio y tú no escribes nada.')}</p>
          <div className="dy-paper mt-5 rounded-[24px] p-5 sm:p-6"><AgendaClean /></div>
        </div>
      </div>
    </Hour>
  )
}

/* ---- 15:00 · Cómo funciona: tres pasos en una misma mañana ---- */
function HowItWorks({ active }: { active: string | null }) {
  return (
    <Hour id="como-funciona" at="15:00" now={active === 'como-funciona'} labelledBy="como-titulo">
      <h2 id="como-titulo" className="dy-display max-w-3xl text-4xl sm:text-6xl">{tx('De cero a recibir reservas, hoy mismo')}</h2>
      <p className="mt-4 max-w-2xl text-lg text-[var(--ink-2)]">{tx('Una mañana cualquiera: a las 9 creas tu app y a las 9 y media ya te ha entrado la primera cita.')}</p>
      <ol className="relative mt-14 grid gap-14 md:grid-cols-3 md:gap-8">
        {/* La línea del tiempo que une los tres pasos */}
        <span aria-hidden className="absolute left-0 right-0 top-[0.7rem] hidden h-px bg-[var(--line)] md:block" />
        {STEPS.map((s, i) => {
          const c = clock(s.at)
          return (
            <li key={s.title} data-reveal style={{ ['--i' as string]: i }} className="relative">
              <p className="flex items-center gap-2.5">
                <span className="relative z-10 h-3 w-3 rounded-full bg-[var(--coral)] shadow-[0_0_0_5px_#fffdfa]" aria-hidden />
                <span className="dy-num text-sm font-extrabold text-[var(--coral-ink)]">{c.h} {c.p}</span>
              </p>
              <h3 className="mt-3 text-2xl font-extrabold">{s.title}</h3>
              <p className="mt-2 text-[var(--ink-2)]">{s.text}</p>
              <div className="dy-paper relative mt-6 h-[26rem] overflow-hidden rounded-[24px]">
                <s.screen />
                <ExampleTag />
              </div>
            </li>
          )
        })}
      </ol>
    </Hour>
  )
}

/* ---- 16:00 · Funciones: notas numeradas; cada número señala en la agenda lo que explica ---- */
const NOTES: { n: number; icon: string; title: string; text: string }[] = [
  { n: 1, icon: 'chart', title: tx('Sabes cuánto ganas'), text: tx('Ingresos, gastos y tus servicios estrella, sin sumar a mano.') },
  { n: 2, icon: 'card', title: tx('Ficha de clientes'), text: tx('Cuántas veces vino, cuánto gastó y tus notas privadas sobre cada uno.') },
  { n: 3, icon: 'bell', title: tx('Recordatorios automáticos'), text: tx('El día antes, tus clientes reciben el aviso de su cita. Menos ausencias.') },
  { n: 4, icon: 'phone', title: tx('Avisos de cada reserva'), text: tx('El móvil te suena con cada cita nueva. Tú solo la confirmas.') },
]
const MORE: { icon: string; title: string; text: string; tag?: string }[] = [
  { icon: 'users', title: tx('Tu equipo'), text: tx('Cada profesional con su agenda, sus servicios y su propio enlace. El cliente elige con quién.'), tag: tx('Plan Equipo') },
  { icon: 'ticket', title: tx('Cupones y bonos'), text: tx('Promociones y paquetes de sesiones para que vuelvan más seguido.') },
  { icon: 'star', title: tx('Opiniones y galería'), text: tx('Tus mejores fotos y lo que dicen tus clientes, en tu propia web.') },
]

type State = 'pedida' | 'confirmada' | 'recordada' | 'atendida'
const STATES: { s: State; label: string; when: string; at: string; text: string }[] = [
  { s: 'pedida', label: tx('Pedida'), when: tx('Lun'), at: '20:14', text: tx('La cliente reserva desde tu enlace') },
  { s: 'confirmada', label: tx('Confirmada'), when: tx('Lun'), at: '20:15', text: tx('Tú la confirmas con un toque (o se confirma sola)') },
  { s: 'recordada', label: tx('Recordada'), when: tx('Mar'), at: '10:00', text: tx('El día antes le llega el recordatorio') },
  { s: 'atendida', label: tx('Atendida'), when: tx('Mié'), at: '11:00', text: tx('Vino, cobraste y queda en su ficha') },
]

function Features({ active }: { active: string | null }) {
  // side: de qué lado de la agenda va la nota (en pantallas anchas lleva un hilo hasta ella)
  const note = (n: (typeof NOTES)[number], side: 'left' | 'right') => (
    <li key={n.title} data-reveal style={{ ['--i' as string]: n.n }} className="dy-paper relative rounded-[18px] p-4">
      <span aria-hidden className={`absolute top-1/2 hidden w-8 border-t-2 border-dashed border-[var(--coral)] lg:block ${side === 'left' ? '-right-8' : '-left-8'}`} />
      <span className="flex items-center gap-2.5">
        <Mark n={n.n} big />
        <b className="text-base">{n.title}</b>
        <Ico name={n.icon} className="ml-auto h-5 w-5 shrink-0 text-[var(--ink-3)]" />
      </span>
      <p className="mt-2 text-sm text-[var(--ink-2)]">{n.text}</p>
    </li>
  )
  return (
    <Hour id="funciones" at="16:00" now={active === 'funciones'} labelledBy="funciones-titulo">
      <h2 id="funciones-titulo" className="dy-display max-w-3xl text-4xl sm:text-6xl">{tx('Todo tu negocio, en tu agenda')}</h2>
      <div className="mt-14 grid items-start gap-8 lg:grid-cols-[1fr_minmax(0,21rem)_1fr]">
        <div className="lg:order-2">
          <div className="dy-paper relative mx-auto h-[24.5rem] max-w-[21rem] overflow-hidden rounded-[28px]">
            <ScreenAgenda marks />
            <ExampleTag />
          </div>
        </div>
        <ul className="grid gap-5 sm:grid-cols-2 lg:order-1 lg:grid-cols-1 lg:pt-8">{NOTES.slice(0, 2).map((n) => note(n, 'left'))}</ul>
        <ul className="grid gap-5 sm:grid-cols-2 lg:order-3 lg:grid-cols-1 lg:pt-32">{NOTES.slice(2).map((n) => note(n, 'right'))}</ul>
      </div>

      {/* Lo que no cabe en la agenda de hoy: una sola lista, no más tarjetas iguales */}
      <div data-reveal className="mt-16 border-t border-[var(--line)] pt-8">
        <h3 className="dy-display text-3xl">{tx('Y además')}</h3>
        <ul className="mt-5 grid gap-x-10 gap-y-6 md:grid-cols-3">
          {MORE.map((m) => (
            <li key={m.title}>
              <span className="flex items-center gap-2 font-bold"><Ico name={m.icon} className="h-5 w-5 text-[var(--coral-ink)]" />{m.title}</span>
              <p className="mt-1 text-sm text-[var(--ink-2)]">{m.text}</p>
              {m.tag && <span className="mt-2 inline-block rounded-full bg-[var(--ink)] px-2.5 py-0.5 text-xs font-bold text-white">{m.tag}</span>}
            </li>
          ))}
        </ul>
      </div>

      {/* Una cita, de pedida a atendida, en su propia línea del tiempo */}
      <h3 className="mt-20 text-2xl font-extrabold">{tx('Cada cita, a la vista: de pedida a atendida')}</h3>
      <ol className="relative mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
        <span aria-hidden className="absolute left-0 right-0 top-[0.7rem] hidden h-px bg-[var(--line)] lg:block" />
        {STATES.map((s, i) => {
          const c = clock(s.at)
          return (
            <li key={s.s} data-reveal style={{ ['--i' as string]: i }} className="relative">
              <p className="flex items-center gap-2.5">
                <span className="relative z-10 h-3 w-3 rounded-full bg-[var(--ink)] shadow-[0_0_0_5px_#fffaf5]" aria-hidden />
                <span className="dy-num text-sm font-bold text-[var(--ink-3)]">{s.when} · {c.h} {c.p}</span>
              </p>
              <span className={`dy-state dy-state-${s.s} mt-3`}>{s.label}</span>
              <p className="mt-2 text-[var(--ink-2)]">{s.text}</p>
            </li>
          )
        })}
      </ol>
    </Hour>
  )
}

/* ---- 17:00 · Calculadora: cuánto dinero se escapa sin reservas online ---- */
function Calculator({ price, trial, active }: { price: number; trial: number; active: string | null }) {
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
    <Hour id="calculadora" at="17:00" now={active === 'calculadora'} labelledBy="calc-titulo">
      <h2 id="calc-titulo" className="dy-display max-w-3xl text-4xl sm:text-6xl">{tx('¿Cuánto dinero se te escapa cada mes?')}</h2>
      <p className="mt-4 max-w-2xl text-lg text-[var(--ink-2)]">{tx('Clientes que escribieron y no contestaste a tiempo, que no encontraron hueco o que reservaron en otro sitio.')}</p>
      <div ref={ref} className="mt-12 grid items-center gap-10 md:grid-cols-2">
        <div className="dy-paper space-y-8 rounded-[24px] p-7 sm:p-9">
          <label className="block">
            <span className="flex items-baseline justify-between gap-3 font-semibold">
              {tx('Clientes que pierdes por semana')} <b className="dy-display dy-num text-3xl">{lost}</b>
            </span>
            <input type="range" min={1} max={20} value={lost} onChange={(e) => setLost(Number(e.target.value))} className="mt-3 w-full" />
          </label>
          <label className="block">
            <span className="flex items-baseline justify-between gap-3 font-semibold">
              {tx('Precio medio de tu servicio')} <b className="dy-display dy-num text-3xl">{money(avg, PAY)}</b>
            </span>
            <input type="range" min={IS_INT ? 5 : 200} max={IS_INT ? 200 : 6000} step={IS_INT ? 5 : 100} value={avg} onChange={(e) => setAvg(Number(e.target.value))} className="mt-3 w-full" />
          </label>
        </div>
        <div>
          <p className="font-semibold text-[var(--ink-2)]">{tx('Pierdes cada mes, más o menos')}</p>
          <p className="dy-display dy-num mt-1 text-6xl text-[var(--coral-ink)] sm:text-7xl" aria-live="polite">{money(shownLoss, PAY)}</p>
          <p className="mt-5 text-lg text-[var(--ink-2)]">
            {tx('Citora cuesta')} <b className="text-[var(--ink)]">{money(price, PAY)} {tx('al mes')}</b>{tx(': se paga sola con')}{' '}
            <b className="text-[var(--ink)]">{paysWith === 1 ? tx('una sola cita') : tx('{paysWith} citas', { paysWith })}</b> {tx('que antes se te escapaban.')}
          </p>
          <Link to="/crear" className="dy-cta mt-7 inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-7 font-bold">
            {tx('Dejar de perder clientes')}<Ico name="arrow" className="h-5 w-5" />
          </Link>
          <p className="mt-2 text-sm text-[var(--ink-3)]">{tx('Pruébala')} {trial} {tx('días gratis')}</p>
        </div>
      </div>
    </Hour>
  )
}

/* ---- 18:00 · Precio ---- */
function Pricing({ price, teamPrice, basicPrice, trial, active }: { price: number; teamPrice: number; basicPrice: number; trial: number; active: string | null }) {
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
    <Hour id="precio" at="18:00" now={active === 'precio'} labelledBy="precio-titulo">
      <h2 id="precio-titulo" className="dy-display max-w-3xl text-4xl sm:text-6xl">{IS_INT ? tx('Tres planes. Sin sorpresas.') : tx('Dos planes. Todo incluido.')}</h2>
      <p className="mt-4 max-w-2xl text-lg text-[var(--ink-2)]">{tx('Sin módulos escondidos ni cobros sorpresa. Pruébalo {trial} días gratis con todo, equipo incluido.', { trial })}</p>
      <div className={`mt-14 grid items-stretch gap-6 ${IS_INT ? 'lg:grid-cols-3' : 'max-w-4xl md:grid-cols-2'}`}>
        {plans.map((p, i) => (
          <div
            key={p.key}
            data-reveal
            style={{ ['--i' as string]: i }}
            className={`flex h-full flex-col rounded-[26px] p-7 ${p.highlight ? 'bg-[var(--ink)] text-white shadow-[0_30px_60px_-30px_rgb(20_22_31/0.8)]' : 'dy-paper'}`}
          >
            <p className="dy-display text-3xl">{p.name}</p>
            <p className={`mt-1 text-sm ${p.highlight ? 'text-[#c9cad6]' : 'text-[var(--ink-3)]'}`}>{p.who}</p>
            <p className="dy-display dy-num mt-5 text-5xl">{money(p.price, PAY)}</p>
            <p className={`text-sm ${p.highlight ? 'text-[#c9cad6]' : 'text-[var(--ink-3)]'}`}>
              {tx('al mes · unos')} <b className={p.highlight ? 'text-white' : 'text-[var(--ink)]'}>{money(IS_INT ? Math.round((p.price / 30) * 100) / 100 : Math.round(p.price / 30), PAY)} {tx('al día')}</b>
            </p>
            <ul className="mt-6 grid flex-1 content-start gap-2.5 text-sm">
              {p.items.map((name) => (
                <li key={name} className="flex items-start gap-2">
                  <Ico name="check" className={`mt-0.5 h-4 w-4 shrink-0 ${p.highlight ? 'text-[#ff8a6b]' : 'text-[var(--coral-ink)]'}`} />{name}
                </li>
              ))}
            </ul>
            <Link to="/crear" className={`mt-8 flex min-h-12 items-center justify-center gap-2 rounded-full font-bold ${p.highlight ? 'dy-cta-coral' : 'dy-cta'}`}>
              {tx('Empezar')} {trial} {tx('días gratis')}<Ico name="arrow" className="h-5 w-5" />
            </Link>
          </div>
        ))}
      </div>
      <div className="mt-10">
        <p className="font-semibold">{IS_INT ? tx('Y en todos los planes') : tx('Y en los dos planes también')}</p>
        <ul className="mt-3 flex flex-wrap gap-2">
          {both.map((t) => <li key={t} className="rounded-full bg-white px-3.5 py-1.5 text-sm font-semibold shadow-[0_0_0_1px_var(--line)]">{t}</li>)}
        </ul>
        <p className="mt-6 text-sm text-[var(--ink-3)]">
          {tx('Sin tarjeta · Sin permanencia · Al acabar la prueba eliges el plan que te va mejor')} · {IS_INT ? tx('Pagas con PayPal o con tarjeta') : tx('Pagas por Transfermóvil o EnZona')}
        </p>
      </div>
    </Hour>
  )
}

/* ---- 19:00 · Preguntas ---- */
function Faq({ active }: { active: string | null }) {
  return (
    <Hour id="preguntas" at="19:00" now={active === 'preguntas'} labelledBy="preguntas-titulo">
      <div className="max-w-3xl">
        <h2 id="preguntas-titulo" className="dy-display text-4xl sm:text-6xl">{tx('Lo que todos preguntan antes de empezar')}</h2>
        <div className="mt-10 divide-y divide-[var(--line)] border-y border-[var(--line)]">
          {FAQ.map(([q, a]) => (
            <details key={q} className="group">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-4 text-lg font-bold [&::-webkit-details-marker]:hidden">
                {q}
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white shadow-[0_0_0_1px_var(--line)] transition group-open:rotate-45 group-open:bg-[var(--coral)]" aria-hidden>
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
                </span>
              </summary>
              <p className="pb-6 pr-10 text-[var(--ink-2)]">{a}</p>
            </details>
          ))}
        </div>
      </div>
    </Hour>
  )
}

/* ---- 21:00 · La noche: cierras, y el día de mañana se va llenando solo ---- */
function FinalCta({ trial, active }: { trial: number; active: string | null }) {
  const { ref, inView } = useInView<HTMLDivElement>('-15% 0px')
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    if (inView) setSeen(true)
  }, [inView])
  return (
    <div className="dy-dusk pt-24 sm:pt-32">
      <Hour id="noche" at="21:00" night now={active === 'noche'} labelledBy="noche-titulo">
        <div ref={ref} className="text-center">
          <h2 id="noche-titulo" className="dy-display mx-auto max-w-3xl text-5xl sm:text-7xl">
            {tx('Tu próxima cita puede reservarse')} <em>{tx('sola esta noche')}</em>
          </h2>
          <p className="mx-auto mt-6 max-w-xl text-lg text-[var(--moon-2)]">{tx('Cierras, te vas a casa, y mañana ya tiene citas. En 5 minutos tienes tu app lista para compartir.')}</p>
          <div className="mt-10"><Tomorrow shown={seen} /></div>
          <Link to="/crear" className="dy-cta-coral mt-10 inline-flex min-h-14 items-center gap-2 rounded-full px-9 text-lg font-bold">
            {tx('Crear mi app gratis')}<Ico name="arrow" />
          </Link>
          <p className="mt-4 text-sm text-[var(--moon-2)]">{tx('{trial} días gratis · Sin tarjeta · Lista en 5 minutos', { trial })}</p>
        </div>
      </Hour>
    </div>
  )
}

function Footer() {
  const link = 'inline-flex min-h-11 items-center text-[var(--moon-2)] transition hover:text-[var(--moon)]'
  return (
    <footer className="dy-night bg-[var(--night-2)] pb-28 pt-14 text-sm md:pb-12">
      <div className="mx-auto grid max-w-6xl grid-cols-2 gap-x-6 gap-y-10 px-4 sm:grid-cols-3 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
        <div className="col-span-2 sm:col-span-3 lg:col-span-1">
          <Logo className="text-3xl" />
          <p className="mt-3 max-w-xs text-[var(--moon-2)]">{IS_INT ? tx('La app de reservas para barberías, salones, uñas, spas y cualquier negocio que trabaje con citas.') : tx('La app de reservas para barberías, salones, uñas, spas y cualquier negocio que trabaje con citas en Cuba.')}</p>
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
      <div className="mx-auto mt-12 flex max-w-6xl flex-col items-center justify-between gap-2 border-t border-white/10 px-4 pt-6 text-xs text-[var(--moon-2)] sm:flex-row">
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
