// Ventanas de las acciones sobre un dueño o su negocio: registrar un pago, regalar o quitar la
// cortesía, inhabilitar, cambiar la zona horaria y eliminar. Todas piden confirmación.
import { useEffect, useMemo, useState } from 'react'
import { Alert, Button, Field, flash, Modal } from '../../components/ui'
import { errorMessage } from '../../lib/errors'
import { fullDateFromIso, money } from '../../lib/format'
import { planInfo, type PaidPlan } from '../../lib/plans'
import { supabase } from '../../lib/supabase'
import { waLink } from '../../lib/whatsapp'
import { TIMEZONES, tzLabel, tzNow } from '../../lib/timezones'
import type { PlanKey } from '../../lib/types'
import { ADMIN_TZ, hasBusiness, type AdminOwner, type OwnerWithBusiness } from './adminData'
import { BizAvatar, StateCell } from './adminUi'
import { monthsTotal } from '../../lib/plans'

/** Precios al mes: los de Cuba (CUP) y los de la versión internacional (USD) */
export type Prices = Record<Exclude<PlanKey, 'inicio'>, number> & { int_inicio?: number; int_basico?: number; int_ultra?: number; discount_3m?: number; discount_6m?: number }

/** Moneda de la mensualidad según la versión del negocio */
export const payCurrency = (market?: string | null): 'CUP' | 'USD' => (market === 'int' ? 'USD' : 'CUP')

/** Precio al mes de un plan en la versión del negocio (Cuba en CUP, internacional en USD) */
export function planPrice(prices: Prices, plan: PlanKey | null | undefined, market?: string | null): number {
  if (market === 'int') return plan === 'ultra' ? prices.int_ultra ?? 23.5 : plan === 'inicio' ? prices.int_inicio ?? 7.99 : prices.int_basico ?? 12.99
  return plan === 'ultra' ? prices.ultra : prices.basico
}

export type ConfirmKind = 'grant' | 'revoke' | 'deactivate' | 'to_int' | 'to_cu'

// Lo que dice cada confirmación
export const CONFIRM: Record<ConfirmKind, (name: string) => { title: string; text: string; confirmLabel: string; danger?: boolean }> = {
  grant: (name) => ({
    title: '¿Regalar Citora para siempre?',
    text: `${name} tendrá todo incluido sin pagar nunca, y no contará en tus ingresos ni en tus estadísticas de pago. Si te equivocas, puedes deshacerlo desde "Más acciones → Quitar la cortesía": volverá exactamente a como está ahora.`,
    confirmLabel: 'Sí, regalar para siempre',
  }),
  revoke: (name) => ({
    title: '¿Quitar la cortesía?',
    text: `${name} vuelve exactamente a como estaba antes de regalársela: su plan y la fecha hasta la que había pagado. Si ya no tenía nada pagado ni prueba vigente, su web dejará de recibir reservas hasta que pague.`,
    confirmLabel: 'Sí, quitar la cortesía',
    danger: true,
  }),
  deactivate: (name) => ({
    title: '¿Inhabilitar este negocio?',
    text: `Los clientes de ${name} no podrán reservar desde ahora y el dueño solo verá la pantalla de pago. No se borra nada: vuelve a funcionar en cuanto registres un pago. Ojo: si nunca ha pagado, se borra solo a los 5 días.`,
    confirmLabel: 'Sí, inhabilitar',
    danger: true,
  }),
  to_int: (name) => ({
    title: '¿Pasar a la versión internacional?',
    text: `${name} se abrirá desde ahora en citora-app.com, con los precios de fuera de Cuba. Sus enlaces de siempre siguen valiendo: llevan solos a la versión nueva. Si cobraba en CUP, sus precios pasan a verse en USD con el mismo número: revísalos con el dueño. No se borra nada.`,
    confirmLabel: 'Sí, pasar a internacional',
  }),
  to_cu: (name) => ({
    title: '¿Pasar a la versión de Cuba?',
    text: `${name} se abrirá desde ahora en citora-app.com/cu/, con los precios de Cuba. Sus enlaces de siempre siguen valiendo: llevan solos a la versión nueva. No se borra nada y puedes deshacerlo.`,
    confirmLabel: 'Sí, pasar a Cuba',
  }),
}

