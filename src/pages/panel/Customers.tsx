import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { HelpTip } from '../../components/HelpTip'
import { Alert, Button, Field, LinkButton, LoadError, Modal, PageLoader, StatusBadge, WhatsAppIcon, flash } from '../../components/ui'
import { servicesText } from '../../lib/appointments'
import { serverNow } from '../../lib/clockSkew'
import { birthdayText, daysInMonth, daysToBirthday, toBirthday } from '../../lib/birthday'
import { dateKey, fullDateFromIso, money, MONTHS, shortDate, timeOf, todayKey } from '../../lib/format'
import { errorMessage } from '../../lib/errors'
import { supabase } from '../../lib/supabase'
import type { Appointment, Business, CustomerPackage, CustomerSummary, Package } from '../../lib/types'
import { publicUrl } from '../../lib/url'
import { waLink } from '../../lib/whatsapp'
import { Congratulate } from './Birthdays'
import { usePanel } from './context'
import { LoyaltyBox } from './LoyaltyBox'
import { Locked, useModule } from './Locked'
import { useWide } from './Shell'
import { t as tx } from '../../lib/i18n'

type Sort = 'recientes' | 'visitas' | 'gasto' | 'nombre' | 'inactivos'
const INACTIVE_DAYS = 45
const TAGS = [tx('VIP'), tx('Frecuente'), tx('Nuevo'), tx('Puntual'), tx('Llega tarde'), tx('No viene')]

/** Hace tiempo que no viene: su última visita fue hace 45 días o más y no tiene ninguna cita pendiente */
function isLapsed(c: CustomerSummary): boolean {
  if (c.next_at || !c.last_visit) return false
  return Math.floor((serverNow() - new Date(c.last_visit).getTime()) / 86400000) >= INACTIVE_DAYS
}

type Filter = 'todos' | 'fieles' | 'lejos' | 'nuevos' | 'cumple'
/** Cumpleaños: los de los próximos 30 días */
const BIRTHDAY_DAYS = 30
const FILTERS: Record<Filter, { label: string; test: (c: CustomerSummary, today: string) => boolean }> = {
  todos: { label: tx('Todos'), test: () => true },
  fieles: { label: tx('Fieles'), test: (c) => c.visits >= 5 },
  lejos: { label: tx('No vuelven'), test: isLapsed },
  nuevos: { label: tx('Nuevos'), test: (c) => c.visits <= 1 && serverNow() - new Date(c.first_at).getTime() < 30 * 86400000 },
  cumple: { label: tx('Cumpleaños'), test: (c, today) => Boolean(c.birthday) && daysToBirthday(c.birthday!, today) <= BIRTHDAY_DAYS },
}

/** "Te echamos de menos": para escribir a quien hace tiempo que no viene */
export function missYouMessage(customer: string, business: string, url: string): string {
  const first = customer.trim().split(/\s+/)[0] || ''
  return tx('¡Hola{v}! Hace tiempo que no te vemos por {business} y te echamos de menos. 😊 Cuando quieras, reserva tu cita aquí: {url}', { v: first ? ` ${first}` : '', business: business, url: url })
}

