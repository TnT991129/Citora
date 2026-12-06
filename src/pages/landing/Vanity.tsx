// Piezas del tocador del salón (ver vanity.css): el marco con bombillas, el espejo, las notas de reserva
// y la reserva de demostración que se hace dentro del espejo. Todo con código, sin imágenes.
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { t as tx } from '../../lib/i18n'
import { time12 } from '../../lib/format'
import { prefersReducedMotion } from './motion'
import { Ico } from './Demos'

/* ---------------- Logo: la bombilla es el punto de la «i» ---------------- */

export function VanityLogo({ className = '' }: { className?: string }) {
  return (
    <span className={`vm-display relative inline-flex items-baseline ${className}`} aria-label="Citora">
      <span aria-hidden>C</span>
      <span aria-hidden className="relative">
        ı
        <span className="vm-bulb vm-bulb-sm absolute left-1/2 top-[0.02em] -translate-x-1/2" data-on="" />
      </span>
      <span aria-hidden>tora</span>
    </span>
  )
}

/* ---------------- Marco con bombillas ---------------- */

/** Las bombillas en el orden de las agujas del reloj: arriba, derecha, abajo (al revés) e izquierda (hacia arriba) */
function ring(top: number, side: number) {
  const out: { edge: 'top' | 'right' | 'bottom' | 'left'; i: number }[] = []
  for (let i = 0; i < top; i++) out.push({ edge: 'top', i })
  for (let i = 0; i < side; i++) out.push({ edge: 'right', i })
  for (let i = top - 1; i >= 0; i--) out.push({ edge: 'bottom', i })
  for (let i = side - 1; i >= 0; i--) out.push({ edge: 'left', i })
  return out
}

/**
 * Marco lacado con bombillas alrededor. "lit" = cuántas están encendidas (en orden, desde arriba a la
 * izquierda). Al aparecer se encienden en ola, una tras otra. "corners": notas metidas en el marco.
 */
export function Frame({ lit, top = 8, side = 6, children, className = '', corners, label }: {
  lit: number
  top?: number
  side?: number
  children: ReactNode
  className?: string
  corners?: ReactNode
  label?: string
}) {
  const bulbs = useMemo(() => ring(top, side), [top, side])
  // Ola de encendido al cargar: va subiendo hasta "lit"
  const [shown, setShown] = useState(() => (prefersReducedMotion() ? lit : 0))
  useEffect(() => {
    if (shown >= lit) {
      if (shown > lit) setShown(lit)
      return
    }
    const t = setTimeout(() => setShown((n) => n + 1), shown === 0 ? 350 : 70)
    return () => clearTimeout(t)
  }, [shown, lit])

  const pos = (edge: string, i: number) => {
    const n = edge === 'top' || edge === 'bottom' ? top : side
    const f = n === 1 ? 0.5 : i / (n - 1)
    const s: CSSProperties = { position: 'absolute' }
    if (edge === 'top') Object.assign(s, { top: 'calc(var(--edge) / 2)', left: `calc(var(--inset) + (100% - 2 * var(--inset)) * ${f.toFixed(4)})`, transform: 'translate(-50%, -50%)' })
    if (edge === 'bottom') Object.assign(s, { bottom: 'calc(var(--edge) / 2)', left: `calc(var(--inset) + (100% - 2 * var(--inset)) * ${f.toFixed(4)})`, transform: 'translate(-50%, 50%)' })
    if (edge === 'left') Object.assign(s, { left: 'calc(var(--edge) / 2)', top: `calc(var(--inset) + (100% - 2 * var(--inset)) * ${f.toFixed(4)})`, transform: 'translate(-50%, -50%)' })
    if (edge === 'right') Object.assign(s, { right: 'calc(var(--edge) / 2)', top: `calc(var(--inset) + (100% - 2 * var(--inset)) * ${f.toFixed(4)})`, transform: 'translate(50%, -50%)' })
    return s
  }

  return (
    <div
      className={`vm-lacquer relative rounded-[28px] p-[var(--edge)] shadow-[0_30px_60px_-20px_rgb(0_0_0/0.6),inset_0_1px_0_rgb(255_255_255/0.18),inset_0_-3px_0_rgb(0_0_0/0.25)] [--edge:30px] [--inset:46px] sm:rounded-[36px] sm:[--edge:38px] sm:[--inset:58px] ${className}`}
      role={label ? 'img' : undefined}
      aria-label={label}
    >
      {bulbs.map((b, k) => (
        <span key={`${b.edge}-${b.i}`} className="vm-bulb" style={{ ...pos(b.edge, b.i), ['--k' as string]: k }} data-on={k < shown ? '' : undefined} aria-hidden />
      ))}
      {children}
      {corners}
    </div>
  )
}

