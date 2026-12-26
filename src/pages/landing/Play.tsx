// Lo que se toca de la portada: la silla que gira, la reserva de prueba (el visitante hace de cliente y ve
// lo que le llega al dueño), las funciones en 3D y el antes y ahora que se arrastra.
// Las piezas 3D son imágenes hechas con Blender (scripts/3d): pesan poco, van en public/portada/ y solo se
// descargan al acercarse. En móviles sencillos o con datos lentos (canRun3D) va una imagen quieta.
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { t as tx } from '../../lib/i18n'
import { IS_INT } from '../../lib/market'
import { AgendaClean, ChatChaos, Ico, Phone } from './Demos'
import { canRun3D } from './late3d'
import { prefersReducedMotion, useInView } from './motion'

const img = (name: string) => `${import.meta.env.BASE_URL}portada/${name}.webp`

/** true desde que el elemento se acerca a la pantalla (para no descargar nada antes) */
function useNear<T extends HTMLElement>() {
  const { ref, inView } = useInView<T>('500px')
  const [near, setNear] = useState(false)
  useEffect(() => {
    if (inView) setNear(true)
  }, [inView])
  return { ref, near }
}

/* ---------------- La silla ---------------- */

const VIEWS = 36
const COLS = 6
const FRONT = 2
/** Grados que hay que girarla para que entre cada reserva */
const EVERY = 110

export function Chair() {
  const { ref, near } = useNear<HTMLDivElement>()
  const spin = useRef<HTMLDivElement>(null)
  const [spins] = useState(canRun3D)
  const [ready, setReady] = useState(false)
  const [booked, setBooked] = useState(0)
  const [touched, setTouched] = useState(false)
  const angle = useRef(0)
  const total = useRef(0)
  const speed = useRef(0)
  const frame = useRef(0)
  const drag = useRef<{ x: number; at: number } | null>(null)

  const turn = (deg: number) => {
    angle.current += deg
    total.current += Math.abs(deg)
    const v = (((Math.round(angle.current / (360 / VIEWS)) + FRONT) % VIEWS) + VIEWS) % VIEWS
    if (spin.current) spin.current.style.backgroundPosition = `${((v % COLS) / (COLS - 1)) * 100}% ${(Math.floor(v / COLS) / (VIEWS / COLS - 1)) * 100}%`
    setBooked(Math.min(3, Math.floor(total.current / EVERY)))
  }

  useEffect(() => {
    if (!near || !spins) return
    const i = new Image()
    i.onload = () => setReady(true)
    i.src = img('silla')
  }, [near, spins])

  // Gira al bajar la página
  useEffect(() => {
    if (!ready) return
    turn(0)
    if (prefersReducedMotion()) return
    let last = window.scrollY
    const onScroll = () => {
      const d = window.scrollY - last
      last = window.scrollY
      const r = ref.current?.getBoundingClientRect()
      if (r && !drag.current && r.bottom > 0 && r.top < window.innerHeight) turn(Math.max(-40, Math.min(40, d * 0.28)))
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(frame.current)
    }
  }, [ready, ref])

  const down = (e: PointerEvent<HTMLDivElement>) => {
    cancelAnimationFrame(frame.current)
    drag.current = { x: e.clientX, at: e.timeStamp }
    speed.current = 0
    e.currentTarget.setPointerCapture(e.pointerId)
    setTouched(true)
  }
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return
    const d = (e.clientX - drag.current.x) * 0.9
    speed.current = d / Math.max(1, (e.timeStamp - drag.current.at) / 16)
    drag.current = { x: e.clientX, at: e.timeStamp }
    turn(d)
  }
  // Al soltarla sigue girando un poco, como una silla de verdad
  const up = () => {
    if (!drag.current) return
    drag.current = null
    if (prefersReducedMotion()) return
    const go = () => {
      speed.current *= 0.965
      if (Math.abs(speed.current) < 0.3) return
      turn(speed.current)
      frame.current = requestAnimationFrame(go)
    }
    frame.current = requestAnimationFrame(go)
  }
  const key = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    setTouched(true)
    turn(e.key === 'ArrowRight' ? 20 : -20)
  }

  const cards = [
    ['Andrés M.', tx('Corte y barba'), '4:00'],
    ['Carla G.', tx('Manicura'), '5:00'],
    ['Luis T.', tx('Corte'), '6:00'],
  ]
  return (
    <div ref={ref} className="lpx-chair relative mx-auto w-full max-w-[420px] select-none">
      {near && (ready ? (
        <div ref={spin} role="group" tabIndex={0} aria-label={tx('Silla en 3D. Gírala con las flechas o arrastrándola')} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={key}
          className="aspect-square w-full cursor-grab rounded-full active:cursor-grabbing" style={{ backgroundImage: `url(${img('silla')})`, backgroundSize: `${COLS * 100}% ${(VIEWS / COLS) * 100}%`, touchAction: 'pan-y' }} />
      ) : <img src={img('silla-quieta')} alt="" width={400} height={400} className="aspect-square w-full" />)}
      {!near && <div className="aspect-square w-full" />}
      <ul className="pointer-events-none absolute inset-0" aria-hidden>
        {cards.map(([name, service, at], i) => (
          <li key={name} className="lpx-seat lpx-notif rounded-xl px-3 py-2 text-left" data-i={i} data-on={booked > i || !spins ? '' : undefined}>
            <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[#ff8a3d]"><span className="lpx-live" />{tx('Nueva reserva')}</span>
            <span className="mt-0.5 block text-sm font-semibold text-[#f7f2ec]">{name}</span>
            <span className="block text-xs text-[#a8a29e]">{service}, {at}</span>
          </li>
        ))}
      </ul>
      {ready && <p className={`text-center text-sm text-[#a8a29e] transition-opacity duration-500 ${touched && booked === 3 ? 'opacity-0' : ''}`}>{tx('Arrástrala para girarla')}</p>}
    </div>
  )
}

