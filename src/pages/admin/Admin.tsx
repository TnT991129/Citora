// Panel de administrador de Citora (modelo C, «barra de iconos», el mismo que el panel del dueño): a la
// izquierda Inicio, Negocios, Cobros, Números y Mensajes (y abajo Ajustes y Salir); cada sección con
// varias opciones abre su menú al lado, que lleva directo a la parte de la pantalla. Arriba, el buscador
// (Ctrl K / ⌘K: negocios por nombre o código y cualquier opción) y el cambio Cuba / Internacional con
// sus comprobantes por revisar. En el móvil, barra abajo y las opciones en pestañas deslizables.
// Todas las pantallas son las de siempre: solo cambia dónde están.
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { useRefreshOnReturn } from '../../lib/refresh'
import { Navigate } from 'react-router-dom'
import { RefreshButton } from '../../components/RefreshButton'
import { Button, CitoraLogo, PageLoader } from '../../components/ui'
import { stopTracking } from '../../lib/analytics'
import { useSession } from '../../lib/auth'
import { CITORA_COLOR, setBrandColor } from '../../lib/brand'
import { setAppManifest } from '../../lib/pwa'
import { supabase } from '../../lib/supabase'
import { Icon } from '../panel/Panel'
import { norm } from '../panel/nav'
import '../landing/night-theme.css'
import '../panel/panel-night.css'
import { AdminHome } from './AdminHome'
import AdminSettings, { AdminPushSection } from './AdminSettings'
import AdminStats from './AdminStats'
import { Businesses, type BizFilter } from './Businesses'
import { MARKETS, type AdminOwner, type Market } from './adminData'
import { PageTitle, SettingsGroup } from './adminUi'
import { Payments } from './Payments'
import Surveys from './Surveys'

/** Una opción del menú: su pantalla y, si la pantalla tiene varias partes, a cuál lleva */
interface Item { id: string; label: string; icon: string; hint?: string; filter?: BizFilter; anchor?: string; manual?: boolean }
interface Section { key: AdminTab; label: string; icon: string; desc: string; items: Item[]; bottom?: boolean }

const SECTIONS: Section[] = [
  { key: 'inicio', label: 'Inicio', icon: 'home', desc: 'Lo que tienes que hacer hoy', items: [
    { id: 'hoy', label: 'Para hoy', icon: 'home', hint: 'comprobantes, pruebas que acaban, atascados y vencidos' },
  ] },
  { key: 'negocios', label: 'Negocios', icon: 'store', desc: 'Todos los negocios y sus fichas', items: [
    { id: 'negocios', label: 'Negocios', icon: 'store', filter: 'todos', hint: 'filtros, buscador, ficha, WhatsApp, dar días, cortesía, contraseña, inhabilitar, borrar' },
    { id: 'sinnegocio', label: 'Cuentas sin negocio', icon: 'users', filter: 'sin_negocio', hint: 'se registraron y no crearon su negocio' },
  ] },
  { key: 'cobros', label: 'Cobros', icon: 'card', desc: 'Comprobantes y pagos', items: [
    { id: 'comprobantes', label: 'Comprobantes', icon: 'receipt', anchor: 'comprobantes', hint: 'aprobar o rechazar capturas de pago' },
    { id: 'pagos', label: 'Pagos registrados', icon: 'card', anchor: 'pagos', hint: 'corregir o borrar un pago' },
    { id: 'pagomanual', label: 'Registrar pago a mano', icon: 'plus', manual: true, hint: 'un pago hecho fuera de la app' },
  ] },
  { key: 'numeros', label: 'Números', icon: 'chart', desc: 'Cómo va Citora', items: [
    { id: 'dinero', label: 'Dinero', icon: 'cash', anchor: 'dinero', hint: 'cobrado por mes' },
    { id: 'crecimiento', label: 'Negocios y prueba', icon: 'chart', anchor: 'crecimiento', hint: 'embudo, tipos, nuevos por mes' },
    { id: 'reservas', label: 'Reservas', icon: 'calendar', anchor: 'reservas', hint: 'los que más reservan' },
    { id: 'invitaciones', label: 'Invitaciones', icon: 'gift', anchor: 'invitaciones', hint: 'quién invitó a quién' },
    { id: 'trafico', label: 'Visitas y tráfico', icon: 'globe', anchor: 'trafico', hint: 'visitantes, conversión, de dónde vienen' },
  ] },
  { key: 'mensajes', label: 'Mensajes', icon: 'bell', desc: 'Hablar con los dueños', items: [
    { id: 'encuestas', label: 'Encuestas', icon: 'scroll', anchor: 'encuestas', hint: 'preguntar a los dueños' },
    { id: 'avisos', label: 'Avisos en este dispositivo', icon: 'bell', anchor: 'avisos', hint: 'notificación de negocio nuevo' },
  ] },
  { key: 'ajustes', label: 'Ajustes', icon: 'gear', desc: 'Cómo funciona Citora', bottom: true, items: [
    { id: 'cobro', label: 'Dónde te pagan', icon: 'card', anchor: 'cobro', hint: 'tarjeta o PayPal' },
    { id: 'precios', label: 'Mensualidades', icon: 'cash', anchor: 'precios', hint: 'precio de cada plan' },
    { id: 'prueba', label: 'Prueba y descuentos', icon: 'hourglass', anchor: 'prueba', hint: 'días gratis y descuentos' },
    { id: 'contacto', label: 'Contacto', icon: 'whatsapp', anchor: 'contacto', hint: 'tu WhatsApp y el grupo' },
    { id: 'nuevos', label: 'Negocios nuevos', icon: 'clock', anchor: 'nuevos', hint: 'zona horaria inicial' },
    { id: 'tecnico', label: 'Técnico', icon: 'gear', anchor: 'tecnico', hint: 'avisos push y fotos' },
  ] },
]

