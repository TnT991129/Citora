// Marco del panel nuevo (modelo C, «la agenda manda»): barra de iconos y menú de la sección en el
// ordenador, barra de arriba con el buscador y «+ Nuevo», y en el móvil la barra de abajo con el «+».
// Las pantallas de dentro son las de siempre (Panel.tsx decide cuál se ve).
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { LangSwitch } from '../../components/LangSwitch'
import { BusinessAvatar } from '../../components/ui'
import { dayTitle, calendarDaysLeft, todayKey } from '../../lib/format'
import { t, tn } from '../../lib/i18n'
import { IS_INT } from '../../lib/market'
import { applyPanelBg, savedPanelBg, savedPanelLight } from '../../lib/panelTheme'
import { supabase } from '../../lib/supabase'
import type { CustomerSummary, MyStatus } from '../../lib/types'
import { publicUrl } from '../../lib/url'
import { waLink } from '../../lib/whatsapp'
import { usePanel } from './context'
import { firstSub, norm, searchableItems, SECTIONS, sectionOf, type NavAction, type NavItem, type NavSection } from './nav'
import { Icon } from './Panel'

/** Lo que se puede crear desde «+ Nuevo» (ordenador) y desde el «+» (móvil) */
function useNewActions() {
  const { base, link } = usePanel()
  return [
    { id: 'cita', label: t('Nueva cita'), icon: 'calendar', to: `${base}?nueva=1` },
    { id: 'cerrar', label: t('Cerrar un día u hora'), icon: 'ban', to: `${link('horario')}#cerrar` },
    { id: 'gasto', label: t('Gasto'), icon: 'receipt', to: link('gastos') },
    { id: 'ingreso', label: t('Ingreso extra'), icon: 'plus', to: link('ingresos') },
    { id: 'cupon', label: t('Cupón'), icon: 'gift', to: link('cupones') },
  ]
}

/** WhatsApp de ayuda y grupo de Citora (los pone el administrador) */
function useHelpLinks() {
  const [info, setInfo] = useState<{ support: string | null; community: string | null }>({ support: null, community: null })
  useEffect(() => {
    let alive = true
    supabase.rpc('get_payment_info').then(({ data }) => {
      const d = data as { admin_whatsapp?: string; community_url?: string } | null
      if (alive) setInfo({ support: d?.admin_whatsapp || null, community: d?.community_url || null })
    }, () => {})
    return () => {
      alive = false
    }
  }, [])
  return info
}

/** Citas por confirmar desde ahora (el número sobre «Agenda») */
function usePendingCount(): number {
  const { pathname } = useLocation()
  const [n, setN] = useState(0)
  useEffect(() => {
    let alive = true
    supabase
      .from('appointments')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'pendiente')
      .gte('starts_at', new Date().toISOString())
      .then(({ count, error }) => alive && !error && setN(count || 0), () => {})
    return () => {
      alive = false
    }
  }, [pathname])
  return n
}

/** Hace lo que pide una opción que no es una pantalla (tutorial, novedades, WhatsApp…) */
function useRunAction() {
  const { business, showTour, showNews, tutorial } = usePanel()
  const help = useHelpLinks()
  const run = useCallback((a: NavAction) => {
    if (a === 'tour' && !tutorial.active) showTour()
    if (a === 'news') showNews()
    if (a === 'web') window.open(publicUrl(business.slug), '_blank', 'noopener')
    if (a === 'support' && help.support) {
      window.open(waLink(help.support, t('Hola, soy de {name} (código {code}) y necesito ayuda con Citora.', { name: business.name, code: business.code })), '_blank', 'noopener')
    }
    if (a === 'community' && help.community) window.open(help.community, '_blank', 'noopener')
  }, [business, showTour, showNews, tutorial.active, help])
  /** Opciones que no se pueden usar aquí (sin número de ayuda, novedades en la internacional) */
  const hidden = useCallback((i: NavItem) => (i.action === 'support' && !help.support) || (i.action === 'community' && !help.community) || (i.action === 'news' && IS_INT), [help])
  return { run, hidden }
}

/** true en pantallas de ordenador (desde 1024 px, como lg de Tailwind) */
export function useWide(): boolean {
  const [wide, setWide] = useState(() => window.matchMedia('(min-width: 1024px)').matches)
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)')
    const on = () => setWide(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return wide
}

