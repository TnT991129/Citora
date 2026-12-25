import { useCallback, useEffect, useState } from 'react'
import { savedTokens } from '../../lib/storage'
import { supabase } from '../../lib/supabase'
import { t } from '../../lib/i18n'

/** Recordatorio por Telegram (ver supabase/telegram.sql). Si la base de datos aún no lo tiene o no hay bot
 *  conectado, no se enseña nada. Si ya lo activó en otra cita desde este móvil, queda activado solo. */
export function TelegramReminder({ token }: { token: string }) {
  const [state, setState] = useState<{ bot: string; linked: boolean } | null>(null)

  const check = useCallback(async () => {
    const { data, error } = await supabase.rpc('telegram_booking', { p_token: token, p_known: savedTokens().filter((x) => x !== token) })
    if (!error) setState(data as { bot: string; linked: boolean } | null)
  }, [token])

  useEffect(() => {
    void check()
    // Al volver de Telegram, se mira si ya quedó activado
    const back = () => { if (document.visibilityState === 'visible') void check() }
    document.addEventListener('visibilitychange', back)
    return () => document.removeEventListener('visibilitychange', back)
  }, [check])

  if (!state) return null
  if (state.linked) {
    return (
      <p className="rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900 ring-1 ring-emerald-200">
        ✓ {t('Te recordaremos tus citas por Telegram el día antes.')}
      </p>
    )
  }
  return (
    <a
      href={`https://t.me/${state.bot}?start=${encodeURIComponent(token)}`}
      target="_blank"
      rel="noopener noreferrer"
      className="block w-full rounded-2xl bg-white px-4 py-3 text-left text-sm ring-1 ring-slate-200"
    >
      ✈️ <span className="font-semibold text-brand">{t('Recordármela por Telegram')}</span> {t('el día antes, gratis. Se abre Telegram y tocas «Iniciar».')}
    </a>
  )
}
