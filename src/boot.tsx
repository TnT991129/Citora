import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import './index.css'
import { APP_BASE, IS_INT, MARKET, MARKET_PREF_KEY } from './lib/market'
import { initPwa } from './lib/pwa'
import { reloadOnce } from './lib/reload'
import { initSentry, SentryErrorBoundary } from './lib/sentry'
import { openSharedLink } from './lib/url'

// La app de verdad: main.tsx la carga cuando ya sabe qué versión abrir (ver lib/start.ts)
openSharedLink()
// La portada de la raíz lleva a la versión de Cuba a quien ya la usa en este móvil
if (MARKET === 'cu') {
  try {
    localStorage.setItem(MARKET_PREF_KEY, 'cu')
  } catch {
    /* sin almacenamiento */
  }
}
// Para que los estilos o textos puedan distinguir la versión internacional
if (IS_INT) document.documentElement.dataset.market = 'int'
initPwa()
initSentry()
// Un archivo de la versión anterior que ya no existe (ver lib/reload.ts)
window.addEventListener('vite:preloadError', () => {
  reloadOnce()
})

function CrashFallback() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-xl font-bold">Algo salió mal</h1>
      <p className="text-slate-600">Recarga la página. Si sigue pasando, avísanos.</p>
      <button onClick={() => window.location.reload()} className="rounded-btn bg-brand bg-btn-grad px-6 py-3 font-bold text-white">
        Recargar
      </button>
    </div>
  )
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <SentryErrorBoundary fallback={<CrashFallback />}>
      <BrowserRouter basename={APP_BASE.replace(/\/$/, '')}>
        <App />
      </BrowserRouter>
    </SentryErrorBoundary>
  </React.StrictMode>,
)
