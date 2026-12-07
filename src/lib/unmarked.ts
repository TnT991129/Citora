import { serverNow } from './clockSkew'
import type { Appointment } from './types'

/** Cita que ya terminó y el dueño no ha marcado si el cliente vino (Completada) o no (No vino).
 *  Cuenta como hecha en las estadísticas (ver _appt_done en schema.sql), pero el panel pide marcarla. */
export function isUnmarked(a: Pick<Appointment, 'status' | 'ends_at'>, now = serverNow()): boolean {
  return (a.status === 'pendiente' || a.status === 'confirmada') && new Date(a.ends_at).getTime() < now
}