export function ConfirmModal({ title, text, confirmLabel, danger, busy, onClose, onConfirm }: {
  title: string; text: string; confirmLabel: string; danger?: boolean; busy: boolean; onClose: () => void; onConfirm: () => void
}) {
  return (
    <Modal
      open
      onClose={onClose}
      title={title}
      footer={
        <div className="flex gap-2">
          <Button variant="secondary" onClick={onClose} disabled={busy}>Cancelar</Button>
          <Button block onClick={onConfirm} loading={busy} className={danger ? '!bg-red-600 !bg-none !shadow-red-600/25' : ''}>{confirmLabel}</Button>
        </div>
      }
    >
      <p className="text-slate-600">{text}</p>
    </Modal>
  )
}

/** Confirmación para borrar para siempre a un dueño: hay que escribir su código (o su correo) */
export function DeleteModal({ owner, onClose, onDone }: { owner: AdminOwner; onClose: () => void; onDone: () => void }) {
  const [typed, setTyped] = useState('')
  const [account, setAccount] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const word = owner.code || owner.email || ''
  const ok = typed.trim().toUpperCase() === word.toUpperCase()

  const remove = async () => {
    setBusy(true)
    setError(null)
    const { error } = await supabase.rpc('admin_delete_owner', { p_user: owner.user_id, p_delete_account: account })
    setBusy(false)
    if (error) return setError(errorMessage(error))
    flash('Eliminado')
    onDone()
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={owner.name ? `Eliminar · ${owner.name}` : 'Eliminar cuenta'}
      footer={<Button block variant="danger" onClick={remove} loading={busy} disabled={!ok}>Eliminar para siempre</Button>}
    >
      <div className="space-y-4">
        <Alert kind="warning">
          {owner.id
            ? <>Se borrarán <b>para siempre</b> su web, sus servicios, su horario, sus citas, sus clientes, sus opiniones y su galería. No se puede deshacer.</>
            : <>Esta cuenta se registró pero no creó ningún negocio.</>}
        </Alert>
        <p className="text-sm text-slate-600">Cuenta: <b>{owner.email}</b></p>
        {owner.id && (
          <label className="flex items-start gap-3 rounded-xl bg-white p-3 ring-1 ring-slate-200">
            <input type="checkbox" className="mt-1 h-5 w-5" checked={account} onChange={(e) => setAccount(e.target.checked)} />
            <span className="text-sm text-slate-700">
              Borrar también su cuenta. Si la dejas, podrá entrar con su correo y crear un negocio nuevo.
            </span>
          </label>
        )}
        <p className="text-sm text-slate-500">Los pagos que te hizo se conservan en tus estadísticas.</p>
        <Field label={`Para confirmar, escribe ${owner.code ? 'su código' : 'su correo'}: ${word}`}>
          <input className="input" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
        </Field>
        {error && <Alert>{error}</Alert>}
      </div>
    </Modal>
  )
}

export function ActivateModal({ business, prices, onClose, onDone, plan: initialPlan = 'basico' }: {
  business: { id: string; name: string; code: string; market?: 'cu' | 'int' | null }
  prices: Prices
  onClose: () => void
  onDone: () => void
  /** El plan que eligió el dueño (o el que tiene); se puede cambiar */
  plan?: PaidPlan
}) {
  const [plan, setPlan] = useState<PaidPlan>(initialPlan)
  const [months, setMonths] = useState(1)
  const cur = payCurrency(business.market)
  const [amount, setAmount] = useState<number>(planPrice(prices, initialPlan, business.market))
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => setAmount(monthsTotal(planPrice(prices, plan, business.market), months, prices)), [months, prices, plan, business.market])

  const activate = async () => {
    setBusy(true)
    setError(null)
    const { data, error } = await supabase.rpc('admin_activate_plan', {
      p_business: business.id,
      p_plan: plan,
      p_months: months,
      p_amount: amount,
      p_note: note,
    })
    setBusy(false)
    if (error) return setError(errorMessage(error))
    flash(`Activo hasta el ${fullDateFromIso(data as string, ADMIN_TZ)}`)
    onDone()
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={`Registrar pago · ${business.name}`}
      footer={<Button block onClick={activate} loading={busy}>Confirmar pago y activar</Button>}
    >
      <div className="space-y-4">
        <p className="text-sm text-slate-600">
          Código <b className="font-mono">{business.code}</b>. Comprueba que el pago llegó {cur === 'USD' ? 'a tu PayPal' : 'a tu tarjeta'} antes de activar.
          {cur === 'USD' && <> Es de la <b>versión internacional</b>: en USD.</>}
        </p>
        <div className={`grid gap-2 ${business.market === 'int' ? 'grid-cols-3' : 'grid-cols-2'}`}>
          {(business.market === 'int' ? (['inicio', 'basico', 'ultra'] as const) : (['basico', 'ultra'] as const)).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setPlan(k)}
              aria-pressed={plan === k}
              className={`rounded-xl border p-3 text-left transition ${plan === k ? 'border-brand bg-brand/5 ring-1 ring-brand' : 'border-slate-200'}`}
            >
              <span className="block font-bold">{planInfo(k, business.market === 'int').short}</span>
              <span className="block text-sm text-slate-500">{money(planPrice(prices, k, business.market), cur)}/mes</span>
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Meses">
            <select className="input" value={months} onChange={(e) => setMonths(Number(e.target.value))}>
              {[1, 2, 3, 4, 5, 6, 12].map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          </Field>
          <Field label={`Importe recibido (${cur})`}>
            <input className="input" type="number" value={amount} onChange={(e) => setAmount(Number(e.target.value))} />
          </Field>
        </div>
        <Field label="Nota (opcional)">
          <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ej. Transfermóvil 14:32" />
        </Field>
        <p className="text-xs text-slate-500">Si todavía tiene meses pagados o días de prueba, los nuevos se suman al final. Vale hasta el final del último día.</p>
        {error && <Alert>{error}</Alert>}
      </div>
    </Modal>
  )
}

