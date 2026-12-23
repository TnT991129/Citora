// Tarjetas de fidelidad. El servidor guarda un solo número por cliente (sellos, contando los de los
// premios sin canjear); aquí se reparte en premios listos y la tarjeta en curso.
export const LOYALTY_DEFAULT = 5

export interface LoyaltyCard {
  /** Premios listos para canjear */
  rewards: number
  /** Sellos de la tarjeta en curso */
  stamps: number
  /** Cuántos le faltan para el siguiente premio */
  left: number
  every: number
}

export function loyaltyCard(balance: number, every: number): LoyaltyCard {
  // Negativo: se deshizo una visita después de canjear. Para el cliente, tarjeta vacía
  const n = Math.max(0, Math.floor(balance) || 0)
  const e = Math.max(2, Math.floor(every) || LOYALTY_DEFAULT)
  const rewards = Math.floor(n / e)
  return { rewards, stamps: n % e, left: e - (Math.min(balance, 0) || n % e), every: e }
}
