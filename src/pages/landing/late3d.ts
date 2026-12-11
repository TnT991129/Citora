// Cuándo se puede encender el 3D de las páginas de noche (ver Scene3D.tsx).
// El 3D es adorno: la página tiene que poder leerse y tocarse antes. Por eso:
// - no se enciende en teléfonos con poca memoria, con «ahorro de datos» o con conexión lenta
//   (allí se ve el mismo fondo oscuro, sin la escena);
// - en el resto, espera a que la página termine de cargar y a un momento libre del navegador.

type Nav = Navigator & { deviceMemory?: number; connection?: { saveData?: boolean; effectiveType?: string } }

/** ¿Este aparato puede con el 3D sin que la página vaya a tirones? */
export function canRun3D(nav: Nav = navigator as Nav): boolean {
  const c = nav.connection
  if (c?.saveData) return false
  if (c?.effectiveType && /(^|-)(2g|3g)$/.test(c.effectiveType)) return false
  if (typeof nav.deviceMemory === 'number' && nav.deviceMemory < 4) return false
  return true
}

/** Llama a `run` cuando la página ya cargó y el navegador está libre. Devuelve cómo cancelarlo. */
export function whenIdle(run: () => void): () => void {
  let cancelled = false
  let idleId: number | undefined
  let timer: number | undefined
  const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void }
  const go = () => {
    if (cancelled) return
    // Un respiro tras la carga para que lo primero que haga el navegador sea responder al usuario
    timer = window.setTimeout(() => {
      if (cancelled) return
      if (w.requestIdleCallback) idleId = w.requestIdleCallback(() => { if (!cancelled) run() }, { timeout: 2500 })
      else run()
    }, 600)
  }
  if (document.readyState === 'complete') go()
  else window.addEventListener('load', go, { once: true })
  return () => {
    cancelled = true
    window.removeEventListener('load', go)
    if (timer !== undefined) clearTimeout(timer)
    if (idleId !== undefined) w.cancelIdleCallback?.(idleId)
  }
}
