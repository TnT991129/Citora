// Tienda de temas: combinaciones listas de lo que ya tiene Apariencia (colores, degradado, letra,
// botones y fondo). Un tema nunca toca los textos, las fotos, las redes ni qué se muestra.
import type { Appearance, ButtonShape, FontKey } from './appearance'
import { t } from './i18n'

/** Lo que cambia un tema; todo lo demás de la apariencia se queda como estaba */
const LOOK_KEYS = ['font', 'buttons', 'cover_style', 'color2', 'gradient_angle', 'gradient_buttons', 'page_bg', 'decor'] as const

export interface Theme {
  id: string
  name: string
  desc: string
  color: string
  color2?: string
  angle?: 45 | 90 | 135 | 180
  gradientButtons?: boolean
  /** El degradado es solo para los botones: sin foto, la portada va de un color */
  plainCover?: boolean
  font: FontKey
  buttons: ButtonShape
  page: 'gray' | 'white' | 'tinted'
  /** Adornos de temporada */
  decor?: Appearance['decor']
  /** Tipos de negocio a los que les va (ver templates.ts): salen primero */
  types: string[]
}

export const THEMES: Theme[] = [
  { id: 'barberia', name: t('Barbería clásica'), desc: t('Granate y negro, letra fuerte'), color: '#7f1d1d', color2: '#1c1917', angle: 135, font: 'montserrat', buttons: 'square', page: 'white', types: ['barberia'] },
  { id: 'urbano', name: t('Urbano'), desc: t('Negro con azul eléctrico'), color: '#1d4ed8', color2: '#0f172a', angle: 135, gradientButtons: true, font: 'poppins', buttons: 'square', page: 'gray', types: ['barberia', 'tatuajes'] },
  { id: 'spa', name: t('Spa sereno'), desc: t('Verde agua, tranquilo'), color: '#0f766e', color2: '#115e59', angle: 180, font: 'playfair', buttons: 'pill', page: 'tinted', types: ['spa'] },
  { id: 'unas', name: t('Uñas rosa'), desc: t('Rosa vivo y redondeado'), color: '#be185d', color2: '#db2777', angle: 90, gradientButtons: true, font: 'nunito', buttons: 'pill', page: 'tinted', types: ['unas', 'maquillaje'] },
  { id: 'salon', name: t('Salón elegante'), desc: t('Ciruela con letra clásica'), color: '#701a75', color2: '#4a044e', angle: 135, font: 'playfair', buttons: 'rounded', page: 'white', types: ['peluqueria', 'maquillaje'] },
  { id: 'dorado', name: t('Dorado'), desc: t('Tonos oro, de lujo'), color: '#92400e', color2: '#a16207', angle: 90, gradientButtons: true, font: 'playfair', buttons: 'square', page: 'white', types: ['peluqueria', 'cejas'] },
  { id: 'lavanda', name: t('Lavanda'), desc: t('Lila suave y cercano'), color: '#6d28d9', color2: '#7c3aed', angle: 135, font: 'nunito', buttons: 'pill', page: 'tinted', types: ['cejas', 'unas'] },
  { id: 'tinta', name: t('Tinta'), desc: t('Blanco y negro, sin adornos'), color: '#18181b', font: 'montserrat', buttons: 'square', page: 'white', types: ['tatuajes', 'barberia'] },
  { id: 'clinica', name: t('Clínica'), desc: t('Azul limpio y claro'), color: '#0369a1', font: 'inter', buttons: 'rounded', page: 'gray', types: ['consulta'] },
  { id: 'atardecer', name: t('Atardecer'), desc: t('Naranja y rosa, alegre'), color: '#c2410c', color2: '#db2777', angle: 135, gradientButtons: true, font: 'poppins', buttons: 'rounded', page: 'gray', types: ['otro', 'peluqueria'] },
  { id: 'navidad', name: t('Navidad'), desc: t('Papá Noel, bolas, nieve y luces'), color: '#b3142f', color2: '#14532d', angle: 90, gradientButtons: true, plainCover: true, font: 'playfair', buttons: 'pill', page: 'white', decor: 'navidad', types: [] },
]

/** Los del tipo de negocio primero */
export function themesFor(type: string | null | undefined): Theme[] {
  const fits = (x: Theme) => (type && x.types.includes(type) ? 0 : 1)
  return [...THEMES].sort((a, b) => fits(a) - fits(b))
}

/** La apariencia con el tema puesto. Si la portada es una foto del dueño, se queda */
export function applyTheme(theme: Theme, current: Appearance, coverUrl: string | null): { appearance: Appearance; color_primary: string } {
  const appearance: Appearance = { ...current }
  for (const k of LOOK_KEYS) delete appearance[k]
  const photo = Boolean(coverUrl) && (current.cover_style === 'image' || !current.cover_style)
  appearance.font = theme.font
  appearance.buttons = theme.buttons
  appearance.page_bg = theme.page
  appearance.cover_style = photo ? 'image' : theme.color2 && !theme.plainCover ? 'gradient' : 'color'
  if (theme.decor) appearance.decor = theme.decor
  if (theme.color2) {
    appearance.color2 = theme.color2
    appearance.gradient_angle = theme.angle || 135
    appearance.gradient_buttons = Boolean(theme.gradientButtons)
  }
  return { appearance, color_primary: theme.color }
}

/** ¿Es el que tiene puesto ahora? (si después cambió algo a mano, ya no) */
export function isThemeOn(theme: Theme, current: Appearance, color: string): boolean {
  return color.toLowerCase() === theme.color
    && (current.color2 || '').toLowerCase() === (theme.color2 || '')
    && (current.font || 'inter') === theme.font
    && (current.buttons || 'rounded') === theme.buttons
    && (current.page_bg || 'gray') === theme.page
    && current.decor === theme.decor
    && (!theme.color2 || ((current.gradient_angle || 135) === (theme.angle || 135) && Boolean(current.gradient_buttons) === Boolean(theme.gradientButtons)))
}
