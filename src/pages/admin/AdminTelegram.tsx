import { useCallback, useEffect, useState } from 'react'
import { Alert, Button, Field, flash } from '../../components/ui'
import { errorMessage } from '../../lib/errors'
import { supabase } from '../../lib/supabase'
import { Icon } from '../panel/Panel'

interface Status { bot: string; function: string; enabled: boolean; connected_at: string; customers: number; reminded: number }

/** Ajustes → Técnico: conectar el bot de Telegram que recuerda las citas (ver supabase/telegram.sql) */
export function AdminTelegram() {
  const [status, setStatus] = useState<Status | null>(null)
  const [ready, setReady] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  /** Cómo termina la dirección de la función; null = la que ya está conectada */
  const [name, setName] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('admin_telegram_status')
    setReady(!error)
    if (!error) setStatus(data as Status | null)
    return error ? null : (data as Status | null)
  }, [])
  useEffect(() => { void load() }, [load])

  const shownName = name ?? status?.function ?? 'telegram'

  const connect = async () => {
    setBusy(true)
    setError(null)
    const before = status?.connected_at
    // Vale el final o la dirección entera
    const fn = shownName.trim().replace(/\/+$/, '').split('/').pop() || 'telegram'
    const { data, error } = await supabase.rpc('admin_telegram_connect', { p_function: fn })
    if (error || data !== true) {
      setBusy(false)
      return setError(error ? errorMessage(error) : 'Primero configura los avisos push: el bot usa la misma dirección y la misma clave.')
    }
    // El bot contesta por su cuenta: se mira unas cuantas veces si ya quedó conectado
    for (let i = 0; i < 8; i++) {
      await new Promise((ok) => setTimeout(ok, 1500))
      const now = await load()
      if (now && now.connected_at !== before) {
        setBusy(false)
        return flash(`Conectado: @${now.bot}`)
      }
    }
    setBusy(false)
    setError('El bot no contestó. Revisa en Supabase que la dirección de la función sea esa, que esté sin «Verify JWT» y que el secreto TELEGRAM_BOT_TOKEN esté bien puesto.')
  }

  const pause = async () => {
    if (!status) return
    setBusy(true)
    const { error } = await supabase.rpc('admin_telegram_pause', { p_paused: status.enabled })
    setBusy(false)
    if (error) return setError(errorMessage(error))
    void load()
  }

  const on = !!status?.enabled
  return (
    <details className="group card">
      <summary className="flex cursor-pointer list-none items-center gap-2 font-semibold text-slate-700 [&::-webkit-details-marker]:hidden">
        <Icon name="chevron" className="h-4 w-4 text-slate-400 transition group-open:rotate-90" />
        Recordatorios por Telegram
        <span className={`chip ml-auto whitespace-nowrap font-semibold ${on ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>
          {on ? 'Conectado' : status ? 'En pausa' : 'Sin conectar'}
        </span>
      </summary>
      <div className="mt-4 space-y-4 border-t border-slate-100 pt-4 text-sm text-slate-500">
        {ready === false ? (
          <p>La base de datos todavía no tiene esta función. Los pasos están en el README, en «Recordatorios por Telegram».</p>
        ) : (
          <>
            <p>
              {status
                ? <>Bot <b>@{status.bot}</b>. Clientes que lo usan: <b>{status.customers}</b>. Citas recordadas: <b>{status.reminded}</b>.</>
                : 'El cliente lo activa en la página de su cita y el bot le escribe el día antes a las 18:00. Hasta que lo conectes, nadie ve nada.'}
            </p>
            <Field label="Dirección de la función" hint="Cómo termina su URL en Supabase → Edge Functions, detrás de /functions/v1/. Supabase a veces pone una al azar, como swift-worker.">
              <input className="input font-mono" value={shownName} autoCapitalize="none" spellCheck={false} onChange={(e) => setName(e.target.value)} />
            </Field>
            {error && <Alert>{error}</Alert>}
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={connect} loading={busy}>{status ? 'Volver a conectar' : 'Conectar el bot'}</Button>
              {status && <Button size="sm" variant="secondary" onClick={pause} disabled={busy}>{on ? 'Pausar' : 'Reanudar'}</Button>}
            </div>
          </>
        )}
      </div>
    </details>
  )
}