export type AdminTab = 'inicio' | 'negocios' | 'cobros' | 'numeros' | 'mensajes' | 'ajustes'

const TAB_KEY = 'citora:admin-pestana'
const MARKET_KEY = 'citora:admin-version'

function savedMarket(): Market {
  try {
    return localStorage.getItem(MARKET_KEY) === 'int' ? 'int' : 'cu'
  } catch {
    return 'cu'
  }
}

function savedTab(): AdminTab {
  try {
    const t = sessionStorage.getItem(TAB_KEY)
    if (SECTIONS.some((x) => x.key === t)) return t as AdminTab
  } catch {
    /* sin almacenamiento se empieza en Inicio */
  }
  return 'inicio'
}

export default function Admin() {
  const session = useSession()
  const [isAdmin, setIsAdmin] = useState<boolean | undefined>(undefined)
  const [tab, setTabState] = useState<AdminTab>(savedTab)
  const [itemId, setItemId] = useState<string>(() => SECTIONS.find((x) => x.key === savedTab())!.items[0].id)
  const [bizFilter, setBizFilter] = useState<BizFilter>('todos')
  const [openBiz, setOpenBiz] = useState<string | null>(null)
  const [manual, setManual] = useState(0)
  const [market, setMarketState] = useState<Market>(savedMarket)
  const [palette, setPalette] = useState(false)
  // A qué parte de la pantalla bajar (n cambia para repetir la misma)
  const [target, setTarget] = useState<{ anchor: string; n: number } | null>(null)
  // Comprobantes por revisar de cada versión
  const [pending, setPending] = useState<Record<Market, number>>({ cu: 0, int: 0 })
  // La pantalla se vuelve a montar al cambiar (así cada una empieza limpia, como siempre)
  const [mount, setMount] = useState(0)

  const setMarket = useCallback((m: Market) => {
    setMarketState(m)
    setOpenBiz(null)
    window.scrollTo(0, 0)
    try {
      localStorage.setItem(MARKET_KEY, m)
    } catch {
      /* sin almacenamiento se empieza en Cuba */
    }
  }, [])

  const show = useCallback((t: AdminTab, item: Item, extra?: { openBiz?: string }) => {
    setTabState(t)
    setItemId(item.id)
    setBizFilter(item.filter || 'todos')
    setOpenBiz(extra?.openBiz || null)
    setMount((n) => n + 1)
    if (item.manual) setManual((n) => n + 1)
    if (item.anchor && item !== SECTIONS.find((x) => x.key === t)!.items[0]) setTarget((o) => ({ anchor: item.anchor!, n: (o?.n || 0) + 1 }))
    else window.scrollTo(0, 0)
    // Al pulsar "Actualizar" se vuelve a la misma sección
    try {
      sessionStorage.setItem(TAB_KEY, t)
    } catch {
      /* sin almacenamiento se vuelve a Inicio */
    }
  }, [])

  /** Lo que usa Inicio para mandar a otra sección (con un filtro de negocios) */
  const go = useCallback((t: AdminTab, filter: BizFilter = 'todos') => {
    const sec = SECTIONS.find((x) => x.key === t)!
    show(t, { ...(sec.items.find((i) => i.filter === filter) || sec.items[0]), filter })
  }, [show])

  // Bajar a la parte elegida cuando ya está dibujada (las pantallas cargan sus datos primero)
  useEffect(() => {
    if (!target) return
    // Se espera a que esa parte deje de moverse (lo de encima va apareciendo al cargar sus datos)
    let tries = 0
    let last = NaN
    let still = 0
    const id = window.setInterval(() => {
      const el = document.getElementById(target.anchor)
      const y = el ? Math.round(el.getBoundingClientRect().top + window.scrollY) : NaN
      still = el && y === last ? still + 1 : 0
      last = y
      if (el && still >= 3) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' })
        window.clearInterval(id)
      } else if (++tries > 60) {
        el?.scrollIntoView({ block: 'start' })
        window.clearInterval(id)
      }
    }, 100)
    return () => window.clearInterval(id)
  }, [target])

  // Comprobantes por revisar: el número junto a "Cobros" (de la versión elegida) y junto a cada versión
  const countPending = useCallback(() => {
    supabase.from('payment_claims').select('currency, businesses(market)').eq('status', 'pendiente')
      .then(({ data }) => {
        const n = { cu: 0, int: 0 }
        for (const c of (data || []) as unknown as { currency?: string; businesses: { market?: Market } | null }[]) {
          n[c.businesses?.market || (c.currency === 'USD' ? 'int' : 'cu')]++
        }
        setPending(n)
      })
  }, [])

  useEffect(() => {
    setBrandColor(null)
    document.title = 'Administración · Citora'
    setAppManifest({ name: 'Citora Admin', path: 'admin', color: CITORA_COLOR })
    // Modales y avisos que se abren en <body>: también en oscuro
    document.body.classList.add('lpx-night', 'pn-body', 'pn-citora')
    return () => document.body.classList.remove('lpx-night', 'pn-body', 'pn-citora')
  }, [])

  useEffect(() => {
    if (!session) return
    supabase.rpc('is_platform_admin').then(({ data }) => {
      setIsAdmin(Boolean(data))
      // Tus visitas a la portada no cuentan en las estadísticas
      if (data) stopTracking()
    })
  }, [session])

  useEffect(() => {
    if (isAdmin) countPending()
  }, [isAdmin, tab, countPending])
  // Si la app se quedó abierta, el número se pone al día al volver a ella y cada 2 minutos
  useRefreshOnReturn(countPending, 2 * 60_000, isAdmin)

  // Ctrl K / ⌘K abre el buscador
  useEffect(() => {
    if (!isAdmin) return
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPalette((p) => !p)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isAdmin])

  if (session === null) return <Navigate to="/entrar?next=%2Fadmin" replace />
  if (session === undefined || isAdmin === undefined) return <PageLoader />
  if (!isAdmin) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
        <CitoraLogo className="text-xl" />
        <h1 className="text-xl font-bold">Esta cuenta no es de administrador</h1>
        <p className="text-slate-600">
          Estás conectado como <b>{session.user.email}</b>, que es la cuenta de un negocio. Para ver tu panel de administrador entra con tu correo de administrador.
        </p>
        <Button block onClick={() => supabase.auth.signOut()}>Entrar con otra cuenta</Button>
      </div>
    )
  }

  const section = SECTIONS.find((x) => x.key === tab)!
  const withSub = section.items.length > 1
  const badge = (key: AdminTab) => (key === 'cobros' ? pending[market] : 0)
  const signOut = () => supabase.auth.signOut()

  const railLink = (sec: Section) => (
    <button key={sec.key} type="button" className="pn-rl" onClick={() => show(sec.key, sec.items[0])} aria-current={tab === sec.key ? 'page' : undefined}>
      <Icon name={sec.icon} className="h-5 w-5" />
      {sec.label}
      {badge(sec.key) > 0 && <span className="pn-dot">{badge(sec.key)}</span>}
    </button>
  )

  return (
    <div className="pn-app pn-citora lpx-app min-h-dvh">
      {/* Ordenador: barra de iconos */}
      <nav className="pn-rail hidden lg:flex" aria-label="Secciones del panel">
        <span className="pn-logo" title="Citora Admin"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand text-lg font-extrabold text-white">C</span></span>
        {SECTIONS.filter((x) => !x.bottom).map(railLink)}
        <span className="flex-1" />
        {SECTIONS.filter((x) => x.bottom).map(railLink)}
        <button type="button" className="pn-rl" onClick={signOut}>
          <Icon name="logout" className="h-5 w-5" />
          Salir
        </button>
      </nav>

      {/* Ordenador: el menú de la sección */}
      {withSub && (
        <aside className="pn-sub hidden lg:block" aria-label={section.label}>
          <h2>{section.label}</h2>
          <p>{section.desc}</p>
          {section.items.map((i) => (
            <button key={i.id} type="button" className="pn-si" onClick={() => show(tab, i)} aria-current={itemId === i.id ? 'page' : undefined}>
              <Icon name={i.icon} className="h-[18px] w-[18px]" />
              <span className="flex-1 truncate">{i.label}</span>
              {i.id === 'comprobantes' && pending[market] > 0 && <span className="pn-count">{pending[market]}</span>}
            </button>
          ))}
        </aside>
      )}

      <div className={`min-h-dvh pb-24 lg:pb-10 ${withSub ? 'lg:pl-[304px]' : 'lg:pl-[76px]'}`}>
        {/* Ordenador: buscador y versión */}
        <header className="pn-top hidden lg:flex">
          <button type="button" className="pn-cmd" onClick={() => setPalette(true)}>
            <Icon name="search" className="h-4 w-4" />
            <span>Buscar un negocio o una opción…</span>
            <span className="pn-kbd">{/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘K' : 'Ctrl K'}</span>
          </button>
          <div className="ml-auto flex items-center gap-2">
            <MarketPicker value={market} onChange={setMarket} pending={pending} />
            <RefreshButton onImage />
          </div>
        </header>

        {/* Móvil: arriba */}
        <header className="pn-mtop flex lg:hidden">
          <CitoraLogo className="text-lg" />
          <span className="rounded-md bg-white/10 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white/60">Admin</span>
          <span className="flex-1" />
          <button type="button" className="pn-ibtn" onClick={() => setPalette(true)} aria-label="Buscar un negocio o una opción">
            <Icon name="search" className="h-5 w-5" />
          </button>
          <RefreshButton onImage />
        </header>

        <main className={`mx-auto px-4 py-5 lg:px-8 lg:py-7 ${tab === 'negocios' || tab === 'inicio' ? 'max-w-6xl' : 'max-w-5xl'}`}>
          <div className="mb-4 lg:hidden"><MarketPicker value={market} onChange={setMarket} pending={pending} /></div>
          {withSub && (
            <nav className="pn-tabs flex lg:hidden" aria-label={section.label}>
              {section.items.map((i) => (
                <button key={i.id} type="button" className="pn-tab" onClick={() => show(tab, i)} aria-current={itemId === i.id ? 'page' : undefined}>{i.label}</button>
              ))}
            </nav>
          )}
          <div key={`${tab}-${market}-${mount}`} className="ui-page">
            {tab === 'inicio' && <AdminHome go={go} market={market} />}
            {tab === 'negocios' && <Businesses initialFilter={bizFilter} market={market} initialOpen={openBiz} />}
            {tab === 'cobros' && <Payments onChanged={countPending} market={market} pickNow={manual} />}
            {tab === 'numeros' && <AdminStats market={market} />}
            {tab === 'mensajes' && <Messages />}
            {tab === 'ajustes' && <AdminSettings market={market} />}
          </div>
        </main>
      </div>

      {/* Móvil: barra de abajo (Mensajes, Ajustes y Salir, en Más) */}
      <nav className="pn-bnav safe-bottom grid lg:hidden" aria-label="Secciones del panel">
        {SECTIONS.filter((x) => ['inicio', 'negocios', 'cobros', 'numeros'].includes(x.key)).map((sec) => (
          <button key={sec.key} type="button" className="pn-bl" onClick={() => show(sec.key, sec.items[0])} aria-current={tab === sec.key ? 'page' : undefined}>
            <span className="pn-pill relative">
              <Icon name={sec.icon} className="h-[22px] w-[22px]" />
              {badge(sec.key) > 0 && <span className="pn-dot !right-1 !top-0">{badge(sec.key)}</span>}
            </span>
            {sec.label}
          </button>
        ))}
        <button type="button" className="pn-bl" onClick={() => setPalette(true)} aria-current={tab === 'mensajes' || tab === 'ajustes' ? 'page' : undefined}>
          <span className="pn-pill relative"><Icon name="grid" className="h-[22px] w-[22px]" /></span>
          Más
        </button>
      </nav>

      {palette && (
        <Palette
          market={market}
          onClose={() => setPalette(false)}
          onItem={(sec, item) => { setPalette(false); show(sec, item) }}
          onBusiness={(o) => {
            setPalette(false)
            if (o.market && o.market !== market) setMarket(o.market)
            show('negocios', SECTIONS[1].items[o.id ? 0 : 1], { openBiz: o.user_id })
          }}
          onSignOut={signOut}
        />
      )}
    </div>
  )
}

