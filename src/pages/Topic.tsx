// Páginas para búsquedas de Google (/app/barberias, /app/turnos…): una por cada forma en que la gente
// busca una app de citas («aplicación para agendar citas», «app para dar turnos», «app para barberías»).
// El texto sale de landing/topics.json, el mismo que scripts/seo.mjs pone en el HTML para quien no
// ejecuta JavaScript. Solo en español: responden a búsquedas en español. Siempre en la versión
// internacional (ver start.ts); los botones de crear y entrar recargan la página para que, desde Cuba,
// start.ts lleve a /cu/.
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { setBrandColor } from '../lib/brand'
import { track } from '../lib/analytics'
import { supabase } from '../lib/supabase'
import { SITE_BASE } from '../lib/market'
import { trialDaysOf } from '../lib/plans'
import type { Prices } from '../lib/types'
import { SUPPORT_EMAIL, SUPPORT_WHATSAPP } from '../lib/legal'
import { waLink } from '../lib/whatsapp'
import { NightBackdrop } from '../components/NightBackdrop'
import topicsData from './landing/topics.json'
import NotFound from './NotFound'
import './landing/landing.css'

interface Topic {
  slug: string
  kind: string | null
  group: string
  h1: string
  title: string
  description: string
  intro: string
  sections: { h2: string; p: string }[]
  points: string[]
  faq: string[][]
}

export const TOPICS: Topic[] = topicsData.topics

/** Enlace que recarga la página (no el del router): así start.ts decide la versión (Cuba o no) */
const href = (path: string) => `${SITE_BASE}${path}`

function setMeta(name: string, content: string) {
  let el = document.querySelector<HTMLMetaElement>(`meta[name="${name}"]`)
  if (!el) {
    el = document.createElement('meta')
    el.name = name
    document.head.appendChild(el)
  }
  el.content = content
}