/** La parte de la ruta que va después de /panel-admin/ */
function useSub(): string {
  const { base } = usePanel()
  const { pathname } = useLocation()
  const path = pathname.replace(/\/+$/, '')
  return path.startsWith(base) ? path.slice(base.length).replace(/^\//, '') : ''
}

export function PanelShell({ blocked, banners, children }: { blocked: boolean; banners: ReactNode; children: ReactNode }) {
  const { status } = usePanel()
  const sub = useSub()
  const section = sectionOf(sub)
  const [palette, setPalette] = useState(false)
  // En la Agenda no: su «Día / Semana» ya está en la propia pantalla y así la agenda tiene más sitio
  const withSub = !blocked && !!section && section.items.length > 1 && section.id !== 'agenda'

  // El color de fondo que eligió el dueño en Ajustes (en este dispositivo); al salir, se quita
  const [light, setLight] = useState(savedPanelLight)
  useEffect(() => {
    applyPanelBg(savedPanelBg())
    setLight(savedPanelLight())
    const on = () => setLight(savedPanelLight())
    window.addEventListener('pn:fondo', on)
    return () => {
      window.removeEventListener('pn:fondo', on)
      applyPanelBg('')
    }
  }, [])

  // Modales y avisos que se abren en <body>: también en oscuro
  useEffect(() => {
    // Con fondo claro no hay paleta de noche: las pantallas usan sus colores claros de siempre
    document.body.classList.add('pn-body')
    document.body.classList.toggle('lpx-night', !light)
    document.body.classList.toggle('pn-light-body', light)
    return () => document.body.classList.remove('lpx-night', 'pn-body', 'pn-light-body')
  }, [light])

  // Ctrl K / ⌘K abre el buscador (y la lupa de «Más», con el evento pn:buscar)
  useEffect(() => {
    if (blocked) return
    const open = () => setPalette(true)
    window.addEventListener('pn:buscar', open)
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPalette((p) => !p)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pn:buscar', open)
    }
  }, [blocked])

  return (
    <div className={`pn-app min-h-dvh ${light ? 'pn-light' : 'lpx-app'}`}>
      {!blocked && <Rail current={section} />}
      {withSub && <SubMenu section={section!} sub={sub} />}

      <div className={`min-h-dvh pb-24 lg:pb-10 ${blocked ? '' : withSub ? 'lg:pl-[304px]' : 'lg:pl-[76px]'}`}>
        <DeskTop blocked={blocked} status={status} onSearch={() => setPalette(true)} />
        <MobileTop blocked={blocked} onSearch={() => setPalette(true)} />
        {banners}
        <main className={`mx-auto px-4 py-5 lg:px-8 lg:py-7 ${sub === '' ? 'max-w-5xl lg:max-w-none' : sub === 'clientes' ? 'max-w-4xl lg:max-w-6xl' : sub === 'agenda' ? 'max-w-5xl' : 'max-w-4xl'}`}>
          {!blocked && section && section.items.length > 1 && <MobileTabs section={section} sub={sub} />}
          {children}
        </main>
      </div>

      {!blocked && <BottomNav sub={sub} />}
      {palette && <Palette onClose={() => setPalette(false)} />}
    </div>
  )
}

// ---------------------------------------------------------------------------------------------------
// Ordenador

function Rail({ current }: { current: NavSection | null }) {
  const { business, link } = usePanel()
  const pending = usePendingCount()
  const item = (s: NavSection) => (
    <Link
      key={s.id}
      to={link(firstSub(s))}
      className="pn-rl"
      aria-current={current?.id === s.id ? 'page' : undefined}
      data-tour={`nav-${s.id}`}
      title={s.label}
    >
      <Icon name={s.icon} className="h-[21px] w-[21px]" />
      <span>{s.label}</span>
      {s.id === 'agenda' && pending > 0 && <span className="pn-dot">{pending > 99 ? '99+' : pending}</span>}
    </Link>
  )
  return (
    <nav className="pn-rail hidden lg:flex" aria-label={t('Secciones del panel')}>
      <Link to={link('')} className="pn-logo" title={business.name}>
        <BusinessAvatar name={business.name} logo={business.logo_url} size={40} />
      </Link>
      {SECTIONS.filter((s) => !s.bottom).map(item)}
      <span className="flex-1" />
      {SECTIONS.filter((s) => s.bottom).map(item)}
    </nav>
  )
}

