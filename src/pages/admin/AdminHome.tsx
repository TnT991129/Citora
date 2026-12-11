// Inicio del administrador (modelo C): a la izquierda cómo va Citora (4 cifras, cobrado por mes, el
// embudo de los últimos 30 días y los últimos negocios); a la derecha «Para hoy», lo que toca hacer:
// comprobantes por revisar, pruebas que acaban, negocios atascados y vencidos (cada uno con su botón)
// y los últimos pagos. En el móvil, «Para hoy» va primero. Todo de la versión elegida (Cuba o
// Internacional). Los datos son los de siempre (admin_list_owners, admin_stats_for…).
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { useRefreshOnReturn } from '../../lib/refresh'
import { BarChart } from '../../components/BarChart'
import { AdminPushNudge } from './AdminSettings'
import { LoadError, PageLoader } from '../../components/ui'
import { serverNow } from '../../lib/clockSkew'
import { errorMessage } from '../../lib/errors'
import { daysLeft, money, MONTHS } from '../../lib/format'
import { supabase } from '../../lib/supabase'
import { Icon } from '../panel/Panel'
import { waLink } from '../../lib/whatsapp'
import { ADMIN_TZ, agoShort, expiredMessage, expiringMessage, hasBusiness, helpMessage, inMarket, MARKETS, mergeRows, shortDay, stuckReason, trialFunnel, trialLeft, type Activity, type AdminOwner, type AdminRow, type Market } from './adminData'
import { BizAvatar, Kpi, SectionTitle, StateChip, StateDetail } from './adminUi'
import type { AdminTab } from './Admin'
import type { BizFilter } from './Businesses'
import type { AdminStatsData } from './AdminStats'

const SHOWN = 5

