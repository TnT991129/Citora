// Mapa del panel nuevo («la agenda manda», ver PROXIMA-ACTUALIZACION.md §7): las secciones de la
// barra de iconos y lo que hay dentro de cada una. Todas las pantallas de antes siguen aquí; solo
// cambia dónde están. Lo bloqueado (locked) sale con candado y no abre nada.
import { t } from '../../lib/i18n'

export type NavAction = 'tour' | 'news' | 'support' | 'community' | 'web'

export interface NavItem {
  id: string
  label: string
  icon: string
  /** Ruta dentro del panel ('' = inicio) */
  sub?: string
  /** En vez de ir a una pantalla, hace algo (abrir el tutorial, WhatsApp…) */
  action?: NavAction
  locked?: boolean
  /** Para el tutorial (data-tour) */
  tour?: string
  /** Palabras de más para el buscador */
  keywords?: string
}

export interface NavSection {
  id: string
  label: string
  icon: string
  desc: string
  items: NavItem[]
  /** Cuenta y Ayuda: abajo del todo y apartadas */
  bottom?: boolean
}

export const SECTIONS: NavSection[] = [
  {
    id: 'agenda', label: t('Agenda'), icon: 'calendar', desc: t('Tus citas, día a día'),
    items: [
      { id: 'hoy', sub: '', label: t('Hoy'), icon: 'home', keywords: t('inicio citas del día') },
      { id: 'agenda', sub: 'agenda', label: t('Calendario'), icon: 'calendar', keywords: t('semana mes calendario agenda días') },
    ],
  },
  {
    id: 'clientes', label: t('Clientes'), icon: 'users', desc: t('Quién viene y quién no vuelve'),
    items: [{ id: 'clientes', sub: 'clientes', label: t('Clientes'), icon: 'users', keywords: t('fichas historial') }],
  },
  {
    id: 'dinero', label: t('Dinero'), icon: 'cash', desc: t('Lo que entra y lo que sale'),
    items: [
      { id: 'caja', sub: 'caja', label: t('Caja del día'), icon: 'cash', keywords: t('cobrado cierre') },
      { id: 'estadisticas', sub: 'estadisticas', label: t('Estadísticas'), icon: 'chart', keywords: t('números ganancias') },
      { id: 'gastos', sub: 'gastos', label: t('Gastos'), icon: 'receipt' },
      { id: 'ingresos', sub: 'ingresos', label: t('Ingresos extra'), icon: 'plus' },
      { id: 'inversiones', sub: 'inversiones', label: t('Inversiones'), icon: 'chart' },
    ],
  },
  {
    id: 'pagina', label: t('Mi página'), icon: 'globe', desc: t('Lo que ven tus clientes al reservar'),
    items: [
      { id: 'negocio', sub: 'negocio', label: t('Enlace y compartir'), icon: 'link', keywords: t('mi negocio enlace compartir') },
      { id: 'servicios', sub: 'servicios', label: t('Servicios y precios'), icon: 'scissors' },
      { id: 'horario', sub: 'horario', label: t('Horario'), icon: 'clock', keywords: t('días cerrados bloquear horas vacaciones clientes por turno a la vez cita se pasa de hora ocupa turno siguiente') },
      { id: 'apariencia', sub: 'apariencia', label: t('Apariencia'), icon: 'palette', keywords: t('colores logo portada') },
      { id: 'galeria', sub: 'galeria', label: t('Galería'), icon: 'image', keywords: t('fotos') },
      { id: 'opiniones', sub: 'opiniones', label: t('Opiniones'), icon: 'star', keywords: t('reseñas') },
      { id: 'temas', sub: 'temas', label: t('Tienda de temas'), icon: 'sparkles', keywords: t('diseños plantillas') },
    ],
  },
  {
    id: 'atraer', label: t('Atraer'), icon: 'sparkles', desc: t('Que vuelvan y que vengan más'),
    items: [
      { id: 'recordatorios', sub: 'recordatorios', label: t('Recordatorios'), icon: 'bell' },
      { id: 'espera', sub: 'espera', label: t('Lista de espera'), icon: 'hourglass' },
      { id: 'cupones', sub: 'cupones', label: t('Cupones'), icon: 'gift', keywords: t('descuentos') },
      { id: 'bonos', sub: 'bonos', label: t('Bonos'), icon: 'ticket', keywords: t('paquetes sesiones') },
      { id: 'fidelidad', sub: 'fidelidad', label: t('Tarjetas de fidelidad'), icon: 'star', keywords: t('sellos premios puntos cliente fiel') },
    ],
  },
  {
    id: 'equipo', label: t('Equipo'), icon: 'seats', desc: t('Quién trabaja y cómo se reserva'),
    items: [
      { id: 'equipo', sub: 'equipo', label: t('Equipo'), icon: 'seats', keywords: t('profesionales empleados') },
      { id: 'politicas', sub: 'politicas', label: t('Reglas de reserva'), icon: 'scroll', keywords: t('políticas cancelar antelación') },
    ],
  },
  {
    id: 'cuenta', label: t('Cuenta'), icon: 'gear', desc: t('Tu mensualidad y tus ajustes'), bottom: true,
    items: [
      { id: 'plan', sub: 'plan', label: t('Mensualidad'), icon: 'card', keywords: t('pagar plan suscripción') },
      { id: 'ajustes', sub: 'ajustes', label: t('Ajustes y avisos'), icon: 'bell', tour: 'avisos', keywords: t('notificaciones contraseña') },
      { id: 'respaldo', sub: 'respaldo', label: t('Respaldo'), icon: 'download', keywords: t('excel descargar') },
      { id: 'invita', sub: 'invita', label: t('Invita y gana meses'), icon: 'gift', keywords: t('referidos mes gratis') },
    ],
  },
  {
    id: 'ayuda', label: t('Ayuda'), icon: 'help', desc: t('Te echamos una mano'), bottom: true,
    items: [
      { id: 'ayuda', sub: 'ayuda', label: t('Centro de ayuda'), icon: 'help' },
      { id: 'tutorial', action: 'tour', label: t('Tutorial paso a paso'), icon: 'sparkles' },
      { id: 'hablar', action: 'support', label: t('Hablar con una persona'), icon: 'whatsapp', keywords: t('soporte') },
      { id: 'grupo', action: 'community', label: t('Grupo de Citora'), icon: 'whatsapp' },
      { id: 'novedades', action: 'news', label: t('Novedades'), icon: 'sparkles' },
    ],
  },
]

/** Pantallas que no salen en ningún menú pero cuelgan de una sección */
const EXTRA: Record<string, string> = { mas: '' }

/** Sección a la que pertenece una ruta del panel ('' = inicio); null si ninguna (Más) */
export function sectionOf(sub: string): NavSection | null {
  const s = sub.replace(/^\/+|\/+$/g, '').split('/')[0]
  if (s in EXTRA) return null
  return SECTIONS.find((sec) => sec.items.some((i) => i.sub === s)) || null
}

/** La pantalla con la que se abre una sección */
export function firstSub(sec: NavSection): string {
  return sec.items.find((i) => i.sub !== undefined && !i.locked)?.sub ?? ''
}

/** Lo que el buscador puede abrir: cada opción de cada sección */
export function searchableItems(): { item: NavItem; section: NavSection }[] {
  return SECTIONS.flatMap((section) => section.items.map((item) => ({ item, section })))
}

/** Compara sin tildes ni mayúsculas */
export function norm(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}