function SubMenu({ section, sub }: { section: NavSection; sub: string }) {
  const { link } = usePanel()
  const { run, hidden } = useRunAction()
  const here = sub.split('/')[0]
  return (
    <aside className="pn-sub hidden lg:block" aria-label={section.label}>
      <h2>{section.label}</h2>
      <p>{section.desc}</p>
      <div className="space-y-0.5">
        {section.items.filter((i) => !hidden(i)).map((i) => {
          const inner = (
            <>
              <Icon name={i.icon} className="h-[18px] w-[18px] shrink-0" />
              <span className="truncate">{i.label}</span>
              {i.locked && <span className="pn-lock" title={t('Pronto')}><Icon name="lock" className="h-3 w-3" /><span className="sr-only">{t('Pronto')}</span></span>}
              {i.action && i.action !== 'tour' && i.action !== 'news' && <Icon name="external" className="ml-auto h-3.5 w-3.5 opacity-50" />}
            </>
          )
          if (i.locked) return <div key={i.id} className="pn-si" aria-disabled="true">{inner}</div>
          if (i.action) return <button key={i.id} type="button" className="pn-si" onClick={() => run(i.action!)}>{inner}</button>
          return (
            <Link key={i.id} to={link(i.sub)} className="pn-si" data-tour={i.tour} aria-current={here === i.sub ? 'page' : undefined}>
              {inner}
            </Link>
          )
        })}
      </div>
    </aside>
  )
}

function DeskTop({ blocked, status, onSearch }: { blocked: boolean; status: MyStatus; onSearch: () => void }) {
  const { business, link } = usePanel()
  const mac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
  return (
    <header className="pn-top hidden lg:flex">
      {blocked ? (
        <span className="flex min-w-0 flex-1 items-center gap-3">
          <BusinessAvatar name={business.name} logo={business.logo_url} size={34} />
          <b className="truncate">{business.name}</b>
        </span>
      ) : (
        <>
          <button type="button" className="pn-cmd" onClick={onSearch}>
            <Icon name="search" className="h-4 w-4" />
            <span className="truncate">{t('Buscar o ir a…')}</span>
            <span className="pn-kbd">{mac ? '⌘K' : 'Ctrl K'}</span>
          </button>
          <span className="flex-1" />
          <PlanChip status={status} tz={business.timezone} to={link('plan')} />
          <a href={publicUrl(business.slug)} target="_blank" rel="noreferrer" className="pn-btn2">
            <Icon name="globe" className="h-4 w-4" /> {t('Mi página')}
          </a>
          <NewMenu />
        </>
      )}
      <LangSwitch />
    </header>
  )
}