export function AdminHome({ go, market }: { go: (t: AdminTab, filter?: BizFilter) => void; market: Market }) {
  const [owners, setOwners] = useState<AdminOwner[] | null>(null)
  const [activity, setActivity] = useState<Activity[]>([])
  const [stats, setStats] = useState<AdminStatsData | null>(null)
  const [pending, setPending] = useState(0)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(() => {
    Promise.all([
      supabase.rpc('admin_list_owners'),
      supabase.rpc('admin_stats_for', { p_market: market }),
      supabase.from('payment_claims').select('currency, businesses(market)').eq('status', 'pendiente'),
      supabase.rpc('admin_business_activity'),
    ]).then(([o, s, c, a]) => {
      if (o.error || s.error) return setError(errorMessage(o.error || s.error))
      setError(null)
      setOwners((o.data as AdminOwner[]).filter((x) => inMarket(x, market)))
      if (!a.error) setActivity((a.data as Activity[]).filter((x) => inMarket(x, market)))
      setStats(s.data as AdminStatsData)
      const claims = (c.data || []) as unknown as { currency?: string; businesses: { market?: Market } | null }[]
      setPending(claims.filter((x) => (x.businesses?.market || (x.currency === 'USD' ? 'int' : 'cu')) === market).length)
    })
  }, [market])
  useEffect(load, [load])
  // Al volver a la app (y cada 2 minutos) se pone al día: pagos declarados, negocios nuevos…
  useRefreshOnReturn(load)

  // Si ya había datos, se siguen viendo (un fallo al ponerse al día en segundo plano no los borra)
  if (error && (!owners || !stats)) return <LoadError detail={error} onRetry={() => { setError(null); load() }} />
  if (!owners || !stats) return <PageLoader />

  // ----- Cifras -----
  const real = owners.filter((r) => r.id && !r.comped)
  const paying = real.filter((r) => r.status === 'activo').length
  const trial = real.filter((r) => r.status === 'prueba')
  const endingSoon = trial.filter((r) => r.trial_ends_at && daysLeft(r.trial_ends_at) <= 7).length
  const thisMonth = stats.months[stats.months.length - 1]
  const lastMonth = stats.months[stats.months.length - 2]
  // Cada versión cobra en su moneda: CUP en Cuba, USD en la internacional
  const cur = MARKETS[market].currency
  const monthRevenue = (m?: AdminStatsData['months'][number]) => Number((market === 'int' ? m?.revenue_usd : m?.revenue) || 0)
  const revenue = monthRevenue(thisMonth)
  const prevRevenue = monthRevenue(lastMonth)
  const revenueHint = prevRevenue > 0
    ? `${revenue >= prevRevenue ? '+' : '−'}${Math.abs(Math.round(((revenue - prevRevenue) / prevRevenue) * 100))} % que el mes pasado`
    : `${thisMonth?.payments || 0} ${thisMonth?.payments === 1 ? 'pago' : 'pagos'} este mes`
  // Embudo de los últimos 30 días y activación: de los que crearon su app, cuántos ya reciben reservas
  const funnel = trialFunnel(activity, 30, serverNow()).steps
  const created = funnel[0].count
  const activated = funnel[3].count
  const activation = created > 0 ? Math.round((activated / created) * 100) : null

  // ----- Para hoy -----
  const rows = mergeRows(owners, activity)
  // Pruebas que acaban en 2 días o menos (la que antes acaba, primero)
  const ending = rows
    .filter((r) => r.id && r.name && !r.comped && r.status === 'prueba' && r.trial_ends_at
      && new Date(r.trial_ends_at).getTime() - serverNow() <= 2 * 86400000)
    .sort((a, b) => a.trial_ends_at!.localeCompare(b.trial_ends_at!))
  // Negocios que no arrancan (y no están ya en la lista de arriba)
  const stuck = rows.filter((r) => stuckReason(r) && !ending.includes(r))
  // Vencidos: sus clientes no pueden reservar (el que venció hace menos, primero)
  const endOf = (r: AdminRow) => r.paid_until || r.trial_ends_at || ''
  const expired = rows.filter((r) => r.id && r.name && !r.comped && r.status === 'vencido').sort((a, b) => endOf(b).localeCompare(endOf(a)))
  const toDo = (pending > 0 ? 1 : 0) + ending.length + stuck.length + expired.length

  // ----- Listas -----
  const payments = stats.recent_payments.slice(0, SHOWN)
  const newest = owners
    .filter(hasBusiness)
    .sort((a, b) => (b.created_at || b.signed_up_at).localeCompare(a.created_at || a.signed_up_at))
    .slice(0, SHOWN)
  const months = stats.months.slice(-6)

  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: ADMIN_TZ, hour: '2-digit', hour12: false }).format(new Date(serverNow())))
  const hello = hour < 12 ? 'Buenos días' : hour < 19 ? 'Buenas tardes' : 'Buenas noches'
  const day = new Intl.DateTimeFormat('es-ES', { timeZone: ADMIN_TZ, weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(serverNow()))
  const today = day.charAt(0).toUpperCase() + day.slice(1)

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-medium text-slate-500">{today}</p>
        <h1 className="text-[28px] font-extrabold leading-tight tracking-tight">{hello}</h1>
        <p className="text-slate-500">Así va Citora {MARKETS[market].where}.</p>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* ---------- Para hoy (a la derecha; en el móvil, lo primero) ---------- */}
        <aside className="min-w-0 space-y-4 lg:order-last lg:sticky lg:top-[82px] lg:self-start" aria-label="Para hoy">
          <AdminPushNudge onConfigure={() => go('ajustes')} />
          <section className="card space-y-1">
            <div className="flex items-center justify-between gap-2 pb-1">
              <h2 className="text-lg font-extrabold tracking-tight">Para hoy</h2>
              {toDo > 0 && <span className="rounded-full bg-brand px-2 py-0.5 text-xs font-bold text-white">{toDo}</span>}
            </div>
            {toDo === 0 && <p className="py-3 text-sm text-slate-500">Nada pendiente. Todo al día ✓</p>}
            {pending > 0 && (
              <Task icon="receipt" title={`${pending} ${pending === 1 ? 'comprobante por revisar' : 'comprobantes por revisar'}`} sub="Apruébalos para activar sus meses">
                <button type="button" onClick={() => go('cobros')} className="rounded-lg bg-brand px-3 py-1.5 text-xs font-bold text-white">Revisar</button>
              </Task>
            )}
            <Group title="Su prueba acaba ya" rows={ending} more={() => go('negocios', 'prueba')}
              detail={(r) => `${trialLeft(r.trial_ends_at!)} de prueba`}
              message={(r) => expiringMessage({ name: r.name!, kind: 'prueba', ends_at: r.trial_ends_at!, timezone: r.timezone, slug: r.slug, market: r.market })} />
            <Group title="Necesitan un empujón" rows={stuck} more={() => go('negocios', 'atascados')}
              detail={(r) => stuckReason(r)!} message={(r) => helpMessage(r.name!)} />
            <Group title="Vencidos" rows={expired} more={() => go('negocios', 'vencido')}
              detail={(r) => (endOf(r) && new Date(endOf(r)).getTime() < serverNow() - 60000 ? `Venció ${agoShort(endOf(r))} · sus clientes no pueden reservar` : 'Sus clientes no pueden reservar')}
              message={(r) => expiredMessage(r.name!, !r.paid_until)} />
          </section>

          <section>
            <SectionTitle title="Últimos pagos" right={<LinkText onClick={() => go('cobros')}>Ver todos</LinkText>} />
            {payments.length === 0 ? (
              <div className="card py-6 text-center text-sm text-slate-500">Todavía no hay pagos.</div>
            ) : (
              <ul className="card divide-y divide-slate-100 overflow-hidden p-0 text-sm sm:p-0">
                {payments.map((p) => (
                  <li key={p.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3">
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{p.name}</span>
                      <span className="block text-xs text-slate-400">{shortDay(p.created_at)} · {p.months} {p.months === 1 ? 'mes' : 'meses'}</span>
                    </span>
                    <b className="tabular-nums">{p.amount === null ? '—' : money(Number(p.amount), p.currency || 'CUP')}</b>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>

        {/* ---------- Cómo va Citora ---------- */}
        <div className="min-w-0 space-y-6">
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <Kpi label="Cobrado este mes" value={money(revenue, cur)} hint={revenueHint} />
            <Kpi label="Pagando" value={String(paying)} hint={`de ${real.length} negocios`} />
            <Kpi label="En prueba" value={String(trial.length)} hint={endingSoon ? `${endingSoon} ${endingSoon === 1 ? 'acaba' : 'acaban'} esta semana` : 'ninguna acaba esta semana'} />
            <Kpi label="Activación" value={activation === null ? '—' : `${activation} %`} hint={created ? `${activated} de ${created} nuevos ya reciben reservas` : 'nadie nuevo en 30 días'} />
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <div className="card">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-bold">Cobrado por mes</h3>
                <button type="button" onClick={() => go('numeros')} className="text-sm font-semibold text-brand hover:underline">Ver números</button>
              </div>
              <BarChart
                height={170}
                barClass="bg-citora-500"
                format={(n) => money(n, cur)}
                bars={months.map((m) => ({ label: MONTHS[Number(m.month.slice(5, 7)) - 1].slice(0, 3), value: monthRevenue(m), tip: `${money(monthRevenue(m), cur)} · ${m.payments} ${m.payments === 1 ? 'pago' : 'pagos'}` }))}
              />
            </div>
            <div className="card">
              <h3 className="font-bold">Del registro al pago <span className="font-normal text-slate-500">· 30 días</span></h3>
              {created === 0 ? (
                <p className="mt-3 text-sm text-slate-500">Nadie creó su app en estos 30 días.</p>
              ) : (
                <ol className="mt-3 space-y-2.5">
                  {funnel.map((f, i) => {
                    const p = Math.round((f.count / created) * 100)
                    return (
                      <li key={f.label}>
                        <div className="flex items-baseline justify-between gap-3 text-sm">
                          <span className="min-w-0 truncate" title={f.hint}>{f.label}</span>
                          <span className="shrink-0 tabular-nums"><b>{f.count}</b> <span className="text-slate-500">· {p} %</span></span>
                        </div>
                        <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                          <div className={`h-full rounded-full ${i === funnel.length - 1 ? 'bg-emerald-500' : 'bg-citora-500'}`} style={{ width: `${Math.max(p, f.count > 0 ? 2 : 0)}%` }} />
                        </div>
                      </li>
                    )
                  })}
                </ol>
              )}
            </div>
          </div>

          <section>
            <SectionTitle title="Últimos negocios" right={<LinkText onClick={() => go('negocios')}>Ver todos</LinkText>} />
            {newest.length === 0 ? (
              <div className="card py-8 text-center text-sm text-slate-500">Todavía no hay negocios.</div>
            ) : (
              <ul className="card divide-y divide-slate-100 overflow-hidden p-0 text-sm sm:p-0">
                {newest.map((o) => (
                  <li key={o.user_id} className="grid grid-cols-[36px_minmax(0,1fr)_auto] items-center gap-3 px-4 py-3">
                    <BizAvatar owner={o} />
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{o.name}</span>
                      <span className="block text-xs text-slate-400">Se apuntó {agoShort(o.created_at || o.signed_up_at)}</span>
                    </span>
                    <span className="flex flex-col items-end gap-0.5">
                      <StateChip owner={o} />
                      <StateDetail owner={o} />
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}

/** Una tarea de «Para hoy»: icono, qué es y su botón */
function Task({ icon, title, sub, children }: { icon: string; title: string; sub: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-3 border-t border-slate-100 py-2.5 first:border-t-0">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-citora-50 text-citora-600"><Icon name={icon} className="h-[18px] w-[18px]" /></span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{title}</span>
        <span className="block truncate text-xs text-slate-500">{sub}</span>
      </span>
      {children}
    </div>
  )
}

/** Un grupo de «Para hoy» (negocios a los que escribir), con su WhatsApp y el mensaje ya escrito */
function Group({ title, rows, detail, message, more }: {
  title: string
  rows: AdminRow[]
  detail: (r: AdminRow) => string
  message: (r: AdminRow) => string
  more: () => void
}) {
  if (rows.length === 0) return null
  return (
    <div className="border-t border-slate-100 pt-2">
      <p className="pt-1 text-xs font-bold uppercase tracking-wide text-slate-500">{title} · {rows.length}</p>
      {rows.slice(0, SHOWN).map((r) => (
        <div key={r.user_id} className="flex items-center gap-3 py-2">
          <BizAvatar owner={r} size="h-8 w-8 text-base" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold">{r.name}</span>
            <span className="block truncate text-xs text-slate-500" title={detail(r)}>{detail(r)}</span>
          </span>
          {r.whatsapp ? (
            <a href={waLink(r.whatsapp, message(r))} target="_blank" rel="noreferrer" className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#25D366] px-2.5 py-1 text-xs font-bold text-[#05301a]">
              <Icon name="whatsapp" className="h-3.5 w-3.5" /> Escribir
            </a>
          ) : (
            <span className="shrink-0 text-xs text-slate-400">Sin WhatsApp</span>
          )}
        </div>
      ))}
      {rows.length > SHOWN && <button type="button" onClick={more} className="pb-1 text-xs font-semibold text-brand">Ver los {rows.length}</button>}
    </div>
  )
}

function LinkText({ onClick, children }: { onClick: () => void; children: string }) {
  return <button onClick={onClick} className="text-sm font-semibold text-brand hover:underline">{children}</button>
}
