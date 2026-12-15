import { load, remove, save } from './storage'

// Color de fondo del panel del dueño. Se guarda en este móvil u ordenador (como el idioma);
// sin elección se queda el negro de siempre. El color de acento sigue siendo el del negocio.
export interface PanelTheme {
  id: string
  name: string
  /** Fondo principal (siempre oscuro: el resto del panel está pensado para letra clara) */
  bg: string
}

export const DEFAULT_PANEL_BG = '#0b0908'

export const PANEL_THEMES: PanelTheme[] = [
  { id: 'noche', name: 'Negro', bg: DEFAULT_PANEL_BG },
  { id: 'grafito', name: 'Grafito', bg: '#1b1c20' },
  { id: 'pizarra', name: 'Pizarra', bg: '#0f1a24' },
  { id: 'azul', name: 'Azul noche', bg: '#0a1330' },
  { id: 'morado', name: 'Ciruela', bg: '#170d2b' },
  { id: 'vino', name: 'Vino tinto', bg: '#2a0e1a' },
  { id: 'bosque', name: 'Bosque', bg: '#0a1e14' },
  { id: 'cafe', name: 'Café', bg: '#25170f' },
]

const KEY = 'citora:panel-fondo'
const VARS = ['--pt-bg', '--pt-side', '--pt-card', '--pt-card2', '--pt-card3', '--pt-sheet', '--pt-top', '--pt-bnav']

type Rgb = [number, number, number]

export function parseHex(hex: string): Rgb | null {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || '')
  return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : null
}

const toHex = (c: Rgb) => '#' + c.map((x) => Math.round(x).toString(16).padStart(2, '0')).join('')
const mix = (a: Rgb, b: Rgb, p: number): Rgb => a.map((x, i) => x + (b[i] - x) * p) as Rgb

function luminance([r, g, b]: Rgb): number {
  const [R, G, B] = [r, g, b].map((x) => {
    const c = x / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * R + 0.7152 * G + 0.0722 * B
}

/** Un color cualquiera llevado a un fondo oscuro: si es claro se oscurece hasta que el texto claro se lea bien */
export function darkBackground(hex: string): string {
  let c = parseHex(hex)
  if (!c) return DEFAULT_PANEL_BG
  for (let i = 0; i < 40 && luminance(c) > 0.05; i++) c = mix(c, [0, 0, 0], 0.08)
  return toHex(c)
}

/** Fondo elegido en este dispositivo ('' = el negro de siempre) */
export function savedPanelBg(): string {
  const v = load<string>(KEY, '')
  return parseHex(v) && v.toLowerCase() !== DEFAULT_PANEL_BG ? v.toLowerCase() : ''
}

/** Pone los colores del panel (variables CSS en <html>; panel-night.css las usa). '' = los de siempre */
export function applyPanelBg(hex: string): void {
  const root = document.documentElement.style
  const bg = hex && parseHex(hex) && hex.toLowerCase() !== DEFAULT_PANEL_BG ? parseHex(darkBackground(hex)) : null
  if (!bg) {
    VARS.forEach((v) => root.removeProperty(v))
    return
  }
  const W: Rgb = [255, 255, 255]
  const css = (c: Rgb, a?: number) => (a == null ? toHex(c) : `rgb(${c.map(Math.round).join(' ')} / ${a})`)
  root.setProperty('--pt-bg', css(bg))
  root.setProperty('--pt-side', css(mix(bg, W, 0.025)))
  root.setProperty('--pt-card', css(mix(bg, W, 0.05)))
  root.setProperty('--pt-card2', css(mix(bg, W, 0.08)))
  root.setProperty('--pt-card3', css(mix(bg, W, 0.115)))
  root.setProperty('--pt-sheet', css(mix(bg, W, 0.06)))
  root.setProperty('--pt-top', css(bg, 0.94))
  root.setProperty('--pt-bnav', css(bg, 0.96))
}

export function setPanelBg(hex: string): void {
  if (!hex || hex.toLowerCase() === DEFAULT_PANEL_BG) remove(KEY)
  else save(KEY, hex.toLowerCase())
  applyPanelBg(savedPanelBg())
}