/* ---------------- Pruébala: el visitante reserva y ve lo que le llega al dueño ---------------- */

type Biz = { key: string; type: string; name: string; color: string; services: [string, number, number, string][]; others: [string, string, string][] }
const BIZ: Biz[] = [
  { key: 'barberia', type: tx('Barbería'), name: tx('Barbería Leo'), color: '#c2410c', services: [[tx('Corte'), 15, 800, tx('30 min')], [tx('Barba'), 10, 500, tx('20 min')], [tx('Corte y barba'), 22, 1200, tx('50 min')]], others: [['9:00', 'Carlos R.', tx('Corte')], ['11:30', 'Yoan P.', tx('Barba')]] },
  { key: 'unas', type: tx('Uñas'), name: 'Nails Studio', color: '#be185d', services: [[tx('Manicura'), 35, 1500, tx('1 h')], [tx('Pedicura'), 45, 1800, tx('1 h')], [tx('Uñas acrílicas'), 60, 3500, tx('2 h')]], others: [['9:00', 'Carla G.', tx('Pedicura')], ['11:30', 'Yanet S.', tx('Manicura')]] },
  { key: 'peluqueria', type: tx('Peluquería'), name: tx('Salón Alma'), color: '#7c3aed', services: [[tx('Corte'), 30, 1200, tx('45 min')], [tx('Peinado'), 35, 1500, tx('45 min')], [tx('Color'), 70, 4000, tx('2 h')]], others: [['9:00', 'Elena V.', tx('Color')], ['11:30', 'Marta D.', tx('Corte')]] },
  { key: 'spa', type: tx('Spa'), name: 'Spa Brisa', color: '#0f766e', services: [[tx('Masaje relajante'), 50, 2500, tx('1 h')], [tx('Limpieza facial'), 45, 2000, tx('1 h')], [tx('Piedras calientes'), 65, 3500, tx('1 h 15')]], others: [['9:00', 'Nora C.', tx('Limpieza facial')], ['11:30', 'Iván S.', tx('Masaje relajante')]] },
]
const TIMES = ['10:00', '1:00', '3:00', '4:30']
const amount = (s: Biz['services'][number]) => (IS_INT ? `${s[1]} USD` : `${s[2].toLocaleString('es-ES', { useGrouping: 'always' } as unknown as Intl.NumberFormatOptions)} CUP`)
/** Fuera del teclado y del lector mientras no se ve (React 18 no conoce `inert`: va como atributo suelto) */
const inert = (off: boolean) => (off ? { inert: '' } : {})
const minutes = (h: string) => { const [a, b] = h.split(':').map(Number); return (a < 8 ? a + 12 : a) * 60 + b }