/** Contraseña provisional para un dueño que no puede entrar: se genera, se ve y se le manda por WhatsApp */
export function TempPasswordModal({ owner, onClose }: { owner: AdminOwner; onClose: () => void }) {
  const [pass, setPass] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const name = owner.name || owner.email || ''

  const create = async () => {
    setBusy(true)
    setError(null)
    const { data, error } = await supabase.rpc('admin_set_temp_password', { p_user: owner.user_id })
    setBusy(false)
    if (error) return setError(errorMessage(error))
    setPass(data as string)
  }

  const message = pass
    ? `Hola, te escribo de Citora. Te puse una contraseña provisional para que puedas entrar a tu panel:\n\n*${pass}*\n\n` +
      `Entra en citora-app.com${owner.market === 'int' ? '' : '/cu'}/entrar con tu correo ${owner.email || ''} y esa contraseña. Después cámbiala por una tuya en Más → Ajustes y avisos → Cambiar mi contraseña.`
    : ''

  return (
    <Modal
      open
      onClose={onClose}
      title={pass ? 'Contraseña provisional' : '¿Darle una contraseña provisional?'}
      footer={
        pass ? (
          <div className="flex gap-2">
            <Button variant="secondary" onClick={onClose}>Cerrar</Button>
            {owner.whatsapp && (
              <a href={waLink(owner.whatsapp, message)} target="_blank" rel="noreferrer" className="flex flex-1 items-center justify-center rounded-btn bg-[#25D366] px-4 py-3 font-bold text-[#05301a]">
                Mandársela por WhatsApp
              </a>
            )}
          </div>
        ) : (
          <div className="flex gap-2">
            <Button variant="secondary" onClick={onClose} disabled={busy}>Cancelar</Button>
            <Button block onClick={create} loading={busy}>Sí, crear contraseña</Button>
          </div>
        )
      }
    >
      {pass ? (
        <div className="space-y-3">
          <p className="text-slate-600">La contraseña de <b>{name}</b> ahora es:</p>
          <p className="rounded-xl bg-slate-100 py-4 text-center font-mono text-3xl font-extrabold tracking-[0.2em]">{pass}</p>
          <p className="text-sm text-slate-500">
            Entra con su correo <b>{owner.email}</b> y esta contraseña. Después puede cambiarla en su panel: Más → Ajustes y avisos → Cambiar mi contraseña.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-slate-600">
            Para cuando <b>{name}</b> no puede entrar y no le llega el correo de «Olvidé mi contraseña». Se crea una contraseña nueva de 8 letras y números y la anterior deja de valer.
          </p>
          {error && <Alert>{error}</Alert>}
        </div>
      )}
    </Modal>
  )
}

