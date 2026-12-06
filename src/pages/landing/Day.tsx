// Piezas de «La jornada» (ver day.css): la hora de cada sección, la agenda del día de la portada y la
// reserva de demostración que, al terminar, cae como una cita en su hueco. Todo con código, sin imágenes.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { IS_EN, t as tx } from '../../lib/i18n'
import { prefersReducedMotion } from './motion'
import { Ico } from './Demos'

/* ---------------- Horas ---------------- */

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}
/** "14:00" → { h: "2:00", p: "p.m." } (la hora corta va arriba y el a.m./p.m. debajo, en pequeño) */
export function clock(hhmm: string) {
  const min = toMin(hhmm)
  const h = Math.floor(min / 60)
  const h12 = h % 12 === 0 ? 12 : h % 12
  return { h: `${h12}:${String(min % 60).padStart(2, '0')}`, p: IS_EN ? (h < 12 ? 'AM' : 'PM') : h < 12 ? 'a.m.' : 'p.m.' }
}
const full = (min: number) => {
  const c = clock(`${Math.floor(min / 60)}:${min % 60}`)
  return `${c.h} ${c.p}`
}

/** Una sección de la portada es una hora del día: la hora a la izquierda, como en una agenda */
export function Hour({ id, at, now, night, className = '', children, labelledBy }: {
  id?: string
  at: string
  now?: boolean
  night?: boolean
  className?: string
  children: ReactNode
  labelledBy?: string
}) {
  const c = clock(at)
  return (
    <section id={id} aria-labelledby={labelledBy} data-hour className={`scroll-mt-16 ${night ? 'dy-night' : ''} ${className}`}>
      <div className={`dy-hour mx-auto max-w-6xl px-4 py-20 sm:py-28 ${night ? 'dy-night' : ''}`} data-now={now ? '' : undefined}>
        <p className="dy-time" aria-hidden>
          {c.h}
          <span className="block text-[0.7rem] font-semibold opacity-80">{c.p}</span>
        </p>
        <div className="min-w-0">{children}</div>
      </div>
    </section>
  )
}

/** Cartelito «Ejemplo» sobre las pantallas de muestra (no son datos reales) */
export function ExampleTag({ className = '' }: { className?: string }) {
  return <span className={`absolute right-3 top-3 z-10 rounded-full bg-[var(--ink)] px-2.5 py-0.5 text-[0.7rem] font-bold text-white ${className}`}>{tx('Ejemplo')}</span>
}

/* ---------------- La agenda de la portada ---------------- */

const START = toMin('9:00')
const END = toMin('13:00')
const ROWS = (END - START) / 30
/** Hueco libre donde va la reserva de demostración */
const WIN_FROM = toMin('10:30')
const WIN_TO = toMin('12:30')
const NOW = toMin('10:15')

type Tone = 'coral' | 'teal' | 'lilac' | 'amber'
const BOOKED: { from: string; to: string; who: string; what: string; tone: Tone; col: 0 | 1; delay: number }[] = [
  { from: '9:00', to: '9:45', who: tx('Ana M.'), what: tx('Manicura'), tone: 'coral', col: 0, delay: 0.35 },
  { from: '9:00', to: '10:30', who: tx('Lucía R.'), what: tx('Corte y color'), tone: 'teal', col: 1, delay: 0.75 },
  { from: '9:45', to: '10:30', who: tx('Yamilé P.'), what: tx('Cejas'), tone: 'lilac', col: 0, delay: 1.15 },
  { from: '12:30', to: '13:00', who: tx('Carla D.'), what: tx('Pedicura'), tone: 'amber', col: 0, delay: 1.55 },
]

const SERVICES = [
  { name: tx('Manicura'), min: 45 },
  { name: tx('Corte'), min: 30 },
  { name: tx('Cejas'), min: 20 },
  { name: tx('Pedicura'), min: 50 },
]
const CLIENTS = [tx('Sofía L.'), tx('Marta G.'), tx('Elena V.'), tx('Rosa T.')]
/** Las horas que caben en el hueco libre para ese servicio */
const timesFor = (s: number) => [0, 30, 60, 90].map((m) => WIN_FROM + m).filter((m) => m + SERVICES[s].min <= WIN_TO)

