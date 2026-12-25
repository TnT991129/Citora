import { useEffect } from 'react'
import { supabase } from '../../lib/supabase'
import { t } from '../../lib/i18n'

export interface WaitTelegram { bot: string; token: string; linked: boolean }

/** Tras apuntarse a la lista de espera: que el bot avise solo cuando haya hueco (ver supabase/telegram-espera.sql) */
export function WaitlistTelegram({ state, onChange }: { state: WaitTelegram; onChange: (s: WaitTelegram) => void }) {
  const { token, linked } = state
  useEffect(() => {
    if (linked) return
    // Al volver de Telegram, se mira si ya quedó activado
    const back = async () => {
      if (document.visibilityState !== 'visible') return
      const { data } = await supabase.rpc('waitlist_status', { p_token: token })
      if (data) onChange(data as WaitTelegram)
    }
    document.addEventListener('visibilitychange', back)
    return () => document.removeEventListener('visibilitychange', back)
  }, [token, linked, onChange])

  if (linked) return <p className="mt-2 font-semibold">✓ {t('También te avisaremos por Telegram.')}</p>
  return (
    <div className="mt-3 border-t border-emerald-200 pt-3">
      <a href={`https://t.me/${state.bot}?start=${token}`} target="_blank" rel="noopener noreferrer" className="font-bold underline">
        ✈️ {t('Avisarme también por Telegram')}
      </a>
      <p className="mt-1">{t('Te avisa solo cuando haya hueco. Se abre Telegram y tocas «Iniciar».')}</p>
    </div>
  )
}
