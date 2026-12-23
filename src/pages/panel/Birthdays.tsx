// Cumpleaños de hoy: aviso en el inicio y ventana para felicitar por WhatsApp (con un cupón, si hay)
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button, LinkButton, Modal, WhatsAppIcon } from '../../components/ui'
import { birthdayMessage } from '../../lib/birthday'
import { money, todayKey } from '../../lib/format'
import { hasModule } from '../../lib/plans'
import { supabase } from '../../lib/supabase'
import type { Discount } from '../../lib/types'
import { publicUrl } from '../../lib/url'
import { waLink } from '../../lib/whatsapp'
import { usePanel } from './context'
import { t, tn } from '../../lib/i18n'

interface Person { phone: string; name: string }

/** Quién cumple años hoy, con un botón para felicitar. Sin cumpleaños no se ve nada */
export function BirthdayCard() {
  const { status } = usePanel()
  const allowed = hasModule(status.effective_plan, 'clientes')
  const [list, setList] = useState<Person[]>([])
  const [open, setOpen] = useState<Person | null>(null)

  useEffect(() => {
    if (!allowed) return
    // Si la base es anterior a la 1.7, falla en silencio y no sale nada
    supabase.rpc('owner_birthdays').then(({ data }) => setList((data as Person[] | null) || []), () => {})
  }, [allowed])

  if (list.length === 0) return null
  return (
    <section className="card space-y-2.5">
      <h2 className="font-bold"><span aria-hidden>🎂</span> {tn(list.length, 'Hoy cumple años {n} cliente', 'Hoy cumplen años {n} clientes')}</h2>
      <ul className="space-y-2">
        {list.map((p) => (
          <li key={p.phone} className="flex items-center justify-between gap-3">
            <span className="min-w-0 truncate font-semibold">{p.name}</span>
            <Button size="sm" variant="secondary" onClick={() => setOpen(p)}>{t('Felicitar')}</Button>
          </li>
        ))}
      </ul>
      {open && <Congratulate person={open} onClose={() => setOpen(null)} />}
    </section>
  )
}

/** El mensaje ya escrito; el dueño elige si regala uno de sus cupones */
export function Congratulate({ person, onClose }: { person: Person; onClose: () => void }) {
  const { business, status, link } = usePanel()
  const canGift = hasModule(status.effective_plan, 'descuentos')
  const [coupons, setCoupons] = useState<Discount[] | null>(null)
  const [code, setCode] = useState('')
  const today = todayKey(business.timezone)

  useEffect(() => {
    if (!canGift) return
    supabase.from('discounts').select('*').eq('active', true).order('created_at', { ascending: false }).then(({ data }) =>
      setCoupons(((data as Discount[] | null) || []).filter((d) => (!d.valid_until || d.valid_until >= today) && (d.max_uses == null || d.uses < d.max_uses))))
  }, [canGift, today])

  const what = (d: Discount) => (d.percent ? t('{n}% de descuento', { n: d.percent }) : t('{amount} de descuento', { amount: money(d.amount, business.currency) }))
  const gift = coupons?.find((d) => d.code === code)
  const text = birthdayMessage(person.name, business.name, publicUrl(business.slug), gift ? { code: gift.code, what: what(gift) } : null)
  const chip = (on: boolean) => `rounded-full px-3 py-1.5 text-sm font-semibold ${on ? 'bg-brand text-white' : 'bg-white text-slate-700 ring-1 ring-slate-300'}`

  return (
    <Modal
      open
      onClose={onClose}
      title={t('Felicitar a {name}', { name: person.name.split(' ')[0] })}
      footer={<LinkButton href={waLink(person.phone, text)} variant="whatsapp" block newTab><WhatsAppIcon className="h-4 w-4" /> {t('Enviar por WhatsApp')}</LinkButton>}
    >
      <div className="space-y-4">
        {canGift && coupons && (
          <div>
            <p className="mb-2 text-sm font-semibold">{t('¿Le regalas un descuento?')}</p>
            {coupons.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                <button type="button" aria-pressed={!gift} className={chip(!gift)} onClick={() => setCode('')}>{t('Sin descuento')}</button>
                {coupons.map((d) => (
                  <button key={d.id} type="button" aria-pressed={code === d.code} className={chip(code === d.code)} onClick={() => setCode(d.code)}>{d.code} · {what(d)}</button>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500">
                {t('No tienes cupones activos.')} <Link to={link('cupones')} className="font-semibold text-brand">{t('Crear un cupón')}</Link>
              </p>
            )}
          </div>
        )}
        <div>
          <p className="mb-2 text-sm font-semibold">{t('Así le llegará')}</p>
          <p className="whitespace-pre-line break-words rounded-2xl rounded-tl-sm bg-emerald-50 p-3.5 text-sm text-emerald-950 ring-1 ring-emerald-200">{text}</p>
        </div>
      </div>
    </Modal>
  )
}
