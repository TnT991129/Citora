// Datos de las políticas de Citora (Términos, Privacidad y Reembolsos: ver src/pages/Legal.tsx).
// Si cambia algo de lo que dicen las políticas, se cambia el texto y la fecha de aquí.

/** Correo de contacto para dueños, clientes y PayPal */
export const SUPPORT_EMAIL = 'businesscitora@gmail.com'

/** Fecha de la última versión de las políticas (año-mes-día) */
export const LEGAL_UPDATED = '2026-12-04'

/** Días para pedir la devolución del primer pago (versión internacional) */
export const REFUND_DAYS = 7

/** Meses que se guardan los datos de un negocio que pagó y dejó de pagar, antes de poder borrarlos */
export const KEEP_DATA_MONTHS = 12

/** Días tras el fin de la prueba en que se borra un negocio que nunca pagó (ver _purge_expired_trials) */
export const TRIAL_PURGE_DAYS = 5
