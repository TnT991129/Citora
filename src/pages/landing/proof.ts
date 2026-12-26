// Pruebas reales de la portada. Aquí no se inventa nada: solo palabras de dueños reales y negocios
// reales que dieron permiso para salir. Mientras una lista esté vacía, su sección no se muestra.
// Las cifras (negocios y citas) salen solas de la base de datos (get_public_stats).

export interface Testimonial {
  /** Lo que dijo, tal cual (en su idioma) */
  quote: string
  /** Quién lo dice, como quiere salir (ej. "Yaneisy, Nails by Yane · Miami"). Si prefiere no dar su nombre, el tipo de negocio (ej. "Negocio de uñas") */
  who: string
  /** cu = sale en la versión de Cuba, int = en la internacional; sin poner, en las dos */
  market?: 'cu' | 'int'
}

export interface Showcase {
  /** Nombre del negocio */
  name: string
  /** Su enlace en Citora (el "slug": citora-app.com/<slug>) */
  slug: string
  /** Tipo de negocio (ver BUSINESS_TYPES: unas, barberia, peluqueria, cejas, spa, maquillaje, tatuajes, consulta, otro) */
  kind: string
  /** Ciudad o país */
  place: string
  market?: 'cu' | 'int'
}

export const TESTIMONIALS: Testimonial[] = []

export const SHOWCASE: Showcase[] = []