/* ---------------- Nota de reserva ---------------- */

export type SlipState = 'pedida' | 'confirmada' | 'recordada' | 'atendida'
const STATE_LABEL: Record<SlipState, string> = {
  pedida: tx('Pedida'),
  confirmada: tx('Confirmada'),
  recordada: tx('Recordada'),
  atendida: tx('Atendida'),
}

export function Slip({ day, time, service, name, state = 'confirmada', rotate = -3, fresh, className = '', style }: {
  day: string
  time: string
  service: string
  name: string
  state?: SlipState
  rotate?: number
  fresh?: boolean
  className?: string
  style?: CSSProperties
}) {
  return (
    <div className={`vm-slip w-40 px-3 py-2.5 text-left ${className}`} style={{ ['--r' as string]: `${rotate}deg`, ...style }} data-new={fresh ? '' : undefined}>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-extrabold tabular-nums">{time}</span>
        <span className="text-xs font-semibold text-[var(--ink-soft)]">{day}</span>
      </div>
      <p className="mt-0.5 truncate text-sm font-semibold">{service}</p>
      <div className="mt-1.5 flex items-center justify-between gap-2">
        <span className="truncate text-xs text-[var(--ink-soft)]">{name}</span>
        <span className={`vm-state vm-state-${state}`}>{STATE_LABEL[state]}</span>
      </div>
    </div>
  )
}

/* ---------------- Reserva de demostración dentro del espejo ---------------- */

const SERVICES = [tx('Corte de pelo'), tx('Manicura'), tx('Cejas y pestañas')]
const TIMES = ['09:30', '11:00', '13:30', '16:00'].map(time12)
const CLIENTS = [tx('Ana M.'), tx('Lucía R.'), tx('Yamilé P.'), tx('Carla D.'), tx('Sofía L.')]
const WEEK = [tx('Lun'), tx('Mar'), tx('Mié'), tx('Jue'), tx('Vie'), tx('Sáb')]

export interface DemoBooking { day: string; time: string; service: string; name: string }

/**
 * Asistente de reserva de 4 pasos: servicio → día → hora → reservar. Se reserva solo (un paso cada
 * poco) hasta que alguien lo toca; entonces lo hace quien mira. Al terminar avisa con onBooked.
 */
