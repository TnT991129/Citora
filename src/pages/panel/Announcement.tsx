// Aviso de Citora a todos los dueños: una ventana que sale una sola vez (por móvil) al entrar al panel,
// mientras dure el aviso. Para otro aviso: cambiar ANNOUNCEMENT (id nuevo, fechas y texto).
import { useEffect, useState } from 'react'
import { Button, LinkButton, Modal, WhatsAppIcon } from '../../components/ui'
import { t } from '../../lib/i18n'
import { IS_INT } from '../../lib/market'
import { load, save } from '../../lib/storage'
import { supabase } from '../../lib/supabase'
import { waLink } from '../../lib/whatsapp'

export const ANNOUNCEMENT = {
  id: '2026-12-11-actualizacion',
  /** Solo para los negocios que ya existían al publicarlo (a los nuevos no les afectó nada) */
  before: '2026-12-11T20:00:00Z',
  /** Hasta cuándo se enseña a quien aún no lo ha visto */
  until: '2026-12-21T05:00:00Z',
}
const SEEN_KEY = 'citora:aviso-visto'

/** ¿Toca enseñar el aviso a este negocio en este móvil? */
export function shouldShowAnnouncement(createdAt: string, now = Date.now()): boolean {
  if (load<string>(SEEN_KEY, '') === ANNOUNCEMENT.id) return false
  if (now >= new Date(ANNOUNCEMENT.until).getTime()) return false
  return new Date(createdAt).getTime() < new Date(ANNOUNCEMENT.before).getTime()
}

export function Announcement({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [support, setSupport] = useState<string | null>(null)
  useEffect(() => {
    if (!open) return
    supabase.rpc('get_payment_info').then(({ data }) => setSupport((data as { admin_whatsapp?: string } | null)?.admin_whatsapp || null), () => {})
  }, [open])
  const close = () => {
    save(SEEN_KEY, ANNOUNCEMENT.id)
    onClose()
  }
  const points = [
    t('La Agenda ahora se llama Calendario, con vista de semana y de mes.'),
    t('Tu panel se ve con el color de tu negocio.'),
    t('Si se corta la conexión, verás un botón «Reintentar» en lugar de una pantalla vacía.'),
    t('Si lo prefieres, puedes poner tu panel en inglés en Ajustes → Idioma del panel.'),
    ...(IS_INT ? [] : [t('Al pagar la mensualidad, la app te confirma con «Pago enviado» cuando tu declaración nos llega.')]),
  ]
  return (
    <Modal
      open={open}
      onClose={close}
      title={t('Aviso de Citora')}
      footer={
        <div className="space-y-2">
          {support && (
            <LinkButton href={waLink(support, t('Hola, tengo una duda sobre la actualización de Citora.'))} variant="whatsapp" block newTab>
              <WhatsAppIcon className="h-5 w-5" /> {t('Escríbenos por WhatsApp')}
            </LinkButton>
          )}
          <Button block size="lg" onClick={close}>{t('¡Entendido!')}</Button>
        </div>
      }
    >
      <div className="space-y-4 text-[15px] leading-relaxed">
        <div className="relative overflow-hidden rounded-2xl bg-brand bg-btn-grad p-5 text-white">
          <span aria-hidden className="pointer-events-none absolute -right-8 -top-10 h-32 w-32 rounded-full bg-white/10" />
          <p className="text-xl font-extrabold leading-tight">{t('Hemos actualizado Citora 🛠️')}</p>
        </div>
        <p>{t('Hola 👋, te escribimos desde Citora.')}</p>
        <p>
          {t('Hoy, 11 de diciembre, hemos hecho varias actualizaciones en la app para que funcione mejor. Si notaste algún fallo o algo raro mientras la usabas, te pedimos disculpas por las molestias. Eran cambios necesarios para que Citora vaya más rápida, sea más clara y más segura.')}
        </p>
        <div>
          <h3 className="font-extrabold">{t('Lo nuevo en tu panel:')}</h3>
          <ul className="mt-1.5 space-y-1.5 text-sm text-slate-600">
            {points.map((p) => (
              <li key={p} className="flex gap-2">
                <span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand/60" />
                {p}
              </li>
            ))}
          </ul>
        </div>
        {!IS_INT && (
          <p className="rounded-xl bg-amber-50 px-3.5 py-3 text-sm text-amber-900 ring-1 ring-amber-200">
            <b>{t('Si pagaste la mensualidad el 11 de diciembre:')}</b>{' '}{t('entra en Mensualidad y comprueba que tu pago aparece en «Tus declaraciones». Si no aparece, vuelve a subir la captura y pulsa «Declarar pago».')}
          </p>
        )}
        <p>{t('Si tienes cualquier duda, escríbenos por WhatsApp y te ayudamos.')}</p>
        <p className="font-semibold">{t('¡Gracias por confiar en Citora! 🧡')}</p>
      </div>
    </Modal>
  )
}
