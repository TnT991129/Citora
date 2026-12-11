import { lazy, Suspense, useEffect } from 'react'
import '../pages/landing/landing.css'
import '../pages/landing/night-theme.css'

const Scene3D = lazy(() => import('../pages/landing/Scene3D'))

/** Cielo nocturno de fondo (estrellas, luna y ciudad) para las páginas con el estilo de noche.
 *  Marca <body> con .lpx-night para que las ventanas que se abren fuera de la página (modales)
 *  también salgan en oscuro. */
export function NightBackdrop() {
  useEffect(() => {
    document.body.classList.add('lpx-night')
    return () => document.body.classList.remove('lpx-night')
  }, [])
  return (
    <Suspense fallback={null}>
      <Scene3D variant="page" calm className="lpx-backdrop" />
    </Suspense>
  )
}
