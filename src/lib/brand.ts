import { applyAppearance } from './appearance'

/** Cambia el color de marca de la app (variable CSS usada por Tailwind "brand").
 *  También vuelve a la letra y botones de Citora: la web de cada negocio aplica los suyos después. */
export function setBrandColor(hex: string | null | undefined): void {
  applyAppearance(null)
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || '')
  const rgb = m ? `${parseInt(m[1], 16)} ${parseInt(m[2], 16)} ${parseInt(m[3], 16)}` : '240 83 46'
  document.documentElement.style.setProperty('--brand-rgb', rgb)
  // Para letra de color y botones con texto blanco: el mismo color, oscurecido lo justo para leerse bien
  document.documentElement.style.setProperty('--brand-ink-rgb', inkRgb(rgb.split(' ').map(Number) as [number, number, number]).join(' '))
  // Para el panel oscuro: el color aclarado lo justo para verse sobre el fondo, y la letra que va encima
  // Para el panel con fondo claro: el color tal cual y su versión «tinta», sin aclarar
  document.documentElement.style.setProperty('--brand-base-rgb', rgb)
  document.documentElement.style.setProperty('--brand-base-ink', inkRgb(rgb.split(' ').map(Number) as [number, number, number]).join(' '))
  const night = nightRgb(rgb.split(' ').map(Number) as [number, number, number])
  document.documentElement.style.setProperty('--brand-night-rgb', night.join(' '))
  document.documentElement.style.setProperty('--brand-night-on', onColor(night).join(' '))
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', m ? `#${m[1]}${m[2]}${m[3]}` : '#f0532e')
}

export const CITORA_COLOR = '#f0532e'

/** Luminancia relativa (WCAG) de un color en 0-255 */
function luminance([r, g, b]: [number, number, number]): number {
  const [R, G, B] = [r, g, b].map((x) => {
    const c = x / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * R + 0.7152 * G + 0.0722 * B
}

/** El color oscurecido poco a poco hasta tener al menos 4,5:1 con el blanco (texto normal, WCAG AA).
    Un color que ya llega se queda igual. Así el color de cada negocio sirve para letra y botones */
export function inkRgb(rgb: [number, number, number]): [number, number, number] {
  let c = rgb
  for (let i = 0; i < 20 && 1.05 / (luminance(c) + 0.05) < 4.5; i++) {
    c = c.map((x) => Math.round(x * 0.92)) as [number, number, number]
  }
  return c
}

/** Fondo del panel oscuro (#0b0908) */
const NIGHT_BG: [number, number, number] = [11, 9, 8]

const contrast = (a: [number, number, number], b: [number, number, number]) => {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m)
  return (x + 0.05) / (y + 0.05)
}

/** El color mezclado poco a poco con blanco hasta tener al menos 4,5:1 con el fondo oscuro del panel.
    Así cualquier color (también un negro o un azul marino) se ve en botones, pestañas y letra */
export function nightRgb(rgb: [number, number, number]): [number, number, number] {
  let c = rgb
  // …y con la letra de encima (casi negra o blanca) también a 4,5:1: en los tonos medios, ni una ni otra llegan
  const ok = (x: [number, number, number]) => contrast(x, NIGHT_BG) >= 4.5 && contrast(x, onColor(x)) >= 4.5
  for (let i = 0; i < 30 && !ok(c); i++) {
    c = c.map((x) => Math.round(x + (255 - x) * 0.08)) as [number, number, number]
  }
  return c
}

/** Letra para poner encima de un color: casi negra o blanca, la que más se lea */
export function onColor(rgb: [number, number, number]): [number, number, number] {
  const dark: [number, number, number] = [20, 10, 4]
  return contrast(rgb, dark) >= contrast(rgb, [255, 255, 255]) ? dark : [255, 255, 255]
}

// Colores listos para elegir, por familias (todos se leen bien con texto blanco)
export const COLOR_GROUPS: { name: string; colors: string[] }[] = [
  { name: 'Morados y azules', colors: ['#5243e5', '#4338ca', '#6d28d9', '#7c3aed', '#1d4ed8', '#2563eb', '#0369a1', '#0e7490'] },
  { name: 'Rosas y rojos', colors: ['#c026d3', '#a21caf', '#db2777', '#be185d', '#e11d48', '#dc2626', '#b91c1c', '#9f1239'] },
  { name: 'Cálidos', colors: ['#ea580c', '#c2410c', '#d97706', '#b45309', '#a16207', '#92400e', '#9a3412', '#78350f'] },
  { name: 'Verdes', colors: ['#15803d', '#166534', '#047857', '#0f766e', '#0d9488', '#4d7c0f', '#3f6212', '#065f46'] },
  { name: 'Neutros y elegantes', colors: ['#111827', '#1f2937', '#334155', '#475569', '#44403c', '#57534e', '#7f1d1d', '#1e3a8a'] },
]

export const COLOR_PRESETS = COLOR_GROUPS.flatMap((g) => g.colors)

/** true si el color es tan claro que el texto blanco encima no se leería bien */
export function isLightColor(hex: string): boolean {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || '')
  if (!m) return false
  const [r, g, b] = [m[1], m[2], m[3]].map((x) => {
    const c = parseInt(x, 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  // Contraste con blanco menor que 3:1
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05) < 3
}

/** Combinaciones de degradado listas para elegir: [nombre, color principal, segundo color] */
export const GRADIENT_PRESETS: [string, string, string][] = [
  ['Atardecer', '#ea580c', '#db2777'],
  ['Océano', '#0369a1', '#4338ca'],
  ['Uva', '#6d28d9', '#db2777'],
  ['Bosque', '#166534', '#0d9488'],
  ['Noche', '#111827', '#4338ca'],
  ['Fuego', '#b91c1c', '#d97706'],
  ['Rosa', '#be185d', '#7c3aed'],
  ['Oro', '#92400e', '#a16207'],
  ['Menta', '#0f766e', '#15803d'],
  ['Elegante', '#1f2937', '#7f1d1d'],
]
