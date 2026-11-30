// Versión de Citora y lo nuevo en ella. Al publicar una versión nueva: cambiar APP_VERSION (y la de
// package.json) y escribir sus novedades aquí. A cada dueño se le muestran una sola vez al entrar a
// su panel (ver components/WhatsNew.tsx).
export const APP_VERSION: string = '1.5.0'

export interface ReleaseSection {
  icon: string
  title: string
  points: string[]
}

export const RELEASE_NOTES: ReleaseSection[] = [
  {
    icon: 'image',
    title: 'Tus servicios, con fotos',
    points: [
      'Ahora cada servicio puede tener hasta 6 fotos. Súbelas en Mi negocio → Servicios: toca el servicio y pulsa el +.',
      'La primera es la principal: es la que sale en la lista de servicios de tu página.',
    ],
  },
  {
    icon: 'scissors',
    title: 'Tus clientes ven cada servicio antes de reservar',
    points: [
      'Al tocar un servicio en tu página se abre su ficha: las fotos (se pasan con el dedo), la descripción, el precio, lo que dura y sus opciones de precio.',
      'Desde ahí reservan con un toque.',
      'La descripción admite ahora textos más largos: cuenta qué incluye, cómo lo haces y qué debe saber el cliente.',
    ],
  },
]

export const RELEASE_TIP = 'Sube una o dos fotos de tus trabajos a tus servicios más pedidos: un cliente que ve el resultado reserva con más confianza.'
