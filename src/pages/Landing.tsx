// Portada de Citora, versión «premium» (prueba): mucho blanco, una sola palabra enorme, el producto encima
// del título con luz de estudio y sombra real, datos en las esquinas, una barra de vidrio y un solo
// movimiento (el móvil que flota despacio). Sin flechas en los botones, sin puntos entre palabras, sin
// rótulos sobre los títulos, sin cursivas, sin tarjetas, sin iconos de adorno, sin secciones numeradas
// y sin nada que aparezca al bajar.
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { track } from '../lib/analytics'
import { setBrandColor } from '../lib/brand'
import { money } from '../lib/format'
import { approx, visitorCurrency } from '../lib/fx'
import { DEFAULT_PRICE, DEFAULT_TEAM_PRICE, PLANS } from '../lib/plans'
import { supabase } from '../lib/supabase'
import { IS_INT } from '../lib/market'
import { SUPPORT_EMAIL, SUPPORT_WHATSAPP } from '../lib/legal'
import { waLink } from '../lib/whatsapp'
import { isAndroid, isStandalone } from '../lib/pwa'
import type { Prices } from '../lib/types'
import { Phone, ScreenAgenda } from './landing/Demos'
import faqData from './landing/faq.json'
import topicsData from './landing/topics.json'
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

const STEPS = [
  { title: tx('Crea tu app en 5 minutos'), text: tx('Eliges tu tipo de negocio y te damos los servicios, precios y horarios ya puestos. Solo ajustas lo tuyo: nombre, colores y logo. Sin saber nada de tecnología.') },
  { title: tx('Comparte tu enlace'), text: tx('Ponlo en tu estado de WhatsApp, en tu Instagram o mándalo por mensaje. Tus clientes reservan desde ahí, sin instalar nada y sin crearse una cuenta.') },
  { title: tx('Las reservas llegan solas'), text: tx('Te avisa el móvil con cada cita nueva. Ves tu día de un vistazo, confirmas con un toque y Citora le recuerda la cita al cliente para que no falte.') },
]

