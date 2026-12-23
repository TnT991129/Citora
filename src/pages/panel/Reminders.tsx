import { useCallback, useEffect, useRef, useState } from 'react'
import { Alert, Button, Modal, PageLoader, WhatsAppIcon, flash } from '../../components/ui'
import { buildMessage, fetchAppointments, servicesText } from '../../lib/appointments'
import { errorMessage } from '../../lib/errors'
import { addDays, dayTitle, longDate, time12, timeOf, todayKey } from '../../lib/format'
import { supabase } from '../../lib/supabase'
import { defaultReminder, fillReminder, REMINDER_FIELDS, REMINDER_MAX, unknownFields } from '../../lib/reminderText'
import type { Appointment } from '../../lib/types'
import { publicUrl } from '../../lib/url'
import { waLink } from '../../lib/whatsapp'
import { usePanel } from './context'
import { Icon } from './Panel'
import { Locked, useModule } from './Locked'
import { t } from '../../lib/i18n'

export default function Reminders() {
  const allowed = useModule('recordatorios')
  const { business } = usePanel()
  const today = todayKey(business.timezone)
  const [day, setDay] = useState(() => addDays(today, 1))
  const [list, setList] = useState<Appointment[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)

  const load = useCallback(async () => {
    try {
      const all = await fetchAppointments(business, day, day)
      setList(all.filter((a) => (a.status === 'pendiente' || a.status === 'confirmada') && a.customer_phone.length >= 8))
    } catch (e) {
      setError(errorMessage(e))
    }
  }, [business, day])

  useEffect(() => {
    if (allowed) {
      setList(null)
      load()
    }
  }, [allowed, load])

  if (!allowed) return <Locked module="recordatorios" />

  const markSent = async (a: Appointment) => {
    const reminded_at = new Date().toISOString()
    setList((l) => l && l.map((x) => (x.id === a.id ? { ...x, reminded_at } : x)))
    const { error } = await supabase.from('appointments').update({ reminded_at }).eq('id', a.id)
    if (error) setError(errorMessage(error))
  }

  const pending = list?.filter((a) => !a.reminded_at).length ?? 0

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-extrabold">{t('Recordatorios')}</h1>
        <p className="text-slate-600">{t('Envía a cada cliente un recordatorio por WhatsApp con un toque. Así faltan menos.')}</p>
      </div>
      <button type="button" onClick={() => setEditing(true)} className="card flex w-full items-center gap-3 text-left">
        <span className="min-w-0 flex-1">
          <span className="block font-bold">{t('Tu mensaje')}</span>
          <span className="line-clamp-2 text-sm text-slate-500">{business.reminder_text?.trim() || t('Usas el texto de Citora. Toca para escribirlo a tu manera.')}</span>
        </span>
        <span className="shrink-0 text-sm font-semibold text-brand">{t('Cambiar')}</span>
        <Icon name="chevron" className="h-4 w-4 shrink-0 text-slate-400" />
      </button>
      {editing && <MessageEditor onClose={() => setEditing(false)} />}
      <div className="flex gap-1.5">
        {[0, 1, 2].map((n) => {
          const k = addDays(today, n)
          return (
            <button
              key={k}
              onClick={() => setDay(k)}
              className={`rounded-full px-3 py-1.5 text-sm font-semibold ${day === k ? 'bg-slate-900 text-white' : 'bg-white ring-1 ring-slate-300'}`}
            >
              {n === 0 ? t('Hoy') : n === 1 ? t('Mañana') : t('Pasado mañana')}
            </button>
          )
        })}
      </div>
      {error && <Alert>{error}</Alert>}
      {!list ? (
        <PageLoader />
      ) : list.length === 0 ? (
        <div className="card text-center text-slate-600">{t('No hay citas pendientes el')}{' '}{dayTitle(day).toLowerCase()}.</div>
      ) : (
        <>
          <p className="text-sm font-medium text-slate-600">
            {dayTitle(day)} · {pending === 0 ? t('¡Todos avisados! ✅') : t('{pending} por avisar de {length}', { pending: pending, length: list.length })}
          </p>
          <ul className="space-y-2">
            {list.map((a) => (
              <li key={a.id} className={`card flex items-center justify-between gap-3 ${a.reminded_at ? 'opacity-60' : ''}`}>
                <div className="min-w-0">
                  <p className="font-semibold">
                    <span className="text-brand">{timeOf(a.starts_at, business.timezone, true)}</span> · {a.customer_name}
                  </p>
                  <p className="truncate text-sm text-slate-500">{servicesText(a)}</p>
                  {a.reminded_at && <p className="text-xs text-emerald-700">{t('Recordatorio enviado')}</p>}
                </div>
                <a
                  href={waLink(a.customer_phone, buildMessage('recordatorio', a, business))}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => markSent(a)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#25D366] px-3 py-2 text-sm font-semibold text-[#05301a]"
                >
                  <WhatsAppIcon className="h-4 w-4" /> {a.reminded_at ? t('Otra vez') : t('Enviar')}
                </a>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

/** El texto del recordatorio, con botones para meter los datos de la cita y cómo quedará */
function MessageEditor({ onClose }: { onClose: () => void }) {
  const { business, reloadBusiness } = usePanel()
  const [text, setText] = useState(business.reminder_text?.trim() || defaultReminder())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const ref = useRef<HTMLTextAreaElement>(null)
  const wrong = unknownFields(text)

  const insert = (key: string) => {
    const el = ref.current
    const from = el?.selectionStart ?? text.length
    const to = el?.selectionEnd ?? text.length
    const next = `${text.slice(0, from)}{${key}}${text.slice(to)}`
    if (next.length > REMINDER_MAX) return
    setText(next)
    requestAnimationFrame(() => {
      el?.focus()
      el?.setSelectionRange(from + key.length + 2, from + key.length + 2)
    })
  }

  const save = async () => {
    const v = text.trim()
    setBusy(true)
    setError(null)
    // Igual que el de Citora: se guarda vacío, y así sigue al idioma del panel
    const { error } = await supabase.from('businesses').update({ reminder_text: !v || v === defaultReminder() ? null : v }).eq('id', business.id)
    setBusy(false)
    if (error) return setError(errorMessage(error))
    flash(t('Mensaje guardado'))
    await reloadBusiness()
    onClose()
  }

  const preview = fillReminder(text, {
    nombre: 'Ana', negocio: business.name, dia: longDate(addDays(todayKey(business.timezone), 1)), hora: time12('16:30'),
    servicios: t('Servicio de ejemplo'), direccion: business.address || '', enlace: `${publicUrl(business.slug)}/…`,
  })

  return (
    <Modal
      open
      onClose={onClose}
      title={t('Tu mensaje')}
      footer={
        <div className="space-y-2">
          {error && <Alert>{error}</Alert>}
          <Button block onClick={save} loading={busy} disabled={!text.trim()}>{t('Guardar mensaje')}</Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div>
          <textarea ref={ref} className="input min-h-[150px]" value={text} maxLength={REMINDER_MAX} onChange={(e) => setText(e.target.value)} aria-label={t('Tu mensaje')} />
          <p className="mt-1 text-right text-xs text-slate-500">{text.length}/{REMINDER_MAX}</p>
        </div>
        <div>
          <p className="mb-2 text-sm font-semibold">{t('Añadir un dato de la cita')}</p>
          <div className="flex flex-wrap gap-2">
            {REMINDER_FIELDS.map((f) => (
              <button key={f.key} type="button" onClick={() => insert(f.key)} className="rounded-full bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 ring-1 ring-slate-300 hover:ring-brand">
                + {f.label}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-slate-500">{t('Lo que va entre llaves se cambia solo por los datos de cada cita.')}</p>
        </div>
        {wrong.length > 0 && <Alert kind="warning">{t('No conocemos {list}: saldría tal cual. Usa los botones de arriba.', { list: wrong.join(', ') })}</Alert>}
        <div>
          <p className="mb-2 text-sm font-semibold">{t('Así le llegará')}</p>
          <p className="whitespace-pre-line break-words rounded-2xl rounded-tl-sm bg-emerald-50 p-3.5 text-sm text-emerald-950 ring-1 ring-emerald-200">{preview}</p>
        </div>
        <button type="button" onClick={() => setText(defaultReminder())} className="text-sm font-semibold text-slate-600 underline">{t('Volver al texto de Citora')}</button>
        <p className="text-xs text-slate-500">{t('Vale para los recordatorios que mandas por WhatsApp. Los avisos automáticos (notificaciones y correos) siguen con su texto.')}</p>
      </div>
    </Modal>
  )
}