export default function TopicPage() {
  const { topic: slug } = useParams()
  const topic = TOPICS.find((t) => t.slug === slug)
  const [trial, setTrial] = useState(5)

  useEffect(() => {
    if (!topic) return
    setBrandColor(null)
    document.title = topic.title
    setMeta('description', topic.description)
    // El texto es en español aunque la visita sea en inglés
    document.documentElement.lang = 'es'
    track('visita', { page: `app/${topic.slug}` })
    supabase.rpc('get_public_prices').then(({ data }) => {
      const days = trialDaysOf(data as Prices | null)
      if (days) setTrial(days)
    })
  }, [topic])

  if (!topic) return <NotFound />
  const fill = (s: string) => s.split('{trial}').join(String(trial))
  const related = TOPICS.filter((t) => t.slug !== topic.slug && t.group === topic.group)
  const other = TOPICS.filter((t) => t.group !== topic.group)

  return (
    <div className="lp lpx-app min-h-dvh" lang="es">
      <NightBackdrop />
      <a href="#contenido" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-[60] focus:rounded-xl focus:bg-slate-900 focus:px-4 focus:py-3 focus:font-bold focus:text-white">Saltar al contenido</a>
      <header className="border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5">
          <a href={href('')} className="flex min-h-11 items-center text-2xl" aria-label="Citora, inicio">
            <span className="lp-h">Citora<span className="text-[#f0532e]">.</span></span>
          </a>
          <div className="flex items-center gap-2">
            <a href={href('entrar')} className="flex min-h-11 items-center whitespace-nowrap rounded-[10px] px-4 text-sm font-semibold text-slate-700 hover:bg-slate-100">Entrar</a>
            <a href={href('crear')} className="flex min-h-11 items-center whitespace-nowrap lpx-btn rounded-[10px] px-5 text-sm font-semibold">Crear mi app</a>
          </div>
        </div>
      </header>

      <main id="contenido" tabIndex={-1} className="outline-none">
        <section className="px-4 pb-14 pt-12 sm:pt-20" aria-labelledby="tema-titulo">
          <div className="mx-auto max-w-3xl">
            <nav aria-label="Estás en" className="text-sm text-slate-600">
              <a href={href('')} className="underline-offset-2 hover:underline">Citora</a> <span aria-hidden>›</span> {topic.h1}
            </nav>
            <h1 id="tema-titulo" className="lp-h mt-4 text-[2.6rem] sm:text-6xl">{topic.h1}</h1>
            <p className="mt-6 text-lg leading-relaxed text-slate-600 sm:text-xl">{topic.intro}</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <a href={href('crear')} className="lp-cta inline-flex min-h-14 items-center justify-center rounded-[10px] px-8 text-[1.15rem] font-bold">Crear mi app gratis</a>
              <p className="text-sm font-medium text-slate-600">{trial} días gratis · Sin tarjeta · Lista en 5 minutos</p>
            </div>
          </div>
        </section>

        <section className="px-4 py-8" aria-labelledby="incluye-titulo">
          <div className="lpx-frost mx-auto max-w-3xl rounded-[24px] px-6 py-10 sm:px-10">
            <h2 id="incluye-titulo" className="lp-h text-3xl sm:text-4xl">Lo que incluye</h2>
            <ul className="mt-6 grid gap-3 sm:grid-cols-2">
              {topic.points.map((p) => (
                <li key={p} className="flex items-start gap-3 rounded-2xl bg-white p-4 font-semibold shadow-[0_0_0_1px_rgb(17_24_39/0.06)]">
                  <svg viewBox="0 0 24 24" className="mt-0.5 h-5 w-5 shrink-0 text-[#c93c19]" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12l5 5L20 7" /></svg>
                  {p}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="px-4 py-8" aria-label="Cómo te ayuda Citora">
          <div className="lpx-frost mx-auto max-w-3xl space-y-10 rounded-[24px] px-6 py-10 sm:px-10">
            {topic.sections.map((s) => (
              <div key={s.h2}>
                <h2 className="lp-h text-3xl sm:text-4xl">{s.h2}</h2>
                <p className="mt-4 text-lg leading-relaxed text-slate-600">{fill(s.p)}</p>
              </div>
            ))}
            <div>
              <h2 className="lp-h text-3xl sm:text-4xl">Precios en tu moneda</h2>
              <p className="mt-4 text-lg leading-relaxed text-slate-600">
                Tus servicios salen con el precio en la moneda de tu país: pesos mexicanos, colombianos, argentinos, chilenos, uruguayos o
                dominicanos, soles, euros, dólares, reales, dólares canadienses o libras. La mensualidad de Citora se paga en dólares (USD) con
                PayPal o con tarjeta, y en la web ves el precio aproximado en tu moneda.
              </p>
            </div>
            <div>
              <h2 className="lp-h text-3xl sm:text-4xl">Empieza en 5 minutos</h2>
              <ol className="mt-4 list-decimal space-y-2 pl-6 text-lg leading-relaxed text-slate-600">
                <li>Eliges tu tipo de negocio y te damos servicios, precios y horarios de ejemplo.</li>
                <li>Ajustas tu nombre, tus colores, tu logo y tus precios.</li>
                <li>Compartes tu enlace por WhatsApp o Instagram, y las citas empiezan a llegar.</li>
              </ol>
            </div>
          </div>
        </section>

        <section className="px-4 py-8" aria-labelledby="faq-titulo">
          <div className="lpx-frost mx-auto max-w-3xl rounded-[24px] px-6 py-10 sm:px-10">
            <h2 id="faq-titulo" className="lp-h text-3xl sm:text-4xl">Preguntas frecuentes</h2>
            <div className="mt-6 divide-y divide-slate-200 border-y border-slate-200">
              {topic.faq.map(([q, a]) => (
                <div key={q} className="py-5">
                  <h3 className="text-lg font-bold">{q}</h3>
                  <p className="mt-2 leading-relaxed text-slate-600">{fill(a)}</p>
                </div>
              ))}
            </div>
            <p className="mt-6 text-slate-600">
              ¿Otra duda?{' '}
              <a href={waLink(SUPPORT_WHATSAPP, 'Hola, tengo una pregunta sobre Citora')} target="_blank" rel="noopener noreferrer" className="font-bold text-slate-900 underline decoration-[#f0532e] decoration-2 underline-offset-4">Escríbenos por WhatsApp</a>{' '}
              <a href={`mailto:${SUPPORT_EMAIL}`} className="font-bold text-slate-900 underline decoration-[#f0532e] decoration-2 underline-offset-4">o por correo</a>
            </p>
          </div>
        </section>

        <section className="px-4 py-16 text-center">
          <div className="mx-auto max-w-2xl">
            <h2 className="lp-h text-3xl sm:text-5xl">Tu próxima cita puede reservarse sola esta noche</h2>
            <a href={href('crear')} className="lp-cta mt-8 inline-flex min-h-14 items-center justify-center rounded-2xl px-8 text-[1.15rem] font-bold">Crear mi app gratis</a>
            <p className="mt-3 text-sm text-slate-600">{trial} días gratis · Sin tarjeta · Sin permanencia</p>
          </div>
        </section>
      </main>

      <footer className="mt-8 border-t border-slate-200 bg-[rgb(11_9_8/0.85)] px-4 py-12 text-sm backdrop-blur">
        <div className="mx-auto grid max-w-6xl gap-8 sm:grid-cols-3">
          <nav aria-label={topic.group === 'negocio' ? 'Otros negocios' : 'Según tu país'}>
            <p className="font-bold">{topic.group === 'negocio' ? 'Otros negocios' : 'También te puede interesar'}</p>
            <ul className="mt-2">{related.map((t) => <li key={t.slug}><a href={href(`app/${t.slug}`)} className="inline-flex min-h-11 items-center text-slate-600 hover:text-slate-900">{t.h1}</a></li>)}</ul>
          </nav>
          <nav aria-label={topic.group === 'negocio' ? 'Según tu país' : 'Según tu negocio'}>
            <p className="font-bold">{topic.group === 'negocio' ? 'Según cómo lo buscas' : 'Según tu negocio'}</p>
            <ul className="mt-2">{other.map((t) => <li key={t.slug}><a href={href(`app/${t.slug}`)} className="inline-flex min-h-11 items-center text-slate-600 hover:text-slate-900">{t.h1}</a></li>)}</ul>
          </nav>
          <nav aria-label="Citora">
            <p className="font-bold">Citora</p>
            <ul className="mt-2">
              <li><a href={href('')} className="inline-flex min-h-11 items-center text-slate-600 hover:text-slate-900">Inicio</a></li>
              <li><a href={href('#precio')} className="inline-flex min-h-11 items-center text-slate-600 hover:text-slate-900">Precios</a></li>
              <li><a href={href('terminos')} className="inline-flex min-h-11 items-center text-slate-600 hover:text-slate-900">Términos de uso</a></li>
              <li><a href={href('privacidad')} className="inline-flex min-h-11 items-center text-slate-600 hover:text-slate-900">Privacidad</a></li>
              <li><a href={waLink(SUPPORT_WHATSAPP, 'Hola, tengo una pregunta sobre Citora')} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-slate-600 hover:text-slate-900">WhatsApp {SUPPORT_WHATSAPP}</a></li>
            </ul>
          </nav>
        </div>
        <p className="mx-auto mt-10 max-w-6xl border-t border-slate-200 pt-6 text-xs text-slate-600">© {new Date().getFullYear()} Citora</p>
      </footer>
    </div>
  )
}