/** Elegir a qué negocio registrarle un pago a mano (desde Cobros) */
export function PickBusinessModal({ owners, onClose, onPick, title = '¿A qué negocio?', withComped, exclude }: {
  owners: AdminOwner[]; onClose: () => void; onPick: (o: OwnerWithBusiness) => void
  title?: string
  /** Mostrar también las cortesías (para apuntar quién invitó: una cortesía también puede invitar) */
  withComped?: boolean
  /** Negocio que no se puede elegir (ej. el mismo) */
  exclude?: string
}) {
  const [q, setQ] = useState('')
  const list = useMemo(() => {
    const term = q.trim().toLowerCase()
    return owners
      .filter(hasBusiness)
      .filter((o) => (withComped || !o.comped) && o.id !== exclude)
      .filter((o) => !term || [o.name, o.code, o.email, o.slug, o.whatsapp].some((x) => (x || '').toLowerCase().includes(term)))
  }, [owners, q, withComped, exclude])

  return (
    <Modal open onClose={onClose} title={title}>
      <div className="space-y-3">
        <input className="input" autoFocus placeholder="Nombre, código o WhatsApp" value={q} onChange={(e) => setQ(e.target.value)} />
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl ring-1 ring-slate-200">
          {list.length === 0 && <li className="px-4 py-6 text-center text-sm text-slate-500">Ningún negocio con ese nombre.</li>}
          {list.map((o) => (
            <li key={o.user_id}>
              <button onClick={() => onPick(o)} className="grid w-full grid-cols-[36px_minmax(0,1fr)_96px] items-center gap-3 px-4 py-3 text-left transition hover:bg-slate-50">
                <BizAvatar owner={o} />
                <span className="min-w-0"><span className="block truncate font-semibold">{o.name}</span><span className="block truncate font-mono text-xs text-slate-400">{o.code}</span></span>
                <StateCell owner={o} />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </Modal>
  )
}

/** Lista de zonas con la hora que es ahora en cada una. Si la actual no está en la lista, se añade. */
export function TimezoneSelect({ value, onChange }: { value: string; onChange: (tz: string) => void }) {
  const options = TIMEZONES.some((z) => z.tz === value) ? TIMEZONES : [{ tz: value, label: tzLabel(value) }, ...TIMEZONES]
  return (
    <select className="input" value={value} onChange={(e) => onChange(e.target.value)}>
      {options.map((z) => {
        const now = tzNow(z.tz)
        return <option key={z.tz} value={z.tz}>{z.label} · {now.time} ({now.offset})</option>
      })}
    </select>
  )
}

export function TimezoneModal({ business, onClose, onDone }: { business: OwnerWithBusiness; onClose: () => void; onDone: () => void }) {
  const current = business.timezone || ADMIN_TZ
  const [tz, setTz] = useState(current)
  const [keep, setKeep] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const change = async () => {
    setBusy(true)
    setError(null)
    const { data, error } = await supabase.rpc('admin_set_timezone', { p_business: business.id, p_timezone: tz, p_keep_times: keep })
    setBusy(false)
    if (error) return setError(errorMessage(error))
    const moved = Number(data) || 0
    flash(`${business.name}: hora de ${tzLabel(tz)}${moved ? ` · ${moved} ${moved === 1 ? 'cita ajustada' : 'citas ajustadas'}` : ''}`)
    onDone()
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={`Zona horaria · ${business.name}`}
      footer={<Button block onClick={change} loading={busy} disabled={tz === current}>Cambiar zona horaria</Button>}
    >
      <div className="space-y-4">
        <p className="text-sm text-slate-600">
          Ahora usa la hora de <b>{tzLabel(current)}</b> (allí son las {tzNow(current).time}). Su horario, su agenda, sus recordatorios y sus estadísticas van con esta hora.
        </p>
        <Field label="Nueva zona horaria">
          <TimezoneSelect value={tz} onChange={setTz} />
        </Field>
        <p className="text-sm text-slate-500">
          Su horario no cambia de números: si abre a las 9:00, abrirá a las 9:00 de {tzLabel(tz)}.
        </p>
        <label className="flex items-start gap-3 rounded-xl bg-white p-3 ring-1 ring-slate-200">
          <input type="checkbox" className="mt-1 h-5 w-5" checked={keep} onChange={(e) => setKeep(e.target.checked)} />
          <span className="text-sm text-slate-700">
            <b>Mantener la hora de las citas ya reservadas.</b> Una cita de las 10:00 sigue siendo a las 10:00, ahora de la nueva zona (lo normal si la zona estaba mal puesta). Al cliente no le llega ningún aviso.
            Si lo desmarcas, las citas se quedan en el mismo momento real y se verán a otra hora.
          </span>
        </label>
        {error && <Alert>{error}</Alert>}
      </div>
    </Modal>
  )
}