export function TryIt({ trial }: { trial: number }) {
  const [biz, setBiz] = useState(BIZ[0])
  const [service, setService] = useState<number | null>(null)
  const [time, setTime] = useState<string | null>(null)
  const [sent, setSent] = useState(false)
  const [owner, setOwner] = useState(false)
  const again = useRef<HTMLButtonElement>(null)
  const picked = service === null ? null : biz.services[service]
  const step = sent ? 2 : 1

  const reset = () => {
    setSent(false)
    setOwner(false)
    setService(null)
    setTime(null)
  }
  // Reservada: un momento para verlo y el móvil se da la vuelta, al lado del dueño
  useEffect(() => {
    if (!sent) return
    const t = window.setTimeout(() => {
      setOwner(true)
      navigator.vibrate?.([60, 60, 60])
      again.current?.focus({ preventScroll: true })
    }, 1500)
    return () => clearTimeout(t)
  }, [sent])

  const steps = [tx('Elige tu tipo de negocio'), tx('Reserva como si fueras tu cliente'), tx('Mira lo que te llega a ti')]
  return (
    <div className="mt-10 grid items-center gap-10 lg:mt-14 lg:grid-cols-[1.1fr_0.9fr]">
      <ol className="space-y-6">
        {steps.map((s, i) => (
          <li key={s} aria-current={i === step ? 'step' : undefined} className={`transition-opacity duration-500 ${i > step ? 'opacity-55' : ''}`}>
            <p className="flex items-center gap-3 text-lg font-semibold tracking-tight text-[#f7f2ec] sm:text-xl">
              <span aria-hidden className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm transition-colors duration-500 ${i <= step ? 'bg-[#ff6b1a] text-[#140a04]' : 'bg-white/10 text-[#d6d3d1]'}`}>{i < step || (i === 2 && owner) ? <Ico name="check" className="h-4 w-4" /> : i + 1}</span>
              {s}
            </p>
            {i === 0 && (
              <div className="mt-4 flex flex-wrap gap-2 sm:pl-11">
                {BIZ.map((b) => (
                  <button key={b.key} type="button" aria-pressed={b.key === biz.key} onClick={() => { setBiz(b); reset() }} className="lpx-chip min-h-11 rounded-full px-4 text-sm font-semibold">{b.type}</button>
                ))}
              </div>
            )}
          </li>
        ))}
        <li className={`list-none pl-11 max-lg:hidden ${owner ? '' : 'invisible'}`}>
          <Link to="/crear" className="lpx-btn inline-flex min-h-[52px] items-center justify-center rounded-[10px] px-7 font-semibold">{tx('Crear la mía')}</Link>
          <p className="mt-3 text-sm text-[#a8a29e]">{tx('{trial} días gratis, sin tarjeta', { trial })}</p>
        </li>
      </ol>

      <div className="flex flex-col items-center">
        <div className="lpx-flip" data-owner={owner ? '' : undefined} style={{ ['--biz' as string]: biz.color } as CSSProperties}>
          {/* Lo que ve el cliente */}
          <div className="lpx-side" {...inert(owner)}>
            <Phone>
              <div className="flex items-center gap-2.5 px-4 pb-3.5 pt-11 text-white transition-colors duration-500" style={{ background: biz.color }}>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-sm font-extrabold transition-colors duration-500" style={{ color: biz.color }}>{biz.name.charAt(0)}</span>
                <span className="leading-tight"><span className="block text-sm font-bold">{biz.name}</span><span className="block text-[11px] text-white/90">{tx('Reserva tu cita')}</span></span>
              </div>
              {sent ? (
                <div role="status" className="lp-pop flex h-[calc(100%-95px)] flex-col items-center justify-center px-6 text-center">
                  <span className="flex h-20 w-20 items-center justify-center rounded-full bg-emerald-100 text-emerald-700"><Ico name="check" className="h-10 w-10" /></span>
                  <p className="mt-5 text-xl font-extrabold">{tx('¡Cita reservada!')}</p>
                  <p className="mt-1 text-sm text-slate-600">{picked?.[0]}, {time}</p>
                </div>
              ) : (
                <div className="px-3.5 pt-3.5 text-left">
                  <p className="text-xs font-semibold text-slate-600">{tx('Toca un servicio')}</p>
                  <div key={biz.key} className="mt-2 space-y-2">
                    {biz.services.map((s, i) => (
                      <button key={s[0]} type="button" aria-pressed={service === i} onClick={() => setService(i)} style={{ ['--i' as string]: i } as CSSProperties} className="lpx-pick cr-stagger flex min-h-[52px] w-full items-center gap-2.5 rounded-2xl px-3 text-left">
                        <span className="min-w-0 flex-1 leading-tight"><span className="block text-sm font-semibold">{s[0]}</span><span className="block text-[11px] text-slate-600">{s[3]}</span></span>
                        <span className="text-xs font-bold">{amount(s)}</span>
                      </button>
                    ))}
                  </div>
                  <div className={`transition-opacity duration-500 ${picked ? '' : 'opacity-40'}`}>
                    <p className="mt-3.5 text-xs font-semibold text-slate-600">{tx('Y una hora para mañana')}</p>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      {TIMES.map((h) => <button key={h} type="button" disabled={!picked} aria-pressed={time === h} onClick={() => setTime(h)} className="lpx-pick min-h-11 rounded-xl text-sm font-semibold tabular-nums">{h}</button>)}
                    </div>
                  </div>
                  <button type="button" disabled={!picked || !time} onClick={() => setSent(true)} className="absolute inset-x-3.5 bottom-4 min-h-12 rounded-2xl text-sm font-bold text-white transition duration-300 disabled:opacity-35" style={{ background: biz.color }}>{tx('Reservar')}</button>
                </div>
              )}
            </Phone>
          </div>
          {/* Lo que ve el dueño */}
          <div className="lpx-side lpx-side-back" {...inert(!owner)}>
            <Phone>
              <div className="h-full bg-[#faf9f7] px-4 pt-11 text-left">
                {owner && picked && (
                  <div className="lpx-push rounded-2xl bg-[#14100e] p-3 text-white shadow-xl" role="status">
                    <p className="flex items-center gap-2 text-[11px] text-white/75"><span className="lp-ring flex h-6 w-6 items-center justify-center rounded-lg bg-[#ff6b1a] text-[#140a04]"><Ico name="bell" className="h-3.5 w-3.5" /></span>{tx('Citora · ahora')}</p>
                    <p className="mt-1.5 text-sm font-bold">{tx('Nueva reserva')}</p>
                    <p className="text-xs text-white/85">{picked[0]}, {tx('mañana a las {h}', { h: time ?? '' })}</p>
                  </div>
                )}
                <p className="mt-4 flex items-baseline justify-between text-lg font-extrabold">{tx('Mañana')}<span className="rounded-full bg-[#d4f2e1] px-2 py-0.5 text-[10px] font-bold text-[#0b5531]">{tx('{length} citas', { length: 3 })}</span></p>
                <ul className="mt-3 space-y-2">
                  {[...biz.others.map((o) => [...o, '']), [time ?? '', tx('Tú'), picked?.[0] ?? '', '1']].sort((a, b) => minutes(a[0]) - minutes(b[0])).map(([h, who, what, mine]) => (
                    <li key={who} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 ${mine ? `bg-[#fff1e8] ring-2 ring-[#ff6b1a] ${owner ? 'lpx-row-in' : ''}` : 'bg-white ring-1 ring-[#ecebe7]'}`}>
                      <span className="w-10 text-xs font-bold tabular-nums text-[#62657a]">{h}</span>
                      <span className="min-w-0 flex-1 leading-tight"><span className="block text-sm font-semibold">{who}</span><span className="block text-[11px] text-[#62657a]">{what}</span></span>
                      {mine && <span className="rounded-full bg-[#ff6b1a] px-2 py-0.5 text-[10px] font-bold text-[#140a04]">{tx('Nueva')}</span>}
                    </li>
                  ))}
                </ul>
                <button ref={again} type="button" onClick={reset} className="absolute inset-x-4 bottom-4 min-h-12 rounded-2xl bg-[#14100e] text-sm font-bold text-white">{tx('Probar otra vez')}</button>
              </div>
            </Phone>
          </div>
        </div>
        <p className="mt-5 text-sm font-semibold text-[#d6d3d1]" aria-live="polite">{owner ? tx('Así lo ves tú') : tx('Así lo ve tu cliente')}</p>
        {owner && <Link to="/crear" className="lpx-btn mt-5 inline-flex min-h-[52px] items-center justify-center rounded-[10px] px-7 font-semibold lg:hidden">{tx('Crear la mía')}</Link>}
      </div>
    </div>
  )
}

/* ---------------- Funciones: ocho piezas que se tocan ---------------- */

const PIECES: [string, string, string][] = [
  ['noche', tx('Abierta las 24 horas'), tx('Reservan de noche, en domingo o mientras atiendes.')],
  ['mensaje', tx('Menos citas perdidas'), IS_INT ? tx('Mandas el recordatorio por WhatsApp con un toque. Con Pro, además, sale solo por correo.') : tx('Mandas el recordatorio por WhatsApp con un toque, ya escrito.')],
  ['campana', tx('Aviso de cada reserva'), tx('Tu móvil suena con cada cita nueva. La confirmas con un toque.')],
  ['local', tx('Tu web, tu marca'), tx('Tu logo, tus colores y tu propio enlace.')],
  ['estrella', tx('Opiniones que venden'), tx('Tus reseñas y fotos convencen a los clientes nuevos.')],
  ['cupon', tx('Clientes que vuelven'), tx('Cupones, bonos y lista de espera para llenar huecos.')],
  ['numeros', tx('Tus números claros'), tx('Ves lo que cobras y lo que gastas cada mes.')],
  ['equipo', tx('Tu equipo, en orden'), tx('Cada profesional con su agenda, sus servicios y su enlace.')],
]

export function Pieces() {
  const { ref, near } = useNear<HTMLUListElement>()
  const { ref: seen, inView } = useInView<HTMLDivElement>('-15% 0px')
  const [moves] = useState(canRun3D)
  const [open, setOpen] = useState<string | null>(null)
  return (
    <div ref={seen}>
      <ul ref={ref} className="mt-10 grid grid-cols-2 gap-3 sm:mt-14 sm:gap-4 lg:grid-cols-4">
        {PIECES.map(([key, title, text], i) => (
          <li key={key}>
            <button type="button" aria-expanded={open === key} onClick={() => setOpen(open === key ? null : key)} data-seen={inView ? '' : undefined} style={{ ['--i' as string]: i } as CSSProperties} className="lpx-piece h-full w-full rounded-[18px] px-3 pb-4 pt-3 text-center">
              <span className="lpx-piece-art" aria-hidden>
                {near && <span key={open === key ? 'on' : 'off'} className={`lpx-piece-img ${moves ? 'lpx-piece-strip' : ''}`} style={{ backgroundImage: `url(${img(moves ? key : `${key}-quieta`)})` }} />}
              </span>
              <span className="block text-[15px] font-semibold leading-snug text-[#f7f2ec] sm:text-base">{title}</span>
              <span className="lpx-piece-text text-sm leading-snug text-[#d6d3d1]"><span>{text}</span></span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

/* ---------------- Antes y ahora: se arrastra la línea ---------------- */

function Half({ title, tone, children }: { title: string; tone: string; children: ReactNode }) {
  return (
    <div className={`h-full px-5 py-6 sm:px-9 sm:py-8 ${tone}`}>
      <p className="mb-5 text-lg font-extrabold tracking-tight sm:text-xl">{title}</p>
      <div className="max-w-[330px]">{children}</div>
    </div>
  )
}

export function BeforeAfter() {
  const { ref, inView } = useInView<HTMLDivElement>('-25% 0px')
  const [at, setAt] = useState(88)
  const [mine, setMine] = useState(false)
  // Al llegar, la línea se mueve sola una vez para enseñar que se arrastra
  useEffect(() => {
    if (!inView || mine) return
    if (prefersReducedMotion()) { setAt(50); return }
    const start = performance.now()
    let f = 0
    const go = (t: number) => {
      const k = Math.min(1, (t - start) / 1500)
      setAt(88 - 50 * (1 - Math.pow(1 - k, 3)))
      if (k < 1) f = requestAnimationFrame(go)
    }
    f = requestAnimationFrame(go)
    return () => cancelAnimationFrame(f)
  }, [inView, mine])
  return (
    <div ref={ref} className="lpx-split relative mt-10 h-[400px] max-w-4xl overflow-hidden rounded-[20px] sm:mt-14" style={{ ['--at' as string]: `${at}%` } as CSSProperties}>
      <div className="absolute inset-0"><Half title={tx('Con Citora')} tone="bg-[#fff4ec] text-[#14100e] sm:flex sm:flex-col sm:items-end"><AgendaClean /></Half></div>
      <div className="lpx-split-top absolute inset-0"><Half title={tx('Antes')} tone="bg-[#2a2422] text-[#f7f2ec]"><ChatChaos dark /></Half></div>
      <span className="lpx-split-line" aria-hidden><span><Ico name="arrow" className="h-4 w-4 rotate-180" /><Ico name="arrow" className="h-4 w-4" /></span></span>
      <input type="range" min={0} max={100} value={Math.round(at)} onChange={(e) => { setMine(true); setAt(Number(e.target.value)) }} aria-label={tx('Comparar antes y con Citora')} className="lpx-split-range" />
    </div>
  )
}