export function MirrorBooking({ onBooked }: { onBooked: (b: DemoBooking) => void }) {
  const [step, setStep] = useState(0)
  const [service, setService] = useState<number | null>(null)
  const [day, setDay] = useState<number | null>(null)
  const [time, setTime] = useState<number | null>(null)
  const [count, setCount] = useState(0)
  const [auto, setAuto] = useState(() => !prefersReducedMotion())
  const done = step === 4
  const booked = useRef(onBooked)
  booked.current = onBooked

  const finish = (s: number, d: number, h: number) => {
    setStep(4)
    booked.current({ day: WEEK[d], time: TIMES[h], service: SERVICES[s], name: CLIENTS[count % CLIENTS.length] })
    setCount((c) => c + 1)
  }
  const reset = () => {
    setStep(0)
    setService(null)
    setDay(null)
    setTime(null)
  }

  // Sola: elige un paso cada 1,1 s; al reservar, espera y empieza otra
  useEffect(() => {
    if (!auto) return
    const delay = step === 4 ? 2400 : 1100
    const t = setTimeout(() => {
      if (step === 0) { setService(count % 3); setStep(1) }
      else if (step === 1) { setDay((count + 2) % 6); setStep(2) }
      else if (step === 2) { setTime((count + 1) % 4); setStep(3) }
      else if (step === 3) finish(service ?? 0, day ?? 0, time ?? 0)
      else reset()
    }, delay)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- avanza con el paso, no con cada valor
  }, [auto, step])

  const takeOver = () => auto && setAuto(false)
  const chip = (active: boolean) =>
    `min-h-11 rounded-xl px-3 text-sm font-semibold transition ${active ? 'bg-[var(--lacquer)] text-[var(--cream)] shadow-md' : 'bg-white/80 text-[var(--ink)] ring-1 ring-[rgb(36_16_26/0.15)] hover:ring-[var(--lacquer)]'}`

  return (
    <div className="flex h-full flex-col" onPointerDown={takeOver} onKeyDown={takeOver}>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-bold text-[var(--ink)]">{tx('Tu web de reservas')}</p>
        <p className="text-xs font-semibold text-[var(--ink-soft)]">{auto ? tx('Demostración · tócala para probar') : tx('Demostración')}</p>
      </div>
      <ol className="mt-2 flex gap-1.5" aria-hidden>
        {[0, 1, 2, 3].map((i) => <li key={i} className={`h-1.5 flex-1 rounded-full ${i < step || done ? 'bg-[var(--lacquer)]' : 'bg-[rgb(36_16_26/0.15)]'}`} />)}
      </ol>

      <div className="mt-4 min-h-[13.5rem] flex-1" aria-live="polite">
        {step === 0 && (
          <fieldset>
            <legend className="text-lg font-extrabold">{tx('¿Qué te hacemos?')}</legend>
            <div className="mt-3 grid gap-2">
              {SERVICES.map((s, i) => (
                <button key={s} type="button" className={`${chip(service === i)} flex items-center justify-between text-left`} onClick={() => { setService(i); setStep(1) }}>
                  {s}<Ico name="arrow" className="h-4 w-4 opacity-60" />
                </button>
              ))}
            </div>
          </fieldset>
        )}
        {step === 1 && (
          <fieldset>
            <legend className="text-lg font-extrabold">{tx('¿Qué día?')}</legend>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {WEEK.map((d, i) => (
                <button key={d} type="button" className={chip(day === i)} onClick={() => { setDay(i); setStep(2) }}>{d}</button>
              ))}
            </div>
            <p className="mt-3 text-xs text-[var(--ink-soft)]">{tx('Solo salen los días con hueco.')}</p>
          </fieldset>
        )}
        {step === 2 && (
          <fieldset>
            <legend className="text-lg font-extrabold">{tx('¿A qué hora?')}</legend>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {TIMES.map((h, i) => (
                <button key={h} type="button" className={`${chip(time === i)} tabular-nums`} onClick={() => { setTime(i); setStep(3) }}>{h}</button>
              ))}
            </div>
          </fieldset>
        )}
        {step === 3 && (
          <div>
            <p className="text-lg font-extrabold">{tx('Confirma tu cita')}</p>
            <div className="mt-3 rounded-xl bg-white/80 p-3 text-sm ring-1 ring-[rgb(36_16_26/0.12)]">
              <p className="font-bold">{SERVICES[service ?? 0]}</p>
              <p className="text-[var(--ink-soft)]">{WEEK[day ?? 0]} · {TIMES[time ?? 0]}</p>
            </div>
            <button type="button" className="vm-cta mt-3 flex min-h-11 w-full items-center justify-center rounded-xl font-bold" onClick={() => finish(service ?? 0, day ?? 0, time ?? 0)}>
              {tx('Reservar')}
            </button>
          </div>
        )}
        {done && (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--lacquer)] text-[var(--cream)]"><Ico name="check" className="h-6 w-6" /></span>
            <p className="mt-3 text-lg font-extrabold">{tx('¡Reservada!')}</p>
            <p className="text-sm text-[var(--ink-soft)]">{tx('La nota ya está en tu espejo y se encendió una bombilla.')}</p>
            {!auto && <button type="button" className="mt-3 min-h-11 rounded-xl px-4 text-sm font-bold text-[var(--lacquer)] underline underline-offset-4" onClick={reset}>{tx('Reservar otra')}</button>}
          </div>
        )}
      </div>
    </div>
  )
}
