import { describe, expect, it } from 'vitest'
import { allPages } from './allPages'

const rows = Array.from({ length: 2500 }, (_, i) => i)

describe('allPages', () => {
  it('trae todas las filas aunque pasen de 1000', async () => {
    const asked: number[] = []
    const { data, error } = await allPages<number>(async (from, to) => {
      asked.push(from)
      return { data: rows.slice(from, to + 1), error: null }
    })
    expect(error).toBeNull()
    expect(data).toEqual(rows)
    expect(asked).toEqual([0, 1000, 2000])
  })

  it('con 1000 justas pide otra página y termina', async () => {
    const { data } = await allPages<number>(async (from, to) => ({ data: rows.slice(0, 1000).slice(from, to + 1), error: null }))
    expect(data).toHaveLength(1000)
  })

  it('si una página falla, no devuelve una lista a medias', async () => {
    const r = await allPages<number>(async (from, to) => (from ? { data: null, error: 'red' } : { data: rows.slice(from, to + 1), error: null }))
    expect(r).toEqual({ data: [], error: 'red' })
  })
})