export default function Customers() {
  const allowed = useModule('clientes')
  const { business } = usePanel()
  const [list, setList] = useState<CustomerSummary[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  // Desde el buscador del panel: ?q=Nombre (y si hay uno con ese nombre, se abre su ficha)
  const [params] = useSearchParams()
  const [q, setQ] = useState(() => params.get('q') || '')
  const [sort, setSort] = useState<Sort>('recientes')
  const [open, setOpen] = useState<CustomerSummary | null>(null)
  // Ordenador: lista a la izquierda y la ficha siempre abierta a la derecha (sin ventana)
  const wide = useWide()

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('owner_customers')
    if (error) setError(errorMessage(error))
    else {
      setError(null)
      const rows = data as CustomerSummary[]
      setList(rows)
      const wanted = params.get('q')
      const same = wanted ? rows.filter((c) => c.name === wanted) : []
      if (same.length === 1) setOpen(same[0])
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (allowed) load()
  }, [allowed, load])

  const [filter, setFilter] = useState<Filter>('todos')
  const today = todayKey(business.timezone)

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase()
    const digits = term.replace(/\D/g, '')
    const out = (list || []).filter((c) =>
      FILTERS[filter].test(c, today) && (
        !term ||
        c.name.toLowerCase().includes(term) ||
        (digits.length >= 3 && c.phone.includes(digits)) ||
        c.tags.some((t) => t.toLowerCase().includes(term))
      ),
    )
    const by: Record<Sort, (a: CustomerSummary, b: CustomerSummary) => number> = {
      recientes: () => 0, // ya vienen ordenados por actividad
      visitas: (a, b) => b.visits - a.visits,
      gasto: (a, b) => Number(b.spent) - Number(a.spent),
      nombre: (a, b) => a.name.localeCompare(b.name, 'es'),
      // Primero quien tiene más tiempo sin venir (sin ninguna visita, al final)
      inactivos: (a, b) => (a.last_visit || '9999').localeCompare(b.last_visit || '9999'),
    }
    if (filter === 'cumple' && sort === 'recientes') return [...out].sort((a, b) => daysToBirthday(a.birthday!, today) - daysToBirthday(b.birthday!, today))
    return [...out].sort(by[filter === 'lejos' && sort === 'recientes' ? 'inactivos' : sort])
  }, [list, q, sort, filter, today])

  if (!allowed) return <Locked module="clientes" />
  if (error && !list) return <LoadError what={tx('tus clientes')} detail={error} onRetry={() => { setError(null); load() }} />
  if (!list) return <PageLoader />

  const returning = list.filter((c) => c.visits >= 2).length
  // En el ordenador siempre hay una ficha a la vista: la elegida o, si la búsqueda la deja fuera, la primera de la lista
  const shown = wide ? filtered.find((c) => c.phone === open?.phone) || filtered[0] || null : null

  const listPart = (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-extrabold">{tx('Clientes')}</h1>
        <p className="text-slate-600">
          {list.length} {list.length === 1 ? tx('cliente') : tx('clientes')} · {returning} {tx('han vuelto más de una vez')}
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <input className="input sm:max-w-xs lg:max-w-none lg:flex-1" placeholder={tx('Buscar por nombre, teléfono o etiqueta…')} value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="input w-auto" value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label={tx('Ordenar')}>
          <option value="recientes">{tx('Más recientes')}</option>
          <option value="visitas">{tx('Más visitas')}</option>
          <option value="gasto">{tx('Más gasto')}</option>
          <option value="nombre">{tx('Nombre (A-Z)')}</option>
          <option value="inactivos">{tx('Más tiempo sin venir')}</option>
        </select>
      </div>

      <div className="no-scrollbar scroll-fade-x -mx-4 flex gap-2 overflow-x-auto px-4" role="tablist" aria-label={tx('Filtrar clientes')}>
        {(Object.keys(FILTERS) as Filter[]).map((k) => (
          <button
            key={k}
            role="tab"
            aria-selected={filter === k}
            onClick={() => setFilter(k)}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${filter === k ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200'}`}
          >
            {FILTERS[k].label}
            {k !== 'todos' && <span className="ml-1 opacity-60">{list.filter((c) => FILTERS[k].test(c, today)).length}</span>}
          </button>
        ))}
      </div>
      {filter === 'lejos' && (
        <p className="rounded-xl bg-brand/5 p-3 text-sm text-slate-600 ring-1 ring-brand/15">
          {tx('Escríbeles para que vuelvan. El mensaje ya va escrito y puedes cambiarlo antes de enviarlo.')}
        </p>
      )}

      {filter === 'cumple' && (
        <p className="rounded-xl bg-brand/5 p-3 text-sm text-slate-600 ring-1 ring-brand/15">
          {tx('Los de los próximos 30 días. Apunta la fecha en la ficha de cada cliente y ese día te avisamos para que le felicites.')}
        </p>
      )}

      {list.length === 0 && (
        <div className="card text-center text-slate-600">
          {tx('Cuando tus clientes reserven, aparecerán aquí con su historial.')}
        </div>
      )}

      <ul className="space-y-2">
        {filtered.map((c) => {
          const daysSince = c.last_visit ? Math.floor((serverNow() - new Date(c.last_visit).getTime()) / 86400000) : null
          const inactive = isLapsed(c)
          return (
          <li key={c.phone} className="relative">
            <button
              onClick={() => setOpen(c)}
              aria-current={wide && shown?.phone === c.phone ? 'true' : undefined}
              className={`card flex w-full items-center justify-between gap-3 text-left hover:ring-slate-300 aria-[current]:!border-brand ${inactive && c.phone.length >= 8 ? 'pb-14 sm:pb-4 sm:pr-36' : ''}`}
            >
              <div className="min-w-0">
                <p className="truncate font-semibold">
                  {c.name}
                  {c.tags.map((t) => <span key={t} className="chip ml-1.5 bg-slate-100 text-xs text-slate-600">{t}</span>)}
                </p>
                <p className="text-sm text-slate-500">
                  {c.visits} {c.visits === 1 ? tx('visita') : tx('visitas')}
                  {c.last_visit && <> {tx('· última')}{' '}{shortDate(dateKey(c.last_visit, business.timezone))}</>}
                  {c.no_shows > 0 && <span className="text-red-600"> · {c.no_shows} {tx('sin venir')}</span>}
                </p>
                {c.next_at && <p className="text-sm font-medium text-brand">{tx('Próxima:')}{' '}{shortDate(dateKey(c.next_at, business.timezone))} · {timeOf(c.next_at, business.timezone, true)}</p>}
                {c.birthday && daysToBirthday(c.birthday, today) <= BIRTHDAY_DAYS && (
                  <p className="text-sm font-medium text-slate-600"><span aria-hidden>🎂</span> {daysToBirthday(c.birthday, today) === 0 ? tx('Hoy es su cumpleaños') : birthdayText(c.birthday)}</p>
                )}
                {inactive && <p className="text-sm font-medium text-amber-700">⏰ {daysSince} {tx('días sin venir')}</p>}
              </div>
              <span className="shrink-0 font-semibold">{money(c.spent, business.currency)}</span>
            </button>
            {inactive && c.phone.length >= 8 && (
              <a
                href={waLink(c.phone, missYouMessage(c.name, business.name, publicUrl(business.slug)))}
                target="_blank"
                rel="noreferrer"
                className="absolute bottom-3 left-4 inline-flex items-center gap-1.5 rounded-lg bg-[#25D366] px-3 py-1.5 text-sm font-semibold text-[#05301a] shadow-sm sm:bottom-auto sm:left-auto sm:right-4 sm:top-1/2 sm:-translate-y-1/2"
              >
                <WhatsAppIcon className="h-4 w-4" /> {tx('Escribirle')}
              </a>
            )}
          </li>
          )
        })}
        {list.length > 0 && filtered.length === 0 && <p className="py-6 text-center text-slate-500">{tx('Nadie coincide con la búsqueda.')}</p>}
      </ul>
    </div>
  )

  if (wide) {
    return (
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] items-start gap-6">
        {listPart}
        <aside className="card sticky top-[74px] max-h-[calc(100dvh-96px)] overflow-y-auto" aria-label={tx('Ficha del cliente')}>
          {shown ? (
            <CustomerDetail key={shown.phone} customer={shown} business={business} onSaved={load} />
          ) : (
            <p className="py-10 text-center text-sm text-slate-500">{tx('Elige un cliente para ver su ficha.')}</p>
          )}
        </aside>
      </div>
    )
  }

  return (
    <>
      {listPart}
      {open && (
        <CustomerModal
          customer={open}
          business={business}
          onClose={() => setOpen(null)}
          onSaved={() => {
            setOpen(null)
            load()
          }}
        />
      )}
    </>
  )
}