/** «+ Nuevo»: menú con lo que se puede apuntar */
function NewMenu() {
  const actions = useNewActions()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', esc)
    }
  }, [open])
  return (
    <div className="relative" ref={ref}>
      <button type="button" className="pn-btn" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="menu">
        <Icon name="plus" className="h-4 w-4" /> {t('Nuevo')}
      </button>
      {open && (
        <div className="pn-menu right-0 top-[calc(100%+6px)]" role="menu">
          {actions.map((a) => (
            <button key={a.id} type="button" role="menuitem" className="pn-mi" onClick={() => { setOpen(false); navigate(a.to) }}>
              <Icon name={a.icon} className="h-[18px] w-[18px] text-[var(--pn-mut)]" /> {a.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/** "Prueba · 11 días" o "Vence en 3 días": lleva a Mensualidad */
export function PlanChip({ status, tz, to }: { status: MyStatus; tz: string; to: string }) {
  let text: string | null = null
  if (status.status === 'prueba') {
    const d = calendarDaysLeft(status.trial_ends_at, tz)
    text = d <= 0 ? t('Prueba · último día') : tn(d, 'Prueba · {n} día', 'Prueba · {n} días')
  } else if (status.status === 'activo' && status.paid_until && calendarDaysLeft(status.paid_until, tz) <= 5) {
    const d = calendarDaysLeft(status.paid_until, tz)
    text = d <= 0 ? t('Vence hoy') : tn(d, 'Vence en {n} día', 'Vence en {n} días')
  }
  if (!text) return null
  return <Link to={to} className="shrink-0 whitespace-nowrap rounded-full bg-brand/10 px-2.5 py-1 text-xs font-bold text-brand">{text}</Link>
}

// ---------------------------------------------------------------------------------------------------
// Móvil

function MobileTop({ blocked, onSearch }: { blocked: boolean; onSearch: () => void }) {
  const { business, status, link } = usePanel()
  return (
    <header className="pn-mtop flex lg:hidden">
      <BusinessAvatar name={business.name} logo={business.logo_url} size={36} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-bold leading-tight">{business.name}</p>
        <p className="truncate text-xs text-slate-500">{dayTitle(todayKey(business.timezone))}</p>
      </div>
      {!blocked && <PlanChip status={status} tz={business.timezone} to={link('plan')} />}
      <LangSwitch />
      {!blocked && (
        <button type="button" className="pn-ibtn" onClick={onSearch} aria-label={t('Buscar o ir a…')}>
          <Icon name="search" className="h-5 w-5" />
        </button>
      )}
    </header>
  )
}

/** En el móvil, las opciones de la sección (Dinero: Caja, Estadísticas, Gastos…) en pestañas */
function MobileTabs({ section, sub }: { section: NavSection; sub: string }) {
  const { link } = usePanel()
  const ref = useRef<HTMLElement>(null)
  const here = sub.split('/')[0]
  useEffect(() => {
    ref.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'nearest', inline: 'center' })
  }, [here])
  const items = section.items.filter((i) => !i.action)
  return (
    <nav ref={ref} className="pn-tabs flex lg:hidden" aria-label={section.label}>
      {items.map((i) =>
        i.locked ? (
          <span key={i.id} className="pn-tab" aria-disabled="true"><Icon name="lock" className="h-3.5 w-3.5" />{i.label}</span>
        ) : (
          <Link key={i.id} to={link(i.sub)} className="pn-tab" aria-current={here === i.sub ? 'page' : undefined}>{i.label}</Link>
        ),
      )}
    </nav>
  )
}

function BottomNav({ sub }: { sub: string }) {
  const { link, tutorial } = usePanel()
  const navigate = useNavigate()
  const actions = useNewActions()
  const [sheet, setSheet] = useState(false)
  const pending = usePendingCount()
  const sec = sectionOf(sub)?.id
  // Lo que no está en la barra (Mi página, Atraer, Equipo, Cuenta, Ayuda) cuelga de «Más»
  const inMore = sub === 'mas' || (!!sec && !['agenda', 'clientes', 'dinero'].includes(sec))
  // Altura real de la barra (con la franja de abajo del iPhone), para que las barras de «Guardar» de
  // algunas pantallas se pongan justo encima: bottom-[var(--pn-bnav-h)]. En pantallas grandes no se ve: 0
  const navRef = useRef<HTMLElement>(null)
  useEffect(() => {
    const el = navRef.current
    if (!el) return
    const root = document.documentElement.style
    const set = () => root.setProperty('--pn-bnav-h', `${el.offsetHeight}px`)
    set()
    const ro = new ResizeObserver(set)
    ro.observe(el, { box: 'border-box' })
    return () => {
      ro.disconnect()
      root.removeProperty('--pn-bnav-h')
    }
  }, [])
  const tab = (to: string, label: string, icon: string, on: boolean, tour?: string, badge?: number) => (
    <Link to={to} className="pn-bl" aria-current={on ? 'page' : undefined} data-tour={tour}>
      <span className="pn-pill relative">
        <Icon name={icon} className="h-[22px] w-[22px]" />
        {!!badge && <span className="pn-dot !right-1 !top-0">{badge > 99 ? '99+' : badge}</span>}
      </span>
      {label}
    </Link>
  )
  return (
    <>
      <nav ref={navRef} className="pn-bnav safe-bottom grid lg:hidden" aria-label={t('Secciones del panel')}>
        {tab(link(''), t('Agenda'), 'calendar', sec === 'agenda', 'nav-agenda', pending)}
        {tab(link('clientes'), t('Clientes'), 'users', sec === 'clientes', 'nav-clientes')}
        <button type="button" className="pn-bl" onClick={() => !tutorial.active && setSheet(true)} aria-label={t('Nuevo')} data-tour="fab">
          <span className="pn-plus"><Icon name="plus" className="h-6 w-6" /></span>
        </button>
        {tab(link('caja'), t('Dinero'), 'cash', sec === 'dinero', 'nav-dinero')}
        {tab(link('mas'), t('Más'), 'grid', inMore, 'nav-mas')}
      </nav>
      {sheet && (
        <div className="pn-sheet-bg ui-fade lg:hidden" onClick={() => setSheet(false)}>
          <div className="pn-sheet ui-sheet safe-bottom" onClick={(e) => e.stopPropagation()} role="menu" aria-label={t('Nuevo')}>
            <div className="pn-grab" />
            {actions.map((a) => (
              <button key={a.id} type="button" role="menuitem" className="pn-mi min-h-[50px] text-[15px]" onClick={() => { setSheet(false); navigate(a.to) }}>
                <Icon name={a.icon} className="h-5 w-5 text-[var(--pn-accT)]" /> {a.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  )
}

// ---------------------------------------------------------------------------------------------------
// Buscador «Buscar o ir a…»: opciones, clientes y acciones

interface Hit { key: string; group: string; label: string; hint?: string; icon: string; go: () => void }

function Palette({ onClose }: { onClose: () => void }) {
  const { link } = usePanel()
  const navigate = useNavigate()
  const actions = useNewActions()
  const { run, hidden } = useRunAction()
  const [q, setQ] = useState('')
  const [active, setActive] = useState(0)
  const [customers, setCustomers] = useState<CustomerSummary[] | null>(null)
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let alive = true
    supabase.rpc('owner_customers').then(({ data }) => alive && setCustomers((data as CustomerSummary[]) || []), () => {})
    return () => {
      alive = false
    }
  }, [])

  const hits = useMemo<Hit[]>(() => {
    const words = norm(q.trim()).split(/\s+/).filter(Boolean)
    const match = (...texts: (string | undefined)[]) => {
      const hay = norm(texts.filter(Boolean).join(' '))
      return words.every((w) => hay.includes(w))
    }
    const go = (to: string) => () => {
      onClose()
      navigate(to)
    }
    const out: Hit[] = []
    for (const a of actions) {
      if (match(a.label, t('nuevo crear apuntar'))) out.push({ key: `a-${a.id}`, group: t('Acciones'), label: a.label, icon: a.icon, go: go(a.to) })
    }
    for (const { item, section } of searchableItems()) {
      if (item.locked || hidden(item) || !match(item.label, section.label, item.keywords)) continue
      out.push({
        key: `o-${item.id}`,
        group: t('Ir a'),
        label: item.label,
        hint: item.label === section.label ? undefined : section.label,
        icon: item.icon,
        go: item.action ? () => { onClose(); run(item.action!) } : go(link(item.sub)),
      })
    }
    if (words.length && customers) {
      const digits = q.replace(/\D/g, '')
      customers
        .filter((c) => match(c.name) || (digits.length >= 3 && c.phone.replace(/\D/g, '').includes(digits)))
        .slice(0, 8)
        .forEach((c) => out.push({ key: `c-${c.phone}`, group: t('Clientes'), label: c.name, hint: c.phone, icon: 'users', go: go(`${link('clientes')}?q=${encodeURIComponent(c.name)}`) }))
    }
    return out
  }, [q, actions, customers, hidden, run, link, navigate, onClose])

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
      <div className="pn-pal" role="dialog" aria-modal="true" aria-label={t('Buscar o ir a…')} onMouseDown={(e) => e.stopPropagation()}>
        <div className="relative">
          <Icon name="search" className="pointer-events-none absolute left-4 top-[17px] h-[18px] w-[18px] text-[var(--pn-mut)]" />
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={onKey}
            placeholder={t('Busca una opción, un cliente o una acción')}
            aria-label={t('Buscar o ir a…')}
            enterKeyHint="go"
          />
          <button type="button" onClick={onClose} className="pn-ibtn absolute right-1.5 top-[5px] sm:!hidden" aria-label={t('Cerrar')}>
            <Icon name="x" className="h-5 w-5" />
          </button>
        </div>
        <div className="pn-pal-list" ref={listRef}>
          {hits.length === 0 && <p className="px-3 py-6 text-center text-sm text-[var(--pn-mut)]">{t('No hay nada con «{q}»', { q })}</p>}
          {hits.map((h, i) => {
            const head = h.group !== lastGroup ? <p className="pn-pal-h">{h.group}</p> : null
            lastGroup = h.group
            return (
              <div key={h.key}>
                {head}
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

export { useHelpLinks }
