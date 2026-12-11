import type { PlanKey, Prices } from './types'
import { t } from './i18n'
import { IS_INT } from './market'

// Cada módulo de la plataforma. "ready" = ya construido en esta versión.
export const MODULES = {
  reservas: { name: t('Reservas online'), ready: true },
  agenda: { name: t('Agenda del dueño'), ready: true },
  whatsapp: { name: t('Mensajes de WhatsApp'), ready: true },
  clientes: { name: t('Ficha de clientes'), ready: true },
  complementos: { name: t('Complementos o extras'), ready: true },
  galeria: { name: t('Galería de trabajos'), ready: true },
  opiniones: { name: t('Opiniones'), ready: true },
  espera: { name: t('Lista de espera'), ready: true },
  finanzas: { name: t('Cobros y estadísticas'), ready: true },
  descuentos: { name: t('Cupones de descuento'), ready: true },
  recordatorios: { name: t('Recordatorios por WhatsApp'), ready: true },
  respaldo: { name: t('Respaldo de datos (Excel)'), ready: true },
  marca: { name: t('Tu web sin la marca de Citora'), ready: true },
  correo: { name: t('Confirmación y recordatorio por correo a tus clientes'), ready: true },
  deposito: { name: t('Depósito con tarjeta o PayPal al reservar'), ready: true },
  empleados: { name: t('Varios profesionales'), ready: true },
  sucursales: { name: t('Sucursales'), ready: false },
} as const

export type ModuleKey = keyof typeof MODULES

// Planes. En la base de datos (ver plan_has en schema.sql):
//   'inicio' = Básico (solo en la versión internacional): lo esencial
//   'basico' = Pro en la internacional y Solo en Cuba: todo menos el equipo
//   'ultra'  = Equipo: todo
// ('plus' es de pagos antiguos de Cuba y cuenta como Solo.) La prueba gratis es con Equipo.
export type PaidPlan = 'inicio' | 'basico' | 'ultra'

/** Lo que incluye Básico (igual que plan_has en schema.sql) */
const BASIC_MODULES: ModuleKey[] = ['reservas', 'agenda', 'whatsapp', 'clientes', 'complementos']

/** Planes que se pueden pagar en cada versión, del más barato al más caro */
export const PAID_PLANS: PaidPlan[] = IS_INT ? ['inicio', 'basico', 'ultra'] : ['basico', 'ultra']

/** Nombre, nombre corto y descripción de un plan. En Cuba 'basico' es Solo; en la internacional, Pro */
export function planInfo(plan: PaidPlan, intl: boolean = IS_INT): { name: string; short: string; desc: string } {
  if (plan === 'inicio') return { name: t('Citora Básico'), short: t('Básico'), desc: t('Para empezar: tu web de reservas, tu agenda y tus clientes.') }
  if (plan === 'ultra') return { name: t('Citora Equipo'), short: t('Equipo'), desc: t('Para salones con varias personas: todo, más tu equipo con sus servicios y su agenda.') }
  return intl
    ? { name: t('Citora Pro'), short: t('Pro'), desc: t('Para quien atiende solo y quiere todo: galería, opiniones, cobros, cupones, recordatorios y tu web sin la marca de Citora.') }
    : { name: t('Citora Solo'), short: t('Solo'), desc: t('Para quien atiende solo: todo incluido, menos el equipo.') }
}

/** Los planes de esta versión con su nombre (para elegir plan y en la portada) */
export const PLANS: Record<PaidPlan, { name: string; short: string; desc: string }> = {
  inicio: planInfo('inicio'),
  basico: planInfo('basico'),
  ultra: planInfo('ultra'),
}
export const PLAN_LABEL = t('Plan Citora')
export const DEFAULT_PRICE = 1500

/** Descuento (%) por pagar varios meses de una vez: desde 3 y desde 6 meses (ver _months_total en schema.sql) */
export function monthsDiscount(months: number, d: { discount_3m?: number; discount_6m?: number }): number {
  return months >= 6 ? d.discount_6m ?? 0 : months >= 3 ? d.discount_3m ?? 0 : 0
}

/** Total de varios meses con su descuento, redondeado a céntimos (igual que en la base de datos) */
export function monthsTotal(price: number, months: number, d: { discount_3m?: number; discount_6m?: number }): number {
  return Math.round(price * months * (100 - monthsDiscount(months, d))) / 100
}
export const DEFAULT_TEAM_PRICE = 3000

/** Nombre del plan para enseñarlo ("Citora Solo", "Citora Pro", "Citora Equipo"...). intl: versión del negocio */
export function planName(plan: string | null | undefined, intl: boolean = IS_INT): string {
  if (!plan) return PLAN_LABEL
  return planInfo(plan === 'ultra' || plan === 'inicio' ? plan : 'basico', intl).name
}

/** Lo que incluye el plan (lo que ya está construido) */
export const INCLUDED: ModuleKey[] = (Object.keys(MODULES) as ModuleKey[]).filter((m) => MODULES[m].ready)

/** Con un plan activo (pagado o en prueba), lo que incluye ese plan (igual que plan_has en schema.sql) */
export function hasModule(plan: PlanKey | null | undefined, module: ModuleKey): boolean {
  if (!plan) return false
  if (plan === 'inicio') return BASIC_MODULES.includes(module)
  return module !== 'empleados' || plan === 'ultra'
}

/** Módulos que solo existen en la versión internacional */
const INT_ONLY: ModuleKey[] = ['marca', 'correo', 'deposito']

/** Lo que incluye un plan concreto. La web sin marca y los correos solo existen en la versión internacional */
export function includedIn(plan: PaidPlan, intl: boolean = IS_INT): ModuleKey[] {
  return INCLUDED.filter((m) => hasModule(plan, m) && (intl || !INT_ONLY.includes(m)))
}

/** El plan más barato de esta versión que incluye el módulo (para decir "está en el plan Pro") */
export function cheapestPlanWith(module: ModuleKey): PaidPlan {
  return PAID_PLANS.find((p) => hasModule(p, module)) || 'ultra'
}

/** Días de prueba gratis de una versión: Cuba e internacional tienen los suyos (ver get_public_prices).
 *  Si la base aún no manda los de la internacional, valen los de Cuba, como hasta ahora. */
export function trialDaysOf(p: Pick<Prices, 'trial_days' | 'trial_days_int'> | null | undefined, intl: boolean = IS_INT): number | undefined {
  if (!p) return undefined
  return intl ? p.trial_days_int ?? p.trial_days : p.trial_days
}