/** La ficha en una ventana (móvil) */
function CustomerModal({ customer, business, onClose, onSaved }: {
  customer: CustomerSummary
  business: Business
  onClose: () => void
  onSaved: () => void
}) {
  return (
    <CustomerDetail customer={customer} business={business} onSaved={onSaved} onClose={onClose} />
  )
}

/** La ficha del cliente: datos, cifras, etiquetas, notas, bonos e historial */
function CustomerDetail({ customer: c, business, onSaved, onClose }: {
  customer: CustomerSummary
  business: Business
  onSaved: () => void
  /** Con onClose sale en una ventana (móvil), con el botón de guardar fijo abajo */
  onClose?: () => void
}) {
  const inModal = Boolean(onClose)
  const [history, setHistory] = useState<Appointment[] | null>(null)
  const [note, setNote] = useState(c.note || '')
  const [tags, setTags] = useState<string[]>(c.tags)
  const [bMonth, setBMonth] = useState(Number(c.birthday?.slice(0, 2) || 0))
  const [bDay, setBDay] = useState(Number(c.birthday?.slice(3) || 0))
  const [greeting, setGreeting] = useState(false)
  const isToday = Boolean(c.birthday) && daysToBirthday(c.birthday!, todayKey(business.timezone)) === 0
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    supabase
      .from('appointments')
      .select('*, appointment_services(name, price, duration_min)')
      .eq('customer_phone', c.phone)
      .order('starts_at', { ascending: false })
      .limit(50)
      .then(({ data, error }) => (error ? setError(errorMessage(error)) : setHistory((data as Appointment[]) || [])))
  }, [c.phone])

  const save = async () => {
    const birthday = toBirthday(bMonth, bDay)
    if (!birthday && (bMonth || bDay)) return setError(tx('Elige el día y el mes del cumpleaños, o déjalos vacíos.'))
    setBusy(true)
    setError(null)
    const { error } = await supabase.from('customer_notes').upsert({
      business_id: business.id,
      phone: c.phone,
      note: note.trim() || null,
      tags,
      // Solo si cambió: así guardar la ficha vale también con una base anterior
      ...(birthday !== (c.birthday || null) ? { birthday } : {}),
      updated_at: new Date().toISOString(),
    })
    setBusy(false)
    if (error) return setError(errorMessage(error))
    flash(tx('Ficha guardada'))
    onSaved()
  }

  const toggle = (t: string) => setTags((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t]))
  const first = c.name.split(' ')[0]
  const tz = business.timezone

  const avg = c.visits > 0 ? Number(c.spent) / c.visits : 0

  const saveBtn = <Button block onClick={save} loading={busy}>{tx('Guardar ficha')}</Button>
  const body = (
      <div className="space-y-4">
        {!inModal && <h2 className="text-xl font-extrabold tracking-tight">{c.name}</h2>}
        <div className="flex flex-wrap items-center gap-2">
          <a href={`tel:+${c.phone}`} className="font-mono text-slate-700">+{c.phone}</a>
          {c.email && <a href={`mailto:${c.email}`} className="break-all text-sm text-slate-600 underline">{c.email}</a>}
          <LinkButton href={waLink(c.phone, tx('Hola {first}, te escribo de {name}. ', { first: first, name: business.name }))} variant="whatsapp" size="sm" newTab>
            <WhatsAppIcon className="h-4 w-4" /> WhatsApp
          </LinkButton>
          <LinkButton
            href={waLink(c.phone, tx('Hola {first}, hace tiempo que no te vemos por {name}. ¿Te reservo una cita? Puedes elegir día y hora aquí: {publicUrl}', { first: first, name: business.name, publicUrl: publicUrl(business.slug) }))}
            variant="secondary"
            size="sm"
            newTab
          >
            {tx('Invitar a volver')}
          </LinkButton>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center">
          <Mini label={tx('Visitas')} value={String(c.visits)} />
          <Mini label={tx('Gastado')} value={money(c.spent, business.currency)} />
          <Mini label={tx('Gasto medio')} value={c.visits > 0 ? money(avg, business.currency) : '—'} />
          <Mini label={tx('Última visita')} value={c.last_visit ? shortDate(dateKey(c.last_visit, tz)) : '—'} />
          <Mini label={tx('Próxima cita')} value={c.next_at ? `${shortDate(dateKey(c.next_at, tz))} · ${timeOf(c.next_at, tz, true)}` : '—'} accent={Boolean(c.next_at)} small />
          <Mini label={tx('Sin venir')} value={String(c.no_shows)} warn={c.no_shows > 0} />
        </div>
        <p className="text-sm text-slate-500">
          {tx('Cliente desde el')}{' '}{fullDateFromIso(c.first_at, tz)} · {c.bookings} {c.bookings === 1 ? tx('reserva') : tx('reservas')}
          {c.cancelled > 0 && <> · {c.cancelled} {c.cancelled === 1 ? 'cancelada' : 'canceladas'}</>}
        </p>

        <div role="group" aria-labelledby="cli-tags">
          <span id="cli-tags" className="label">{tx('Etiquetas')}</span>
          <div className="flex flex-wrap gap-1.5">
            {TAGS.map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={tags.includes(t)}
                onClick={() => toggle(t)}
                className={`rounded-full px-3 py-1 text-sm font-medium ${tags.includes(t) ? 'bg-brand text-white' : 'bg-white ring-1 ring-slate-300'}`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
        <Field label={tx('Notas privadas')} hint={tx('Solo las ves tú. Ej. preferencias, alergias, cómo le gusta el corte.')}>
          <textarea className="input min-h-[80px]" maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>

        <div role="group" aria-labelledby="cli-cumple">
          <span id="cli-cumple" className="label">{tx('Cumpleaños')}</span>
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-2">
            <select className="input" value={bDay} onChange={(e) => setBDay(Number(e.target.value))} aria-label={tx('Día')}>
              <option value={0}>{tx('Día')}</option>
              {Array.from({ length: daysInMonth(bMonth) }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}
            </select>
            <select
              className="input"
              value={bMonth}
              onChange={(e) => {
                const m = Number(e.target.value)
                setBMonth(m)
                if (bDay > daysInMonth(m)) setBDay(0)
              }}
              aria-label={tx('Mes')}
            >
              <option value={0}>{tx('Mes')}</option>
              {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
            </select>
          </div>
          {isToday && c.phone.length >= 8 ? (
            <div className="mt-2 flex items-center justify-between gap-3 rounded-xl bg-brand/5 p-3 ring-1 ring-brand/15">
              <span className="text-sm font-semibold"><span aria-hidden>🎂</span> {tx('Hoy es su cumpleaños')}</span>
              <Button size="sm" onClick={() => setGreeting(true)}>{tx('Felicitar')}</Button>
            </div>
          ) : <p className="mt-1 text-xs text-slate-500">{tx('Ese día te avisamos para que le felicites, con un descuento si quieres.')}</p>}
        </div>
        {greeting && <Congratulate person={c} onClose={() => setGreeting(false)} />}

        <LoyaltyBox phone={c.phone} />

        <BonosSection phone={c.phone} business={business} />

        <div>
          <p className="mb-1 text-sm font-semibold text-slate-700">{tx('Historial')}</p>
          {!history ? (
            <PageLoader />
          ) : (
            <ul className="divide-y divide-slate-100 rounded-xl ring-1 ring-slate-200">
              {history.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
                  <span className="min-w-0">
                    <span className="font-medium">{shortDate(dateKey(a.starts_at, tz))} · {timeOf(a.starts_at, tz, true)}</span>
                    <span className="block truncate text-slate-500">{servicesText(a)} · {money(a.total, business.currency)}</span>
                  </span>
                  <StatusBadge status={a.status} />
                </li>
              ))}
            </ul>
          )}
        </div>
        {error && <Alert>{error}</Alert>}
      </div>
  )
  if (onClose) return <Modal open onClose={onClose} title={c.name} footer={saveBtn}>{body}</Modal>
  return (
    <>
      {body}
      <div className="sticky -bottom-4 -mx-4 mt-4 border-t border-slate-100 bg-white px-4 py-3 sm:-bottom-5 sm:-mx-5 sm:px-5">{saveBtn}</div>
    </>
  )
}

function BonosSection({ phone, business }: { phone: string; business: Business }) {
  const [list, setList] = useState<CustomerPackage[] | null>(null)
  const [types, setTypes] = useState<Package[]>([])
  const [selling, setSelling] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('customer_packages').select('*').eq('customer_phone', phone).order('sold_at', { ascending: false })
    if (error) setError(errorMessage(error))
    else setList((data as CustomerPackage[]) || [])
  }, [phone])

  useEffect(() => {
    load()
    supabase.from('packages').select('*').eq('active', true).then(({ data }) => setTypes((data as Package[]) || []))
  }, [load])

  const spendSession = async (cp: CustomerPackage) => {
    if (cp.sessions_left <= 0) return
    const { error } = await supabase.from('customer_packages').update({ sessions_left: cp.sessions_left - 1 }).eq('id', cp.id)
    if (error) return setError(errorMessage(error))
    load()
  }

  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <span className="flex items-center gap-1.5">
          <p className="text-sm font-semibold text-slate-700">{tx('Bonos')}</p>
          <HelpTip text={tx('Paquetes de sesiones prepagadas (ej. 5 cortes). Tú cobras por tu cuenta y descuentas una sesión aquí cada vez que la clienta viene.')} />
        </span>
        <button onClick={() => setSelling(true)} className="text-sm font-semibold text-brand">{tx('Vender bono')}</button>
      </div>
      {!list ? null : list.length === 0 ? (
        <p className="text-sm text-slate-400">{tx('No tiene ningún bono.')}</p>
      ) : (
        <ul className="space-y-1.5">
          {list.map((cp) => (
            <li key={cp.id} className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-sm">
              <span className="min-w-0 truncate"><b>{cp.package_name}</b> · {cp.sessions_left} {tx('de')}{' '}{cp.sessions_total}</span>
              <Button size="sm" variant="secondary" disabled={cp.sessions_left <= 0} onClick={() => spendSession(cp)}>{tx('Usar 1 sesión')}</Button>
            </li>
          ))}
        </ul>
      )}
      {error && <div className="mt-2"><Alert>{error}</Alert></div>}
      {selling && (
        <SellPackage
          phone={phone}
          business={business}
          types={types}
          onClose={() => setSelling(false)}
          onDone={() => {
            setSelling(false)
            load()
          }}
        />
      )}
    </div>
  )
}