/** Posición en la agenda: arriba según la hora, alto según la duración, columna izquierda o derecha */
function place(from: number, to: number, col: 0 | 1 | 'both'): CSSProperties {
  return {
    top: `calc(var(--row) * ${(from - START) / 30} + 3px)`,
    height: `calc(var(--row) * ${(to - from) / 30} - 6px)`,
    left: col === 1 ? 'calc(50% + 4px)' : 0,
    width: col === 'both' ? '100%' : 'calc(50% - 4px)',
  }
}

/**
 * El día de un negocio, de 9:00 a 13:00. Las citas caen solas al cargar; en el hueco libre de las 10:30 hay
 * una reserva de verdad (servicio → hora → reservar) que se juega sola hasta que alguien la toca. Al reservar,
 * la cita cae en su hueco.
 */
export function HeroDay({ className = '' }: { className?: string }) {
  const [step, setStep] = useState(0)
  const [service, setService] = useState<number | null>(null)
  const [time, setTime] = useState<number | null>(null)
  const [booked, setBooked] = useState<{ s: number; t: number; who: string; id: number } | null>(null)
  const [count, setCount] = useState(0)
  const [auto, setAuto] = useState(() => !prefersReducedMotion())
  const live = useRef<HTMLDivElement>(null)

  const book = (s: number, t: number) => {
    setBooked({ s, t, who: CLIENTS[count % CLIENTS.length], id: Date.now() })
    setCount((c) => c + 1)
    setStep(3)
  }
  const reset = () => {
    setBooked(null)
    setService(null)
    setTime(null)
    setStep(0)
  }

  // Sola: un paso cada poco; al reservar, deja la cita a la vista y vuelve a empezar
  useEffect(() => {
    if (!auto) return
    const t = setTimeout(() => {
      if (step === 0) { const s = count % SERVICES.length; setService(s); setStep(1) }
      else if (step === 1) { const opts = timesFor(service ?? 0); setTime(opts[count % opts.length]); setStep(2) }
      else if (step === 2) book(service ?? 0, time ?? WIN_FROM)
      else reset()
    }, step === 3 ? 3400 : step === 0 ? 2200 : 1300)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- avanza con el paso
  }, [auto, step])

  const takeOver = () => auto && setAuto(false)

  return (
    <div className={className} onPointerDown={takeOver} onKeyDown={takeOver}>
      <div className="dy-rows" style={{ height: `calc(var(--row) * ${ROWS} + 4px)` }}>
        {Array.from({ length: ROWS + 1 }, (_, i) => {
          const m = START + i * 30
          const c = clock(`${Math.floor(m / 60)}:${m % 60}`)
          return (
            <div key={i} className="dy-row" data-half={m % 60 ? '' : undefined} style={{ top: `calc(var(--row) * ${i})` }} aria-hidden>
              <span>{c.h}</span>
            </div>
          )
        })}

        {/* Las citas del día, en su columna (a la derecha de las horas) */}
        <div className="absolute inset-y-0 left-[3.1rem] right-0 lg:left-auto lg:w-[26rem]">
          {/* «Ahora»: solo cruza la agenda, nunca el texto de la portada */}
          <div className="dy-now" style={{ top: `calc(var(--row) * ${(NOW - START) / 30})` }} aria-hidden>
            <b>{tx('ahora')}</b>
          </div>
          {BOOKED.map((b) => (
            <div key={b.who} className={`dy-slot dy-drop dy-tone-${b.tone}`} style={{ ...place(toMin(b.from), toMin(b.to), b.col), ['--delay' as string]: `${b.delay}s` }}>
              <b>{b.who} · {b.what}</b>
              <span>{full(toMin(b.from))}</span>
            </div>
          ))}
          <div className="dy-free dy-drop" style={{ ...place(toMin('12:30'), END, 1), ['--delay' as string]: '1.9s' }}>{tx('Libre')}</div>

          {/* El hueco libre: aquí se reserva de verdad */}
          {!booked ? (
            <div ref={live} className="dy-paper absolute z-[4] flex flex-col rounded-2xl p-3.5 sm:p-4" style={place(WIN_FROM, WIN_TO, 'both')} aria-live="polite">
              <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[var(--ink-3)]">
                <span>{tx('Hueco libre · prueba a reservar')}</span>
                <span className="dy-num font-bold text-[var(--coral-ink)]">{auto ? tx('Demostración') : full(time ?? WIN_FROM)}</span>
              </div>
              {step === 0 && (
                <fieldset className="mt-2">
                  <legend className="text-base font-extrabold">{tx('¿Qué te hacemos?')}</legend>
                  <div className="mt-2 grid grid-cols-2 gap-1.5">
                    {SERVICES.map((s, i) => (
                      <button key={s.name} type="button" aria-pressed={service === i} className="dy-chip" onClick={() => { setService(i); setStep(1) }}>
                        {s.name}<small>{s.min} min</small>
                      </button>
                    ))}
                  </div>
                </fieldset>
              )}
              {step === 1 && (
                <fieldset className="mt-2">
                  <legend className="text-base font-extrabold">{tx('¿A qué hora?')} <span className="font-semibold text-[var(--ink-3)]">· {SERVICES[service ?? 0].name}</span></legend>
                  <div className="mt-2 grid grid-cols-2 gap-1.5">
                    {timesFor(service ?? 0).map((m) => (
                      <button key={m} type="button" aria-pressed={time === m} className="dy-chip dy-num justify-center" onClick={() => { setTime(m); setStep(2) }}>{full(m)}</button>
                    ))}
                  </div>
                </fieldset>
              )}
              {step === 2 && (
                <div className="mt-2 flex flex-1 flex-col">
                  <p className="text-base font-extrabold">{tx('Confirma tu cita')}</p>
                  <p className="mt-1.5 rounded-xl bg-[#f6f5f2] px-3 py-2 text-sm">
                    <b>{SERVICES[service ?? 0].name}</b> · <span className="dy-num">{tx('Hoy')}, {full(time ?? WIN_FROM)}</span>
                  </p>
                  <button type="button" className="dy-cta-coral mt-auto flex min-h-11 w-full items-center justify-center gap-2 rounded-xl font-bold" onClick={() => book(service ?? 0, time ?? WIN_FROM)}>
                    {tx('Reservar')}<Ico name="arrow" className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              <div className="dy-free" style={place(WIN_FROM, WIN_TO, 1)} />
              <div key={booked.id} className="dy-slot dy-drop dy-tone-ink z-[4] flex flex-col" style={place(booked.t, booked.t + SERVICES[booked.s].min, 0)}>
                <b>{booked.who} · {SERVICES[booked.s].name}</b>
                <span>{full(booked.t)}</span>
                <span className="mt-auto inline-flex w-fit items-center gap-1 rounded-full bg-[var(--coral)] px-2 py-0.5 text-[0.7rem] font-extrabold !text-[var(--ink)] !opacity-100">{tx('Nueva')}</span>
              </div>
              <div className="absolute z-[4] flex flex-col items-start justify-center gap-1 px-3" style={place(WIN_FROM, WIN_TO, 1)} aria-live="polite">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--coral)] text-[var(--ink)]"><Ico name="check" className="h-4 w-4" /></span>
                <p className="text-sm font-extrabold leading-tight">{tx('¡Reservada! Así te llega cada cita.')}</p>
                {!auto && <button type="button" className="dy-link min-h-11 text-sm font-bold" onClick={reset}>{tx('Reservar otra')}</button>}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

/* ---------------- Mañana: el día de mañana llenándose solo (cierre de noche) ---------------- */

const TOMORROW: { at: string; who: string; tone: Tone }[] = [
  { at: '9:00', who: tx('Ana M.'), tone: 'coral' },
  { at: '9:45', who: tx('Lucía R.'), tone: 'teal' },
  { at: '10:30', who: tx('Sofía L.'), tone: 'lilac' },
  { at: '11:30', who: tx('Marta G.'), tone: 'amber' },
  { at: '12:30', who: tx('Elena V.'), tone: 'coral' },
]

/** Una fila de citas de mañana que van cayendo una a una cuando se ven */
export function Tomorrow({ shown }: { shown: boolean }) {
  return (
    <>
    <p className="mb-3 text-sm font-bold text-[var(--moon-2)]" aria-hidden>{tx('Mañana')}</p>
    <ol className="flex flex-wrap justify-center gap-2" aria-label={tx('Citas de mañana (ejemplo)')}>
      {TOMORROW.map((s, i) => (
        <li key={s.at} className={`dy-slot dy-inline dy-tone-${s.tone} ${shown ? 'dy-drop' : 'opacity-0'}`} style={{ ['--delay' as string]: `${0.2 + i * 0.35}s` }}>
          <span className="dy-num">{full(toMin(s.at))}</span>
          <b>{s.who}</b>
        </li>
      ))}
    </ol>
    </>
  )
}