/** Mensajes: encuestas a los dueños y avisos en este dispositivo (antes, dentro de Ajustes) */
function Messages() {
  return (
    <div>
      <PageTitle title="Mensajes" sub="Habla con los dueños y decide qué te avisa." />
      <div className="divide-y divide-slate-200">
        <SettingsGroup id="encuestas" title="Encuestas" desc="Preguntas cortas que ven los dueños en su panel. Se guardan solas.">
          <Surveys />
        </SettingsGroup>
        <SettingsGroup id="avisos" title="Avisos en este dispositivo" desc="Te llega una notificación cuando un negocio nuevo se registra.">
          <AdminPushSection />
        </SettingsGroup>
      </div>
    </div>
  )
}

/** Buscador: negocios por nombre, código, enlace, correo o WhatsApp, y cualquier opción del panel */
function Palette({ market, onClose, onItem, onBusiness, onSignOut }: {
  market: Market
  onClose: () => void
  onItem: (sec: AdminTab, item: Item) => void
  onBusiness: (o: AdminOwner) => void
  onSignOut: () => void
}) {
  const [q, setQ] = useState('')
  const [active, setActive] = useState(0)
  const [owners, setOwners] = useState<AdminOwner[] | null>(null)
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let alive = true
    supabase.rpc('admin_list_owners').then(({ data }) => alive && setOwners((data as AdminOwner[]) || []), () => {})
    return () => {
      alive = false
    }
  }, [])

  const hits = useMemo(() => {
    const words = norm(q.trim()).split(/\s+/).filter(Boolean)
    const match = (...texts: (string | null | undefined)[]) => {
      const hay = norm(texts.filter(Boolean).join(' '))
      return words.every((w) => hay.includes(w))
    }
    const out: { key: string; group: string; label: string; hint?: string; icon: string; go: () => void }[] = []
    if (words.length && owners) {
      owners
        .filter((o) => match(o.name, o.code, o.slug, o.email, o.whatsapp))
        // Primero los de la versión que estás viendo
        .sort((a, b) => Number((b.market || 'cu') === market) - Number((a.market || 'cu') === market))
        .slice(0, 8)
        .forEach((o) => out.push({
          key: `b-${o.user_id}`,
          group: 'Negocios',
          label: o.name || o.email || 'Sin nombre',
          hint: [o.code, o.id ? MARKETS[(o.market || 'cu') as Market].flag : 'sin negocio'].filter(Boolean).join(' · '),
          icon: o.id ? 'store' : 'users',
          go: () => onBusiness(o),
        }))
    }
    for (const sec of SECTIONS) {
      for (const it of sec.items) {
        if (!match(it.label, sec.label, it.hint)) continue
        out.push({ key: `o-${it.id}`, group: 'Ir a', label: it.label, hint: it.label === sec.label ? undefined : sec.label, icon: it.icon, go: () => onItem(sec.key, it) })
      }
    }
    if (match('Salir cerrar sesión')) out.push({ key: 'salir', group: 'Ir a', label: 'Salir', icon: 'logout', go: onSignOut })
    return out
  }, [q, owners, market, onItem, onBusiness, onSignOut])

  useEffect(() => setActive(0), [q])
  useEffect(() => {
    listRef.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [active])

  const onKey = (e: ReactKeyboardEvent) => {
    if (e.key === 'Escape') onClose()
    else if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((i) => Math.min(i + 1, hits.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((i) => Math.max(i - 1, 0))
    } else if (e.key === 'Enter' && hits[active]) {
      e.preventDefault()
      hits[active].go()
    }
  }

  let lastGroup = ''
  return (
    <div className="pn-pal-bg ui-fade" onMouseDown={onClose}>
      <div className="pn-pal" role="dialog" aria-modal="true" aria-label="Buscar un negocio o una opción" onMouseDown={(e) => e.stopPropagation()}>
        <div className="relative">
          <Icon name="search" className="pointer-events-none absolute left-4 top-[17px] h-[18px] w-[18px] text-[var(--pn-mut)]" />
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={onKey}
            placeholder="Nombre o código de un negocio, o una opción"
            aria-label="Buscar un negocio o una opción"
            enterKeyHint="go"
          />
          <button type="button" onClick={onClose} className="pn-ibtn absolute right-1.5 top-[5px] sm:!hidden" aria-label="Cerrar">
            <Icon name="x" className="h-5 w-5" />
          </button>
        </div>
        <div className="pn-pal-list" ref={listRef}>
          {hits.length === 0 && <p className="px-3 py-6 text-center text-sm text-[var(--pn-mut)]">No hay nada con «{q}»</p>}
          {hits.map((h, i) => {
            const headTxt = h.group !== lastGroup ? <p className="pn-pal-h">{h.group}</p> : null
            lastGroup = h.group
            return (
              <div key={h.key}>
                {headTxt}
                <button type="button" className="pn-mi" data-active={i === active} onMouseEnter={() => setActive(i)} onClick={h.go}>
                  <Icon name={h.icon} className="h-[18px] w-[18px] text-[var(--pn-mut)]" />
                  <span className="truncate">{h.label}</span>
                  {h.hint && <small>{h.hint}</small>}
                </button>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

/** Cuba o Internacional: con el número de comprobantes por revisar de cada una */
function MarketPicker({ value, onChange, pending }: { value: Market; onChange: (m: Market) => void; pending: Record<Market, number> }) {
  return (
    <div className="pn-mk flex" role="radiogroup" aria-label="Versión de Citora">
      {(['cu', 'int'] as const).map((m) => (
        <button key={m} type="button" role="radio" aria-checked={value === m} onClick={() => onChange(m)}>
          <span aria-hidden>{MARKETS[m].flag}</span> {MARKETS[m].label}
          {pending[m] > 0 && <span className="pn-count">{pending[m]}</span>}
        </button>
      ))}
    </div>
  )
}
