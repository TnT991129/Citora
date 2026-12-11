import { useEffect, useRef } from 'react'

/**
 * Vuelve a cargar los datos cuando la app regresa al primer plano (el móvil se desbloquea, se vuelve
 * a la pestaña) y cada cierto tiempo mientras está a la vista. Así una app que se dejó abierta no
 * se queda enseñando datos viejos (por ejemplo, un pago declarado que no aparece).
 */
export function useRefreshOnReturn(load: () => void, everyMs = 2 * 60_000, enabled = true) {
  const ref = useRef(load)
  ref.current = load
  useEffect(() => {
    if (!enabled) return
    let last = Date.now()
    const run = () => {
      if (document.visibilityState !== 'visible') return
      // Volver y salir varias veces seguidas no debe disparar una carga cada vez
      if (Date.now() - last < 5_000) return
      last = Date.now()
      ref.current()
    }
    const id = window.setInterval(run, everyMs)
    document.addEventListener('visibilitychange', run)
    window.addEventListener('focus', run)
    window.addEventListener('online', run)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', run)
      window.removeEventListener('focus', run)
      window.removeEventListener('online', run)
    }
  }, [everyMs, enabled])
}