const FEATURES = [
  [tx('Tu agenda, siempre al día'), tx('Las reservas entran solas en tu calendario. Confirmas con un toque y ves tu día de un vistazo.')],
  [tx('Recordatorios automáticos'), tx('El día antes, tus clientes reciben el aviso de su cita. Menos ausencias.')],
  [tx('Sabes cuánto ganas'), tx('Ingresos, gastos y tus servicios estrella, sin sumar a mano.')],
  [tx('Reservas a cualquier hora'), tx('Tu web no cierra: tus clientes reservan de noche, en fin de semana o mientras atiendes.')],
  [tx('Opiniones y galería'), tx('Tus mejores fotos y lo que dicen tus clientes, en tu propia web.')],
  [tx('Tu equipo'), tx('Cada profesional con su agenda, sus servicios y su propio enlace. El cliente elige con quién.')],
  [tx('Cupones y bonos'), tx('Promociones y paquetes de sesiones para que vuelvan más seguido.')],
  [tx('Tu web con tu marca'), tx('Tu logo, tus colores y tu enlace propio. Tus clientes reservan en tu web, no en la de otro.')],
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

/** Botón principal: tinta, redondo, sin flecha ni brillo */
const BTN = 'inline-flex min-h-14 items-center justify-center rounded-full bg-slate-900 px-8 text-[1.05rem] font-semibold text-white transition-colors hover:bg-slate-700'

export default function Landing() {
  const [prices, setPrices] = useState<Prices>({ basico: DEFAULT_PRICE, plus: DEFAULT_PRICE, ultra: DEFAULT_TEAM_PRICE, trial_days: 5 })

  useEffect(() => {
    setBrandColor(null)
    document.title = tx('Citora · La app de reservas de tu negocio')
    track('visita', { page: 'portada' })
    supabase.rpc('get_public_prices').then(({ data }) => data && setPrices(data as Prices))
  }, [])

  const trial = prices.trial_days ?? 5
  const price = IS_INT ? prices.int_basico ?? 12.99 : prices.basico
  const basicPrice = prices.int_inicio ?? 7.99
  const teamPrice = IS_INT ? prices.int_ultra ?? 22.99 : prices.ultra || DEFAULT_TEAM_PRICE

  return (
    <div className="lp lp-pr min-h-dvh">
      <a href="#contenido" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-[60] focus:rounded-xl focus:bg-slate-900 focus:px-4 focus:py-3 focus:font-bold focus:text-white">{tx('Saltar al contenido')}</a>
      <GlassBar trial={trial} />
      <main id="contenido" tabIndex={-1} className="outline-none">
        <Hero trial={trial} from={IS_INT ? basicPrice : price} />
        <Statement />
        <HowItWorks />
        <Features />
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

function Logo({ className = '' }: { className?: string }) {
  return <span className={`lp-h ${className}`}>Citora<span className="text-[#f0532e]">.</span></span>
}

/** Título de sección: grande y solo (sin rótulo encima) */
function Title({ id, children, center }: { id?: string; children: string; center?: boolean }) {
  return <h2 id={id} className={`lp-h max-w-3xl text-4xl sm:text-[3.4rem] ${center ? 'mx-auto text-center' : ''}`}>{children}</h2>
}

/** La única barra: de vidrio, flotando arriba. El logo, entrar y empezar; nada más */
function GlassBar({ trial }: { trial: number }) {
  return (
    <header className="fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:pt-4">
      <div className="lp-glass mx-auto flex max-w-3xl items-center justify-between gap-2 rounded-full py-1.5 pl-5 pr-1.5">
        <Link to="/" className="flex min-h-11 items-center text-xl" aria-label="Citora"><Logo /></Link>
        <div className="flex items-center gap-1">
          <Link to="/entrar" className="flex min-h-11 items-center whitespace-nowrap rounded-full px-4 text-sm font-semibold text-slate-700 transition-colors hover:text-slate-900">{tx('Entrar')}</Link>
          <Link to="/crear" className="flex min-h-11 items-center whitespace-nowrap rounded-full bg-slate-900 px-5 text-sm font-semibold text-white transition-colors hover:bg-slate-700">
            <span className="sm:hidden">{tx('Crear mi app')}</span>
            <span className="hidden sm:inline">{tx('Empieza tus {trial} días gratis', { trial })}</span>
          </Link>
        </div>
      </div>
    </header>
  )
}

/** Un dato para una esquina: la cifra y lo que significa, en dos líneas */
function Corner({ value, label, className = '' }: { value: string; label: string; className?: string }) {
  return (
    <p className={`text-sm leading-snug ${className}`}>
      <span className="block font-semibold text-slate-900">{value}</span>
      <span className="block text-slate-600">{label}</span>
    </p>
  )
}

/* ---- Portada: el producto en la luz de estudio, encima de una palabra enorme ---- */
function Hero({ trial, from }: { trial: number; from: number }) {
  return (
    <section className="lp-studio relative overflow-hidden px-4 pb-10 pt-24 sm:pb-14 sm:pt-24" aria-labelledby="portada-titulo">
      {/* Datos en las esquinas (en pantallas anchas, las cuatro) */}
      <Corner value={tx('Reservas online')} label={tx('las 24 horas')} className="absolute left-8 top-28 hidden lg:block" />
      <Corner value={tx('Lista en 5 minutos')} label={tx('sin saber de tecnología')} className="absolute right-8 top-28 hidden text-right lg:block" />

      <div className="relative mx-auto flex max-w-6xl flex-col items-center text-center">
        {/* El producto: el móvil del dueño con su agenda del día, encima del título */}
        <div className="-mb-[127px] origin-top scale-[0.76] sm:-mb-[190px] sm:scale-[0.66]" aria-hidden>
          <div className="lp-device">
            <Phone>
              <ScreenAgenda full />
              <span className="lp-glare" />
            </Phone>
          </div>
          <div className="lp-contact" />
        </div>

        <h1 id="portada-titulo" className="relative">
          <span className="lp-giant block text-slate-900">Citora</span>
          <span className="mt-4 block text-2xl font-semibold tracking-tight text-slate-900 sm:text-[2rem]">{tx('Tu agenda se llena sola')}</span>
        </h1>
        <div className="mt-9 flex flex-col items-center gap-5 sm:flex-row">
          <Link to="/crear" className={BTN}>{tx('Empieza tus {trial} días gratis', { trial })}</Link>
          <a href="#como-funciona" className="inline-flex min-h-11 items-center font-semibold text-slate-900 underline decoration-slate-300 decoration-1 underline-offset-[6px] transition-colors hover:decoration-slate-900">{tx('Ver cómo funciona')}</a>
        </div>
        {showApk() && (
          <a href={APK_URL} download="Citora.apk" className="mt-6 inline-flex min-h-11 items-center text-sm font-semibold text-slate-700 underline decoration-slate-300 underline-offset-4">
            {tx('Descargar la app para Android')}
          </a>
        )}
      </div>

      {/* Las dos de abajo: también en el móvil */}
      <div className="relative mx-auto mt-14 flex max-w-6xl justify-between gap-6 text-left lg:absolute lg:inset-x-8 lg:bottom-10 lg:mt-0 lg:max-w-none">
        <Corner value={tx('{trial} días gratis', { trial })} label={tx('Sin tarjeta')} />
        <Corner value={`${tx('Desde')} ${pay(from)}`} label={tx('al mes')} className="text-right" />
      </div>
    </section>
  )
}

/* ---- Lo que hace, en una frase; y para quién ---- */
function Statement() {
  return (
    <section className="px-4 py-28 sm:py-40" aria-label={tx('Lo que hace Citora por ti')}>
      <div className="mx-auto max-w-4xl">
        <p className="lp-h text-3xl leading-[1.12] sm:text-5xl">{tx('Tus clientes reservan solos, a cualquier hora, desde un enlace. Tú solo atiendes.')}</p>
        <p className="mt-10 max-w-2xl text-lg leading-relaxed text-slate-600">{tx('Tu negocio tiene su propia app de reservas: tus clientes eligen servicio, día y hora desde un enlace, y a ti se te enciende el móvil con cada cita.')}</p>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-slate-600">{tx('Para barberías, peluquerías, uñas, cejas y pestañas, spa y masajes, maquillaje, tatuajes y consultas.')}</p>
      </div>
    </section>
  )
}

/* ---- Cómo funciona: tres columnas de texto, sin números ---- */
function HowItWorks() {
  return (
    <section id="como-funciona" className="scroll-mt-24 px-4 py-28 sm:py-36" aria-labelledby="como-titulo">
      <div className="mx-auto max-w-6xl">
        <Title id="como-titulo">{tx('De cero a recibir reservas, hoy mismo')}</Title>
        <ol className="mt-20 grid gap-14 md:grid-cols-3 md:gap-10">
          {STEPS.map((s) => (
            <li key={s.title} className="border-t border-slate-200 pt-7">
              <h3 className="text-xl font-semibold tracking-tight">{s.title}</h3>
              <p className="mt-3 leading-relaxed text-slate-600">{s.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

/* ---- Funciones: una lista limpia, sin tarjetas ni iconos ---- */
function Features() {
  return (
    <section id="funciones" className="scroll-mt-24 px-4 py-28 sm:py-36" aria-labelledby="funciones-titulo">
      <div className="mx-auto grid max-w-6xl gap-16 lg:grid-cols-[0.9fr_1.1fr]">
        <div>
          <Title id="funciones-titulo">{tx('Todo lo que tu negocio necesita, en un solo sitio')}</Title>
          <p className="mt-6 max-w-md text-lg leading-relaxed text-slate-600">{tx('Tu agenda, tus clientes, tus cobros y tu web. Sin hojas de cálculo ni libretas.')}</p>
        </div>
        <dl className="grid gap-x-10 sm:grid-cols-2">
          {FEATURES.map(([title, text]) => (
            <div key={title} className="border-t border-slate-200 py-6">
              <dt className="font-semibold">{title}</dt>
              <dd className="mt-1.5 text-slate-600">{text}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}

/* ---- Calculadora: cuánto dinero se escapa sin reservas online ---- */
function Calculator({ price, trial }: { price: number; trial: number }) {
  const [lost, setLost] = useState(4)
  const [avg, setAvg] = useState(IS_INT ? 30 : 1200)
  const monthly = Math.round(lost * avg * 4.3)
  const paysWith = Math.max(1, Math.ceil(price / Math.max(1, avg)))

  return (
    <section id="calculadora" className="scroll-mt-24 px-4 py-28 sm:py-36" aria-labelledby="calc-titulo">
      <div className="mx-auto max-w-6xl">
        <Title id="calc-titulo">{tx('¿Cuánto dinero se te escapa cada mes?')}</Title>
        <p className="mt-6 max-w-2xl text-lg leading-relaxed text-slate-600">{tx('Clientes que escribieron y no contestaste a tiempo, que no encontraron hueco o que reservaron en otro sitio.')}</p>
        <div className="mt-20 grid items-end gap-16 lg:grid-cols-2">
          <div className="space-y-12">
            <label className="block">
              <span className="flex items-baseline justify-between gap-3 font-semibold">
                {tx('Clientes que pierdes por semana')} <b className="lp-num text-2xl font-semibold">{lost}</b>
              </span>
              <input type="range" min={1} max={20} value={lost} onChange={(e) => setLost(Number(e.target.value))} className="mt-5 w-full" />
            </label>
            <label className="block">
              <span className="flex items-baseline justify-between gap-3 font-semibold">
                {tx('Precio medio de tu servicio')} <b className="lp-num text-2xl font-semibold">{money(avg, PAY)}</b>
              </span>
              <input type="range" min={IS_INT ? 5 : 200} max={IS_INT ? 200 : 6000} step={IS_INT ? 5 : 100} value={avg} onChange={(e) => setAvg(Number(e.target.value))} className="mt-5 w-full" />
            </label>
          </div>
          <div>
            <p className="text-slate-600">{tx('Pierdes cada mes, más o menos')}</p>
            <p className="lp-h lp-num mt-2 text-6xl sm:text-8xl" aria-live="polite">{money(monthly, PAY)}</p>
            <p className="mt-6 max-w-md text-lg leading-relaxed text-slate-600">
              {tx('Citora cuesta')} <b className="text-slate-900">{pay(price)} {tx('al mes')}</b>{tx(': se paga sola con')}{' '}
              <b className="text-slate-900">{paysWith === 1 ? tx('una sola cita') : tx('{paysWith} citas', { paysWith })}</b> {tx('que antes se te escapaban.')}
            </p>
            <Link to="/crear" className={`${BTN} mt-9`}>{tx('Empieza tus {trial} días gratis', { trial })}</Link>
          </div>
        </div>
      </div>
    </section>
  )
}

/* ---- Precio: columnas separadas por un filo, sin tarjetas ---- */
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

  return (
    <section id="precio" className="scroll-mt-24 px-4 py-28 sm:py-36" aria-labelledby="precio-titulo">
      <div className="mx-auto max-w-6xl">
        <Title id="precio-titulo" center>{IS_INT ? tx('Tres planes. Sin sorpresas.') : tx('Dos planes. Todo incluido.')}</Title>
        <p className="mx-auto mt-6 max-w-2xl text-center text-lg leading-relaxed text-slate-600">{tx('Sin módulos escondidos ni cobros sorpresa. Pruébalo {trial} días gratis con todo, equipo incluido.', { trial })}</p>
        <div className={`mx-auto mt-20 grid gap-14 md:gap-0 ${IS_INT ? 'md:grid-cols-3' : 'max-w-4xl md:grid-cols-2'}`}>
          {plans.map((p, i) => (
            <div key={p.key} className={`flex flex-col md:px-9 ${i > 0 ? 'md:border-l md:border-slate-200' : 'md:pl-0'} ${i === plans.length - 1 ? 'md:pr-0' : ''}`}>
              <div className={`border-t-2 pt-7 ${p.highlight ? 'border-[#f0532e]' : 'border-slate-900'}`}>
                <h3 className="text-2xl font-semibold tracking-tight">{p.name}</h3>
                <p className="mt-1 text-slate-600">{p.who}</p>
              </div>
              <p className="lp-h lp-num mt-8 text-5xl">{pay(p.price)}</p>
              <p className="mt-2 text-sm text-slate-600">
                {tx('al mes, unos')} {pay(IS_INT ? Math.round((p.price / 30) * 100) / 100 : Math.round(p.price / 30))} {tx('al día')}
              </p>
              {local(p.price) && <p className="mt-1 text-sm text-slate-600">{tx('unos {v} al mes', { v: local(p.price) })}</p>}
              <ul className="mt-8 flex-1 space-y-3 text-[15px] text-slate-700">
                {p.items.map((name) => <li key={name}>{name}</li>)}
              </ul>
              <Link to="/crear" className={`mt-10 inline-flex min-h-12 items-center justify-center rounded-full px-6 font-semibold transition-colors ${p.highlight ? 'bg-slate-900 text-white hover:bg-slate-700' : 'text-slate-900 ring-1 ring-slate-300 hover:ring-slate-900'}`}>
                {tx('Empieza tus {trial} días gratis', { trial })}
              </Link>
            </div>
          ))}
        </div>
        <div className="mx-auto mt-20 max-w-3xl space-y-3 text-center text-slate-600">
          <p>{IS_INT ? tx('Y en todos los planes') : tx('Y en los dos planes también')}: {both.join(', ')}.</p>
          <p>{tx('Sin tarjeta y sin permanencia. Al acabar la prueba eliges el plan que te va mejor.')} {IS_INT ? tx('Pagas con PayPal o con tarjeta') : tx('Pagas por Transfermóvil o EnZona')}.</p>
          {local(price) && (
            <p className="text-xs text-slate-500">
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

/* ---- Preguntas ---- */
function Faq() {
  const [open, setOpen] = useState<number | null>(0)
  return (
    <section id="preguntas" className="scroll-mt-24 px-4 py-28 sm:py-36" aria-labelledby="preguntas-titulo">
      <div className="mx-auto grid max-w-6xl gap-14 lg:grid-cols-[0.8fr_1.2fr]">
        <div>
          <Title id="preguntas-titulo">{tx('Lo que todos preguntan antes de empezar')}</Title>
          <p className="mt-6 text-slate-600">
            {tx('¿Otra duda?')}{' '}
            <a href={supportWa()} target="_blank" rel="noopener noreferrer" className="font-semibold text-slate-900 underline decoration-slate-300 underline-offset-4 hover:decoration-slate-900">{tx('Escríbenos por WhatsApp')}</a>
            {IS_INT && <>{' '}<a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold text-slate-900 underline decoration-slate-300 underline-offset-4 hover:decoration-slate-900">{tx('o por correo')}</a></>}
          </p>
        </div>
        <ul className="border-b border-slate-200">
          {FAQ.map(([q, a], i) => {
            const isOpen = open === i
            return (
              <li key={q} className="border-t border-slate-200">
                <h3>
                  <button type="button" aria-expanded={isOpen} aria-controls={`faq-${i}`} onClick={() => setOpen(isOpen ? null : i)} className="flex min-h-16 w-full items-center justify-between gap-6 py-5 text-left text-lg font-semibold">
                    {q}
                    <span aria-hidden className="text-2xl font-light leading-none text-slate-500">{isOpen ? '−' : '+'}</span>
                  </button>
                </h3>
                <div id={`faq-${i}`} hidden={!isOpen}>
                  <p className="pb-7 pr-12 leading-relaxed text-slate-600">{a}</p>
                </div>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}

/* ---- Cierre: una frase, un botón y mucho aire ---- */
function FinalCta({ trial }: { trial: number }) {
  return (
    <section className="px-4 py-32 sm:py-48" aria-labelledby="cierre-titulo">
      <div className="mx-auto max-w-4xl text-center">
        <h2 id="cierre-titulo" className="lp-h text-4xl sm:text-6xl">{tx('Tu próxima cita puede reservarse sola esta noche')}</h2>
        <Link to="/crear" className={`${BTN} mt-12`}>{tx('Empieza tus {trial} días gratis', { trial })}</Link>
        <p className="mt-5 text-sm text-slate-600">{tx('{trial} días gratis, sin tarjeta', { trial })}</p>
      </div>
    </section>
  )
}

function Footer() {
  const link = 'inline-flex min-h-11 items-center text-slate-600 transition-colors hover:text-slate-900'
  return (
    <footer className="border-t border-slate-200 pb-12 pt-16 text-sm">
      <div className="mx-auto grid max-w-6xl grid-cols-2 gap-x-6 gap-y-10 px-4 sm:grid-cols-3 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
        <div className="col-span-2 sm:col-span-3 lg:col-span-1">
          <Logo className="text-3xl" />
          <p className="mt-3 max-w-xs text-slate-600">{IS_INT ? tx('La app de reservas para barberías, salones, uñas, spas y cualquier negocio que trabaje con citas.') : tx('La app de reservas para barberías, salones, uñas, spas y cualquier negocio que trabaje con citas en Cuba.')}</p>
          <div className="mt-5 flex items-center gap-2">
            <LangSwitch />
            <ThemeToggle />
          </div>
        </div>
        <nav aria-label={tx('Producto')}>
          <p className="font-semibold">{tx('Producto')}</p>
          <ul className="mt-2">{NAV.map((n) => <li key={n.id}><a href={`#${n.id}`} className={link}>{n.label}</a></li>)}</ul>
        </nav>
        <nav aria-label={tx('Tu cuenta')}>
          <p className="font-semibold">{tx('Tu cuenta')}</p>
          <ul className="mt-2">
            <li><Link to="/crear" className={link}>{tx('Crear mi app')}</Link></li>
            <li><Link to="/entrar" className={link}>{tx('Entrar a mi panel')}</Link></li>
            {showApk() && <li><a href={APK_URL} download="Citora.apk" className={link}>{tx('App para Android')}</a></li>}
          </ul>
        </nav>
        <nav aria-label={tx('Legal y contacto')}>
          <p className="font-semibold">{tx('Legal y contacto')}</p>
          <ul className="mt-2">
            <li><Link to="/terminos" className={link}>{tx('Términos de uso')}</Link></li>
            <li><Link to="/privacidad" className={link}>{tx('Privacidad')}</Link></li>
            {IS_INT && <li><Link to="/reembolsos" className={link}>{tx('Reembolsos')}</Link></li>}
            {IS_INT && <li><a href={`mailto:${SUPPORT_EMAIL}`} className={`${link} break-all`}>{SUPPORT_EMAIL}</a></li>}
            <li><a href={supportWa()} target="_blank" rel="noopener noreferrer" className={link}>WhatsApp {SUPPORT_WHATSAPP}</a></li>
          </ul>
        </nav>
      </div>
      {/* Páginas para búsquedas de Google (ver Topic.tsx): en español, solo en la internacional */}
      {IS_INT && (
        <nav aria-label={tx('Citora según tu negocio')} className="mx-auto mt-12 max-w-6xl px-4">
          <p className="font-semibold">{tx('Citora según tu negocio')}</p>
          <ul className="mt-2 flex flex-wrap gap-x-5">
            {topicsData.topics.map((t) => <li key={t.slug}><a href={`${import.meta.env.BASE_URL}app/${t.slug}`} className={link}>{t.h1}</a></li>)}
          </ul>
        </nav>
      )}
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
