import { describe, expect, it } from 'vitest'
import { cashSummary, charged, hasPayment, owed, parseAmount, payback, pctChange, previousRange } from './payment'

describe('cobro de una cita', () => {
  it('sin apuntar se da por cobrado el total y no debe nada', () => {
    const a = { total: 500, paid_amount: null }
    expect(hasPayment(a)).toBe(false)
    expect(charged(a)).toBe(500)
    expect(owed(a)).toBe(0)
  })
  it('cobrado de menos: debe la diferencia', () => {
    const a = { total: 500, paid_amount: 350 }
    expect(charged(a)).toBe(350)
    expect(owed(a)).toBe(150)
  })
  it('aún no pagó: debe todo', () => {
    expect(owed({ total: 500, paid_amount: 0 })).toBe(500)
  })
  it('cobrado de más (redondeo a su favor): no debe nada', () => {
    expect(owed({ total: 500, paid_amount: 550 })).toBe(0)
  })
  it('lee importes con coma o punto', () => {
    expect(parseAmount('12,5')).toBe(12.5)
    expect(parseAmount('300')).toBe(300)
    expect(parseAmount('')).toBeNull()
    expect(parseAmount('-3')).toBeNull()
    expect(parseAmount('abc')).toBeNull()
  })
})

describe('recuperar lo invertido', () => {
  it('porcentaje y meses que faltan al ritmo actual', () => {
    expect(payback({ invested: 10000, recovered: 2500, monthly: 1500 })).toEqual({ percent: 25, months: 5 })
  })
  it('ya recuperado: 100% y sin estimación', () => {
    expect(payback({ invested: 1000, recovered: 1800, monthly: 500 })).toEqual({ percent: 100, months: null })
  })
  it('sin ganancia no se puede estimar', () => {
    expect(payback({ invested: 1000, recovered: 0, monthly: -200 })).toEqual({ percent: 0, months: null })
  })
  it('sin inversiones', () => {
    expect(payback({ invested: 0, recovered: 0, monthly: 0 })).toEqual({ percent: 0, months: null })
  })
})

describe('cierre de caja', () => {
  const past = '2020-01-01T10:00:00Z'
  const future = '2999-01-01T10:00:00Z'
  it('suma por forma de pago, propinas, deudas y gastos', () => {
    const r = cashSummary(
      [
        { status: 'completada', ends_at: past, total: 500, paid_amount: 500, pay_method: 'efectivo', tip: 50 },
        { status: 'completada', ends_at: past, total: 800, paid_amount: 600, pay_method: 'transferencia', tip: 0 },
        { status: 'confirmada', ends_at: past, total: 300, paid_amount: null, pay_method: null, tip: 0 },
        { status: 'completada', ends_at: past, total: 400, paid_amount: 0, pay_method: null, tip: 0 },
        { status: 'confirmada', ends_at: future, total: 999, paid_amount: null, pay_method: null, tip: 0 },
        { status: 'cancelada', ends_at: past, total: 999, paid_amount: null, pay_method: null, tip: 0 },
      ],
      [{ amount: 200, pay_method: 'efectivo' }, { amount: 100, pay_method: null }],
      [{ amount: 250 }],
    )
    expect(r.efectivo).toBe(700)
    expect(r.transferencia).toBe(600)
    expect(r.otro).toBe(100)
    expect(r.sin_apuntar).toBe(300)
    expect(r.income).toBe(1700)
    expect(r.tips).toBe(50)
    expect(r.owed).toBe(600)
    expect(r.expenses).toBe(250)
    expect(r.balance).toBe(1450)
    expect(r.done).toBe(4)
  })
})

describe('comparar con el periodo anterior', () => {
  it('los mismos días justo antes', () => {
    expect(previousRange('2026-11-02', '2026-12-01')).toEqual(['2026-10-03', '2026-11-01'])
  })
  it('este mes: los mismos días del mes anterior', () => {
    expect(previousRange('2026-12-01', '2026-12-15', true)).toEqual(['2026-11-01', '2026-11-15'])
    expect(previousRange('2026-03-01', '2026-03-31', true)).toEqual(['2026-02-01', '2026-02-28'])
    expect(previousRange('2027-01-01', '2027-01-10', true)).toEqual(['2026-12-01', '2026-12-10'])
  })
  it('porcentaje de cambio', () => {
    expect(pctChange(1200, 1000)).toBe(20)
    expect(pctChange(500, 1000)).toBe(-50)
    expect(pctChange(100, 0)).toBeNull()
    expect(pctChange(-100, -200)).toBe(50)
  })
})