function SellPackage({ phone, business, types, onClose, onDone }: {
  phone: string
  business: Business
  types: Package[]
  onClose: () => void
  onDone: () => void
}) {
  const [packageId, setPackageId] = useState(types[0]?.id || '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (types.length === 0) {
    return (
      <Modal open onClose={onClose} title={tx('Vender bono')}>
        <p className="text-sm text-slate-600">
          {tx('Todavía no tienes ningún bono creado. Ve a Más → Bonos para crear uno primero (ej. "5 cortes").')}
        </p>
      </Modal>
    )
  }

  const sell = async () => {
    const pkg = types.find((t) => t.id === packageId)
    if (!pkg) return setError(tx('Elige un bono.'))
    setBusy(true)
    setError(null)
    const { error } = await supabase.from('customer_packages').insert({
      business_id: business.id, package_id: pkg.id, customer_phone: phone,
      package_name: pkg.name, sessions_total: pkg.sessions, sessions_left: pkg.sessions,
    })
    setBusy(false)
    if (error) return setError(errorMessage(error))
    flash(tx('Bono vendido'))
    onDone()
  }

  return (
    <Modal open onClose={onClose} title={tx('Vender bono')} footer={<Button block onClick={sell} loading={busy}>{tx('Confirmar venta')}</Button>}>
      <div className="space-y-4">
        <Field label={tx('Bono')}>
          <select className="input" value={packageId} onChange={(e) => setPackageId(e.target.value)}>
            {types.map((t) => <option key={t.id} value={t.id}>{t.name} · {t.sessions} {tx('sesiones ·')}{' '}{money(t.price, business.currency)}</option>)}
          </select>
        </Field>
        <p className="text-xs text-slate-500">{business.market === 'int' ? tx('Cobra el bono por tu cuenta (efectivo, transferencia...) antes de confirmar.') : tx('Cobra el bono por tu cuenta (Transfermóvil, efectivo...) antes de confirmar.')}</p>
        {error && <Alert>{error}</Alert>}
      </div>
    </Modal>
  )
}

function Mini({ label, value, warn, accent, small }: { label: string; value: string; warn?: boolean; accent?: boolean; small?: boolean }) {
  return (
    <div className="rounded-xl bg-slate-50 p-2">
      <p className={`font-extrabold ${small ? 'text-[13px] leading-tight' : 'truncate'} ${warn ? 'text-red-600' : accent ? 'text-brand' : ''}`}>{value}</p>
      <p className="text-xs text-slate-500">{label}</p>
    </div>
  )
}
